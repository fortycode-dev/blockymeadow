import Phaser from "phaser";
import {
  COLORS,
  CATEGORIES,
  type Celebration,
  type MysteryItem,
  type Player,
  type FishCelebration,
  type GameMode,
  type BlockPlaced,
  type ZombieBoo,
  type HomePlacement,
  type DeerHunted,
} from "../../../../shared/types";
import {
  INTERACTION_RADIUS,
  SPAWN,
  walkable,
  WORLD,
  reachableTiles,
} from "../../../../shared/map";
import { store, socket } from "../../network/store";
import { audio } from "../audio/AudioManager";
import { createPixelArt } from "../assets/pixelArt";
import { buildMeadow } from "../map/MeadowMap";
import { DEFAULT_CAMERA_ZOOM, viewSettings } from "../viewSettings";
import { FishingView } from "../entities/FishingView";
import { FortressView } from "../entities/FortressView";
import { createHalloweenArt } from "../assets/halloweenArt";
import { createFortressSlots } from "../../../../shared/fortress";
import { createHomesteadArt, homeTexture } from "../assets/homesteadArt";
import {
  buildItem,
  createHomesteadSlots,
  homesteadWalkable,
} from "../../../../shared/homestead";
import { HomesteadView } from "../entities/HomesteadView";
import { createExplorationArt } from "../assets/explorationArt";
import { ExplorationView } from "../entities/ExplorationView";
import { PostHomeView } from "../entities/PostHomeView";
import { createActivitiesArt } from "../assets/activitiesArt";
import { activityWalkable, postHomeSlots } from "../../../../shared/activities";
import { createHouseArt } from "../assets/houseArt";

