import { HOME_TOTAL } from "../shared/homestead.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import {
  BARNS,
  POOL,
  SEESAW,
  SLIDE,
  barnComplete,
  inRect,
} from "../shared/activities.js";
import { fishingSpotAt, reachableTiles } from "../shared/map.js";
import {
  HOME_CELEBRATION_MS,
  distanceToHomeSlot,
  overlapsHomeSlot,
} from "../shared/homestead.js";
import type { HomesteadSlot, Player } from "../shared/types.js";

function setup(complete = true, third = false) {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Alya", null, "a"),
    other = manager.join(room.code, "Bima", null, "b").credentials;
  const thirdMember = third
    ? manager.join(room.code, "Cici", null, "c").credentials
    : null;
  const game = room.game;
  game.mode = "homestead";
  game.start("untimed", 0);
  game.tick(0, 3001);
  if (complete) {
    for (const slot of game.homestead.slots) slot.filled = true;
    game.items.clear();
    game.homestead.completedAt = 4000;
    game.tick(0, 4000);
  }
  return {
    manager,
    room,
    credentials,
    other,
    game,
    p: room.players.get(credentials.playerId)!,
    b: room.players.get(other.playerId)!,
    c: thirdMember ? room.players.get(thirdMember.playerId)! : null,
  };
}
function approach(
  game: ReturnType<typeof setup>["game"],
  p: Player,
  slot: HomesteadSlot,
) {
  const point = reachableTiles(game.activities.walkable).find(
    (v) =>
      distanceToHomeSlot(v.x, v.y, slot) <= 50 &&
      !overlapsHomeSlot(v.x, v.y, slot) &&
      ![...game.players.values()].some(
        (other) =>
          other.id !== p.id &&
          other.connected &&
          Math.hypot(other.x - v.x, other.y - v.y) < 25,
      ),
  );
  assert(point, slot.id);
  Object.assign(p, point);
}

test("post-house pool, playground and 14 barn parts unlock once, without changing the larger house goal", () => {
  const { game, p } = setup(false);
  assert.equal(game.activities.publicState(), null);
  assert.throws(
    () => game.enterActivity(p.id, "swim", 4000),
    /Selesaikan rumah/,
  );
  assert.throws(() => game.castFishing(p.id, 4000), /Memancing tersedia/);
  for (const slot of game.homestead.slots) slot.filled = true;
  game.homestead.completedAt = 4000;
  game.items.clear();
  game.tick(0, 4000);
  assert.equal(game.activities.publicState()!.barnSlots.length, 14);
  assert.equal(game.homestead.slots.length, HOME_TOTAL);
  assert.equal(game.activities.animals.length, 0);
  game.tick(0, 5000);
  assert.equal(game.activities.publicState()!.barnSlots.length, 14);
  assert.equal(game.items.size, 0);
  game.tick(0, 4000 + HOME_CELEBRATION_MS + 1);
  assert(game.items.size > 0);
  assert(
    [...game.items.values()].every(
      (i) =>
        i.buildItem?.category === "yard" ||
        i.buildItem?.category === "furniture",
    ),
  );
});

test("swimming requires the pool entrance, confines movement to water, and exits to valid dry land without points", () => {
  const { game, p } = setup();
  assert.throws(() => game.enterActivity(p.id, "swim", 4100), /Dekati/);
  Object.assign(p, POOL.entry);
  game.enterActivity(p.id, "swim", 4100);
  assert(inRect(p.x, p.y, POOL));
  for (let i = 0; i < 100; i++) {
    game.input(p.id, { dx: 1, dy: -1 }, 4200 + i * 50);
    game.tick(0.1, 4200 + i * 50);
  }
  assert(p.x <= POOL.x + POOL.width - 18 && p.y >= POOL.y + 18);
  assert.equal(p.score, 0);
  assert.equal(p.answered, 0);
  assert.throws(
    () => game.mountRide(p.id, game.exploration.rides[0].id),
    /Selesaikan kegiatan/,
  );
  assert.throws(() => game.castFishing(p.id, 9300), /Selesaikan kegiatan/);
  game.leaveActivity(p.id, 9400);
  assert.equal(game.activities.actions.size, 0);
  assert(game.activities.walkable(p.x, p.y));
});

test("pool, playground and barn structures block pedestrians and mounts; entrances remain reachable", () => {
  const { game } = setup();
  for (const point of [POOL.entry, SLIDE.entry, SLIDE.exit, ...SEESAW.entries])
    assert(game.activities.walkable(point.x, point.y), JSON.stringify(point));
  assert.equal(game.activities.walkable(POOL.x + 60, POOL.y + 60), false);
  assert.equal(game.activities.walkable(SLIDE.top.x, SLIDE.top.y), false);
  const all = game.activities.construction.slots;
  for (const slot of all) slot.filled = true;
  for (const slot of all) {
    const land = reachableTiles(game.activities.walkable);
    assert(
      land.some((p) => distanceToHomeSlot(p.x, p.y, slot) <= 58),
      slot.id,
    );
  }
});

