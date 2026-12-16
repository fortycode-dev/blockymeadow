import Phaser from "phaser";
import type { DeerHunted, RoomState, Player } from "../../../../shared/types";
import { BOW_RANGE, clearBowPath } from "../../../../shared/exploration";
import { audio } from "../audio/AudioManager";
import { activityWalkable, postHomeSlots } from "../../../../shared/activities";
import { homesteadWalkable } from "../../../../shared/homestead";

export class ExplorationView {
  private rides = new Map<string, Phaser.GameObjects.Container>();
  private deer = new Map<
    string,
    { root: Phaser.GameObjects.Container; sprite: Phaser.GameObjects.Image }
  >();
  private arrows = new Map<string, Phaser.GameObjects.Image>();
  private bows = new Map<
    string,
    { image: Phaser.GameObjects.Image; until: number }
  >();
  private aim: Phaser.GameObjects.Graphics;
  constructor(
    private scene: Phaser.Scene,
    private reduced: boolean,
  ) {
    this.aim = scene.add.graphics().setDepth(3001);
  }
  sync(room: RoomState | null, active: boolean) {
    const rides = active ? room!.rides : [],
      deer = active ? room!.deer : [],
      arrows = active ? room!.arrows : [];
    for (const [id, v] of this.rides)
      if (!rides.some((r) => r.id === id)) {
        v.destroy();
        this.rides.delete(id);
      }
    for (const ride of rides) {
      let root = this.rides.get(ride.id);
      if (!root) {
        const sprite = this.scene.add
          .image(0, 0, `${ride.kind}-${ride.direction}-0`)
          .setOrigin(0.5, 1);
        const label = this.scene.add
          .text(0, -63, ride.kind === "horse" ? "Kuda" : "Sepeda", {
            fontFamily: "Trebuchet MS,sans-serif",
            fontSize: "10px",
            color: "#526e56",
            backgroundColor: "#fff6dc",
            padding: { x: 5, y: 3 },
          })
          .setOrigin(0.5);
        root = this.scene.add.container(ride.x, ride.y, [sprite, label]);
        this.rides.set(ride.id, root);
      }
      root
        .setPosition(ride.x, ride.y)
        .setDepth(ride.y - 1)
        .setVisible(!ride.riderId);
    }
    for (const [id, v] of this.deer)
      if (!deer.some((d) => d.id === id)) {
        v.root.destroy();
        this.deer.delete(id);
      }
    for (const d of deer)
      if (!this.deer.has(d.id)) {
        const sprite = this.scene.add
          .image(0, 0, "deer-right-0")
          .setOrigin(0.5, 1);
        const label = this.scene.add
          .text(0, -58, "Rusa", {
            fontFamily: "Trebuchet MS,sans-serif",
            fontSize: "9px",
            color: "#856e4d",
            backgroundColor: "#fff5dc",
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5);
        this.deer.set(d.id, {
          root: this.scene.add.container(d.x, d.y, [sprite, label]),
          sprite,
        });
      }
    for (const [id, v] of this.arrows)
      if (!arrows.some((a) => a.id === id)) {
        v.destroy();
        this.arrows.delete(id);
      }
    for (const arrow of arrows) {
      let image = this.arrows.get(arrow.id);
      if (!image) {
        image = this.scene.add
          .image(arrow.x, arrow.y - 16, "bow-arrow")
          .setDepth(3002);
        this.arrows.set(arrow.id, image);
        const previous = this.bows.get(arrow.playerId);
        previous?.image.destroy();
        this.bows.set(arrow.playerId, {
          image: this.scene.add.image(0, 0, "hunting-bow").setDepth(3002),
          until: this.scene.time.now + 500,
        });
      }
      image.setPosition(arrow.x, arrow.y - 16).setRotation(arrow.angle);
    }
  }
  update(
    room: RoomState | null,
    local: Player | undefined,
    delta: number,
    time: number,
    now: number,
  ) {
    const factor = 1 - Math.exp(-delta / 45);
    for (const d of room?.deer ?? []) {
      const view = this.deer.get(d.id);
      if (!view) continue;
      if (Math.hypot(view.root.x - d.x, view.root.y - d.y) > 180)
        view.root.setPosition(d.x, d.y);
      else {
        view.root.x = Phaser.Math.Linear(view.root.x, d.x, factor);
        view.root.y = Phaser.Math.Linear(view.root.y, d.y, factor);
      }
      view.root.setDepth(view.root.y);
      const hunted = d.state === "hunted",
        frame =
          d.state === "wander" || d.state === "flee"
            ? (Math.floor(time / 140) % 2) + 1
            : 0;
      view.sprite
        .setTexture(`deer-${d.direction}-${frame}`)
        .setAngle(hunted ? 75 : 0);
      view.root.setAlpha(
        hunted ? Math.max(0, 1 - (now - d.huntedAt!) / 1000) : 1,
      );
    }
    for (const [id, bow] of this.bows) {
      const p = room?.players.find((p) => p.id === id && p.connected);
      if (!p || time > bow.until) {
        bow.image.destroy();
        this.bows.delete(id);
        continue;
      }
      bow.image.setPosition(
        p.x + (p.direction === "left" ? -20 : 20),
        p.y - (p.rideId ? 35 : 22),
      );
    }
    this.aim.clear();
    if (local && room) {
      const target = room.deer
        .filter(
          (d) =>
            d.state !== "hunted" &&
            Math.hypot(d.x - local.x, d.y - local.y) <= BOW_RANGE &&
            clearBowPath(local, d, room.homesteadSlots, (x, y, r) =>
              room.homesteadActivities
                ? activityWalkable(
                    x,
                    y,
                    room.homesteadSlots,
                    postHomeSlots(room.homesteadActivities),
                    r,
                  )
                : homesteadWalkable(x, y, room.homesteadSlots, r),
            ),
        )
        .sort(
          (a, b) =>
            Math.hypot(a.x - local.x, a.y - local.y) -
            Math.hypot(b.x - local.x, b.y - local.y),
        )[0];
      if (target) {
        this.aim.lineStyle(
          2,
          0xfff3bb,
          this.reduced ? 0.8 : 0.65 + Math.sin(time / 250) * 0.2,
        );
        this.aim.strokeCircle(target.x, target.y - 19, 29);
        this.aim.lineBetween(
          target.x - 35,
          target.y - 19,
          target.x - 25,
          target.y - 19,
        );
        this.aim.lineBetween(
          target.x + 25,
          target.y - 19,
          target.x + 35,
          target.y - 19,
        );
      }
    }
  }
  hunted(event: DeerHunted) {
    audio.sfx("hunt");
    const label = this.scene.add
      .text(event.x, event.y - 52, "Rusa +1", {
        fontFamily: "Trebuchet MS,sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#fff0bd",
        stroke: "#8b785a",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(4000);
    this.scene.tweens.add({
      targets: label,
      y: event.y - 95,
      alpha: 0,
      duration: 1300,
      onComplete: () => label.destroy(),
    });
    if (!this.reduced)
      for (let i = 0; i < 8; i++) {
        const puff = this.scene.add
          .rectangle(event.x, event.y - 15, 4, 4, i % 2 ? 0xffe9b1 : 0xe2dbb8)
          .setDepth(3003);
        this.scene.tweens.add({
          targets: puff,
          x: event.x + (Math.random() - 0.5) * 65,
          y: event.y - 15 + (Math.random() - 0.5) * 45,
          alpha: 0,
          duration: 650,
          onComplete: () => puff.destroy(),
        });
      }
  }
}
