import Phaser from "phaser";
import {
  HOUSE,
  BUILD_ITEMS,
  houseRoomAt,
  slotSize,
} from "../../../../shared/homestead";
import { TILE } from "../../../../shared/map";
import type { HomesteadSlot, FurnitureType } from "../../../../shared/types";

export function houseSectionTexture(
  scene: Phaser.Scene,
  slot: HomesteadSlot,
): string | null {
  if (slot.width === undefined && slot.height === undefined) return null;
  const key = `section-${slot.id}`,
    { width, height } = slotSize(slot),
    w = width * TILE,
    h = height * TILE;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w, h)!,
    c = tex.context;
  c.imageSmoothingEnabled = false;
  if (slot.itemType === "foundation") {
    for (let y = 0; y < h; y += 16)
      for (let x = 0; x < w; x += 16) {
        const room = houseRoomAt(
          slot.tileX * TILE + x + 8,
          slot.tileY * TILE + y + 8,
        );
        c.fillStyle = room?.color ?? "#e5d9bd";
        c.fillRect(x, y, 16, 16);
        c.fillStyle = "#ffffff24";
        c.fillRect(x + 1, y + 1, 14, 2);
        c.fillStyle = "#8a79671f";
        c.fillRect(x, y + 15, 16, 1);
      }
  } else if (slot.itemType === "roof") {
    const offsetX = (slot.tileX - HOUSE.x) * TILE,
      offsetY = (slot.tileY - HOUSE.y) * TILE;
    for (let y = 0; y < h; y += 16)
      for (let x = -(offsetX % 24); x < w; x += 24) {
        const gy = offsetY + y,
          gx = offsetX + x;
        c.fillStyle =
          (Math.floor(gy / 16) + Math.floor(gx / 24)) % 2
            ? "#b86853"
            : "#c9795b";
        c.fillRect(x, y, 24, 16);
        c.fillStyle = "#e3a27c";
        c.fillRect(x, y, 23, 2);
        c.fillStyle = "#985544";
        c.fillRect(x, y + 14, 24, 2);
      }
    if (slot.tileX === HOUSE.x) {
      c.fillStyle = "#885447";
      c.fillRect(0, 0, 5, h);
    }
    if (slot.tileX + width === HOUSE.x + HOUSE.width) {
      c.fillStyle = "#885447";
      c.fillRect(w - 5, 0, 5, h);
    }
    if (slot.tileY === HOUSE.y) {
      c.fillStyle = "#e6b38e";
      c.fillRect(0, 0, w, 5);
    }
    if (slot.tileY + height === HOUSE.y + HOUSE.height) {
      c.fillStyle = "#80503f";
      c.fillRect(0, h - 5, w, 5);
    }
    const ridge = (HOUSE.height * TILE) / 2 - offsetY;
    if (ridge >= 0 && ridge < h) {
      c.fillStyle = "#e0a27b";
      c.fillRect(0, ridge - 4, w, 8);
      c.fillStyle = "#8d5142";
      c.fillRect(0, ridge + 4, w, 3);
    }
  } else if (
    slot.itemType === "wood_wall" ||
    slot.itemType === "interior_wall"
  ) {
    c.fillStyle = slot.itemType === "interior_wall" ? "#bca581" : "#8c694b";
    c.fillRect(0, 0, w, h);
    for (let y = 3; y < h; y += 12) {
      c.fillStyle = slot.itemType === "interior_wall" ? "#e8d9b8" : "#cba67a";
      c.fillRect(3, y, w - 6, 9);
    }
    c.fillStyle = "#f2e2bf";
    c.fillRect(1, 0, w - 2, 5);
    c.fillStyle = "#78654d";
    c.fillRect(0, h - 4, w, 4);
  } else if (slot.itemType === "fence") {
    c.fillStyle = "#a88b5f";
    if (width > height) {
      c.fillRect(0, 8, w, 5);
      c.fillRect(0, 22, w, 5);
      for (let x = 0; x < w; x += 24) c.fillRect(x, 0, 5, h);
    } else {
      c.fillRect(8, 0, 5, h);
      c.fillRect(22, 0, 5, h);
      for (let y = 0; y < h; y += 24) c.fillRect(0, y, w, 5);
    }
  } else {
    const source = scene.textures
      .get(`home-${slot.itemType}`)
      .getSourceImage() as HTMLCanvasElement;
    c.drawImage(source, 0, 0, w, h);
  }
  tex.refresh();
  return key;
}

