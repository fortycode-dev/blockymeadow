import bundle from "./gadis-manifest.json";
import { GADIS_VOICE } from "../../../../shared/speech";

interface Clip {
  text: string;
  file: string;
  bytes: number;
  sha256: string;
}
interface SpeechBundle {
  voice: string;
  clips: Record<string, Clip>;
}
export interface SpeechState {
  key: string | null;
  status: "idle" | "loading" | "speaking";
  engine: "gadis" | "browser" | null;
}

/** One narration at a time; all audio is same-origin bundled MP3 or local browser TTS. */
export class SpeechPlayer {
  private media: HTMLAudioElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private generation = 0;
  private listeners = new Set<() => void>();
  private state: SpeechState = { key: null, status: "idle", engine: null };
  private voiceListener: (() => void) | null = null;
  constructor(
    private duck: (active: boolean) => void,
    private clips: SpeechBundle = bundle,
    private baseUrl = import.meta.env?.BASE_URL ?? "/",
  ) {}
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  getSnapshot = () => this.state;
  private set(patch: SpeechState) {
    this.state = patch;
    this.listeners.forEach((fn) => fn());
  }
  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
  private clearMedia() {
    if (!this.media) return;
    this.media.onplaying = null;
    this.media.onended = null;
    this.media.onerror = null;
    this.media.onwaiting = null;
    this.media.pause();
    this.media.removeAttribute("src");
    this.media.load();
    this.media = null;
  }
  stop() {
    this.generation++;
    this.clearTimer();
    this.clearMedia();
    if ("speechSynthesis" in window) {
      if (this.voiceListener)
        speechSynthesis.removeEventListener(
          "voiceschanged",
          this.voiceListener,
        );
      speechSynthesis.cancel();
    }
    this.voiceListener = null;
    this.duck(false);
    this.set({ key: null, status: "idle", engine: null });
  }
  play(key: string, text: string, lang: string, onError?: () => void) {
    this.stop();
    const generation = this.generation;
    const current = () => generation === this.generation;
    const finish = () => {
      if (current()) this.stop();
    };
    const fail = () => {
      if (current()) {
        this.stop();
        onError?.();
      }
    };
    let fallbackStarted = false;
    const browserFallback = () => {
      if (!current() || fallbackStarted) return;
      fallbackStarted = true;
      this.clearTimer();
      this.clearMedia();
      if (
        !("speechSynthesis" in window) ||
        !("SpeechSynthesisUtterance" in window)
      ) {
        fail();
        return;
      }
      this.set({ key, status: "loading", engine: "browser" });
      const speak = () => {
        if (!current()) return;
        if (this.voiceListener)
          speechSynthesis.removeEventListener(
            "voiceschanged",
            this.voiceListener,
          );
        this.voiceListener = null;
        this.clearTimer();
        const voices = speechSynthesis.getVoices();
        const matching = voices.filter((v) =>
          v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()),
        );
        if (voices.length && !matching.length) {
          fail();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.85;
        utterance.pitch = 1;
        utterance.voice =
          matching.find((v) => /gadis/i.test(v.name)) ?? matching[0] ?? null;
        utterance.onstart = () => {
          if (current()) {
            this.clearTimer();
            this.set({ key, status: "speaking", engine: "browser" });
          }
        };
        utterance.onend = finish;
        utterance.onerror = fail;
        this.timer = setTimeout(fail, 12000);
        try {
          speechSynthesis.speak(utterance);
        } catch {
          fail();
        }
      };
      if (speechSynthesis.getVoices().length) speak();
      else {
        this.voiceListener = speak;
        speechSynthesis.addEventListener("voiceschanged", speak);
        this.timer = setTimeout(speak, 1000);
      }
    };
    this.duck(true);
    const clip = this.clips.clips[key];
    if (this.clips.voice !== GADIS_VOICE || !clip || clip.text !== text) {
      browserFallback();
      return this.state.key === key;
    }
    const media = new Audio(`${this.baseUrl}${clip.file}`);
    this.media = media;
    media.preload = "auto";
    this.set({ key, status: "loading", engine: "gadis" });
    media.onplaying = () => {
      if (current() && !fallbackStarted) {
        this.clearTimer();
        this.set({ key, status: "speaking", engine: "gadis" });
      }
    };
    media.onended = finish;
    media.onerror = browserFallback;
    media.onwaiting = () => {
      if (current() && !fallbackStarted) {
        this.clearTimer();
        this.timer = setTimeout(browserFallback, 12000);
      }
    };
    this.timer = setTimeout(browserFallback, 12000);
    void media.play().catch(browserFallback);
    return true;
  }
}
