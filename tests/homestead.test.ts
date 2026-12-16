import { HOME_TOTAL } from "../shared/homestead.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import {
  BUILD_ITEMS,
  buildItem,
  createHomesteadSlots,
  distanceToHomeSlot,
  HOME_CELEBRATION_MS,
  HOME_PLACE_RADIUS,
  homeTerrainWalkable,
  homesteadWalkable,
  inHomesteadArea,
  overlapsHomeSlot,
  slotSize,
} from "../shared/homestead.js";
import { reachableTiles, TILE, walkable } from "../shared/map.js";
import type { HomesteadSlot, MatchDuration, Player } from "../shared/types.js";

function setup(duration: MatchDuration = "untimed", two = false) {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Alya", null, "a");
  const other = two
    ? manager.join(room.code, "Bima", null, "b").credentials
    : undefined;
  room.game.mode = "homestead";
  room.duration = duration;
  room.game.start(duration, 0);
  room.game.tick(0, 3001);
  const p = room.players.get(credentials.playerId)!;
  Object.assign(p, { x: 1280, y: 1280 });
  if (other)
    Object.assign(room.players.get(other.playerId)!, { x: 1344, y: 1280 });
  return { manager, room, game: room.game, p, credentials, other };
}
type Game = ReturnType<typeof setup>["game"];
function approach(game: Game, p: Player, slot: HomesteadSlot) {
  const { width, height } = slotSize(slot);
  for (
    let y = slot.tileY * TILE - 48;
    y <= (slot.tileY + height) * TILE + 48;
    y += 8
  )
    for (
      let x = slot.tileX * TILE - 48;
      x <= (slot.tileX + width) * TILE + 48;
      x += 8
    )
      if (
        homesteadWalkable(x, y, game.homestead.slots) &&
        distanceToHomeSlot(x, y, slot) <= 50 &&
        (!BUILD_ITEMS[slot.itemType].solid || !overlapsHomeSlot(x, y, slot))
      ) {
        p.x = x;
        p.y = y;
        return;
      }
  throw new Error(`No approach for ${slot.id}`);
}
function earn(game: Game, p: Player, now = 4000) {
  const item = [...game.items.values()][0];
  assert(item?.buildItem);
  Object.assign(p, { x: item.x, y: item.y });
  game.lock(p.id, item.id, now);
  const q = game.bank.find((q) => q.id === item.questionId)!;
  const result = game.answer(p.id, item.id, q.correctIndex, now + 1);
  return { item, result };
}
function assertSupply(game: Game) {
  for (const type of Object.keys(BUILD_ITEMS)) {
    const need = game.homestead.slots.filter(
      (s) => !s.filled && s.itemType === type,
    ).length;
    const held = [...game.players.values()].filter(
      (p) => p.carriedItem?.itemType === type,
    ).length;
    const chests = [...game.items.values()].filter(
      (i) => i.buildItem?.itemType === type,
    ).length;
    assert(
      held + chests <= need,
      `${type}: more awarded/promised pieces than remaining targets`,
    );
  }
}
test("Homestead has 83 layered slots, three reward chest styles, reachable randomized outer spawns, and its own clearing/pond collision", () => {
  const { game } = setup();
  assert.equal(game.homestead.slots.length, HOME_TOTAL);
  assert.equal(new Set(game.homestead.slots.map((s) => s.id)).size, HOME_TOTAL);
  for (const category of ["house", "garden", "yard"])
    assert(
      [...game.items.values()].some((i) => i.buildItem?.category === category),
    );
  const reachable = reachableTiles(homeTerrainWalkable);
  for (const item of game.items.values()) {
    assert(!inHomesteadArea(item.x, item.y, 48));
    assert(reachable.some((p) => p.x === item.x && p.y === item.y));
  }
  assert(!walkable(19 * TILE + 16, 18 * TILE + 23));
  assert(homeTerrainWalkable(19 * TILE + 16, 18 * TILE + 23));
  assert(!homeTerrainWalkable(20 * TILE + 16, 35 * TILE + 16));
  const old = [...game.items.values()].map((i) => `${i.x},${i.y}`).join();
  game.reset();
  game.start("untimed", 5000);
  assert.notEqual(
    [...game.items.values()].map((i) => `${i.x},${i.y}`).join(),
    old,
  );
  assertSupply(game);
});
test("Until Complete has no match deadline but question locks still expire and cannot be extended", () => {
  const { game, p } = setup();
  assert.equal(game.endsAt, null);
  const item = [...game.items.values()][0];
  Object.assign(p, { x: item.x, y: item.y });
  const q = game.lock(p.id, item.id, 4000);
  assert.equal(q.expiresAt, 124000);
  assert.equal(game.lock(p.id, item.id, 90000).expiresAt, 124000);
  game.tick(0, 124001);
  assert.equal(item.lockedBy, null);
  assert.equal(game.phase, "playing");
  game.tick(0, 60 * 60 * 1000);
  assert.equal(game.phase, "playing");
  const reopened = game.lock(p.id, item.id, 60 * 60 * 1000 + 1);
  assert.equal(reopened.expiresAt, 60 * 60 * 1000 + 120001);
});
test("correct questions award one exact item and usual points; carrying blocks more chests; automatic matching placement scores +10 once", () => {
  const { game, p } = setup();
  const { item, result } = earn(game, p);
  assert.deepEqual(p.carriedItem, item.buildItem);
  assert.deepEqual(result.earnedItem, item.buildItem);
  assert.equal(p.score, item.points);
  const next = [...game.items.values()][0];
  Object.assign(p, { x: next.x, y: next.y });
  assert.throws(() => game.lock(p.id, next.id, 4100), /Pasang bahan/);
  const match = game.homestead.slots.find(
    (s) => !s.filled && s.itemType === p.carriedItem!.itemType,
  )!;
  approach(game, p, match);
  game.tick(0, 4500);
  assert.equal(p.carriedItem, null);
  assert.equal(p.score, item.points + 10);
  assert.equal(game.homestead.slots.filter((s) => s.filled).length, 1);
  assert.throws(() => game.placeHomeItem(p.id, match.id, 4600), /bahan/);
  assert.equal(p.score, item.points + 10);
  assertSupply(game);
});
test("wrong-type, distant and duplicate placement requests fail without consuming the carried item", () => {
  const { game, p } = setup();
  earn(game, p);
  const item = p.carriedItem!;
  const wrong = game.homestead.slots.find((s) => s.itemType !== item.itemType)!;
  approach(game, p, wrong);
  assert.throws(() => game.placeHomeItem(p.id, wrong.id, 4200), /cocok/);
  assert.deepEqual(p.carriedItem, item);
  const match = game.homestead.slots.find((s) => s.itemType === item.itemType)!;
  Object.assign(p, { x: 1280, y: 1280 });
  assert.throws(() => game.placeHomeItem(p.id, match.id, 4300), /cocok/);
  assert.deepEqual(p.carriedItem, item);
});
test("all house layers can be built in any order, and new solid structures cannot appear on children", () => {
  const { game, p, room, other } = setup("untimed", true);
  const roof = game.homestead.slots.find((s) => s.itemType === "roof")!;
  p.carriedItem = buildItem("roof");
  approach(game, p, roof);
  game.placeHomeItem(p.id, roof.id, 4000);
  assert(roof.filled);
  assert(
    game.homestead.slots
      .filter((s) => s.itemType === "foundation")
      .every((s) => !s.filled),
  );
  const wall = game.homestead.slots.find((s) => s.itemType === "wood_wall")!;
  p.carriedItem = buildItem("wood_wall");
  approach(game, p, wall);
  const b = room.players.get(other!.playerId)!;
  Object.assign(b, { x: wall.tileX * TILE + 16, y: wall.tileY * TILE + 16 });
  assert.throws(() => game.placeHomeItem(p.id, wall.id, 4001), /cocok/);
  assert(p.carriedItem);
  Object.assign(b, { x: 1280, y: 1280 });
  game.placeHomeItem(p.id, wall.id, 4002);
  assert(wall.filled);
});
test("simultaneous matching-item placement keeps the second child's item for another valid slot", () => {
  const { game, p, room, other } = setup("untimed", true);
  const b = room.players.get(other!.playerId)!;
  const slots = game.homestead.slots.filter((s) => s.itemType === "flower_bed");
  p.carriedItem = buildItem("flower_bed");
  b.carriedItem = buildItem("flower_bed");
  approach(game, p, slots[0]);
  Object.assign(b, { x: p.x, y: p.y });
  game.placeHomeItem(p.id, slots[0].id, 4000);
  assert.throws(() => game.placeHomeItem(b.id, slots[0].id, 4000), /cocok/);
  assert(b.carriedItem);
  assert.equal(b.score, 0);
  approach(game, b, slots[1]);
  game.placeHomeItem(b.id, slots[1].id, 4001);
  assert.equal(b.carriedItem, null);
  assert.equal(b.score, 10);
});
test("smart spawning reserves exact rewards including carried items and avoids duplicate awards for a final unique target", () => {
  const { game, p, room, other } = setup("untimed", true),
    b = room.players.get(other!.playerId)!;
  for (const slot of game.homestead.slots)
    slot.filled = slot.itemType !== "front_door";
  game.items.clear();
  game.tick(0, 5000);
  assert.equal(game.items.size, 1);
  const { item } = earn(game, p, 5100);
  assert.equal(item.buildItem!.itemType, "front_door");
  game.tick(0, 5600);
  assert.equal(game.items.size, 0);
  assert.equal(game.phase, "playing");
  assertSupply(game);
  assert.equal(game.homestead.canAward(buildItem("front_door")), false);
  assert.equal(b.carriedItem, null);
});
test("three wrong answers block only that child; all-blocked supply gets a new chest and question after a delay", () => {
  const { game, p, room, other } = setup("untimed", true),
    b = room.players.get(other!.playerId)!;
  const item = [...game.items.values()][0],
    q = game.bank.find((q) => q.id === item.questionId)!;
  for (const player of [p, b]) {
    Object.assign(player, { x: item.x, y: item.y });
    for (let i = 0; i < 3; i++) {
      game.lock(player.id, item.id, 4000 + i * 2);
      game.answer(player.id, item.id, (q.correctIndex + 1) % 3, 4001 + i * 2);
    }
    assert.equal(player.carriedItem, null);
    assert.throws(() => game.lock(player.id, item.id, 4050), /3 kali/);
    if (player === p) {
      game.tick(0, 4500);
      assert(game.items.has(item.id), "a friend must keep access");
    }
  }
  const beforeIds = new Set(game.items.keys());
  game.tick(0, 5000);
  assert(game.items.has(item.id));
  game.tick(0, 8100);
  assert(!game.items.has(item.id));
  const replacement = [...game.items.values()].find(
    (i) => !beforeIds.has(i.id),
  )!;
  assert(replacement);
  assert.equal(replacement.buildItem!.itemType, item.buildItem!.itemType);
  assert.notEqual(replacement.questionId, item.questionId);
  assert.equal(replacement.wrongAttempts.size, 0);
  assert.equal(p.score, 0);
  assert.equal(b.score, 0);
  assertSupply(game);
});
test("carried reservations survive reconnect; permanent departure returns missing supply to connected friends", () => {
  const { manager, room, game, p, credentials, other } = setup("untimed", true);
  for (const slot of game.homestead.slots)
    slot.filled = slot.itemType !== "front_door";
  game.items.clear();
  game.tick(0, 5000);
  earn(game, p, 5100);
  manager.disconnect(room, p.id, "a", 5200);
  manager.resume(credentials, "replacement");
  assert.equal(p.carriedItem?.itemType, "front_door");
  manager.remove(room, p.id);
  game.tick(0, 6100);
  assert(room.players.has(other!.playerId));
  assert.equal(game.items.size, 1);
  assert.equal([...game.items.values()][0].buildItem?.itemType, "front_door");
});
test("all filled structures preserve a reachable door, front gate and dry approaches to every remaining slot", () => {
  const slots = createHomesteadSlots();
  for (const s of slots) s.filled = true;
  const reachable = reachableTiles((x, y, r) =>
    homesteadWalkable(x, y, slots, r),
  );
  assert(
    reachable.some((p) => p.x === 24 * TILE + 16 && p.y === 30 * TILE + 16),
    "house doorway remains reachable",
  );
  assert(
    reachable.some((p) => p.x === 24 * TILE + 16 && p.y === 36 * TILE + 16),
    "yard gate remains reachable",
  );
  for (const slot of slots) {
    slot.filled = false;
    assert(
      reachable.some(
        (p) => distanceToHomeSlot(p.x, p.y, slot) <= HOME_PLACE_RADIUS,
      ),
      `a completed homestead must leave an approach to ${slot.id}`,
    );
    slot.filled = true;
  }
});
test("a full 83-piece game awards only bank points + bonuses and stays open beyond its celebration", () => {
  const { game, p } = setup();
  let expected = 0,
    now = 4000;
  for (let step = 0; step < HOME_TOTAL; step++) {
    game.tick(0, now);
    assert(game.items.size > 0, `needed chest at step ${step}`);
    const { item } = earn(game, p, now + 1);
    expected += item.points;
    const target = game.homestead.slots.find(
      (s) => !s.filled && s.itemType === p.carriedItem!.itemType,
    )!;
    approach(game, p, target);
    game.tick(0, now + 4);
    expected += 10;
    assert.equal(p.carriedItem, null);
    assert.equal(p.score, expected);
    assertSupply(game);
    now += 600;
  }
  assert.equal(game.homestead.slots.filter((s) => s.filled).length, HOME_TOTAL);
  assert.notEqual(game.homestead.completedAt, null);
  assert.equal(game.phase, "playing");
  assert.equal(game.items.size, 0);
  const completedAt = game.homestead.completedAt!;
  game.tick(0, completedAt + HOME_CELEBRATION_MS - 1);
  assert.equal(game.phase, "playing");
  game.tick(0, completedAt + HOME_CELEBRATION_MS);
  assert.equal(game.phase, "playing");
  game.tick(0, completedAt + 60 * 60 * 1000);
  assert.equal(game.phase, "playing");
  assert.equal(game.endsAt, null);
  assert.equal(p.score, expected);
  const events = game.homestead.drainEvents();
  assert(events.completed);
  assert.equal(events.placements.length, HOME_TOTAL);
  assert(!game.homestead.drainEvents().completed);
  game.reset();
  assert.equal(game.mode, "homestead");
  assert.equal(game.homestead.slots.length, 0);
  game.start("untimed", now + 10000);
  assert.equal(game.homestead.slots.length, HOME_TOTAL);
  assert(game.homestead.slots.every((s) => !s.filled));
  assert.equal(p.score, 0);
  assert.equal(p.carriedItem, null);
});
test("completing a timed homestead cancels its deadline and lets children move and reconnect until everyone leaves", () => {
  for (const duration of [10, 15] as const) {
    const { manager, room, game, p, credentials } = setup(duration);
    const originalDeadline = game.endsAt!;
    for (const slot of game.homestead.slots)
      slot.filled = slot.itemType !== "front_door";
    game.items.clear();
    game.tick(0, 5000);
    earn(game, p, 5100);
    const door = game.homestead.slots.find((s) => !s.filled)!;
    approach(game, p, door);
    game.tick(0, 5200);
    assert.equal(game.endsAt, null);
    assert.equal(game.phase, "playing");
    Object.assign(p, { x: 784, y: 912 });
    game.input(p.id, { dx: 0, dy: 1 }, originalDeadline + 1000);
    game.tick(0.1, originalDeadline + 1000);
    assert(p.y > 912);
    assert(p.isMoving);
    assert.equal(game.phase, "playing");
    const score = p.score;
    manager.disconnect(room, p.id, "a", originalDeadline + 1100);
    manager.resume(credentials, "reconnected");
    assert.equal(
      manager.snapshot(room).homesteadSlots.filter((s) => s.filled).length,
      HOME_TOTAL,
    );
    assert.equal(p.score, score);
    assert.equal(game.phase, "playing");
    manager.remove(room, p.id);
    assert(!manager.rooms.has(room.code));
  }
});
test("10/15-minute deadlines end partial builds and reject late placements/answers; fishing and fortress actions are unavailable", () => {
  for (const duration of [10, 15] as const) {
    const { game, p } = setup(duration);
    assert.equal(game.endsAt, 3000 + duration * 60000);
    assert.throws(() => game.castFishing(p.id, 4000), /Sunny Meadow/);
    assert.throws(() => game.placeBlock(p.id, undefined, 4000), /Halloween/);
    const { item } = earn(game, p);
    game.tick(0, game.endsAt!);
    assert.equal(game.phase, "ended");
    assert.throws(
      () => game.placeHomeItem(p.id, undefined, game.endsAt! + 1),
      /selesai/,
    );
    assert.throws(
      () => game.answer(p.id, item.id, 0, game.endsAt! + 1),
      /selesai/,
    );
  }
});
