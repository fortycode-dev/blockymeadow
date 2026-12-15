import Phaser from "phaser";

// Original canvas-drawn pixels. No external art or network assets are required.
export function createHalloweenArt(scene: Phaser.Scene) {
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
  function rect(
    c: CanvasRenderingContext2D,
    color: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }
  for (let i = 0; i < 4; i++)
    texture(`nightgrass${i}`, 32, 32, (c) => {
      rect(c, ["#333e5b", "#36415c", "#3a435f", "#323b55"][i], 0, 0, 32, 32);
      for (let j = 0; j < 7; j++)
        rect(
          c,
          j % 2 ? "#49516d" : "#2d344d",
          (j * 11 + i * 5) % 30,
          (j * 7 + i * 13) % 30,
          2,
          2,
        );
    });
  texture("nightpath", 32, 32, (c) => {
    rect(c, "#64617a", 0, 0, 32, 32);
    for (let y = 0; y < 32; y += 8)
      for (let x = 0; x < 32; x += 16) {
        rect(c, "#494960", x + (y % 16 ? 4 : 0), y, 14, 7);
        rect(c, "#747087", x + (y % 16 ? 4 : 0), y, 12, 2);
      }
  });
  for (const autumn of [false, true])
    texture(autumn ? "autumn-tree" : "twisted-tree", 64, 82, (c) => {
      rect(c, "#18243b66", 6, 69, 53, 10);
      rect(c, "#69536a", 27, 36, 10, 40);
      rect(c, "#9c7479", 28, 39, 3, 35);
      rect(c, "#594558", 17, 28, 9, 25);
      rect(c, "#594558", 38, 25, 8, 24);
      rect(c, "#594558", 11, 21, 9, 9);
      rect(c, "#594558", 44, 18, 10, 10);
      if (autumn) {
        rect(c, "#9f645c", 7, 17, 49, 28);
        rect(c, "#b97c61", 11, 9, 39, 30);
        rect(c, "#d69c6c", 18, 4, 26, 22);
        rect(c, "#e4b680", 14, 14, 15, 7);
        rect(c, "#81566b", 12, 40, 41, 9);
      } else {
        rect(c, "#7a657d", 24, 7, 7, 31);
        rect(c, "#7a657d", 32, 17, 11, 6);
        rect(c, "#7a657d", 19, 3, 8, 8);
        rect(c, "#d7a265", 11, 28, 6, 4);
        rect(c, "#d7a265", 46, 23, 5, 4);
      }
    });
  texture("pumpkin", 32, 30, (c) => {
    rect(c, "#1d243c55", 2, 25, 29, 4);
    rect(c, "#647b62", 14, 0, 5, 7);
    rect(c, "#bd704b", 3, 8, 26, 17);
    rect(c, "#e69b55", 6, 5, 20, 20);
    rect(c, "#f7b868", 10, 5, 3, 20);
    rect(c, "#b96c47", 21, 8, 3, 17);
    rect(c, "#4b3a4c", 7, 12, 6, 5);
    rect(c, "#4b3a4c", 20, 12, 5, 5);
    rect(c, "#ffe39c", 8, 13, 3, 3);
    rect(c, "#ffe39c", 21, 13, 3, 3);
    rect(c, "#ffe39c", 10, 21, 13, 3);
    rect(c, "#e69b55", 14, 20, 3, 3);
  });
  texture("lantern", 20, 34, (c) => {
    rect(c, "#877785", 8, 1, 4, 32);
    rect(c, "#c7a07d", 3, 7, 15, 17);
    rect(c, "#ffce83", 5, 9, 11, 12);
    rect(c, "#fff0bc", 8, 10, 5, 9);
    rect(c, "#65546b", 2, 5, 17, 3);
    rect(c, "#65546b", 2, 23, 17, 3);
    rect(c, "#65546b", 9, 8, 2, 15);
  });
  texture("web", 28, 28, (c) => {
    c.strokeStyle = "#bab9d4";
    c.lineWidth = 1;
    for (const n of [7, 14, 21, 27]) {
      c.beginPath();
      c.moveTo(0, n);
      c.lineTo(n, 0);
      c.stroke();
    }
    for (const [x, y] of [
      [27, 0],
      [27, 14],
      [27, 27],
      [14, 27],
      [0, 27],
    ]) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(x, y);
      c.stroke();
    }
  });
  texture("ghost", 20, 24, (c) => {
    rect(c, "#e5e5fa", 4, 6, 13, 14);
    rect(c, "#e5e5fa", 7, 2, 8, 7);
    rect(c, "#c6c8e5", 3, 18, 4, 4);
    rect(c, "#e5e5fa", 9, 18, 4, 5);
    rect(c, "#c6c8e5", 15, 17, 3, 4);
    rect(c, "#586480", 7, 9, 2, 3);
    rect(c, "#586480", 13, 9, 2, 3);
    rect(c, "#d29cae", 6, 14, 3, 2);
    rect(c, "#d29cae", 14, 14, 3, 2);
  });
  texture("firefly", 12, 12, (c) => {
    rect(c, "#ffdd8622", 0, 0, 12, 12);
    rect(c, "#ffdd8655", 2, 2, 8, 8);
    rect(c, "#fff4b9", 4, 4, 4, 4);
  });
  texture("fortress-block", 32, 40, (c) => {
    rect(c, "#282a4666", 0, 33, 32, 6);
    rect(c, "#666884", 1, 9, 30, 26);
    rect(c, "#9e9db4", 1, 5, 30, 9);
    rect(c, "#c6bcd1", 2, 5, 29, 3);
    rect(c, "#8486a3", 3, 16, 12, 7);
    rect(c, "#9290aa", 18, 16, 11, 7);
    rect(c, "#898aa3", 8, 26, 17, 7);
    rect(c, "#555b79", 15, 14, 2, 10);
    rect(c, "#d6b88c", 4, 5, 4, 4);
    rect(c, "#d6b88c", 24, 5, 4, 4);
  });
  for (const direction of ["up", "down", "left", "right"])
    for (let frame = 0; frame < 3; frame++)
      texture(`zombie-${direction}-${frame}`, 24, 34, (c) => {
        const step = frame === 1 ? 2 : frame === 2 ? -2 : 0;
        rect(c, "#161c3344", 2, 30, 20, 3);
        rect(c, "#625d83", 6, 23, 5, 8 + (step > 0 ? 1 : 0));
        rect(c, "#625d83", 14, 23, 5, 8 + (step < 0 ? 1 : 0));
        rect(c, "#aaa0c4", 5, 29, 7, 3);
        rect(c, "#aaa0c4", 14, 29, 7, 3);
        rect(c, "#74a5a6", 5, 15, 15, 11);
        rect(c, "#b8d294", 2, 16 + Math.max(0, step), 4, 9);
        rect(c, "#b8d294", 20, 16 - Math.min(0, step), 3, 9);
        rect(c, "#9dbd88", 5, 3, 15, 13);
        rect(c, "#c3d99f", 6, 3, 13, 11);
        rect(c, "#7c9e78", 5, 1, 15, 4);
        rect(c, "#8cab7e", 4, 4, 3, 5);
        if (direction !== "up") {
          if (direction !== "left") rect(c, "#4b5d62", 15, 8, 2, 3);
          if (direction !== "right") rect(c, "#4b5d62", 8, 8, 2, 3);
          rect(c, "#778c73", 10, 13, 5, 1);
          rect(c, "#e3b3ac", 6, 12, 3, 2);
        }
        // A little stitched pocket makes these visitors friendly and toy-like.
        rect(c, "#d3b48b", 12, 19, 5, 4);
      });
}
