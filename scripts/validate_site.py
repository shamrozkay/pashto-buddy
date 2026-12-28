#!/usr/bin/env python3
"""Validate Pashto Buddy data integrity, audio assets, Service Worker, and PWA manifest.

Usage:
  python3 scripts/validate_site.py
"""
from __future__ import annotations

import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"


def load_json(path: pathlib.Path):
    return json.loads(path.read_text(encoding="utf-8"))


def collect_audio_refs(obj, refs: set[str]) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if isinstance(v, str) and v.startswith("audio/") and v.endswith(".mp3"):
                refs.add(v)
            else:
                collect_audio_refs(v, refs)
    elif isinstance(obj, list):
        for item in obj:
            collect_audio_refs(item, refs)


def main() -> int:
    errors: list[str] = []
    warnings: list[str] = []

    # 1. JSON parsing & dataset checks
    datasets = {}
    for p in sorted(DATA_DIR.glob("*.json")):
        try:
            datasets[p.stem] = load_json(p)
        except Exception as exc:
            errors.append(f"Invalid JSON in {p.relative_to(ROOT)}: {exc}")

    alphabet = datasets.get("alphabet", [])
    vocab = datasets.get("vocab", [])
    stages = datasets.get("stages", [])

    if len(alphabet) != 44:
        warnings.append(f"Expected 44 alphabet letters, found {len(alphabet)}")

    ids = set()
    ps_words = set()
    missing_ex = []
    for item in vocab:
        vid = item.get("id", "")
        ps = item.get("ps", "").strip()
        if not vid or vid in ids:
            errors.append(f"Duplicate or missing vocab id: {vid!r}")
        ids.add(vid)
        if not ps or ps in ps_words:
            errors.append(f"Duplicate or missing vocab Pashto string: {ps!r} ({vid})")
        ps_words.add(ps)
        if not item.get("exPs") and item.get("cat") != "Proverbs & Fluency":
            missing_ex.append(vid)
    if missing_ex:
        warnings.append(f"{len(missing_ex)} non-proverb vocab entries missing exPs: {missing_ex[:8]}")

    for st in stages:
        for wid in st.get("wordIds", []):
            if wid not in ids:
                errors.append(f"Stage {st.get('id')} references unknown vocab id: {wid}")

    # 2. Audio references & audio_male parity
    refs: set[str] = set()
    for name, data in datasets.items():
        if name == "audio-manifest":
            continue
        collect_audio_refs(data, refs)

    missing_female = sorted(r for r in refs if not (ROOT / r).exists())
    if missing_female:
        errors.append(f"Missing {len(missing_female)} referenced MP3s in audio/: {missing_female[:10]}")

    missing_male = sorted(
        r.replace("audio/", "audio_male/", 1)
        for r in refs
        if not r.startswith("audio/dialogues/")
        and not r.startswith("audio/stories/")
        and not (ROOT / r.replace("audio/", "audio_male/", 1)).exists()
    )
    if missing_male:
        errors.append(f"Missing {len(missing_male)} mirrored MP3s in audio_male/: {missing_male[:10]}")

    # 3. audio-manifest.json accuracy
    manifest_audio = datasets.get("audio-manifest")
    f_files = sorted((ROOT / "audio").rglob("*.mp3"))
    m_files = sorted((ROOT / "audio_male").rglob("*.mp3"))
    total_bytes = sum(p.stat().st_size for p in f_files + m_files)
    if not manifest_audio:
        errors.append("Missing data/audio-manifest.json")
    else:
        if manifest_audio.get("clips") != len(f_files):
            errors.append(f"audio-manifest.json clips={manifest_audio.get('clips')} != actual audio/ files={len(f_files)}")
        if manifest_audio.get("maleClips") != len(m_files):
            errors.append(f"audio-manifest.json maleClips={manifest_audio.get('maleClips')} != actual audio_male/ files={len(m_files)}")
        if manifest_audio.get("totalBytes") != total_bytes:
            errors.append(f"audio-manifest.json totalBytes={manifest_audio.get('totalBytes')} != actual={total_bytes}")

    # 4. PWA manifest icons
    pwa = load_json(ROOT / "manifest.json")
    for icon in pwa.get("icons", []):
        ip = ROOT / icon["src"]
        if not ip.exists():
            errors.append(f"manifest.json icon missing: {icon['src']}")
    if str(len(vocab)) not in pwa.get("description", ""):
        warnings.append(f"manifest.json description does not mention current vocab count ({len(vocab)})")

    # 5. Service Worker CORE_ASSETS + image coverage
    sw_text = (ROOT / "sw.js").read_text(encoding="utf-8")
    core_match = re.search(r"CORE_ASSETS\s*=\s*\[(.*?)\];", sw_text, re.S)
    if not core_match:
        errors.append("Could not parse CORE_ASSETS in sw.js")
        sw_assets: set[str] = set()
    else:
        sw_assets = set(re.findall(r"['\"]([^'\"]+)['\"]", core_match.group(1)))
        for asset in sorted(sw_assets):
            if asset == "./":
                continue
            rel = asset.removeprefix("./")
            if not (ROOT / rel).exists():
                errors.append(f"sw.js CORE_ASSETS entry missing on disk: {asset}")

    for folder in ["assets/tutor", "assets/stage"]:
        for img in sorted((ROOT / folder).glob("*.jpg")):
            sw_key = f"./{img.relative_to(ROOT).as_posix()}"
            if sw_key not in sw_assets:
                errors.append(f"Image not precached in sw.js CORE_ASSETS: {sw_key}")

    # 6. index.html checks
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    og_match = re.search(r'<meta\s+property="og:image"\s+content="([^"]+)"', html)
    if og_match and not og_match.group(1).startswith("https://"):
        warnings.append(f"index.html og:image is relative ({og_match.group(1)}); swap to https://YOUR-DOMAIN/assets/hero.jpg after final deploy")

    print("=== Pashto Buddy Validation Report ===")
    print(f"Datasets: {len(datasets)} JSON files | Alphabet: {len(alphabet)} | Vocab: {len(vocab)} | Stages: {len(stages)}")
    print(f"Audio: {len(f_files)} female + {len(m_files)} male = {len(f_files) + len(m_files)} MP3s ({total_bytes / 1024 / 1024:.2f} MB)")
    print(f"SW CORE_ASSETS: {len(sw_assets)} entries | Referenced MP3s: {len(refs)}")
    if warnings:
        print(f"\nWarnings ({len(warnings)}):")
        for w in warnings:
            print(f"  [WARN] {w}")
    if errors:
        print(f"\nErrors ({len(errors)}):")
        for e in errors:
            print(f"  [ERR]  {e}")
        return 1
    print("\nALL CHECKS PASSED (0 errors).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
