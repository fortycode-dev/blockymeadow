import { useEffect, useState, useSyncExternalStore } from "react";
import { NARRATION, type NarrationKey } from "../../../shared/speech";
import { audio } from "../game/audio/AudioManager";
import { Icon } from "./Icons";

interface Props {
  speechKey: string;
  text: string;
  lang?: string;
  label: string;
  disabled?: boolean;
}
export function SpeechButton({
  speechKey,
  text,
  lang = "id-ID",
  label,
  disabled = false,
}: Props) {
  const speech = useSyncExternalStore(
    audio.speech.subscribe,
    audio.speech.getSnapshot,
  );
  const [note, setNote] = useState("");
  const active = speech.key === speechKey && speech.status !== "idle";
  useEffect(() => {
    setNote("");
    return () => {
      if (audio.speech.getSnapshot().key === speechKey) audio.stopSpeech();
    };
  }, [speechKey, text]);
  function toggle() {
    setNote("");
    if (active) {
      audio.stopSpeech();
      return;
    }
    const started = audio.speak(
      text,
      lang,
      () => setNote("Suara belum tersedia. Minta orang tua membacakan, ya."),
      speechKey,
    );
    if (!started)
      setNote(
        audio.settings.muted
          ? "Nyalakan suara untuk mendengarkan."
          : "Suara belum tersedia. Minta orang tua membacakan, ya.",
      );
  }
  return (
    <div className="speech-control">
      <button
        className="listen-button"
        onClick={toggle}
        disabled={disabled}
        aria-pressed={active}
      >
        <Icon name={active ? "stop" : "sound"} />
        {active
          ? speech.status === "loading"
            ? "Menyiapkan suara… · Hentikan"
            : "Hentikan pembacaan"
          : label}
      </button>
      <small className="speech-disclosure">
        {active && speech.engine === "browser"
          ? "Memakai suara perangkat sebagai cadangan."
          : "Suara sintetis AI · Gadis"}
      </small>
      {note && (
        <p className="muted speech-note" role="status">
          {note}
        </p>
      )}
    </div>
  );
}

export function NarrationButton({
  narration,
  label = "Dengarkan petunjuk",
}: {
  narration: NarrationKey;
  label?: string;
}) {
  return (
    <SpeechButton
      speechKey={`narration:${narration}`}
      text={NARRATION[narration]}
      label={label}
    />
  );
}
