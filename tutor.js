/* ============================================================
   Pashto Buddy — Visual Memory & Realistic Tutor Module (tutor.js)
   100% client-side, zero backend / zero API keys:
   • Dynamic teacher persona synced to voice toggle (Ustāza Latifa / Ustāz GulNawaz)
   • 9 cohesive storybook illustrations for visual memory anchoring
   • Visual memory cards with syllable stress pills, memory hooks, lightbox zoom,
     Shadow, Spell, Favorite, SM-2 Review & Sentence Builder previews
   • Animated typing indicator & multi-turn context memory
   • 4 interactive real-life Roleplay scenarios (Chaikhana, Friend, Bazaar, Family)
   • In-chat Visual Picture Quiz (blind audio + scene image + 4 choices)
   • Letter-by-letter audio breakdown & smart "Did you mean...?" fuzzy matching
   ============================================================ */

(() => {
  'use strict';

  const PB = () => window.PashtoBuddy;

  // ---- Storybook Visual Memory Scenes ----
  const SCENES = {
    greeting: { img: 'assets/tutor/greeting.jpg', label: 'Courtyard Greeting', hint: 'Picture two warm hosts smiling and waving beneath tiled arches in golden morning light.' },
    family:   { img: 'assets/tutor/family.jpg',   label: 'Family Courtyard',   hint: 'Picture Mama, Papa, Grandma, kids & baby smiling together under the grapevine pergola.' },
    tea_food: { img: 'assets/tutor/tea_food.jpg', label: 'Tea & Kitchen Table', hint: 'Picture steaming green tea pouring from a brass pot beside warm flatbread, honey, grapes & apples.' },
    bazaar:   { img: 'assets/tutor/bazaar.jpg',   label: 'Mountain Bazaar',    hint: 'Picture lively wooden stalls, golden spices, woven rugs, fruit baskets, and a smiling shopkeeper.' },
    nature:   { img: 'assets/tutor/nature.jpg',   label: 'Spring Valley',      hint: 'Picture snow-capped Hindu Kush peaks, turquoise river, wild red tulips, sunbeams & a white rabbit.' },
    school:   { img: 'assets/tutor/school.jpg',   label: 'Study Desk',         hint: 'Picture an open storybook, brass inkwell, reed pen, shiny apple & teal tiles beside a sunlit window.' },
    home:     { img: 'assets/tutor/home.jpg',     label: 'Cozy Home Room',     hint: 'Picture a warm red rug, embroidered cushions, sunlit window, brass lantern & sleepy orange cat.' },
    poetry:   { img: 'assets/tutor/poetry.jpg',   label: 'Twilight Poetry',    hint: 'Picture glowing lanterns on a mountain rooftop with a wooden rubab, rose petals & crescent moon.' },
    hero:     { img: 'assets/hero.jpg',           label: 'Afghan Courtyard',   hint: 'Picture a peaceful sunlit courtyard filled with warmth, hospitality, and gentle learning.' }
  };

  // Map vocab categories & specific ids -> best visual memory scene
  function getSceneForWord(w) {
    if (!w) return SCENES.hero;
    const id = w.id || '';
    const cat = (w.cat || '').toLowerCase();
    if (/^(w-mor|w-plar|w-wror|w-khor|kn-baby)/.test(id)) return SCENES.family;
    if (/^(w-pisho|w-kor|adv-dalta|adv-halta|vb-weda|vb-kenastal|vb-patsedal)/.test(id)) return SCENES.home;
    if (/^(w-spay|w-margha|w-as|kn-fish|kn-lion|kn-rabbit|kn-flower|kn-leaf|kn-tree|kn-cloud|kn-snow)/.test(id)) return SCENES.nature;
    if (/^(w-salam|w-ho|p-)/.test(id)) return SCENES.greeting;
    if (/^(w-oba|w-shede|w-dodai|w-chay|w-mana|w-wrizhe|f-|vb-pakhawal|vb-rawral|g-drink|g-ergative)/.test(id)) return SCENES.tea_food;
    if (/^(w-kitab|w-school|v-likal|v-lwastal|vb-zda|vb-pohedal|vb-khabare|vb-kawal|q-)/.test(id)) return SCENES.school;
    if (/^(a-|n-zindagi|n-watan|n-khushhali)/.test(id)) return SCENES.poetry;
    if (/^(tr-|g-market|vb-akhistal|vb-warkawal|n-kar)/.test(id)) return SCENES.bazaar;
    if (cat.includes('food') || cat.includes('kitchen')) return SCENES.tea_food;
    if (cat.includes('family')) return SCENES.family;
    if (cat.includes('nature') || cat.includes('weather') || cat.includes('season') || cat.includes('color')) return SCENES.nature;
    if (cat.includes('travel') || cat.includes('number')) return SCENES.bazaar;
    if (cat.includes('proverb')) return SCENES.poetry;
    if (cat.includes('phrase')) return SCENES.greeting;
    if (cat.includes('home') || cat.includes('feeling') || cat.includes('body') || cat.includes('day')) return SCENES.home;
    if (cat.includes('question') || cat.includes('pronoun') || cat.includes('connector') || cat.includes('verb') || cat.includes('grammar') || cat.includes('adverb')) return SCENES.school;
    return SCENES.hero;
  }

  function getSceneByKey(key) {
    return SCENES[key] || SCENES.hero;
  }

  function teacherInfo() {
    const isMale = PB().getState().voice === 'male';
    return isMale
      ? { name: 'Ustāz GulNawaz', ps: 'استاذ ګل نواز', avatar: 'assets/tutor/gulnawaz.jpg', icon: '👨' }
      : { name: 'Ustāza Latifa', ps: 'استاذه لطیفه', avatar: 'assets/tutor/latifa.jpg', icon: '👩' };
  }

  // ---- Interactive Roleplay Scenarios ----
  const ROLEPLAYS = [
    {
      id: 'rp-chaikhana',
      icon: '🍵',
      title: 'At the Chaikhana',
      scene: 'tea_food',
      steps: [
        {
          tutorPs: 'سلام! ښه راغلئ، څه څښئ؟',
          tutorTr: 'Salām! Ṣha rāghləi, tsə tsṣhəi?',
          tutorHard: 'Salām! Kha rāghləi, tsə tskhəi?',
          tutorEn: 'Hello! Welcome, what would you like to drink?',
          audio: 'audio/examples/g-drink.mp3',
          replies: [
            { ps: 'زه شنه چای غواړم', soft: 'zə shna chāy ghwāṛam', hard: 'zə shna chāy ghwāṛam', en: 'I want green tea', praise: 'Perfect order! You put the verb غواړم right at the end.' },
            { ps: 'ما ته اوبه راکړه', soft: 'mā ta ōbə rākṛa', hard: 'mā ta ōbə rākṛa', en: 'Give me water please', praise: 'Great! راکړه literally means "give toward me".' },
            { ps: 'چای یا شیدې؟', soft: 'chāy yā shēdē?', hard: 'chāy yā shēdē?', en: 'Tea or milk?', praise: 'Nice question using یا ("or")!' }
          ]
        },
        {
          tutorPs: 'ډېر ښه! ګرمه ډوډۍ او شات هم غواړئ؟',
          tutorTr: 'Ḍēr ṣha! Garma ḍōḍəi aw shāt ham ghwāṛəi?',
          tutorHard: 'Ḍēr kha! Garma ḍōḍəi aw shāt ham ghwāṛəi?',
          tutorEn: 'Very good! Would you also like warm bread and honey?',
          audio: 'audio/stories/st1-4.mp3',
          raw: true,
          replies: [
            { ps: 'هو، ډېره مننه!', soft: 'hō, ḍēra manana!', hard: 'hō, ḍēra manana!', en: 'Yes, thank you very much!', praise: 'So warm and polite! Notice feminine ډېره with مننه.' },
            { ps: 'نه، مننه', soft: 'na, manana', hard: 'na, manana', en: 'No, thank you', praise: 'Polite and crystal clear!' }
          ]
        }
      ]
    },
    {
      id: 'rp-friend',
      icon: '👋',
      title: 'Meeting a Friend',
      scene: 'greeting',
      steps: [
        {
          tutorPs: 'سلام! ستړی مه شې، ته څنګه یې؟',
          tutorTr: 'Salām! Stəṛay ma shē, tə tsənga yē?',
          tutorHard: 'Salām! Stəṛay ma shē, tə tsənga yē?',
          tutorEn: 'Hello! May you not be tired, how are you?',
          audio: 'audio/words/p-stary.mp3',
          replies: [
            { ps: 'زه ښه یم، مننه!', soft: 'zə ṣha yam, manana!', hard: 'zə kha yam, manana!', en: 'I am good, thank you!', praise: 'Spot on! یم (yam) always pairs with زه (I).' },
            { ps: 'خوښ یم چې ته راغلې', soft: 'khwaṣh yam chē tə rāghlē', hard: 'khwakh yam chē tə rāghlē', en: 'Happy that you came!', praise: 'Beautiful compound sentence with چې!' }
          ]
        },
        {
          tutorPs: 'ستا نوم څه دی؟',
          tutorTr: 'Stā nūm tsə day?',
          tutorHard: 'Stā nūm tsə day?',
          tutorEn: 'What is your name?',
          audio: 'audio/examples/pp-sta.mp3',
          replies: [
            { ps: 'زه پښتو زده کوم', soft: 'zə paṣhtō zdə kawəm', hard: 'zə pakhtō zdə kawəm', en: 'I am learning Pashto!', praise: 'Every Pashtun smile lights up when you say that!' },
            { ps: 'دا زما ښه دوست دی', soft: 'dā zmā ṣha dōst day', hard: 'dā zmā kha dōst day', en: 'This is my good friend', praise: 'Wonderful use of دا + زما!' }
          ]
        }
      ]
    },
    {
      id: 'rp-bazaar',
      icon: '🧺',
      title: 'Shopping at the Bazaar',
      scene: 'bazaar',
      steps: [
        {
          tutorPs: 'ښه راغلئ بازار ته! څه اخلئ؟',
          tutorTr: 'Ṣha rāghləi bāzār ta! Tsə akhləi?',
          tutorHard: 'Kha rāghləi bāzār ta! Tsə akhləi?',
          tutorEn: 'Welcome to the bazaar! What are you buying?',
          audio: 'audio/words/vb-akhistal.mp3',
          replies: [
            { ps: 'زه ډوډۍ اخلم', soft: 'zə ḍōḍəi akhlam', hard: 'zə ḍōḍəi akhlam', en: 'I am buying bread', praise: 'Nice SOV sentence! اخلم matches زه (I).' },
            { ps: 'دا څومره دی؟', soft: 'dā tsōmra day?', hard: 'dā tsōmra day?', en: 'How much is this?', praise: 'Essential bazaar superpower!' }
          ]
        },
        {
          tutorPs: 'ډېر ښه! سباته هم راشئ.',
          tutorTr: 'Ḍēr ṣha! Sabā ta ham rāshəi.',
          tutorHard: 'Ḍēr kha! Sabā ta ham rāshəi.',
          tutorEn: 'Very good! Come again tomorrow too.',
          audio: 'audio/words/adv-der.mp3',
          replies: [
            { ps: 'زه به سبا راشم', soft: 'zə ba sabā rāsham', hard: 'zə ba sabā rāsham', en: 'I will come tomorrow', praise: 'Masterful future tense using به right after زه!' },
            { ps: 'ډېره مننه، په مخه دې ښه!', soft: 'ḍēra manana, pa makha dē ṣha!', hard: 'ḍēra manana, pa makha dē kha!', en: 'Thank you so much, farewell!', praise: 'Authentic Pashto farewell!' }
          ]
        }
      ]
    },
    {
      id: 'rp-family',
      icon: '🏡',
      title: 'Morning with Family',
      scene: 'family',
      steps: [
        {
          tutorPs: 'سلام مورې! نن سهار هوا ډېره ښه ده.',
          tutorTr: 'Salām mōrē! Nan sahār hawā ḍēra ṣha da.',
          tutorHard: 'Salām mōrē! Nan sahār hawā ḍēra kha da.',
          tutorEn: 'Hello Mama! The weather is very nice this morning.',
          audio: 'audio/stories/st1-1.mp3',
          raw: true,
          replies: [
            { ps: 'سهار مو په خیر!', soft: 'sahār mō pa khayr!', hard: 'sahār mō pa khayr!', en: 'Good morning to you!', praise: 'Warmest morning greeting in Pashto!' },
            { ps: 'زه اوس پاڅېږم', soft: 'zə ōs pātsēžam', hard: 'zə ōs pātsēgam', en: 'I am waking up now', praise: 'Awesome Soft/Hard verb practice!' }
          ]
        },
        {
          tutorPs: 'موږ چای او ډوډۍ خورو — راځه!',
          tutorTr: 'Mūž chāy aw ḍōḍəi khōrū — rādza!',
          tutorHard: 'Mūg chāy aw ḍōḍəi khōrū — rādza!',
          tutorEn: 'We are having tea and bread — come!',
          audio: 'audio/words/w-mor.mp3',
          replies: [
            { ps: 'زه اوس راځم!', soft: 'zə ōs rādzəm!', hard: 'zə ōs rādzəm!', en: 'I am coming right now!', praise: 'So natural! راځم = coming toward you.' },
            { ps: 'زما شنه چای خوښېږي', soft: 'zmā shna chāy khwaṣhēžī', hard: 'zmā shna chāy khwakhēgī', en: 'I love green tea!', praise: 'Classic Pashto hospitality answer!' }
          ]
        }
      ]
    }
  ];

  // ---- Internal Context ----
  let ctx = { lastWordId: null, lastCat: null, roleplay: null, picQuiz: null, dynamicChips: null, answeredPicQ: {}, answeredRp: {} };
  let typingActive = false;

  function loadCtx() {
    const st = PB().getState();
    if (st.tutorCtx && typeof st.tutorCtx === 'object') {
      ctx = {
        ...ctx,
        ...st.tutorCtx,
        answeredPicQ: st.tutorCtx.answeredPicQ && typeof st.tutorCtx.answeredPicQ === 'object' ? st.tutorCtx.answeredPicQ : {},
        answeredRp: st.tutorCtx.answeredRp && typeof st.tutorCtx.answeredRp === 'object' ? st.tutorCtx.answeredRp : {}
      };
    }
  }
  function saveCtx() {
    const st = PB().getState();
    st.tutorCtx = { ...ctx };
    PB().saveState();
  }

  // ---- Lightbox Zoom for Visual Memory Image ----
  function openImageLightbox(sceneKey, wordId = null) {
    const sc = getSceneByKey(sceneKey);
    const { VOCAB } = PB().getData();
    const w = wordId ? VOCAB.find((v) => v.id === wordId) : null;
    const esc = PB().esc;
    const bd = document.getElementById('pb-modals');
    if (!bd) return;
    bd.innerHTML = `
      <div class="pb-modal" style="max-width:640px;">
        <div class="pb-modal-head">
          <h3 id="pb-modal-title">${w ? `${w.emoji} ${esc(w.en)}` : esc(sc.label)}</h3>
          <button class="btn btn-xs" id="pb-lb-close" type="button">✕ Close</button>
        </div>
        <img src="${sc.img}" alt="${esc(sc.label)}" style="width:100%; border-radius:14px; border:1px solid var(--border); display:block;" />
        ${w ? `
          <div style="text-align:center; padding-top:4px;">
            <div class="ps" style="font-size:2.3rem; font-weight:700; color:var(--primary);" dir="rtl" lang="ps">${esc(w.ps)}</div>
            <div class="mono" style="font-size:0.88rem; color:var(--ink-muted);">${esc(PB().tr(w))}</div>
            <p style="margin:6px 0 10px; font-size:0.84rem; color:var(--ink-muted);">🧠 ${esc(sc.hint)}</p>
            <div style="display:flex; justify-content:center; gap:8px; flex-wrap:wrap;">
              <button class="btn btn-sm btn-primary" type="button" data-speak-id="${esc(w.id)}">🔊 Hear Word</button>
              <button class="btn btn-sm" type="button" data-shadow-url="${esc(w.audioWord)}" data-shadow-text="${esc(w.ps)}" data-shadow-tr="${esc(PB().tr(w))}" data-shadow-en="${esc(w.en)}">🎙️ Shadow</button>
            </div>
          </div>
        ` : `<p style="margin:0; font-size:0.86rem; color:var(--ink-muted);">🧠 ${esc(sc.hint)}</p>`}
      </div>
    `;
    bd.classList.remove('hidden');
    document.getElementById('pb-lb-close').onclick = () => { bd.classList.add('hidden'); bd.innerHTML = ''; };
    bd.onclick = (e) => { if (e.target === bd) { bd.classList.add('hidden'); bd.innerHTML = ''; } };
    if (w) PB().speakWord(w);
  }

  // ---- Render Helpers ----
  function fmtText(s) {
    return PB().esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/\n/g, '<br/>');
  }

  function renderPersonaBar() {
    const bar = document.getElementById('tutor-persona-bar');
    if (!bar) return;
    const t = teacherInfo();
    const st = PB().getState();
    const esc = PB().esc;
    const due = PB().getDueIds().length;
    const modeName = st.mode === 'scholar' ? 'Scholar' : (st.mode === 'explorer' ? 'Explorer' : 'Age 2');
    bar.innerHTML = `
      <div class="tutor-persona-info">
        <img class="tutor-persona-avatar" src="${t.avatar}" alt="${esc(t.name)}" width="46" height="46" />
        <div>
          <div class="tutor-persona-name">${esc(t.name)} <span class="ps" style="color:var(--primary); font-size:0.9rem;" lang="ps">(${esc(t.ps)})</span></div>
          <div class="tutor-persona-status">
            <span class="tutor-online-dot"></span>Ready · ${st.dialect === 'hard' ? 'Hard (Pakhtō)' : 'Soft (Paṣhtō)'} · ${modeName}${due ? ` · <strong>${due} due</strong>` : ''}
          </div>
        </div>
      </div>
      <div class="tutor-persona-actions">
        <button class="btn btn-xs" type="button" data-chip="Roleplay">🎭 Roleplay</button>
        <button class="btn btn-xs" type="button" data-chip="Picture quiz">🖼️ Picture Quiz</button>
        <button class="btn btn-xs" type="button" data-chip="Word of the day">📅 WOTD</button>
      </div>
    `;
  }

  function sceneKeyOf(sc) {
    return Object.keys(SCENES).find((k) => SCENES[k].img === sc.img) || 'hero';
  }

  function visualCardHtml(id, compact = false, showImg = true) {
    const { VOCAB, SENTENCES } = PB().getData();
    const w = VOCAB.find((v) => v.id === id);
    if (!w) return '';
    const esc = PB().esc;
    const st = PB().getState();
    const learned = st.mastered.includes(w.id);
    const sc = getSceneForWord(w);
    const sk = sceneKeyOf(sc);
    const sylList = PB().syl(w) || [];
    const matchedSent = !compact
      ? SENTENCES.find((s) => s.tokens.some((tk) => tk.ps === w.ps))
      : null;

    return `
      <div class="bubble-card">
        ${showImg ? `
          <div class="tutor-visual-banner" data-lightbox-scene="${esc(sk)}" data-lightbox-word="${esc(w.id)}" title="Tap to enlarge picture card">
            <img src="${sc.img}" alt="${esc(sc.label)} — ${esc(w.en)}" loading="lazy" />
            <span class="tutor-visual-badge">🖼️ ${esc(sc.label)}</span>
            <span class="tutor-visual-zoom">⤢ Zoom</span>
          </div>
        ` : ''}
        <div class="word-card-top">
          <div class="word-card-main">
            <span style="font-size:1.55rem;">${w.emoji}</span>
            <div>
              <div class="ps" style="font-size:1.65rem; font-weight:700; line-height:1.35;" lang="ps">${esc(w.ps)}</div>
              <div class="word-tr mono">${esc(PB().tr(w))}</div>
              <div class="tutor-syl-row">
                ${sylList.map((sy) => `<span class="tutor-syl-pill ${sy === sy.toUpperCase() && /[A-ZĀĒĪŌŪ]/.test(sy) ? 'stress' : ''}">${esc(sy)}</span>`).join('')}
              </div>
              <div style="font-weight:800; font-size:0.94rem; margin-top:4px;">${esc(w.en)}</div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:5px; align-items:flex-end;">
            <button class="btn btn-xs btn-primary" data-speak-id="${esc(w.id)}" type="button">🔊 Hear</button>
            <button class="btn btn-xs" data-tutor-slow="${esc(w.id)}" type="button">🐢 Slow</button>
          </div>
        </div>
        ${!compact ? `
          <div class="tutor-memory-box">
            <strong>🧠 Visual Memory:</strong> ${esc(sc.hint)}<br/>
            <span style="color:var(--ink-muted);">💡 ${esc(w.tip)}</span>
          </div>
        ` : ''}
        ${!compact && w.exPs ? `
          <div style="margin-top:8px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:6px; align-items:center; font-size:0.8rem;">
            <button class="btn btn-xs" data-speak-ex="${esc(w.id)}" type="button">🔊 <span class="ps" lang="ps">${esc(w.exPs)}</span></button>
            <span style="color:var(--ink-muted);">${esc(w.exEn)}</span>
          </div>
        ` : ''}
        ${matchedSent ? `
          <div style="margin-top:6px; font-size:0.78rem; color:var(--ink-muted); display:flex; flex-wrap:wrap; gap:6px; align-items:center; justify-content:space-between;">
            <span>🧩 In sentence: <strong>"${esc(matchedSent.en)}"</strong></span>
            <button class="btn btn-xs" data-play-url="${esc(matchedSent.audioSentence)}" data-play-label="${esc(matchedSent.en)}" type="button">🔊 Full Sentence</button>
          </div>
        ` : ''}
        <div class="tutor-card-actions">
          <button class="btn btn-xs" type="button" data-shadow-url="${esc(w.audioWord)}" data-shadow-text="${esc(w.ps)}" data-shadow-tr="${esc(PB().tr(w))}" data-shadow-en="${esc(w.en)}">🎙️ Shadow</button>
          <button class="btn btn-xs" type="button" data-tutor-spell="${esc(w.id)}">🔤 Spell</button>
          <button class="btn btn-xs" type="button" data-add-srs="${esc(w.id)}" title="Add to SM-2 Review">🧠 SM-2</button>
          ${PB().favBtnHtml('vocab', w.id)}
          <button class="btn btn-xs ${learned ? 'btn-done' : ''}" style="margin-left:auto;" data-learn-id="${esc(w.id)}" type="button">${learned ? '✓ Learned' : '+10 XP'}</button>
        </div>
      </div>
    `;
  }

  function letterBreakdownHtml(w) {
    const { ALPHABET } = PB().getData();
    const esc = PB().esc;
    const chars = [...w.ps].filter((c) => /[\u0600-\u06ff]/.test(c));
    return `
      <div class="bubble-card">
        <div style="font-size:0.78rem; color:var(--ink-muted);">Tap any letter (reads right-to-left ←) to hear its sound:</div>
        <div class="tutor-letter-strip">
          ${chars.map((ch) => {
            const l = ALPHABET.find((x) => x.char === ch);
            const nm = l ? l.name.split(' ')[0] : '';
            return `<button class="tutor-letter-chip" type="button" data-speak-letter="${esc(ch)}"><span class="ps" lang="ps">${esc(ch)}</span><small>${esc(nm)}</small></button>`;
          }).join('')}
        </div>
      </div>
    `;
  }

  function introMessage() {
    loadCtx();
    const t = teacherInfo();
    const st = PB().getState();
    const due = PB().getDueIds().length;
    const dueLine = due > 0 ? `\nYou have **${due} card${due === 1 ? '' : 's'} due** in Flashcards too!` : '';
    if (st.mode === 'toddler') {
      return {
        role: 'bot',
        text: `**Salām little friend!** I'm **${t.name}**! Look at the picture card, tap **🔊 Hear**, and say the word out loud with me.${dueLine}`,
        cardId: 'w-salam',
        follow: 'Tap a picture to zoom, hit **🎙️ Shadow** to compare your voice, or start **Roleplay** below!'
      };
    }
    if (st.mode === 'explorer') {
      return {
        role: 'bot',
        text: `**Salām!** Welcome back — I'm **${t.name}**. Let's build real Pashto using pictures, native audio, and friendly **roleplays**.${dueLine}`,
        cardId: 'p-stary',
        follow: 'Try **"Roleplay"**, **"Picture quiz"**, or ask **"How do I say coffee / bread / friend?"**'
      };
    }
    return {
      role: 'bot',
      text: `**خوشحاله یم چې دلته یې!** I'm **${t.name}**. Explore proverbs, split ergativity, verb conjugations, poetry, and live conversation drills.${dueLine}`,
      cardId: 'a-drops',
      follow: 'Ask **"past tense"**, **"Rahman Baba"**, **"verbs"**, **"roleplay"**, or **"spell it"**!'
    };
  }

  function renderQuickChips() {
    const el = document.getElementById('quick-chips');
    if (!el) return;
    const mode = PB().getState().mode;
    const defaults = {
      toddler: ['Start Toddler Lesson 1', 'Picture quiz', 'Roleplay', 'Family words', 'Food & tea', 'Colors'],
      explorer: ['Roleplay', 'Picture quiz', 'Use in sentence', 'Action verbs', 'Question words', 'Word of the day'],
      scholar: ['Tell me a proverb', 'Rahman Baba poem', 'Roleplay', 'Past tense', 'Connectors', 'Picture quiz']
    };
    const list = (ctx.dynamicChips && ctx.dynamicChips.length) ? ctx.dynamicChips : (defaults[mode] || defaults.toddler);
    el.innerHTML = list.map((c) => `<button class="chip" type="button" data-chip="${PB().esc(c)}">${PB().esc(c)}</button>`).join('');
  }

  function renderChat() {
    loadCtx();
    renderPersonaBar();
    const st = PB().getState();
    if (!st.messages.length) { st.messages = [introMessage()]; PB().saveState(); }
    const feed = document.getElementById('chat-feed');
    if (!feed) return;
    const t = teacherInfo();
    const esc = PB().esc;

    feed.innerHTML = st.messages.map((m) => {
      if (m.role === 'user') return `<div class="msg-row user"><div class="bubble">${esc(m.text)}</div></div>`;
      return `
        <div class="msg-row bot">
          <div class="msg-avatar"><img src="${t.avatar}" alt="${esc(t.name)}" /></div>
          <div class="bubble">
            <div class="msg-sender-lbl">${esc(t.name)}</div>
            <div>${fmtText(m.text)}</div>
            ${m.cardId ? visualCardHtml(m.cardId, !!m.compact, m.showImg !== false) : ''}
            ${m.sceneBanner ? `
              <div class="bubble-card" style="padding:0;">
                <div class="tutor-visual-banner" style="margin:0; border:0;" data-lightbox-scene="${esc(m.sceneBanner)}">
                  <img src="${getSceneByKey(m.sceneBanner).img}" alt="${esc(getSceneByKey(m.sceneBanner).label)}" loading="lazy" />
                  <span class="tutor-visual-badge">🖼️ ${esc(getSceneByKey(m.sceneBanner).label)}</span>
                  <span class="tutor-visual-zoom">⤢ Zoom</span>
                </div>
              </div>
            ` : ''}
            ${m.extraHtml || ''}
            ${m.follow ? `<div style="margin-top:8px; font-size:0.8rem; color:var(--ink-muted);">${fmtText(m.follow)}</div>` : ''}
          </div>
        </div>
      `;
    }).join('') + (typingActive ? `
      <div class="msg-row bot">
        <div class="msg-avatar"><img src="${t.avatar}" alt="${esc(t.name)}" /></div>
        <div class="bubble">
          <div class="msg-sender-lbl">${esc(t.name)} is typing…</div>
          <div class="tutor-typing"><span></span><span></span><span></span></div>
        </div>
      </div>
    ` : '');
    feed.querySelectorAll('[data-picq-box]').forEach((box) => {
      const qUid = box.dataset.picqBox;
      const picked = ctx.answeredPicQ && ctx.answeredPicQ[qUid];
      if (!picked) return;
      box.dataset.locked = '1';
      box.querySelectorAll('[data-picq-pick]').forEach((b) => {
        b.disabled = true;
        const parts = b.dataset.picqPick.split(':');
        const targetId = parts[parts.length - 2];
        const bid = parts[parts.length - 1];
        if (bid === targetId) b.classList.add('correct');
        else if (bid === picked) b.classList.add('wrong');
      });
    });
    feed.querySelectorAll('[data-rp-box]').forEach((box) => {
      const key = box.dataset.rpBox;
      if (!(ctx.answeredRp && key in ctx.answeredRp)) return;
      const pickedIdx = ctx.answeredRp[key];
      box.dataset.locked = '1';
      box.querySelectorAll('[data-rp-pick]').forEach((b) => {
        b.disabled = true;
        const parts = b.dataset.rpPick.split(':');
        if (Number(parts[parts.length - 1]) === pickedIdx) {
          b.style.borderColor = 'var(--success)';
          b.style.background = 'var(--success-soft)';
        } else {
          b.style.opacity = '0.58';
        }
      });
    });
    feed.scrollTop = feed.scrollHeight;
  }

  function pushBot(msg, { delay = 360, chips = null } = {}) {
    if (chips) ctx.dynamicChips = chips;
    saveCtx();
    renderQuickChips();

    const commit = () => {
      typingActive = false;
      const st = PB().getState();
      st.messages.push({ role: 'bot', ...msg });
      PB().saveState();
      renderChat();
    };
    if (delay > 0) {
      typingActive = true;
      renderChat();
      setTimeout(commit, delay);
    } else commit();
  }

  // ---- Guided Stage Walkthrough ----
  function startChatStage(stageId) {
    const { ALPHABET, STAGES, VOCAB } = PB().getData();
    const stage = STAGES.find((s) => s.id === stageId);
    if (!stage) return;
    if (stage.isLettersStage) {
      const sample = ALPHABET.filter((l) => ['ا', 'ب', 'پ', 'ټ', 'ځ', 'څ', 'ډ', 'ړ', 'ښ', 'ږ', 'ڼ', 'ۍ'].includes(l.char));
      pushBot({
        text: '🔤 **Tap any letter to hear instant native Pashto audio:**',
        sceneBanner: 'school',
        extraHtml: `<div style="display:grid; grid-template-columns:repeat(4,1fr); gap:6px; margin-top:8px;" dir="rtl">${sample.map((l) =>
          `<button class="btn btn-xs" style="flex-direction:column; padding:8px 4px;" type="button" data-speak-letter="${PB().esc(l.char)}"><span class="ps" style="font-size:1.3rem;" lang="ps">${PB().esc(l.char)}</span><span dir="ltr">${PB().esc(l.name.split(' ')[0])}</span></button>`
        ).join('')}</div><div style="margin-top:10px;"><button class="btn btn-xs btn-primary" data-nav="alpha" type="button">Open All 44 Letters →</button></div>`
      }, { delay: 220, chips: ['Picture quiz', 'Roleplay', 'Start Toddler Lesson 1', 'Colors'] });
      return;
    }
    const st = PB().getState();
    st.guidedLesson = { stageId, index: 0 };
    const w = VOCAB.find((v) => v.id === stage.wordIds[0]);
    if (!w) return;
    ctx.lastWordId = w.id;
    ctx.lastCat = w.cat;
    pushBot({
      text: `🎉 **${stage.title}** — Word 1 of ${stage.wordIds.length}! Study the picture, tap 🔊, and say it out loud:`,
      cardId: w.id,
      follow: `Type **"${PB().tr(w)}"** back or **"next"** to continue!`
    }, { delay: 260, chips: ['Next', 'Spell letters', 'Use in sentence', 'Picture quiz'] });
  }

  // ---- Roleplay Engine ----
  function showRoleplayMenu() {
    const esc = PB().esc;
    pushBot({
      text: '🎭 **Pick a real-life conversation!** I will speak in Pashto and give you natural reply options:',
      extraHtml: `
        <div class="words-grid" style="margin-top:10px;">
          ${ROLEPLAYS.map((rp) => `
            <button class="btn btn-sm" style="display:flex; flex-direction:column; align-items:flex-start; gap:6px; padding:10px; text-align:left;" type="button" data-start-rp="${esc(rp.id)}">
              <img src="${getSceneByKey(rp.scene).img}" alt="${esc(rp.title)}" style="width:100%; aspect-ratio:3/2; object-fit:cover; border-radius:8px;" />
              <strong>${rp.icon} ${esc(rp.title)}</strong>
            </button>
          `).join('')}
        </div>
      `
    }, { delay: 240, chips: ['Picture quiz', 'Word of the day', 'Action verbs', 'Colors'] });
  }

  function startRoleplay(rpId) {
    const rp = ROLEPLAYS.find((r) => r.id === rpId);
    if (!rp) return;
    ctx.roleplay = { id: rp.id, step: 0 };
    renderRoleplayStep(rp, 0);
  }

  function renderRoleplayStep(rp, stepIdx) {
    const step = rp.steps[stepIdx];
    const esc = PB().esc;
    const isHard = PB().getState().dialect === 'hard';
    const trTxt = isHard ? (step.tutorHard || step.tutorTr) : step.tutorTr;
    const turnKey = `${rp.id}:${stepIdx}:${Date.now()}`;
    const audioAttr = step.raw
      ? `data-play-raw-url="${esc(step.audio)}"`
      : `data-play-url="${esc(step.audio)}"`;
    pushBot({
      text: `${rp.icon} **${rp.title}** *(Turn ${stepIdx + 1}/${rp.steps.length})*\n\n**${esc(teacherInfo().name)} says:**`,
      sceneBanner: stepIdx === 0 ? rp.scene : null,
      extraHtml: `
        <div class="bubble-card">
          <div style="display:flex; justify-content:space-between; gap:8px; align-items:flex-start;">
            <div>
              <div class="ps" style="font-size:1.35rem; font-weight:700;" dir="rtl" lang="ps">${esc(step.tutorPs)}</div>
              <div class="mono word-tr" style="font-size:0.78rem;">${esc(trTxt)}</div>
              <div style="font-size:0.84rem; color:var(--ink-muted);">${esc(step.tutorEn)}</div>
            </div>
            <button class="btn btn-xs btn-primary" type="button" ${audioAttr} data-play-label="${esc(rp.title)}">🔊 Hear</button>
          </div>
          <div style="font-size:0.76rem; font-weight:700; color:var(--primary); margin-top:10px;">Choose your Pashto reply:</div>
          <div class="tutor-rp-opts" data-rp-box="${esc(turnKey)}">
            ${step.replies.map((r, i) => `
              <button class="tutor-rp-btn" type="button" data-rp-pick="${esc(rp.id)}:${stepIdx}:${i}">
                <div>
                  <div class="ps" dir="rtl" lang="ps">${esc(r.ps)}</div>
                  <div class="mono" style="font-size:0.74rem; color:var(--primary);">${esc(isHard ? r.hard : r.soft)}</div>
                </div>
                <span style="font-size:0.8rem; color:var(--ink-muted);">${esc(r.en)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `
    }, { delay: 280, chips: ['Another roleplay', 'Picture quiz', 'New word'] });
  }

  // ---- Visual Picture Quiz Inside Chat ----
  function startPictureQuiz() {
    const { VOCAB } = PB().getData();
    const st = PB().getState();
    const pool = st.mode === 'toddler'
      ? VOCAB.filter((v) => v.stage <= 2)
      : VOCAB.filter((v) => v.stage <= 5 && v.ps.length <= 16);
    const target = pool[Math.floor(Math.random() * pool.length)] || VOCAB[0];
    const distractors = PB().shuffle(pool.filter((v) => v.id !== target.id && v.cat !== target.cat)).slice(0, 3);
    const opts = PB().shuffle([target, ...distractors]);
    const sc = getSceneForWord(target);
    const esc = PB().esc;
    const qUid = `pq-${Date.now()}-${Math.floor(Math.random() * 999)}`;
    ctx.lastWordId = target.id;
    ctx.picQuiz = { wordId: target.id, qUid, answered: false };

    pushBot({
      text: `🖼️ **Picture & Sound Quiz!** Look at the scene, listen carefully, and tap the matching Pashto word:`,
      extraHtml: `
        <div class="bubble-card">
          <div class="tutor-visual-banner" data-lightbox-scene="${esc(sceneKeyOf(sc))}">
            <img src="${sc.img}" alt="${esc(sc.label)}" loading="lazy" />
            <span class="tutor-visual-badge">${target.emoji} Hint: ${esc(target.en)}</span>
          </div>
          <div style="text-align:center;">
            <button class="btn btn-sm btn-primary" type="button" data-picq-hear="${esc(target.id)}">🔊 Play Native Audio</button>
          </div>
          <div class="tutor-pic-opts" data-picq-box="${esc(qUid)}">
            ${opts.map((o) => `
              <button class="tutor-pic-opt" type="button" data-picq-pick="${esc(qUid)}:${esc(target.id)}:${esc(o.id)}">
                <div class="ps" style="font-size:1.35rem; font-weight:700;" lang="ps">${esc(o.ps)}</div>
                <div class="mono" style="font-size:0.72rem; color:var(--ink-muted);">${esc(PB().tr(o))}</div>
              </button>
            `).join('')}
          </div>
        </div>
      `
    }, { delay: 240, chips: ['Picture quiz', 'Roleplay', 'Spell letters'] });
    setTimeout(() => PB().playClip(PB().voiceUrl(target.audioWord), { label: '🖼️ Listen & pick the matching word!' }), 350);
  }

  // ---- Fuzzy Matcher for "Did you mean...?" ----
  function cleanLatin(s) {
    return String(s || '').toLowerCase()
      .replace(/[āēīōūṣḥṛṇəž]/g, (c) => ({ ā:'a',ē:'e',ī:'i',ō:'o',ū:'u',ṣ:'s',ḥ:'h',ṛ:'r',ṇ:'n',ə:'a',ž:'z' }[c]))
      .replace(/[^a-z0-9\u0600-\u06ff\s]/g, '').trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      let cur = [i];
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= b.length; j++) prev[j] = cur[j];
    }
    return prev[b.length];
  }

  function suggestWords(q) {
    const { VOCAB } = PB().getData();
    const cq = cleanLatin(q);
    if (cq.length < 2) return [];
    const tokens = cq.split(/\s+/).filter((t) => t.length >= 2);
    const scored = VOCAB.map((w) => {
      const hay = `${cleanLatin(w.en)} ${cleanLatin(w.soft)} ${cleanLatin(w.hard)} ${w.ps}`;
      const words = hay.split(/[\s/,(]+/).filter((x) => x.length >= 2);
      let score = 0;
      if (hay.includes(cq)) score += 6;
      tokens.forEach((t) => {
        if (hay.includes(t)) score += 3;
        else if (t.length >= 3 && hay.includes(t.slice(0, 3))) score += 2;
        if (t.length >= 3 && words.some((wd) => Math.abs(wd.length - t.length) <= 2 && levenshtein(wd, t) <= (t.length >= 5 ? 2 : 1))) {
          score += 4;
        }
      });
      return { w, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
    return scored.slice(0, 4).map((x) => x.w);
  }

  function showCategoryGrid(title, sceneKey, items, chips = null) {
    const esc = PB().esc;
    pushBot({
      text: title,
      sceneBanner: sceneKey,
      extraHtml: `<div class="words-grid" style="margin-top:8px;">${items.slice(0, 10).map((w) =>
        `<button class="btn btn-sm" style="justify-content:space-between;" data-speak-id="${esc(w.id)}" type="button"><span>${w.emoji} ${esc(w.en.split('/')[0].trim())}</span><span class="ps" lang="ps">${esc(w.ps)}</span></button>`
      ).join('')}</div>`
    }, { delay: 280, chips: chips || ['Picture quiz', 'Roleplay', 'Another word'] });
  }

  // ---- Main Realistic Conversation Handler ----
  function handleBot(input) {
    loadCtx();
    const { ALPHABET, VOCAB, STAGES, GRAMMAR, DIALOGUES, POETRY, STORIES, VERBS, SENTENCES } = PB().getData();
    const st = PB().getState();
    const text = input.trim();
    const low = text.toLowerCase();

    // 1. Pending typed quiz answer
    if (st.pendingQuiz) {
      const q = VOCAB.find((v) => v.id === st.pendingQuiz.wordId);
      st.pendingQuiz = null;
      if (q) {
        const cl = cleanLatin(low);
        const ok = [cleanLatin(q.en), cleanLatin(q.soft), cleanLatin(q.hard), q.ps]
          .some((a) => a && (a.includes(cl) || cl.includes(a.split(/[\s/(]+/)[0]))) && cl.length >= 2;
        if (ok) {
          st.streak++; PB().addXP(15); PB().markMastered(q.id, false); PB().playChime('good');
          return pushBot({
            text: `🎉 **${st.dialect === 'hard' ? 'Ḍēr kha!' : 'Ḍēr ṣha!'}** You nailed **${q.en}**! (+15 XP)`,
            cardId: q.id, compact: true
          }, { chips: ['Picture quiz', 'Spell letters', 'Roleplay', 'Another quiz'] });
        }
        PB().playChime('oops'); PB().recordSrsMiss(q.id, true);
        return pushBot({
          text: `🌱 Good try! That word means **${q.en}** (${PB().tr(q)}) — I added it to your SM-2 review queue so you'll master it soon:`,
          cardId: q.id
        }, { chips: ['Picture quiz', 'Spell letters', 'Try again'] });
      }
    }

    // 2. Active guided stage lesson follow-up
    if (st.guidedLesson && /^(next|skip|more|go|ok|okay|yes|ho)$/i.test(low)) {
      const stage = STAGES.find((s) => s.id === st.guidedLesson.stageId);
      if (stage) {
        const cur = VOCAB.find((v) => v.id === stage.wordIds[st.guidedLesson.index]);
        if (cur) PB().markMastered(cur.id, false);
        st.streak++; PB().addXP(6); PB().playChime('good');
        const nextIdx = st.guidedLesson.index + 1;
        if (nextIdx >= stage.wordIds.length) {
          st.guidedLesson = null;
          return pushBot({ text: `🏆 **Stage complete!** Wonderful work finishing **${stage.title}**!`, sceneBanner: 'poetry' }, { chips: ['Roleplay', 'Picture quiz', 'Word of the day'] });
        }
        st.guidedLesson.index = nextIdx;
        const nw = VOCAB.find((v) => v.id === stage.wordIds[nextIdx]);
        ctx.lastWordId = nw.id; ctx.lastCat = nw.cat;
        return pushBot({
          text: `🌟 **Word ${nextIdx + 1} of ${stage.wordIds.length}** in *${stage.title}*:`,
          cardId: nw.id,
          follow: `Type **"${PB().tr(nw)}"** back, **"spell"**, or **"next"**!`
        }, { chips: ['Next', 'Spell letters', 'Use in sentence', 'Picture quiz'] });
      }
    }

    // 3. Context-aware follow-ups on last word
    const lastWord = ctx.lastWordId ? VOCAB.find((v) => v.id === ctx.lastWordId) : null;
    if (lastWord && /(spell|letter by letter|letters|break ?down)/.test(low) && !/(alphabet|abc|all 44)/.test(low)) {
      return pushBot({
        text: `🔤 **Letter-by-letter breakdown for ${lastWord.ps} (${lastWord.en}):**`,
        extraHtml: letterBreakdownHtml(lastWord),
        follow: 'Now tap **🔊 Hear** on the full word and shadow it!'
      }, { chips: ['Use in sentence', 'Another word', 'Picture quiz', 'Roleplay'] });
    }
    if (lastWord && /(use it|in a sentence|example sentence|sentence)/.test(low)) {
      const s = SENTENCES.find((x) => x.tokens.some((tk) => tk.ps === lastWord.ps));
      if (s) {
        return pushBot({
          text: `🧩 **Real sentence with "${lastWord.ps}" (${lastWord.en}):**\n**${s.en}**\n*${s.hint}*`,
          extraHtml: `<div class="bubble-card" style="display:flex; justify-content:space-between; align-items:center; gap:8px;"><div><div class="ps" style="font-size:1.45rem; font-weight:700;" dir="rtl" lang="ps">${PB().esc(s.tokens.map((t) => t.ps).join(' '))}</div><div class="mono word-tr" style="font-size:0.78rem;">${PB().esc(s.tokens.map((t) => PB().tr(t)).join(' '))}</div></div><button class="btn btn-xs btn-primary" data-play-url="${PB().esc(s.audioSentence)}" data-play-label="${PB().esc(s.en)}" type="button">🔊 Hear</button></div>`
        }, { chips: ['Spell letters', 'Another word', 'Roleplay', 'Picture quiz'] });
      }
      if (lastWord.exPs) {
        return pushBot({
          text: `🗣️ **Example sentence with "${lastWord.ps}":**`,
          cardId: lastWord.id
        }, { chips: ['Spell letters', 'Another word', 'Picture quiz'] });
      }
    }
    if (/(another word|new word|teach me a word|random word|^another$|^more$)/.test(low)) {
      const pool = ctx.lastCat ? VOCAB.filter((v) => v.cat === ctx.lastCat && v.id !== ctx.lastWordId) : VOCAB;
      const pick = pool[Math.floor(Math.random() * pool.length)] || VOCAB[Math.floor(Math.random() * VOCAB.length)];
      ctx.lastWordId = pick.id; ctx.lastCat = pick.cat;
      return pushBot({ text: `✨ Here's a fresh word from **${pick.cat}**:`, cardId: pick.id }, { chips: ['Spell letters', 'Use in sentence', 'Another word', 'Picture quiz'] });
    }
    if (/(harder|level up|challenge)/.test(low)) {
      st.mode = st.mode === 'toddler' ? 'explorer' : 'scholar';
      PB().saveState(); PB().updateHeader();
      return pushBot({ text: `🚀 Level switched to **${st.mode === 'scholar' ? 'Scholar' : 'Explorer'}**! Ready for richer sentences and roleplays?` }, { chips: ['Roleplay', 'Past tense', 'Tell me a proverb', 'Picture quiz'] });
    }
    if (/(easier|simpler|baby mode)/.test(low)) {
      st.mode = 'toddler';
      PB().saveState(); PB().updateHeader();
      return pushBot({ text: `🍼 Switched to **Age 2 (Baby Steps)** — gentle first words with big picture cards!` }, { chips: ['Start Toddler Lesson 1', 'Family words', 'Colors', 'Picture quiz'] });
    }

    // 4. Roleplay & Picture Quiz triggers
    if (/(roleplay|role play|conversation|practice speaking|another roleplay)/.test(low)) return showRoleplayMenu();
    if (/(picture quiz|visual quiz|image quiz|guess picture)/.test(low)) return startPictureQuiz();
    if (/(quiz|test)/.test(low)) {
      const pool = st.mode === 'toddler' ? VOCAB.filter((v) => v.stage === 1) : VOCAB;
      const q = pool[Math.floor(Math.random() * pool.length)];
      st.pendingQuiz = { wordId: q.id }; ctx.lastWordId = q.id;
      const sc = getSceneForWord(q);
      return pushBot({
        text: '🎯 **Mini-Quiz!** Look at the scene, listen, and type the English meaning:',
        extraHtml: `
          <div class="bubble-card">
            <div class="tutor-visual-banner" data-lightbox-scene="${PB().esc(sceneKeyOf(sc))}">
              <img src="${sc.img}" alt="${PB().esc(sc.label)}" loading="lazy" />
              <span class="tutor-visual-badge">🖼️ Visual clue</span>
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <div><div class="ps" style="font-size:1.7rem; font-weight:700;" lang="ps">${PB().esc(q.ps)}</div><div class="mono word-tr">${PB().esc(PB().tr(q))}</div></div>
              <button class="btn btn-xs btn-primary" data-speak-id="${PB().esc(q.id)}" type="button">🔊 Hear</button>
            </div>
          </div>
        `,
        follow: 'Type the English meaning below!'
      }, { chips: ['Picture quiz', 'Skip', 'Roleplay'] });
    }

    // 5. Guided lessons
    if (/(start toddler|lesson 1|stage 1|2 year old|baby)/.test(low)) return startChatStage(1);
    if (/(stage 2|lesson 2)/.test(low)) return startChatStage(2);
    if (/(stage 3|lesson 3|polite)/.test(low)) return startChatStage(3);
    if (/(alphabet|alphab|abc|alif|stage 4)/.test(low)) return startChatStage(4);
    if (/(stage 5|lesson 5)/.test(low)) return startChatStage(5);

    // 6. Categories with rich visual scene banners!
    if (/(color|colour)/.test(low)) return showCategoryGrid('🎨 **Colors in Pashto** — tap any pill to hear it:', 'nature', VOCAB.filter((v) => v.cat === 'Colors'));
    if (/(number|count|1 to 10)/.test(low)) return showCategoryGrid('🔢 **Numbers in Pashto:**', 'bazaar', VOCAB.filter((v) => v.cat === 'Numbers'));
    if (/(family|mama|papa|sister|brother|grandma)/.test(low)) return showCategoryGrid('👨‍👩‍👧‍👦 **Family words:**', 'family', VOCAB.filter((v) => ['w-mor', 'w-plar', 'w-wror', 'w-khor', 'kn-baby'].includes(v.id)));
    if (/(food|tea|chai|eat|drink|kitchen|hungry|thirsty)/.test(low)) return showCategoryGrid('🍵 **Food, Tea & Kitchen:**', 'tea_food', VOCAB.filter((v) => v.cat === 'Kitchen & Food' || ['w-oba', 'w-chay', 'w-dodai', 'w-mana'].includes(v.id)), ['Roleplay', 'Picture quiz', 'Action verbs']);
    if (/(animal|nature|weather|season|flower|mountain|rain)/.test(low)) return showCategoryGrid('⛰️ **Nature, Weather & Animals:**', 'nature', VOCAB.filter((v) => ['Nature & Weather', 'Kids & Nature'].includes(v.cat)));
    if (/(action verb|verbs list|daily verb)/.test(low)) return showCategoryGrid('⚡ **Essential Action Verbs:**', 'school', VOCAB.filter((v) => v.cat === 'Action Verbs'), ['Open verb conjugator', 'Use in sentence', 'Picture quiz']);
    if (/(question word|questions|who what where)/.test(low)) return showCategoryGrid('❓ **Question Words:**', 'school', VOCAB.filter((v) => v.cat === 'Question Words'));
    if (/(connector|preposition|glue word|because|with|and or)/.test(low)) return showCategoryGrid('🔗 **Connectors & Sentence Glue:**', 'school', VOCAB.filter((v) => v.cat === 'Connectors & Prepositions'));
    if (/(pronoun|possessive|my your his)/.test(low)) return showCategoryGrid('🙋 **Pronouns & Possessives:**', 'greeting', VOCAB.filter((v) => v.cat === 'Pronouns & Possessives'));
    if (/(travel|city|bazaar|road|shop)/.test(low)) return showCategoryGrid('🧺 **Travel & Bazaar:**', 'bazaar', VOCAB.filter((v) => v.cat === 'Travel & City'), ['Roleplay', 'Numbers', 'Picture quiz']);
    if (/(body|health|doctor|sick|pain)/.test(low)) return showCategoryGrid('🩺 **Body & Health:**', 'home', VOCAB.filter((v) => v.cat === 'Body & Health'));

    // 7. Cultural & App Shortcuts
    if (/(word of the day|today's word|daily word|wotd)/.test(low)) {
      const entry = PB().getActiveWotd?.();
      const w = entry ? VOCAB.find((v) => v.id === entry.wordId) : VOCAB[new Date().getDate() % VOCAB.length];
      const poem = entry && POETRY.find((p) => p.id === entry.poetryId);
      const dlg = entry && DIALOGUES.find((d) => d.id === entry.dlgId);
      if (w) {
        ctx.lastWordId = w.id; ctx.lastCat = w.cat;
        const linkRow = (poem || dlg)
          ? `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;">${poem ? `<button class="btn btn-xs btn-primary" data-open-poetry="${PB().esc(poem.id)}" type="button">${poem.icon} Poem: ${PB().esc(poem.title)} →</button>` : ''}${dlg ? `<button class="btn btn-xs" data-open-dlg="${PB().esc(dlg.id)}" type="button">${dlg.icon} Dialogue: ${PB().esc(dlg.title)} →</button>` : ''}</div>`
          : '';
        return pushBot({ text: `📅 **Word of the Day** *(synced with Home)*:`, cardId: w.id, extraHtml: linkRow }, { chips: ['Spell letters', 'Use in sentence', 'Roleplay', 'Picture quiz'] });
      }
    }
    if (/(story|stories|tale|fable|nasruddin|rabbit)/.test(low) && STORIES.length) {
      const pick = STORIES[Math.floor(Math.random() * STORIES.length)];
      return pushBot({
        text: `📖 **Short Story:** **${pick.title}** (*${pick.level}*) — ${pick.summary}`,
        sceneBanner: pick.id.includes('tea') ? 'tea_food' : 'nature',
        extraHtml: `<div style="margin-top:8px; display:flex; flex-wrap:wrap; gap:6px;"><button class="btn btn-xs btn-primary" data-open-story="${PB().esc(pick.id)}" type="button">${pick.icon} Read &amp; Listen →</button><button class="btn btn-xs" data-nav="stories" type="button">All ${STORIES.length} Stories</button></div>`
      }, { chips: ['Roleplay', 'Picture quiz', 'Tell me a proverb'] });
    }
    if (/(tappa|landay|lunday|folk couplet)/.test(low) && POETRY.length) {
      const pool = POETRY.filter((p) => p.category === 'Tappas');
      const pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick) return pushBot({
        text: `⛰️ **Classic Pashto Tappa:** *${pick.title}*`,
        sceneBanner: 'poetry',
        extraHtml: `<div class="bubble-card"><div class="ps" style="font-size:1.25rem; font-weight:700; line-height:1.7;" dir="rtl" lang="ps">${pick.lines.map((l) => PB().esc(l.ps)).join('<br/>')}</div><div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">${pick.lines.map((l) => PB().esc(l.en)).join(' ')}</div><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;"><button class="btn btn-xs btn-primary" data-play-url="${PB().esc(pick.lines[0].audio)}" data-play-label="${PB().esc(pick.title)}" type="button">🔊 Hear</button><button class="btn btn-xs" data-open-poetry="${PB().esc(pick.id)}" type="button">Full Tappa →</button></div></div>`
      });
    }
    if (/(song|sing|larsha|pekhawar|kalam|poem|poetry|rahman|khushal|hamid|verse)/.test(low) && POETRY.length) {
      const pool = low.includes('khushal')
        ? POETRY.filter((p) => p.category === 'Khushal Khan')
        : low.includes('song') || low.includes('sing')
          ? POETRY.filter((p) => p.category === 'Folk Songs')
          : POETRY;
      const pick = pool[Math.floor(Math.random() * pool.length)] || POETRY[0];
      return pushBot({
        text: `🌹 **${pick.author}** — *${pick.title}*`,
        sceneBanner: 'poetry',
        extraHtml: `<div class="bubble-card"><div class="ps" style="font-size:1.25rem; font-weight:700; line-height:1.7;" dir="rtl" lang="ps">${pick.lines.slice(0, 2).map((l) => PB().esc(l.ps)).join('<br/>')}</div><div style="font-size:0.8rem; color:var(--ink-muted); margin-top:6px;">${pick.lines.slice(0, 2).map((l) => PB().esc(l.en)).join(' ')}</div><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;"><button class="btn btn-xs btn-primary" data-play-url="${PB().esc(pick.lines[0].audio)}" data-play-label="${PB().esc(pick.title)}" type="button">🔊 Hear Line 1</button><button class="btn btn-xs" data-open-poetry="${PB().esc(pick.id)}" type="button">Open Full Piece →</button></div></div>`
      });
    }
    if (/(proverb|matal|stage 6)/.test(low)) {
      const p = VOCAB.filter((v) => v.stage === 6 && v.cat.includes('Proverb'));
      const pick = p[Math.floor(Math.random() * p.length)] || VOCAB[VOCAB.length - 1];
      ctx.lastWordId = pick.id;
      return pushBot({ text: '📜 **Pashto Proverb (*matal*):**', cardId: pick.id });
    }
    if (/(past tense|ergative)/.test(low)) {
      ctx.lastWordId = 'g-ergative';
      return pushBot({
        text: '🧠 **Past Tense Secret (Split Ergativity):**\nIn past tense with an object, **زه → ما** ("by me"), and the verb agrees with the **object**!\n• *ما مڼه وخوړه* = By me, the apple (fem.) was eaten.\n• *ما کتاب ولوست* = By me, the book (masc.) was read.',
        cardId: 'g-ergative',
        extraHtml: '<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-open-gram="gram-ergative" type="button">Open Past Tense Lesson →</button></div>'
      });
    }
    if (/(verb|conjugat)/.test(low) && VERBS.length) {
      return pushBot({
        text: `⚡ **Interactive Verb Conjugator (${VERBS.length} core verbs):** Practice Present, Past (ergative!), Future **به**, and Commands!`,
        sceneBanner: 'school',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" id="bot-open-verbs" data-nav="grammar" type="button">Open Verb Conjugator →</button></div>`
      });
    }
    if (/(sov|word order|grammar|gender|plural|future)/.test(low)) {
      return pushBot({
        text: `🧩 **Pashto Grammar Hub (${GRAMMAR.length} lessons):** Gender & Plurals, Pronouns, Present Tense, SOV Questions, Split Ergativity, Future **به**, and Sandwich Phrases!`,
        sceneBanner: 'school',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-nav="grammar" type="button">Open Grammar Guide →</button></div>`
      });
    }
    if (/(trace|writing|write|draw|handwrit)/.test(low)) {
      return pushBot({
        text: '✍️ Trace any of the **44 Pashto letters** across Alone, Start, Middle, and End shapes!',
        sceneBanner: 'school',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" data-trace-char="ا" type="button">✍️ Open Tracing Canvas</button></div>`
      });
    }
    if (/(search|dictionary|lookup)/.test(low)) {
      return pushBot({
        text: '🔍 Press **Ctrl/Cmd+K** (or **`/`**) anytime to search all words, letters, verbs, stories, dialogues, and poetry!',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" onclick="window.PashtoExtras?.openSearch('')" type="button">🔍 Open Search</button></div>`
      });
    }
    if (/(backup|export|import|print|sheet)/.test(low)) {
      return pushBot({
        text: '💾 Back up your progress or print alphabet tracing & flashcard sheets anytime from **Backup & Print**:',
        extraHtml: `<div style="margin-top:8px;"><button class="btn btn-xs btn-primary" onclick="window.PashtoExtras?.openToolsModal?.()" type="button">💾 Open Backup &amp; Print</button></div>`
      });
    }
    if (/(dialect|soft|hard|kandahar|peshawar|pakhto)/.test(low)) {
      return pushBot({
        text: '🗺️ **Soft (Paṣhtō) vs Hard (Pakhtō):**\n• **ښ** → Soft: **ṣh** (*Paṣhtō*) · Hard: **kh** (*Pakhtō*)\n• **ږ** → Soft: **ž** (*shpaž*) · Hard: **g** (*shpag*)\nAudio uses Afghan standard native voices!',
        cardId: 'w-kha', compact: true
      });
    }
    if (/(thank|manana|thanks)/.test(low)) {
      return pushBot({ text: '**Hēts khabara na da!** (No problem at all!) — You are doing wonderfully! 😊', cardId: 'w-manana', compact: true });
    }
    if (/(bye|goodbye|farewell|khoday)/.test(low)) {
      return pushBot({ text: '**Pa makha dē ṣha!** / **Də Khudāy pa amān!** Go in peace — come back soon! 🌟', cardId: 'p-khoday', compact: true });
    }
    if (/^(hi|hey|hello|salam|salaam|سلام|how are you)/.test(low)) {
      return pushBot({ text: `**Salām! Stəṛay ma shē!** 🤗 I'm **${teacherInfo().name}**. Ready for a visual word card, **roleplay**, or **picture quiz**?`, cardId: 'p-stary', compact: true }, { chips: ['Roleplay', 'Picture quiz', 'Start Toddler Lesson 1', 'Food & tea'] });
    }

    // 8. Natural "How do I say ...?" / direct word lookup
    const q = low.replace(/^(how (do i|to|can i) say|what is|what does|meaning of|translate|teach me|show me( a picture of)?)\s+/g, '')
      .replace(/\s*(in pashto|mean|\?|!|\.)+$/g, '').trim();
    const cq = cleanLatin(q);
    const exactHit = VOCAB.find((w) => {
      const enL = cleanLatin(w.en);
      return w.ps === q || enL === cq || cleanLatin(w.soft) === cq || cleanLatin(w.hard) === cq
        || enL.split(/[\/,]+/).some((p) => p.trim() === cq);
    });
    const partHit = !exactHit && cq.length >= 2
      ? VOCAB.find((w) => cleanLatin(w.en).includes(cq) || cleanLatin(w.soft).includes(cq) || cleanLatin(w.hard).includes(cq))
      : null;
    const hit = exactHit || partHit;
    if (hit && q.length >= 2) {
      PB().addXP(3);
      ctx.lastWordId = hit.id; ctx.lastCat = hit.cat;
      return pushBot({
        text: `Here is **${hit.en}** in Pashto — notice the picture to lock it into memory:`,
        cardId: hit.id
      }, { chips: ['Spell letters', 'Use in sentence', 'Another word', 'Picture quiz'] });
    }

    // 9. Smart "Did you mean...?" instead of dead-end!
    const alts = suggestWords(q);
    if (alts.length) {
      return pushBot({
        text: `🤔 I couldn't find an exact match for *"${text}"* — did you mean one of these?`,
        extraHtml: `<div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:8px;">${alts.map((w) => `<button class="chip" type="button" data-chip="${PB().esc(w.en.split('/')[0].trim())}">${w.emoji} ${PB().esc(w.en.split('/')[0].trim())} (<span class="ps" lang="ps">${PB().esc(w.ps)}</span>)</button>`).join('')}</div>`
      }, { delay: 260, chips: ['Roleplay', 'Picture quiz', 'Food & tea', 'Action verbs'] });
    }

    pushBot({
      text: `I'm **${teacherInfo().name}** — I teach **${VOCAB.length} words** with visual memory pictures, **${ALPHABET.length} letters**, **${ROLEPLAYS.length} roleplays**, **${STORIES.length} stories**, and **${POETRY.length} poems**! Try tapping a chip below:`,
      sceneBanner: 'greeting'
    }, { delay: 240, chips: ['Roleplay', 'Picture quiz', 'Food & tea', 'Family words', 'Action verbs', 'Word of the day'] });
  }

  function clearChat() {
    ctx = { lastWordId: null, lastCat: null, roleplay: null, picQuiz: null, dynamicChips: null, answeredPicQ: {}, answeredRp: {} };
    saveCtx();
    const st = PB().getState();
    st.guidedLesson = null;
    st.pendingQuiz = null;
    st.messages = [introMessage()];
    PB().saveState();
    renderQuickChips();
    renderChat();
  }

  function onVoiceOrDialectChange() {
    if (PB().getState().activeNav === 'chat') {
      renderPersonaBar();
      renderChat();
    }
  }

  function init() {
    // Wire delegated Tutor events (lightbox, roleplay choices, picture quiz, slow audio, spell)
    document.addEventListener('click', (e) => {
      const lb = e.target.closest('[data-lightbox-scene]');
      if (lb) {
        e.stopPropagation();
        openImageLightbox(lb.dataset.lightboxScene, lb.dataset.lightboxWord || null);
        return;
      }
      const startRp = e.target.closest('[data-start-rp]');
      if (startRp) {
        startRoleplay(startRp.dataset.startRp);
        return;
      }
      const rpPick = e.target.closest('[data-rp-pick]');
      if (rpPick) {
        const box = rpPick.closest('[data-rp-box]');
        const turnKey = box?.dataset.rpBox || '';
        if (!box || box.dataset.locked === '1' || (turnKey && turnKey in ctx.answeredRp)) return;
        const [rpId, sIdxStr, rIdxStr] = rpPick.dataset.rpPick.split(':');
        const rp = ROLEPLAYS.find((x) => x.id === rpId);
        const sIdx = Number(sIdxStr);
        const rIdx = Number(rIdxStr);
        if (!rp || !rp.steps[sIdx]) return;
        const reply = rp.steps[sIdx].replies[rIdx];
        if (!reply) return;
        box.dataset.locked = '1';
        if (turnKey) ctx.answeredRp[turnKey] = rIdx;
        const st = PB().getState();
        st.messages.push({ role: 'user', text: `${reply.ps} — "${reply.en}"` });
        PB().addXP(10); st.streak++; PB().playChime('good');
        saveCtx();
        renderChat();
        const nextIdx = sIdx + 1;
        if (nextIdx < rp.steps.length) {
          pushBot({ text: `🌟 **${st.dialect === 'hard' ? 'Ḍēr kha!' : 'Ḍēr ṣha!'}** ${reply.praise} (+10 XP)` }, { delay: 320 });
          setTimeout(() => renderRoleplayStep(rp, nextIdx), 620);
        } else {
          ctx.roleplay = null;
          PB().addXP(15);
          pushBot({
            text: `🏆 **Roleplay complete!** ${reply.praise}\n\nYou earned **+25 XP** practicing **${rp.title}**! Want to try another scene?`,
            sceneBanner: rp.scene
          }, { delay: 380, chips: ['Roleplay', 'Picture quiz', 'Word of the day'] });
        }
        return;
      }
      const pqHear = e.target.closest('[data-picq-hear]');
      if (pqHear) {
        e.stopPropagation();
        const target = PB().getData().VOCAB.find((v) => v.id === pqHear.dataset.picqHear);
        if (target) PB().playClip(PB().voiceUrl(target.audioWord), { label: '🖼️ Listen & pick the matching word!' });
        return;
      }
      const pqPick = e.target.closest('[data-picq-pick]');
      if (pqPick) {
        const [qUid, targetId, pickedId] = pqPick.dataset.picqPick.split(':');
        const box = pqPick.closest('[data-picq-box]');
        if (!box || box.dataset.locked === '1' || (qUid && qUid in ctx.answeredPicQ)) return;
        box.dataset.locked = '1';
        ctx.answeredPicQ[qUid] = pickedId;
        saveCtx();
        const ok = targetId === pickedId;
        box.querySelectorAll('[data-picq-pick]').forEach((b) => {
          b.disabled = true;
          const parts = b.dataset.picqPick.split(':');
          const bid = parts[parts.length - 1];
          if (bid === targetId) b.classList.add('correct');
          else if (b === pqPick && !ok) b.classList.add('wrong');
        });
        const { VOCAB } = PB().getData();
        const target = VOCAB.find((v) => v.id === targetId);
        const st = PB().getState();
        if (ok) {
          st.streak++; PB().addXP(15); if (target) PB().markMastered(target.id, false); PB().playChime('good');
          pushBot({ text: `🎉 **${st.dialect === 'hard' ? 'Ḍēr kha!' : 'Ḍēr ṣha!'}** That's **${target?.ps} (${target?.en})** (+15 XP)!`, cardId: targetId, compact: true }, { delay: 280, chips: ['Picture quiz', 'Spell letters', 'Roleplay'] });
        } else {
          PB().playChime('oops'); PB().recordSrsMiss(targetId, true);
          pushBot({ text: `🌱 Almost! The right answer was **${target?.ps} (${target?.en})** — saved to SM-2 review:`, cardId: targetId }, { delay: 280, chips: ['Picture quiz', 'Spell letters', 'Roleplay'] });
        }
        return;
      }
      const slowBtn = e.target.closest('[data-tutor-slow]');
      if (slowBtn) {
        e.stopPropagation();
        const w = PB().getData().VOCAB.find((v) => v.id === slowBtn.dataset.tutorSlow);
        if (w) PB().speakWord(w, { slow: true });
        return;
      }
      const spellBtn = e.target.closest('[data-tutor-spell]');
      if (spellBtn) {
        e.stopPropagation();
        const w = PB().getData().VOCAB.find((v) => v.id === spellBtn.dataset.tutorSpell);
        if (w) {
          ctx.lastWordId = w.id;
          pushBot({ text: `🔤 **Letter-by-letter breakdown for ${w.ps} (${w.en}):**`, extraHtml: letterBreakdownHtml(w) }, { delay: 180 });
        }
      }
    });
  }

  window.PashtoTutor = {
    init,
    introMessage,
    renderQuickChips,
    renderChat,
    startChatStage,
    handleBot,
    clearChat,
    onVoiceOrDialectChange
  };
})();