export const touchInput = { dx: 0, dy: 0 };
interface PlayerView {
  root: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Text;
  score: Phaser.GameObjects.Text;
  carried: Phaser.GameObjects.Image;
  mount: Phaser.GameObjects.Image;
}
interface ItemView {
  root: Phaser.GameObjects.Container;
  mark: Phaser.GameObjects.Text;
  glow: Phaser.GameObjects.Rectangle;
}
interface Animal {
  sprite: Phaser.GameObjects.Image;
  heart: Phaser.GameObjects.Text;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  until: number;
  state: "idle" | "wander" | "pause";
  lastEmote: number;
  type: "cat" | "squirrel";
}
export class MeadowScene extends Phaser.Scene {
  private players = new Map<string, PlayerView>();
  private items = new Map<string, ItemView>();
  private animals: Animal[] = [];
  private butterflies: {
    sprite: Phaser.GameObjects.Image;
    x: number;
    y: number;
    phase: number;
  }[] = [];
  private environment!: ReturnType<typeof buildMeadow>;
  private fishingView!: FishingView;
  private fortressView!: FortressView;
  private homesteadView!: HomesteadView;
  private explorationView!: ExplorationView;
  private postHomeView!: PostHomeView;
  private postHomeUnlocked = false;
  private mode: GameMode = "meadow";
  private catchingUntil = new Map<string, number>();
  private unsubscribe?: () => void;
  private keys = new Set<string>();
  private lastSent = 0;
  private lastStep = 0;
  private cameraTarget?: Phaser.GameObjects.Container;
  private reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  constructor() {
    super("Meadow");
  }
  create() {
    createPixelArt(this);
    createHalloweenArt(this);
    createHomesteadArt(this);
    createHouseArt(this);
    createExplorationArt(this);
    createActivitiesArt(this);
    this.environment = buildMeadow(this);
    this.fishingView = new FishingView(this, this.reduceMotion);
    this.fortressView = new FortressView(this, this.reduceMotion);
    this.homesteadView = new HomesteadView(this, this.reduceMotion);
    this.explorationView = new ExplorationView(this, this.reduceMotion);
    this.postHomeView = new PostHomeView(this, this.reduceMotion);
    this.cameras.main.setBounds(0, 0, WORLD, WORLD);
    this.cameras.main.centerOn(SPAWN.x, SPAWN.y - 90);
    const resize = () => {
      const active = store.get().room?.phase;
      this.cameras.main.setZoom(
        active === "playing" || active === "countdown" || active === "ended"
          ? (DEFAULT_CAMERA_ZOOM * viewSettings.get()) / 100
          : 1.35,
      );
      this.game.canvas.dataset.cameraZoom = String(this.cameras.main.zoom);
    };
    this.scale.on("resize", resize);
    const unsubscribeView = viewSettings.subscribe(resize);
    resize();
    const sync = () => {
      this.sync();
      resize();
    };
    this.unsubscribe = store.subscribe(sync);
    this.sync();
    const keydown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "w",
          "a",
          "s",
          "d",
          "W",
          "A",
          "S",
          "D",
        ].includes(e.key)
      ) {
        this.keys.add(e.key.toLowerCase());
        if (store.get().room?.phase === "playing") e.preventDefault();
      }
    };
    const keyup = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
    const blur = () => {
      this.keys.clear();
      touchInput.dx = 0;
      touchInput.dy = 0;
      socket.emit("player:move", { dx: 0, dy: 0 });
    };
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    const celebrate = (event: Celebration) => this.celebrate(event);
    socket.on("item:resolved", celebrate);
    const caught = (event: FishCelebration) => {
      this.fishingView.caught(event);
      this.catchingUntil.set(event.playerId, this.time.now + 1000);
    };
    socket.on("fishing:caught", caught);
    const homePlaced = (event: HomePlacement) =>
      this.homesteadView.placed(event);
    socket.on("homestead:placed", homePlaced);
    const hunted = (event: DeerHunted) => this.explorationView.hunted(event);
    socket.on("deer:hunted", hunted);
    const placed = (event: BlockPlaced) => this.fortressView.placed(event);
    let lastBoo = -15000;
    const boo = (event: ZombieBoo) => {
      this.fortressView.boo(event);
      const local = store
        .get()
        .room?.players.find((p) => p.id === store.get().credentials?.playerId);
      if (
        local &&
        Math.hypot(local.x - event.x, local.y - event.y) < 300 &&
        this.time.now - lastBoo > 5000
      ) {
        audio.sfx("zombie");
        lastBoo = this.time.now;
      }
    };
    socket.on("fortress:placed", placed);
    socket.on("zombies:boo", boo);
    for (let i = 0; i < 8; i++) {
      const type = i % 2 ? "cat" : "squirrel",
        x = SPAWN.x + ((i % 4) - 1.5) * 145,
        y = SPAWN.y + (Math.floor(i / 4) - 0.5) * 270;
      this.animals.push({
        type,
        x,
        y,
        targetX: x,
        targetY: y,
        state: "idle",
        until: Math.random() * 4000,
        lastEmote: -15000,
        sprite: this.add.image(x, y, type).setOrigin(0.5, 1),
        heart: this.add
          .text(x, y - 30, "♡", { fontSize: "20px", color: "#ce8093" })
          .setOrigin(0.5)
          .setAlpha(0),
      });
    }
    for (let i = 0; i < 20; i++) {
      const x = SPAWN.x + (Math.random() - 0.5) * 1100,
        y = SPAWN.y + (Math.random() - 0.5) * 1100;
      this.butterflies.push({
        x,
        y,
        phase: Math.random() * 6,
        sprite: this.add
          .image(x, y, "butterfly")
          .setDepth(3000)
          .setScale(0.65)
          .setTint(i % 2 ? 0xd2a4c4 : 0xffffff),
      });
    }
    this.events.once("shutdown", () => {
      unsubscribeView();
      this.unsubscribe?.();
      this.scale.off("resize", resize);
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      socket.off("item:resolved", celebrate);
      socket.off("fishing:caught", caught);
      socket.off("homestead:placed", homePlaced);
      socket.off("deer:hunted", hunted);
      socket.off("fortress:placed", placed);
      socket.off("zombies:boo", boo);
    });
  }
  private demoPlayers(): Player[] {
    return [
      {
        id: "demo1",
        name: "Petualang kecil",
        avatar: { styleId: 0, colorHex: COLORS[0] },
        x: SPAWN.x - 25,
        y: SPAWN.y - 5,
      },
      {
        id: "demo2",
        name: "Teman belajar",
        avatar: { styleId: 5, colorHex: COLORS[4] },
        x: SPAWN.x + 90,
        y: SPAWN.y - 75,
      },
      {
        id: "demo3",
        name: "Penjelajah",
        avatar: { styleId: 1, colorHex: COLORS[1] },
        x: SPAWN.x - 110,
        y: SPAWN.y - 100,
      },
    ].map((p) => ({
      ...p,
      ready: true,
      connected: true,
      direction: "down" as const,
      isMoving: false,
      score: 0,
      correct: 0,
      answered: 0,
      fishCaught: 0,
      hasBlock: false,
      carriedItem: null,
      rideId: null,
      deerHunted: 0,
    }));
  }
  private demoItems(): MysteryItem[] {
    return [
      {
        id: "demo1",
        x: SPAWN.x - 120,
        y: SPAWN.y + 80,
        category: "math" as const,
        difficulty: "easy" as const,
        points: 10,
      },
      {
        id: "demo2",
        x: SPAWN.x + 140,
        y: SPAWN.y + 50,
        category: "english" as const,
        difficulty: "medium" as const,
        points: 20,
      },
      {
        id: "demo3",
        x: SPAWN.x + 15,
        y: SPAWN.y - 160,
        category: "agama" as const,
        difficulty: "hard" as const,
        points: 30,
      },
    ].map((i) => ({ ...i, lockedBy: null, lockExpiresAt: null }));
  }
  private sync() {
    const state = store.get(),
      active = !!state.room && state.room.phase !== "lobby";
    const mode = state.room?.mode ?? "meadow";
    const postHomeUnlocked = active && !!state.room?.homesteadActivities;
    if (mode !== this.mode || postHomeUnlocked !== this.postHomeUnlocked) {
      this.mode = mode;
      this.postHomeUnlocked = postHomeUnlocked;
      for (const view of this.items.values()) view.root.destroy();
      this.items.clear();
      this.environment.destroy();
      this.environment = buildMeadow(this, mode, postHomeUnlocked);
      if (postHomeUnlocked && state.room?.homesteadActivities) {
        const room = state.room;
        const canWalk = (x: number, y: number) =>
          activityWalkable(
            x,
            y,
            room.homesteadSlots,
            postHomeSlots(room.homesteadActivities!),
          );
        const land = reachableTiles(canWalk);
        for (const animal of this.animals)
          if (!canWalk(animal.x, animal.y)) {
            const point = land.reduce((a, b) =>
              Math.hypot(a.x - animal.x, a.y - animal.y) <
              Math.hypot(b.x - animal.x, b.y - animal.y)
                ? a
                : b,
            );
            animal.x = animal.targetX = point.x;
            animal.y = animal.targetY = point.y;
          }
      }
    }
    this.fortressView.sync(
      active
        ? state.room!.fortressSlots
        : mode === "halloween"
          ? createFortressSlots()
          : [],
      active ? state.room!.zombies : [],
    );
    this.homesteadView.sync(
      active
        ? [
            ...state.room!.homesteadSlots,
            ...(state.room!.homesteadActivities?.furnitureSlots ?? []),
          ]
        : mode === "homestead"
          ? createHomesteadSlots()
          : [],
      active ? state.room!.homesteadCompletedAt : null,
    );
    this.explorationView.sync(state.room, active);
    this.postHomeView.sync(state.room, active);
    const players = active
      ? state.room!.players.filter((p) => p.connected)
      : this.demoPlayers();
    for (const [id, view] of this.players)
      if (!players.some((p) => p.id === id)) {
        view.root.destroy();
        this.players.delete(id);
      }
    for (const p of players) {
      let v = this.players.get(p.id);
      if (!v) {
        const sprite = this.add
          .image(0, 0, "player-0-0-down-0")
          .setOrigin(0.5, 1)
          .setScale(1.2);
        const name = this.add
          .text(0, -59, p.name, {
            fontFamily: "Trebuchet MS, sans-serif",
            fontSize: "10px",
            color: "#3b5142",
            backgroundColor: "#fff9e7",
            padding: { x: 5, y: 3 },
          })
          .setOrigin(0.5);
        const score = this.add
          .text(0, -41, "", {
            fontFamily: "Trebuchet MS, sans-serif",
            fontSize: "9px",
            color: "#fff5cf",
            backgroundColor: "#52744f",
            padding: { x: 4, y: 2 },
          })
          .setOrigin(0.5);
        const carried = this.add
          .image(24, -29, "home-foundation")
          .setVisible(false);
        const mount = this.add
          .image(0, 3, "horse-right-0")
          .setOrigin(0.5, 1)
          .setVisible(false);
        v = {
          root: this.add.container(p.x, p.y, [
            mount,
            sprite,
            name,
            score,
            carried,
          ]),
          sprite,
          name,
          score,
          carried,
          mount,
        };
        this.players.set(p.id, v);
      }
      v.name.setText(
        p.name + (p.id === state.credentials?.playerId ? " · kamu" : ""),
      );
      v.score
        .setText(`★ ${p.score}${p.hasBlock ? "  ▦ 1" : ""}`)
        .setVisible(active);
      v.carried.setVisible(active && !!p.carriedItem);
      if (p.carriedItem) {
        v.carried.setTexture(homeTexture(p.carriedItem.itemType));
        const source = v.carried.texture.getSourceImage();
        const ratio = 25 / Math.max(source.width, source.height);
        v.carried.setScale(ratio);
      }
      if (
        p.id === state.credentials?.playerId &&
        active &&
        this.cameraTarget !== v.root
      ) {
        this.cameraTarget = v.root;
        this.cameras.main.startFollow(v.root, true, 0.1, 0.1);
        this.cameras.main.setFollowOffset(0, 30);
      }
    }
    if (!active) {
      this.cameraTarget = undefined;
      this.cameras.main.stopFollow();
      this.cameras.main.centerOn(SPAWN.x, SPAWN.y - 45);
    }
    const items = active
      ? state.room!.items
      : this.demoItems().map((item, i) =>
          mode === "homestead"
            ? {
                ...item,
                x: SPAWN.x + [-300, 300, 80][i],
                y: SPAWN.y + [80, 40, 300][i],
                buildItem: buildItem(
                  (["wood_wall", "flower_bed", "cobble_path"] as const)[i],
                ),
              }
            : item,
        );
    for (const [id, v] of this.items)
      if (!items.some((i) => i.id === id)) {
        v.root.destroy();
        this.items.delete(id);
      }
    for (const item of items) {
      let v = this.items.get(item.id);
      if (!v) {
        const glow = this.add.rectangle(0, -7, 46, 36, 0xfff1b4, 0.22);
        const chest = this.add
          .image(
            0,
            0,
            item.buildItem ? `home-chest-${item.buildItem.category}` : "chest",
          )
          .setOrigin(0.5, 1)
          .setTint(
            item.buildItem
              ? 0xffffff
              : item.difficulty === "hard"
                ? 0xffe7a1
                : item.difficulty === "medium"
                  ? 0xbadbea
                  : 0xffffff,
          );
        const mark = this.add
          .text(0, -45, "!", {
            fontFamily: "Georgia,serif",
            fontSize: "24px",
            fontStyle: "bold",
            color: "#fff5be",
            stroke: "#8b7149",
            strokeThickness: 3,
          })
          .setOrigin(0.5);
        const cat = CATEGORIES[item.category];
        const label = this.add
          .text(
            0,
            9,
            item.buildItem ? item.buildItem.label : `${cat.icon} ${cat.label}`,
            {
              fontFamily: "Trebuchet MS,sans-serif",
              fontSize: "9px",
              color: "#455840",
              backgroundColor: "#fff5db",
              padding: { x: 4, y: 3 },
            },
          )
          .setOrigin(0.5);
        v = {
          root: this.add
            .container(item.x, item.y, [glow, chest, mark, label])
            .setDepth(item.y),
          mark,
          glow,
        };
        this.items.set(item.id, v);
        if (!this.reduceMotion)
          this.tweens.add({
            targets: glow,
            alpha: 0.45,
            scaleX: 1.15,
            scaleY: 1.15,
            duration: 1100,
            yoyo: true,
            repeat: -1,
          });
      }
      v.mark.setText(
        item.lockedBy ? "…" : (state.attempts[item.id] ?? 0) >= 3 ? "♡" : "!",
      );
      v.root.setAlpha(
        item.lockedBy && item.lockedBy !== state.credentials?.playerId
          ? 0.65
          : 1,
      );
    }
  }
  update(time: number, delta: number) {
    const state = store.get(),
      active = !!state.room && state.room.phase !== "lobby";
    const players = active
      ? state.room!.players.filter((p) => p.connected)
      : this.demoPlayers();
    const local = players.find((p) => p.id === state.credentials?.playerId);
    this.fortressView.update(
      active ? state.room!.zombies : [],
      local,
      delta,
      time,
    );
    this.homesteadView.update(local, time);
    this.explorationView.update(
      active ? state.room : null,
      local,
      delta,
      time,
      Date.now() + state.clockOffset,
    );
    this.postHomeView.update(active ? state.room : null, local, time, delta);
    const localFishing = (state.room?.fishing ?? []).some(
      (f) => f.playerId === state.credentials?.playerId,
    );
    this.cameras.main.setFollowOffset(
      0,
      (localFishing || state.room?.homesteadCompletedAt != null) &&
        this.scale.height < 500
        ? -30
        : 30,
    );
    const input = { dx: 0, dy: 0 };
    if (
      state.connected &&
      state.room?.phase === "playing" &&
      !state.question &&
      !state.outcome &&
      !(state.room.fishing ?? []).some(
        (f) => f.playerId === state.credentials?.playerId,
      ) &&
      !state.inputBlocked
    ) {
      input.dx =
        touchInput.dx +
        (this.keys.has("d") || this.keys.has("arrowright") ? 1 : 0) -
        (this.keys.has("a") || this.keys.has("arrowleft") ? 1 : 0);
      input.dy =
        touchInput.dy +
        (this.keys.has("s") || this.keys.has("arrowdown") ? 1 : 0) -
        (this.keys.has("w") || this.keys.has("arrowup") ? 1 : 0);
      input.dx = Phaser.Math.Clamp(input.dx, -1, 1);
      input.dy = Phaser.Math.Clamp(input.dy, -1, 1);
    }
    if (state.room && time - this.lastSent > 50) {
      socket.emit("player:move", input);
      this.lastSent = time;
    }
    for (const p of players) {
      const v = this.players.get(p.id);
      if (!v) continue;
      const factor = 1 - Math.exp(-delta / 35);
      v.root.x = Phaser.Math.Linear(v.root.x, p.x, factor);
      v.root.y = Phaser.Math.Linear(v.root.y, p.y, factor);
      v.root.setDepth(v.root.y);
      const color = Math.max(0, COLORS.indexOf(p.avatar.colorHex)),
        frame = p.isMoving ? (Math.floor(time / 140) % 2) + 1 : 0;
      v.sprite.setTexture(
        `player-${p.avatar.styleId}-${color}-${p.direction}-${frame}`,
      );
      const ride = state.room?.rides.find(
        (r) => r.id === p.rideId && r.riderId === p.id,
      );
      v.mount.setVisible(!!ride);
      const activity = state.room?.homesteadActivities?.actions.find(
        (a) => a.playerId === p.id,
      );
      v.sprite.setCrop();
      if (activity?.kind === "swim") v.sprite.setCrop(0, 0, 24, 23);
      if (activity?.phase === "sliding")
        v.sprite.setTexture(`player-raised-${p.avatar.styleId}-${color}`);
      if (activity?.kind === "seesaw")
        v.sprite.setTexture(`player-seated-${p.avatar.styleId}-${color}`);
      v.name.setY(ride ? -78 : -59);
      v.score.setY(ride ? -60 : -41);
      if (ride) {
        v.mount.setTexture(`${ride.kind}-${p.direction}-${frame}`);
        v.sprite.y =
          -17 +
          (p.isMoving && !this.reduceMotion ? Math.sin(time / 100) * 1.5 : 0);
      } else if (
        (this.catchingUntil.get(p.id) ?? 0) > time &&
        !this.reduceMotion
      )
        v.sprite.y = -Math.abs(Math.sin(time / 110)) * 7;
      else if (p.isMoving && !this.reduceMotion)
        v.sprite.y = Math.sin(time / 70) * 1.1;
      else v.sprite.y = 0;
      if (activity) {
        v.sprite.y =
          activity.kind === "swim"
            ? 15 + (this.reduceMotion ? 0 : Math.sin(time / 150) * 2)
            : -activity.lift;
        v.root.setDepth(
          activity.kind === "slide" || activity.kind === "seesaw" ? 2200 : p.y,
        );
        v.name.setY(v.sprite.y - 59);
        v.score.setY(v.sprite.y - 41);
      }
    }
    this.fishingView.update(
      active ? (state.room!.fishing ?? []) : [],
      players,
      new Map([...this.players].map(([id, view]) => [id, view.root])),
      Date.now() + state.clockOffset,
      time,
    );
    if (
      local?.isMoving &&
      time - this.lastStep > 340 &&
      !state.question &&
      !state.room?.homesteadActivities?.actions.some(
        (a) => a.playerId === local.id,
      )
    ) {
      const ride = state.room?.rides.find((r) => r.id === local.rideId);
      audio.sfx(
        ride?.kind === "horse"
          ? "hoof"
          : ride?.kind === "bike"
            ? "pedal"
            : "step",
      );
      this.lastStep = time;
    }
    for (const tree of this.environment.trees)
      tree.setAlpha(
        local &&
          Math.abs(local.x - tree.x) < 35 &&
          local.y < tree.y &&
          local.y > tree.y - 70
          ? 0.65
          : 1,
      );
    this.environment.ripples.forEach((r, i) => {
      r.alpha = 0.25 + Math.sin(time / 1500 + i) * 0.2;
    });
    for (const [i, b] of this.butterflies.entries()) {
      const night = this.mode === "halloween";
      b.sprite.setTexture(
        night ? (i % 4 === 0 ? "ghost" : "firefly") : "butterfly",
      );
      b.sprite
        .setTint(night ? 0xffffff : i % 2 ? 0xd2a4c4 : 0xffffff)
        .setAlpha(night && i % 4 === 0 ? 0.55 : 1);
      b.sprite.x = b.x + Math.sin(time / 2300 + b.phase) * 45;
      b.sprite.y = b.y + Math.sin(time / 1700 + b.phase) * 25;
      b.sprite.scaleX = night ? 0.65 : Math.sin(time / 75 + i) * 0.5;
      b.sprite.rotation = Math.sin(time / 1200 + b.phase) * 0.25;
    }
    for (const a of this.animals) {
      a.sprite.setVisible(this.mode !== "halloween");
      a.heart.setVisible(this.mode !== "halloween");
      if (this.mode === "halloween") continue;
      if (time > a.until) {
        if (a.state === "wander") {
          a.state = "pause";
          a.until = time + 1800 + Math.random() * 3000;
        } else {
          const x = a.x + (Math.random() - 0.5) * 110,
            y = a.y + (Math.random() - 0.5) * 110;
          if (
            this.mode === "homestead"
              ? state.room?.homesteadActivities
                ? activityWalkable(
                    x,
                    y,
                    state.room.homesteadSlots,
                    postHomeSlots(state.room.homesteadActivities),
                    14,
                  )
                : homesteadWalkable(x, y, state.room?.homesteadSlots ?? [], 14)
              : walkable(x, y, 14)
          ) {
            a.targetX = x;
            a.targetY = y;
            a.state = "wander";
          }
          a.until = time + 3000 + Math.random() * 2000;
        }
      }
      if (a.state === "wander") {
        const dist = Math.hypot(a.targetX - a.x, a.targetY - a.y);
        if (dist > 2) {
          const nx =
            a.x + ((a.targetX - a.x) / dist) * Math.min(delta, 100) * 0.022;
          const ny =
            a.y + ((a.targetY - a.y) / dist) * Math.min(delta, 100) * 0.022;
          if (
            this.mode === "homestead"
              ? state.room?.homesteadActivities
                ? activityWalkable(
                    nx,
                    ny,
                    state.room.homesteadSlots,
                    postHomeSlots(state.room.homesteadActivities),
                    10,
                  )
                : homesteadWalkable(
                    nx,
                    ny,
                    state.room?.homesteadSlots ?? [],
                    10,
                  )
              : walkable(nx, ny, 10)
          ) {
            a.x = nx;
            a.y = ny;
          } else {
            a.state = "pause";
            a.until = time + 1500;
          }
          a.sprite.setFlipX(a.targetX < a.x);
        } else a.state = "idle";
      }
      a.sprite.setPosition(a.x, a.y).setDepth(a.y);
      a.heart.setPosition(a.x, a.y - 36).setDepth(a.y + 1);
      const near = local && Math.hypot(local.x - a.x, local.y - a.y) < 65;
      if (near && time - a.lastEmote > 12000) {
        a.lastEmote = time;
        audio.sfx(a.type);
      }
      a.heart.setAlpha(time - a.lastEmote < 1800 ? 1 : 0);
    }
  }
  private celebrate(event: Celebration) {
    audio.sfx("correct");
    const label = this.add
      .text(event.x, event.y - 40, `+${event.points} ★`, {
        fontSize: "22px",
        fontFamily: "Georgia",
        fontStyle: "bold",
        color: "#fff0b4",
        stroke: "#6c7d40",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(4000);
    this.tweens.add({
      targets: label,
      y: event.y - 95,
      alpha: 0,
      duration: 1400,
      onComplete: () => label.destroy(),
    });
    if (!this.reduceMotion)
      for (let i = 0; i < 16; i++) {
        const p = this.add
          .rectangle(
            event.x,
            event.y - 16,
            4,
            4,
            [0xf3d17b, 0xfdf5c9, 0x9dbb78, 0xd78c8c][i % 4],
          )
          .setDepth(4000);
        this.tweens.add({
          targets: p,
          x: event.x + (Math.random() - 0.5) * 110,
          y: event.y - 70 + Math.random() * 80,
          alpha: 0,
          angle: Math.random() * 360,
          duration: 800 + Math.random() * 500,
          onComplete: () => p.destroy(),
        });
      }
  }
}
