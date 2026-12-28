# Native-Speaker Audio Review Checklist

All MP3 clips in `audio/` (`ps-AF-LatifaNeural`, female) and `audio_male/` (`ps-AF-GulNawazNeural`, male) were generated with Microsoft Edge Neural TTS and silence-trimmed via `ffmpeg`.

Neural TTS is very natural for conversational sentences, **but a native Pashto speaker's ear is still the gold standard** — especially for isolated letter names, retroflex contrasts, and poetic meter.

## 1. Priority Spot-Checks

### A. Unique Pashto & Retroflex Letters (`audio/letters/` & `audio_male/letters/`)
Check that each isolated letter sounds crisp and unmistakably distinct from its look-alike neighbor:

| # | Letter | Override in `generate_audio.py` | Contrast Pair | Listen OK? | Notes |
|---|--------|---------------------------------|---------------|------------|-------|
| 05 | `ټ` | `ټې` | vs `ت` (`04`) | ☐ | Retroflex tongue tip curled back |
| 10 | `ځ` | `ځې` | vs `څ` (`11`) / `ز` (`16`) | ☐ | Voiced `dz` |
| 11 | `څ` | `څې` | vs `ځ` (`10`) / `س` (`18`) | ☐ | Voiceless `ts` |
| 15 | `ډ` | `ډال` | vs `د` (`14`) | ☐ | Retroflex `ḍ` |
| 17 | `ړ` | `ړې` | vs `ر` (`16`) | ☐ | Retroflex flap `ṛ` |
| 20 | `ژ` | `ژې` | vs `ز` (`16`) / `ږ` (`21`) | ☐ | Soft `ž` ("measure") |
| 21 | `ږ` | `ږې` | vs `ژ` (`20`) / `ګ` (`35`) | ☐ | Afghan `ž` vs Eastern `g` |
| 23 | `ښ` | `ښې` | vs `ش` (`22`) / `خ` (`13`) | ☐ | Afghan `ṣh` vs Eastern `kh` |
| 35 | `ګ` | `ګاف` | vs `ک` (`34`) | ☐ | Hard `g` |
| 38 | `ڼ` | `ڼې` | vs `ن` (`37`) | ☐ | Retroflex nasal `ṇ` |

### B. The 5 Yē Endings (`40`–`44`)
- `ی` (`40`), `ي` (`41`), `ې` (`42`), `ۍ` (`43`), `ئ` (`44`) — verify learners can hear the difference in the example word (`audio/letter_words/`).

### C. Poetry Meter (`data/poetry.json`)
- Classic **tappas** follow a **9 + 13 syllable** rhythm. Spot-check `tappa-cliff-flower`, `tappa-candle`, `tappa-rose`, `tappa-spring` for natural pauses and stress.
- Rahman Baba & Khushal Khan Khattak couplets: confirm no awkward syllable breaks or clipped endings.

### D. Proverbs & Idioms (`cat: "Proverbs & Fluency"` in `data/vocab.json`)
- Check `audio/examples/` and `audio/words/` for natural tone and pause placement.

### E. Newly Added 72 Example Sentences (2026-12)
- Spot-check sample sentences in `Numbers`, `Days & Seasons`, `Kitchen & Food`, `Travel & City`, `Body & Health`, `Adjectives`, and `Kids & Nature` (e.g., `n-17`, `day-mon`, `f-pom`, `b-tooth`, `adj-sweet`, `kn-snow`) for natural Afghan pronunciation and phrasing.

## 2. How to Fix Any Awkward Clip

1. For an isolated letter, edit `LETTER_TTS_OVERRIDES` in `scripts/generate_audio.py`.
2. For a word or sentence, adjust the Pashto spelling/diacritic or punctuation in `data/*.json` (or add a TTS text override in `scripts/generate_audio.py`).
3. Regenerate just the affected files (or force all clips):
   ```bash
   python3 scripts/generate_audio.py --both-voices --force
   ```
4. Verify everything stays consistent:
   ```bash
   python3 scripts/validate_site.py
   ```
