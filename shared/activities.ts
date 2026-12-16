import { TILE, SPEED, walkable } from "./map.js";
import {
  BUILD_ITEMS,
  clearedHomeTree,
  homePondAt,
  overlapsHomeSlot,
} from "./homestead.js";
import type {
  FarmAnimalKind,
  HomesteadSlot,
  HomesteadActivities,
} from "./types.js";
export function postHomeSlots(state: HomesteadActivities) {
  return [...state.barnSlots, ...(state.furnitureSlots ?? [])];
}

export const POOL = {
  x: 19 * TILE,
  y: 9 * TILE,
  width: 10 * TILE,
  height: 5 * TILE,
  entry: { x: 24 * TILE, y: 15 * TILE },
};
export const SLIDE = {
  x: 35 * TILE,
  y: 10 * TILE,
  width: 5 * TILE,
  height: 4 * TILE,
  entry: { x: 1100, y: 432 },
  top: { x: 1144, y: 384 },
  exit: { x: 1296, y: 464 },
  climbMs: 3000,
  slideMs: 1700,
  lift: 52,
};
export const SEESAW = {
  x: 1248,
  y: 544,
  width: 160,
  height: 48,
  seats: [
    { x: 1184, y: 544 },
    { x: 1312, y: 544 },
  ],
  entries: [
    { x: 1184, y: 584 },
    { x: 1312, y: 584 },
  ],
};
export const ACTIVITY_RADIUS = 72;
export const SWIM_SPEED = SPEED * 0.6;
export const BARNS = {
  chicken: {
    label: "Kandang ayam",
    itemType: "chicken_barn_part",
    x: 35 * TILE,
    y: 19 * TILE,
    width: 6 * TILE,
    height: 4 * TILE,
    count: 4,
    pen: { x: 35 * TILE, y: 24 * TILE, width: 3 * TILE, height: 4 * TILE },
  },
  cow: {
    label: "Kandang sapi",
    itemType: "cow_barn_part",
    x: 38 * TILE,
    y: 24 * TILE,
    width: 8 * TILE,
    height: 4 * TILE,
    count: 3,
    pen: { x: 40 * TILE, y: 29 * TILE, width: 5 * TILE, height: 5 * TILE },
  },
} as const;
export function inRect(
  x: number,
  y: number,
  rect: { x: number; y: number; width: number; height: number },
  radius = 0,
) {
  return (
    x + radius > rect.x &&
    x - radius < rect.x + rect.width &&
    y + radius > rect.y &&
    y - radius < rect.y + rect.height
  );
}
export function inPostHomeArea(x: number, y: number) {
  return (
    inRect(x, y, {
      x: 18 * TILE,
      y: 8 * TILE,
      width: 12 * TILE,
      height: 8 * TILE,
    }) ||
    inRect(x, y, {
      x: 33 * TILE,
      y: 8 * TILE,
      width: 13 * TILE,
      height: 27 * TILE,
    })
  );
}
export function clearedPostHomeTree(tx: number, ty: number) {
  return (
    clearedHomeTree(tx, ty) || inPostHomeArea(tx * TILE + 16, ty * TILE + 16)
  );
}
export function createBarnSlots(): HomesteadSlot[] {
  const slots: HomesteadSlot[] = [];
  for (const [kind, barn] of Object.entries(BARNS))
    for (let dy = 0; dy < barn.height; dy += 2 * TILE)
      for (let dx = 0; dx < barn.width; dx += 2 * TILE)
        slots.push({
          id: `barn-${kind}-${dx}-${dy}`,
          tileX: (barn.x + dx) / TILE,
          tileY: (barn.y + dy) / TILE,
          category: "yard",
          itemType: barn.itemType,
          layer: 1,
          filled: false,
        });
  return slots;
}
export function barnComplete(kind: FarmAnimalKind, slots: HomesteadSlot[]) {
  const own = slots.filter((s) => s.itemType === BARNS[kind].itemType);
  return own.length > 0 && own.every((s) => s.filled);
}
export function activityWalkable(
  x: number,
  y: number,
  slots: HomesteadSlot[],
  barnSlots: HomesteadSlot[],
  radius = 10,
) {
  if (!walkable(x, y, radius, clearedPostHomeTree)) return false;
  if (
    inRect(x, y, POOL, radius) ||
    inRect(x, y, SLIDE, radius) ||
    inRect(
      x,
      y,
      { x: SEESAW.x - 80, y: SEESAW.y - 18, width: 160, height: 36 },
      radius,
    )
  )
    return false;
  for (const ox of [-radius, radius])
    for (const oy of [-radius, radius])
      if (homePondAt(Math.floor((x + ox) / TILE), Math.floor((y + oy) / TILE)))
        return false;
  return ![...slots, ...barnSlots].some(
    (s) =>
      s.filled &&
      BUILD_ITEMS[s.itemType].solid &&
      overlapsHomeSlot(x, y, s, radius),
  );
}
