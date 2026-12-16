import Phaser from "phaser";
import {
  isPath,
  MAP_SIZE,
  PONDS,
  seeded,
  TILE,
  TREES,
  waterAt,
  WORLD,
} from "../../../../shared/map";
import type { GameMode } from "../../../../shared/types";
import {
  clearedPostHomeTree,
  inPostHomeArea,
} from "../../../../shared/activities";
import { FORTRESS, inFortressArea } from "../../../../shared/fortress";
import {
  clearedHomeTree,
  homePondAt,
  HOMESTEAD,
  inHomesteadArea,
  HOUSE,
  HOME_PONDS,
} from "../../../../shared/homestead";

export function buildMeadow(
  scene: Phaser.Scene,
  mode: GameMode = "meadow",
  postHome = false,
) {
  const existing = new Set(scene.children.list);
  const night = mode === "halloween";
  const home = mode === "homestead";
  const rng = seeded(9182);
  const groundKey = home
    ? postHome
      ? "homestead-ground-post"
      : "homestead-ground"
    : night
      ? "halloween-ground"
      : "meadow-ground";
  const texture = scene.textures.exists(groundKey)
    ? (scene.textures.get(groundKey) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(groundKey, WORLD, WORLD)!;
  const ctx = texture.context;
  ctx.imageSmoothingEnabled = false;
  for (let ty = 0; ty < MAP_SIZE; ty++)
    for (let tx = 0; tx < MAP_SIZE; tx++) {
      const key = isPath(tx, ty)
        ? night
          ? "nightpath"
          : "path"
        : `${night ? "nightgrass" : "grass"}${Math.floor(rng() * 4)}`;
      ctx.drawImage(
        scene.textures.get(key).getSourceImage() as HTMLCanvasElement,
        tx * TILE,
        ty * TILE,
      );
      if (waterAt(tx, ty)) {
        ctx.fillStyle = night ? "#74647b" : "#d4cf9c";
        ctx.fillRect(tx * TILE - 4, ty * TILE - 4, TILE + 8, TILE + 8);
      }
    }
  for (let ty = 0; ty < MAP_SIZE; ty++)
    for (let tx = 0; tx < MAP_SIZE; tx++)
      if (waterAt(tx, ty)) {
        ctx.fillStyle = night
          ? (tx + ty) % 3 === 0
            ? "#354f73"
            : "#3f5c7f"
          : (tx + ty) % 3 === 0
            ? "#78b6bc"
            : "#80bfc2";
        ctx.fillRect(tx * TILE, ty * TILE, TILE, TILE);
        ctx.fillStyle = night ? "#7983ac" : "#9cd0cd";
        ctx.fillRect(tx * TILE + 4, ty * TILE + 13, 12, 2);
        ctx.fillStyle = night ? "#4f618c" : "#69a9b1";
        ctx.fillRect(tx * TILE + 17, ty * TILE + 25, 10, 2);
      }
  // A welcoming square and a small stepping-stone garden.
  ctx.fillStyle = night ? "#53536d" : "#e1d1a5";
  ctx.fillRect(22 * TILE, 22 * TILE, 5 * TILE, 5 * TILE);
  ctx.fillStyle = night ? "#69647c" : "#d4c294";
  for (let i = 0; i < 12; i++)
    ctx.fillRect(
      22 * TILE + ((i * 47) % 154),
      22 * TILE + ((i * 61) % 154),
      4,
      2,
    );
  texture.refresh();
  if (night) {
    ctx.fillStyle = "#55556f";
    ctx.fillRect(
      FORTRESS.x * TILE,
      FORTRESS.y * TILE,
      FORTRESS.size * TILE,
      FORTRESS.size * TILE,
    );
  }
  if (home) {
    ctx.fillStyle = "#b3c98b";
    ctx.fillRect(
      HOMESTEAD.x * TILE,
      HOMESTEAD.y * TILE,
      HOMESTEAD.width * TILE,
      HOMESTEAD.height * TILE,
    );
    ctx.fillStyle = "#c0d297";
    ctx.fillRect(
      HOUSE.x * TILE,
      HOUSE.y * TILE,
      HOUSE.width * TILE,
      HOUSE.height * TILE,
    );
    ctx.fillStyle = "#abc180";
    ctx.fillRect(16 * TILE, 31 * TILE, 17 * TILE, 6 * TILE);
    for (const { x: tx, y: ty } of HOME_PONDS) {
      ctx.fillStyle = "#d8cf9f";
      ctx.fillRect(tx * TILE - 5, ty * TILE - 5, 2 * TILE + 10, TILE + 10);
      ctx.fillStyle = "#7fbabd";
      ctx.fillRect(tx * TILE, ty * TILE, 2 * TILE, TILE);
      ctx.fillStyle = "#b1d8cf";
      ctx.fillRect(tx * TILE + 8, ty * TILE + 9, 18, 2);
      ctx.fillRect(tx * TILE + 37, ty * TILE + 23, 16, 2);
    }
  }
  texture.refresh();
  scene.add.image(0, 0, groundKey).setOrigin(0).setDepth(-100);
  const trees: Phaser.GameObjects.Image[] = [];
  for (const [tx, ty] of TREES.filter(
    ([x, y]) =>
      !home || !(postHome ? clearedPostHomeTree(x, y) : clearedHomeTree(x, y)),
  ))
    trees.push(
      scene.add
        .image(
          tx * TILE + 16,
          ty * TILE + 31,
          night
            ? tx % 2
              ? "autumn-tree"
              : "twisted-tree"
            : (tx + ty) % 3 === 0
              ? "birch"
              : "tree",
        )
        .setOrigin(0.5, 1)
        .setDepth(ty * TILE + 25)
        .setScale(1.45),
    );
  for (let i = 0; i < 600; i++) {
    const tx = 2 + Math.floor(rng() * (MAP_SIZE - 4)),
      ty = 2 + Math.floor(rng() * (MAP_SIZE - 4));
    if (
      isPath(tx, ty) ||
      waterAt(tx, ty) ||
      (night && inFortressArea(tx * TILE, ty * TILE, 48)) ||
      (home &&
        (inHomesteadArea(tx * TILE, ty * TILE, 16) ||
          (postHome && inPostHomeArea(tx * TILE, ty * TILE)))) ||
      TREES.some(([x, y]) => Math.abs(x - tx) < 1 && Math.abs(y - ty) < 1)
    )
      continue;
    const x = tx * TILE + rng() * 24,
      y = ty * TILE + rng() * 24;
    const key = night
      ? i % 7 === 0
        ? "web"
        : i % 5 === 0
          ? "rock"
          : "pumpkin"
      : i % 13 === 0
        ? "rock"
        : i % 11 === 0
          ? "bush"
          : i % 3 === 0
            ? "poppy"
            : i % 5 === 0
              ? "blueflower"
              : "flower";
    if (night && key === "pumpkin" && i % 4 !== 0) continue;
    scene.add
      .image(x, y, key)
      .setOrigin(0.5, 1)
      .setDepth(y - 2)
      .setScale(key === "bush" ? 1.2 : 0.7 + rng() * 0.25);
    if (night && key === "pumpkin") addGlow(x, y - 10, 26);
  }
  // Blocky wooden fence; decorative outside trees frame the playable boundary.
  const fence = scene.add.graphics().setDepth(60);
  for (let i = 1; i < 47; i++) {
    for (const side of [1, 46]) {
      fence.fillStyle(0xb69867);
      fence.fillRect(i * TILE, side * TILE, 32, 4);
      fence.fillRect(i * TILE, side * TILE + 9, 32, 3);
      fence.fillStyle(0x8b754f);
      fence.fillRect(i * TILE, side * TILE - 5, 5, 22);
      fence.fillStyle(0xb69867);
      fence.fillRect(side * TILE, i * TILE, 4, 32);
      fence.fillStyle(0x8b754f);
      fence.fillRect(side * TILE - 1, i * TILE, 7, 5);
    }
    if (i % 2 === 0)
      for (const [x, y] of [
        [i * TILE, 30],
        [i * TILE, WORLD - 8],
        [16, i * TILE],
        [WORLD - 16, i * TILE],
      ])
        scene.add
          .image(x, y, night ? "autumn-tree" : i % 3 ? "tree" : "birch")
          .setOrigin(0.5, 1)
          .setDepth(y)
          .setScale(1.35);
  }
  // Wooden welcome sign and flower planters, away from spawn collision.
  if (!night && !home) {
    const sign = scene.add.graphics().setDepth(22 * TILE + 15);
    sign.fillStyle(0x8c714c);
    sign.fillRect(24 * TILE + 13, 21 * TILE + 12, 5, 34);
    sign.fillStyle(0xc3a472);
    sign.fillRect(23 * TILE + 12, 21 * TILE, 75, 25);
    sign.lineStyle(2, 0x9b8059);
    sign.strokeRect(23 * TILE + 12, 21 * TILE, 75, 25);
    scene.add
      .text(24 * TILE + 17, 21 * TILE + 12, "MEADOW", {
        fontFamily: "monospace",
        fontSize: "10px",
        color: "#4d6445",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(22 * TILE + 16);
  } else if (night) {
    for (const [tx, ty] of [
      [19, 21],
      [28, 21],
      [19, 27],
      [28, 27],
      [10, 10],
      [32, 28],
      [40, 35],
      [7, 29],
    ]) {
      scene.add
        .image(tx * TILE + 16, ty * TILE + 25, "lantern")
        .setOrigin(0.5, 1)
        .setDepth(ty * TILE + 25)
        .setScale(1.3);
      addGlow(tx * TILE + 16, ty * TILE + 9, 65);
    }
    scene.add
      .text(24 * TILE, 23 * TILE, "BENTENG BERSAMA", {
        fontFamily: "monospace",
        fontSize: "9px",
        color: "#dbd2f5",
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setDepth(-20);
  } else {
    for (const [x, y, text] of [
      [24, 15.5, "RUMAH IMPIAN"],
      [18.5, 33.2, "KEBUN"],
      [30.5, 33.2, "KEBUN"],
      [25, 37, "HALAMAN"],
    ] as const)
      scene.add
        .text(x * TILE, y * TILE, text, {
          fontFamily: "monospace",
          fontSize: "9px",
          color: "#7d936e",
          letterSpacing: 1,
        })
        .setOrigin(0.5)
        .setDepth(-30);
  }
  function addGlow(x: number, y: number, radius: number) {
    const glow = scene.add.graphics().setDepth(-50);
    for (let i = 4; i > 0; i--) {
      glow.fillStyle(0xffb86b, 0.025);
      glow.fillCircle(x, y, (radius * i) / 4);
    }
  }
  const ripples: Phaser.GameObjects.Rectangle[] = [];
  for (const pond of PONDS)
    for (let i = 0; i < 8; i++) {
      const x = (pond.x + 1 + rng() * (pond.w - 2)) * TILE,
        y = (pond.y + 1 + rng() * (pond.h - 2)) * TILE;
      const r = scene.add
        .rectangle(x, y, 8 + rng() * 15, 2, 0xc8e6d8, 0.5)
        .setDepth(-90);
      ripples.push(r);
    }
  // Capture only this environment so changing modes leaves player/UI objects intact.
  const objects = scene.children.list.filter((object) => !existing.has(object));
  return {
    trees,
    ripples,
    destroy: () => objects.forEach((object) => object.destroy()),
  };
}
