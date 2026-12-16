import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { createApplication } from "../server/src/app.js";
import type { Credentials, Result, RoomState } from "../shared/types.js";
import { POOL, SEESAW, SLIDE } from "../shared/activities.js";
import { distanceToHomeSlot, overlapsHomeSlot } from "../shared/homestead.js";
import { fishingSpotAt, reachableTiles } from "../shared/map.js";

function send<T = any>(
  socket: Socket,
  event: string,
  payload: unknown = {},
): Promise<T> {
  return new Promise((resolve, reject) =>
    socket
      .timeout(3000)
      .emit(event, payload, (error: Error | null, result: Result<T>) =>
        error
          ? reject(error)
          : !result.ok
            ? reject(new Error(result.error))
            : resolve(result.data),
      ),
  );
}
async function until(check: () => boolean) {
  const end = Date.now() + 2500;
  while (!check()) {
    if (Date.now() > end) throw new Error("Network state timeout");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

test("real three-client post-house play: exclusive slide, two-seat seesaw, free fishing, shared barn animals and reconnect cleanup", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const port = (app.http.address() as { port: number }).port;
  async function connect() {
    const socket = io(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once("connect", resolve);
      socket.once("connect_error", reject);
    });
    return socket;
  }
  try {
    const a = await connect(),
      b = await connect(),
      c = await connect();
    const joined = await send<{ credentials: Credentials; state: RoomState }>(
      a,
      "room:create",
      { playerName: "Alya" },
    );
    const bj = await send<{ credentials: Credentials }>(b, "room:join", {
      roomCode: joined.credentials.roomCode,
      playerName: "Bima",
    });
    const cj = await send<{ credentials: Credentials }>(c, "room:join", {
      roomCode: joined.credentials.roomCode,
      playerName: "Cici",
    });
    await send(a, "room:settings", { mode: "homestead", duration: "untimed" });
    await send(b, "player:update", { ready: true });
    await send(c, "player:update", { ready: true });
    await send(a, "game:start");
    await assert.rejects(
      send(a, "activity:enter", { kind: "swim" }),
      /Selesaikan rumah/,
    );
    const room = app.manager.rooms.get(joined.credentials.roomCode)!,
      game = room.game;
    const p = room.players.get(joined.credentials.playerId)!,
      pb = room.players.get(bj.credentials.playerId)!,
      pc = room.players.get(cj.credentials.playerId)!;
    assert.equal(app.manager.snapshot(room).homesteadActivities, null);
    game.phase = "playing";
    game.homestead.slots.forEach((s) => (s.filled = true));
    game.items.clear();
    game.homestead.completedAt = Date.now() - 9000;
    game.tick(0, Date.now());
    let observed: RoomState | null = null;
    c.on("room:updated", (state) => {
      observed = state;
    });
    Object.assign(p, SLIDE.entry);
    Object.assign(pb, SLIDE.entry);
    const race = await Promise.allSettled([
      send(a, "activity:enter", { kind: "slide" }),
      send(b, "activity:enter", { kind: "slide" }),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    const winner = game.activities.actions.has(p.id) ? a : b;
    await send(winner, "activity:leave");
    assert.equal(game.activities.actions.size, 0);
    Object.assign(p, SEESAW.entries[0]);
    Object.assign(pb, SEESAW.entries[1]);
    Object.assign(pc, SEESAW.entries[0]);
    await send(a, "activity:enter", { kind: "seesaw" });
    assert.equal(game.activities.actions.get(p.id)!.phase, "waiting");
    await send(b, "activity:enter", { kind: "seesaw" });
    assert.equal(game.activities.actions.get(p.id)!.phase, "playing");
    await assert.rejects(
      send(c, "activity:enter", { kind: "seesaw" }),
      /penuh/,
    );
    await until(
      () =>
        observed?.homesteadActivities?.actions.filter(
          (v) => v.phase === "playing",
        ).length === 2,
    );
    b.disconnect();
    await until(() => game.activities.actions.get(p.id)?.phase === "waiting");
    const resumed = await connect();
    await send(resumed, "room:resume", bj.credentials);
    assert.equal(game.activities.actions.has(pb.id), false);
    await send(a, "activity:leave");
    Object.assign(p, POOL.entry);
    await send(a, "activity:enter", { kind: "swim" });
    const oldY = p.y;
    a.emit("player:move", { dx: 0, dy: -1, x: 9999, y: 9999 });
    await until(() => p.y < oldY);
    assert(p.x < POOL.x + POOL.width);
    await send(a, "activity:leave");
    const shore = reachableTiles(game.activities.walkable).find((v) =>
      fishingSpotAt(v.x, v.y),
    );
    assert(shore);
    Object.assign(p, shore);
    const cast = await send(a, "fishing:cast");
    assert(cast.freePlay);
    await assert.rejects(
      send(a, "fishing:reel", { castId: cast.id }),
      /Tunggu pelampung/,
    );
    game.fishing.sessions.get(p.id)!.biteAt = Date.now() - 1;
    game.fishing.sessions.get(p.id)!.phase = "waiting";
    const caught = await send(a, "fishing:reel", { castId: cast.id });
    assert.equal(caught.points, 0);
    assert.equal("question" in caught, false);
    assert.equal(p.fishCaught, 1);
    assert.equal(p.answered, 0);
    await assert.rejects(
      send(resumed, "fishing:reel", { castId: cast.id }),
      /Pancing sudah/,
    );
    const chicken = game.activities.construction.slots.filter(
        (s) => s.itemType === "chicken_barn_part",
      ),
      last = chicken.at(-1)!;
    chicken.slice(0, -1).forEach((s) => (s.filled = true));
    game.items.clear();
    game.tick(0, Date.now() + 600);
    const chest = [...game.items.values()].find(
      (i) => i.buildItem?.itemType === "chicken_barn_part",
    );
    assert(chest);
    Object.assign(p, { x: chest.x, y: chest.y });
    const question = await send(a, "item:lock", { itemId: chest.id });
    assert.equal("correctIndex" in question.question, false);
    const answered = await send(a, "item:answer", {
      itemId: chest.id,
      selectedIndex: game.bank.find((q) => q.id === chest.questionId)!
        .correctIndex,
    });
    assert(answered.correct);
    const point = reachableTiles(game.activities.walkable).find(
      (v) =>
        distanceToHomeSlot(v.x, v.y, last) <= 50 &&
        !overlapsHomeSlot(v.x, v.y, last),
    );
    assert(point);
    Object.assign(p, point);
    await until(() => last.filled);
    await until(
      () =>
        observed?.homesteadActivities?.animals.filter(
          (v) => v.kind === "chicken",
        ).length === 4,
    );
    assert.equal(
      game.activities.animals.filter((v) => v.kind === "cow").length,
      0,
    );
    assert.equal(p.score, chest.points + 10);
    assert.equal(game.phase, "playing");
    Object.assign(p, POOL.entry);
    await send(a, "activity:enter", { kind: "swim" });
    a.disconnect();
    await until(() => !game.activities.actions.has(p.id));
    const a2 = await connect();
    await send(a2, "room:resume", joined.credentials);
    assert.equal(game.activities.animals.length, 4);
    assert(game.activities.walkable(p.x, p.y));
    await send(a2, "room:leave");
    await send(resumed, "room:leave");
    await send(c, "room:leave");
    assert.equal(app.manager.rooms.size, 0);
  } finally {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  }
});
