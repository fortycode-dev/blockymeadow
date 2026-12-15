import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import {
  fortressWalkable,
  inFortressArea,
  insideFortress,
} from "../shared/fortress.js";
import { TILE, SPEED, waterAt } from "../shared/map.js";

function setup(mode: "halloween" | "meadow" = "halloween") {
  const manager = new RoomManager();
  const { room, credentials } = manager.create("Alya", null, "a");
  room.game.mode = mode;
  room.game.start(3, 0);
  room.game.tick(0, 3001);
  const p = room.players.get(credentials.playerId)!;
  return { manager, room, game: room.game, p, credentials };
}
function answerChest(
  game: ReturnType<typeof setup>["game"],
  p: ReturnType<typeof setup>["p"],
  correct = true,
) {
  const item = [...game.items.values()][0];
  Object.assign(p, { x: item.x, y: item.y });
  game.lock(p.id, item.id, 4000);
  const q = game.bank.find((q) => q.id === item.questionId)!;
  return {
    item,
    result: game.answer(
      p.id,
      item.id,
      correct ? q.correctIndex : (q.correctIndex + 1) % 3,
      4001,
    ),
  };
}

test("Halloween has 20 valid wall slots with one safe gate, 2–4 zombies, and chests outside the footprint", () => {
  const { game } = setup();
  assert.equal(game.fortress.slots.length, 20);
  assert.equal(game.fortress.slots.filter((s) => s.gate).length, 1);
  assert(
    game.fortress.zombies.length >= 2 && game.fortress.zombies.length <= 4,
  );
  for (const s of game.fortress.slots)
    assert(
      fortressWalkable(
        s.tileX * TILE + 16,
        s.tileY * TILE + 16,
        game.fortress.slots,
      ),
    );
  for (const item of game.items.values())
    assert(!inFortressArea(item.x, item.y, 32));
});
test("one correct chest earns one block; carrying blocks other chest locks but not movement; nearby placement is automatic and scores once", () => {
  const { game, p } = setup();
  const { item, result } = answerChest(game, p);
  assert.equal(result.earnedBlock, true);
  assert(p.hasBlock);
  assert.equal(p.score, item.points);
  const next = [...game.items.values()][0];
  Object.assign(p, { x: next.x, y: next.y });
  assert.throws(() => game.lock(p.id, next.id, 4010), /Bawa balok/);
  const slot = game.fortress.slots[0];
  Object.assign(p, { x: slot.tileX * TILE + 16, y: slot.tileY * TILE - 18 });
  game.input(p.id, { dx: 1, dy: 0 }, 4050);
  game.tick(0.05, 4050);
  assert(p.x > slot.tileX * TILE + 16);
  assert.equal(p.hasBlock, false);
  assert.equal(p.score, item.points + 5);
  assert.equal(game.fortress.slots.filter((s) => s.filled).length, 1);
  game.tick(0.05, 4100);
  assert.equal(p.score, item.points + 5);
  assert.throws(() => game.placeBlock(p.id, slot.id, 4110), /balok/);
});
test("wrong answers keep the existing per-player three-attempt rule and never award a block", () => {
  const { game, p, room, manager } = setup();
  game.reset();
  const joined = manager.join(room.code, "Bima", null, "b");
  game.start(3, 0);
  game.tick(0, 3001);
  const item = [...game.items.values()][0],
    q = game.bank.find((q) => q.id === item.questionId)!;
  Object.assign(p, { x: item.x, y: item.y });
  for (let i = 0; i < 3; i++) {
    game.lock(p.id, item.id, 4000 + i * 2);
    const r = game.answer(
      p.id,
      item.id,
      (q.correctIndex + 1) % 3,
      4001 + i * 2,
    );
    assert(!r.earnedBlock);
  }
  assert(!p.hasBlock);
  assert.equal(p.score, 0);
  assert.throws(() => game.lock(p.id, item.id, 4010), /3 kali/);
  const b = room.players.get(joined.credentials.playerId)!;
  Object.assign(b, { x: item.x, y: item.y });
  game.lock(b.id, item.id, 4011);
  game.answer(b.id, item.id, q.correctIndex, 4012);
  assert(b.hasBlock);
});
test("placing is proximity-checked, atomic, and cannot trap any player on a wall", () => {
  const { game, p, room, manager } = setup();
  game.reset();
  const joined = manager.join(room.code, "Bima", null, "b");
  game.start(3, 0);
  game.tick(0, 3001);
  const b = room.players.get(joined.credentials.playerId)!,
    slot = game.fortress.slots[0];
  p.hasBlock = true;
  b.hasBlock = true;
  Object.assign(p, { x: 80, y: 80 });
  assert.throws(() => game.placeBlock(p.id, slot.id, 4000), /Dekati/);
  Object.assign(p, { x: slot.tileX * TILE + 16, y: slot.tileY * TILE - 18 });
  Object.assign(b, { x: slot.tileX * TILE + 16, y: slot.tileY * TILE + 16 });
  assert.throws(() => game.placeBlock(p.id, slot.id, 4001), /Dekati/);
  Object.assign(b, { x: p.x, y: p.y });
  game.placeBlock(p.id, slot.id, 4002);
  assert.throws(() => game.placeBlock(b.id, slot.id, 4003), /Dekati/);
  assert(b.hasBlock);
  assert.equal(b.score, 0);
  assert.equal(p.score, 5);
});
test("solid walls stop both sides' movement; only children can pass a filled glowing gate", () => {
  const { game, p } = setup();
  const wall = game.fortress.slots[0],
    gate = game.fortress.slots.find((s) => s.gate)!;
  wall.filled = true;
  gate.filled = true;
  const x = wall.tileX * TILE + 16,
    y = wall.tileY * TILE + 16;
  assert(!fortressWalkable(x, y, game.fortress.slots));
  assert(!fortressWalkable(x, y, game.fortress.slots, true));
  assert(
    fortressWalkable(
      gate.tileX * TILE + 16,
      gate.tileY * TILE + 16,
      game.fortress.slots,
    ),
  );
  assert(
    !fortressWalkable(
      gate.tileX * TILE + 16,
      gate.tileY * TILE + 16,
      game.fortress.slots,
      true,
    ),
  );
  Object.assign(p, { x, y: wall.tileY * TILE - 11 });
  game.input(p.id, { dx: 0, dy: 1 }, 4000);
  game.tick(0.1, 4000);
  assert(p.y < wall.tileY * TILE - 10);
});
test("fortress completion moves interior zombies outside, clears extra carried blocks, permits more chests and stays playable with items left", () => {
  const { game, p } = setup();
  const last = game.fortress.slots.find((s) => s.gate)!;
  for (const slot of game.fortress.slots) slot.filled = slot !== last;
  const zombie = game.fortress.zombies[0];
  Object.assign(zombie, { x: 752, y: 752 });
  p.hasBlock = true;
  Object.assign(p, { x: last.tileX * TILE + 16, y: last.tileY * TILE + 16 });
  game.tick(0, 4000);
  assert(game.fortress.complete);
  assert(!insideFortress(zombie.x, zombie.y));
  assert(!p.hasBlock);
  assert.equal(game.phase, "playing");
  const { result } = answerChest(game, p);
  assert(!result.earnedBlock);
  assert(!p.hasBlock);
  const events = game.fortress.drainEvents();
  assert(events.completed);
  assert.equal(events.placements.length, 1);
  assert(!game.fortress.drainEvents().completed);
});
test("last chest does not end Halloween before its final block is placed; completion with empty chests ends the match", () => {
  const { game, p } = setup();
  const final = game.fortress.slots.find((s) => s.gate)!;
  for (const s of game.fortress.slots) s.filled = s !== final;
  const item = [...game.items.values()][0];
  game.items = new Map([[item.id, item]]);
  answerChest(game, p);
  assert.equal(game.phase, "playing");
  assert(p.hasBlock);
  Object.assign(p, { x: final.tileX * TILE + 16, y: final.tileY * TILE + 16 });
  game.tick(0, 4500);
  assert.equal(game.phase, "ended");
  assert(game.fortress.complete);
});
test("unfinished fortress ends on time; rematch resets all Halloween state and retains selected mode", () => {
  const { game, p } = setup();
  p.hasBlock = true;
  game.fortress.slots[0].filled = true;
  game.tick(0, 183001);
  assert.equal(game.phase, "ended");
  game.reset();
  assert.equal(game.mode, "halloween");
  assert.equal(game.fortress.slots.length, 0);
  assert(!p.hasBlock);
  game.start(3, 200000);
  assert.equal(game.fortress.slots.length, 20);
  assert(game.fortress.slots.every((s) => !s.filled));
  assert.equal(p.score, 0);
  assert(!p.hasBlock);
});
test("zombies move slowly around a pond without crossing water; a touch only says Boo and pauses for two seconds", () => {
  const { game, p } = setup();
  const z = game.fortress.zombies[0];
  game.fortress.zombies = [z];
  Object.assign(z, { x: 272, y: 464 });
  Object.assign(p, { x: 560, y: 464, score: 70 });
  let travelled = 0;
  for (let i = 0; i < 500; i++) {
    const old = { x: z.x, y: z.y };
    game.fortress.tick(0.05, 4000 + i * 50);
    const distance = Math.hypot(z.x - old.x, z.y - old.y);
    travelled += distance;
    assert(distance <= SPEED * 0.38 * 0.05 + 0.001);
    assert(!waterAt(Math.floor(z.x / TILE), Math.floor(z.y / TILE)));
  }
  assert(
    travelled > 200,
    "zombie must navigate instead of freezing against the pond",
  );
  assert(
    Math.hypot(z.x - p.x, z.y - p.y) < 45,
    "zombie should reach the far shore via a valid route",
  );
  Object.assign(z, { x: p.x - 5, y: p.y, pausedUntil: 0 });
  game.fortress.tick(0, 40000);
  assert.equal(z.pausedUntil, 42000);
  assert.equal(p.score, 70);
  assert.equal(p.answered, 0);
  assert(game.fortress.drainEvents().boos.length > 0);
  const x = z.x,
    y = z.y;
  game.fortress.tick(0.1, 41000);
  assert.equal(z.x, x);
  assert.equal(z.y, y);
});
test("a complete fortress protects its interior and the gate from zombies", () => {
  const { game, p } = setup();
  game.fortress.complete = true;
  for (const s of game.fortress.slots) s.filled = true;
  Object.assign(p, { x: 784, y: 784 });
  const z = game.fortress.zombies[0];
  game.fortress.zombies = [z];
  Object.assign(z, { x: 784, y: 900 });
  for (let i = 0; i < 160; i++) {
    game.fortress.tick(0.05, 5000 + i * 50);
    assert(!insideFortress(z.x, z.y));
  }
  assert.equal(game.fortress.drainEvents().boos.length, 0);
});
test("carried block survives authenticated reconnect and Classic retains fishing with no fortress or block restrictions", () => {
  const { game, p, room, manager, credentials } = setup();
  p.hasBlock = true;
  manager.disconnect(room, p.id, "a", 4000);
  manager.resume(credentials, "replacement");
  assert(p.hasBlock);
  assert.throws(() => game.castFishing(p.id, 4100), /Sunny Meadow/);
  const classic = setup("meadow");
  assert.equal(classic.game.fortress.slots.length, 0);
  const { result } = answerChest(classic.game, classic.p);
  assert(!result.earnedBlock);
  assert(!classic.p.hasBlock);
  Object.assign(classic.p, { x: 272, y: 464 });
  assert(classic.game.castFishing(classic.p.id, 5000));
});
