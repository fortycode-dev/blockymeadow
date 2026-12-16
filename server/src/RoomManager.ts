import {
  randomInt,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import {
  COLORS,
  STYLES,
  type Avatar,
  type Credentials,
  type Player,
  type RoomState,
  type MatchDuration,
} from "../../shared/types.js";
import { SPAWN } from "../../shared/map.js";
import { GameSession, RuleError } from "./GameSession.js";

interface Member {
  token: string;
  socketId: string | null;
  disconnectedAt: number | null;
}
export interface Room {
  code: string;
  hostId: string;
  players: Map<string, Player>;
  members: Map<string, Member>;
  game: GameSession;
  duration: MatchDuration;
  lastActive: number;
}
export function cleanAvatar(value: unknown): Avatar {
  const avatar = value as Avatar | undefined;
  return {
    styleId:
      Number.isInteger(avatar?.styleId) &&
      avatar!.styleId >= 0 &&
      avatar!.styleId < STYLES.length
        ? avatar!.styleId
        : 0,
    colorHex: COLORS.includes(avatar?.colorHex ?? "")
      ? avatar!.colorHex
      : COLORS[0],
  };
}
export function cleanName(value: unknown) {
  if (typeof value !== "string")
    throw new RuleError("Isi nama panggilanmu dahulu, ya.");
  const name = value
    .replace(/[^\p{L}\p{N} ._-]/gu, "")
    .trim()
    .slice(0, 16);
  if (!name) throw new RuleError("Isi nama panggilanmu dahulu, ya.");
  return name;
}
export class RoomManager {
  rooms = new Map<string, Room>();
  create(name: unknown, avatar: unknown, socketId: string) {
    if (this.rooms.size >= 500)
      throw new RuleError("Kebun sedang ramai. Coba sebentar lagi.");
    let code: string;
    do {
      code = String(randomInt(10_000_000)).padStart(7, "0");
    } while (this.rooms.has(code));
    const players = new Map<string, Player>();
    const room: Room = {
      code,
      hostId: "",
      players,
      members: new Map(),
      game: new GameSession(players),
      duration: 5,
      lastActive: Date.now(),
    };
    const credentials = this.add(room, cleanName(name), avatar, socketId);
    room.hostId = credentials.playerId;
    room.players.get(room.hostId)!.ready = true;
    this.rooms.set(code, room);
    return { room, credentials };
  }
  join(code: unknown, name: unknown, avatar: unknown, socketId: string) {
    if (typeof code !== "string" || !/^\d{7}$/.test(code))
      throw new RuleError("Kode ruangan harus 7 angka.");
    const room = this.rooms.get(code);
    if (!room)
      throw new RuleError("Ruangan tidak ditemukan. Periksa kodenya, ya.");
    if (room.players.size >= 4)
      throw new RuleError("Ruangan penuh (Room Full). Maksimal 4 pemain.");
    if (room.game.phase === "ended")
      throw new RuleError(
        "Petualangan sudah selesai. Tunggu tuan rumah mengajak main lagi, ya.",
      );
    const credentials = this.add(room, cleanName(name), avatar, socketId);
    this.transferHost(room);
    return {
      room,
      credentials,
    };
  }
  private add(
    room: Room,
    name: string,
    avatar: unknown,
    socketId: string,
  ): Credentials {
    const id = randomUUID(),
      token = randomBytes(32).toString("hex");
    const active =
      room.game.phase === "countdown" || room.game.phase === "playing";
    const spawn = active ? room.game.spawnForNewPlayer() : SPAWN;
    room.players.set(id, {
      id,
      name,
      avatar: cleanAvatar(avatar),
      ready: active,
      connected: true,
      ...spawn,
      direction: "down",
      isMoving: false,
      score: 0,
      correct: 0,
      answered: 0,
      fishCaught: 0,
      hasBlock: false,
      carriedItem: null,
      rideId: null,
      deerHunted: 0,
    });
    room.members.set(id, { token, socketId, disconnectedAt: null });
    room.lastActive = Date.now();
    return { roomCode: room.code, playerId: id, token };
  }
  resume(credentials: Credentials, socketId: string) {
    if (
      !credentials ||
      typeof credentials.roomCode !== "string" ||
      typeof credentials.playerId !== "string" ||
      typeof credentials.token !== "string" ||
      !/^[a-f0-9]{64}$/.test(credentials.token)
    )
      throw new RuleError("Sesi tidak ditemukan. Masuk lagi, ya.");
    const room = this.rooms.get(credentials.roomCode),
      member = room?.members.get(credentials.playerId);
    if (
      !room ||
      !member ||
      member.token.length !== credentials.token.length ||
      !timingSafeEqual(
        Buffer.from(member.token),
        Buffer.from(credentials.token),
      )
    )
      throw new RuleError("Sesi sudah berakhir. Masuk lagi, ya.");
    const oldSocket = member.socketId;
    member.socketId = socketId;
    member.disconnectedAt = null;
    room.players.get(credentials.playerId)!.connected = true;
    room.lastActive = Date.now();
    this.transferHost(room);
    return { room, oldSocket };
  }
  disconnect(room: Room, playerId: string, socketId: string, now = Date.now()) {
    const member = room.members.get(playerId);
    if (!member || member.socketId !== socketId) return;
    member.socketId = null;
    member.disconnectedAt = now;
    const player = room.players.get(playerId)!;
    player.connected = false;
    player.ready = false;
    player.isMoving = false;
    room.game.unlock(playerId);
    room.game.fishing.cancel(playerId);
    room.game.exploration.remove(playerId);
    room.game.activities.leave(playerId);
    this.transferHost(room);
    room.lastActive = now;
  }
  remove(room: Room, playerId: string) {
    room.game.activities.leave(playerId);
    room.game.unlock(playerId);
    room.game.fishing.cancel(playerId);
    room.game.exploration.remove(playerId);
    room.players.delete(playerId);
    room.members.delete(playerId);
    this.transferHost(room);
    if (room.players.size === 0) this.rooms.delete(room.code);
  }
  private transferHost(room: Room) {
    if (!room.players.get(room.hostId)?.connected)
      room.hostId =
        [...room.players.values()].find((p) => p.connected)?.id ?? room.hostId;
  }
  cleanup(now = Date.now()) {
    for (const room of this.rooms.values()) {
      for (const [id, member] of room.members)
        if (
          member.disconnectedAt !== null &&
          now - member.disconnectedAt >= 30_000
        )
          this.remove(room, id);
    }
  }
  snapshot(room: Room): RoomState {
    return {
      mode: room.game.mode,
      roomCode: room.code,
      hostId: room.hostId,
      players: [...room.players.values()],
      items: room.game.publicItems(),
      duration: room.duration,
      phase: room.game.phase,
      startsAt: room.game.startsAt,
      endsAt: room.game.endsAt,
      serverTime: Date.now(),
      matchId: room.game.matchId,
      collected: room.game.collected,
      totalItems: room.game.totalItems,
      fishing: room.game.fishing.publicStates(),
      fortressSlots: room.game.fortress.slots,
      fortressComplete: room.game.fortress.complete,
      zombies: room.game.fortress.zombies,
      homesteadSlots: room.game.homestead.slots,
      homesteadCompletedAt: room.game.homestead.completedAt,
      rides: room.game.exploration.rides,
      deer: room.game.exploration.deer,
      arrows: room.game.exploration.publicArrows(),
      homesteadActivities: room.game.activities.publicState(),
    };
  }
}
