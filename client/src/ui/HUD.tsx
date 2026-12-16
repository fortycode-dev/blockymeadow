import { useEffect, useRef, useState } from "react";
import {
  CATEGORIES,
  DIFFICULTIES,
  type MysteryItem,
  type RoomState,
} from "../../../shared/types";
import { INTERACTION_RADIUS, PONDS, TREES, WORLD } from "../../../shared/map";
import { openItem, store } from "../network/store";
import { touchInput } from "../game/scenes/MeadowScene";
import { audio } from "../game/audio/AudioManager";
import { AvatarView, Icon } from "./Icons";
import { CameraControls } from "./CameraControls";
import { FishingPrompt } from "./FishingPrompt";
import { FortressHUD } from "./FortressHUD";
import { HomesteadHUD } from "./HomesteadHUD";
import { ExplorationHUD } from "./ExplorationHUD";
import {
  BUILD_CATEGORIES,
  clearedHomeTree,
  slotSize,
} from "../../../shared/homestead";
import {
  POOL,
  BARNS,
  SLIDE,
  SEESAW,
  clearedPostHomeTree,
} from "../../../shared/activities";

export function MiniMap({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  return (
    <div
      className="minimap"
      aria-label="Peta kecil: emas adalah peti, putih adalah kamu, biru kendaraan, cokelat rusa"
    >
      <svg viewBox={`0 0 ${WORLD} ${WORLD}`} aria-hidden="true">
        <rect
          x="0"
          y="0"
          width={WORLD}
          height={WORLD}
          rx="40"
          fill={room.mode === "halloween" ? "#414861" : "#a2bd7d"}
        />
        <path d="M784 60v1416M60 784h1416" stroke="#e1cc9f" strokeWidth="64" />
        {PONDS.map((p, i) => (
          <rect
            key={i}
            x={p.x * 32}
            y={p.y * 32}
            width={p.w * 32}
            height={p.h * 32}
            fill="#7bb6b8"
            rx="32"
          />
        ))}
        {TREES.filter(
          ([x, y]) =>
            room.mode !== "homestead" ||
            !(room.homesteadActivities
              ? clearedPostHomeTree(x, y)
              : clearedHomeTree(x, y)),
        ).map(([x, y], i) => (
          <rect
            key={i}
            x={x * 32 - 12}
            y={y * 32 - 12}
            width="65"
            height="65"
            fill="#73965c"
          />
        ))}
        {room.items.map((item) => (
          <circle
            key={item.id}
            cx={item.x}
            cy={item.y}
            r="23"
            fill={item.lockedBy ? "#78927b" : "#ffe4a0"}
            stroke="#967849"
            strokeWidth="8"
          />
        ))}
        {room.homesteadActivities && (
          <>
            <rect
              x={POOL.x}
              y={POOL.y}
              width={POOL.width}
              height={POOL.height}
              fill="#80c5d0"
            />
            {Object.values(BARNS).map((b) => (
              <rect
                key={b.itemType}
                x={b.x}
                y={b.y}
                width={b.width}
                height={b.height}
                fill="#bb8261"
              />
            ))}
            <circle cx={SLIDE.x + 60} cy={SLIDE.y + 50} r="30" fill="#efcf75" />
            <circle cx={SEESAW.x} cy={SEESAW.y} r="30" fill="#efcf75" />
            {room.homesteadActivities.furnitureSlots
              .filter((s) => s.filled)
              .map((s) => (
                <rect
                  key={s.id}
                  x={s.tileX * 32}
                  y={s.tileY * 32}
                  width={slotSize(s).width * 32}
                  height={slotSize(s).height * 32}
                  fill="#759eae"
                />
              ))}
          </>
        )}
        {room.fortressSlots.map((slot) => (
          <rect
            key={slot.id}
            x={slot.tileX * 32}
            y={slot.tileY * 32}
            width="32"
            height="32"
            fill={slot.gate ? "#9ae4cc" : slot.filled ? "#eee0ff" : "#ac92d4"}
            opacity={slot.filled ? 1 : 0.5}
          />
        ))}
        {room.zombies.map((z) => (
          <circle
            key={z.id}
            cx={z.x}
            cy={z.y}
            r="24"
            fill="#b4ce8e"
            stroke="#3e3d58"
            strokeWidth="7"
          />
        ))}
        {room.homesteadSlots.map((slot) => (
          <rect
            key={slot.id}
            x={slot.tileX * 32}
            y={slot.tileY * 32}
            width={slotSize(slot).width * 32}
            height={slotSize(slot).height * 32}
            fill={BUILD_CATEGORIES[slot.category].color}
            opacity={slot.filled ? 1 : 0.25}
          />
        ))}
        {room.rides.map((ride) => (
          <circle
            key={ride.id}
            cx={ride.x}
            cy={ride.y}
            r="29"
            fill="#8ebbc0"
            stroke="#526e70"
            strokeWidth="8"
          />
        ))}
        {room.deer
          .filter((d) => d.state !== "hunted")
          .map((deer) => (
            <circle
              key={deer.id}
              cx={deer.x}
              cy={deer.y}
              r="26"
              fill="#cfaa75"
              stroke="#907449"
              strokeWidth="7"
            />
          ))}
        {room.players
          .filter((p) => p.connected)
          .map((p) => (
            <circle
              key={p.id}
              cx={p.x}
              cy={p.y}
              r={p.id === playerId ? 38 : 29}
              fill={p.id === playerId ? "#fffdf2" : p.avatar.colorHex}
              stroke="#486b49"
              strokeWidth="10"
            />
          ))}
      </svg>
      <span>
        {room.mode === "homestead"
          ? "HOUSE & GARDEN"
          : room.mode === "halloween"
            ? "HALLOWEEN NIGHT"
            : "THE MEADOW"}
      </span>
    </div>
  );
}
function Joystick() {
  const ref = useRef<HTMLDivElement>(null),
    [stick, setStick] = useState({ x: 0, y: 0 });
  function move(event: React.PointerEvent<HTMLDivElement>) {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = ref.current!.getBoundingClientRect();
    let x = event.clientX - rect.left - rect.width / 2,
      y = event.clientY - rect.top - rect.height / 2;
    const dist = Math.hypot(x, y),
      max = 34;
    if (dist > max) {
      x = (x / dist) * max;
      y = (y / dist) * max;
    }
    setStick({ x, y });
    touchInput.dx = x / max;
    touchInput.dy = y / max;
  }
  function release() {
    setStick({ x: 0, y: 0 });
    touchInput.dx = 0;
    touchInput.dy = 0;
  }
  useEffect(() => release, []);
  return (
    <div
      className="joystick"
      ref={ref}
      role="group"
      aria-label="Joystick sentuh untuk bergerak"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <div className="joystick-directions">＋</div>
      <div
        className="joystick-stick"
        style={{ transform: `translate(${stick.x}px,${stick.y}px)` }}
      />
    </div>
  );
}
export function HUD({ room, playerId }: { room: RoomState; playerId: string }) {
  const [now, setNow] = useState(Date.now()),
    [dismissed, setDismissed] = useState(""),
    [expanded, setExpanded] = useState(false);
  const state = store.get(),
    me = room.players.find((p) => p.id === playerId);
  const fishing = (room.fishing ?? []).find((f) => f.playerId === playerId);
  const carrying =
    (room.mode === "halloween" && !!me?.hasBlock && !room.fortressComplete) ||
    !!me?.carriedItem;
  useEffect(() => {
    const timer = setInterval(
      () => setNow(Date.now() + store.get().clockOffset),
      200,
    );
    return () => clearInterval(timer);
  }, []);
  const nearest =
    me &&
    room.phase === "playing" &&
    !state.question &&
    !state.outcome &&
    !state.inputBlocked &&
    !me?.rideId &&
    !room.homesteadActivities?.actions.some((a) => a.playerId === playerId) &&
    (room.homesteadCompletedAt === null || !!room.homesteadActivities)
      ? room.items
          .filter(
            (i) => Math.hypot(i.x - me.x, i.y - me.y) <= INTERACTION_RADIUS,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - me.x, a.y - me.y) -
              Math.hypot(b.x - me.x, b.y - me.y),
          )[0]
      : undefined;
  const nearestId = nearest?.id;
  useEffect(() => {
    if (nearestId) audio.sfx("prompt");
    else setDismissed("");
  }, [nearestId]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        (event.key === " " || event.key === "Enter") &&
        nearest &&
        nearest.id !== dismissed &&
        !state.question &&
        !state.outcome &&
        !state.inputBlocked &&
        !fishing &&
        !(event.target instanceof HTMLInputElement) &&
        !(event.target instanceof HTMLButtonElement)
      ) {
        event.preventDefault();
        if (
          !state.pending &&
          !carrying &&
          !nearest.lockedBy &&
          (state.attempts[nearest.id] ?? 0) < 3
        )
          void openItem(nearest.id);
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [
    nearest,
    dismissed,
    state.question,
    state.outcome,
    state.inputBlocked,
    fishing,
    state.pending,
    state.attempts,
    carrying,
  ]);
  const seconds = Math.max(0, Math.ceil(((room.endsAt ?? now) - now) / 1000));
  const countdown = Math.max(
    1,
    Math.ceil(((room.startsAt ?? now) - now) / 1000),
  );
  const rank = [...room.players].sort((a, b) => b.score - a.score);
  return (
    <>
      <div className="game-hud-top">
        {room.mode !== "homestead" && (
          <div className="quest-progress">
            <span className="eyebrow">PETUALANGAN BELAJAR</span>
            <strong>
              {room.mode === "halloween"
                ? "Malam kecil, benteng hebat."
                : "Temukan rasa ingin tahumu."}
            </strong>
            <span className="collected">
              <span className="tiny-chest">▣</span> {room.collected} /{" "}
              {room.totalItems} peti ditemukan
            </span>
            <div className="progress-track">
              <span
                style={{
                  width: `${(room.collected / room.totalItems) * 100}%`,
                }}
              />
            </div>
          </div>
        )}
        <div
          className={`match-timer ${room.endsAt !== null && seconds < 30 ? "ending" : ""}`}
        >
          <Icon name="clock" />
          <span>
            {room.endsAt === null ? (
              "∞"
            ) : (
              <>
                {String(Math.floor(seconds / 60)).padStart(2, "0")}
                <span className="timer-colon">:</span>
                {String(seconds % 60).padStart(2, "0")}
              </>
            )}
          </span>
          <small>
            {room.homesteadCompletedAt !== null
              ? "JELAJAH BEBAS"
              : room.endsAt === null
                ? "SAMPAI SELESAI"
                : "WAKTU TERSISA"}
          </small>
        </div>
      </div>
      {room.mode === "halloween" && (
        <FortressHUD key={room.matchId} room={room} playerId={playerId} />
      )}
      {room.mode === "homestead" && (
        <HomesteadHUD key={room.matchId} room={room} playerId={playerId} />
      )}
      <div className={`live-scores ${expanded ? "expanded" : ""}`}>
        <button
          className="score-title"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
        >
          <Icon name="trophy" size={16} />
          <span>Teman petualang</span>
          <span className="score-count">
            {room.players.filter((p) => p.connected).length}/4
          </span>
        </button>
        <div className="score-list">
          {rank.map((p) => (
            <div
              key={p.id}
              className={`live-player ${p.id === playerId ? "is-you" : ""}`}
            >
              <AvatarView avatar={p.avatar} size={34} />
              <span>
                {p.name}
                {p.fishCaught > 0 && <small>🐟 {p.fishCaught} ikan</small>}
                {p.hasBlock && <small>▦ Membawa 1 balok</small>}
                {p.carriedItem && (
                  <small>
                    {BUILD_CATEGORIES[p.carriedItem.category].icon}{" "}
                    {p.carriedItem.label}
                  </small>
                )}
                {p.deerHunted > 0 && <small>🏹 {p.deerHunted} rusa</small>}
                {p.id === playerId && <small>kamu</small>}
                {!p.connected && <small>menyambung…</small>}
              </span>
              <strong>
                {p.score}
                <small>★</small>
              </strong>
            </div>
          ))}
        </div>
      </div>
      <div className={`interaction-stack ${fishing ? "is-fishing" : ""}`}>
        {!carrying && !fishing && nearest && nearest.id !== dismissed && (
          <ItemPrompt
            item={nearest}
            attempts={state.attempts[nearest.id] ?? 0}
            busy={state.pending}
            onDismiss={() => setDismissed(nearest.id)}
          />
        )}
        {(room.mode === "meadow" || !!room.homesteadActivities) && (
          <FishingPrompt room={room} playerId={playerId} />
        )}
      </div>
      {room.mode === "homestead" && room.homesteadCompletedAt !== null && (
        <ExplorationHUD room={room} playerId={playerId} />
      )}
      <div className="movement-hint">
        <kbd>W</kbd>
        <span>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>
        </span>
        <span className="move-copy">
          Jalan-jalan
          <br />
          <small>atau tombol panah</small>
        </span>
      </div>
      <Joystick />
      <CameraControls />
      <MiniMap room={room} playerId={playerId} />
      <div className="meadow-location">
        <span className="status-dot" />{" "}
        {room.mode === "homestead"
          ? "Dream House & Garden"
          : room.mode === "halloween"
            ? "Halloween Night · Benteng bersama"
            : "The Blocky Meadow"}
      </div>
      {room.phase === "countdown" && (
        <div className="countdown-overlay" role="status">
          <span>Siap menjelajah?</span>
          <strong key={countdown}>{countdown}</strong>
          <p>
            {room.mode === "homestead"
              ? "Jawab soal. Ikuti kotak emas. Bangun impian bersama!"
              : room.mode === "halloween"
                ? "Jawab soal. Bawa satu balok. Bangun bersama!"
                : "Temukan peti. Belajar bersama. Bersenang-senang!"}
          </p>
        </div>
      )}
    </>
  );
}
function ItemPrompt({
  item,
  attempts,
  busy,
  onDismiss,
}: {
  item: MysteryItem;
  attempts: number;
  busy: boolean;
  onDismiss: () => void;
}) {
  const category = CATEGORIES[item.category],
    level = DIFFICULTIES[item.difficulty],
    blocked = attempts >= 3;
  return (
    <div className="item-prompt" aria-label="Informasi peti" role="region">
      <div
        className="prompt-icon"
        style={{ background: category.color + "26", color: category.color }}
      >
        {category.icon}
      </div>
      <div className="prompt-details">
        <span className="eyebrow">
          {item.buildItem
            ? `PETI ${BUILD_CATEGORIES[item.buildItem.category].label.toUpperCase()}`
            : "ADA PENGETAHUAN DI SINI!"}
        </span>
        <strong>{item.buildItem?.label ?? category.label}</strong>
        <span>
          {item.buildItem && `${category.label} · `}
          {level.label} <b>·</b>{" "}
          <span className="gold-text">★ {item.points} poin</span>
          {attempts > 0 && ` · ${3 - attempts} kesempatan`}
        </span>
        {item.lockedBy && <small>Teman sedang menjawab…</small>}
        {blocked && (
          <small>Sudah 3 kali mencoba. Teman masih boleh menjawab.</small>
        )}
      </div>
      <div className="prompt-buttons">
        <button
          className="button primary"
          disabled={busy || !!item.lockedBy || blocked}
          onClick={() => void openItem(item.id)}
        >
          {blocked
            ? "Cari peti lain"
            : item.lockedBy
              ? "Sedang dibuka"
              : "Ambil barang"}
          <Icon name="arrow" size={18} />
        </button>
        <button className="text-button" onClick={onDismiss}>
          Cari yang lain
        </button>
      </div>
    </div>
  );
}
