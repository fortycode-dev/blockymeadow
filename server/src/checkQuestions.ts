import { questions } from "./questions.js";
import { CATEGORIES, DIFFICULTIES } from "../../shared/types.js";
console.log(`${questions.length} pertanyaan valid.`);
for (const category of Object.keys(CATEGORIES)) {
  console.log(
    category,
    Object.keys(DIFFICULTIES)
      .map(
        (d) =>
          `${d}: ${questions.filter((q) => q.category === category && q.difficulty === d).length}`,
      )
      .join(", "),
  );
}
