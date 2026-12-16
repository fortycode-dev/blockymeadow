import { TILE, walkable } from "./map.js";
import type {
  BuildCategory,
  BuildItem,
  BuildItemType,
  HomesteadSlot,
  HouseRoomId,
} from "./types.js";

export const HOMESTEAD = { x: 16, y: 16, width: 17, height: 21 };
export const HOUSE = {
  x: 17,
  y: 16,
  width: 15,
  height: 15,
  door: { x: 24, y: 30 },
};
export const HOUSE_ROOMS: {
  id: HouseRoomId;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
}[] = [
  {
    id: "bedroom_one",
    label: "Kamar tidur 1",
    x: 18,
    y: 17,
    width: 4,
    height: 5,
    color: "#e5c2b2",
  },
  {
    id: "bedroom_two",
    label: "Kamar tidur 2",
    x: 27,
    y: 17,
    width: 4,
    height: 5,
    color: "#b9ced5",
  },
  {
    id: "living_room",
    label: "Ruang keluarga",
    x: 18,
    y: 23,
    width: 4,
    height: 7,
    color: "#dfcfaa",
  },
  {
    id: "kitchen",
    label: "Dapur",
    x: 27,
    y: 23,
    width: 4,
    height: 3,
    color: "#c7d4b5",
  },
  {
    id: "bathroom",
    label: "Kamar mandi",
    x: 27,
    y: 27,
    width: 4,
    height: 3,
    color: "#b6d7d5",
  },
];
export const HOME_PONDS = [
  { x: 20, y: 35 },
  { x: 26, y: 35 },
];
export function insideHouse(x: number, y: number) {
  return (
    x > HOUSE.x * TILE &&
    x < (HOUSE.x + HOUSE.width) * TILE &&
    y > HOUSE.y * TILE &&
    y < (HOUSE.y + HOUSE.height) * TILE
  );
}
export function houseRoomAt(x: number, y: number) {
  return HOUSE_ROOMS.find(
    (r) =>
      x >= r.x * TILE &&
      x < (r.x + r.width) * TILE &&
      y >= r.y * TILE &&
      y < (r.y + r.height) * TILE,
  );
}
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
  furniture: { label: "Perabot", icon: "▤", color: "#719fac" },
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
  interior_wall: {
    category: "house",
    label: "Dinding pembatas ruangan",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  room_door: {
    category: "house",
    label: "Pintu antar-ruangan",
    layer: 2,
    width: 1,
    height: 1,
  },
  bed: {
    category: "furniture",
    label: "Tempat tidur",
    layer: 1,
    width: 2,
    height: 2,
    solid: true,
  },
  wardrobe: {
    category: "furniture",
    label: "Lemari pakaian",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  bedside_table: {
    category: "furniture",
    label: "Meja samping tempat tidur",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  sofa: {
    category: "furniture",
    label: "Sofa keluarga",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  coffee_table: {
    category: "furniture",
    label: "Meja ruang keluarga",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  bookshelf: {
    category: "furniture",
    label: "Rak buku",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  rug: {
    category: "furniture",
    label: "Karpet hangat",
    layer: 0,
    width: 2,
    height: 2,
  },
  kitchen_counter: {
    category: "furniture",
    label: "Meja dapur",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  stove: {
    category: "furniture",
    label: "Kompor",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  fridge: {
    category: "furniture",
    label: "Kulkas",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  dining_table: {
    category: "furniture",
    label: "Meja makan",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  bathtub: {
    category: "furniture",
    label: "Bak mandi",
    layer: 1,
    width: 2,
    height: 1,
    solid: true,
  },
  toilet: {
    category: "furniture",
    label: "Toilet",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  washbasin: {
    category: "furniture",
    label: "Wastafel",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
  armchair: {
    category: "furniture",
    label: "Kursi santai",
    layer: 1,
    width: 1,
    height: 1,
    solid: true,
  },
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
  const add = (
    itemType: BuildItemType,
    tileX: number,
    tileY: number,
    width?: number,
    height?: number,
  ) => {
    const def = BUILD_ITEMS[itemType];
    slots.push({
      id: `home-${itemType}-${tileX}-${tileY}`,
      tileX,
      tileY,
      category: def.category,
      itemType,
      layer: def.layer,
      filled: false,
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
    });
  };
  for (let y = 16; y < 31; y += 5)
    for (let x = 17; x < 32; x += 5) {
      add("foundation", x, y, 5, 5);
      add("roof", x, y, 5, 5);
    }
  for (let x = 17; x < 32; x += 3) add("wood_wall", x, 16, 3, 1);
  for (const [x, w] of [
    [17, 3],
    [20, 3],
    [23, 1],
    [26, 3],
    [29, 3],
  ])
    add("wood_wall", x, 30, w, 1);
  for (const x of [17, 31])
    for (const [y, h] of [
      [17, 4],
      [21, 4],
      [25, 5],
    ])
      add("wood_wall", x, y, 1, h);
  for (const [x, y, h] of [
    [22, 17, 2],
    [22, 20, 2],
    [22, 22, 4],
    [22, 27, 3],
    [26, 17, 2],
    [26, 20, 4],
    [26, 25, 3],
    [26, 29, 1],
  ])
    add("interior_wall", x, y, 1, h);
  for (const [x, y] of [
    [18, 22],
    [27, 22],
    [27, 26],
  ])
    add("interior_wall", x, y, 4, 1);
  for (const [x, y] of [
    [22, 19],
    [22, 26],
    [26, 19],
    [26, 24],
    [26, 28],
  ])
    add("room_door", x, y);
  add("front_door", 24, 30);
  for (const [x, y] of [
    [18, 30],
    [21, 30],
    [28, 30],
    [30, 30],
  ])
    add("window", x, y);
  add("chimney", 29, 17);
  for (const [x, y] of [
    [17, 31],
    [20, 31],
    [27, 31],
    [30, 31],
  ])
    add("flower_bed", x, y);
  for (const [x, y] of [
    [17, 34],
    [29, 34],
  ])
    add("vegetable_plot", x, y);
  for (const [x, y] of [
    [20, 34],
    [26, 34],
  ])
    add("berry_bush", x, y);
  for (const [x, y] of [
    [22, 32],
    [26, 32],
  ])
    add("mini_tree", x, y);
  for (const p of HOME_PONDS) add("lily_pad", p.x, p.y);
  add("fence", 16, 31, 1, 6);
  add("fence", 32, 31, 1, 6);
  for (const [x, w] of [
    [17, 3],
    [20, 4],
    [26, 3],
    [29, 3],
  ])
    add("fence", x, 36, w, 1);
  add("gate", 24, 36);
  for (const y of [31, 33, 35]) add("cobble_path", 24, y, 2, 2);
  add("lantern", 23, 34);
  add("lantern", 26, 33);
  add("bench", 21, 33);
  add("mailbox", 28, 35);
  add("well", 27, 33);
  return slots;
}
export const HOME_TOTAL = createHomesteadSlots().length;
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
  return HOME_PONDS.some((p) => ty === p.y && tx >= p.x && tx < p.x + 2);
}
export function slotSize(slot: HomesteadSlot) {
  const def = BUILD_ITEMS[slot.itemType];
  if (slot.width !== undefined || slot.height !== undefined)
    return {
      width: slot.width ?? def.width,
      height: slot.height ?? def.height,
    };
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
