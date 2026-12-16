import Phaser from "phaser";
import { TILE } from "../../../../shared/map";
import {
  BUILD_CATEGORIES,
  BUILD_ITEMS,
  distanceToHomeSlot,
  slotCenter,
  slotSize,
  HOUSE,
  HOUSE_ROOMS,
  insideHouse,
} from "../../../../shared/homestead";
import type {
  HomePlacement,
  HomesteadSlot,
  Player,
} from "../../../../shared/types";
import { homeTexture } from "../assets/homesteadArt";
import { audio } from "../audio/AudioManager";
import { houseSectionTexture } from "../assets/houseArt";

export class HomesteadView {
  private views = new Map<
    string,
    {
      ghost: Phaser.GameObjects.Graphics;
      image: Phaser.GameObjects.Image;
      glow?: Phaser.GameObjects.Graphics;
    }
  >();
  private highlights: Phaser.GameObjects.Graphics;
  private arrow: Phaser.GameObjects.Container;
  private slotState: HomesteadSlot[] = [];
  private lastSmoke = 0;
  private completed = false;
  private party: Phaser.GameObjects.Image[] = [];
  private roomLabels: Phaser.GameObjects.Text[] = [];
  constructor(
    private scene: Phaser.Scene,
    private reduced: boolean,
  ) {
    this.highlights = scene.add.graphics().setDepth(3100);
    const tip = scene.add
      .triangle(0, 0, 0, -11, 9, 8, -9, 8, 0xffe58c)
      .setStrokeStyle(2, 0x6d8e6a);
    this.arrow = scene.add
      .container(0, 0, [tip])
      .setDepth(3900)
      .setVisible(false);
  }
  sync(slots: HomesteadSlot[], completedAt: number | null) {
    this.slotState = slots;
    this.completed = completedAt !== null;
    if (slots.length && !this.roomLabels.length)
      for (const room of HOUSE_ROOMS)
        this.roomLabels.push(
          this.scene.add
            .text(
              (room.x + room.width / 2) * TILE,
              (room.y + room.height / 2) * TILE,
              room.label,
              {
                fontFamily: "Trebuchet MS,sans-serif",
                fontSize: "11px",
                color: "#5e6655",
                backgroundColor: "#fff8e5bb",
                padding: { x: 4, y: 3 },
              },
            )
            .setOrigin(0.5)
            .setDepth(-10),
        );
    if (!slots.length && this.roomLabels.length) {
      this.roomLabels.forEach((l) => l.destroy());
      this.roomLabels = [];
    }
    for (const [id, v] of this.views)
      if (!slots.some((s) => s.id === id)) {
        v.ghost.destroy();
        v.image.destroy();
        v.glow?.destroy();
        this.views.delete(id);
      }
    for (const slot of slots) {
      const { width, height } = slotSize(slot),
        center = slotCenter(slot);
      let v = this.views.get(slot.id);
      if (!v) {
        const ghost = this.scene.add
          .graphics()
          .setDepth(-18 + slot.layer * 0.1);
        ghost.fillStyle(0x697b74, 0.1);
        ghost.fillRect(
          slot.tileX * TILE + 3,
          slot.tileY * TILE + 3,
          width * TILE - 6,
          height * TILE - 6,
        );
        ghost.lineStyle(1, 0x6b7e75, 0.35);
        ghost.strokeRect(
          slot.tileX * TILE + 3,
          slot.tileY * TILE + 3,
          width * TILE - 6,
          height * TILE - 6,
        );
        ghost.lineStyle(1, 0x84998b, 0.2);
        ghost.lineBetween(center.x - 5, center.y, center.x + 5, center.y);
        ghost.lineBetween(center.x, center.y - 5, center.x, center.y + 5);
        const image = this.scene.add
          .image(
            center.x,
            (slot.tileY + height) * TILE,
            houseSectionTexture(this.scene, slot) ??
              homeTexture(slot.itemType, slot),
          )
          .setOrigin(0.5, 1);
        const depth =
          slot.layer === 0
            ? -40
            : slot.itemType === "roof"
              ? (HOUSE.y + HOUSE.height) * TILE + 5
              : slot.itemType === "chimney"
                ? (HOUSE.y + HOUSE.height) * TILE + 6
                : slot.category === "house" && slot.tileY === HOUSE.door.y
                  ? (HOUSE.y + HOUSE.height) * TILE + 10 + slot.layer
                  : (slot.tileY + height) * TILE + slot.layer;
        image.setDepth(depth);
        v = { ghost, image };
        if (slot.itemType === "lantern") {
          const glow = this.scene.add.graphics().setDepth(-25);
          for (let i = 4; i > 0; i--) {
            glow.fillStyle(0xffcb78, 0.035);
            glow.fillCircle(center.x, center.y - 25, i * 16);
          }
          v.glow = glow;
        }
        this.views.set(slot.id, v);
      }
      v.ghost.setVisible(!slot.filled);
      v.image.setVisible(slot.filled);
      v.glow?.setVisible(slot.filled).setAlpha(this.completed ? 1 : 0.45);
    }
    if (this.completed && !this.party.length) {
      for (const [x, y] of [
        [24 * TILE, 32 * TILE],
        [25 * TILE, 34 * TILE],
        [24 * TILE, 35 * TILE],
      ])
        this.party.push(
          this.scene.add.image(x, y, "cat").setOrigin(0.5, 1).setDepth(y),
        );
      for (let i = 0; i < 7; i++)
        this.party.push(
          this.scene.add
            .image(22 * TILE + i * 17, 33 * TILE, "butterfly")
            .setDepth(3000)
            .setScale(0.7),
        );
    } else if (!this.completed && this.party.length) {
      for (const v of this.party) v.destroy();
      this.party = [];
    }
  }
  update(local: Player | undefined, time: number) {
    this.highlights.clear();
    const matching = local?.carriedItem
      ? this.slotState.filter(
          (s) => !s.filled && s.itemType === local.carriedItem!.itemType,
        )
      : [];
    const pulse = this.reduced ? 1 : 0.8 + Math.sin(time / 350) * 0.2;
    for (const slot of matching) {
      const { width, height } = slotSize(slot);
      this.highlights.fillStyle(0xffdd73, 0.16 * pulse);
      this.highlights.fillRect(
        slot.tileX * TILE,
        slot.tileY * TILE,
        width * TILE,
        height * TILE,
      );
      this.highlights.lineStyle(3, 0xffed95, pulse);
      this.highlights.strokeRect(
        slot.tileX * TILE + 2,
        slot.tileY * TILE + 2,
        width * TILE - 4,
        height * TILE - 4,
      );
      this.highlights.lineStyle(1, 0x6f9f91, 1);
      this.highlights.strokeRect(
        slot.tileX * TILE - 1,
        slot.tileY * TILE - 1,
        width * TILE + 2,
        height * TILE + 2,
      );
    }
    this.arrow.setVisible(matching.length > 0);
    if (local && matching.length) {
      const target = matching.sort(
        (a, b) =>
          distanceToHomeSlot(local.x, local.y, a) -
          distanceToHomeSlot(local.x, local.y, b),
      )[0];
      const center = slotCenter(target),
        angle = Math.atan2(center.y - local.y, center.x - local.x);
      const orbit = this.reduced ? 45 : 45 + Math.sin(time / 240) * 3;
      this.arrow
        .setPosition(
          local.x + Math.cos(angle) * orbit,
          local.y - 18 + Math.sin(angle) * orbit,
        )
        .setRotation(angle + Math.PI / 2);
    }
    const underRoof = !!local && insideHouse(local.x, local.y);
    this.roomLabels.forEach((label) =>
      label.setVisible(!this.completed || underRoof),
    );
    for (const slot of this.slotState) {
      const v = this.views.get(slot.id)!;
      if (slot.itemType === "roof" || slot.itemType === "chimney")
        v.image.setAlpha(underRoof ? 0 : 1);
      if (slot.itemType === "wood_wall" || slot.itemType === "interior_wall")
        v.image.setAlpha(underRoof ? 0.8 : 1);
      if (slot.itemType === "front_door")
        v.image.setAlpha(
          local &&
            Math.abs(local.x - v.image.x) < 44 &&
            Math.abs(local.y - v.image.y) < 70
            ? 0.45
            : 1,
        );
      if (
        slot.itemType === "chimney" &&
        slot.filled &&
        !underRoof &&
        !this.reduced &&
        time - this.lastSmoke > 750
      ) {
        this.lastSmoke = time;
        const puff = this.scene.add
          .rectangle(v.image.x, v.image.y - 65, 5, 5, 0xe7e6d4, 0.6)
          .setDepth(3001);
        this.scene.tweens.add({
          targets: puff,
          x: v.image.x + 12,
          y: v.image.y - 105,
          alpha: 0,
          scale: 2,
          duration: 2000,
          onComplete: () => puff.destroy(),
        });
      }
    }
    for (const [i, v] of this.party.entries()) {
      if (i >= 3) {
        v.x = 24 * TILE + Math.cos(time / 1800 + i) * 90;
        v.y = 34 * TILE + Math.sin(time / 1400 + i) * 45;
        if (!this.reduced) v.scaleX = Math.sin(time / 90 + i) * 0.7;
      }
    }
  }
  placed(event: HomePlacement) {
    audio.sfx(event.item.category === "garden" ? "plant" : "place");
    const label = this.scene.add
      .text(
        event.x,
        event.y - 25,
        `+10 ★ ${BUILD_CATEGORIES[event.item.category].icon}`,
        {
          fontFamily: "Trebuchet MS,sans-serif",
          fontSize: "18px",
          fontStyle: "bold",
          color: "#fff3b8",
          stroke: "#688862",
          strokeThickness: 3,
        },
      )
      .setOrigin(0.5)
      .setDepth(4000);
    this.scene.tweens.add({
      targets: label,
      y: event.y - 70,
      alpha: 0,
      duration: 1200,
      onComplete: () => label.destroy(),
    });
    if (!this.reduced)
      for (let i = 0; i < 10; i++) {
        const particle = this.scene.add
          .rectangle(
            event.x,
            event.y,
            4,
            4,
            [0xf6d589, 0xfff4b5, 0xabc78a][i % 3],
          )
          .setDepth(4000);
        this.scene.tweens.add({
          targets: particle,
          x: event.x + (Math.random() - 0.5) * 90,
          y: event.y - 50 + Math.random() * 50,
          alpha: 0,
          duration: 700,
          onComplete: () => particle.destroy(),
        });
      }
  }
}
