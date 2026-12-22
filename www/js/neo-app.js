/**
 * Neo AI — Unified Frontend Application (Video Catalog, #Shorts, Textbooks, Tests, Certificates, Offline PWA)
 */
import { NeoStore } from './neo-store.js';
import {
  initInstallEvents,
  onInstallAvailabilityChange,
  canPromptInstall,
  isStandalone,
  isIOS,
  promptInstall,
  registerServiceWorker,
  fetchJsonCached,
  downloadBookPack,
  removeBookPack,
  cacheCoreCatalogs,
  getStorageEstimateText
} from './neo-offline.js';
import {
  createCertificateRecord,
  renderCertificateToCanvas,
  downloadCertificatePng
} from './neo-cert.js';

const state = {
  route: 'home',
  videosData: null,
  booksCatalog: null,
  audioManifest: {},
  bookCache: new Map(),
  // Video filters
  videoTab: 'videos', // videos | shorts
  selectedLang: 'all',
  selectedCefr: 'all',
  videoQuery: '',
  videoLimit: 36,
  // Books
  activeBookId: null,
  activeModuleId: 'all',
  bookQuery: '',
  // Quiz
  quizTab: 'practice', // practice | exam
  quizSession: null,
  // Certs
  activeCertId: null,
  verifyResult: null
};

const appView = document.getElementById('app-view');
const liveStatus = document.getElementById('live-status');
const videoModal = document.getElementById('video-modal');
const videoModalTitle = document.getElementById('video-modal-title');
const videoModalBody = document.getElementById('video-modal-body');
const installModal = document.getElementById('install-modal');
const installModalBody = document.getElementById('install-modal-body');
const installBtn = document.getElementById('btn-install-pwa');
const menuToggle = document.getElementById('btn-menu-toggle');
const navLinks = document.getElementById('nav-links');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function announce(msg) {
  if (!liveStatus) return;
  liveStatus.textContent = '';
  setTimeout(() => { liveStatus.textContent = msg; }, 40);
}

function setupDialogLightDismissFallback() {
  if ('closedBy' in HTMLDialogElement.prototype) return;
  const outside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e, dialog); });
    dialog.addEventListener('pointerup', (e) => { if (pressedOutside && outside(e, dialog)) dialog.close(); });
  }
}

function speakWord(text, lang = 'tr-TR', wordId = null, part = 'tr') {
  const manifest = state.audioManifest?.[wordId];
  const file = manifest?.[part];
  if (file) {
    const url = './' + String(file).replace(/^\.\//, '');
    const audio = new Audio(url);
    audio.play().catch(() => fallbackSpeech(text, lang));
    return;
  }
  fallbackSpeech(text, lang);
}

function fallbackSpeech(text, lang) {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(String(text || ''));
    u.lang = lang;
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  } catch {}
}

function updateConnectionBadge() {
  const badge = document.getElementById('conn-badge');
  const label = document.getElementById('conn-label');
  const online = navigator.onLine;
  if (badge) badge.classList.toggle('offline', !online);
  if (label) label.textContent = online ? 'Onlayn' : 'Oflayn';
}

function updateInstallButtonUI() {
  if (!installBtn) return;
  if (isStandalone()) {
    installBtn.innerHTML = '<span aria-hidden="true">✅</span><span>O\'rnatilgan</span>';
  } else if (canPromptInstall()) {
    installBtn.innerHTML = '<span aria-hidden="true">📲</span><span>O\'rnatish</span>';
  } else {
    installBtn.innerHTML = '<span aria-hidden="true">⬇️</span><span>Yuklab olish</span>';
  }
}

