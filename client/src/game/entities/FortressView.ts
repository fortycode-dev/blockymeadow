import Phaser from "phaser";
import { TILE } from "../../../../shared/map";
import { FORTRESS_CENTER } from "../../../../shared/fortress";
import type {
  BlockPlaced,
  FortressSlot,
  Player,
  Zombie,
  ZombieBoo,
} from "../../../../shared/types";
import { audio } from "../audio/AudioManager";

export class FortressView {
  private slots = new Map<
    string,
    {
      root: Phaser.GameObjects.Container;
      solid: Phaser.GameObjects.Image;
      ghost: Phaser.GameObjects.Graphics;
      gate: Phaser.GameObjects.Text;
    }
  >();
  private zombies = new Map<string, Phaser.GameObjects.Image>();
  private arrow: Phaser.GameObjects.Container;
  private slotsState: FortressSlot[] = [];
  constructor(
    private scene: Phaser.Scene,
    private reduceMotion: boolean,
  ) {
    const triangle = scene.add
      .triangle(0, 0, 0, -9, 8, 7, -8, 7, 0xffd792)
      .setStrokeStyle(2, 0x685875);
    this.arrow = scene.add
      .container(0, 0, [triangle])
      .setDepth(3900)
      .setVisible(false);
  }
  sync(slots: FortressSlot[], zombies: Zombie[]) {
    this.slotsState = slots;
    for (const [id, v] of this.slots)
      if (!slots.some((s) => s.id === id)) {
        v.root.destroy();
        this.slots.delete(id);
      }
    for (const slot of slots) {
      let v = this.slots.get(slot.id);
      if (!v) {
        const ghost = this.scene.add.graphics();
        ghost.fillStyle(slot.gate ? 0x7ad5cf : 0xc6a7ef, 0.15);
        ghost.fillRect(-15, -31, 30, 30);
        ghost.lineStyle(2, slot.gate ? 0xa3f0dc : 0xcfb5ff, 0.85);
        ghost.strokeRect(-14, -30, 28, 28);
        ghost.lineStyle(1, 0xe2d4ff, 0.4);
        ghost.lineBetween(-10, -15, 10, -15);
        ghost.lineBetween(0, -27, 0, -4);
        const solid = this.scene.add
          .image(0, 0, "fortress-block")
          .setOrigin(0.5, 1);
        const gate = this.scene.add
          .text(0, 6, "GERBANG", {
            fontFamily: "monospace",
            fontSize: "8px",
            color: "#d1fff0",
            backgroundColor: "#36535e",
            padding: { x: 3, y: 2 },
          })
          .setOrigin(0.5);
        const root = this.scene.add
          .container(slot.tileX * TILE + 16, slot.tileY * TILE + 32, [
            ghost,
            solid,
            gate,
          ])
          .setDepth(slot.tileY * TILE + 30);
        v = { root, solid, ghost, gate };
        this.slots.set(slot.id, v);
      }
      v.solid.setVisible(slot.filled).setAlpha(slot.gate ? 0.4 : 1);
      v.ghost.setVisible(!slot.filled || slot.gate);
      v.gate.setVisible(slot.gate);
      if (slot.gate && slot.filled) v.ghost.setAlpha(1);
    }
    for (const [id, v] of this.zombies)
      if (!zombies.some((z) => z.id === id)) {
        v.destroy();
        this.zombies.delete(id);
      }
    for (const z of zombies)
      if (!this.zombies.has(z.id))
        this.zombies.set(
          z.id,
          this.scene.add
            .image(z.x, z.y, "zombie-down-0")
            .setOrigin(0.5, 1)
            .setScale(1.2),
        );
  }
  update(
    zombies: Zombie[],
    local: Player | undefined,
    delta: number,
    time: number,
  ) {
    const factor = 1 - Math.exp(-delta / 55);
    for (const z of zombies) {
      const view = this.zombies.get(z.id);
      if (!view) continue;
      // Teleport only for server relocation out of a just-completed fortress.
      if (Math.hypot(view.x - z.x, view.y - z.y) > 120)
        view.setPosition(z.x, z.y);
      else {
        view.x = Phaser.Math.Linear(view.x, z.x, factor);
        view.y = Phaser.Math.Linear(view.y, z.y, factor);
      }
      view.setDepth(view.y);
      const frame = z.isMoving ? (Math.floor(time / 210) % 2) + 1 : 0;
      view.setTexture(`zombie-${z.direction}-${frame}`);
    }
    this.arrow.setVisible(!!local?.hasBlock);
    if (local?.hasBlock) {
      const empty = this.slotsState
        .filter((s) => !s.filled)
        .sort(
          (a, b) =>
            Math.hypot(
              a.tileX * TILE + 16 - local.x,
              a.tileY * TILE + 16 - local.y,
            ) -
            Math.hypot(
              b.tileX * TILE + 16 - local.x,
              b.tileY * TILE + 16 - local.y,
            ),
        )[0];
      const target = empty
        ? { x: empty.tileX * TILE + 16, y: empty.tileY * TILE + 16 }
        : FORTRESS_CENTER;
      const angle = Math.atan2(target.y - local.y, target.x - local.x);
      this.arrow
        .setPosition(
          local.x + Math.cos(angle) * 46,
          local.y - 18 + Math.sin(angle) * 46,
        )
        .setRotation(angle + Math.PI / 2);
    }
    if (!this.reduceMotion)
      for (const [id, v] of this.slots) {
        const slot = this.slotsState.find((s) => s.id === id);
        if (!slot?.filled)
          v.ghost.alpha = 0.65 + Math.sin(time / 850 + v.root.x) * 0.25;
      }
  }
  placed(event: BlockPlaced) {
    audio.sfx("place");
    this.floating(event.x, event.y - 25, "+5 ★", "#ffe0a1");
    if (!this.reduceMotion)
      for (let i = 0; i < 8; i++) {
        const p = this.scene.add
          .rectangle(event.x, event.y - 10, 4, 4, i % 2 ? 0xffd392 : 0xc8b4f1)
          .setDepth(4000);
        this.scene.tweens.add({
          targets: p,
          x: event.x + (Math.random() - 0.5) * 70,
          y: event.y - 50 + Math.random() * 40,
          alpha: 0,
          duration: 600,
          onComplete: () => p.destroy(),
        });
      }
  }
  boo(event: ZombieBoo) {
    this.floating(event.x, event.y - 44, "Boo! ♡", "#e7e0ff");
  }
  private floating(x: number, y: number, text: string, color: string) {
    const label = this.scene.add
      .text(x, y, text, {
        fontFamily: "Trebuchet MS,sans-serif",
        fontSize: "17px",
        fontStyle: "bold",
        color,
        stroke: "#43415d",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(4000);
    this.scene.tweens.add({
      targets: label,
      y: y - 35,
      alpha: 0,
      duration: 1400,
      onComplete: () => label.destroy(),
    });
  }
}
