(function (root) {
  'use strict';

  const STORAGE_KEY = 'hsk5_progress_v1';
  const THEME_KEY = 'hsk5_theme_v1';
  const VALID_STATUS = new Set(['mastered', 'review']);

  const WORD_EMOJI = {
    '玩具': '🧸', '香蕉': '🍌', '水果': '🍎', '蔬菜': '🥬', '玉米': '🌽', '小麦': '🌾',
    '牛奶': '🥛', '咖啡': '☕', '茶': '🍵', '面包': '🍞', '鸡蛋': '🥚', '米饭': '🍚',
    '电脑': '💻', '手机': '📱', '相机': '📷', '电视': '📺', '电话': '📞', '网络': '🌐',
    '飞机': '✈️', '火车': '🚂', '汽车': '🚗', '船': '🚢', '自行车': '🚲', '地铁': '🚇',
    '医生': '🩺', '医院': '🏥', '药': '💊', '心脏': '❤️', '眼睛': '👀', '耳朵': '👂',
    '太阳': '☀️', '月亮': '🌙', '星星': '⭐', '下雨': '🌧️', '雪': '❄️', '风': '💨',
    '火': '🔥', '冰': '🧊', '海': '🌊', '山': '⛰️', '树': '🌳', '花': '🌸', '草': '🌿',
    '熊猫': '🐼', '老虎': '🐯', '蛇': '🐍', '龙': '🐉', '马': '🐴', '鸟': '🐦', '鱼': '🐟',
    '书': '📚', '笔': '✏️', '信封': '✉️', '礼物': '🎁', '生日': '🎂', '音乐': '🎵',
    '电影': '🎬', '足球': '⚽', '篮球': '🏀', '游泳': '🏊', '跑步': '🏃', '跳舞': '💃',
    '锁': '🔒', '钥匙': '🔑', '雨伞': '☂️', '眼镜': '👓', '钱包': '👛', '帽子': '👒',
    '银行': '🏦', '酒店': '🏨', '学校': '🏫', '工厂': '🏭', '博物馆': '🏛️', '图书馆': '📖',
    '时间': '⏰', '钟': '🕰️', '钱': '💰', '地图': '🗺️', '旗': '🚩', '火柴': '🔥',
    '结婚': '💍', '爱': '❤️', '笑': '😊', '哭': '😢', '睡觉': '😴', '鼓掌': '👏',
  };

  function getWordEmoji(simplified) {
    return WORD_EMOJI[simplified] || '';
  }

  function buildImageSearchUrl(word) {
    const enFirst = String(word.en || '').split(';')[0].trim();
    const query = enFirst ? `${word.simplified} ${enFirst}` : word.simplified;
    return `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(query)}`;
  }

  function loadTheme(storage) {
    if (!storage) return 'light';
    try {
      return storage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function saveTheme(storage, theme) {
    if (!storage) return false;
    try {
      storage.setItem(THEME_KEY, theme === 'dark' ? 'dark' : 'light');
      return true;
    } catch {
      return false;
    }
  }

  function matchFallingWord(activeItems, rawInput, mode) {
    const raw = String(rawInput || '').trim();
    if (!raw || !activeItems.length) return null;

    // Prefer the word closest to the danger line (largest y).
    const ordered = [...activeItems].sort((a, b) => b.y - a.y);

    if (mode === 'mic') {
      const cleanSpeech = raw.replace(/[\s，。！？、,.!?]/g, '');
      return ordered.find((item) => cleanSpeech.includes(item.word.simplified)) || null;
    }

    const inputCompact = stripTone(raw).replace(/\s+/g, '');
    return ordered.find((item) => {
      if (item.word.simplified === raw) return true;
      if (stripTone(item.word.pinyin).replace(/\s+/g, '') === inputCompact) return true;
      if (Array.isArray(item.word.alt)) {
        return item.word.alt.some((a) => stripTone(a.pinyin).replace(/\s+/g, '') === inputCompact);
      }
      return false;
    }) || null;
  }

  const POS_LABELS = {
    a: 'Tính từ', ad: 'Phó-tính từ', ag: 'Hình tố tính', an: 'Danh-tính từ',
    b: 'Định từ', c: 'Liên từ', d: 'Phó từ', dg: 'Hình tố phó',
    e: 'Thán từ', f: 'Phương vị từ', g: 'Hình tố', h: 'Tiền tố',
    i: 'Thành ngữ', j: 'Từ viết tắt', k: 'Hậu tố', l: 'Cụm cố định',
    m: 'Số từ', n: 'Danh từ', ng: 'Hình tố danh', nr: 'Tên người',
    ns: 'Địa danh', nt: 'Tổ chức', nx: 'Chuỗi danh', nz: 'Danh từ riêng',
    o: 'Từ tượng thanh', p: 'Giới từ', q: 'Lượng từ', r: 'Đại từ',
    s: 'Từ chỉ nơi chốn', t: 'Từ chỉ thời gian', u: 'Trợ từ',
    v: 'Động từ', vd: 'Phó-động từ', vg: 'Hình tố động', vn: 'Danh-động từ',
    y: 'Trợ từ ngữ khí', z: 'Từ miêu tả',
  };

  function stripTone(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/ü/g, 'u')
      .trim();
  }

  function formatPos(posList) {
    if (!Array.isArray(posList) || !posList.length) return '';
    return posList.slice(0, 3).map((p) => POS_LABELS[p] || p).join(' · ');
  }

  function shortMeaning(vi, maxLen = 84) {
    const parts = String(vi || '').split(';').map((s) => s.trim()).filter(Boolean);
    if (!parts.length) return '';
    let out = parts[0];
    for (let i = 1; i < Math.min(parts.length, 3); i++) {
      const next = `${out}; ${parts[i]}`;
      if (next.length > maxLen) break;
      out = next;
    }
    return out.length > maxLen + 12 ? `${out.slice(0, maxLen).trimEnd()}…` : out;
  }

  function loadProgress(storage) {
    const clean = {};
    if (!storage) return clean;
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return clean;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return clean;
      for (const [k, v] of Object.entries(parsed)) {
        if (VALID_STATUS.has(v)) clean[k] = v;
      }
    } catch {
      return {};
    }
    return clean;
  }

  function saveProgress(storage, progress) {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(progress));
      return true;
    } catch {
      return false;
    }
  }

  function filterWords(words, scope, progress, query) {
    const q = String(query || '').trim();
    if (q) {
      const qLower = q.toLowerCase();
      const qPlain = stripTone(q);
      const qCompact = qPlain.replace(/\s+/g, '');
      const ranked = [];
      for (const w of words) {
        const pinPlain = stripTone(w.pinyin);
        const pinCompact = pinPlain.replace(/\s+/g, '');
        let rank = -1;
        if (w.simplified === q || w.traditional === q || pinCompact === qCompact) rank = 0;
        else if (w.simplified.startsWith(q) || w.traditional.startsWith(q) || pinPlain.startsWith(qPlain) || pinCompact.startsWith(qCompact)) rank = 1;
        else if (w.simplified.includes(q) || w.traditional.includes(q) || pinPlain.includes(qPlain) || pinCompact.includes(qCompact)) rank = 2;
        else if (w.vi.toLowerCase().includes(qLower) || stripTone(w.vi).includes(qPlain)) rank = 3;
        else if (w.en && w.en.toLowerCase().includes(qLower)) rank = 4;
        else if (Array.isArray(w.alt) && w.alt.some((a) => stripTone(a.pinyin).includes(qPlain) || a.vi.toLowerCase().includes(qLower))) rank = 5;
        if (rank >= 0) ranked.push({ w, rank });
      }
      return ranked.sort((a, b) => a.rank - b.rank || a.w.id - b.w.id).map((x) => x.w);
    }
    if (scope === 'all') return words;
    if (scope === 'review') return words.filter((w) => progress[w.id] === 'review');
    if (String(scope).startsWith('group:')) {
      const g = Number(String(scope).slice(6));
      return words.filter((w) => w.group === g);
    }
    if (String(scope).startsWith('topic:')) {
      const t = String(scope).slice(6);
      return words.filter((w) => w.topic === t);
    }
    return words;
  }

  function shuffle(arr, rng = Math.random) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function buildQuizQuestions(allWords, poolWords, size, rng = Math.random) {
    if (!poolWords.length || allWords.length < 4) return [];
    const count = Math.min(size, poolWords.length);
    const picked = shuffle(poolWords, rng).slice(0, count);
    return picked.map((target) => {
      const targetGloss = shortMeaning(target.vi);
      const usedGloss = new Set([targetGloss]);
      const usedSimp = new Set([target.simplified]);
      const distractors = [];
      const candidates = shuffle(allWords, rng);
      for (const c of candidates) {
        if (distractors.length === 3) break;
        if (c.id === target.id || usedSimp.has(c.simplified)) continue;
        const gloss = shortMeaning(c.vi);
        if (!gloss || usedGloss.has(gloss)) continue;
        usedGloss.add(gloss);
        usedSimp.add(c.simplified);
        distractors.push({ id: c.id, label: gloss, isCorrect: false });
      }
      const options = shuffle(
        [{ id: target.id, label: targetGloss, isCorrect: true }, ...distractors],
        rng
      );
      return { word: target, options };
    });
  }

  function computeStats(words, progress, groupCount, topicList = []) {
    let mastered = 0;
    let review = 0;
    const groups = Array.from({ length: groupCount }, (_, i) => ({
      group: i + 1,
      total: 0,
      mastered: 0,
      review: 0,
    }));
    const topicMap = new Map();
    for (const t of topicList) {
      topicMap.set(t, { topic: t, total: 0, mastered: 0, review: 0 });
    }
    for (const w of words) {
      const st = progress[w.id];
      const g = groups[w.group - 1];
      if (g) g.total++;
      let t = w.topic ? topicMap.get(w.topic) : null;
      if (w.topic && !t) {
        t = { topic: w.topic, total: 0, mastered: 0, review: 0 };
        topicMap.set(w.topic, t);
      }
      if (t) t.total++;
      if (st === 'mastered') {
        mastered++;
        if (g) g.mastered++;
        if (t) t.mastered++;
      } else if (st === 'review') {
        review++;
        if (g) g.review++;
        if (t) t.review++;
      }
    }
    const total = words.length;
    const unseen = total - mastered - review;
    const percent = total ? Math.round((mastered / total) * 100) : 0;
    return { total, mastered, review, unseen, percent, groups, topics: Array.from(topicMap.values()) };
  }

  const CORE = {
    STORAGE_KEY,
    THEME_KEY,
    stripTone,
    formatPos,
    shortMeaning,
    loadProgress,
    saveProgress,
    loadTheme,
    saveTheme,
    getWordEmoji,
    buildImageSearchUrl,
    matchFallingWord,
    filterWords,
    buildQuizQuestions,
    computeStats,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CORE;
    return;
  }

  root.HSK5_CORE = CORE;

  // --- Browser UI ---
  const data = root.HSK5_DATA;
  if (!data || !Array.isArray(data.words) || !data.words.length) {
    document.body.textContent = 'Không tải được dữ liệu HSK 5 (data/hsk5-vi.js).';
    return;
  }

  const { meta, words } = data;
  let progress = loadProgress(root.localStorage);

  function applyTheme(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    const metaTheme = document.getElementById('meta-theme-color');
    if (metaTheme) metaTheme.setAttribute('content', next === 'dark' ? '#16171a' : '#0f6e5c');
    saveTheme(root.localStorage, next);
  }
  applyTheme(loadTheme(root.localStorage));

  const state = {
    tab: 'flashcard',
    fcFilterMode: 'group',
    fcScope: 'group:1',
    fcQuery: '',
    fcList: [],
    fcIndex: 0,
    fcFlipped: false,
    qzFilterMode: 'group',
    qzScope: 'all',
    qzSize: 10,
    qzShowPinyin: false,
    qzQuestions: [],
    qzIndex: 0,
    qzCorrect: 0,
    qzAnswered: false,
    qzMissed: [],
    gmFilterMode: 'group',
    gmScope: 'group:1',
    gmMode: 'type',
    gmSpeed: 1,
    gmShowHint: true,
    gmRunning: false,
    gmScore: 0,
    gmKills: 0,
    gmHearts: 3,
    gmActive: [],
    gmPool: [],
    gmPoolIdx: 0,
    gmNextId: 1,
    gmRaf: 0,
    gmLastTs: 0,
    gmSpawnTimer: 0,
    gmRecognition: null,
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    datasetMeta: $('dataset-meta'),
    themeToggle: $('theme-toggle'),
    toast: $('toast'),
    tabBtns: Array.from(document.querySelectorAll('.tab-btn')),
    panels: {
      flashcard: $('panel-flashcard'),
      quiz: $('panel-quiz'),
      game: $('panel-game'),
      progress: $('panel-progress'),
      exam: $('panel-exam'),
    },
    fcModeGroup: $('fc-mode-group'),
    fcModeTopic: $('fc-mode-topic'),
    fcScope: $('fc-scope'),
    fcSearch: $('fc-search'),
    fcSearchClear: $('fc-search-clear'),
    fcCount: $('fc-count'),
    fcWordStatus: $('fc-word-status'),
    fcProgressBar: $('fc-progress-bar'),
    fcStage: $('fc-stage'),
    fcCard: $('fc-card'),
    fcLessonTag: $('fc-lesson-tag'),
    fcSpeakFront: $('fc-speak-front'),
    fcSpeakBack: $('fc-speak-back'),
    fcEmoji: $('fc-emoji'),
    fcHanzi: $('fc-hanzi'),
    fcTrad: $('fc-trad'),
    fcPos: $('fc-pos'),
    fcHanziSm: $('fc-hanzi-sm'),
    fcPinyin: $('fc-pinyin'),
    fcEmojiBack: $('fc-emoji-back'),
    fcVi: $('fc-vi'),
    fcExtra: $('fc-extra'),
    fcEn: $('fc-en'),
    fcImgLink: $('fc-img-link'),
    fcEmpty: $('fc-empty'),
    fcEmptyText: $('fc-empty-text'),
    fcEmptyAction: $('fc-empty-action'),
    fcActions: $('fc-actions'),
    fcPrev: $('fc-prev'),
    fcNext: $('fc-next'),
    fcMarkReview: $('fc-mark-review'),
    fcMarkMastered: $('fc-mark-mastered'),
    fcListCount: $('fc-list-count'),
    fcWordList: $('fc-word-list'),
    qzModeGroup: $('qz-mode-group'),
    qzModeTopic: $('qz-mode-topic'),
    qzScope: $('qz-scope'),
    qzSize: $('qz-size'),
    qzShowPinyin: $('qz-show-pinyin'),
    qzStart: $('qz-start'),
    qzBody: $('qz-body'),
    qzProgress: $('qz-progress'),
    qzScore: $('qz-score'),
    qzProgressBar: $('qz-progress-bar'),
    qzHanzi: $('qz-hanzi'),
    qzPinyin: $('qz-pinyin'),
    qzSpeak: $('qz-speak'),
    qzOptions: $('qz-options'),
    qzFeedback: $('qz-feedback'),
    qzFeedbackTitle: $('qz-feedback-title'),
    qzFeedbackDetail: $('qz-feedback-detail'),
    qzAutoTag: $('qz-auto-tag'),
    qzNext: $('qz-next'),
    qzSummary: $('qz-summary'),
    qzSummaryScore: $('qz-summary-score'),
    qzSummaryPct: $('qz-summary-pct'),
    qzMissedWrap: $('qz-missed-wrap'),
    qzMissedList: $('qz-missed-list'),
    qzRetryMissed: $('qz-retry-missed'),
    qzRestart: $('qz-restart'),
    qzEmpty: $('qz-empty'),
    qzEmptyText: $('qz-empty-text'),
    gmSetup: $('gm-setup'),
    gmFilterGroup: $('gm-filter-group'),
    gmFilterTopic: $('gm-filter-topic'),
    gmScope: $('gm-scope'),
    gmModeType: $('gm-mode-type'),
    gmModeMic: $('gm-mode-mic'),
    gmShowHint: $('gm-show-hint'),
    gmStart: $('gm-start'),
    gmMicNote: $('gm-mic-note'),
    gmPlay: $('gm-play'),
    gmHearts: $('gm-hearts'),
    gmScorePill: $('gm-score-pill'),
    gmKillsPill: $('gm-kills-pill'),
    gmHintLive: $('gm-hint-live'),
    gmStop: $('gm-stop'),
    gmArena: $('gm-arena'),
    gmWordsLayer: $('gm-words-layer'),
    gmTypeBar: $('gm-type-bar'),
    gmInput: $('gm-input'),
    gmMicBar: $('gm-mic-bar'),
    gmMicStatus: $('gm-mic-status'),
    gmMicHeard: $('gm-mic-heard'),
    gmOver: $('gm-over'),
    gmFinalScore: $('gm-final-score'),
    gmFinalKills: $('gm-final-kills'),
    gmRetry: $('gm-retry'),
    gmBackSetup: $('gm-back-setup'),
    pgMastered: $('pg-mastered'),
    pgReview: $('pg-review'),
    pgUnseen: $('pg-unseen'),
    pgPercent: $('pg-percent'),
    pgLegend: $('pg-legend'),
    pgBarMastered: $('pg-bar-mastered'),
    pgBarReview: $('pg-bar-review'),
    pgOpenReview: $('pg-open-review'),
    pgTopics: $('pg-topics'),
    pgGroups: $('pg-groups'),
    pgReset: $('pg-reset'),
    pgResetConfirm: $('pg-reset-confirm'),
    pgResetYes: $('pg-reset-yes'),
    pgResetNo: $('pg-reset-no'),
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 4500);
  }

  // --- Speech (Web Speech API) ---
  function pickChineseVoice() {
    const voices = root.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'zh-cn') ||
      voices.find((v) => v.lang && /^zh[-_]hans/i.test(v.lang)) ||
      voices.find((v) => v.lang && /^zh/i.test(v.lang)) ||
      null
    );
  }

  function speakChinese(text) {
    if (!('speechSynthesis' in root) || typeof root.SpeechSynthesisUtterance !== 'function') {
      showToast('Trình duyệt không hỗ trợ phát âm (Web Speech API).');
      return;
    }
    const synth = root.speechSynthesis;
    synth.cancel();
    const voice = pickChineseVoice();
    const utter = new root.SpeechSynthesisUtterance(text);
    utter.lang = voice ? voice.lang : 'zh-CN';
    utter.rate = 0.9;
    if (voice) utter.voice = voice;
    utter.onerror = (ev) => {
      if (ev.error === 'canceled' || ev.error === 'interrupted') return;
      showToast('Không phát được âm thanh. Hãy kiểm tra gói giọng tiếng Trung (zh-CN) trên máy.');
    };
    if (!voice && synth.getVoices().length > 0) {
      showToast('Máy chưa có giọng zh-CN, trình duyệt sẽ thử dùng giọng mặc định.');
    }
    synth.speak(utter);
  }

  if ('speechSynthesis' in root && typeof root.speechSynthesis.addEventListener === 'function') {
    root.speechSynthesis.addEventListener('voiceschanged', () => {
      // Warm up voice list on Chromium/Windows.
      root.speechSynthesis.getVoices();
    });
  }

  // --- Scope selects ---
  function populateScopeSelects() {
    const stats = computeStats(words, progress, meta.groupCount, meta.topics || []);
    const fill = (selectEl, filterMode, currentVal, allFirst) => {
      selectEl.textContent = '';
      const addOpt = (value, label) => {
        const opt = document.createElement('option');
        opt.value = value;
        opt.textContent = label;
        selectEl.appendChild(opt);
      };
      if (allFirst) {
        addOpt('all', `Toàn bộ (${meta.total.toLocaleString('vi-VN')} từ)`);
        addOpt('review', `Cần ôn lại (${stats.review} từ)`);
      }
      if (filterMode === 'topic') {
        for (const t of stats.topics) {
          addOpt(`topic:${t.topic}`, `${t.topic} (${t.mastered}/${t.total})`);
        }
      } else {
        for (const g of stats.groups) {
          addOpt(`group:${g.group}`, `Bài ${g.group} (${g.mastered}/${g.total} đã thuộc)`);
        }
      }
      if (!allFirst) {
        addOpt('review', `Cần ôn lại (${stats.review} từ)`);
        addOpt('all', `Tất cả (${meta.total.toLocaleString('vi-VN')} từ)`);
      }
      selectEl.value = currentVal;
      if (!selectEl.value && selectEl.options.length) {
        selectEl.selectedIndex = 0;
      }
      return selectEl.value;
    };

    state.fcScope = fill(els.fcScope, state.fcFilterMode, state.fcScope, false);
    state.qzScope = fill(els.qzScope, state.qzFilterMode, state.qzScope, true);
    if (els.gmScope) state.gmScope = fill(els.gmScope, state.gmFilterMode, state.gmScope, false);

    els.fcModeGroup.classList.toggle('is-active', state.fcFilterMode === 'group');
    els.fcModeTopic.classList.toggle('is-active', state.fcFilterMode === 'topic');
    els.qzModeGroup.classList.toggle('is-active', state.qzFilterMode === 'group');
    els.qzModeTopic.classList.toggle('is-active', state.qzFilterMode === 'topic');
    els.gmFilterGroup.classList.toggle('is-active', state.gmFilterMode === 'group');
    els.gmFilterTopic.classList.toggle('is-active', state.gmFilterMode === 'topic');
  }

  function setStatusPill(el, status) {
    if (status === 'mastered') {
      el.textContent = 'Đã thuộc';
      el.className = 'pill pill-mastered';
      el.hidden = false;
    } else if (status === 'review') {
      el.textContent = 'Cần ôn lại';
      el.className = 'pill pill-review';
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  }

  function setWordStatus(wordId, status) {
    progress[wordId] = status;
    if (!saveProgress(root.localStorage, progress)) {
      showToast('Không lưu được vào LocalStorage (trình duyệt có thể đang chặn lưu trữ).');
    }
  }

  // --- Navigation ---
  function switchTab(tabName) {
    if (state.tab === 'game' && tabName !== 'game' && state.gmRunning) {
      stopGame(false);
    }
    state.tab = tabName;
    for (const btn of els.tabBtns) {
      const active = btn.dataset.tab === tabName;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    }
    for (const [name, panel] of Object.entries(els.panels)) {
      panel.hidden = name !== tabName;
      panel.classList.toggle('is-active', name === tabName);
    }
    if (tabName === 'flashcard') renderFlashcard();
    if (tabName === 'progress') renderProgress();
    if (tabName === 'quiz') {
      populateScopeSelects();
      if (!state.qzQuestions.length && els.qzSummary.hidden) startQuiz();
    }
    if (tabName === 'game') {
      populateScopeSelects();
    }
  }

  // --- Tab 1: Flashcard ---
  function setFlipped(flipped) {
    state.fcFlipped = flipped;
    els.fcCard.classList.toggle('is-flipped', flipped);
    els.fcCard.setAttribute('aria-pressed', String(flipped));
  }

  function renderWordList() {
    els.fcListCount.textContent = String(state.fcList.length);
    els.fcWordList.textContent = '';
    const frag = document.createDocumentFragment();
    state.fcList.forEach((w, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'word-item' + (idx === state.fcIndex ? ' is-current' : '');
      btn.addEventListener('click', () => {
        state.fcIndex = idx;
        setFlipped(false);
        renderFlashcardCard();
        renderWordList();
        if (root.matchMedia && root.matchMedia('(max-width: 768px)').matches) {
          els.fcCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      });

      const zh = document.createElement('span');
      zh.className = 'word-item-zh';
      zh.textContent = w.simplified;

      const mid = document.createElement('span');
      mid.className = 'word-item-mid';
      const pin = document.createElement('span');
      pin.className = 'word-item-pin';
      pin.textContent = w.pinyin;
      const vi = document.createElement('span');
      vi.className = 'word-item-vi';
      vi.style.display = 'block';
      vi.textContent = w.vi;
      mid.append(pin, vi);

      const badge = document.createElement('span');
      const st = progress[w.id];
      if (st === 'mastered') {
        badge.className = 'pill pill-mastered';
        badge.textContent = 'Đã thuộc';
      } else if (st === 'review') {
        badge.className = 'pill pill-review';
        badge.textContent = 'Ôn lại';
      } else {
        badge.className = 'pill pill-neutral';
        badge.textContent = 'Mới';
      }

      btn.append(zh, mid, badge);
      li.appendChild(btn);
      frag.appendChild(li);
    });
    els.fcWordList.appendChild(frag);
  }

  function renderFlashcardCard() {
    const list = state.fcList;
    if (!list.length) {
      els.fcStage.hidden = true;
      els.fcActions.hidden = true;
      els.fcWordStatus.hidden = true;
      els.fcProgressBar.style.width = '0%';
      els.fcEmpty.hidden = false;
      if (state.fcQuery.trim()) {
        els.fcCount.textContent = '0 kết quả';
        els.fcEmptyText.textContent = `Không tìm thấy từ nào khớp với "${state.fcQuery.trim()}".`;
        els.fcEmptyAction.textContent = 'Xóa tìm kiếm';
      } else if (state.fcScope === 'review') {
        els.fcCount.textContent = '0 từ cần ôn lại';
        els.fcEmptyText.textContent = 'Hiện chưa có từ nào được đánh dấu "Chưa nhớ".';
        els.fcEmptyAction.textContent = 'Học Bài 1';
      } else {
        els.fcCount.textContent = '0 từ';
        els.fcEmptyText.textContent = 'Không có từ vựng trong nhóm này.';
        els.fcEmptyAction.textContent = 'Về Bài 1';
      }
      return;
    }

    if (state.fcIndex >= list.length) state.fcIndex = list.length - 1;
    if (state.fcIndex < 0) state.fcIndex = 0;

    const w = list[state.fcIndex];
    els.fcStage.hidden = false;
    els.fcActions.hidden = false;
    els.fcEmpty.hidden = true;

    const searching = Boolean(state.fcQuery.trim());
    els.fcCount.textContent = searching
      ? `Tìm trong ${meta.total.toLocaleString('vi-VN')} từ · ${state.fcIndex + 1} / ${list.length}`
      : `Thẻ ${state.fcIndex + 1} / ${list.length}`;
    els.fcProgressBar.style.width = `${((state.fcIndex + 1) / list.length) * 100}%`;
    setStatusPill(els.fcWordStatus, progress[w.id]);

    els.fcLessonTag.textContent = `Bài ${w.group}`;
    const emoji = getWordEmoji(w.simplified);
    els.fcEmoji.textContent = emoji;
    els.fcEmoji.hidden = !emoji;
    els.fcHanzi.textContent = w.simplified;
    if (w.traditional && w.traditional !== w.simplified) {
      els.fcTrad.textContent = `Phồn thể: ${w.traditional}`;
      els.fcTrad.hidden = false;
    } else {
      els.fcTrad.hidden = true;
    }

    const posText = formatPos(w.pos);
    const metaParts = [posText, `Bài ${w.group}`, w.topic].filter(Boolean);
    els.fcPos.textContent = metaParts.join(' · ');
    els.fcHanziSm.textContent = w.simplified;
    els.fcPinyin.textContent = w.pinyin;
    els.fcEmojiBack.textContent = emoji;
    els.fcEmojiBack.hidden = !emoji;
    els.fcVi.textContent = w.vi;
    els.fcImgLink.href = buildImageSearchUrl(w);

    const extras = [];
    if (Array.isArray(w.classifiers) && w.classifiers.length) {
      extras.push(`Lượng từ: ${w.classifiers.join(', ')}`);
    }
    if (Array.isArray(w.alt) && w.alt.length) {
      extras.push(`Cách đọc khác: ${w.alt.map((a) => `${a.pinyin} (${shortMeaning(a.vi, 48)})`).join(' · ')}`);
    }
    if (extras.length) {
      els.fcExtra.textContent = extras.join('  |  ');
      els.fcExtra.hidden = false;
    } else {
      els.fcExtra.hidden = true;
    }

    if (w.en) {
      els.fcEn.textContent = `EN: ${w.en}`;
      els.fcEn.hidden = false;
    } else {
      els.fcEn.hidden = true;
    }

    els.fcPrev.disabled = state.fcIndex === 0;
    els.fcNext.disabled = state.fcIndex === list.length - 1;
  }

  function renderFlashcard(resetIndex = false) {
    populateScopeSelects();
    state.fcList = filterWords(words, state.fcScope, progress, state.fcQuery);
    if (resetIndex) state.fcIndex = 0;
    if (state.fcIndex >= state.fcList.length) state.fcIndex = 0;
    setFlipped(false);
    renderFlashcardCard();
    renderWordList();
  }

  function moveFlashcard(delta) {
    if (!state.fcList.length) return;
    const next = state.fcIndex + delta;
    if (next < 0 || next >= state.fcList.length) return;
    state.fcIndex = next;
    setFlipped(false);
    renderFlashcardCard();
    renderWordList();
  }

  function rateCurrentWord(status) {
    const w = state.fcList[state.fcIndex];
    if (!w) return;
    const wasReviewFilter = state.fcScope === 'review' && !state.fcQuery.trim();
    setWordStatus(w.id, status);
    populateScopeSelects();

    if (wasReviewFilter && status === 'mastered') {
      state.fcList = filterWords(words, state.fcScope, progress, state.fcQuery);
      if (state.fcIndex >= state.fcList.length) state.fcIndex = Math.max(0, state.fcList.length - 1);
      setFlipped(false);
      renderFlashcardCard();
      renderWordList();
      return;
    }

    if (state.fcIndex < state.fcList.length - 1) {
      state.fcIndex++;
      setFlipped(false);
    }
    renderFlashcardCard();
    renderWordList();
  }

  // --- Tab 2: Quiz ---
  function startQuiz(customPool) {
    const pool = Array.isArray(customPool)
      ? customPool
      : filterWords(words, state.qzScope, progress, '');
    const size = Array.isArray(customPool) ? customPool.length : state.qzSize;
    const questions = buildQuizQuestions(words, pool, size);

    els.qzSummary.hidden = true;
    if (!questions.length) {
      els.qzBody.hidden = true;
      els.qzEmpty.hidden = false;
      els.qzEmptyText.textContent = state.qzScope === 'review'
        ? 'Chưa có từ nào trong danh sách "Cần ôn lại" để tạo bài trắc nghiệm.'
        : 'Không đủ dữ liệu để tạo bài trắc nghiệm.';
      return;
    }

    state.qzQuestions = questions;
    state.qzIndex = 0;
    state.qzCorrect = 0;
    state.qzAnswered = false;
    state.qzMissed = [];
    els.qzEmpty.hidden = true;
    els.qzBody.hidden = false;
    renderQuizQuestion();
  }

  function renderQuizQuestion() {
    const q = state.qzQuestions[state.qzIndex];
    if (!q) return;
    state.qzAnswered = false;

    const total = state.qzQuestions.length;
    els.qzProgress.textContent = `Câu ${state.qzIndex + 1} / ${total}`;
    els.qzScore.textContent = `Đúng: ${state.qzCorrect}`;
    els.qzProgressBar.style.width = `${(state.qzIndex / total) * 100}%`;
    els.qzHanzi.textContent = q.word.simplified;
    els.qzPinyin.textContent = q.word.pinyin;
    els.qzPinyin.hidden = !state.qzShowPinyin;
    els.qzFeedback.hidden = true;
    els.qzNext.textContent = state.qzIndex === total - 1 ? 'Xem kết quả' : 'Câu tiếp theo →';

    els.qzOptions.textContent = '';
    q.options.forEach((opt, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-btn';
      btn.dataset.idx = String(idx);
      const key = document.createElement('span');
      key.className = 'option-key';
      key.textContent = String.fromCharCode(65 + idx);
      const txt = document.createElement('span');
      txt.textContent = opt.label;
      btn.append(key, txt);
      btn.addEventListener('click', () => answerQuiz(idx));
      els.qzOptions.appendChild(btn);
    });
  }

  function answerQuiz(optionIndex) {
    if (state.qzAnswered) return;
    const q = state.qzQuestions[state.qzIndex];
    if (!q || !q.options[optionIndex]) return;
    state.qzAnswered = true;

    const chosen = q.options[optionIndex];
    const isCorrect = Boolean(chosen.isCorrect);
    if (isCorrect) {
      state.qzCorrect++;
      setWordStatus(q.word.id, 'mastered');
    } else {
      state.qzMissed.push(q.word);
      setWordStatus(q.word.id, 'review');
    }
    populateScopeSelects();

    Array.from(els.qzOptions.children).forEach((btn, idx) => {
      btn.disabled = true;
      if (q.options[idx].isCorrect) btn.classList.add('is-correct');
      else if (idx === optionIndex) btn.classList.add('is-wrong');
    });

    els.qzPinyin.hidden = false;
    els.qzScore.textContent = `Đúng: ${state.qzCorrect}`;
    els.qzProgressBar.style.width = `${((state.qzIndex + 1) / state.qzQuestions.length) * 100}%`;
    els.qzFeedbackTitle.textContent = isCorrect ? 'Chính xác!' : 'Chưa đúng rồi';
    els.qzFeedbackTitle.className = `feedback-title ${isCorrect ? 'is-correct' : 'is-wrong'}`;
    els.qzFeedbackDetail.textContent = `${q.word.simplified} (${q.word.pinyin}): ${q.word.vi}`;
    els.qzAutoTag.textContent = isCorrect ? 'Đã ghi nhận: Đã thuộc' : 'Đã thêm vào: Cần ôn lại';
    els.qzFeedback.hidden = false;
  }

  function nextQuizStep() {
    if (!state.qzAnswered) return;
    if (state.qzIndex < state.qzQuestions.length - 1) {
      state.qzIndex++;
      renderQuizQuestion();
      return;
    }
    els.qzBody.hidden = true;
    els.qzSummary.hidden = false;
    const total = state.qzQuestions.length;
    const pct = Math.round((state.qzCorrect / total) * 100);
    els.qzSummaryScore.textContent = `${state.qzCorrect} / ${total}`;
    els.qzSummaryPct.textContent = `Độ chính xác ${pct}%`;

    if (state.qzMissed.length) {
      els.qzMissedWrap.hidden = false;
      els.qzRetryMissed.hidden = false;
      els.qzMissedList.textContent = '';
      for (const w of state.qzMissed) {
        const li = document.createElement('li');
        const row = document.createElement('div');
        row.className = 'word-item';
        row.style.cursor = 'default';
        const zh = document.createElement('span');
        zh.className = 'word-item-zh';
        zh.textContent = w.simplified;
        const mid = document.createElement('span');
        mid.className = 'word-item-mid';
        const pin = document.createElement('span');
        pin.className = 'word-item-pin';
        pin.textContent = w.pinyin;
        const vi = document.createElement('span');
        vi.className = 'word-item-vi';
        vi.style.display = 'block';
        vi.textContent = w.vi;
        mid.append(pin, vi);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'speak-btn';
        btn.textContent = 'Nghe';
        btn.addEventListener('click', () => speakChinese(w.simplified));
        row.append(zh, mid, btn);
        li.appendChild(row);
        els.qzMissedList.appendChild(li);
      }
    } else {
      els.qzMissedWrap.hidden = true;
      els.qzRetryMissed.hidden = true;
    }
  }

  // --- Tab 4: Progress ---
  function renderProgressTile(title, item, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'group-tile' + (item.mastered === item.total && item.total > 0 ? ' is-done' : '');
    btn.addEventListener('click', onClick);

    const top = document.createElement('div');
    top.className = 'group-tile-top';
    const label = document.createElement('span');
    label.textContent = title;
    const num = document.createElement('span');
    num.className = 'group-tile-num';
    num.textContent = `${item.mastered}/${item.total}`;
    top.append(label, num);

    const track = document.createElement('div');
    track.className = 'progress-track';
    const fm = document.createElement('div');
    fm.className = 'progress-fill';
    fm.style.width = `${item.total ? (item.mastered / item.total) * 100 : 0}%`;
    const fr = document.createElement('div');
    fr.className = 'progress-fill is-review';
    fr.style.width = `${item.total ? (item.review / item.total) * 100 : 0}%`;
    track.append(fm, fr);

    btn.append(top, track);
    return btn;
  }

  function renderProgress() {
    const stats = computeStats(words, progress, meta.groupCount, meta.topics || []);
    els.pgMastered.textContent = stats.mastered.toLocaleString('vi-VN');
    els.pgReview.textContent = stats.review.toLocaleString('vi-VN');
    els.pgUnseen.textContent = stats.unseen.toLocaleString('vi-VN');
    els.pgPercent.textContent = `${stats.percent}%`;
    els.pgLegend.textContent = `${stats.mastered.toLocaleString('vi-VN')} đã thuộc · ${stats.review.toLocaleString('vi-VN')} ôn lại · ${stats.unseen.toLocaleString('vi-VN')} chưa học`;
    els.pgBarMastered.style.width = `${stats.total ? (stats.mastered / stats.total) * 100 : 0}%`;
    els.pgBarReview.style.width = `${stats.total ? (stats.review / stats.total) * 100 : 0}%`;
    els.pgOpenReview.hidden = stats.review === 0;
    els.pgResetConfirm.hidden = true;

    els.pgTopics.textContent = '';
    const topicFrag = document.createDocumentFragment();
    for (const t of stats.topics) {
      topicFrag.appendChild(renderProgressTile(t.topic, t, () => {
        state.fcFilterMode = 'topic';
        state.fcScope = `topic:${t.topic}`;
        state.fcQuery = '';
        els.fcSearch.value = '';
        els.fcSearchClear.hidden = true;
        state.fcIndex = 0;
        switchTab('flashcard');
      }));
    }
    els.pgTopics.appendChild(topicFrag);

    els.pgGroups.textContent = '';
    const frag = document.createDocumentFragment();
    for (const g of stats.groups) {
      frag.appendChild(renderProgressTile(`Bài ${g.group}`, g, () => {
        state.fcFilterMode = 'group';
        state.fcScope = `group:${g.group}`;
        state.fcQuery = '';
        els.fcSearch.value = '';
        els.fcSearchClear.hidden = true;
        state.fcIndex = 0;
        switchTab('flashcard');
      }));
    }
    els.pgGroups.appendChild(frag);
  }

  // --- Tab 3: Game (Falling Words) ---
  function getSpeechRecCtor() {
    return root.SpeechRecognition || root.webkitSpeechRecognition || null;
  }

  function renderGameHud() {
    els.gmHearts.textContent = '❤️'.repeat(Math.max(0, state.gmHearts)) + '🖤'.repeat(Math.max(0, 3 - state.gmHearts));
    els.gmScorePill.textContent = `Điểm: ${state.gmScore}`;
    els.gmKillsPill.textContent = `Đã tiêu diệt: ${state.gmKills}`;
  }

  function createFallingEl(word) {
    const el = document.createElement('div');
    el.className = 'falling-word';
    const zh = document.createElement('div');
    zh.className = 'falling-word-zh';
    zh.textContent = word.simplified;
    el.appendChild(zh);

    if (state.gmShowHint) {
      const pin = document.createElement('div');
      pin.className = 'falling-word-hint';
      pin.textContent = word.pinyin;
      const vi = document.createElement('div');
      vi.className = 'falling-word-vi';
      vi.textContent = shortMeaning(word.vi, 36);
      el.append(pin, vi);
    }
    return el;
  }

  function refreshFallingHints() {
    for (const item of state.gmActive) {
      const fresh = createFallingEl(item.word);
      fresh.style.left = `${item.x}%`;
      fresh.style.top = `${item.y}px`;
      item.el.replaceWith(fresh);
      item.el = fresh;
    }
  }

  function spawnFallingWord() {
    if (!state.gmPool.length) return;
    if (state.gmPoolIdx >= state.gmPool.length) {
      state.gmPool = shuffle(state.gmPool);
      state.gmPoolIdx = 0;
    }
    const word = state.gmPool[state.gmPoolIdx++];
    const x = 14 + Math.random() * 72;
    const el = createFallingEl(word);
    el.style.left = `${x}%`;
    el.style.top = '-20px';
    els.gmWordsLayer.appendChild(el);
    state.gmActive.push({ id: state.gmNextId++, word, x, y: -20, el });
  }

  function destroyFallingItem(item) {
    item.el.remove();
    state.gmActive = state.gmActive.filter((a) => a.id !== item.id);
    state.gmKills++;
    state.gmScore += Math.round(10 * state.gmSpeed);
    renderGameHud();
  }

  function stopMicRecognition() {
    if (state.gmRecognition) {
      try { state.gmRecognition.onend = null; state.gmRecognition.stop(); } catch {}
      state.gmRecognition = null;
    }
  }

  function startMicRecognition() {
    const Ctor = getSpeechRecCtor();
    if (!Ctor) return;
    stopMicRecognition();
    const rec = new Ctor();
    rec.lang = 'zh-CN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (ev) => {
      let transcript = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        transcript += ev.results[i][0].transcript;
      }
      els.gmMicHeard.textContent = transcript ? `Nghe được: "${transcript}"` : 'Đang lắng nghe...';
      const hit = matchFallingWord(state.gmActive, transcript, 'mic');
      if (hit) destroyFallingItem(hit);
    };
    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        els.gmMicStatus.textContent = 'Không có quyền Micro';
        showToast('Hãy cấp quyền Micro để chơi chế độ Phát âm.');
      }
    };
    rec.onend = () => {
      if (state.gmRunning && state.gmMode === 'mic') {
        try { rec.start(); } catch {}
      }
    };
    state.gmRecognition = rec;
    try {
      rec.start();
      els.gmMicStatus.textContent = 'Đang lắng nghe (zh-CN)...';
    } catch {
      els.gmMicStatus.textContent = 'Không khởi động được Micro';
    }
  }

  function stopGame(showOver) {
    state.gmRunning = false;
    cancelAnimationFrame(state.gmRaf);
    stopMicRecognition();
    els.gmWordsLayer.textContent = '';
    state.gmActive = [];
    els.gmPlay.hidden = true;
    if (showOver) {
      els.gmFinalScore.textContent = `${state.gmScore} điểm`;
      els.gmFinalKills.textContent = `Đã tiêu diệt ${state.gmKills} từ`;
      els.gmOver.hidden = false;
    } else {
      els.gmSetup.hidden = false;
      els.gmOver.hidden = true;
    }
  }

  function gameLoop(ts) {
    if (!state.gmRunning) return;
    if (!state.gmLastTs) state.gmLastTs = ts;
    const dt = Math.min(0.08, (ts - state.gmLastTs) / 1000);
    state.gmLastTs = ts;

    const arenaHeight = els.gmArena.clientHeight || 380;
    const dangerY = arenaHeight - 36;
    const fallPxPerSec = 42 * state.gmSpeed;
    const spawnInterval = Math.max(1.2, 2.7 / state.gmSpeed);

    state.gmSpawnTimer += dt;
    if (state.gmSpawnTimer >= spawnInterval && state.gmActive.length < 6) {
      state.gmSpawnTimer = 0;
      spawnFallingWord();
    }

    for (let i = state.gmActive.length - 1; i >= 0; i--) {
      const item = state.gmActive[i];
      item.y += fallPxPerSec * dt;
      item.el.style.top = `${item.y}px`;
      if (item.y + (item.el.offsetHeight || 44) >= dangerY) {
        item.el.remove();
        state.gmActive.splice(i, 1);
        state.gmHearts--;
        renderGameHud();
        if (state.gmHearts <= 0) {
          stopGame(true);
          return;
        }
      }
    }
    state.gmRaf = requestAnimationFrame(gameLoop);
  }

  function startGame() {
    const pool = filterWords(words, state.gmScope, progress, '');
    if (!pool.length) {
      showToast('Nhóm từ này đang trống (ví dụ chưa có từ cần ôn lại).');
      return;
    }
    if (state.gmMode === 'mic' && !getSpeechRecCtor()) {
      els.gmMicNote.textContent = 'Trình duyệt này chưa hỗ trợ SpeechRecognition. Vui lòng dùng Chrome hoặc Edge trên máy tính để chơi chế độ Micro.';
      els.gmMicNote.hidden = false;
      return;
    }
    els.gmMicNote.hidden = true;
    state.gmPool = shuffle(pool);
    state.gmPoolIdx = 0;
    state.gmActive = [];
    state.gmScore = 0;
    state.gmKills = 0;
    state.gmHearts = 3;
    state.gmLastTs = 0;
    state.gmSpawnTimer = 1.8;
    state.gmRunning = true;

    els.gmWordsLayer.textContent = '';
    els.gmSetup.hidden = true;
    els.gmOver.hidden = true;
    els.gmPlay.hidden = false;
    els.gmHintLive.checked = state.gmShowHint;
    els.gmTypeBar.hidden = state.gmMode !== 'type';
    els.gmMicBar.hidden = state.gmMode !== 'mic';
    renderGameHud();

    if (state.gmMode === 'type') {
      els.gmInput.value = '';
      els.gmInput.focus();
    } else {
      els.gmMicHeard.textContent = 'Hãy đọc to từ tiếng Trung đang rơi';
      startMicRecognition();
    }
    state.gmRaf = requestAnimationFrame(gameLoop);
  }

  // --- Wire events ---
  els.datasetMeta.textContent = `${meta.total.toLocaleString('vi-VN')} từ mới · ${meta.groupCount} bài`;

  els.themeToggle.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme');
    applyTheme(curr === 'dark' ? 'light' : 'dark');
  });

  els.tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  [els.fcModeGroup, els.fcModeTopic].forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.fcMode;
      if (state.fcFilterMode === nextMode) return;
      state.fcFilterMode = nextMode;
      state.fcScope = nextMode === 'topic' && meta.topics?.length ? `topic:${meta.topics[0]}` : 'group:1';
      state.fcQuery = '';
      els.fcSearch.value = '';
      els.fcSearchClear.hidden = true;
      renderFlashcard(true);
    });
  });

  els.fcScope.addEventListener('change', () => {
    state.fcScope = els.fcScope.value;
    state.fcQuery = '';
    els.fcSearch.value = '';
    els.fcSearchClear.hidden = true;
    renderFlashcard(true);
  });

  let searchTimer = null;
  els.fcSearch.addEventListener('input', () => {
    state.fcQuery = els.fcSearch.value;
    els.fcSearchClear.hidden = !state.fcQuery;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => renderFlashcard(true), 120);
  });

  els.fcSearchClear.addEventListener('click', () => {
    state.fcQuery = '';
    els.fcSearch.value = '';
    els.fcSearchClear.hidden = true;
    renderFlashcard(true);
    els.fcSearch.focus();
  });

  els.fcCard.addEventListener('click', (ev) => {
    if (ev.target.closest('.speak-btn') || ev.target.closest('.img-search-btn')) return;
    if (!state.fcList.length) return;
    setFlipped(!state.fcFlipped);
  });

  const speakCurrentFlashcard = (ev) => {
    ev.stopPropagation();
    const w = state.fcList[state.fcIndex];
    if (w) speakChinese(w.simplified);
  };
  els.fcSpeakFront.addEventListener('click', speakCurrentFlashcard);
  els.fcSpeakBack.addEventListener('click', speakCurrentFlashcard);

  els.fcPrev.addEventListener('click', () => moveFlashcard(-1));
  els.fcNext.addEventListener('click', () => moveFlashcard(1));
  els.fcMarkReview.addEventListener('click', () => rateCurrentWord('review'));
  els.fcMarkMastered.addEventListener('click', () => rateCurrentWord('mastered'));

  els.fcEmptyAction.addEventListener('click', () => {
    state.fcQuery = '';
    els.fcSearch.value = '';
    els.fcSearchClear.hidden = true;
    state.fcScope = 'group:1';
    renderFlashcard(true);
  });

  [els.qzModeGroup, els.qzModeTopic].forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.qzMode;
      if (state.qzFilterMode === nextMode) return;
      state.qzFilterMode = nextMode;
      state.qzScope = nextMode === 'topic' && meta.topics?.length ? `topic:${meta.topics[0]}` : 'all';
      populateScopeSelects();
    });
  });

  els.qzScope.addEventListener('change', () => {
    state.qzScope = els.qzScope.value;
  });
  els.qzSize.addEventListener('change', () => {
    state.qzSize = Number(els.qzSize.value) || 10;
  });
  els.qzShowPinyin.addEventListener('change', () => {
    state.qzShowPinyin = els.qzShowPinyin.checked;
    if (!state.qzAnswered) els.qzPinyin.hidden = !state.qzShowPinyin;
  });
  els.qzStart.addEventListener('click', () => startQuiz());
  els.qzRestart.addEventListener('click', () => startQuiz());
  els.qzRetryMissed.addEventListener('click', () => startQuiz(state.qzMissed.slice()));
  els.qzNext.addEventListener('click', nextQuizStep);
  els.qzSpeak.addEventListener('click', () => {
    const q = state.qzQuestions[state.qzIndex];
    if (q) speakChinese(q.word.simplified);
  });

  els.pgOpenReview.addEventListener('click', () => {
    state.fcScope = 'review';
    state.fcQuery = '';
    els.fcSearch.value = '';
    els.fcSearchClear.hidden = true;
    state.fcIndex = 0;
    switchTab('flashcard');
  });

  els.pgReset.addEventListener('click', () => {
    els.pgResetConfirm.hidden = false;
  });
  els.pgResetNo.addEventListener('click', () => {
    els.pgResetConfirm.hidden = true;
  });
  els.pgResetYes.addEventListener('click', () => {
    progress = {};
    saveProgress(root.localStorage, progress);
    populateScopeSelects();
    renderProgress();
    showToast('Đã đặt lại toàn bộ tiến độ học.');
  });

  // Game events
  [els.gmFilterGroup, els.gmFilterTopic].forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.gmFilter;
      if (state.gmFilterMode === nextMode) return;
      state.gmFilterMode = nextMode;
      state.gmScope = nextMode === 'topic' && meta.topics?.length ? `topic:${meta.topics[0]}` : 'group:1';
      populateScopeSelects();
    });
  });

  els.gmScope.addEventListener('change', () => {
    state.gmScope = els.gmScope.value;
  });
  [els.gmModeType, els.gmModeMic].forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gmMode = btn.dataset.mode;
      els.gmModeType.classList.toggle('is-active', state.gmMode === 'type');
      els.gmModeMic.classList.toggle('is-active', state.gmMode === 'mic');
      if (state.gmMode === 'mic' && !getSpeechRecCtor()) {
        els.gmMicNote.textContent = 'Trình duyệt hiện tại chưa hỗ trợ SpeechRecognition. Vui lòng dùng Chrome hoặc Edge để chơi bằng Micro.';
        els.gmMicNote.hidden = false;
      } else {
        els.gmMicNote.hidden = true;
      }
    });
  });
  document.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gmSpeed = Number(btn.dataset.speed) || 1;
      document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });
  els.gmShowHint.addEventListener('change', () => {
    state.gmShowHint = els.gmShowHint.checked;
  });
  els.gmHintLive.addEventListener('change', () => {
    state.gmShowHint = els.gmHintLive.checked;
    els.gmShowHint.checked = state.gmShowHint;
    refreshFallingHints();
  });
  els.gmStart.addEventListener('click', startGame);
  els.gmRetry.addEventListener('click', startGame);
  els.gmStop.addEventListener('click', () => stopGame(false));
  els.gmBackSetup.addEventListener('click', () => stopGame(false));
  els.gmInput.addEventListener('input', () => {
    if (!state.gmRunning || state.gmMode !== 'type') return;
    const hit = matchFallingWord(state.gmActive, els.gmInput.value, 'type');
    if (hit) {
      destroyFallingItem(hit);
      els.gmInput.value = '';
    }
  });
  els.gmInput.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && state.gmRunning && state.gmMode === 'type') {
      const hit = matchFallingWord(state.gmActive, els.gmInput.value, 'type');
      if (hit) destroyFallingItem(hit);
      els.gmInput.value = '';
    }
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (ev) => {
    const tag = ev.target && ev.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (state.tab === 'flashcard' && state.fcList.length) {
      if (ev.code === 'Space' || (ev.key === 'Enter' && ev.target === els.fcCard)) {
        ev.preventDefault();
        setFlipped(!state.fcFlipped);
      } else if (ev.key === 'ArrowLeft') {
        moveFlashcard(-1);
      } else if (ev.key === 'ArrowRight') {
        moveFlashcard(1);
      } else if (ev.key === '1') {
        rateCurrentWord('review');
      } else if (ev.key === '2') {
        rateCurrentWord('mastered');
      }
    } else if (state.tab === 'quiz' && !els.qzBody.hidden) {
      if (!state.qzAnswered && ['1', '2', '3', '4'].includes(ev.key)) {
        answerQuiz(Number(ev.key) - 1);
      } else if (state.qzAnswered && ev.key === 'Enter') {
        ev.preventDefault();
        nextQuizStep();
      }
    }
  });

  // Keyboard-open layout helper for mobile virtual keyboards
  const isTextField = (el) =>
    el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && ['text', 'search'].includes(el.type)));
  document.addEventListener('focusin', (ev) => {
    if (isTextField(ev.target)) document.body.classList.add('kb-open');
  });
  document.addEventListener('focusout', () => {
    setTimeout(() => {
      if (!isTextField(document.activeElement)) {
        document.body.classList.remove('kb-open');
      }
    }, 60);
  });

  // Initial render
  renderFlashcard(true);

  // Attach manifest & register Service Worker only on http(s)/localhost (avoids file:// CORS error)
  const isWebOrigin =
    root.location.protocol === 'https:' ||
    root.location.hostname === 'localhost' ||
    root.location.hostname === '127.0.0.1';
  if (isWebOrigin) {
    const manifestLink = document.createElement('link');
    manifestLink.rel = 'manifest';
    manifestLink.href = 'manifest.json';
    document.head.appendChild(manifestLink);

    if ('serviceWorker' in navigator) {
      root.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
