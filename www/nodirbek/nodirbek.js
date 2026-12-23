/**
 * Nodirbek Interactive Shuffled Test Engine
 * Supports:
 * - Hub page (/nodirbek)
 * - Anatomiya dedicated page (/nodirbek/anatomiya, Uzbek UI, 400 questions)
 * - English dedicated page (/nodirbek/english, English UI, 300 questions)
 * Freshly shuffles both question order and A/B/C/D answer choices on every attempt.
 */

const DATA_URL = '/nodirbek/tests-data.json';
const HISTORY_KEY = 'nodirbek_test_history_v1';
const LETTERS = ['A', 'B', 'C', 'D'];
const MIN_COUNT = 20;
const MAX_COUNT = 50;

const pageType = document.body.dataset.page || 'quiz';
const pageSubject = document.body.dataset.subject || 'anatomiya';
const uiLang = document.body.dataset.uiLang === 'en' ? 'en' : 'uz';

const I18N = {
  uz: {
    locale: 'uz-UZ',
    countPill: (n) => `${n} ta savol`,
    subjectBadgeCount: (n) => `${n} ta savol`,
    hubAnatCount: (n) => `${n} ta savol`,
    hubEngCount: (n) => `${n} questions`,
    loading: 'Savollar bazasi yuklanmoqda…',
    loadError: (msg) => `Testlar bazasini yuklab bo'lmadi (${msg}). Internetni tekshirib qayta urinib ko'ring.`,
    subjectLabel: (id) => (id === 'ingliz-tili' ? 'English Test' : 'Anatomiya'),
    modeLabel: (mode) => (mode === 'exam' ? 'Imtihon' : 'Mashq'),
    retryTitlePrefix: 'Xatolar ustida',
    quizDocTitle: (label) => `${label} testi | Nodirbek`,
    setupDocTitle: () => 'Anatomiya testi — Aralash savollar | Nodirbek',
    resultDocTitle: () => 'Test natijasi | Nodirbek',
    questionCounter: (cur, total) => `Savol ${cur} / ${total}`,
    originBadge: (id) => `Baza #${id}`,
    mapBtnLabel: (idx, status) => `Savol ${idx}, ${status}`,
    mapStatus: {
      unanswered: 'javobsiz',
      current: 'joriy',
      correct: "to'g'ri",
      wrong: 'xato',
      answered: 'belgilangan'
    },
    livePractice: (ans, total, ok, err) => `
      <span>Javob berilgan: ${ans}/${total}</span>
      <span class="score-good">✓ To'g'ri: ${ok}</span>
      <span class="score-low">✕ Xato: ${err}</span>
    `,
    liveExam: (ans, total) => `
      <span>Belgilangan: ${ans} / ${total}</span>
      <span>Qolgan: ${total - ans}</span>
    `,
    feedbackOk: (letter, text) => `✓ To'g'ri javob! (${letter}: ${text})`,
    feedbackErr: (letter, text) => `✕ Xato. To'g'ri javob — ${letter}: ${text}`,
    announceStart: (n) => `${n} ta savoldan iborat test boshlandi.`,
    announceCorrect: () => "To'g'ri javob",
    announceWrong: (letter) => `Xato. To'g'ri javob ${letter}`,
    announcePicked: (letter) => `${letter} varianti tanlandi`,
    announceFinish: (pct, total, ok) => `Test yakunlandi. Natija: ${pct} foiz, ${total} tadan ${ok} ta to'g'ri.`,
    nextBtn: 'Keyingi →',
    finishLastBtn: 'Yakunlash →',
    retryWrongBtn: (n) => `❌ Xatolarni qayta ishlash (${n} ta)`,
    finishDialogTitle: 'Testni yakunlaysizmi?',
    finishDialogMsg: (n) => `Hali ${n} ta savolga javob belgilanmagan. Shunday bo'lsa ham natijani ko'rmoqchimisiz?`,
    finishDialogOk: 'Ha, yakunlash',
    exitDialogTitle: 'Testdan chiqasizmi?',
    exitDialogMsg: "Hozirgi test yakunlanmagan. Bosh sahifaga qaytsangiz natija saqlanmaydi.",
    exitDialogOk: 'Ha, chiqish',
    clearHistoryTitle: 'Tarixni tozalaysizmi?',
    clearHistoryMsg: "Ushbu fan bo'yicha saqlangan barcha natijalar qurilmadan o'chiriladi.",
    clearHistoryOk: 'Ha, tozalash',
    historyEmpty: "Hali tugallangan Anatomiya testlari yo'q. Birinchi testni boshlang!",
    hubHistoryEmpty: "Hali tugallangan testlar yo'q. Yuqoridagi fanlardan birini tanlang!",
    sumAttempts: 'Urinish',
    sumAvg: "O'rtacha",
    sumBest: 'Eng yuqori',
    gradeGreat: { title: "A'lo natija! Barakalla!", sub: 'Siz mavzuni juda puxta egallagansiz.' },
    gradeGood: { title: 'Yaxshi natija!', sub: 'Yana biroz mashq qilsangiz, 100% ga erishasiz.' },
    gradeMid: { title: 'Qoniqarli natija', sub: 'Xato qilgan savollaringizni qayta ishlab mustahkamlang.' },
    gradeLow: { title: "Qayta urinib ko'ring", sub: "Xatolar tahlilini ko'rib chiqib, yana bir bor mashq qiling." },
    resultSubPrefix: (subj, total) => `${subj} · ${total} ta savol.`,
    reviewEmpty: "Bu filtr bo'yicha savollar topilmadi.",
    reviewSkipped: '○ Belgilanmagan',
    reviewCorrect: "✓ To'g'ri",
    reviewWrong: '✕ Xato',
    reviewYourSkipped: 'Sizning javobingiz: belgilanmagan',
    reviewYourOk: (l, t) => `✓ Sizning javobingiz: ${l}) ${t}`,
    reviewYourBad: (l, t) => `✕ Sizning javobingiz: ${l}) ${t}`,
    reviewRight: (l, t) => `✓ To'g'ri javob: ${l}) ${t}`
  },
  en: {
    locale: 'en-US',
    countPill: (n) => `${n} questions`,
    subjectBadgeCount: (n) => `${n} English Questions`,
    hubAnatCount: (n) => `${n} ta savol`,
    hubEngCount: (n) => `${n} questions`,
    loading: 'Loading English question bank…',
    loadError: (msg) => `Could not load test data (${msg}). Please check your connection and try again.`,
    subjectLabel: (id) => (id === 'ingliz-tili' ? 'English Test' : 'Anatomiya'),
    modeLabel: (mode) => (mode === 'exam' ? 'Exam' : 'Practice'),
    retryTitlePrefix: 'Mistake Review',
    quizDocTitle: (label) => `${label} | Nodirbek`,
    setupDocTitle: () => 'English Test — Shuffled Quiz | Nodirbek',
    resultDocTitle: () => 'Test Results | Nodirbek',
    questionCounter: (cur, total) => `Question ${cur} / ${total}`,
    originBadge: (id) => `Bank #${id}`,
    mapBtnLabel: (idx, status) => `Question ${idx}, ${status}`,
    mapStatus: {
      unanswered: 'unanswered',
      current: 'current',
      correct: 'correct',
      wrong: 'wrong',
      answered: 'answered'
    },
    livePractice: (ans, total, ok, err) => `
      <span>Answered: ${ans}/${total}</span>
      <span class="score-good">✓ Correct: ${ok}</span>
      <span class="score-low">✕ Wrong: ${err}</span>
    `,
    liveExam: (ans, total) => `
      <span>Answered: ${ans} / ${total}</span>
      <span>Remaining: ${total - ans}</span>
    `,
    feedbackOk: (letter, text) => `✓ Correct! (${letter}: ${text})`,
    feedbackErr: (letter, text) => `✕ Incorrect. Correct answer — ${letter}: ${text}`,
    announceStart: (n) => `Test started with ${n} shuffled questions.`,
    announceCorrect: () => 'Correct answer',
    announceWrong: (letter) => `Incorrect. The correct answer is ${letter}`,
    announcePicked: (letter) => `Selected option ${letter}`,
    announceFinish: (pct, total, ok) => `Test complete. Score: ${pct} percent, ${ok} out of ${total} correct.`,
    nextBtn: 'Next →',
    finishLastBtn: 'Finish →',
    retryWrongBtn: (n) => `❌ Practice Mistakes (${n})`,
    finishDialogTitle: 'Finish test?',
    finishDialogMsg: (n) => `You still have ${n} unanswered question${n === 1 ? '' : 's'}. Do you want to finish and see your results?`,
    finishDialogOk: 'Yes, finish',
    exitDialogTitle: 'Exit test?',
    exitDialogMsg: 'Your current test progress will not be saved if you exit now.',
    exitDialogOk: 'Yes, exit',
    clearHistoryTitle: 'Clear history?',
    clearHistoryMsg: 'All saved English test results on this device will be permanently removed.',
    clearHistoryOk: 'Yes, clear',
    historyEmpty: 'No completed English tests yet. Start your first test!',
    hubHistoryEmpty: 'No completed tests yet.',
    sumAttempts: 'Attempts',
    sumAvg: 'Average',
    sumBest: 'Best',
    gradeGreat: { title: 'Excellent work!', sub: 'You have mastered these questions.' },
    gradeGood: { title: 'Great job!', sub: 'A little more practice will get you to 100%.' },
    gradeMid: { title: 'Good effort', sub: 'Review the missed questions to strengthen your score.' },
    gradeLow: { title: 'Keep practicing', sub: 'Check the answer review below and try another shuffled set.' },
    resultSubPrefix: (subj, total) => `${subj} · ${total} questions.`,
    reviewEmpty: 'No questions match this filter.',
    reviewSkipped: '○ Unanswered',
    reviewCorrect: '✓ Correct',
    reviewWrong: '✕ Wrong',
    reviewYourSkipped: 'Your answer: unanswered',
    reviewYourOk: (l, t) => `✓ Your answer: ${l}) ${t}`,
    reviewYourBad: (l, t) => `✕ Your answer: ${l}) ${t}`,
    reviewRight: (l, t) => `✓ Correct answer: ${l}) ${t}`
  }
};

