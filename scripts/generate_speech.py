"""Generate a content-addressed, offline-playable Gadis speech bundle.

Only curated questions/options and narration are sent to Edge TTS. Answer keys,
player names, room codes, and credentials are never included in speech jobs.
"""
import argparse
import asyncio
import hashlib
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
AUDIO_DIR = ROOT / "client/public/speech/gadis"
MANIFEST_PATH = ROOT / "client/src/game/audio/gadis-manifest.json"
VOICE = "id-ID-GadisNeural"
RATE = "-15%"
PITCH = "+0Hz"


def jobs():
    questions = json.loads((ROOT / "server/src/data/question.json").read_text(encoding="utf-8"))
    narration = json.loads((ROOT / "shared/narration.json").read_text(encoding="utf-8"))
    result = {}
    for q in questions:
        key = f"question:{q['id']}"
        if key in result:
            raise ValueError(f"Duplicate question id: {q['id']}")
        if len(q["options"]) != 3:
            raise ValueError(f"Exactly three options required: {key}")
        text = "\n".join([q["question"].strip()] + [f"Pilihan {chr(65+i)}. {option.strip()}." for i, option in enumerate(q["options"])])
        result[key] = text
    result.update({f"narration:{key}": text for key, text in narration.items()})
    for key, text in result.items():
        if not isinstance(text, str) or not text.strip() or len(text) > 4096:
            raise ValueError(f"Speech must contain 1–4096 characters: {key}")
    return result


def filename(text):
    digest = hashlib.sha256(f"{VOICE}\n{RATE}\n{PITCH}\n{text}".encode("utf-8")).hexdigest()[:24]
    return f"{digest}.mp3"


def audio_metadata(path):
    data = path.read_bytes()
    if len(data) < 1024 or not (data.startswith(b"ID3") or data[0] == 0xFF):
        raise ValueError(f"Invalid MP3: {path.name}")
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def manifest(expected):
    return {
        "version": 1, "voice": VOICE, "rate": RATE, "pitch": PITCH,
        "clips": {key: {"text": text, "file": f"speech/gadis/{filename(text)}", **audio_metadata(AUDIO_DIR / filename(text))} for key, text in expected.items()},
    }


async def generate(expected):
    try:
        import edge_tts
    except ImportError:
        raise SystemExit("Pasang dependensi dahulu: python -m pip install -r scripts/requirements-speech.txt")
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    existing = {}
    if MANIFEST_PATH.exists():
        existing = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")).get("clips", {})
    pending = []
    for key, text in expected.items():
        path = AUDIO_DIR / filename(text)
        try:
            metadata = audio_metadata(path)
            old = existing.get(key)
            if old and old.get("file") == f"speech/gadis/{path.name}" and old.get("sha256") != metadata["sha256"]:
                raise ValueError("Cached audio hash mismatch")
        except (OSError, ValueError):
            pending.append((key, text, path))
    if pending:
        voices = await edge_tts.list_voices()
        if not any(v["ShortName"] == VOICE for v in voices):
            raise RuntimeError(f"Voice is unavailable: {VOICE}")
    print(f"Gadis: {len(expected)} clips, {len(pending)} to generate, {len(expected)-len(pending)} cached.", flush=True)
    # Three workers, at most one request start every 1.3s (under 50/min).
    semaphore = asyncio.Semaphore(3)
    rate_lock = asyncio.Lock()
    next_request = 0.0
    completed = 0

    async def generate_one(key, text, path):
        nonlocal next_request, completed
        async with semaphore:
            temp = path.with_suffix(".mp3.part")
            for attempt in range(3):
                async with rate_lock:
                    loop = asyncio.get_running_loop()
                    await asyncio.sleep(max(0, next_request - loop.time()))
                    next_request = loop.time() + 1.3
                try:
                    await asyncio.wait_for(edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH).save(str(temp)), timeout=90)
                    audio_metadata(temp)
                    temp.replace(path)
                    completed += 1
                    print(f"[{completed}/{len(pending)}] {key}", flush=True)
                    break
                except Exception:
                    temp.unlink(missing_ok=True)
                    if attempt == 2:
                        raise
                    await asyncio.sleep(3 * (attempt + 1))

    await asyncio.gather(*(generate_one(key, text, path) for key, text, path in pending))
    result = manifest(expected)
    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    temp_manifest = MANIFEST_PATH.with_suffix(".json.part")
    temp_manifest.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp_manifest.replace(MANIFEST_PATH)
    print(f"Bundle ready: {len(expected)} clips, {sum(v['bytes'] for v in result['clips'].values()) / 1048576:.2f} MiB.", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Validate bundle without network or edge-tts dependency")
    args = parser.parse_args()
    expected = jobs()
    if args.check:
        actual = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        if actual != manifest(expected):
            raise ValueError("Bundle is stale. Run npm run speech:generate, then commit the updated manifest and MP3 files.")
        print(f"Bundle Gadis valid: {len(expected)} clips.")
    else:
        asyncio.run(generate(expected))


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        print(f"Speech generation failed: {error}", file=sys.stderr)
        sys.exit(1)