function setRoute(route, pushHash = true) {
  const valid = ['home', 'videos', 'books', 'tests', 'certificates', 'install'];
  state.route = valid.includes(route) ? route : 'home';
  if (pushHash && window.location.hash !== `#${state.route}`) {
    window.location.hash = state.route;
  }
  document.querySelectorAll('.nav-links a').forEach((a) => {
    if (a.dataset.route === state.route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  navLinks?.classList.remove('open');
  menuToggle?.setAttribute('aria-expanded', 'false');

  const titles = {
    home: 'Neo AI — Video Darslar, Darsliklar, Testlar va Sertifikatlash',
    videos: 'Video Darslar va #Shorts | Neo AI',
    books: 'Darsliklar va Lug\'atlar | Neo AI',
    tests: 'Testlar va Sertifikat Imtihoni | Neo AI',
    certificates: 'Sertifikatlar | Neo AI',
    install: 'O\'rnatish va Oflayn Rejim | Neo AI'
  };
  document.title = titles[state.route] || 'Neo AI';
  renderCurrentRoute();
}

function openVideoModal(item, isShort = false) {
  const vid = isShort ? item.shortVideoId : item.videoId;
  const watchUrl = isShort ? item.shortUrl : item.watchUrl;
  const watched = NeoStore.isWatched(vid);
  videoModalTitle.textContent = item.title || item.youtubeTitle || 'Video Dars';
  videoModalBody.innerHTML = `
    <div class="iframe-wrap ${isShort ? 'vertical' : ''}">
      <iframe
        src="${esc(item.embedUrl)}"
        title="${esc(item.title || 'YouTube video')}"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        loading="lazy"
      ></iframe>
    </div>
    <div class="meta-row" style="margin-block: 0.9rem 0.5rem;">
      <span class="badge">${esc(item.flag || '🌍')} ${esc(item.courseName || item.course)}</span>
      <span class="badge amber">${esc(item.lessonNumber || 1)}-dars</span>
      ${item.cefr ? `<span class="badge indigo">${esc(item.cefr)}</span>` : ''}
      ${isShort ? '<span class="badge green">#Shorts</span>' : ''}
    </div>
    ${isShort && item.mainVideoId ? `<p style="margin:0.35rem 0 0.75rem; color:var(--ink-muted); font-weight:600;">🎬 To'liq 8–12 daqiqalik dars: <a href="https://youtu.be/${esc(item.mainVideoId)}" target="_blank" rel="noopener noreferrer">YouTube'da ochish</a></p>` : ''}
    <div class="hero-actions" style="margin-block-start: 0.85rem;">
      <button type="button" class="btn ${watched ? 'btn-success' : 'btn-outline'}" id="btn-toggle-watched">
        ${watched ? '✓ Ko\'rildi (bekor qilish)' : '○ Ko\'rildi deb belgilash'}
      </button>
      <a class="btn btn-primary" href="${esc(watchUrl)}" target="_blank" rel="noopener noreferrer">YouTube'da ochish</a>
      ${item.pdfUrl ? `<a class="btn btn-outline" href="${esc(item.pdfUrl)}" target="_blank" rel="noopener noreferrer">📄 Bepul PDF</a>` : ''}
      <a class="btn btn-amber" href="https://taps.uz/hojiakbarturatov" target="_blank" rel="noopener noreferrer">❤️ Donat (Taps.uz)</a>
    </div>
  `;
  const btn = videoModalBody.querySelector('#btn-toggle-watched');
  btn?.addEventListener('click', () => {
    const nowWatched = NeoStore.toggleWatched(vid);
    btn.className = `btn ${nowWatched ? 'btn-success' : 'btn-outline'}`;
    btn.textContent = nowWatched ? '✓ Ko\'rildi (bekor qilish)' : '○ Ko\'rildi deb belgilash';
    announce(nowWatched ? 'Video ko\'rildi deb belgilandi' : 'Video ko\'rilmagan holatga qaytarildi');
    if (state.route === 'videos' || state.route === 'home') renderCurrentRoute();
  });
  videoModal.showModal();
}

function openInstallModal() {
  const canInstall = canPromptInstall();
  installModalBody.innerHTML = `
    <p style="margin-top:0; color:var(--ink-muted);">Neo AI platformasini <strong>kompyuter (Chrome/Edge)</strong>, <strong>Android</strong> va <strong>iOS (iPhone/iPad)</strong> qurilmalaringizga o'rnatib, internetsiz ham darsliklar va testlardan foydalanishingiz mumkin.</p>
    ${canInstall ? `
      <div style="margin-block-end: 1rem;">
        <button type="button" class="btn btn-primary" id="modal-pwa-install" style="inline-size:100%;">📲 Chrome / Edge orqali hoziroq o'rnatish</button>
      </div>
    ` : ''}
    <div class="platform-grid">
      <div class="platform-card">
        <h3>💻 Kompyuter (Chrome / Edge)</h3>
        <ol>
          <li>Manzil satri o'ngidagi <strong>O'rnatish (⊕)</strong> belgisini bosing.</li>
          <li><strong>O'rnatish</strong> tugmasini tasdiqlang.</li>
          <li>Neo AI alohida ilova oynasida va oflayn ishlaydi.</li>
        </ol>
      </div>
      <div class="platform-card">
        <h3>🤖 Android (Chrome / APK)</h3>
        <ol>
          <li>Chrome menyusini (<strong>⋮</strong>) oching.</li>
          <li><strong>Ilovani o'rnatish</strong> yoki <strong>Bosh ekranga qo'shish</strong> ni bosing.</li>
          <li>Yoki GitHub Actions orqali tayyor <code>Neo-AI-android.apk</code> ni o'rnating.</li>
        </ol>
      </div>
      <div class="platform-card">
        <h3>🍎 iOS (iPhone / iPad Safari)</h3>
        <ol>
          <li>Saytni <strong>Safari</strong> brauzerida oching.</li>
          <li>Pastdagi <strong>Ulashish (↑)</strong> tugmasini bosing.</li>
          <li><strong>«Bosh ekranga qo'shish» (Add to Home Screen)</strong> ni tanlang.</li>
        </ol>
      </div>
    </div>
    <div style="margin-block-start:1rem; display:flex; gap:0.6rem; flex-wrap:wrap;">
      <button type="button" class="btn btn-success" id="modal-cache-core">📥 Oflayn bazani saqlash</button>
      <a class="btn btn-outline" href="#install" id="modal-go-install">Barcha oflayn paketlar</a>
    </div>
    <div id="modal-cache-status" style="margin-top:0.65rem; font-size:0.88rem; color:var(--ink-muted); font-weight:700;"></div>
  `;
  installModalBody.querySelector('#modal-pwa-install')?.addEventListener('click', async () => {
    const res = await promptInstall();
    if (res?.outcome === 'accepted') installModal.close();
  });
  installModalBody.querySelector('#modal-go-install')?.addEventListener('click', () => {
    installModal.close();
    setRoute('install');
  });
  installModalBody.querySelector('#modal-cache-core')?.addEventListener('click', async (e) => {
    const statusEl = installModalBody.querySelector('#modal-cache-status');
    e.currentTarget.disabled = true;
    await cacheCoreCatalogs((pct, label) => {
      if (statusEl) statusEl.textContent = `Oflayn keshlanmoqda: ${pct}% (${label})`;
    });
    if (statusEl) statusEl.textContent = '✅ Asosiy kataloglar va videolar ro\'yxati oflayn xotiraga saqlandi!';
    e.currentTarget.disabled = false;
  });
  installModal.showModal();
}

function renderVideoCard(v) {
  const watched = NeoStore.isWatched(v.videoId);
  return `
    <article class="media-card">
      <button type="button" class="media-thumb-btn" data-open-video="${esc(v.videoId)}" aria-label="${esc(v.title)} videosini ko'rish">
        <img class="media-thumb" src="${esc(v.thumbUrl)}" alt="${esc(v.title)}" loading="lazy" />
        ${watched ? '<span class="watched-tag">✓ Ko\'rildi</span>' : ''}
        <span class="play-pill">▶ Ko'rish</span>
      </button>
      <div class="media-body">
        <div class="meta-row">
          <span class="badge">${esc(v.flag)} ${esc(v.courseName)}</span>
          <span class="badge amber">${esc(v.lessonNumber)}-dars</span>
          <span class="badge indigo">${esc(v.cefr)}</span>
        </div>
        <h3 class="media-title">${esc(v.title)}</h3>
        <div class="media-actions">
          <button type="button" class="btn btn-primary btn-sm" data-open-video="${esc(v.videoId)}">▶ Dars</button>
          <a class="btn btn-outline btn-sm" href="${esc(v.pdfUrl)}" target="_blank" rel="noopener noreferrer">📄 PDF</a>
        </div>
      </div>
    </article>
  `;
}

function renderShortCard(s) {
  const watched = NeoStore.isWatched(s.shortVideoId);
  return `
    <article class="media-card shorts-card">
      <button type="button" class="media-thumb-btn" data-open-short="${esc(s.shortVideoId)}" aria-label="${esc(s.title)} shortini ko'rish">
        <img class="media-thumb" src="${esc(s.thumbUrl)}" alt="${esc(s.title)}" loading="lazy" />
        ${watched ? '<span class="watched-tag">✓ Ko\'rildi</span>' : ''}
        <span class="play-pill">⚡ #Short</span>
      </button>
      <div class="media-body">
        <div class="meta-row">
          <span class="badge green">${esc(s.flag)} ${esc(s.courseName)}</span>
          <span class="badge amber">${esc(s.lessonNumber)}-dars</span>
        </div>
        <h3 class="media-title">${esc(s.title)}</h3>
        <div class="media-actions">
          <button type="button" class="btn btn-success btn-sm" data-open-short="${esc(s.shortVideoId)}">⚡ Ko'rish</button>
        </div>
      </div>
    </article>
  `;
}

function wireMediaClicks(container) {
  container.querySelectorAll('[data-open-video]').forEach((el) => {
    el.addEventListener('click', () => {
      const vid = el.dataset.openVideo;
      const item = (state.videosData?.videos || []).find((x) => x.videoId === vid);
      if (item) openVideoModal(item, false);
    });
  });
  container.querySelectorAll('[data-open-short]').forEach((el) => {
    el.addEventListener('click', () => {
      const sid = el.dataset.openShort;
      const item = (state.videosData?.shorts || []).find((x) => x.shortVideoId === sid);
      if (item) openVideoModal(item, true);
    });
  });
}

function renderHome() {
  const stats = state.videosData?.stats || { totalVideos: 0, totalShorts: 0, totalLanguages: 0, totalBooks: 7 };
  const totalWords = state.booksCatalog?.total_words || 4583;
  const recentVideos = (state.videosData?.videos || []).slice(0, 6);
  const recentShorts = (state.videosData?.shorts || []).slice(0, 4);
  const certsCount = NeoStore.getCertificates().length;
  const watchedCount = NeoStore.getWatchedCount();

  appView.innerHTML = `
    <section class="hero">
      <div>
        <div class="hero-pill">🚀 Neo AI • Video + Darslik + Test + Sertifikat</div>
        <h1>Zamonaviy tillarni <span>Neo AI</span> bilan o'rganing</h1>
        <p class="hero-desc">
          77+ jahon tilidagi tayyor video darslar, yorqin #Shorts, A1–C1+ darsliklar va lug'atlar, interaktiv testlar hamda shaxsiy sertifikatlar — barchasi bitta yengil, oflayn ishlaydigan platformada.
        </p>
        <div class="hero-actions">
          <a href="#videos" class="btn btn-primary" data-nav="videos">🎬 Video Darslar (${stats.totalVideos})</a>
          <a href="#tests" class="btn btn-success" data-nav="tests">📝 Test va Sertifikat</a>
          <button type="button" class="btn btn-outline" id="home-install-btn">📲 Oflayn o'rnatish</button>
        </div>
      </div>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-val">${stats.totalVideos}</div>
          <div class="stat-lbl">Tayyor Video Darslar</div>
        </div>
        <div class="stat-card mint">
          <div class="stat-val">${stats.totalLanguages}</div>
          <div class="stat-lbl">Jahon Tillari</div>
        </div>
        <div class="stat-card amber">
          <div class="stat-val">${totalWords.toLocaleString('uz-UZ')}</div>
          <div class="stat-lbl">Darslik Lug'at So'zlari</div>
        </div>
        <div class="stat-card indigo">
          <div class="stat-val">${certsCount}</div>
          <div class="stat-lbl">Olingan Sertifikat (${watchedCount} video ✓)</div>
        </div>
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <div>
          <h2>Neo AI ekotizimi</h2>
          <p class="section-sub">Har bir bosqich uchun to'liq ta'lim zanjiri</p>
        </div>
      </div>
      <div class="pillars-grid">
        <div class="pillar-card">
          <div class="pillar-icon">🎬</div>
          <h3>Video Darslar va #Shorts</h3>
          <p>YouTube uchun tayyorlangan yorqin och rangli Full HD darslar va qisqa vertikal Reels/Shorts.</p>
        </div>
        <div class="pillar-card">
          <div class="pillar-icon" style="background:var(--bg-mint);">📚</div>
          <h3>A1–C1+ Darsliklar</h3>
          <p>7 ta to'liq kitob (ADIZONE va İstanbul), bo'g'inli o'qilish, mnemonika va oflayn audio.</p>
        </div>
        <div class="pillar-card">
          <div class="pillar-icon" style="background:var(--bg-amber);">📝</div>
          <h3>Interaktiv Testlar</h3>
          <p>Kitob, mavzu, xatolarim va CEFR darajasi bo'yicha cheksiz mashq hamda imtihon testlari.</p>
        </div>
        <div class="pillar-card">
          <div class="pillar-icon" style="background:#eef2ff;">🎓</div>
          <h3>Sertifikatlash</h3>
          <p>Imtihondan 75%+ ball to'plab, noyob ID kodli yuqori sifatli PNG/PDF sertifikat oling.</p>
        </div>
      </div>
    </section>

    ${recentShorts.length > 0 ? `
      <section class="section">
        <div class="section-head">
          <div>
            <h2>Yangi #Shorts / Reels</h2>
            <p class="section-sub">Tez yodlash uchun 30–55 soniyalik yorqin darslar</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="home-see-shorts">Barchasini ko'rish →</button>
        </div>
        <div class="shorts-grid">${recentShorts.map(renderShortCard).join('')}</div>
      </section>
    ` : ''}

    <section class="section">
      <div class="section-head">
        <div>
          <h2>So'nggi yuklangan video darslar</h2>
          <p class="section-sub">Sayt ichida to'g'ridan-to'g'ri tomosha qiling va ko'rilgan darslarni belgilang</p>
        </div>
        <a href="#videos" class="btn btn-outline btn-sm" data-nav="videos">Barcha ${stats.totalVideos} ta video →</a>
      </div>
      <div class="video-grid">${recentVideos.map(renderVideoCard).join('')}</div>
    </section>
  `;

  appView.querySelectorAll('[data-nav]').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      setRoute(a.dataset.nav);
    });
  });
  appView.querySelector('#home-install-btn')?.addEventListener('click', openInstallModal);
  appView.querySelector('#home-see-shorts')?.addEventListener('click', () => {
    state.videoTab = 'shorts';
    setRoute('videos');
  });
  wireMediaClicks(appView);
}

