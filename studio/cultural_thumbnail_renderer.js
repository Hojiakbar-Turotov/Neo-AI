// main/cultural_thumbnail_renderer.js
// 77 ta Jahon tillari uchun yuqori CTR li, bayroqlar va xalqlar qiyofasi (cultural portraits) bilan boyitilgan YouTube muqova generatori

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const { getCulturalMeta, getCachedFlag, getCachedPortrait, getCachedLandmark } = require('./cultural_asset_manager');

function getBrowserExecutablePath() {
  const candidates = [
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'BraveSoftware\\Brave-Browser\\Application\\brave.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'BraveSoftware\\Brave-Browser\\Application\\brave.exe') : null
  ].filter(Boolean);

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  if (process.platform === 'win32') {
    const { execSync } = require('child_process');
    for (const exe of ['msedge.exe', 'chrome.exe', 'brave.exe']) {
      for (const hive of ['HKLM', 'HKCU']) {
        try {
          const out = execSync(`reg query "${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}" /ve`, { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true, timeout: 3000 }).toString();
          const m = out.match(/REG_SZ\s+(.+)/i);
          if (m && m[1]) {
            const p = m[1].trim().replace(/^"|"$/g, '');
            if (fs.existsSync(p)) return p;
          }
        } catch (e) {}
      }
    }
    const wvRoots = [
      process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft\\EdgeWebView\\Application') : null,
      process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Microsoft\\EdgeWebView\\Application') : null
    ].filter(Boolean);
    for (const root of wvRoots) {
      try {
        if (!fs.existsSync(root)) continue;
        for (const sub of fs.readdirSync(root)) {
          const exe = path.join(root, sub, 'msedgewebview2.exe');
          if (fs.existsSync(exe)) return exe;
        }
      } catch (e) {}
    }
  }
  throw new Error("Brauzer topilmadi! Microsoft Edge, Chrome yoki EdgeWebView2 o'rnatilishi shart.");
}

function fileToBase64(filePath, mimeType = 'image/jpeg') {
  if (!filePath || !fs.existsSync(filePath)) return '';
  const buffer = fs.readFileSync(filePath);
  return `data:${mimeType};base64,${buffer.toString('base64')}`;
}

class CulturalThumbnailRenderer {
  constructor() {
    this.browser = null;
  }

