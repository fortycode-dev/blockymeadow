import { TILE, walkable } from "./map.js";
import type { FortressSlot } from "./types.js";

export const FORTRESS = { x: 21, y: 21, size: 6, gateX: 24, gateY: 26 };
export const PLACE_RADIUS = 54;
export const WALL_BONUS = 5;
export const FORTRESS_CENTER = { x: 24 * TILE, y: 24 * TILE };

export function createFortressSlots(): FortressSlot[] {
  const slots: FortressSlot[] = [];
  for (let ty = FORTRESS.y; ty < FORTRESS.y + FORTRESS.size; ty++)
    for (let tx = FORTRESS.x; tx < FORTRESS.x + FORTRESS.size; tx++) {
      if (
        tx !== FORTRESS.x &&
        tx !== FORTRESS.x + FORTRESS.size - 1 &&
        ty !== FORTRESS.y &&
        ty !== FORTRESS.y + FORTRESS.size - 1
      )
        continue;
      slots.push({
        id: `wall-${tx}-${ty}`,
        tileX: tx,
        tileY: ty,
        gate: tx === FORTRESS.gateX && ty === FORTRESS.gateY,
        filled: false,
      });
    }
  return slots;
}
export function inFortressArea(x: number, y: number, padding = 0) {
  return (
    x >= FORTRESS.x * TILE - padding &&
    y >= FORTRESS.y * TILE - padding &&
    x <= (FORTRESS.x + FORTRESS.size) * TILE + padding &&
    y <= (FORTRESS.y + FORTRESS.size) * TILE + padding
  );
}
export function insideFortress(x: number, y: number) {
  return (
    x > (FORTRESS.x + 1) * TILE &&
    x < (FORTRESS.x + FORTRESS.size - 1) * TILE &&
    y > (FORTRESS.y + 1) * TILE &&
    y < (FORTRESS.y + FORTRESS.size - 1) * TILE
  );
}
export function overlapsSlot(
  x: number,
  y: number,
  slot: FortressSlot,
  radius = 10,
) {
  return (
    x + radius > slot.tileX * TILE &&
    x - radius < (slot.tileX + 1) * TILE &&
    y + radius > slot.tileY * TILE &&
    y - radius < (slot.tileY + 1) * TILE
  );
}
// Ghost slots never collide. A completed gate lets children through but keeps zombies out.
export function fortressWalkable(
  x: number,
  y: number,
  slots: FortressSlot[],
  zombie = false,
  radius = 10,
) {
  return (
    walkable(x, y, radius) &&
    !slots.some(
      (s) => s.filled && (zombie || !s.gate) && overlapsSlot(x, y, s, radius),
    )
  );
}
