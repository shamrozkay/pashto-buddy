# Pashto Buddy (پښتو ملګری)

A warm, responsive Pashto learning **website, tutor bot, and offline-ready PWA** designed to take learners from **2-year-old first words** all the way to fluent conversations, grammar, and classic proverbs (`متلونه`).

## What's Inside

```text
pashto-buddy/
├── index.html              # Full editorial webpage + 7 interactive views
├── styles.css              # Warm parchment, lapis-teal & saffron design system (Light + Dark)
├── app.js                  # Instant Web Audio MP3 buffer engine + Tutor, Path, Cards & Quiz
├── manifest.json           # PWA manifest for iPhone/Android home-screen installation
├── sw.js                   # Offline Service Worker (caches app + all 357 MP3 audio files)
├── assets/                 # Custom mascot icon (192/512/favicon) & hero illustration
├── data/                   # Clean, reusable JSON curriculum (drop into ANY app!)
│   ├── alphabet.json       # All 44 Pashto letters, shapes, sounds, dialect tips & MP3 paths
│   ├── vocab.json          # 125 words, everyday phrases & proverbs with examples & MP3 paths
│   ├── grammar.json        # 7 interactive grammar lessons, tables, quizzes & MP3 paths
│   ├── stages.json         # 6 progressive learning stages (Age 2 → Fluent)
│   ├── sentences.json      # 10 SOV & past-ergative sentence-builder challenges
│   └── audio-manifest.json # Voice metadata & total audio pack size
├── audio/                  # 357 silence-trimmed native Afghan Pashto MP3 clips
│   ├── letters/            # 01.mp3 – 44.mp3 (all 44 letter names)
│   ├── letter_words/       # 01.mp3 – 44.mp3 (example word for each letter)
│   ├── words/              # w-salam.mp3, p-sahar.mp3, a-mor-dua.mp3, ... (125 items)
│   ├── grammar/            # gr-g1.mp3 – gr-s3.mp3 (21 grammar audio examples)
│   └── examples/           # example sentences & sentence-builder clips
└── scripts/
    └── generate_audio.py   # Regenerate/add MP3s with Latifa (female) or GulNawaz (male)
```

---

## Why Sound Is Now Instant & Crystal Clear

Instead of slow, inconsistent browser `speechSynthesis`, every single letter, word, and example sentence is now a **real, pre-generated native Afghan Pashto MP3** (`ps-AF-LatifaNeural`), processed with `ffmpeg` to strip dead leading silence while preserving a 50–80ms cushion for quiet consonants (`س`, `ش`, `ښ`, `خ`, `ف`, `ح`).

`app.js` preloads all 44 alphabet letter MP3s into a **Web Audio `AudioBuffer` memory cache** so tapping any tile on iPhone or Android plays instantaneously (**< 20ms latency**), even offline via `sw.js`.

> **Dialect note:** Studio MP3 audio uses Afghan standard Pashto (`ps-AF-LatifaNeural`). Toggle **Soft · Paṣhtō** vs. **Hard · Pakhtō** in the header anytime to switch written phonetic guides (`ṣh/ž` vs. `kh/g`).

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

## 5. Add More Words or Switch Pashto Voice

Edit `data/vocab.json` (follow the existing object shape) and run:

```bash
pip install edge-tts
# Ensure ffmpeg is installed for silence trimming:
# macOS: brew install ffmpeg | Ubuntu: sudo apt install ffmpeg

# Generate only missing clips (default warm female voice):
python3 scripts/generate_audio.py --voice ps-AF-LatifaNeural

# Or switch ALL clips to the friendly male voice:
python3 scripts/generate_audio.py --voice ps-AF-GulNawazNeural --force
```
