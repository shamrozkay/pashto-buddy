/* ============================================================
   Pashto Buddy — Power Features Module (extras.js)
   100% client-side, zero backend:
   • Modal System & Global Dictionary Search (Ctrl/Cmd+K or /)
   • Daily Goal, 12-Week Streak Heatmap & 8 Cultural Badges
   • Favorites / Study Notebook
   • Progress Backup & Restore (JSON file + UTF-8 Share Code)
   • Letter Tracing Canvas (44 letters × Alone/Start/Middle/End)
   • Voice Shadowing ("Record & Compare" via MediaRecorder)
   • Hands-Free / Commute Audio Flashcard Mode
   • Interactive Short Stories & Folk Tales Hub (word glosses)
   • Interactive 8-Verb Conjugator (inside Grammar tab)
   • Dictation & Spelling Quiz (virtual Pashto keyboard + diff)
   • Printable Alphabet, Flashcards & Favorites Sheets
   ============================================================ */

(() => {
  'use strict';

  const PB = () => window.PashtoBuddy;
  let activeModalCleanup = null;

  // ============================================================
  // 1. MODAL CONTROLLER
  // ============================================================
  function getBackdrop() { return document.getElementById('pb-modals'); }

  function closeModal() {
    if (activeModalCleanup) {
      try { activeModalCleanup(); } catch {}
      activeModalCleanup = null;
    }
    const bd = getBackdrop();
    if (bd) {
      bd.classList.add('hidden');
      bd.innerHTML = '';
    }
  }

  function openModal(title, bodyHtml, { onMount, onClose, maxWidth = '680px' } = {}) {
    closeModal();
    const bd = getBackdrop();
    if (!bd) return;
    bd.innerHTML = `
      <div class="pb-modal" style="max-width:${maxWidth};">
        <div class="pb-modal-head">
          <h3 id="pb-modal-title">${PB().esc(title)}</h3>
          <button class="btn btn-xs" id="pb-modal-close" type="button" aria-label="Close dialog">✕ Close</button>
        </div>
        <div id="pb-modal-body">${bodyHtml}</div>
      </div>
    `;
    bd.classList.remove('hidden');
    activeModalCleanup = onClose || null;
    document.getElementById('pb-modal-close').onclick = closeModal;
    bd.onclick = (e) => { if (e.target === bd) closeModal(); };
    if (onMount) onMount(document.getElementById('pb-modal-body'));
  }

  // ============================================================
  // 2. DAILY GOAL, 12-WEEK STREAK HEATMAP & 8 CULTURAL BADGES
  // ============================================================
  function dateKeyOffset(daysAgo) {
    const d = new Date();
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function calcCalendarStreak(log) {
    let count = 0;
    const todayCount = Number(log[dateKeyOffset(0)]) || 0;
    let start = todayCount > 0 ? 0 : 1;
    for (let i = start; i < 365; i++) {
      if ((Number(log[dateKeyOffset(i)]) || 0) > 0) count++;
      else break;
    }
    return count;
  }

  function totalLoggedActions(log) {
    return Object.values(log || {}).reduce((acc, v) => acc + (Number(v) || 0), 0);
  }

  function activeDaysCount(log) {
    return Object.values(log || {}).filter((v) => (Number(v) || 0) > 0).length;
  }

  function computeBadges(state) {
    const yeChars = ['ی', 'ي', 'ې', 'ۍ', 'ئ'];
    const yeDone = yeChars.every((c) => state.masteredLetters.includes(c) || state.tracedLetters.includes(c));
    const calStreak = calcCalendarStreak(state.dailyLog);
    const activeDays = activeDaysCount(state.dailyLog);
    const totalActs = totalLoggedActions(state.dailyLog);
    return [
      { icon: '🐣', name: 'First Steps', desc: 'Earn 10 XP or 1 word', earned: state.xp >= 10 || state.mastered.length >= 1 },
      { icon: '🍵', name: 'Chāy Regular', desc: '3 active days or 20 logs', earned: activeDays >= 3 || totalActs >= 20 },
      { icon: '✨', name: 'Yē Detective', desc: 'Learn/trace all 5 Yē', earned: yeDone },
      { icon: '🌹', name: 'Rahman Reader', desc: 'Finish 2 poems/songs', earned: state.masteredPoetry.length >= 2 },
      { icon: '📖', name: 'Storyteller', desc: 'Finish 1 short story', earned: state.masteredStories.length >= 1 },
      { icon: '⚡', name: 'Verb Builder', desc: 'Finish 2 grammar lessons', earned: state.masteredGrammar.length >= 2 },
      { icon: '🔥', name: '7-Day Flame', desc: '7-day or 7-hit streak', earned: calStreak >= 7 || state.streak >= 7 },
      { icon: '🎙️', name: 'Voice Shadower', desc: 'Record 1 voice clip', earned: (state.shadowCount || 0) >= 1 }
    ];
  }

  function renderHabit() {
    const host = document.getElementById('home-habit-wrap');
    if (!host || !PB()) return;
    const state = PB().getState();
    const esc = PB().esc;
    const goal = Number(state.dailyGoal) || 10;
    const todayVal = Number(state.dailyLog[dateKeyOffset(0)]) || 0;
    const pct = Math.min(100, Math.round((todayVal / goal) * 100));
    const calStreak = calcCalendarStreak(state.dailyLog);
    const activeDays = activeDaysCount(state.dailyLog);
    const badges = computeBadges(state);
    const earnedCount = badges.filter((b) => b.earned).length;

    // 84 days (12 weeks) oldest -> newest
    const cells = [];
    for (let i = 83; i >= 0; i--) {
      const k = dateKeyOffset(i);
      const n = Number(state.dailyLog[k]) || 0;
      const lv = n === 0 ? '' : (n >= goal ? 'lv4' : (n >= Math.ceil(goal * 0.6) ? 'lv3' : (n >= Math.ceil(goal * 0.25) ? 'lv2' : 'lv1')));
      cells.push(`<span class="hm-cell ${lv}" title="${esc(k)}: ${n} ${n === 1 ? 'activity' : 'activities'}"></span>`);
    }

    host.innerHTML = `
      <div class="habit-grid">
        <article class="card habit-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
            <div>
              <h2 class="home-block-title" style="margin:0; font-size:1.1rem;">Daily Goal &amp; Streak</h2>
              <span style="font-size:0.78rem; color:var(--ink-muted);">${calStreak} day streak · ${activeDays} active ${activeDays === 1 ? 'day' : 'days'} · ${state.favorites.length} ★ saved</span>
            </div>
            <div class="goal-pills">
              <span style="font-size:0.72rem; color:var(--ink-muted);">Goal:</span>
              ${[5, 10, 20].map((g) => `<button class="chip ${goal === g ? 'active' : ''}" type="button" data-daily-goal="${g}">${g}</button>`).join('')}
            </div>
          </div>
          <div class="progress-row">
            <div class="progress-track"><div class="progress-fill ${pct >= 100 ? 'green' : ''}" style="width:${pct}%"></div></div>
            <span class="mono">${todayVal}/${goal}${pct >= 100 ? ' 🎉' : ''}</span>
          </div>
          <div>
            <div style="font-size:0.72rem; color:var(--ink-muted); margin-bottom:6px;">Last 12 weeks activity (darker = closer to goal)</div>
            <div class="heatmap-wrap"><div class="heatmap-grid">${cells.join('')}</div></div>
          </div>
        </article>

        <article class="card habit-card">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <h2 class="home-block-title" style="margin:0; font-size:1.1rem;">Cultural Badges</h2>
            <span class="mono" style="font-size:0.78rem; color:var(--primary);">${earnedCount}/${badges.length} earned</span>
          </div>
          <div class="badges-strip">
            ${badges.map((b) => `
              <div class="badge-tile ${b.earned ? 'earned' : ''}" title="${esc(b.desc)}">
                <div class="b-ico">${b.icon}</div>
                <strong>${esc(b.name)}</strong>
                <span>${b.earned ? '✓ Unlocked' : esc(b.desc)}</span>
              </div>
            `).join('')}
          </div>
        </article>
      </div>
    `;

    host.querySelectorAll('[data-daily-goal]').forEach((btn) => {
      btn.onclick = () => {
        state.dailyGoal = Number(btn.dataset.dailyGoal);
        PB().saveState();
        renderHabit();
        PB().showToast(`🎯 Daily goal set to ${state.dailyGoal}!`);
      };
    });
  }

  // ============================================================
  // 3. GLOBAL DICTIONARY SEARCH (Ctrl/Cmd+K or /)
  // ============================================================
  function buildSearchIndex() {
    const { ALPHABET, VOCAB, GRAMMAR, DIALOGUES, POETRY, STORIES, VERBS } = PB().getData();
    const rows = [];

    ALPHABET.forEach((l) => rows.push({
      type: 'letter',
      label: 'Letter',
      id: l.char,
      ps: l.char,
      soft: `${l.name} · ${l.soundSoft} (${l.word})`,
      hard: `${l.name} · ${l.soundHard} (${l.word})`,
      en: `${l.name} — ${l.meaning}`,
      audio: l.audioLetter,
      raw: false,
      search: `${l.char} ${l.name} ${l.namePs} ${l.soundSoft} ${l.soundHard} ${l.word} ${l.meaning}`.toLowerCase()
    }));

    VOCAB.forEach((w) => rows.push({
      type: 'vocab',
      label: w.cat,
      id: w.id,
      ps: w.ps,
      soft: w.soft,
      hard: w.hard,
      en: w.en,
      audio: w.audioWord,
      raw: false,
      wordId: w.id,
      search: `${w.ps} ${w.soft} ${w.hard} ${w.en} ${w.cat} ${w.tip || ''}`.toLowerCase()
    }));

    VERBS.forEach((v) => rows.push({
      type: 'verb',
      label: 'Verb',
      id: v.id,
      ps: v.infinitive,
      soft: v.soft,
      hard: v.hard,
      en: `${v.en} — ${v.sampleEn}`,
      audio: v.sampleAudio,
      raw: false,
      search: `${v.infinitive} ${v.soft} ${v.hard} ${v.en} ${v.tip || ''} ${v.sampleText || ''} ${v.sampleEn || ''}`.toLowerCase()
    }));

    GRAMMAR.forEach((g) => rows.push({
      type: 'grammar',
      label: `Grammar · ${g.level}`,
      id: g.id,
      ps: g.psTag,
      soft: g.title,
      hard: g.title,
      en: g.summary,
      audio: g.examples[0]?.audio || '',
      raw: false,
      search: `${g.title} ${g.psTag} ${g.summary} ${g.examples.map((e) => `${e.ps} ${e.soft} ${e.hard} ${e.en}`).join(' ')}`.toLowerCase()
    }));

    STORIES.forEach((s) => rows.push({
      type: 'story',
      label: 'Story',
      id: s.id,
      ps: s.psTitle,
      soft: s.title,
      hard: s.title,
      en: s.summary,
      audio: s.lines[0]?.audio || '',
      raw: true,
      search: `${s.title} ${s.psTitle} ${s.summary} ${s.lines.map((l) => `${l.ps} ${l.soft} ${l.hard} ${l.en}`).join(' ')}`.toLowerCase()
    }));

    DIALOGUES.forEach((d) => rows.push({
      type: 'dialogue',
      label: 'Dialogue',
      id: d.id,
      ps: d.psTitle,
      soft: d.title,
      hard: d.title,
      en: d.setting,
      audio: d.lines[0]?.audio || '',
      raw: true,
      search: `${d.title} ${d.psTitle} ${d.setting} ${d.lines.map((l) => `${l.ps} ${l.soft} ${l.hard} ${l.en}`).join(' ')}`.toLowerCase()
    }));

    POETRY.forEach((p) => rows.push({
      type: 'poetry',
      label: p.category,
      id: p.id,
      ps: p.psTitle,
      soft: `${p.author} — ${p.title}`,
      hard: `${p.author} — ${p.title}`,
      en: p.lines[0]?.en || p.theme,
      audio: p.lines[0]?.audio || '',
      raw: false,
      search: `${p.title} ${p.psTitle} ${p.author} ${p.category} ${p.theme} ${p.lines.map((l) => `${l.ps} ${l.soft} ${l.hard} ${l.en}`).join(' ')}`.toLowerCase()
    }));

    return rows;
  }

  function openSearch(initialQuery = '') {
    const esc = PB().esc;
    const all = buildSearchIndex();
    let filter = 'all';

    openModal('Global Dictionary Search', `
      <input class="search-input-lg" id="gsearch-input" type="search" autocomplete="off"
        placeholder="Search English, Pashto, transliteration, verbs, poems, stories…" value="${esc(initialQuery)}" />
      <div class="filter-strip" id="gsearch-filters" style="margin:10px 0;">
        ${[
          ['all', 'All'], ['favs', '★ Favorites'], ['vocab', 'Words'], ['letter', 'Letters'],
          ['verb', 'Verbs'], ['grammar', 'Grammar'], ['story', 'Stories'], ['dialogue', 'Dialogues'], ['poetry', 'Poetry']
        ].map(([k, l]) => `<button class="chip ${k === filter ? 'active' : ''}" type="button" data-gs-filter="${k}">${l}</button>`).join('')}
      </div>
      <div class="mono" style="font-size:0.74rem; color:var(--ink-muted); margin-bottom:6px;" id="gsearch-count"></div>
      <div class="search-results" id="gsearch-results"></div>
    `, {
      maxWidth: '760px',
      onMount: (root) => {
        const input = root.querySelector('#gsearch-input');
        const resEl = root.querySelector('#gsearch-results');
        const cntEl = root.querySelector('#gsearch-count');

        const renderHits = () => {
          const q = input.value.trim().toLowerCase();
          const state = PB().getState();
          const isHard = state.dialect === 'hard';
          let hits = all.filter((r) => {
            if (filter === 'favs' && !PB().isFav(r.type, r.id)) return false;
            if (filter !== 'all' && filter !== 'favs' && r.type !== filter) return false;
            if (!q) return true;
            return r.search.includes(q);
          });
          const total = hits.length;
          hits = hits.slice(0, 45);
          cntEl.textContent = total > 45 ? `Showing 45 of ${total} matches (refine search to narrow)` : `${total} ${total === 1 ? 'match' : 'matches'} across ${all.length} entries`;

          if (!hits.length) {
            resEl.innerHTML = `<div style="text-align:center; padding:24px; color:var(--ink-muted); font-size:0.9rem;">${filter === 'favs' ? 'No saved favorites yet — tap ☆ on any word, letter, verb, story, or poem!' : 'No matches found. Try another spelling or English meaning.'}</div>`;
            return;
          }

          resEl.innerHTML = hits.map((h, i) => {
            const fav = PB().isFav(h.type, h.id);
            return `
              <div class="search-hit">
                <div class="search-hit-main">
                  <div class="search-hit-type">${esc(h.label)}</div>
                  <div class="ps search-hit-ps" dir="rtl" lang="ps">${esc(h.ps)}</div>
                  <div style="font-size:0.82rem;"><span class="mono" style="color:var(--primary);">${esc(isHard ? h.hard : h.soft)}</span> · ${esc(h.en)}</div>
                </div>
                <div class="search-hit-actions">
                  ${h.audio ? `<button class="btn btn-xs btn-primary" type="button" data-gs-hear="${i}">🔊</button>` : ''}
                  <button class="fav-btn ${fav ? 'active' : ''}" type="button" data-gs-fav="${i}">${fav ? '★' : '☆'}</button>
                  ${h.wordId ? `<button class="btn btn-xs" type="button" data-gs-srs="${esc(h.wordId)}" title="Add to SM-2 review">🧠</button>` : ''}
                  <button class="btn btn-xs" type="button" data-gs-open="${i}">Open →</button>
                </div>
              </div>
            `;
          }).join('');

          resEl.querySelectorAll('[data-gs-hear]').forEach((b) => {
            b.onclick = () => {
              const h = hits[Number(b.dataset.gsHear)];
              if (!h || !h.audio) return;
              const u = h.raw ? h.audio : PB().voiceUrl(h.audio);
              PB().playClip(u, { label: `🔊 ${h.ps}` });
            };
          });
          resEl.querySelectorAll('[data-gs-fav]').forEach((b) => {
            b.onclick = () => {
              const h = hits[Number(b.dataset.gsFav)];
              PB().toggleFav(h.type, h.id);
              renderHits();
            };
          });
          resEl.querySelectorAll('[data-gs-srs]').forEach((b) => {
            b.onclick = () => PB().addToSrsQueue(b.dataset.gsSrs);
          });
          resEl.querySelectorAll('[data-gs-open]').forEach((b) => {
            b.onclick = () => {
              const h = hits[Number(b.dataset.gsOpen)];
              closeModal();
              if (h.type === 'letter') { PB().selectAlphaChar(h.id); PB().navigate('alpha'); }
              else if (h.type === 'vocab') {
                const w = PB().getData().VOCAB.find((x) => x.id === h.id);
                if (w && w.stage) PB().openStage(w.stage);
                else PB().navigate('cards');
              } else if (h.type === 'verb') {
                selectedVerbId = h.id;
                PB().navigate('grammar');
                setGrammarTab('verbs');
              } else if (h.type === 'grammar') {
                PB().navigate('grammar');
                setGrammarTab('lessons');
                PB().openGrammarLesson(h.id);
              } else if (h.type === 'story') {
                PB().navigate('stories');
                openStory(h.id);
              } else if (h.type === 'dialogue') {
                PB().navigate('dialogues');
                PB().openDialogue(h.id);
              } else if (h.type === 'poetry') {
                PB().navigate('poetry');
                PB().openPoetry(h.id);
              }
            };
          });
        };

        root.querySelectorAll('[data-gs-filter]').forEach((b) => {
          b.onclick = () => {
            filter = b.dataset.gsFilter;
            root.querySelectorAll('[data-gs-filter]').forEach((x) => x.classList.toggle('active', x.dataset.gsFilter === filter));
            renderHits();
          };
        });
        input.oninput = renderHits;
        renderHits();
        setTimeout(() => input.focus(), 40);
      }
    });
  }

  // ============================================================
  // 4. PROGRESS BACKUP & RESTORE (JSON FILE + UTF-8 SHARE CODE)
  // ============================================================
  function encodeShareCode(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return 'PB1:' + btoa(bin);
  }

  function decodeShareCode(raw) {
    const s = String(raw || '').trim();
    if (s.startsWith('PB1:')) {
      const bin = atob(s.slice(4).replace(/\s+/g, ''));
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    }
    return JSON.parse(s);
  }

  function buildBackupPayload() {
    return { app: 'pashto-buddy', version: 1, exportedAt: new Date().toISOString(), state: PB().getState() };
  }

  function applyImportedPayload(payload) {
    if (!payload || typeof payload !== 'object') throw new Error('Invalid backup object');
    const incoming = payload.state && typeof payload.state === 'object' ? payload.state : payload;
    if (!('xp' in incoming) && !('mastered' in incoming) && !('srs' in incoming)) {
      throw new Error('Missing Pashto Buddy progress fields');
    }
    localStorage.setItem('pashto_buddy_state_v1', JSON.stringify(incoming));
    PB().setState(PB().loadState());
    PB().applyTheme();
    PB().updateHeader();
    PB().navigate(PB().getState().activeNav || 'home');
    renderHabit();
    PB().showToast('✅ Progress restored successfully!');
  }

  function exportJsonBackup() {
    const payload = buildBackupPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pashto-buddy-backup-${dateKeyOffset(0)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    PB().showToast('⬇ Backup JSON downloaded!');
  }

  function copyShareCode() {
    const code = encodeShareCode(buildBackupPayload());
    const openFallback = () => openModal('Your Progress Share Code', `
      <p style="margin:0 0 8px; font-size:0.86rem; color:var(--ink-muted);">Copy this code and paste it on another phone or browser using <strong>Paste Code</strong>.</p>
      <textarea class="chat-input" id="pb-code-out" rows="5" readonly style="width:100%; font-family:var(--font-mono); font-size:0.74rem;">${PB().esc(code)}</textarea>
    `, {
      onMount: (root) => { const ta = root.querySelector('#pb-code-out'); ta.focus(); ta.select(); }
    });
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code)
        .then(() => PB().showToast('📋 Share code copied to clipboard!'))
        .catch(openFallback);
    } else openFallback();
  }

  function openPasteBackup() {
    openModal('Restore Progress from Share Code or JSON', `
      <p style="margin:0 0 8px; font-size:0.86rem; color:var(--ink-muted);">Paste a <span class="mono">PB1:...</span> share code or the full contents of a backup JSON file:</p>
      <textarea class="chat-input" id="pb-paste-in" rows="6" style="width:100%; font-family:var(--font-mono); font-size:0.76rem;" placeholder="PB1:..."></textarea>
      <div style="display:flex; justify-content:flex-end; gap:8px; margin-top:10px;">
        <button class="btn btn-sm" id="pb-paste-cancel" type="button">Cancel</button>
        <button class="btn btn-sm btn-primary" id="pb-paste-apply" type="button">Restore Progress</button>
      </div>
    `, {
      onMount: (root) => {
        root.querySelector('#pb-paste-cancel').onclick = closeModal;
        root.querySelector('#pb-paste-apply').onclick = () => {
          try {
            const raw = root.querySelector('#pb-paste-in').value;
            const parsed = decodeShareCode(raw);
            applyImportedPayload(parsed);
            closeModal();
          } catch (err) {
            PB().showToast('⚠️ Invalid backup code or JSON.');
          }
        };
      }
    });
  }

  // ============================================================
  // 5. LETTER TRACING CANVAS (44 LETTERS × SHAPES)
  // ============================================================
  function openTrace(initialChar) {
    const { ALPHABET } = PB().getData();
    const esc = PB().esc;
    let curChar = initialChar || PB().getSelectedAlphaChar() || ALPHABET[0]?.char || 'ا';
    let formIdx = 0;
    let showGuide = true;
    let strokeWidth = 14;
    let strokes = 0;

    openModal('Letter Tracing Pad', `
      <div class="trace-wrap">
        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px; width:100%;">
          <button class="btn btn-xs" id="tr-prev" type="button">← Prev</button>
          <select id="tr-select" class="chat-input" style="padding:6px 10px; font-size:0.9rem; width:auto;">
            ${ALPHABET.map((l) => `<option value="${esc(l.char)}" ${l.char === curChar ? 'selected' : ''}>#${l.order} ${esc(l.char)} — ${esc(l.name)}</option>`).join('')}
          </select>
          <button class="btn btn-xs" id="tr-next" type="button">Next →</button>
        </div>

        <div class="filter-strip" id="tr-forms" style="justify-content:center;"></div>

        <div class="trace-box" id="tr-box">
          <div class="trace-baseline"></div>
          <div class="trace-ghost" id="tr-ghost" lang="ps"></div>
          <canvas class="trace-canvas" id="tr-canvas"></canvas>
        </div>

        <div id="tr-status" style="font-size:0.8rem; color:var(--ink-muted);">Trace inside the dashed pad using your finger or mouse!</div>

        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px;">
          <button class="btn btn-xs" id="tr-hear" type="button">🔊 Hear</button>
          <button class="btn btn-xs" id="tr-guide" type="button">👁️ Guide: On</button>
          <button class="btn btn-xs" id="tr-brush" type="button">Brush: Med</button>
          <button class="btn btn-xs" id="tr-clear" type="button">Clear</button>
          <button class="btn btn-xs btn-primary" id="tr-done" type="button">✓ Mark Traced (+5 XP)</button>
        </div>
      </div>
    `, {
      maxWidth: '520px',
      onMount: (root) => {
        const canvas = root.querySelector('#tr-canvas');
        const ctx = canvas.getContext('2d');
        const ghost = root.querySelector('#tr-ghost');
        const formsEl = root.querySelector('#tr-forms');
        const selectEl = root.querySelector('#tr-select');
        const statusEl = root.querySelector('#tr-status');
        const doneBtn = root.querySelector('#tr-done');

        const sizeCanvas = () => {
          const rect = canvas.getBoundingClientRect();
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          canvas.width = Math.max(260, Math.round(rect.width * dpr));
          canvas.height = Math.max(260, Math.round(rect.height * dpr));
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
        };

        const clearPad = () => {
          const r = canvas.getBoundingClientRect();
          ctx.clearRect(0, 0, r.width + 20, r.height + 20);
          strokes = 0;
        };

        const syncDoneBtn = () => {
          const traced = PB().getState().tracedLetters.includes(curChar);
          doneBtn.textContent = traced ? '✓ Traced!' : '✓ Mark Traced (+5 XP)';
          doneBtn.classList.toggle('btn-done', traced);
          doneBtn.classList.toggle('btn-primary', !traced);
        };

        const renderLetterState = () => {
          const l = ALPHABET.find((x) => x.char === curChar) || ALPHABET[0];
          curChar = l.char;
          selectEl.value = curChar;
          const forms = PB().getLetterForms(l);
          if (formIdx >= forms.length) formIdx = 0;
          formsEl.innerHTML = forms.map((f, i) => `<button class="chip ${i === formIdx ? 'active' : ''}" type="button" data-tr-form="${i}">${esc(f.label)} (<span class="ps" lang="ps">${esc(f.form)}</span>)</button>`).join('');
          formsEl.querySelectorAll('[data-tr-form]').forEach((b) => {
            b.onclick = () => { formIdx = Number(b.dataset.trForm); clearPad(); renderLetterState(); };
          });
          ghost.textContent = forms[formIdx].form;
          ghost.style.opacity = showGuide ? '0.18' : '0';
          const isHard = PB().getState().dialect === 'hard';
          statusEl.textContent = `${l.name} (${isHard ? l.soundHard : l.soundSoft}) — ${l.nonJoin ? 'Right-joining only' : 'Joins both sides'}`;
          syncDoneBtn();
        };

        sizeCanvas();
        renderLetterState();

        let drawing = false;
        let last = null;
        const pos = (e) => {
          const r = canvas.getBoundingClientRect();
          return { x: e.clientX - r.left, y: e.clientY - r.top };
        };
        const getInkColor = () => getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#19607a';

        canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          drawing = true;
          canvas.setPointerCapture?.(e.pointerId);
          last = pos(e);
          ctx.fillStyle = getInkColor();
          ctx.beginPath();
          ctx.arc(last.x, last.y, strokeWidth / 2, 0, Math.PI * 2);
          ctx.fill();
          strokes++;
          if (strokes === 2) statusEl.textContent = '✨ Nice strokes! Tap "Mark Traced" when happy.';
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!drawing || !last) return;
          e.preventDefault();
          const p = pos(e);
          ctx.strokeStyle = getInkColor();
          ctx.lineWidth = strokeWidth;
          ctx.beginPath();
          ctx.moveTo(last.x, last.y);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          last = p;
        });
        const stopDraw = () => { drawing = false; last = null; };
        canvas.addEventListener('pointerup', stopDraw);
        canvas.addEventListener('pointercancel', stopDraw);

        const moveBy = (delta) => {
          const i = ALPHABET.findIndex((x) => x.char === curChar);
          const next = ALPHABET[(i + delta + ALPHABET.length) % ALPHABET.length];
          curChar = next.char;
          formIdx = 0;
          clearPad();
          renderLetterState();
          PB().speakLetter(next);
        };

        root.querySelector('#tr-prev').onclick = () => moveBy(-1);
        root.querySelector('#tr-next').onclick = () => moveBy(1);
        selectEl.onchange = () => { curChar = selectEl.value; formIdx = 0; clearPad(); renderLetterState(); };
        root.querySelector('#tr-hear').onclick = () => { const l = ALPHABET.find((x) => x.char === curChar); if (l) PB().speakLetter(l); };
        root.querySelector('#tr-guide').onclick = (e) => {
          showGuide = !showGuide;
          e.target.textContent = showGuide ? '👁️ Guide: On' : '👁️ Guide: Off';
          ghost.style.opacity = showGuide ? '0.18' : '0';
        };
        const widths = [8, 14, 22];
        const names = ['Thin', 'Med', 'Bold'];
        let wIdx = 1;
        root.querySelector('#tr-brush').onclick = (e) => {
          wIdx = (wIdx + 1) % widths.length;
          strokeWidth = widths[wIdx];
          e.target.textContent = `Brush: ${names[wIdx]}`;
        };
        root.querySelector('#tr-clear').onclick = clearPad;
        doneBtn.onclick = () => {
          const st = PB().getState();
          if (!st.tracedLetters.includes(curChar)) {
            st.tracedLetters.push(curChar);
            PB().addXP(5);
            PB().playChime('good');
            PB().showToast(`✍️ Traced ${curChar}! (+5 XP)`);
          } else {
            PB().showToast(`✓ Already traced ${curChar}!`);
          }
          syncDoneBtn();
        };
      }
    });
  }

  // ============================================================
  // 6. VOICE SHADOWING ("RECORD & COMPARE")
  // ============================================================
  function pickSupportedMime() {
    if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/mp4',
      'audio/webm',
      'audio/ogg;codecs=opus'
    ];
    return candidates.find((t) => {
      try { return MediaRecorder.isTypeSupported(t); } catch { return false; }
    }) || '';
  }

  function describeMicError(err) {
    const name = err?.name || '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return '⚠️ Microphone permission blocked. Tap the lock/settings icon in your browser address bar, allow Microphone, and try again.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return '⚠️ No microphone detected on this device. Plug in or enable a mic and retry.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return '⚠️ Microphone is busy in another app or tab. Close the other recorder/call and retry.';
    }
    if (name === 'SecurityError' || !window.isSecureContext) {
      return '⚠️ Microphone requires HTTPS (secure site). Open the deployed HTTPS link instead of http:// or file://.';
    }
    return `⚠️ Could not start microphone (${name || err?.message || 'unknown error'}).`;
  }

  function openShadow({ text, translit = '', en = '', audioUrl = '', rawAudio = false }) {
    const esc = PB().esc;
    const playUrl = rawAudio ? audioUrl : PB().voiceUrl(audioUrl);
    let mediaRecorder = null;
    let stream = null;
    let chunks = [];
    let recordedBlob = null;
    let blobUrl = null;
    let recording = false;
    let meterRaf = null;
    let timerIv = null;
    let meterSource = null;
    let recStart = 0;

    PB().setAudioSessionMode('play-and-record');

    const stopMeter = () => {
      if (meterRaf) { cancelAnimationFrame(meterRaf); meterRaf = null; }
      if (timerIv) { clearInterval(timerIv); timerIv = null; }
      try { meterSource?.disconnect(); } catch {}
      meterSource = null;
    };

    const stopStream = () => {
      try { if (stream) stream.getTracks().forEach((t) => t.stop()); } catch {}
      stream = null;
    };

    const cleanup = () => {
      stopMeter();
      try { if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop(); } catch {}
      recording = false;
      stopStream();
      if (blobUrl) { URL.revokeObjectURL(blobUrl); blobUrl = null; }
      recordedBlob = null;
      PB().stopCurrentAudio();
      PB().setAudioSessionMode('playback');
    };

    openModal('Voice Shadowing · Record & Compare', `
      <div class="shadow-box">
        <div class="ps" style="font-size:2rem; font-weight:700; line-height:1.6;" dir="rtl" lang="ps">${esc(text)}</div>
        ${translit ? `<div class="mono" style="font-size:0.84rem; color:var(--primary);">${esc(translit)}</div>` : ''}
        ${en ? `<div style="font-size:0.86rem; color:var(--ink-muted);">${esc(en)}</div>` : ''}
        <div class="shadow-meter-wrap hidden" id="sh-meter-wrap">
          <div class="shadow-meter-track"><div class="shadow-meter-fill" id="sh-meter-fill"></div></div>
          <span class="mono" id="sh-timer">0.0s</span>
        </div>
        <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:8px;">
          ${playUrl ? `<button class="btn btn-sm btn-primary" id="sh-native" type="button">🔊 Hear Native</button>` : ''}
          <button class="btn btn-sm shadow-rec-btn" id="sh-rec" type="button">🎙️ Record Me</button>
          <button class="btn btn-sm" id="sh-play" type="button" disabled>▶ Play Mine</button>
          ${playUrl ? `<button class="btn btn-sm" id="sh-compare" type="button" disabled>🔁 Compare</button>` : ''}
        </div>
        <div id="sh-status" style="font-size:0.8rem; color:var(--ink-muted); margin-top:4px;">🔒 Private on-device only — recordings never leave your browser.</div>
        <audio id="sh-audio-el" controls playsinline preload="auto" class="hidden" style="width:100%; max-width:340px; margin-top:6px;"></audio>
      </div>
    `, {
      maxWidth: '540px',
      onClose: cleanup,
      onMount: (root) => {
        const nativeBtn = root.querySelector('#sh-native');
        const recBtn = root.querySelector('#sh-rec');
        const playBtn = root.querySelector('#sh-play');
        const cmpBtn = root.querySelector('#sh-compare');
        const statusEl = root.querySelector('#sh-status');
        const audioEl = root.querySelector('#sh-audio-el');
        const meterWrap = root.querySelector('#sh-meter-wrap');
        const meterFill = root.querySelector('#sh-meter-fill');
        const timerEl = root.querySelector('#sh-timer');

        const playMine = async (onDone = null) => {
          if (!recordedBlob && !blobUrl) return;
          // Prefer Web Audio buffer playback (works smoothly on iOS Safari inside Compare callback!)
          const ok = await PB().playRecordedBlob(recordedBlob, onDone);
          if (ok) return;
          try {
            audioEl.currentTime = 0;
            audioEl.onended = () => { if (onDone) onDone(); };
            await audioEl.play();
          } catch (e) {
            statusEl.textContent = '⚠️ Tap the Play triangle on the audio bar below to hear your clip.';
            if (onDone) onDone();
          }
        };

        if (nativeBtn) nativeBtn.onclick = () => {
          PB().unlockAudio();
          PB().playClip(playUrl, { label: '🔊 Native voice' });
        };

        const startMeter = (mediaStream) => {
          try {
            const ctx = PB().ensureAudioCtx();
            if (!ctx) return;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            meterSource = ctx.createMediaStreamSource(mediaStream);
            meterSource.connect(analyser);
            const data = new Uint8Array(analyser.frequencyBinCount);
            const draw = () => {
              if (!recording) return;
              analyser.getByteFrequencyData(data);
              let sum = 0;
              for (let i = 0; i < data.length; i++) sum += data[i];
              const avg = sum / data.length;
              const pct = Math.min(100, Math.round((avg / 90) * 100));
              meterFill.style.width = `${Math.max(4, pct)}%`;
              meterRaf = requestAnimationFrame(draw);
            };
            draw();
          } catch {}
        };

        recBtn.onclick = async () => {
          PB().unlockAudio();
          if (recording && mediaRecorder) {
            try {
              if (mediaRecorder.state === 'recording') {
                try { mediaRecorder.requestData?.(); } catch {}
                mediaRecorder.stop();
              }
            } catch {}
            return;
          }

          if (!window.isSecureContext) {
            statusEl.textContent = describeMicError({ name: 'SecurityError' });
            return;
          }
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
            statusEl.textContent = '⚠️ This browser does not support in-page microphone recording. Try Chrome, Safari (iOS 14.3+), or Firefox over HTTPS.';
            return;
          }

          PB().stopCurrentAudio();
          audioEl.pause?.();
          PB().setAudioSessionMode('play-and-record');

          try {
            try {
              stream = await navigator.mediaDevices.getUserMedia({
                audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
              });
            } catch (firstErr) {
              if (firstErr?.name === 'OverconstrainedError' || firstErr?.name === 'TypeError') {
                stream = await navigator.mediaDevices.getUserMedia({ audio: true });
              } else {
                throw firstErr;
              }
            }

            const chosenMime = pickSupportedMime();
            chunks = [];
            try {
              mediaRecorder = chosenMime
                ? new MediaRecorder(stream, { mimeType: chosenMime })
                : new MediaRecorder(stream);
            } catch {
              mediaRecorder = new MediaRecorder(stream);
            }

            mediaRecorder.ondataavailable = (e) => {
              if (e.data && e.data.size > 0) chunks.push(e.data);
            };
            mediaRecorder.onerror = (e) => {
              stopMeter();
              stopStream();
              recording = false;
              recBtn.classList.remove('recording');
              recBtn.textContent = '🎙️ Try Again';
              meterWrap.classList.add('hidden');
              statusEl.textContent = `⚠️ Recording error (${e?.error?.name || 'unknown'}). Please try again.`;
            };
            mediaRecorder.onstop = () => {
              recording = false;
              stopMeter();
              stopStream();
              recBtn.classList.remove('recording');
              recBtn.textContent = '🎙️ Re-record';
              meterWrap.classList.add('hidden');

              if (!chunks.length) {
                statusEl.textContent = '⚠️ No audio was captured. Speak closer to the mic and record for at least 1 second.';
                return;
              }

              const finalType = chunks[0]?.type || chosenMime || mediaRecorder.mimeType || 'audio/mp4';
              recordedBlob = new Blob(chunks, { type: finalType });
              if (blobUrl) URL.revokeObjectURL(blobUrl);
              blobUrl = URL.createObjectURL(recordedBlob);
              audioEl.src = blobUrl;
              audioEl.load();
              audioEl.classList.remove('hidden');
              playBtn.disabled = false;
              if (cmpBtn) cmpBtn.disabled = false;
              const st = PB().getState();
              st.shadowCount = (st.shadowCount || 0) + 1;
              PB().logDailyActivity(1);
              statusEl.textContent = `✅ Recorded (${Math.max(0.1, (Date.now() - recStart) / 1000).toFixed(1)}s)! Tap Play Mine or Compare.`;
            };

            // Use a 200ms timeslice so Safari/Android flush chunks reliably
            try { mediaRecorder.start(200); } catch { mediaRecorder.start(); }
            recording = true;
            recStart = Date.now();
            recBtn.classList.add('recording');
            recBtn.textContent = '⏹ Stop Recording';
            meterWrap.classList.remove('hidden');
            timerEl.textContent = '0.0s';
            timerIv = setInterval(() => {
              timerEl.textContent = `${((Date.now() - recStart) / 1000).toFixed(1)}s`;
            }, 100);
            startMeter(stream);
            statusEl.textContent = '● Recording… speak clearly, then tap Stop.';
          } catch (err) {
            stopMeter();
            stopStream();
            meterWrap.classList.add('hidden');
            statusEl.textContent = describeMicError(err);
          }
        };

        playBtn.onclick = () => {
          statusEl.textContent = '▶ Playing your recording…';
          playMine(() => {
            statusEl.textContent = '✅ Ready! Record again or Compare side-by-side.';
          });
        };

        if (cmpBtn) cmpBtn.onclick = () => {
          if (!recordedBlob || !playUrl) return;
          statusEl.textContent = '1️⃣ Listening to native Pashto…';
          PB().playClip(playUrl, {
            onDone: () => {
              statusEl.textContent = '2️⃣ Now playing your recording…';
              setTimeout(() => {
                playMine(() => {
                  statusEl.textContent = '✅ Done! Tap Re-record to keep sharpening your accent.';
                });
              }, 350);
            }
          });
        };
      }
    });
  }

  // ============================================================
  // 7. HANDS-FREE / COMMUTE AUDIO FLASHCARDS
  // ============================================================
  let hfTimer = null;
  let hfActive = false;

  function stopHandsFree() {
    hfActive = false;
    clearTimeout(hfTimer);
    PB()?.stopCurrentAudio();
    try { window.speechSynthesis?.cancel(); } catch {}
  }

  function openHandsFree() {
    const { VOCAB } = PB().getData();
    const esc = PB().esc;
    let source = 'due';
    let pauseSec = 3;
    let readEn = true;
    let deck = [];
    let idx = 0;

    const buildDeck = () => {
      const st = PB().getState();
      if (source === 'due') {
        const ids = PB().getDueIds();
        const due = ids.map((id) => VOCAB.find((v) => v.id === id)).filter(Boolean);
        return due.length ? due : PB().shuffle(VOCAB).slice(0, 15);
      }
      if (source === 'favs') {
        const favs = VOCAB.filter((v) => PB().isFav('vocab', v.id));
        return favs.length ? favs : [];
      }
      return PB().shuffle(VOCAB).slice(0, 25);
    };

    openModal('Hands-Free Audio Flashcards', `
      <div style="display:flex; flex-wrap:wrap; gap:6px; justify-content:center; margin-bottom:10px;">
        <button class="chip active" type="button" data-hf-src="due">🧠 Due / Smart</button>
        <button class="chip" type="button" data-hf-src="favs">★ Favorites</button>
        <button class="chip" type="button" data-hf-src="all">🔀 25 Random</button>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:10px; justify-content:center; align-items:center; font-size:0.8rem; margin-bottom:12px;">
        <span>Pause:
          ${[2, 3, 4].map((s) => `<button class="chip ${s === pauseSec ? 'active' : ''}" type="button" data-hf-pause="${s}">${s}s</button>`).join('')}
        </span>
        <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;">
          <input type="checkbox" id="hf-read-en" checked /> Speak English meaning
        </label>
      </div>
      <div class="hf-stage">
        <div class="hf-countdown" id="hf-phase">Ready — press Start to loop hands-free</div>
        <div style="font-size:2.2rem;" id="hf-emoji">🎧</div>
        <div class="ps" id="hf-ps" style="font-size:2.3rem; font-weight:700;" lang="ps">پښتو</div>
        <div class="mono word-tr" id="hf-tr">Commute mode</div>
        <div id="hf-en" style="font-size:1.15rem; font-weight:800; min-height:1.6em;"></div>
        <div class="mono" style="font-size:0.74rem; color:var(--ink-subtle);" id="hf-counter"></div>
      </div>
      <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:12px;">
        <button class="btn btn-sm btn-primary" id="hf-toggle" type="button">▶ Start Loop</button>
        <button class="btn btn-sm" id="hf-skip" type="button">⏭ Skip</button>
        <button class="btn btn-sm" id="hf-stop" type="button">⏹ Stop</button>
      </div>
    `, {
      maxWidth: '520px',
      onClose: stopHandsFree,
      onMount: (root) => {
        const phaseEl = root.querySelector('#hf-phase');
        const emojiEl = root.querySelector('#hf-emoji');
        const psEl = root.querySelector('#hf-ps');
        const trEl = root.querySelector('#hf-tr');
        const enEl = root.querySelector('#hf-en');
        const cntEl = root.querySelector('#hf-counter');
        const toggleBtn = root.querySelector('#hf-toggle');

        const speakEnglish = (text, done) => {
          if (!readEn || !('speechSynthesis' in window)) { hfTimer = setTimeout(done, 1100); return; }
          try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = 'en-US';
            u.rate = 0.96;
            u.onend = done;
            u.onerror = done;
            window.speechSynthesis.speak(u);
          } catch { hfTimer = setTimeout(done, 1100); }
        };

        const runStep = () => {
          if (!hfActive) return;
          if (!deck.length) {
            phaseEl.textContent = source === 'favs' ? 'No favorite words saved yet!' : 'Deck empty.';
            hfActive = false; toggleBtn.textContent = '▶ Start Loop'; return;
          }
          if (idx >= deck.length) idx = 0;
          const w = deck[idx];
          emojiEl.textContent = w.emoji;
          psEl.textContent = w.ps;
          trEl.textContent = PB().tr(w);
          enEl.textContent = '…';
          cntEl.textContent = `Card ${idx + 1} / ${deck.length}`;
          phaseEl.textContent = '🔊 Listening to Pashto…';

          PB().playClip(PB().voiceUrl(w.audioWord), {
            onDone: () => {
              if (!hfActive) return;
              phaseEl.textContent = `🤔 Think of the meaning (${pauseSec}s)…`;
              hfTimer = setTimeout(() => {
                if (!hfActive) return;
                enEl.textContent = w.en;
                phaseEl.textContent = `✅ ${w.en}`;
                speakEnglish(w.en.replace(/\([^)]*\)/g, ''), () => {
                  if (!hfActive) return;
                  idx++;
                  hfTimer = setTimeout(runStep, 800);
                });
              }, pauseSec * 1000);
            }
          });
        };

        root.querySelectorAll('[data-hf-src]').forEach((b) => {
          b.onclick = () => {
            source = b.dataset.hfSrc;
            root.querySelectorAll('[data-hf-src]').forEach((x) => x.classList.toggle('active', x.dataset.hfSrc === source));
            deck = buildDeck(); idx = 0;
            if (hfActive) { stopHandsFree(); hfActive = true; runStep(); }
          };
        });
        root.querySelectorAll('[data-hf-pause]').forEach((b) => {
          b.onclick = () => {
            pauseSec = Number(b.dataset.hfPause);
            root.querySelectorAll('[data-hf-pause]').forEach((x) => x.classList.toggle('active', Number(x.dataset.hfPause) === pauseSec));
          };
        });
        root.querySelector('#hf-read-en').onchange = (e) => { readEn = e.target.checked; };

        toggleBtn.onclick = () => {
          PB().unlockAudio();
          if (hfActive) {
            stopHandsFree();
            toggleBtn.textContent = '▶ Resume';
            phaseEl.textContent = 'Paused';
          } else {
            if (!deck.length) deck = buildDeck();
            hfActive = true;
            toggleBtn.textContent = '⏸ Pause';
            runStep();
          }
        };
        root.querySelector('#hf-skip').onclick = () => {
          stopHandsFree();
          if (!deck.length) deck = buildDeck();
          idx++;
          hfActive = true;
          toggleBtn.textContent = '⏸ Pause';
          runStep();
        };
        root.querySelector('#hf-stop').onclick = () => {
          stopHandsFree();
          idx = 0;
          toggleBtn.textContent = '▶ Start Loop';
          phaseEl.textContent = 'Stopped — press Start anytime';
        };
      }
    });
  }

  // ============================================================
  // 8. INTERACTIVE SHORT STORIES & FOLK TALES HUB
  // ============================================================
  let storyPlaying = false;
  let storyTimer = null;
  let storyHideEn = false;

  function stopStoryPlay() {
    storyPlaying = false;
    clearTimeout(storyTimer);
    PB()?.stopCurrentAudio();
    document.querySelectorAll('.story-line-card').forEach((el) => el.classList.remove('playing'));
    const btn = document.getElementById('story-play-all');
    if (btn) btn.textContent = '▶ Play Full Story';
  }

  function markStoryMastered(id, pts = true) {
    const st = PB().getState();
    if (!st.masteredStories.includes(id)) {
      st.masteredStories.push(id);
      if (pts) PB().addXP(15);
      else PB().saveState();
      PB().updateHeader();
    }
  }

  function renderStories() {
    stopStoryPlay();
    const { STORIES } = PB().getData();
    const st = PB().getState();
    const esc = PB().esc;
    const listEl = document.getElementById('story-list');
    const detailEl = document.getElementById('story-detail');
    if (!listEl || !detailEl) return;
    listEl.classList.remove('hidden');
    detailEl.classList.add('hidden');
    PB().updateHeader();

    listEl.innerHTML = STORIES.map((s) => {
      const done = st.masteredStories.includes(s.id);
      return `
        <article class="card story-card">
          <div>
            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <span class="level-pill ${esc(s.level.toLowerCase())}">${esc(s.level)}</span>
              <div style="display:flex; align-items:center; gap:6px;">
                ${PB().favBtnHtml('story', s.id)}
                ${done ? '<span class="stage-badge" style="background:var(--success-soft); color:var(--success);">✓ Completed</span>' : `<span class="mono" style="font-size:0.74rem; color:var(--ink-subtle);">${s.lines.length} lines</span>`}
              </div>
            </div>
            <h3>${s.icon} ${esc(s.title)} <span class="ps" style="font-size:0.95rem; color:var(--primary); font-weight:600;" lang="ps">(${esc(s.psTitle)})</span></h3>
            <p>${esc(s.summary)}</p>
          </div>
          <div class="stage-actions">
            <button class="btn btn-sm btn-primary" type="button" data-open-story="${esc(s.id)}">Read &amp; Listen →</button>
            <button class="btn btn-sm" type="button" data-play-raw-url="${esc(s.lines[0].audio)}" data-play-label="${esc(s.title)}">🔊 Line 1</button>
          </div>
        </article>
      `;
    }).join('');
  }

  function openStory(id) {
    const { STORIES, VOCAB } = PB().getData();
    const s = STORIES.find((x) => x.id === id);
    if (!s) return;
    stopStoryPlay();
    const esc = PB().esc;
    const isHard = PB().getState().dialect === 'hard';
    const done = PB().getState().masteredStories.includes(s.id);
    const idx = STORIES.findIndex((x) => x.id === id);
    const prev = idx > 0 ? STORIES[idx - 1] : null;
    const next = idx < STORIES.length - 1 ? STORIES[idx + 1] : null;

    document.getElementById('story-list').classList.add('hidden');
    const detailEl = document.getElementById('story-detail');
    detailEl.classList.remove('hidden');

    detailEl.innerHTML = `
      <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin-bottom:14px;">
        <button class="btn btn-sm" id="back-to-stories" type="button">← All Stories</button>
        <div style="display:flex; flex-wrap:wrap; gap:8px; align-items:center;">
          ${PB().favBtnHtml('story', s.id, 'Save')}
          <button class="btn btn-sm" id="story-hide-btn" type="button">${storyHideEn ? '👁️ Show English' : '🙈 Hide English'}</button>
          <button class="btn btn-sm btn-primary" id="story-play-all" type="button">▶ Play Full Story</button>
        </div>
      </div>

      <article class="card story-stage">
        <div>
          <span class="level-pill ${esc(s.level.toLowerCase())}">${esc(s.level)} · Story ${s.order}/${STORIES.length}</span>
          <h3 style="margin:8px 0 4px; font-size:1.45rem; font-weight:800;">${s.icon} ${esc(s.title)} <span class="ps" style="color:var(--primary); font-size:1.2rem;" lang="ps">(${esc(s.psTitle)})</span></h3>
          <p style="margin:0; font-size:0.9rem; color:var(--ink-muted);">${esc(s.summary)} Tap any word chip below a line to inspect &amp; save it!</p>
        </div>

        <div id="story-lines-box" style="display:flex; flex-direction:column; gap:12px;" class="${storyHideEn ? 'poetry-blur' : ''}">
          ${s.lines.map((ln, i) => `
            <div class="story-line-card" data-story-card="${i}">
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px; align-items:center;">
                <span style="font-size:0.74rem; color:var(--ink-muted); font-weight:700;">${ln.voice === 'female' ? '👩 Latifa' : '👨 GulNawaz'} · Line ${i + 1}</span>
                <div style="display:flex; gap:6px;">
                  <button class="btn btn-xs btn-primary" type="button" data-story-line="${i}">🔊 Hear</button>
                  <button class="btn btn-xs" type="button" data-story-shadow="${i}">🎙️ Shadow</button>
                </div>
              </div>
              <div class="ps" style="font-size:1.45rem; font-weight:700; line-height:1.75;" dir="rtl" lang="ps">${esc(ln.ps)}</div>
              <div class="mono verse-tr" style="font-size:0.8rem; color:var(--primary);">${esc(isHard ? ln.hard : ln.soft)}</div>
              <div class="verse-en" style="font-size:0.9rem; color:var(--ink-muted);">${esc(ln.en)}</div>
              ${ln.gloss && ln.gloss.length ? `
                <div class="story-gloss-row">
                  ${ln.gloss.map(([gp, ge]) => `<button class="gloss-chip" type="button" data-gloss-ps="${esc(gp)}" data-gloss-en="${esc(ge)}"><span class="ps" lang="ps">${esc(gp)}</span><span style="color:var(--ink-muted);">= ${esc(ge)}</span></button>`).join('')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>

        ${s.quiz ? `
          <div class="grammar-quiz-box">
            <div style="font-size:0.8rem; font-weight:700; color:var(--primary); text-transform:uppercase; letter-spacing:0.04em;">Comprehension Check</div>
            <div style="font-size:0.95rem; font-weight:700;">${esc(s.quiz.prompt)}</div>
            <div class="grammar-quiz-opts">
              ${s.quiz.options.map((opt, i) => `<button class="choice-btn" type="button" data-story-ans="${i}">${esc(opt)}</button>`).join('')}
            </div>
            <div id="story-quiz-fb" class="hidden"></div>
          </div>
        ` : ''}

        <div class="spot-nav" style="margin-top:4px;">
          ${prev ? `<button class="btn btn-xs" type="button" data-open-story="${esc(prev.id)}">← ${esc(prev.title)}</button>` : '<span></span>'}
          <button class="btn btn-xs ${done ? 'btn-done' : ''}" id="story-done-btn" type="button">${done ? '✓ Completed' : 'Mark Completed (+15 XP)'}</button>
          ${next ? `<button class="btn btn-xs btn-primary" type="button" data-open-story="${esc(next.id)}">Next: ${esc(next.title)} →</button>` : `<button class="btn btn-xs btn-primary" type="button" data-nav="poetry">Explore Poetry →</button>`}
        </div>
      </article>
    `;

    detailEl.querySelector('#back-to-stories').onclick = renderStories;
    detailEl.querySelector('#story-hide-btn').onclick = () => {
      storyHideEn = !storyHideEn;
      detailEl.querySelector('#story-lines-box').classList.toggle('poetry-blur', storyHideEn);
      detailEl.querySelector('#story-hide-btn').textContent = storyHideEn ? '👁️ Show English' : '🙈 Hide English';
    };
    detailEl.querySelector('#story-done-btn').onclick = () => {
      markStoryMastered(s.id, true);
      PB().playChime('good');
      openStory(s.id);
    };

    const hl = (i) => detailEl.querySelectorAll('[data-story-card]').forEach((c) => c.classList.toggle('playing', Number(c.dataset.storyCard) === i));

    detailEl.querySelectorAll('[data-story-line]').forEach((b) => {
      b.onclick = () => {
        stopStoryPlay();
        const i = Number(b.dataset.storyLine);
        const ln = s.lines[i];
        hl(i);
        PB().playClip(ln.audio, { rate: PB().getState().slowAudio ? 0.78 : 1.0, label: `${s.icon} Line ${i + 1}`, onDone: () => hl(-1) });
      };
    });
    detailEl.querySelectorAll('[data-story-shadow]').forEach((b) => {
      b.onclick = () => {
        const ln = s.lines[Number(b.dataset.storyShadow)];
        openShadow({ text: ln.ps, translit: isHard ? ln.hard : ln.soft, en: ln.en, audioUrl: ln.audio, rawAudio: true });
      };
    });
    detailEl.querySelectorAll('[data-gloss-ps]').forEach((b) => {
      b.onclick = () => {
        const gp = normalizePs(b.dataset.glossPs);
        const ge = b.dataset.glossEn;
        const gpRaw = b.dataset.glossPs.trim();
        const hit = VOCAB.find((v) => {
          if (normalizePs(v.ps) === gp) return true;
          return v.ps.split(/[\/،,]+/).some((part) => normalizePs(part) === gp);
        });
        if (hit) {
          PB().speakWord(hit);
          openModal('Word Gloss', `
            <div class="shadow-box">
              <div class="ps" style="font-size:2.2rem; font-weight:700;" lang="ps">${esc(gpRaw)}</div>
              <div style="font-weight:700; font-size:1.05rem;">${esc(ge)}</div>
              <div class="mono" style="font-size:0.82rem; color:var(--primary);">Dictionary match: ${esc(hit.ps)} (${esc(PB().tr(hit))}) — ${esc(hit.en)}</div>
              <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
                <button class="btn btn-sm btn-primary" id="gl-hear" type="button">🔊 Hear Word</button>
                <button class="btn btn-sm" id="gl-srs" type="button">🧠 Add to SM-2</button>
                ${PB().favBtnHtml('vocab', hit.id, 'Save')}
              </div>
            </div>
          `, {
            maxWidth: '440px',
            onMount: (root) => {
              root.querySelector('#gl-hear').onclick = () => PB().speakWord(hit);
              root.querySelector('#gl-srs').onclick = () => PB().addToSrsQueue(hit.id);
            }
          });
        } else {
          PB().showToast(`📖 ${gpRaw} = ${ge}`, 2600);
        }
      };
    });

    detailEl.querySelector('#story-play-all').onclick = () => {
      if (storyPlaying) { stopStoryPlay(); return; }
      PB().unlockAudio();
      storyPlaying = true;
      detailEl.querySelector('#story-play-all').textContent = '⏹ Stop Story';
      let i = 0;
      const step = () => {
        if (!storyPlaying) return;
        if (i >= s.lines.length) {
          stopStoryPlay();
          markStoryMastered(s.id, true);
          PB().playChime('good');
          PB().showToast('🎉 Story finished!');
          return;
        }
        const ln = s.lines[i];
        hl(i);
        const card = detailEl.querySelector(`[data-story-card="${i}"]`);
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        i++;
        PB().playClip(ln.audio, {
          rate: PB().getState().slowAudio ? 0.78 : 1.0,
          label: `${s.icon} ${s.title} (${i}/${s.lines.length})`,
          onDone: () => { if (storyPlaying) storyTimer = setTimeout(step, 520); }
        });
      };
      step();
    };

    if (s.quiz) {
      detailEl.querySelectorAll('[data-story-ans]').forEach((b) => {
        b.onclick = () => {
          const ok = Number(b.dataset.storyAns) === s.quiz.answerIndex;
          detailEl.querySelectorAll('[data-story-ans]').forEach((x) => {
            x.disabled = true;
            if (Number(x.dataset.storyAns) === s.quiz.answerIndex) x.classList.add('correct');
            else if (x === b && !ok) x.classList.add('wrong');
          });
          if (ok) { markStoryMastered(s.id, false); PB().addXP(15); PB().getState().streak++; PB().playChime('good'); }
          else PB().playChime('oops');
          const fb = detailEl.querySelector('#story-quiz-fb');
          fb.className = `feedback-bar ${ok ? 'ok' : 'miss'}`;
          fb.innerHTML = `<span><strong>${ok ? (isHard ? '🎉 Ḍēr kha!' : '🎉 Ḍēr ṣha!') : '🌱 Good try!'}</strong> ${esc(s.quiz.explain)}</span>`;
        };
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // ============================================================
  // 9. INTERACTIVE VERB CONJUGATOR (INSIDE GRAMMAR TAB)
  // ============================================================
  let gramTab = 'lessons';
  let selectedVerbId = 'vb-eat';
  let selectedTense = 'present';

  function setGrammarTab(tab) {
    gramTab = tab === 'verbs' ? 'verbs' : 'lessons';
    const bL = document.getElementById('gram-tab-lessons');
    const bV = document.getElementById('gram-tab-verbs');
    const wL = document.getElementById('grammar-lessons-wrap');
    const wV = document.getElementById('grammar-verbs-panel');
    if (!bL || !bV || !wL || !wV) return;
    bL.classList.toggle('active', gramTab === 'lessons');
    bV.classList.toggle('active', gramTab === 'verbs');
    wL.classList.toggle('hidden', gramTab !== 'lessons');
    wV.classList.toggle('hidden', gramTab !== 'verbs');
    if (gramTab === 'verbs') renderVerbs();
  }

  function renderVerbs() {
    const panel = document.getElementById('grammar-verbs-panel');
    const { VERBS } = PB().getData();
    if (!panel || !VERBS.length) return;
    const esc = PB().esc;
    const isHard = PB().getState().dialect === 'hard';
    const v = VERBS.find((x) => x.id === selectedVerbId) || VERBS[0];
    selectedVerbId = v.id;

    const tenseBtns = [
      ['present', 'Present'],
      ['past', v.ergative ? 'Past (Ergative!)' : 'Past'],
      ['future', 'Future (به)'],
      ['command', 'Command']
    ];

    let bodyHtml = '';
    if (selectedTense === 'command') {
      bodyHtml = `
        <div class="spot-box" style="text-align:center; padding:20px;">
          <div style="font-size:0.78rem; color:var(--ink-muted); margin-bottom:6px;">Imperative / Command Form (singular / polite plural)</div>
          <div class="ps" style="font-size:2rem; font-weight:700; color:var(--primary);" dir="rtl" lang="ps">${esc(v.command.ps)}</div>
          <div class="mono" style="font-size:0.86rem; margin-top:4px;">${esc(isHard ? v.command.hard : v.command.soft)}</div>
          <div style="font-size:0.9rem; font-weight:700; margin-top:4px;">${esc(v.command.en)}</div>
        </div>
      `;
    } else {
      const rows = v.forms[selectedTense] || [];
      bodyHtml = `
        <div class="grammar-table-wrap">
          <table class="grammar-table">
            <thead><tr><th>Subject</th><th>Pashto</th><th>${isHard ? 'Hard (Pakhtō)' : 'Soft (Paṣhtō)'}</th><th>Meaning</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td>${esc(r.pro)}</td>
                  <td class="ps" style="font-size:1.28rem; font-weight:700;" dir="rtl" lang="ps">${esc(r.ps)}</td>
                  <td class="mono" style="font-size:0.82rem; color:var(--primary);">${esc(isHard ? r.hard : r.soft)}</td>
                  <td>${esc(r.en)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    }

    panel.innerHTML = `
      <div class="verb-picker">
        ${VERBS.map((x) => `<button class="chip ${x.id === v.id ? 'active' : ''}" type="button" data-verb-pick="${esc(x.id)}">${x.icon} <span class="ps" lang="ps">${esc(x.infinitive)}</span> · ${esc(x.en)}</button>`).join('')}
      </div>
      <article class="card verb-stage">
        <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px; align-items:flex-start;">
          <div>
            <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:6px;">
              <span class="level-pill ${v.ergative ? 'advanced' : 'beginner'}">${v.ergative ? 'Ergative in Past' : 'Intransitive (Normal Past)'}</span>
              ${PB().favBtnHtml('verb', v.id, 'Save')}
            </div>
            <h3 style="margin:0; font-size:1.5rem; font-weight:800;">${v.icon} <span class="ps" lang="ps">${esc(v.infinitive)}</span> — ${esc(v.en)}</h3>
            <div class="mono" style="font-size:0.85rem; color:var(--primary);">${esc(isHard ? v.hard : v.soft)}</div>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:6px;">
            <button class="btn btn-sm btn-primary" id="vb-hear" type="button">🔊 Hear Sample</button>
            <button class="btn btn-sm" id="vb-shadow" type="button">🎙️ Shadow</button>
          </div>
        </div>

        <div class="spot-box" style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; align-items:center;">
          <div>
            <div style="font-size:0.72rem; color:var(--ink-muted);">Sample sentence</div>
            <div class="ps" style="font-size:1.35rem; font-weight:700;" dir="rtl" lang="ps">${esc(v.sampleText)}</div>
            <div style="font-size:0.82rem; color:var(--ink-muted);">${esc(v.sampleEn)}</div>
          </div>
        </div>

        <div style="font-size:0.84rem; color:var(--ink-muted);">💡 ${esc(v.tip)}</div>

        <div class="filter-strip">
          ${tenseBtns.map(([k, lbl]) => `<button class="chip ${selectedTense === k ? 'active' : ''}" type="button" data-verb-tense="${k}">${esc(lbl)}</button>`).join('')}
        </div>

        ${bodyHtml}
      </article>
    `;

    panel.querySelectorAll('[data-verb-pick]').forEach((b) => {
      b.onclick = () => { selectedVerbId = b.dataset.verbPick; renderVerbs(); };
    });
    panel.querySelectorAll('[data-verb-tense]').forEach((b) => {
      b.onclick = () => { selectedTense = b.dataset.verbTense; renderVerbs(); };
    });
    panel.querySelector('#vb-hear').onclick = () => PB().playClip(PB().voiceUrl(v.sampleAudio), { label: `🔊 ${v.sampleText}` });
    panel.querySelector('#vb-shadow').onclick = () => openShadow({ text: v.sampleText, translit: isHard ? v.hard : v.soft, en: v.sampleEn, audioUrl: v.sampleAudio, rawAudio: false });
  }

  // ============================================================
  // 10. DICTATION & SPELLING QUIZ (VIRTUAL PASHTO KEYBOARD)
  // ============================================================
  const KBD_ROWS = [
    ['ا', 'ب', 'پ', 'ت', 'ټ', 'ث', 'ج', 'چ', 'ځ', 'څ', 'ح', 'خ'],
    ['د', 'ډ', 'ذ', 'ر', 'ړ', 'ز', 'ژ', 'ږ', 'س', 'ش', 'ښ'],
    ['ص', 'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'ګ', 'ل', 'م', 'ن', 'ڼ'],
    ['و', 'ه', 'ة', 'ی', 'ي', 'ې', 'ۍ', 'ئ']
  ];
  const UNIQUE_KEYS = new Set(['ټ', 'ځ', 'څ', 'ډ', 'ړ', 'ږ', 'ښ', 'ګ', 'ڼ', 'ې', 'ۍ', 'ئ']);
  const normalizePs = (s) => String(s || '').replace(/[\u200c\u200d\u064b-\u065f\s]+/g, '').trim();

  function renderDictationQuiz(arena, topBar, q) {
    const esc = PB().esc;
    let typed = '';
    const quiz = PB().getQuiz();

    const drawDiff = (targetStr, userStr) => {
      const t = [...normalizePs(targetStr)];
      const u = [...normalizePs(userStr)];
      return t.map((ch, i) => `<span class="dict-ch ${u[i] === ch ? 'ok' : 'miss'}">${esc(ch)}</span>`).join('');
    };

    arena.innerHTML = `
      ${topBar}
      <div style="text-align:center; padding:6px 0;">
        <div style="font-size:0.84rem; color:var(--ink-muted);">⌨️ Listen carefully &amp; spell the Pashto word below (gold keys = unique / Yē endings!)</div>
        <div style="display:flex; justify-content:center; gap:8px; margin-top:10px;">
          <button class="btn btn-primary" id="dict-play" type="button">🔊 Play Word</button>
          <button class="btn" id="dict-slow" type="button">🐢 Slow</button>
        </div>
        <div style="margin-top:6px; font-size:0.78rem; color:var(--ink-subtle);">Hint: ${q.emoji} ${esc(q.en)}</div>
      </div>

      <div class="ps-input-box" id="dict-input" dir="rtl" lang="ps"></div>

      <div class="ps-kbd">
        ${KBD_ROWS.map((row) => `
          <div class="ps-kbd-row">
            ${row.map((ch) => `<button class="ps-key ${UNIQUE_KEYS.has(ch) ? 'unique' : ''}" type="button" data-ps-key="${esc(ch)}">${esc(ch)}</button>`).join('')}
          </div>
        `).join('')}
        <div class="ps-kbd-row">
          <button class="ps-key special" type="button" data-ps-act="space">Space</button>
          <button class="ps-key special" type="button" data-ps-act="back">⌫ Delete</button>
          <button class="ps-key special" type="button" data-ps-act="clear">Clear</button>
          <button class="btn btn-sm btn-primary" id="dict-check" type="button">✓ Check Spelling</button>
        </div>
      </div>
      <div id="dict-diff-box" class="hidden" style="margin-top:10px; text-align:center;"></div>
      <div id="q-fb" class="hidden"></div>
    `;

    const inputBox = arena.querySelector('#dict-input');
    const sync = () => { inputBox.textContent = typed || '…'; };
    sync();
    PB().speakWord(q);

    arena.querySelector('#q-exit').onclick = () => PB().exitQuiz();
    arena.querySelector('#dict-play').onclick = () => PB().speakWord(q);
    arena.querySelector('#dict-slow').onclick = () => PB().speakWord(q, { slow: true });

    arena.querySelectorAll('[data-ps-key]').forEach((b) => {
      b.onclick = () => {
        if (quiz.answered) return;
        typed += b.dataset.psKey;
        sync();
      };
    });
    arena.querySelectorAll('[data-ps-act]').forEach((b) => {
      b.onclick = () => {
        if (quiz.answered) return;
        if (b.dataset.psAct === 'space') typed += ' ';
        else if (b.dataset.psAct === 'back') typed = [...typed].slice(0, -1).join('');
        else if (b.dataset.psAct === 'clear') typed = '';
        sync();
      };
    });

    arena.querySelector('#dict-check').onclick = () => {
      if (quiz.answered) return;
      quiz.answered = true;
      const ok = normalizePs(typed) === normalizePs(q.ps);
      const diffBox = arena.querySelector('#dict-diff-box');
      diffBox.classList.remove('hidden');
      diffBox.innerHTML = `<div style="font-size:0.74rem; color:var(--ink-muted); margin-bottom:4px;">Letter-by-letter check (green = right, red = missed):</div><div class="dict-diff">${drawDiff(q.ps, typed)}</div>`;
      if (ok) {
        quiz.score++;
        PB().getState().streak++;
        PB().addXP(20);
        PB().markMastered(q.id, false);
        PB().playChime('good');
      } else {
        PB().playChime('oops');
        PB().recordSrsMiss(q.id, true);
      }
      PB().showQuizFb(ok, `${q.ps} (${PB().tr(q)}) = ${q.en}${ok ? '' : ' · Added to SM-2 Review!'}`);
    };
  }

  // ============================================================
  // 11. PRINTABLE SHEETS (ALPHABET, FLASHCARDS, FAVORITES)
  // ============================================================
  function printSheet(kind) {
    const area = document.getElementById('print-sheet-area');
    if (!area) return;
    const esc = PB().esc;
    const { ALPHABET, VOCAB, VERBS, POETRY, STORIES, DIALOGUES } = PB().getData();
    const st = PB().getState();
    const isHard = st.dialect === 'hard';

    if (kind === 'alpha') {
      area.innerHTML = `
        <h1 class="print-title">Pashto Buddy — 44-Letter Alphabet Tracing Sheet</h1>
        <p class="print-sub">Trace the light gray Pashto letters right-to-left (←). Practice saying each sound out loud!</p>
        <div class="print-grid">
          ${ALPHABET.map((l) => `
            <div class="print-card">
              <div class="p-glyph" lang="ps">${esc(l.char)}</div>
              <div class="p-tr">#${l.order} · ${esc(l.name)}</div>
              <div class="p-en">${esc(isHard ? l.soundHard : l.soundSoft)} · ${esc(l.word)}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (kind === 'vocab') {
      const list = VOCAB.slice(0, 40);
      area.innerHTML = `
        <h1 class="print-title">Pashto Buddy — First 40 Flashcards</h1>
        <p class="print-sub">Cut along the dashed lines for hands-on family and classroom practice.</p>
        <div class="print-grid">
          ${list.map((w) => `
            <div class="print-card">
              <div class="p-ps" lang="ps">${esc(w.ps)}</div>
              <div class="p-tr">${esc(PB().tr(w))}</div>
              <div class="p-en">${esc(w.en)}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (kind === 'favs') {
      const cards = [];
      st.favorites.forEach((key) => {
        const [type, ...rest] = key.split(':');
        const id = rest.join(':');
        if (type === 'vocab') {
          const w = VOCAB.find((x) => x.id === id);
          if (w) cards.push({ ps: w.ps, tr: PB().tr(w), en: w.en });
        } else if (type === 'letter') {
          const l = ALPHABET.find((x) => x.char === id);
          if (l) cards.push({ ps: l.char, tr: l.name, en: isHard ? l.soundHard : l.soundSoft });
        } else if (type === 'verb') {
          const v = VERBS.find((x) => x.id === id);
          if (v) cards.push({ ps: v.infinitive, tr: isHard ? v.hard : v.soft, en: v.en });
        } else if (type === 'poetry') {
          const p = POETRY.find((x) => x.id === id);
          if (p) cards.push({ ps: p.lines[0]?.ps || p.psTitle, tr: p.author, en: p.title });
        } else if (type === 'story') {
          const s = STORIES.find((x) => x.id === id);
          if (s) cards.push({ ps: s.psTitle, tr: s.level, en: s.title });
        } else if (type === 'dialogue') {
          const d = DIALOGUES.find((x) => x.id === id);
          if (d) cards.push({ ps: d.psTitle, tr: d.level, en: d.title });
        }
      });
      if (!cards.length) {
        PB().showToast('☆ Save some favorites first (tap ☆ on words, stories, verbs, or poems)!');
        return;
      }
      area.innerHTML = `
        <h1 class="print-title">Pashto Buddy — My Saved Favorites</h1>
        <p class="print-sub">${cards.length} items from your personal study notebook.</p>
        <div class="print-grid">
          ${cards.map((c) => `
            <div class="print-card">
              <div class="p-ps" lang="ps">${esc(c.ps)}</div>
              <div class="p-tr">${esc(c.tr)}</div>
              <div class="p-en">${esc(c.en)}</div>
            </div>
          `).join('')}
        </div>
      `;
    }
    setTimeout(() => window.print(), 80);
  }

  // ============================================================
  // 12. EVENT WIRING & INIT
  // ============================================================
  function onNavigate(view) {
    if (view !== 'stories' && storyPlaying) stopStoryPlay();
    if (view !== 'cards') stopHandsFree();
    if (view === 'home') renderHabit();
    if (view === 'stories') renderStories();
    if (view === 'grammar') setGrammarTab(gramTab);
  }

  function onDialectChange() {
    if (PB().getState().activeNav === 'grammar' && gramTab === 'verbs') renderVerbs();
    if (PB().getState().activeNav === 'stories' && !document.getElementById('story-detail').classList.contains('hidden')) {
      renderStories();
    }
  }

  function init() {
    if (!PB()) return;

    // Header Global Search button
    const searchBtn = document.getElementById('global-search-btn');
    if (searchBtn) searchBtn.onclick = () => openSearch('');

    // Alphabet toolbar Tracing & Print buttons
    const alphaTrace = document.getElementById('alpha-trace-btn');
    if (alphaTrace) alphaTrace.onclick = () => openTrace(PB().getSelectedAlphaChar());
    const alphaPrint = document.getElementById('alpha-print-btn');
    if (alphaPrint) alphaPrint.onclick = () => printSheet('alpha');

    // Grammar vs Verb Conjugator segmented bar
    const gL = document.getElementById('gram-tab-lessons');
    const gV = document.getElementById('gram-tab-verbs');
    if (gL) gL.onclick = () => setGrammarTab('lessons');
    if (gV) gV.onclick = () => setGrammarTab('verbs');

    // Flashcards Hands-Free & Print buttons
    const hfBtn = document.getElementById('card-handsfree-btn');
    if (hfBtn) hfBtn.onclick = openHandsFree;
    const cardPrint = document.getElementById('card-print-btn');
    if (cardPrint) cardPrint.onclick = () => printSheet('vocab');

    // Offline Audio Pack Downloader (uses dedicated persistent Cache API store)
    const OFFLINE_AUDIO_CACHE = 'pashto-buddy-offline-audio-v1';
    let offlineAbort = null;

    function collectAudioUrls(includeMale) {
      const d = PB().getData();
      const urls = new Set();
      const addPair = (u) => {
        if (!u || typeof u !== 'string' || !u.startsWith('audio/')) return;
        urls.add(u);
        if (includeMale && !u.startsWith('audio/dialogues/') && !u.startsWith('audio/stories/')) {
          urls.add(u.replace(/^audio\//, 'audio_male/'));
        }
      };
      const addActive = (u) => {
        if (!u || typeof u !== 'string') return;
        urls.add(includeMale ? u : PB().voiceUrl(u));
        if (includeMale && u.startsWith('audio/') && !u.startsWith('audio/dialogues/') && !u.startsWith('audio/stories/')) {
          urls.add(u.replace(/^audio\//, 'audio_male/'));
        }
      };
      (d.ALPHABET || []).forEach((l) => { addActive(l.audioLetter); addActive(l.audioWord); });
      (d.VOCAB || []).forEach((v) => { addActive(v.audioWord); addActive(v.audioExample); });
      (d.SENTENCES || []).forEach((s) => addActive(s.audioSentence));
      (d.GRAMMAR || []).forEach((g) => (g.examples || []).forEach((ex) => addActive(ex.audio)));
      (d.DIALOGUES || []).forEach((dg) => (dg.lines || []).forEach((ln) => addPair(ln.audio)));
      (d.POETRY || []).forEach((p) => (p.lines || []).forEach((ln) => addActive(ln.audio)));
      (d.STORIES || []).forEach((st) => (st.lines || []).forEach((ln) => addPair(ln.audio)));
      (d.VERBS || []).forEach((vb) => addActive(vb.sampleAudio));
      return [...urls];
    }

    async function countCachedAudio() {
      if (!('caches' in window)) return { supported: false, count: 0 };
      try {
        const cache = await caches.open(OFFLINE_AUDIO_CACHE);
        const keys = await cache.keys();
        return { supported: true, count: keys.length };
      } catch {
        return { supported: false, count: 0 };
      }
    }

    // Backup, Offline Audio, Print & Reset Tools modal
    function openToolsModal() {
      const voiceLabel = PB().getState().voice === 'male' ? 'GulNawaz (male)' : 'Latifa (female)';
      const activeUrls = collectAudioUrls(false);
      const bothUrls = collectAudioUrls(true);
      const meta = PB().getData().AUDIO_META;
      const totalMb = meta?.totalBytes ? (meta.totalBytes / 1024 / 1024).toFixed(1) : '9.5';
      const singleMb = PB().getState().voice === 'male' ? '4.0' : '5.5';

      openModal('Offline Audio, Backup & Printable Sheets', `
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="spot-box">
            <h4 style="margin:0 0 6px; font-size:0.94rem;">📶 Offline Audio Pack</h4>
            <p style="margin:0 0 8px; font-size:0.82rem; color:var(--ink-muted);">
              Pre-save studio MP3 clips on this device so every word, story, and dialogue plays without internet.
              Audio uses standard Afghan Pashto (<span class="mono">Latifa</span> / <span class="mono">GulNawaz</span>); Soft/Hard toggle changes written phonetics only.
            </p>
            <div class="mono" id="tm-offline-status" style="font-size:0.78rem; color:var(--primary); margin-bottom:4px;">Checking cached audio…</div>
            <div class="offline-bar-wrap hidden" id="tm-offline-bar-wrap"><div class="offline-bar-fill" id="tm-offline-bar"></div></div>
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
              <button class="btn btn-sm btn-primary" id="tm-dl-active" type="button">⬇ Save ${PB().esc(voiceLabel.split(' ')[0])} (~${singleMb} MB)</button>
              <button class="btn btn-sm" id="tm-dl-both" type="button">⬇ Save Both Voices (~${totalMb} MB)</button>
              <button class="btn btn-sm hidden" id="tm-dl-stop" type="button">⏹ Stop</button>
              <button class="btn btn-xs hidden" id="tm-dl-clear" type="button" style="color:var(--danger); margin-left:auto;">Clear Audio</button>
            </div>
          </div>

          <div class="spot-box">
            <h4 style="margin:0 0 6px; font-size:0.94rem;">💾 Backup &amp; Restore Progress</h4>
            <p style="margin:0 0 10px; font-size:0.82rem; color:var(--ink-muted);">Transfer your XP, streaks, heatmap, favorites, and SM-2 schedule between devices.</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              <button class="btn btn-sm btn-primary" id="tm-export" type="button">⬇ Export JSON</button>
              <button class="btn btn-sm" id="tm-code" type="button">📋 Copy Share Code</button>
              <label class="btn btn-sm" style="cursor:pointer;">
                ⬆ Import JSON
                <input id="tm-import" type="file" accept="application/json" class="hidden" />
              </label>
              <button class="btn btn-sm" id="tm-paste" type="button">Paste Code</button>
            </div>
          </div>

          <div class="spot-box">
            <h4 style="margin:0 0 6px; font-size:0.94rem;">🖨️ Printable Study Sheets</h4>
            <p style="margin:0 0 10px; font-size:0.82rem; color:var(--ink-muted);">Clean black-on-white layouts to print or save as PDF.</p>
            <div style="display:flex; flex-wrap:wrap; gap:8px;">
              <button class="btn btn-sm btn-primary" id="tm-p-alpha" type="button">Alphabet Tracing Sheet</button>
              <button class="btn btn-sm" id="tm-p-vocab" type="button">First 40 Flashcards</button>
              <button class="btn btn-sm" id="tm-p-favs" type="button">My Favorites Sheet</button>
            </div>
          </div>

          <div class="spot-box" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
            <span style="font-size:0.8rem; color:var(--ink-muted);">Saved privately in this browser (<span class="mono">localStorage</span>).</span>
            <div style="display:flex; gap:6px; align-items:center;">
              <button class="btn btn-xs" id="tm-reset-ask" type="button" style="color:var(--danger);">Reset Progress</button>
              <span id="tm-reset-bar" class="hidden" style="display:inline-flex; gap:6px; align-items:center; font-size:0.78rem;">
                Sure?
                <button class="btn btn-xs btn-accent" id="tm-reset-yes" type="button">Yes, reset</button>
                <button class="btn btn-xs" id="tm-reset-no" type="button">Cancel</button>
              </span>
            </div>
          </div>

          <div class="spot-box" style="font-size:0.82rem; color:var(--ink-muted);">
            <strong style="color:var(--ink);">👨‍💻 Developer:</strong> Dr. Shamroz Tajmahal Sher Khan ·
            <a href="mailto:shamrozkay@gmail.com">shamrozkay@gmail.com</a>
          </div>
        </div>
      `, {
        maxWidth: '580px',
        onMount: (root) => {
          const statusEl = root.querySelector('#tm-offline-status');
          const barWrap = root.querySelector('#tm-offline-bar-wrap');
          const barFill = root.querySelector('#tm-offline-bar');
          const btnActive = root.querySelector('#tm-dl-active');
          const btnBoth = root.querySelector('#tm-dl-both');
          const btnStop = root.querySelector('#tm-dl-stop');
          const btnClear = root.querySelector('#tm-dl-clear');

          const refreshStatus = async () => {
            const info = await countCachedAudio();
            if (!statusEl.isConnected) return;
            if (!info.supported) {
              statusEl.textContent = 'Offline audio caching requires HTTPS (or localhost) with browser Cache API.';
              btnActive.disabled = true;
              btnBoth.disabled = true;
              return;
            }
            const total = bothUrls.length;
            if (info.count === 0) statusEl.textContent = `0 / ${total} clips saved offline yet`;
            else if (info.count >= total) statusEl.textContent = `✓ All ${info.count} clips ready offline!`;
            else statusEl.textContent = `${info.count} / ${total} clips saved offline`;
            btnClear.classList.toggle('hidden', info.count === 0);
            if (info.count > 0) {
              barWrap.classList.remove('hidden');
              const pct = Math.min(100, Math.round((info.count / Math.max(1, total)) * 100));
              barFill.style.width = `${pct}%`;
              barFill.classList.toggle('done', info.count >= activeUrls.length);
            }
          };
          refreshStatus();

          const startDownload = async (urls, label) => {
            if (!('caches' in window)) return;
            if (offlineAbort) offlineAbort.abort();
            offlineAbort = new AbortController();
            const signal = offlineAbort.signal;
            btnActive.disabled = true;
            btnBoth.disabled = true;
            btnClear.classList.add('hidden');
            btnStop.classList.remove('hidden');
            barWrap.classList.remove('hidden');
            barFill.classList.remove('done');
            barFill.style.width = '0%';

            const cache = await caches.open(OFFLINE_AUDIO_CACHE);
            let done = 0;
            let skipped = 0;
            let failed = 0;
            let idx = 0;
            const total = urls.length;
            const update = () => {
              if (!statusEl.isConnected) return;
              const pct = Math.round((done / Math.max(1, total)) * 100);
              barFill.style.width = `${pct}%`;
              statusEl.textContent = `Saving ${label}: ${done} / ${total} (${pct}%)${skipped ? ` · ${skipped} already cached` : ''}`;
            };
            update();

            const worker = async () => {
              while (idx < total && !signal.aborted) {
                const u = urls[idx++];
                try {
                  const existing = await cache.match(u);
                  if (existing) { skipped++; done++; update(); continue; }
                  const res = await fetch(u, { signal });
                  if (res.ok && res.status === 200) {
                    await cache.put(u, res.clone());
                  } else {
                    failed++;
                  }
                } catch (err) {
                  if (signal.aborted) break;
                  failed++;
                }
                done++;
                if (done % 5 === 0 || done === total) update();
              }
            };

            await Promise.all(Array.from({ length: 6 }, worker));
            if (offlineAbort && offlineAbort.signal === signal) offlineAbort = null;
            if (!statusEl.isConnected) return;
            btnActive.disabled = false;
            btnBoth.disabled = false;
            btnStop.classList.add('hidden');
            if (signal.aborted) {
              statusEl.textContent = `Paused at ${done} / ${total} clips (already downloaded clips stay saved).`;
            } else if (failed === 0) {
              barFill.style.width = '100%';
              barFill.classList.add('done');
              statusEl.textContent = `✓ Saved ${total} ${label} clips offline!`;
              PB().showToast(`📶 Offline ready! ${total} clips saved.`);
            } else {
              statusEl.textContent = `Saved ${done - failed} / ${total} (${failed} failed — retry anytime).`;
            }
            const info = await countCachedAudio();
            btnClear.classList.toggle('hidden', info.count === 0);
          };

          btnActive.onclick = () => startDownload(activeUrls, voiceLabel.split(' ')[0]);
          btnBoth.onclick = () => startDownload(bothUrls, 'all');
          btnStop.onclick = () => { if (offlineAbort) offlineAbort.abort(); };
          btnClear.onclick = async () => {
            if (!('caches' in window)) return;
            if (offlineAbort) offlineAbort.abort();
            await caches.delete(OFFLINE_AUDIO_CACHE);
            barFill.style.width = '0%';
            barFill.classList.remove('done');
            barWrap.classList.add('hidden');
            PB().showToast('Cleared offline audio cache.');
            refreshStatus();
          };

          root.querySelector('#tm-export').onclick = exportJsonBackup;
          root.querySelector('#tm-code').onclick = copyShareCode;
          root.querySelector('#tm-paste').onclick = openPasteBackup;
          const impFile = root.querySelector('#tm-import');
          impFile.onchange = (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const reader = new FileReader();
            reader.onload = () => {
              try { applyImportedPayload(JSON.parse(String(reader.result || ''))); closeModal(); }
              catch { PB().showToast('⚠️ Could not read that backup JSON file.'); }
              impFile.value = '';
            };
            reader.readAsText(f);
          };
          root.querySelector('#tm-p-alpha').onclick = () => { closeModal(); printSheet('alpha'); };
          root.querySelector('#tm-p-vocab').onclick = () => { closeModal(); printSheet('vocab'); };
          root.querySelector('#tm-p-favs').onclick = () => { closeModal(); printSheet('favs'); };
          const ask = root.querySelector('#tm-reset-ask');
          const bar = root.querySelector('#tm-reset-bar');
          ask.onclick = () => { ask.classList.add('hidden'); bar.classList.remove('hidden'); };
          root.querySelector('#tm-reset-no').onclick = () => { bar.classList.add('hidden'); ask.classList.remove('hidden'); };
          root.querySelector('#tm-reset-yes').onclick = () => { closeModal(); PB().resetProgress(); };
        }
      });
    }
    window._pbOpenTools = openToolsModal;

    const homeToolsBtn = document.getElementById('home-tools-btn');
    if (homeToolsBtn) homeToolsBtn.onclick = openToolsModal;
    const homeOfflineBtn = document.getElementById('home-offline-btn');
    if (homeOfflineBtn) homeOfflineBtn.onclick = openToolsModal;
    const footerToolsBtn = document.getElementById('footer-tools-btn');
    if (footerToolsBtn) footerToolsBtn.onclick = openToolsModal;

    // Delegated clicks for favorites, stories, shadowing, tracing
    document.addEventListener('click', (e) => {
      const favBtn = e.target.closest('[data-fav-type]');
      if (favBtn && !favBtn.dataset.gsFav) {
        e.stopPropagation();
        const type = favBtn.dataset.favType;
        const id = favBtn.dataset.favId;
        const added = PB().toggleFav(type, id);
        favBtn.classList.toggle('active', added);
        favBtn.textContent = favBtn.textContent.trim().length > 1 ? `${added ? '★' : '☆'} Save` : (added ? '★' : '☆');
        renderHabit();
        return;
      }
      const openSt = e.target.closest('[data-open-story]');
      if (openSt) {
        if (PB().getState().activeNav !== 'stories') PB().navigate('stories');
        openStory(openSt.dataset.openStory);
        return;
      }
      const trBtn = e.target.closest('[data-trace-char]');
      if (trBtn) {
        e.stopPropagation();
        openTrace(trBtn.dataset.traceChar);
        return;
      }
      const shBtn = e.target.closest('[data-shadow-url]');
      if (shBtn) {
        e.stopPropagation();
        openShadow({
          text: shBtn.dataset.shadowText || '',
          translit: shBtn.dataset.shadowTr || '',
          en: shBtn.dataset.shadowEn || '',
          audioUrl: shBtn.dataset.shadowUrl || '',
          rawAudio: shBtn.dataset.shadowRaw === '1'
        });
      }
    });

    // Global keyboard shortcuts: Ctrl/Cmd+K, /, Escape
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch('');
        return;
      }
      if (e.key === 'Escape') {
        const bd = getBackdrop();
        if (bd && !bd.classList.contains('hidden')) closeModal();
        return;
      }
      const tag = document.activeElement?.tagName || '';
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !document.activeElement?.isContentEditable) {
        const bd = getBackdrop();
        if (bd && bd.classList.contains('hidden')) {
          e.preventDefault();
          openSearch('');
        }
      }
    });

    // Initial render for currently active view
    onNavigate(PB().getState().activeNav || 'home');
  }

  window.PashtoExtras = {
    init,
    onNavigate,
    onDialectChange,
    renderHabit,
    renderStories,
    openStory,
    stopStoryPlay,
    renderVerbs,
    setGrammarTab,
    openSearch,
    openTrace,
    openShadow,
    openHandsFree,
    stopHandsFree,
    renderDictationQuiz,
    printSheet,
    openPasteBackup,
    openToolsModal: () => window._pbOpenTools?.()
  };
})();
