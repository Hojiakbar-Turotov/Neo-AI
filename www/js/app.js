import { AudioEngine } from "./audio.js";
import { renderLearnView } from "./learn.js";
import { OfflineManager } from "./offline.js";
import { renderQuizSession } from "./quiz.js";
import { Store } from "./store.js";

const appEl = document.getElementById("app");

const state = {
  catalog: null,
  audioManifest: {},
  booksCache: {},
  illusCache: {},
  tab: "home", // home | vocab | learn | quiz | mistakes
  vocabSub: "books", // books | topics | search
  selectedBookId: null,
  selectedModuleId: null,
  selectedTopicId: null,
  searchQuery: "",
  searchLevel: "all",
  activeQuizCount: Store.getSettings().quizCount || 25,
  quizMode: "module", // module | book | topic | mistakes
  quizBookId: "adizone-a1",
  quizModuleId: "",
  quizTopicId: "salomlashish",
  settings: Store.getSettings(),
  online: navigator.onLine,
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTopicMeta(topicId) {
  return (
    state.catalog?.topics?.find((t) => t.id === topicId) || {
      id: topicId,
      name: "Umumiy",
      icon: "📘",
      color: "#0D9488",
    }
  );
}

function renderIllustration(word) {
  const bookMap = state.illusCache[word.bookId] || {};
  const svg = bookMap[word.id];
  if (svg && svg.startsWith("<svg")) {
    return `<div class="svg-illus">${svg}</div>`;
  }
  const t = getTopicMeta(word.topic);
  return `
    <div class="svg-illus fallback-illus" style="--topic-color:${t.color}">
      <svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="g-${escapeHtml(word.topic)}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="${t.color}" stop-opacity="0.22" />
            <stop offset="100%" stop-color="${t.color}" stop-opacity="0.06" />
          </linearGradient>
        </defs>
        <rect x="12" y="12" width="136" height="136" rx="34" fill="url(#g-${escapeHtml(word.topic)})" stroke="${t.color}" stroke-opacity="0.3" stroke-width="2" />
        <circle cx="80" cy="80" r="42" fill="${t.color}" fill-opacity="0.14" />
      </svg>
      <span class="fallback-emoji">${t.icon}</span>
    </div>
  `;
}

async function ensureBookLoaded(bookId) {
  if (!state.booksCache[bookId]) {
    const data = await OfflineManager.fetchJsonCached(`./data/books/${bookId}.json`);
    // enrich each word with bookId, moduleId, moduleTitle for cross-filtering & mistake tracking
    for (const mod of data.modules || []) {
      for (const w of mod.words || []) {
        w.bookId = data.book_id;
        w.bookTitle = data.short_title;
        w.level = data.level;
        w.moduleId = mod.module_id;
        w.moduleTitle = mod.title;
      }
    }
    state.booksCache[bookId] = data;
  }
  if (!state.illusCache[bookId]) {
    try {
      state.illusCache[bookId] = await OfflineManager.fetchJsonCached(`./data/illustrations/${bookId}.json`);
    } catch {
      state.illusCache[bookId] = {};
    }
  }
  return state.booksCache[bookId];
}

async function ensureAllBooksLoaded() {
  for (const b of state.catalog.books) {
    await ensureBookLoaded(b.book_id);
  }
}

function getAllLoadedWords() {
  const out = [];
  for (const b of state.catalog.books) {
    const book = state.booksCache[b.book_id];
    if (!book) continue;
    for (const m of book.modules || []) {
      for (const w of m.words || []) out.push(w);
    }
  }
  return out;
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", state.settings.theme === "dark" ? "dark" : "light");
  AudioEngine.setSpeed(state.settings.speed || 1);
}

async function boot() {
  applyTheme();
  window.addEventListener("online", () => {
    state.online = true;
    render();
  });
  window.addEventListener("offline", () => {
    state.online = false;
    render();
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }

  try {
    state.catalog = await OfflineManager.fetchJsonCached("./data/catalog.json");
  } catch (err) {
    appEl.innerHTML = `<div class="empty-card"><h3>Ma'lumotlarni yuklab bo'lmadi</h3><p>${escapeHtml(err.message)}</p></div>`;
    return;
  }

  try {
    state.audioManifest = await OfflineManager.fetchJsonCached("./data/audio_manifest.json");
    AudioEngine.setManifest(state.audioManifest);
  } catch {
    state.audioManifest = {};
  }

  // Preload ADIZONE A1 quickly so initial views & distractors work right away
  if (state.catalog.books.length > 0) {
    state.quizBookId = state.catalog.books[0].book_id;
    state.quizModuleId = state.catalog.books[0].modules?.[0]?.module_id || "";
    await ensureBookLoaded(state.catalog.books[0].book_id).catch(() => {});
  }

  render();
}

function renderTopBar() {
  const s = state.settings;
  return `
    <header class="top-bar">
      <div class="brand" id="go-home">
        <img src="./assets/icon-192.png" alt="ADIZONE" class="brand-logo" />
        <div>
          <div class="brand-name">ADIZONE Türkçe</div>
          <div class="brand-sub">O'quv markazi • ${state.online ? "🟢 Onlayn" : "🟠 Oflayn"}</div>
        </div>
      </div>
      <div class="top-actions">
        <button class="pill-toggle" id="speed-toggle" title="Talaffuz tezligi">
          ${s.speed === 0.75 ? "🐢 0.75x" : "⚡ 1.0x"}
        </button>
        <button class="icon-btn" id="theme-toggle" title="Yorug' / Tungi rejim">
          ${s.theme === "dark" ? "☀️" : "🌙"}
        </button>
      </div>
    </header>
  `;
}

function renderBottomNav() {
  const tabs = [
    { id: "home", icon: "🏠", label: "Bosh" },
    { id: "vocab", icon: "📚", label: "Lug'at" },
    { id: "learn", icon: "🧠", label: "Yodlash" },
    { id: "quiz", icon: "📝", label: "Testlar" },
    { id: "mistakes", icon: "📌", label: "Xatolar" },
  ];
  return `
    <nav class="bottom-nav" aria-label="Asosiy menyu">
      ${tabs
        .map(
          (t) => `
        <button class="nav-item ${state.tab === t.id ? "active" : ""}" data-tab="${t.id}">
          <span class="nav-icon">${t.icon}</span>
          <span class="nav-label">${t.label}</span>
        </button>`
        )
        .join("")}
    </nav>
  `;
}

async function renderHome(mainEl) {
  const srs = await Store.getSrsMap();
  const knownCount = Object.values(srs).filter((x) => x.known).length;
  const mistakes = await Store.getMistakes();
  const activeMistakes = mistakes.filter((m) => !m.fixed).length;
  const attempts = await Store.getAttempts();
  const offlineMap = OfflineManager.getStatusMap();
  const downloadedCount = Object.values(offlineMap).filter((x) => x.downloaded).length;

  mainEl.innerHTML = `
    <section class="hero-card">
      <img src="./assets/hero-banner.webp" alt="ADIZONE Türkçe" class="hero-img" />
      <div class="hero-overlay">
        <span class="hero-pill">ADIZONE O'quv Markazi</span>
        <h1>Turk tilini rasm, ovoz va o'yin bilan yodlang</h1>
        <p>${state.catalog.books.length} ta kitob • ${state.catalog.total_modules} ta modul • ${state.catalog.total_words} ta lug'at</p>
        <div class="hero-cta-row">
          <button class="btn btn-primary" id="hero-start-learn">🧠 Yodlashni boshlash</button>
          <button class="btn btn-glass" id="hero-start-quiz">📝 Test yechish</button>
        </div>
      </div>
    </section>

    <section class="stats-grid">
      <div class="stat-card">
        <div class="stat-val">${knownCount}</div>
        <div class="stat-lbl">Yodlangan so'z</div>
      </div>
      <div class="stat-card">
        <div class="stat-val">${attempts.length}</div>
        <div class="stat-lbl">Test urinishlari</div>
      </div>
      <div class="stat-card ${activeMistakes > 0 ? "warn" : ""}" id="home-mistakes-card">
        <div class="stat-val">${activeMistakes}</div>
        <div class="stat-lbl">Tuzatilmagan xato</div>
      </div>
      <div class="stat-card" id="home-offline-card">
        <div class="stat-val">${downloadedCount}/${state.catalog.books.length}</div>
        <div class="stat-lbl">Oflayn kitoblar</div>
      </div>
    </section>

    <section class="block">
      <div class="block-head">
        <h2>📖 Kitoblar bo'yicha</h2>
        <button class="link-btn" id="all-books-btn">Barchasi →</button>
      </div>
      <div class="books-grid">
        ${state.catalog.books
          .map((b) => {
            const isOff = OfflineManager.isBookDownloaded(b.book_id);
            return `
            <button class="book-card" data-book="${b.book_id}" style="--accent:${b.accent}">
              <div class="book-top">
                <span class="level-badge">${escapeHtml(b.level)}</span>
                <span class="off-badge">${isOff ? "📥 Oflayn" : "☁️ Onlayn"}</span>
              </div>
              <h3>${escapeHtml(b.short_title)}</h3>
              <p class="book-src">${escapeHtml(b.source)}</p>
              <div class="book-meta">${b.module_count} modul • ${b.word_count} so'z</div>
            </button>`;
          })
          .join("")}
      </div>
    </section>

    <section class="block">
      <div class="block-head">
        <h2>🗂️ Mavzulashtirilgan lug'at</h2>
        <button class="link-btn" id="all-topics-btn">16 mavzu →</button>
      </div>
      <div class="topics-scroll">
        ${state.catalog.topics
          .slice(0, 8)
          .map(
            (t) => `
          <button class="topic-pill" data-topic="${t.id}" style="--topic-color:${t.color}">
            <span>${t.icon}</span>
            <span>${escapeHtml(t.name)}</span>
            <small>${t.count}</small>
          </button>`
          )
          .join("")}
      </div>
    </section>
  `;

  mainEl.querySelector("#hero-start-learn").addEventListener("click", () => {
    state.tab = "learn";
    render();
  });
  mainEl.querySelector("#hero-start-quiz").addEventListener("click", () => {
    state.tab = "quiz";
    render();
  });
  mainEl.querySelector("#home-mistakes-card").addEventListener("click", () => {
    state.tab = "mistakes";
    render();
  });
  mainEl.querySelector("#home-offline-card").addEventListener("click", () => {
    state.tab = "mistakes";
    render();
  });
  mainEl.querySelector("#all-books-btn").addEventListener("click", () => {
    state.tab = "vocab";
    state.vocabSub = "books";
    state.selectedBookId = null;
    render();
  });
  mainEl.querySelector("#all-topics-btn").addEventListener("click", () => {
    state.tab = "vocab";
    state.vocabSub = "topics";
    state.selectedTopicId = null;
    render();
  });
  mainEl.querySelectorAll(".book-card").forEach((el) => {
    el.addEventListener("click", () => {
      state.tab = "vocab";
      state.vocabSub = "books";
      state.selectedBookId = el.dataset.book;
      state.selectedModuleId = null;
      render();
    });
  });
  mainEl.querySelectorAll(".topic-pill").forEach((el) => {
    el.addEventListener("click", () => {
      state.tab = "vocab";
      state.vocabSub = "topics";
      state.selectedTopicId = el.dataset.topic;
      render();
    });
  });
}

function renderWordCard(w) {
  const t = getTopicMeta(w.topic);
  const bm = Store.getBookmarks().includes(w.id);
  const hasAiAudio = AudioEngine.hasGeminiAudio(w.id, "tr");
  return `
    <article class="word-card" data-word-id="${escapeHtml(w.id)}">
      <div class="wc-left">
        ${renderIllustration(w)}
      </div>
      <div class="wc-body">
        <div class="wc-head">
          <div>
            <h3>${escapeHtml(w.tr)}</h3>
            <div class="wc-read">${escapeHtml(w.tr_read)}</div>
          </div>
          <button class="icon-btn wc-bm ${bm ? "bm-active" : ""}" data-bm="${escapeHtml(w.id)}" title="Saqlash">
            ${bm ? "★" : "☆"}
          </button>
        </div>
        <div class="wc-uz">${escapeHtml(w.uz)} <small>${escapeHtml(w.uz_read)}</small></div>
        <p class="wc-exp">${escapeHtml(w.exp)}</p>
        <div class="wc-tip">🧠 ${escapeHtml(w.tip)}</div>
        <div class="wc-ex">
          <span>💬 <b>${escapeHtml(w.ex_tr)}</b> — ${escapeHtml(w.ex_uz)}</span>
        </div>
        <div class="wc-footer">
          <div class="wc-audio-btns">
            <button class="mini-audio" data-speak="tr" data-id="${escapeHtml(w.id)}">🔊 TR</button>
            <button class="mini-audio" data-speak="uz" data-id="${escapeHtml(w.id)}">🔊 UZ</button>
            <button class="mini-audio" data-speak="both" data-id="${escapeHtml(w.id)}">🔁 TR+UZ</button>
          </div>
          <span class="topic-tag" style="--topic-color:${t.color}">${t.icon} ${escapeHtml(w.pos)} ${hasAiAudio ? "• HD" : ""}</span>
        </div>
      </div>
    </article>
  `;
}

function bindWordCardEvents(scopeEl, wordMap) {
  scopeEl.querySelectorAll(".mini-audio").forEach((btn) => {
    btn.addEventListener("click", () => {
      const w = wordMap[btn.dataset.id];
      if (!w) return;
      if (btn.dataset.speak === "both") AudioEngine.speakBoth(w);
      else AudioEngine.speakWord(w, btn.dataset.speak);
    });
  });
  scopeEl.querySelectorAll(".wc-bm").forEach((btn) => {
    btn.addEventListener("click", () => {
      const active = Store.toggleBookmark(btn.dataset.bm);
      btn.textContent = active ? "★" : "☆";
      btn.classList.toggle("bm-active", active);
    });
  });
}

async function renderVocab(mainEl) {
  mainEl.innerHTML = `
    <div class="sub-tabs">
      <button class="sub-tab ${state.vocabSub === "books" ? "active" : ""}" data-sub="books">📖 Kitob va Modullar</button>
      <button class="sub-tab ${state.vocabSub === "topics" ? "active" : ""}" data-sub="topics">🗂️ Mavzular</button>
      <button class="sub-tab ${state.vocabSub === "search" ? "active" : ""}" data-sub="search">🔍 Qidiruv</button>
    </div>
    <div id="vocab-body">Yuklanmoqda...</div>
  `;

  mainEl.querySelectorAll(".sub-tab").forEach((b) => {
    b.addEventListener("click", () => {
      state.vocabSub = b.dataset.sub;
      state.selectedBookId = null;
      state.selectedModuleId = null;
      state.selectedTopicId = null;
      render();
    });
  });

  const body = mainEl.querySelector("#vocab-body");

  if (state.vocabSub === "books") {
    if (!state.selectedBookId) {
      body.innerHTML = `
        <div class="books-list">
          ${state.catalog.books
            .map(
              (b) => `
            <div class="book-list-card" style="--accent:${b.accent}">
              <div class="bl-info" data-open-book="${b.book_id}">
                <div class="book-top">
                  <span class="level-badge">${escapeHtml(b.level)}</span>
                  <span class="small-muted">${escapeHtml(b.source)} • ~${b.size_kb} KB</span>
                </div>
                <h3>${escapeHtml(b.title)}</h3>
                <p>${b.module_count} ta modul • ${b.word_count} ta lug'at • ${b.svg_count} ta Gemini rasm</p>
              </div>
              <div class="bl-actions">
                <button class="btn btn-primary btn-sm" data-open-book="${b.book_id}">Modullar →</button>
                <button class="btn btn-soft btn-sm" data-quiz-book="${b.book_id}">📝 Test</button>
              </div>
            </div>`
            )
            .join("")}
        </div>
      `;
      body.querySelectorAll("[data-open-book]").forEach((el) => {
        el.addEventListener("click", () => {
          state.selectedBookId = el.dataset.openBook;
          state.selectedModuleId = null;
          render();
        });
      });
      body.querySelectorAll("[data-quiz-book]").forEach((el) => {
        el.addEventListener("click", () => {
          state.tab = "quiz";
          state.quizMode = "book";
          state.quizBookId = el.dataset.quizBook;
          render();
        });
      });
      return;
    }

    const book = await ensureBookLoaded(state.selectedBookId);

    if (!state.selectedModuleId) {
      body.innerHTML = `
        <div class="crumb-row">
          <button class="chip-btn" id="back-books">← Barcha kitoblar</button>
          <button class="btn btn-primary btn-sm" id="quiz-whole-book">📝 Butun kitobdan test</button>
        </div>
        <h2 class="page-title">${escapeHtml(book.title)}</h2>
        <div class="modules-grid">
          ${book.modules
            .map(
              (m) => `
            <div class="module-card">
              <div class="mod-top">
                <span class="badge">${m.page}-bet</span>
                <span class="small-muted">${m.words.length} so'z</span>
              </div>
              <h3>${escapeHtml(m.title)}</h3>
              <div class="mod-actions">
                <button class="btn btn-soft btn-sm" data-open-mod="${m.module_id}">📖 Lug'at</button>
                <button class="btn btn-primary btn-sm" data-learn-mod="${m.module_id}">🧠 Yodlash</button>
                <button class="btn btn-accent btn-sm" data-quiz-mod="${m.module_id}">📝 Test</button>
              </div>
            </div>`
            )
            .join("")}
        </div>
      `;
      body.querySelector("#back-books").addEventListener("click", () => {
        state.selectedBookId = null;
        render();
      });
      body.querySelector("#quiz-whole-book").addEventListener("click", () => {
        state.tab = "quiz";
        state.quizMode = "book";
        state.quizBookId = book.book_id;
        render();
      });
      body.querySelectorAll("[data-open-mod]").forEach((b) => {
        b.addEventListener("click", () => {
          state.selectedModuleId = b.dataset.openMod;
          render();
        });
      });
      body.querySelectorAll("[data-learn-mod]").forEach((b) => {
        b.addEventListener("click", () => {
          const mod = book.modules.find((m) => m.module_id === b.dataset.learnMod);
          if (mod) openLearnSession(mod.words, `${book.short_title} • ${mod.title}`);
        });
      });
      body.querySelectorAll("[data-quiz-mod]").forEach((b) => {
        b.addEventListener("click", () => {
          state.tab = "quiz";
          state.quizMode = "module";
          state.quizBookId = book.book_id;
          state.quizModuleId = b.dataset.quizMod;
          render();
        });
      });
      return;
    }

    const mod = book.modules.find((m) => m.module_id === state.selectedModuleId) || book.modules[0];
    const wordMap = Object.fromEntries(mod.words.map((w) => [w.id, w]));

    body.innerHTML = `
      <div class="crumb-row">
        <button class="chip-btn" id="back-mods">← ${escapeHtml(book.short_title)} modullari</button>
        <div class="crumb-actions">
          <button class="btn btn-primary btn-sm" id="mod-learn">🧠 Yodlash</button>
          <button class="btn btn-accent btn-sm" id="mod-quiz">📝 Test (20–50)</button>
        </div>
      </div>
      <h2 class="page-title">${escapeHtml(mod.title)} (${mod.words.length} so'z)</h2>
      <div class="words-list">${mod.words.map(renderWordCard).join("")}</div>
    `;

    bindWordCardEvents(body, wordMap);
    body.querySelector("#back-mods").addEventListener("click", () => {
      state.selectedModuleId = null;
      render();
    });
    body.querySelector("#mod-learn").addEventListener("click", () => {
      openLearnSession(mod.words, `${book.short_title} • ${mod.title}`);
    });
    body.querySelector("#mod-quiz").addEventListener("click", () => {
      state.tab = "quiz";
      state.quizMode = "module";
      state.quizBookId = book.book_id;
      state.quizModuleId = mod.module_id;
      render();
    });
    return;
  }

  if (state.vocabSub === "topics") {
    if (!state.selectedTopicId) {
      body.innerHTML = `
        <h2 class="page-title">O'xshash mavzular bo'yicha lug'atlar</h2>
        <div class="topics-grid">
          ${state.catalog.topics
            .map(
              (t) => `
            <button class="topic-card" data-topic="${t.id}" style="--topic-color:${t.color}">
              <div class="tc-icon">${t.icon}</div>
              <div class="tc-name">${escapeHtml(t.name)}</div>
              <div class="tc-count">${t.count} ta so'z</div>
            </button>`
            )
            .join("")}
        </div>
      `;
      body.querySelectorAll(".topic-card").forEach((el) => {
        el.addEventListener("click", () => {
          state.selectedTopicId = el.dataset.topic;
          render();
        });
      });
      return;
    }

    body.innerHTML = `<div class="empty-card">Barcha kitoblardan "${escapeHtml(getTopicMeta(state.selectedTopicId).name)}" mavzusi jamlanmoqda...</div>`;
    await ensureAllBooksLoaded();
    const all = getAllLoadedWords();
    const topicWords = all.filter((w) => w.topic === state.selectedTopicId);
    const tMeta = getTopicMeta(state.selectedTopicId);
    const wordMap = Object.fromEntries(topicWords.map((w) => [w.id, w]));

    body.innerHTML = `
      <div class="crumb-row">
        <button class="chip-btn" id="back-topics">← Barcha mavzular</button>
        <div class="crumb-actions">
          <button class="btn btn-primary btn-sm" id="top-learn">🧠 Yodlash</button>
          <button class="btn btn-accent btn-sm" id="top-quiz">📝 Mavzu testi</button>
        </div>
      </div>
      <h2 class="page-title">${tMeta.icon} ${escapeHtml(tMeta.name)} (${topicWords.length} so'z)</h2>
      <div class="words-list">${topicWords.slice(0, 150).map(renderWordCard).join("")}</div>
      ${topicWords.length > 150 ? `<p class="small-muted center-txt">Dastlabki 150 ta so'z ko'rsatildi. Qolganlarini Yodlash yoki Test rejimida ko'ring.</p>` : ""}
    `;
    bindWordCardEvents(body, wordMap);
    body.querySelector("#back-topics").addEventListener("click", () => {
      state.selectedTopicId = null;
      render();
    });
    body.querySelector("#top-learn").addEventListener("click", () => {
      openLearnSession(topicWords, tMeta.name);
    });
    body.querySelector("#top-quiz").addEventListener("click", () => {
      state.tab = "quiz";
      state.quizMode = "topic";
      state.quizTopicId = state.selectedTopicId;
      render();
    });
    return;
  }

  // Search sub-tab
  await ensureAllBooksLoaded();
  const all = getAllLoadedWords();

  const renderSearchResults = () => {
    const q = state.searchQuery.trim().toLocaleLowerCase("tr-TR");
    const lvl = state.searchLevel;
    const filtered = all.filter((w) => {
      if (lvl !== "all" && w.level !== lvl) return false;
      if (!q) return true;
      return (
        w.tr.toLocaleLowerCase("tr-TR").includes(q) ||
        w.uz.toLowerCase().includes(q) ||
        w.exp.toLowerCase().includes(q)
      );
    });
    const slice = filtered.slice(0, 60);
    const wordMap = Object.fromEntries(slice.map((w) => [w.id, w]));
    const resEl = body.querySelector("#search-results");
    resEl.innerHTML =
      slice.length > 0
        ? `<div class="small-muted">${filtered.length} ta natija topildi (ko'rsatildi: ${slice.length})</div>
           <div class="words-list">${slice.map(renderWordCard).join("")}</div>`
        : `<div class="empty-card">Mos so'z topilmadi.</div>`;
    bindWordCardEvents(resEl, wordMap);
  };

  body.innerHTML = `
    <div class="search-box">
      <input type="search" id="vocab-search-inp" class="search-inp" placeholder="Turkcha yoki o'zbekcha so'z qidiring..." value="${escapeHtml(state.searchQuery)}" />
      <select id="vocab-lvl-sel" class="select-inp">
        <option value="all">Barcha daraja</option>
        ${["A1", "A2", "B1", "B2", "C1+"].map((l) => `<option value="${l}" ${state.searchLevel === l ? "selected" : ""}>${l}</option>`).join("")}
      </select>
    </div>
    <div id="search-results"></div>
  `;
  body.querySelector("#vocab-search-inp").addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    renderSearchResults();
  });
  body.querySelector("#vocab-lvl-sel").addEventListener("change", (e) => {
    state.searchLevel = e.target.value;
    renderSearchResults();
  });
  renderSearchResults();
}

function openLearnSession(words, title, initialMode = "flashcards") {
  const mainEl = document.getElementById("main-content");
  if (!mainEl) return;
  renderLearnView(mainEl, {
    words,
    title,
    initialMode,
    renderIllustration,
    escapeHtml,
    onBack: () => render(),
  });
}

async function renderLearnTab(mainEl) {
  const books = state.catalog.books;
  const selBookId = state.quizBookId || books[0].book_id;
  const book = await ensureBookLoaded(selBookId);
  const selModId =
    book.modules.some((m) => m.module_id === state.quizModuleId)
      ? state.quizModuleId
      : book.modules[0].module_id;
  const mod = book.modules.find((m) => m.module_id === selModId);
  const bookmarks = Store.getBookmarks();

  mainEl.innerHTML = `
    <h2 class="page-title">🧠 Interaktiv Yodlash Markazi</h2>
    <p class="small-muted">Kartochkalar (3D Flip), Juftlash o'yini, Yozib o'rganish va Audio-Blits usullari bilan so'zlarni oson eslab qoling.</p>

    <div class="config-card">
      <label class="field-lbl">Kitobni tanlang</label>
      <select id="lr-book" class="select-inp full-w">
        ${books.map((b) => `<option value="${b.book_id}" ${b.book_id === selBookId ? "selected" : ""}>${escapeHtml(b.title)} (${b.word_count})</option>`).join("")}
      </select>

      <label class="field-lbl">Modulni tanlang</label>
      <select id="lr-mod" class="select-inp full-w">
        ${book.modules.map((m) => `<option value="${m.module_id}" ${m.module_id === selModId ? "selected" : ""}>${escapeHtml(m.title)} (${m.words.length} so'z)</option>`).join("")}
      </select>

      <div class="learn-mode-grid">
        <button class="lm-btn" data-mode="flashcards"><span>🃏</span><b>Kartochkalar</b><small>Rasm + Tushuntirish + Mnemonika</small></button>
        <button class="lm-btn" data-mode="match"><span>🧩</span><b>Juftlash o'yini</b><small>Tezkor juftlik topish</small></button>
        <button class="lm-btn" data-mode="spelling"><span>✍️</span><b>Yozib o'rganish</b><small>Turkcha imlo mashqi</small></button>
        <button class="lm-btn" data-mode="blitz"><span>🎧</span><b>Audio-Blits</b><small>Eshitib yodlash</small></button>
      </div>
    </div>

    ${
      bookmarks.length > 0
        ? `<div class="config-card">
             <div class="block-head">
               <h3>★ Saqlangan so'zlar (${bookmarks.length} ta)</h3>
               <button class="btn btn-soft btn-sm" id="lr-bm-start">Saqlanganlarni yodlash</button>
             </div>
           </div>`
        : ""
    }
  `;

  mainEl.querySelector("#lr-book").addEventListener("change", (e) => {
    state.quizBookId = e.target.value;
    state.quizModuleId = "";
    render();
  });
  mainEl.querySelector("#lr-mod").addEventListener("change", (e) => {
    state.quizModuleId = e.target.value;
  });
  mainEl.querySelectorAll(".lm-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mId = mainEl.querySelector("#lr-mod").value;
      const chosen = book.modules.find((m) => m.module_id === mId) || mod;
      openLearnSession(chosen.words, `${book.short_title} • ${chosen.title}`, btn.dataset.mode);
    });
  });

  mainEl.querySelector("#lr-bm-start")?.addEventListener("click", async () => {
    await ensureAllBooksLoaded();
    const bmWords = getAllLoadedWords().filter((w) => bookmarks.includes(w.id));
    openLearnSession(bmWords, "Saqlangan so'zlar", "flashcards");
  });
}

async function renderQuizTab(mainEl) {
  const books = state.catalog.books;
  const selBookId = state.quizBookId || books[0].book_id;
  const book = await ensureBookLoaded(selBookId);
  const selModId =
    book.modules.some((m) => m.module_id === state.quizModuleId)
      ? state.quizModuleId
      : book.modules[0].module_id;
  const mistakes = await Store.getMistakes();
  const activeMistakes = mistakes.filter((m) => !m.fixed);

  mainEl.innerHTML = `
    <h2 class="page-title">📝 Interaktiv Testlar</h2>
    <p class="small-muted">Har bir testda 20 tadan 50 tagacha savol tanlang. Urinishlar soni cheklanmagan!</p>

    <div class="sub-tabs">
      <button class="sub-tab ${state.quizMode === "module" ? "active" : ""}" data-qm="module">Modul</button>
      <button class="sub-tab ${state.quizMode === "book" ? "active" : ""}" data-qm="book">Kitob</button>
      <button class="sub-tab ${state.quizMode === "topic" ? "active" : ""}" data-qm="topic">Mavzu</button>
      <button class="sub-tab ${state.quizMode === "mistakes" ? "active" : ""}" data-qm="mistakes">Xatolar (${activeMistakes.length})</button>
    </div>

    <div class="config-card">
      ${
        state.quizMode === "module" || state.quizMode === "book"
          ? `<label class="field-lbl">Kitob</label>
             <select id="qz-book" class="select-inp full-w">
               ${books.map((b) => `<option value="${b.book_id}" ${b.book_id === selBookId ? "selected" : ""}>${escapeHtml(b.title)}</option>`).join("")}
             </select>`
          : ""
      }

      ${
        state.quizMode === "module"
          ? `<label class="field-lbl">Modul</label>
             <select id="qz-mod" class="select-inp full-w">
               ${book.modules.map((m) => `<option value="${m.module_id}" ${m.module_id === selModId ? "selected" : ""}>${escapeHtml(m.title)} (${m.words.length} so'z)</option>`).join("")}
             </select>`
          : ""
      }

      ${
        state.quizMode === "topic"
          ? `<label class="field-lbl">O'xshash mavzu</label>
             <select id="qz-topic" class="select-inp full-w">
               ${state.catalog.topics.map((t) => `<option value="${t.id}" ${t.id === state.quizTopicId ? "selected" : ""}>${t.icon} ${escapeHtml(t.name)} (${t.count} so'z)</option>`).join("")}
             </select>`
          : ""
      }

      ${
        state.quizMode === "mistakes"
          ? `<div class="info-strip">
               ${
                 activeMistakes.length > 0
                   ? `Qurilma xotirasida <b>${activeMistakes.length} ta</b> tuzatilmagan xato so'z bor. To'g'ri topsangiz "tuzatildi" deb belgilanadi.`
                   : `Hozircha tuzatilmagan xato so'zlar yo'q. Avval modul yoki mavzu testini ishlang.`
               }
             </div>`
          : ""
      }

      <div class="count-picker">
        <div class="cp-head">
          <label class="field-lbl">Savollar soni (20–50)</label>
          <span class="cp-val" id="qz-count-val">${state.activeQuizCount} ta savol</span>
        </div>
        <input type="range" id="qz-slider" min="20" max="50" step="1" value="${state.activeQuizCount}" />
        <div class="preset-row">
          ${[20, 25, 30, 40, 50]
            .map((n) => `<button type="button" class="chip-btn ${state.activeQuizCount === n ? "active" : ""}" data-preset="${n}">${n}</button>`)
            .join("")}
        </div>
      </div>

      <button class="btn btn-primary full-w" id="qz-start" ${state.quizMode === "mistakes" && activeMistakes.length === 0 ? "disabled" : ""}>
        🚀 Testni boshlash (${state.activeQuizCount} savol)
      </button>
    </div>
  `;

  mainEl.querySelectorAll("[data-qm]").forEach((b) => {
    b.addEventListener("click", () => {
      state.quizMode = b.dataset.qm;
      render();
    });
  });

  mainEl.querySelector("#qz-book")?.addEventListener("change", (e) => {
    state.quizBookId = e.target.value;
    state.quizModuleId = "";
    render();
  });

  mainEl.querySelector("#qz-mod")?.addEventListener("change", (e) => {
    state.quizModuleId = e.target.value;
  });

  mainEl.querySelector("#qz-topic")?.addEventListener("change", (e) => {
    state.quizTopicId = e.target.value;
  });

  const slider = mainEl.querySelector("#qz-slider");
  const countVal = mainEl.querySelector("#qz-count-val");
  const startBtn = mainEl.querySelector("#qz-start");

  const updateCount = (n) => {
    state.activeQuizCount = Math.max(20, Math.min(50, Number(n)));
    Store.saveSettings({ quizCount: state.activeQuizCount });
    slider.value = state.activeQuizCount;
    countVal.textContent = `${state.activeQuizCount} ta savol`;
    startBtn.textContent = `🚀 Testni boshlash (${state.activeQuizCount} savol)`;
    mainEl.querySelectorAll("[data-preset]").forEach((p) => {
      p.classList.toggle("active", Number(p.dataset.preset) === state.activeQuizCount);
    });
  };

  slider.addEventListener("input", (e) => updateCount(e.target.value));
  mainEl.querySelectorAll("[data-preset]").forEach((p) => {
    p.addEventListener("click", () => updateCount(p.dataset.preset));
  });

  startBtn.addEventListener("click", async () => {
    startBtn.disabled = true;
    startBtn.textContent = "Savollar tayyorlanmoqda...";

    let pool = [];
    let title = "";
    if (state.quizMode === "module") {
      const mId = mainEl.querySelector("#qz-mod")?.value || selModId;
      const mod = book.modules.find((m) => m.module_id === mId) || book.modules[0];
      pool = mod.words;
      title = `${book.short_title} • ${mod.title}`;
    } else if (state.quizMode === "book") {
      pool = book.modules.flatMap((m) => m.words);
      title = `${book.short_title} (To'liq kitob)`;
    } else if (state.quizMode === "topic") {
      await ensureAllBooksLoaded();
      const tId = mainEl.querySelector("#qz-topic")?.value || state.quizTopicId;
      pool = getAllLoadedWords().filter((w) => w.topic === tId);
      const tm = getTopicMeta(tId);
      title = `${tm.icon} ${tm.name}`;
    } else {
      await ensureAllBooksLoaded();
      const allMap = Object.fromEntries(getAllLoadedWords().map((w) => [w.id, w]));
      pool = activeMistakes.map(
        (m) =>
          allMap[m.wordId] || {
            id: m.wordId,
            bookId: m.bookId,
            moduleId: m.moduleId,
            moduleTitle: m.moduleTitle,
            topic: m.topic,
            tr: m.tr,
            uz: m.uz,
            tr_read: m.tr_read,
            uz_read: m.uz_read,
            exp: m.exp,
            tip: m.tip,
          }
      );
      title = "Xatolarni tuzatish testi";
    }

    const allWordsPool = getAllLoadedWords();
    renderQuizSession(mainEl, {
      pool,
      allWordsPool: allWordsPool.length >= 20 ? allWordsPool : pool,
      questionCount: state.activeQuizCount,
      title,
      mode: state.quizMode,
      renderIllustration,
      escapeHtml,
      onExit: () => render(),
    });
  });
}

async function renderMistakesAndOffline(mainEl) {
  const mistakes = await Store.getMistakes();
  const attempts = await Store.getAttempts();
  const activeMistakes = mistakes.filter((m) => !m.fixed);
  const storageEst = await OfflineManager.getStorageEstimate();

  mainEl.innerHTML = `
    <h2 class="page-title">📌 Xatolarim, Urinishlar va Oflayn</h2>

    <section class="config-card">
      <div class="block-head">
        <div>
          <h3>⚠️ Qurilma xotirasidagi xatolar (${activeMistakes.length} faol / ${mistakes.length} jami)</h3>
          <p class="small-muted">Har bir testda yo'l qo'yilgan kamchiliklar bu yerga avtomatik yozib boriladi.</p>
        </div>
        ${
          activeMistakes.length > 0
            ? `<button class="btn btn-primary btn-sm" id="fix-mistakes-btn">🛠️ Xatolar bo'yicha test</button>`
            : ""
        }
      </div>

      ${
        mistakes.length > 0
          ? `<div class="mistake-list">
               ${mistakes
                 .slice(0, 40)
                 .map(
                   (m) => `
                 <div class="mistake-row ${m.fixed ? "is-fixed" : ""}">
                   <div>
                     <div class="m-top">
                       <strong>${escapeHtml(m.tr)}</strong> <small>${escapeHtml(m.tr_read)}</small>
                       <span class="badge ${m.fixed ? "badge-teal" : "badge-rose"}">${m.fixed ? "✓ Tuzatildi" : `${m.wrongCount}x xato`}</span>
                     </div>
                     <div class="m-ans">To'g'ri javob: <b class="ok-txt">${escapeHtml(m.uz)}</b></div>
                     ${m.lastWrongAnswer ? `<div class="m-ans">Oxirgi xato javob: <span class="bad-txt">${escapeHtml(m.lastWrongAnswer)}</span></div>` : ""}
                     <div class="small-muted">${escapeHtml(m.moduleTitle || "")}</div>
                   </div>
                   <div class="m-btns">
                     <button class="icon-btn m-play" data-tr="${escapeHtml(m.tr)}" data-id="${escapeHtml(m.wordId)}">🔊</button>
                     <button class="icon-btn m-del" data-del="${escapeHtml(m.wordId)}" title="O'chirish">🗑️</button>
                   </div>
                 </div>`
                 )
                 .join("")}
             </div>
             <div class="right-row">
               <button class="chip-btn" id="clear-mistakes">Barcha xatolarni tozalash</button>
             </div>`
          : `<div class="empty-soft">Hozircha saqlangan xatolar yo'q. Test yechganingizda xatolar shu yerda ko'rinadi.</div>`
      }
    </section>

    <section class="config-card">
      <div class="block-head">
        <div>
          <h3>📥 Telefonga oflayn yuklab olish</h3>
          <p class="small-muted">Kerakli kitoblarni va ularning rasm/audiolarini telefonga saqlang — internetsiz ishlaydi. ${storageEst ? `Band joy: ${storageEst.usageMB} MB` : ""}</p>
        </div>
        <button class="btn btn-primary btn-sm" id="dl-all-offline">⬇️ Hammasini yuklash</button>
      </div>

      <div id="off-progress-wrap" class="hidden">
        <div class="fc-progress-track"><div class="fc-progress-fill" id="off-bar" style="width:0%"></div></div>
        <div class="small-muted" id="off-status">Tayyorlanmoqda...</div>
      </div>

      <div class="offline-list">
        ${state.catalog.books
          .map((b) => {
            const downloaded = OfflineManager.isBookDownloaded(b.book_id);
            return `
            <div class="offline-row">
              <div>
                <strong>${escapeHtml(b.short_title)}</strong>
                <div class="small-muted">${b.module_count} modul • ${b.word_count} so'z • ~${b.size_kb} KB</div>
              </div>
              <div class="off-row-btns">
                ${
                  downloaded
                    ? `<span class="badge badge-teal">✓ Saqlangan</span>
                       <button class="chip-btn" data-rm-off="${b.book_id}">O'chirish</button>`
                    : `<button class="btn btn-soft btn-sm" data-dl-off="${b.book_id}">⬇️ Yuklash</button>`
                }
              </div>
            </div>`;
          })
          .join("")}
      </div>
    </section>

    <section class="config-card">
      <h3>📊 So'nggi test urinishlari (${attempts.length} ta)</h3>
      ${
        attempts.length > 0
          ? `<div class="attempts-list">
               ${attempts
                 .slice(0, 15)
                 .map(
                   (a) => `
                 <div class="attempt-row">
                   <div>
                     <strong>${escapeHtml(a.title)}</strong>
                     <div class="small-muted">${new Date(a.createdAt).toLocaleString("uz-UZ")} • ${a.durationSec}s</div>
                   </div>
                   <div class="att-score ${a.percent >= 80 ? "ok-txt" : a.percent >= 50 ? "" : "bad-txt"}">
                     <b>${a.percent}%</b>
                     <small>${a.correct}/${a.total}</small>
                   </div>
                 </div>`
                 )
                 .join("")}
             </div>`
          : `<div class="empty-soft">Hali test topshirilmagan.</div>`
      }
    </section>
  `;

  mainEl.querySelector("#fix-mistakes-btn")?.addEventListener("click", () => {
    state.tab = "quiz";
    state.quizMode = "mistakes";
    render();
  });

  mainEl.querySelectorAll(".m-play").forEach((b) => {
    b.addEventListener("click", () => AudioEngine.speakWord({ id: b.dataset.id, tr: b.dataset.tr, uz: "" }, "tr"));
  });

  mainEl.querySelectorAll("[data-del]").forEach((b) => {
    b.addEventListener("click", async () => {
      await Store.removeMistake(b.dataset.del);
      render();
    });
  });

  mainEl.querySelector("#clear-mistakes")?.addEventListener("click", async () => {
    await Store.clearAllMistakes();
    render();
  });

  const progWrap = mainEl.querySelector("#off-progress-wrap");
  const progBar = mainEl.querySelector("#off-bar");
  const progTxt = mainEl.querySelector("#off-status");

  mainEl.querySelectorAll("[data-dl-off]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const bookId = btn.dataset.dlOff;
      progWrap.classList.remove("hidden");
      try {
        await OfflineManager.downloadBookPack(bookId, state.audioManifest, (pct, msg) => {
          progBar.style.width = `${pct}%`;
          progTxt.textContent = `${bookId}: ${pct}% (${msg})`;
        });
        render();
      } catch (err) {
        progTxt.textContent = "Xato: " + err.message;
      }
    });
  });

  mainEl.querySelectorAll("[data-rm-off]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      await OfflineManager.removeBookPack(btn.dataset.rmOff);
      render();
    });
  });

  mainEl.querySelector("#dl-all-offline")?.addEventListener("click", async () => {
    progWrap.classList.remove("hidden");
    const total = state.catalog.books.length;
    for (let i = 0; i < total; i++) {
      const b = state.catalog.books[i];
      await OfflineManager.downloadBookPack(b.book_id, state.audioManifest, (pct) => {
        const overall = Math.round(((i + pct / 100) / total) * 100);
        progBar.style.width = `${overall}%`;
        progTxt.textContent = `${b.short_title} yuklanmoqda... (${i + 1}/${total})`;
      });
    }
    render();
  });
}

