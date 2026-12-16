import { randomInt, randomUUID } from "node:crypto";
import { fishingSpotAt, walkable } from "../../shared/map.js";
import type {
  AnswerResult,
  FishKind,
  FishingState,
  Player,
  Question,
  QuestionSession,
  FishCelebration,
} from "../../shared/types.js";
import { RuleError } from "./errors.js";

export const CAST_MS = 650;
export const BITE_MIN_MS = 3000;
export const BITE_MAX_MS = 7000;
export const BITE_WINDOW_MS = 30_000;
interface StoredFishing extends FishingState {
  biteAt: number;
  questionId: string | null;
  fishKind: FishKind;
}

export class FishingSession {
  sessions = new Map<string, StoredFishing>();
  private seen = new Map<string, Set<string>>();
  constructor(
    private players: Map<string, Player>,
    private bank: Question[],
    private canStand = (x: number, y: number) => walkable(x, y),
  ) {}
  has(playerId: string) {
    return this.sessions.has(playerId);
  }
  cast(
    playerId: string,
    endsAt: number,
    now = Date.now(),
    freePlay = false,
  ): FishingState {
    const player = this.players.get(playerId);
    if (!player?.connected || !this.canStand(player.x, player.y))
      throw new RuleError("Berdiri di tepi kolam dahulu, ya.");
    const spot = fishingSpotAt(player.x, player.y);
    if (!spot) throw new RuleError("Dekati tepi kolam untuk memancing, ya.");
    if (this.has(playerId))
      throw new RuleError(
        "Pancingmu masih di air. Tunggu atau batalkan dahulu.",
      );
    const biteAt = now + CAST_MS + randomInt(BITE_MIN_MS, BITE_MAX_MS + 1);
    const session: StoredFishing = {
      id: randomUUID(),
      playerId,
      pondId: spot.pondId,
      x: spot.x,
      y: spot.y,
      phase: "casting",
      castAt: now,
      expiresAt: Math.min(biteAt + BITE_WINDOW_MS, endsAt),
      biteAt,
      questionId: null,
      fishKind: (["gold", "blue", "pink"] as const)[randomInt(3)],
      ...(freePlay ? { freePlay: true } : {}),
    };
    this.sessions.set(playerId, session);
    player.isMoving = false;
    const dx = spot.x - player.x,
      dy = spot.y - player.y;
    player.direction =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? "right"
          : "left"
        : dy > 0
          ? "down"
          : "up";
    return this.publicState(session);
  }
  tick(now = Date.now()) {
    for (const [playerId, session] of this.sessions) {
      if (now >= session.expiresAt || !this.players.get(playerId)?.connected) {
        this.cancel(playerId);
        continue;
      }
      if (session.phase === "casting" && now >= session.castAt + CAST_MS)
        session.phase = "waiting";
      if (session.phase === "waiting" && now >= session.biteAt)
        session.phase = "bite";
    }
  }
  private current(playerId: string, castId: string, now: number) {
    this.tick(now);
    const session = this.sessions.get(playerId);
    if (
      !session ||
      session.id !== castId ||
      !this.players.get(playerId)?.connected
    )
      throw new RuleError(
        "Pancing sudah ditutup atau ikan sudah pergi. Coba lempar lagi, ya.",
      );
    return session;
  }
  hook(
    playerId: string,
    castId: string,
    endsAt: number,
    now = Date.now(),
  ): QuestionSession {
    const session = this.current(playerId, castId, now);
    if (session.phase !== "bite" && session.phase !== "answering")
      throw new RuleError(
        "Belum ada ikan yang menggigit. Tunggu pelampung bergerak, ya.",
      );
    if (session.freePlay)
      throw new RuleError("Tarik pancing langsung untuk kegiatan bebas ini.");
    if (!session.questionId) {
      let seen = this.seen.get(playerId);
      if (!seen) {
        seen = new Set();
        this.seen.set(playerId, seen);
      }
      let pool = this.bank.filter((q) => !seen.has(q.id));
      if (!pool.length) {
        seen.clear();
        pool = this.bank;
      }
      session.questionId = pool[randomInt(pool.length)].id;
      seen.add(session.questionId);
      session.phase = "answering";
      session.expiresAt = Math.min(now + 120_000, endsAt);
    }
    const { correctIndex: _, ...question } = this.bank.find(
      (q) => q.id === session.questionId,
    )!;
    return {
      id: session.id,
      source: "fishing",
      question,
      wrongAttempts: 0,
      expiresAt: session.expiresAt,
    };
  }
  answer(
    playerId: string,
    castId: string,
    selectedIndex: number,
    now = Date.now(),
  ): AnswerResult {
    const session = this.current(playerId, castId, now),
      player = this.players.get(playerId)!;
    if (session.phase !== "answering" || !session.questionId)
      throw new RuleError("Tarik pancing dan buka pertanyaannya dahulu, ya.");
    if (
      !Number.isInteger(selectedIndex) ||
      selectedIndex < 0 ||
      selectedIndex > 2
    )
      throw new RuleError("Pilih salah satu dari tiga jawaban.");
    const question = this.bank.find((q) => q.id === session.questionId)!;
    const correct = question.correctIndex === selectedIndex;
    player.answered++;
    if (correct) {
      player.score += question.points;
      player.correct++;
      player.fishCaught++;
    }
    this.cancel(playerId);
    return {
      correct,
      wrongAttempts: correct ? 0 : 1,
      blocked: false,
      points: correct ? question.points : 0,
      ...(correct ? { fishKind: session.fishKind } : {}),
    };
  }
  cancel(playerId: string, castId?: string) {
    if (!castId || this.sessions.get(playerId)?.id === castId)
      this.sessions.delete(playerId);
  }
  reelFree(playerId: string, castId: string, now: number): FishCelebration {
    const session = this.current(playerId, castId, now),
      p = this.players.get(playerId)!;
    if (!session.freePlay || session.phase !== "bite")
      throw new RuleError("Tunggu pelampung bergerak sebelum menarik ikan.");
    p.fishCaught++;
    const result = {
      playerId,
      x: p.x,
      y: p.y,
      lureX: session.x,
      lureY: session.y,
      points: 0,
      fishKind: session.fishKind,
    };
    this.cancel(playerId);
    return result;
  }
  clear() {
    this.sessions.clear();
    this.seen.clear();
  }
  private publicState({
    biteAt: _,
    questionId: __,
    fishKind: ___,
    ...state
  }: StoredFishing): FishingState {
    return state;
  }
  publicStates() {
    return [...this.sessions.values()].map((session) =>
      this.publicState(session),
    );
  }
}