test("slide is exclusive and server-driven through climb, raised-hands slide and automatic safe exit", () => {
  const { game, p, b } = setup();
  Object.assign(p, SLIDE.entry);
  Object.assign(b, SLIDE.entry);
  game.enterActivity(p.id, "slide", 4100);
  assert.throws(
    () => game.enterActivity(b.id, "slide", 4100),
    /Tunggu giliran/,
  );
  game.input(p.id, { dx: -1, dy: 1 }, 5500);
  game.tick(0.05, 5500);
  const action = game.activities.actions.get(p.id)!;
  assert.equal(action.phase, "climbing");
  assert(action.lift > 0);
  assert(p.x > SLIDE.entry.x);
  game.tick(0.05, 4100 + SLIDE.climbMs + 300);
  assert.equal(action.phase, "sliding");
  assert(action.lift > 0);
  game.tick(0.05, 4100 + SLIDE.climbMs + SLIDE.slideMs + 1);
  assert.equal(game.activities.actions.has(p.id), false);
  assert.equal(p.x, SLIDE.exit.x);
  assert(game.activities.walkable(p.x, p.y));
  assert.equal(p.score, 0);
});

test("seesaw waits for two distinct players, animates opposite seats, rejects a third and waits when one leaves", () => {
  const { game, p, b, c, manager, room } = setup(true, true);
  Object.assign(p, SEESAW.entries[0]);
  game.enterActivity(p.id, "seesaw", 4100);
  game.tick(0.1, 5000);
  assert.equal(game.activities.actions.get(p.id)!.phase, "waiting");
  assert.equal(game.activities.actions.get(p.id)!.lift, 0);
  Object.assign(b, SEESAW.entries[1]);
  game.enterActivity(b.id, "seesaw", 5100);
  game.tick(0.05, 5500);
  const left = game.activities.actions.get(p.id)!,
    right = game.activities.actions.get(b.id)!;
  assert.equal(left.phase, "playing");
  assert(Math.abs(left.lift) > 1);
  assert.equal(left.lift, -right.lift);
  Object.assign(c!, SEESAW.entries[0]);
  assert.throws(() => game.enterActivity(c!.id, "seesaw", 5501), /penuh/);
  game.leaveActivity(b.id, 5600);
  assert.equal(left.phase, "waiting");
  assert.equal(left.lift, 0);
  assert.equal(game.activities.seesawStartedAt, null);
  Object.assign(b, SEESAW.entries[1]);
  game.enterActivity(b.id, "seesaw", 5700);
  assert.equal(left.phase, "playing");
  manager.disconnect(room, b.id, "b", 5800);
  assert.equal(left.phase, "waiting");
  assert.equal(game.activities.actions.has(b.id), false);
});

test("independent barn completion spawns chickens then cows, conserves material supply, and leaves free play open", () => {
  const { game, p } = setup();
  // Focus this rule test on barns; furnishing is covered independently.
  game.activities.construction.slots
    .filter((s) => s.category === "furniture")
    .forEach((s) => (s.filled = true));
  let now = 13000,
    expected = 0;
  for (const kind of ["chicken", "cow"] as const) {
    const barn = BARNS[kind];
    for (let step = 0; step < (kind === "chicken" ? 6 : 8); step++) {
      game.tick(0, now);
      const item = [...game.items.values()].find(
        (i) => i.buildItem?.itemType === barn.itemType,
      );
      assert(item, `${kind} ${step}`);
      Object.assign(p, { x: item.x, y: item.y });
      const q = game.lock(p.id, item.id, now + 1);
      assert.equal("correctIndex" in q.question, false);
      const answer = game.bank.find(
        (q) => q.id === item.questionId,
      )!.correctIndex;
      game.answer(p.id, item.id, answer, now + 2);
      expected += item.points;
      assert.throws(
        () =>
          game.lock(p.id, [...game.items.values()][0]?.id ?? "none", now + 3),
        /Pasang bahan|Peti sudah/,
      );
      const slot = game.activities.construction.slots.find(
        (s) => !s.filled && s.itemType === barn.itemType,
      )!;
      approach(game, p, slot);
      game.tick(0, now + 4);
      expected += 10;
      assert.equal(p.carriedItem, null);
      const remaining = game.activities.construction.slots.filter(
        (s) => !s.filled && s.itemType === barn.itemType,
      ).length;
      assert(
        [...game.items.values()].filter(
          (i) => i.buildItem?.itemType === barn.itemType,
        ).length <= remaining,
      );
      now += 600;
    }
    assert(barnComplete(kind, game.activities.construction.slots));
    assert.equal(
      game.activities.animals.filter((a) => a.kind === kind).length,
      barn.count,
    );
    if (kind === "chicken")
      assert.equal(
        game.activities.animals.filter((a) => a.kind === "cow").length,
        0,
      );
  }
  assert.equal(game.activities.animals.length, 7);
  assert.equal(p.score, expected);
  assert.equal(p.answered, 14);
  assert.equal(game.homestead.slots.length, HOME_TOTAL);
  assert.equal(game.homestead.completedAt, 4000);
  assert.equal(game.items.size, 0);
  for (let i = 0; i < 40; i++) game.tick(0.1, now + i * 100);
  assert.equal(game.activities.animals.length, 7);
  assert.equal(game.phase, "playing");
  assert.equal(game.endsAt, null);
  for (const a of game.activities.animals)
    assert(inRect(a.x, a.y, BARNS[a.kind].pen));
});