function renderVideos() {
  const allVideos = state.videosData?.videos || [];
  const allShorts = state.videosData?.shorts || [];
  const langs = state.videosData?.languages || [];
  const topLangs = langs.slice(0, 12);

  const q = state.videoQuery.trim().toLowerCase();
  const filteredVideos = allVideos.filter((v) => {
    if (state.selectedLang !== 'all' && v.course !== state.selectedLang) return false;
    if (state.selectedCefr !== 'all' && v.cefr !== state.selectedCefr) return false;
    if (q) {
      const hay = `${v.title} ${v.youtubeTitle} ${v.courseName} ${v.lessonNumber} ${v.cefr}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const filteredShorts = allShorts.filter((s) => {
    if (state.selectedLang !== 'all' && s.course !== state.selectedLang) return false;
    if (q) {
      const hay = `${s.title} ${s.courseName} ${s.lessonNumber}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const shownVideos = filteredVideos.slice(0, state.videoLimit);

  appView.innerHTML = `
    <div class="section-head">
      <div>
        <h1>Video Darslar va #Shorts</h1>
        <p class="section-sub">${allVideos.length} ta video dars • ${allShorts.length} ta #Shorts • ${langs.length} ta til</p>
      </div>
      <div class="tabs" role="tablist" aria-label="Video turi">
        <button type="button" class="tab-btn ${state.videoTab === 'videos' ? 'active' : ''}" data-vtab="videos">🎬 Videolar (${filteredVideos.length})</button>
        <button type="button" class="tab-btn ${state.videoTab === 'shorts' ? 'active' : ''}" data-vtab="shorts">⚡ #Shorts (${filteredShorts.length})</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="toolbar-row">
        <div class="field">
          <label for="video-search">Dars nomi yoki mavzu bo'yicha qidirish</label>
          <input id="video-search" type="search" placeholder="Masalan: Ingliz, Rus, 13-dars, Salomlashish..." value="${esc(state.videoQuery)}" />
        </div>
        <div class="field" style="flex:0 1 180px;">
          <label for="video-cefr">CEFR daraja</label>
          <select id="video-cefr">
            ${['all', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((lvl) => `<option value="${lvl}" ${state.selectedCefr === lvl ? 'selected' : ''}>${lvl === 'all' ? 'Barcha darajalar' : lvl}</option>`).join('')}
          </select>
        </div>
        <div class="field" style="flex:0 1 220px;">
          <label for="video-lang-select">Tilni tanlang (${langs.length} ta)</label>
          <select id="video-lang-select">
            <option value="all" ${state.selectedLang === 'all' ? 'selected' : ''}>🌍 Barcha tillar</option>
            ${langs.map((l) => `<option value="${esc(l.id)}" ${state.selectedLang === l.id ? 'selected' : ''}>${esc(l.flag)} ${esc(l.name)} (${l.count})</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="chips" aria-label="Asosiy tillar">
        <button type="button" class="chip ${state.selectedLang === 'all' ? 'active' : ''}" data-lang="all">🌍 Barchasi</button>
        ${topLangs.map((l) => `<button type="button" class="chip ${state.selectedLang === l.id ? 'active' : ''}" data-lang="${esc(l.id)}">${esc(l.flag)} ${esc(l.name)} (${l.count})</button>`).join('')}
      </div>
    </div>

    ${state.videoTab === 'shorts'
      ? (filteredShorts.length
          ? `<div class="shorts-grid">${filteredShorts.map(renderShortCard).join('')}</div>`
          : `<div class="empty-state">Tanlangan filtr bo'yicha #Shorts topilmadi.</div>`)
      : (shownVideos.length
          ? `<div class="video-grid">${shownVideos.map(renderVideoCard).join('')}</div>
             ${filteredVideos.length > shownVideos.length ? `<div style="text-align:center; margin-top:1.5rem;"><button type="button" class="btn btn-outline" id="btn-load-more">Yana ko'rsatish (${filteredVideos.length - shownVideos.length} ta qoldi)</button></div>` : ''}`
          : `<div class="empty-state">Tanlangan filtr bo'yicha video dars topilmadi.</div>`)
    }
  `;

  appView.querySelectorAll('[data-vtab]').forEach((b) => {
    b.addEventListener('click', () => { state.videoTab = b.dataset.vtab; renderVideos(); });
  });
  appView.querySelectorAll('[data-lang]').forEach((b) => {
    b.addEventListener('click', () => { state.selectedLang = b.dataset.lang; state.videoLimit = 36; renderVideos(); });
  });
  appView.querySelector('#video-lang-select')?.addEventListener('change', (e) => {
    state.selectedLang = e.target.value; state.videoLimit = 36; renderVideos();
  });
  appView.querySelector('#video-cefr')?.addEventListener('change', (e) => {
    state.selectedCefr = e.target.value; state.videoLimit = 36; renderVideos();
  });
  appView.querySelector('#video-search')?.addEventListener('input', (e) => {
    state.videoQuery = e.target.value;
    state.videoLimit = 36;
    const caret = e.target.selectionStart;
    renderVideos();
    const nextInput = document.getElementById('video-search');
    if (nextInput) { nextInput.focus(); try { nextInput.setSelectionRange(caret, caret); } catch {} }
  });
  appView.querySelector('#btn-load-more')?.addEventListener('click', () => {
    state.videoLimit += 36;
    renderVideos();
  });
  wireMediaClicks(appView);
}

async function ensureBookLoaded(bookId) {
  if (state.bookCache.has(bookId)) return state.bookCache.get(bookId);
  const data = await fetchJsonCached(`./data/books/${bookId}.json`);
  state.bookCache.set(bookId, data);
  return data;
}

async function renderBooks() {
  const books = state.booksCatalog?.books || [];
  const offlinePacks = NeoStore.getOfflinePacks();

  if (!state.activeBookId) {
    appView.innerHTML = `
      <div class="section-head">
        <div>
          <h1>Darsliklar va Lug'atlar</h1>
          <p class="section-sub">7 ta kitob • ${state.booksCatalog?.total_words || 4583} ta so'z • Oflayn yuklab olish imkoniyati</p>
        </div>
      </div>
      <div class="books-grid">
        ${books.map((b) => {
          const isSaved = Boolean(offlinePacks[b.book_id]?.downloaded);
          return `
            <article class="book-card">
              <div class="meta-row">
                <span class="badge indigo">${esc(b.level)}</span>
                <span class="badge">${b.module_count} modul</span>
                <span class="badge amber">${b.word_count} so'z</span>
                ${isSaved ? '<span class="badge green">✓ Oflayn tayyor</span>' : ''}
              </div>
              <h3>${esc(b.title)}</h3>
              <div class="book-meta">${esc(b.source)} • ~${Math.round(b.size_kb || 300)} KB</div>
              <div class="media-actions">
                <button type="button" class="btn btn-primary btn-sm" data-open-book="${esc(b.book_id)}">📖 Kitobni ochish</button>
                <button type="button" class="btn btn-outline btn-sm" data-dl-book="${esc(b.book_id)}">${isSaved ? '↻ Yangilash' : '⬇️ Oflayn'}</button>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `;
    appView.querySelectorAll('[data-open-book]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeBookId = btn.dataset.openBook;
        state.activeModuleId = 'all';
        state.bookQuery = '';
        renderBooks();
      });
    });
    appView.querySelectorAll('[data-dl-book]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const bid = btn.dataset.dlBook;
        btn.disabled = true;
        btn.textContent = 'Yuklanmoqda...';
        try {
          await downloadBookPack(bid, state.audioManifest, (pct) => { btn.textContent = `${pct}%`; });
          announce(`${bid} kitobi oflayn saqlandi`);
        } catch (err) {
          btn.textContent = 'Xato';
        }
        renderBooks();
      });
    });
    return;
  }

  appView.innerHTML = `<div class="loading-box"><div class="spinner" aria-hidden="true"></div><p>Darslik yuklanmoqda...</p></div>`;
  let book;
  try {
    book = await ensureBookLoaded(state.activeBookId);
  } catch (err) {
    appView.innerHTML = `<div class="empty-state">Kitobni yuklab bo'lmadi: ${esc(err.message)} <br><br><button type="button" class="btn btn-outline" id="btn-back-books">← Kitoblarga qaytish</button></div>`;
    appView.querySelector('#btn-back-books')?.addEventListener('click', () => { state.activeBookId = null; renderBooks(); });
    return;
  }

  const modules = book.modules || [];
  const q = state.bookQuery.trim().toLowerCase();
  const words = [];
  for (const m of modules) {
    if (state.activeModuleId !== 'all' && m.module_id !== state.activeModuleId) continue;
    for (const w of m.words || []) {
      if (q) {
        const hay = `${w.tr} ${w.uz} ${w.exp || ''} ${w.ex_tr || ''}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      words.push({ ...w, moduleTitle: m.title });
    }
  }
  const shownWords = words.slice(0, 60);

  appView.innerHTML = `
    <div class="section-head">
      <div>
        <h1>${esc(book.title)}</h1>
        <p class="section-sub">${modules.length} modul • ${words.length} ta so'z topildi</p>
      </div>
      <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
        <button type="button" class="btn btn-outline btn-sm" id="btn-back-books">← Barcha kitoblar</button>
        <button type="button" class="btn btn-success btn-sm" id="btn-quiz-this-book">📝 Shu kitobdan test</button>
      </div>
    </div>

    <div class="toolbar">
      <div class="toolbar-row">
        <div class="field">
          <label for="book-search">So'z yoki tarjima qidirish</label>
          <input id="book-search" type="search" placeholder="Masalan: merhaba, kitob, uy..." value="${esc(state.bookQuery)}" />
        </div>
        <div class="field" style="flex:0 1 240px;">
          <label for="book-module">Modul</label>
          <select id="book-module">
            <option value="all" ${state.activeModuleId === 'all' ? 'selected' : ''}>Barcha modullar</option>
            ${modules.map((m) => `<option value="${esc(m.module_id)}" ${state.activeModuleId === m.module_id ? 'selected' : ''}>${esc(m.title)} (${(m.words || []).length})</option>`).join('')}
          </select>
        </div>
      </div>
    </div>

    <div class="vocab-grid">
      ${shownWords.map((w) => `
        <article class="word-card">
          <div class="word-head">
            <div>
              <div class="word-tr">${esc(w.tr)}</div>
              ${w.tr_read ? `<span class="word-pron">${esc(w.tr_read)}</span>` : ''}
            </div>
            <button type="button" class="btn btn-outline btn-sm" data-speak="${esc(w.tr)}" data-wid="${esc(w.id)}" aria-label="${esc(w.tr)} talaffuzini eshitish">🔊</button>
          </div>
          <div class="word-uz">${esc(w.uz)}</div>
          ${w.exp ? `<div class="word-exp">${esc(w.exp)}</div>` : ''}
          ${w.tip ? `<div class="word-tip">💡 ${esc(w.tip)}</div>` : ''}
          ${w.ex_tr ? `<div class="word-ex"><strong>${esc(w.ex_tr)}</strong><br>${esc(w.ex_uz || '')}</div>` : ''}
        </article>
      `).join('')}
    </div>
    ${words.length > shownWords.length ? `<p style="text-align:center; color:var(--ink-muted); margin-top:1rem;">Birinchi ${shownWords.length} ta so'z ko'rsatilmoqda. Aniqroq natija uchun qidiruv yoki modul filtridan foydalaning.</p>` : ''}
  `;

  appView.querySelector('#btn-back-books')?.addEventListener('click', () => { state.activeBookId = null; renderBooks(); });
  appView.querySelector('#btn-quiz-this-book')?.addEventListener('click', () => {
    state.quizTab = 'practice';
    state.quizSession = null;
    setRoute('tests');
    startQuiz({ source: book.book_id, count: 20, mode: 'practice' });
  });
  appView.querySelector('#book-module')?.addEventListener('change', (e) => {
    state.activeModuleId = e.target.value; renderBooks();
  });
  appView.querySelector('#book-search')?.addEventListener('input', (e) => {
    state.bookQuery = e.target.value;
    const caret = e.target.selectionStart;
    renderBooks();
    const inp = document.getElementById('book-search');
    if (inp) { inp.focus(); try { inp.setSelectionRange(caret, caret); } catch {} }
  });
  appView.querySelectorAll('[data-speak]').forEach((b) => {
    b.addEventListener('click', () => speakWord(b.dataset.speak, 'tr-TR', b.dataset.wid, 'tr'));
  });
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function startQuiz({ source, count = 20, mode = 'practice', level = 'A1', studentName = '' }) {
  appView.innerHTML = `<div class="loading-box"><div class="spinner" aria-hidden="true"></div><p>Test savollari tayyorlanmoqda...</p></div>`;
  const books = state.booksCatalog?.books || [];
  let pool = [];
  let title = '';

  if (source === 'mistakes') {
    pool = NeoStore.getMistakeList();
    title = 'Xatolarim bo\'yicha takrorlash testi';
  } else if (mode === 'exam') {
    const matchBooks = books.filter((b) => b.level === level);
    for (const mb of matchBooks) {
      const data = await ensureBookLoaded(mb.book_id);
      for (const m of data.modules || []) pool.push(...(m.words || []));
    }
    title = `Turk tili — ${level} Sertifikat Imtihoni`;
  } else {
    const data = await ensureBookLoaded(source);
    for (const m of data.modules || []) pool.push(...(m.words || []));
    title = `${data.short_title || source} — Mashq testi`;
  }

  if (pool.length < 4) {
    appView.innerHTML = `<div class="empty-state">Test tuzish uchun kamida 4 ta so'z kerak.<br><br><button type="button" class="btn btn-primary" id="btn-qz-reset">Orqaga</button></div>`;
    appView.querySelector('#btn-qz-reset')?.addEventListener('click', () => { state.quizSession = null; renderTests(); });
    return;
  }

  const total = Math.min(Number(count) || 20, Math.max(4, pool.length));
  const picked = shuffle(pool).slice(0, total);
  const questions = picked.map((w, idx) => {
    const askTr = idx % 2 === 0;
    const correct = askTr ? w.uz : w.tr;
    const seen = new Set([String(correct).toLowerCase()]);
    const distractors = [];
    for (const c of shuffle(pool)) {
      const val = askTr ? c.uz : c.tr;
      if (val && !seen.has(String(val).toLowerCase())) {
        seen.add(String(val).toLowerCase());
        distractors.push(val);
        if (distractors.length === 3) break;
      }
    }
    return { word: w, askTr, prompt: askTr ? w.tr : w.uz, correct, options: shuffle([correct, ...distractors]) };
  });

  state.quizSession = {
    mode,
    level,
    studentName: studentName || NeoStore.getStudentName() || 'Talaba',
    title,
    questions,
    cur: 0,
    score: 0,
    answered: false,
    selected: null,
    finished: false
  };
  renderActiveQuiz();
}

function renderActiveQuiz() {
  const qs = state.quizSession;
  if (!qs) { renderTests(); return; }

  if (qs.finished) {
    const pct = Math.round((qs.score / qs.questions.length) * 100);
    const passed = qs.mode === 'exam' && pct >= 75;
    let issuedCert = qs.issuedCert || null;
    if (passed && !issuedCert) {
      issuedCert = createCertificateRecord({
        studentName: qs.studentName,
        level: qs.level,
        courseTitle: `Turk tili (${qs.level} CEFR)`,
        scorePct: pct,
        correctCount: qs.score,
        totalCount: qs.questions.length
      });
      NeoStore.saveCertificate(issuedCert);
      qs.issuedCert = issuedCert;
      NeoStore.addQuizResult({ title: qs.title, mode: qs.mode, score: qs.score, total: qs.questions.length, pct, certId: issuedCert.id });
    } else if (!qs.logged) {
      qs.logged = true;
      NeoStore.addQuizResult({ title: qs.title, mode: qs.mode, score: qs.score, total: qs.questions.length, pct });
    }

    appView.innerHTML = `
      <div class="panel" style="text-align:center;">
        <div style="font-size:3rem;">${passed ? '🎓' : (pct >= 75 ? '🎉' : '💪')}</div>
        <h1 style="margin:0.35rem 0;">${esc(qs.title)}</h1>
        <p style="font-size:1.45rem; font-weight:900; color:${pct >= 75 ? '#047857' : '#b45309'}; margin:0.5rem 0;">
          Natija: ${qs.score} / ${qs.questions.length} (${pct}%)
        </p>
        <p style="color:var(--ink-muted); max-inline-size:52ch; margin-inline:auto;">
          ${passed
            ? `Tabriklaymiz, <strong>${esc(qs.studentName)}</strong>! Siz imtihondan muvaffaqiyatli o'tdingiz va <code>${esc(issuedCert.id)}</code> sertifikatiga ega bo'ldingiz.`
            : qs.mode === 'exam'
              ? 'Sertifikat olish uchun kamida 75% ball kerak. Xatolarni ko\'rib chiqib, cheksiz qayta urinib ko\'rishingiz mumkin!'
              : 'Xato javoblar qurilma xotirasiga saqlandi — ularni «Xatolarim» bo\'limida qayta mashq qilishingiz mumkin.'}
        </p>
        <div class="hero-actions" style="justify-content:center; margin-top:1.25rem;">
          ${passed ? `<button type="button" class="btn btn-success" id="btn-open-issued-cert">🎓 Sertifikatni ko'rish va yuklab olish</button>` : ''}
          <button type="button" class="btn btn-primary" id="btn-retry-quiz">↻ Yangi test boshlash</button>
        </div>
      </div>
    `;
    appView.querySelector('#btn-open-issued-cert')?.addEventListener('click', () => {
      state.activeCertId = issuedCert.id;
      setRoute('certificates');
    });
    appView.querySelector('#btn-retry-quiz')?.addEventListener('click', () => {
      state.quizSession = null;
      renderTests();
    });
    return;
  }

  const q = qs.questions[qs.cur];
  const pct = Math.round(((qs.cur + 1) / qs.questions.length) * 100);
  appView.innerHTML = `
    <div class="panel">
      <div class="section-head" style="margin-bottom:0.65rem;">
        <div>
          <span class="badge ${qs.mode === 'exam' ? 'indigo' : 'green'}">${qs.mode === 'exam' ? '🎓 Sertifikat Imtihoni' : '📝 Mashq testi'}</span>
          <h1 style="margin-top:0.35rem;">${esc(qs.title)}</h1>
        </div>
        <button type="button" class="btn btn-outline btn-sm" id="btn-exit-quiz">Chiqish</button>
      </div>
      <div style="display:flex; justify-content:space-between; font-size:0.86rem; font-weight:800; color:var(--ink-muted); margin-bottom:0.35rem;">
        <span>Savol ${qs.cur + 1} / ${qs.questions.length}</span>
        <span>To'g'ri: ${qs.score}</span>
      </div>
      <progress value="${pct}" max="100"></progress>

      <div style="text-align:center; padding-block:1.4rem 0.5rem;">
        <div class="badge amber">${q.askTr ? '🇹🇷 Turkcha → 🇺🇿 O\'zbekcha' : '🇺🇿 O\'zbekcha → 🇹🇷 Turkcha'}</div>
        <div style="font-size:clamp(1.65rem, 1.2rem + 1.5vw, 2.4rem); font-weight:900; margin-top:0.65rem;">${esc(q.prompt)}</div>
        ${q.askTr && q.word.tr_read ? `<div class="word-pron" style="margin-top:0.3rem;">${esc(q.word.tr_read)}</div>` : ''}
      </div>

      <div class="quiz-options">
        ${q.options.map((opt) => {
          let cls = 'quiz-opt';
          if (qs.answered) {
            if (opt === q.correct) cls += ' correct';
            else if (opt === qs.selected) cls += ' wrong';
          }
          return `<button type="button" class="${cls}" data-opt="${esc(opt)}" ${qs.answered ? 'disabled' : ''}>${esc(opt)}</button>`;
        }).join('')}
      </div>

      ${qs.answered ? `
        <div style="margin-top:1.15rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div style="font-weight:800; color:${qs.selected === q.correct ? '#047857' : '#b91c1c'};">
            ${qs.selected === q.correct ? '✅ To\'g\'ri javob!' : `❌ Noto'g'ri. To'g'ri javob: ${esc(q.correct)}`}
          </div>
          <button type="button" class="btn btn-primary" id="btn-next-q">
            ${qs.cur + 1 < qs.questions.length ? 'Keyingi savol →' : 'Natijani ko\'rish →'}
          </button>
        </div>
      ` : ''}
    </div>
  `;

  appView.querySelector('#btn-exit-quiz')?.addEventListener('click', () => { state.quizSession = null; renderTests(); });
  appView.querySelectorAll('[data-opt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (qs.answered) return;
      qs.answered = true;
      qs.selected = btn.dataset.opt;
      if (qs.selected === q.correct) {
        qs.score += 1;
        NeoStore.clearMistake(q.word.id);
      } else {
        NeoStore.recordMistake(q.word);
      }
      renderActiveQuiz();
    });
  });
  appView.querySelector('#btn-next-q')?.addEventListener('click', () => {
    if (qs.cur + 1 < qs.questions.length) {
      qs.cur += 1;
      qs.answered = false;
      qs.selected = null;
    } else {
      qs.finished = true;
    }
    renderActiveQuiz();
  });
}

function renderTests() {
  if (state.quizSession) { renderActiveQuiz(); return; }
  const books = state.booksCatalog?.books || [];
  const mistakesCount = NeoStore.getMistakeList().length;
  const savedName = NeoStore.getStudentName();
  const history = NeoStore.getQuizHistory().slice(0, 6);

  appView.innerHTML = `
    <div class="section-head">
      <div>
        <h1>Testlar va Sertifikat Imtihoni</h1>
        <p class="section-sub">Cheksiz urinishlar • Xatolar avtomatik saqlanadi • 75%+ ball bilan sertifikat</p>
      </div>
      <div class="tabs" role="tablist" aria-label="Test turi">
        <button type="button" class="tab-btn ${state.quizTab === 'practice' ? 'active' : ''}" data-qtab="practice">📝 Mashq testi</button>
        <button type="button" class="tab-btn ${state.quizTab === 'exam' ? 'active' : ''}" data-qtab="exam">🎓 Sertifikat imtihoni</button>
      </div>
    </div>

    ${state.quizTab === 'exam' ? `
      <form class="panel" id="exam-form">
        <h2 style="margin-top:0;">Rasmiy daraja sertifikati uchun imtihon</h2>
        <p style="color:var(--ink-muted); margin-top:0.2rem;">20 ta savoldan kamida <strong>15 tasiga (75%)</strong> to'g'ri javob bersangiz, darhol noyob ID kodli sertifikat generatsiya qilinadi.</p>
        <div class="toolbar-row" style="margin-top:1rem;">
          <div class="field">
            <label for="exam-student-name">Ism va familiyangiz (sertifikatda ko'rinadi)</label>
            <input id="exam-student-name" type="text" autocomplete="name" required placeholder="Masalan: Alisher Karimov" value="${esc(savedName)}" />
          </div>
          <div class="field" style="flex:0 1 240px;">
            <label for="exam-level">CEFR darajasi</label>
            <select id="exam-level">
              <option value="A1">A1 — Boshlang'ich</option>
              <option value="A2">A2 — Asosiy</option>
              <option value="B1">B1 — O'rta</option>
              <option value="B2">B2 — Yuqori o'rta</option>
              <option value="C1">C1 — Ilg'or</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-success" style="margin-top:1rem;">🎓 Imtihonni boshlash (20 savol)</button>
      </form>
    ` : `
      <form class="panel" id="practice-form">
        <h2 style="margin-top:0;">Bilimingizni tekshiring</h2>
        <div class="toolbar-row" style="margin-top:0.85rem;">
          <div class="field">
            <label for="quiz-source">Manba (kitob yoki xatolarim)</label>
            <select id="quiz-source">
              ${books.map((b) => `<option value="${esc(b.book_id)}">${esc(b.title)} (${b.word_count} so'z)</option>`).join('')}
              ${mistakesCount > 0 ? `<option value="mistakes">🔁 Xatolarimni takrorlash (${mistakesCount} ta so'z)</option>` : ''}
            </select>
          </div>
          <div class="field" style="flex:0 1 180px;">
            <label for="quiz-count">Savollar soni</label>
            <select id="quiz-count">
              <option value="10">10 ta savol</option>
              <option value="20" selected>20 ta savol</option>
              <option value="30">30 ta savol</option>
            </select>
          </div>
        </div>
        <button type="submit" class="btn btn-primary" style="margin-top:1rem;">📝 Testni boshlash</button>
      </form>
    `}

    ${history.length > 0 ? `
      <section class="section">
        <h2 style="margin-bottom:0.75rem;">Oxirgi natijalaringiz</h2>
        <div class="books-grid">
          ${history.map((h) => `
            <div class="book-card">
              <div class="meta-row">
                <span class="badge ${h.pct >= 75 ? 'green' : 'amber'}">${h.pct}%</span>
                ${h.certId ? `<span class="badge indigo">🎓 ${esc(h.certId)}</span>` : ''}
              </div>
              <h3>${esc(h.title)}</h3>
              <div class="book-meta">${h.score}/${h.total} to'g'ri • ${new Date(h.at).toLocaleDateString('uz-UZ')}</div>
            </div>
          `).join('')}
        </div>
      </section>
    ` : ''}
  `;

  appView.querySelectorAll('[data-qtab]').forEach((b) => {
    b.addEventListener('click', () => { state.quizTab = b.dataset.qtab; renderTests(); });
  });
  appView.querySelector('#practice-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    startQuiz({
      source: document.getElementById('quiz-source').value,
      count: Number(document.getElementById('quiz-count').value),
      mode: 'practice'
    });
  });
  appView.querySelector('#exam-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nm = document.getElementById('exam-student-name').value.trim();
    const lvl = document.getElementById('exam-level').value;
    if (!nm) return;
    NeoStore.setStudentName(nm);
    startQuiz({ source: 'exam', count: 20, mode: 'exam', level: lvl, studentName: nm });
  });
}