  async ensureBrowser() {
    if (!this.browser || (this.browser.connected !== undefined && !this.browser.connected)) {
      try {
        if (this.browser) await this.browser.close().catch(() => {});
      } catch (e) {}
      this.browser = null;
      const browserPath = getBrowserExecutablePath();
      const launchArgs = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--font-render-hinting=none'
      ];
      try {
        this.browser = await puppeteer.launch({
          executablePath: browserPath,
          headless: 'new',
          timeout: 25000,
          args: launchArgs
        });
      } catch (firstErr) {
        this.browser = await puppeteer.launch({
          executablePath: browserPath,
          headless: true,
          timeout: 25000,
          args: launchArgs
        });
      }
    }
    return this.browser;
  }

  async renderThumbnail(lessonData, outputPath) {
    const langId = lessonData.course || lessonData.langId || 'turkish';
    const langName = lessonData.courseName || lessonData.langName || lessonData.name || 'Jahon tili';
    const lessonNumber = lessonData.lessonNumber || 1;
    const nativeLang = String(lessonData.nativeLang || (langId.startsWith('ru_') ? 'ru' : (langId.startsWith('en_') ? 'en' : (langId.startsWith('tr_') ? 'tr' : 'uz')))).toLowerCase();
    const levelDefaults = {
      ru: lessonNumber <= 40 ? 'A1 НАЧАЛЬНЫЙ' : (lessonNumber <= 80 ? 'A2 БАЗОВЫЙ' : 'B1-B2 СРЕДНИЙ'),
      en: lessonNumber <= 40 ? 'A1 BEGINNER' : (lessonNumber <= 80 ? 'A2 ELEMENTARY' : 'B1-B2 INTERMEDIATE'),
      tr: lessonNumber <= 40 ? 'A1 BAŞLANGIÇ' : (lessonNumber <= 80 ? 'A2 TEMEL' : 'B1-B2 ORTA'),
      uz: lessonNumber <= 40 ? 'A1 BOSHLANG\'ICH' : (lessonNumber <= 80 ? 'A2 DAVOM ETTIRUVCHI' : 'B1-B2 O\'RTA')
    };
    const level = lessonData.level || levelDefaults[nativeLang] || levelDefaults.uz;
    const uiCopy = {
      ru: {
        topSuffix: 'С НУЛЯ',
        lessonPrefix: `УРОК ${lessonNumber}`,
        peopleTitle: 'ЖИВОЙ ДИАЛОГ И ПРОИЗНОШЕНИЕ',
        peopleSub: 'Четкое произношение носителя языка',
        bottom1: '🇷🇺 ОБЪЯСНЕНИЕ НА РУССКОМ',
        bottom2: '🗣️ ЖИВОЙ ДИАЛОГ'
      },
      en: {
        topSuffix: 'FROM SCRATCH',
        lessonPrefix: `LESSON ${lessonNumber}`,
        peopleTitle: 'NATIVE AUDIO & DIALOGUE',
        peopleSub: 'Clear real-life speaking practice',
        bottom1: '🇬🇧 EXPLAINED IN ENGLISH',
        bottom2: '🗣️ NATIVE VOICE'
      },
      tr: {
        topSuffix: 'SIFIRDAN',
        lessonPrefix: `DERS ${lessonNumber}`,
        peopleTitle: 'CANLI DİYALOG VE TELAFFUZ',
        peopleSub: 'Net telaffuz ve günlük konuşma',
        bottom1: '🇹🇷 TÜRKÇE ANLATIM',
        bottom2: '🗣️ DOĞAL TELAFFUZ'
      },
      uz: {
        topSuffix: 'NOLDAN O\'RGANISH',
        lessonPrefix: `${lessonNumber}-DARS`,
        peopleTitle: 'JONLI DIALOG & TALAFFUZ',
        peopleSub: 'Aniq talaffuz va hayotiy muloqot',
        bottom1: '🇺🇿 O\'ZBEKCHA TUSHUNTIRISH',
        bottom2: '🗣️ SOF TALAFFUZ'
      }
    }[nativeLang] || null;
    const meta = getCulturalMeta(langId.replace(/^(ru|en|tr)_/, ''), langName, lessonNumber);

    // Ensure assets are downloaded/cached
    const baseLangForAssets = langId.replace(/^(ru|en|tr)_/, '');
    const flagPath = await getCachedFlag(baseLangForAssets);
    const portraitPath = await getCachedPortrait(baseLangForAssets, lessonNumber);
    const landmarkPath = await getCachedLandmark(baseLangForAssets, lessonNumber);

    const flagBase64 = flagPath ? fileToBase64(flagPath, 'image/png') : '';
    const portraitBase64 = portraitPath ? fileToBase64(portraitPath, 'image/jpeg') : '';
    const landmarkBase64 = landmarkPath ? fileToBase64(landmarkPath, 'image/jpeg') : '';

    const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const badgeText = escHtml(lessonData.customBadge || `${uiCopy.lessonPrefix} • ${level}`);
    const mainTitleText = escHtml(lessonData.customTitle || langName);
    const topPillText = escHtml(lessonData.customTopPill || `${(langName || meta.country).toUpperCase()} • ${uiCopy.topSuffix}`);
    const hookText = escHtml(lessonData.customHook || lessonData.hook || meta.hookText);
    const titleLen = String(lessonData.customTitle || langName || '').length;
    const titleFontSize = titleLen > 22 ? 44 : (titleLen > 16 ? 54 : (titleLen > 11 ? 66 : 82));

    const html = `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1280px;
      height: 720px;
      background: linear-gradient(135deg, #ffffff 0%, #f8fafc 45%, #eff6ff 100%);
      color: #0f172a;
      font-family: 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif;
      overflow: hidden;
      position: relative;
      display: flex;
    }

    /* Orqa fondagi me'moriy obida / shahar manzarasi (yorqin och fonda) */
    .bg-landmark {
      position: absolute;
      right: 0;
      top: 0;
      width: 65%;
      height: 100%;
      background: ${landmarkBase64 ? `url('${landmarkBase64}') center/cover no-repeat` : 'rgba(255,255,255,0.5)'};
      mask-image: linear-gradient(to right, transparent 0%, rgba(255,255,255,0.15) 25%, rgba(255,255,255,0.85) 100%);
      -webkit-mask-image: linear-gradient(to right, transparent 0%, rgba(255,255,255,0.15) 25%, rgba(255,255,255,0.85) 100%);
      filter: brightness(1.08) saturate(1.2);
      opacity: 0.32;
    }

    /* Cinematic yorug'lik effektlari (quyosh nuri va moviy yorug'lik) */
    .glow-sphere {
      position: absolute;
      width: 550px;
      height: 550px;
      left: -80px;
      top: -80px;
      background: radial-gradient(circle, rgba(250, 204, 21, 0.35) 0%, transparent 70%);
      pointer-events: none;
    }
    .glow-sphere-2 {
      position: absolute;
      width: 650px;
      height: 650px;
      right: 50px;
      bottom: -120px;
      background: radial-gradient(circle, rgba(56, 189, 248, 0.32) 0%, transparent 70%);
      pointer-events: none;
    }

    /* O'ng tomondagi 3-4 nafar xalq vakillari guruhi kartasi */
    .group-card-container {
      position: absolute;
      right: 36px;
      top: 50%;
      transform: translateY(-50%);
      width: 530px;
      height: 600px;
      z-index: 5;
      display: flex;
      flex-direction: column;
      border-radius: 24px;
      background: #ffffff;
      border: 4.5px solid #ffffff;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.14), 0 0 45px rgba(250, 204, 21, 0.3);
      overflow: hidden;
    }
    .group-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: center 25%;
      filter: saturate(1.15) contrast(1.05);
    }
    .group-overlay-top {
      position: absolute;
      top: 16px;
      left: 16px;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(8px);
      padding: 7px 16px;
      border-radius: 30px;
      font-size: 14px;
      font-weight: 900;
      color: #0284c7;
      border: 1.5px solid #e0f2fe;
      box-shadow: 0 4px 14px rgba(0,0,0,0.08);
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .group-overlay-bottom {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: linear-gradient(to top, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.88) 60%, transparent 100%);
      padding: 24px 20px 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .group-badge-title {
      font-size: 17px;
      font-weight: 950;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .group-badge-sub {
      font-size: 13px;
      font-weight: 800;
      color: #475569;
      letter-spacing: 0.3px;
    }

    /* Chap tomondagi asosiy matn va nishonlar bloki */
    .content-box {
      position: relative;
      z-index: 10;
      width: 58%;
      padding: 44px 0 44px 50px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    /* Yuqori qism: Davlat bayrog'i va nishon */
    .top-meta {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .flag-pill {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      background: #ffffff;
      border: 2px solid #e2e8f0;
      padding: 8px 20px 8px 12px;
      border-radius: 40px;
      box-shadow: 0 4px 18px rgba(0,0,0,0.06);
    }
    .flag-img {
      width: 44px;
      height: 30px;
      object-fit: cover;
      border-radius: 6px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.15);
    }
    .flag-title {
      font-size: 19px;
      font-weight: 950;
      color: #0f172a;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }

    /* Markaziy zarbdor matn (Hook) */
    .center-hook {
      margin: auto 0;
    }
    .lesson-badge {
      display: inline-block;
      background: linear-gradient(135deg, #ef4444, #dc2626);
      color: #ffffff;
      font-weight: 950;
      font-size: 24px;
      padding: 8px 24px;
      border-radius: 12px;
      margin-bottom: 12px;
      box-shadow: 0 6px 20px rgba(239, 68, 68, 0.35);
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .lang-title-giant {
      font-family: 'Montserrat', sans-serif;
      font-size: 82px;
      font-weight: 950;
      line-height: 0.98;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: -1.5px;
      margin-bottom: 10px;
      text-shadow: 0 2px 10px rgba(0,0,0,0.06);
    }
    .hook-punchy {
      font-size: 38px;
      font-weight: 950;
      color: #1e293b;
      line-height: 1.15;
      text-transform: uppercase;
      letter-spacing: -0.5px;
    }

    /* Pastki sifat va ishonch nishonlari */
    .bottom-tags {
      display: flex;
      gap: 12px;
      align-items: center;
    }
    .badge-pill {
      background: #ffffff;
      border: 2px solid #e2e8f0;
      padding: 9px 18px;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 900;
      color: #334155;
      box-shadow: 0 3px 12px rgba(0,0,0,0.06);
    }
    .badge-pill.accent {
      background: #dcfce7;
      color: #065f46;
      border-color: #86efac;
      font-weight: 950;
    }
    .badge-pill.gold {
      background: #fef3c7;
      color: #92400e;
      border-color: #fcd34d;
      font-weight: 950;
    }
  </style>
</head>
<body>
  <div class="bg-landmark"></div>
  <div class="glow-sphere"></div>
  <div class="glow-sphere-2"></div>

  <!-- 3-4 Nafar Xalq Vakillari Guruhi (Cultural Group Card) -->
  <div class="group-card-container">
    ${portraitBase64 ? `<img src="${portraitBase64}" class="group-img" alt="Native Group">` : ''}
    <div class="group-overlay-top">
      <span>📍</span>
      <span>${meta.landmarkName || (meta.country + ' XALQI')}</span>
    </div>
    <div class="group-overlay-bottom">
      <div class="group-badge-title">
        <span>🗣️</span>
        <span>${uiCopy.peopleTitle}</span>
      </div>
      <div class="group-badge-sub">${uiCopy.peopleSub}</div>
    </div>
  </div>

  <!-- Asosiy Matn va Bayroq -->
  <div class="content-box">
    <div class="top-meta">
      <div class="flag-pill">
        ${flagBase64 ? `<img src="${flagBase64}" class="flag-img" alt="Bayroq">` : ''}
        <span class="flag-title">${topPillText}</span>
      </div>
    </div>

    <div class="center-hook">
      <div class="lesson-badge">${badgeText}</div>
      <h1 class="lang-title-giant" style="font-size:${titleFontSize}px;">${mainTitleText}</h1>
      <div class="hook-punchy">${hookText}</div>
    </div>

    <div class="bottom-tags">
      <span class="badge-pill accent">${uiCopy.bottom1}</span>
      <span class="badge-pill">${uiCopy.bottom2}</span>
      <span class="badge-pill gold">1080p FULL HD</span>
    </div>
  </div>
</body>
</html>`;

    await this.ensureBrowser();
    if (!this.reusablePage || (this.reusablePage.isClosed && this.reusablePage.isClosed())) {
      this.reusablePage = await this.browser.newPage();
      await this.reusablePage.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
    }
    try {
      await this.reusablePage.setContent(html, { waitUntil: 'domcontentloaded' });
      const dir = path.dirname(outputPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      await this.reusablePage.screenshot({ path: outputPath, type: 'png' });
      return outputPath;
    } catch (err) {
      try { if (this.reusablePage) await this.reusablePage.close(); } catch (e) {}
      this.reusablePage = null;
      throw err;
    }
  }

  async close() {
    if (this.reusablePage) {
      try { await this.reusablePage.close(); } catch (e) {}
      this.reusablePage = null;
    }
    if (this.browser) {
      try { await this.browser.close(); } catch (e) {}
      this.browser = null;
    }
  }
}

let sharedRenderer = null;
async function renderCulturalThumbnail(lessonData, outputPath) {
  if (!sharedRenderer) {
    sharedRenderer = new CulturalThumbnailRenderer();
  }
  return await sharedRenderer.renderThumbnail(lessonData, outputPath);
}

module.exports = { CulturalThumbnailRenderer, renderCulturalThumbnail };
