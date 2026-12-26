// main/polyglot/polyglot-slide-renderer.js
// 75 ta jahon tillari uchun boyitilgan animatsion Full HD (1920x1080) slaydlar va YouTube Thumbnail generatori

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');
const os = require('os');
let QRCode = null;
try { QRCode = require('qrcode'); } catch (e) {}

let getClusterOsProfile = null;
try {
  ({ getClusterOsProfile } = require('../cluster/os_cluster_profile'));
} catch (e) {
  try { ({ getClusterOsProfile } = require('../os_cluster_profile')); } catch (e2) {}
}

function findAllInstalledWindowsBrowsers() {
  const seen = new Set();
  const found = [];
  const addIf = (p) => {
    if (!p) return;
    const norm = p.trim().replace(/^"|"$/g, '');
    const key = norm.toLowerCase();
    if (!seen.has(key) && fs.existsSync(norm)) {
      seen.add(key);
      found.push(norm);
    }
  };

  // Chrome first (immune to Windows 11 Edge StartupBoost / de-elevation Code:0), then Edge, then Brave
  const directCandidates = [
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Microsoft\\Edge\\Application\\msedge.exe') : null,
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'BraveSoftware\\Brave-Browser\\Application\\brave.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'BraveSoftware\\Brave-Browser\\Application\\brave.exe') : null
  ];
  directCandidates.forEach(addIf);

  if (process.platform === 'win32') {
    const { execSync } = require('child_process');
    for (const exe of ['chrome.exe', 'msedge.exe', 'brave.exe']) {
      for (const hive of ['HKLM', 'HKCU']) {
        try {
          const out = execSync(`reg query "${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}" /ve`, {
            stdio: ['ignore', 'pipe', 'ignore'],
            windowsHide: true,
            timeout: 3000
          }).toString();
          const m = out.match(/REG_SZ\s+(.+)/i);
          if (m && m[1]) addIf(m[1]);
        } catch (e) {}
      }
    }
  }
  return found;
}

function findInstalledWindowsBrowser() {
  const all = findAllInstalledWindowsBrowsers();
  return all.length > 0 ? all[0] : null;
}

function getBrowserExecutablePath() {
  const found = findInstalledWindowsBrowser();
  if (!found) {
    throw new Error("Brauzer topilmadi! Kompyuterda Google Chrome yoki Microsoft Edge o'rnatilishi shart.");
  }
  return found;
}

