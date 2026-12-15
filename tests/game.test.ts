import { test } from "node:test";
import assert from "node:assert/strict";
import { GameSession, LOCK_MS } from "../server/src/GameSession.js";
import { RoomManager } from "../server/src/RoomManager.js";
import { questions, validateQuestions } from "../server/src/questions.js";
import {
  INTERACTION_RADIUS,
  reachableTiles,
  SPAWN,
  walkable,
  waterAt,
  PONDS,
  TILE,
  SPEED,
} from "../shared/map.js";

const avatar = { styleId: 0, colorHex: "#db755f" };
function setup() {
  const manager = new RoomManager(),
    { room, credentials } = manager.create("Alya", avatar, "socket-a");
  const second = manager.join(
    room.code,
    "Bima",
    avatar,
    "socket-b",
  ).credentials;
  room.game.start(3, 0);
  room.game.tick(0, 3001);
  const item = [...room.game.items.values()][0];
  for (const p of room.players.values()) {
    p.x = item.x;
    p.y = item.y;
  }
  const correct = questions.find((q) => q.id === item.questionId)!.correctIndex;
  return {
    manager,
    room,
    game: room.game,
    a: credentials.playerId,
    b: second.playerId,
    item,
    correct,
    credentials,
  };
}
test("120+ valid questions cover every category and difficulty; invalid edits fail clearly", () => {
  assert(questions.length >= 120);
  for (const category of ["math", "english", "akhlak", "agama"])
    for (const difficulty of ["easy", "medium", "hard"])
      assert(
        questions.filter(
          (q) => q.category === category && q.difficulty === difficulty,
        ).length >= 10,
      );
  assert.throws(
    () => validateQuestions([{ ...questions[0], correctIndex: 3 }]),
    /correctIndex/,
  );
  assert.throws(
    () => validateQuestions([questions[0], questions[0]]),
    /unique|unik/,
  );
  assert.throws(
    () => validateQuestions([{ ...questions[0], options: ["a", "a", "b"] }]),
    /options/,
  );
  assert.throws(
    () => validateQuestions([{ ...questions[0], points: 30 }]),
    /points/,
  );
});
test("room codes are seven numeric digits, collision checked; fifth player is rejected", () => {
  const manager = new RoomManager();
  const codes = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const { room } = manager.create("Alya", avatar, `s${i}`);
    assert.match(room.code, /^\d{7}$/);
    assert(!codes.has(room.code));
    codes.add(room.code);
  }
  const { room } = manager.create("Host", avatar, "host");
  for (let i = 0; i < 3; i++) manager.join(room.code, "Teman", avatar, `j${i}`);
  assert.throws(
    () => manager.join(room.code, "Kelima", avatar, "extra"),
    /Room Full/,
  );
  assert.throws(() => manager.join("123", "Nama", avatar, "bad"), /7 angka/);
  assert.throws(
    () => manager.join("9999999", "Nama", avatar, "bad"),
    /tidak ditemukan/,
  );
});
test("four player spawns are walkable and keep overhead names separated", () => {
  const manager = new RoomManager();
  const { room } = manager.create("Host", avatar, "s0");
  for (let i = 1; i < 4; i++)
    manager.join(room.code, `Teman${i}`, avatar, `s${i}`);
  room.game.start(3, 0);
  const players = [...room.players.values()];
  for (const [i, player] of players.entries()) {
    assert(walkable(player.x, player.y));
    for (const other of players.slice(i + 1))
      assert(Math.hypot(player.x - other.x, player.y - other.y) >= 100);
  }
});
test("host transfers when disconnected; sessions reserve capacity then expire", () => {
  const { manager, room, a, b } = setup();
  manager.disconnect(room, a, "socket-a", 5000);
  assert.equal(room.hostId, b);
  assert.equal(room.players.get(a)!.connected, false);
  manager.cleanup(34999);
  assert(room.players.has(a));
  manager.cleanup(35001);
  assert(!room.players.has(a));
  manager.disconnect(room, b, "socket-b", 36000);
  manager.cleanup(66001);
  assert.equal(manager.rooms.size, 0);
});
test("every item is reachable, walkable, spaced and randomized on replay", () => {
  const { game } = setup(),
    reachable = new Set(reachableTiles().map((p) => `${p.x},${p.y}`));
  let prior = "";
  for (let n = 0; n < 8; n++) {
    game.start(3, 0);
    const positions = [...game.items.values()];
    assert.equal(positions.length, 24);
    const next = positions.map((p) => `${p.x},${p.y}`).join(";");
    assert.notEqual(next, prior);
    prior = next;
    for (const [index, item] of positions.entries()) {
      assert(walkable(item.x, item.y, 16));
      assert(reachable.has(`${item.x},${item.y}`));
      for (const other of positions.slice(index + 1))
        assert(Math.hypot(item.x - other.x, item.y - other.y) >= 95);
    }
  }
});
test("movement rejects teleport payloads, clamps diagonal speed and respects collision", () => {
  const { game, room, a } = setup(),
    p = room.players.get(a)!;
  Object.assign(p, SPAWN);
  game.input(a, { dx: 1, dy: 1 }, 4000);
  game.tick(0.05, 4000);
  assert(Math.hypot(p.x - SPAWN.x, p.y - SPAWN.y) <= SPEED * 0.05 + 0.001);
  const x = p.x,
    y = p.y;
  game.input(a, { dx: 999, dy: 0 }, 4001);
  game.tick(0.05, 5000);
  assert.equal(p.x, x);
  assert.equal(p.y, y);
  const pond = PONDS[0];
  p.x = (pond.x - 1) * TILE + 20;
  p.y = (pond.y + 2) * TILE + 16;
  for (let i = 0; i < 30; i++) {
    game.input(a, { dx: 1, dy: 0 }, 6000 + i * 50);
    game.tick(0.05, 6000 + i * 50);
  }
  assert(!waterAt(Math.floor(p.x / TILE), Math.floor(p.y / TILE)));
  assert(walkable(p.x, p.y));
});
test("one atomic lock wins; far players and additional locks are rejected", () => {
  const { game, room, a, b, item } = setup();
  const session = game.lock(a, item.id, 4000);
  assert.equal("correctIndex" in session.question, false);
  assert.throws(() => game.lock(b, item.id, 4000), /Teman/);
  const other = [...game.items.values()][1];
  room.players.get(a)!.x = other.x;
  room.players.get(a)!.y = other.y;
  assert.throws(() => game.lock(a, other.id, 4000), /Selesaikan/);
  game.unlock(a);
  room.players.get(a)!.x = 0;
  room.players.get(a)!.y = 0;
  assert.throws(() => game.lock(a, item.id, 4000), /Dekati/);
});
test("three wrong answers block only that player on that item; another player can score", () => {
  const { game, room, a, b, item, correct } = setup();
  for (let attempt = 1; attempt <= 3; attempt++) {
    game.lock(a, item.id, 4000 + attempt);
    const result = game.answer(a, item.id, (correct + 1) % 3, 4000 + attempt);
    assert.equal(result.wrongAttempts, attempt);
    assert.equal(result.blocked, attempt === 3);
    assert.equal(item.lockedBy, null);
    assert.equal(room.players.get(a)!.score, 0);
    // Other player can acquire and release between each of A's attempts.
    assert.equal(game.lock(b, item.id, 4010 + attempt).wrongAttempts, 0);
    game.unlock(b, item.id);
  }
  assert.throws(() => game.lock(a, item.id, 4100), /3 kali/);
  game.lock(b, item.id, 4100);
  assert.equal(game.answer(b, item.id, correct, 4100).points, item.points);
  assert.equal(room.players.get(b)!.score, item.points);
  assert.equal(game.items.has(item.id), false);
  assert.throws(() => game.answer(b, item.id, correct, 4101));
  assert.equal(room.players.get(b)!.score, item.points);
});
test("cancel, timeout, and reconnect never erase wrong attempts", () => {
  const { manager, room, game, a, b, item, correct, credentials } = setup();
  game.lock(a, item.id, 4000);
  game.answer(a, item.id, (correct + 1) % 3, 4000);
  game.lock(a, item.id, 4001);
  game.unlock(a, item.id);
  assert.equal(game.lock(a, item.id, 4002).wrongAttempts, 1);
  game.expireLocks(4002 + LOCK_MS);
  assert.equal(item.lockedBy, null);
  game.lock(a, item.id, 4003);
  manager.disconnect(room, a, "socket-a", 4004);
  assert.equal(item.lockedBy, null);
  manager.resume(credentials, "socket-new");
  assert.equal(game.lock(a, item.id, 4005).wrongAttempts, 1);
  assert.throws(() =>
    manager.resume({ ...credentials, token: "0".repeat(64) }, "attacker"),
  );
  assert.throws(() =>
    manager.resume({ ...credentials, token: "é".repeat(64) }, "attacker"),
  );
  assert.equal(game.attemptsFor(a)[item.id], 1);
  assert.deepEqual(game.attemptsFor(b), {});
});
test("lock cannot be extended by repeat requests and freezes movement", () => {
  const { game, room, a, item } = setup(),
    session = game.lock(a, item.id, 4000);
  assert.equal(game.lock(a, item.id, 5000).expiresAt, session.expiresAt);
  const p = room.players.get(a)!,
    x = p.x;
  game.input(a, { dx: 1, dy: 0 }, 5000);
  game.tick(0.05, 5000);
  assert.equal(p.x, x);
});
test("public snapshots never leak answer keys, tokens or other players attempts", () => {
  const { manager, room, game, a, item, correct } = setup();
  game.lock(a, item.id, 4000);
  game.answer(a, item.id, (correct + 1) % 3, 4000);
  const snapshot = JSON.stringify(manager.snapshot(room));
  for (const privateKey of [
    "correctIndex",
    "questionId",
    "wrongAttempts",
    "token",
    "disconnectedAt",
  ])
    assert(!snapshot.includes(privateKey));
});
test("timer end rejects in-flight answers, clears locks, and replay resets attempts and scores", () => {
  const { game, room, a, item, correct } = setup();
  game.lock(a, item.id, 4000);
  game.tick(0.05, 184000);
  assert.equal(game.phase, "ended");
  assert.equal(item.lockedBy, null);
  assert.throws(() => game.answer(a, item.id, correct, 184001));
  assert.equal(room.players.get(a)!.score, 0);
  const oldMatch = game.matchId;
  game.reset();
  assert.equal(game.phase, "lobby");
  game.start(3, 190000);
  assert.notEqual(game.matchId, oldMatch);
  assert.deepEqual(game.attemptsFor(a), {});
  assert.equal(game.collected, 0);
});
test("collecting the final item ends the game exactly once", () => {
  const { game, room, a, item, correct } = setup();
  game.items = new Map([[item.id, item]]);
  game.lock(a, item.id, 4000);
  assert.equal(game.answer(a, item.id, correct, 4000).correct, true);
  assert.equal(game.phase, "ended");
  assert.equal(game.items.size, 0);
  assert.equal(room.players.get(a)!.correct, 1);
  assert.throws(() => game.answer(a, item.id, correct, 4001));
});