test("barn chests preserve per-player three-attempt blocks and recycle only an all-blocked chest", () => {
  const { game, p, b } = setup();
  game.tick(0, 13000);
  const item = [...game.items.values()][0],
    wrong =
      (game.bank.find((q) => q.id === item.questionId)!.correctIndex + 1) % 3;
  for (const player of [p, b]) {
    Object.assign(player, { x: item.x, y: item.y });
    for (let i = 0; i < 3; i++) {
      game.lock(player.id, item.id, 13010 + i);
      game.answer(player.id, item.id, wrong, 13010 + i);
    }
  }
  assert.throws(() => game.lock(p.id, item.id, 13100), /3 kali/);
  game.tick(0, 14000);
  game.tick(0, 17501);
  assert.equal(game.items.has(item.id), false);
  assert(
    [...game.items.values()].some(
      (i) => i.buildItem?.itemType === item.buildItem?.itemType,
    ),
  );
});

test("post-house fishing has a real bite window, validates owner and catches once without a question or learning points", () => {
  const { game, p, b } = setup();
  const shore = reachableTiles(game.activities.walkable).find((v) =>
    fishingSpotAt(v.x, v.y),
  );
  assert(shore);
  Object.assign(p, shore);
  const cast = game.castFishing(p.id, 4100);
  assert.equal(cast.freePlay, true);
  assert.throws(
    () => game.reelFreeFishing(p.id, cast.id, 4200),
    /Tunggu pelampung/,
  );
  assert.throws(
    () => game.reelFreeFishing(b.id, cast.id, 4200),
    /Pancing sudah/,
  );
  const bite = game.fishing.sessions.get(p.id)!.biteAt;
  assert.throws(
    () => game.hookFishing(p.id, cast.id, bite),
    /Petualangan belum/,
  );
  const result = game.reelFreeFishing(p.id, cast.id, bite + 1);
  assert.equal(result.points, 0);
  assert.equal("question" in result, false);
  assert.equal(p.fishCaught, 1);
  assert.equal(p.score, 0);
  assert.equal(p.answered, 0);
  assert.throws(
    () => game.reelFreeFishing(p.id, cast.id, bite + 2),
    /Pancing sudah/,
  );
});

test("disconnect and reset release activities while reconnect retains barn progress and animals", () => {
  const { game, p, manager, room, credentials } = setup();
  for (const slot of game.activities.construction.slots.filter(
    (s) => s.itemType === "chicken_barn_part",
  ))
    slot.filled = true;
  game.tick(0, 4100);
  Object.assign(p, POOL.entry);
  game.enterActivity(p.id, "swim", 4200);
  manager.disconnect(room, p.id, "a", 4300);
  assert.equal(game.activities.actions.has(p.id), false);
  manager.resume(credentials, "a-new");
  assert.equal(game.activities.animals.length, 4);
  assert(game.activities.walkable(p.x, p.y));
  game.reset();
  assert.equal(game.activities.publicState(), null);
  assert.equal(game.activities.animals.length, 0);
});

test("new barn walls relocate deer and parked rides to valid land instead of trapping them", () => {
  const { game } = setup();
  const slot = game.activities.construction.slots[0];
  const deer = game.exploration.deer[0],
    ride = game.exploration.rides[0];
  Object.assign(deer, { x: slot.tileX * 32 + 32, y: slot.tileY * 32 + 32 });
  Object.assign(ride, { x: deer.x, y: deer.y });
  slot.filled = true;
  game.tick(0, 4100);
  assert(game.activities.walkable(deer.x, deer.y));
  assert(game.activities.walkable(ride.x, ride.y));
  assert(!overlapsHomeSlot(deer.x, deer.y, slot));
  assert(!overlapsHomeSlot(ride.x, ride.y, slot));
});
