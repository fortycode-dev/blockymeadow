import Phaser from "phaser";
import { COLORS } from "../../../../shared/types";

export function createActivitiesArt(scene: Phaser.Scene) {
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
  for (const kind of ["chicken", "cow"] as const)
    for (let frame = 0; frame < 2; frame++) {
      texture(
        `farm-${kind}-${frame}`,
        kind === "cow" ? 44 : 24,
        kind === "cow" ? 38 : 26,
        (c) => {
          const r = (
            color: string,
            x: number,
            y: number,
            w: number,
            h: number,
          ) => {
            c.fillStyle = color;
            c.fillRect(x, y, w, h);
          };
          if (kind === "chicken") {
            r("#6b79442a", 3, 22, 19, 3);
            r("#d5a64e", 6, 20 + frame, 3, 5 - frame);
            r("#d5a64e", 15, 20 - frame, 3, 5 + frame);
            r("#fff4d5", 4, 9, 16, 13);
            r("#e7d7b3", 11, 12, 8, 7);
            r("#fff9e7", 3, 4, 12, 12);
            r("#d77768", 7, 1, 7, 4);
            r("#e4b35a", 0, 10, 5, 4);
            r("#475340", 5, 7, 2, 3);
            r("#e8bf74", 18, 8, 5, 9);
          } else {
            r("#65794328", 3, 33, 39, 3);
            r("#795e49", 7, 25 + frame, 6, 11 - frame);
            r("#795e49", 29, 25 - frame, 6, 11 + frame);
            r("#f0e8d4", 7, 10, 31, 19);
            r("#605849", 16, 11, 10, 9);
            r("#605849", 29, 20, 9, 8);
            r("#f5efdd", 0, 6, 18, 18);
            r("#d4a18c", 0, 18, 18, 9);
            r("#675344", 4, 20, 2, 2);
            r("#675344", 12, 20, 2, 2);
            r("#4c5645", 3, 12, 3, 3);
            r("#d9c79a", 1, 1, 4, 8);
            r("#d9c79a", 13, 1, 4, 8);
            r("#9b8060", 39, 14, 3, 15);
          }
        },
      );
    }
  for (let style = 0; style < 6; style++)
    for (let color = 0; color < COLORS.length; color++) {
      texture(`player-raised-${style}-${color}`, 24, 34, (c) => {
        c.drawImage(
          scene.textures
            .get(`player-${style}-${color}-down-0`)
            .getSourceImage() as HTMLCanvasElement,
          0,
          0,
        );
        c.clearRect(1, 17, 4, 10);
        c.clearRect(20, 17, 4, 10);
        c.fillStyle = COLORS[color];
        c.fillRect(2, 13, 4, 6);
        c.fillRect(19, 13, 4, 6);
        c.fillStyle = "#f0c59f";
        c.fillRect(0, 4, 4, 11);
        c.fillRect(20, 4, 4, 11);
        c.fillStyle = "#ffe2be";
        c.fillRect(0, 3, 4, 4);
        c.fillRect(20, 3, 4, 4);
      });
      texture(`player-seated-${style}-${color}`, 24, 34, (c) => {
        c.drawImage(
          scene.textures
            .get(`player-${style}-${color}-down-0`)
            .getSourceImage() as HTMLCanvasElement,
          0,
          0,
        );
        c.clearRect(0, 25, 24, 9);
        c.fillStyle = "#665a49";
        c.fillRect(6, 25, 15, 4);
        c.fillStyle = "#45564c";
        c.fillRect(18, 27, 6, 4);
      });
    }
  for (const kind of ["chicken", "cow"] as const)
    texture(`home-${kind}_barn_part`, 64, 64, (c) => {
      c.fillStyle = kind === "chicken" ? "#c78c61" : "#bd6d58";
      c.fillRect(2, 3, 60, 57);
      c.fillStyle = "#f0d9a7";
      for (let y = 8; y < 60; y += 13) c.fillRect(5, y, 54, 3);
      c.fillStyle = "#826246";
      c.fillRect(5, 6, 5, 53);
      c.fillRect(54, 6, 5, 53);
      c.fillStyle = "#fff0bd";
      c.fillRect(25, 24, 14, 17);
    });
}
