import { randomUUID, randomInt } from "node:crypto";
import {
  INTERACTION_RADIUS,
  movePosition,
  reachableTiles,
  SPEED,
  SPAWN,
} from "../../shared/map.js";
import { fortressWalkable, inFortressArea } from "../../shared/fortress.js";
import type {
  AnswerResult,
  Input,
  MysteryItem,
  Player,
  Question,
  QuestionSession,
  RoomState,
  GameMode,
  MatchDuration,
  BuildItem,
} from "../../shared/types.js";
import { durationsForMode } from "../../shared/types.js";
import {
  homeTerrainWalkable,
  homesteadWalkable,
  inHomesteadArea,
} from "../../shared/homestead.js";
import { questions } from "./questions.js";
import { FishingSession } from "./FishingSession.js";
import { RuleError } from "./errors.js";
import { FortressSession } from "./FortressSession.js";
import { HomesteadSession } from "./HomesteadSession.js";
import { ExplorationSession } from "./ExplorationSession.js";
export { RuleError } from "./errors.js";

export const LOCK_MS = 120_000;
export interface StoredItem extends MysteryItem {
  questionId: string;
  wrongAttempts: Map<string, number>;
}
export class GameSession {
  mode: GameMode = "meadow";
  fortress: FortressSession;
  homestead: HomesteadSession;
  exploration: ExplorationSession;
  private homeSpawnPositions: { x: number; y: number }[] = [];
  private homeQuestionIds = new Set<string>();
  private blockedHomeSince = new Map<string, number>();
  private nextHomeRefill = 0;
  private homeSpawnCounter = 0;
  items = new Map<string, StoredItem>();
  inputs = new Map<string, Input & { received: number }>();
  phase: RoomState["phase"] = "lobby";
  startsAt: number | null = null;
  endsAt: number | null = null;
  matchId = "";
  collected = 0;
  totalItems = 24;
  fishing: FishingSession;
  constructor(
    public players: Map<string, Player>,
    public bank: Question[] = questions,
  ) {
    this.fishing = new FishingSession(players, bank);
    this.fortress = new FortressSession(players);
    this.homestead = new HomesteadSession(players);
    this.exploration = new ExplorationSession(
      players,
      () => this.homestead.slots,
    );
  }

