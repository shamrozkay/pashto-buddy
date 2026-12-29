# Pashto Buddy (پښتو ملګری)

A warm, responsive Pashto learning **website, visual tutor bot, and offline-ready PWA** designed to take learners from **2-year-old first words** all the way to fluent conversations, grammar, and classic proverbs (`متلونه`).

## What's Inside

```text
pashto-buddy/
├── index.html              # Full editorial webpage + 5-hub navigation & 10 interactive views
├── styles.css              # Warm parchment, lapis-teal & saffron design system (Light + Dark + Print)
├── app.js                  # Instant Web Audio MP3 buffer engine, SM-2 SRS, 5-hub nav, Dialogues, Poetry & Quiz
├── extras.js               # Offline Audio Pack, Tracing, Shadowing, Search, Stories, Verbs, Dictation, Badges & Backup
├── tutor.js                # Visual Memory Tutor (Ustāza Latifa / Ustāz GulNawaz, roleplays, picture quiz)
├── manifest.json           # PWA manifest for iPhone/Android home-screen installation
├── sw.js                   # Offline Service Worker (shell + illustrations + dedicated offline audio cache)
├── assets/
│   ├── stage/              # 6 warm watercolor storybook illustrations for Stages 1 & 2
│   └── tutor/              # 10 cohesive storybook scene cards & teacher avatars for Visual Tutor
├── data/                   # Clean, reusable JSON curriculum (drop into ANY app!)
│   ├── alphabet.json       # All 44 Pashto letters, shapes, sounds, dialect tips & MP3 paths
│   ├── vocab.json          # 271 words, verbs, pronouns, connectors, phrases & proverbs (all everyday words w/ examples!)
│   ├── grammar.json        # 7 interactive grammar lessons, tables, quizzes & MP3 paths
│   ├── verbs.json          # 8 core verbs (Present, Past ergative, Future به, Command) + sample audio
│   ├── stories.json        # 4 graded short stories & folk tales with glosses & dual-voice audio
│   ├── dialogues.json      # 10 real-life dual-voice conversations + comprehension checks
│   ├── poetry.json         # 16 Rahman Baba, Khushal Khan, Abdul Hamid, tappas & folk songs
│   ├── stages.json         # 6 progressive learning stages (Age 2 → Fluent)
│   ├── sentences.json      # 20 SOV & past-ergative sentence-builder challenges
│   └── audio-manifest.json # Dual-voice metadata & total audio pack size (1,498 MP3 clips)
├── audio/                  # 791 clips — Female (ps-AF-LatifaNeural) + dual-voice dialogues & stories
├── audio_male/             # 707 clips — Male (ps-AF-GulNawazNeural), mirroring audio/ paths
├── docs/
│   └── AUDIO_REVIEW.md     # Native-speaker checklist for spot-checking letters, tappas & proverbs
├── scripts/
│   ├── generate_audio.py   # Regenerate both voice packs with --both-voices
│   └── validate_site.py    # Automated integrity check (JSON, MP3 parity, manifest, SW assets)
└── .github/workflows/
    └── validate.yml        # GitHub Actions CI running scripts/validate_site.py on push/PR
```

---

## Why Sound Is Now Instant & Crystal Clear

Instead of slow, inconsistent browser `speechSynthesis`, every single letter, word, verb sample, story line, poem line, dialogue line, and example sentence is a **real, pre-generated native Afghan Pashto MP3** (`ps-AF-LatifaNeural` & `ps-AF-GulNawazNeural`), processed with `ffmpeg` to strip dead leading silence while preserving a 50–80ms cushion for quiet consonants (`س`, `ش`, `ښ`, `خ`, `ف`, `ح`).

`app.js` preloads all 44 alphabet letter MP3s into a **Web Audio `AudioBuffer` memory cache** so tapping any tile on iPhone or Android plays instantaneously (**< 20ms latency**). Learners can also open **Offline Audio** (on Home or the footer) to pre-download the active voice (~4–5.5 MB) or both voices (~9.5 MB) into a persistent browser cache so everything plays on flights or weak connections.

> **Dialect note:** Studio MP3 audio uses standard Afghan Pashto (`ps-AF-LatifaNeural` / `ps-AF-GulNawazNeural`). Toggle **Soft · Paṣhtō** vs. **Hard · Pakhtō** in the header anytime to switch written phonetic guides (`ṣh/ž` vs. `kh/g`).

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

> **Social preview tip:** Once deployed, replace the relative `assets/hero.jpg` in `index.html`'s `og:image` and `twitter:image` tags with your live `https://<your-domain>/assets/hero.jpg` URL so WhatsApp, X, Telegram, and Facebook render rich image cards.

---

## 3. Install as a Phone App (PWA)

After deploying over HTTPS:
- **iPhone (Safari):** Open the link → tap **Share** → **Add to Home Screen**.
- **Android (Chrome):** Open the link → tap **⋮** → **Install app**.

---

## 4. Validate, Review Audio & Regenerate Clips

Run the integrity validator anytime before deploying:

```bash
python3 scripts/validate_site.py
```

For native-speaker spot-checks on isolated Pashto letter names, the 5 Yē endings, tappas, proverbs, and newly added examples, see [`docs/AUDIO_REVIEW.md`](docs/AUDIO_REVIEW.md).

To add more words or regenerate both voice packs:

```bash
pip install edge-tts
# Ensure ffmpeg is installed for silence trimming:
# macOS: brew install ffmpeg | Ubuntu: sudo apt install ffmpeg

python3 scripts/generate_audio.py --both-voices --concurrency 8
python3 scripts/validate_site.py
```

---

## 5. Reuse This Data in a Native Mobile App

Every JSON file in `data/` points directly to clean relative MP3 paths (`audio/...` and mirrored `audio_male/...`):

- **Capacitor (Fastest to Play Store / App Store):** wrap this static folder directly (`npx cap init`, `npx cap add android`, `npx cap add ios`, `npx cap sync`).
- **Flutter:** copy `data/`, `audio/`, and `audio_male/` into `assets/` in `pubspec.yaml` and play clips via `just_audio` or `audioplayers`.
- **React Native / Expo:** import the JSON files directly and play MP3s with `expo-av`.

---

## Developer

- **Dr. Shamroz Tajmahal Sher Khan**
- Email: [shamrozkay@gmail.com](mailto:shamrozkay@gmail.com)
