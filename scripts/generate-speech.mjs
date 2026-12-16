import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const localPython = resolve(
  root,
  ".venv-speech",
  process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
);
const python =
  process.env.SPEECH_PYTHON ||
  (existsSync(localPython) ? localPython : "python");
const child = spawn(
  python,
  [resolve(root, "scripts/generate_speech.py"), ...process.argv.slice(2)],
  { cwd: root, stdio: "inherit" },
);
child.on("error", () => {
  console.error(
    "Python tidak ditemukan. Lihat panduan bundle Gadis di README.md; gunakan SPEECH_PYTHON untuk memilih executable Python.",
  );
  process.exitCode = 1;
});
child.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