const t = I18N[uiLang];

const state = {
  subjects: new Map(),
  session: null,
  timerId: null,
  autoNextId: null,
  reviewFilter: 'all',
  confirmCallback: null
};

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
    return new Date(iso).toLocaleString(t.locale, {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistoryEntry(entry) {
  const list = loadHistory();
  list.unshift(entry);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // Ignore storage quota errors
  }
}

/* =====================================================================
 * HUB PAGE (/nodirbek)
 * ===================================================================== */
async function initHubPage() {
  const anatBadge = document.getElementById('hub-anat-count');
  const engBadge = document.getElementById('hub-eng-count');
  const sumEl = document.getElementById('hub-history-summary');
  const listEl = document.getElementById('hub-history-list');

  const history = loadHistory();
  if (history.length > 0 && sumEl && listEl) {
    const totalAttempts = history.length;
    const avgPct = Math.round(history.reduce((s, x) => s + (x.percent || 0), 0) / totalAttempts);
    const bestPct = Math.max(...history.map((x) => x.percent || 0));
    sumEl.hidden = false;
    sumEl.innerHTML = `
      <div class="sum-box"><strong>${totalAttempts}</strong><span>${t.sumAttempts}</span></div>
      <div class="sum-box"><strong>${avgPct}%</strong><span>${t.sumAvg}</span></div>
      <div class="sum-box"><strong>${bestPct}%</strong><span>${t.sumBest}</span></div>
    `;
    listEl.innerHTML = history.slice(0, 8).map((item) => {
      const cls = item.percent >= 80 ? 'score-good' : item.percent >= 55 ? 'score-mid' : 'score-low';
      const sLabel = item.subject === 'ingliz-tili' ? '📘 English Test' : '🩺 Anatomiya';
      const mLabel = item.subject === 'ingliz-tili'
        ? (item.mode === 'exam' ? 'Exam' : 'Practice')
        : (item.mode === 'exam' ? 'Imtihon' : 'Mashq');
      return `
        <div class="history-item">
          <div class="hi-left">
            <strong>${esc(sLabel)} · ${esc(mLabel)}</strong>
            <small>${esc(formatDate(item.timestamp))} · ⏱ ${esc(formatDuration(item.durationSec || 0))}</small>
          </div>
          <div class="hi-score">
            <strong class="${cls}">${item.percent}%</strong>
            <small>${item.correct} / ${item.count}</small>
          </div>
        </div>
      `;
    }).join('');
  }

  try {
    const res = await fetch(DATA_URL, { cache: 'no-cache' });
    if (!res.ok) return;
    const data = await res.json();
    const anat = data.subjects?.find((s) => s.id === 'anatomiya');
    const eng = data.subjects?.find((s) => s.id === 'ingliz-tili');
    if (anat && anatBadge) anatBadge.textContent = t.hubAnatCount(anat.questions.length);
    if (eng && engBadge) engBadge.textContent = t.hubEngCount(eng.questions.length);
  } catch {
    // Fallback counts already shown in HTML
  }
}

/* =====================================================================
 * QUIZ PAGES (/nodirbek/anatomiya & /nodirbek/english)
 * ===================================================================== */
function initQuizPage() {
  const el = {
    loadState: document.getElementById('load-state'),
    loadStateText: document.getElementById('load-state-text'),
    btnRetryLoad: document.getElementById('btn-retry-load'),
    setupView: document.getElementById('setup-view'),
    quizView: document.getElementById('quiz-view'),
    resultView: document.getElementById('result-view'),
    setupForm: document.getElementById('setup-form'),
    countRange: document.getElementById('count-range'),
    countOutput: document.getElementById('count-output'),
    autoNextWrap: document.getElementById('auto-next-wrap'),
    autoNext: document.getElementById('auto-next'),
    statSubjectBadge: document.getElementById('stat-subject-badge'),
    historySection: document.getElementById('history-section'),
    historySummary: document.getElementById('history-summary'),
    historyList: document.getElementById('history-list'),
    btnClearHistory: document.getElementById('btn-clear-history'),
    btnJumpHistory: document.getElementById('btn-jump-history'),
    brandHome: document.getElementById('brand-home'),
    quizSubjectBadge: document.getElementById('quiz-subject-badge'),
    quizCounter: document.getElementById('quiz-counter'),
    quizTimer: document.getElementById('quiz-timer'),
    quizProgress: document.getElementById('quiz-progress'),
    quizLiveScore: document.getElementById('quiz-live-score'),
    btnToggleMap: document.getElementById('btn-toggle-map'),
    questionMap: document.getElementById('question-map'),
    questionMapGrid: document.getElementById('question-map-grid'),
    btnExitQuiz: document.getElementById('btn-exit-quiz'),
    qItemSubject: document.getElementById('q-item-subject'),
    qItemOrigin: document.getElementById('q-item-origin'),
    questionText: document.getElementById('question-text'),
    optionsList: document.getElementById('options-list'),
    instantFeedback: document.getElementById('instant-feedback'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnFinish: document.getElementById('btn-finish'),
    resultGradeBadge: document.getElementById('result-grade-badge'),
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resCorrect: document.getElementById('res-correct'),
    resWrong: document.getElementById('res-wrong'),
    resSkipped: document.getElementById('res-skipped'),
    resTime: document.getElementById('res-time'),
    btnRestartFresh: document.getElementById('btn-restart-fresh'),
    btnRetryWrong: document.getElementById('btn-retry-wrong'),
    btnBackSetup: document.getElementById('btn-back-setup'),
    reviewList: document.getElementById('review-list'),
    confirmDialog: document.getElementById('confirm-dialog'),
    confirmTitle: document.getElementById('confirm-title'),
    confirmMessage: document.getElementById('confirm-message'),
    confirmOkBtn: document.getElementById('confirm-ok-btn'),
    liveStatus: document.getElementById('live-status')
  };

  function announce(msg) {
    if (!el.liveStatus) return;
    el.liveStatus.textContent = '';
    setTimeout(() => { el.liveStatus.textContent = msg; }, 40);
  }

  function setupDialogFallback() {
    if (!el.confirmDialog) return;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      el.confirmDialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, el.confirmDialog);
      });
      el.confirmDialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, el.confirmDialog)) {
          el.confirmDialog.close();
        }
      });
    }

    el.confirmDialog.addEventListener('close', () => {
      const val = el.confirmDialog.returnValue;
      el.confirmDialog.returnValue = '';
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      if (val === 'confirm' && typeof cb === 'function') {
        cb();
      }
    });
  }

  function askConfirm(title, message, okLabel, onConfirm) {
    el.confirmTitle.textContent = title;
    el.confirmMessage.textContent = message;
    el.confirmOkBtn.textContent = okLabel;
    state.confirmCallback = onConfirm;
    if (typeof el.confirmDialog.showModal === 'function') {
      el.confirmDialog.showModal();
    } else if (window.confirm(`${title}\n\n${message}`)) {
      state.confirmCallback = null;
      onConfirm();
    }
  }

  function renderHistory() {
    const list = loadHistory().filter((x) => x.subject === pageSubject);
    if (list.length === 0) {
      el.historySummary.hidden = true;
      el.btnClearHistory.hidden = true;
      el.historyList.innerHTML = `<p class="empty-msg">${esc(t.historyEmpty)}</p>`;
      return;
    }

    const totalAttempts = list.length;
    const avgPct = Math.round(list.reduce((sum, x) => sum + (x.percent || 0), 0) / totalAttempts);
    const bestPct = Math.max(...list.map((x) => x.percent || 0));

    el.historySummary.hidden = false;
    el.btnClearHistory.hidden = false;
    el.historySummary.innerHTML = `
      <div class="sum-box"><strong>${totalAttempts}</strong><span>${t.sumAttempts}</span></div>
      <div class="sum-box"><strong>${avgPct}%</strong><span>${t.sumAvg}</span></div>
      <div class="sum-box"><strong>${bestPct}%</strong><span>${t.sumBest}</span></div>
    `;

    el.historyList.innerHTML = list.slice(0, 10).map((item) => {
      const cls = item.percent >= 80 ? 'score-good' : item.percent >= 55 ? 'score-mid' : 'score-low';
      return `
        <div class="history-item">
          <div class="hi-left">
            <strong>${esc(t.subjectLabel(item.subject))} · ${esc(t.modeLabel(item.mode))}</strong>
            <small>${esc(formatDate(item.timestamp))} · ⏱ ${esc(formatDuration(item.durationSec || 0))}</small>
          </div>
          <div class="hi-score">
            <strong class="${cls}">${item.percent}%</strong>
            <small>${item.correct} / ${item.count}</small>
          </div>
        </div>
      `;
    }).join('');
  }

  function setView(viewName) {
    el.loadState.hidden = viewName !== 'load';
    el.setupView.hidden = viewName !== 'setup';
    el.quizView.hidden = viewName !== 'quiz';
    el.resultView.hidden = viewName !== 'result';

    if (viewName === 'setup') {
      document.title = t.setupDocTitle();
      renderHistory();
    } else if (viewName === 'quiz') {
      document.title = t.quizDocTitle(t.subjectLabel(pageSubject));
    } else if (viewName === 'result') {
      document.title = t.resultDocTitle();
    }
  }

  function syncCountUI(val) {
    const count = clampCount(val);
    el.countRange.value = String(count);
    el.countOutput.textContent = t.countPill(count);
    document.querySelectorAll('.preset-btn').forEach((btn) => {
      const active = Number(btn.dataset.count) === count;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function getSelectedMode() {
    const checked = el.setupForm.querySelector('input[name="mode"]:checked');
    return checked ? checked.value : 'practice';
  }

  function syncModeUI() {
    el.autoNextWrap.hidden = getSelectedMode() !== 'practice';
  }

  function buildPreparedQuestion(subj, rawQ) {
    const shuffledOpts = shuffle(rawQ.options.map((text, idx) => ({
      text,
      isCorrect: idx === rawQ.answer
    })));
    const correctIndex = shuffledOpts.findIndex((o) => o.isCorrect);
    return {
      subjectId: subj.id,
      subjectTitle: t.subjectLabel(subj.id),
      lang: subj.lang || uiLang,
      originId: rawQ.id,
      q: rawQ.q,
      options: shuffledOpts.map((o) => o.text),
      correctIndex,
      chosenIndex: null
    };
  }

  function pickQuestions(count) {
    const subj = state.subjects.get(pageSubject);
    if (!subj) return [];
    const safeCount = Math.min(subj.questions.length, clampCount(count));
    return shuffle(subj.questions)
      .slice(0, safeCount)
      .map((q) => buildPreparedQuestion(subj, q));
  }

  function stopTimers() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
    if (state.autoNextId) {
      clearTimeout(state.autoNextId);
      state.autoNextId = null;
    }
  }

  function startTimer() {
    stopTimers();
    const update = () => {
      if (!state.session || state.session.finished) return;
      const elapsed = Math.floor((Date.now() - state.session.startedAt) / 1000);
      el.quizTimer.textContent = formatDuration(elapsed);
    };
    update();
    state.timerId = setInterval(update, 1000);
  }

  function startSession({ count, mode, autoNext, customItems = null, isRetry = false }) {
    const items = customItems || pickQuestions(count);
    if (!items.length) return;

    state.session = {
      subject: pageSubject,
      mode,
      autoNext: Boolean(autoNext),
      isRetry,
      items,
      currentIndex: 0,
      startedAt: Date.now(),
      durationSec: 0,
      finished: false
    };

    el.questionMap.hidden = true;
    el.btnToggleMap.setAttribute('aria-expanded', 'false');
    el.quizSubjectBadge.textContent = isRetry
      ? `${t.retryTitlePrefix} (${t.subjectLabel(pageSubject)})`
      : t.subjectLabel(pageSubject);

    el.quizProgress.max = items.length;
    startTimer();
    setView('quiz');
    renderCurrentQuestion(true);
    announce(t.announceStart(items.length));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderQuestionMap() {
    const s = state.session;
    if (!s) return;
    el.questionMapGrid.innerHTML = s.items.map((item, idx) => {
      const classes = ['map-btn'];
      let statusKey = 'unanswered';
      if (idx === s.currentIndex) {
        classes.push('is-current');
        statusKey = 'current';
      }
      if (item.chosenIndex !== null) {
        if (s.mode === 'practice') {
          const ok = item.chosenIndex === item.correctIndex;
          classes.push(ok ? 'is-correct' : 'is-wrong');
          statusKey = ok ? 'correct' : 'wrong';
        } else {
          classes.push('is-answered');
          statusKey = 'answered';
        }
      }
      return `<button type="button" class="${classes.join(' ')}" data-idx="${idx}" aria-label="${esc(t.mapBtnLabel(idx + 1, t.mapStatus[statusKey]))}" ${idx === s.currentIndex ? 'aria-current="step"' : ''}>${idx + 1}</button>`;
    }).join('');
  }

  function updateLiveScore() {
    const s = state.session;
    if (!s) return;
    const total = s.items.length;
    const answered = s.items.filter((x) => x.chosenIndex !== null).length;

    el.quizProgress.value = s.mode === 'practice' ? answered : Math.max(answered, s.currentIndex + 1);

    if (s.mode === 'practice') {
      const correct = s.items.filter((x) => x.chosenIndex !== null && x.chosenIndex === x.correctIndex).length;
      const wrong = answered - correct;
      el.quizLiveScore.innerHTML = t.livePractice(answered, total, correct, wrong);
    } else {
      el.quizLiveScore.innerHTML = t.liveExam(answered, total);
    }
  }

  function renderCurrentQuestion(moveFocus = false) {
    const s = state.session;
    if (!s) return;
    const item = s.items[s.currentIndex];
    const total = s.items.length;

    el.quizCounter.textContent = t.questionCounter(s.currentIndex + 1, total);
    el.qItemSubject.textContent = item.subjectTitle;
    el.qItemOrigin.textContent = t.originBadge(item.originId);

    el.questionText.setAttribute('lang', item.lang);
    el.questionText.textContent = item.q;

    const isLocked = s.mode === 'practice' && item.chosenIndex !== null;

    el.optionsList.innerHTML = item.options.map((optText, idx) => {
      const classes = ['opt-btn'];
      let stateIcon = '';
      if (item.chosenIndex !== null) {
        if (s.mode === 'practice') {
          if (idx === item.correctIndex) {
            classes.push('is-correct');
            stateIcon = '✓';
          } else if (idx === item.chosenIndex) {
            classes.push('is-wrong');
            stateIcon = '✕';
          } else {
            classes.push('is-dim');
          }
        } else if (idx === item.chosenIndex) {
          classes.push('is-selected');
          stateIcon = '●';
        }
      }

      return `
        <button type="button" class="${classes.join(' ')}" data-opt="${idx}" lang="${esc(item.lang)}" ${isLocked ? 'disabled' : ''} aria-pressed="${item.chosenIndex === idx ? 'true' : 'false'}">
          <span class="opt-letter" aria-hidden="true">${LETTERS[idx] || idx + 1}</span>
          <span class="opt-text">${esc(optText)}</span>
          <span class="opt-state" aria-hidden="true">${stateIcon}</span>
        </button>
      `;
    }).join('');

    if (s.mode === 'practice' && item.chosenIndex !== null) {
      const ok = item.chosenIndex === item.correctIndex;
      const rightLetter = LETTERS[item.correctIndex] || '';
      const rightText = item.options[item.correctIndex];
      el.instantFeedback.hidden = false;
      el.instantFeedback.className = `instant-feedback ${ok ? 'fb-ok' : 'fb-err'}`;
      el.instantFeedback.textContent = ok
        ? t.feedbackOk(rightLetter, rightText)
        : t.feedbackErr(rightLetter, rightText);
    } else {
      el.instantFeedback.hidden = true;
      el.instantFeedback.textContent = '';
    }

    el.btnPrev.disabled = s.currentIndex === 0;
    el.btnNext.textContent = s.currentIndex === total - 1 ? t.finishLastBtn : t.nextBtn;

    updateLiveScore();
    renderQuestionMap();

    if (moveFocus) {
      el.questionText.focus({ preventScroll: true });
    }
  }

  function selectOption(optIdx) {
    const s = state.session;
    if (!s || s.finished) return;
    const item = s.items[s.currentIndex];
    if (optIdx < 0 || optIdx >= item.options.length) return;
    if (s.mode === 'practice' && item.chosenIndex !== null) return;

    if (state.autoNextId) {
      clearTimeout(state.autoNextId);
      state.autoNextId = null;
    }

    item.chosenIndex = optIdx;
    renderCurrentQuestion(false);

    if (s.mode === 'practice') {
      const ok = optIdx === item.correctIndex;
      announce(ok ? t.announceCorrect() : t.announceWrong(LETTERS[item.correctIndex]));
      if (ok && s.autoNext && s.currentIndex < s.items.length - 1) {
        state.autoNextId = setTimeout(() => {
          if (state.session === s && !s.finished && s.currentIndex < s.items.length - 1) {
            s.currentIndex++;
            renderCurrentQuestion(true);
          }
        }, 900);
      }
    } else {
      announce(t.announcePicked(LETTERS[optIdx]));
    }
  }

  function goToNext() {
    const s = state.session;
    if (!s || s.finished) return;
    if (state.autoNextId) {
      clearTimeout(state.autoNextId);
      state.autoNextId = null;
    }
    if (s.currentIndex < s.items.length - 1) {
      s.currentIndex++;
      renderCurrentQuestion(true);
    } else {
      requestFinish();
    }
  }

  function goToPrev() {
    const s = state.session;
    if (!s || s.finished || s.currentIndex === 0) return;
    if (state.autoNextId) {
      clearTimeout(state.autoNextId);
      state.autoNextId = null;
    }
    s.currentIndex--;
    renderCurrentQuestion(true);
  }

  function requestFinish() {
    const s = state.session;
    if (!s || s.finished) return;
    const unanswered = s.items.filter((x) => x.chosenIndex === null).length;
    if (unanswered > 0) {
      askConfirm(
        t.finishDialogTitle,
        t.finishDialogMsg(unanswered),
        t.finishDialogOk,
        finishSession
      );
    } else {
      finishSession();
    }
  }

  function finishSession() {
    const s = state.session;
    if (!s || s.finished) return;
    stopTimers();
    s.finished = true;
    s.durationSec = Math.floor((Date.now() - s.startedAt) / 1000);

    const total = s.items.length;
    let correct = 0;
    let wrong = 0;
    let skipped = 0;

    for (const item of s.items) {
      if (item.chosenIndex === null) skipped++;
      else if (item.chosenIndex === item.correctIndex) correct++;
      else wrong++;
    }

    const percent = Math.round((correct / total) * 100);
    const wrongOrSkipped = wrong + skipped;

    if (!s.isRetry) {
      saveHistoryEntry({
        subject: s.subject,
        mode: s.mode,
        count: total,
        correct,
        percent,
        durationSec: s.durationSec,
        timestamp: new Date().toISOString()
      });
    }

    el.resultGradeBadge.textContent = `${percent}%`;
    el.resultGradeBadge.className = 'grade-circle ' + (
      percent >= 80 ? 'is-great' : percent >= 55 ? 'is-mid' : 'is-low'
    );

    const g = percent >= 90 ? t.gradeGreat
      : percent >= 75 ? t.gradeGood
      : percent >= 55 ? t.gradeMid
      : t.gradeLow;

    el.resultTitle.textContent = g.title;
    el.resultSubtitle.textContent = `${t.resultSubPrefix(t.subjectLabel(s.subject), total)} ${g.sub}`;
    el.resCorrect.textContent = String(correct);
    el.resWrong.textContent = String(wrong);
    el.resSkipped.textContent = String(skipped);
    el.resTime.textContent = formatDuration(s.durationSec);

    if (wrongOrSkipped > 0) {
      el.btnRetryWrong.hidden = false;
      el.btnRetryWrong.textContent = t.retryWrongBtn(wrongOrSkipped);
    } else {
      el.btnRetryWrong.hidden = true;
    }

    state.reviewFilter = 'all';
    document.querySelectorAll('.filter-btn').forEach((btn) => {
      const active = btn.dataset.filter === 'all';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    renderReviewList();
    setView('result');
    el.resultTitle.focus({ preventScroll: true });
    announce(t.announceFinish(percent, total, correct));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderReviewList() {
    const s = state.session;
    if (!s) return;
    const filtered = s.items
      .map((item, idx) => ({ item, idx }))
      .filter(({ item }) => {
        if (state.reviewFilter === 'correct') {
          return item.chosenIndex !== null && item.chosenIndex === item.correctIndex;
        }
        if (state.reviewFilter === 'wrong') {
          return item.chosenIndex === null || item.chosenIndex !== item.correctIndex;
        }
        return true;
      });

    if (filtered.length === 0) {
      el.reviewList.innerHTML = `<p class="empty-msg">${esc(t.reviewEmpty)}</p>`;
      return;
    }

    el.reviewList.innerHTML = filtered.map(({ item, idx }) => {
      const isSkipped = item.chosenIndex === null;
      const isOk = !isSkipped && item.chosenIndex === item.correctIndex;
      const statusClass = isSkipped ? 'is-skip' : isOk ? 'is-ok' : 'is-err';
      const statusLabel = isSkipped ? t.reviewSkipped : isOk ? t.reviewCorrect : t.reviewWrong;
      const rightLetter = LETTERS[item.correctIndex] || '';
      const rightText = item.options[item.correctIndex];
      const userLetter = isSkipped ? '' : (LETTERS[item.chosenIndex] || '');
      const userText = isSkipped ? '' : item.options[item.chosenIndex];

      return `
        <article class="rev-item ${statusClass}">
          <div class="rev-meta">
            <span>#${idx + 1}</span>
            <span>• ${esc(t.originBadge(item.originId))}</span>
            <span>• ${esc(statusLabel)}</span>
          </div>
          <p class="rev-q" lang="${esc(item.lang)}">${esc(item.q)}</p>
          ${isSkipped
            ? `<div class="rev-ans rev-ans-user skip">${esc(t.reviewYourSkipped)}</div>`
            : isOk
              ? `<div class="rev-ans rev-ans-right" lang="${esc(item.lang)}">${esc(t.reviewYourOk(rightLetter, userText))}</div>`
              : `<div class="rev-ans rev-ans-user bad" lang="${esc(item.lang)}">${esc(t.reviewYourBad(userLetter, userText))}</div>`
          }
          ${!isOk
            ? `<div class="rev-ans rev-ans-right" lang="${esc(item.lang)}">${esc(t.reviewRight(rightLetter, rightText))}</div>`
            : ''
          }
        </article>
      `;
    }).join('');
  }

  async function loadTestData() {
    setView('load');
    el.btnRetryLoad.hidden = true;
    el.loadStateText.textContent = t.loading;

    try {
      const res = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || !Array.isArray(data.subjects)) {
        throw new Error('Invalid test bank format');
      }

      state.subjects.clear();
      for (const s of data.subjects) {
        state.subjects.set(s.id, s);
      }

      const activeSubj = state.subjects.get(pageSubject);
      if (!activeSubj || !activeSubj.questions.length) {
        throw new Error(`Subject not found: ${pageSubject}`);
      }

      el.statSubjectBadge.textContent = t.subjectBadgeCount(activeSubj.questions.length);
      syncModeUI();
      syncCountUI(el.countRange.value);
      setView('setup');
    } catch (err) {
      el.loadStateText.textContent = t.loadError(err.message);
      el.btnRetryLoad.hidden = false;
    }
  }

  function bindEvents() {
    el.btnRetryLoad.addEventListener('click', loadTestData);
    el.countRange.addEventListener('input', (e) => syncCountUI(e.target.value));

    document.querySelectorAll('.preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => syncCountUI(btn.dataset.count));
    });

    el.setupForm.querySelectorAll('input[name="mode"]').forEach((input) => {
      input.addEventListener('change', syncModeUI);
    });

    el.setupForm.addEventListener('submit', (e) => {
      e.preventDefault();
      startSession({
        count: clampCount(el.countRange.value),
        mode: getSelectedMode(),
        autoNext: el.autoNext.checked
      });
    });

    el.btnJumpHistory.addEventListener('click', () => {
      if (!el.quizView.hidden && state.session && !state.session.finished) {
        askConfirm(t.exitDialogTitle, t.exitDialogMsg, t.exitDialogOk, () => {
          stopTimers();
          state.session = null;
          setView('setup');
          el.historySection.scrollIntoView({ behavior: 'smooth' });
        });
        return;
      }
      setView('setup');
      el.historySection.scrollIntoView({ behavior: 'smooth' });
    });

    el.brandHome.addEventListener('click', (e) => {
      if (!el.quizView.hidden && state.session && !state.session.finished) {
        e.preventDefault();
        askConfirm(t.exitDialogTitle, t.exitDialogMsg, t.exitDialogOk, () => {
          window.location.href = '/nodirbek';
        });
      }
    });

    el.btnClearHistory.addEventListener('click', () => {
      askConfirm(t.clearHistoryTitle, t.clearHistoryMsg, t.clearHistoryOk, () => {
        const remaining = loadHistory().filter((x) => x.subject !== pageSubject);
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(remaining));
        } catch {}
        renderHistory();
      });
    });

    el.optionsList.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-opt]');
      if (!btn) return;
      selectOption(Number(btn.dataset.opt));
    });

    el.btnToggleMap.addEventListener('click', () => {
      const willOpen = el.questionMap.hidden;
      el.questionMap.hidden = !willOpen;
      el.btnToggleMap.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    });

    el.questionMapGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-idx]');
      if (!btn || !state.session) return;
      state.session.currentIndex = Number(btn.dataset.idx);
      renderCurrentQuestion(true);
    });

    el.btnPrev.addEventListener('click', goToPrev);
    el.btnNext.addEventListener('click', goToNext);
    el.btnFinish.addEventListener('click', requestFinish);

    el.btnExitQuiz.addEventListener('click', () => {
      askConfirm(t.exitDialogTitle, t.exitDialogMsg, t.exitDialogOk, () => {
        stopTimers();
        state.session = null;
        setView('setup');
      });
    });

    el.btnRestartFresh.addEventListener('click', () => {
      if (!state.session) return;
      startSession({
        count: clampCount(el.countRange.value),
        mode: state.session.mode,
        autoNext: state.session.autoNext
      });
    });

    el.btnRetryWrong.addEventListener('click', () => {
      if (!state.session) return;
      const subj = state.subjects.get(pageSubject);
      const missed = state.session.items
        .filter((x) => x.chosenIndex === null || x.chosenIndex !== x.correctIndex)
        .map((x) => buildPreparedQuestion(subj, {
          id: x.originId,
          q: x.q,
          options: x.options,
          answer: x.correctIndex
        }));
      if (!missed.length) return;
      startSession({
        count: missed.length,
        mode: 'practice',
        autoNext: false,
        customItems: shuffle(missed),
        isRetry: true
      });
    });

    el.btnBackSetup.addEventListener('click', () => {
      stopTimers();
      setView('setup');
    });

    document.querySelectorAll('.filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.reviewFilter = btn.dataset.filter;
        document.querySelectorAll('.filter-btn').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        renderReviewList();
      });
    });

    document.addEventListener('keydown', (e) => {
      if (el.quizView.hidden || !state.session || state.session.finished) return;
      if (el.confirmDialog.open) return;
      if (e.target.matches('input, textarea, select')) return;

      const key = e.key.toLowerCase();
      const map = { '1': 0, 'a': 0, '2': 1, 'b': 1, '3': 2, 'c': 2, '4': 3, 'd': 3 };
      if (Object.prototype.hasOwnProperty.call(map, key)) {
        e.preventDefault();
        selectOption(map[key]);
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrev();
      } else if (e.key === 'Enter' && e.target === document.body) {
        e.preventDefault();
        goToNext();
      }
    });
  }

  setupDialogFallback();
  bindEvents();
  loadTestData();
}

if (pageType === 'hub') {
  initHubPage();
} else {
  initQuizPage();
}
