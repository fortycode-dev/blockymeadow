// One deterministic collision map is shared by server simulation and client art.
export const TILE = 32;
export const MAP_SIZE = 48;
export const WORLD = MAP_SIZE * TILE;
export const SPEED = 155;
export const INTERACTION_RADIUS = 62;
export const SPAWN = { x: 24 * TILE + 16, y: 25 * TILE + 16 };
export const PONDS = [
  { x: 9, y: 12, w: 7, h: 5 },
  { x: 33, y: 29, w: 6, h: 5 },
];
export const FISHING_RADIUS = 64;
// Use actual water tiles, including clipped pond corners, for both the prompt and server validation.
export function fishingSpotAt(x: number, y: number) {
  let nearest: {
    pondId: number;
    x: number;
    y: number;
    distance: number;
  } | null = null;
  for (const [pondId, pond] of PONDS.entries()) {
    for (let tx = pond.x; tx < pond.x + pond.w; tx++)
      for (let ty = pond.y; ty < pond.y + pond.h; ty++) {
        if (!waterAt(tx, ty)) continue;
        const wx = tx * TILE + 16,
          wy = ty * TILE + 16,
          distance = Math.hypot(wx - x, wy - y);
        if (
          distance <= FISHING_RADIUS &&
          (!nearest || distance < nearest.distance)
        )
          nearest = { pondId, x: wx, y: wy, distance };
      }
  }
  return nearest;
}
export const TREES = [
  [5, 5],
  [12, 5],
  [19, 6],
  [29, 5],
  [37, 6],
  [43, 5],
  [7, 9],
  [22, 10],
  [32, 11],
  [40, 12],
  [5, 19],
  [19, 18],
  [28, 17],
  [43, 20],
  [9, 25],
  [16, 27],
  [31, 24],
  [40, 25],
  [5, 33],
  [13, 35],
  [24, 34],
  [44, 35],
  [7, 41],
  [18, 42],
  [29, 41],
  [38, 41],
  [43, 43],
];
export function seeded(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function isPath(tx: number, ty: number) {
  return (
    Math.abs(tx - 24) <= 1 ||
    Math.abs(ty - 24) <= 1 ||
    (ty > 7 &&
      ty < 40 &&
      Math.abs(tx - (24 + Math.round(Math.sin(ty * 0.23) * 9))) < 1.2)
  );
}
export function waterAt(tx: number, ty: number) {
  return PONDS.some(
    (p) =>
      tx >= p.x &&
      tx < p.x + p.w &&
      ty >= p.y &&
      ty < p.y + p.h &&
      !(
        (tx === p.x || tx === p.x + p.w - 1) &&
        (ty === p.y || ty === p.y + p.h - 1)
      ),
  );
}
export function walkable(
  x: number,
  y: number,
  radius = 10,
  clearedTree?: (tx: number, ty: number) => boolean,
) {
  if (
    x - radius < TILE * 2 ||
    y - radius < TILE * 2 ||
    x + radius > WORLD - TILE * 2 ||
    y + radius > WORLD - TILE * 2
  )
    return false;
  for (const ox of [-radius, radius])
    for (const oy of [-radius, radius])
      if (waterAt(Math.floor((x + ox) / TILE), Math.floor((y + oy) / TILE)))
        return false;
  return !TREES.some(
    ([tx, ty]) =>
      !clearedTree?.(tx, ty) &&
      Math.abs(x - (tx * TILE + 16)) < 10 + radius &&
      Math.abs(y - (ty * TILE + 23)) < 8 + radius,
  );
}
export function movePosition(
  pos: { x: number; y: number },
  dx: number,
  dy: number,
  dt: number,
  canWalk: (x: number, y: number) => boolean = walkable,
  speed = SPEED,
) {
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  const x = pos.x + dx * speed * dt;
  if (canWalk(x, pos.y)) pos.x = x;
  const y = pos.y + dy * speed * dt;
  if (canWalk(pos.x, y)) pos.y = y;
}
export function reachableTiles(
  canWalk: (x: number, y: number, radius: number) => boolean = walkable,
) {
  const queue: [number, number][] = [
    [Math.floor(SPAWN.x / TILE), Math.floor(SPAWN.y / TILE)],
  ];
  const visited = new Set<string>();
  const output: { x: number; y: number }[] = [];
  for (let i = 0; i < queue.length; i++) {
    const [tx, ty] = queue[i],
      key = `${tx},${ty}`;
    if (visited.has(key)) continue;
    visited.add(key);
    const x = tx * TILE + 16,
      y = ty * TILE + 16;
    if (!canWalk(x, y, 16)) continue;
    output.push({ x, y });
    queue.push([tx - 1, ty], [tx + 1, ty], [tx, ty - 1], [tx, ty + 1]);
  }
  return output;
}
