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
import { HOME_CELEBRATION_MS } from "../../../shared/homestead";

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
            clearBowPath(me, d, room.homesteadSlots),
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
    if (riding) await act("ride:dismount");
    else if (nearby && !nearby.riderId)
      await act("ride:mount", { rideId: nearby.id });
  }
  async function shoot() {
    if (!target || state.pending || now < readyAt) return;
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
        e.preventDefault();
        void shoot();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [enabled, riding, nearby, target, state.pending, readyAt, now]);
  if (!enabled || !me) return null;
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
            : "Kuda dan sepeda di selatan halaman. Cari rusa di padang rumput."}
      </p>
      <div className="explore-actions">
        {(riding || nearby) && (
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
