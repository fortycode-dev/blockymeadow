import { randomInt, randomUUID } from "node:crypto";
import {
  homesteadWalkable,
  homeTerrainWalkable,
  inHomesteadArea,
} from "../../shared/homestead.js";
import { movePosition, reachableTiles, SPEED, TILE } from "../../shared/map.js";
import {
  ARROW_SPEED,
  BOW_COOLDOWN_MS,
  BOW_RANGE,
  clearBowPath,
  DEER_RESPAWN_MS,
  RIDE_INFO,
  RIDE_RADIUS,
} from "../../shared/exploration.js";
import type {
  BowArrow,
  Deer,
  DeerHunted,
  HomesteadSlot,
  Player,
  Ride,
} from "../../shared/types.js";
import { RuleError } from "./errors.js";

interface DeerAI {
  targetX: number;
  targetY: number;
  until: number;
}
interface ArrowFlight extends BowArrow {
  expiresAt: number;
  distance: number;
}
export class ExplorationSession {
  rides: Ride[] = [];
  deer: Deer[] = [];
  private flights: ArrowFlight[] = [];
  private deerAI = new Map<string, DeerAI>();
  private lastShot = new Map<string, number>();
  private hunted: DeerHunted[] = [];
  private spawns: { x: number; y: number }[] = [];
  started = false;
  constructor(
    private players: Map<string, Player>,
    private slots: () => HomesteadSlot[],
    private canWalk = (x: number, y: number, radius = 10) =>
      homesteadWalkable(x, y, this.slots(), radius),
  ) {}
  clear() {
    this.rides = [];
    this.deer = [];
    this.flights = [];
    this.deerAI.clear();
    this.lastShot.clear();
    this.hunted = [];
    this.spawns = [];
    this.started = false;
    for (const p of this.players.values()) p.rideId = null;
  }
  start(now: number) {
    if (this.started) return;
    this.started = true;
    this.spawns = reachableTiles(homeTerrainWalkable).filter(
      (p) => !inHomesteadArea(p.x, p.y, 48) && this.canWalk(p.x, p.y),
    );
    for (const kind of ["horse", "bike"] as const)
      for (const tx of [17, 19, 28, 30]) {
        const preferred = {
          x: tx * TILE + 16,
          y: (kind === "horse" ? 35 : 37) * TILE + 16,
        };
        const point = this.canWalk(preferred.x, preferred.y)
          ? preferred
          : this.spawns.reduce((best, p) =>
              Math.hypot(p.x - preferred.x, p.y - preferred.y) <
              Math.hypot(best.x - preferred.x, best.y - preferred.y)
                ? p
                : best,
            );
        this.rides.push({
          id: randomUUID(),
          kind,
          ...point,
          direction: "right",
          riderId: null,
        });
      }
    for (let i = 0; i < 6; i++) {
      const point = this.randomSpawn();
      const deer: Deer = {
        id: randomUUID(),
        ...point,
        direction: "left",
        state: "idle",
        huntedAt: null,
        respawnAt: null,
      };
      this.deer.push(deer);
      this.deerAI.set(deer.id, {
        targetX: point.x,
        targetY: point.y,
        until: now + randomInt(1000, 3500),
      });
    }
  }
  private randomSpawn() {
    const available = this.spawns.filter((p) => this.canWalk(p.x, p.y));
    const candidates = available.filter(
      (p) =>
        this.deer.every((d) => Math.hypot(d.x - p.x, d.y - p.y) > 100) &&
        this.rides.every((r) => Math.hypot(r.x - p.x, r.y - p.y) > 65) &&
        [...this.players.values()].every(
          (player) =>
            !player.connected ||
            Math.hypot(player.x - p.x, player.y - p.y) > 130,
        ),
    );
    const pool = candidates.length ? candidates : available;
    return pool[randomInt(pool.length)];
  }
  mount(playerId: string, rideId: string) {
    const p = this.players.get(playerId),
      ride = this.rides.find((r) => r.id === rideId);
    if (!p?.connected || !this.started || !ride)
      throw new RuleError("Kuda dan sepeda muncul setelah rumah selesai, ya.");
    if (p.rideId)
      throw new RuleError("Turun dahulu sebelum mengganti kendaraan.");
    if (ride.riderId)
      throw new RuleError(
        "Teman sedang memakainya. Pilih kuda atau sepeda lain, ya.",
      );
    if (Math.hypot(ride.x - p.x, ride.y - p.y) > RIDE_RADIUS)
      throw new RuleError("Dekati kuda atau sepedanya dahulu, ya.");
    if (!this.canWalk(ride.x, ride.y))
      throw new RuleError("Cari tempat yang lapang dahulu, ya.");
    ride.riderId = playerId;
    p.rideId = ride.id;
    p.x = ride.x;
    p.y = ride.y;
    p.direction = ride.direction;
    p.isMoving = false;
    return ride;
  }
  dismount(playerId: string) {
    const p = this.players.get(playerId),
      ride = this.rides.find((r) => r.riderId === playerId);
    if (ride) {
      ride.riderId = null;
      if (p)
        for (const [dx, dy] of [
          [24, 0],
          [-24, 0],
          [0, 24],
          [0, -24],
          [0, 0],
        ])
          if (this.canWalk(ride.x + dx, ride.y + dy)) {
            p.x = ride.x + dx;
            p.y = ride.y + dy;
            break;
          }
    }
    if (p) {
      p.rideId = null;
      p.isMoving = false;
    }
  }
  remove(playerId: string) {
    this.dismount(playerId);
    this.lastShot.delete(playerId);
    this.flights = this.flights.filter((a) => a.playerId !== playerId);
  }
  speedFor(playerId: string) {
    const p = this.players.get(playerId),
      ride = this.rides.find(
        (r) => r.id === p?.rideId && r.riderId === playerId,
      );
    return ride ? RIDE_INFO[ride.kind].speed : SPEED;
  }
  shoot(playerId: string, deerId: string | undefined, now: number) {
    const p = this.players.get(playerId);
    if (!p?.connected || !this.started)
      throw new RuleError("Rusa muncul setelah rumah selesai, ya.");
    if (now - (this.lastShot.get(playerId) ?? -Infinity) < BOW_COOLDOWN_MS)
      throw new RuleError("Tunggu busurmu siap sebentar, ya.");
    const deer = this.deer
      .filter(
        (d) =>
          d.state !== "hunted" &&
          (!deerId || d.id === deerId) &&
          Math.hypot(d.x - p.x, d.y - p.y) <= BOW_RANGE,
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
      )[0];
    if (!deer) throw new RuleError("Dekati rusa agar busurmu bisa membidik.");
    if (!clearBowPath(p, deer, this.slots(), this.canWalk))
      throw new RuleError(
        "Ada pohon atau bangunan di depan. Cari tempat membidik yang lapang, ya.",
      );
    const angle = Math.atan2(deer.y - p.y, deer.x - p.x);
    const arrow: ArrowFlight = {
      id: randomUUID(),
      playerId,
      x: p.x + Math.cos(angle) * 14,
      y: p.y + Math.sin(angle) * 14,
      angle,
      expiresAt: now + 800,
      distance: 0,
    };
    this.flights.push(arrow);
    this.lastShot.set(playerId, now);
    return { id: arrow.id };
  }
  tick(dt: number, now: number) {
    if (!this.started) return;
    for (const ride of this.rides) {
      const p = ride.riderId ? this.players.get(ride.riderId) : undefined;
      if (ride.riderId && (!p?.connected || p.rideId !== ride.id)) {
        this.dismount(ride.riderId);
        continue;
      }
      if (p) {
        ride.x = p.x;
        ride.y = p.y;
        ride.direction = p.direction;
      } else if (!this.canWalk(ride.x, ride.y)) {
        const land = this.spawns.filter((v) => this.canWalk(v.x, v.y));
        const nearest = land.reduce((a, b) =>
          Math.hypot(a.x - ride.x, a.y - ride.y) <
          Math.hypot(b.x - ride.x, b.y - ride.y)
            ? a
            : b,
        );
        ride.x = nearest.x;
        ride.y = nearest.y;
      }
    }
    for (const deer of this.deer) {
      const ai = this.deerAI.get(deer.id)!;
      if (deer.state !== "hunted" && !this.canWalk(deer.x, deer.y)) {
        const point = this.randomSpawn();
        Object.assign(deer, point, { state: "idle" });
        ai.targetX = point.x;
        ai.targetY = point.y;
        ai.until = now + 1500;
      }
      if (deer.state === "hunted") {
        if (now >= deer.respawnAt!) {
          const point = this.randomSpawn();
          Object.assign(deer, {
            ...point,
            state: "idle",
            huntedAt: null,
            respawnAt: null,
          });
          ai.until = now + 1500;
        }
        continue;
      }
      const near = [...this.players.values()]
        .filter((p) => p.connected)
        .sort(
          (a, b) =>
            Math.hypot(a.x - deer.x, a.y - deer.y) -
            Math.hypot(b.x - deer.x, b.y - deer.y),
        )[0];
      let dx = 0,
        dy = 0,
        speed = 40;
      if (near && Math.hypot(near.x - deer.x, near.y - deer.y) < 105) {
        const distance = Math.max(
          1,
          Math.hypot(deer.x - near.x, deer.y - near.y),
        );
        dx = (deer.x - near.x) / distance;
        dy = (deer.y - near.y) / distance;
        deer.state = "flee";
        speed = 170;
        ai.until = now + 800;
      } else {
        if (now >= ai.until) {
          if (deer.state === "wander") {
            deer.state = "idle";
            ai.until = now + randomInt(800, 2400);
          } else {
            const angle = randomInt(0, 628) / 100,
              target = {
                x: deer.x + Math.cos(angle) * 100,
                y: deer.y + Math.sin(angle) * 100,
              };
            if (
              this.canWalk(target.x, target.y) &&
              !inHomesteadArea(target.x, target.y)
            ) {
              ai.targetX = target.x;
              ai.targetY = target.y;
              deer.state = "wander";
            } else deer.state = "idle";
            ai.until = now + randomInt(1500, 3800);
          }
        }
        if (deer.state === "flee") {
          deer.state = "idle";
          ai.until = now + 600;
        }
        if (deer.state === "wander") {
          const distance = Math.hypot(ai.targetX - deer.x, ai.targetY - deer.y);
          if (distance > 3) {
            dx = (ai.targetX - deer.x) / distance;
            dy = (ai.targetY - deer.y) / distance;
          } else deer.state = "idle";
        }
      }
      const old = { x: deer.x, y: deer.y };
      movePosition(
        deer,
        dx,
        dy,
        Math.min(dt, 0.1),
        (x, y) => this.canWalk(x, y) && !inHomesteadArea(x, y),
        speed,
      );
      if (dx || dy)
        deer.direction =
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "right"
              : "left"
            : dy > 0
              ? "down"
              : "up";
      if ((dx || dy) && Math.hypot(deer.x - old.x, deer.y - old.y) < 0.01) {
        deer.state = "idle";
        ai.until = now + 300;
      }
    }
    this.flights = this.flights.filter((arrow) => {
      const player = this.players.get(arrow.playerId);
      if (!player?.connected || now >= arrow.expiresAt) return false;
      const distance = ARROW_SPEED * Math.min(dt, 0.1),
        steps = Math.max(1, Math.ceil(distance / 5));
      for (let i = 0; i < steps; i++) {
        arrow.x += (Math.cos(arrow.angle) * distance) / steps;
        arrow.y += (Math.sin(arrow.angle) * distance) / steps;
        arrow.distance += distance / steps;
        if (
          arrow.distance > BOW_RANGE + 60 ||
          !this.canWalk(arrow.x, arrow.y, 2)
        )
          return false;
        const hit = this.deer.find(
          (d) =>
            d.state !== "hunted" &&
            Math.hypot(d.x - arrow.x, d.y - arrow.y) < 18,
        );
        if (hit) {
          hit.state = "hunted";
          hit.huntedAt = now;
          hit.respawnAt = now + DEER_RESPAWN_MS;
          player.deerHunted++;
          this.hunted.push({
            playerId: player.id,
            deerId: hit.id,
            x: hit.x,
            y: hit.y,
          });
          return false;
        }
      }
      return true;
    });
  }
  publicArrows(): BowArrow[] {
    return this.flights.map(
      ({ expiresAt: _, distance: __, ...arrow }) => arrow,
    );
  }
  drainHunted() {
    const events = this.hunted;
    this.hunted = [];
    return events;
  }
}
