/**
 * Jahongir Destination B1 & B2 Interactive Vocabulary Test Platform
 * - Full unit-by-unit tests (28 units: 14 B1 + 14 B2)
 * - 5 modular tests (Topic, Phrasal, Phrases/Collocations, Word Formation, Word Patterns)
 * - 7 thematic cross-book cluster tests
 * - Custom multi-unit/multi-module test builder + Personal Mistake Bank
 * - Configurable 20–50 questions per test with fresh crypto-shuffled order & A/B/C/D options
 * - LocalStorage persistence across sessions & tabs + JSON export/import backup
 */

const DATA_URL = '/jahongir/vocab-data.json';
const STORAGE_KEY = 'jahongir_vocab_progress_v1';
const THEME_KEY = 'jahongir_color_scheme';
const LETTERS = ['A', 'B', 'C', 'D'];
const MIN_COUNT = 20;
const MAX_COUNT = 50;
const MASTERY_THRESHOLD = 80;

const FORMAT_LABELS = {
  mixed: 'Aralash',
  'en-uz': 'EN → UZ',
  'uz-en': 'UZ → EN',
  context: 'Kontekst'
};

const appState = {
  data: null,
  unitMap: new Map(),
  moduleMap: new Map(),
  themeMap: new Map(),
  itemMap: new Map(),
  progress: null,
  activeTab: 'units',
  unitBookFilter: 'all',
  unitSearchQuery: '',
  modBookFilter: 'all',
  customUnitIds: new Set(),
  customModuleIds: new Set(['topic', 'phrasal', 'phrases', 'formation', 'patterns']),
  setupScope: null,
  setupModuleIds: new Set(['topic', 'phrasal', 'phrases', 'formation', 'patterns']),
  session: null,
  timerId: null,
  autoNextId: null,
  reviewFilter: 'all',
  confirmCallback: null,
  studyUnitId: null,
  studyModuleFilter: 'all',
  studyQuery: '',
  toastTimerId: null
};

const $ = (id) => document.getElementById(id);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function clampCount(val) {
  const n = parseInt(val, 10);
  if (Number.isNaN(n)) return 30;
  return Math.min(MAX_COUNT, Math.max(MIN_COUNT, n));
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    let j;
    if (window.crypto && window.crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      j = buf[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function formatDuration(sec) {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function truncateUz(str, max = 115) {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return clean.slice(0, max - 1).trimEnd() + '…';
}

function showToast(msg) {
  const toast = $('toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(appState.toastTimerId);
  appState.toastTimerId = setTimeout(() => {
    toast.hidden = true;
  }, 2800);
}

function announce(msg) {
  const live = $('live-status');
  if (!live) return;
  live.textContent = '';
  setTimeout(() => { live.textContent = msg; }, 40);
}

/* =====================================================================
 * SPEECH SYNTHESIS (ENGLISH PRONUNCIATION)
 * ===================================================================== */
function speakEnglish(text) {
  if (!('speechSynthesis' in window) || !text) {
    showToast("Bu brauzerda ovozli talaffuz qo'llab-quvvatlanmaydi.");
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const cleaned = String(text)
      .replace(/\(sb\)/gi, 'somebody')
      .replace(/\(sth\)/gi, 'something')
      .replace(/\bsb\b/g, 'somebody')
      .replace(/\bsth\b/g, 'something')
      .replace(/\bswh\b/g, 'somewhere')
      .replace(/\s*\/\s*/g, ', ')
      .replace(/_{2,}/g, ' ');
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = 'en-GB';
    utter.rate = 0.94;
    const voices = window.speechSynthesis.getVoices();
    const enVoice = voices.find((v) => v.lang.startsWith('en-GB')) || voices.find((v) => v.lang.startsWith('en'));
    if (enVoice) utter.voice = enVoice;
    window.speechSynthesis.speak(utter);
  } catch {
    showToast('Ovozli talaffuzni ijro etib bo‘lmadi.');
  }
}

/* =====================================================================
 * COLOR SCHEME TOGGLE (Modern Web Guidance 2-state pattern)
 * ===================================================================== */
function setupThemeToggle() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  const btn = $('btn-theme-toggle');
  if (!meta || !btn) return;

  const getSystem = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const getRendered = () => {
    const c = meta.content;
    if (c === 'dark' || c === 'light') return c;
    return getSystem();
  };

  btn.addEventListener('click', () => {
    const target = getRendered() === 'dark' ? 'light' : 'dark';
    const sys = getSystem();
    try {
      if (target === sys) {
        localStorage.removeItem(THEME_KEY);
        meta.content = 'light dark';
      } else {
        localStorage.setItem(THEME_KEY, target);
        meta.content = target;
      }
    } catch {
      meta.content = target;
    }
  });

  window.addEventListener('storage', (e) => {
    if (e.key === THEME_KEY) {
      meta.content = (e.newValue === 'light' || e.newValue === 'dark') ? e.newValue : 'light dark';
    } else if (e.key === STORAGE_KEY) {
      appState.progress = loadProgress();
      if (appState.data) refreshDashboardAndGrids();
    }
  });
}

/* =====================================================================
 * LOCALSTORAGE PERSISTENCE
 * ===================================================================== */
function createEmptyProgress() {
  return {
    version: 1,
    history: [],
    unitStats: {},    // { [unitId]: { attempts, best, lastScore, lastAt } }
    moduleStats: {},  // { [modId]: { attempts, best, lastScore, lastAt } }
    themeStats: {},   // { [themeId]: { attempts, best, lastScore, lastAt } }
    mistakeIds: []    // unique item ids
  };
}

function normalizeProgress(raw) {
  const base = createEmptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  base.history = Array.isArray(raw.history) ? raw.history.slice(0, 120) : [];
  base.unitStats = raw.unitStats && typeof raw.unitStats === 'object' ? raw.unitStats : {};
  base.moduleStats = raw.moduleStats && typeof raw.moduleStats === 'object' ? raw.moduleStats : {};
  base.themeStats = raw.themeStats && typeof raw.themeStats === 'object' ? raw.themeStats : {};
  base.mistakeIds = Array.isArray(raw.mistakeIds)
    ? [...new Set(raw.mistakeIds.map(Number).filter((n) => Number.isInteger(n) && n > 0))]
    : [];
  return base;
}

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyProgress();
    return normalizeProgress(JSON.parse(raw));
  } catch {
    return createEmptyProgress();
  }
}

function saveProgress() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState.progress));
  } catch {
    showToast("Natijalarni qurilmada saqlab bo'lmadi (xotira to'lgan bo'lishi mumkin).");
  }
}

function updateStatBucket(bucket, key, percent) {
  const prev = bucket[key] || { attempts: 0, best: 0, lastScore: 0, lastAt: '' };
  bucket[key] = {
    attempts: (prev.attempts || 0) + 1,
    best: Math.max(prev.best || 0, percent),
    lastScore: percent,
    lastAt: new Date().toISOString()
  };
}

/* =====================================================================
 * CLOZE CONTEXT & DISTRACTOR ENGINE
 * ===================================================================== */
