import { test } from "node:test";
import assert from "node:assert/strict";
import { RoomManager } from "../server/src/RoomManager.js";
import { homesteadWalkable, inHomesteadArea } from "../shared/homestead.js";
import {
  BOW_COOLDOWN_MS,
  DEER_RESPAWN_MS,
  RIDE_INFO,
} from "../shared/exploration.js";
import type { GameMode } from "../shared/types.js";

function setup(complete = true, mode: GameMode = "homestead") {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Alya", null, "a");
  const other = manager.join(room.code, "Bima", null, "b").credentials;
  const game = room.game;
  game.mode = mode;
  game.start(mode === "homestead" ? "untimed" : 3, 0);
  game.tick(0, 3001);
  if (complete && mode === "homestead") {
    for (const slot of game.homestead.slots) slot.filled = true;
    game.homestead.completedAt = 4000;
    game.tick(0, 4000);
  }
  return {
    manager,
    room,
    game,
    p: room.players.get(credentials.playerId)!,
    b: room.players.get(other.playerId)!,
    credentials,
    other,
  };
}
test("horses, bikes and deer unlock only after the full Homestead is complete, with valid spawns and enough rides for four children", () => {
  for (const mode of ["meadow", "halloween", "homestead"] as const) {
    const { game, p } = setup(false, mode);
    assert.equal(game.exploration.rides.length, 0);
    assert.equal(game.exploration.deer.length, 0);
    assert.throws(() => game.mountRide(p.id, "anything"), /Selesaikan rumah/);
    assert.throws(() => game.shootDeer(p.id), /Selesaikan rumah/);
  }
  const { game } = setup();
  assert.equal(
    game.exploration.rides.filter((r) => r.kind === "horse").length,
    4,
  );
  assert.equal(
    game.exploration.rides.filter((r) => r.kind === "bike").length,
    4,
  );
  assert.equal(game.exploration.deer.length, 6);
  for (const object of [...game.exploration.rides, ...game.exploration.deer])
    assert(game.activities.walkable(object.x, object.y));
  for (const deer of game.exploration.deer)
    assert(!inHomesteadArea(deer.x, deer.y));
  game.tick(0, 4100);
  assert.equal(game.exploration.rides.length, 8);
  assert.equal(game.exploration.deer.length, 6);
});
test("mounting validates proximity and ownership; two children cannot own one ride and can ride separate horses", () => {
  const { game, p, b } = setup(),
    horse = game.exploration.rides[0],
    another = game.exploration.rides[1];
  assert.throws(() => game.mountRide(p.id, horse.id), /Dekati/);
  assert.throws(() => game.mountRide(p.id, "not-a-ride"), /muncul/);
  Object.assign(p, { x: horse.x, y: horse.y });
  Object.assign(b, { x: horse.x, y: horse.y });
  game.mountRide(p.id, horse.id);
  assert.equal(p.rideId, horse.id);
  assert.equal(horse.riderId, p.id);
  assert.throws(() => game.mountRide(b.id, horse.id), /Teman sedang/);
  assert.equal(b.rideId, null);
  assert.throws(() => game.mountRide(p.id, another.id), /Turun dahulu/);
  Object.assign(b, { x: another.x, y: another.y });
  game.mountRide(b.id, another.id);
  assert.equal(another.riderId, b.id);
});
test("horse/bike speeds are server-controlled, normalize diagonals and keep vehicle positions synchronized", () => {
  for (const kind of ["horse", "bike"] as const) {
    const { game, p } = setup(),
      ride = game.exploration.rides.find((r) => r.kind === kind)!;
    Object.assign(ride, { x: 784, y: 1232 });
    Object.assign(p, { x: 784, y: 1232 });
    game.mountRide(p.id, ride.id);
    game.input(p.id, { dx: 1, dy: 1, speed: 99999 } as any, 4100);
    game.tick(0.1, 4100);
    assert(
      Math.abs(
        Math.hypot(p.x - 784, p.y - 1232) - RIDE_INFO[kind].speed * 0.1,
      ) < 0.001,
    );
    assert.equal(ride.x, p.x);
    assert.equal(ride.y, p.y);
    assert.equal(ride.direction, p.direction);
    game.dismountRide(p.id);
    assert.equal(p.rideId, null);
    assert.equal(ride.riderId, null);
    assert(homesteadWalkable(p.x, p.y, game.homestead.slots));
  }
});
test("mounted children cannot ride through ponds or built walls", () => {
  const { game, p } = setup(),
    horse = game.exploration.rides[0];
  Object.assign(horse, { x: 272, y: 464 });
  Object.assign(p, { x: 272, y: 464 });
  game.mountRide(p.id, horse.id);
  for (let i = 0; i < 30; i++) {
    game.input(p.id, { dx: 1, dy: 0 }, 4100 + i * 50);
    game.tick(0.05, 4100 + i * 50);
    assert(homesteadWalkable(p.x, p.y, game.homestead.slots));
  }
  assert(p.x < 288);
  game.dismountRide(p.id);
  const wall = game.homestead.slots.find((s) => s.itemType === "wood_wall")!;
  const blocked = { x: wall.tileX * 32 + 16, y: wall.tileY * 32 + 16 };
  Object.assign(horse, blocked);
  Object.assign(p, blocked);
  assert.throws(() => game.mountRide(p.id, horse.id), /lapang/);
});
test("disconnect/remove release ride ownership safely; reconnect retains hunt counts and can mount again", () => {
  const { manager, room, game, p, credentials } = setup(),
    horse = game.exploration.rides[0];
  Object.assign(p, { x: horse.x, y: horse.y, deerHunted: 3 });
  game.mountRide(p.id, horse.id);
  manager.disconnect(room, p.id, "a", 4100);
  assert.equal(horse.riderId, null);
  assert.equal(p.rideId, null);
  manager.resume(credentials, "again");
  assert.equal(p.deerHunted, 3);
  Object.assign(p, { x: horse.x, y: horse.y });
  game.mountRide(p.id, horse.id);
  manager.remove(room, p.id);
  assert.equal(horse.riderId, null);
  game.tick(0.05, 4200);
});
test("bow rejects distant, unknown and tree-obstructed targets and enforces a shot cooldown", () => {
  const { game, p } = setup(),
    deer = game.exploration.deer[0];
  Object.assign(p, { x: 96, y: 631 });
  Object.assign(deer, { x: 256, y: 631 });
  assert.throws(
    () => game.shootDeer(p.id, deer.id, 4100),
    /pohon atau bangunan/,
  );
  Object.assign(p, { x: 784, y: 1232 });
  Object.assign(deer, { x: 1100, y: 1232 });
  assert.throws(() => game.shootDeer(p.id, deer.id, 4100), /Dekati rusa/);
  assert.throws(() => game.shootDeer(p.id, "missing", 4100), /Dekati rusa/);
  Object.assign(deer, { x: 984, y: 1232 });
  game.shootDeer(p.id, deer.id, 4100);
  assert.throws(
    () => game.shootDeer(p.id, deer.id, 4100 + BOW_COOLDOWN_MS - 1),
    /Tunggu busur/,
  );
  const publicArrow = game.exploration.publicArrows()[0];
  assert(publicArrow);
  assert(!("expiresAt" in publicArrow));
  assert(!("distance" in publicArrow));
});
test("an actual arrow hit counts one cartoon deer without questions or learning points, then the deer respawns", () => {
  const { game, p } = setup(),
    deer = game.exploration.deer[0];
  Object.assign(p, { x: 784, y: 1232, score: 120 });
  Object.assign(deer, { x: 984, y: 1232 });
  game.shootDeer(p.id, deer.id, 4100);
  for (let i = 1; i < 12 && deer.state !== "hunted"; i++)
    game.exploration.tick(0.05, 4100 + i * 50);
  assert.equal(deer.state, "hunted");
  assert.equal(p.deerHunted, 1);
  assert.equal(p.score, 120);
  assert.equal(p.answered, 0);
  const effects = game.exploration.drainHunted();
  assert.equal(effects.length, 1);
  assert.equal(effects[0].playerId, p.id);
  assert.equal(game.exploration.drainHunted().length, 0);
  const hitAt = deer.huntedAt!;
  assert.equal(deer.respawnAt, hitAt + DEER_RESPAWN_MS);
  const before = { x: deer.x, y: deer.y };
  game.exploration.tick(0, hitAt + DEER_RESPAWN_MS + 1);
  assert.equal(deer.state, "idle");
  assert.equal(deer.huntedAt, null);
  assert.equal(deer.respawnAt, null);
  assert.equal(p.deerHunted, 1);
  assert(Math.hypot(deer.x - before.x, deer.y - before.y) > 1);
  assert(game.activities.walkable(deer.x, deer.y));
});
test("two arrows cannot count the same deer twice, and missed arrows stop at solid obstacles", () => {
  const { game, p, b } = setup(),
    deer = game.exploration.deer[0];
  Object.assign(p, { x: 784, y: 1232 });
  Object.assign(b, { x: 784, y: 1232 });
  Object.assign(deer, { x: 984, y: 1232 });
  game.shootDeer(p.id, deer.id, 4100);
  game.shootDeer(b.id, deer.id, 4100);
  for (let i = 1; i <= 18; i++) game.exploration.tick(0.05, 4100 + i * 50);
  assert.equal(p.deerHunted + b.deerHunted, 1);
  assert.equal(game.exploration.drainHunted().length, 1);
  const separate = setup(),
    d = separate.game.exploration.deer[0];
  Object.assign(separate.p, { x: 96, y: 631 });
  Object.assign(d, { x: 136, y: 631 });
  separate.game.shootDeer(separate.p.id, d.id, 4100);
  Object.assign(d, { x: 1456, y: 1104 });
  for (let i = 1; i <= 5; i++)
    separate.game.exploration.tick(0.05, 4100 + i * 50);
  assert.equal(separate.game.exploration.publicArrows().length, 0);
  assert.equal(separate.p.deerHunted, 0);
});
test("deer flee nearby children while respecting terrain and cleanup removes all post-completion actors", () => {
  const { game, p } = setup(),
    deer = game.exploration.deer[0];
  Object.assign(p, { x: 784, y: 1232 });
  Object.assign(deer, { x: 854, y: 1232 });
  game.exploration.tick(0.1, 4100);
  assert.equal(deer.state, "flee");
  assert(deer.x > 854);
  assert(homesteadWalkable(deer.x, deer.y, game.homestead.slots));
  game.reset();
  assert.equal(game.exploration.rides.length, 0);
  assert.equal(game.exploration.deer.length, 0);
  assert.equal(game.exploration.publicArrows().length, 0);
  p.deerHunted = 4;
  game.start("untimed", 6000);
  assert.equal(p.deerHunted, 0);
  assert.equal(p.rideId, null);
});