function renderCertificates() {
  const certs = NeoStore.getCertificates();
  const activeCert = certs.find((c) => c.id === state.activeCertId) || certs[0] || null;

  appView.innerHTML = `
    <div class="section-head no-print">
      <div>
        <h1>Sertifikatlar</h1>
        <p class="section-sub">Yuklab olinadigan PNG / PDF sertifikatlar va ID bo'yicha tekshirish</p>
      </div>
      <button type="button" class="btn btn-success" id="btn-go-exam">🎓 Yangi imtihon topshirish</button>
    </div>

    ${activeCert ? `
      <div class="panel">
        <div class="cert-preview-wrap">
          <canvas id="neo-cert-canvas" class="cert-canvas" aria-label="${esc(activeCert.studentName)} uchun ${esc(activeCert.level)} sertifikati"></canvas>
        </div>
        <div class="hero-actions no-print">
          <button type="button" class="btn btn-primary" id="btn-dl-cert-png">⬇️ PNG yuklab olish</button>
          <button type="button" class="btn btn-outline" id="btn-print-cert">🖨️ PDF / Chop etish</button>
        </div>
      </div>
    ` : `
      <div class="empty-state no-print">
        <p style="font-size:1.1rem; font-weight:800; color:var(--ink);">Hozircha sertifikatingiz yo'q</p>
        <p>«Testlar → Sertifikat imtihoni» bo'limida 20 ta savoldan kamida 75% ball to'plab, darhol sertifikat oling!</p>
        <button type="button" class="btn btn-success" id="btn-empty-exam">🎓 Imtihonga o'tish</button>
      </div>
    `}

    ${certs.length > 1 ? `
      <section class="section no-print">
        <h2>Olingan barcha sertifikatlar (${certs.length})</h2>
        <div class="cert-list">
          ${certs.map((c) => `
            <article class="book-card">
              <div class="meta-row">
                <span class="badge indigo">${esc(c.level)}</span>
                <span class="badge green">${c.scorePct}%</span>
              </div>
              <h3>${esc(c.studentName)}</h3>
              <div class="book-meta">${esc(c.id)}</div>
              <button type="button" class="btn btn-outline btn-sm" data-view-cert="${esc(c.id)}">Ko'rish</button>
            </article>
          `).join('')}
        </div>
      </section>
    ` : ''}

    <section class="section panel no-print">
      <h2 style="margin-top:0;">Sertifikat ID kodini tekshirish</h2>
      <form id="verify-form" class="toolbar-row">
        <div class="field">
          <label for="verify-code">Sertifikat ID (masalan: NEO-2026-A1XXXX-XXXX)</label>
          <input id="verify-code" type="text" placeholder="NEO-2026-..." />
        </div>
        <button type="submit" class="btn btn-primary" style="align-self:flex-end;">Tekshirish</button>
      </form>
      <div id="verify-output" style="margin-top:0.75rem; font-weight:700;"></div>
    </section>
  `;

  if (activeCert) {
    const canvas = document.getElementById('neo-cert-canvas');
    if (canvas) {
      renderCertificateToCanvas(canvas, activeCert);
      appView.querySelector('#btn-dl-cert-png')?.addEventListener('click', () => downloadCertificatePng(canvas, activeCert));
    }
    appView.querySelector('#btn-print-cert')?.addEventListener('click', () => window.print());
  }
  const goExam = () => { state.quizTab = 'exam'; state.quizSession = null; setRoute('tests'); };
  appView.querySelector('#btn-go-exam')?.addEventListener('click', goExam);
  appView.querySelector('#btn-empty-exam')?.addEventListener('click', goExam);
  appView.querySelectorAll('[data-view-cert]').forEach((b) => {
    b.addEventListener('click', () => { state.activeCertId = b.dataset.viewCert; renderCertificates(); });
  });
  appView.querySelector('#verify-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const out = appView.querySelector('#verify-output');
    const code = document.getElementById('verify-code').value.trim();
    const found = NeoStore.findCertificate(code);
    if (found) {
      out.style.color = '#047857';
      out.textContent = `✅ Tasdiqlandi! ${found.studentName} • ${found.courseTitle} • ${found.scorePct}% (${new Date(found.issuedAt).toLocaleDateString('uz-UZ')})`;
    } else {
      out.style.color = '#b91c1c';
      out.textContent = '❌ Bu qurilmada bunday ID kodli sertifikat topilmadi.';
    }
  });
}