function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForMatch(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildClozeCandidates(term) {
  // Strip parenthetical annotations and expand slash alternatives
  const base = String(term || '')
    .replace(/\(e\.g\.[^)]*\)/gi, '')
    .replace(/\(\s*(?:sb|sth|swh|of|for|to|in|into|on|onto|by|with|not|involved|a|an|the|high|low|full|top|around|one's|your|my)\s*\)/gi, '')
    .replace(/\b(?:sb|sth|swh)\b/gi, '')
    .replace(/\.{2,}|…/g, '')
    .trim();

  const rawParts = base.split('/').map((p) => p.replace(/\s+/g, ' ').trim()).filter((p) => p.length >= 2);
  const candidates = new Set();

  for (const part of rawParts) {
    // Also handle "take (a) trip" optional parentheticals
    const noParen = part.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    const withParen = part.replace(/[()]/g, '').replace(/\s+/g, ' ').trim();
    if (noParen.length >= 2) candidates.add(noParen);
    if (withParen.length >= 2) candidates.add(withParen);
  }

  return [...candidates].sort((a, b) => b.length - a.length);
}

function buildWordFlexPattern(word) {
  const escW = escapeRegex(word);
  if (word.length <= 2) return escW;
  // Match common English inflections: walk/walks/walked/walking, study/studies/studied, make/makes/making
  if (/e$/i.test(word) && word.length >= 4) {
    const stem = escapeRegex(word.slice(0, -1));
    return `(?:${escW}(?:s|d|r|rs)?|${stem}(?:ing|ed|es|er|ers))`;
  }
  if (/[^aeiou]y$/i.test(word) && word.length >= 4) {
    const stem = escapeRegex(word.slice(0, -1));
    return `(?:${escW}(?:ing|s)?|${stem}(?:ies|ied|ier|iest))`;
  }
  if (word.length >= 4) {
    const last = escapeRegex(word.slice(-1));
    return `${escW}(?:s|es|ed|ing|er|ers|${last}ed|${last}ing)?`;
  }
  return `${escW}(?:s|es|ed|ing)?`;
}

function tryMakeCloze(item) {
  if (!item.examples || !item.examples.length) return null;
  const candidates = buildClozeCandidates(item.term);
  if (!candidates.length) return null;

  for (const ex of item.examples) {
    const sentence = ex.en;
    if (!sentence || sentence.length < 18) continue;

    for (const cand of candidates) {
      const words = cand.split(/\s+/).filter(Boolean);
      if (!words.length) continue;

      // Exact phrase regex with flexible inflections on first/last word
      let pattern;
      if (words.length === 1) {
        pattern = `\\b${buildWordFlexPattern(words[0])}\\b`;
      } else {
        const flexFirst = buildWordFlexPattern(words[0]);
        const middle = words.slice(1, -1).map(escapeRegex);
        const flexLast = buildWordFlexPattern(words[words.length - 1]);
        pattern = `\\b${[flexFirst, ...middle, flexLast].join('\\s+')}\\b`;
      }

      const re = new RegExp(pattern, 'i');
      if (re.test(sentence)) {
        const blanked = sentence.replace(re, '_____');
        if (blanked !== sentence && blanked.includes('_____')) {
          return {
            blanked,
            original: sentence,
            uzHint: ex.uz || null
          };
        }
      }

      // For separable phrasal verbs like "turn down", "send off", allow up to 3 intervening words
      if (words.length === 2 && item.moduleId === 'phrasal') {
        const sepRe = new RegExp(`\\b${buildWordFlexPattern(words[0])}\\s+(?:[\\w']+\\s+){1,3}${escapeRegex(words[1])}\\b`, 'i');
        if (sepRe.test(sentence)) {
          const blanked = sentence.replace(sepRe, '_____');
          if (blanked !== sentence && blanked.includes('_____')) {
            return {
              blanked,
              original: sentence,
              uzHint: ex.uz || null
            };
          }
        }
      }
    }
  }
  return null;
}

function overlapsMeaning(aUz, bUz) {
  const tokensA = normalizeForMatch(aUz).split(' ').filter((w) => w.length >= 4);
  const tokensB = normalizeForMatch(bUz).split(' ').filter((w) => w.length >= 4);
  if (!tokensA.length || !tokensB.length) return false;
  const setA = new Set(tokensA);
  let shared = 0;
  for (const w of tokensB) {
    if (setA.has(w)) shared++;
  }
  // Reject distractors that share the exact same core word or high overlap
  const minLen = Math.min(setA.size, tokensB.length);
  if (minLen === 1 && shared >= 1) return true;
  if (shared / minLen >= 0.65) return true;
  return false;
}

function pickDistractors(targetItem, count = 3) {
  const all = appState.data.items;
  const targetTermNorm = normalizeForMatch(targetItem.term);
  const targetUzNorm = normalizeForMatch(targetItem.uz);

  const pools = [
    all.filter((x) => x.unitId === targetItem.unitId && x.moduleId === targetItem.moduleId && x.id !== targetItem.id),
    all.filter((x) => x.bookId === targetItem.bookId && x.moduleId === targetItem.moduleId && x.unitId !== targetItem.unitId),
    all.filter((x) => x.bookId === targetItem.bookId && x.id !== targetItem.id),
    all.filter((x) => x.id !== targetItem.id)
  ];

  const picked = [];
  const usedTerms = new Set([targetTermNorm]);
  const usedUzs = new Set([targetUzNorm]);

  for (const pool of pools) {
    if (picked.length >= count) break;
    const shuffledPool = shuffle(pool);
    for (const cand of shuffledPool) {
      if (picked.length >= count) break;
      const cTerm = normalizeForMatch(cand.term);
      const cUz = normalizeForMatch(cand.uz);
      if (!cTerm || !cUz) continue;
      if (usedTerms.has(cTerm) || usedUzs.has(cUz)) continue;
      if (cTerm === targetTermNorm || cUz === targetUzNorm) continue;
      if (overlapsMeaning(targetItem.uz, cand.uz)) continue;
      if (picked.some((p) => overlapsMeaning(p.uz, cand.uz))) continue;

      usedTerms.add(cTerm);
      usedUzs.add(cUz);
      picked.push(cand);
    }
  }

  return picked;
}

function buildQuestionObj(item, requestedFormat) {
  let actualFormat = requestedFormat;
  let cloze = null;

  if (actualFormat === 'context') {
    cloze = tryMakeCloze(item);
    if (!cloze) {
      actualFormat = Math.random() < 0.5 ? 'en-uz' : 'uz-en';
    }
  }

  const distractors = pickDistractors(item, 3);
  const candidates = [
    { item, isCorrect: true },
    ...distractors.map((d) => ({ item: d, isCorrect: false }))
  ];
  const shuffledOpts = shuffle(candidates);
  const correctIndex = shuffledOpts.findIndex((o) => o.isCorrect);

  let instruction = '';
  let prompt = '';
  let promptLang = 'en';
  let optLang = 'uz';
  let subhint = '';
  let options = [];

  if (actualFormat === 'en-uz') {
    instruction = "Quyidagi inglizcha so'z yoki iboraning to'g'ri o'zbekcha tarjimasini tanlang:";
    prompt = item.term;
    promptLang = 'en';
    optLang = 'uz';
    if (item.pos) subhint = `Turkum: ${item.pos}`;
    options = shuffledOpts.map((o) => truncateUz(o.item.uz, 118));
  } else if (actualFormat === 'uz-en') {
    instruction = "Quyidagi o'zbekcha tarjimaga mos inglizcha so'z yoki iborani tanlang:";
    prompt = truncateUz(item.uz, 175);
    promptLang = 'uz';
    optLang = 'en';
    if (item.pos) subhint = `Turkum: ${item.pos}`;
    options = shuffledOpts.map((o) => o.item.term);
  } else {
    instruction = 'Misol gapdagi bo‘sh joyni to‘g‘ri inglizcha so‘z yoki ibora bilan to‘ldiring:';
    prompt = cloze.blanked;
    promptLang = 'en';
    optLang = 'en';
    subhint = cloze.uzHint
      ? `Gap tarjimasi: ${cloze.uzHint}`
      : `Ma'no ishorasi: ${truncateUz(item.uz, 110)}`;
    options = shuffledOpts.map((o) => o.item.term);
  }

  return {
    itemId: item.id,
    unitId: item.unitId,
    moduleId: item.moduleId,
    bookId: item.bookId,
    format: actualFormat,
    term: item.term,
    uz: item.uz,
    example: item.examples?.[0] || null,
    instruction,
    prompt,
    promptLang,
    optLang,
    subhint,
    options,
    correctIndex,
    chosenIndex: null
  };
}

function generateQuestionSet(poolItems, count, formatPref) {
  const safeTarget = clampCount(count);
  const uniquePool = shuffle(poolItems);
  const selected = [];
  const usedPairs = new Set();

  const pickFormatForIndex = (idx) => {
    if (formatPref !== 'mixed') return formatPref;
    const cycle = ['en-uz', 'uz-en', 'context'];
    return cycle[idx % cycle.length];
  };

  // Pass 1: distinct items
  for (let i = 0; i < uniquePool.length && selected.length < safeTarget; i++) {
    const item = uniquePool[i];
    const fmt = pickFormatForIndex(i);
    const q = buildQuestionObj(item, fmt);
    const key = `${item.id}::${q.format}`;
    if (!usedPairs.has(key)) {
      usedPairs.add(key);
      selected.push(q);
    }
  }

  // Pass 2: if narrow slice has < requested count, cycle through alternate formats without duplicating (itemId, format)
  if (selected.length < safeTarget) {
    const allFormats = formatPref === 'mixed'
      ? ['en-uz', 'uz-en', 'context']
      : [formatPref, 'en-uz', 'uz-en', 'context'];

    for (const fmt of allFormats) {
      if (selected.length >= safeTarget) break;
      for (const item of shuffle(uniquePool)) {
        if (selected.length >= safeTarget) break;
        const q = buildQuestionObj(item, fmt);
        const key = `${item.id}::${q.format}`;
        if (!usedPairs.has(key)) {
          usedPairs.add(key);
          selected.push(q);
        }
      }
    }
  }

  return shuffle(selected);
}

/* =====================================================================
 * SCOPE HELPERS
 * ===================================================================== */
function getItemsForScope(scope, moduleIdFilter = null) {
  if (!scope || !appState.data) return [];
  let base;
  if (scope.type === 'unit') {
    base = appState.data.items.filter((i) => i.unitId === scope.unitId);
  } else if (scope.type === 'book') {
    base = scope.bookId === 'all'
      ? appState.data.items
      : appState.data.items.filter((i) => i.bookId === scope.bookId);
  } else if (scope.type === 'module') {
    base = appState.data.items.filter(
      (i) => i.moduleId === scope.moduleId && (scope.bookId === 'all' || i.bookId === scope.bookId)
    );
  } else if (scope.type === 'theme') {
    const theme = appState.themeMap.get(scope.themeId);
    const uSet = new Set(theme ? theme.unitIds : []);
    base = appState.data.items.filter((i) => uSet.has(i.unitId));
  } else if (scope.type === 'custom') {
    const uSet = scope.unitIds;
    const mSet = scope.moduleIds;
    base = appState.data.items.filter((i) => uSet.has(i.unitId) && mSet.has(i.moduleId));
  } else if (scope.type === 'mistakes') {
    const mSet = new Set(appState.progress.mistakeIds);
    base = appState.data.items.filter((i) => mSet.has(i.id));
  } else {
    base = [];
  }

  if (moduleIdFilter && moduleIdFilter.size > 0 && scope.type !== 'module' && scope.type !== 'custom') {
    return base.filter((i) => moduleIdFilter.has(i.moduleId));
  }
  return base;
}

/* =====================================================================
 * VIEW SWITCHING
 * ===================================================================== */
function showView(name) {
  $('load-state').hidden = name !== 'load';
  $('hub-view').hidden = name !== 'hub';
  $('setup-view').hidden = name !== 'setup';
  $('quiz-view').hidden = name !== 'quiz';
  $('result-view').hidden = name !== 'result';

  if (name === 'hub') {
    document.title = 'Jahongir — Destination B1 & B2 Test Platformasi';
    refreshDashboardAndGrids();
  } else if (name === 'setup') {
    document.title = `${appState.setupScope?.title || 'Test'} — Sozlamalar | Jahongir`;
  } else if (name === 'quiz') {
    document.title = `${appState.session?.scopeTitle || 'Test'} | Jahongir`;
  } else if (name === 'result') {
    document.title = 'Test natijasi | Jahongir';
  }
}

/* =====================================================================
 * DIALOG FALLBACK & CONFIRM
 * ===================================================================== */
function setupDialogs() {
  const dialogs = [$('confirm-dialog'), $('study-dialog')].filter(Boolean);

  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dialog of dialogs) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dialog)) dialog.close();
      });
    }
  }

  const confirmDialog = $('confirm-dialog');
  if (confirmDialog) {
    confirmDialog.addEventListener('close', () => {
      const val = confirmDialog.returnValue;
      confirmDialog.returnValue = '';
      const cb = appState.confirmCallback;
      appState.confirmCallback = null;
      if (val === 'confirm' && typeof cb === 'function') cb();
    });
  }
}

