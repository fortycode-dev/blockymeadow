import Phaser from "phaser";
import type { BuildItemType, HomesteadSlot } from "../../../../shared/types";

export function homeTexture(type: BuildItemType, slot?: HomesteadSlot) {
  if (type === "roof") return `home-roof-${slot ? (slot.tileX - 21) / 2 : 1}`;
  if (type === "fence" && slot?.tileY === 31) return "home-fence-horizontal";
  return `home-${type}`;
}

export function createHomesteadArt(scene: Phaser.Scene) {
  function texture(
    key: string,
    w: number,
    h: number,
    paint: (c: CanvasRenderingContext2D) => void,
  ) {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    t.context.imageSmoothingEnabled = false;
    paint(t.context);
    t.refresh();
  }
  const r = (
    c: CanvasRenderingContext2D,
    color: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) => {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  };
  for (const [category, body, trim] of [
    ["house", "#b37c4c", "#bf6653"],
    ["garden", "#7f9d5b", "#cbd69a"],
    ["yard", "#cfb566", "#8b9c9b"],
    ["furniture", "#719fac", "#506f82"],
  ])
    texture(`home-chest-${category}`, 32, 36, (c) => {
      r(c, "#49634333", 2, 31, 28, 4);
      r(c, "#6d654c", 2, 12, 28, 20);
      r(c, body, 4, 9, 24, 22);
      r(c, trim, 3, 7, 26, 8);
      r(c, "#fff0be", 7, 8, 18, 3);
      r(c, trim, 3, 21, 26, 3);
      r(c, "#fff5cc", 13, 19, 6, 9);
      r(c, "#8e7950", 15, 21, 2, 3);
      if (category === "house") {
        r(c, "#cc7d60", 8, 3, 16, 4);
        r(c, "#e6a58a", 11, 1, 10, 3);
      }
      if (category === "garden") {
        r(c, "#fff0bb", 6, 4, 6, 6);
        r(c, "#dd978e", 8, 2, 2, 10);
        r(c, "#799653", 22, 3, 6, 4);
      }
      if (category === "yard") {
        r(c, "#a7b4a2", 6, 3, 8, 4);
        r(c, "#c5d0b9", 17, 4, 8, 3);
      }
      if (category === "furniture") {
        r(c, "#ead5ab", 7, 0, 5, 11);
        r(c, "#ead5ab", 7, 7, 18, 4);
        r(c, "#946b4c", 7, 10, 3, 6);
        r(c, "#946b4c", 22, 10, 3, 6);
      }
    });
  texture("home-foundation", 64, 64, (c) => {
    r(c, "#aa9c8422", 0, 0, 64, 64);
    r(c, "#c5b79c", 1, 1, 62, 62);
    for (let y = 0; y < 64; y += 16)
      for (let x = 0; x < 64; x += 16) {
        r(c, (x + y) % 32 ? "#d5c8ad" : "#cbbda2", x + 2, y + 2, 13, 13);
        r(c, "#e4d7bc", x + 3, y + 2, 11, 2);
      }
  });
  texture("home-wood_wall", 64, 64, (c) => {
    r(c, "#806044", 0, 1, 64, 62);
    r(c, "#c09765", 3, 4, 58, 55);
    for (let y = 7; y < 60; y += 9) {
      r(c, "#a37950", 4, y, 56, 2);
      r(c, "#d6b07c", 4, y + 2, 56, 2);
    }
    r(c, "#785a40", 0, 0, 5, 64);
    r(c, "#785a40", 59, 0, 5, 64);
    r(c, "#ddba85", 5, 0, 54, 4);
    r(c, "#896d52", 2, 58, 60, 6);
  });
  texture("home-window", 32, 40, (c) => {
    r(c, "#725c46", 2, 2, 28, 31);
    r(c, "#f0d69e", 4, 4, 24, 27);
    r(c, "#8fbfc7", 6, 6, 20, 22);
    r(c, "#c7e4de", 7, 7, 6, 7);
    r(c, "#f8e8bd", 14, 5, 3, 24);
    r(c, "#f8e8bd", 5, 15, 22, 3);
    r(c, "#8d6c4e", 0, 31, 32, 6);
    r(c, "#789a62", 4, 30, 25, 3);
    r(c, "#d68c88", 7, 28, 4, 5);
    r(c, "#f1ce75", 20, 28, 4, 5);
  });
  texture("home-front_door", 64, 64, (c) => {
    r(c, "#956e4b", 10, 0, 44, 62);
    r(c, "#e5c18c", 10, 0, 7, 64);
    r(c, "#e5c18c", 47, 0, 7, 64);
    r(c, "#ebcea1", 10, 0, 44, 6);
    r(c, "#a16e4b", 18, 7, 28, 56);
    r(c, "#b47f51", 21, 10, 22, 50);
    r(c, "#cda16b", 23, 13, 18, 20);
    r(c, "#99bdba", 25, 15, 14, 16);
    r(c, "#e5d29f", 30, 15, 3, 16);
    r(c, "#edca70", 38, 39, 4, 4);
    r(c, "#e4d2b0", 6, 60, 52, 4);
  });
  for (let segment = 0; segment < 3; segment++)
    texture(`home-roof-${segment}`, 64, 96, (c) => {
      // Three independently earned sections form one pitched terracotta roof.
      const ox = segment * 64;
      c.beginPath();
      c.moveTo(-ox, 59);
      c.lineTo(96 - ox, 0);
      c.lineTo(192 - ox, 59);
      c.lineTo(192 - ox, 93);
      c.lineTo(-ox, 93);
      c.closePath();
      c.fillStyle = "#9d5446";
      c.fill();
      c.save();
      c.clip();
      for (let y = 4; y < 92; y += 12)
        for (let x = -12; x < 80; x += 24) {
          r(
            c,
            y % 24 ? "#c6755a" : "#bc6953",
            x + (y % 24 ? 0 : 12),
            y,
            22,
            10,
          );
          r(c, "#d38b69", x + (y % 24 ? 0 : 12), y, 21, 2);
        }
      r(c, "#764b41", 0, 88, 64, 8);
      r(c, "#e0b18a", 0, 87, 64, 3);
      c.restore();
    });
  texture("home-chimney", 32, 64, (c) => {
    r(c, "#8c786c", 6, 6, 22, 57);
    r(c, "#b59b82", 8, 8, 18, 52);
    for (let y = 12; y < 62; y += 9) {
      r(c, "#947968", 8, y, 18, 2);
      r(c, "#d3bca0", 12 + (y % 18 ? 0 : 6), y + 2, 2, 6);
    }
    r(c, "#75675d", 3, 4, 28, 6);
    r(c, "#d9c4a7", 4, 2, 26, 3);
  });
  texture("home-flower_bed", 64, 64, (c) => {
    r(c, "#9a8059", 1, 7, 62, 54);
    r(c, "#b69b70", 1, 7, 62, 4);
    r(c, "#8c7751", 5, 11, 54, 44);
    for (let i = 0; i < 9; i++) {
      const x = 10 + (i % 3) * 19,
        y = 10 + Math.floor(i / 3) * 17;
      r(c, "#6c955a", x + 3, y + 5, 3, 12);
      r(c, "#88aa6a", x - 2, y + 10, 7, 3);
      r(c, ["#dc8a91", "#e9c66b", "#b399c4"][i % 3], x - 1, y, 11, 7);
      r(c, "#fff0bd", x + 3, y + 2, 3, 3);
    }
  });
  texture("home-vegetable_plot", 64, 64, (c) => {
    r(c, "#a88d5c", 1, 3, 62, 59);
    r(c, "#8c704f", 4, 6, 56, 52);
    for (let y = 10; y < 60; y += 14) {
      r(c, "#b09162", 5, y + 8, 54, 2);
      for (let x = 10; x < 60; x += 15) {
        r(c, "#d99853", x, y + 3, 5, 8);
        r(c, "#729b55", x - 3, y, 11, 4);
        r(c, "#92b568", x + 1, y - 3, 3, 7);
      }
    }
  });
  texture("home-berry_bush", 64, 44, (c) => {
    r(c, "#567f4e", 2, 12, 59, 27);
    r(c, "#7f9f5e", 6, 5, 52, 30);
    r(c, "#9bb575", 12, 1, 36, 19);
    for (const [x, y] of [
      [10, 18],
      [21, 9],
      [31, 25],
      [45, 12],
      [52, 27],
    ]) {
      r(c, "#b96b85", x, y, 5, 5);
      r(c, "#e2a0ad", x + 1, y, 2, 2);
    }
  });
  texture("home-mini_tree", 64, 80, (c) => {
    r(c, "#89996633", 10, 68, 48, 8);
    r(c, "#9c7c50", 29, 35, 8, 40);
    r(c, "#bd9966", 29, 37, 3, 36);
    r(c, "#5c8855", 9, 14, 47, 37);
    r(c, "#85a664", 5, 23, 55, 25);
    r(c, "#a0ba7a", 16, 5, 33, 31);
    r(c, "#b8ce8b", 20, 9, 20, 8);
    for (const [x, y] of [
      [14, 29],
      [42, 33],
      [30, 16],
    ]) {
      r(c, "#dc9a67", x, y, 7, 7);
      r(c, "#f0bd81", x + 1, y, 3, 2);
    }
  });
  texture("home-lily_pad", 64, 32, (c) => {
    for (const [x, y] of [
      [4, 14],
      [33, 4],
    ]) {
      r(c, "#709c66", x, y, 25, 14);
      r(c, "#9bbc7e", x + 2, y, 21, 3);
      r(c, "#c6a1ba", x + 7, y - 6, 12, 9);
      r(c, "#f0ccda", x + 10, y - 9, 5, 14);
      r(c, "#ffe2a0", x + 10, y - 4, 5, 3);
    }
  });
  texture("home-fence", 32, 96, (c) => {
    r(c, "#ab885c", 9, 0, 5, 96);
    r(c, "#d2b382", 17, 0, 5, 96);
    for (let y = 2; y < 96; y += 30) {
      r(c, "#866b4d", 4, y, 24, 8);
      r(c, "#e1c493", 5, y, 22, 3);
    }
  });
  texture("home-fence-horizontal", 96, 32, (c) => {
    r(c, "#aa865b", 0, 10, 96, 5);
    r(c, "#c5a475", 0, 21, 96, 4);
    for (let x = 2; x < 96; x += 30) {
      r(c, "#99784f", x, 3, 7, 29);
      r(c, "#e1c493", x, 2, 7, 4);
    }
  });
  texture("home-gate", 64, 48, (c) => {
    r(c, "#9b7c52", 0, 11, 7, 37);
    r(c, "#9b7c52", 57, 11, 7, 37);
    r(c, "#e0bf87", 0, 8, 7, 5);
    r(c, "#e0bf87", 57, 8, 7, 5);
    r(c, "#89a265", 1, 4, 62, 5);
    r(c, "#b7c891", 9, 2, 46, 4);
    r(c, "#d7bc78", 25, 3, 16, 3);
  });
  texture("home-cobble_path", 64, 96, (c) => {
    r(c, "#b9b89b", 1, 0, 62, 96);
    for (let y = 0; y < 96; y += 16)
      for (let x = 0; x < 64; x += 16) {
        r(c, (x + y) % 32 ? "#cbccba" : "#d8d7c2", x + 2, y + 2, 13, 13);
        r(c, "#e7e5ce", x + 3, y + 2, 11, 2);
      }
  });
  texture("home-lantern", 32, 64, (c) => {
    r(c, "#8e815f", 14, 18, 5, 44);
    r(c, "#bdac7e", 9, 57, 14, 6);
    r(c, "#ac8a58", 5, 8, 24, 22);
    r(c, "#f2cc7c", 8, 11, 18, 16);
    r(c, "#fff0b0", 11, 12, 11, 12);
    r(c, "#8f7952", 4, 5, 26, 5);
    r(c, "#8f7952", 4, 28, 26, 4);
    r(c, "#ae8955", 15, 10, 3, 18);
  });
  texture("home-bench", 64, 44, (c) => {
    r(c, "#896c4e", 8, 14, 5, 29);
    r(c, "#896c4e", 50, 14, 5, 29);
    r(c, "#c4a575", 4, 3, 56, 7);
    r(c, "#d9bd8d", 4, 12, 56, 7);
    r(c, "#ac895d", 1, 25, 62, 6);
    r(c, "#e2c79c", 1, 23, 62, 3);
    r(c, "#96724d", 6, 29, 53, 5);
  });
  texture("home-mailbox", 32, 52, (c) => {
    r(c, "#a98b62", 14, 18, 5, 34);
    r(c, "#779a9a", 1, 8, 29, 20);
    r(c, "#97b8ae", 5, 3, 22, 23);
    r(c, "#c8d3ba", 8, 4, 15, 4);
    r(c, "#536f70", 9, 15, 13, 2);
    r(c, "#d68c77", 25, 3, 3, 16);
    r(c, "#e8aa83", 25, 2, 7, 7);
  });
  texture("home-well", 48, 64, (c) => {
    r(c, "#96998a", 3, 40, 43, 23);
    r(c, "#c3c2aa", 5, 38, 39, 20);
    r(c, "#e2d6b4", 2, 35, 46, 7);
    r(c, "#537f8b", 10, 40, 28, 8);
    r(c, "#9e7a50", 7, 13, 5, 29);
    r(c, "#9e7a50", 36, 13, 5, 29);
    r(c, "#b87153", 2, 9, 44, 12);
    r(c, "#cd8f63", 9, 3, 31, 10);
    r(c, "#f0c795", 23, 20, 2, 24);
  });
}
