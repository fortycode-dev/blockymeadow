import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { SpeechPlayer } from "../client/src/game/audio/SpeechPlayer.js";
import { GADIS_VOICE } from "../shared/speech.js";

class FakeAudio {
  static created: FakeAudio[] = [];
  static nextPlay: Promise<void> | null = null;
  src: string;
  preload = "";
  paused = false;
  onplaying: (() => void) | null = null;
  onended: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onwaiting: (() => void) | null = null;
  result: Promise<void>;
  constructor(src: string) {
    this.src = src;
    this.result = FakeAudio.nextPlay ?? Promise.resolve();
    FakeAudio.nextPlay = null;
    FakeAudio.created.push(this);
  }
  play() {
    return this.result;
  }
  pause() {
    this.paused = true;
  }
  removeAttribute() {
    this.src = "";
  }
  load() {}
}
class FakeUtterance {
  lang = "";
  rate = 1;
  pitch = 1;
  voice: unknown = null;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}
function setup(t: TestContext, browser = false) {
  const previous = new Map(
    ["window", "Audio", "speechSynthesis", "SpeechSynthesisUtterance"].map(
      (k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)],
    ),
  );
  const spoken: FakeUtterance[] = [];
  const voiceListeners = new Set<() => void>();
  const synth = {
    voices: [
      { name: "Device Indonesian", lang: "id-ID" },
      { name: "Device English", lang: "en-US" },
    ],
    getVoices() {
      return this.voices;
    },
    cancel() {},
    speak(u: FakeUtterance) {
      spoken.push(u);
      u.onstart?.();
    },
    addEventListener(_event: string, fn: () => void) {
      voiceListeners.add(fn);
    },
    removeEventListener(_event: string, fn: () => void) {
      voiceListeners.delete(fn);
    },
  };
  const globals: Record<string, unknown> = {
    window: browser
      ? { speechSynthesis: synth, SpeechSynthesisUtterance: FakeUtterance }
      : {},
    Audio: FakeAudio,
    speechSynthesis: synth,
    SpeechSynthesisUtterance: FakeUtterance,
  };
  for (const [key, value] of Object.entries(globals))
    Object.defineProperty(globalThis, key, {
      value,
      configurable: true,
      writable: true,
    });
  FakeAudio.created = [];
  FakeAudio.nextPlay = null;
  const ducks: boolean[] = [];
  const player = new SpeechPlayer(
    (active) => ducks.push(active),
    {
      voice: GADIS_VOICE,
      clips: {
        first: {
          text: "Soal pertama",
          file: "speech/gadis/first.mp3",
          bytes: 1000,
          sha256: "hash",
        },
        second: {
          text: "Soal kedua",
          file: "speech/gadis/second.mp3",
          bytes: 1000,
          sha256: "hash",
        },
      },
    },
    "/game/",
  );
  t.after(() => {
    player.stop();
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete (globalThis as Record<string, unknown>)[key];
    }
  });
  return { player, ducks, spoken, synth, voiceListeners };
}

test("bundled Gadis works without browser TTS, tracks loading/playback, and restores ducking on end", (t) => {
  const { player, ducks } = setup(t);
  assert(player.play("first", "Soal pertama", "id-ID"));
  const media = FakeAudio.created[0];
  assert.equal(media.src, "/game/speech/gadis/first.mp3");
  assert.equal(player.getSnapshot().status, "loading");
  assert.equal(ducks.at(-1), true);
  media.onplaying?.();
  assert.deepEqual(player.getSnapshot(), {
    key: "first",
    status: "speaking",
    engine: "gadis",
  });
  media.onended?.();
  assert.equal(player.getSnapshot().status, "idle");
  assert.equal(ducks.at(-1), false);
  assert(media.paused);
});

test("a superseded clip cannot end or change the newer narration", (t) => {
  const { player } = setup(t);
  player.play("first", "Soal pertama", "id-ID");
  const first = FakeAudio.created[0],
    lateEnd = first.onended,
    latePlaying = first.onplaying;
  player.play("second", "Soal kedua", "id-ID");
  assert(first.paused);
  lateEnd?.();
  latePlaying?.();
  assert.equal(player.getSnapshot().key, "second");
  FakeAudio.created[1].onplaying?.();
  assert.equal(player.getSnapshot().status, "speaking");
});

test("rejected play promise after cancellation cannot start browser fallback", async (t) => {
  const { player, spoken } = setup(t, true);
  let reject!: (reason: Error) => void;
  FakeAudio.nextPlay = new Promise((_resolve, rejectPromise) => {
    reject = rejectPromise;
  });
  player.play("first", "Soal pertama", "id-ID");
  player.stop();
  reject(new Error("play interrupted"));
  await Promise.resolve();
  assert.equal(spoken.length, 0);
  assert.equal(player.getSnapshot().status, "idle");
});

test("edited question text cannot use stale MP3 and falls back using its requested language", (t) => {
  const { player, spoken } = setup(t, true);
  assert(player.play("first", "Updated English question", "en-US"));
  assert.equal(FakeAudio.created.length, 0);
  assert.equal(spoken[0].text, "Updated English question");
  assert.equal(spoken[0].lang, "en-US");
  assert.equal(player.getSnapshot().engine, "browser");
});

test("missing MP3 switches to browser speech once and restores BGM after fallback ends", (t) => {
  const { player, spoken, ducks } = setup(t, true);
  player.play("first", "Soal pertama", "id-ID");
  const media = FakeAudio.created[0],
    error = media.onerror;
  error?.();
  error?.();
  assert.equal(spoken.length, 1);
  assert.equal(player.getSnapshot().engine, "browser");
  assert(media.paused);
  spoken[0].onend?.();
  assert.equal(player.getSnapshot().status, "idle");
  assert.equal(ducks.at(-1), false);
});

test("no matching fallback voice reports error without leaving BGM ducked", (t) => {
  const { player, synth, ducks } = setup(t, true);
  synth.voices = [{ name: "Only English", lang: "en-US" }];
  let failed = 0;
  assert.equal(
    player.play("missing", "Soal baru", "id-ID", () => failed++),
    false,
  );
  assert.equal(failed, 1);
  assert.equal(ducks.at(-1), false);
});

test("cancel clears pending voice discovery and does not speak later", (t) => {
  const { player, synth, spoken, voiceListeners } = setup(t, true);
  synth.voices = [];
  player.play("missing", "Soal baru", "id-ID");
  assert.equal(voiceListeners.size, 1);
  const callback = [...voiceListeners][0];
  player.stop();
  assert.equal(voiceListeners.size, 0);
  callback();
  assert.equal(spoken.length, 0);
});
