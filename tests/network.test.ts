import { test } from "node:test";
import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import { createApplication } from "../server/src/app.js";
import type {
  Credentials,
  Result,
  RoomState,
  Player,
} from "../shared/types.js";
import { TILE } from "../shared/map.js";
import { HOME_CELEBRATION_MS } from "../shared/homestead.js";

function send<T = any>(
  socket: Socket,
  event: string,
  payload: unknown = {},
): Promise<T> {
  return new Promise((resolve, reject) =>
    socket
      .timeout(3000)
      .emit(event, payload, (error: Error | null, result: Result<T>) => {
        if (error) reject(error);
        else if (!result.ok) reject(new Error(result.error));
        else resolve(result.data);
      }),
  );
}
test("real Socket.IO clients: four-player room, host validation, movement, item race, score, rejoin and replay", async () => {
  const app = createApplication();
  const sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  assert(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  async function connect() {
    const s = io(url, {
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
    const host = await connect(),
      b = await connect(),
      c = await connect(),
      d = await connect(),
      e = await connect();
    const created = await send<{ credentials: Credentials; state: RoomState }>(
      host,
      "room:create",
      { playerName: "Alya", avatarConfig: { styleId: 5, colorHex: "#d98ca9" } },
    );
    assert.match(created.credentials.roomCode, /^\d{7}$/);
    const guests = [];
    for (const [i, s] of [b, c, d].entries())
      guests.push(
        await send(s, "room:join", {
          roomCode: created.credentials.roomCode,
          playerName: `Teman${i}`,
          avatarConfig: { styleId: i, colorHex: "#6d99c9" },
        }),
      );
    await assert.rejects(
      send(e, "room:join", {
        roomCode: created.credentials.roomCode,
        playerName: "Kelima",
      }),
      /Room Full/,
    );
    await assert.rejects(send(b, "game:start"), /tuan rumah/);
    await assert.rejects(send(host, "game:start"), /semua teman/);
    for (const s of [b, c, d]) await send(s, "player:update", { ready: true });
    await send(host, "game:start");
    const room = app.manager.rooms.get(created.credentials.roomCode)!;
    room.game.startsAt = Date.now() - 5;
    room.game.tick(0.05);
    const p = room.players.get(created.credentials.playerId)!;
    const original = p.x;
    host.emit("player:move", { dx: 1, dy: 0 });
    await new Promise((resolve) => setTimeout(resolve, 180));
    assert(p.x > original);
    assert(p.x - original < 40);
    const item = [...room.game.items.values()][0];
    p.x = item.x;
    p.y = item.y;
    const bId = guests[0].credentials.playerId;
    Object.assign(room.players.get(bId)!, { x: item.x, y: item.y });
    const results = await Promise.allSettled([
      send(host, "item:lock", { itemId: item.id }),
      send(b, "item:lock", { itemId: item.id }),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    const winning = results[0].status === "fulfilled" ? host : b;
    const publicQuestion = results.find((r) => r.status === "fulfilled");
    assert(publicQuestion?.status === "fulfilled");
    assert(!("correctIndex" in publicQuestion.value.question));
    const correct = room.game.bank.find(
      (q) => q.id === item.questionId,
    )!.correctIndex;
    const score = await send(winning, "item:answer", {
      itemId: item.id,
      selectedIndex: correct,
      points: 99999,
    });
    assert.equal(score.points, item.points);
    await assert.rejects(
      send(winning, "item:answer", { itemId: item.id, selectedIndex: correct }),
    );
    host.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.notEqual(room.hostId, created.credentials.playerId);
    const reconnected = await connect();
    const restored = await send(
      reconnected,
      "room:resume",
      created.credentials,
    );
    assert.equal(restored.credentials.playerId, created.credentials.playerId);
    room.game.endsAt = Date.now() - 1;
    room.game.tick(0.05);
    await send(b, "game:again");
    assert.equal(room.game.phase, "lobby");
    await send(reconnected, "room:leave");
    assert.equal(room.players.has(created.credentials.playerId), false);
  } finally {
    for (const s of sockets) s.disconnect();
    await app.close();
  }
});
test("real Socket.IO fishing: independent casts, private random questions and one validated catch", async () => {
  const app = createApplication();
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  assert(address && typeof address !== "string");
  const fishingUrl = `http://127.0.0.1:${address.port}`;
  const sockets: Socket[] = [];
  async function connect() {
    const socket = io(fishingUrl, {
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
    const joinedA = await send(a, "room:create", { playerName: "Alya" });
    const joinedB = await send(b, "room:join", {
      playerName: "Bima",
      roomCode: joinedA.credentials.roomCode,
    });
    await send(b, "player:update", { ready: true });
    await send(a, "game:start");
    const room = app.manager.rooms.get(joinedA.credentials.roomCode)!;
    room.game.startsAt = Date.now() - 1;
    room.game.tick(0);
    for (const p of room.players.values()) Object.assign(p, { x: 272, y: 464 });
    const castA = await send(a, "fishing:cast"),
      castB = await send(b, "fishing:cast");
    assert.equal(room.game.fishing.publicStates().length, 2);
    await assert.rejects(send(b, "fishing:hook", { castId: castA.id }));
    for (const session of room.game.fishing.sessions.values()) {
      session.castAt = Date.now() - 1000;
      session.biteAt = Date.now() - 1;
    }
    const questionA = await send(a, "fishing:hook", { castId: castA.id }),
      questionB = await send(b, "fishing:hook", { castId: castB.id });
    assert(!("correctIndex" in questionA.question));
    assert.equal(questionA.source, "fishing");
    const qA = room.game.bank.find((q) => q.id === questionA.question.id)!;
    const qB = room.game.bank.find((q) => q.id === questionB.question.id)!;
    const caught = new Promise<any>((resolve) =>
      b.once("fishing:caught", resolve),
    );
    const result = await send(a, "fishing:answer", {
      castId: castA.id,
      selectedIndex: qA.correctIndex,
      points: 99999,
    });
    assert.equal(result.points, qA.points);
    assert.equal((await caught).playerId, joinedA.credentials.playerId);
    await assert.rejects(
      send(a, "fishing:answer", {
        castId: castA.id,
        selectedIndex: qA.correctIndex,
      }),
    );
    const wrong = await send(b, "fishing:answer", {
      castId: castB.id,
      selectedIndex: (qB.correctIndex + 1) % 3,
    });
    assert.equal(wrong.points, 0);
    assert.equal(room.players.get(joinedA.credentials.playerId)!.fishCaught, 1);
    assert.equal(room.players.get(joinedB.credentials.playerId)!.fishCaught, 0);
    assert.equal(room.game.items.size, 24);
    assert.equal(room.game.collected, 0);
  } finally {
    for (const socket of sockets) socket.disconnect();
    await app.close();
  }
});

test("real Socket.IO Halloween: host-only mode selection, atomic block placement, disabled fishing, completion events, reconnect and switching back", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  assert(address && typeof address !== "string");
  async function connect() {
    const s = io(`http://127.0.0.1:${(address as { port: number }).port}`, {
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
  function event<T>(socket: Socket, name: string) {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Missing ${name}`)),
        3000,
      );
      socket.once(name, (value: T) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  }
  try {
    const host = await connect(),
      guest = await connect();
    const a = await send(host, "room:create", { playerName: "Alya" });
    const b = await send(guest, "room:join", {
      roomCode: a.credentials.roomCode,
      playerName: "Bima",
    });
    assert.equal(a.state.mode, "meadow");
    await assert.rejects(
      send(guest, "room:settings", { mode: "halloween" }),
      /tuan rumah/,
    );
    await assert.rejects(
      send(host, "room:settings", { mode: "unknown", duration: 7 }),
      /Pilih Sunny/,
    );
    const lobbyUpdate = event<RoomState>(guest, "room:updated");
    await send(host, "room:settings", { mode: "halloween" });
    assert.equal((await lobbyUpdate).mode, "halloween");
    const room = app.manager.rooms.get(a.credentials.roomCode)!;
    assert.equal(room.duration, 5);
    await send(guest, "player:update", { ready: true });
    const started = event<{ mode: string }>(guest, "game:started");
    await send(host, "game:start");
    assert.equal((await started).mode, "halloween");
    await assert.rejects(
      send(host, "room:settings", { mode: "meadow" }),
      /lobi/,
    );
    room.game.startsAt = Date.now() - 1;
    room.game.tick(0);
    assert((await event<any[]>(guest, "zombies:update")).length >= 2);
    const p = room.players.get(a.credentials.playerId)!,
      other = room.players.get(b.credentials.playerId)!;
    Object.assign(p, { x: 272, y: 464 });
    await assert.rejects(send(host, "fishing:cast"), /Sunny Meadow/);
    const item = [...room.game.items.values()][0];
    Object.assign(p, { x: item.x, y: item.y });
    const question = await send(host, "item:lock", { itemId: item.id });
    assert(!("correctIndex" in question.question));
    const correct = room.game.bank.find(
      (q) => q.id === item.questionId,
    )!.correctIndex;
    const result = await send(host, "item:answer", {
      itemId: item.id,
      selectedIndex: correct,
      earnedBlock: false,
      points: 9999,
    });
    assert(result.earnedBlock);
    assert(p.hasBlock);
    assert.equal(p.score, item.points);
    const next = [...room.game.items.values()][0];
    Object.assign(p, { x: next.x, y: next.y });
    await assert.rejects(
      send(host, "item:lock", { itemId: next.id }),
      /Bawa balok/,
    );
    await assert.rejects(
      send(host, "fortress:place_block", {
        slotId: room.game.fortress.slots[0].id,
      }),
      /Dekati/,
    );
    // A reconnect restores the one carried block and the selected map.
    host.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const restored = await connect();
    const resumed = await send(restored, "room:resume", a.credentials);
    assert.equal(resumed.state.mode, "halloween");
    assert(resumed.state.players.find((v: any) => v.id === p.id).hasBlock);
    // Put both children at the final ghost gate; the server must accept just one placement.
    const gate = room.game.fortress.slots.find((s) => s.gate)!;
    for (const s of room.game.fortress.slots) s.filled = s !== gate;
    Object.assign(p, { x: gate.tileX * TILE + 16, y: gate.tileY * TILE + 16 });
    Object.assign(other, { x: p.x, y: p.y, hasBlock: true });
    room.game.items.clear();
    const completed = event<void>(guest, "fortress:completed"),
      ended = event<void>(guest, "game:ended"),
      placed = event<any>(guest, "fortress:placed");
    const outcomes = await Promise.allSettled([
      send(restored, "fortress:place_block", { slotId: gate.id, points: 9999 }),
      send(guest, "fortress:place_block", { slotId: gate.id, points: 9999 }),
    ]);
    await Promise.all([completed, ended]);
    assert.equal((await placed).points, 5);
    // Automatic placement may win before either acknowledged request arrives.
    assert(outcomes.filter((r) => r.status === "fulfilled").length <= 1);
    assert.equal(p.score + other.score, item.points + 5);
    assert(!p.hasBlock && !other.hasBlock);
    assert.equal(room.game.phase, "ended");
    // Guest became host during the disconnect. Mode persists until deliberately changed in the lobby.
    await send(guest, "game:again");
    assert.equal(room.game.mode, "halloween");
    assert.equal(room.game.fortress.zombies.length, 0);
    await send(guest, "room:settings", { mode: "meadow" });
    await send(restored, "player:update", { ready: true });
    await send(guest, "player:update", { ready: true });
    await send(guest, "game:start");
    assert.equal(room.game.fortress.slots.length, 0);
    assert.equal(room.game.mode, "meadow");
  } finally {
    for (const s of sockets) s.disconnect();
    await app.close();
  }
});

test("real Socket.IO Homestead: mode/duration authorization, private questions, item reservations, placement race, reconnect and completed free exploration", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  assert(address && typeof address !== "string");
  async function connect() {
    const s = io(`http://127.0.0.1:${(address as { port: number }).port}`, {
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
  function event<T>(s: Socket, name: string) {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Missing ${name}`)),
        3000,
      );
      s.once(name, (v: T) => {
        clearTimeout(timer);
        resolve(v);
      });
    });
  }
  try {
    const a = await connect(),
      b = await connect();
    const joinedA = await send(a, "room:create", { playerName: "Alya" });
    const joinedB = await send(b, "room:join", {
      roomCode: joinedA.credentials.roomCode,
      playerName: "Bima",
    });
    await assert.rejects(
      send(b, "room:settings", { mode: "homestead", duration: "untimed" }),
      /tuan rumah/,
    );
    const update = event<RoomState>(b, "room:updated");
    await send(a, "room:settings", { mode: "homestead" });
    const shared = await update;
    assert.equal(shared.mode, "homestead");
    assert.equal(shared.duration, 15);
    await assert.rejects(send(a, "room:settings", { duration: 7 }), /10 menit/);
    await send(a, "room:settings", { duration: "untimed" });
    await send(b, "player:update", { ready: true });
    await send(a, "game:start");
    const room = app.manager.rooms.get(joinedA.credentials.roomCode)!,
      game = room.game;
    game.startsAt = Date.now() - 1;
    game.tick(0);
    assert.equal(game.endsAt, null);
    const p = room.players.get(joinedA.credentials.playerId)!,
      other = room.players.get(joinedB.credentials.playerId)!;
    await assert.rejects(send(a, "fishing:cast"), /Sunny Meadow/);
    // Focus the remaining recipe on four identical flower beds to exercise real same-item awards.
    for (const slot of game.homestead.slots)
      slot.filled = slot.itemType !== "flower_bed";
    game.items.clear();
    game.tick(0, Date.now() + 600);
    assert.equal(game.items.size, 4);
    const questions = [];
    let expected = 0;
    for (const [socket, player] of [
      [a, p],
      [b, other],
    ] as const) {
      const item = [...game.items.values()].find((i) => !i.lockedBy)!;
      Object.assign(player, { x: item.x, y: item.y });
      const q = await send(socket, "item:lock", { itemId: item.id });
      assert(!("correctIndex" in q.question));
      questions.push(q.question.id);
      const correct = game.bank.find(
        (q) => q.id === item.questionId,
      )!.correctIndex;
      const result = await send(socket, "item:answer", {
        itemId: item.id,
        selectedIndex: correct,
        points: 999999,
        carriedItem: { itemType: "roof" },
      });
      expected += item.points;
      assert.equal(result.points, item.points);
      assert.equal(result.earnedItem.itemType, "flower_bed");
      await assert.rejects(
        send(socket, "item:answer", {
          itemId: item.id,
          selectedIndex: correct,
        }),
        /Peti/,
      );
      await assert.rejects(
        send(socket, "item:lock", { itemId: [...game.items.keys()][0] }),
        /Pasang bahan/,
      );
    }
    assert.notEqual(questions[0], questions[1]);
    const bed = game.homestead.slots.find((s) => !s.filled)!;
    Object.assign(p, { x: bed.tileX * TILE - 24, y: bed.tileY * TILE + 16 });
    Object.assign(other, { x: p.x, y: p.y });
    const placed = event<any>(b, "homestead:placed");
    await Promise.allSettled([
      send(a, "homestead:place_item", { slotId: bed.id, points: 9999 }),
      send(b, "homestead:place_item", { slotId: bed.id, points: 9999 }),
    ]);
    const effect = await placed;
    assert.equal(effect.points, 10);
    assert.equal(p.score + other.score, expected + 10);
    const remaining = [p, other].find((v) => v.carriedItem)!;
    assert(remaining);
    assert(bed.filled);
    const resumeSocket = remaining.id === p.id ? a : b,
      credentials =
        remaining.id === p.id ? joinedA.credentials : joinedB.credentials;
    resumeSocket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 30));
    const restored = await connect(),
      resume = await send(restored, "room:resume", credentials);
    assert.equal(resume.state.duration, "untimed");
    assert.equal(
      resume.state.players.find((v: Player) => v.id === remaining.id)
        .carriedItem.itemType,
      "flower_bed",
    );
    // Finish via one valid carried item after staging the other remaining slots as completed.
    const final = game.homestead.slots.find((s) => !s.filled)!;
    for (const slot of game.homestead.slots)
      if (slot !== final) slot.filled = true;
    game.items.clear();
    Object.assign(remaining, {
      x: final.tileX * TILE - 24,
      y: final.tileY * TILE + 16,
    });
    const completed = event<any>(restored, "homestead:completed");
    await send(restored, "homestead:place_item", { slotId: final.id }).catch(
      () => {},
    );
    assert((await completed).completedAt !== null);
    assert.equal(game.phase, "playing");
    let ended = false;
    restored.on("game:ended", () => {
      ended = true;
    });
    game.homestead.completedAt = Date.now() - HOME_CELEBRATION_MS - 1;
    Object.assign(remaining, { x: 784, y: 912 });
    restored.emit("player:move", { dx: 0, dy: 1 });
    await new Promise((resolve) => setTimeout(resolve, 130));
    assert(remaining.y > 912);
    assert.equal(game.phase, "playing");
    assert.equal(game.endsAt, null);
    assert(!ended);
    await assert.rejects(send(restored, "game:again"));
    await send(restored, "room:leave");
    assert(app.manager.rooms.has(room.code));
    assert.equal(game.phase, "playing");
    const survivor = remaining.id === p.id ? b : a;
    await send(survivor, "room:leave");
    assert(!app.manager.rooms.has(room.code));
  } finally {
    for (const s of sockets) s.disconnect();
    await app.close();
  }
});

test("real Socket.IO post-build play: shared horses/bikes, ride race, movement, free bow hunt and disconnect cleanup", async () => {
  const app = createApplication(),
    sockets: Socket[] = [];
  await new Promise<void>((resolve) =>
    app.http.listen(0, "127.0.0.1", resolve),
  );
  const address = app.http.address();
  assert(address && typeof address !== "string");
  async function connect() {
    const s = io(`http://127.0.0.1:${(address as { port: number }).port}`, {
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
    const joinedA = await send(a, "room:create", { playerName: "Alya" }),
      joinedB = await send(b, "room:join", {
        playerName: "Bima",
        roomCode: joinedA.credentials.roomCode,
      });
    await send(a, "room:settings", { mode: "homestead", duration: "untimed" });
    await send(b, "player:update", { ready: true });
    await send(a, "game:start");
    const room = app.manager.rooms.get(joinedA.credentials.roomCode)!,
      game = room.game;
    game.startsAt = Date.now() - 1;
    game.tick(0);
    await assert.rejects(
      send(a, "ride:mount", { rideId: "not-yet" }),
      /Selesaikan rumah/,
    );
    await assert.rejects(send(b, "deer:shoot"), /Selesaikan rumah/);
    for (const slot of game.homestead.slots) slot.filled = true;
    game.homestead.completedAt = Date.now();
    game.items.clear();
    game.tick(0);
    const p = room.players.get(joinedA.credentials.playerId)!,
      other = room.players.get(joinedB.credentials.playerId)!;
    const horse = game.exploration.rides.find((r) => r.kind === "horse")!,
      bike = game.exploration.rides.find((r) => r.kind === "bike")!;
    Object.assign(p, { x: horse.x, y: horse.y });
    Object.assign(other, { x: horse.x, y: horse.y });
    const race = await Promise.allSettled([
      send(a, "ride:mount", { rideId: horse.id }),
      send(b, "ride:mount", { rideId: horse.id }),
    ]);
    assert.equal(race.filter((r) => r.status === "fulfilled").length, 1);
    const riderSocket = horse.riderId === p.id ? a : b,
      otherSocket = horse.riderId === p.id ? b : a;
    const rider = room.players.get(horse.riderId!)!,
      otherRider = rider.id === p.id ? other : p;
    Object.assign(otherRider, { x: bike.x, y: bike.y });
    await send(otherSocket, "ride:mount", { rideId: bike.id });
    const snapshot = app.manager.snapshot(room);
    assert.equal(snapshot.rides.length, 8);
    assert.equal(snapshot.deer.length, 6);
    assert.equal(snapshot.rides.filter((r) => r.riderId).length, 2);
    Object.assign(rider, { x: 784, y: 1232 });
    const start = rider.x;
    riderSocket.emit("player:move", { dx: 1, dy: 0, speed: 999999 });
    await new Promise((resolve) => setTimeout(resolve, 150));
    riderSocket.emit("player:move", { dx: 0, dy: 0 });
    assert(rider.x > start);
    assert(rider.x - start < 65);
    assert.equal(horse.x, rider.x);
    Object.assign(rider, { x: 784, y: 1232 });
    Object.assign(otherRider, { x: 560, y: 1200 });
    const deer = game.exploration.deer[0];
    Object.assign(deer, { x: 984, y: 1232, state: "idle" });
    const hunted = new Promise<any>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Missing deer:hunted")),
        3000,
      );
      otherSocket.once("deer:hunted", (event) => {
        clearTimeout(timer);
        resolve(event);
      });
    });
    const shot = await send(riderSocket, "deer:shoot", {
      deerId: deer.id,
      points: 99999,
      selectedIndex: 0,
    });
    assert(shot.id);
    assert(!("question" in shot));
    await assert.rejects(
      send(riderSocket, "deer:shoot", { deerId: deer.id }),
      /Tunggu busur/,
    );
    assert.equal((await hunted).playerId, rider.id);
    assert.equal(rider.deerHunted, 1);
    assert.equal(rider.score, 0);
    assert.equal(rider.answered, 0);
    const credentials =
      rider.id === p.id ? joinedA.credentials : joinedB.credentials;
    riderSocket.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.equal(horse.riderId, null);
    assert.equal(rider.rideId, null);
    const restored = await connect();
    const resumed = await send(restored, "room:resume", credentials);
    assert.equal(
      resumed.state.players.find((v: Player) => v.id === rider.id).deerHunted,
      1,
    );
    assert.equal(resumed.state.phase, "playing");
    await send(restored, "room:leave");
    assert(app.manager.rooms.has(room.code));
    await send(otherSocket, "room:leave");
    assert.equal(bike.riderId, null);
    assert(!app.manager.rooms.has(room.code));
  } finally {
    for (const s of sockets) s.disconnect();
    await app.close();
  }
});
