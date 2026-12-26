/* ============================================================
   Pashto Buddy — Instant Native Audio Web App & PWA
   Loads clean curriculum JSON from ./data/*.json and plays
   silence-trimmed native Pashto MP3s via Web Audio buffer cache
   (< 20ms latency on iOS & Android!).
   ============================================================ */

(() => {
  'use strict';

  const STORAGE_KEY = 'pashto_buddy_state_v1';
  const defaultState = {
    dialect: 'soft',       // 'soft' | 'hard'
    voice: 'female',       // 'female' (Latifa) | 'male' (GulNawaz)
    theme: 'light',        // 'light' | 'dark'
    mode: 'toddler',       // 'toddler' | 'explorer' | 'scholar'
    xp: 0,
    streak: 0,
    bestQuiz: 0,
    mastered: [],
    masteredLetters: [],
    masteredGrammar: [],
    masteredDialogues: [],
    masteredPoetry: [],
    masteredStories: [],
    favorites: [],         // array of "type:id" strings e.g. "vocab:w-salam", "poetry:..."
    dailyGoal: 10,         // 5 | 10 | 20
    dailyLog: {},          // "YYYY-MM-DD" -> integer activity count
    shadowCount: 0,
    tracedLetters: [],     // array of letter chars traced on canvas
    srs: {},               // wordId -> { reps, interval, ease, due, lapses, lastRated }
    srsReviews: 0,
    slowAudio: false,
    showTranslit: true,
    activeNav: 'home',
    guidedLesson: null,
    pendingQuiz: null,
    messages: []
  };

  let state = loadState();
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const p = JSON.parse(raw);
      return {
        ...defaultState,
        ...p,
        voice: p.voice === 'male' ? 'male' : 'female',
        mastered: Array.isArray(p.mastered) ? p.mastered : [],
        masteredLetters: Array.isArray(p.masteredLetters) ? p.masteredLetters : [],
        masteredGrammar: Array.isArray(p.masteredGrammar) ? p.masteredGrammar : [],
        masteredDialogues: Array.isArray(p.masteredDialogues) ? p.masteredDialogues : [],
        masteredPoetry: Array.isArray(p.masteredPoetry) ? p.masteredPoetry : [],
        masteredStories: Array.isArray(p.masteredStories) ? p.masteredStories : [],
        favorites: Array.isArray(p.favorites) ? p.favorites : [],
        dailyGoal: [5, 10, 20].includes(Number(p.dailyGoal)) ? Number(p.dailyGoal) : 10,
        dailyLog: p.dailyLog && typeof p.dailyLog === 'object' && !Array.isArray(p.dailyLog) ? p.dailyLog : {},
        shadowCount: Number.isFinite(p.shadowCount) ? p.shadowCount : 0,
        tracedLetters: Array.isArray(p.tracedLetters) ? p.tracedLetters : [],
        srs: p.srs && typeof p.srs === 'object' ? p.srs : {},
        srsReviews: Number.isFinite(p.srsReviews) ? p.srsReviews : 0,
        messages: Array.isArray(p.messages) ? p.messages.slice(-40) : []
      };
    } catch {
      return { ...defaultState };
    }
  }
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, messages: state.messages.slice(-40) })); } catch {}
  }

  // ---- Loaded Curriculum Data ----
  let ALPHABET = [];
  let VOCAB = [];
  let STAGES = [];
  let SENTENCES = [];
  let GRAMMAR = [];
  let DIALOGUES = [];
  let POETRY = [];
  let STORIES = [];
  let VERBS = [];
  let AUDIO_META = null;

  // Map audio/... -> audio_male/... when user selects GulNawaz (male voice)
  const voiceUrl = (url) => {
    if (!url || !url.startsWith('audio/') || url.startsWith('audio/dialogues/') || url.startsWith('audio/stories/')) return url;
    return state.voice === 'male' ? url.replace(/^audio\//, 'audio_male/') : url;
  };

  // ---- Helpers ----
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tr = (item) => (state.dialect === 'hard' ? (item.hard || item.soft) : item.soft);
  const syl = (item) => (state.dialect === 'hard' ? (item.sylHard || item.sylSoft) : item.sylSoft);
  const exTr = (item) => (state.dialect === 'hard' ? (item.exHard || item.exSoft) : item.exSoft);
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  let toastTimer = null;
  function showToast(text, ms = 1900) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // ============================================================
  // INSTANT ZERO-DELAY MP3 AUDIO ENGINE (Web Audio Buffer Cache)
  // ============================================================
  let audioCtx = null;
  let audioUnlocked = false;
  const rawBufferCache = new Map();     // url -> Promise<ArrayBuffer>
  const decodedCache = new Map();       // url -> AudioBuffer
  let activeSource = null;              // current BufferSource
  let activeHtmlAudio = null;           // fallback HTMLAudioElement
  let activeSpeakingChar = null;
  let preloadedLettersCount = 0;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    return audioCtx;
  }

  function unlockAudio() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'playback') {
        navigator.audioSession.type = 'playback';
      }
    } catch {}
    const ctx = ensureAudioCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!audioUnlocked && ctx.state === 'running') {
      try {
        const b = ctx.createBuffer(1, 1, 22050);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        audioUnlocked = true;
      } catch {}
    }
  }

  function stopCurrentAudio() {
    if (activeSource) {
      try { activeSource.stop(); } catch {}
      activeSource = null;
    }
    if (activeHtmlAudio) {
      try { activeHtmlAudio.pause(); activeHtmlAudio.currentTime = 0; } catch {}
      activeHtmlAudio = null;
    }
    if (activeSpeakingChar) {
      activeSpeakingChar = null;
      document.querySelectorAll('[data-alpha-char]').forEach((el) => el.classList.remove('speaking'));
    }
  }

  async function fetchArrayBuffer(url) {
    if (rawBufferCache.has(url)) return rawBufferCache.get(url);
    const p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.arrayBuffer();
    }).catch((err) => {
      rawBufferCache.delete(url);
      throw err;
    });
    rawBufferCache.set(url, p);
    return p;
  }

  async function loadAudioBuffer(url) {
    if (decodedCache.has(url)) return decodedCache.get(url);
    const ctx = ensureAudioCtx();
    if (!ctx) return null;
    const arr = await fetchArrayBuffer(url);
    const buf = await ctx.decodeAudioData(arr.slice(0));
    decodedCache.set(url, buf);
    return buf;
  }

  function updateAudioCacheBadge() {
    const el = document.getElementById('audio-cache-status');
    if (!el || !ALPHABET.length) return;
    if (preloadedLettersCount >= ALPHABET.length) {
      el.innerHTML = `<span class="audio-dot"></span>Instant audio ready (${ALPHABET.length}/${ALPHABET.length})`;
    } else {
      el.innerHTML = `<span class="audio-dot"></span>Caching audio (${preloadedLettersCount}/${ALPHABET.length})…`;
    }
  }

  async function preloadAlphabetAudio(forceReset = false) {
    if (!ALPHABET.length) return;
    if (forceReset) preloadedLettersCount = 0;
    const activeVoiceSnap = state.voice;
    updateAudioCacheBadge();
    const batchSize = 8;
    for (let i = 0; i < ALPHABET.length; i += batchSize) {
      if (state.voice !== activeVoiceSnap) return;
      const slice = ALPHABET.slice(i, i + batchSize);
      await Promise.all(slice.map(async (l) => {
        const u = voiceUrl(l.audioLetter);
        try {
          if (audioCtx && audioCtx.state === 'running') {
            await loadAudioBuffer(u);
          } else {
            await fetchArrayBuffer(u);
          }
        } catch {}
        if (state.voice === activeVoiceSnap) preloadedLettersCount++;
      }));
      if (state.voice === activeVoiceSnap) updateAudioCacheBadge();
    }
  }

  // Play any MP3 clip with instant buffer playback (fallback to HTML5 <audio>)
  async function playClip(url, { rate = 1, label = '', highlightChar = null, onDone = null } = {}) {
    unlockAudio();
    stopCurrentAudio();

    if (label) showToast(label, rate < 0.9 ? 2600 : 1800);
    if (highlightChar) {
      activeSpeakingChar = highlightChar;
      document.querySelectorAll('[data-alpha-char]').forEach((el) => {
        el.classList.toggle('speaking', el.dataset.alphaChar === highlightChar);
      });
    }

    const done = () => {
      if (highlightChar && activeSpeakingChar === highlightChar) {
        activeSpeakingChar = null;
        document.querySelectorAll('[data-alpha-char]').forEach((el) => el.classList.remove('speaking'));
      }
      if (onDone) onDone();
    };

    const ctx = ensureAudioCtx();
    // Fast path: already decoded in memory → literally 0ms delay!
    if (ctx && ctx.state === 'running' && decodedCache.has(url)) {
      const src = ctx.createBufferSource();
      src.buffer = decodedCache.get(url);
      src.playbackRate.value = rate;
      src.connect(ctx.destination);
      src.onended = () => {
        if (activeSource === src) activeSource = null;
        done();
      };
      activeSource = src;
      src.start(0);
      return;
    }

    // Second path: decode fetched buffer (cached by browser + Service Worker)
    if (ctx && ctx.state === 'running') {
      try {
        const buf = await loadAudioBuffer(url);
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.playbackRate.value = rate;
          src.connect(ctx.destination);
          src.onended = () => {
            if (activeSource === src) activeSource = null;
            done();
          };
          activeSource = src;
          src.start(0);
          return;
        }
      } catch {}
    }

    // Third path: crisp HTML5 <audio> (also preserves pitch at slow 0.72x speed!)
    try {
      const a = new Audio(url);
      a.preservesPitch = true;
      a.playbackRate = rate;
      activeHtmlAudio = a;
      a.onended = () => { if (activeHtmlAudio === a) activeHtmlAudio = null; done(); };
      a.onerror = () => { done(); showToast('Could not load audio file (serve over http/https).'); };
      await a.play();
    } catch {
      done();
    }
  }

  function playChime(kind = 'good') {
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      if (kind === 'good') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
        osc.frequency.setValueAtTime(783.99, now + 0.16);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now); osc.stop(now + 0.33);
      } else {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(290, now);
        osc.frequency.setValueAtTime(240, now + 0.09);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now); osc.stop(now + 0.23);
      }
    } catch {}
  }

  function isBlindQuizActive() {
    return !!(quiz && !quiz.answered && (quiz.type === 'audio-word' || quiz.type === 'audio-letter' || quiz.type === 'dictation'));
  }

  function todayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function logDailyActivity(count = 1) {
    const k = todayKey();
    state.dailyLog[k] = (Number(state.dailyLog[k]) || 0) + count;
    saveState();
    window.PashtoExtras?.renderHabit?.();
  }

  function favKey(type, id) { return `${type}:${id}`; }
  function isFav(type, id) { return state.favorites.includes(favKey(type, id)); }
  function toggleFav(type, id) {
    const k = favKey(type, id);
    const idx = state.favorites.indexOf(k);
    let added = false;
    if (idx >= 0) state.favorites.splice(idx, 1);
    else { state.favorites.push(k); added = true; }
    saveState();
    showToast(added ? '★ Saved to Favorites!' : '☆ Removed from Favorites');
    return added;
  }
  function favBtnHtml(type, id, label = '') {
    const active = isFav(type, id);
    return `<button class="fav-btn ${active ? 'active' : ''}" type="button" data-fav-type="${esc(type)}" data-fav-id="${esc(id)}" aria-label="${active ? 'Remove from favorites' : 'Save to favorites'}" title="${active ? 'Saved in Favorites' : 'Save to Favorites'}">${active ? '★' : '☆'}${label ? ` ${esc(label)}` : ''}</button>`;
  }

  function speakLetter(l, opts = {}) {
    const rate = opts.slow ? 0.72 : (state.slowAudio ? 0.72 : 1.0);
    const url = voiceUrl(opts.word ? l.audioWord : l.audioLetter);
    const label = isBlindQuizActive()
      ? '🎧 Listen closely & pick the letter!'
      : (opts.word
        ? `🔊 ${l.word} (${state.dialect === 'hard' ? l.translitHard : l.translitSoft}) — ${l.meaning}`
        : `🔊 ${l.char} · ${l.name} (${state.dialect === 'hard' ? l.soundHard : l.soundSoft})`);
    playClip(url, { rate, label, highlightChar: opts.word || isBlindQuizActive() ? null : l.char, onDone: opts.onDone });
  }

  function speakWord(w, opts = {}) {
    const rate = opts.slow ? 0.74 : (state.slowAudio ? 0.78 : 1.0);
    const url = voiceUrl(opts.example && w.audioExample ? w.audioExample : w.audioWord);
    const label = isBlindQuizActive()
      ? (quiz && quiz.type === 'dictation' ? '🎧 Listen & spell the word!' : '🎧 Listen closely & pick the meaning!')
      : (opts.example ? `🔊 ${w.exPs}` : `🔊 ${w.ps} (${tr(w)})`);
    playClip(url, { rate, label, onDone: opts.onDone });
  }

  // ============================================================
  // XP, THEME, HEADER & NAVIGATION
  // ============================================================
  function getLevelInfo(xp) {
    if (xp >= 450) return { lv: 6, label: 'Pashto Poet (Fluent)' };
    if (xp >= 300) return { lv: 5, label: 'Storyteller (Explorer)' };
    if (xp >= 180) return { lv: 4, label: 'Letter Builder' };
    if (xp >= 100) return { lv: 3, label: 'Little Speaker (Age 4–5)' };
    if (xp >= 40)  return { lv: 2, label: 'Curious Kid (Age 3)' };
    return { lv: 1, label: 'Baby Steps (Age 2)' };
  }

  function addXP(pts) {
    state.xp += pts;
    const k = todayKey();
    state.dailyLog[k] = (Number(state.dailyLog[k]) || 0) + 1;
    saveState();
    updateHeader();
    window.PashtoExtras?.renderHabit?.();
  }

  function markMastered(id, pts = true) {
    if (!state.mastered.includes(id)) {
      state.mastered.push(id);
      if (pts) addXP(10);
      else saveState();
      updateHeader();
    }
  }

  function markLetterMastered(ch, pts = true) {
    if (!state.masteredLetters.includes(ch)) {
      state.masteredLetters.push(ch);
      if (pts) addXP(8);
      else saveState();
      updateHeader();
    }
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme === 'dark' ? 'dark' : 'light');
    document.getElementById('theme-toggle').textContent = state.theme === 'dark' ? '☀️' : '🌙';
  }

  function updateHeader() {
    const info = getLevelInfo(state.xp);
    document.getElementById('level-subtitle').textContent = `Lv ${info.lv} · ${info.label}`;
    document.getElementById('xp-display').textContent = state.xp;
    document.getElementById('streak-display').textContent = state.streak;
    document.getElementById('dialect-label').textContent = state.dialect === 'hard' ? 'Hard · Pakhtō' : 'Soft · Paṣhtō';

    const pct = VOCAB.length ? Math.round((state.mastered.length / VOCAB.length) * 100) : 0;
    const bar = document.getElementById('overall-progress-bar');
    const txt = document.getElementById('overall-progress-pct');
    if (bar) bar.style.width = `${pct}%`;
    if (txt) txt.textContent = `${pct}%`;

    const aPct = ALPHABET.length ? Math.round((state.masteredLetters.length / ALPHABET.length) * 100) : 0;
    const aBar = document.getElementById('alpha-progress-bar');
    const aTxt = document.getElementById('alpha-progress-text');
    if (aBar) aBar.style.width = `${aPct}%`;
    if (aTxt) aTxt.textContent = `${state.masteredLetters.length}/${ALPHABET.length}`;

    const gPct = GRAMMAR.length ? Math.round((state.masteredGrammar.length / GRAMMAR.length) * 100) : 0;
    const gBar = document.getElementById('grammar-progress-bar');
    const gTxt = document.getElementById('grammar-progress-text');
    if (gBar) gBar.style.width = `${gPct}%`;
    if (gTxt) gTxt.textContent = `${state.masteredGrammar.length}/${GRAMMAR.length}`;

    const sPct = STORIES.length ? Math.round((state.masteredStories.length / STORIES.length) * 100) : 0;
    const sBar = document.getElementById('story-progress-bar');
    const sTxt = document.getElementById('story-progress-text');
    if (sBar) sBar.style.width = `${sPct}%`;
    if (sTxt) sTxt.textContent = `${state.masteredStories.length}/${STORIES.length}`;

    const dPct = DIALOGUES.length ? Math.round((state.masteredDialogues.length / DIALOGUES.length) * 100) : 0;
    const dBar = document.getElementById('dlg-progress-bar');
    const dTxt = document.getElementById('dlg-progress-text');
    if (dBar) dBar.style.width = `${dPct}%`;
    if (dTxt) dTxt.textContent = `${state.masteredDialogues.length}/${DIALOGUES.length}`;

    const pPct = POETRY.length ? Math.round((state.masteredPoetry.length / POETRY.length) * 100) : 0;
    const pBar = document.getElementById('poetry-progress-bar');
    const pTxt = document.getElementById('poetry-progress-text');
    if (pBar) pBar.style.width = `${pPct}%`;
    if (pTxt) pTxt.textContent = `${state.masteredPoetry.length}/${POETRY.length}`;

    const dueBadge = document.getElementById('nav-due-badge');
    if (dueBadge && VOCAB.length) {
      const dueCount = getDueIds().length;
      dueBadge.textContent = dueCount > 99 ? '99+' : String(dueCount);
      dueBadge.classList.toggle('hidden', dueCount === 0);
    }

    const vIcon = document.getElementById('voice-icon');
    const vLbl = document.getElementById('voice-label');
    if (vIcon) vIcon.textContent = state.voice === 'male' ? '👨' : '👩';
    if (vLbl) vLbl.textContent = state.voice === 'male' ? ' GulNawaz' : ' Latifa';

    const mAlpha = document.getElementById('metric-alpha');
    const mVocab = document.getElementById('metric-vocab');
    const mClips = document.getElementById('metric-clips');
    const mGram = document.getElementById('metric-grammar');
    const dClips = document.getElementById('deploy-clip-count');
    if (mAlpha && ALPHABET.length) mAlpha.textContent = ALPHABET.length;
    if (mVocab && VOCAB.length) mVocab.textContent = VOCAB.length;
    if (mGram && GRAMMAR.length) mGram.textContent = GRAMMAR.length;
    if (AUDIO_META && AUDIO_META.clips) {
      if (mClips) mClips.textContent = AUDIO_META.clips;
      if (dClips) dClips.textContent = AUDIO_META.totalClipFiles || AUDIO_META.clips;
    }

    document.querySelectorAll('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === state.mode);
    });
    const slowBtn = document.getElementById('alpha-slow-toggle');
    if (slowBtn) {
      slowBtn.textContent = state.slowAudio ? '🐢 Slow: On (0.72×)' : '🐢 Slow: Off';
      slowBtn.classList.toggle('btn-primary', state.slowAudio);
    }
  }

  function navigate(view) {
    if (view !== 'alpha' && playAllRunning) stopAllAlphabet();
    if (view !== 'dialogues' && dlgPlaying) stopDialoguePlay();
    if (view !== 'poetry' && poetryPlaying) stopPoetryPlay();
    state.activeNav = view;
    saveState();
    ['home', 'alpha', 'path', 'grammar', 'stories', 'dialogues', 'poetry', 'chat', 'cards', 'quiz', 'deploy'].forEach((v) => {
      const el = document.getElementById(`view-${v}`);
      if (el) el.classList.toggle('hidden', v !== view);
    });
    document.querySelectorAll('.nav-link').forEach((b) => {
      const active = b.dataset.nav === view;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (view === 'home') renderHome();
    if (view === 'alpha') { renderAlphabet(); if (preloadedLettersCount === 0) preloadAlphabetAudio(); }
    if (view === 'path') renderPath();
    if (view === 'grammar') renderGrammar();
    if (view === 'dialogues') renderDialogues();
    if (view === 'poetry') renderPoetry();
    if (view === 'chat') { renderQuickChips(); renderChat(); }
    if (view === 'cards') renderCards();
    if (view === 'quiz') updateQuizStats();
    if (view === 'deploy') renderDeploy();
    window.PashtoExtras?.onNavigate?.(view);
  }

  // ============================================================
  // 1. HOME (LANDING PAGE + WORD OF THE DAY)
  // ============================================================
  const WOTD_CURATED = [
    { wordId: 'w-zra', poetryId: 'poet-khushal-lovers', poemLineId: 'pk-lv-4', dlgId: 'dlg-dinner', dlgLineId: 'd6-5' },
    { wordId: 'w-meena', poetryId: 'poet-khushal-lovers', poemLineId: 'pk-lv-3', dlgId: 'dlg-wedding', dlgLineId: 'd9-6' },
    { wordId: 'w-oba', poetryId: 'tappa-cliff-flower', poemLineId: 'tp-cf-2', dlgId: 'dlg-clinic', dlgLineId: 'd7-5' },
    { wordId: 'w-starga', poetryId: 'tappa-candle', poemLineId: 'tp-cn-1', dlgId: 'dlg-bazaar', dlgLineId: 'd2-6' },
    { wordId: 'w-las', poetryId: 'tappa-rose', poemLineId: 'tp-rs-2', dlgId: 'dlg-directions', dlgLineId: 'd5-4' },
    { wordId: 'w-sar', poetryId: 'song-sar-zama', poemLineId: 'sg-sz-1', dlgId: 'dlg-clinic', dlgLineId: 'd7-2' },
    { wordId: 'w-baran', poetryId: 'tappa-spring', poemLineId: 'tp-sp-1', dlgId: 'dlg-weather', dlgLineId: 'd10-2' },
    { wordId: 'w-tor', poetryId: 'song-larsha-pekhawar', poemLineId: 'sg-lp-1', dlgId: 'dlg-weather', dlgLineId: 'd10-4' },
    { wordId: 'w-dre', poetryId: 'song-larsha-pekhawar', poemLineId: 'sg-lp-2', dlgId: 'dlg-chaikhana', dlgLineId: 'd3-2' },
    { wordId: 'w-kha', poetryId: 'poet-rahman-world-good', poemLineId: 'pr-wg-1', dlgId: 'dlg-elders', dlgLineId: 'd1-4' },
    { wordId: 'w-kor', poetryId: 'poet-rahman-flowers', poemLineId: 'pr-fl-1', dlgId: 'dlg-phone', dlgLineId: 'd8-5' },
    { wordId: 'w-chay', poetryId: 'poet-rahman-tree', poemLineId: 'pr-tr-1', dlgId: 'dlg-chaikhana', dlgLineId: 'd3-2' }
  ];

  function getTodayWotdIndex() {
    const now = new Date();
    const dayKey = now.getFullYear() * 372 + now.getMonth() * 31 + now.getDate();
    return dayKey % WOTD_CURATED.length;
  }
  let wotdOffset = 0;

  function getActiveWotd() {
    const idx = (getTodayWotdIndex() + wotdOffset) % WOTD_CURATED.length;
    return WOTD_CURATED[idx];
  }

  function renderWotd() {
    const host = document.getElementById('home-wotd');
    if (!host || !VOCAB.length) return;
    const entry = getActiveWotd();
    const w = VOCAB.find((v) => v.id === entry.wordId);
    if (!w) return;
    const poem = POETRY.find((p) => p.id === entry.poetryId);
    const pLine = poem && poem.lines.find((l) => l.id === entry.poemLineId);
    const dlg = DIALOGUES.find((d) => d.id === entry.dlgId);
    const dLine = dlg && dlg.lines.find((l) => l.id === entry.dlgLineId);
    const learned = state.mastered.includes(w.id);
    const inQueue = !!state.srs[w.id] && state.srs[w.id].due <= Date.now();
    const dateLabel = wotdOffset === 0
      ? new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
      : `Bonus pick #${wotdOffset}`;

    host.innerHTML = `
      <article class="card wotd-card">
        <div class="wotd-main">
          <div>
            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:10px;">
              <span class="stage-badge" style="background:var(--primary-soft); color:var(--primary);">📅 ${esc(dateLabel)}</span>
              <span class="stage-badge">${esc(w.cat)}</span>
            </div>
            <div class="wotd-word-row">
              <span class="wotd-emoji">${w.emoji}</span>
              <div>
                <div class="ps wotd-ps" lang="ps">${esc(w.ps)}</div>
                <div class="mono wotd-tr">${esc(tr(w))} <span style="color:var(--ink-subtle);">(${esc(syl(w).join(' • '))})</span></div>
                <div class="wotd-en">${esc(w.en)}</div>
              </div>
            </div>
            <p style="margin:12px 0 0; font-size:0.86rem; color:var(--ink-muted);">💡 ${esc(w.tip)}</p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
            <button class="btn btn-sm btn-primary" data-speak-id="${w.id}" type="button">🔊 Hear Word</button>
            <button class="btn btn-sm" type="button" data-shadow-url="${esc(w.audioWord)}" data-shadow-text="${esc(w.ps)}" data-shadow-tr="${esc(tr(w))}" data-shadow-en="${esc(w.en)}">🎙️ Shadow</button>
            <button class="btn btn-sm ${inQueue ? 'btn-done' : ''}" data-add-srs="${w.id}" type="button">${inQueue ? '⏰ In SM-2 Queue' : '🧠 Add to Review'}</button>
            <button class="btn btn-sm ${learned ? 'btn-done' : ''}" data-learn-id="${w.id}" type="button">${learned ? '✓ Learned' : 'Mark Learned'}</button>
            ${favBtnHtml('vocab', w.id)}
          </div>
        </div>

        <div class="wotd-links">
          ${poem && pLine ? `
            <div class="wotd-context">
              <div class="wotd-context-head">
                <span>${poem.icon} In ${esc(poem.category)} · ${esc(poem.title)}</span>
                <span>${esc(poem.author)}</span>
              </div>
              <div class="ps wotd-context-ps" dir="rtl" lang="ps">${esc(pLine.ps)}</div>
              <div class="mono" style="font-size:0.76rem; color:var(--primary);">${esc(state.dialect === 'hard' ? pLine.hard : pLine.soft)}</div>
              <div class="wotd-context-en">${esc(pLine.en)}</div>
              <div class="wotd-context-actions">
                <button class="btn btn-xs btn-primary" data-play-url="${esc(pLine.audio)}" data-play-label="${esc(poem.title)}" type="button">🔊 Hear Verse</button>
                <button class="btn btn-xs" data-open-poetry="${esc(poem.id)}" type="button">Open Poem →</button>
              </div>
            </div>
          ` : ''}
          ${dlg && dLine ? `
            <div class="wotd-context">
              <div class="wotd-context-head">
                <span>${dlg.icon} In Dialogue · ${esc(dlg.title)}</span>
                <span>${dLine.voice === 'female' ? '👩' : '👨'} ${esc(dLine.speaker)}</span>
              </div>
              <div class="ps wotd-context-ps" dir="rtl" lang="ps">${esc(dLine.ps)}</div>
              <div class="mono" style="font-size:0.76rem; color:var(--primary);">${esc(state.dialect === 'hard' ? dLine.hard : dLine.soft)}</div>
              <div class="wotd-context-en">${esc(dLine.en)}</div>
              <div class="wotd-context-actions">
                <button class="btn btn-xs btn-primary" data-play-raw-url="${esc(dLine.audio)}" data-play-label="${esc(dLine.speaker + ' — ' + dlg.title)}" type="button">🔊 Hear Line</button>
                <button class="btn btn-xs" data-open-dlg="${esc(dlg.id)}" type="button">Open Dialogue →</button>
              </div>
            </div>
          ` : ''}
        </div>
      </article>
    `;
  }

  function renderHome() {
    renderWotd();
    const featuredChars = ['ا', 'ب', 'پ', 'ټ', 'ښ', 'ږ'];
    const sb = document.getElementById('home-soundboard');
    sb.innerHTML = featuredChars.map((ch) => {
      const l = ALPHABET.find((x) => x.char === ch);
      if (!l) return '';
      return `
        <button class="sound-tile" type="button" data-speak-letter="${esc(l.char)}">
          <div class="ps" lang="ps">${esc(l.char)}</div>
          <div class="label">${esc(l.name.split(' ')[0])}</div>
          <div class="play-hint">🔊 Tap</div>
        </button>
      `;
    }).join('');

    const hs = document.getElementById('home-stages');
    hs.innerHTML = STAGES.map((stage) => {
      const total = stage.isLettersStage ? ALPHABET.length : stage.wordIds.length;
      const done = stage.isLettersStage ? state.masteredLetters.length : stage.wordIds.filter((id) => state.mastered.includes(id)).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      return `
        <article class="card stage-card">
          <div>
            <span class="stage-badge">${esc(stage.badge)}</span>
            <h3>${esc(stage.title)}</h3>
            <p>${esc(stage.desc)}</p>
          </div>
          <div>
            <div class="progress-row" style="margin-bottom:10px;">
              <div class="progress-track"><div class="progress-fill ${pct === 100 ? 'green' : ''}" style="width:${pct}%"></div></div>
              <span class="mono">${done}/${total}</span>
            </div>
            <div class="stage-actions">
              <button class="btn btn-sm btn-primary" type="button" data-open-stage="${stage.id}">${stage.isLettersStage ? '🔊 Open Alphabet' : 'Start Stage'}</button>
              <button class="btn btn-sm" type="button" data-chat-stage="${stage.id}">Tutor Bot</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  // ============================================================
  // 2. FULL 44-LETTER ALPHABET
  // ============================================================
  let alphaFilter = 'all';
  let alphaSelectedChar = 'ا';
  let playAllRunning = false;
  let playAllTimer = null;

  function getFilteredAlphabet() {
    return alphaFilter === 'all' ? ALPHABET : ALPHABET.filter((l) => l.group === alphaFilter);
  }

  function getLetterForms(l) {
    const ch = l.char;
    if (ch === 'ۍ') return [{ label: 'Alone', form: ch }, { label: 'End', form: 'ـ' + ch }];
    if (ch === 'ئ') return [{ label: 'Alone', form: ch }, { label: 'Middle', form: 'ـ' + ch + 'ـ' }, { label: 'End', form: 'ـ' + ch }];
    if (l.nonJoin) return [{ label: 'Alone', form: ch }, { label: 'Start', form: ch }, { label: 'Middle', form: 'ـ' + ch }, { label: 'End', form: 'ـ' + ch }];
    return [{ label: 'Alone', form: ch }, { label: 'Start', form: ch + 'ـ' }, { label: 'Middle', form: 'ـ' + ch + 'ـ' }, { label: 'End', form: 'ـ' + ch }];
  }

  function renderAlphabet() {
    updateHeader();
    updateAudioCacheBadge();

    const filters = [
      { id: 'all', label: `All (${ALPHABET.length})` },
      { id: 'unique', label: `⭐ Unique Pashto (${ALPHABET.filter((l) => l.group === 'unique').length})` },
      { id: 'ye', label: `✨ 5 Yē Endings (${ALPHABET.filter((l) => l.group === 'ye').length})` },
      { id: 'basic', label: `Core (${ALPHABET.filter((l) => l.group === 'basic').length})` }
    ];
    document.getElementById('alpha-filters').innerHTML = filters.map((f) =>
      `<button class="chip ${f.id === alphaFilter ? 'active' : ''}" type="button" data-alpha-filter="${f.id}">${esc(f.label)}</button>`
    ).join('');

    const list = getFilteredAlphabet();
    if (!list.some((l) => l.char === alphaSelectedChar)) alphaSelectedChar = list[0]?.char || 'ا';

    document.getElementById('alpha-grid').innerHTML = list.map((l) => {
      const sel = l.char === alphaSelectedChar;
      const done = state.masteredLetters.includes(l.char);
      const spk = activeSpeakingChar === l.char;
      const star = l.group === 'unique' ? '⭐' : (l.group === 'ye' ? '✨' : '');
      return `
        <button class="alpha-tile ${sel ? 'selected' : ''} ${spk ? 'speaking' : ''}" type="button" data-alpha-char="${esc(l.char)}" aria-label="${esc(l.name)}">
          ${star ? `<span class="mark-star" aria-hidden="true">${star}</span>` : ''}
          ${done ? `<span class="mark-check" aria-label="Learned">✓</span>` : ''}
          <div class="ps" lang="ps">${esc(l.char)}</div>
          <div class="ltr-name">${esc(l.name.split(' ')[0])}</div>
        </button>
      `;
    }).join('');

    const idx = Math.max(0, list.findIndex((l) => l.char === alphaSelectedChar));
    const l = list[idx];
    if (!l) return;
    const isHard = state.dialect === 'hard';
    const sound = isHard ? l.soundHard : l.soundSoft;
    const wordTr = isHard ? l.translitHard : l.translitSoft;
    const learned = state.masteredLetters.includes(l.char);
    const forms = getLetterForms(l);
    const groupName = l.group === 'unique' ? '⭐ Unique Pashto' : (l.group === 'ye' ? '✨ 5 Yē Endings' : 'Core Letter');

    document.getElementById('alpha-spotlight').innerHTML = `
      <div class="spot-layout">
        <button class="spot-glyph-btn" id="alpha-big-glyph" type="button" title="Tap to hear letter">
          <span class="ps" lang="ps">${esc(l.char)}</span>
        </button>
        <div>
          <div class="spot-name-row">
            <h3>${esc(l.name)}</h3>
            <span class="ps" style="font-size:1.3rem; color:var(--ink-muted);" lang="ps">(${esc(l.namePs)})</span>
            <span class="stage-badge">${groupName}</span>
          </div>
          <div class="spot-sound mono">Sound (${state.dialect}): ${esc(sound)}</div>
          <p class="spot-tip">👅 ${esc(l.tip)}</p>
          <div class="spot-controls">
            <button class="btn btn-sm btn-primary" id="alpha-hear-btn" type="button">🔊 Hear Letter</button>
            <button class="btn btn-sm" id="alpha-slow-btn" type="button">🐢 Slow</button>
            <button class="btn btn-sm" type="button" data-trace-char="${esc(l.char)}">✍️ Trace</button>
            <button class="btn btn-sm" type="button" data-shadow-url="${esc(l.audioLetter)}" data-shadow-text="${esc(l.char)}" data-shadow-tr="${esc(sound)}" data-shadow-en="${esc(l.name)}">🎙️ Shadow</button>
            <button class="btn btn-sm ${learned ? 'btn-done' : ''}" id="alpha-learn-btn" type="button">${learned ? '✓ Learned' : 'Mark Learned (+8 XP)'}</button>
            ${favBtnHtml('letter', l.char)}
          </div>
        </div>
        <div class="spot-side">
          <div class="spot-box">
            <div style="font-size:0.72rem; color:var(--ink-muted); margin-bottom:4px;">Example Word</div>
            <div class="word-ex-row">
              <div class="word-ex-main">
                <span style="font-size:1.55rem;" aria-hidden="true">${l.emoji}</span>
                <div>
                  <div class="ps" lang="ps">${esc(l.word)}</div>
                  <div style="font-size:0.78rem;"><span class="mono" style="color:var(--primary);">${esc(wordTr)}</span> · ${esc(l.meaning)}</div>
                </div>
              </div>
              <button class="btn btn-xs" id="alpha-word-btn" type="button">🔊 Word</button>
            </div>
          </div>
          <div class="spot-box">
            <div style="display:flex; justify-content:space-between; font-size:0.72rem; color:var(--ink-muted);">
              <span>Writing Shapes</span>
              <span>${l.nonJoin ? 'Right-joining only' : 'Joins both sides'}</span>
            </div>
            <div class="shapes-grid" style="grid-template-columns: repeat(${forms.length}, minmax(0,1fr));">
              ${forms.map((f) => `<div class="shape-cell"><div class="ps" lang="ps">${esc(f.form)}</div><small>${f.label}</small></div>`).join('')}
            </div>
          </div>
        </div>
      </div>
      <div class="spot-nav">
        <button class="btn btn-xs" id="alpha-prev-btn" type="button">← Previous</button>
        <span class="mono">Letter ${idx + 1} / ${list.length} (Alphabet #${l.order}/44)</span>
        <button class="btn btn-xs" id="alpha-next-btn" type="button">Next →</button>
      </div>
    `;

    document.getElementById('alpha-big-glyph').onclick = () => speakLetter(l);
    document.getElementById('alpha-hear-btn').onclick = () => speakLetter(l);
    document.getElementById('alpha-slow-btn').onclick = () => speakLetter(l, { slow: true });
    document.getElementById('alpha-word-btn').onclick = () => speakLetter(l, { word: true });
    document.getElementById('alpha-learn-btn').onclick = () => { markLetterMastered(l.char, true); playChime('good'); renderAlphabet(); };
    document.getElementById('alpha-prev-btn').onclick = () => {
      stopAllAlphabet();
      const prev = list[(idx - 1 + list.length) % list.length];
      alphaSelectedChar = prev.char; renderAlphabet(); speakLetter(prev);
    };
    document.getElementById('alpha-next-btn').onclick = () => {
      stopAllAlphabet();
      const next = list[(idx + 1) % list.length];
      alphaSelectedChar = next.char; renderAlphabet(); speakLetter(next);
    };
  }

  function stopAllAlphabet() {
    playAllRunning = false;
    clearTimeout(playAllTimer);
    stopCurrentAudio();
    const btn = document.getElementById('alpha-play-all-btn');
    if (btn) btn.textContent = '▶ Play All (ABC)';
  }

  function playAllAlphabet() {
    if (playAllRunning) { stopAllAlphabet(); return; }
    const list = getFilteredAlphabet();
    if (!list.length) return;
    unlockAudio();
    playAllRunning = true;
    document.getElementById('alpha-play-all-btn').textContent = '⏹ Stop ABC';
    let i = Math.max(0, list.findIndex((l) => l.char === alphaSelectedChar));
    const step = () => {
      if (!playAllRunning) return;
      if (i >= list.length) { stopAllAlphabet(); playChime('good'); showToast('🎉 Alphabet complete!'); return; }
      const l = list[i++];
      alphaSelectedChar = l.char;
      renderAlphabet();
      const tile = document.querySelector(`[data-alpha-char="${CSS.escape(l.char)}"]`);
      if (tile) tile.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      speakLetter(l, {
        onDone: () => {
          if (playAllRunning) playAllTimer = setTimeout(step, 260);
        }
      });
    };
    step();
  }

  // ============================================================
  // 3. LEARNING PATH
  // ============================================================
  function renderPath() {
    const listEl = document.getElementById('path-list');
    const detailEl = document.getElementById('lesson-detail');
    listEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    updateHeader();

    listEl.innerHTML = STAGES.map((stage) => {
      const total = stage.isLettersStage ? ALPHABET.length : stage.wordIds.length;
      const done = stage.isLettersStage ? state.masteredLetters.length : stage.wordIds.filter((id) => state.mastered.includes(id)).length;
      const pct = total ? Math.round((done / total) * 100) : 0;
      return `
        <article class="card stage-card">
          <div>
            <span class="stage-badge">${esc(stage.badge)}</span>
            <h3>${esc(stage.title)}</h3>
            <p>${esc(stage.desc)}</p>
          </div>
          <div>
            <div class="progress-row" style="margin-bottom:10px;">
              <div class="progress-track"><div class="progress-fill ${pct === 100 ? 'green' : ''}" style="width:${pct}%"></div></div>
              <span class="mono">${done}/${total}</span>
            </div>
            <div class="stage-actions">
              <button class="btn btn-sm btn-primary" type="button" data-open-stage="${stage.id}">${stage.isLettersStage ? '🔊 Open Alphabet' : 'Explore Words'}</button>
              <button class="btn btn-sm" type="button" data-chat-stage="${stage.id}">Practice in Chat</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function openStage(stageId) {
    const stage = STAGES.find((s) => s.id === stageId);
    if (!stage) return;
    if (stage.isLettersStage) { navigate('alpha'); return; }
    navigate('path');
    document.getElementById('path-list').classList.add('hidden');
    const detail = document.getElementById('lesson-detail');
    detail.classList.remove('hidden');
    const words = stage.wordIds.map((id) => VOCAB.find((v) => v.id === id)).filter(Boolean);
    detail.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin-bottom:16px;">
        <button class="btn btn-sm" id="back-to-path" type="button">← All Stages</button>
        <button class="btn btn-sm btn-primary" data-chat-stage="${stage.id}" type="button">💬 Practice Stage ${stage.id} in Chat</button>
      </div>
      <h3 style="margin:0 0 4px; font-size:1.3rem;">${esc(stage.badge)} — ${esc(stage.title)}</h3>
      <p style="margin:0 0 18px; color:var(--ink-muted); font-size:0.9rem;">${esc(stage.desc)}</p>
      <div class="words-grid">
        ${words.map((w) => {
          const learned = state.mastered.includes(w.id);
          return `
            <article class="card word-card">
              <div>
                <div class="word-card-top">
                  <div class="word-card-main">
                    <span class="word-emoji" aria-hidden="true">${w.emoji}</span>
                    <div>
                      <div class="ps ps-big" lang="ps">${esc(w.ps)}</div>
                      <div class="word-tr mono">${esc(tr(w))}</div>
                      <div class="word-en">${esc(w.en)}</div>
                    </div>
                  </div>
                  <div style="display:flex; gap:6px; align-items:center;">
                    <button class="btn btn-xs" data-speak-id="${w.id}" type="button">🔊 Hear</button>
                    <button class="btn btn-xs" type="button" data-shadow-url="${esc(w.audioWord)}" data-shadow-text="${esc(w.ps)}" data-shadow-tr="${esc(tr(w))}" data-shadow-en="${esc(w.en)}" title="Record & compare">🎙️</button>
                    ${favBtnHtml('vocab', w.id)}
                  </div>
                </div>
                <p class="word-tip" style="margin-top:8px;">💡 ${esc(w.tip)}</p>
              </div>
              <div class="word-ex">
                ${w.exPs ? `<button class="btn btn-xs" data-speak-ex="${w.id}" type="button" title="Hear example sentence">🔊 <span class="ps" lang="ps">${esc(w.exPs)}</span></button>` : `<span style="font-size:0.76rem; color:var(--ink-muted);">📜 Traditional proverb (متل)</span>`}
                <button class="btn btn-xs ${learned ? 'btn-done' : ''}" data-learn-id="${w.id}" type="button">${learned ? '✓ Learned' : 'Got it (+10)'}</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
    document.getElementById('back-to-path').onclick = renderPath;
  }

  // ============================================================
  // 3B. INTERACTIVE GRAMMAR HUB
  // ============================================================
  let grammarFilter = 'All';

  function markGrammarMastered(id, pts = true) {
    if (!state.masteredGrammar.includes(id)) {
      state.masteredGrammar.push(id);
      if (pts) addXP(12);
      else saveState();
      updateHeader();
    }
  }

  function renderGrammar() {
    updateHeader();
    const listEl = document.getElementById('grammar-list');
    const detailEl = document.getElementById('grammar-detail');
    const filtersEl = document.getElementById('grammar-filters');
    if (!listEl || !detailEl || !filtersEl) return;

    listEl.classList.remove('hidden');
    filtersEl.classList.remove('hidden');
    detailEl.classList.add('hidden');

    const levels = ['All', 'Beginner', 'Intermediate', 'Advanced'];
    filtersEl.innerHTML = levels.map((lv) => {
      const count = lv === 'All' ? GRAMMAR.length : GRAMMAR.filter((g) => g.level === lv).length;
      return `<button class="chip ${grammarFilter === lv ? 'active' : ''}" type="button" data-gram-filter="${lv}">${lv} (${count})</button>`;
    }).join('');

    const items = grammarFilter === 'All' ? GRAMMAR : GRAMMAR.filter((g) => g.level === grammarFilter);
    listEl.innerHTML = items.map((g) => {
      const done = state.masteredGrammar.includes(g.id);
      const lvCls = g.level.toLowerCase();
      return `
        <article class="card grammar-card">
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span class="level-pill ${lvCls}">${esc(g.level)}</span>
              ${done ? '<span class="stage-badge" style="background:var(--success-soft); color:var(--success);">✓ Completed</span>' : `<span class="mono" style="font-size:0.74rem; color:var(--ink-subtle);">Lesson ${g.order}/${GRAMMAR.length}</span>`}
            </div>
            <h3>${g.icon} ${esc(g.title)} <span class="ps" style="font-size:0.95rem; color:var(--primary); font-weight:600;" lang="ps">(${esc(g.psTag)})</span></h3>
            <p>${esc(g.summary)}</p>
          </div>
          <div class="stage-actions">
            <button class="btn btn-sm btn-primary" type="button" data-open-gram="${esc(g.id)}">Study Lesson →</button>
            <span style="font-size:0.76rem; color:var(--ink-muted);">🔊 ${g.examples.length} audio examples</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function openGrammarLesson(id) {
    const g = GRAMMAR.find((x) => x.id === id);
    if (!g) return;
    document.getElementById('grammar-list').classList.add('hidden');
    document.getElementById('grammar-filters').classList.add('hidden');
    const detailEl = document.getElementById('grammar-detail');
    detailEl.classList.remove('hidden');

    const idx = GRAMMAR.findIndex((x) => x.id === id);
    const prev = idx > 0 ? GRAMMAR[idx - 1] : null;
    const next = idx < GRAMMAR.length - 1 ? GRAMMAR[idx + 1] : null;
    const done = state.masteredGrammar.includes(g.id);
    const lvCls = g.level.toLowerCase();

    detailEl.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin-bottom:14px;">
        <button class="btn btn-sm" id="back-to-grammar" type="button">← All Grammar Lessons</button>
        <button class="btn btn-sm ${done ? 'btn-done' : 'btn-primary'}" id="gram-complete-btn" type="button">${done ? '✓ Lesson Completed' : 'Mark Lesson Done (+12 XP)'}</button>
      </div>
      <article class="card grammar-lesson">
        <div>
          <span class="level-pill ${lvCls}">${esc(g.level)} · Lesson ${g.order}/${GRAMMAR.length}</span>
          <h3 style="margin:8px 0 4px; font-size:1.45rem; font-weight:800;">${g.icon} ${esc(g.title)} <span class="ps" style="color:var(--primary); font-size:1.2rem;" lang="ps">(${esc(g.psTag)})</span></h3>
          <p style="margin:0; color:var(--ink-muted); font-size:0.95rem;">${esc(g.summary)}</p>
        </div>

        <div>
          <h4 style="margin:0 0 8px; font-size:0.92rem; text-transform:uppercase; letter-spacing:0.04em; color:var(--ink-muted);">Key Rules</h4>
          <ul class="grammar-rules">
            ${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}
          </ul>
        </div>

        ${g.table ? `
          <div>
            <h4 style="margin:0 0 8px; font-size:0.92rem; text-transform:uppercase; letter-spacing:0.04em; color:var(--ink-muted);">Quick Reference Table</h4>
            <div class="grammar-table-wrap">
              <table class="grammar-table">
                <thead><tr>${g.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
                <tbody>
                  ${g.table.rows.map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}
                </tbody>
              </table>
            </div>
          </div>
        ` : ''}

        <div>
          <h4 style="margin:0 0 8px; font-size:0.92rem; text-transform:uppercase; letter-spacing:0.04em; color:var(--ink-muted);">Native Audio Examples</h4>
          <div class="grammar-examples">
            ${g.examples.map((ex) => `
              <div class="grammar-ex-card">
                <div class="grammar-ex-top">
                  <div>
                    <div class="ps" style="font-size:1.35rem; font-weight:700;" lang="ps">${esc(ex.ps)}</div>
                    <div class="mono word-tr" style="font-size:0.78rem;">${esc(state.dialect === 'hard' ? (ex.hard || ex.soft) : ex.soft)}</div>
                  </div>
                  <button class="btn btn-xs btn-primary" type="button" data-play-url="${esc(ex.audio)}" data-play-label="${esc('🔊 ' + ex.ps)}">🔊 Hear</button>
                </div>
                <div style="font-size:0.86rem; font-weight:700;">${esc(ex.en)}</div>
                <div style="font-size:0.76rem; color:var(--ink-muted);">💡 ${esc(ex.note)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        ${g.quiz ? `
          <div class="grammar-quiz-box">
            <div style="font-size:0.8rem; font-weight:700; color:var(--primary); text-transform:uppercase; letter-spacing:0.04em;">Quick Self-Check</div>
            <div style="font-size:0.95rem; font-weight:700;">${esc(g.quiz.prompt)}</div>
            <div class="grammar-quiz-opts">
              ${g.quiz.options.map((opt, i) => `<button class="choice-btn" type="button" data-gram-ans="${i}">${esc(opt)}</button>`).join('')}
            </div>
            <div id="gram-quiz-fb" class="hidden"></div>
          </div>
        ` : ''}

        <div class="spot-nav" style="margin-top:4px;">
          ${prev ? `<button class="btn btn-xs" type="button" data-open-gram="${esc(prev.id)}">← ${esc(prev.title)}</button>` : '<span></span>'}
          ${next ? `<button class="btn btn-xs btn-primary" type="button" data-open-gram="${esc(next.id)}">Next: ${esc(next.title)} →</button>` : `<button class="btn btn-xs btn-primary" type="button" data-nav="quiz">Try Sentence Quiz →</button>`}
        </div>
      </article>
    `;

    document.getElementById('back-to-grammar').onclick = renderGrammar;
    document.getElementById('gram-complete-btn').onclick = () => {
      markGrammarMastered(g.id, true);
      playChime('good');
      openGrammarLesson(g.id);
    };
    if (g.quiz) {
      detailEl.querySelectorAll('[data-gram-ans]').forEach((btn) => {
        btn.onclick = () => {
          const picked = Number(btn.dataset.gramAns);
          const ok = picked === g.quiz.answerIndex;
          detailEl.querySelectorAll('[data-gram-ans]').forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.gramAns) === g.quiz.answerIndex) b.classList.add('correct');
            else if (b === btn && !ok) b.classList.add('wrong');
          });
          if (ok) { markGrammarMastered(g.id, false); addXP(15); state.streak++; playChime('good'); }
          else playChime('oops');
          const fb = document.getElementById('gram-quiz-fb');
          fb.className = `feedback-bar ${ok ? 'ok' : 'miss'}`;
          fb.innerHTML = `<span><strong>${ok ? (state.dialect === 'hard' ? '🎉 Ḍēr kha!' : '🎉 Ḍēr ṣha!') : '🌱 Good try!'}</strong> ${esc(g.quiz.explain)}</span>`;
        };
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ============================================================
  // 3C. INTERACTIVE DIALOGUES HUB (DUAL-VOICE CONVERSATIONS)
  // ============================================================
  let dlgPlaying = false;
  let dlgTimer = null;
  let dlgHideHints = false;

  function markDialogueMastered(id, pts = true) {
    if (!state.masteredDialogues.includes(id)) {
      state.masteredDialogues.push(id);
      if (pts) addXP(15);
      else saveState();
      updateHeader();
    }
  }

  function stopDialoguePlay() {
    dlgPlaying = false;
    clearTimeout(dlgTimer);
    stopCurrentAudio();
    document.querySelectorAll('.dlg-bubble').forEach((el) => el.classList.remove('playing'));
    const btn = document.getElementById('dlg-play-all');
    if (btn) btn.textContent = '▶ Play Full Conversation';
  }

  function renderDialogues() {
    stopDialoguePlay();
    updateHeader();
    const listEl = document.getElementById('dlg-list');
    const detailEl = document.getElementById('dlg-detail');
    if (!listEl || !detailEl) return;
    listEl.classList.remove('hidden');
    detailEl.classList.add('hidden');

    listEl.innerHTML = DIALOGUES.map((d) => {
      const done = state.masteredDialogues.includes(d.id);
      const lvCls = d.level.toLowerCase();
      return `
        <article class="card dialogue-card">
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span class="level-pill ${lvCls}">${esc(d.level)}</span>
              ${done ? '<span class="stage-badge" style="background:var(--success-soft); color:var(--success);">✓ Completed</span>' : `<span class="mono" style="font-size:0.74rem; color:var(--ink-subtle);">${d.lines.length} lines</span>`}
            </div>
            <h3>${d.icon} ${esc(d.title)} <span class="ps" style="font-size:0.95rem; color:var(--primary); font-weight:600;" lang="ps">(${esc(d.psTitle)})</span></h3>
            <p>${esc(d.setting)}</p>
          </div>
          <div class="stage-actions">
            <button class="btn btn-sm btn-primary" type="button" data-open-dlg="${esc(d.id)}">Listen &amp; Practice →</button>
            <span style="font-size:0.76rem; color:var(--ink-muted);">👩 + 👨 Dual Voice</span>
          </div>
        </article>
      `;
    }).join('');
  }

  function openDialogue(id) {
    const d = DIALOGUES.find((x) => x.id === id);
    if (!d) return;
    stopDialoguePlay();
    document.getElementById('dlg-list').classList.add('hidden');
    const detailEl = document.getElementById('dlg-detail');
    detailEl.classList.remove('hidden');

    const idx = DIALOGUES.findIndex((x) => x.id === id);
    const prev = idx > 0 ? DIALOGUES[idx - 1] : null;
    const next = idx < DIALOGUES.length - 1 ? DIALOGUES[idx + 1] : null;
    const done = state.masteredDialogues.includes(d.id);

    detailEl.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin-bottom:14px;">
        <button class="btn btn-sm" id="back-to-dlg" type="button">← All Dialogues</button>
        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
          ${favBtnHtml('dialogue', d.id, 'Save')}
          <button class="btn btn-sm" id="dlg-hide-btn" type="button">${dlgHideHints ? '👁️ Show English' : '🙈 Hide English (Ear Test)'}</button>
          <button class="btn btn-sm btn-primary" id="dlg-play-all" type="button">▶ Play Full Conversation</button>
        </div>
      </div>

      <article class="card dlg-player">
        <div>
          <span class="level-pill ${d.level.toLowerCase()}">${esc(d.level)} · Dialogue ${d.order}/${DIALOGUES.length}</span>
          <h3 style="margin:8px 0 4px; font-size:1.4rem; font-weight:800;">${d.icon} ${esc(d.title)} <span class="ps" style="color:var(--primary); font-size:1.15rem;" lang="ps">(${esc(d.psTitle)})</span></h3>
          <p style="margin:0; font-size:0.9rem; color:var(--ink-muted);">${esc(d.setting)}</p>
        </div>

        <div class="dlg-lines ${dlgHideHints ? 'dlg-blur' : ''}" id="dlg-lines-box">
          ${d.lines.map((line, i) => `
            <div class="dlg-row ${line.voice === 'female' ? 'right' : ''}" style="flex-direction:column; gap:4px; align-items:${line.voice === 'female' ? 'flex-end' : 'flex-start'};">
              <button class="dlg-bubble ${line.voice}" type="button" data-dlg-line="${i}">
                <div class="dlg-speaker">
                  <span>${line.voice === 'female' ? '👩' : '👨'} ${esc(line.speaker)}</span>
                  <span style="color:var(--primary);">🔊 Tap to hear</span>
                </div>
                <div class="ps dlg-ps" lang="ps">${esc(line.ps)}</div>
                <div class="mono dlg-tr">${esc(state.dialect === 'hard' ? line.hard : line.soft)}</div>
                <div class="dlg-en">${esc(line.en)}</div>
              </button>
              <button class="btn btn-xs" type="button" data-shadow-url="${esc(line.audio)}" data-shadow-raw="1" data-shadow-text="${esc(line.ps)}" data-shadow-tr="${esc(state.dialect === 'hard' ? line.hard : line.soft)}" data-shadow-en="${esc(line.en)}">🎙️ Shadow</button>
            </div>
          `).join('')}
        </div>

        <div class="spot-box" style="font-size:0.86rem;">
          <strong>💡 Cultural Tip:</strong> ${esc(d.tip)}
        </div>

        ${d.quiz ? `
          <div class="grammar-quiz-box">
            <div style="font-size:0.8rem; font-weight:700; color:var(--primary); text-transform:uppercase; letter-spacing:0.04em;">Comprehension Check</div>
            <div style="font-size:0.95rem; font-weight:700;">${esc(d.quiz.prompt)}</div>
            <div class="grammar-quiz-opts">
              ${d.quiz.options.map((opt, i) => `<button class="choice-btn" type="button" data-dlg-ans="${i}">${esc(opt)}</button>`).join('')}
            </div>
            <div id="dlg-quiz-fb" class="hidden"></div>
          </div>
        ` : ''}

        <div class="spot-nav" style="margin-top:4px;">
          ${prev ? `<button class="btn btn-xs" type="button" data-open-dlg="${esc(prev.id)}">← ${esc(prev.title)}</button>` : '<span></span>'}
          <button class="btn btn-xs ${done ? 'btn-done' : ''}" id="dlg-done-btn" type="button">${done ? '✓ Completed' : 'Mark Completed (+15 XP)'}</button>
          ${next ? `<button class="btn btn-xs btn-primary" type="button" data-open-dlg="${esc(next.id)}">Next: ${esc(next.title)} →</button>` : `<button class="btn btn-xs btn-primary" type="button" data-nav="quiz">Try Audio Quizzes →</button>`}
        </div>
      </article>
    `;

    document.getElementById('back-to-dlg').onclick = renderDialogues;
    document.getElementById('dlg-hide-btn').onclick = () => {
      dlgHideHints = !dlgHideHints;
      document.getElementById('dlg-lines-box').classList.toggle('dlg-blur', dlgHideHints);
      document.getElementById('dlg-hide-btn').textContent = dlgHideHints ? '👁️ Show English' : '🙈 Hide English (Ear Test)';
    };
    document.getElementById('dlg-done-btn').onclick = () => {
      markDialogueMastered(d.id, true);
      playChime('good');
      openDialogue(d.id);
    };

    const highlightLine = (idx) => {
      detailEl.querySelectorAll('.dlg-bubble').forEach((el) => {
        el.classList.toggle('playing', Number(el.dataset.dlgLine) === idx);
      });
    };

    detailEl.querySelectorAll('[data-dlg-line]').forEach((btn) => {
      btn.onclick = () => {
        stopDialoguePlay();
        const i = Number(btn.dataset.dlgLine);
        const ln = d.lines[i];
        highlightLine(i);
        playClip(ln.audio, {
          rate: state.slowAudio ? 0.78 : 1.0,
          label: `${ln.voice === 'female' ? '👩' : '👨'} ${ln.speaker}`,
          onDone: () => btn.classList.remove('playing')
        });
      };
    });

    document.getElementById('dlg-play-all').onclick = () => {
      if (dlgPlaying) { stopDialoguePlay(); return; }
      unlockAudio();
      dlgPlaying = true;
      document.getElementById('dlg-play-all').textContent = '⏹ Stop Conversation';
      let i = 0;
      const step = () => {
        if (!dlgPlaying) return;
        if (i >= d.lines.length) {
          stopDialoguePlay();
          markDialogueMastered(d.id, true);
          playChime('good');
          showToast('🎉 Conversation finished!');
          return;
        }
        const ln = d.lines[i];
        highlightLine(i);
        const el = detailEl.querySelector(`[data-dlg-line="${i}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        i++;
        playClip(ln.audio, {
          rate: state.slowAudio ? 0.78 : 1.0,
          label: `${ln.voice === 'female' ? '👩' : '👨'} ${ln.speaker}`,
          onDone: () => { if (dlgPlaying) dlgTimer = setTimeout(step, 380); }
        });
      };
      step();
    };

    if (d.quiz) {
      detailEl.querySelectorAll('[data-dlg-ans]').forEach((btn) => {
        btn.onclick = () => {
          const ok = Number(btn.dataset.dlgAns) === d.quiz.answerIndex;
          detailEl.querySelectorAll('[data-dlg-ans]').forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.dlgAns) === d.quiz.answerIndex) b.classList.add('correct');
            else if (b === btn && !ok) b.classList.add('wrong');
          });
          if (ok) { markDialogueMastered(d.id, false); addXP(15); state.streak++; playChime('good'); }
          else playChime('oops');
          const fb = document.getElementById('dlg-quiz-fb');
          fb.className = `feedback-bar ${ok ? 'ok' : 'miss'}`;
          fb.innerHTML = `<span><strong>${ok ? (state.dialect === 'hard' ? '🎉 Ḍēr kha!' : '🎉 Ḍēr ṣha!') : '🌱 Good try!'}</strong> ${esc(d.quiz.explain)}</span>`;
        };
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ============================================================
  // 3D. POETRY, TAPPAS & TRADITIONAL FOLK SONGS HUB
  // ============================================================
  let poetryFilter = 'All';
  let poetryPlaying = false;
  let poetryTimer = null;
  let poetryHideHints = false;

  function markPoetryMastered(id, pts = true) {
    if (!state.masteredPoetry.includes(id)) {
      state.masteredPoetry.push(id);
      if (pts) addXP(15);
      else saveState();
      updateHeader();
    }
  }

  function stopPoetryPlay() {
    poetryPlaying = false;
    clearTimeout(poetryTimer);
    stopCurrentAudio();
    document.querySelectorAll('.poetry-line').forEach((el) => el.classList.remove('playing'));
    const btn = document.getElementById('poetry-play-all');
    if (btn) btn.textContent = '▶ Recite Full Piece';
  }

  function renderPoetry() {
    stopPoetryPlay();
    updateHeader();
    const listEl = document.getElementById('poetry-list');
    const detailEl = document.getElementById('poetry-detail');
    const filterEl = document.getElementById('poetry-filters');
    if (!listEl || !detailEl || !filterEl) return;
    listEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    filterEl.classList.remove('hidden');

    const cats = ['All', 'Rahman Baba', 'Khushal Khan', 'Abdul Hamid', 'Tappas', 'Folk Songs'];
    filterEl.innerHTML = cats.map((c) =>
      `<button class="chip ${c === poetryFilter ? 'active' : ''}" data-poetry-filter="${esc(c)}" type="button">${esc(c)}</button>`
    ).join('');

    const items = poetryFilter === 'All' ? POETRY : POETRY.filter((p) => p.category === poetryFilter);
    listEl.innerHTML = items.map((p) => {
      const done = state.masteredPoetry.includes(p.id);
      const pillCls = p.category === 'Folk Songs' ? 'song' : (p.category === 'Tappas' ? 'tappa' : '');
      return `
        <article class="card poetry-card">
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span class="poetry-form-pill ${pillCls}">${esc(p.form)}</span>
              <div style="display:flex; align-items:center; gap:6px;">
                ${favBtnHtml('poetry', p.id)}
                ${done ? '<span class="stage-badge" style="background:var(--success-soft); color:var(--success);">✓ Completed</span>' : `<span class="mono" style="font-size:0.74rem; color:var(--ink-subtle);">${p.lines.length} lines</span>`}
              </div>
            </div>
            <h3>${p.icon} ${esc(p.title)} <span class="ps" style="font-size:0.95rem; color:var(--primary); font-weight:600;" lang="ps">(${esc(p.psTitle)})</span></h3>
            <div class="poetry-card-meta">${esc(p.author)} · ${esc(p.era)} · ${esc(p.theme)}</div>
            <div class="poetry-preview ps" dir="rtl" lang="ps">${esc(p.lines[0].ps)}</div>
          </div>
          <div class="stage-actions">
            <button class="btn btn-sm btn-primary" type="button" data-open-poetry="${esc(p.id)}">Read &amp; Listen →</button>
            <button class="btn btn-sm" type="button" data-play-url="${esc(p.lines[0].audio)}" data-play-label="${esc(p.title)}">🔊 Line 1</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function openPoetry(id) {
    const p = POETRY.find((x) => x.id === id);
    if (!p) return;
    stopPoetryPlay();
    document.getElementById('poetry-list').classList.add('hidden');
    document.getElementById('poetry-filters').classList.add('hidden');
    const detailEl = document.getElementById('poetry-detail');
    detailEl.classList.remove('hidden');

    const idx = POETRY.findIndex((x) => x.id === id);
    const prev = idx > 0 ? POETRY[idx - 1] : null;
    const next = idx < POETRY.length - 1 ? POETRY[idx + 1] : null;
    const done = state.masteredPoetry.includes(p.id);
    const pillCls = p.category === 'Folk Songs' ? 'song' : (p.category === 'Tappas' ? 'tappa' : '');

    detailEl.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin-bottom:14px;">
        <button class="btn btn-sm" id="back-to-poetry" type="button">← All Poetry &amp; Songs</button>
        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
          ${favBtnHtml('poetry', p.id, 'Save')}
          <button class="btn btn-sm" id="poetry-hide-btn" type="button">${poetryHideHints ? '👁️ Show Translation' : '🙈 Hide English (Listen)'}</button>
          <button class="btn btn-sm btn-primary" id="poetry-play-all" type="button">▶ Recite Full Piece</button>
        </div>
      </div>

      <article class="card poetry-stage">
        <div>
          <span class="poetry-form-pill ${pillCls}">${esc(p.form)} · ${p.order}/${POETRY.length}</span>
          <h3 style="margin:8px 0 4px; font-size:1.45rem; font-weight:800;">${p.icon} ${esc(p.title)} <span class="ps" style="color:var(--primary); font-size:1.18rem;" lang="ps">(${esc(p.psTitle)})</span></h3>
          <div style="font-size:0.86rem; color:var(--ink-muted);">${esc(p.author)} · ${esc(p.era)} · Voice: ${state.voice === 'male' ? '👨 GulNawaz' : '👩 Latifa'}</div>
        </div>

        <div class="poetry-lines ${poetryHideHints ? 'poetry-blur' : ''}" id="poetry-lines-box">
          ${p.lines.map((line, i) => `
            <div style="display:flex; flex-direction:column; gap:4px; align-items:center;">
              <button class="poetry-line" type="button" data-poetry-line="${i}">
                <div class="ps ps-verse" dir="rtl" lang="ps">${esc(line.ps)}</div>
                <div class="mono verse-tr">${esc(state.dialect === 'hard' ? line.hard : line.soft)}</div>
                <div class="verse-en">${esc(line.en)}</div>
              </button>
              <button class="btn btn-xs" type="button" data-shadow-url="${esc(line.audio)}" data-shadow-text="${esc(line.ps)}" data-shadow-tr="${esc(state.dialect === 'hard' ? line.hard : line.soft)}" data-shadow-en="${esc(line.en)}">🎙️ Shadow Verse ${i + 1}</button>
            </div>
          `).join('')}
        </div>

        ${p.vocabNotes && p.vocabNotes.length ? `
          <div>
            <div style="font-size:0.78rem; font-weight:700; color:var(--ink-muted); text-transform:uppercase; letter-spacing:0.04em; margin-bottom:8px;">Key Poetic Words</div>
            <div class="poetry-vocab-grid">
              ${p.vocabNotes.map((vn) => `
                <div class="poetry-vocab-chip">
                  <span class="ps" dir="rtl" lang="ps">${esc(vn.ps)}</span>
                  <span class="mono">${esc(state.dialect === 'hard' ? vn.hard : vn.soft)}</span>
                  <span>${esc(vn.en)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <div class="spot-box" style="font-size:0.86rem;">
          <strong>💡 Cultural &amp; Meter Note:</strong> ${esc(p.culturalNote)}
          <div style="font-size:0.75rem; color:var(--ink-subtle); margin-top:6px;">${esc(p.sourceNote)}</div>
        </div>

        ${p.quiz ? `
          <div class="grammar-quiz-box">
            <div style="font-size:0.8rem; font-weight:700; color:var(--primary); text-transform:uppercase; letter-spacing:0.04em;">Comprehension Check</div>
            <div style="font-size:0.95rem; font-weight:700;">${esc(p.quiz.prompt)}</div>
            <div class="grammar-quiz-opts">
              ${p.quiz.options.map((opt, i) => `<button class="choice-btn" type="button" data-poetry-ans="${i}">${esc(opt)}</button>`).join('')}
            </div>
            <div id="poetry-quiz-fb" class="hidden"></div>
          </div>
        ` : ''}

        <div class="spot-nav" style="margin-top:4px;">
          ${prev ? `<button class="btn btn-xs" type="button" data-open-poetry="${esc(prev.id)}">← ${esc(prev.title)}</button>` : '<span></span>'}
          <button class="btn btn-xs ${done ? 'btn-done' : ''}" id="poetry-done-btn" type="button">${done ? '✓ Completed' : 'Mark Completed (+15 XP)'}</button>
          ${next ? `<button class="btn btn-xs btn-primary" type="button" data-open-poetry="${esc(next.id)}">Next: ${esc(next.title)} →</button>` : `<button class="btn btn-xs btn-primary" type="button" data-nav="cards">Review SM-2 Flashcards →</button>`}
        </div>
      </article>
    `;

    document.getElementById('back-to-poetry').onclick = renderPoetry;
    document.getElementById('poetry-hide-btn').onclick = () => {
      poetryHideHints = !poetryHideHints;
      document.getElementById('poetry-lines-box').classList.toggle('poetry-blur', poetryHideHints);
      document.getElementById('poetry-hide-btn').textContent = poetryHideHints ? '👁️ Show Translation' : '🙈 Hide English (Listen)';
    };
    document.getElementById('poetry-done-btn').onclick = () => {
      markPoetryMastered(p.id, true);
      playChime('good');
      openPoetry(p.id);
    };

    const highlightVerse = (idx) => {
      detailEl.querySelectorAll('.poetry-line').forEach((el) => {
        el.classList.toggle('playing', Number(el.dataset.poetryLine) === idx);
      });
    };

    detailEl.querySelectorAll('[data-poetry-line]').forEach((btn) => {
      btn.onclick = () => {
        stopPoetryPlay();
        const i = Number(btn.dataset.poetryLine);
        const ln = p.lines[i];
        highlightVerse(i);
        playClip(voiceUrl(ln.audio), {
          rate: state.slowAudio ? 0.8 : 1.0,
          label: `${p.icon} ${p.title} (${i + 1}/${p.lines.length})`,
          onDone: () => btn.classList.remove('playing')
        });
      };
    });

    document.getElementById('poetry-play-all').onclick = () => {
      if (poetryPlaying) { stopPoetryPlay(); return; }
      unlockAudio();
      poetryPlaying = true;
      document.getElementById('poetry-play-all').textContent = '⏹ Stop Recitation';
      let i = 0;
      const step = () => {
        if (!poetryPlaying) return;
        if (i >= p.lines.length) {
          stopPoetryPlay();
          markPoetryMastered(p.id, true);
          playChime('good');
          showToast('🎉 Recitation finished!');
          return;
        }
        const ln = p.lines[i];
        highlightVerse(i);
        const el = detailEl.querySelector(`[data-poetry-line="${i}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        i++;
        playClip(voiceUrl(ln.audio), {
          rate: state.slowAudio ? 0.8 : 1.0,
          label: `${p.icon} ${p.title} (${i}/${p.lines.length})`,
          onDone: () => { if (poetryPlaying) poetryTimer = setTimeout(step, 520); }
        });
      };
      step();
    };

    if (p.quiz) {
      detailEl.querySelectorAll('[data-poetry-ans]').forEach((btn) => {
        btn.onclick = () => {
          const ok = Number(btn.dataset.poetryAns) === p.quiz.answerIndex;
          detailEl.querySelectorAll('[data-poetry-ans]').forEach((b) => {
            b.disabled = true;
            if (Number(b.dataset.poetryAns) === p.quiz.answerIndex) b.classList.add('correct');
            else if (b === btn && !ok) b.classList.add('wrong');
          });
          if (ok) { markPoetryMastered(p.id, false); addXP(15); state.streak++; playChime('good'); }
          else playChime('oops');
          const fb = document.getElementById('poetry-quiz-fb');
          fb.className = `feedback-bar ${ok ? 'ok' : 'miss'}`;
          fb.innerHTML = `<span><strong>${ok ? (state.dialect === 'hard' ? '🎉 Ḍēr kha!' : '🎉 Ḍēr ṣha!') : '🌱 Good try!'}</strong> ${esc(p.quiz.explain)}</span>`;
        };
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ============================================================
  // 4. CHAT TUTOR BOT
  // ============================================================
  function introMessage() {
    if (state.mode === 'toddler') {
      return { role: 'bot', text: 'Salam little friend! 🥰 Tap **🔊 Hear** on every word — this is **real native Pashto audio** with zero delay! Start like a 2-year-old:', cardId: 'w-salam', follow: 'Type **"salam"** back or tap **Start Toddler Lesson 1** below!' };
    }
    if (state.mode === 'explorer') {
      return { role: 'bot', text: 'Welcome! Ready to speak everyday Pashto? Ask *"How do I say..."*, tap a lesson, or test yourself with **"quiz me"**.', cardId: 'p-stary' };
    }
    return { role: 'bot', text: 'خوشحاله یم چې دلته یې! Explore Pashto proverbs, SOV syntax, split ergativity, and dialect differences.', cardId: 'a-drops' };
  }

  function renderQuickChips() {
    const sets = {
      toddler: ['Word of the day', 'Start Toddler Lesson 1', 'Teach me the alphabet', 'Family words', 'Colors', 'Quiz me!'],
      explorer: ['Word of the day', 'Tell me a tappa', 'Teach me Stage 3', 'Explain SOV order', 'Explain past tense', 'Quiz me!'],
      scholar: ['Tell me a proverb', 'Rahman Baba poem', 'Traditional song', 'Soft vs Hard dialect', 'Explain past tense', 'Quiz me!']
    };
    document.getElementById('quick-chips').innerHTML = (sets[state.mode] || sets.toddler)
      .map((c) => `<button class="chip" type="button" data-chip="${esc(c)}">${esc(c)}</button>`).join('');
  }

  function fmtText(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br/>');
  }

  function wordCardHtml(id, compact = false) {
    const w = VOCAB.find((v) => v.id === id);
    if (!w) return '';
    const learned = state.mastered.includes(w.id);
    return `
      <div class="bubble-card">
        <div class="word-card-top">
          <div class="word-card-main">
            <span style="font-size:1.6rem;">${w.emoji}</span>
            <div>
              <div class="ps" style="font-size:1.5rem; font-weight:700;" lang="ps">${esc(w.ps)}</div>
              <div class="word-tr mono">${esc(tr(w))} <span style="color:var(--ink-subtle);">(${esc(syl(w).join(' • '))})</span></div>
              <div style="font-weight:700; font-size:0.88rem;">${esc(w.en)}</div>
            </div>
          </div>
          <button class="btn btn-xs btn-primary" data-speak-id="${w.id}" type="button">🔊 Hear</button>
        </div>
        ${!compact ? `<div style="font-size:0.8rem; color:var(--ink-muted); margin-top:8px;">💡 ${esc(w.tip)}</div>` : ''}
        ${!compact && w.exPs ? `<div style="margin-top:6px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; align-items:center; font-size:0.78rem;"><button class="btn btn-xs" data-speak-ex="${w.id}" type="button">🔊 <span class="ps" lang="ps">${esc(w.exPs)}</span></button><span style="color:var(--ink-muted);">${esc(w.exEn)}</span></div>` : ''}
        <div style="margin-top:8px; text-align:right;">
          <button class="btn btn-xs ${learned ? 'btn-done' : ''}" data-learn-id="${w.id}" type="button">${learned ? '✓ Learned' : 'Mark learned (+10 XP)'}</button>
        </div>
      </div>
    `;
  }

  function renderChat() {
    if (!state.messages.length) { state.messages = [introMessage()]; saveState(); }
    const feed = document.getElementById('chat-feed');
    feed.innerHTML = state.messages.map((m) => {
      if (m.role === 'user') return `<div class="msg-row user"><div class="bubble">${esc(m.text)}</div></div>`;
      return `
        <div class="msg-row bot">
          <div class="msg-avatar"><img src="assets/icon-192.png" alt="Pashto Buddy" /></div>
          <div class="bubble">
            <div>${fmtText(m.text)}</div>
            ${m.cardId ? wordCardHtml(m.cardId, !!m.compact) : ''}
            ${m.extraHtml || ''}
            ${m.follow ? `<div style="margin-top:8px; font-size:0.8rem; color:var(--ink-muted);">${fmtText(m.follow)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('');
    feed.scrollTop = feed.scrollHeight;
  }

  function pushBot(msg) {
    state.messages.push({ role: 'bot', ...msg });
    saveState();
    renderChat();
  }

  function startChatStage(stageId) {
    const stage = STAGES.find((s) => s.id === stageId);
    if (!stage) return;
    if (stage.isLettersStage) {
      const sample = ALPHABET.filter((l) => ['ا', 'ب', 'پ', 'ټ', 'ځ', 'څ', 'ډ', 'ړ', 'ښ', 'ږ', 'ڼ', 'ۍ'].includes(l.char));
      pushBot({
        text: '🔤 **Tap any letter to hear instant native Pashto audio:**',
        extraHtml: `<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px; margin-top:8px;" dir="rtl">${sample.map((l) =>
          `<button class="btn btn-xs" style="flex-direction:column; padding:8px 4px;" type="button" data-speak-letter="${esc(l.char)}"><span class="ps" style="font-size:1.3rem;" lang="ps">${esc(l.char)}</span><span dir="ltr">${esc(l.name.split(' ')[0])}</span></button>`
        ).join('')}</div><div style="margin-top:10px;"><button class="btn btn-xs btn-primary" data-nav="alpha" type="button">Open All 44 Letters →</button></div>`
      });
      return;
    }
    state.guidedLesson = { stageId, index: 0 };
    saveState();
    const w = VOCAB.find((v) => v.id === stage.wordIds[0]);
    pushBot({
      text: `🎉 **${stage.title}** — Word 1 of ${stage.wordIds.length}! Tap 🔊 and say it out loud:`,
      cardId: w.id,
      follow: `Type **"${tr(w)}"** back or **"next"** to continue!`
    });
  }

  function handleBot(input) {
    const text = input.trim();
    const low = text.toLowerCase();

    if (state.pendingQuiz) {
      const q = VOCAB.find((v) => v.id === state.pendingQuiz.wordId);
      state.pendingQuiz = null;
      if (q) {
        const ok = [q.en.toLowerCase(), q.soft.toLowerCase(), q.hard.toLowerCase(), q.ps].some((a) => a.includes(low) || low.includes(a.split(/[/,\s(]+/)[0])) && low.length >= 2;
        if (ok) { state.streak++; addXP(15); markMastered(q.id, false); playChime('good'); pushBot({ text: `🎉 **${state.dialect === 'hard' ? 'Ḍēr kha!' : 'Ḍēr ṣha!'}** (+15 XP)`, cardId: q.id, compact: true }); return; }
        playChime('oops');
        pushBot({ text: `Nice try! That means **${q.en}** (${tr(q)}).`, cardId: q.id, compact: true });
        return;
      }
    }

    if (state.guidedLesson) {
      const st = STAGES.find((s) => s.id === state.guidedLesson.stageId);
      const cur = st && VOCAB.find((v) => v.id === st.wordIds[state.guidedLesson.index]);
      const isNext = /^(next|skip|more|go|ok|okay|yes|ho)$/i.test(low);
      const clean = (s) => s.toLowerCase().replace(/[āēīōūṣḥṛṇə]/g, (c) => ({ ā:'a',ē:'e',ī:'i',ō:'o',ū:'u',ṣ:'s',ḥ:'h',ṛ:'r',ṇ:'n',ə:'a' }[c]));
      const echoed = cur && (low.includes(clean(cur.soft)) || low.includes(clean(cur.hard)) || low.includes(cur.ps));
      if (isNext || echoed) {
        if (cur) markMastered(cur.id, false);
        state.streak++; addXP(echoed ? 12 : 5); playChime('good');
        const nextIdx = state.guidedLesson.index + 1;
        if (nextIdx >= st.wordIds.length) {
          state.guidedLesson = null; saveState();
          pushBot({ text: `🏆 **Stage complete!** You finished **${st.title}**!` });
          return;
        }
        state.guidedLesson.index = nextIdx; saveState();
        const nw = VOCAB.find((v) => v.id === st.wordIds[nextIdx]);
        pushBot({ text: `${echoed ? '🌟 Awesome! (+12 XP)\n' : ''}Word ${nextIdx + 1} of ${st.wordIds.length}:`, cardId: nw.id, follow: `Type **"${tr(nw)}"** or **"next"**!` });
        return;
      }
    }

    if (/(start toddler|lesson 1|stage 1|2 year old|baby)/.test(low)) return startChatStage(1);
    if (/(stage 2|lesson 2)/.test(low)) return startChatStage(2);
    if (/(stage 3|lesson 3|polite)/.test(low)) return startChatStage(3);
    if (/(alphabet|alphab|abc|alif|letter|script|stage 4)/.test(low)) return startChatStage(4);
    if (/(stage 5|lesson 5)/.test(low)) return startChatStage(5);
    if (/(word of the day|today's word|daily word|wotd)/.test(low)) {
      const e = getActiveWotd();
      const w = VOCAB.find((v) => v.id === e.wordId);
      const poem = POETRY.find((p) => p.id === e.poetryId);
      const dlg = DIALOGUES.find((d) => d.id === e.dlgId);
      if (w) {
        return pushBot({
          text: `📅 **Word of the Day:**`,
          cardId: w.id,
          extraHtml: `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">${poem ? `<button class="btn btn-xs btn-primary" data-open-poetry="${esc(poem.id)}" type="button">${poem.icon} Poem: ${esc(poem.title)} →</button>` : ''}${dlg ? `<button class="btn btn-xs" data-open-dlg="${esc(dlg.id)}" type="button">${dlg.icon} Dialogue: ${esc(dlg.title)} →</button>` : ''}</div>`
        });
      }
    }
    if (/(tappa|landay|lunday|folk couplet)/.test(low) && POETRY.length) {
      const pool = POETRY.filter((p) => p.category === 'Tappas');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) return pushBot({
        text: `⛰️ **Classic Pashto Tappa / Landay:**\n**${pick.title}** (*${pick.form}*)`,
        extraHtml: `<div class="bubble-card"><div class="ps" style="font-size:1.25rem; font-weight:700; line-height:1.7;" dir="rtl" lang="ps">${pick.lines.map((l) => esc(l.ps)).join('<br/>')}</div><div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">${pick.lines.map((l) => esc(l.en)).join(' ')}</div><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;"><button class="btn btn-xs btn-primary" data-play-url="${esc(pick.lines[0].audio)}" data-play-label="${esc(pick.title)}" type="button">🔊 Hear Line 1</button><button class="btn btn-xs" data-open-poetry="${esc(pick.id)}" type="button">Open Full Tappa →</button></div></div>`
      });
    }
    if (/(song|sing|larsha|pekhawar|kalam)/.test(low) && POETRY.length) {
      const pool = POETRY.filter((p) => p.category === 'Folk Songs');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) return pushBot({
        text: `🎶 **Traditional Pashto Folk Song / Kalam:**\n**${pick.title}** — *${pick.author}*`,
        extraHtml: `<div class="bubble-card"><div class="ps" style="font-size:1.22rem; font-weight:700; line-height:1.7;" dir="rtl" lang="ps">${pick.lines.slice(0, 2).map((l) => esc(l.ps)).join('<br/>')}</div><div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">${pick.lines.slice(0, 2).map((l) => esc(l.en)).join(' ')}</div><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;"><button class="btn btn-xs btn-primary" data-play-url="${esc(pick.lines[0].audio)}" data-play-label="${esc(pick.title)}" type="button">🔊 Recite Line 1</button><button class="btn btn-xs" data-open-poetry="${esc(pick.id)}" type="button">Open Full Piece →</button></div></div>`
      });
    }
    if (/(poem|poetry|rahman|khushal|ghazal|verse)/.test(low) && POETRY.length) {
      const pool = low.includes('khushal')
        ? POETRY.filter((p) => p.category === 'Khushal Khan')
        : POETRY.filter((p) => p.category === 'Rahman Baba' || p.category === 'Khushal Khan');
      const pick = pool[Math.floor(Math.random() * pool.length)] || POETRY[0];
      return pushBot({
        text: `🌹 **${pick.author}** — *${pick.title}*`,
        extraHtml: `<div class="bubble-card"><div class="ps" style="font-size:1.25rem; font-weight:700; line-height:1.7;" dir="rtl" lang="ps">${pick.lines.slice(0, 2).map((l) => esc(l.ps)).join('<br/>')}</div><div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">${pick.lines.slice(0, 2).map((l) => esc(l.en)).join(' ')}</div><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;"><button class="btn btn-xs btn-primary" data-play-url="${esc(pick.lines[0].audio)}" data-play-label="${esc(pick.title)}" type="button">🔊 Hear Line 1</button><button class="btn btn-xs" data-open-poetry="${esc(pick.id)}" type="button">Open Full Poem →</button></div></div>`
      });
    }
    if (/(proverb|matal|stage 6)/.test(low)) {
      const p = VOCAB.filter((v) => v.stage === 6);
      const pick = p[Math.floor(Math.random() * p.length)];
      return pushBot({ text: '📜 **Pashto proverb (*matal*):**', cardId: pick.id });
    }
    if (/(color|colour)/.test(low)) {
      const items = VOCAB.filter((v) => v.cat === 'Colors');
      return pushBot({ text: '🎨 **Colors in Pashto:**', extraHtml: `<div class="words-grid" style="margin-top:8px;">${items.map((w) => `<button class="btn btn-sm" style="justify-content:space-between;" data-speak-id="${w.id}" type="button"><span>${w.emoji} ${esc(w.en)}</span><span class="ps" lang="ps">${esc(w.ps)}</span></button>`).join('')}</div>` });
    }
    if (/(number|count|1 to 10)/.test(low)) {
      const items = VOCAB.filter((v) => v.cat === 'Numbers');
      return pushBot({ text: '🔢 **Numbers 1 to 10:**', extraHtml: `<div class="words-grid" style="margin-top:8px;">${items.map((w) => `<button class="btn btn-sm" style="justify-content:space-between;" data-speak-id="${w.id}" type="button"><span>${w.emoji} ${esc(tr(w))}</span><span class="ps" lang="ps">${esc(w.ps)}</span></button>`).join('')}</div>` });
    }
    if (/(family|mama|papa|sister|brother)/.test(low)) {
      const items = VOCAB.filter((v) => ['w-mor', 'w-plar', 'w-wror', 'w-khor'].includes(v.id));
      return pushBot({ text: '👨‍👩‍👧‍👦 **Family words:**', extraHtml: `<div class="words-grid" style="margin-top:8px;">${items.map((w) => `<button class="btn btn-sm" style="justify-content:space-between;" data-speak-id="${w.id}" type="button"><span>${w.emoji} ${esc(w.en.split('/')[0])}</span><span class="ps" lang="ps">${esc(w.ps)}</span></button>`).join('')}</div>` });
    }
    if (/(past tense|ergative)/.test(low)) {
      return pushBot({ text: '🧠 **Past Tense Secret (Split Ergativity):**\nIn past tense with an object, **زه → ما** ("by me"), and the verb matches the **object**!\n• *ما مڼه وخوړه* = By me, the apple (fem.) was eaten.\n• *ما کتاب ولوست* = By me, the book (masc.) was read.', cardId: 'g-ergative', compact: true, extraHtml: '<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-open-gram="gram-ergative" type="button">Open Past Tense Grammar Lesson →</button></div>' });
    }
    if (/(story|stories|tale|fable|nasruddin|rabbit)/.test(low) && STORIES.length) {
      const pick = STORIES[Math.floor(Math.random() * STORIES.length)];
      return pushBot({
        text: `📖 **Short Story:** **${pick.title}** (*${pick.level}*) — ${pick.summary}`,
        extraHtml: `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;"><button class="btn btn-xs btn-primary" data-open-story="${esc(pick.id)}" type="button">${pick.icon} Read &amp; Listen →</button><button class="btn btn-xs" data-nav="stories" type="button">All ${STORIES.length} Stories</button></div>`
      });
    }
    if (/(verb|conjugat)/.test(low) && VERBS.length) {
      return pushBot({
        text: `⚡ **Interactive Verb Conjugator (${VERBS.length} core verbs):** Practice Present, Past (ergative!), Future **به**, and Commands!`,
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" id="bot-open-verbs" data-nav="grammar" type="button">Open Verb Conjugator →</button></div>`
      });
    }
    if (/(search|dictionary|lookup|find word)/.test(low)) {
      return pushBot({
        text: '🔍 Press **Ctrl/Cmd+K** (or **`/`**) anytime — or tap the **Search** button in the top bar — to search all letters, words, verbs, grammar, stories, dialogues, and poetry!',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" onclick="window.PashtoExtras?.openSearch('')" type="button">🔍 Open Dictionary Search</button></div>`
      });
    }
    if (/(trace|writing|write|draw|handwrit)/.test(low)) {
      return pushBot({
        text: '✍️ Trace any of the **44 Pashto letters** across Alone, Start, Middle, and End shapes on our touch canvas!',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-trace-char="ا" type="button">✍️ Open Tracing Canvas</button></div>`
      });
    }
    if (/(backup|export|import|print|sheet)/.test(low)) {
      return pushBot({
        text: '💾 Back up your XP, streaks & SM-2 queue as JSON or a Share Code — or print alphabet tracing & flashcard sheets — inside **App & Data**!',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-nav="deploy" type="button">Open App &amp; Data →</button></div>`
      });
    }
    if (/(sov|word order|grammar|pronoun|gender|plural|future|postposition)/.test(low)) {
      return pushBot({ text: '🧩 **Pashto Grammar Hub** covers Gender & Plurals, Pronouns, Present Tense, SOV Questions, Split Ergativity, Future `به`, and Sandwich Phrases!', cardId: 'g-drink', compact: true, extraHtml: '<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-nav="grammar" type="button">Open Grammar Guide (7 Lessons) →</button></div>' });
    }
    if (/(dialect|soft|hard|kandahar|peshawar|pakhto)/.test(low)) {
      return pushBot({ text: '🗺️ **Soft (Paṣhtō) vs Hard (Pakhtō):**\n• **ښ** → Soft: **ṣh** (*Paṣhtō*) · Hard: **kh** (*Pakhtō*)\n• **ږ** → Soft: **ž** (*shpaž*) · Hard: **g** (*shpag*)\nToggle anytime in the top bar! (Audio clips use Afghan standard `ps-AF-LatifaNeural` / `ps-AF-GulNawazNeural`.)', cardId: 'w-kha', compact: true });
    }
    if (/(quiz|test)/.test(low)) {
      const pool = state.mode === 'toddler' ? VOCAB.filter((v) => v.stage === 1) : VOCAB;
      const q = pool[Math.floor(Math.random() * pool.length)];
      state.pendingQuiz = { wordId: q.id }; saveState();
      return pushBot({
        text: '🎯 **Mini-Quiz!** What does this word mean?',
        extraHtml: `<div class="bubble-card" style="display:flex; justify-content:space-between; align-items:center;"><div><div class="ps" style="font-size:1.7rem; font-weight:700;" lang="ps">${esc(q.ps)}</div><div class="mono word-tr">${esc(tr(q))}</div></div><button class="btn btn-xs btn-primary" data-speak-id="${q.id}" type="button">🔊 Hear</button></div>`,
        follow: 'Type the English meaning below!'
      });
    }
    if (/^(hi|hey|hello|salam|salaam|سلام)/.test(low)) {
      return pushBot({ text: '**Salām! Stəṛay ma shē!** 🤗 ("May you not be tired!")', cardId: 'p-stary', compact: true });
    }

    const q = low.replace(/^(how (do i|to) say|what is|meaning of|translate|teach me)\s+/g, '').replace(/\s*(in pashto|\?|!|\.)+$/g, '').trim();
    const hit = VOCAB.find((w) => w.en.toLowerCase().includes(q) || w.soft.toLowerCase().includes(q) || w.hard.toLowerCase().includes(q) || w.ps === q);
    if (hit && q.length >= 2) {
      addXP(3);
      return pushBot({ text: `Here is **${hit.en}** in Pashto:`, cardId: hit.id });
    }
    pushBot({ text: `I know ${VOCAB.length} words & proverbs, ${ALPHABET.length} letters, ${GRAMMAR.length} grammar lessons, ${VERBS.length} verbs, ${STORIES.length} stories, ${DIALOGUES.length} dialogues, and ${POETRY.length} poems, tappas & songs! Try **"Word of the day"**, **"story"**, **"verbs"**, **"trace"**, **"Rahman Baba poem"**, or **"Quiz me!"**` });
  }

  // ============================================================
  // 5. FLASHCARDS — SM-2 SPACED REPETITION
  // ============================================================
  const DAY_MS = 24 * 60 * 60 * 1000;
  let cardMode = 'srs';     // 'srs' | 'browse'
  let cardFilter = 'All';
  let cardDeck = [];
  let cardIdx = 0;
  let cardFlipped = false;

  function getSrs(id) {
    const r = state.srs[id];
    if (!r) return { reps: 0, interval: 0, ease: 2.5, due: 0, lapses: 0, lastRated: 0 };
    return {
      reps: Number.isFinite(r.reps) ? r.reps : 0,
      interval: Number.isFinite(r.interval) ? r.interval : 0,
      ease: Number.isFinite(r.ease) ? Math.max(1.3, r.ease) : 2.5,
      due: Number.isFinite(r.due) ? r.due : 0,
      lapses: Number.isFinite(r.lapses) ? r.lapses : 0,
      lastRated: Number.isFinite(r.lastRated) ? r.lastRated : 0
    };
  }

  function computeSm2(rec, q) {
    let { reps, interval, ease, lapses } = rec;
    if (q < 3) {
      reps = 0;
      interval = 0;
      lapses += 1;
      ease = Math.max(1.3, +(ease - 0.2).toFixed(2));
      return { reps, interval, ease, lapses, due: Date.now(), lastRated: Date.now() };
    }
    const delta = 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02);
    ease = Math.max(1.3, +(ease + delta).toFixed(2));
    if (q === 3) {
      interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      reps += 1;
    } else if (q === 4) {
      interval = reps === 0 ? 1 : (reps === 1 ? 6 : Math.max(interval + 1, Math.round(interval * ease)));
      reps += 1;
    } else {
      interval = reps === 0 ? 4 : (reps === 1 ? 10 : Math.max(interval + 2, Math.round(interval * ease * 1.3)));
      reps += 1;
    }
    return { reps, interval, ease, lapses, due: Date.now() + interval * DAY_MS, lastRated: Date.now() };
  }

  function formatIntervalLabel(rec, q) {
    const next = computeSm2(rec, q);
    if (q < 3) return 'Re-queue';
    if (next.interval === 1) return '1 day';
    return `${next.interval} days`;
  }

  function getDueIds() {
    const now = Date.now();
    return VOCAB
      .filter((v) => state.srs[v.id] && getSrs(v.id).due <= now)
      .sort((a, b) => {
        const sa = getSrs(a.id), sb = getSrs(b.id);
        if (sa.interval === 0 && sb.interval > 0) return -1;
        if (sb.interval === 0 && sa.interval > 0) return 1;
        return sa.due - sb.due;
      })
      .map((v) => v.id);
  }

  function getMissedIds() {
    return VOCAB
      .filter((v) => state.srs[v.id] && (getSrs(v.id).interval === 0 || getSrs(v.id).lapses > 0) && getSrs(v.id).reps < 2)
      .map((v) => v.id);
  }

  function recordSrsMiss(id, silent = false) {
    if (!id) return;
    const rec = getSrs(id);
    state.srs[id] = computeSm2(rec, 1);
    saveState();
    updateHeader();
    if (!silent) showToast('🔁 Added to SM-2 review queue!');
  }

  function addToSrsQueue(id) {
    if (!id) return;
    const rec = getSrs(id);
    state.srs[id] = { ...rec, due: Date.now(), interval: 0 };
    saveState();
    updateHeader();
    showToast('⏰ Added to SM-2 Due queue!');
  }

  function buildSmartDeck() {
    const dueIds = getDueIds();
    const dueWords = dueIds.map((id) => VOCAB.find((v) => v.id === id)).filter(Boolean);
    const unseen = VOCAB.filter((v) => !state.srs[v.id] && !state.mastered.includes(v.id));
    const newBatch = unseen.slice(0, Math.max(0, 12 - Math.min(dueWords.length, 8)));
    return [...dueWords, ...newBatch];
  }

  function buildBrowseDeck() {
    if (cardFilter === 'Favorites') return VOCAB.filter((v) => isFav('vocab', v.id));
    if (cardFilter === 'Due') return getDueIds().map((id) => VOCAB.find((v) => v.id === id)).filter(Boolean);
    if (cardFilter === 'Missed') return getMissedIds().map((id) => VOCAB.find((v) => v.id === id)).filter(Boolean);
    if (cardFilter === 'All') return [...VOCAB];
    return VOCAB.filter((v) => v.cat === cardFilter);
  }

  function syncSrsStatsUi() {
    const dueN = getDueIds().length;
    const missedN = getMissedIds().length;
    const srsMasteredN = VOCAB.filter((v) => state.srs[v.id] && getSrs(v.id).interval >= 6).length;
    const elDue = document.getElementById('srs-due-count');
    const elMiss = document.getElementById('srs-missed-count');
    const elMast = document.getElementById('srs-mastered-count');
    const elRev = document.getElementById('srs-review-count');
    if (elDue) elDue.textContent = String(dueN);
    if (elMiss) elMiss.textContent = String(missedN);
    if (elMast) elMast.textContent = String(srsMasteredN);
    if (elRev) elRev.textContent = String(state.srsReviews || 0);
    const st = document.getElementById('card-stats');
    if (st) st.textContent = `${state.mastered.length}/${VOCAB.length} mastered`;
    const mSrs = document.getElementById('card-mode-srs');
    const mBr = document.getElementById('card-mode-browse');
    if (mSrs) mSrs.classList.toggle('active', cardMode === 'srs');
    if (mBr) mBr.classList.toggle('active', cardMode === 'browse');
    const qLbl = document.getElementById('card-queue-label');
    if (qLbl) {
      qLbl.textContent = cardMode === 'srs'
        ? `${dueN} due · ${VOCAB.filter((v) => !state.srs[v.id] && !state.mastered.includes(v.id)).length} new left`
        : `Filter: ${cardFilter}`;
    }
  }

  function rateCurrentCard(q) {
    if (!cardDeck.length) return;
    const w = cardDeck[cardIdx];
    if (!w) return;
    const prev = getSrs(w.id);
    const next = computeSm2(prev, q);
    state.srs[w.id] = next;
    state.srsReviews = (state.srsReviews || 0) + 1;

    if (q < 3) {
      playChime('oops');
      logDailyActivity(1);
      // Remove current occurrence and re-insert 2–3 cards ahead so missed words come back right away!
      cardDeck.splice(cardIdx, 1);
      const insertAt = Math.min(cardIdx + 2, cardDeck.length);
      cardDeck.splice(insertAt, 0, w);
      showToast('🔁 Re-queued — you’ll see this word again shortly!');
    } else {
      playChime('good');
      addXP(q === 5 ? 6 : 4);
      markMastered(w.id, false);
      showToast(q === 5 ? `🌟 Easy! Next review in ${next.interval}d` : `✓ Next review in ${next.interval}d`);
      if (cardMode === 'srs') {
        cardDeck.splice(cardIdx, 1);
      } else {
        cardIdx++;
      }
    }

    cardFlipped = false;
    saveState();
    updateHeader();
    renderCards(false);
  }

  function renderCards(rebuild = true) {
    if (rebuild) {
      cardDeck = cardMode === 'srs' ? buildSmartDeck() : buildBrowseDeck();
      if (cardIdx >= cardDeck.length) cardIdx = 0;
    }
    syncSrsStatsUi();

    const filterEl = document.getElementById('card-filters');
    if (cardMode === 'browse') {
      filterEl.classList.remove('hidden');
      const dueN = getDueIds().length;
      const missN = getMissedIds().length;
      const favN = VOCAB.filter((v) => isFav('vocab', v.id)).length;
      const cats = [
        { id: 'Due', label: `⏰ Due (${dueN})` },
        { id: 'Missed', label: `🔁 Missed (${missN})` },
        { id: 'Favorites', label: `★ Favorites (${favN})` },
        { id: 'All', label: 'All' },
        ...[...new Set(VOCAB.map((v) => v.cat))].map((c) => ({ id: c, label: c }))
      ];
      filterEl.innerHTML = cats.map((c) =>
        `<button class="chip ${c.id === cardFilter ? 'active' : ''}" data-card-cat="${esc(c.id)}" type="button">${esc(c.label)}</button>`
      ).join('');
    } else {
      filterEl.classList.add('hidden');
    }
    renderFlashcard();
  }

  function renderFlashcard() {
    const stage = document.getElementById('flashcard-stage');
    const srsBar = document.getElementById('fc-srs-bar');
    const ratingsEl = document.getElementById('srs-ratings');
    const flipBtn = document.getElementById('card-flip-btn');
    const counter = document.getElementById('card-counter');

    if (!cardDeck.length) {
      srsBar.classList.add('hidden');
      flipBtn.classList.add('hidden');
      counter.textContent = '';
      stage.innerHTML = `
        <div class="fc-empty">
          <div style="font-size:2.6rem;">🎉</div>
          <h3 style="margin:0;">${cardMode === 'srs' ? 'All Caught Up for Today!' : 'No cards match this filter'}</h3>
          <p style="margin:0; font-size:0.88rem; color:var(--ink-muted); max-width:42ch;">
            ${cardMode === 'srs'
              ? 'Great job! Every scheduled and missed word has been reviewed. Practice a fresh batch or browse any category below.'
              : 'Pick another filter chip or switch to Smart Queue (SM-2) to keep reviewing.'}
          </p>
          <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:6px;">
            <button class="btn btn-sm btn-primary" id="fc-practice-extra" type="button">Practice 10 Random Words</button>
            <button class="btn btn-sm" id="fc-switch-browse" type="button">Browse All Cards</button>
          </div>
        </div>
      `;
      const exBtn = document.getElementById('fc-practice-extra');
      if (exBtn) exBtn.onclick = (e) => { e.stopPropagation(); cardDeck = shuffle(VOCAB).slice(0, 10); cardIdx = 0; cardFlipped = false; renderFlashcard(); };
      const brBtn = document.getElementById('fc-switch-browse');
      if (brBtn) brBtn.onclick = (e) => { e.stopPropagation(); cardMode = 'browse'; cardFilter = 'All'; cardIdx = 0; cardFlipped = false; renderCards(true); };
      return;
    }

    flipBtn.classList.remove('hidden');
    if (cardIdx >= cardDeck.length) cardIdx = 0;
    if (cardIdx < 0) cardIdx = cardDeck.length - 1;
    const w = cardDeck[cardIdx];
    const rec = getSrs(w.id);
    const hasRec = !!state.srs[w.id];
    const learned = state.mastered.includes(w.id);
    const statusBadge = !hasRec
      ? '<span class="stage-badge fc-badge-tr" style="background:var(--primary-soft); color:var(--primary);">New</span>'
      : rec.interval === 0
        ? `<span class="stage-badge fc-badge-tr" style="background:var(--accent-soft); color:var(--danger);">🔁 Review${rec.lapses ? ` · ${rec.lapses}×` : ''}</span>`
        : `<span class="stage-badge fc-badge-tr" style="background:var(--success-soft); color:var(--success);">✓ ${rec.interval}d</span>`;

    const fcControls = `
      <div class="fc-hear-br" style="display:flex; gap:6px; align-items:center;">
        ${favBtnHtml('vocab', w.id)}
        <button class="btn btn-xs" type="button" data-shadow-url="${esc(w.audioWord)}" data-shadow-text="${esc(w.ps)}" data-shadow-tr="${esc(tr(w))}" data-shadow-en="${esc(w.en)}" title="Record & compare">🎙️</button>
        <button class="btn btn-xs btn-primary" data-speak-id="${w.id}" type="button">🔊 Hear</button>
      </div>
    `;

    if (!cardFlipped) {
      srsBar.classList.add('hidden');
      flipBtn.textContent = 'Show Answer (Space)';
      stage.innerHTML = `
        <span class="stage-badge fc-badge-tl">${esc(w.cat)}</span>
        ${statusBadge}
        <div style="font-size:2.4rem; margin-bottom:6px;">${w.emoji}</div>
        <div class="ps ps-hero" lang="ps">${esc(w.ps)}</div>
        <div class="mono word-tr" style="font-size:0.95rem;">${esc(tr(w))}</div>
        <div style="font-size:0.8rem; color:var(--ink-subtle); margin-top:16px;">Tap card or press Space to reveal meaning</div>
        <span class="fc-srs-meta">Ease ${rec.ease.toFixed(2)} · ${learned ? 'Seen' : 'Unseen'}</span>
        ${fcControls}
      `;
    } else {
      srsBar.classList.remove('hidden');
      flipBtn.textContent = 'Hide Answer (Space)';
      ratingsEl.innerHTML = `
        <button class="srs-btn again" data-srs-rate="1" type="button"><strong>Again (1)</strong><small>${formatIntervalLabel(rec, 1)}</small></button>
        <button class="srs-btn hard" data-srs-rate="3" type="button"><strong>Hard (2)</strong><small>${formatIntervalLabel(rec, 3)}</small></button>
        <button class="srs-btn good" data-srs-rate="4" type="button"><strong>Good (3)</strong><small>${formatIntervalLabel(rec, 4)}</small></button>
        <button class="srs-btn easy" data-srs-rate="5" type="button"><strong>Easy (4)</strong><small>${formatIntervalLabel(rec, 5)}</small></button>
      `;
      stage.innerHTML = `
        <span class="stage-badge fc-badge-tl" style="background:var(--primary-soft); color:var(--primary);">Meaning</span>
        ${statusBadge}
        <div style="font-size:1.7rem; font-weight:800; margin-bottom:4px;">${esc(w.en)}</div>
        <div class="ps" style="font-size:1.6rem; color:var(--ink-muted);" lang="ps">${esc(w.ps)}</div>
        <div class="mono word-tr" style="margin:4px 0 12px;">${esc(syl(w).join(' • '))}</div>
        <p style="margin:0 0 14px; font-size:0.86rem; color:var(--ink-muted); max-width:46ch;">💡 ${esc(w.tip)}</p>
        ${w.exPs ? `<button class="btn btn-xs" data-speak-ex="${w.id}" type="button">🔊 <span class="ps" lang="ps">${esc(w.exPs)}</span> — ${esc(w.exEn)}</button>` : ''}
        <span class="fc-srs-meta">Interval ${rec.interval}d · Ease ${rec.ease.toFixed(2)}</span>
        ${fcControls}
      `;
    }
    counter.textContent = `Card ${cardIdx + 1} of ${cardDeck.length}${cardMode === 'srs' ? ' · Smart SM-2 Queue' : ''}`;
  }

  // ============================================================
  // 6. PLAY QUIZ (4 GAMES WITH NATIVE AUDIO)
  // ============================================================
  let quiz = null;
  function updateQuizStats() {
    document.getElementById('quiz-score').textContent = quiz ? quiz.score : 0;
    document.getElementById('quiz-best').textContent = state.bestQuiz;
  }

  const TRICKY_LETTER_GROUPS = [
    ['ت', 'ټ', 'ط', 'ث'],
    ['د', 'ډ', 'ذ', 'ړ'],
    ['ر', 'ړ', 'ز', 'ژ'],
    ['ن', 'ڼ', 'م', 'ل'],
    ['څ', 'ځ', 'ج', 'چ'],
    ['س', 'ش', 'ښ', 'ص'],
    ['ز', 'ژ', 'ږ', 'ګ'],
    ['ی', 'ي', 'ې', 'ۍ']
  ];

  function startQuiz(type) {
    quiz = { type, idx: 0, score: 0, answered: false, built: [], items: [] };
    if (type === 'builder') quiz.items = shuffle(SENTENCES);
    else if (type === 'letters') quiz.items = shuffle(ALPHABET).slice(0, 6);
    else if (type === 'dictation') {
      const pool = VOCAB.filter((v) => v.stage <= 3 && !v.ps.includes(' ') && v.ps.length <= 7);
      quiz.items = shuffle(pool.length >= 6 ? pool : VOCAB.filter((v) => !v.ps.includes(' '))).slice(0, 6);
    } else if (type === 'audio-letter') {
      quiz.items = shuffle(TRICKY_LETTER_GROUPS).slice(0, 6).map((grp) => {
        const targetChar = grp[Math.floor(Math.random() * grp.length)];
        const letter = ALPHABET.find((l) => l.char === targetChar) || ALPHABET[0];
        return { letter, choices: shuffle(grp.map((ch) => ALPHABET.find((l) => l.char === ch)).filter(Boolean)) };
      });
    } else quiz.items = shuffle(VOCAB.filter((v) => v.stage <= 5)).slice(0, 6);
    document.getElementById('quiz-mode-picker').classList.add('hidden');
    document.getElementById('quiz-arena').classList.remove('hidden');
    renderQuiz();
  }

  function renderQuiz() {
    const arena = document.getElementById('quiz-arena');
    updateQuizStats();
    if (quiz.idx >= quiz.items.length) {
      if (quiz.score > state.bestQuiz) { state.bestQuiz = quiz.score; saveState(); }
      updateQuizStats();
      playChime('good');
      arena.innerHTML = `
        <div style="text-align:center; padding:18px 0;">
          <div style="font-size:3rem;">🏆</div>
          <h3 style="margin:6px 0;">${state.dialect === 'hard' ? 'Ḍēr kha!' : 'Ḍēr ṣha!'} Round Complete</h3>
          <p style="color:var(--ink-muted);">Score: <strong>${quiz.score} / ${quiz.items.length}</strong></p>
          <div style="display:flex; justify-content:center; gap:10px; margin-top:14px;">
            <button class="btn btn-primary" id="q-replay" type="button">Play Again</button>
            <button class="btn" id="q-menu" type="button">Other Games</button>
          </div>
        </div>
      `;
      document.getElementById('q-replay').onclick = () => startQuiz(quiz.type);
      document.getElementById('q-menu').onclick = exitQuiz;
      return;
    }

    const q = quiz.items[quiz.idx];
    const topBar = `<div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--ink-muted);"><button class="btn btn-xs" id="q-exit" type="button">← Games</button><span class="mono">Question ${quiz.idx + 1} / ${quiz.items.length}</span></div>`;

    if (quiz.type === 'audio-word') {
      const choices = shuffle([q, ...shuffle(VOCAB.filter((v) => v.id !== q.id && v.stage <= 5)).slice(0, 3)]);
      arena.innerHTML = `
        ${topBar}
        <div style="text-align:center; padding:8px 0;">
          <div style="font-size:0.82rem; color:var(--ink-muted);">🎧 Listen carefully — no text clues first!</div>
          <button class="btn btn-primary" style="margin-top:12px; padding:14px 26px; font-size:1rem;" data-speak-id="${q.id}" type="button">🔊 Play Word Audio</button>
          <div style="margin-top:8px; font-size:0.78rem; color:var(--ink-subtle);">Tap to replay as many times as you like</div>
        </div>
        <div class="quiz-choices">
          ${choices.map((c) => `<button class="choice-btn" data-qpick="${c.id}" type="button"><strong>${c.emoji} ${esc(c.en)}</strong></button>`).join('')}
        </div>
        <div id="q-fb" class="hidden"></div>
      `;
      speakWord(q);
      arena.querySelectorAll('[data-qpick]').forEach((b) => {
        b.onclick = () => {
          if (quiz.answered) return;
          quiz.answered = true;
          const ok = b.dataset.qpick === q.id;
          if (ok) { quiz.score++; state.streak++; addXP(18); markMastered(q.id, false); playChime('good'); }
          else { playChime('oops'); recordSrsMiss(q.id, true); }
          arena.querySelectorAll('[data-qpick]').forEach((x) => {
            x.disabled = true;
            if (x.dataset.qpick === q.id) x.classList.add('correct');
            else if (x === b && !ok) x.classList.add('wrong');
          });
          showQuizFb(ok, `${q.ps} (${tr(q)}) = ${q.en}${ok ? '' : ' · Added to SM-2 Review!'}`);
        };
      });
    } else if (quiz.type === 'audio-letter') {
      const target = q.letter;
      arena.innerHTML = `
        ${topBar}
        <div style="text-align:center; padding:8px 0;">
          <div style="font-size:0.82rem; color:var(--ink-muted);">👂 Which tricky Pashto letter did you just hear?</div>
          <button class="btn btn-primary" style="margin-top:12px; padding:14px 26px; font-size:1rem;" data-speak-letter="${esc(target.char)}" type="button">🔊 Replay Letter Sound</button>
          <div style="margin-top:8px; font-size:0.78rem; color:var(--ink-subtle);">Voice: ${state.voice === 'male' ? '👨 GulNawaz' : '👩 Latifa'}</div>
        </div>
        <div class="quiz-choices four">
          ${q.choices.map((c) => `<button class="choice-btn" data-qpick="${esc(c.char)}" type="button"><div class="ps" style="font-size:2.5rem; font-weight:700;" lang="ps">${esc(c.char)}</div></button>`).join('')}
        </div>
        <div id="q-fb" class="hidden"></div>
      `;
      speakLetter(target);
      arena.querySelectorAll('[data-qpick]').forEach((b) => {
        b.onclick = () => {
          if (quiz.answered) return;
          quiz.answered = true;
          const ok = b.dataset.qpick === target.char;
          if (ok) { quiz.score++; state.streak++; addXP(18); markLetterMastered(target.char, false); playChime('good'); }
          else playChime('oops');
          arena.querySelectorAll('[data-qpick]').forEach((x) => {
            x.disabled = true;
            if (x.dataset.qpick === target.char) x.classList.add('correct');
            else if (x === b && !ok) x.classList.add('wrong');
          });
          showQuizFb(ok, `${target.char} (${target.name} — ${state.dialect === 'hard' ? target.soundHard : target.soundSoft})`);
        };
      });
    } else if (quiz.type === 'en-to-ps' || quiz.type === 'ps-to-en') {
      const choices = shuffle([q, ...shuffle(VOCAB.filter((v) => v.id !== q.id && v.stage <= 5)).slice(0, 3)]);
      const isEnToPs = quiz.type === 'en-to-ps';
      arena.innerHTML = `
        ${topBar}
        <div style="text-align:center;">
          <div style="font-size:0.82rem; color:var(--ink-muted);">${isEnToPs ? 'Pick the Pashto word for:' : 'What does this mean?'}</div>
          ${isEnToPs
            ? `<div style="font-size:1.7rem; font-weight:800; margin-top:4px;">${q.emoji} ${esc(q.en)}</div>`
            : `<div class="ps" style="font-size:2.6rem; font-weight:700;" lang="ps">${esc(q.ps)}</div><div class="mono word-tr">${esc(tr(q))}</div><button class="btn btn-sm btn-primary" style="margin-top:8px;" data-speak-id="${q.id}" type="button">🔊 Hear Audio</button>`}
        </div>
        <div class="quiz-choices">
          ${choices.map((c) => `<button class="choice-btn" data-qpick="${c.id}" type="button">${isEnToPs ? `<div class="ps" style="font-size:1.7rem; font-weight:700;" lang="ps">${esc(c.ps)}</div><div class="mono" style="font-size:0.76rem; color:var(--ink-muted);">${esc(tr(c))}</div>` : `<strong>${c.emoji} ${esc(c.en)}</strong>`}</button>`).join('')}
        </div>
        <div id="q-fb" class="hidden"></div>
      `;
      if (!isEnToPs) speakWord(q);
      arena.querySelectorAll('[data-qpick]').forEach((b) => {
        b.onclick = () => {
          if (quiz.answered) return;
          quiz.answered = true;
          const ok = b.dataset.qpick === q.id;
          if (ok) { quiz.score++; state.streak++; addXP(15); markMastered(q.id, false); playChime('good'); }
          else { playChime('oops'); recordSrsMiss(q.id, true); }
          arena.querySelectorAll('[data-qpick]').forEach((x) => {
            x.disabled = true;
            if (x.dataset.qpick === q.id) x.classList.add('correct');
            else if (x === b && !ok) x.classList.add('wrong');
          });
          showQuizFb(ok, `${q.ps} (${tr(q)}) = ${q.en}${ok ? '' : ' · Added to SM-2 Review!'}`);
        };
      });
    } else if (quiz.type === 'letters') {
      const choices = shuffle([q, ...shuffle(ALPHABET.filter((l) => l.char !== q.char)).slice(0, 3)]);
      arena.innerHTML = `
        ${topBar}
        <div style="text-align:center;">
          <div style="font-size:0.82rem; color:var(--ink-muted);">Listen &amp; pick the matching letter:</div>
          <div style="font-size:1.25rem; font-weight:800; margin:4px 0;">${esc(q.name)} — ${esc(state.dialect === 'hard' ? q.soundHard : q.soundSoft)}</div>
          <button class="btn btn-sm btn-primary" data-speak-letter="${esc(q.char)}" type="button">🔊 Play Letter Sound</button>
        </div>
        <div class="quiz-choices four">
          ${choices.map((c) => `<button class="choice-btn" data-qpick="${esc(c.char)}" type="button"><div class="ps" style="font-size:2.4rem; font-weight:700;" lang="ps">${esc(c.char)}</div></button>`).join('')}
        </div>
        <div id="q-fb" class="hidden"></div>
      `;
      speakLetter(q);
      arena.querySelectorAll('[data-qpick]').forEach((b) => {
        b.onclick = () => {
          if (quiz.answered) return;
          quiz.answered = true;
          const ok = b.dataset.qpick === q.char;
          if (ok) { quiz.score++; state.streak++; addXP(15); markLetterMastered(q.char, false); playChime('good'); }
          else playChime('oops');
          arena.querySelectorAll('[data-qpick]').forEach((x) => {
            x.disabled = true;
            if (x.dataset.qpick === q.char) x.classList.add('correct');
            else if (x === b && !ok) x.classList.add('wrong');
          });
          showQuizFb(ok, `${q.char} (${q.name}): ${q.tip}`);
        };
      });
    } else if (quiz.type === 'dictation') {
      if (window.PashtoExtras?.renderDictationQuiz) {
        window.PashtoExtras.renderDictationQuiz(arena, topBar, q);
      }
      return;
    } else if (quiz.type === 'builder') {
      quiz.pool = shuffle([...q.tokens, ...q.distractors].map((t, i) => ({ ...t, uid: `${i}-${t.ps}` })));
      quiz.built = [];
      renderBuilder(q, topBar);
    }
    const ex = document.getElementById('q-exit');
    if (ex) ex.onclick = exitQuiz;
  }

  function renderBuilder(q, topBar) {
    const arena = document.getElementById('quiz-arena');
    const used = new Set(quiz.built.map((t) => t.uid));
    arena.innerHTML = `
      ${topBar}
      <div style="text-align:center;">
        <div style="font-size:0.82rem; color:var(--ink-muted);">Snap words in Pashto order (verb goes at the end!):</div>
        <div style="font-size:1.35rem; font-weight:800; margin-top:4px;">${esc(q.en)}</div>
        <div style="font-size:0.8rem; color:var(--ink-muted);">💡 ${esc(q.hint)}</div>
      </div>
      <div class="builder-slot">
        ${quiz.built.length ? quiz.built.map((t, i) => `<button class="btn btn-sm btn-primary" data-unpick="${i}" type="button"><span class="ps" style="font-size:1.2rem;" lang="ps">${esc(t.ps)}</span></button>`).join('') : '<span style="margin:auto; direction:ltr; font-size:0.82rem; color:var(--ink-subtle);">Tap words below…</span>'}
      </div>
      <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px;">
        ${quiz.pool.map((t) => `<button class="btn btn-sm" style="${used.has(t.uid) ? 'opacity:0.3;' : ''}" data-pick="${esc(t.uid)}" ${used.has(t.uid) ? 'disabled' : ''} type="button"><span class="ps" style="font-size:1.2rem;" lang="ps">${esc(t.ps)}</span> <span class="mono" style="font-size:0.75rem; color:var(--ink-muted);">(${esc(tr(t))})</span></button>`).join('')}
      </div>
      <div style="display:flex; justify-content:center; gap:10px;">
        <button class="btn btn-sm" id="b-clear" type="button">Clear</button>
        <button class="btn btn-sm btn-primary" id="b-check" type="button">Check Sentence</button>
      </div>
      <div id="q-fb" class="hidden"></div>
    `;
    document.getElementById('q-exit').onclick = exitQuiz;
    arena.querySelectorAll('[data-pick]').forEach((b) => { b.onclick = () => { if (!quiz.answered) { quiz.built.push(quiz.pool.find((t) => t.uid === b.dataset.pick)); renderBuilder(q, topBar); } }; });
    arena.querySelectorAll('[data-unpick]').forEach((b) => { b.onclick = () => { if (!quiz.answered) { quiz.built.splice(Number(b.dataset.unpick), 1); renderBuilder(q, topBar); } }; });
    document.getElementById('b-clear').onclick = () => { if (!quiz.answered) { quiz.built = []; renderBuilder(q, topBar); } };
    document.getElementById('b-check').onclick = () => {
      if (quiz.answered) return;
      quiz.answered = true;
      const ok = quiz.built.map((t) => t.ps).join(' ') === q.tokens.map((t) => t.ps).join(' ');
      if (ok) { quiz.score++; state.streak++; addXP(20); playChime('good'); }
      else playChime('oops');
      if (q.audioSentence) playClip(voiceUrl(q.audioSentence), { label: `🔊 ${q.en}` });
      showQuizFb(ok, q.tokens.map((t) => `${t.ps} (${tr(t)})`).join(' → '));
    };
  }

  function showQuizFb(ok, detail) {
    updateQuizStats();
    const fb = document.getElementById('q-fb');
    fb.className = `feedback-bar ${ok ? 'ok' : 'miss'}`;
    fb.innerHTML = `<span><strong>${ok ? (state.dialect === 'hard' ? '🎉 Ḍēr kha!' : '🎉 Ḍēr ṣha!') : '🌱 Almost!'}</strong> ${esc(detail)}</span><button class="btn btn-xs btn-primary" id="q-next" type="button">Next →</button>`;
    document.getElementById('q-next').onclick = () => { quiz.idx++; quiz.answered = false; renderQuiz(); };
  }

  function exitQuiz() {
    quiz = null;
    document.getElementById('quiz-arena').classList.add('hidden');
    document.getElementById('quiz-mode-picker').classList.remove('hidden');
    updateQuizStats();
  }

  // ============================================================
  // 7. DEPLOY & APP DATA LINKS
  // ============================================================
  function renderDeploy() {
    const items = [
      { file: 'data/alphabet.json', desc: `${ALPHABET.length} letters + shapes + MP3 paths` },
      { file: 'data/vocab.json', desc: `${VOCAB.length} words, phrases & proverbs` },
      { file: 'data/grammar.json', desc: `${GRAMMAR.length} grammar lessons + MP3 paths` },
      { file: 'data/verbs.json', desc: `${VERBS.length} core verbs + sample MP3 paths` },
      { file: 'data/stories.json', desc: `${STORIES.length} graded stories + dual-voice audio` },
      { file: 'data/dialogues.json', desc: `${DIALOGUES.length} dual-voice conversations` },
      { file: 'data/poetry.json', desc: `${POETRY.length} poems, tappas & folk songs` },
      { file: 'data/stages.json', desc: `${STAGES.length} curriculum stages` },
      { file: 'data/sentences.json', desc: `${SENTENCES.length} SOV builder sentences` }
    ];
    document.getElementById('data-links').innerHTML = items.map((it) => `
      <a class="data-pill" href="${it.file}" target="_blank" rel="noopener">
        <strong>${esc(it.file)}</strong>
        <span style="color:var(--ink-muted);">${esc(it.desc)}</span>
      </a>
    `).join('');
  }

  // ============================================================
  // GLOBAL EVENTS & BOOT
  // ============================================================
  document.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
  document.addEventListener('touchstart', unlockAudio, { once: true, passive: true });

  document.addEventListener('click', (e) => {
    const navBtn = e.target.closest('[data-nav]');
    if (navBtn) {
      navigate(navBtn.dataset.nav);
      if (navBtn.id === 'bot-open-verbs') window.PashtoExtras?.setGrammarTab?.('verbs');
      return;
    }

    const startTod = e.target.closest('[data-action="start-toddler"]');
    if (startTod) { navigate('chat'); startChatStage(1); return; }

    const speakL = e.target.closest('[data-speak-letter]');
    if (speakL) {
      e.stopPropagation();
      const l = ALPHABET.find((x) => x.char === speakL.dataset.speakLetter);
      if (l) speakLetter(l);
      return;
    }

    const playUrlBtn = e.target.closest('[data-play-url]');
    if (playUrlBtn) {
      e.stopPropagation();
      playClip(voiceUrl(playUrlBtn.dataset.playUrl), { rate: state.slowAudio ? 0.78 : 1.0, label: playUrlBtn.dataset.playLabel || '' });
      return;
    }

    const playRawBtn = e.target.closest('[data-play-raw-url]');
    if (playRawBtn) {
      e.stopPropagation();
      playClip(playRawBtn.dataset.playRawUrl, { rate: state.slowAudio ? 0.78 : 1.0, label: playRawBtn.dataset.playLabel || '' });
      return;
    }

    const gramFilterBtn = e.target.closest('[data-gram-filter]');
    if (gramFilterBtn) {
      grammarFilter = gramFilterBtn.dataset.gramFilter;
      renderGrammar();
      return;
    }

    const openGramBtn = e.target.closest('[data-open-gram]');
    if (openGramBtn) {
      if (state.activeNav !== 'grammar') navigate('grammar');
      openGrammarLesson(openGramBtn.dataset.openGram);
      return;
    }

    const openDlgBtn = e.target.closest('[data-open-dlg]');
    if (openDlgBtn) {
      if (state.activeNav !== 'dialogues') navigate('dialogues');
      openDialogue(openDlgBtn.dataset.openDlg);
      return;
    }

    const poetryFilterBtn = e.target.closest('[data-poetry-filter]');
    if (poetryFilterBtn) {
      poetryFilter = poetryFilterBtn.dataset.poetryFilter;
      renderPoetry();
      return;
    }

    const openPoetryBtn = e.target.closest('[data-open-poetry]');
    if (openPoetryBtn) {
      if (state.activeNav !== 'poetry') navigate('poetry');
      openPoetry(openPoetryBtn.dataset.openPoetry);
      return;
    }

    const addSrsBtn = e.target.closest('[data-add-srs]');
    if (addSrsBtn) {
      e.stopPropagation();
      addToSrsQueue(addSrsBtn.dataset.addSrs);
      if (state.activeNav === 'home') renderWotd();
      if (state.activeNav === 'cards') renderCards(true);
      return;
    }

    const srsRateBtn = e.target.closest('[data-srs-rate]');
    if (srsRateBtn) {
      e.stopPropagation();
      rateCurrentCard(Number(srsRateBtn.dataset.srsRate));
      return;
    }

    const alphaTile = e.target.closest('[data-alpha-char]');
    if (alphaTile) {
      if (playAllRunning) { playAllRunning = false; clearTimeout(playAllTimer); document.getElementById('alpha-play-all-btn').textContent = '▶ Play All (ABC)'; }
      alphaSelectedChar = alphaTile.dataset.alphaChar;
      const l = ALPHABET.find((x) => x.char === alphaSelectedChar);
      if (l) speakLetter(l);
      renderAlphabet();
      return;
    }

    const alphaF = e.target.closest('[data-alpha-filter]');
    if (alphaF) { stopAllAlphabet(); alphaFilter = alphaF.dataset.alphaFilter; renderAlphabet(); return; }

    const spkW = e.target.closest('[data-speak-id]');
    if (spkW) { e.stopPropagation(); const w = VOCAB.find((v) => v.id === spkW.dataset.speakId); if (w) speakWord(w); return; }

    const spkEx = e.target.closest('[data-speak-ex]');
    if (spkEx) { e.stopPropagation(); const w = VOCAB.find((v) => v.id === spkEx.dataset.speakEx); if (w) speakWord(w, { example: true }); return; }

    const learnB = e.target.closest('[data-learn-id]');
    if (learnB) {
      e.stopPropagation();
      markMastered(learnB.dataset.learnId, true);
      playChime('good');
      learnB.classList.add('btn-done');
      learnB.textContent = '✓ Learned';
      if (state.activeNav === 'home') renderHome();
      return;
    }

    const openSt = e.target.closest('[data-open-stage]');
    if (openSt) { openStage(Number(openSt.dataset.openStage)); return; }

    const chatSt = e.target.closest('[data-chat-stage]');
    if (chatSt) { navigate('chat'); startChatStage(Number(chatSt.dataset.chatStage)); return; }

    const chipB = e.target.closest('[data-chip]');
    if (chipB) { submitChat(chipB.dataset.chip); return; }

    const modeB = e.target.closest('.mode-btn');
    if (modeB) { state.mode = modeB.dataset.mode; saveState(); updateHeader(); renderQuickChips(); return; }

    const cardC = e.target.closest('[data-card-cat]');
    if (cardC) { cardMode = 'browse'; cardFilter = cardC.dataset.cardCat; cardIdx = 0; cardFlipped = false; renderCards(true); return; }

    const qBtn = e.target.closest('[data-quiz]');
    if (qBtn) { startQuiz(qBtn.dataset.quiz); return; }
  });

  function submitChat(val) {
    const clean = val.trim();
    if (!clean) return;
    state.messages.push({ role: 'user', text: clean });
    saveState();
    renderChat();
    document.getElementById('chat-input').value = '';
    setTimeout(() => handleBot(clean), 100);
  }

  document.getElementById('chat-form').onsubmit = (e) => { e.preventDefault(); submitChat(document.getElementById('chat-input').value); };
  document.getElementById('clear-chat-btn').onclick = () => { state.guidedLesson = null; state.pendingQuiz = null; state.messages = [introMessage()]; saveState(); renderChat(); };

  const wotdNextBtn = document.getElementById('wotd-next-btn');
  if (wotdNextBtn) wotdNextBtn.onclick = () => { wotdOffset = (wotdOffset + 1) % WOTD_CURATED.length; renderWotd(); };

  document.getElementById('voice-toggle').onclick = () => {
    state.voice = state.voice === 'male' ? 'female' : 'male';
    saveState(); updateHeader();
    showToast(state.voice === 'male' ? '👨 Voice: GulNawaz (male)' : '👩 Voice: Latifa (female)');
    preloadAlphabetAudio(true);
    const sample = VOCAB.find((v) => v.id === 'w-salam');
    if (sample) speakWord(sample);
  };

  document.getElementById('dialect-toggle').onclick = () => {
    state.dialect = state.dialect === 'soft' ? 'hard' : 'soft';
    saveState(); updateHeader();
    if (state.activeNav === 'home') renderWotd();
    if (state.activeNav === 'alpha') renderAlphabet();
    if (state.activeNav === 'grammar') renderGrammar();
    if (state.activeNav === 'dialogues') renderDialogues();
    if (state.activeNav === 'poetry') renderPoetry();
    if (state.activeNav === 'chat') renderChat();
    if (state.activeNav === 'cards') renderFlashcard();
    window.PashtoExtras?.onDialectChange?.();
    showToast(state.dialect === 'hard' ? 'Dialect: Hard · Pakhtō (kh/g)' : 'Dialect: Soft · Paṣhtō (ṣh/ž)');
  };

  document.getElementById('theme-toggle').onclick = () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; saveState(); applyTheme(); };
  document.getElementById('alpha-slow-toggle').onclick = () => { state.slowAudio = !state.slowAudio; saveState(); updateHeader(); showToast(state.slowAudio ? '🐢 Slow mode (0.72×) ON' : 'Normal speed ON'); };
  document.getElementById('alpha-play-all-btn').onclick = playAllAlphabet;

  const flipCard = () => { if (!cardDeck.length) return; cardFlipped = !cardFlipped; renderFlashcard(); };
  document.getElementById('flashcard-stage').onclick = flipCard;
  document.getElementById('flashcard-stage').onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flipCard(); } };
  document.getElementById('card-flip-btn').onclick = flipCard;
  document.getElementById('card-prev-btn').onclick = () => { cardIdx--; cardFlipped = false; renderFlashcard(); };
  document.getElementById('card-next-btn').onclick = () => { cardIdx++; cardFlipped = false; renderFlashcard(); };
  document.getElementById('card-shuffle-btn').onclick = () => { cardDeck = shuffle(cardDeck); cardIdx = 0; cardFlipped = false; renderFlashcard(); };
  document.getElementById('card-mode-srs').onclick = () => { cardMode = 'srs'; cardIdx = 0; cardFlipped = false; renderCards(true); };
  document.getElementById('card-mode-browse').onclick = () => { cardMode = 'browse'; cardIdx = 0; cardFlipped = false; renderCards(true); };

  document.addEventListener('keydown', (e) => {
    if (state.activeNav !== 'cards') return;
    const tag = document.activeElement ? document.activeElement.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') { cardIdx++; cardFlipped = false; renderFlashcard(); return; }
    if (e.key === 'ArrowLeft') { cardIdx--; cardFlipped = false; renderFlashcard(); return; }
    if (e.key === ' ' && tag !== 'BUTTON' && document.activeElement !== document.getElementById('flashcard-stage')) {
      e.preventDefault(); flipCard(); return;
    }
    if (cardFlipped && cardDeck.length) {
      if (e.key === '1') rateCurrentCard(1);
      else if (e.key === '2') rateCurrentCard(3);
      else if (e.key === '3') rateCurrentCard(4);
      else if (e.key === '4') rateCurrentCard(5);
    }
  });

  // Reset confirmation
  document.getElementById('reset-prompt-btn').onclick = () => { document.getElementById('reset-prompt-btn').classList.add('hidden'); document.getElementById('reset-confirm-bar').classList.remove('hidden'); };
  document.getElementById('reset-cancel-btn').onclick = () => { document.getElementById('reset-confirm-bar').classList.add('hidden'); document.getElementById('reset-prompt-btn').classList.remove('hidden'); };
  document.getElementById('reset-confirm-btn').onclick = () => {
    stopAllAlphabet();
    stopDialoguePlay();
    stopPoetryPlay();
    window.PashtoExtras?.stopStoryPlay?.();
    window.PashtoExtras?.stopHandsFree?.();
    state = { ...defaultState, theme: state.theme, voice: state.voice, dailyLog: {}, favorites: [], tracedLetters: [], masteredStories: [], messages: [] };
    saveState();
    document.getElementById('reset-confirm-bar').classList.add('hidden');
    document.getElementById('reset-prompt-btn').classList.remove('hidden');
    updateHeader(); navigate(state.activeNav);
    showToast('Progress cleared.');
  };

  window.PashtoBuddy = {
    getState: () => state,
    setState: (next) => { state = next; },
    defaultState,
    saveState,
    loadState,
    getData: () => ({ ALPHABET, VOCAB, STAGES, SENTENCES, GRAMMAR, DIALOGUES, POETRY, STORIES, VERBS, AUDIO_META }),
    esc,
    tr,
    syl,
    exTr,
    shuffle,
    voiceUrl,
    showToast,
    playClip,
    stopCurrentAudio,
    playChime,
    speakLetter,
    speakWord,
    unlockAudio,
    addXP,
    markMastered,
    markLetterMastered,
    recordSrsMiss,
    addToSrsQueue,
    getDueIds,
    getSrs,
    updateHeader,
    applyTheme,
    navigate,
    getLetterForms,
    getSelectedAlphaChar: () => alphaSelectedChar,
    selectAlphaChar: (ch) => { alphaSelectedChar = ch; },
    openStage,
    openGrammarLesson,
    openDialogue,
    openPoetry,
    renderAlphabet,
    renderCards,
    renderHome,
    renderWotd,
    renderQuiz,
    showQuizFb,
    exitQuiz,
    getQuiz: () => quiz,
    isFav,
    toggleFav,
    favBtnHtml,
    logDailyActivity
  };

  async function boot() {
    applyTheme();
    try {
      const [alpha, vocab, stages, sentences, grammar, dialogues, poetry, stories, verbs, meta] = await Promise.all([
        fetch('data/alphabet.json').then((r) => r.json()),
        fetch('data/vocab.json').then((r) => r.json()),
        fetch('data/stages.json').then((r) => r.json()),
        fetch('data/sentences.json').then((r) => r.json()),
        fetch('data/grammar.json').then((r) => r.json()),
        fetch('data/dialogues.json').then((r) => r.json()),
        fetch('data/poetry.json').then((r) => r.json()),
        fetch('data/stories.json').then((r) => r.json()),
        fetch('data/verbs.json').then((r) => r.json()),
        fetch('data/audio-manifest.json').then((r) => r.json()).catch(() => null)
      ]);
      ALPHABET = alpha; VOCAB = vocab; STAGES = stages; SENTENCES = sentences;
      GRAMMAR = grammar; DIALOGUES = dialogues; POETRY = poetry; STORIES = stories; VERBS = verbs; AUDIO_META = meta;
      cardDeck = buildSmartDeck();
      updateHeader();
      navigate(state.activeNav || 'home');
      window.PashtoExtras?.init?.();
      // Quietly pre-warm active voice's 44 tiny letter MP3s (~196KB!) for zero-delay taps!
      setTimeout(() => preloadAlphabetAudio(), 400);
    } catch (err) {
      document.getElementById('home-soundboard').innerHTML = `<div class="card card-pad" style="grid-column:1/-1;">Please open this site through an HTTP server (e.g. <code>npx serve .</code> or Netlify/Vercel) so JSON data and instant MP3 audio load cleanly.</div>`;
    }
    if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  boot();
})();
