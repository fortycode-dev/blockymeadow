import { useEffect, useState } from "react";
import {
  BUILD_CATEGORIES,
  HOME_CELEBRATION_MS,
  HOUSE_ROOMS,
  distanceToHomeSlot,
  slotCenter,
} from "../../../shared/homestead";
import type { BuildCategory, RoomState } from "../../../shared/types";
import { audio } from "../game/audio/AudioManager";
import { store } from "../network/store";
import { BARNS } from "../../../shared/activities";

export function HomesteadHUD({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  const complete = room.homesteadCompletedAt !== null;
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    const completedAt = room.homesteadCompletedAt;
    const remaining =
      completedAt === null
        ? 0
        : completedAt +
          HOME_CELEBRATION_MS -
          (Date.now() + store.get().clockOffset);
    setCelebrating(remaining > 0);
    if (remaining <= 0) return;
    audio.sfx("homestead");
    const timer = setTimeout(() => setCelebrating(false), remaining);
    return () => clearTimeout(timer);
  }, [room.homesteadCompletedAt]);
  const me = room.players.find((p) => p.id === playerId),
    carried = me?.carriedItem;
  const filled = room.homesteadSlots.filter((s) => s.filled).length,
    total = room.homesteadSlots.length;
  const target =
    carried && me
      ? [
          ...room.homesteadSlots,
          ...(room.homesteadActivities?.barnSlots ?? []),
          ...(room.homesteadActivities?.furnitureSlots ?? []),
        ]
          .filter((s) => !s.filled && s.itemType === carried.itemType)
          .sort(
            (a, b) =>
              distanceToHomeSlot(me.x, me.y, a) -
              distanceToHomeSlot(me.x, me.y, b),
          )[0]
      : undefined;
  const center = target ? slotCenter(target) : undefined,
    angle =
      center && me
        ? (Math.atan2(center.y - me.y, center.x - me.x) * 180) / Math.PI
        : 0;
  const targetRoom = HOUSE_ROOMS.find((r) => r.id === target?.roomId);
  const state = store.get(),
    hidden = state.question || state.outcome || state.inputBlocked;
  return (
    <>
      <div
        className="homestead-progress"
        role="status"
        aria-label={`Rumah impian ${filled} dari ${total} bagian`}
      >
        <div className="home-progress-title">
          <span>⌂</span>
          <div>
            <span className="eyebrow">RUMAH IMPIAN BERSAMA</span>
            <strong>
              {complete
                ? "Rumah kita selesai!"
                : `Sedikit demi sedikit, jadi indah.`}
            </strong>
          </div>
          <b>
            {filled}
            <small>/{total}</small>
          </b>
        </div>
        <div className="progress-track">
          <span style={{ width: `${total ? (filled / total) * 100 : 0}%` }} />
        </div>
        <div className="home-category-counts">
          {complete && room.homesteadActivities ? (
            <>
              {Object.values(BARNS).map((b) => {
                const slots = room.homesteadActivities!.barnSlots.filter(
                  (s) => s.itemType === b.itemType,
                );
                return (
                  <span key={b.itemType}>
                    {b.label}{" "}
                    <b>
                      {slots.filter((s) => s.filled).length}/{slots.length}
                    </b>
                  </span>
                );
              })}
              <span>
                Perabot{" "}
                <b>
                  {
                    room.homesteadActivities.furnitureSlots.filter(
                      (s) => s.filled,
                    ).length
                  }
                  /{room.homesteadActivities.furnitureSlots.length}
                </b>
              </span>
            </>
          ) : (
            (["house", "garden", "yard"] as BuildCategory[]).map((category) => {
              const info = BUILD_CATEGORIES[category],
                slots = room.homesteadSlots.filter(
                  (s) => s.category === category,
                );
              return (
                <span key={category} style={{ color: info.color }}>
                  <i>{info.icon}</i>
                  {info.label}{" "}
                  <b>
                    {slots.filter((s) => s.filled).length}/{slots.length}
                  </b>
                </span>
              );
            })
          )}
        </div>
      </div>
      {carried && !hidden && (
        <div className="fortress-carry-hint home-carry-hint" role="status">
          <span
            className="carry-arrow"
            aria-hidden="true"
            style={{ transform: `rotate(${angle}deg)` }}
          >
            ➜
          </span>
          <div>
            <span className="eyebrow">
              {carried.category === "furniture"
                ? "BAWA 1 PERABOT KE DALAM RUMAH"
                : "BAWA 1 BAHAN KE KOTAK EMAS"}
            </span>
            <strong>{carried.label}</strong>
            <span>
              {targetRoom
                ? `${targetRoom.label} · `
                : "Dekati kotak yang cocok · "}
              Otomatis terpasang · +10 poin
            </span>
          </div>
          <span
            className="home-carry-category"
            style={{ color: BUILD_CATEGORIES[carried.category].color }}
          >
            {BUILD_CATEGORIES[carried.category].icon}
          </span>
        </div>
      )}
      {celebrating && (
        <div className="home-completion-overlay" role="status">
          <div className="confetti" aria-hidden="true">
            {Array.from({ length: 42 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${i * 2.4}%`,
                  animationDelay: `${(i % 9) * 0.15}s`,
                  background: ["#e3bf72", "#a1bc80", "#dba0ac", "#93b9bf"][
                    i % 4
                  ],
                }}
              />
            ))}
          </div>
          <div className="home-completion-banner">
            <span>✦</span>
            <div>
              <span className="eyebrow">
                {total} BAGIAN · SATU IMPIAN BERSAMA
              </span>
              <strong>Rumah impian kita jadi!</strong>
              <p>
                Perabot, kolam renang, taman bermain, dan kandang baru terbuka.
                Yuk bertualang! ♡
              </p>
            </div>
            <span>✦</span>
          </div>
        </div>
      )}
    </>
  );
}
