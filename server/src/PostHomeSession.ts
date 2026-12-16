import { randomInt, randomUUID } from "node:crypto";
import {
  ACTIVITY_RADIUS,
  BARNS,
  POOL,
  SEESAW,
  SLIDE,
  SWIM_SPEED,
  activityWalkable,
  barnComplete,
  createBarnSlots,
  inRect,
} from "../../shared/activities.js";
import {
  BUILD_ITEMS,
  HOME_PLACE_RADIUS,
  distanceToHomeSlot,
  overlapsHomeSlot,
} from "../../shared/homestead.js";
import { reachableTiles } from "../../shared/map.js";
import type {
  FarmAnimal,
  FarmAnimalKind,
  HomesteadActivities,
  HomesteadSlot,
  Input,
  Player,
  PlayerActivity,
} from "../../shared/types.js";
import { HomesteadSession } from "./HomesteadSession.js";
import { RuleError } from "./errors.js";
import { createFurnitureSlots } from "../../shared/furniture.js";

export class PostHomeSession {
  readonly construction: HomesteadSession;
  started = false;
  actions = new Map<string, PlayerActivity>();
  animals: FarmAnimal[] = [];
  seesawStartedAt: number | null = null;
  private spawned = new Set<FarmAnimalKind>();
  private animalTargets = new Map<
    string,
    { x: number; y: number; until: number }
  >();
  constructor(
    private players: Map<string, Player>,
    private house: () => HomesteadSlot[],
  ) {
    this.construction = new HomesteadSession(players);
  }
  walkable = (x: number, y: number, radius = 10) =>
    activityWalkable(x, y, this.house(), this.construction.slots, radius);
  start() {
    if (this.started) return;
    this.started = true;
    this.construction.slots = [...createBarnSlots(), ...createFurnitureSlots()];
    const land = reachableTiles(this.walkable);
    for (const p of this.players.values())
      if (!this.walkable(p.x, p.y)) {
        const nearest = land.reduce((a, b) =>
          Math.hypot(p.x - a.x, p.y - a.y) < Math.hypot(p.x - b.x, p.y - b.y)
            ? a
            : b,
        );
        Object.assign(p, nearest, { isMoving: false });
      }
  }
  clear() {
    for (const id of this.actions.keys()) this.leave(id);
    this.started = false;
    this.actions.clear();
    this.animals = [];
    this.spawned.clear();
    this.animalTargets.clear();
    this.seesawStartedAt = null;
    this.construction.clear();
  }
  publicState(): HomesteadActivities | null {
    return this.started
      ? {
          barnSlots: this.construction.slots.filter(
            (s) => s.category !== "furniture",
          ),
          furnitureSlots: this.construction.slots.filter(
            (s) => s.category === "furniture",
          ),
          animals: this.animals,
          actions: [...this.actions.values()],
          seesawStartedAt: this.seesawStartedAt,
        }
      : null;
  }
  enter(playerId: string, kind: PlayerActivity["kind"], now: number) {
    const p = this.players.get(playerId);
    if (!this.started || !p?.connected)
      throw new RuleError(
        "Selesaikan rumah dahulu untuk membuka taman bermain.",
      );
    if (p.rideId || p.carriedItem || this.actions.has(playerId))
      throw new RuleError(
        "Turun, pasang bahan, atau selesaikan kegiatanmu dahulu, ya.",
      );
    let seat: number | undefined;
    let target = POOL.entry;
    if (kind === "slide") {
      target = SLIDE.entry;
      if ([...this.actions.values()].some((a) => a.kind === "slide"))
        throw new RuleError("Teman sedang meluncur. Tunggu giliranmu, ya.");
    } else if (kind === "seesaw") {
      seat = SEESAW.seats.findIndex(
        (_s, index) =>
          ![...this.actions.values()].some(
            (a) => a.kind === "seesaw" && a.seat === index,
          ),
      );
      if (seat < 0)
        throw new RuleError("Jungkat-jungkit penuh. Tunggu teman turun, ya.");
      const nearby = SEESAW.entries
        .map((v, index) => ({ ...v, index }))
        .filter(
          (v) =>
            ![...this.actions.values()].some(
              (a) => a.kind === "seesaw" && a.seat === v.index,
            ),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y),
        )[0];
      seat = nearby.index;
      target = nearby;
    }
    if (Math.hypot(p.x - target.x, p.y - target.y) > ACTIVITY_RADIUS)
      throw new RuleError(
        "Dekati pintu kolam, tangga seluncuran, atau kursi jungkat-jungkit dahulu.",
      );
    const action: PlayerActivity = {
      playerId,
      kind,
      phase:
        kind === "swim"
          ? "swimming"
          : kind === "slide"
            ? "climbing"
            : "waiting",
      startedAt: now,
      progress: 0,
      lift: 0,
      ...(seat !== undefined ? { seat } : {}),
    };
    this.actions.set(playerId, action);
    p.isMoving = false;
    if (kind === "swim")
      Object.assign(p, {
        x: POOL.entry.x,
        y: POOL.y + POOL.height - 24,
        direction: "up",
      });
    if (kind === "seesaw")
      Object.assign(p, SEESAW.seats[seat!], { direction: "down" });
    this.updateSeesaw(now);
    return action;
  }
  leave(playerId: string, now = Date.now()) {
    const action = this.actions.get(playerId),
      p = this.players.get(playerId);
    if (!action) return;
    if (p) {
      const exit =
        action.kind === "swim"
          ? POOL.entry
          : action.kind === "slide"
            ? SLIDE.exit
            : SEESAW.entries[action.seat!];
      Object.assign(p, exit, { isMoving: false, direction: "down" });
    }
    this.actions.delete(playerId);
    this.updateSeesaw(now);
  }
  private updateSeesaw(now: number) {
    const seats = [...this.actions.values()].filter((a) => a.kind === "seesaw");
    if (
      seats.length === 2 &&
      seats.every((a) => this.players.get(a.playerId)?.connected)
    ) {
      this.seesawStartedAt ??= now;
      for (const a of seats) a.phase = "playing";
    } else {
      this.seesawStartedAt = null;
      for (const a of seats) {
        a.phase = "waiting";
        a.lift = 0;
        Object.assign(this.players.get(a.playerId)!, SEESAW.seats[a.seat!]);
      }
    }
  }
  place(playerId: string, slotId: string | undefined, now: number) {
    const p = this.players.get(playerId);
    if (!p || !this.started || this.actions.has(playerId) || p.rideId)
      throw new RuleError(
        "Berdiri di samping kotak kandang atau perabot untuk memasangnya.",
      );
    return this.construction.place(playerId, slotId, now);
  }
  tick(
    dt: number,
    now: number,
    inputs: Map<string, Input & { received: number }>,
  ) {
    if (!this.started) return;
    for (const p of this.players.values()) {
      if (
        p.connected &&
        !p.rideId &&
        !this.actions.has(p.id) &&
        p.carriedItem &&
        this.construction.slots.some(
          (s) =>
            !s.filled &&
            s.itemType === p.carriedItem!.itemType &&
            distanceToHomeSlot(p.x, p.y, s) <= HOME_PLACE_RADIUS &&
            (!BUILD_ITEMS[s.itemType].solid ||
              ![...this.players.values()].some(
                (other) =>
                  other.connected && overlapsHomeSlot(other.x, other.y, s),
              )),
        )
      )
        this.place(p.id, undefined, now);
    }
    for (const [id, a] of this.actions) {
      const p = this.players.get(id);
      if (!p?.connected) {
        this.leave(id, now);
        continue;
      }
      if (a.kind === "swim") {
        const input = inputs.get(id);
        if (!input || now - input.received > 350) {
          p.isMoving = false;
          continue;
        }
        const length = Math.max(1, Math.hypot(input.dx, input.dy)),
          old = { x: p.x, y: p.y };
        p.x = Math.max(
          POOL.x + 18,
          Math.min(
            POOL.x + POOL.width - 18,
            p.x + (input.dx / length) * SWIM_SPEED * Math.min(dt, 0.1),
          ),
        );
        p.y = Math.max(
          POOL.y + 18,
          Math.min(
            POOL.y + POOL.height - 18,
            p.y + (input.dy / length) * SWIM_SPEED * Math.min(dt, 0.1),
          ),
        );
        p.isMoving = Math.hypot(p.x - old.x, p.y - old.y) > 0.05;
        if (Math.abs(input.dx) > Math.abs(input.dy))
          p.direction = input.dx > 0 ? "right" : "left";
        else if (input.dy) p.direction = input.dy > 0 ? "down" : "up";
      } else if (a.kind === "slide") {
        const elapsed = now - a.startedAt,
          climbing = elapsed < SLIDE.climbMs;
        const t = Math.max(
          0,
          Math.min(
            1,
            climbing
              ? elapsed / SLIDE.climbMs
              : (elapsed - SLIDE.climbMs) / SLIDE.slideMs,
          ),
        );
        const from = climbing ? SLIDE.entry : SLIDE.top,
          to = climbing ? SLIDE.top : SLIDE.exit;
        p.x = from.x + (to.x - from.x) * t;
        p.y = from.y + (to.y - from.y) * t;
        a.phase = climbing ? "climbing" : "sliding";
        a.progress = t;
        a.lift = climbing ? t * SLIDE.lift : (1 - t) * SLIDE.lift;
        p.direction = climbing ? "up" : "down";
        p.isMoving = true;
        if (elapsed >= SLIDE.climbMs + SLIDE.slideMs) this.leave(id, now);
      } else {
        const seat = SEESAW.seats[a.seat!];
        a.lift =
          this.seesawStartedAt === null
            ? 0
            : Math.sin((now - this.seesawStartedAt) / 650) *
              (a.seat === 0 ? 1 : -1) *
              22;
        p.x = seat.x;
        p.y = seat.y;
        p.isMoving = false;
      }
    }
    for (const kind of ["chicken", "cow"] as const) {
      if (
        barnComplete(kind, this.construction.slots) &&
        !this.spawned.has(kind)
      ) {
        this.spawned.add(kind);
        const pen = BARNS[kind].pen;
        for (let i = 0; i < BARNS[kind].count; i++) {
          const a: FarmAnimal = {
            id: randomUUID(),
            kind,
            x: pen.x + 20 + (i % 2) * (kind === "cow" ? 75 : 35),
            y: pen.y + 25 + Math.floor(i / 2) * (kind === "cow" ? 60 : 32),
            direction: "down",
            isMoving: false,
          };
          this.animals.push(a);
          this.animalTargets.set(a.id, {
            x: a.x,
            y: a.y,
            until: now + 500 + i * 100,
          });
        }
      }
    }
    for (const a of this.animals) {
      const ai = this.animalTargets.get(a.id)!,
        pen = BARNS[a.kind].pen;
      if (now >= ai.until) {
        ai.x = pen.x + 18 + randomInt(pen.width - 36);
        ai.y = pen.y + 18 + randomInt(pen.height - 36);
        ai.until = now + randomInt(1200, 4000);
      }
      const dist = Math.hypot(ai.x - a.x, ai.y - a.y),
        step = Math.min(
          dist,
          (a.kind === "chicken" ? 26 : 18) * Math.min(dt, 0.1),
        );
      a.isMoving = dist > 3;
      if (a.isMoving) {
        const dx = (ai.x - a.x) / dist,
          dy = (ai.y - a.y) / dist;
        a.x += dx * step;
        a.y += dy * step;
        a.direction =
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "right"
              : "left"
            : dy > 0
              ? "down"
              : "up";
      }
    }
  }
}
