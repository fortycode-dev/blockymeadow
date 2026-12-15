import Phaser from "phaser";
import { COLORS } from "../../../../shared/types";

// Original procedural 16/32px sprites, drawn once and rendered with nearest-neighbour scaling.
export function createPixelArt(scene: Phaser.Scene) {
  function texture(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D) => void,
  ) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h)!;
    const ctx = tex.context;
    ctx.imageSmoothingEnabled = false;
    paint(ctx);
    tex.refresh();
  }
  const rect = (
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
  for (let v = 0; v < 4; v++)
    texture(`grass${v}`, 32, 32, (c) => {
      rect(c, ["#9cbb71", "#9fbe75", "#a4c17a", "#98b76c"][v], 0, 0, 32, 32);
      for (let i = 0; i < 5; i++) {
        const x = (i * 11 + v * 5) % 30,
          y = (i * 7 + v * 13) % 30;
        rect(c, i % 2 ? "#b0ca85" : "#91ae64", x, y, 2, 1);
      }
    });
  texture("path", 32, 32, (c) => {
    rect(c, "#dac99b", 0, 0, 32, 32);
    for (let i = 0; i < 7; i++)
      rect(c, i % 2 ? "#c9b88b" : "#e4d4ac", (i * 7) % 31, (i * 13) % 31, 2, 1);
  });
  texture("flower", 16, 20, (c) => {
    rect(c, "#71964c", 7, 9, 2, 10);
    rect(c, "#7fa458", 3, 13, 5, 2);
    rect(c, "#f0d07c", 4, 3, 8, 7);
    rect(c, "#fff5c9", 6, 1, 4, 11);
    rect(c, "#fff5c9", 2, 5, 12, 4);
    rect(c, "#e3b953", 6, 5, 4, 4);
  });
  texture("poppy", 16, 20, (c) => {
    rect(c, "#70934d", 7, 9, 2, 10);
    rect(c, "#db7967", 3, 3, 10, 8);
    rect(c, "#ee9680", 5, 1, 6, 3);
    rect(c, "#925848", 6, 6, 4, 3);
  });
  texture("blueflower", 16, 20, (c) => {
    rect(c, "#70934d", 7, 9, 2, 10);
    rect(c, "#8caacd", 4, 2, 8, 10);
    rect(c, "#acc4de", 2, 5, 12, 4);
    rect(c, "#ede4ab", 6, 5, 4, 4);
  });
  texture("tree", 64, 82, (c) => {
    rect(c, "#71925455", 7, 66, 53, 11);
    rect(c, "#8a6d46", 27, 39, 11, 38);
    rect(c, "#a27d4b", 27, 40, 4, 35);
    rect(c, "#735b3f", 34, 48, 4, 28);
    rect(c, "#477451", 10, 15, 45, 39);
    rect(c, "#56845a", 4, 24, 56, 28);
    rect(c, "#62935e", 13, 7, 39, 36);
    rect(c, "#72a068", 19, 2, 27, 28);
    rect(c, "#80ab70", 16, 10, 22, 9);
    rect(c, "#80ab70", 8, 28, 14, 7);
    rect(c, "#689960", 33, 32, 22, 11);
    rect(c, "#416d4a", 18, 49, 32, 6);
  });
  texture("birch", 64, 82, (c) => {
    rect(c, "#71925444", 8, 68, 50, 9);
    rect(c, "#e1d9bc", 28, 42, 10, 34);
    rect(c, "#7e8067", 28, 52, 4, 3);
    rect(c, "#7e8067", 34, 65, 4, 3);
    rect(c, "#719653", 9, 20, 47, 34);
    rect(c, "#8baa63", 5, 26, 55, 21);
    rect(c, "#9eb96d", 15, 9, 36, 32);
    rect(c, "#abc779", 21, 4, 24, 26);
    rect(c, "#b6d08a", 17, 13, 18, 9);
    rect(c, "#82a359", 35, 35, 20, 15);
  });
  texture("bush", 32, 24, (c) => {
    rect(c, "#6c8f4c", 2, 8, 28, 14);
    rect(c, "#80a35b", 5, 3, 22, 17);
    rect(c, "#91b267", 9, 1, 14, 12);
    rect(c, "#9dbb70", 6, 7, 9, 4);
    rect(c, "#dc8c71", 22, 10, 3, 3);
  });
  texture("rock", 24, 20, (c) => {
    rect(c, "#87958b", 2, 7, 20, 10);
    rect(c, "#a9b3a3", 5, 2, 15, 12);
    rect(c, "#bbc4b1", 6, 3, 9, 4);
    rect(c, "#76867a", 4, 15, 17, 3);
  });
  texture("chest", 32, 32, (c) => {
    rect(c, "#6b634633", 2, 27, 29, 4);
    rect(c, "#775637", 3, 9, 26, 19);
    rect(c, "#d6a760", 4, 7, 24, 19);
    rect(c, "#ebc381", 6, 5, 20, 8);
    rect(c, "#f2d397", 7, 6, 18, 3);
    rect(c, "#967045", 4, 16, 24, 3);
    rect(c, "#b78343", 4, 20, 24, 6);
    rect(c, "#6f5838", 3, 9, 3, 18);
    rect(c, "#6f5838", 26, 9, 3, 18);
    rect(c, "#fff1bd", 13, 14, 7, 8);
    rect(c, "#b69556", 16, 16, 2, 4);
  });
  texture("cat", 24, 24, (c) => {
    rect(c, "#73604422", 2, 20, 22, 3);
    rect(c, "#e8c298", 5, 10, 16, 10);
    rect(c, "#d4a975", 3, 5, 13, 12);
    rect(c, "#c28f69", 3, 2, 4, 6);
    rect(c, "#c28f69", 12, 2, 4, 6);
    rect(c, "#fff0d0", 5, 9, 9, 5);
    rect(c, "#4f5948", 6, 8, 2, 2);
    rect(c, "#4f5948", 12, 8, 2, 2);
    rect(c, "#cf8b7b", 9, 12, 2, 2);
    rect(c, "#d4a975", 20, 6, 3, 11);
    rect(c, "#b18b62", 7, 18, 3, 4);
    rect(c, "#b18b62", 17, 18, 3, 4);
  });
  texture("squirrel", 24, 26, (c) => {
    rect(c, "#8f6b4822", 1, 22, 22, 3);
    rect(c, "#aa7854", 14, 1, 8, 17);
    rect(c, "#ca9b6f", 17, 3, 6, 12);
    rect(c, "#b98456", 4, 12, 13, 11);
    rect(c, "#d2a87a", 5, 6, 10, 11);
    rect(c, "#a77550", 5, 2, 4, 6);
    rect(c, "#eee0b6", 7, 13, 7, 7);
    rect(c, "#414c3b", 6, 8, 2, 2);
    rect(c, "#805e46", 3, 12, 3, 2);
    rect(c, "#976d4b", 3, 22, 15, 2);
  });
  texture("butterfly", 16, 12, (c) => {
    rect(c, "#e4b774", 1, 2, 5, 7);
    rect(c, "#edcf98", 2, 1, 4, 3);
    rect(c, "#e4b774", 9, 2, 5, 7);
    rect(c, "#edcf98", 9, 1, 4, 3);
    rect(c, "#82705a", 7, 2, 2, 9);
  });
  texture("bobber", 10, 16, (c) => {
    rect(c, "#f9f4d7", 3, 3, 4, 9);
    rect(c, "#d7866e", 3, 2, 4, 5);
    rect(c, "#936c49", 4, 0, 2, 3);
    rect(c, "#5f8c92", 2, 12, 6, 2);
  });
  for (const [kind, color, light] of [
    ["gold", "#e6ba68", "#ffe0a0"],
    ["blue", "#76b4c8", "#b1d9df"],
    ["pink", "#cf90a9", "#f0c0cc"],
  ])
    texture(`fish-${kind}`, 28, 18, (c) => {
      rect(c, color, 4, 4, 17, 10);
      rect(c, color, 1, 6, 5, 6);
      rect(c, light, 7, 3, 10, 3);
      rect(c, light, 6, 11, 12, 3);
      rect(c, color, 22, 2, 5, 14);
      rect(c, color, 20, 6, 4, 6);
      rect(c, light, 12, 0, 5, 5);
      rect(c, "#405448", 6, 6, 2, 2);
      rect(c, "#fff8df", 6, 5, 1, 1);
    });
  for (let style = 0; style < 6; style++)
    for (let color = 0; color < COLORS.length; color++)
      for (const dir of ["down", "up", "left", "right"])
        for (let frame = 0; frame < 3; frame++) {
          texture(`player-${style}-${color}-${dir}-${frame}`, 24, 34, (c) => {
            const outfit = COLORS[color],
              step = frame === 1 ? 2 : frame === 2 ? -2 : 0;
            rect(c, "#405a3828", 3, 29, 19, 4);
            rect(c, "#665a49", 6, 25, 5, 7 + (step > 0 ? 1 : -1));
            rect(c, "#665a49", 14, 25, 5, 7 + (step < 0 ? 1 : -1));
            rect(c, "#45564c", 5, 29 + (step > 0 ? 1 : 0), 7, 3);
            rect(c, "#45564c", 13, 29 + (step < 0 ? 1 : 0), 7, 3);
            rect(c, outfit, 5, 16, 15, 11);
            rect(c, "#f0c59f", 2, 17 + Math.max(0, step), 4, 9);
            rect(c, "#f0c59f", 20, 17 - Math.min(0, step), 3, 9);
            rect(c, "#d9aa85", 5, 4, 15, 13);
            rect(c, "#f1cba4", 6, 4, 13, 11);
            rect(c, "#645040", 5, 1, 15, 5);
            rect(c, "#766047", 4, 4, 3, 8);
            rect(c, "#584938", 17, 4, 3, 7);
            if (dir === "up") {
              rect(c, "#6d5640", 5, 4, 15, 12);
              rect(c, "#7b6349", 6, 3, 12, 7);
            } else {
              if (dir !== "left") rect(c, "#3d4b40", 15, 9, 2, 3);
              if (dir !== "right") rect(c, "#3d4b40", 8, 9, 2, 3);
              rect(c, "#bd856e", 11, 13, 3, 1);
            }
            if (style === 0) {
              rect(c, "#d8c594", 7, 17, 3, 11);
              rect(c, "#d8c594", 5, 22, 15, 2);
            }
            if (style === 1) {
              rect(c, "#b59b66", 3, 2, 19, 5);
              rect(c, "#d6bf88", 6, 0, 13, 5);
              rect(c, "#7f8758", 6, 3, 13, 2);
            }
            if (style === 2) {
              rect(c, outfit, 3, 2, 4, 12);
              rect(c, outfit, 19, 2, 3, 12);
              rect(c, outfit, 5, 0, 15, 4);
              rect(c, "#f2e4b7", 11, 18, 2, 8);
            }
            if (style === 3) {
              rect(c, "#e9bf5f", 4, 0, 17, 5);
              rect(c, "#ffe294", 4, 0, 3, 2);
              rect(c, "#ffe294", 11, 0, 3, 2);
              rect(c, "#ffe294", 18, 0, 3, 2);
              rect(c, "#d77f69", 11, 3, 3, 2);
            }
            if (style === 4) {
              rect(c, "#6d8c98", 7, 20, 11, 7);
              rect(c, "#6d8c98", 7, 16, 3, 8);
              rect(c, "#6d8c98", 15, 16, 3, 8);
              rect(c, "#e9d28a", 8, 21, 2, 2);
              rect(c, "#e9d28a", 15, 21, 2, 2);
            }
            if (style === 5) {
              for (let i = 0; i < 4; i++) {
                rect(c, "#e4a0a5", 4 + i * 5, 2, 4, 4);
                rect(c, "#f4de91", 5 + i * 5, 3, 2, 2);
              }
            }
          });
        }
}