export function createHouseArt(scene: Phaser.Scene) {
  const paint = (
    key: string,
    w: number,
    h: number,
    draw: (c: CanvasRenderingContext2D) => void,
  ) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    t.context.imageSmoothingEnabled = false;
    draw(t.context);
    t.refresh();
  };
  for (const type of ["interior_wall", "room_door"] as const)
    paint(`home-${type}`, 32, 32, (c) => {
      c.fillStyle = type === "interior_wall" ? "#d8c3a0" : "#e1c789";
      c.fillRect(0, 0, 32, 32);
      if (type === "room_door") {
        c.clearRect(6, 0, 20, 32);
        c.fillStyle = "#aa895e";
        c.fillRect(2, 1, 4, 30);
        c.fillRect(26, 1, 4, 30);
      } else {
        c.fillStyle = "#f7e5c4";
        c.fillRect(0, 0, 32, 5);
        c.fillStyle = "#998365";
        c.fillRect(0, 27, 32, 5);
      }
    });
  const types: FurnitureType[] = [
    "bed",
    "wardrobe",
    "bedside_table",
    "sofa",
    "coffee_table",
    "bookshelf",
    "rug",
    "kitchen_counter",
    "stove",
    "fridge",
    "dining_table",
    "bathtub",
    "toilet",
    "washbasin",
    "armchair",
  ];
  for (const type of types) {
    const d = BUILD_ITEMS[type];
    paint(`home-${type}`, d.width * TILE, d.height * TILE, (c) => {
      const w = d.width * TILE,
        h = d.height * TILE,
        r = (color: string, x: number, y: number, rw: number, rh: number) => {
          c.fillStyle = color;
          c.fillRect(x, y, rw, rh);
        };
      r("#42563c24", 2, h - 6, w - 3, 5);
      if (type === "bed") {
        r("#936d4f", 2, 2, w - 4, h - 4);
        r("#e9dfbf", 5, 6, w - 10, h - 12);
        r("#7b9eae", 5, 24, w - 10, h - 29);
        r("#b6d0d5", 5, 26, w - 10, 5);
        r("#fff5df", 9, 9, w - 18, 13);
        r("#ad805b", 1, 1, w - 2, 5);
      } else if (type === "wardrobe" || type === "bookshelf") {
        r("#8b684d", 2, 1, w - 4, h - 3);
        r("#c39b6e", 5, 4, w - 10, h - 9);
        if (type === "wardrobe") {
          r("#8d6c4f", 15, 4, 2, h - 8);
          r("#e7c97f", 11, 17, 3, 3);
          r("#e7c97f", 19, 17, 3, 3);
        } else {
          for (let y = 6; y < 27; y += 10) {
            r("#775d46", 4, y + 7, 24, 3);
            for (let x = 5; x < 27; x += 5)
              r(
                ["#aa7b74", "#85a091", "#d7bd79"][Math.floor(x / 5) % 3],
                x,
                y,
                4,
                7,
              );
          }
        }
      } else if (type === "sofa" || type === "armchair") {
        r("#688f87", 2, 3, w - 4, h - 6);
        r("#9bb7a0", 5, 10, w - 10, h - 15);
        r("#557a73", 2, 1, w - 4, 8);
        r("#789e8d", 0, 8, 6, h - 10);
        r("#789e8d", w - 6, 8, 6, h - 10);
        if (type === "sofa") r("#6f9685", w / 2, 11, 2, h - 17);
      } else if (type === "rug") {
        r("#be8c8c", 1, 1, w - 2, h - 2);
        r("#ebd2b0", 5, 5, w - 10, h - 10);
        r("#ccaaa0", 9, 9, w - 18, h - 18);
        for (let x = 12; x < w - 10; x += 12) r("#f5dfb5", x, h / 2 - 3, 6, 6);
      } else if (type === "bathtub") {
        r("#88a7a6", 2, 2, w - 4, h - 4);
        r("#fff2d7", 4, 1, w - 8, h - 5);
        r("#9ed2d5", 9, 6, w - 18, h - 14);
        r("#d9eeee", 12, 9, w - 24, 3);
        r("#a5a79a", 4, 2, 7, 6);
      } else if (type === "toilet") {
        r("#b7c9bf", 7, 1, 18, 29);
        r("#fff4de", 5, 1, 22, 11);
        r("#f9f2df", 5, 12, 22, 17);
        r("#a6c5c4", 10, 15, 12, 8);
        r("#e8ddc1", 12, 3, 7, 3);
      } else if (type === "washbasin") {
        r("#ad9878", 3, 4, 26, 26);
        r("#f5edda", 2, 2, 28, 19);
        r("#a7cdcd", 7, 6, 18, 10);
        r("#8b9b93", 13, 1, 5, 9);
      } else if (type === "fridge") {
        r("#879c98", 3, 1, 26, 30);
        r("#e3e6d8", 5, 2, 22, 27);
        r("#93a7a2", 5, 12, 22, 2);
        r("#829a94", 22, 6, 3, 5);
        r("#829a94", 22, 17, 3, 8);
      } else if (type === "stove") {
        r("#8e9e97", 2, 2, 28, 28);
        r("#e5e4d3", 4, 3, 24, 22);
        for (const [x, y] of [
          [10, 9],
          [22, 9],
          [10, 19],
          [22, 19],
        ]) {
          r("#52665e", x - 4, y - 4, 7, 7);
          r("#a7b7a5", x - 2, y - 2, 3, 3);
        }
        r("#66776b", 5, 27, 22, 3);
      } else if (type === "kitchen_counter") {
        r("#a8845d", 2, 2, w - 4, h - 3);
        r("#e5d9b5", 1, 1, w - 2, 9);
        r("#d0b384", 5, 13, w - 10, h - 18);
        r("#947756", w / 2, 12, 2, h - 16);
        r("#ede0b7", w / 2 - 7, 19, 3, 3);
        r("#ede0b7", w / 2 + 5, 19, 3, 3);
      } else {
        r("#98734f", 5, 6, w - 10, h - 7);
        r("#d3ae7b", 2, 2, w - 4, h - 8);
        r("#ebcb94", 4, 3, w - 8, 3);
        if (type === "bedside_table") {
          r("#fff0c4", 11, 8, 10, 10);
          r("#9c8666", 14, 17, 4, 5);
        }
        if (type === "dining_table") {
          r("#f0e2c4", 12, 8, 12, 12);
          r("#f0e2c4", w - 24, 8, 12, 12);
        }
      }
    });
  }
}
