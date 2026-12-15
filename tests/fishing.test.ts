import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import {
  BITE_MAX_MS,
  BITE_MIN_MS,
  CAST_MS,
} from "../server/src/FishingSession.js";
import { fishingSpotAt, waterAt, TILE, walkable } from "../shared/map.js";
const avatar = { styleId: 0, colorHex: "#db755f" };
const shore = { x: 272, y: 464 };
function setup() {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Alya", avatar, "a");
  const b = manager.join(room.code, "Bima", avatar, "b").credentials.playerId;
  room.game.start(3, 0);
  room.game.tick(0, 3001);
  const a = credentials.playerId;
  for (const p of room.players.values()) Object.assign(p, shore);
  return { manager, room, game: room.game, a, b, credentials };
}
function bite(
  game: ReturnType<typeof setup>["game"],
  playerId: string,
  castId: string,
) {
  const session = game.fishing.sessions.get(playerId)!;
  const now = session.biteAt + 1;
  game.tick(0, now);
  return { question: game.hookFishing(playerId, castId, now), now };
}
test("pond prompts use real water near a walkable shore; distant casting is rejected", () => {
  const { game, room, a } = setup(),
    spot = fishingSpotAt(shore.x, shore.y)!;
  assert(spot);
  assert(waterAt(Math.floor(spot.x / TILE), Math.floor(spot.y / TILE)));
  assert(walkable(shore.x, shore.y));
  assert.equal(fishingSpotAt(784, 816), null);
  Object.assign(room.players.get(a)!, { x: 784, y: 816 });
  assert.throws(() => game.castFishing(a, 4000), /Dekati/);
  Object.assign(room.players.get(a)!, { x: spot.x, y: spot.y });
  assert.throws(() => game.castFishing(a, 4000), /tepi kolam/);
});
test("cast flies, waits a random interval, then bites; premature hooking and duplicate casts fail", () => {
  const { game, room, a } = setup(),
    cast = game.castFishing(a, 4000),
    stored = game.fishing.sessions.get(a)!;
  assert.equal(cast.phase, "casting");
  assert(stored.biteAt >= 4000 + CAST_MS + BITE_MIN_MS);
  assert(stored.biteAt <= 4000 + CAST_MS + BITE_MAX_MS);
  assert.throws(() => game.castFishing(a, 4001), /masih di air/);
  assert.throws(() => game.hookFishing(a, cast.id, 4001), /Belum/);
  game.tick(0, 4000 + CAST_MS + 1);
  assert.equal(stored.phase, "waiting");
  const p = room.players.get(a)!,
    x = p.x;
  game.input(a, { dx: 1, dy: 0 }, 5000);
  game.tick(0.05, 5000);
  assert.equal(p.x, x);
  const { question } = bite(game, a, cast.id);
  assert.equal(question.source, "fishing");
  assert(!("correctIndex" in question.question));
});
test("correct answers award bank points and animate one catch; repeated answers cannot award again", () => {
  const { game, room, a } = setup(),
    cast = game.castFishing(a, 4000);
  const { question, now } = bite(game, a, cast.id),
    q = game.bank.find((q) => q.id === question.question.id)!;
  const result = game.answerFishing(a, cast.id, q.correctIndex, now + 1),
    player = room.players.get(a)!;
  assert.equal(result.points, q.points);
  assert(result.fishKind);
  assert.equal(player.fishCaught, 1);
  assert.equal(player.score, q.points);
  assert.equal(game.items.size, 24);
  assert.equal(game.collected, 0);
  assert(!game.fishing.has(a));
  assert.throws(() => game.answerFishing(a, cast.id, q.correctIndex, now + 2));
  assert.equal(player.fishCaught, 1);
});
test("wrong fishing answer lets the fish escape; recasting selects a fresh question", () => {
  const { game, room, a } = setup(),
    cast = game.castFishing(a, 4000),
    first = bite(game, a, cast.id);
  const q = game.bank.find((q) => q.id === first.question.question.id)!;
  assert.throws(() => game.answerFishing(a, cast.id, 3, first.now));
  assert(game.fishing.has(a));
  const result = game.answerFishing(
    a,
    cast.id,
    (q.correctIndex + 1) % 3,
    first.now + 1,
  );
  assert(!result.correct);
  assert.equal(result.points, 0);
  assert(!game.fishing.has(a));
  assert.equal(room.players.get(a)!.fishCaught, 0);
  assert.equal(room.players.get(a)!.answered, 1);
  const next = game.castFishing(a, first.now + 2),
    second = bite(game, a, next.id);
  assert.notEqual(first.question.question.id, second.question.question.id);
});
test("players fish independently at the same pond and cannot hook each other's cast", () => {
  const { game, a, b } = setup(),
    first = game.castFishing(a, 4000),
    second = game.castFishing(b, 4000);
  assert.equal(game.fishing.publicStates().length, 2);
  assert.equal(first.pondId, second.pondId);
  assert.throws(() => game.hookFishing(b, first.id, 4001));
  game.fishing.cancel(a, second.id);
  assert(game.fishing.has(a));
  game.fishing.cancel(a, first.id);
  assert(!game.fishing.has(a));
  assert(game.fishing.has(b));
});
test("bite and question expiry release fishing; reopening cannot extend the question deadline", () => {
  const { game, a } = setup(),
    cast = game.castFishing(a, 4000),
    first = bite(game, a, cast.id);
  const again = game.hookFishing(a, cast.id, first.now + 1000);
  assert.equal(again.expiresAt, first.question.expiresAt);
  game.tick(0, again.expiresAt + 1);
  assert(!game.fishing.has(a));
  assert.throws(() => game.hookFishing(a, cast.id, again.expiresAt + 1));
  const next = game.castFishing(a, again.expiresAt + 2);
  game.tick(0, next.expiresAt + 1);
  assert(!game.fishing.has(a));
});
test("chest locks and fishing are exclusive; disconnect, match end and replay clean up", () => {
  const { game, room, manager, a, credentials } = setup(),
    item = [...game.items.values()][0];
  Object.assign(item, shore);
  game.lock(a, item.id, 4000);
  assert.throws(() => game.castFishing(a, 4000), /Tutup/);
  game.unlock(a);
  const cast = game.castFishing(a, 4001);
  assert.throws(() => game.lock(a, item.id, 4002), /pancingmu/);
  manager.disconnect(room, a, "a", 4003);
  assert(!game.fishing.has(a));
  manager.resume(credentials, "new-a");
  assert.throws(() => game.hookFishing(a, cast.id, 4004));
  game.castFishing(a, 4005);
  game.tick(0, game.endsAt!);
  assert.equal(game.phase, "ended");
  assert.equal(game.fishing.publicStates().length, 0);
  game.reset();
  game.start(3, 200000);
  assert.equal(room.players.get(a)!.fishCaught, 0);
});
test("public fishing snapshots do not expose answer keys, future bite timing or question assignments", () => {
  const { game, manager, room, a } = setup();
  const cast = game.castFishing(a, 4000);
  bite(game, a, cast.id);
  const publicState = JSON.stringify(manager.snapshot(room));
  for (const privateField of [
    "correctIndex",
    "questionId",
    "biteAt",
    "fishKind",
  ])
    assert(!publicState.includes(privateField));
});