async function render() {
  if (!state.catalog) return;
  appEl.innerHTML = `
    ${renderTopBar()}
    <main id="main-content" class="main-content"></main>
    ${renderBottomNav()}
  `;

  appEl.querySelector("#go-home").addEventListener("click", () => {
    state.tab = "home";
    render();
  });

  appEl.querySelector("#theme-toggle").addEventListener("click", () => {
    const next = state.settings.theme === "dark" ? "light" : "dark";
    state.settings = Store.saveSettings({ theme: next });
    applyTheme();
    render();
  });

  appEl.querySelector("#speed-toggle").addEventListener("click", () => {
    const next = state.settings.speed === 0.75 ? 1.0 : 0.75;
    state.settings = Store.saveSettings({ speed: next });
    applyTheme();
    render();
  });

  appEl.querySelectorAll(".nav-item").forEach((b) => {
    b.addEventListener("click", () => {
      AudioEngine.stop();
      state.tab = b.dataset.tab;
      render();
    });
  });

  const mainEl = document.getElementById("main-content");
  if (state.tab === "home") await renderHome(mainEl);
  else if (state.tab === "vocab") await renderVocab(mainEl);
  else if (state.tab === "learn") await renderLearnTab(mainEl);
  else if (state.tab === "quiz") await renderQuizTab(mainEl);
  else await renderMistakesAndOffline(mainEl);
}

boot();
