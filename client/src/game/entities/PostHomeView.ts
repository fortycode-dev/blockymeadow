import Phaser from "phaser";
import {
  BARNS,
  POOL,
  SEESAW,
  SLIDE,
  barnComplete,
} from "../../../../shared/activities";
import { slotCenter } from "../../../../shared/homestead";
import type { RoomState, Player } from "../../../../shared/types";

export class PostHomeView {
  private ground: Phaser.GameObjects.Graphics;
  private structures: Phaser.GameObjects.Graphics;
  private moving: Phaser.GameObjects.Graphics;
  private hints: Phaser.GameObjects.Graphics;
  private labels: Phaser.GameObjects.Text[] = [];
  private animals = new Map<string, Phaser.GameObjects.Image>();
  private signature = "";
  constructor(
    private scene: Phaser.Scene,
    private reduced: boolean,
  ) {
    this.ground = scene.add.graphics().setDepth(-30);
    this.structures = scene.add.graphics().setDepth(570);
    this.moving = scene.add.graphics().setDepth(549);
    this.hints = scene.add.graphics().setDepth(2400);
  }
  sync(room: RoomState | null, active: boolean) {
    const state = active ? room?.homesteadActivities : null;
    const signature = state
      ? state.barnSlots.map((s) => Number(s.filled)).join("")
      : "off";
    if (signature !== this.signature) {
      this.signature = signature;
      this.ground.clear();
      this.structures.clear();
      this.labels.forEach((l) => l.destroy());
      this.labels = [];
      if (state) this.draw(room!);
    }
    for (const [id, sprite] of this.animals)
      if (!state?.animals.some((a) => a.id === id)) {
        sprite.destroy();
        this.animals.delete(id);
      }
    for (const animal of state?.animals ?? [])
      if (!this.animals.has(animal.id))
        this.animals.set(
          animal.id,
          this.scene.add
            .image(animal.x, animal.y, `farm-${animal.kind}-0`)
            .setOrigin(0.5, 1)
            .setScale(1.2),
        );
  }
  private label(x: number, y: number, text: string) {
    this.labels.push(
      this.scene.add
        .text(x, y, text, {
          fontFamily: "Trebuchet MS,sans-serif",
          fontSize: "11px",
          color: "#405c4b",
          backgroundColor: "#fff7df",
          padding: { x: 6, y: 4 },
          align: "center",
        })
        .setOrigin(0.5)
        .setDepth(100),
    );
  }
  private draw(room: RoomState) {
    const g = this.ground,
      s = this.structures;
    g.fillStyle(0xe7d5b3).fillRoundedRect(
      POOL.x - 16,
      POOL.y - 16,
      POOL.width + 32,
      POOL.height + 32,
      8,
    );
    g.fillStyle(0x548fa7).fillRect(POOL.x, POOL.y, POOL.width, POOL.height);
    g.fillStyle(0x83c9d4).fillRect(
      POOL.x + 5,
      POOL.y + 5,
      POOL.width - 10,
      POOL.height - 10,
    );
    for (let x = POOL.x + 16; x < POOL.x + POOL.width; x += 32)
      for (let y = POOL.y + 16; y < POOL.y + POOL.height; y += 32)
        g.lineStyle(1, 0x70b2c5, 0.6).strokeRect(x - 10, y - 10, 24, 24);
    g.lineStyle(4, 0xf4f2cf)
      .lineBetween(
        POOL.entry.x - 12,
        POOL.y + POOL.height - 28,
        POOL.entry.x - 12,
        POOL.entry.y,
      )
      .lineBetween(
        POOL.entry.x + 12,
        POOL.y + POOL.height - 28,
        POOL.entry.x + 12,
        POOL.entry.y,
      );
    for (let y = POOL.y + POOL.height - 24; y < POOL.entry.y; y += 12)
      g.lineBetween(POOL.entry.x - 12, y, POOL.entry.x + 12, y);
    this.label(
      POOL.x + POOL.width / 2,
      POOL.y - 31,
      "KOLAM RENANG · masuk lewat tangga",
    );
    g.fillStyle(0xe5d8b0, 0.9).fillRoundedRect(
      SLIDE.x - 35,
      SLIDE.y - 10,
      SLIDE.width + 65,
      SLIDE.height + 50,
      12,
    );
    const top = { x: SLIDE.top.x, y: SLIDE.top.y - SLIDE.lift };
    s.lineStyle(8, 0x9b7a4f)
      .lineBetween(SLIDE.entry.x - 9, SLIDE.entry.y, top.x - 9, top.y)
      .lineBetween(SLIDE.entry.x + 9, SLIDE.entry.y, top.x + 9, top.y);
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const x = SLIDE.entry.x + (top.x - SLIDE.entry.x) * t,
        y = SLIDE.entry.y + (top.y - SLIDE.entry.y) * t;
      s.lineStyle(4, 0xe7c987).lineBetween(x - 10, y, x + 10, y);
    }
    s.lineStyle(30, 0xc99354).lineBetween(
      top.x,
      top.y,
      SLIDE.exit.x,
      SLIDE.exit.y,
    );
    s.lineStyle(22, 0x77bfc0).lineBetween(
      top.x,
      top.y,
      SLIDE.exit.x,
      SLIDE.exit.y,
    );
    s.lineStyle(3, 0xd8eeee).lineBetween(
      top.x - 7,
      top.y,
      SLIDE.exit.x - 7,
      SLIDE.exit.y,
    );
    this.label(SLIDE.x + 70, SLIDE.y - 30, "SELUNCURAN · antre satu-satu");
    g.fillStyle(0xd9ce9d).fillRoundedRect(
      SEESAW.x - 105,
      SEESAW.y - 38,
      210,
      106,
      12,
    );
    s.fillStyle(0xb68d5d).fillTriangle(
      SEESAW.x - 17,
      SEESAW.y + 20,
      SEESAW.x,
      SEESAW.y - 8,
      SEESAW.x + 17,
      SEESAW.y + 20,
    );
    this.label(SEESAW.x, SEESAW.y - 60, "JUNGKAT-JUNGKIT · perlu 2 pemain");
    for (const kind of ["chicken", "cow"] as const) {
      const barn = BARNS[kind],
        slots = room.homesteadActivities!.barnSlots.filter(
          (v) => v.itemType === barn.itemType,
        ),
        complete = barnComplete(kind, slots);
      g.fillStyle(0xd4b987, 0.5).fillRect(
        barn.x - 8,
        barn.y - 8,
        barn.width + 16,
        barn.height + 16,
      );
      for (const slot of slots) {
        g.fillStyle(
          slot.filled ? 0xc89863 : 0xe2dbc1,
          slot.filled ? 1 : 0.5,
        ).fillRect(slot.tileX * 32 + 2, slot.tileY * 32 + 2, 60, 60);
        g.lineStyle(2, slot.filled ? 0x98734f : 0xb29d70).strokeRect(
          slot.tileX * 32 + 2,
          slot.tileY * 32 + 2,
          60,
          60,
        );
        if (!slot.filled)
          g.lineBetween(
            slot.tileX * 32 + 25,
            slot.tileY * 32 + 32,
            slot.tileX * 32 + 39,
            slot.tileY * 32 + 32,
          ).lineBetween(
            slot.tileX * 32 + 32,
            slot.tileY * 32 + 25,
            slot.tileX * 32 + 32,
            slot.tileY * 32 + 39,
          );
      }
      if (complete) {
        g.fillStyle(kind === "chicken" ? 0xc99861 : 0xb66c58).fillRect(
          barn.x + 3,
          barn.y + 20,
          barn.width - 6,
          barn.height - 22,
        );
        for (let y = barn.y + 30; y < barn.y + barn.height; y += 16)
          g.lineStyle(2, 0xe6c99b).lineBetween(
            barn.x + 5,
            y,
            barn.x + barn.width - 5,
            y,
          );
        g.fillStyle(0x7d6347).fillRect(
          barn.x + barn.width / 2 - 22,
          barn.y + barn.height - 54,
          44,
          54,
        );
        g.fillStyle(0xe9d7a6)
          .fillRect(barn.x + 18, barn.y + 43, 27, 27)
          .fillRect(barn.x + barn.width - 45, barn.y + 43, 27, 27);
        g.fillStyle(kind === "chicken" ? 0xb96c55 : 0x617f78).fillTriangle(
          barn.x - 8,
          barn.y + 30,
          barn.x + barn.width / 2,
          barn.y - 26,
          barn.x + barn.width + 8,
          barn.y + 30,
        );
        const pen = barn.pen;
        g.lineStyle(3, 0xb39664).strokeRect(
          pen.x - 6,
          pen.y - 6,
          pen.width + 12,
          pen.height + 12,
        );
        for (let x = pen.x - 6; x < pen.x + pen.width + 12; x += 24)
          g.fillStyle(0xb39664).fillRect(x, pen.y - 10, 4, 15);
      }
      this.label(
        barn.x + barn.width / 2,
        barn.y + barn.height + 15,
        `${barn.label} · ${slots.filter((v) => v.filled).length}/${slots.length}${complete ? " · selesai!" : " · bawa bahan"}`,
      );
    }
  }
  update(
    room: RoomState | null,
    local: Player | undefined,
    time: number,
    delta: number,
  ) {
    this.moving.clear();
    this.hints.clear();
    const state = room?.homesteadActivities;
    if (!state || !room) return;
    const lift =
      state.actions.find((a) => a.kind === "seesaw" && a.seat === 0)?.lift ?? 0;
    this.moving
      .lineStyle(10, 0x729d95)
      .lineBetween(
        SEESAW.seats[0].x,
        SEESAW.y - lift,
        SEESAW.seats[1].x,
        SEESAW.y + lift,
      );
    for (let i = 0; i < 2; i++) {
      const seat = SEESAW.seats[i],
        offset = i === 0 ? -lift : lift;
      this.moving
        .fillStyle(0xe6bb69)
        .fillRoundedRect(seat.x - 16, seat.y + offset - 5, 32, 10, 3);
    }
    for (const action of state.actions)
      if (action.kind === "swim") {
        const p = room.players.find((p) => p.id === action.playerId);
        if (p)
          this.moving
            .lineStyle(2, 0xe8f6e5, 0.7)
            .strokeEllipse(
              p.x,
              p.y + 1,
              35 + (this.reduced ? 0 : Math.sin(time / 140) * 4),
              12,
            );
      }
    for (const a of state.animals) {
      const image = this.animals.get(a.id);
      if (!image) continue;
      const t = 1 - Math.exp(-delta / 40);
      image.x += (a.x - image.x) * t;
      image.y += (a.y - image.y) * t;
      image
        .setDepth(image.y)
        .setTexture(
          `farm-${a.kind}-${a.isMoving ? Math.floor(time / 160) % 2 : 0}`,
        )
        .setFlipX(a.direction === "right");
    }
    if (local?.carriedItem)
      for (const slot of state.barnSlots.filter(
        (s) => !s.filled && s.itemType === local.carriedItem!.itemType,
      )) {
        const center = slotCenter(slot);
        this.hints
          .lineStyle(3, 0xffdf7e, 0.8)
          .strokeRect(slot.tileX * 32 + 1, slot.tileY * 32 + 1, 62, 62);
        if (Math.hypot(center.x - local.x, center.y - local.y) < 100)
          this.hints
            .fillStyle(0xffe58c, 0.15)
            .fillRect(slot.tileX * 32, slot.tileY * 32, 64, 64);
      }
  }
}
