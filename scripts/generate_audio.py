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


async def run_pack(voice: str, out_root: pathlib.Path, concurrency: int, force: bool, include_dialogues: bool) -> tuple[int, int]:
    has_ffmpeg = shutil.which("ffmpeg") is not None
    print(f"Voice: {voice} | Out: {out_root.name}/ | ffmpeg silence-trim: {has_ffmpeg}")

    alphabet = json.loads((DATA_DIR / "alphabet.json").read_text(encoding="utf-8"))
    vocab = json.loads((DATA_DIR / "vocab.json").read_text(encoding="utf-8"))
    sentences = json.loads((DATA_DIR / "sentences.json").read_text(encoding="utf-8"))
    grammar_path = DATA_DIR / "grammar.json"
    grammar = json.loads(grammar_path.read_text(encoding="utf-8")) if grammar_path.exists() else []
    dialogues_path = DATA_DIR / "dialogues.json"
    dialogues = json.loads(dialogues_path.read_text(encoding="utf-8")) if (include_dialogues and dialogues_path.exists()) else []
    poetry_path = DATA_DIR / "poetry.json"
    poetry = json.loads(poetry_path.read_text(encoding="utf-8")) if poetry_path.exists() else []
    stories_path = DATA_DIR / "stories.json"
    stories = json.loads(stories_path.read_text(encoding="utf-8")) if (include_dialogues and stories_path.exists()) else []
    verbs_path = DATA_DIR / "verbs.json"
    verbs = json.loads(verbs_path.read_text(encoding="utf-8")) if verbs_path.exists() else []

    jobs: list[tuple[str, pathlib.Path, str, str]] = []
    def map_dst(rel_path: str) -> pathlib.Path:
        # rel_path starts with "audio/"
        sub = rel_path.split("/", 1)[1] if rel_path.startswith("audio/") else rel_path
        return out_root / sub

    for l in alphabet:
        letter_text = LETTER_TTS_OVERRIDES.get(l["char"], l["namePs"])
        jobs.append((letter_text, map_dst(l["audioLetter"]), "-12%", voice))
        jobs.append((l["word"], map_dst(l["audioWord"]), "-10%", voice))

    for v in vocab:
        jobs.append((v["ps"], map_dst(v["audioWord"]), "-10%", voice))
        if v.get("exPs") and v.get("audioExample"):
            jobs.append((v["exPs"], map_dst(v["audioExample"]), "-8%", voice))

    for s in sentences:
        text = " ".join(tok["ps"] for tok in s["tokens"])
        jobs.append((text, map_dst(s["audioSentence"]), "-8%", voice))

    for g in grammar:
        for ex in g.get("examples", []):
            if ex.get("ps") and ex.get("audio"):
                jobs.append((ex["ps"], map_dst(ex["audio"]), "-8%", voice))

    for d in dialogues:
        for line in d.get("lines", []):
            spk_voice = "ps-AF-GulNawazNeural" if line.get("voice") == "male" else "ps-AF-LatifaNeural"
            jobs.append((line["ps"], map_dst(line["audio"]), "-6%", spk_voice))

    for p in poetry:
        for line in p.get("lines", []):
            if line.get("ps") and line.get("audio"):
                jobs.append((line["ps"], map_dst(line["audio"]), "-12%", voice))

    for st in stories:
        for line in st.get("lines", []):
            spk_voice = "ps-AF-GulNawazNeural" if line.get("voice") == "male" else "ps-AF-LatifaNeural"
            jobs.append((line["ps"], map_dst(line["audio"]), "-10%", spk_voice))

    for vb in verbs:
        if vb.get("sampleText") and vb.get("sampleAudio"):
            jobs.append((vb["sampleText"], map_dst(vb["sampleAudio"]), "-8%", voice))

    sem = asyncio.Semaphore(concurrency)
    tasks = [synth_one(sem, text, dst, vname, rate, has_ffmpeg, force) for text, dst, rate, vname in jobs]
    results = await asyncio.gather(*tasks)

    ok_count = sum(1 for _, ok, _ in results if ok)
    fail = [(p, msg) for p, ok, msg in results if not ok]
    total_bytes = sum((ROOT / p).stat().st_size for p, ok, _ in results if ok and (ROOT / p).exists())
    shutil.rmtree(TMP_DIR, ignore_errors=True)

    print(f"Done ({out_root.name}/): {ok_count}/{len(results)} clips | {total_bytes / 1024 / 1024:.2f} MB")
    if fail:
        print("FAILED CLIPS:")
        for p, msg in fail:
            print(f"  - {p}: {msg}")
        sys.exit(1)
    return ok_count, total_bytes


async def main() -> None:
    parser = argparse.ArgumentParser(description="Generate Pashto Buddy MP3 audio assets")
    parser.add_argument("--voice", default="ps-AF-LatifaNeural", help="Edge TTS Pashto voice name")
    parser.add_argument("--out-dir", default="audio", help="Output folder relative to project root")
    parser.add_argument("--both-voices", action="store_true", help="Generate female (audio/) + male (audio_male/) packs")
    parser.add_argument("--concurrency", type=int, default=8)
    parser.add_argument("--force", action="store_true", help="Regenerate even if MP3 already exists")
    args = parser.parse_args()

    if args.both_voices:
        c_f, b_f = await run_pack("ps-AF-LatifaNeural", ROOT / "audio", args.concurrency, args.force, include_dialogues=True)
        c_m, b_m = await run_pack("ps-AF-GulNawazNeural", ROOT / "audio_male", args.concurrency, args.force, include_dialogues=False)
        manifest_meta = {
            "voice": "ps-AF-LatifaNeural",
            "maleVoice": "ps-AF-GulNawazNeural",
            "voices": ["female", "male"],
            "language": "ps-AF",
            "clips": c_f,
            "maleClips": c_m,
            "totalClipFiles": c_f + c_m,
            "totalBytes": b_f + b_m,
        }
    else:
        c, b = await run_pack(args.voice, ROOT / args.out_dir, args.concurrency, args.force, include_dialogues=(args.out_dir == "audio"))
        manifest_meta = {
            "voice": args.voice,
            "language": "ps-AF",
            "clips": c,
            "totalBytes": b,
        }

    (DATA_DIR / "audio-manifest.json").write_text(json.dumps(manifest_meta, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    asyncio.run(main())
