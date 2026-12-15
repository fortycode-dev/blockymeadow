import { useEffect, useState } from "react";
import type { RoomState } from "../../../shared/types";
import { socket, store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { FORTRESS_CENTER } from "../../../shared/fortress";

export function FortressHUD({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  const [celebrating, setCelebrating] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const complete = () => {
      setCelebrating(true);
      audio.sfx("fortress");
      clearTimeout(timer);
      timer = setTimeout(() => setCelebrating(false), 6000);
    };
    socket.on("fortress:completed", complete);
    return () => {
      socket.off("fortress:completed", complete);
      clearTimeout(timer);
    };
  }, []);
  useEffect(() => setCelebrating(false), [room.matchId]);
  const me = room.players.find((p) => p.id === playerId);
  const hidden =
    store.get().question || store.get().outcome || store.get().inputBlocked;
  const filled = room.fortressSlots.filter((s) => s.filled).length;
  const angle = me
    ? (Math.atan2(FORTRESS_CENTER.y - me.y, FORTRESS_CENTER.x - me.x) * 180) /
      Math.PI
    : 0;
  return (
    <>
      <div
        className={`fortress-status ${me?.hasBlock ? "carrying" : ""}`}
        role="status"
      >
        <span className="block-symbol" aria-hidden="true">
          ▦
        </span>
        <div>
          <strong>
            {room.fortressComplete
              ? "Benteng selesai!"
              : `Benteng bersama · ${filled}/${room.fortressSlots.length}`}
          </strong>
          <span>
            {room.fortressComplete
              ? "Masuk lewat gerbang bercahaya. Zombie di luar!"
              : me?.hasBlock
                ? "Bawa 1 balok ke garis kosong · otomatis +5 poin"
                : "Jawaban peti benar = 1 balok untuk benteng"}
          </span>
        </div>
      </div>
      {me?.hasBlock && !hidden && (
        <div className="fortress-carry-hint" role="status">
          <span
            className="carry-arrow"
            style={{ transform: `rotate(${angle}deg)` }}
            aria-hidden="true"
          >
            ➜
          </span>
          <div>
            <strong>Ayo, pasang balokmu!</strong>
            <span>Ikuti panah ke benteng. Dekati sisi garis kosong.</span>
          </div>
        </div>
      )}
      {celebrating && (
        <div className="fortress-complete-banner" role="status">
          <span>✦</span>
          <div>
            <strong>Benteng selesai! Hore!</strong>
            <small>Gerbang aman untuk kita, zombie tetap di luar.</small>
          </div>
          <span>✦</span>
        </div>
      )}
    </>
  );
}
