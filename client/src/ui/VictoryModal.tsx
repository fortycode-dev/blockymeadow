import { useEffect } from "react";
import type { RoomState } from "../../../shared/types";
import { act, leaveRoom, store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { Modal } from "./Modal";
import { AvatarView, Icon } from "./Icons";
import { NarrationButton } from "./SpeechButton";
export function VictoryModal({
  room,
  playerId,
}: {
  room: RoomState;
  playerId: string;
}) {
  const players = [...room.players].sort((a, b) => b.score - a.score);
  const best = players[0]?.score ?? 0,
    leaders = players.filter((p) => p.score === best),
    host = room.hostId === playerId;
  useEffect(() => {
    audio.sfx("victory");
    audio.stopSpeech();
  }, []);
  return (
    <Modal title="Hasil petualangan" className="victory-modal">
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 32 }, (_, i) => (
          <i
            key={i}
            style={{
              left: `${i * 3.2}%`,
              animationDelay: `${(i % 7) * 0.17}s`,
              background: ["#d8ae54", "#91ad72", "#d5939d", "#8aacc5"][i % 4],
            }}
          />
        ))}
      </div>
      <div className="victory-icon">
        <Icon name="trophy" size={44} />
      </div>
      <div className="eyebrow">SETIAP PENEMUAN ITU BERARTI</div>
      <h2>
        {room.mode === "homestead"
          ? "Para pembangun hebat!"
          : "Hebat, petualang!"}
      </h2>
      {room.mode === "homestead" && (
        <div className="eyebrow">MASTER BUILDER LEADERBOARD</div>
      )}
      <p className="muted">
        {best === 0
          ? "Kamu sudah berani menjelajah. Yuk, coba lagi bersama!"
          : leaders.length > 1
            ? `${leaders.map((p) => p.name).join(" & ")} berbagi juara!`
            : `${leaders[0].name} mengumpulkan poin terbanyak!`}
      </p>
      <NarrationButton
        narration="victory"
        label="Dengarkan pesan petualangan"
      />
      <div className="podium">
        {players.map((p, i) => {
          const rank =
            players.findIndex((other) => other.score === p.score) + 1;
          return (
            <div
              className={`podium-row ${p.score === best ? "winner" : ""}`}
              key={p.id}
            >
              <span className="rank">{rank === 1 ? "★" : rank}</span>
              <AvatarView avatar={p.avatar} size={58} />
              <span className="podium-name">
                <strong>
                  {p.name}
                  {p.id === playerId ? " (kamu)" : ""}
                </strong>
                <small>
                  {p.correct} jawaban benar ·{" "}
                  {p.answered ? Math.round((p.correct / p.answered) * 100) : 0}%
                  ketepatan
                </small>
                {p.fishCaught > 0 && (
                  <small>🐟 {p.fishCaught} ikan ditangkap</small>
                )}
              </span>
              <strong className="podium-score">
                {p.score}
                <small>poin</small>
              </strong>
            </div>
          );
        })}
      </div>
      <p className="victory-note">
        {room.mode === "homestead"
          ? `Rumah impian bersama: ${room.homesteadSlots.filter((s) => s.filled).length}/${room.homesteadSlots.length} bagian. ${room.homesteadCompletedAt !== null ? "Terima kasih sudah membangun bersama! ♡" : "Setiap bagian adalah hasil belajar. Yuk lanjut di petualangan baru! ♡"}`
          : room.mode === "halloween"
            ? `Benteng bersama: ${room.fortressSlots.filter((s) => s.filled).length}/${room.fortressSlots.length} balok. ${room.fortressComplete ? "Selesai dibangun! ♡" : "Setiap balok adalah hasil belajar. ♡"}`
            : "Pengetahuan baru adalah hadiah untuk semua. ♡"}
      </p>
      {host ? (
        <button
          className="button primary full"
          disabled={store.get().pending}
          onClick={() => {
            store.set({ outcome: null });
            void act("game:again");
          }}
        >
          Main lagi
          <Icon name="arrow" />
        </button>
      ) : (
        <p className="waiting-message">Tunggu tuan rumah untuk bermain lagi.</p>
      )}
      <button
        className="button secondary full"
        onClick={() => void leaveRoom()}
      >
        <Icon name="home" />
        Kembali ke beranda
      </button>
    </Modal>
  );
}