const PROGRESSIVE_LIGHT_PALETTES = [
  // Sky Daylight
  { bg: 'linear-gradient(135deg, #f0f9ff 0%, #ffffff 48%, #e0f2fe 100%)', glow1: 'rgba(14, 165, 233, 0.20)', glow2: 'rgba(251, 191, 36, 0.16)', badgeBg: 'linear-gradient(135deg, #0284c7, #2563eb)', accent: '#0284c7' },
  // Mint Fresh
  { bg: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 48%, #d1fae5 100%)', glow1: 'rgba(16, 185, 129, 0.20)', glow2: 'rgba(56, 189, 248, 0.16)', badgeBg: 'linear-gradient(135deg, #059669, #0d9488)', accent: '#059669' },
  // Warm Sunshine
  { bg: 'linear-gradient(135deg, #fffbeb 0%, #ffffff 48%, #fef3c7 100%)', glow1: 'rgba(245, 158, 11, 0.20)', glow2: 'rgba(244, 63, 94, 0.14)', badgeBg: 'linear-gradient(135deg, #ea580c, #d97706)', accent: '#d97706' },
  // Soft Lavender
  { bg: 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 48%, #ede9fe 100%)', glow1: 'rgba(139, 92, 246, 0.20)', glow2: 'rgba(236, 72, 153, 0.15)', badgeBg: 'linear-gradient(135deg, #7c3aed, #6366f1)', accent: '#7c3aed' },
  // Peach Coral
  { bg: 'linear-gradient(135deg, #fff7ed 0%, #ffffff 48%, #ffedd5 100%)', glow1: 'rgba(249, 115, 22, 0.20)', glow2: 'rgba(14, 165, 233, 0.14)', badgeBg: 'linear-gradient(135deg, #e11d48, #ea580c)', accent: '#ea580c' },
  // Aqua Breeze
  { bg: 'linear-gradient(135deg, #ecfeff 0%, #ffffff 48%, #cffafe 100%)', glow1: 'rgba(6, 182, 212, 0.20)', glow2: 'rgba(16, 185, 129, 0.15)', badgeBg: 'linear-gradient(135deg, #0891b2, #0284c7)', accent: '#0891b2' },
  // Rose Blossom
  { bg: 'linear-gradient(135deg, #fff1f2 0%, #ffffff 48%, #ffe4e6 100%)', glow1: 'rgba(244, 63, 94, 0.18)', glow2: 'rgba(251, 191, 36, 0.15)', badgeBg: 'linear-gradient(135deg, #e11d48, #db2777)', accent: '#e11d48' },
  // Crisp Indigo
  { bg: 'linear-gradient(135deg, #eef2ff 0%, #ffffff 48%, #e0e7ff 100%)', glow1: 'rgba(99, 102, 241, 0.20)', glow2: 'rgba(6, 182, 212, 0.15)', badgeBg: 'linear-gradient(135deg, #4f46e5, #2563eb)', accent: '#4f46e5' }
];

const PROGRESSIVE_DARK_PALETTES = [
  { bg: 'linear-gradient(135deg, #060b18 0%, #0b1630 100%)', glow1: 'rgba(59, 130, 246, 0.22)', glow2: 'rgba(239, 68, 68, 0.16)', badgeBg: 'linear-gradient(135deg, #2563eb, #1d4ed8)', accent: '#60a5fa' },
  { bg: 'linear-gradient(135deg, #051310 0%, #09261f 100%)', glow1: 'rgba(16, 185, 129, 0.22)', glow2: 'rgba(245, 158, 11, 0.16)', badgeBg: 'linear-gradient(135deg, #059669, #047857)', accent: '#34d399' },
  { bg: 'linear-gradient(135deg, #0f0820 0%, #1d103b 100%)', glow1: 'rgba(139, 92, 246, 0.24)', glow2: 'rgba(236, 72, 153, 0.16)', badgeBg: 'linear-gradient(135deg, #7c3aed, #5b21b6)', accent: '#c084fc' },
  { bg: 'linear-gradient(135deg, #160d05 0%, #2b1808 100%)', glow1: 'rgba(245, 158, 11, 0.22)', glow2: 'rgba(59, 130, 246, 0.15)', badgeBg: 'linear-gradient(135deg, #d97706, #b45309)', accent: '#fbbf24' },
  { bg: 'linear-gradient(135deg, #04131a 0%, #082836 100%)', glow1: 'rgba(6, 182, 212, 0.22)', glow2: 'rgba(99, 102, 241, 0.16)', badgeBg: 'linear-gradient(135deg, #0891b2, #0e7490)', accent: '#22d3ee' },
  { bg: 'linear-gradient(135deg, #180610 0%, #2e0d1e 100%)', glow1: 'rgba(244, 63, 94, 0.22)', glow2: 'rgba(251, 191, 36, 0.15)', badgeBg: 'linear-gradient(135deg, #e11d48, #be123c)', accent: '#fb7185' },
  { bg: 'linear-gradient(135deg, #071418 0%, #0d2930 100%)', glow1: 'rgba(20, 184, 166, 0.22)', glow2: 'rgba(56, 189, 248, 0.16)', badgeBg: 'linear-gradient(135deg, #0d9488, #0f766e)', accent: '#2dd4bf' },
  { bg: 'linear-gradient(135deg, #090b1f 0%, #151b42 100%)', glow1: 'rgba(99, 102, 241, 0.24)', glow2: 'rgba(16, 185, 129, 0.15)', badgeBg: 'linear-gradient(135deg, #4f46e5, #3730a3)', accent: '#818cf8' },
  { bg: 'linear-gradient(135deg, #170b0a 0%, #2c1512 100%)', glow1: 'rgba(249, 115, 22, 0.22)', glow2: 'rgba(168, 85, 247, 0.16)', badgeBg: 'linear-gradient(135deg, #ea580c, #c2410c)', accent: '#fb923c' },
  { bg: 'linear-gradient(135deg, #0b111c 0%, #162235 100%)', glow1: 'rgba(56, 189, 248, 0.22)', glow2: 'rgba(244, 114, 182, 0.16)', badgeBg: 'linear-gradient(135deg, #0284c7, #0369a1)', accent: '#38bdf8' }
];

class PolyglotSlideRenderer {
  constructor() {
    this.browser = null;
    this.userDataDir = null;
  }

  _cleanupUserDataDir() {
    if (this.userDataDir) {
      try { fs.rmSync(this.userDataDir, { recursive: true, force: true }); } catch (e) {}
      this.userDataDir = null;
    }
  }

  async ensureBrowser() {
    if (!this.browser || !this.browser.isConnected()) {
      try {
        if (this.browser) await this.browser.close().catch(() => {});
      } catch (e) {}
      this.browser = null;
      this._cleanupUserDataDir();

      const browsers = findAllInstalledWindowsBrowsers();
      if (browsers.length === 0) {
        throw new Error("Brauzer topilmadi! Kompyuterda Google Chrome yoki Microsoft Edge o'rnatilishi shart.");
      }

      const osProfile = typeof getClusterOsProfile === 'function' ? getClusterOsProfile(path.join(__dirname, '..')) : null;
      const baseArgs = (osProfile && Array.isArray(osProfile.browserArgs) && osProfile.browserArgs.length > 0)
        ? [...osProfile.browserArgs]
        : [];

      // Windows 10 va Windows 11 (22H2/23H2/24H2/25H2, Admin/Non-Admin) uchun 100% barqaror bayroqlar
      // MUHIM: --no-startup-window HECH QACHON qo'shilmasin (u DevTools WebSocket portini bloklab Timeout 30000ms keltirib chiqaradi!)
      const cleanedBaseArgs = baseArgs.filter(f => f !== '--no-startup-window' && f !== '--disable-background-mode' && f !== '--use-angle=d3d11');
      const mandatoryFlags = [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-default-browser-check',
        '--do-not-de-elevate',
        '--disable-extensions',
        '--disable-features=RendererCodeIntegrity,msEdgeStartupBoost,Translate',
        '--font-render-hinting=none'
      ];
      for (const flag of mandatoryFlags) {
        if (!cleanedBaseArgs.includes(flag)) cleanedBaseArgs.push(flag);
      }

      const errors = [];
      for (let bIdx = 0; bIdx < browsers.length; bIdx++) {
        const candidatePath = browsers[bIdx];
        for (const [headlessMode, useCustomDir] of [['new', false], [true, false], ['new', true]]) {
          const profileDir = useCustomDir
            ? path.join(os.tmpdir(), `vgc_browser_${process.pid}_${bIdx}_${Date.now()}`)
            : undefined;
          try {
            if (profileDir) fs.mkdirSync(profileDir, { recursive: true });
            const launchOpts = {
              executablePath: candidatePath,
              headless: headlessMode,
              timeout: 45000,
              args: cleanedBaseArgs
            };
            if (profileDir) launchOpts.userDataDir = profileDir;
            this.browser = await puppeteer.launch(launchOpts);
            this.userDataDir = profileDir || null;
            return this.browser;
          } catch (launchErr) {
            errors.push(`${path.basename(candidatePath)}(${headlessMode}${useCustomDir ? ',dir' : ''}): ${launchErr.message}`);
            if (profileDir) { try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch (e) {} }
          }
        }
      }

      throw new Error(`Failed to launch browser (${errors.join(' | ')})`);
    }
    return this.browser;
  }

  async init() {
    await this.ensureBrowser();
  }

  async close() {
    if (this.browser) {
      try { await this.browser.close(); } catch (e) {}
      this.browser = null;
    }
    this._cleanupUserDataDir();
  }

  getHTMLTemplate(slide, totalSlides, lessonNumber, langMeta, renderState = {}) {
    const isIntro = (slide.layout === 'intro');
    const safeLessonNum = Math.max(1, Number(lessonNumber) || 1);
    const cefrTag = (slide && slide.cefr) || (safeLessonNum <= 35 ? 'A1' : safeLessonNum <= 75 ? 'A2' : safeLessonNum <= 115 ? 'B1' : safeLessonNum <= 155 ? 'B2' : safeLessonNum <= 185 ? 'C1' : 'C2');
    const isLight = !(slide && slide.isLight === false);
    const palette = isLight
      ? PROGRESSIVE_LIGHT_PALETTES[(safeLessonNum - 1) % PROGRESSIVE_LIGHT_PALETTES.length]
      : PROGRESSIVE_DARK_PALETTES[(safeLessonNum - 1) % PROGRESSIVE_DARK_PALETTES.length];
    const heroFontSize = (slide && slide.title && String(slide.title).length > 34) ? '58px' : '70px';
    const activeIndex = Number.isInteger(renderState && renderState.activeIndex) ? renderState.activeIndex : -1;
    const revealAnswer = !(renderState && renderState.revealAnswer === false);
    const progressPct = Math.min(100, Math.max(4, Math.round(((slide.slideNumber || 1) / Math.max(1, totalSlides || 1)) * 100)));

    let sceneDataUri = null;
    if (slide && slide.sceneImagePath && fs.existsSync(slide.sceneImagePath)) {
      try {
        sceneDataUri = 'data:image/png;base64,' + fs.readFileSync(slide.sceneImagePath).toString('base64');
      } catch (e) {}
    }
    
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800;900&family=Outfit:wght@600;800;900&display=swap');
    
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px;
      height: 1080px;
      background: ${palette.bg};
      color: ${isLight ? '#0f172a' : '#ffffff'};
      font-family: 'Plus Jakarta Sans', sans-serif;
      overflow: hidden;
      position: relative;
    }

    ${isLight ? `
    /* OCH VA YORQIN FON (1–200 barcha darslar uchun asosiy dizayn) */
    .bg-glow-1 { background: radial-gradient(circle, ${palette.glow1} 0%, transparent 70%) !important; }
    .bg-glow-2 { background: radial-gradient(circle, ${palette.glow2} 0%, transparent 70%) !important; }
    .bg-grid {
      background-image: linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px) !important;
    }
    .course-badge {
      background: #ffffff !important;
      border: 1.5px solid #cbd5e1 !important;
      color: #1e40af !important;
      box-shadow: 0 4px 15px rgba(0,0,0,0.05) !important;
    }
    .header-right { color: #475569 !important; }
    .hero-title {
      background: linear-gradient(135deg, #0f172a 40%, #1d4ed8 100%) !important;
      -webkit-background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
    }
    .hero-subtitle { color: #334155 !important; }
    .tag-item {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      color: #0284c7 !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.04) !important;
    }
    .feature-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06) !important;
    }
    .feature-head { color: #0f172a !important; }
    .feature-desc { color: #475569 !important; }
    .slide-title-main { color: #0f172a !important; }
    .slide-desc-main { color: #475569 !important; }
    .slide-badge {
      background: #fef3c7 !important;
      border-color: #fde68a !important;
      color: #92400e !important;
    }
    .vocab-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06) !important;
    }
    .word-target { color: #0f172a !important; }
    .word-pron {
      color: #0284c7 !important;
      background: #e0f2fe !important;
      border: 1px solid #bae6fd !important;
    }
    .word-trans { color: #b45309 !important; }
    .word-example {
      color: #475569 !important;
      border-top-color: #e2e8f0 !important;
    }
    .phonetic-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06) !important;
    }
    .sound-badge {
      color: #0284c7 !important;
      background: #e0f2fe !important;
      border: 1px solid #bae6fd !important;
    }
    .sound-name { color: #0f172a !important; }
    .sound-desc { color: #475569 !important; }
    .sound-example { color: #b45309 !important; }
    .rule-box {
      background: #ffffff !important;
      border: 1.5px solid #bfdbfe !important;
      box-shadow: 0 10px 25px rgba(59, 130, 246, 0.08) !important;
    }
    .rule-title { color: #1d4ed8 !important; }
    .rule-body { color: #334155 !important; }
    .formula-box {
      background: #ecfdf5 !important;
      border-color: #10b981 !important;
      color: #047857 !important;
    }
    .grammar-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 4px 12px rgba(0,0,0,0.04) !important;
    }
    .g-target { color: #0f172a !important; }
    .g-pron { color: #0284c7 !important; }
    .g-trans { color: #b45309 !important; }
    .d-bubble {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 6px 16px rgba(0,0,0,0.05) !important;
    }
    .dialogue-row.reply .d-bubble {
      background: #f0fdf4 !important;
      border-color: #bbf7d0 !important;
    }
    .d-target { color: #0f172a !important; }
    .d-pron { color: #0284c7 !important; }
    .d-uzbek { color: #b45309 !important; }
    .culture-card {
      background: #ffffff !important;
      border: 1.5px solid #fde68a !important;
      box-shadow: 0 10px 25px rgba(245, 158, 11, 0.08) !important;
    }
    .culture-headline { color: #b45309 !important; }
    .culture-desc { color: #334155 !important; }
    .c-tip {
      background: #fffbeb !important;
      border: 1px solid #fef3c7 !important;
      color: #78350f !important;
    }
    .quiz-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 8px 20px rgba(0,0,0,0.05) !important;
    }
    .q-title { color: #0f172a !important; }
    .q-opt {
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
      color: #334155 !important;
    }
    .summary-box {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 25px rgba(0,0,0,0.06) !important;
    }
    .summary-box h3 { color: #1d4ed8 !important; }
    .summary-list { color: #334155 !important; }
    .hw-box {
      background: #fffbeb !important;
      border: 1.5px solid #fde68a !important;
    }
    .hw-title { color: #b45309 !important; }
    .hw-desc { color: #78350f !important; }
    .footer {
      border-top-color: #cbd5e1 !important;
      color: #475569 !important;
    }
    .progress-track { background: rgba(15, 23, 42, 0.08) !important; }
    .active-card {
      border: 2.5px solid #0284c7 !important;
      box-shadow: 0 0 0 5px rgba(2, 132, 199, 0.22), 0 18px 36px rgba(15, 23, 42, 0.12) !important;
      opacity: 1 !important;
    }
    .dimmed-card { opacity: 0.55 !important; }
    .mistake-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 26px rgba(15, 23, 42, 0.07) !important;
    }
    .m-wrong {
      background: #fef2f2 !important;
      border-left: 5px solid #ef4444 !important;
      color: #b91c1c !important;
    }
    .m-correct {
      background: #ecfdf5 !important;
      border-left: 5px solid #10b981 !important;
      color: #047857 !important;
    }
    .m-pron { color: #0284c7 !important; }
    .m-explain { color: #334155 !important; }
    .drill-card {
      background: #ffffff !important;
      border: 1.5px solid #e2e8f0 !important;
      box-shadow: 0 10px 26px rgba(15, 23, 42, 0.07) !important;
    }
    .drill-prompt { color: #0f172a !important; }
    .drill-hint { color: #475569 !important; }
    .drill-answer {
      background: #ecfdf5 !important;
      border: 1.5px solid #10b981 !important;
    }
    .drill-ans-target { color: #047857 !important; }
    .drill-ans-pron { color: #0284c7 !important; }
    .hidden-answer {
      background: #fef3c7 !important;
      border: 1.5px dashed #f59e0b !important;
      color: #92400e !important;
    }
    .reading-box {
      background: #ffffff !important;
      border: 1.5px solid #bae6fd !important;
      box-shadow: 0 10px 26px rgba(14, 165, 233, 0.09) !important;
    }
    .reading-row {
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
    }
    .r-target { color: #0f172a !important; }
    .r-uz { color: #b45309 !important; }
    .nuance-card {
      background: #ffffff !important;
      border: 1.5px solid #ddd6fe !important;
      box-shadow: 0 10px 26px rgba(124, 58, 237, 0.08) !important;
    }
    .n-ctx { color: #7c3aed !important; }
    .n-row {
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
    }
    .n-label { color: #0284c7 !important; }
    .n-val { color: #0f172a !important; }
    .n-diff { color: #334155 !important; }
    .q-badge {
      background: #dbeafe !important;
      color: #1d4ed8 !important;
    }
    .q-opt.correct {
      background: #dcfce7 !important;
      border-color: #10b981 !important;
      color: #065f46 !important;
    }
    .q-ans {
      color: #047857 !important;
      border-top-color: #cbd5e1 !important;
    }
    .qr-card {
      background: #ffffff !important;
      border: 2px solid #bae6fd !important;
      box-shadow: 0 10px 24px rgba(15, 23, 42, 0.08) !important;
    }
    .qr-card.donate { border-color: #f59e0b !important; background: #fffbeb !important; }
    .qr-card-title { color: #0f172a !important; }
    .qr-card-sub { color: #475569 !important; }
    .scene-frame {
      background: #ffffff !important;
      border: 2px solid #cbd5e1 !important;
      box-shadow: 0 16px 34px rgba(15, 23, 42, 0.12) !important;
    }
    ` : ''}

    /* BACKGROUND ACCENTS */
    .bg-glow-1 {
      position: absolute;
      width: 800px;
      height: 800px;
      left: -200px;
      top: -200px;
      background: radial-gradient(circle, ${palette.glow1} 0%, transparent 70%);
      pointer-events: none;
    }
    .bg-glow-2 {
      position: absolute;
      width: 800px;
      height: 800px;
      right: -200px;
      bottom: -200px;
      background: radial-gradient(circle, ${palette.glow2} 0%, transparent 70%);
      pointer-events: none;
    }
    .bg-grid {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background-image: linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
                        linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px);
      background-size: 60px 60px;
      pointer-events: none;
    }

    /* HEADER */
    .header {
      position: absolute;
      top: 45px;
      left: 70px;
      right: 70px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      z-index: 10;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .course-badge {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      background: linear-gradient(135deg, rgba(59, 130, 246, 0.2), rgba(30, 58, 138, 0.4));
      border: 1px solid rgba(59, 130, 246, 0.4);
      padding: 10px 22px;
      border-radius: 40px;
      font-size: 20px;
      font-weight: 800;
      color: #93c5fd;
      letter-spacing: 0.5px;
    }
    .lesson-badge {
      background: ${palette.badgeBg};
      color: #ffffff;
      padding: 10px 24px;
      border-radius: 40px;
      font-size: 20px;
      font-weight: 900;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.35);
    }
    .header-right {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 20px;
      color: #94a3b8;
      font-weight: 700;
    }

    /* MAIN CONTENT WRAPPER */
    .content {
      position: absolute;
      top: 136px;
      left: 70px;
      right: 70px;
      bottom: 84px;
      z-index: 10;
      display: flex;
      flex-direction: column;
      justify-content: flex-start;
      padding-top: 8px;
      overflow: hidden;
    }
    .content:has(.intro-grid) {
      justify-content: center;
      padding-top: 0;
    }

    /* INTRO LAYOUT */
    .intro-grid {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 50px;
      align-items: center;
    }
    .hero-title {
      font-family: 'Outfit', sans-serif;
      font-size: ${heroFontSize};
      font-weight: 900;
      line-height: 1.12;
      margin-bottom: 24px;
      background: linear-gradient(135deg, #ffffff 35%, ${palette.accent} 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .hero-subtitle {
      font-size: 36px;
      color: #cbd5e1;
      line-height: 1.4;
      font-weight: 600;
      margin-bottom: 36px;
    }
    .hero-tags {
      display: flex;
      gap: 16px;
      flex-wrap: wrap;
    }
    .tag-item {
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      padding: 12px 24px;
      border-radius: 16px;
      font-size: 22px;
      font-weight: 700;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .feature-list {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .feature-card {
      background: linear-gradient(135deg, rgba(20, 28, 48, 0.8), rgba(15, 23, 42, 0.6));
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 20px;
      padding: 24px 28px;
      display: flex;
      align-items: center;
      gap: 22px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
    }
    .feature-icon {
      font-size: 42px;
      width: 70px;
      height: 70px;
      border-radius: 18px;
      background: rgba(59, 130, 246, 0.15);
      border: 1px solid rgba(59, 130, 246, 0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .feature-head {
      font-size: 26px;
      font-weight: 800;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .feature-desc {
      font-size: 20px;
      color: #94a3b8;
    }

    /* LESSON VOCAB / GRAMMAR CARDS LAYOUT */
    .slide-heading {
      margin-bottom: 22px;
      flex-shrink: 0;
    }
    .slide-badge {
      display: inline-block;
      font-size: 18px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #fbbf24;
      background: rgba(245, 158, 11, 0.15);
      border: 1px solid rgba(245, 158, 11, 0.3);
      padding: 6px 16px;
      border-radius: 20px;
      margin-bottom: 12px;
    }
    .slide-title-main {
      font-family: 'Outfit', sans-serif;
      font-size: 46px;
      font-weight: 900;
      color: #ffffff;
      line-height: 1.15;
    }
    .slide-desc-main {
      font-size: 24px;
      color: #94a3b8;
      margin-top: 6px;
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
    }
    .vocab-card {
      background: linear-gradient(135deg, rgba(22, 31, 53, 0.9), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-left: 6px solid #3b82f6;
      border-radius: 20px;
      padding: 20px 26px;
      box-shadow: 0 12px 30px rgba(0,0,0,0.35);
      display: flex;
      flex-direction: column;
      gap: 8px;
      position: relative;
    }
    .vocab-card:nth-child(2) { border-left-color: #10b981; }
    .vocab-card:nth-child(3) { border-left-color: #f59e0b; }
    .vocab-card:nth-child(4) { border-left-color: #ec4899; }

    .word-target {
      font-family: 'Outfit', sans-serif;
      font-size: 36px;
      font-weight: 900;
      color: #ffffff;
      line-height: 1.18;
      letter-spacing: -0.3px;
      overflow-wrap: anywhere;
      word-break: break-word;
      padding-right: 124px;
    }
    .word-pron {
      font-size: 22px;
      font-weight: 600;
      color: #38bdf8;
      font-family: monospace;
      background: rgba(56, 189, 248, 0.1);
      padding: 4px 12px;
      border-radius: 8px;
      display: inline-block;
      align-self: flex-start;
    }
    .word-trans {
      font-size: 28px;
      font-weight: 700;
      color: #fde047;
      line-height: 1.3;
    }
    .word-example {
      font-size: 21px;
      color: #94a3b8;
      margin-top: 4px;
      border-top: 1px dashed rgba(255,255,255,0.08);
      padding-top: 8px;
    }

    /* PHONETICS LAYOUT */
    .phonetics-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 22px;
    }
    .phonetic-card {
      background: linear-gradient(135deg, rgba(20, 28, 48, 0.9), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-left: 6px solid #38bdf8;
      border-radius: 20px;
      padding: 22px 26px;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 14px;
      min-width: 0;
      overflow: hidden;
    }
    .sound-badge {
      font-size: 26px;
      font-weight: 900;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.3);
      min-width: 96px;
      max-width: 100%;
      width: fit-content;
      min-height: 54px;
      height: auto;
      padding: 10px 20px;
      border-radius: 14px;
      display: inline-flex;
      align-items: center;
      justify-content: flex-start;
      flex-shrink: 0;
      text-align: left;
      line-height: 1.3;
      overflow-wrap: anywhere;
      word-break: break-word;
    }
    .sound-info { display: flex; flex-direction: column; gap: 6px; min-width: 0; width: 100%; }
    .sound-name { font-size: 22px; font-weight: 800; color: #fff; line-height: 1.3; overflow-wrap: anywhere; }
    .sound-desc { font-size: 18px; color: #94a3b8; line-height: 1.35; }
    .sound-example { font-size: 18px; color: #fde047; font-weight: 700; line-height: 1.35; }

    /* GRAMMAR LAYOUT */
    .grammar-wrapper {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 32px;
    }
    .rule-box {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9));
      border: 1px solid rgba(59, 130, 246, 0.4);
      border-radius: 24px;
      padding: 30px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .rule-title { font-size: 28px; font-weight: 900; color: #60a5fa; }
    .rule-body { font-size: 22px; color: #cbd5e1; line-height: 1.5; }
    .formula-box {
      background: rgba(0, 0, 0, 0.35);
      border: 1px dashed rgba(52, 211, 153, 0.5);
      padding: 16px 20px;
      border-radius: 12px;
      font-size: 22px;
      font-weight: 800;
      color: #34d399;
    }
    .examples-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .grammar-card {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-left: 5px solid #10b981;
      border-radius: 16px;
      padding: 18px 24px;
    }
    .g-target { font-size: 32px; font-weight: 800; color: #fff; }
    .g-pron { font-size: 19px; color: #38bdf8; font-family: monospace; }
    .g-trans { font-size: 22px; color: #fde047; font-weight: 700; margin-top: 4px; }

    /* DIALOGUE LAYOUT */
    .dialogue-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
      max-width: 1460px;
      margin: 0 auto;
      width: 100%;
    }
    .dialogue-row {
      display: flex;
      align-items: flex-start;
      gap: 20px;
    }
    .dialogue-row.reply {
      flex-direction: row-reverse;
    }
    .d-avatar {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: linear-gradient(135deg, #3b82f6, #1d4ed8);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      font-weight: 900;
      color: #fff;
      flex-shrink: 0;
    }
    .dialogue-row.reply .d-avatar {
      background: linear-gradient(135deg, #10b981, #047857);
    }
    .d-bubble {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 20px;
      padding: 14px 24px;
      max-width: 960px;
    }
    .dialogue-row.reply .d-bubble {
      background: linear-gradient(135deg, rgba(16, 185, 129, 0.15), rgba(6, 78, 59, 0.3));
      border-color: rgba(16, 185, 129, 0.3);
    }
    .d-target { font-size: 27px; font-weight: 800; color: #fff; line-height: 1.25; overflow-wrap: anywhere; }
    .d-pron { font-size: 17px; color: #38bdf8; font-family: monospace; margin: 2px 0 4px 0; overflow-wrap: anywhere; }
    .d-uzbek { font-size: 19px; color: #fde047; font-weight: 700; }

    /* CULTURE LAYOUT */
    .culture-card {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9));
      border: 1px solid rgba(245, 158, 11, 0.3);
      border-radius: 24px;
      padding: 36px 44px;
      display: flex;
      gap: 36px;
      align-items: flex-start;
    }
    .culture-icon {
      font-size: 72px;
      background: rgba(245, 158, 11, 0.15);
      border: 1px solid rgba(245, 158, 11, 0.3);
      border-radius: 24px;
      width: 120px;
      height: 120px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .culture-text { display: flex; flex-direction: column; gap: 16px; }
    .culture-headline { font-size: 34px; font-weight: 900; color: #fbbf24; }
    .culture-desc { font-size: 22px; color: #cbd5e1; line-height: 1.5; }
    .culture-tips-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-top: 10px; }
    .c-tip { background: rgba(255, 255, 255, 0.05); padding: 14px 20px; border-radius: 12px; font-size: 20px; color: #e2e8f0; }

    /* QUIZ LAYOUT */
    .quiz-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
    }
    .quiz-card {
      background: linear-gradient(135deg, rgba(22, 31, 53, 0.9), rgba(15, 23, 42, 0.95));
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 20px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .q-badge {
      font-size: 16px;
      font-weight: 800;
      color: #38bdf8;
      background: rgba(56, 189, 248, 0.15);
      padding: 4px 12px;
      border-radius: 12px;
      align-self: flex-start;
    }
    .q-title { font-size: 22px; font-weight: 800; color: #fff; line-height: 1.3; }
    .q-options { display: flex; flex-direction: column; gap: 8px; }
    .q-opt {
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(255, 255, 255, 0.08);
      padding: 10px 14px;
      border-radius: 10px;
      font-size: 18px;
      color: #cbd5e1;
    }
    .q-opt.correct {
      background: rgba(16, 185, 129, 0.2);
      border-color: #10b981;
      color: #a7f3d0;
      font-weight: 700;
    }
    .q-ans { font-size: 17px; color: #34d399; font-weight: 700; border-top: 1px dashed rgba(255,255,255,0.1); padding-top: 8px; }

    /* SUMMARY LAYOUT + YOUTUBE END SCREEN SAFE ZONE + DONAT/PDF QR */
    .summary-grid {
      display: grid;
      grid-template-columns: 1.05fr 0.95fr;
      gap: 24px;
      align-items: start;
    }
    .summary-box {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.8), rgba(15, 23, 42, 0.9));
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 22px;
      padding: 24px 26px;
    }
    .summary-box h3 { font-size: 23px; font-weight: 800; color: #38bdf8; margin-bottom: 12px; }
    .summary-list { list-style: none; display: flex; flex-direction: column; gap: 10px; font-size: 19px; color: #e2e8f0; }
    .hw-box {
      background: linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(180, 83, 9, 0.2));
      border: 1px solid rgba(245, 158, 11, 0.4);
      border-radius: 18px;
      padding: 18px 22px;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .hw-title { font-size: 21px; font-weight: 900; color: #fbbf24; }
    .hw-desc { font-size: 17px; color: #fde68a; line-height: 1.38; }
    .cta-box {
      background: linear-gradient(135deg, #ef4444, #b91c1c);
      border-radius: 14px;
      padding: 14px 18px;
      text-align: center;
      font-size: 19px;
      font-weight: 800;
      color: #fff;
      box-shadow: 0 8px 25px rgba(239, 68, 68, 0.35);
    }
    .endscreen-funnel-bar {
      margin-top: 18px;
      display: flex;
      justify-content: center;
      gap: 24px;
      align-items: center;
    }
    .qr-card {
      background: rgba(15, 23, 42, 0.94);
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      border-radius: 18px;
      padding: 12px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.28);
    }
    .qr-card.donate { border-color: rgba(245, 158, 11, 0.6); }
    .qr-card img {
      width: 110px;
      height: 110px;
      background: #ffffff;
      padding: 6px;
      border-radius: 12px;
      flex-shrink: 0;
    }
    .qr-card-title { font-size: 19px; font-weight: 900; color: #f8fafc; }
    .qr-card-sub { font-size: 15px; color: #94a3b8; margin-top: 4px; font-weight: 700; }

    /* FOOTER */
    .footer {
      position: absolute;
      bottom: 30px;
      left: 70px;
      right: 70px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 18px;
      color: #64748b;
      font-weight: 700;
      border-top: 1px solid rgba(255,255,255,0.06);
      padding-top: 15px;
      z-index: 10;
    }

    /* STUDIO PRO V3: PROGRESS BAR, INTERACTIVE HIGHLIGHTS & EXTRA LAYOUTS */
    .progress-track {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 7px;
      background: rgba(255, 255, 255, 0.08);
      z-index: 50;
    }
    .progress-fill {
      height: 100%;
      background: linear-gradient(90deg, #38bdf8, #10b981, #fbbf24);
    }
    .active-card {
      border: 2.5px solid #38bdf8 !important;
      box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.25), 0 18px 40px rgba(0, 0, 0, 0.45) !important;
      transform: scale(1.015);
      opacity: 1 !important;
      position: relative;
    }
    .dimmed-card {
      opacity: 0.46;
    }
    .speaker-pill {
      position: absolute;
      top: 14px;
      right: 16px;
      background: linear-gradient(135deg, #0284c7, #2563eb);
      color: #fff;
      font-size: 14px;
      font-weight: 800;
      padding: 4px 12px;
      border-radius: 20px;
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.45);
    }
    .hidden-answer {
      background: rgba(251, 191, 36, 0.14);
      border: 1.5px dashed rgba(251, 191, 36, 0.55);
      color: #fde68a;
      border-radius: 12px;
      padding: 12px 16px;
      font-size: 19px;
      font-weight: 700;
      text-align: center;
    }

    /* DENSE DIALOGUE & MULTI-QUESTION QUIZ GRIDS */
    .dialogue-list.dense { gap: 10px; }
    .dialogue-list.dense .d-bubble { padding: 11px 18px; max-width: 960px; }
    .dialogue-list.dense .d-avatar { width: 46px; height: 46px; font-size: 20px; }
    .dialogue-list.dense .d-target { font-size: 23px; }
    .dialogue-list.dense .d-pron { font-size: 15px; margin: 1px 0; }
    .dialogue-list.dense .d-uzbek { font-size: 16px; }
    .dialogue-with-scene {
      display: grid;
      grid-template-columns: 1.35fr 0.65fr;
      gap: 28px;
      align-items: center;
    }
    .scene-frame {
      border-radius: 22px;
      overflow: hidden;
      border: 2px solid rgba(255, 255, 255, 0.15);
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.4);
      background: rgba(15, 23, 42, 0.7);
    }
    .scene-frame img {
      width: 100%;
      height: auto;
      display: block;
      object-fit: cover;
    }
    .quiz-grid.cols-4 { grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .quiz-grid.cols-5 { grid-template-columns: repeat(3, 1fr); gap: 14px; }
    .quiz-grid.cols-4 .quiz-card, .quiz-grid.cols-5 .quiz-card { padding: 16px 18px; gap: 8px; }
    .quiz-grid.cols-4 .q-title, .quiz-grid.cols-5 .q-title { font-size: 18px; }
    .quiz-grid.cols-4 .q-opt, .quiz-grid.cols-5 .q-opt { font-size: 15px; padding: 7px 10px; }

    /* MISTAKES LAYOUT */
    .mistakes-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 28px; }
    .mistake-card {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
      border: 1.5px solid rgba(255, 255, 255, 0.1);
      border-radius: 22px;
      padding: 26px 28px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .m-wrong {
      background: rgba(239, 68, 68, 0.14);
      border-left: 5px solid #ef4444;
      padding: 12px 16px;
      border-radius: 10px;
      font-size: 21px;
      color: #fca5a5;
      font-weight: 700;
    }
    .m-correct {
      background: rgba(16, 185, 129, 0.16);
      border-left: 5px solid #10b981;
      padding: 14px 16px;
      border-radius: 10px;
      font-size: 28px;
      color: #6ee7b7;
      font-weight: 800;
    }
    .m-pron { font-size: 18px; color: #38bdf8; font-family: monospace; }
    .m-explain { font-size: 20px; color: #cbd5e1; line-height: 1.45; }

    /* SPEAKING DRILL LAYOUT */
    .drills-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 24px; }
    .drill-card {
      background: linear-gradient(135deg, rgba(22, 31, 53, 0.92), rgba(15, 23, 42, 0.96));
      border: 1.5px solid rgba(255, 255, 255, 0.12);
      border-radius: 22px;
      padding: 26px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .drill-prompt { font-size: 24px; font-weight: 800; color: #f8fafc; line-height: 1.35; }
    .drill-hint { font-size: 18px; color: #94a3b8; }
    .drill-answer {
      background: rgba(16, 185, 129, 0.18);
      border: 1.5px solid #10b981;
      border-radius: 14px;
      padding: 14px 18px;
    }
    .drill-ans-target { font-size: 28px; font-weight: 900; color: #6ee7b7; }
    .drill-ans-pron { font-size: 18px; color: #38bdf8; font-family: monospace; margin-top: 4px; }

    /* READING & NUANCE LAYOUTS */
    .reading-box {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.88), rgba(15, 23, 42, 0.94));
      border: 1.5px solid rgba(56, 189, 248, 0.28);
      border-radius: 22px;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .reading-row {
      padding: 12px 18px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.07);
    }
    .r-target { font-size: 24px; font-weight: 800; color: #ffffff; }
    .r-uz { font-size: 18px; color: #fde047; margin-top: 4px; font-weight: 600; }
    .nuance-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 26px; }
    .nuance-card {
      background: linear-gradient(135deg, rgba(30, 41, 59, 0.9), rgba(15, 23, 42, 0.95));
      border: 1.5px solid rgba(168, 85, 247, 0.35);
      border-radius: 22px;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .n-ctx { font-size: 20px; font-weight: 800; color: #c084fc; }
    .n-row { padding: 12px 16px; border-radius: 12px; background: rgba(255, 255, 255, 0.05); }
    .n-label { font-size: 14px; font-weight: 800; color: #38bdf8; text-transform: uppercase; letter-spacing: 0.5px; }
    .n-val { font-size: 24px; font-weight: 800; color: #ffffff; margin-top: 2px; }
    .n-diff { font-size: 18px; color: #cbd5e1; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="progress-track"><div class="progress-fill" style="width: ${progressPct}%;"></div></div>
  <div class="bg-glow-1"></div>
  <div class="bg-glow-2"></div>
  <div class="bg-grid"></div>

  <!-- HEADER -->
  <div class="header">
    <div class="header-left">
      <div class="course-badge">
        <span>${langMeta.flag || '🌍'}</span>
        <span>${((langMeta && (langMeta.name || langMeta.courseName)) || 'JAHON TILI').toUpperCase()} • ${cefrTag} BOSQICH</span>
      </div>
      <div class="lesson-badge">${lessonNumber}-DARS</div>
    </div>
    <div class="header-right">
      <span>${langMeta.native}</span>
      <span>•</span>
      <span>${cefrTag} Akademik Dastur</span>
      <span>•</span>
      <span>Full HD 1080p</span>
    </div>
  </div>

  <!-- CONTENT -->
  <div class="content">
    ${slide.layout === 'intro' ? `
      <div class="intro-grid">
        <div>
          <h1 class="hero-title">${slide.title}</h1>
          <p class="hero-subtitle">${slide.subtitle}</p>
          <div class="hero-tags">
            <span class="tag-item"><span>🚀</span> Studio Pro A1–C2</span>
            <span class="tag-item"><span>🎙️</span> Dual-Voice Ovoz</span>
            <span class="tag-item"><span>✨</span> ${langMeta.native}</span>
          </div>
          ${sceneDataUri ? `<div class="scene-frame" style="margin-top:24px; max-width:620px;"><img src="${sceneDataUri}" /></div>` : ''}
        </div>
        <div class="feature-list">
          ${(slide.points || [
            { icon: '🎯', title: 'Kundalik Foydali So\'zlar', desc: 'Eng ko\'p ishlatiladigan asosiy iboralar' },
            { icon: '🗣️', title: 'To\'g\'ri Talaffuz Qoidalari', desc: 'Mahalliy diktor ovozi bilan' },
            { icon: '💡', title: 'Oson O\'zbekcha Izohlar', desc: 'Har bir misol batafsil tushuntiriladi' }
          ]).map(p => `
            <div class="feature-card">
              <div class="feature-icon">${p.icon}</div>
              <div>
                <div class="feature-head">${p.title}</div>
                <div class="feature-desc">${p.desc}</div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : slide.layout === 'phonetics' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Fonetika va Talaffuz'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="phonetics-grid">
        ${(slide.sounds || []).map(s => `
          <div class="phonetic-card">
            <div class="sound-badge">${s.sound}</div>
            <div class="sound-info">
              <div class="sound-name">${s.desc}</div>
              <div class="sound-example">💡 ${s.example}</div>
            </div>
          </div>
        `).join('')}
      </div>
    ` : slide.layout === 'mistakes' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Xatolardan Saqlanish'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="mistakes-grid">
        ${(slide.mistakes || []).map((m, idx) => `
          <div class="mistake-card ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
            ${activeIndex === idx ? '<span class="speaker-pill">🔊 Tahlil</span>' : ''}
            <div class="m-wrong">❌ Xato: ${m.wrong}</div>
            <div class="m-correct">✅ To'g'ri: ${m.correct}</div>
            ${m.pron ? `<div class="m-pron">[${m.pron}]</div>` : ''}
            <div class="m-explain">💡 ${m.explainUz}</div>
          </div>
        `).join('')}
      </div>
    ` : slide.layout === 'speaking_drill' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Jonli Gapirish Mashqi'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="drills-grid">
        ${(slide.drills || []).map((dr, idx) => {
          const isOpen = activeIndex === -1 || idx < activeIndex || (idx === activeIndex && revealAnswer);
          return `
            <div class="drill-card ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
              <span class="q-badge">Mashq #${idx + 1}</span>
              <div class="drill-prompt">🗣️ ${dr.promptUz}</div>
              <div class="drill-hint">💡 ${dr.hintUz || ''}</div>
              ${isOpen ? `
                <div class="drill-answer">
                  <div class="drill-ans-target">✅ ${dr.answerTarget}</div>
                  ${dr.answerPron ? `<div class="drill-ans-pron">[${dr.answerPron}]</div>` : ''}
                </div>
              ` : `
                <div class="hidden-answer">⏳ Ovoz chiqarib aytib ko'ring...</div>
              `}
            </div>
          `;
        }).join('')}
      </div>
    ` : slide.layout === 'reading' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || "O'qib Tushunish"}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="${sceneDataUri ? 'dialogue-with-scene' : ''}">
        <div class="reading-box">
          ${(slide.sentences || []).map((s, idx) => `
            <div class="reading-row ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
              <div class="r-target">${s.target}</div>
              <div class="r-uz">${s.uzbek}</div>
            </div>
          `).join('')}
          ${slide.takeawayUz ? `<div style="font-size:18px; color:${isLight ? '#0369a1' : '#38bdf8'}; font-weight:700; margin-top:6px;">💡 ${slide.takeawayUz}</div>` : ''}
        </div>
        ${sceneDataUri ? `<div class="scene-frame"><img src="${sceneDataUri}" /></div>` : ''}
      </div>
    ` : slide.layout === 'nuance' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Uslub va Register'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="nuance-grid">
        ${(slide.items || []).map((nc, idx) => `
          <div class="nuance-card ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
            <div class="n-ctx">${nc.context}</div>
            <div class="n-row"><div class="n-label">Kundalik / Norasmiy</div><div class="n-val">${nc.everydayTarget}</div></div>
            <div class="n-row" style="border:1px solid rgba(16,185,129,0.45);"><div class="n-label" style="color:${isLight ? '#059669' : '#34d399'};">Rasmiy / Akademik</div><div class="n-val">${nc.formalTarget}</div></div>
            <div class="n-diff">💡 ${nc.diffUz}</div>
          </div>
        `).join('')}
      </div>
    ` : slide.layout === 'grammar' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Grammatika Poydevori'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="grammar-wrapper">
        <div class="rule-box">
          <div class="rule-title">Qoida va Tuzilishi</div>
          <div class="rule-body">${slide.subtitle || ''}</div>
          ${slide.formula ? `<div class="formula-box">${slide.formula}</div>` : ''}
          ${slide.tip ? `<div style="font-size:20px; color:${isLight ? '#b45309' : '#fde047'}; font-weight:700;">✨ Maslahat: ${slide.tip}</div>` : ''}
        </div>
        <div class="examples-column">
          ${(slide.examples || []).map(ex => `
            <div class="grammar-card">
              <div class="g-target">${ex.target}</div>
              ${ex.pron ? `<div class="g-pron">[${ex.pron}]</div>` : ''}
              <div class="g-trans">${ex.uzbek}</div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : slide.layout === 'dialogue' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Jonli Hayotiy Muloqot'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="${sceneDataUri ? 'dialogue-with-scene' : ''}">
        <div class="dialogue-list ${(slide.lines || []).length > 4 ? 'dense' : ''}">
          ${(slide.lines || []).map((l, idx) => `
            <div class="dialogue-row ${l.speaker === 'B' ? 'reply' : ''}">
              <div class="d-avatar">${l.avatar || l.speaker}</div>
              <div class="d-bubble ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
                <div class="d-target">${l.target}</div>
                ${l.pron ? `<div class="d-pron">[${l.pron}]</div>` : ''}
                <div class="d-uzbek">${l.uzbek}</div>
              </div>
            </div>
          `).join('')}
        </div>
        ${sceneDataUri ? `<div class="scene-frame"><img src="${sceneDataUri}" /></div>` : ''}
      </div>
    ` : slide.layout === 'culture' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Madaniyat va Odob'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="culture-card">
        <div class="culture-icon">${slide.cultureIcon || '🌍'}</div>
        <div class="culture-text">
          <div class="culture-headline">${slide.title}</div>
          <p class="culture-desc">${slide.cultureDesc || ''}</p>
          <div class="culture-tips-grid">
            ${(slide.tips || []).map(t => `<div class="c-tip">💡 ${t}</div>`).join('')}
          </div>
        </div>
        ${sceneDataUri ? `<div class="scene-frame" style="width:360px; flex-shrink:0;"><img src="${sceneDataUri}" /></div>` : ''}
      </div>
    ` : slide.layout === 'quiz' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Mini-Test'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="quiz-grid ${(slide.questions || []).length === 4 ? 'cols-4' : ((slide.questions || []).length >= 5 ? 'cols-5' : '')}">
        ${(slide.questions || []).map((q, idx) => {
          const isRevealed = activeIndex === -1 || idx < activeIndex || (idx === activeIndex && revealAnswer);
          return `
            <div class="quiz-card ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
              <span class="q-badge">Savol #${idx + 1}</span>
              <div class="q-title">${q.question}</div>
              <div class="q-options">
                ${(q.options || []).map(opt => `
                  <div class="q-opt ${(opt.isCorrect && isRevealed) ? 'correct' : ''}">
                    <strong>${opt.letter})</strong> ${opt.text}
                  </div>
                `).join('')}
              </div>
              ${isRevealed ? `<div class="q-ans">✅ ${q.explain}</div>` : `<div class="hidden-answer">⏳ Javobni toping...</div>`}
            </div>
          `;
        }).join('')}
      </div>
    ` : slide.layout === 'summary' ? `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Dars Xulosasi'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="summary-grid">
        <div class="summary-box">
          <h3>✅ Bugun O'rganilgan Yutuqlar:</h3>
          <ul class="summary-list">
            ${(slide.achievements || []).map(a => `<li>✨ ${a}</li>`).join('')}
          </ul>
        </div>
        <div style="display:flex; flex-direction:column; gap:14px;">
          <div class="hw-box">
            <div class="hw-title">📝 ${slide.homeworkTitle || 'Uyga Vazifa'}</div>
            <p class="hw-desc">${slide.homeworkDesc || ''}</p>
          </div>
          <div class="cta-box">
            🔔 Obuna bo'ling va keyingi darsni ekran burchagidan tanlang!
          </div>
        </div>
      </div>
      <div class="endscreen-funnel-bar">
        <div class="qr-card">
          ${renderState.qrBotDataUri ? `<img src="${renderState.qrBotDataUri}" alt="PDF Bot QR" />` : ''}
          <div>
            <div class="qr-card-title">📄 Bepul PDF Konspekt</div>
            <div class="qr-card-sub">@alllessons_bot • QR ni skaner qiling</div>
          </div>
        </div>
        <div class="qr-card donate">
          ${renderState.qrDonateDataUri ? `<img src="${renderState.qrDonateDataUri}" alt="Donate QR" />` : ''}
          <div>
            <div class="qr-card-title">❤️ Loyihani Qo'llab-quvvatlash</div>
            <div class="qr-card-sub">taps.uz/hojiakbarturatov • Telegram Stars</div>
          </div>
        </div>
      </div>
    ` : `
      <div class="slide-heading">
        <span class="slide-badge">${slide.badge || 'Asosiy Lug\'at va Grammatika'}</span>
        <h1 class="slide-title-main">${slide.title}</h1>
        <p class="slide-desc-main">${slide.subtitle || ''}</p>
      </div>
      <div class="cards-grid">
        ${(slide.items || []).map((item, idx) => `
          <div class="vocab-card ${activeIndex === idx ? 'active-card' : (activeIndex >= 0 ? 'dimmed-card' : '')}">
            ${activeIndex === idx ? '<span class="speaker-pill">🔊 Tinglang</span>' : ''}
            <div class="word-target">${item.target}</div>
            ${item.pron ? `<div class="word-pron">[${item.pron}]</div>` : ''}
            <div class="word-trans">${item.uzbek}</div>
            ${item.example ? `<div class="word-example">${item.example}</div>` : ''}
          </div>
        `).join('')}
      </div>
    `}
  </div>

  <!-- FOOTER -->
  <div class="footer">
    <div>YouTube: All Lessons — Ta'limiy Video Darslik</div>
    <div>Slayd ${slide.slideNumber || 1} / ${totalSlides}</div>
  </div>
</body>
</html>`;
  }

  getThumbnailHTML(lesson, langMeta) {
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@800;900&family=Plus+Jakarta+Sans:wght@700;800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1280px;
      height: 720px;
      background: linear-gradient(135deg, #ffffff 0%, #f0f9ff 52%, #fef3c7 100%);
      color: #0f172a;
      font-family: 'Plus Jakarta Sans', sans-serif;
      overflow: hidden;
      position: relative;
    }
    .bg-circle {
      position: absolute;
      width: 620px;
      height: 620px;
      right: -110px;
      top: -110px;
      background: radial-gradient(circle, rgba(244, 63, 94, 0.22) 0%, transparent 70%);
      pointer-events: none;
    }
    .bg-circle-2 {
      position: absolute;
      width: 540px;
      height: 540px;
      left: -100px;
      bottom: -100px;
      background: radial-gradient(circle, rgba(14, 165, 233, 0.24) 0%, transparent 70%);
      pointer-events: none;
    }
    .container {
      position: absolute;
      top: 50px; bottom: 50px; left: 60px; right: 60px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      z-index: 10;
    }
    .top-bar {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .pill-lesson {
      background: linear-gradient(135deg, #ef4444, #f97316);
      color: #ffffff;
      padding: 10px 26px;
      border-radius: 30px;
      font-size: 26px;
      font-weight: 900;
      box-shadow: 0 8px 20px rgba(239, 68, 68, 0.35);
    }
    .pill-lang {
      background: #ffffff;
      border: 2px solid #0284c7;
      padding: 10px 22px;
      border-radius: 30px;
      font-size: 22px;
      font-weight: 900;
      color: #0369a1;
      box-shadow: 0 6px 16px rgba(2, 132, 199, 0.14);
    }
    .main-box {
      margin: auto 0;
    }
    .thumb-title {
      font-family: 'Outfit', sans-serif;
      font-size: 78px;
      font-weight: 900;
      line-height: 1.06;
      margin-bottom: 18px;
      letter-spacing: -1px;
      color: #0f172a;
    }
    .thumb-sub {
      font-size: 34px;
      color: #b45309;
      font-weight: 800;
      line-height: 1.3;
    }
    .bottom-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .flag-native {
      display: flex;
      align-items: center;
      gap: 14px;
      font-size: 38px;
      font-weight: 900;
    }
    .badge-4k {
      background: #fbbf24;
      color: #000;
      font-weight: 900;
      font-size: 20px;
      padding: 6px 16px;
      border-radius: 10px;
    }
  </style>
</head>
<body>
  <div class="bg-circle"></div>
  <div class="bg-circle-2"></div>
  <div class="container">
    <div class="top-bar">
      <div class="pill-lesson">${lesson.lessonNumber}-DARS</div>
      <div class="pill-lang">${langMeta.flag || '🌍'} ${((langMeta && (langMeta.name || langMeta.courseName)) || 'JAHON TILI').toUpperCase()} NOLDAN</div>
    </div>
    <div class="main-box">
      <h1 class="thumb-title">${lesson.title}</h1>
      <div class="thumb-sub">${lesson.level || 'A1 Bosqich'} • 0 dan Mukammalgacha O'rganish</div>
    </div>
    <div class="bottom-bar">
      <div class="flag-native">
        <span>${langMeta.flag}</span>
        <span>${langMeta.native}</span>
      </div>
      <div class="badge-4k">1080p FULL HD</div>
    </div>
  </div>
</body>
</html>`;
  }

  async renderSlide(slide, totalSlides, lessonNumber, langMeta, outputPath, renderStateOrRetries = {}, retriesParam = 2) {
    const isNumArg = typeof renderStateOrRetries === 'number';
    const renderState = isNumArg ? {} : { ...(renderStateOrRetries || {}) };
    const retries = isNumArg ? renderStateOrRetries : (retriesParam || 2);

    if (slide && slide.layout === 'summary' && QRCode) {
      const donateUrl = slide.donationUrl || 'https://taps.uz/hojiakbarturatov';
      const botUrl = slide.botPdfUrl || `https://t.me/alllessons_bot?start=pdf_${(langMeta && langMeta.id) || slide.course || 'english'}_${lessonNumber || 1}`;
      try {
        if (!renderState.qrDonateDataUri) {
          renderState.qrDonateDataUri = await QRCode.toDataURL(donateUrl, { width: 180, margin: 1 });
        }
        if (!renderState.qrBotDataUri) {
          renderState.qrBotDataUri = await QRCode.toDataURL(botUrl, { width: 180, margin: 1 });
        }
      } catch (qrErr) {}
    }

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await this.ensureBrowser();
        const page = await this.browser.newPage();
        try {
          await page.setViewport({ width: 1920, height: 1080 });
          const html = this.getHTMLTemplate(slide, totalSlides, lessonNumber, langMeta, renderState);
          await page.setContent(html, { waitUntil: 'domcontentloaded' });
          await page.screenshot({ path: outputPath, type: 'png' });
          return outputPath;
        } finally {
          try { await page.close(); } catch (e) {}
        }
      } catch (err) {
        if (this.browser) {
          try { await this.browser.close(); } catch (e) {}
          this.browser = null;
        }
        if (attempt === retries) throw err;
        await new Promise(r => setTimeout(r, 1500));
      }
    }
  }

  async renderThumbnail(lesson, langMeta, outputPath, retries = 2) {
    // 1. Yangi yorqin och fondagi madaniy obida va 3-4 kishilik til egalari muqova generatori
    try {
      const path = require('path');
      const fs = require('fs');
      const candidates = [
        path.resolve(__dirname, '..', 'cultural_thumbnail_renderer.js'),
        path.resolve(__dirname, '..', '..', 'cultural_thumbnail_renderer.js'),
        path.resolve(process.cwd(), 'main', 'cultural_thumbnail_renderer.js'),
        path.resolve(process.cwd(), 'cultural_thumbnail_renderer.js')
      ];
      const target = candidates.find(c => fs.existsSync(c));
      if (target) {
        const { renderCulturalThumbnail } = require(target);
        const courseId = lesson.course || (langMeta && (langMeta.course || langMeta.id)) || 'turkish';
        const courseName = lesson.courseName || (langMeta && (langMeta.courseName || langMeta.name)) || courseId;
        const lessonNumber = lesson.lessonNumber || (langMeta && langMeta.round) || 1;
        const level = lesson.level || (lessonNumber <= 40 ? "A1 BOSHLANG'ICH" : (lessonNumber <= 80 ? "A2 DAVOM ETTIRUVCHI" : "B1-B2 O'RTA"));
        const hook = lesson.title || lesson.subHook || null;

        const res = await renderCulturalThumbnail({
          course: courseId,
          courseName: courseName,
          lessonNumber: lessonNumber,
          level: level,
          hook: hook
        }, outputPath);
        if (res && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
          // Har bir dars uchun kanonik thumb_light_<course>_<pad3>.png nusxasini ham yaratib borish
          try {
            const pad3 = String(lessonNumber).padStart(3, '0');
            const lightCopy = path.join(path.dirname(outputPath), `thumb_light_${courseId}_${pad3}.png`);
            if (path.resolve(lightCopy) !== path.resolve(outputPath)) {
              fs.copyFileSync(outputPath, lightCopy);
            }
          } catch (cpErr) {}
          return outputPath;
        }
      }
    } catch (cErr) {
      console.warn('Madaniy muqova generatorida ogohlantirish:', cErr.message);
    }

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await this.ensureBrowser();
        const page = await this.browser.newPage();
        try {
          await page.setViewport({ width: 1280, height: 720 });
          const html = this.getThumbnailHTML(lesson, langMeta);
          await page.setContent(html, { waitUntil: 'domcontentloaded' });
          await page.screenshot({ path: outputPath, type: 'png' });
          return outputPath;
        } finally {
          try { await page.close(); } catch (e) {}
        }
      } catch (err) {
        if (this.browser) {
          try { await this.browser.close(); } catch (e) {}
          this.browser = null;
        }
        if (attempt === retries) throw err;
        await new Promise(r => setTimeout(r, 1500));
      }
    }
  }
}

module.exports = { PolyglotSlideRenderer };
