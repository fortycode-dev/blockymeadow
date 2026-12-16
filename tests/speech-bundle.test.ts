import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { questions } from "../server/src/questions.js";
import {
  GADIS_VOICE,
  GADIS_RATE,
  GADIS_PITCH,
  NARRATION,
  questionSpeechKey,
  questionSpeechText,
} from "../shared/speech.js";
import manifest from "../client/src/game/audio/gadis-manifest.json";

test("all current questions and narration have complete, matching Gadis MP3s without answer keys", () => {
  assert.equal(manifest.voice, GADIS_VOICE);
  assert.equal(manifest.rate, GADIS_RATE);
  assert.equal(manifest.pitch, GADIS_PITCH);
  const expected = new Map([
    ...questions.map(
      (q) => [questionSpeechKey(q.id), questionSpeechText(q)] as const,
    ),
    ...Object.entries(NARRATION).map(
      ([id, text]) => [`narration:${id}`, text] as const,
    ),
  ]);
  const clips = manifest.clips as Record<
    string,
    { text: string; file: string; bytes: number; sha256: string }
  >;
  assert.deepEqual(Object.keys(clips).sort(), [...expected.keys()].sort());
  for (const [key, text] of expected) {
    const clip = clips[key];
    assert.equal(clip.text, text, key);
    const name = createHash("sha256")
      .update(`${GADIS_VOICE}\n${GADIS_RATE}\n${GADIS_PITCH}\n${text}`)
      .digest("hex")
      .slice(0, 24);
    assert.equal(clip.file, `speech/gadis/${name}.mp3`);
    const data = readFileSync(
      new URL(`../client/public/${clip.file}`, import.meta.url),
    );
    assert(data.length > 1024, key);
    assert.equal(clip.bytes, data.length, key);
    assert.equal(
      clip.sha256,
      createHash("sha256").update(data).digest("hex"),
      key,
    );
    assert.deepEqual(
      Object.keys(clip).sort(),
      ["text", "file", "bytes", "sha256"].sort(),
    );
  }
  const text = questionSpeechText(questions[0]);
  for (const label of ["A", "B", "C"])
    assert(text.includes(`Pilihan ${label}.`));
  assert.equal(JSON.stringify(manifest).includes("correctIndex"), false);
});
