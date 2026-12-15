type Theme = "lobby" | "meadow" | "halloween" | "homestead";
class AudioManager {
  private context: AudioContext | null = null;
  private music: GainNode | null = null;
  private effects: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private theme: Theme = "lobby";
  private ducks = new Set<string>();
  private speechId = 0;
  settings = { muted: false, bgm: true, sfx: true };
  constructor() {
    try {
      this.settings = {
        ...this.settings,
        ...JSON.parse(localStorage.getItem("meadow-audio") ?? "{}"),
      };
    } catch {
      /* Defaults. */
    }
    document.addEventListener(
      "pointerdown",
      () => {
        void this.resume();
      },
      { passive: true },
    );
    document.addEventListener("keydown", () => {
      void this.resume();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        void this.context?.suspend();
        this.stopSpeech();
      } else void this.resume();
    });
  }
  async resume() {
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.music = this.context.createGain();
        this.effects = this.context.createGain();
        this.music.connect(this.context.destination);
        this.effects.connect(this.context.destination);
        this.apply();
        this.timer = setInterval(() => this.playStep(), 340);
      }
      if (this.context.state === "suspended" && !document.hidden)
        await this.context.resume();
    } catch {
      /* Audio unavailable: the game remains usable. */
    }
  }
  private apply() {
    if (!this.context || !this.music || !this.effects) return;
    const now = this.context.currentTime;
    this.music.gain.setTargetAtTime(
      this.settings.muted || !this.settings.bgm
        ? 0
        : this.ducks.size
          ? 0.025
          : 0.1,
      now,
      0.15,
    );
    this.effects.gain.setTargetAtTime(
      this.settings.muted || !this.settings.sfx ? 0 : 0.23,
      now,
      0.02,
    );
  }
  toggle(key: keyof typeof this.settings) {
    this.settings[key] = !this.settings[key];
    localStorage.setItem("meadow-audio", JSON.stringify(this.settings));
    if (this.settings.muted) this.stopSpeech();
    this.apply();
  }
  setTheme(theme: Theme) {
    if (theme !== this.theme) {
      this.theme = theme;
      this.step = 0;
    }
  }
  duck(key: string, active: boolean) {
    if (active) this.ducks.add(key);
    else this.ducks.delete(key);
    this.apply();
  }
  private note(
    frequency: number,
    duration: number,
    delay = 0,
    gain = 0.5,
    type: OscillatorType = "sine",
    bus = this.effects,
  ) {
    const ctx = this.context;
    if (!ctx || ctx.state !== "running" || !bus) return;
    const osc = ctx.createOscillator(),
      envelope = ctx.createGain(),
      start = ctx.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(gain, start + 0.008);
    envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(envelope);
    envelope.connect(bus);
    osc.start(start);
    osc.stop(start + duration + 0.01);
    osc.onended = () => {
      osc.disconnect();
      envelope.disconnect();
    };
  }
  private playStep() {
    const lobby = [
      523, 0, 659, 784, 0, 659, 587, 0, 523, 659, 0, 880, 784, 0, 659, 0,
    ];
    const meadow = [
      523, 0, 0, 659, 0, 784, 0, 659, 587, 0, 0, 698, 0, 659, 0, 0, 440, 0, 523,
      0, 659, 0, 0, 587, 523, 0, 0, 392, 0, 440, 0, 0,
    ];
    const halloween = [
      440, 0, 523, 0, 659, 0, 587, 523, 440, 0, 0, 392, 0, 494, 0, 0, 349, 0,
      440, 0, 523, 0, 659, 587, 523, 0, 440, 0, 392, 0, 0, 0,
    ];
    const home = [
      392, 0, 494, 587, 0, 659, 587, 0, 523, 0, 494, 0, 440, 0, 392, 0, 330, 0,
      392, 494, 0, 587, 659, 0, 784, 0, 659, 587, 494, 0, 392, 0,
    ];
    const sequence =
      this.theme === "homestead"
        ? home
        : this.theme === "lobby"
          ? lobby
          : this.theme === "halloween"
            ? halloween
            : meadow;
    const n = sequence[this.step++ % sequence.length];
    if (n) {
      this.note(n, 0.55, 0, 0.45, "sine", this.music);
      this.note(n * 2, 0.16, 0, 0.09, "triangle", this.music);
    }
    if (this.step % 8 === 1)
      this.note(
        this.theme === "halloween"
          ? this.step % 16 === 1
            ? 110
            : 146.8
          : this.step % 16 === 1
            ? 130.8
            : 174.6,
        1.2,
        0,
        0.3,
        "sine",
        this.music,
      );
  }
  sfx(
    name:
      | "click"
      | "join"
      | "step"
      | "prompt"
      | "open"
      | "correct"
      | "wrong"
      | "cat"
      | "squirrel"
      | "victory"
      | "beep"
      | "cast"
      | "bite"
      | "catch"
      | "place"
      | "fortress"
      | "zombie"
      | "plant"
      | "homestead"
      | "horse"
      | "bell"
      | "hoof"
      | "pedal"
      | "bow"
      | "hunt"
      | "start",
  ) {
    if (this.settings.muted || !this.settings.sfx) return;
    const notes: Record<typeof name, number[]> = {
      click: [330],
      join: [523, 784],
      step: [85 + Math.random() * 30],
      prompt: [1047, 1319],
      open: [392, 523, 659],
      correct: [523, 659, 784, 1047],
      wrong: [262, 220],
      cat: [622, 740, 698],
      squirrel: [1245, 1568],
      victory: [523, 659, 784, 1047, 784, 1047, 1319],
      beep: [660],
      cast: [220, 330, 440],
      bite: [880, 1175, 880],
      catch: [523, 784, 1047, 1319],
      start: [523, 659, 1047],
      place: [196, 392, 523],
      fortress: [440, 523, 659, 880, 1047],
      zombie: [147, 165, 131],
      plant: [392, 587, 784],
      homestead: [392, 494, 587, 784, 988, 1175, 1568],
      horse: [392, 523, 494],
      bell: [1175, 1568],
      hoof: [120, 100],
      pedal: [108],
      bow: [294, 196],
      hunt: [659, 880, 1047],
    };
    notes[name].forEach((n, i) =>
      this.note(
        n,
        ["step", "hoof", "pedal"].includes(name) ? 0.07 : 0.25,
        i * 0.09,
        ["step", "hoof", "pedal"].includes(name) ? 0.13 : 0.5,
        name === "click" ? "triangle" : "sine",
      ),
    );
  }
  diagnostics() {
    return {
      context: this.context?.state ?? "not-started",
      theme: this.theme,
      musicGain: this.music?.gain.value ?? 0,
      effectsGain: this.effects?.gain.value ?? 0,
      ducked: this.ducks.size > 0,
      settings: { ...this.settings },
    };
  }
  speak(text: string, lang: string, onError?: () => void) {
    if (!("speechSynthesis" in window)) return false;
    this.stopSpeech();
    if (this.settings.muted) return false;
    const id = ++this.speechId,
      utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = lang;
    utterance.rate = 0.82;
    utterance.pitch = 1.08;
    const voice = speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2)));
    if (!voice) return false;
    utterance.voice = voice;
    this.duck("speech", true);
    const finish = () => {
      if (id === this.speechId) this.duck("speech", false);
    };
    utterance.onend = finish;
    utterance.onerror = (event) => {
      finish();
      if (
        id === this.speechId &&
        event.error !== "canceled" &&
        event.error !== "interrupted"
      )
        onError?.();
    };
    speechSynthesis.speak(utterance);
    return true;
  }
  stopSpeech() {
    this.speechId++;
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this.duck("speech", false);
  }
}
export const audio = new AudioManager();