  start(duration: MatchDuration, now = Date.now()) {
    if (!durationsForMode(this.mode).includes(duration))
      throw new RuleError("Pilih waktu yang sesuai dengan mode permainan.");
    this.matchId = randomUUID();
    this.phase = "countdown";
    this.collected = 0;
    this.startsAt = now + 3000;
    this.endsAt =
      duration === "untimed" ? null : this.startsAt + duration * 60_000;
    this.items.clear();
    this.inputs.clear();
    this.fishing.clear();
    this.fortress.clear();
    this.homestead.clear();
    this.exploration.clear();
    this.homeQuestionIds.clear();
    this.blockedHomeSince.clear();
    this.nextHomeRefill = 0;
    this.homeSpawnCounter = 0;
    this.totalItems = this.mode === "homestead" ? 45 : 24;
    if (this.mode === "halloween") this.fortress.start();
    if (this.mode === "homestead") this.homestead.start();
    for (const [i, player] of [...this.players.values()].entries()) {
      Object.assign(player, {
        score: 0,
        correct: 0,
        answered: 0,
        fishCaught: 0,
        hasBlock: false,
        carriedItem: null,
        rideId: null,
        deerHunted: 0,
        x: SPAWN.x + (i % 2) * 144 - 72,
        y: SPAWN.y + Math.floor(i / 2) * 112,
        direction: "down",
        isMoving: false,
      });
    }
    if (this.mode === "homestead") {
      this.homeSpawnPositions = reachableTiles(homeTerrainWalkable).filter(
        (p) => !inHomesteadArea(p.x, p.y, 48),
      );
      this.refillHomeChests(now);
      return;
    }
    // Shuffle reachable cells and questions independently; category/tier distribution stays balanced.
    const positions = reachableTiles().filter(
      (p) =>
        Math.hypot(p.x - SPAWN.x, p.y - SPAWN.y) > 65 &&
        (this.mode !== "halloween" || !inFortressArea(p.x, p.y, 32)),
    );
    for (let i = positions.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    const placed: { x: number; y: number }[] = [];
    const used = new Set<string>();
    const categories = ["math", "english", "akhlak", "agama"];
    const levels = ["easy", "medium", "hard"];
    for (let i = 0; i < this.totalItems; i++) {
      let pool = this.bank.filter(
        (q) =>
          q.category === categories[i % 4] &&
          q.difficulty === levels[Math.floor(i / 4) % 3] &&
          !used.has(q.id),
      );
      if (!pool.length) pool = this.bank.filter((q) => !used.has(q.id));
      if (!pool.length) pool = this.bank;
      const q = pool[randomInt(pool.length)];
      used.add(q.id);
      const pos = positions.find((p) =>
        placed.every((other) => Math.hypot(p.x - other.x, p.y - other.y) >= 95),
      );
      if (!pos) throw new Error("Tidak cukup lokasi untuk peti.");
      placed.push(pos);
      const id = randomUUID();
      this.items.set(id, {
        id,
        ...pos,
        category: q.category,
        difficulty: q.difficulty,
        points: q.points,
        questionId: q.id,
        lockedBy: null,
        lockExpiresAt: null,
        wrongAttempts: new Map(),
      });
    }
  }
  reset() {
    this.fishing.clear();
    this.fortress.clear();
    this.homestead.clear();
    this.exploration.clear();
    this.blockedHomeSince.clear();
    this.phase = "lobby";
    this.startsAt = null;
    this.endsAt = null;
    this.items.clear();
    this.inputs.clear();
    for (const p of this.players.values()) {
      p.ready = false;
      p.isMoving = false;
    }
  }
  input(playerId: string, input: Input, now = Date.now()) {
    if (
      !input ||
      !Number.isFinite(input.dx) ||
      !Number.isFinite(input.dy) ||
      Math.abs(input.dx) > 1 ||
      Math.abs(input.dy) > 1
    )
      return;
    this.inputs.set(playerId, { dx: input.dx, dy: input.dy, received: now });
  }
  tick(dt: number, now = Date.now()) {
    this.expireLocks(now);
    if (this.phase === "countdown" && now >= this.startsAt!)
      this.phase = "playing";
    if (this.phase !== "playing") return;
    if (this.mode === "homestead" && this.homestead.completedAt !== null) {
      this.endsAt = null;
    }
    if (
      (this.endsAt !== null && now >= this.endsAt) ||
      this.objectivesComplete()
    ) {
      this.end();
      return;
    }
    this.fishing.tick(now);
    for (const player of this.players.values()) {
      const input = this.inputs.get(player.id);
      const locked =
        this.fishing.has(player.id) ||
        [...this.items.values()].some((i) => i.lockedBy === player.id);
      if (!player.connected || locked || !input || now - input.received > 350) {
        player.isMoving = false;
        continue;
      }
      const { x, y } = player;
      if (this.mode === "halloween") {
        const length = Math.max(1, Math.hypot(input.dx, input.dy));
        const dx = (input.dx / length) * SPEED * Math.min(dt, 0.1);
        const dy = (input.dy / length) * SPEED * Math.min(dt, 0.1);
        if (fortressWalkable(player.x + dx, player.y, this.fortress.slots))
          player.x += dx;
        if (fortressWalkable(player.x, player.y + dy, this.fortress.slots))
          player.y += dy;
      } else
        movePosition(
          player,
          input.dx,
          input.dy,
          Math.min(dt, 0.1),
          this.mode === "homestead"
            ? (x, y) => homesteadWalkable(x, y, this.homestead.slots)
            : undefined,
          this.exploration.speedFor(player.id),
        );
      player.isMoving = Math.hypot(player.x - x, player.y - y) > 0.05;
      if (Math.abs(input.dx) > Math.abs(input.dy))
        player.direction = input.dx > 0 ? "right" : "left";
      else if (input.dy !== 0) player.direction = input.dy > 0 ? "down" : "up";
    }
    if (this.mode === "halloween") this.fortress.tick(dt, now);
    if (this.mode === "homestead") {
      this.homestead.tick(now);
      if (now >= this.nextHomeRefill && this.homestead.completedAt === null) {
        this.recycleBlockedHomeChests(now);
        this.refillHomeChests(now);
        this.nextHomeRefill = now + 500;
      }
      if (this.homestead.completedAt !== null) {
        this.endsAt = null;
        this.exploration.start(now);
        this.exploration.tick(dt, now);
      }
    }
    if (this.objectivesComplete()) this.end();
  }
  private objectivesComplete() {
    if (this.mode === "homestead") return false; // Completed homesteads stay open for free exploration.
    return (
      this.items.size === 0 &&
      (this.mode !== "halloween" || this.fortress.complete)
    );
  }
  placeHomeItem(playerId: string, slotId?: string, now = Date.now()) {
    this.assertPlaying(now);
    if (this.mode !== "homestead")
      throw new RuleError("Rumah impian ada di mode Dream House & Garden.");
    const slot = this.homestead.place(playerId, slotId, now);
    if (this.homestead.completedAt !== null) {
      this.endsAt = null;
      this.exploration.start(now);
    }
    return slot;
  }
  private assertExploring(playerId: string) {
    if (
      this.mode !== "homestead" ||
      this.phase !== "playing" ||
      this.homestead.completedAt === null ||
      !this.players.get(playerId)?.connected
    )
      throw new RuleError(
        "Selesaikan rumah dan kebun dahulu untuk membuka kuda, sepeda, dan rusa.",
      );
  }
  mountRide(playerId: string, rideId: string) {
    this.assertExploring(playerId);
    this.inputs.delete(playerId);
    return this.exploration.mount(playerId, rideId);
  }
  dismountRide(playerId: string) {
    this.assertExploring(playerId);
    this.inputs.delete(playerId);
    this.exploration.dismount(playerId);
  }
  shootDeer(playerId: string, deerId?: string, now = Date.now()) {
    this.assertExploring(playerId);
    return this.exploration.shoot(playerId, deerId, now);
  }
  private spawnHomeChest(reward: BuildItem, excludedQuestionId?: string) {
    let pool = this.bank.filter(
      (q) => !this.homeQuestionIds.has(q.id) && q.id !== excludedQuestionId,
    );
    if (!pool.length) {
      this.homeQuestionIds.clear();
      pool = this.bank.filter(
        (q) =>
          q.id !== excludedQuestionId &&
          ![...this.items.values()].some((i) => i.questionId === q.id),
      );
    }
    if (!pool.length)
      pool = this.bank.filter((q) => q.id !== excludedQuestionId);
    if (!pool.length) pool = this.bank;
    const categories = ["math", "english", "akhlak", "agama"],
      levels = ["easy", "medium", "hard"];
    const balanced = pool.filter(
      (q) =>
        q.category === categories[this.homeSpawnCounter % 4] &&
        q.difficulty === levels[Math.floor(this.homeSpawnCounter / 4) % 3],
    );
    const q = (balanced.length ? balanced : pool)[
      randomInt((balanced.length ? balanced : pool).length)
    ];
    const candidates = this.homeSpawnPositions.filter(
      (p) =>
        [...this.items.values()].every(
          (i) => Math.hypot(i.x - p.x, i.y - p.y) >= 95,
        ) &&
        [...this.players.values()].every(
          (player) =>
            !player.connected ||
            Math.hypot(player.x - p.x, player.y - p.y) >= 48,
        ),
    );
    if (!candidates.length) return;
    const pos = candidates[randomInt(candidates.length)],
      id = randomUUID();
    this.items.set(id, {
      id,
      ...pos,
      category: q.category,
      difficulty: q.difficulty,
      points: q.points,
      questionId: q.id,
      lockedBy: null,
      lockExpiresAt: null,
      wrongAttempts: new Map(),
      buildItem: reward,
    });
    this.homeQuestionIds.add(q.id);
    this.homeSpawnCounter++;
  }
  private refillHomeChests(_now: number) {
    if (this.homestead.completedAt !== null) return;
    while (this.items.size < 12) {
      const missing = this.homestead.pendingRewards(this.items.values());
      if (!missing.length) break;
      const category = (["house", "garden", "yard"] as const)[
        this.homeSpawnCounter % 3
      ];
      const pool = missing.filter((r) => r.category === category);
      const choices = pool.length ? pool : missing;
      const previous = this.items.size;
      this.spawnHomeChest(choices[randomInt(choices.length)]);
      if (this.items.size === previous) break;
    }
  }
  private recycleBlockedHomeChests(now: number) {
    const connected = [...this.players.values()].filter((p) => p.connected);
    for (const item of this.items.values()) {
      if (
        !item.lockedBy &&
        connected.length &&
        connected.every((p) => (item.wrongAttempts.get(p.id) ?? 0) >= 3)
      ) {
        if (!this.blockedHomeSince.has(item.id))
          this.blockedHomeSince.set(item.id, now);
        else if (now - this.blockedHomeSince.get(item.id)! >= 3000) {
          this.items.delete(item.id);
          this.blockedHomeSince.delete(item.id);
          if (item.buildItem)
            this.spawnHomeChest(item.buildItem, item.questionId);
        }
      } else this.blockedHomeSince.delete(item.id);
    }
  }
  placeBlock(playerId: string, slotId?: string, now = Date.now()) {
    this.assertPlaying(now);
    if (this.mode !== "halloween")
      throw new RuleError("Benteng ada di mode Halloween, ya.");
    const slot = this.fortress.place(playerId, slotId);
    if (this.objectivesComplete()) this.end();
    return slot;
  }
  end() {
    this.fishing.clear();
    this.exploration.clear();
    this.phase = "ended";
    this.inputs.clear();
    for (const p of this.players.values()) p.isMoving = false;
    for (const z of this.fortress.zombies) z.isMoving = false;
    for (const item of this.items.values()) {
      item.lockedBy = null;
      item.lockExpiresAt = null;
    }
  }
  expireLocks(now: number) {
    for (const item of this.items.values())
      if (item.lockExpiresAt && now >= item.lockExpiresAt) {
        item.lockedBy = null;
        item.lockExpiresAt = null;
      }
  }
  assertPlaying(now: number) {
    if (
      this.phase !== "playing" ||
      (this.endsAt !== null && now >= this.endsAt) ||
      (this.mode === "homestead" && this.homestead.completedAt !== null)
    )
      throw new RuleError("Petualangan belum dimulai atau sudah selesai.");
  }
  lock(playerId: string, itemId: string, now = Date.now()): QuestionSession {
    this.assertPlaying(now);
    if (this.fishing.has(playerId))
      throw new RuleError("Selesaikan atau batalkan pancingmu dahulu, ya.");
    this.expireLocks(now);
    const item = this.items.get(itemId),
      player = this.players.get(playerId);
    if (!item || !player?.connected)
      throw new RuleError("Peti sudah diambil. Yuk cari yang lain!");
    if (this.mode === "halloween" && player.hasBlock && !this.fortress.complete)
      throw new RuleError(
        "Bawa balokmu ke garis benteng dahulu, ya. Balok akan terpasang otomatis!",
      );
    if (this.mode === "homestead" && player.carriedItem)
      throw new RuleError(
        "Pasang bahan yang kamu bawa dahulu. Ikuti panah ke kotak yang bercahaya!",
      );
    if ((item.wrongAttempts.get(playerId) ?? 0) >= 3)
      throw new RuleError("Kamu sudah mencoba 3 kali. Yuk jelajahi peti lain!");
    if (Math.hypot(item.x - player.x, item.y - player.y) > INTERACTION_RADIUS)
      throw new RuleError("Dekati petinya dahulu, ya.");
    if (item.lockedBy && item.lockedBy !== playerId)
      throw new RuleError("Teman sedang menjawab. Cari peti lain dahulu, ya.");
    if (
      [...this.items.values()].some(
        (i) => i.lockedBy === playerId && i.id !== itemId,
      )
    )
      throw new RuleError("Selesaikan peti yang sedang dibuka dahulu.");
    if (item.lockedBy !== playerId) {
      item.lockedBy = playerId;
      item.lockExpiresAt = Math.min(now + LOCK_MS, this.endsAt ?? Infinity);
    }
    const { correctIndex: _, ...question } = this.bank.find(
      (q) => q.id === item.questionId,
    )!;
    return {
      id: itemId,
      source: "item",
      question,
      wrongAttempts: item.wrongAttempts.get(playerId) ?? 0,
      expiresAt: item.lockExpiresAt!,
    };
  }
  unlock(playerId: string, itemId?: string) {
    for (const item of this.items.values())
      if (item.lockedBy === playerId && (!itemId || item.id === itemId)) {
        item.lockedBy = null;
        item.lockExpiresAt = null;
      }
    this.inputs.delete(playerId);
  }
  castFishing(playerId: string, now = Date.now()) {
    this.assertPlaying(now);
    if (this.mode !== "meadow")
      throw new RuleError(
        "Memancing tersedia di Sunny Meadow. Yuk membangun di mode ini!",
      );
    if ([...this.items.values()].some((i) => i.lockedBy === playerId))
      throw new RuleError("Tutup pertanyaan petimu sebelum memancing, ya.");
    this.inputs.delete(playerId);
    return this.fishing.cast(playerId, this.endsAt!, now);
  }
  hookFishing(playerId: string, castId: string, now = Date.now()) {
    this.assertPlaying(now);
    return this.fishing.hook(playerId, castId, this.endsAt!, now);
  }
  answerFishing(
    playerId: string,
    castId: string,
    selectedIndex: number,
    now = Date.now(),
  ) {
    this.assertPlaying(now);
    return this.fishing.answer(playerId, castId, selectedIndex, now);
  }
  answer(
    playerId: string,
    itemId: string,
    selectedIndex: number,
    now = Date.now(),
  ): AnswerResult {
    this.assertPlaying(now);
    this.expireLocks(now);
    const item = this.items.get(itemId),
      player = this.players.get(playerId);
    if (!item || !player?.connected || item.lockedBy !== playerId)
      throw new RuleError("Peti sudah ditutup. Dekati dan buka lagi, ya.");
    if (
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex > 2
    )
      throw new RuleError("Pilih salah satu dari tiga jawaban.");
    const question = this.bank.find((q) => q.id === item.questionId)!;
    const correct = selectedIndex === question.correctIndex;
    if (
      correct &&
      this.mode === "homestead" &&
      (!item.buildItem ||
        player.carriedItem ||
        !this.homestead.canAward(item.buildItem))
    )
      throw new RuleError(
        "Bahan ini sudah cukup. Yuk cari peti lain yang masih dibutuhkan.",
      );
    player.answered++;
    const earnedBlock =
      correct && this.mode === "halloween" && !this.fortress.complete;
    let wrongAttempts = item.wrongAttempts.get(playerId) ?? 0;
    if (correct) {
      player.score += item.points;
      player.correct++;
      if (earnedBlock) player.hasBlock = true;
      if (this.mode === "homestead")
        player.carriedItem = { ...item.buildItem! };
      this.items.delete(item.id);
      this.blockedHomeSince.delete(item.id);
      this.collected++;
      if (this.objectivesComplete()) this.end();
    } else {
      wrongAttempts++;
      item.wrongAttempts.set(playerId, wrongAttempts);
    }
    // Every wrong answer releases the box; attempts persist independently for each player.
    this.unlock(playerId, itemId);
    return {
      correct,
      wrongAttempts,
      blocked: wrongAttempts >= 3,
      points: correct ? item.points : 0,
      earnedBlock,
      ...(correct && this.mode === "homestead"
        ? { earnedItem: item.buildItem }
        : {}),
    };
  }
  publicItems(): MysteryItem[] {
    return [...this.items.values()].map(
      ({ questionId: _, wrongAttempts: __, ...item }) => item,
    );
  }
  attemptsFor(playerId: string): Record<string, number> {
    return Object.fromEntries(
      [...this.items.values()]
        .map((i) => [i.id, i.wrongAttempts.get(playerId) ?? 0])
        .filter(([, n]) => Number(n) > 0),
    );
  }
}
