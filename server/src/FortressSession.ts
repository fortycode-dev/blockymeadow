import { randomInt, randomUUID } from "node:crypto";
import { MAP_SIZE, reachableTiles, SPEED, TILE } from "../../shared/map.js";
import {
  createFortressSlots,
  fortressWalkable,
  insideFortress,
  overlapsSlot,
  PLACE_RADIUS,
  WALL_BONUS,
} from "../../shared/fortress.js";
import type {
  BlockPlaced,
  FortressSlot,
  Player,
  Zombie,
  ZombieBoo,
} from "../../shared/types.js";
import { RuleError } from "./errors.js";

export class FortressSession {
  slots: FortressSlot[] = [];
  zombies: Zombie[] = [];
  complete = false;
  private paths = new Map<
    string,
    { until: number; points: { x: number; y: number }[] }
  >();
  private placements: BlockPlaced[] = [];
  private boos: ZombieBoo[] = [];
  private justCompleted = false;
  constructor(private players: Map<string, Player>) {}
  clear() {
    this.slots = [];
    this.zombies = [];
    this.complete = false;
    this.paths.clear();
    this.placements = [];
    this.boos = [];
    this.justCompleted = false;
    for (const p of this.players.values()) p.hasBlock = false;
  }
  start() {
    this.clear();
    this.slots = createFortressSlots();
    const corners = [
      [2, 2],
      [45, 45],
      [45, 2],
      [2, 45],
    ];
    for (const [tx, ty] of corners.slice(0, randomInt(2, 5)))
      this.zombies.push({
        id: randomUUID(),
        x: tx * TILE + 16,
        y: ty * TILE + 16,
        direction: "down",
        isMoving: false,
        pausedUntil: 0,
      });
  }
  private availableSlot(player: Player, slotId?: string) {
    return this.slots
      .filter(
        (s) =>
          !s.filled &&
          (!slotId || s.id === slotId) &&
          Math.hypot(
            player.x - (s.tileX * TILE + 16),
            player.y - (s.tileY * TILE + 16),
          ) <= PLACE_RADIUS &&
          // A wall may never materialize on a child's feet. Gates are passable.
          (s.gate ||
            ![...this.players.values()].some((p) => overlapsSlot(p.x, p.y, s))),
      )
      .sort(
        (a, b) =>
          Math.hypot(
            player.x - (a.tileX * TILE + 16),
            player.y - (a.tileY * TILE + 16),
          ) -
          Math.hypot(
            player.x - (b.tileX * TILE + 16),
            player.y - (b.tileY * TILE + 16),
          ),
      )[0];
  }
  place(playerId: string, slotId?: string) {
    const player = this.players.get(playerId);
    if (!player?.connected || !player.hasBlock || this.complete)
      throw new RuleError("Dapatkan satu balok dari peti dahulu, ya.");
    const slot = this.availableSlot(player, slotId);
    if (!slot)
      throw new RuleError(
        "Dekati sisi kosong benteng. Jangan berdiri di atas garisnya, ya.",
      );
    slot.filled = true;
    slot.placedBy = playerId;
    player.hasBlock = false;
    player.score += WALL_BONUS;
    this.placements.push({
      slotId: slot.id,
      playerId,
      x: slot.tileX * TILE + 16,
      y: slot.tileY * TILE + 16,
      points: WALL_BONUS,
    });
    this.paths.clear();
    this.complete = this.slots.every((s) => s.filled);
    if (this.complete) {
      this.justCompleted = true;
      for (const p of this.players.values()) p.hasBlock = false;
    }
    // Displace a zombie caught by a growing wall, or still inside when the final wall closes.
    for (const z of this.zombies)
      if (
        !fortressWalkable(z.x, z.y, this.slots, true) ||
        (this.complete && insideFortress(z.x, z.y))
      )
        this.moveOutside(z);
    return slot;
  }
  private moveOutside(zombie: Zombie) {
    const valid = reachableTiles().filter(
      (p) =>
        !insideFortress(p.x, p.y) &&
        fortressWalkable(p.x, p.y, this.slots, true),
    );
    const nearest = valid.sort(
      (a, b) =>
        Math.hypot(a.x - zombie.x, a.y - zombie.y) -
        Math.hypot(b.x - zombie.x, b.y - zombie.y),
    )[0];
    if (nearest) {
      zombie.x = nearest.x;
      zombie.y = nearest.y;
      zombie.isMoving = false;
    }
  }
  tick(dt: number, now: number) {
    if (!this.complete)
      for (const p of this.players.values())
        if (p.connected && p.hasBlock && this.availableSlot(p))
          this.place(p.id);
    const targets = [...this.players.values()].filter((p) => p.connected);
    for (const z of this.zombies) {
      z.isMoving = false;
      if (now < z.pausedUntil || !targets.length) continue;
      let path = this.paths.get(z.id);
      if (!path || now >= path.until) {
        path = { until: now + 650, points: this.findPath(z, targets) };
        this.paths.set(z.id, path);
      }
      let goal = path.points[0];
      while (goal && Math.hypot(goal.x - z.x, goal.y - z.y) < 2) {
        path.points.shift();
        goal = path.points[0];
      }
      if (goal) {
        const distance = Math.hypot(goal.x - z.x, goal.y - z.y),
          step = Math.min(distance, SPEED * 0.38 * Math.min(dt, 0.1));
        const dx = ((goal.x - z.x) / distance) * step,
          dy = ((goal.y - z.y) / distance) * step;
        const oldX = z.x,
          oldY = z.y;
        if (fortressWalkable(z.x + dx, z.y, this.slots, true)) z.x += dx;
        if (fortressWalkable(z.x, z.y + dy, this.slots, true)) z.y += dy;
        z.isMoving = Math.hypot(z.x - oldX, z.y - oldY) > 0.01;
        z.direction =
          Math.abs(dx) > Math.abs(dy)
            ? dx > 0
              ? "right"
              : "left"
            : dy > 0
              ? "down"
              : "up";
      }
      const caught = targets.find(
        (p) =>
          Math.hypot(p.x - z.x, p.y - z.y) < 25 &&
          !(this.complete && insideFortress(p.x, p.y)),
      );
      if (caught) {
        z.pausedUntil = now + 2000;
        z.isMoving = false;
        this.boos.push({ zombieId: z.id, playerId: caught.id, x: z.x, y: z.y });
      }
    }
  }
  private findPath(zombie: Zombie, targets: Player[]) {
    // Breadth-first routes use the exact same obstacles as server movement. Try the nearest child first.
    const startX = Math.floor(zombie.x / TILE),
      startY = Math.floor(zombie.y / TILE);
    const start = startY * MAP_SIZE + startX;
    const queue = [start],
      parents = new Map<number, number>([[start, -1]]);
    for (let i = 0; i < queue.length; i++) {
      const key = queue[i],
        tx = key % MAP_SIZE,
        ty = Math.floor(key / MAP_SIZE);
      for (const [nx, ny] of [
        [tx - 1, ty],
        [tx + 1, ty],
        [tx, ty - 1],
        [tx, ty + 1],
      ]) {
        const next = ny * MAP_SIZE + nx;
        if (
          nx < 0 ||
          ny < 0 ||
          nx >= MAP_SIZE ||
          ny >= MAP_SIZE ||
          parents.has(next) ||
          !fortressWalkable(nx * TILE + 16, ny * TILE + 16, this.slots, true)
        )
          continue;
        parents.set(next, key);
        queue.push(next);
      }
    }
    for (const target of [...targets].sort(
      (a, b) =>
        Math.hypot(a.x - zombie.x, a.y - zombie.y) -
        Math.hypot(b.x - zombie.x, b.y - zombie.y),
    )) {
      if (this.complete && insideFortress(target.x, target.y)) continue;
      let key =
        Math.floor(target.y / TILE) * MAP_SIZE + Math.floor(target.x / TILE);
      if (!parents.has(key)) continue;
      const path: { x: number; y: number }[] = [];
      while (key !== start) {
        path.push({
          x: (key % MAP_SIZE) * TILE + 16,
          y: Math.floor(key / MAP_SIZE) * TILE + 16,
        });
        key = parents.get(key)!;
      }
      path.reverse();
      // First center the zombie in its cell: prevents corner cutting into a pond or wall.
      const center = { x: startX * TILE + 16, y: startY * TILE + 16 };
      if (Math.hypot(center.x - zombie.x, center.y - zombie.y) > 2)
        path.unshift(center);
      if (fortressWalkable(target.x, target.y, this.slots, true))
        path.push({ x: target.x, y: target.y });
      return path;
    }
    return [];
  }
  drainEvents() {
    const events = {
      placements: this.placements,
      boos: this.boos,
      completed: this.justCompleted,
    };
    this.placements = [];
    this.boos = [];
    this.justCompleted = false;
    return events;
  }
}
