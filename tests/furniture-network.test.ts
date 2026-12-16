import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { createApplication } from "../server/src/app.js";
import { distanceToHomeSlot, overlapsHomeSlot } from "../shared/homestead.js";
import { reachableTiles } from "../shared/map.js";
import type { Credentials, Result, RoomState } from "../shared/types.js";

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
  const end = Date.now() + 3000;
  while (!check()) {
    if (Date.now() > end) throw new Error("Furniture snapshot timeout");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

test("real clients share furniture previews, private questions, atomic claims/placement, and furnished-room late join/reconnect", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const url = `http://127.0.0.1:${(app.http.address() as { port: number }).port}`;
  async function connect() {
    const socket = io(url, {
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
      b = await connect();
    const created = await send<{ credentials: Credentials }>(a, "room:create", {
      playerName: "Alya",
    });
    const joined = await send<{ credentials: Credentials }>(b, "room:join", {
      roomCode: created.credentials.roomCode,
      playerName: "Bima",
    });
    await send(a, "room:settings", { mode: "homestead", duration: "untimed" });
    await send(b, "player:update", { ready: true });
    await send(a, "game:start");
    const room = app.manager.rooms.get(created.credentials.roomCode)!,
      game = room.game;
    const p = room.players.get(created.credentials.playerId)!,
      pb = room.players.get(joined.credentials.playerId)!;
    assert.equal(app.manager.snapshot(room).homesteadActivities, null);
    game.phase = "playing";
    game.homestead.slots.forEach((s) => (s.filled = true));
    game.homestead.completedAt = Date.now() - 9000;
    game.items.clear();
    game.tick(0, Date.now());
    let observed: RoomState | undefined;
    b.on("room:updated", (state) => (observed = state));
    await until(
      () => observed?.homesteadActivities?.furnitureSlots.length === 18,
    );
    const chest = [...game.items.values()].find(
      (i) => i.buildItem?.category === "furniture",
    )!;
    assert(chest);
    assert.equal(
      observed!.items.find((i) => i.id === chest.id)!.buildItem!.label,
      chest.buildItem!.label,
    );
    Object.assign(p, { x: chest.x, y: chest.y });
    Object.assign(pb, { x: chest.x, y: chest.y });
    const claims = await Promise.allSettled([
      send(a, "item:lock", { itemId: chest.id }),
      send(b, "item:lock", { itemId: chest.id }),
    ]);
    assert.equal(claims.filter((r) => r.status === "fulfilled").length, 1);
    const winner = chest.lockedBy === p.id ? a : b,
      owner = chest.lockedBy === p.id ? p : pb;
    const question = (
      claims.find(
        (r) => r.status === "fulfilled",
      ) as PromiseFulfilledResult<any>
    ).value;
    assert.equal("correctIndex" in question.question, false);
    const result = await send(winner, "item:answer", {
      itemId: chest.id,
      selectedIndex: game.bank.find((q) => q.id === chest.questionId)!
        .correctIndex,
    });
    assert.equal(result.earnedItem.category, "furniture");
    assert.equal(owner.score, chest.points);
    const next = [...game.items.values()][0];
    Object.assign(owner, { x: next.x, y: next.y });
    await assert.rejects(
      send(winner, "item:lock", { itemId: next.id }),
      /Pasang bahan/,
    );
    const slot = game.activities.construction.slots.find(
      (s) => s.itemType === owner.carriedItem!.itemType,
    )!;
    const approach = reachableTiles(game.activities.walkable).find(
      (v) =>
        distanceToHomeSlot(v.x, v.y, slot) <= 50 &&
        !overlapsHomeSlot(v.x, v.y, slot),
    );
    assert(approach);
    Object.assign(owner, approach);
    await until(() => slot.filled);
    await until(
      () =>
        observed?.homesteadActivities?.furnitureSlots.some(
          (s) => s.id === slot.id && s.filled,
        ) === true,
    );
    assert.equal(owner.carriedItem, null);
    assert.equal(owner.score, chest.points + 10);
    await assert.rejects(
      send(winner, "homestead:place_item", { slotId: slot.id }),
      /bahan/,
    );
    assert.equal(owner.score, chest.points + 10);
    const late = await connect();
    const cj = await send<{ state: RoomState }>(late, "room:join", {
      roomCode: room.code,
      playerName: "Cici",
    });
    assert.equal(cj.state.phase, "playing");
    assert(
      cj.state.homesteadActivities!.furnitureSlots.find(
        (s) => s.id === slot.id,
      )!.filled,
    );
    a.disconnect();
    await until(() => !p.connected);
    const resumed = await connect();
    const aj = await send<{ state: RoomState }>(
      resumed,
      "room:resume",
      created.credentials,
    );
    assert(
      aj.state.homesteadActivities!.furnitureSlots.find(
        (s) => s.id === slot.id,
      )!.filled,
    );
    assert.equal(game.endsAt, null);
    assert.equal(game.phase, "playing");
  } finally {
    sockets.forEach((s) => s.disconnect());
    await app.close();
  }
});
