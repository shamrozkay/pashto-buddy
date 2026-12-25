#!/usr/bin/env python3
"""Generate crisp, silence-trimmed, native Pashto MP3 audio files from data/*.json.

Uses Microsoft Edge Neural TTS Afghan Pashto voices:
  - ps-AF-LatifaNeural   (Female, warm & clear — default)
  - ps-AF-GulNawazNeural (Male, friendly & positive)

Usage:
  python3 scripts/generate_audio.py
  python3 scripts/generate_audio.py --voice ps-AF-GulNawazNeural --force
"""
import argparse
import asyncio
import json
import pathlib
import shutil
import subprocess
import sys

import edge_tts

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
TMP_DIR = ROOT / ".tmp_audio"

# Refine isolated letter prompts so native Pashto TTS says each letter crisply.
# (Bare Arabic names sometimes get swallowed; adding a clean vocalized form ensures clarity.)
LETTER_TTS_OVERRIDES = {
    "ا": "الف",
    "ب": "بې",
    "پ": "پې",
    "ت": "تې",
    "ټ": "ټې",
    "ث": "ثې",
    "ج": "جیم",
    "چ": "چې",
    "ځ": "ځې",
    "څ": "څې",
    "ح": "حې",
    "خ": "خې",
    "د": "دال",
    "ډ": "ډال",
    "ذ": "ذال",
    "ر": "رې",
    "ړ": "ړې",
    "ز": "زې",
    "ژ": "ژې",
    "ږ": "ږې",
    "س": "سین",
    "ش": "شین",
    "ښ": "ښې",
    "ص": "صاد",
    "ض": "ضاد",
    "ط": "طوې",
    "ظ": "ظوې",
    "ع": "عین",
    "غ": "غین",
    "ف": "فې",
    "ق": "قاف",
    "ک": "کاف",
    "ګ": "ګاف",
    "ل": "لام",
    "م": "میم",
    "ن": "نون",
    "ڼ": "ڼون",
    "و": "واو",
    "ه": "هې",
    "ی": "نرمه یې",
    "ي": "څرګنده یې",
    "ې": "اوږده یې",
    "ۍ": "ښځینه یې",
    "ئ": "فعلي یې",
}


def trim_and_normalize(src: pathlib.Path, dst: pathlib.Path, has_ffmpeg: bool) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if not has_ffmpeg:
        shutil.copy2(src, dst)
        return
    # Remove dead leading/trailing silence while keeping a gentle 60ms cushion
    # so quiet fricatives (س ش ښ خ ف ح) and soft word tails are never clipped.
    af = (
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-55dB:start_silence=0.05,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.04:start_threshold=-55dB:start_silence=0.08,"
        "areverse,"
        "volume=1.35"
    )
    cmd = [
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", str(src),
        "-af", af,
        "-ac", "1", "-ar", "24000", "-b:a", "48k",
        str(dst),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0 or not dst.exists() or dst.stat().st_size < 400:
        cmd_fb = [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(src),
            "-ac", "1", "-ar", "24000", "-b:a", "48k",
            str(dst),
        ]
        subprocess.run(cmd_fb, check=True)


async def synth_one(sem, text: str, dst: pathlib.Path, voice: str, rate: str, has_ffmpeg: bool, force: bool) -> tuple[str, bool, str]:
    if dst.exists() and dst.stat().st_size > 400 and not force:
        return (str(dst.relative_to(ROOT)), True, "cached")
    async with sem:
        raw_tmp = TMP_DIR / (dst.stem + "_" + dst.parent.name + ".raw.mp3")
        raw_tmp.parent.mkdir(parents=True, exist_ok=True)
        last_err = ""
        for attempt in range(3):
            try:
                comm = edge_tts.Communicate(text, voice, rate=rate)
                await comm.save(str(raw_tmp))
                if raw_tmp.exists() and raw_tmp.stat().st_size > 400:
                    trim_and_normalize(raw_tmp, dst, has_ffmpeg)
                    raw_tmp.unlink(missing_ok=True)
                    return (str(dst.relative_to(ROOT)), True, "ok")
            except Exception as exc:
                last_err = str(exc)
                await asyncio.sleep(0.8 * (attempt + 1))
        return (str(dst.relative_to(ROOT)), False, last_err or "empty output")


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Pashto Buddy MP3 audio assets")
    parser.add_argument("--voice", default="ps-AF-LatifaNeural", help="Edge TTS Pashto voice name")
    parser.add_argument("--concurrency", type=int, default=6)
    parser.add_argument("--force", action="store_true", help="Regenerate even if MP3 already exists")
    args = parser.parse_args()

    has_ffmpeg = shutil.which("ffmpeg") is not None
    print(f"Voice: {args.voice} | ffmpeg silence-trim: {has_ffmpeg}")

    alphabet = json.loads((DATA_DIR / "alphabet.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA_DIR / "vocab.json").read_text(encoding="utf-8"))
    sentences = json.loads((DATA_DIR / "sentences.json").read_text(encoding="utf-8"))
    grammar_path = DATA_DIR / "grammar.json"
    grammar = json.loads(grammar_path.read_text(encoding="utf-8")) if grammar_path.exists() else []

    jobs: list[tuple[str, pathlib.Path, str]] = []
    for l in alphabet:
        letter_text = LETTER_TTS_OVERRIDES.get(l["char"], l["namePs"])
        jobs.append((letter_text, ROOT / l["audioLetter"], "-12%"))
        jobs.append((l["word"], ROOT / l["audioWord"], "-10%"))

    for v in vocab:
        jobs.append((v["ps"], ROOT / v["audioWord"], "-10%"))
        if v.get("exPs") and v.get("audioExample"):
            jobs.append((v["exPs"], ROOT / v["audioExample"], "-8%"))

    for s in sentences:
        text = " ".join(tok["ps"] for tok in s["tokens"])
        jobs.append((text, ROOT / s["audioSentence"], "-8%"))

    for g in grammar:
        for ex in g.get("examples", []):
            if ex.get("ps") and ex.get("audio"):
                jobs.append((ex["ps"], ROOT / ex["audio"], "-8%"))

    sem = asyncio.Semaphore(args.concurrency)
    tasks = [synth_one(sem, text, dst, args.voice, rate, has_ffmpeg, args.force) for text, dst, rate in jobs]
    results = await asyncio.gather(*tasks)

    ok_count = sum(1 for _, ok, _ in results if ok)
    fail = [(p, msg) for p, ok, msg in results if not ok]
    total_bytes = sum((ROOT / p).stat().st_size for p, ok, _ in results if ok and (ROOT / p).exists())
    shutil.rmtree(TMP_DIR, ignore_errors=True)

    print(f"Done: {ok_count}/{len(results)} clips ready | Total audio size: {total_bytes / 1024 / 1024:.2f} MB")
    if fail:
        print("FAILED CLIPS:")
        for p, msg in fail:
            print(f"  - {p}: {msg}")
        sys.exit(1)

    # Save manifest metadata so web/mobile apps know voice & counts
    manifest_meta = {
        "voice": args.voice,
        "language": "ps-AF",
        "clips": len(results),
        "totalBytes": total_bytes,
    }
    (DATA_DIR / "audio-manifest.json").write_text(json.dumps(manifest_meta, indent=2), encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
