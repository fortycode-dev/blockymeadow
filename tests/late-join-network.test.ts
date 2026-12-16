import { HOME_TOTAL } from "../shared/homestead.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { createApplication } from "../server/src/app.js";
import type { Credentials, Result, RoomState } from "../shared/types.js";
import { SEESAW } from "../shared/activities.js";
const send = <T = any>(
  socket: Socket,
  event: string,
  payload: unknown = {},
): Promise<T> =>
  new Promise((resolve, reject) =>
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
async function until(check: () => boolean) {
  const end = Date.now() + 2500;
  while (!check()) {
    if (Date.now() > end) throw new Error("Snapshot timeout");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}
type Joined = {
  credentials: Credentials;
  state: RoomState;
  attempts: Record<string, number>;
};

test("real clients join every mode during countdown and active play, race for the fourth slot, move and score", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const port = (app.http.address() as { port: number }).port;
  async function connect() {
    const s = io(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });
    sockets.push(s);
    await new Promise<void>((resolve, reject) => {
      s.once("connect", resolve);
      s.once("connect_error", reject);
    });
    return s;
  }
  try {
    for (const mode of ["meadow", "halloween", "homestead"] as const) {
      const a = await connect(),
        b = await connect(),
        c = await connect(),
        d = await connect(),
        e = await connect();
      const created = await send<Joined>(a, "room:create", {
        playerName: "Alya",
      });
      await send(a, "room:settings", {
        mode,
        duration: mode === "homestead" ? "untimed" : 5,
      });
      await send(a, "game:start");
      const room = app.manager.rooms.get(created.credentials.roomCode)!,
        game = room.game,
        matchId = game.matchId,
        endsAt = game.endsAt,
        startsAt = game.startsAt;
      const first = await send<Joined>(b, "room:join", {
        roomCode: room.code,
        playerName: "Bima",
        avatarConfig: { styleId: 5, colorHex: "#d98ca9" },
      });
      assert.equal(first.state.phase, "countdown");
      assert.equal(first.state.matchId, matchId);
      assert.equal(first.state.startsAt, startsAt);
      assert.equal(
        first.state.players.find((p) => p.id === first.credentials.playerId)!
          .ready,
        true,
      );
      game.startsAt = Date.now() - 1;
      game.tick(0, Date.now());
      let observed: RoomState | null = null;
      a.on("room:updated", (s) => {
        observed = s;
      });
      const second = await send<Joined>(c, "room:join", {
        roomCode: room.code,
        playerName: "Cici",
      });
      assert.equal(second.state.phase, "playing");
      assert.equal(second.state.endsAt, endsAt);
      assert.equal(second.state.matchId, matchId);
      await until(
        () =>
          observed?.players.some((p) => p.id === second.credentials.playerId) ??
          false,
      );
      const p = room.players.get(second.credentials.playerId)!,
        oldX = p.x;
      c.emit("player:move", { dx: 1, dy: 0, x: 9999 });
      await until(() => p.x > oldX);
      assert(p.x - oldX < 40);
      const chest = [...game.items.values()][0];
      Object.assign(p, { x: chest.x, y: chest.y });
      const question = await send(c, "item:lock", { itemId: chest.id });
      assert.equal("correctIndex" in question.question, false);
      const result = await send(c, "item:answer", {
        itemId: chest.id,
        selectedIndex: game.bank.find((q) => q.id === chest.questionId)!
          .correctIndex,
      });
      assert(result.correct);
      assert.equal(p.score, chest.points);
      const race = await Promise.allSettled([
        send<Joined>(d, "room:join", {
          roomCode: room.code,
          playerName: "Didi",
        }),
        send<Joined>(e, "room:join", {
          roomCode: room.code,
          playerName: "Eka",
        }),
      ]);
      assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
      assert.equal(room.players.size, 4);
      assert.equal(game.matchId, matchId);
      await send(a, "room:leave");
      assert.equal(room.hostId, first.credentials.playerId);
      for (const s of [b, c, d, e]) {
        if (
          (s === d && race[0].status === "rejected") ||
          (s === e && race[1].status === "rejected")
        )
          continue;
        await send(s, "room:leave");
      }
      assert.equal(app.manager.rooms.size, 0);
    }
  } finally {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  }
});

test("real late join receives existing farm/activities and starts a waiting seesaw without resetting progress", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const port = (app.http.address() as { port: number }).port;
  async function connect() {
    const s = io(`http://127.0.0.1:${port}`, {
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });
    sockets.push(s);
    await new Promise<void>((resolve, reject) => {
      s.once("connect", resolve);
      s.once("connect_error", reject);
    });
    return s;
  }
  try {
    const a = await connect(),
      b = await connect();
    const joined = await send<Joined>(a, "room:create", { playerName: "Alya" });
    await send(a, "room:settings", { mode: "homestead", duration: "untimed" });
    await send(a, "game:start");
    const room = app.manager.rooms.get(joined.credentials.roomCode)!,
      game = room.game,
      p = room.players.get(joined.credentials.playerId)!;
    game.phase = "playing";
    game.homestead.slots.forEach((s) => (s.filled = true));
    game.items.clear();
    game.homestead.completedAt = Date.now() - 10000;
    game.tick(0, Date.now());
    game.activities.construction.slots
      .filter((s) => s.itemType === "chicken_barn_part")
      .forEach((s) => (s.filled = true));
    game.tick(0, Date.now());
    Object.assign(p, SEESAW.entries[0]);
    await send(a, "activity:enter", { kind: "seesaw" });
    const matchId = game.matchId,
      late = await send<Joined>(b, "room:join", {
        roomCode: room.code,
        playerName: "Bima",
      });
    assert.equal(late.state.homesteadActivities!.animals.length, 4);
    assert.equal(late.state.homesteadSlots.length, HOME_TOTAL);
    assert.equal(late.state.homesteadActivities!.actions[0].phase, "waiting");
    assert.equal(late.state.rides.length, 8);
    assert.equal(late.state.matchId, matchId);
    const newPlayer = room.players.get(late.credentials.playerId)!;
    Object.assign(newPlayer, SEESAW.entries[1]);
    await send(b, "activity:enter", { kind: "seesaw" });
    assert.equal(game.activities.actions.get(p.id)!.phase, "playing");
    assert.equal(newPlayer.score, 0);
    b.disconnect();
    await until(() => game.activities.actions.get(p.id)?.phase === "waiting");
    const b2 = await connect();
    await send(b2, "room:resume", late.credentials);
    assert.equal(room.players.size, 2);
    assert.equal(game.activities.animals.length, 4);
  } finally {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  }
});
