import {
  BUILD_ITEMS,
  buildItem,
  createHomesteadSlots,
  distanceToHomeSlot,
  HOME_BONUS,
  HOME_PLACE_RADIUS,
  overlapsHomeSlot,
} from "../../shared/homestead.js";
import type {
  BuildItem,
  HomePlacement,
  HomesteadSlot,
  MysteryItem,
  Player,
} from "../../shared/types.js";
import { RuleError } from "./errors.js";

export class HomesteadSession {
  slots: HomesteadSlot[] = [];
  completedAt: number | null = null;
  private placements: HomePlacement[] = [];
  private justCompleted = false;
  constructor(private players: Map<string, Player>) {}
  clear() {
    this.slots = [];
    this.completedAt = null;
    this.placements = [];
    this.justCompleted = false;
    for (const p of this.players.values()) p.carriedItem = null;
  }
  start() {
    this.clear();
    this.slots = createHomesteadSlots();
  }
  pendingRewards(chests: Iterable<MysteryItem>): BuildItem[] {
    const reserved = new Map<string, number>();
    const reserve = (item: BuildItem | undefined | null) => {
      if (item)
        reserved.set(item.itemType, (reserved.get(item.itemType) ?? 0) + 1);
    };
    for (const p of this.players.values()) reserve(p.carriedItem);
    for (const chest of chests) reserve(chest.buildItem);
    const rewards: BuildItem[] = [];
    for (const slot of this.slots.filter((s) => !s.filled)) {
      const count = reserved.get(slot.itemType) ?? 0;
      if (count > 0) reserved.set(slot.itemType, count - 1);
      else rewards.push(buildItem(slot.itemType));
    }
    return rewards;
  }
  canAward(item: BuildItem) {
    const remaining = this.slots.filter(
      (s) => !s.filled && s.itemType === item.itemType,
    ).length;
    const carried = [...this.players.values()].filter(
      (p) => p.carriedItem?.itemType === item.itemType,
    ).length;
    return remaining > carried;
  }
  private nearby(player: Player, slotId?: string) {
    return this.slots
      .filter(
        (s) =>
          !s.filled &&
          s.itemType === player.carriedItem?.itemType &&
          (!slotId || s.id === slotId) &&
          distanceToHomeSlot(player.x, player.y, s) <= HOME_PLACE_RADIUS &&
          (!BUILD_ITEMS[s.itemType].solid ||
            ![...this.players.values()].some((p) =>
              overlapsHomeSlot(p.x, p.y, s),
            )),
      )
      .sort(
        (a, b) =>
          distanceToHomeSlot(player.x, player.y, a) -
          distanceToHomeSlot(player.x, player.y, b),
      )[0];
  }
  place(playerId: string, slotId?: string, now = Date.now()) {
    const p = this.players.get(playerId);
    if (!p?.connected || !p.carriedItem || this.completedAt !== null)
      throw new RuleError("Dapatkan bahan dari peti dahulu, ya.");
    const slot = this.nearby(p, slotId);
    if (!slot)
      throw new RuleError(
        "Ikuti panah ke kotak bercahaya yang cocok. Berdirilah di sampingnya, ya.",
      );
    const item = p.carriedItem;
    slot.filled = true;
    slot.placedBy = playerId;
    p.carriedItem = null;
    p.score += HOME_BONUS;
    this.placements.push({
      playerId,
      slotId: slot.id,
      item,
      x: slot.tileX * 32 + 16,
      y: slot.tileY * 32 + 16,
      points: HOME_BONUS,
    });
    if (this.slots.every((s) => s.filled)) {
      this.completedAt = now;
      this.justCompleted = true;
    }
    return slot;
  }
  tick(now: number) {
    if (this.completedAt !== null) return;
    for (const p of this.players.values())
      if (p.connected && p.carriedItem && this.nearby(p))
        this.place(p.id, undefined, now);
  }
  drainEvents() {
    const events = {
      placements: this.placements,
      completed: this.justCompleted,
    };
    this.placements = [];
    this.justCompleted = false;
    return events;
  }
}
