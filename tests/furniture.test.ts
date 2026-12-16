import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import { createFurnitureSlots, FURNITURE_TOTAL } from "../shared/furniture.js";
import {
  BUILD_ITEMS,
  HOME_TOTAL,
  HOME_CELEBRATION_MS,
  HOUSE,
  HOUSE_ROOMS,
  buildItem,
  distanceToHomeSlot,
  houseRoomAt,
  overlapsHomeSlot,
  slotCenter,
  slotSize,
} from "../shared/homestead.js";
import { POOL, SLIDE, SEESAW } from "../shared/activities.js";
import { reachableTiles, TILE } from "../shared/map.js";
import type { HomesteadSlot, Player } from "../shared/types.js";

function setup(complete = true) {
  const manager = new RoomManager();
  const { room, credentials } = manager.create("Alya", null, "a");
  const other = manager.join(room.code, "Bima", null, "b").credentials;
  const game = room.game;
  game.mode = "homestead";
  game.start("untimed", 0);
  game.tick(0, 3001);
  const p = room.players.get(credentials.playerId)!,
    b = room.players.get(other.playerId)!;
  Object.assign(p, { x: 1280, y: 1280 });
  Object.assign(b, { x: 1344, y: 1280 });
  if (complete) {
    game.homestead.slots.forEach((s) => (s.filled = true));
    game.items.clear();
    game.homestead.completedAt = 4000;
    game.tick(0, 4000);
  }
  return { manager, room, game, p, b, credentials, other };
}
type Game = ReturnType<typeof setup>["game"];
function approach(game: Game, p: Player, slot: HomesteadSlot) {
  const point = reachableTiles(game.activities.walkable).find(
    (v) =>
      distanceToHomeSlot(v.x, v.y, slot) <= 50 &&
      (!BUILD_ITEMS[slot.itemType].solid || !overlapsHomeSlot(v.x, v.y, slot)),
  );
  assert(point, slot.id);
  Object.assign(p, point);
}
function onlyFurniture(game: Game) {
  game.activities.construction.slots
    .filter((s) => s.category !== "furniture")
    .forEach((s) => (s.filled = true));
  game.items.clear();
  game.tick(0, 4001 + HOME_CELEBRATION_MS);
}

test("the larger 15×15 house has five connected rooms and 18 furniture spots entirely inside their matching rooms", () => {
  const { game } = setup(false);
  assert.equal(HOUSE.width, 15);
  assert.equal(HOUSE.height, 15);
  assert.equal(game.homestead.slots.length, HOME_TOTAL);
  assert.equal(HOME_TOTAL, 83);
  assert.equal(HOUSE_ROOMS.length, 5);
  const slots = createFurnitureSlots();
  assert.equal(slots.length, FURNITURE_TOTAL);
  assert.equal(FURNITURE_TOTAL, 18);
  assert.equal(new Set(slots.map((s) => s.id)).size, slots.length);
  assert.deepEqual(
    slots.filter((s) => s.itemType === "bed").map((s) => s.roomId),
    ["bedroom_one", "bedroom_two"],
  );
  for (const slot of slots) {
    const { width, height } = slotSize(slot);
    for (let y = slot.tileY; y < slot.tileY + height; y++)
      for (let x = slot.tileX; x < slot.tileX + width; x++)
        assert.equal(
          houseRoomAt(x * TILE + 16, y * TILE + 16)?.id,
          slot.roomId,
          slot.id,
        );
  }
  assert.equal(game.activities.publicState(), null);
  assert(
    [...game.items.values()].every(
      (i) => i.buildItem?.category !== "furniture",
    ),
  );
});

test("furniture appears after house completion, and new chests preview exact furniture or barn rewards after celebration", () => {
  const { game, manager, room } = setup();
  const state = manager.snapshot(room);
  assert.equal(state.homesteadActivities!.furnitureSlots.length, 18);
  assert.equal(state.homesteadActivities!.barnSlots.length, 14);
  assert.equal(game.items.size, 0);
  game.tick(0, 4001 + HOME_CELEBRATION_MS);
  assert.equal(game.items.size, 12);
  for (const type of ["chicken_barn_part", "cow_barn_part"])
    assert(
      [...game.items.values()].some((i) => i.buildItem?.itemType === type),
      type,
    );
  assert(
    [...game.items.values()].some((i) => i.buildItem?.category === "furniture"),
  );
  for (const item of manager.snapshot(room).items) {
    assert(item.buildItem?.label);
    assert.equal("questionId" in item, false);
    assert.equal("correctIndex" in item, false);
  }
});