function askConfirm(title, message, okLabel, onConfirm) {
  const dialog = $('confirm-dialog');
  $('confirm-title').textContent = title;
  $('confirm-message').textContent = message;
  $('confirm-ok-btn').textContent = okLabel;
  appState.confirmCallback = onConfirm;
  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else if (window.confirm(`${title}\n\n${message}`)) {
    appState.confirmCallback = null;
    onConfirm();
  }
}

/* =====================================================================
 * TABS (Accessible arrow-key tablist)
 * ===================================================================== */
function setupTabs() {
  const tabBtns = [...document.querySelectorAll('.tab-btn')];
  const panels = {
    units: $('panel-units'),
    modules: $('panel-modules'),
    themes: $('panel-themes'),
    custom: $('panel-custom')
  };

  function activateTab(tabId, focusTab = false) {
    appState.activeTab = tabId;
    for (const btn of tabBtns) {
      const active = btn.dataset.tab === tabId;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
      btn.tabIndex = active ? 0 : -1;
      if (active && focusTab) {
        btn.focus();
        btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    for (const [k, p] of Object.entries(panels)) {
      p.hidden = k !== tabId;
    }
  }

  tabBtns.forEach((btn, idx) => {
    btn.tabIndex = idx === 0 ? 0 : -1;
    btn.addEventListener('click', () => activateTab(btn.dataset.tab, false));
    btn.addEventListener('keydown', (e) => {
      let nextIdx = -1;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabBtns.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = tabBtns.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        activateTab(tabBtns[nextIdx].dataset.tab, true);
      }
    });
  });

  appState.activateTab = activateTab;
}

/* =====================================================================
 * RENDERING HUB & GRIDS
 * ===================================================================== */
function refreshDashboardAndGrids() {
  const p = appState.progress;
  const stats = appState.data.stats;

  $('hero-total-badge').textContent = `${stats.totalItems.toLocaleString('en-US')} so'z va ibora`;
  $('dash-total-words').textContent = stats.totalItems.toLocaleString('en-US');
  $('dash-completed-tests').textContent = String(p.history.length);

  if (p.history.length > 0) {
    const avg = Math.round(p.history.reduce((s, x) => s + (x.percent || 0), 0) / p.history.length);
    $('dash-avg-score').textContent = `${avg}%`;
  } else {
    $('dash-avg-score').textContent = '—';
  }

  const masteredCount = appState.data.units.filter((u) => (p.unitStats[u.id]?.best || 0) >= MASTERY_THRESHOLD).length;
  $('dash-mastered-units').textContent = `${masteredCount} / ${appState.data.units.length}`;

  // Header mistake pill
  const mCount = p.mistakeIds.length;
  const mPill = $('header-mistake-count');
  mPill.textContent = String(mCount);
  mPill.hidden = mCount === 0;

  renderUnitsGrid();
  renderModulesGrid();
  renderThemesGrid();
  renderMistakeBank();
  renderHistorySection();
}

function renderUnitsGrid() {
  const grid = $('units-grid');
  const q = appState.unitSearchQuery.trim().toLowerCase();

  const filtered = appState.data.units.filter((u) => {
    if (appState.unitBookFilter !== 'all' && u.bookId !== appState.unitBookFilter) return false;
    if (!q) return true;
    return (
      u.title.toLowerCase().includes(q) ||
      u.titleUz.toLowerCase().includes(q) ||
      `unit ${u.number}`.includes(q) ||
      u.bookId.includes(q)
    );
  });

  if (!filtered.length) {
    grid.innerHTML = `<p class="empty-msg">Qidiruv bo'yicha mos unit topilmadi.</p>`;
    return;
  }

  grid.innerHTML = filtered.map((u) => {
    const isB1 = u.bookId === 'b1';
    const stat = appState.progress.unitStats[u.id];
    const best = stat?.best ?? null;
    const isMastered = best !== null && best >= MASTERY_THRESHOLD;
    const meterCls = best === null ? '' : best >= 80 ? '' : best >= 55 ? 'mid' : 'low';

    return `
      <article class="unit-card ${isB1 ? 'book-b1' : 'book-b2'}">
        <div class="unit-top">
          <div class="unit-badges">
            <span class="badge ${isB1 ? 'badge-b1' : 'badge-b2'}">${isB1 ? 'B1' : 'B2'} · Unit ${u.number}</span>
            ${isMastered ? '<span class="badge badge-emerald">✓ O\'zlashtirilgan</span>' : ''}
          </div>
          <span class="badge badge-soft">${u.counts.total} so'z</span>
        </div>
        <div>
          <h3 lang="en">${esc(u.title)}</h3>
          <p class="unit-uz">${esc(u.titleUz)}</p>
        </div>
        <div class="mod-pills">
          <span class="mod-mini" title="Topic vocabulary">📖 ${u.counts.topic}</span>
          <span class="mod-mini" title="Phrasal verbs">⚡ ${u.counts.phrasal}</span>
          <span class="mod-mini" title="Phrases &amp; collocations">🔗 ${u.counts.phrases}</span>
          <span class="mod-mini" title="Word formation">🧩 ${u.counts.formation}</span>
          <span class="mod-mini" title="Word patterns">🎯 ${u.counts.patterns}</span>
        </div>
        ${best !== null ? `
          <div class="unit-progress-bar">
            <div class="mini-meter ${meterCls}"><span style="width:${best}%"></span></div>
            <span>Eng yaxshi: ${best}% (${stat.attempts}×)</span>
          </div>
        ` : `<div class="unit-progress-bar"><span>Hali test yechilmagan</span></div>`}
        <div class="unit-actions">
          <button type="button" class="btn btn-sm ${isB1 ? 'btn-b1' : 'btn-b2'}" data-action="unit-test" data-unit-id="${esc(u.id)}">
            🚀 Test yechish
          </button>
          <button type="button" class="btn btn-sm btn-outline" data-action="unit-study" data-unit-id="${esc(u.id)}">
            📖 Lug'at
          </button>
        </div>
      </article>
    `;
  }).join('');
}

function renderModulesGrid() {
  const grid = $('modules-grid');
  const book = appState.modBookFilter;

  grid.innerHTML = appState.data.modules.map((m) => {
    const count = appState.data.items.filter(
      (i) => i.moduleId === m.id && (book === 'all' || i.bookId === book)
    ).length;
    const stat = appState.progress.moduleStats[`${m.id}:${book}`] || appState.progress.moduleStats[`${m.id}:all`];
    const bookLabel = book === 'all' ? 'B1 + B2' : book.toUpperCase();

    return `
      <article class="feature-card">
        <div class="fc-top">
          <span class="fc-icon" aria-hidden="true">${m.icon}</span>
          <span class="badge badge-teal">${count.toLocaleString('en-US')} so'z · ${bookLabel}</span>
        </div>
        <h3 lang="en">${esc(m.title)}</h3>
        <p class="fc-sub">${esc(m.titleUz)}</p>
        <p class="fc-desc">${esc(m.description)}</p>
        ${stat ? `<div class="unit-progress-bar"><span>Eng yaxshi natija: <strong>${stat.best}%</strong> (${stat.attempts} urinish)</span></div>` : ''}
        <button type="button" class="btn btn-primary btn-full" data-action="module-test" data-module-id="${esc(m.id)}">
          ${m.icon} Modul testini boshlash
        </button>
      </article>
    `;
  }).join('');
}

function renderThemesGrid() {
  const grid = $('themes-grid');
  grid.innerHTML = appState.data.themes.map((th) => {
    const uSet = new Set(th.unitIds);
    const count = appState.data.items.filter((i) => uSet.has(i.unitId)).length;
    const stat = appState.progress.themeStats[th.id];
    const chips = th.unitIds.map((uid) => {
      const u = appState.unitMap.get(uid);
      if (!u) return '';
      return `<span class="badge ${u.bookId === 'b1' ? 'badge-b1' : 'badge-b2'}">${u.bookId.toUpperCase()} U${u.number}: ${esc(u.title)}</span>`;
    }).join('');

    return `
      <article class="feature-card">
        <div class="fc-top">
          <span class="fc-icon" aria-hidden="true">${th.icon}</span>
          <span class="badge badge-teal">${count} so'z</span>
        </div>
        <h3>${esc(th.title)}</h3>
        <p class="fc-sub" lang="en">${esc(th.titleEn)}</p>
        <p class="fc-desc">${esc(th.description)}</p>
        <div class="theme-chips">${chips}</div>
        ${stat ? `<div class="unit-progress-bar"><span>Eng yaxshi natija: <strong>${stat.best}%</strong> (${stat.attempts} urinish)</span></div>` : ''}
        <button type="button" class="btn btn-primary btn-full" data-action="theme-test" data-theme-id="${esc(th.id)}">
          🚀 Mavzu testini boshlash
        </button>
      </article>
    `;
  }).join('');
}

function renderMistakeBank() {
  const count = appState.progress.mistakeIds.length;
  const desc = $('mistake-bank-desc');
  const startBtn = $('btn-start-mistakes');
  const clearBtn = $('btn-clear-mistakes');

  if (count === 0) {
    desc.textContent = "Hozircha xatolar banki bo'sh. Test yechganingizda noto'g'ri javob berilgan so'zlar avtomatik ravishda shu yerga qo'shiladi.";
    startBtn.textContent = '🎯 Xatolardan test (0 ta)';
    startBtn.disabled = true;
    clearBtn.hidden = true;
  } else {
    desc.textContent = `Sizda qayta takrorlash uchun ${count} ta xato qilingan so'z va ibora saqlangan. Ularni to'g'ri topsangiz, ro'yxatdan o'chiriladi!`;
    startBtn.textContent = `🎯 Xatolardan test (${count} ta)`;
    startBtn.disabled = false;
    clearBtn.hidden = false;
  }
}

function renderCustomBuilder() {
  const modList = $('custom-modules-list');
  modList.innerHTML = appState.data.modules.map((m) => `
    <div class="chip-check">
      <input type="checkbox" id="cb-mod-${esc(m.id)}" value="${esc(m.id)}" class="visually-hidden" ${appState.customModuleIds.has(m.id) ? 'checked' : ''} />
      <label for="cb-mod-${esc(m.id)}">${m.icon} ${esc(m.title)}</label>
    </div>
  `).join('');

  const renderUnitCheck = (u) => `
    <div class="unit-check-item">
      <input type="checkbox" id="cb-unit-${esc(u.id)}" value="${esc(u.id)}" ${appState.customUnitIds.has(u.id) ? 'checked' : ''} />
      <label for="cb-unit-${esc(u.id)}">
        <span class="cu-meta">
          <span><strong>U${u.number}.</strong> ${esc(u.title)}</span>
          <small>${esc(u.titleUz)} · ${u.counts.total} so'z</small>
        </span>
      </label>
    </div>
  `;

  $('custom-units-b1').innerHTML = appState.data.units.filter((u) => u.bookId === 'b1').map(renderUnitCheck).join('');
  $('custom-units-b2').innerHTML = appState.data.units.filter((u) => u.bookId === 'b2').map(renderUnitCheck).join('');

  updateCustomCount();
}

function updateCustomCount() {
  const count = appState.data.items.filter(
    (i) => appState.customUnitIds.has(i.unitId) && appState.customModuleIds.has(i.moduleId)
  ).length;
  $('custom-available-pill').textContent = `${count} ta so'z`;
  const btn = $('btn-open-custom-setup');
  btn.disabled = count < 4;
  btn.textContent = count < 4
    ? 'Kamida 1 unit va 1 modul tanlang'
    : `⚙️ Tanlangan ${count} ta so'zdan test sozlash`;
}

function renderHistorySection() {
  const list = appState.progress.history;
  const sumEl = $('history-summary');
  const overviewEl = $('mastery-overview');
  const listEl = $('history-list');
  const clearBtn = $('btn-clear-history');

  if (!list.length) {
    sumEl.hidden = true;
    overviewEl.hidden = true;
    clearBtn.hidden = true;
    listEl.innerHTML = `<p class="empty-msg">Hali tugallangan testlar yo'q. Yuqoridagi unit, modul yoki mavzulardan birini tanlang!</p>`;
    return;
  }

  const totalAttempts = list.length;
  const avgPct = Math.round(list.reduce((s, x) => s + (x.percent || 0), 0) / totalAttempts);
  const bestPct = Math.max(...list.map((x) => x.percent || 0));
  const mastered = appState.data.units.filter((u) => (appState.progress.unitStats[u.id]?.best || 0) >= MASTERY_THRESHOLD).length;

  sumEl.hidden = false;
  overviewEl.hidden = false;
  clearBtn.hidden = false;

  sumEl.innerHTML = `
    <div class="sum-box"><strong>${totalAttempts}</strong><span>Urinish</span></div>
    <div class="sum-box"><strong>${avgPct}%</strong><span>O'rtacha</span></div>
    <div class="sum-box"><strong>${bestPct}%</strong><span>Eng yuqori</span></div>
    <div class="sum-box"><strong>${mastered}/28</strong><span>O'zlashtirilgan</span></div>
  `;

  for (const bookId of ['b1', 'b2']) {
    const units = appState.data.units.filter((u) => u.bookId === bookId);
    const mCount = units.filter((u) => (appState.progress.unitStats[u.id]?.best || 0) >= MASTERY_THRESHOLD).length;
    $(`mastery-${bookId}-label`).textContent = `${mCount} / ${units.length} o'zlashtirilgan`;
    $(`mastery-${bookId}-bars`).innerHTML = units.map((u) => {
      const best = appState.progress.unitStats[u.id]?.best || 0;
      const cls = best >= 80 ? 'is-mastered' : best >= 55 ? 'is-mid' : best > 0 ? 'is-low' : '';
      return `<button type="button" class="m-bar-btn" data-action="unit-test" data-unit-id="${esc(u.id)}" title="${bookId.toUpperCase()} Unit ${u.number} (${u.title}): ${best > 0 ? best + '%' : 'yechilmagan'}" aria-label="${bookId.toUpperCase()} Unit ${u.number}: ${best}%"><span class="m-bar-fill ${cls}" style="height:${best > 0 ? Math.max(12, best) : 0}%"></span></button>`;
    }).join('');
  }

  listEl.innerHTML = list.slice(0, 15).map((item) => {
    const cls = item.percent >= 80 ? 'score-good' : item.percent >= 55 ? 'score-mid' : 'score-low';
    const modeLabel = item.mode === 'exam' ? 'Imtihon' : 'Mashq';
    const fmtLabel = FORMAT_LABELS[item.format] || 'Aralash';
    return `
      <div class="history-item">
        <div class="hi-left">
          <strong>${esc(item.title)}</strong>
          <small>${esc(fmtLabel)} · ${esc(modeLabel)} · ${esc(formatDate(item.timestamp))} · ⏱ ${esc(formatDuration(item.durationSec || 0))}</small>
        </div>
        <div class="hi-score">
          <strong class="${cls}">${item.percent}%</strong>
          <small>${item.correct} / ${item.count}</small>
        </div>
      </div>
    `;
  }).join('');
}

/* =====================================================================
 * SETUP VIEW
 * ===================================================================== */
function openSetup(scope) {
  appState.setupScope = scope;
  appState.setupModuleIds = new Set(
    scope.type === 'custom'
      ? scope.moduleIds
      : scope.type === 'module'
        ? [scope.moduleId]
        : ['topic', 'phrasal', 'phrases', 'formation', 'patterns']
  );

  const hero = $('setup-hero');
  hero.className = 'card setup-hero';
  if (scope.bookId === 'b1') hero.classList.add('is-b1');
  if (scope.bookId === 'b2') hero.classList.add('is-b2');

  $('setup-scope-badge').textContent = scope.badge || 'Test';
  $('setup-title').textContent = scope.title;
  $('setup-subtitle').textContent = scope.subtitle || '';
  $('btn-setup-study').hidden = scope.type !== 'unit';

  const modWrap = $('setup-module-filter-wrap');
  if (scope.type === 'module' || scope.type === 'custom' || scope.type === 'mistakes') {
    modWrap.hidden = true;
  } else {
    modWrap.hidden = false;
    const basePool = getItemsForScope(scope, null);
    $('setup-module-chips').innerHTML = appState.data.modules.map((m) => {
      const cnt = basePool.filter((i) => i.moduleId === m.id).length;
      return `
        <div class="chip-check">
          <input type="checkbox" id="setup-mod-${esc(m.id)}" value="${esc(m.id)}" class="visually-hidden" ${appState.setupModuleIds.has(m.id) ? 'checked' : ''} />
          <label for="setup-mod-${esc(m.id)}">${m.icon} ${esc(m.title)} (${cnt})</label>
        </div>
      `;
    }).join('');
  }

  syncSetupPoolUI();
  showView('setup');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getSetupFormat() {
  const checked = $('setup-form').querySelector('input[name="format"]:checked');
  return checked ? checked.value : 'mixed';
}

function getSetupMode() {
  const checked = $('setup-form').querySelector('input[name="mode"]:checked');
  return checked ? checked.value : 'practice';
}

function getActiveSetupPool() {
  if (!appState.setupScope) return [];
  const scope = appState.setupScope;
  if (scope.type === 'module' || scope.type === 'custom' || scope.type === 'mistakes') {
    return getItemsForScope(scope, null);
  }
  return getItemsForScope(scope, appState.setupModuleIds);
}

function syncSetupPoolUI() {
  const pool = getActiveSetupPool();
  const count = pool.length;
  const req = clampCount($('count-range').value);
  const fmt = getSetupFormat();

  $('setup-word-count').textContent = `${count} ta so'z`;
  $('setup-pool-hint').textContent = count > 0
    ? `Tanlangan modullarda ${count} ta so'z mavjud.`
    : 'Kamida bitta modulni belgilang.';

  const note = $('count-cap-note');
  const maxUnique = fmt === 'mixed' ? count * 3 : count;
  if (count > 0 && count < req) {
    note.hidden = false;
    if (maxUnique < req) {
      note.textContent = `Tanlangan bo'limda ${count} ta so'z bor. Shu sababli test maksimal ${maxUnique} ta noyob savoldan tuziladi.`;
    } else {
      note.textContent = `Tanlangan bo'limda ${count} ta so'z bor. ${req} ta savolga yetish uchun so'zlar har xil formatlarda (EN→UZ, UZ→EN, Kontekst) beriladi.`;
    }
  } else {
    note.hidden = true;
  }

  $('btn-start-quiz').disabled = count < 4;
  $('auto-next-wrap').hidden = getSetupMode() !== 'practice';
}

function syncCountUI(val) {
  const n = clampCount(val);
  const slider = $('count-range');
  slider.value = String(n);
  slider.style.setProperty('--progress', `${((n - MIN_COUNT) / (MAX_COUNT - MIN_COUNT)) * 100}%`);
  $('count-output').textContent = `${n} ta savol`;
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    const active = Number(btn.dataset.count) === n;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  syncSetupPoolUI();
}

/* =====================================================================
 * QUIZ ENGINE
 * ===================================================================== */
function stopTimers() {
  if (appState.timerId) { clearInterval(appState.timerId); appState.timerId = null; }
  if (appState.autoNextId) { clearTimeout(appState.autoNextId); appState.autoNextId = null; }
}

function startTimer() {
  stopTimers();
  const tick = () => {
    if (!appState.session || appState.session.finished) return;
    $('quiz-timer').textContent = formatDuration((Date.now() - appState.session.startedAt) / 1000);
  };
  tick();
  appState.timerId = setInterval(tick, 1000);
}

function startSession({ scope, pool, count, format, mode, autoNext, customItems = null, isRetry = false }) {
  const items = customItems || generateQuestionSet(pool, count, format);
  if (!items.length) {
    showToast("Ushbu bo'limda test tuzish uchun yetarli so'z topilmadi.");
    return;
  }

  appState.session = {
    scope,
    scopeTitle: isRetry ? `Xatolar ustida (${scope.title})` : scope.title,
    format,
    mode,
    autoNext: Boolean(autoNext),
    isRetry,
    items,
    currentIndex: 0,
    startedAt: Date.now(),
    durationSec: 0,
    finished: false
  };

  $('question-map').hidden = true;
  $('btn-toggle-map').setAttribute('aria-expanded', 'false');
  $('quiz-scope-badge').textContent = appState.session.scopeTitle;
  $('quiz-progress').max = items.length;

  startTimer();
  showView('quiz');
  renderCurrentQuestion(true);
  announce(`${items.length} ta savoldan iborat test boshlandi.`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateLiveScore() {
  const s = appState.session;
  if (!s) return;
  const total = s.items.length;
  const answered = s.items.filter((x) => x.chosenIndex !== null).length;
  $('quiz-progress').value = s.mode === 'practice' ? answered : Math.max(answered, s.currentIndex + 1);

  if (s.mode === 'practice') {
    const correct = s.items.filter((x) => x.chosenIndex !== null && x.chosenIndex === x.correctIndex).length;
    const wrong = answered - correct;
    $('quiz-live-score').innerHTML = `
      <span>Javob berilgan: ${answered}/${total}</span>
      <span class="score-good">✓ To'g'ri: ${correct}</span>
      <span class="score-low">✕ Xato: ${wrong}</span>
    `;
  } else {
    $('quiz-live-score').innerHTML = `
      <span>Belgilangan: ${answered} / ${total}</span>
      <span>Qolgan: ${total - answered}</span>
    `;
  }
}

function renderQuestionMap() {
  const s = appState.session;
  if (!s) return;
  $('question-map-grid').innerHTML = s.items.map((item, idx) => {
    const classes = ['map-btn'];
    if (idx === s.currentIndex) classes.push('is-current');
    if (item.chosenIndex !== null) {
      if (s.mode === 'practice') classes.push(item.chosenIndex === item.correctIndex ? 'is-correct' : 'is-wrong');
      else classes.push('is-answered');
    }
    return `<button type="button" class="${classes.join(' ')}" data-idx="${idx}" aria-label="Savol ${idx + 1}">${idx + 1}</button>`;
  }).join('');
}

function renderCurrentQuestion(moveFocus = false) {
  const s = appState.session;
  if (!s) return;
  const item = s.items[s.currentIndex];
  const total = s.items.length;
  const unit = appState.unitMap.get(item.unitId);
  const mod = appState.moduleMap.get(item.moduleId);

  $('quiz-counter').textContent = `Savol ${s.currentIndex + 1} / ${total}`;
  $('q-item-unit').textContent = unit ? `${unit.bookId.toUpperCase()} U${unit.number}` : item.unitId;
  $('q-item-unit').className = `badge ${item.bookId === 'b1' ? 'badge-b1' : 'badge-b2'}`;
  $('q-item-module').textContent = mod ? `${mod.icon} ${mod.title}` : item.moduleId;
  $('q-item-format').textContent = FORMAT_LABELS[item.format] || item.format;

  const isLocked = s.mode === 'practice' && item.chosenIndex !== null;
  const canSpeak = item.promptLang === 'en' || isLocked;
  $('btn-speak-question').hidden = !canSpeak;

  $('question-instruction').textContent = item.instruction;
  const qEl = $('question-text');
  qEl.setAttribute('lang', item.promptLang);
  if (item.format === 'context') {
    qEl.innerHTML = esc(item.prompt).replace('_____', '<span class="cloze-blank" aria-label="bo\'sh joy">_____</span>');
  } else {
    qEl.textContent = item.prompt;
  }

  const subEl = $('question-subhint');
  if (item.subhint) {
    subEl.hidden = false;
    subEl.textContent = item.subhint;
  } else {
    subEl.hidden = true;
  }

  $('options-list').innerHTML = item.options.map((optText, idx) => {
    const classes = ['opt-btn'];
    let stateIcon = '';
    if (item.chosenIndex !== null) {
      if (s.mode === 'practice') {
        if (idx === item.correctIndex) { classes.push('is-correct'); stateIcon = '✓'; }
        else if (idx === item.chosenIndex) { classes.push('is-wrong'); stateIcon = '✕'; }
        else { classes.push('is-dim'); }
      } else if (idx === item.chosenIndex) {
        classes.push('is-selected'); stateIcon = '●';
      }
    }
    return `
      <button type="button" class="${classes.join(' ')}" data-opt="${idx}" lang="${esc(item.optLang)}" ${isLocked ? 'disabled' : ''} aria-pressed="${item.chosenIndex === idx ? 'true' : 'false'}">
        <span class="opt-letter" aria-hidden="true">${LETTERS[idx]}</span>
        <span class="opt-text">${esc(optText)}</span>
        <span class="opt-state" aria-hidden="true">${stateIcon}</span>
      </button>
    `;
  }).join('');

  const fb = $('instant-feedback');
  if (s.mode === 'practice' && item.chosenIndex !== null) {
    const ok = item.chosenIndex === item.correctIndex;
    const rightLetter = LETTERS[item.correctIndex];
    fb.hidden = false;
    fb.className = `instant-feedback ${ok ? 'fb-ok' : 'fb-err'}`;
    fb.innerHTML = `
      <div class="fb-head">
        <span class="fb-title">${ok ? '✓ To‘g‘ri javob!' : `✕ Xato. To‘g‘ri javob — ${rightLetter}`}</span>
        <span lang="en"><strong>${esc(item.term)}</strong></span>
      </div>
      <div>${esc(item.uz)}</div>
      ${item.example ? `
        <p class="fb-example">
          <em lang="en">${esc(item.example.en)}</em>
          ${item.example.uz ? `<br/><span>${esc(item.example.uz)}</span>` : ''}
        </p>
      ` : ''}
    `;
  } else {
    fb.hidden = true;
    fb.innerHTML = '';
  }

  $('btn-prev').disabled = s.currentIndex === 0;
  $('btn-next').textContent = s.currentIndex === total - 1 ? 'Yakunlash →' : 'Keyingi →';

  updateLiveScore();
  renderQuestionMap();
  if (moveFocus) qEl.focus({ preventScroll: true });
}

function selectOption(optIdx) {
  const s = appState.session;
  if (!s || s.finished) return;
  const item = s.items[s.currentIndex];
  if (optIdx < 0 || optIdx >= item.options.length) return;
  if (s.mode === 'practice' && item.chosenIndex !== null) return;

  if (appState.autoNextId) { clearTimeout(appState.autoNextId); appState.autoNextId = null; }
  item.chosenIndex = optIdx;
  renderCurrentQuestion(false);

  if (s.mode === 'practice') {
    const ok = optIdx === item.correctIndex;
    announce(ok ? "To'g'ri javob" : `Xato. To'g'ri javob ${LETTERS[item.correctIndex]}`);
    if (ok && s.autoNext && s.currentIndex < s.items.length - 1) {
      appState.autoNextId = setTimeout(() => {
        if (appState.session === s && !s.finished && s.currentIndex < s.items.length - 1) {
          s.currentIndex++;
          renderCurrentQuestion(true);
        }
      }, 950);
    }
  } else {
    announce(`${LETTERS[optIdx]} varianti tanlandi`);
  }
}

function requestFinish() {
  const s = appState.session;
  if (!s || s.finished) return;
  const unanswered = s.items.filter((x) => x.chosenIndex === null).length;
  if (unanswered > 0) {
    askConfirm(
      'Testni yakunlaysizmi?',
      `Hali ${unanswered} ta savolga javob belgilanmagan. Shunday bo'lsa ham natijani ko'rmoqchimisiz?`,
      'Ha, yakunlash',
      finishSession
    );
  } else {
    finishSession();
  }
}

function finishSession() {
  const s = appState.session;
  if (!s || s.finished) return;
  stopTimers();
  s.finished = true;
  s.durationSec = Math.floor((Date.now() - s.startedAt) / 1000);

  const total = s.items.length;
  let correct = 0;
  let wrong = 0;
  let skipped = 0;

  const mistakeSet = new Set(appState.progress.mistakeIds);
  for (const item of s.items) {
    if (item.chosenIndex === null) {
      skipped++;
    } else if (item.chosenIndex === item.correctIndex) {
      correct++;
      // Remove from mistake bank once mastered in mistake review
      if (s.scope.type === 'mistakes' || s.isRetry) {
        mistakeSet.delete(item.itemId);
      }
    } else {
      wrong++;
      mistakeSet.add(item.itemId);
    }
  }
  appState.progress.mistakeIds = [...mistakeSet];

  const percent = Math.round((correct / total) * 100);
  const wrongOrSkipped = wrong + skipped;
  let masteryNote = '';

  if (!s.isRetry) {
    appState.progress.history.unshift({
      title: s.scope.title,
      scopeType: s.scope.type,
      format: s.format,
      mode: s.mode,
      count: total,
      correct,
      percent,
      durationSec: s.durationSec,
      timestamp: new Date().toISOString()
    });
    appState.progress.history = appState.progress.history.slice(0, 120);

    if (s.scope.type === 'unit') {
      const prevBest = appState.progress.unitStats[s.scope.unitId]?.best || 0;
      updateStatBucket(appState.progress.unitStats, s.scope.unitId, percent);
      if (percent >= MASTERY_THRESHOLD && prevBest < MASTERY_THRESHOLD) {
        masteryNote = `🏆 Tabriklaymiz! ${s.scope.title} o'zlashtirilgan deb belgilandi!`;
      } else if (percent > prevBest) {
        masteryNote = `🌟 Yangi shaxsiy rekord: ${percent}% (avvalgi: ${prevBest}%)`;
      }
    } else if (s.scope.type === 'module') {
      updateStatBucket(appState.progress.moduleStats, `${s.scope.moduleId}:${s.scope.bookId}`, percent);
    } else if (s.scope.type === 'theme') {
      updateStatBucket(appState.progress.themeStats, s.scope.themeId, percent);
    }
  }
  saveProgress();

  const badge = $('result-grade-badge');
  badge.textContent = `${percent}%`;
  badge.className = `grade-circle ${percent >= 80 ? 'is-great' : percent >= 55 ? 'is-mid' : 'is-low'}`;

  let title = 'Qayta urinib ko‘ring';
  let sub = 'Xatolar tahlilini ko‘rib chiqib, misol gaplar bilan yana mashq qiling.';
  if (percent >= 90) { title = "A'lo natija! Barakalla!"; sub = "Siz bu bo'lim lug'atini juda puxta egallagansiz."; }
  else if (percent >= 75) { title = 'Yaxshi natija!'; sub = 'Yana biroz mashq qilsangiz, 100% ga erishasiz.'; }
  else if (percent >= 55) { title = 'Qoniqarli natija'; sub = 'Xato qilingan so‘zlar xatolar bankiga qo‘shildi.'; }

  $('result-title').textContent = title;
  $('result-subtitle').textContent = `${s.scopeTitle} · ${total} ta savol. ${sub}`;

  const mb = $('result-mastery-banner');
  if (masteryNote) { mb.hidden = false; mb.textContent = masteryNote; }
  else { mb.hidden = true; }

  $('res-correct').textContent = String(correct);
  $('res-wrong').textContent = String(wrong);
  $('res-skipped').textContent = String(skipped);
  $('res-time').textContent = formatDuration(s.durationSec);

  const retryBtn = $('btn-retry-wrong');
  if (wrongOrSkipped > 0) {
    retryBtn.hidden = false;
    retryBtn.textContent = `❌ Xatolarni qayta ishlash (${wrongOrSkipped} ta)`;
  } else {
    retryBtn.hidden = true;
  }

  appState.reviewFilter = 'all';
  document.querySelectorAll('.filter-btn').forEach((b) => {
    const active = b.dataset.filter === 'all';
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });

  renderReviewList();
  showView('result');
  $('result-title').focus({ preventScroll: true });
  announce(`Test yakunlandi. Natija ${percent} foiz.`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function renderReviewList() {
  const s = appState.session;
  if (!s) return;
  const f = appState.reviewFilter;

  const filtered = s.items
    .map((item, idx) => ({ item, idx }))
    .filter(({ item }) => {
      if (f === 'wrong') return item.chosenIndex !== item.correctIndex;
      if (f === 'correct') return item.chosenIndex === item.correctIndex;
      return true;
    });

  if (!filtered.length) {
    $('review-list').innerHTML = `<p class="empty-msg">Bu filtr bo'yicha savollar topilmadi.</p>`;
    return;
  }

  $('review-list').innerHTML = filtered.map(({ item, idx }) => {
    const skipped = item.chosenIndex === null;
    const ok = !skipped && item.chosenIndex === item.correctIndex;
    const cls = ok ? 'rv-ok' : skipped ? 'rv-skip' : 'rv-err';
    const tag = ok
      ? '<span class="badge badge-emerald">✓ To\'g\'ri</span>'
      : skipped
        ? '<span class="badge badge-amber">○ Belgilanmagan</span>'
        : '<span class="badge badge-rose">✕ Xato</span>';
    const unit = appState.unitMap.get(item.unitId);

    return `
      <div class="review-item ${cls}">
        <div class="rv-top">
          <div class="unit-badges">
            <span class="badge badge-soft">#${idx + 1}</span>
            ${tag}
            <span class="badge badge-soft">${unit ? `${unit.bookId.toUpperCase()} U${unit.number}` : ''}</span>
            <span class="badge badge-soft">${FORMAT_LABELS[item.format] || item.format}</span>
          </div>
          <button type="button" class="btn btn-outline btn-sm" data-speak="${esc(item.term)}" aria-label="Talaffuzni tinglash">🔊</button>
        </div>
        <p class="rv-q" lang="${esc(item.promptLang)}">${esc(item.prompt)}</p>
        <div class="rv-ans">
          ${skipped
            ? '<span class="score-mid">Sizning javobingiz: belgilanmagan</span>'
            : `<span class="${ok ? 'score-good' : 'score-low'}">${ok ? '✓' : '✕'} Sizning javobingiz: ${LETTERS[item.chosenIndex]}) ${esc(item.options[item.chosenIndex])}</span>`
          }
          ${!ok ? `<span class="score-good">✓ To'g'ri javob: ${LETTERS[item.correctIndex]}) ${esc(item.options[item.correctIndex])}</span>` : ''}
          <span><strong lang="en">${esc(item.term)}</strong> — ${esc(item.uz)}</span>
        </div>
        ${item.example ? `<p class="rv-ex" lang="en">${esc(item.example.en)}${item.example.uz ? ` — <span lang="uz">${esc(item.example.uz)}</span>` : ''}</p>` : ''}
      </div>
    `;
  }).join('');
}

/* =====================================================================
 * UNIT VOCABULARY STUDY DIALOG
 * ===================================================================== */
function openStudyDialog(unitId) {
  const unit = appState.unitMap.get(unitId);
  if (!unit) return;
  appState.studyUnitId = unitId;
  appState.studyModuleFilter = 'all';
  appState.studyQuery = '';

  const badge = $('study-book-badge');
  badge.textContent = `${unit.bookId.toUpperCase()} · Unit ${unit.number}`;
  badge.className = `badge ${unit.bookId === 'b1' ? 'badge-b1' : 'badge-b2'}`;
  $('study-dialog-title').textContent = unit.title;
  $('study-dialog-subtitle').textContent = `${unit.titleUz} · ${unit.counts.total} ta so'z va ibora`;
  $('study-search').value = '';

  renderStudyFilters();
  renderStudyList();

  const dialog = $('study-dialog');
  if (typeof dialog.showModal === 'function') dialog.showModal();
}

function renderStudyFilters() {
  const pills = [
    { id: 'all', label: 'Barchasi' },
    ...appState.data.modules.map((m) => ({ id: m.id, label: `${m.icon} ${m.title}` }))
  ];
  $('study-module-filters').innerHTML = pills.map((p) => `
    <button type="button" class="seg-btn ${appState.studyModuleFilter === p.id ? 'active' : ''}" data-study-mod="${esc(p.id)}">${esc(p.label)}</button>
  `).join('');
}

function renderStudyList() {
  const q = appState.studyQuery.trim().toLowerCase();
  const unitItems = appState.data.items.filter((i) => {
    if (i.unitId !== appState.studyUnitId) return false;
    if (appState.studyModuleFilter !== 'all' && i.moduleId !== appState.studyModuleFilter) return false;
    if (!q) return true;
    return i.term.toLowerCase().includes(q) || i.uz.toLowerCase().includes(q);
  });

  $('study-count-note').textContent = `${unitItems.length} ta so'z ko'rsatilmoqda`;

  if (!unitItems.length) {
    $('study-list').innerHTML = `<p class="empty-msg">Mos so'z topilmadi.</p>`;
    return;
  }

  let html = '';
  for (const mod of appState.data.modules) {
    const group = unitItems.filter((i) => i.moduleId === mod.id);
    if (!group.length) continue;
    html += `<div class="study-mod-heading">${mod.icon} ${esc(mod.title)} (${group.length})</div>`;
    for (const item of group) {
      html += `
        <div class="study-item">
          <div class="study-item-top">
            <span class="study-item-term" lang="en">${esc(item.term)}</span>
            <button type="button" class="btn btn-outline btn-sm" data-speak="${esc(item.term)}" aria-label="${esc(item.term)} talaffuzini tinglash">🔊</button>
          </div>
          <div class="study-item-uz">${esc(item.uz)}</div>
          ${item.examples?.[0] ? `<p class="study-item-ex" lang="en">${esc(item.examples[0].en)}${item.examples[0].uz ? ` — <span lang="uz">${esc(item.examples[0].uz)}</span>` : ''}</p>` : ''}
        </div>
      `;
    }
  }
  $('study-list').innerHTML = html;
}

/* =====================================================================
 * BACKUP EXPORT / IMPORT
 * ===================================================================== */
function exportProgress() {
  const blob = new Blob([JSON.stringify(appState.progress, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jahongir-vocab-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Zaxira fayli yuklab olindi.');
}

function importProgress(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.history)) {
        throw new Error("Noto'g'ri format");
      }
      appState.progress = normalizeProgress(parsed);
      saveProgress();
      refreshDashboardAndGrids();
      showToast('Natijalar muvaffaqiyatli tiklandi!');
    } catch {
      showToast("Zaxira faylini o'qib bo'lmadi. To'g'ri JSON fayl tanlang.");
    }
  };
  reader.readAsText(file);
}

/* =====================================================================
 * EVENTS & BOOT
 * ===================================================================== */
function bindEvents() {
  // Brand home
  $('brand-home').addEventListener('click', (e) => {
    if (!$('quiz-view').hidden && appState.session && !appState.session.finished) {
      e.preventDefault();
      askConfirm(
        'Testdan chiqasizmi?',
        'Hozirgi test yakunlanmagan. Bosh sahifaga qaytsangiz natija saqlanmaydi.',
        'Ha, chiqish',
        () => { stopTimers(); appState.session = null; showView('hub'); }
      );
    } else {
      e.preventDefault();
      stopTimers();
      showView('hub');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });

  // Header jumps
  $('btn-jump-history').addEventListener('click', () => {
    if (!$('quiz-view').hidden && appState.session && !appState.session.finished) {
      showToast('Avval joriy testni yakunlang yoki chiqing.');
      return;
    }
    showView('hub');
    setTimeout(() => $('history-section').scrollIntoView({ behavior: 'smooth' }), 40);
  });

  $('btn-jump-mistakes').addEventListener('click', () => {
    if (!$('quiz-view').hidden && appState.session && !appState.session.finished) {
      showToast('Avval joriy testni yakunlang yoki chiqing.');
      return;
    }
    showView('hub');
    appState.activateTab('custom', false);
    setTimeout(() => $('mistake-bank-card').scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  });

  // Quick hero CTAs
  $('btn-quick-b1').addEventListener('click', () => openSetup({
    type: 'book', bookId: 'b1', badge: 'Destination B1',
    title: 'Destination B1 — Umumiy aralash test',
    subtitle: "B1 kitobidagi barcha 14 unitdan tasodifiy aralash savollar"
  }));
  $('btn-quick-b2').addEventListener('click', () => openSetup({
    type: 'book', bookId: 'b2', badge: 'Destination B2',
    title: 'Destination B2 — Umumiy aralash test',
    subtitle: "B2 kitobidagi barcha 14 unitdan tasodifiy aralash savollar"
  }));
  $('btn-quick-all').addEventListener('click', () => openSetup({
    type: 'book', bookId: 'all', badge: 'B1 + B2',
    title: 'Destination B1 & B2 — To‘liq aralash test',
    subtitle: "Har ikkala kitobdagi 28 unitdan tasodifiy aralash savollar"
  }));

  // Book filter & search in Units tab
  document.querySelectorAll('[data-book-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.unitBookFilter = btn.dataset.bookFilter;
      document.querySelectorAll('[data-book-filter]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderUnitsGrid();
    });
  });

  $('unit-search').addEventListener('input', (e) => {
    appState.unitSearchQuery = e.target.value;
    renderUnitsGrid();
  });

  // Modules book filter
  document.querySelectorAll('[data-mod-book]').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.modBookFilter = btn.dataset.modBook;
      document.querySelectorAll('[data-mod-book]').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderModulesGrid();
    });
  });

  // Delegated clicks for unit/module/theme cards + speak buttons
  document.addEventListener('click', (e) => {
    const speakBtn = e.target.closest('[data-speak]');
    if (speakBtn) {
      speakEnglish(speakBtn.dataset.speak);
      return;
    }

    const actionEl = e.target.closest('[data-action]');
    if (!actionEl) return;
    const act = actionEl.dataset.action;

    if (act === 'unit-test') {
      const u = appState.unitMap.get(actionEl.dataset.unitId);
      if (u) {
        openSetup({
          type: 'unit', unitId: u.id, bookId: u.bookId,
          badge: `${u.bookId.toUpperCase()} · Unit ${u.number}`,
          title: `Unit ${u.number}. ${u.title}`,
          subtitle: u.titleUz
        });
      }
    } else if (act === 'unit-study') {
      openStudyDialog(actionEl.dataset.unitId);
    } else if (act === 'module-test') {
      const m = appState.moduleMap.get(actionEl.dataset.moduleId);
      const book = appState.modBookFilter;
      if (m) {
        const bLabel = book === 'all' ? 'B1 + B2' : book.toUpperCase();
        openSetup({
          type: 'module', moduleId: m.id, bookId: book,
          badge: `Modul · ${bLabel}`,
          title: `${m.title} (${bLabel})`,
          subtitle: `${m.titleUz} — ${m.description}`
        });
      }
    } else if (act === 'theme-test') {
      const th = appState.themeMap.get(actionEl.dataset.themeId);
      if (th) {
        openSetup({
          type: 'theme', themeId: th.id, bookId: 'all',
          badge: 'Mavzu klasteri',
          title: th.title,
          subtitle: th.description
        });
      }
    }
  });

  // Mistake Bank
  $('btn-start-mistakes').addEventListener('click', () => {
    if (appState.progress.mistakeIds.length === 0) return;
    const count = Math.min(MAX_COUNT, Math.max(MIN_COUNT, appState.progress.mistakeIds.length));
    syncCountUI(count);
    openSetup({
      type: 'mistakes', bookId: 'all',
      badge: 'Xatolar banki',
      title: 'Xato qilingan so‘zlar testi',
      subtitle: "To'g'ri javob bergan so'zlaringiz xatolar bankidan o'chiriladi."
    });
  });

  $('btn-clear-mistakes').addEventListener('click', () => {
    askConfirm(
      'Xatolar bankini tozalaysizmi?',
      "Saqlangan barcha xato so'zlar ro'yxati o'chiriladi.",
      'Ha, tozalash',
      () => { appState.progress.mistakeIds = []; saveProgress(); refreshDashboardAndGrids(); showToast('Xatolar banki tozalandi.'); }
    );
  });

  // Custom builder
  $('custom-modules-list').addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    if (e.target.checked) appState.customModuleIds.add(e.target.value);
    else appState.customModuleIds.delete(e.target.value);
    updateCustomCount();
  });

  for (const boxId of ['custom-units-b1', 'custom-units-b2']) {
    $(boxId).addEventListener('change', (e) => {
      if (e.target.type !== 'checkbox') return;
      if (e.target.checked) appState.customUnitIds.add(e.target.value);
      else appState.customUnitIds.delete(e.target.value);
      updateCustomCount();
    });
  }

  $('btn-mod-all').addEventListener('click', () => {
    appState.customModuleIds = new Set(appState.data.modules.map((m) => m.id));
    renderCustomBuilder();
  });
  $('btn-mod-none').addEventListener('click', () => {
    appState.customModuleIds.clear();
    renderCustomBuilder();
  });
  $('btn-unit-b1').addEventListener('click', () => {
    appState.customUnitIds = new Set(appState.data.units.filter((u) => u.bookId === 'b1').map((u) => u.id));
    renderCustomBuilder();
  });
  $('btn-unit-b2').addEventListener('click', () => {
    appState.customUnitIds = new Set(appState.data.units.filter((u) => u.bookId === 'b2').map((u) => u.id));
    renderCustomBuilder();
  });
  $('btn-unit-all').addEventListener('click', () => {
    appState.customUnitIds = new Set(appState.data.units.map((u) => u.id));
    renderCustomBuilder();
  });
  $('btn-unit-none').addEventListener('click', () => {
    appState.customUnitIds.clear();
    renderCustomBuilder();
  });

  $('btn-open-custom-setup').addEventListener('click', () => {
    openSetup({
      type: 'custom', bookId: 'all',
      unitIds: new Set(appState.customUnitIds),
      moduleIds: new Set(appState.customModuleIds),
      badge: 'Maxsus test',
      title: `Maxsus test (${appState.customUnitIds.size} unit)`,
      subtitle: `${appState.customModuleIds.size} ta modul · Tanlangan so'zlar asosida aralash test`
    });
  });

  // Setup View controls
  $('btn-setup-back').addEventListener('click', () => showView('hub'));
  $('btn-setup-study').addEventListener('click', () => {
    if (appState.setupScope?.type === 'unit') openStudyDialog(appState.setupScope.unitId);
  });

  $('setup-module-chips').addEventListener('change', (e) => {
    if (e.target.type !== 'checkbox') return;
    if (e.target.checked) appState.setupModuleIds.add(e.target.value);
    else appState.setupModuleIds.delete(e.target.value);
    syncSetupPoolUI();
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => syncCountUI(btn.dataset.count));
  });
  $('count-range').addEventListener('input', (e) => syncCountUI(e.target.value));
  $('setup-form').addEventListener('change', (e) => {
    if (e.target.name === 'format' || e.target.name === 'mode') syncSetupPoolUI();
  });

  $('setup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const pool = getActiveSetupPool();
    if (pool.length < 4) {
      showToast("Kamida 4 ta so'z bo'lishi kerak.");
      return;
    }
    startSession({
      scope: appState.setupScope,
      pool,
      count: clampCount($('count-range').value),
      format: getSetupFormat(),
      mode: getSetupMode(),
      autoNext: $('auto-next').checked
    });
  });

  // Quiz controls
  $('options-list').addEventListener('click', (e) => {
    const btn = e.target.closest('.opt-btn');
    if (btn && !btn.disabled) selectOption(Number(btn.dataset.opt));
  });

  $('btn-speak-question').addEventListener('click', () => {
    const s = appState.session;
    if (!s) return;
    const item = s.items[s.currentIndex];
    speakEnglish(item.format === 'context' && item.chosenIndex !== null ? item.example?.en || item.term : item.term);
  });

  $('btn-prev').addEventListener('click', () => {
    const s = appState.session;
    if (!s || s.currentIndex === 0) return;
    clearTimeout(appState.autoNextId);
    s.currentIndex--;
    renderCurrentQuestion(true);
  });

  $('btn-next').addEventListener('click', () => {
    const s = appState.session;
    if (!s) return;
    clearTimeout(appState.autoNextId);
    if (s.currentIndex < s.items.length - 1) {
      s.currentIndex++;
      renderCurrentQuestion(true);
    } else {
      requestFinish();
    }
  });

  $('btn-finish').addEventListener('click', requestFinish);

  $('btn-exit-quiz').addEventListener('click', () => {
    askConfirm(
      'Testdan chiqasizmi?',
      'Hozirgi test yakunlanmagan. Chiqsangiz natija saqlanmaydi.',
      'Ha, chiqish',
      () => { stopTimers(); appState.session = null; showView('hub'); }
    );
  });

  $('btn-toggle-map').addEventListener('click', () => {
    const map = $('question-map');
    const isHidden = map.hidden;
    map.hidden = !isHidden;
    $('btn-toggle-map').setAttribute('aria-expanded', isHidden ? 'true' : 'false');
  });

  $('question-map-grid').addEventListener('click', (e) => {
    const btn = e.target.closest('.map-btn');
    if (!btn || !appState.session) return;
    clearTimeout(appState.autoNextId);
    appState.session.currentIndex = Number(btn.dataset.idx);
    renderCurrentQuestion(true);
  });

  // Keyboard shortcuts during quiz
  document.addEventListener('keydown', (e) => {
    if ($('quiz-view').hidden || !appState.session || appState.session.finished) return;
    if ($('confirm-dialog').open || $('study-dialog').open) return;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;

    const k = e.key.toLowerCase();
    if (k === '1' || k === 'a') selectOption(0);
    else if (k === '2' || k === 'b') selectOption(1);
    else if (k === '3' || k === 'c') selectOption(2);
    else if (k === '4' || k === 'd') selectOption(3);
    else if (e.key === 'ArrowRight') $('btn-next').click();
    else if (e.key === 'ArrowLeft') $('btn-prev').click();
  });

  // Result controls
  $('btn-restart-fresh').addEventListener('click', () => {
    const s = appState.session;
    if (!s) return;
    const pool = getItemsForScope(s.scope, s.scope.type === 'module' || s.scope.type === 'custom' || s.scope.type === 'mistakes' ? null : appState.setupModuleIds);
    startSession({
      scope: s.scope,
      pool: pool.length >= 4 ? pool : getItemsForScope(s.scope, null),
      count: s.items.length,
      format: s.format,
      mode: s.mode,
      autoNext: s.autoNext
    });
  });

  $('btn-retry-wrong').addEventListener('click', () => {
    const s = appState.session;
    if (!s) return;
    const missed = s.items
      .filter((x) => x.chosenIndex !== x.correctIndex)
      .map((x) => {
        const rawItem = appState.itemMap.get(x.itemId);
        return rawItem ? buildQuestionObj(rawItem, x.format) : null;
      })
      .filter(Boolean);
    if (!missed.length) return;
    startSession({
      scope: s.scope,
      pool: [],
      count: missed.length,
      format: s.format,
      mode: 'practice',
      autoNext: false,
      customItems: shuffle(missed),
      isRetry: true
    });
  });

  $('btn-back-hub').addEventListener('click', () => showView('hub'));

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.reviewFilter = btn.dataset.filter;
      document.querySelectorAll('.filter-btn').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderReviewList();
    });
  });

  // History export / import / clear
  $('btn-export-data').addEventListener('click', exportProgress);
  $('input-import-data').addEventListener('change', (e) => {
    importProgress(e.target.files?.[0]);
    e.target.value = '';
  });
  $('btn-clear-history').addEventListener('click', () => {
    askConfirm(
      'Barcha natijalarni o‘chirasizmi?',
      "Qurilmada saqlangan test tarixi, eng yuqori ballar va xatolar banki butunlay o'chiriladi.",
      'Ha, o‘chirish',
      () => {
        appState.progress = createEmptyProgress();
        saveProgress();
        refreshDashboardAndGrids();
        showToast('Tarix tozalandi.');
      }
    );
  });

  // Study Dialog controls
  $('study-search').addEventListener('input', (e) => {
    appState.studyQuery = e.target.value;
    renderStudyList();
  });
  $('study-module-filters').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-study-mod]');
    if (!btn) return;
    appState.studyModuleFilter = btn.dataset.studyMod;
    renderStudyFilters();
    renderStudyList();
  });
  $('btn-study-start-test').addEventListener('click', () => {
    const uid = appState.studyUnitId;
    $('study-dialog').close();
    const u = appState.unitMap.get(uid);
    if (u) {
      openSetup({
        type: 'unit', unitId: u.id, bookId: u.bookId,
        badge: `${u.bookId.toUpperCase()} · Unit ${u.number}`,
        title: `Unit ${u.number}. ${u.title}`,
        subtitle: u.titleUz
      });
    }
  });

  $('btn-retry-load').addEventListener('click', loadVocabularyData);
}

async function loadVocabularyData() {
  showView('load');
  $('btn-retry-load').hidden = true;
  $('load-state-text').textContent = "Destination B1 & B2 lug'at bazasi yuklanmoqda…";

  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    appState.data = data;
    appState.unitMap = new Map(data.units.map((u) => [u.id, u]));
    appState.moduleMap = new Map(data.modules.map((m) => [m.id, m]));
    appState.themeMap = new Map(data.themes.map((t) => [t.id, t]));
    appState.itemMap = new Map(data.items.map((i) => [i.id, i]));

    // Default custom builder selection: first 3 B1 units
    if (appState.customUnitIds.size === 0) {
      data.units.slice(0, 3).forEach((u) => appState.customUnitIds.add(u.id));
    }

    renderCustomBuilder();
    syncCountUI(30);
    showView('hub');
  } catch (err) {
    $('load-state-text').textContent = `Lug'at bazasini yuklab bo'lmadi (${err.message}). Internetni tekshirib qayta urinib ko'ring.`;
    $('btn-retry-load').hidden = false;
  }
}

/* Init */
appState.progress = loadProgress();
setupThemeToggle();
setupDialogs();
setupTabs();
bindEvents();
loadVocabularyData();
