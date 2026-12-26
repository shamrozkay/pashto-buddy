# Pashto Buddy (پښتو ملګری)

A warm, responsive Pashto learning **website, tutor bot, and offline-ready PWA** designed to take learners from **2-year-old first words** all the way to fluent conversations, grammar, and classic proverbs (`متلونه`).

## What's Inside

```text
pashto-buddy/
├── index.html              # Full editorial webpage + 10 interactive views
├── styles.css              # Warm parchment, lapis-teal & saffron design system (Light + Dark + Print)
├── app.js                  # Instant Web Audio MP3 buffer engine, SM-2 SRS, Tutor, Dialogues, Poetry & Quiz
├── extras.js               # Tracing, Shadowing, Search, Stories, Verbs, Dictation, Hands-Free, Badges & Backup modal
├── tutor.js                # Visual Memory Tutor (Ustāza Latifa / Ustāz GulNawaz, roleplays, picture quiz)
├── manifest.json           # PWA manifest for iPhone/Android home-screen installation
├── sw.js                   # Offline Service Worker (caches app + illustrations + both native voice packs)
├── assets/                 # Custom mascot icon, hero illustration & assets/tutor/ storybook scene cards
├── data/                   # Clean, reusable JSON curriculum (drop into ANY app!)
│   ├── alphabet.json       # All 44 Pashto letters, shapes, sounds, dialect tips & MP3 paths
│   ├── vocab.json          # 271 words, verbs, pronouns, connectors, phrases & proverbs with MP3 paths
│   ├── grammar.json        # 7 interactive grammar lessons, tables, quizzes & MP3 paths
│   ├── verbs.json          # 8 core verbs (Present, Past ergative, Future به, Command) + sample audio
│   ├── stories.json        # 4 graded short stories & folk tales with glosses & dual-voice audio
│   ├── dialogues.json      # 10 real-life dual-voice conversations + comprehension checks
│   ├── poetry.json         # 16 Rahman Baba, Khushal Khan, Abdul Hamid, tappas & folk songs
│   ├── stages.json         # 6 progressive learning stages (Age 2 → Fluent)
│   ├── sentences.json      # 20 SOV & past-ergative sentence-builder challenges
│   └── audio-manifest.json # Dual-voice metadata & total audio pack size (1,354 MP3 clips)
├── audio/                  # 719 clips — Female (ps-AF-LatifaNeural) + dual-voice dialogues & stories
├── audio_male/             # 635 clips — Male (ps-AF-GulNawazNeural), mirroring audio/ paths
└── scripts/
    └── generate_audio.py   # Regenerate both voice packs with --both-voices
```

---

## Why Sound Is Now Instant & Crystal Clear

Instead of slow, inconsistent browser `speechSynthesis`, every single letter, word, verb sample, story line, poem line, dialogue line, and example sentence is a **real, pre-generated native Afghan Pashto MP3** (`ps-AF-LatifaNeural` & `ps-AF-GulNawazNeural`), processed with `ffmpeg` to strip dead leading silence while preserving a 50–80ms cushion for quiet consonants (`س`, `ش`, `ښ`, `خ`, `ف`, `ح`).

`app.js` preloads all 44 alphabet letter MP3s into a **Web Audio `AudioBuffer` memory cache** so tapping any tile on iPhone or Android plays instantaneously (**< 20ms latency**), even offline via `sw.js`.

> **Dialect note:** Studio MP3 audio uses Afghan standard Pashto (`ps-AF-LatifaNeural` / `ps-AF-GulNawazNeural`). Toggle **Soft · Paṣhtō** vs. **Hard · Pakhtō** in the header anytime to switch written phonetic guides (`ṣh/ž` vs. `kh/g`).

---

## 1. Run Locally

Do **not** double-click `index.html` over `file://` (browsers block `fetch()` for JSON/MP3). Instead run:

```bash
cd pashto-buddy
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

---

## 2. Deploy Free Online (2 Minutes)

No build step or Node bundler needed — this is pure static HTML/CSS/JS + JSON + MP3!

### Option A — Netlify Drop (Easiest)
1. Visit https://app.netlify.com/drop
2. Drag the entire `pashto-buddy` folder onto the page.
3. Get an instant HTTPS link you can open on your phone!

### Option B — Vercel
1. Push `pashto-buddy/` to a GitHub repository.
2. Go to https://vercel.com/new → import the repo → leave Build Command empty & Output Directory as `.` → Deploy.

### Option C — GitHub Pages
1. Push `pashto-buddy/` to the root of a GitHub repo (`main` branch).
2. Repo **Settings → Pages → Build and deployment → Branch: `main` / `/ (root)`** → Save.

### Option D — Cloudflare Pages
1. Push to GitHub → Cloudflare Dashboard → **Workers & Pages → Create → Pages** → Framework preset: `None`, Output dir: `/`.

---

## 3. Install as a Phone App (PWA)

After deploying over HTTPS:
- **iPhone (Safari):** Open the link → tap **Share** → **Add to Home Screen**.
- **Android (Chrome):** Open the link → tap **⋮** → **Install app**.

Once loaded once, the Service Worker (`sw.js`) caches the app shell, JSON data, and audio files so it opens like a native app and works offline!

---

## 4. Reuse This Data to Build a Native Mobile App

Every JSON file in `data/` points directly to clean relative MP3 paths:

```json
{
  "id": "letter-23",
  "order": 23,
  "char": "ښ",
  "name": "Ṣhīn / Khīn",
  "namePs": "ښې",
  "group": "unique",
  "soundSoft": "ṣh (thick retroflex sh)",
  "soundHard": "kh (throaty kh)",
  "word": "پښتو",
  "audioLetter": "audio/letters/23.mp3",
  "audioWord": "audio/letter_words/23.mp3"
}
```

### Option 1 — Wrap This Exact Site with Capacitor (Fastest to Play Store / App Store)
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Pashto Buddy" com.yourname.pashtobuddy --web-dir .
npx cap add android
npx cap add ios
npx cap sync
npx cap open android   # builds APK / AAB in Android Studio
```

### Option 2 — Flutter App
Copy `data/` and `audio/` into `assets/` in `pubspec.yaml`:
```yaml
flutter:
  assets:
    - data/
    - audio/letters/
    - audio/letter_words/
    - audio/words/
    - audio/examples/
```
Load JSON with `rootBundle.loadString('data/alphabet.json')` and play instant audio using `just_audio` or `audioplayers` (`AudioPlayer().play(AssetSource(item['audioLetter']))`).

### Option 3 — React Native / Expo
Import `data/alphabet.json` and `data/vocab.json` directly, create a small asset map (`require('./assets/audio/letters/01.mp3')`), and play with `expo-av`.

---

## 5. Add More Words or Regenerate Both Voices

Edit any JSON inside `data/` (`vocab.json`, `grammar.json`, `verbs.json`, `stories.json`, `dialogues.json`, `poetry.json`) and regenerate missing clips for both voices:

```bash
pip install edge-tts
# Ensure ffmpeg is installed for silence trimming:
# macOS: brew install ffmpeg | Ubuntu: sudo apt install ffmpeg

# Generate missing clips for both Latifa (audio/) and GulNawaz (audio_male/):
python3 scripts/generate_audio.py --both-voices --concurrency 8
```