test("a whole 18-piece furnishing game conserves rewards, auto-places matching items, scores once, and keeps exploration open", () => {
  const { game, p } = setup();
  onlyFurniture(game);
  let now = 13000,
    expectedScore = 0;
  for (let i = 0; i < FURNITURE_TOTAL; i++) {
    const chest = [...game.items.values()][0];
    assert.equal(chest.buildItem?.category, "furniture");
    Object.assign(p, { x: chest.x, y: chest.y });
    const payload = game.lock(p.id, chest.id, now);
    assert.equal("correctIndex" in payload.question, false);
    const question = game.bank.find((q) => q.id === chest.questionId)!;
    const result = game.answer(p.id, chest.id, question.correctIndex, now + 1);
    assert.deepEqual(result.earnedItem, chest.buildItem);
    const next = [...game.items.values()][0];
    if (next) {
      Object.assign(p, { x: next.x, y: next.y });
      assert.throws(() => game.lock(p.id, next.id, now + 2), /Pasang bahan/);
    }
    const slot = game.activities.construction.slots.find(
      (s) => !s.filled && s.itemType === chest.buildItem!.itemType,
    )!;
    assert(slot);
    approach(game, p, slot);
    game.tick(0, now + 3);
    assert(slot.filled, slot.id);
    assert.equal(p.carriedItem, null);
    expectedScore += chest.points + 10;
    assert.equal(p.score, expectedScore);
    assert.throws(() => game.placeHomeItem(p.id, slot.id, now + 4), /bahan/);
    now += 600;
    game.tick(0, now);
    for (const type of Object.keys(BUILD_ITEMS)) {
      const remaining = game.activities.construction.slots.filter(
        (s) => !s.filled && s.itemType === type,
      ).length;
      const promised = [...game.items.values()].filter(
        (i) => i.buildItem?.itemType === type,
      ).length;
      assert(promised <= remaining, type);
    }
  }
  assert.equal(
    game.activities.publicState()!.furnitureSlots.filter((s) => s.filled)
      .length,
    18,
  );
  assert.equal(p.correct, 18);
  assert.equal(game.items.size, 0);
  game.tick(0, now + 3600000);
  assert.equal(game.phase, "playing");
  assert.equal(game.endsAt, null);
});

test("furniture rejects the wrong slot, distant placement, and placing solid furniture under another player", () => {
  const { game, p, b } = setup();
  const bed = game.activities.construction.slots.find(
    (s) => s.itemType === "bed",
  )!;
  const sofa = game.activities.construction.slots.find(
    (s) => s.itemType === "sofa",
  )!;
  p.carriedItem = buildItem("bed");
  assert.throws(() => game.placeHomeItem(p.id, bed.id, 5000), /cocok/);
  approach(game, p, sofa);
  assert.throws(() => game.placeHomeItem(p.id, sofa.id, 5000), /cocok/);
  approach(game, p, bed);
  Object.assign(b, slotCenter(bed));
  game.tick(0, 5000);
  assert.equal(bed.filled, false);
  assert(p.carriedItem);
  Object.assign(b, { x: 1344, y: 1280 });
  game.tick(0, 5001);
  assert.equal(bed.filled, true);
  assert.equal(p.carriedItem, null);
  assert.equal(p.score, 10);
});

test("a rug can be auto-placed under its carrier and stays walkable", () => {
  const { game, p } = setup();
  const rug = game.activities.construction.slots.find(
    (s) => s.itemType === "rug",
  )!;
  Object.assign(p, slotCenter(rug));
  p.carriedItem = buildItem("rug");
  game.tick(0, 5000);
  assert(rug.filled);
  assert.equal(p.carriedItem, null);
  assert.equal(p.score, 10);
  assert(game.activities.walkable(p.x, p.y));
});

test("fully furnished rooms, house doors, all building approaches and outdoor activity entrances stay reachable", () => {
  const { game } = setup();
  const all = game.activities.construction.slots;
  all.forEach((s) => (s.filled = true));
  const land = reachableTiles(game.activities.walkable);
  for (const room of HOUSE_ROOMS)
    assert(
      land.some((p) => houseRoomAt(p.x, p.y)?.id === room.id),
      room.id,
    );
  for (const door of game.homestead.slots.filter((s) =>
    ["room_door", "front_door", "gate"].includes(s.itemType),
  ))
    assert(
      land.some((p) => distanceToHomeSlot(p.x, p.y, door) === 0),
      door.id,
    );
  for (const slot of [...game.homestead.slots, ...all])
    assert(
      land.some((p) => distanceToHomeSlot(p.x, p.y, slot) <= 58),
      slot.id,
    );
  for (const p of [POOL.entry, SLIDE.entry, SLIDE.exit, ...SEESAW.entries])
    assert(
      land.some((v) => Math.hypot(v.x - p.x, v.y - p.y) < 32),
      JSON.stringify(p),
    );
});

test("three wrong furniture answers block only the player; another player can earn it and progress survives reconnect and late join", () => {
  const { game, p, b, manager, room, credentials } = setup();
  onlyFurniture(game);
  const chest = [...game.items.values()][0];
  const question = game.bank.find((q) => q.id === chest.questionId)!;
  Object.assign(p, { x: chest.x, y: chest.y });
  for (let i = 0; i < 3; i++) {
    game.lock(p.id, chest.id, 13000 + i * 2);
    assert.equal(
      game.answer(
        p.id,
        chest.id,
        (question.correctIndex + 1) % 3,
        13001 + i * 2,
      ).correct,
      false,
    );
  }
  assert.throws(() => game.lock(p.id, chest.id, 13010), /3 kali/);
  Object.assign(b, { x: chest.x, y: chest.y });
  game.lock(b.id, chest.id, 13011);
  game.answer(b.id, chest.id, question.correctIndex, 13012);
  const slot = game.activities.construction.slots.find(
    (s) => s.itemType === b.carriedItem!.itemType,
  )!;
  approach(game, b, slot);
  game.tick(0, 13013);
  assert(slot.filled);
  manager.disconnect(room, p.id, "a", 13014);
  manager.resume(credentials, "a-resumed");
  const late = manager.join(room.code, "Cici", null, "c");
  assert.equal(
    manager
      .snapshot(late.room)
      .homesteadActivities!.furnitureSlots.find((s) => s.id === slot.id)!
      .filled,
    true,
  );
  assert.equal(game.homestead.slots.filter((s) => s.filled).length, 83);
  assert.equal(game.phase, "playing");
});
