import { useEffect, useState } from "react";
import type { RoomState } from "../../../shared/types";
import {
  BOW_COOLDOWN_MS,
  BOW_RANGE,
  clearBowPath,
  RIDE_INFO,
  RIDE_RADIUS,
} from "../../../shared/exploration";
import { act, store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { Icon } from "./Icons";
import { HOME_CELEBRATION_MS, insideHouse } from "../../../shared/homestead";
import {
  ACTIVITY_RADIUS,
  POOL,
  SEESAW,
  SLIDE,
  activityWalkable,
  postHomeSlots,
} from "../../../shared/activities";
import { INTERACTION_RADIUS, fishingSpotAt } from "../../../shared/map";
import { homesteadWalkable } from "../../../shared/homestead";

export function ExplorationHUD({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  const [readyAt, setReadyAt] = useState(0),
    [now, setNow] = useState(Date.now());
  const state = store.get(),
    me = room.players.find((p) => p.id === playerId);
  const riding = room.rides.find(
    (r) => r.id === me?.rideId && r.riderId === playerId,
  );
  const activity = room.homesteadActivities?.actions.find(
    (a) => a.playerId === playerId,
  );
  const fishing = room.fishing.some((f) => f.playerId === playerId);
  const equipment =
    me && !riding && !me.carriedItem && !activity
      ? (
          [
            {
              kind: "swim",
              entry: POOL.entry,
              label: "Berenang",
              icon: "swim",
            },
            {
              kind: "slide",
              entry: SLIDE.entry,
              label: "Naik seluncuran",
              icon: "slide",
            },
            ...SEESAW.entries.map((entry) => ({
              kind: "seesaw",
              entry,
              label: "Naik jungkat-jungkit",
              icon: "seesaw",
            })),
          ] as const
        )
          .filter(
            (v) =>
              Math.hypot(v.entry.x - me.x, v.entry.y - me.y) <= ACTIVITY_RADIUS,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.entry.x - me.x, a.entry.y - me.y) -
              Math.hypot(b.entry.x - me.x, b.entry.y - me.y),
          )[0]
      : undefined;
  const nearby = me
    ? room.rides
        .filter((r) => Math.hypot(r.x - me.x, r.y - me.y) <= RIDE_RADIUS)
        .sort(
          (a, b) =>
            Number(!!a.riderId) - Number(!!b.riderId) ||
            Math.hypot(a.x - me.x, a.y - me.y) -
              Math.hypot(b.x - me.x, b.y - me.y),
        )[0]
    : undefined;
  const target = me
    ? room.deer
        .filter(
          (d) =>
            d.state !== "hunted" &&
            Math.hypot(d.x - me.x, d.y - me.y) <= BOW_RANGE &&
            clearBowPath(me, d, room.homesteadSlots, (x, y, r) =>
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
            Math.hypot(a.x - me.x, a.y - me.y) -
            Math.hypot(b.x - me.x, b.y - me.y),
        )[0]
    : undefined;
  const enabled =
    room.phase === "playing" &&
    room.homesteadCompletedAt !== null &&
    !state.question &&
    !state.outcome &&
    !state.inputBlocked &&
    now + state.clockOffset >= room.homesteadCompletedAt! + HOME_CELEBRATION_MS;
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (riding) audio.sfx(riding.kind === "horse" ? "horse" : "bell");
  }, [riding?.id]);
  async function ride() {
    if (state.pending) return;
    if (activity) {
      await act("activity:leave");
      return;
    }
    if (equipment) {
      await act("activity:enter", { kind: equipment.kind });
      return;
    }
    if (riding) await act("ride:dismount");
    else if (nearby && !nearby.riderId)
      await act("ride:mount", { rideId: nearby.id });
  }
  async function shoot() {
    if (
      !target ||
      state.pending ||
      now < readyAt ||
      activity ||
      fishing ||
      me?.carriedItem
    )
      return;
    const result = await act("deer:shoot", { deerId: target.id });
    if (result) {
      audio.sfx("bow");
      setReadyAt(Date.now() + BOW_COOLDOWN_MS);
    }
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !enabled ||
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        void ride();
      }
      if (e.key === " ") {
        if (e.target instanceof HTMLButtonElement) return;
        if (
          me &&
          room.items.some(
            (i) => Math.hypot(i.x - me.x, i.y - me.y) <= INTERACTION_RADIUS,
          )
        )
          return;
        e.preventDefault();
        void shoot();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [
    enabled,
    riding,
    nearby,
    target,
    state.pending,
    readyAt,
    now,
    activity,
    equipment,
    fishing,
    me,
  ]);
  if (!enabled || !me || fishing || me.carriedItem) return null;
  if (!activity && !riding && insideHouse(me.x, me.y)) return null;
  if (
    !activity &&
    !riding &&
    (fishingSpotAt(me.x, me.y) ||
      room.items.some(
        (i) => Math.hypot(i.x - me.x, i.y - me.y) <= INTERACTION_RADIUS,
      ))
  )
    return null;
  if (activity)
    return (
      <div
        className="exploration-panel activity-panel"
        role="region"
        aria-label="Kegiatan taman bermain"
      >
        <div className="explore-heading">
          <strong>
            {activity.kind === "swim"
              ? "Asyik, berenang!"
              : activity.kind === "slide"
                ? activity.phase === "climbing"
                  ? "Naik tangga…"
                  : "Hore, meluncur! Angkat tangan!"
                : activity.phase === "waiting"
                  ? "Tunggu satu teman lagi"
                  : "Naik turun bersama!"}
          </strong>
        </div>
        <p>
          {activity.kind === "swim"
            ? "Gerakkan joystick atau tombol panah di dalam kolam."
            : activity.kind === "slide"
              ? "Karakter naik dan meluncur otomatis. Tunggu sampai turun."
              : activity.phase === "waiting"
                ? "Jungkat-jungkit mulai saat dua pemain duduk."
                : "Jungkat-jungkit bergerak bersama. Teman turun? Kita tunggu lagi."}
        </p>
        <button
          className="button secondary"
          aria-label={
            activity.kind === "swim" ? "Keluar kolam" : "Turun dari permainan"
          }
          disabled={state.pending}
          onClick={() => void act("activity:leave")}
        >
          {activity.kind === "swim" ? "Keluar kolam" : "Turun dari permainan"}
          <kbd>E</kbd>
        </button>
      </div>
    );
  return (
    <div
      className="exploration-panel"
      role="region"
      aria-label="Petualangan setelah rumah selesai"
    >
      <div className="explore-heading">
        <strong>
          {riding
            ? `Berkeliling dengan ${RIDE_INFO[riding.kind].label.toLowerCase()}`
            : "Yuk, lanjut bertualang!"}
        </strong>
        <span>🏹 {me.deerHunted} rusa</span>
      </div>
      <p>
        {riding
          ? "Pakai WASD, panah, atau joystick seperti biasa."
          : nearby
            ? `${RIDE_INFO[nearby.kind].label} ada di dekatmu. Ayo berkeliling!`
            : equipment
              ? "Dekati permainan dan pilih tombol untuk mulai."
              : "Kolam di utara, taman bermain dan kandang di timur, kendaraan di selatan."}
      </p>
      <div className="explore-actions">
        {equipment && (
          <button
            className="button secondary"
            aria-label={equipment.label}
            disabled={state.pending}
            onClick={() => void act("activity:enter", { kind: equipment.kind })}
          >
            <Icon name={equipment.icon} />
            {equipment.label}
            <kbd>E</kbd>
          </button>
        )}
        {!equipment && (riding || nearby) && (
          <button
            className="button secondary"
            disabled={state.pending || (!riding && !!nearby?.riderId)}
            onClick={() => void ride()}
          >
            <Icon name={riding?.kind ?? nearby!.kind} />
            {riding
              ? "Turun"
              : nearby?.riderId
                ? "Dipakai teman"
                : nearby?.kind === "horse"
                  ? "Naik kuda"
                  : "Naik sepeda"}
            <kbd>E</kbd>
          </button>
        )}
        <button
          className="button primary"
          disabled={!target || state.pending || now < readyAt}
          onClick={() => void shoot()}
        >
          <Icon name="bow" />
          {now < readyAt ? "Siapkan busur…" : "Panah rusa"}
          <kbd>Spasi</kbd>
        </button>
      </div>
      <small>
        {target
          ? "Rusa dalam bidikan! Panah otomatis mengarah ke rusa terdekat."
          : "Dekati rusa di tempat lapang agar bisa membidik."}
      </small>
    </div>
  );
}
