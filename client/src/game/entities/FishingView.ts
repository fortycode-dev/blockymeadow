import Phaser from "phaser";
import type {
  FishCelebration,
  FishingState,
  Player,
} from "../../../../shared/types";
import { audio } from "../audio/AudioManager";

interface CastView {
  bobber: Phaser.GameObjects.Image;
  ripple: Phaser.GameObjects.Ellipse;
  mark: Phaser.GameObjects.Text;
}
export class FishingView {
  private casts = new Map<string, CastView>();
  private line: Phaser.GameObjects.Graphics;
  constructor(
    private scene: Phaser.Scene,
    private reducedMotion: boolean,
  ) {
    this.line = scene.add.graphics().setDepth(2800);
  }
  update(
    fishing: FishingState[],
    players: Player[],
    positions: Map<string, Phaser.GameObjects.Container>,
    now: number,
    time: number,
  ) {
    this.line.clear();
    for (const [id, view] of this.casts)
      if (!fishing.some((f) => f.id === id)) {
        view.bobber.destroy();
        view.ripple.destroy();
        view.mark.destroy();
        this.casts.delete(id);
      }
    for (const cast of fishing) {
      const player = players.find((p) => p.id === cast.playerId),
        position = positions.get(cast.playerId);
      if (!player || !position) continue;
      let view = this.casts.get(cast.id);
      if (!view) {
        view = {
          bobber: this.scene.add
            .image(cast.x, cast.y, "bobber")
            .setOrigin(0.5, 0.8)
            .setDepth(2802),
          ripple: this.scene.add
            .ellipse(cast.x, cast.y, 25, 9)
            .setStrokeStyle(1, 0xd0e9dc, 0.8)
            .setDepth(2801),
          mark: this.scene.add
            .text(cast.x, cast.y - 26, "!", {
              fontFamily: "Georgia",
              fontSize: "23px",
              fontStyle: "bold",
              color: "#fff2ba",
              stroke: "#a16f53",
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(2803),
        };
        this.casts.set(cast.id, view);
      }
      const progress = Phaser.Math.Clamp((now - cast.castAt) / 650, 0, 1),
        biting = cast.phase === "bite";
      const dx = cast.x - position.x,
        dy = cast.y - position.y,
        distance = Math.max(1, Math.hypot(dx, dy));
      const handX = position.x + (dx > 0 ? 9 : -9),
        handY = position.y - 17;
      const tipX = handX + (dx / distance) * 22,
        tipY =
          handY -
          25 +
          (dy / distance) * 10 +
          (biting && !this.reducedMotion ? Math.sin(time / 90) * 2 : 0);
      const x =
        Phaser.Math.Linear(handX, cast.x, progress) +
        (biting && !this.reducedMotion ? Math.sin(time / 55) * 2 : 0);
      const y =
        Phaser.Math.Linear(handY, cast.y, progress) -
        Math.sin(progress * Math.PI) * (this.reducedMotion ? 0 : 48) +
        (progress === 1 && !this.reducedMotion
          ? Math.sin(time / (biting ? 80 : 550)) * (biting ? 2.5 : 1)
          : 0);
      this.line.lineStyle(3, 0x8b6c45).lineBetween(handX, handY, tipX, tipY);
      this.line.lineStyle(1, 0xfff2d0, 0.9).lineBetween(tipX, tipY, x, y);
      view.bobber
        .setPosition(x, y)
        .setRotation(biting ? Math.sin(time / 70) * 0.15 : 0);
      view.ripple
        .setPosition(cast.x, cast.y + 2)
        .setAlpha(progress < 1 ? 0 : biting ? 0.9 : 0.5)
        .setScale(
          1 +
            (this.reducedMotion
              ? 0
              : Math.sin(time / (biting ? 140 : 650)) * 0.15),
        );
      view.mark.setPosition(cast.x, cast.y - 27).setVisible(biting);
    }
  }
  caught(event: FishCelebration) {
    audio.sfx("catch");
    const fish = this.scene.add
      .image(event.lureX, event.lureY, `fish-${event.fishKind}`)
      .setDepth(3200)
      .setScale(1.2);
    const line = this.scene.add.graphics().setDepth(3199);
    const progress = { t: 0 };
    this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: this.reducedMotion ? 250 : 850,
      ease: "Sine.easeOut",
      onUpdate: () => {
        fish.x = Phaser.Math.Linear(event.lureX, event.x, progress.t);
        fish.y =
          Phaser.Math.Linear(event.lureY, event.y - 48, progress.t) -
          Math.sin(progress.t * Math.PI) * (this.reducedMotion ? 0 : 75);
        fish.rotation = Math.sin(progress.t * Math.PI) * -0.7;
        line
          .clear()
          .lineStyle(1, 0xfff0cd)
          .lineBetween(event.x, event.y - 30, fish.x, fish.y);
      },
      onComplete: () => {
        line.destroy();
        this.scene.tweens.add({
          targets: fish,
          y: event.y - 65,
          alpha: 0,
          duration: 550,
          delay: 200,
          onComplete: () => fish.destroy(),
        });
      },
    });
    const label = this.scene.add
      .text(
        event.x,
        event.y - 85,
        event.points ? `+${event.points} ★  ·  Dapat ikan!` : "Dapat ikan! 🐟",
        {
          fontFamily: "Trebuchet MS",
          fontSize: "12px",
          color: "#fff4c2",
          stroke: "#527365",
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5)
      .setDepth(3300)
      .setAlpha(0);
    this.scene.tweens.add({
      targets: label,
      alpha: 1,
      y: event.y - 100,
      delay: 650,
      duration: 400,
      hold: 700,
      yoyo: true,
      onComplete: () => label.destroy(),
    });
    if (!this.reducedMotion)
      for (let i = 0; i < 9; i++) {
        const drop = this.scene.add
          .rectangle(event.lureX, event.lureY, 3, 4, 0xc6e5df)
          .setDepth(3201);
        this.scene.tweens.add({
          targets: drop,
          x: event.lureX + (Math.random() - 0.5) * 45,
          y: event.lureY - 10 - Math.random() * 25,
          alpha: 0,
          duration: 500,
          onComplete: () => drop.destroy(),
        });
      }
  }
}
