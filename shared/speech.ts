import narration from "./narration.json";
import type { PublicQuestion } from "./types";

export const NARRATION = narration;
export type NarrationKey = keyof typeof narration;
export const GADIS_VOICE = "id-ID-GadisNeural";
export const GADIS_RATE = "-15%";
export const GADIS_PITCH = "+0Hz";

export function questionSpeechText(
  q: Pick<PublicQuestion, "question" | "options">,
) {
  return [
    q.question.trim(),
    ...q.options.map(
      (option, index) =>
        `Pilihan ${String.fromCharCode(65 + index)}. ${option.trim()}.`,
    ),
  ].join("\n");
}

export function questionSpeechKey(id: string) {
  return `question:${id}`;
}