async function renderInstallPage() {
  const books = state.booksCatalog?.books || [];
  const offlinePacks = NeoStore.getOfflinePacks();
  const storageText = await getStorageEstimateText();

  appView.innerHTML = `
    <div class="section-head">
      <div>
        <h1>O'rnatish va Oflayn Boshqaruv</h1>
        <p class="section-sub">Kompyuter, Android va iOS qurilmalarda ilova sifatida ishlating • Band xotira: ${esc(storageText)}</p>
      </div>
      <div class="hero-actions">
        ${canPromptInstall()
          ? `<button type="button" class="btn btn-primary" id="page-pwa-install">📲 Chrome / Edge orqali o'rnatish</button>`
          : `<span class="badge green">${isStandalone() ? '✅ Ilova sifatida o\'rnatilgan' : (isIOS() ? '🍎 Safari → Ulashish → Bosh ekranga' : '🌐 Chrome/Edge ⊕ tugmasi orqali o\'rnating')}</span>`}
      </div>
    </div>

    <div class="platform-grid">
      <div class="platform-card">
        <h3>💻 Kompyuter (Chrome / Edge)</h3>
        <ol>
          <li>Yuqori manzil satridagi <strong>⊕ O'rnatish</strong> belgisini bosing.</li>
          <li>Ish stolida <strong>Neo AI</strong> yorlig'i paydo bo'ladi.</li>
          <li>Oflayn yuklangan darslik va testlar internetsiz ham ochiladi.</li>
        </ol>
      </div>
      <div class="platform-card">
        <h3>🤖 Android telefon</h3>
        <ol>
          <li>Chrome → <strong>⋮</strong> → <strong>Ilovani o'rnatish</strong>.</li>
          <li>Yoki <code>Neo-AI-android.apk</code> ni GitHub Actions/Releases dan yuklab oling.</li>
        </ol>
      </div>
      <div class="platform-card">
        <h3>🍎 iOS (iPhone / iPad)</h3>
        <ol>
          <li>Saytni <strong>Safari</strong> da oching.</li>
          <li><strong>Ulashish (↑)</strong> → <strong>Bosh ekranga qo'shish</strong> ni bosing.</li>
        </ol>
      </div>
    </div>

    <section class="section panel">
      <div class="section-head">
        <div>
          <h2>Oflayn kesh menejeri</h2>
          <p class="section-sub">Asosiy platforma va 7 ta darslikni qurilma xotirasiga saqlang</p>
        </div>
        <button type="button" class="btn btn-success" id="btn-cache-core-page">📥 Asosiy bazani saqlash</button>
      </div>
      <div id="core-cache-msg" style="margin-bottom:0.8rem; font-weight:700; color:var(--primary-dark);"></div>
      <div class="books-grid">
        ${books.map((b) => {
          const saved = Boolean(offlinePacks[b.book_id]?.downloaded);
          return `
            <article class="book-card">
              <div class="meta-row">
                <span class="badge indigo">${esc(b.level)}</span>
                <span class="badge ${saved ? 'green' : 'amber'}">${saved ? '✓ Saqlangan' : 'Onlayn'}</span>
              </div>
              <h3>${esc(b.short_title || b.title)}</h3>
              <div class="book-meta">${b.word_count} so'z • ~${Math.round(b.size_kb || 300)} KB</div>
              <div class="media-actions">
                <button type="button" class="btn ${saved ? 'btn-outline' : 'btn-primary'} btn-sm" data-pack-dl="${esc(b.book_id)}">${saved ? '↻ Yangilash' : '⬇️ Yuklab olish'}</button>
                ${saved ? `<button type="button" class="btn btn-outline btn-sm" data-pack-rm="${esc(b.book_id)}">🗑️</button>` : ''}
              </div>
            </article>
          `;
        }).join('')}
      </div>
    </section>
  `;

  appView.querySelector('#page-pwa-install')?.addEventListener('click', promptInstall);
  appView.querySelector('#btn-cache-core-page')?.addEventListener('click', async (e) => {
    const msg = appView.querySelector('#core-cache-msg');
    e.currentTarget.disabled = true;
    await cacheCoreCatalogs((pct, label) => {
      if (msg) msg.textContent = `Saqlanmoqda: ${pct}% (${label})`;
    });
    if (msg) msg.textContent = '✅ Asosiy Neo AI qobig\'i va kataloglar oflayn saqlandi!';
    e.currentTarget.disabled = false;
  });
  appView.querySelectorAll('[data-pack-dl]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const bid = btn.dataset.packDl;
      btn.disabled = true;
      btn.textContent = 'Yuklanmoqda...';
      try {
        await downloadBookPack(bid, state.audioManifest, (pct) => { btn.textContent = `${pct}%`; });
      } catch {}
      renderInstallPage();
    });
  });
  appView.querySelectorAll('[data-pack-rm]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await removeBookPack(btn.dataset.packRm);
      renderInstallPage();
    });
  });
}

function renderCurrentRoute() {
  switch (state.route) {
    case 'videos': return renderVideos();
    case 'books': return renderBooks();
    case 'tests': return renderTests();
    case 'certificates': return renderCertificates();
    case 'install': return renderInstallPage();
    default: return renderHome();
  }
}

async function boot() {
  setupDialogLightDismissFallback();
  initInstallEvents();
  onInstallAvailabilityChange(updateInstallButtonUI);
  registerServiceWorker();
  updateConnectionBadge();
  window.addEventListener('online', updateConnectionBadge);
  window.addEventListener('offline', updateConnectionBadge);

  document.getElementById('video-modal-close')?.addEventListener('click', () => videoModal.close());
  document.getElementById('install-modal-close')?.addEventListener('click', () => installModal.close());
  videoModal?.addEventListener('close', () => { videoModalBody.innerHTML = ''; videoModal.returnValue = ''; });
  installModal?.addEventListener('close', () => { installModal.returnValue = ''; });
  installBtn?.addEventListener('click', async () => {
    if (canPromptInstall()) await promptInstall();
    else openInstallModal();
  });

  menuToggle?.addEventListener('click', () => {
    const open = navLinks.classList.toggle('open');
    menuToggle.setAttribute('aria-expanded', String(open));
  });

  document.querySelectorAll('.nav-links a, .brand').forEach((a) => {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      setRoute(a.dataset.route || 'home');
    });
  });

  window.addEventListener('hashchange', () => {
    const h = window.location.hash.replace(/^#/, '');
    if (h && h !== state.route) setRoute(h, false);
  });

  try {
    const [videosRes, booksRes, audioRes] = await Promise.all([
      fetchJsonCached('./data/videos_catalog.json'),
      fetchJsonCached('./data/catalog.json'),
      fetchJsonCached('./data/audio_manifest.json').catch(() => ({}))
    ]);
    state.videosData = videosRes;
    state.booksCatalog = booksRes;
    state.audioManifest = audioRes || {};
  } catch (err) {
    appView.innerHTML = `<div class="empty-state">Ma'lumotlarni yuklashda xatolik: ${esc(err.message)}</div>`;
    return;
  }

  updateInstallButtonUI();
  const initRoute = window.location.hash.replace(/^#/, '') || 'home';
  setRoute(initRoute, false);
}

boot();
