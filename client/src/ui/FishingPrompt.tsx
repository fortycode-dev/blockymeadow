import { useEffect } from "react";
import type { RoomState } from "../../../shared/types";
import { fishingSpotAt } from "../../../shared/map";
import { act, hookFish, store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { Icon } from "./Icons";

export function FishingPrompt({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  const state = store.get(),
    player = room.players.find((p) => p.id === playerId);
  const fishing = (room.fishing ?? []).find((f) => f.playerId === playerId);
  const spot = player ? fishingSpotAt(player.x, player.y) : null;
  useEffect(() => {
    if (fishing?.id) audio.sfx("cast");
  }, [fishing?.id]);
  useEffect(() => {
    if (fishing?.phase === "bite") audio.sfx("bite");
  }, [fishing?.phase]);
  if (
    room.phase !== "playing" ||
    state.question ||
    state.outcome ||
    state.inputBlocked ||
    player?.rideId ||
    player?.carriedItem ||
    room.homesteadActivities?.actions.some((a) => a.playerId === playerId) ||
    (!spot && !fishing)
  )
    return null;
  const bite = fishing?.phase === "bite" || fishing?.phase === "answering";
  const freePlay = room.mode === "homestead";
  return (
    <div
      className={`item-prompt fishing-prompt ${bite ? "has-bite" : ""}`}
      role="region"
      aria-label="Memancing di kolam"
    >
      <div className="prompt-icon fishing-icon">
        <Icon name="fish" size={30} />
      </div>
      <div className="prompt-details">
        <span className="eyebrow">
          {fishing
            ? bite
              ? "ADA IKAN YANG MENGGIGIT!"
              : "SABAR, IKAN SEDANG MENDEKAT"
            : "PETUALANGAN DI TEPI AIR"}
        </span>
        <strong>
          {fishing
            ? bite
              ? "Pelampungmu bergerak!"
              : fishing.phase === "casting"
                ? "Lempar umpannya…"
                : "Tunggu ikan menggigit…"
            : "Yuk, memancing!"}
        </strong>
        <span>
          {fishing
            ? bite
              ? freePlay
                ? "Tarik sekarang untuk menangkap ikan!"
                : "Jawab pertanyaan untuk mendapatkan ikan."
              : "Perhatikan pelampung di air."
            : freePlay
              ? "Lempar umpan · Tunggu gigitan · Tangkap ikan"
              : "Lempar umpan · Jawab soal · Tangkap ikan"}
        </span>
        <small className="fishing-tally">
          🐟 {player?.fishCaught ?? 0} ikan ditangkap
        </small>
      </div>
      <div className="prompt-buttons">
        <button
          className="button primary"
          disabled={state.pending || (!!fishing && !bite)}
          onClick={() =>
            fishing
              ? freePlay
                ? void act("fishing:reel", { castId: fishing.id })
                : void hookFish(fishing.id)
              : void act("fishing:cast")
          }
        >
          {fishing ? (bite ? "Tarik pancing!" : "Menunggu ikan…") : "Mancing"}
          <Icon name={bite ? "arrow" : "fish"} size={18} />
        </button>
        {fishing && (
          <button
            className="text-button"
            disabled={state.pending}
            onClick={() => void act("fishing:cancel", { castId: fishing.id })}
          >
            Batal memancing
          </button>
        )}
      </div>
    </div>
  );
}
