import express from "express";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import { Server, type Socket } from "socket.io";
import {
  RoomManager,
  cleanAvatar,
  cleanName,
  type Room,
} from "./RoomManager.js";
import { RuleError } from "./GameSession.js";
import type { Credentials, Result } from "../../shared/types.js";
import {
  durationsForMode,
  GAME_MODES,
  type GameMode,
} from "../../shared/types.js";

export function createApplication() {
  const app = express(),
    http = createServer(app);
  app.disable("x-powered-by");
  const io = new Server(http, {
    maxHttpBufferSize: 16_384,
    serveClient: false,
  });
  const manager = new RoomManager();
  app.get("/health", (_req, res) => res.json({ ok: true }));
  const dist = fileURLToPath(new URL("../../client/dist", import.meta.url));
  const staticDir = dist;
  if (existsSync(staticDir)) {
    app.use(express.static(staticDir));
    app.get("/", (_req, res) => res.sendFile(`${staticDir}/index.html`));
  } else
    app.get("/", (_req, res) =>
      res
        .status(503)
        .send("Jalankan npm run build dahulu, atau buka Vite di port 5173."),
    );
  const announcedEnd = new WeakMap<Room, string>();
  function broadcast(room: Room) {
    const events = room.game.fortress.drainEvents();
    for (const event of events.placements)
      io.to(room.code).emit("fortress:placed", event);
    if (events.placements.length)
      io.to(room.code).emit("fortress:updated", {
        slots: room.game.fortress.slots,
        complete: room.game.fortress.complete,
      });
    if (events.completed) io.to(room.code).emit("fortress:completed");
    for (const event of events.boos)
      io.to(room.code).emit("zombies:boo", event);
    const home = room.game.homestead.drainEvents();
    home.placements.push(
      ...room.game.activities.construction.drainEvents().placements,
    );
    for (const event of home.placements)
      io.to(room.code).emit("homestead:placed", event);
    if (home.placements.length)
      io.to(room.code).emit("homestead:updated", {
        slots: room.game.homestead.slots,
        completedAt: room.game.homestead.completedAt,
      });
    if (home.completed)
      io.to(room.code).emit("homestead:completed", {
        completedAt: room.game.homestead.completedAt,
      });
    for (const event of room.game.exploration.drainHunted())
      io.to(room.code).emit("deer:hunted", event);
    if (
      room.game.phase === "ended" &&
      announcedEnd.get(room) !== room.game.matchId
    ) {
      announcedEnd.set(room, room.game.matchId);
      io.to(room.code).emit("game:ended");
    }
    io.to(room.code).emit("room:updated", manager.snapshot(room));
  }
  function bind(socket: Socket, room: Room, playerId: string) {
    socket.data.roomCode = room.code;
    socket.data.playerId = playerId;
    socket.join(room.code);
  }
  function context(socket: Socket) {
    const room = manager.rooms.get(socket.data.roomCode),
      playerId: string = socket.data.playerId;
    if (!room || room.members.get(playerId)?.socketId !== socket.id)
      throw new RuleError("Masuk ke ruangan dahulu, ya.");
    return { room, playerId };
  }
  io.on("connection", (socket) => {
    const limits = new Map<string, { time: number; count: number }>();
    function limited(event: string, max: number, period = 1000) {
      const now = Date.now();
      let entry = limits.get(event);
      if (!entry || now - entry.time >= period) {
        entry = { time: now, count: 0 };
        limits.set(event, entry);
      }
      return ++entry.count > max;
    }
    function handler(
      event: string,
      action: (payload: any) => unknown,
      max = 12,
    ) {
      socket.on(event, (payload, ack) => {
        if (typeof ack !== "function") return;
        try {
          if (limited(event, max))
            throw new RuleError("Sebentar, ya. Coba sekali lagi.");
          const data = action(payload ?? {});
          ack({ ok: true, data } satisfies Result<unknown>);
        } catch (error) {
          if (!(error instanceof RuleError)) console.error(event, error);
          ack({
            ok: false,
            error:
              error instanceof RuleError
                ? error.message
                : "Ada kendala kecil. Coba lagi, ya.",
          });
        }
      });
    }
    handler(
      "room:create",
      (p) => {
        if (socket.data.roomCode)
          throw new RuleError("Keluar dari ruangan saat ini dahulu.");
        const { room, credentials } = manager.create(
          p.playerName,
          p.avatarConfig,
          socket.id,
        );
        bind(socket, room, credentials.playerId);
        broadcast(room);
        return { credentials, state: manager.snapshot(room), attempts: {} };
      },
      3,
    );
    handler(
      "room:join",
      (p) => {
        if (socket.data.roomCode)
          throw new RuleError("Keluar dari ruangan saat ini dahulu.");
        const { room, credentials } = manager.join(
          p.roomCode,
          p.playerName,
          p.avatarConfig,
          socket.id,
        );
        bind(socket, room, credentials.playerId);
        broadcast(room);
        io.to(room.code).emit("player:joined");
        return { credentials, state: manager.snapshot(room), attempts: {} };
      },
      5,
    );
    handler("room:resume", (credentials: Credentials) => {
      if (socket.data.roomCode) throw new RuleError("Sesi sudah terhubung.");
      const { room, oldSocket } = manager.resume(credentials, socket.id);
      if (oldSocket && oldSocket !== socket.id)
        io.sockets.sockets.get(oldSocket)?.disconnect(true);
      bind(socket, room, credentials.playerId);
      broadcast(room);
      return {
        credentials,
        state: manager.snapshot(room),
        attempts: room.game.attemptsFor(credentials.playerId),
      };
    });
    handler("room:leave", () => {
      const { room, playerId } = context(socket);
      manager.remove(room, playerId);
      socket.leave(room.code);
      delete socket.data.roomCode;
      delete socket.data.playerId;
      broadcast(room);
      return {};
    });
    handler("player:update", (p) => {
      const { room, playerId } = context(socket);
      if (room.game.phase !== "lobby")
        throw new RuleError("Ubah karakter saat di lobi, ya.");
      const player = room.players.get(playerId)!;
      if (p.playerName !== undefined) player.name = cleanName(p.playerName);
      if (p.avatarConfig !== undefined)
        player.avatar = cleanAvatar(p.avatarConfig);
      if (typeof p.ready === "boolean") player.ready = p.ready;
      broadcast(room);
      return {};
    });
    handler("room:settings", (p) => {
      const { room, playerId } = context(socket);
      if (playerId !== room.hostId || room.game.phase !== "lobby")
        throw new RuleError(
          "Hanya tuan rumah yang dapat mengubah mode dan waktu di lobi.",
        );
      if (
        p.mode !== undefined &&
        (typeof p.mode !== "string" || !Object.hasOwn(GAME_MODES, p.mode))
      )
        throw new RuleError(
          "Pilih Sunny Meadow, Halloween Night, atau Dream House & Garden.",
        );
      const mode: GameMode = p.mode ?? room.game.mode;
      const allowed = durationsForMode(mode);
      if (p.duration !== undefined && !allowed.includes(p.duration))
        throw new RuleError(
          mode === "homestead"
            ? "Pilih 10 menit, 15 menit, atau Sampai selesai."
            : "Pilih 3, 5, atau 7 menit.",
        );
      room.duration =
        p.duration ??
        (allowed.includes(room.duration)
          ? room.duration
          : mode === "homestead"
            ? 15
            : 5);
      room.game.mode = mode;
      broadcast(room);
      return {};
    });
    handler("game:start", () => {
      const { room, playerId } = context(socket);
      if (playerId !== room.hostId || room.game.phase !== "lobby")
        throw new RuleError("Tunggu tuan rumah memulai dari lobi.");
      if ([...room.players.values()].some((p) => p.connected && !p.ready))
        throw new RuleError("Tunggu semua teman siap dahulu, ya.");
      room.game.start(room.duration);
      io.to(room.code).emit("game:started", { mode: room.game.mode });
      broadcast(room);
      return {};
    });
    handler("game:again", () => {
      const { room, playerId } = context(socket);
      if (playerId !== room.hostId || room.game.phase !== "ended")
        throw new RuleError("Tunggu tuan rumah mengajak bermain lagi.");
      room.game.reset();
      broadcast(room);
      return {};
    });
    socket.on("player:move", (input) => {
      if (limited("move", 35)) return;
      try {
        const { room, playerId } = context(socket);
        room.game.input(playerId, input);
      } catch {
        /* Unjoined clients cannot move. */
      }
    });
    handler("item:lock", (p) => {
      const { room, playerId } = context(socket),
        result = room.game.lock(playerId, p.itemId);
      broadcast(room);
      return result;
    });
    handler("item:unlock", (p) => {
      const { room, playerId } = context(socket);
      room.game.unlock(playerId, p.itemId);
      broadcast(room);
      return {};
    });
    handler("item:answer", (p) => {
      const { room, playerId } = context(socket),
        item = room.game.items.get(p.itemId);
      const result = room.game.answer(playerId, p.itemId, p.selectedIndex);
      if (result.correct && item)
        io.to(room.code).emit("item:resolved", {
          playerId,
          x: item.x,
          y: item.y,
          points: result.points,
        });
      broadcast(room);
      return result;
    });
    handler("fortress:place_block", (p) => {
      const { room, playerId } = context(socket);
      if (p.slotId !== undefined && typeof p.slotId !== "string")
        throw new RuleError("Pilih garis benteng yang kosong.");
      const slot = room.game.placeBlock(playerId, p.slotId);
      broadcast(room);
      return slot;
    });
    handler("homestead:place_item", (p) => {
      const { room, playerId } = context(socket);
      if (p.slotId !== undefined && typeof p.slotId !== "string")
        throw new RuleError("Pilih kotak bahan yang cocok.");
      const slot = room.game.placeHomeItem(playerId, p.slotId);
      broadcast(room);
      return slot;
    });
    handler("ride:mount", (p) => {
      const { room, playerId } = context(socket);
      if (typeof p.rideId !== "string")
        throw new RuleError("Pilih kuda atau sepeda yang dekat.");
      const ride = room.game.mountRide(playerId, p.rideId);
      broadcast(room);
      return ride;
    });
    handler("activity:enter", (p) => {
      const { room, playerId } = context(socket);
      if (!["swim", "slide", "seesaw"].includes(p.kind))
        throw new RuleError("Pilih kolam atau permainan yang tersedia.");
      const result = room.game.enterActivity(playerId, p.kind);
      broadcast(room);
      return result;
    });
    handler("activity:leave", () => {
      const { room, playerId } = context(socket);
      room.game.leaveActivity(playerId);
      broadcast(room);
      return {};
    });
    handler("fishing:reel", (p) => {
      const { room, playerId } = context(socket);
      const result = room.game.reelFreeFishing(playerId, p.castId);
      io.to(room.code).emit("fishing:caught", result);
      broadcast(room);
      return result;
    });
    handler("ride:dismount", () => {
      const { room, playerId } = context(socket);
      room.game.dismountRide(playerId);
      broadcast(room);
      return {};
    });
    handler(
      "deer:shoot",
      (p) => {
        const { room, playerId } = context(socket);
        if (p.deerId !== undefined && typeof p.deerId !== "string")
          throw new RuleError("Pilih rusa yang terlihat, ya.");
        const shot = room.game.shootDeer(playerId, p.deerId);
        broadcast(room);
        return shot;
      },
      8,
    );
    handler("fishing:cast", () => {
      const { room, playerId } = context(socket),
        result = room.game.castFishing(playerId);
      broadcast(room);
      return result;
    });
    handler("fishing:hook", (p) => {
      const { room, playerId } = context(socket),
        result = room.game.hookFishing(playerId, p.castId);
      broadcast(room);
      return result;
    });
    handler("fishing:cancel", (p) => {
      const { room, playerId } = context(socket);
      room.game.fishing.cancel(playerId, p.castId);
      room.game.inputs.delete(playerId);
      broadcast(room);
      return {};
    });
    handler("fishing:answer", (p) => {
      const { room, playerId } = context(socket),
        fishing = room.game.fishing.sessions.get(playerId);
      const result = room.game.answerFishing(
        playerId,
        p.castId,
        p.selectedIndex,
      );
      const player = room.players.get(playerId)!;
      if (result.correct && fishing)
        io.to(room.code).emit("fishing:caught", {
          playerId,
          x: player.x,
          y: player.y,
          lureX: fishing.x,
          lureY: fishing.y,
          points: result.points,
          fishKind: result.fishKind,
        });
      broadcast(room);
      return result;
    });
    socket.on("disconnect", () => {
      const room = manager.rooms.get(socket.data.roomCode);
      if (room) {
        manager.disconnect(room, socket.data.playerId, socket.id);
        broadcast(room);
      }
    });
  });
  let last = Date.now(),
    count = 0;
  const timer = setInterval(() => {
    const now = Date.now(),
      dt = (now - last) / 1000;
    last = now;
    if (++count % 20 === 0) manager.cleanup(now);
    for (const room of manager.rooms.values()) {
      room.game.tick(dt, now);
      if (room.game.phase !== "lobby" || count % 20 === 0) broadcast(room);
      if (
        room.game.mode === "halloween" &&
        room.game.phase === "playing" &&
        count % 2 === 0
      )
        io.to(room.code).emit("zombies:update", room.game.fortress.zombies);
    }
  }, 50);
  timer.unref();
  return {
    app,
    http,
    io,
    manager,
    close: () =>
      new Promise<void>((resolve) => {
        clearInterval(timer);
        io.close(() => resolve());
      }),
  };
}
