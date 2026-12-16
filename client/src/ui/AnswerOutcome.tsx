import { useEffect, useState } from "react";
import { FISH_NAMES } from "../../../shared/types";
import { act, openItem, store } from "../network/store";
import { Modal } from "./Modal";
import { FishView, Icon } from "./Icons";
import { NarrationButton } from "./SpeechButton";

export function AnswerOutcome() {
  const result = store.get().outcome!;
  const fishing = result.source === "fishing";
  const [visible, setVisible] = useState(!(fishing && result.correct));
  useEffect(() => {
    const timer = setTimeout(
      () => setVisible(true),
      fishing && result.correct ? 1100 : 0,
    );
    return () => clearTimeout(timer);
  }, [result.id]);
  if (!visible) return null;
  return (
    <Modal title="Hasil jawaban" className="outcome-modal">
      <div className="outcome-visual">
        {fishing ? (
          result.correct ? (
            <FishView kind={result.fishKind!} />
          ) : (
            "🌊"
          )
        ) : result.correct ? (
          "🌟"
        ) : (
          "🌱"
        )}
      </div>
      <div className="eyebrow">
        {fishing
          ? "PETUALANGAN DI TEPI KOLAM"
          : result.correct
            ? "PENGETAHUAN BARU DITEMUKAN"
            : "SETIAP PERCOBAAN MEMBUATMU TUMBUH"}
      </div>
      <h2>
        {fishing
          ? result.correct
            ? "Hore, dapat ikan!"
            : "Ikannya berenang lagi!"
          : result.correct
            ? "Kamu hebat!"
            : result.blocked
              ? "Yuk, jelajahi peti lain!"
              : "Belum tepat. Tidak apa-apa!"}
      </h2>
      <p className="muted">
        {fishing
          ? result.correct
            ? `Kamu menangkap ${FISH_NAMES[result.fishKind!]} dan mendapatkan ${result.points} poin. Hebat!`
            : "Belum tepat. Ikannya kembali ke kolam. Kamu boleh lempar lagi dan belajar bersama orang tua!"
          : result.correct
            ? result.earnedItem
              ? `Kamu mendapat ${result.points} poin dan ${result.earnedItem.label}! Ikuti panah ke kotak emas yang cocok. Dekati sisinya untuk memasang dan mendapat 10 poin lagi.`
              : result.earnedBlock
                ? `Kamu mendapatkan ${result.points} poin dan 1 balok! Ikuti panah ke benteng. Dekati sisi garis kosong untuk memasangnya otomatis, lalu buka peti lain.`
                : `Kamu mendapatkan ${result.points} poin. Ada peti lain menunggumu!`
            : result.blocked
              ? "Kamu sudah mencoba 3 kali di peti ini. Temanmu masih boleh menjawabnya."
              : `Masih ada ${3 - result.wrongAttempts} kesempatan di peti ini. Boleh diskusikan dengan orang tua, ya.`}
      </p>
      <NarrationButton
        label="Dengarkan hasil jawaban"
        narration={
          fishing
            ? result.correct
              ? "fish-caught"
              : "fish-escaped"
            : result.correct
              ? result.earnedItem
                ? result.earnedItem.category === "furniture"
                  ? "earned-furniture"
                  : "earned-material"
                : result.earnedBlock
                  ? "earned-block"
                  : "correct"
              : result.blocked
                ? "blocked"
                : "incorrect"
        }
      />
      {fishing && (
        <button
          className="button primary full"
          onClick={() => {
            store.set({ outcome: null });
            void act("fishing:cast");
          }}
        >
          Mancing lagi
          <Icon name="fish" />
        </button>
      )}
      {!fishing && !result.correct && !result.blocked && (
        <button
          className="button primary full"
          onClick={() => {
            store.set({ outcome: null });
            void openItem(result.id);
          }}
        >
          Coba lagi
          <Icon name="arrow" />
        </button>
      )}
      <button
        className={`button ${fishing || (!result.correct && !result.blocked) ? "secondary" : "primary"} full`}
        onClick={() => store.set({ outcome: null })}
      >
        {result.earnedItem
          ? result.earnedItem.category === "furniture"
            ? "Bawa perabot ke rumah"
            : "Bawa bahan ke rumah"
          : result.earnedBlock
            ? "Bawa balok ke benteng"
            : "Lanjut menjelajah"}
        <Icon name="leaf" />
      </button>
    </Modal>
  );
}
