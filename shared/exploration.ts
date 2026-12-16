import { homesteadWalkable } from "./homestead.js";
import { SPEED } from "./map.js";
import type { HomesteadSlot, RideKind } from "./types.js";

export const RIDE_RADIUS = 66;
export const BOW_RANGE = 250;
export const BOW_COOLDOWN_MS = 800;
export const ARROW_SPEED = 510;
export const DEER_RESPAWN_MS = 8000;
export const RIDE_INFO: Record<RideKind, { label: string; speed: number }> = {
  horse: { label: "Kuda", speed: SPEED * 1.7 },
  bike: { label: "Sepeda", speed: SPEED * 1.5 },
};
export function clearBowPath(
  from: { x: number; y: number },
  to: { x: number; y: number },
  slots: HomesteadSlot[],
  canWalk = (x: number, y: number, radius: number) =>
    homesteadWalkable(x, y, slots, radius),
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y),
    steps = Math.max(1, Math.ceil(distance / 6));
  for (let i = 1; i <= steps; i++)
    if (
      !canWalk(
        from.x + ((to.x - from.x) * i) / steps,
        from.y + ((to.y - from.y) * i) / steps,
        2,
      )
    )
      return false;
  return true;
}
