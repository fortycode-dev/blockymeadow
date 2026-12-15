import Phaser from "phaser";

export function createExplorationArt(scene: Phaser.Scene) {
  function texture(
    key: string,
    w: number,
    h: number,
    paint: (c: CanvasRenderingContext2D) => void,
  ) {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, w, h)!;
    tex.context.imageSmoothingEnabled = false;
    paint(tex.context);
    tex.refresh();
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
  for (const direction of ["left", "right", "up", "down"])
    for (let frame = 0; frame < 3; frame++) {
      const step = frame === 1 ? 3 : frame === 2 ? -3 : 0,
        side = direction === "left" || direction === "right";
      texture(`horse-${direction}-${frame}`, 64, 54, (c) => {
        if (direction === "left") {
          c.translate(64, 0);
          c.scale(-1, 1);
        }
        r(c, "#47663a28", 4, 46, 56, 6);
        if (side) {
          r(c, "#835c42", 12, 30, 7, 20 + step);
          r(c, "#835c42", 43, 30, 7, 20 - step);
          r(c, "#624b3b", 11, 47 + step, 9, 5);
          r(c, "#624b3b", 42, 47 - step, 9, 5);
          r(c, "#b68a5c", 9, 15, 42, 25);
          r(c, "#cfa373", 12, 14, 34, 9);
          r(c, "#a5774f", 44, 7, 12, 25);
          r(c, "#c79b6b", 43, 3, 17, 16);
          r(c, "#d9b185", 50, 12, 13, 10);
          r(c, "#78573f", 42, 2, 5, 24);
          r(c, "#c79b6b", 44, 0, 4, 7);
          r(c, "#e2bc90", 54, 0, 4, 6);
          r(c, "#424b3e", 55, 8, 3, 3);
          r(c, "#cdd4aa", 47, 16, 15, 3);
          r(c, "#6b5944", 4, 15, 6, 23);
          r(c, "#8c7050", 2, 30 + step, 5, 12);
          r(c, "#6b8f86", 23, 18, 20, 13);
          r(c, "#d3b877", 24, 19, 18, 3);
          r(c, "#7a5d45", 26, 16, 15, 6);
        } else {
          r(c, "#9b744f", 17, 23, 7, 27 + step);
          r(c, "#9b744f", 42, 23, 7, 27 - step);
          r(c, "#71553c", 16, 47 + step, 9, 5);
          r(c, "#71553c", 41, 47 - step, 9, 5);
          r(c, "#b88d5e", 16, 10, 34, 32);
          r(c, "#d0a676", 20, 10, 26, 11);
          r(c, "#6b8f86", 22, 18, 22, 16);
          r(c, "#d3b877", 23, 20, 20, 3);
          const headY = direction === "up" ? 0 : 27;
          r(c, "#a87e53", 24, headY + 1, 18, 19);
          r(c, "#d2ab7f", 23, headY + 11, 20, 9);
          r(c, "#79583f", 22, headY, 5, 8);
          r(c, "#79583f", 39, headY, 5, 8);
          r(c, "#424b3e", 26, headY + 9, 3, 3);
          r(c, "#424b3e", 37, headY + 9, 3, 3);
          r(c, "#d2dab3", 24, headY + 16, 18, 3);
          r(c, "#70573f", 30, direction === "up" ? 36 : 1, 6, 12);
        }
      });
      texture(`bike-${direction}-${frame}`, 58, 44, (c) => {
        if (direction === "left") {
          c.translate(58, 0);
          c.scale(-1, 1);
        }
        if (side) {
          for (const x of [3, 36]) {
            r(c, "#4c6258", x + 3, 22, 14, 22);
            r(c, "#4c6258", x, 26, 20, 14);
            r(c, "#c8d3b4", x + 4, 26, 12, 14);
            r(c, "#e8e5c9", x + 8, 23, 4, 19);
          }
          r(c, "#6b9f9c", 13, 27, 30, 4);
          r(c, "#6b9f9c", 19, 15, 4, 19);
          r(c, "#6b9f9c", 39, 12, 4, 21);
          r(c, "#7ab8b1", 22, 18, 17, 4);
          r(c, "#526c60", 16, 11, 13, 5);
          r(c, "#dac184", 39, 8, 12, 4);
          r(c, "#aac6b1", 41, 13, 3, 16);
          r(c, "#e7c46d", 27 + step, 29, 9, 3);
          r(c, "#648378", 29, 25, 3, 11);
        } else {
          r(c, "#4e665b", 23, 1, 12, 17);
          r(c, "#cbd4b9", 26, 3, 6, 13);
          r(c, "#4e665b", 23, 27, 12, 17);
          r(c, "#cbd4b9", 26, 29, 6, 13);
          r(c, "#77aaa2", 25, 11, 8, 22);
          r(c, "#9fc6b6", 27, 12, 4, 17);
          r(c, "#536f61", 20, 19, 18, 5);
          r(c, "#ddc58a", 15, 7, 28, 4);
          r(c, "#d6bc78", 16 + step, 29, 10, 3);
          r(c, "#d6bc78", 33 - step, 29, 10, 3);
        }
      });
      texture(`deer-${direction}-${frame}`, 48, 48, (c) => {
        if (direction === "left") {
          c.translate(48, 0);
          c.scale(-1, 1);
        }
        r(c, "#55714322", 3, 42, 42, 5);
        if (side) {
          r(c, "#967452", 9, 27, 5, 18 + step);
          r(c, "#967452", 29, 27, 5, 18 - step);
          r(c, "#665d46", 8, 42 + step, 7, 4);
          r(c, "#665d46", 28, 42 - step, 7, 4);
          r(c, "#bd9769", 5, 15, 29, 20);
          r(c, "#d7b78c", 8, 16, 23, 7);
          r(c, "#f1ddaf", 10, 20, 3, 3);
          r(c, "#f1ddaf", 19, 23, 3, 3);
          r(c, "#f1ddaf", 26, 18, 3, 3);
          r(c, "#b68d60", 29, 9, 8, 22);
          r(c, "#cea87a", 29, 6, 15, 13);
          r(c, "#e0c398", 36, 14, 10, 7);
          r(c, "#4c5a47", 39, 10, 3, 3);
          r(c, "#f2dfb6", 2, 14, 6, 7);
          r(c, "#b99268", 27, 3, 5, 7);
          r(c, "#e7cda3", 40, 4, 5, 6);
          r(c, "#8e805b", 31, 0, 2, 8);
          r(c, "#8e805b", 35, 0, 2, 7);
          r(c, "#8e805b", 27, 0, 7, 2);
        } else {
          r(c, "#a1805b", 12, 24, 5, 22 + step);
          r(c, "#a1805b", 31, 24, 5, 22 - step);
          r(c, "#756448", 11, 43 + step, 7, 4);
          r(c, "#756448", 30, 43 - step, 7, 4);
          r(c, "#c6a173", 12, 12, 24, 26);
          r(c, "#e1c397", 15, 16, 18, 10);
          const y = direction === "up" ? 2 : 23;
          r(c, "#c39b6d", 16, y, 16, 17);
          r(c, "#e2c9a0", 16, y + 10, 16, 8);
          r(c, "#b08a61", 12, y - 2, 5, 8);
          r(c, "#b08a61", 31, y - 2, 5, 8);
          r(c, "#4b5846", 19, y + 7, 2, 3);
          r(c, "#4b5846", 27, y + 7, 2, 3);
          r(c, "#8f7e58", 18, y - 5, 2, 8);
          r(c, "#8f7e58", 28, y - 5, 2, 8);
          r(c, "#f4e2bb", 20, direction === "up" ? 32 : 12, 8, 5);
        }
      });
    }
  texture("bow-arrow", 30, 8, (c) => {
    r(c, "#ad8459", 3, 3, 23, 2);
    r(c, "#f2e2bc", 23, 1, 4, 6);
    r(c, "#f2e2bc", 27, 3, 3, 2);
    r(c, "#b7c9b6", 0, 0, 7, 2);
    r(c, "#b7c9b6", 0, 6, 7, 2);
  });
  texture("hunting-bow", 18, 34, (c) => {
    r(c, "#a57b4e", 2, 2, 4, 6);
    r(c, "#c49a65", 6, 6, 4, 7);
    r(c, "#c49a65", 10, 12, 4, 11);
    r(c, "#c49a65", 6, 22, 4, 7);
    r(c, "#a57b4e", 2, 28, 4, 5);
    r(c, "#efddae", 3, 5, 1, 25);
  });
}
