import { useCallback, useEffect, useState } from "react";
import {
  CATEGORIES,
  DIFFICULTIES,
  type AnswerResult,
  type QuestionSession,
} from "../../../shared/types";
import { act, closeQuestion, store } from "../network/store";
import { audio } from "../game/audio/AudioManager";
import { Modal } from "./Modal";
import { Icon } from "./Icons";

export function QuestionModal({ session }: { session: QuestionSession }) {
  const [busy, setBusy] = useState(false),
    [selected, setSelected] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(120),
    [speechNote, setSpeechNote] = useState("");
  const q = session.question,
    category = CATEGORIES[q.category];
  const fishing = session.source === "fishing";
  const close = useCallback(() => {
    if (!busy) {
      audio.stopSpeech();
      void closeQuestion();
    }
  }, [busy]);
  useEffect(() => {
    audio.duck("question", true);
    audio.sfx("open");
    const timer = setInterval(
      () =>
        setRemaining(
          Math.max(
            0,
            Math.ceil(
              (session.expiresAt - Date.now() - store.get().clockOffset) / 1000,
            ),
          ),
        ),
      1000,
    );
    return () => {
      clearInterval(timer);
      audio.stopSpeech();
      audio.duck("question", false);
    };
  }, [session.id, session.expiresAt]);
  async function answer(index: number) {
    if (busy) return;
    setBusy(true);
    setSelected(index);
    audio.stopSpeech();
    const result = await act<AnswerResult>(
      fishing ? "fishing:answer" : "item:answer",
      {
        ...(fishing ? { castId: session.id } : { itemId: session.id }),
        selectedIndex: index,
      },
    );
    if (result) {
      store.set({
        question: null,
        outcome: { ...result, id: session.id, source: session.source },
        ...(!fishing
          ? {
              attempts: {
                ...store.get().attempts,
                [session.id]: result.wrongAttempts,
              },
            }
          : {}),
      });
      if (!result.correct) audio.sfx("wrong");
    } else setSelected(null);
    setBusy(false);
  }
  function speak() {
    setSpeechNote("");
    const text = `${q.question}. ${q.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`).join(". ")}`;
    if (
      !audio.speak(text, q.ttsLang, () =>
        setSpeechNote("Suara belum tersedia. Minta orang tua membacakan, ya."),
      )
    )
      setSpeechNote(
        audio.settings.muted
          ? "Nyalakan suara untuk mendengarkan."
          : "Suara belum tersedia di perangkat ini. Minta orang tua membacakan, ya.",
      );
  }
  return (
    <Modal
      title={fishing ? "Pertanyaan memancing" : "Pertanyaan peti"}
      onClose={close}
      className="question-modal"
    >
      {fishing && (
        <div className="fishing-question-note">
          🎣 Ikan menggigit! Jawab untuk menariknya.
        </div>
      )}
      <div className="question-top">
        <span className="category-tag" style={{ color: category.color }}>
          {category.icon} {category.label}
        </span>
        <span className="points-tag">★ {q.points} poin</span>
      </div>
      <div className="question-visual" aria-hidden="true">
        {q.visual ?? category.icon}
      </div>
      <div className="question-level">
        {DIFFICULTIES[q.difficulty].label} <span>•</span> Yuk, pikirkan bersama!
      </div>
      <h2 lang={q.ttsLang.slice(0, 2)}>{q.question}</h2>
      <button className="listen-button" onClick={speak} disabled={busy}>
        <Icon name="sound" />
        Dengarkan soal & pilihan
      </button>
      {speechNote && (
        <p className="muted" role="status">
          {speechNote}
        </p>
      )}
      <div className="answer-options">
        {q.options.map((option, index) => (
          <button
            key={index}
            className={`answer-option ${selected === index ? "chosen" : ""}`}
            disabled={busy}
            onClick={() => void answer(index)}
          >
            <span>{String.fromCharCode(65 + index)}</span>
            <strong lang={q.ttsLang.slice(0, 2)}>{option}</strong>
            <Icon name="arrow" size={18} />
          </button>
        ))}
      </div>
      {!fishing && (
        <div className="attempts">
          <span aria-label={`${3 - session.wrongAttempts} kesempatan tersisa`}>
            {[0, 1, 2].map((i) => (
              <span className={i < session.wrongAttempts ? "used" : ""} key={i}>
                ♥
              </span>
            ))}
          </span>
          <span>{3 - session.wrongAttempts} kesempatan untuk peti ini</span>
        </div>
      )}
      {fishing && (
        <p className="fishing-question-hint">
          Jawaban benar menarik ikan. Belum tepat? Boleh lempar lagi!
        </p>
      )}
      {remaining < 30 && (
        <p className="muted" role="status">
          {fishing ? "Pancing" : "Peti"} akan ditutup dalam {remaining} detik.
          Kamu bisa mencoba lagi nanti.
        </p>
      )}
      <p className="question-parent">
        Boleh minta bantuan orang tua. Belajar itu bersama. ♡
      </p>
    </Modal>
  );
}
