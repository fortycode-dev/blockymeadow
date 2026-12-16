import { TILE, walkable } from "./map.js";
import type {
  BuildCategory,
  BuildItem,
  BuildItemType,
  HomesteadSlot,
} from "./types.js";

export const HOMESTEAD = { x: 16, y: 16, width: 17, height: 18 };
export const HOME_PLACE_RADIUS = 58;
export const HOME_BONUS = 10;
export const HOME_CELEBRATION_MS = 8000;
export const BUILD_CATEGORIES: Record<
  BuildCategory,
  { label: string; icon: string; color: string }
> = {
  house: { label: "Rumah", icon: "⌂", color: "#b87955" },
  garden: { label: "Kebun", icon: "✿", color: "#6c985c" },
  yard: { label: "Halaman", icon: "▥", color: "#bb9c4f" },
};
export const BUILD_ITEMS: Record<
  BuildItemType,
  {
    category: BuildCategory;
    label: string;
    layer: number;
    width: number;
    height: number;
    solid?: boolean;
  }
> = {
  chicken_barn_part: {
    category: "yard",
    label: "Bagian kandang ayam",
    layer: 1,
    width: 2,
    height: 2,
    solid: true,
  },
  cow_barn_part: {
    category: "yard",
    label: "Bagian kandang sapi",
    layer: 1,
    width: 2,
    height: 2,
    solid: true,
  },
  foundation: {
    category: "house",
    label: "Lantai batu",
    layer: 0,
    width: 2,
    height: 2,
  },
  wood_wall: {
    category: "house",
    label: "Dinding kayu",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  window: {
    category: "house",
    label: "Jendela kaca",
    layer: 2,
    width: 1,
    height: 1,
  },
  front_door: {
    category: "house",
    label: "Pintu depan",
    layer: 2,
    width: 2,
    height: 1,
  },
  roof: {
    category: "house",
    label: "Atap merah",
    layer: 3,
    width: 2,
    height: 1,
  },
  chimney: {
    category: "house",
    label: "Cerobong asap",
    layer: 4,
    width: 1,
    height: 1,
  },
  flower_bed: {
    category: "garden",
    label: "Petak bunga",
    layer: 1,
    width: 2,
    height: 2,
  },
  vegetable_plot: {
    category: "garden",
    label: "Kebun wortel",
    layer: 0,
    width: 2,
    height: 2,
  },
  berry_bush: {
    category: "garden",
    label: "Semak beri",
    layer: 1,
    width: 2,
    height: 1,
  },
  mini_tree: {
    category: "garden",
    label: "Pohon buah mini",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  lily_pad: {
    category: "garden",
    label: "Teratai kolam",
    layer: 0,
    width: 2,
    height: 1,
  },
  fence: {
    category: "yard",
    label: "Pagar kayu",
    layer: 1,
    width: 1,
    height: 3,
    solid: true,
  },
  gate: {
    category: "yard",
    label: "Gerbang halaman",
    layer: 1,
    width: 2,
    height: 1,
  },
  cobble_path: {
    category: "yard",
    label: "Jalan setapak",
    layer: 0,
    width: 2,
    height: 2,
  },
  lantern: {
    category: "yard",
    label: "Lentera taman",
    layer: 1,
    width: 1,
    height: 1,
  },
  bench: {
    category: "yard",
    label: "Bangku taman",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  mailbox: {
    category: "yard",
    label: "Kotak surat",
    layer: 1,
    width: 1,
    height: 1,
  },
  well: {
    category: "yard",
    label: "Sumur harapan",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
};
export function buildItem(itemType: BuildItemType): BuildItem {
  const { category, label } = BUILD_ITEMS[itemType];
  return { category, itemType, label };
}
export function createHomesteadSlots(): HomesteadSlot[] {
  const slots: HomesteadSlot[] = [];
  const add = (type: BuildItemType, positions: number[][]) => {
    for (const [tileX, tileY] of positions) {
      const def = BUILD_ITEMS[type];
      slots.push({
        id: `home-${type}-${tileX}-${tileY}`,
        tileX,
        tileY,
        category: def.category,
        itemType: type,
        layer: def.layer,
        filled: false,
      });
    }
  };
  add("foundation", [
    [21, 19],
    [23, 19],
    [25, 19],
    [21, 21],
    [23, 21],
    [25, 21],
  ]);
  add("wood_wall", [
    [21, 20],
    [25, 20],
    [21, 22],
    [25, 22],
    [23, 18],
  ]);
  add("window", [
    [22, 22],
    [25, 22],
  ]);
  add("front_door", [[23, 22]]);
  add("roof", [
    [21, 20],
    [23, 20],
    [25, 20],
  ]);
  add("chimney", [[25, 18]]);
  add("flower_bed", [
    [18, 20],
    [29, 20],
    [18, 27],
    [29, 27],
  ]);
  add("vegetable_plot", [
    [18, 24],
    [29, 24],
  ]);
  add("berry_bush", [
    [18, 30],
    [29, 30],
  ]);
  add("mini_tree", [
    [18, 17],
    [30, 17],
  ]);
  add("lily_pad", [
    [18, 32],
    [30, 32],
  ]);
  add("fence", [
    [20, 25],
    [20, 28],
    [27, 25],
    [27, 28],
    [20, 31],
    [25, 31],
  ]);
  add("gate", [[23, 31]]);
  add("cobble_path", [
    [23, 23],
    [23, 26],
    [23, 29],
  ]);
  add("lantern", [
    [21, 30],
    [26, 30],
  ]);
  add("bench", [[25, 25]]);
  add("mailbox", [[25, 32]]);
  add("well", [[25, 27]]);
  return slots;
}
export function inHomesteadArea(x: number, y: number, padding = 0) {
  return (
    x >= HOMESTEAD.x * TILE - padding &&
    y >= HOMESTEAD.y * TILE - padding &&
    x <= (HOMESTEAD.x + HOMESTEAD.width) * TILE + padding &&
    y <= (HOMESTEAD.y + HOMESTEAD.height) * TILE + padding
  );
}
export function clearedHomeTree(tx: number, ty: number) {
  return inHomesteadArea(tx * TILE + 16, ty * TILE + 16);
}
export function homePondAt(tx: number, ty: number) {
  return ty === 32 && ((tx >= 18 && tx <= 19) || (tx >= 30 && tx <= 31));
}
export function slotSize(slot: HomesteadSlot) {
  const def = BUILD_ITEMS[slot.itemType];
  if (slot.itemType === "fence" && slot.tileY === 31)
    return { width: 3, height: 1 };
  if (slot.itemType === "cobble_path") return { width: 2, height: 3 };
  return { width: def.width, height: def.height };
}
export function slotCenter(slot: HomesteadSlot) {
  const { width, height } = slotSize(slot);
  return {
    x: (slot.tileX + width / 2) * TILE,
    y: (slot.tileY + height / 2) * TILE,
  };
}
export function overlapsHomeSlot(
  x: number,
  y: number,
  slot: HomesteadSlot,
  radius = 10,
) {
  const { width, height } = slotSize(slot);
  return (
    x + radius > slot.tileX * TILE &&
    x - radius < (slot.tileX + width) * TILE &&
    y + radius > slot.tileY * TILE &&
    y - radius < (slot.tileY + height) * TILE
  );
}
export function homeTerrainWalkable(x: number, y: number, radius = 10) {
  if (!walkable(x, y, radius, clearedHomeTree)) return false;
  for (const ox of [-radius, radius])
    for (const oy of [-radius, radius])
      if (homePondAt(Math.floor((x + ox) / TILE), Math.floor((y + oy) / TILE)))
        return false;
  return true;
}
export function homesteadWalkable(
  x: number,
  y: number,
  slots: HomesteadSlot[],
  radius = 10,
) {
  return (
    homeTerrainWalkable(x, y, radius) &&
    !slots.some(
      (s) =>
        s.filled &&
        BUILD_ITEMS[s.itemType].solid &&
        overlapsHomeSlot(x, y, s, radius),
    )
  );
}
// Large structures can be reached from their edges, including lily pads placed from dry land.
export function distanceToHomeSlot(x: number, y: number, slot: HomesteadSlot) {
  const { width, height } = slotSize(slot);
  return Math.hypot(
    Math.max(slot.tileX * TILE - x, 0, x - (slot.tileX + width) * TILE),
    Math.max(slot.tileY * TILE - y, 0, y - (slot.tileY + height) * TILE),
  );
}
