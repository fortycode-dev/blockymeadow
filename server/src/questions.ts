import { readFileSync } from "node:fs";
import { CATEGORIES, DIFFICULTIES, type Question } from "../../shared/types.js";

export function validateQuestions(value: unknown): Question[] {
  if (!Array.isArray(value) || value.length < 1)
    throw new Error("question.json harus berupa array berisi pertanyaan.");
  const ids = new Set<string>();
  for (const [i, q] of value.entries()) {
    const fail = (message: string): never => {
      throw new Error(`question.json [${i}] (${q?.id ?? "?"}): ${message}`);
    };
    if (!q || typeof q !== "object") fail("Pertanyaan harus berupa objek.");
    if (typeof q.id !== "string" || !q.id.trim() || ids.has(q.id))
      fail("id wajib unik.");
    ids.add(q.id);
    if (!Object.hasOwn(CATEGORIES, q.category))
      fail("category: english, math, akhlak, atau agama.");
    if (!Object.hasOwn(DIFFICULTIES, q.difficulty))
      fail("difficulty: easy, medium, atau hard.");
    if (
      q.points !== DIFFICULTIES[q.difficulty as Question["difficulty"]].points
    )
      fail("points harus 10/20/30 sesuai difficulty.");
    if (!["3-5", "6-8"].includes(q.ageGroup)) fail("ageGroup: 3-5 atau 6-8.");
    if (typeof q.question !== "string" || !q.question.trim())
      fail("question wajib diisi.");
    if (
      !Array.isArray(q.options) ||
      q.options.length !== 3 ||
      q.options.some((o: unknown) => typeof o !== "string" || !o.trim()) ||
      new Set(q.options).size !== 3
    )
      fail("options harus tiga pilihan teks yang berbeda.");
    if (
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex > 2
    )
      fail("correctIndex: 0, 1, atau 2.");
    if (!["id-ID", "en-US"].includes(q.ttsLang))
      fail("ttsLang: id-ID atau en-US.");
    if (q.visual !== undefined && typeof q.visual !== "string")
      fail("visual harus berupa teks/emoji.");
  }
  return value as Question[];
}
export const questions = validateQuestions(
  JSON.parse(
    readFileSync(new URL("./data/question.json", import.meta.url), "utf8"),
  ),
);
