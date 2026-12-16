import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import { homesteadWalkable } from "../shared/homestead.js";
import { fortressWalkable } from "../shared/fortress.js";
import { SEESAW } from "../shared/activities.js";
import { walkable } from "../shared/map.js";
import type { GameMode } from "../shared/types.js";

const avatar = { styleId: 4, colorHex: "#65b5b4" };
function setup(mode: GameMode = "meadow", playing = true) {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Host", null, "a");
  room.game.mode = mode;
  room.game.start(mode === "homestead" ? "untimed" : 5, 0);
  if (playing) room.game.tick(0, 3001);
  return {
    manager,
    room,
    game: room.game,
    host: room.players.get(credentials.playerId)!,
    credentials,
  };
}
function world(game: ReturnType<typeof setup>["game"]) {
  return JSON.stringify({
    phase: game.phase,
    matchId: game.matchId,
    startsAt: game.startsAt,
    endsAt: game.endsAt,
    collected: game.collected,
    items: [...game.items.values()].map((i) => ({
      ...i,
      wrongAttempts: [...i.wrongAttempts],
    })),
    home: game.homestead.slots,
    completedAt: game.homestead.completedAt,
    fortress: game.fortress.slots,
    activities: game.activities.publicState(),
    rides: game.exploration.rides,
    deer: game.exploration.deer,
  });
}

test("players join countdown and active rounds in every mode without restarting the world or requiring ready", () => {
  for (const mode of ["meadow", "halloween", "homestead"] as const)
    for (const playing of [false, true]) {
      const { manager, room, game, host } = setup(mode, playing);
      host.score = 70;
      const item = [...game.items.values()][0];
      item.wrongAttempts.set(host.id, 2);
      if (playing) {
        Object.assign(host, { x: item.x, y: item.y });
        game.lock(host.id, item.id, 4000);
      }
      const before = world(game);
      const { credentials } = manager.join(
          room.code,
          "Late Friend",
          avatar,
          "b",
        ),
        p = room.players.get(credentials.playerId)!;
      assert.equal(world(game), before);
      assert.equal(host.score, 70);
      assert.equal(p.ready, true);
      assert.deepEqual(p.avatar, avatar);
      assert.equal(p.score, 0);
      assert.equal(p.answered, 0);
      assert.equal(p.correct, 0);
      assert.equal(p.fishCaught, 0);
      assert.equal(p.deerHunted, 0);
      assert.equal(p.carriedItem, null);
      assert.equal(p.rideId, null);
      const valid =
        mode === "homestead"
          ? homesteadWalkable(p.x, p.y, game.homestead.slots)
          : mode === "halloween"
            ? fortressWalkable(p.x, p.y, game.fortress.slots)
            : walkable(p.x, p.y);
      assert(valid);
      assert(Math.hypot(p.x - host.x, p.y - host.y) >= 56);
      assert.equal(game.attemptsFor(p.id)[item.id], undefined);
      if (playing) {
        assert.equal(item.lockedBy, host.id);
        game.input(p.id, { dx: 1, dy: 0 }, 4100);
        const old = p.x;
        game.tick(0.05, 4100);
        assert(p.x > old);
      }
    }
});

test("late joins find safe space around built Halloween walls", () => {
  const { manager, room, game } = setup("halloween");
  game.fortress.slots.forEach((s) => (s.filled = true));
  game.fortress.complete = true;
  for (let i = 0; i < 3; i++) {
    const result = manager.join(room.code, `Friend ${i}`, avatar, `j${i}`);
    const p = room.players.get(result.credentials.playerId)!;
    assert(fortressWalkable(p.x, p.y, game.fortress.slots));
  }
  assert.equal(room.players.size, 4);
});

test("late joins inherit a completed house/farm and can immediately provide the second seesaw rider", () => {
  const { manager, room, game, host } = setup("homestead");
  game.homestead.slots.forEach((s) => (s.filled = true));
  game.items.clear();
  game.homestead.completedAt = 4000;
  game.tick(0, 4000);
  game.activities.construction.slots
    .filter((s) => s.itemType === "chicken_barn_part")
    .forEach((s) => (s.filled = true));
  game.tick(0, 4100);
  Object.assign(host, SEESAW.entries[0]);
  game.enterActivity(host.id, "seesaw", 4200);
  const before = world(game),
    { credentials } = manager.join(room.code, "Bima", avatar, "b"),
    p = room.players.get(credentials.playerId)!;
  assert.equal(world(game), before);
  assert(game.activities.walkable(p.x, p.y));
  const snapshot = manager.snapshot(room);
  assert.equal(snapshot.phase, "playing");
  assert.equal(snapshot.endsAt, null);
  assert.equal(snapshot.homesteadCompletedAt, 4000);
  assert.equal(snapshot.homesteadActivities!.animals.length, 4);
  assert.equal(snapshot.homesteadActivities!.barnSlots.length, 14);
  assert.equal(snapshot.rides.length, 8);
  Object.assign(p, SEESAW.entries[1]);
  game.enterActivity(p.id, "seesaw", 4300);
  assert.equal(game.activities.actions.get(host.id)!.phase, "playing");
  assert.equal(game.activities.actions.get(p.id)!.phase, "playing");
});

test("the fourth slot is available mid-round while fifth players and reserved reconnect slots remain protected", () => {
  const { manager, room, game } = setup();
  const joined = Array.from({ length: 3 }, (_, i) =>
    manager.join(room.code, `Friend${i}`, avatar, `b${i}`),
  );
  assert.throws(
    () => manager.join(room.code, "Fifth", avatar, "extra"),
    /Room Full/,
  );
  manager.disconnect(room, joined[0].credentials.playerId, "b0", 4100);
  assert.throws(
    () => manager.join(room.code, "Fifth", avatar, "extra"),
    /Room Full/,
  );
  manager.resume(joined[0].credentials, "b0-new");
  assert.equal(room.players.size, 4);
  manager.remove(room, joined[1].credentials.playerId);
  manager.join(room.code, "Replacement", avatar, "replacement");
  assert.equal(room.players.size, 4);
  assert.equal(game.phase, "playing");
});

test("a connected late join becomes host if all previous members are disconnected", () => {
  const { manager, room, host } = setup();
  manager.disconnect(room, host.id, "a", 4100);
  const joined = manager.join(room.code, "New Host", avatar, "b");
  assert.equal(room.hostId, joined.credentials.playerId);
});

test("invalid and ended-room joins do not create partial members or change an existing match", () => {
  const { manager, room, game } = setup();
  const before = world(game);
  assert.throws(
    () => manager.join(room.code, "", avatar, "bad"),
    /nama panggilan/,
  );
  assert.equal(room.members.size, 1);
  assert.equal(world(game), before);
  game.end();
  assert.throws(
    () => manager.join(room.code, "Late", avatar, "late"),
    /sudah selesai/,
  );
  assert.equal(room.players.size, 1);
});
