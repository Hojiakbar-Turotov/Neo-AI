'use strict';
// main/polyglot/polyglot-shorts-generator.js
// Har bir Studio Pro v3 darsidan 30-50 soniyalik vertikal (1080x1920) YouTube Short yaratuvchi modul
// Juft darslar: "5 ta muhim ibora" • Toq darslar: "3 ta eng ko'p qilinadigan xato"

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
const { PolyglotAudioGenerator } = require('./polyglot-audio-generator');

let QRCode = null;
try { QRCode = require('qrcode'); } catch (e) {}

let buildYouTubeDonateBlock = null;
try {
  ({ buildYouTubeDonateBlock } = require('../donation_config'));
} catch (e) {
  try { ({ buildYouTubeDonateBlock } = require('./donation_config')); } catch (e2) {}
}

function getFFmpegPath() {
  const localExe = path.join(__dirname, '..', 'ffmpeg.exe');
  if (fs.existsSync(localExe)) return localExe;
  try {
    const s = require('ffmpeg-static');
    if (s && fs.existsSync(s)) return s;
  } catch (e) {}
  return 'ffmpeg';
}

function findBrowserExecutable() {
  const candidates = [
    process.env.PROGRAMFILES ? path.join(process.env.PROGRAMFILES, 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env['PROGRAMFILES(X86)'] ? path.join(process.env['PROGRAMFILES(X86)'], 'Google\\Chrome\\Application\\chrome.exe') : null,
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe') : null,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ].filter(Boolean);
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function collectLessonContentForShort(lesson) {
  const slides = Array.isArray(lesson?.slides) ? lesson.slides : [];
  const vocabItems = [];
  const mistakes = [];

  for (const s of slides) {
    if (s.layout === 'vocab' && Array.isArray(s.items)) {
      for (const it of s.items) {
        if (it && it.target && it.uzbek) vocabItems.push(it);
      }
    }
    if (s.layout === 'mistakes' && Array.isArray(s.mistakes)) {
      for (const m of s.mistakes) {
        if (m && m.wrong && m.correct) mistakes.push(m);
      }
    }
  }
  return { vocabItems, mistakes };
}

function buildShortStoryboard(lesson, langMeta) {
  const lNum = Number(lesson.lessonNumber || 1);
  const langName = langMeta?.name || lesson.courseName || 'Chet tili';
  const flag = langMeta?.flag || '🌍';
  const { vocabItems, mistakes } = collectLessonContentForShort(lesson);

  const isEven = (lNum % 2 === 0);
  const useMistakesMode = !isEven && mistakes.length >= 2;
  const frames = [];

  if (useMistakesMode) {
    const picked = mistakes.slice(0, 3);
    // Agar xatolar 2 ta bo'lsa 3-karta uchun asosiy grammatik/ibora eslatmasini qo'shamiz
    if (picked.length < 3 && vocabItems.length > 0) {
      picked.push({
        wrong: `"${vocabItems[0].uzbek}" ni so'zma-so'z tarjima qilish`,
        correct: vocabItems[0].target,
        explainUz: vocabItems[0].pron ? `To'g'ri talaffuzi: [${vocabItems[0].pron}]` : 'Tabiiy ibora bilan ayting'
      });
    }
    frames.push({
      type: 'hook',
      badge: `${flag} ${langName.toUpperCase()} • ${lNum}-DARS`,
      headline: `90% o'rganuvchilar adashadigan ${picked.length} ta xato!`,
      subline: lesson.topic || '',
      narration: `${langName}da ko'pchilik yo'l qo'yadigan ${picked.length} ta muhim xatoni 40 soniyada tuzatamiz!`
    });
    picked.forEach((m, idx) => {
      frames.push({
        type: 'mistake',
        step: `${idx + 1} / ${picked.length}`,
        badge: `❌ Xato vs ✅ To'g'ri (${idx + 1}-holat)`,
        wrong: m.wrong,
        correct: m.correct,
        explain: m.explainUz || '',
        narration: `${idx + 1}-xato: ${m.wrong}. To'g'ri varianti: [TARGET: ${m.correct}].`
      });
    });
  } else {
    const picked = vocabItems.slice(0, 4);
    frames.push({
      type: 'hook',
      badge: `${flag} ${langName.toUpperCase()} • ${lNum}-DARS`,
      headline: `${picked.length} ta eng kerakli ibora — 40 soniyada!`,
      subline: lesson.topic || '',
      narration: `Bugun ${langName}da eng ko'p ishlatiladigan ${picked.length} ta oltin iborani birga yodlaymiz!`
    });
    picked.forEach((it, idx) => {
      frames.push({
        type: 'vocab',
        step: `${idx + 1} / ${picked.length}`,
        badge: `🗣️ ${langName} • ${idx + 1}-ibora`,
        target: it.target,
        pron: it.pron || '',
        uzbek: it.uzbek,
        narration: `${idx + 1}: [TARGET: ${it.target}] — "${it.uzbek}".`
      });
    });
  }

  frames.push({
    type: 'cta',
    badge: `⬇️ TO'LIQ DARS VA HAVOLALAR`,
    headline: `To'liq ${lNum}-dars va barcha havolalar kommentariyada!`,
    subline: `Telegram bot: @alllessons_bot\nDonat: taps.uz/hojiakbarturatov`,
    narration: `To'liq dars havolasi va bepul PDF lug'at pastdagi kommentariyada sizni kutmoqda. Obuna bo'ling!`
  });

  return { mode: useMistakesMode ? '3_mistakes' : 'top_phrases', frames };
}

const SHORT_LIGHT_PALETTES = [
  { bg: 'linear-gradient(160deg, #e0f2fe 0%, #ffffff 48%, #fef3c7 100%)', orb1: 'rgba(14, 165, 233, 0.28)', orb2: 'rgba(245, 158, 11, 0.26)', accent: '#0284c7', accentSoft: '#e0f2fe', accentBorder: '#38bdf8', bar: 'linear-gradient(90deg, #0284c7, #f97316)' },
  { bg: 'linear-gradient(160deg, #d1fae5 0%, #ffffff 48%, #e0f2fe 100%)', orb1: 'rgba(16, 185, 129, 0.28)', orb2: 'rgba(56, 189, 248, 0.26)', accent: '#059669', accentSoft: '#d1fae5', accentBorder: '#10b981', bar: 'linear-gradient(90deg, #059669, #0284c7)' },
  { bg: 'linear-gradient(160deg, #ffedd5 0%, #ffffff 48%, #fce7f3 100%)', orb1: 'rgba(249, 115, 22, 0.26)', orb2: 'rgba(236, 72, 153, 0.24)', accent: '#ea580c', accentSoft: '#ffedd5', accentBorder: '#fb923c', bar: 'linear-gradient(90deg, #ea580c, #e11d48)' },
  { bg: 'linear-gradient(160deg, #ede9fe 0%, #ffffff 48%, #e0f2fe 100%)', orb1: 'rgba(139, 92, 246, 0.26)', orb2: 'rgba(14, 165, 233, 0.24)', accent: '#7c3aed', accentSoft: '#ede9fe', accentBorder: '#a78bfa', bar: 'linear-gradient(90deg, #7c3aed, #0284c7)' },
  { bg: 'linear-gradient(160deg, #cffafe 0%, #ffffff 48%, #fef9c3 100%)', orb1: 'rgba(6, 182, 212, 0.28)', orb2: 'rgba(234, 179, 8, 0.24)', accent: '#0891b2', accentSoft: '#cffafe', accentBorder: '#22d3ee', bar: 'linear-gradient(90deg, #0891b2, #f59e0b)' },
  { bg: 'linear-gradient(160deg, #ffe4e6 0%, #ffffff 48%, #dbeafe 100%)', orb1: 'rgba(244, 63, 94, 0.24)', orb2: 'rgba(59, 130, 246, 0.24)', accent: '#e11d48', accentSoft: '#ffe4e6', accentBorder: '#fb7185', bar: 'linear-gradient(90deg, #e11d48, #2563eb)' }
];

function buildShortFrameHtml(frame, idx, total, lesson, langMeta, qrDataUri = null) {
  const lNum = Math.max(1, Number(lesson?.lessonNumber || 1));
  const pal = SHORT_LIGHT_PALETTES[(lNum - 1) % SHORT_LIGHT_PALETTES.length];
  const cefr = lesson?.cefr || 'A1';
  const progressPct = Math.round(((idx + 1) / total) * 100);
  let mainHtml = '';

  if (frame.type === 'hook') {
    mainHtml = `
      <div class="badge">${escapeHtml(frame.badge)} • ${cefr}</div>
      <div class="hero-card">
        <div class="hero-icon">⚡</div>
        <h1 class="hero-title">${escapeHtml(frame.headline)}</h1>
        <p class="hero-sub">${escapeHtml(frame.subline)}</p>
      </div>
      <div class="pill-note">🔊 Diktor bilan birga takrorlang!</div>
    `;
  } else if (frame.type === 'mistake') {
    mainHtml = `
      <div class="badge">${escapeHtml(frame.badge)}</div>
      <div class="card wrong-card">
        <div class="lbl bad">❌ NOTO'G'RI</div>
        <div class="txt bad-txt">${escapeHtml(frame.wrong)}</div>
      </div>
      <div class="card right-card">
        <div class="lbl good">✅ TO'G'RI</div>
        <div class="txt good-txt">${escapeHtml(frame.correct)}</div>
        ${frame.explain ? `<div class="explain">${escapeHtml(frame.explain)}</div>` : ''}
      </div>
    `;
  } else if (frame.type === 'vocab') {
    mainHtml = `
      <div class="badge">${escapeHtml(frame.badge)}</div>
      <div class="card vocab-card">
        <div class="step-pill">${escapeHtml(frame.step)}</div>
        <div class="v-target">${escapeHtml(frame.target)}</div>
        ${frame.pron ? `<div class="v-pron">[${escapeHtml(frame.pron)}]</div>` : ''}
        <div class="divider"></div>
        <div class="v-uz">${escapeHtml(frame.uzbek)}</div>
      </div>
    `;
  } else {
    mainHtml = `
      <div class="badge">${escapeHtml(frame.badge)}</div>
      <div class="card cta-card">
        <h2 class="cta-title">${escapeHtml(frame.headline)}</h2>
        <div class="cta-pill">⬇️ Havolalar kommentariyada!</div>
        <div class="cta-lines">
          <div class="cta-row">📄 Bepul PDF: <strong>@alllessons_bot</strong></div>
          <div class="cta-row">❤️ Qo'llab-quvvatlash: <strong>taps.uz/hojiakbarturatov</strong></div>
        </div>
        ${qrDataUri ? `<div class="qr-wrap"><img src="${qrDataUri}" alt="QR" /><div>Skaner qiling</div></div>` : ''}
      </div>
    `;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1080px; height: 1920px;
      background: ${pal.bg};
      color: #0f172a;
      font-family: 'Segoe UI', Arial, sans-serif;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: 90px 64px 210px 64px;
      position: relative; overflow: hidden;
    }
    .orb-1 { position: absolute; width: 680px; height: 680px; top: -180px; right: -160px; border-radius: 50%; background: radial-gradient(circle, ${pal.orb1} 0%, transparent 70%); pointer-events: none; }
    .orb-2 { position: absolute; width: 660px; height: 660px; bottom: -160px; left: -160px; border-radius: 50%; background: radial-gradient(circle, ${pal.orb2} 0%, transparent 70%); pointer-events: none; }
    .p-track { position: absolute; top: 0; left: 0; right: 0; height: 14px; background: rgba(15,23,42,0.08); z-index: 5; }
    .p-fill { height: 100%; width: ${progressPct}%; background: ${pal.bar}; }
    .top-brand {
      position: relative; z-index: 2;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 30px; font-weight: 900; color: #334155; letter-spacing: 0.4px;
    }
    .center-wrap { position: relative; z-index: 2; display: flex; flex-direction: column; gap: 36px; align-items: stretch; }
    .badge {
      align-self: center;
      background: ${pal.accentSoft};
      border: 3px solid ${pal.accentBorder};
      color: ${pal.accent}; font-size: 34px; font-weight: 900;
      padding: 16px 36px; border-radius: 999px; text-align: center;
      box-shadow: 0 8px 20px rgba(15,23,42,0.08);
    }
    .hero-card, .card {
      background: #ffffff;
      border: 3px solid #e2e8f0;
      border-radius: 38px; padding: 54px 44px;
      box-shadow: 0 24px 55px rgba(15,23,42,0.11);
    }
    .hero-icon { font-size: 98px; text-align: center; margin-bottom: 22px; }
    .hero-title { font-size: 68px; font-weight: 900; line-height: 1.16; text-align: center; color: #0f172a; }
    .hero-sub { font-size: 40px; color: #b45309; text-align: center; margin-top: 28px; font-weight: 800; line-height: 1.3; }
    .pill-note {
      align-self: center; background: linear-gradient(135deg, #ef4444, #f97316); color: #ffffff;
      font-size: 36px; font-weight: 900; padding: 20px 42px; border-radius: 999px;
      box-shadow: 0 12px 28px rgba(239,68,68,0.32);
    }
    .wrong-card { border-color: #f87171; background: #fef2f2; }
    .right-card { border-color: #34d399; background: #ecfdf5; }
    .lbl { font-size: 34px; font-weight: 900; margin-bottom: 16px; letter-spacing: 0.8px; }
    .lbl.bad { color: #b91c1c; }
    .lbl.good { color: #047857; }
    .txt { font-size: 52px; font-weight: 900; line-height: 1.25; }
    .bad-txt { color: #991b1b; text-decoration: line-through rgba(220,38,38,0.7) 5px; }
    .good-txt { color: #064e3b; }
    .explain { margin-top: 22px; font-size: 34px; color: #334155; font-weight: 600; line-height: 1.4; border-top: 2px dashed #a7f3d0; padding-top: 18px; }
    .vocab-card { text-align: center; display: flex; flex-direction: column; gap: 28px; border-color: ${pal.accentBorder}; }
    .step-pill { align-self: center; font-size: 30px; font-weight: 900; color: #ffffff; background: ${pal.accent}; padding: 10px 28px; border-radius: 999px; }
    .v-target { font-size: 76px; font-weight: 900; color: #0f172a; line-height: 1.16; word-break: break-word; }
    .v-pron { align-self: center; font-size: 42px; color: #0369a1; background: #e0f2fe; border: 2px solid #bae6fd; padding: 8px 26px; border-radius: 16px; font-family: Consolas, monospace; font-weight: 800; }
    .divider { height: 3px; background: #e2e8f0; margin: 6px 40px; border-radius: 4px; }
    .v-uz { font-size: 56px; font-weight: 900; color: #b45309; line-height: 1.24; }
    .cta-card { text-align: center; display: flex; flex-direction: column; gap: 28px; border-color: #fb7185; }
    .cta-title { font-size: 52px; font-weight: 900; color: #0f172a; line-height: 1.22; }
    .cta-pill {
      align-self: center; background: linear-gradient(135deg, #ef4444, #f97316); color: #ffffff;
      font-size: 36px; font-weight: 900; padding: 18px 36px; border-radius: 999px;
      box-shadow: 0 12px 26px rgba(239,68,68,0.28);
    }
    .cta-lines { display: flex; flex-direction: column; gap: 16px; font-size: 35px; color: #1e293b; font-weight: 700; }
    .cta-row { background: #f8fafc; border: 2px solid #e2e8f0; padding: 20px 26px; border-radius: 20px; }
    .qr-wrap { display: flex; flex-direction: column; align-items: center; gap: 10px; font-size: 28px; color: #475569; font-weight: 800; }
    .qr-wrap img { width: 220px; height: 220px; background: #ffffff; border: 3px solid #e2e8f0; padding: 12px; border-radius: 22px; }
    .footer-brand { position: relative; z-index: 2; text-align: center; font-size: 30px; color: #475569; font-weight: 900; }
  </style>
</head>
<body>
  <div class="orb-1"></div>
  <div class="orb-2"></div>
  <div class="p-track"><div class="p-fill"></div></div>
  <div class="top-brand">
    <span>77 JAHON TILLARI AKADEMIYASI</span>
    <span>#Shorts</span>
  </div>
  <div class="center-wrap">${mainHtml}</div>
  <div class="footer-brand">@hojiakbarturatov • ${escapeHtml(langMeta?.name || '')}</div>
</body>
</html>`;
}

function runFfmpeg(ffmpegPath, args) {
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegPath, args, { windowsHide: true });
    let stderr = '';
    proc.stderr?.on('data', d => { stderr += d.toString().slice(-500); });
    proc.on('close', code => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg shorts code ${code}: ${stderr.slice(-240)}`));
    });
    proc.on('error', reject);
  });
}

async function generateShortFromLesson(lesson, langMeta, options = {}) {
  const ffmpegPath = getFFmpegPath();
  const course = langMeta?.id || lesson?.course || 'english';
  const lNum = Number(lesson?.lessonNumber || 1);
  const pad3 = String(lNum).padStart(3, '0');
  const outDir = path.join(__dirname, '..', 'output');
  fs.mkdirSync(outDir, { recursive: true });
  const finalVideoPath = options.outputPath || path.join(outDir, `short_${course}_${pad3}.mp4`);
  const metaPath = path.join(outDir, `short_metadata_${lesson.id || `${course}_${pad3}`}.json`);
  const tempDir = path.join(outDir, `temp_short_${course}_${pad3}_${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const storyboard = buildShortStoryboard(lesson, langMeta);
  const frames = storyboard.frames;
  const audioGen = options.audioGenerator || new PolyglotAudioGenerator();
  const ownAudioGen = !options.audioGenerator;

  let qrDataUri = null;
  if (QRCode) {
    try {
      qrDataUri = await QRCode.toDataURL('https://taps.uz/hojiakbarturatov', { width: 240, margin: 1 });
    } catch (e) {}
  }

  let browser = null;
  try {
    const execPath = findBrowserExecutable();
    if (!execPath) throw new Error('Chrome/Edge topilmadi (Shorts HTML->PNG uchun kerak)');
    browser = await puppeteer.launch({
      executablePath: execPath,
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });

    const segmentVideos = [];
    for (let i = 0; i < frames.length; i++) {
      const fr = frames[i];
      const pngPath = path.join(tempDir, `frame_${i}.png`);
      const audioPath = path.join(tempDir, `audio_${i}.mp3`);
      const segPath = path.join(tempDir, `seg_${i}.mp4`);

      const html = buildShortFrameHtml(fr, i, frames.length, lesson, langMeta, qrDataUri);
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      await page.screenshot({ path: pngPath, type: 'png' });

      await audioGen.generateSlideAudio(fr.narration, langMeta, audioPath, tempDir);
      await runFfmpeg(ffmpegPath, [
        '-y',
        '-loop', '1',
        '-i', pngPath,
        '-i', audioPath,
        '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,fps=24',
        '-c:v', 'libx264',
        '-preset', 'medium',
        '-crf', '19',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '44100',
        '-ac', '2',
        '-shortest',
        segPath
      ]);
      segmentVideos.push(segPath);
    }
    await browser.close();
    browser = null;

    const listPath = path.join(tempDir, 'concat.txt');
    fs.writeFileSync(listPath, segmentVideos.map(v => `file '${v.replace(/\\/g, '/')}'`).join('\n'), 'utf8');
    const rawMerged = path.join(tempDir, 'raw_short.mp4');
    await runFfmpeg(ffmpegPath, ['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', rawMerged]);

    // Loudnorm -14 LUFS + faststart (58 soniyadan oshsa xavfsiz kesish)
    await runFfmpeg(ffmpegPath, [
      '-y',
      '-i', rawMerged,
      '-t', '58',
      '-c:v', 'copy',
      '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-movflags', '+faststart',
      finalVideoPath
    ]);

    const mainVideoUrl = options.mainVideoUrl || 'https://www.youtube.com/@hojiakbarturatov';
    const donateBlock = typeof buildYouTubeDonateBlock === 'function'
      ? buildYouTubeDonateBlock({ course, lessonNumber: lNum })
      : `📄 Bepul PDF lug'at: https://t.me/alllessons_bot?start=pdf_${course}_${lNum}\n❤️ Donat: https://taps.uz/hojiakbarturatov`;

    const shortTitleRaw = storyboard.mode === '3_mistakes'
      ? `${langMeta?.name || course}: 3 ta eng ko'p xato! (${lNum}-dars) #Shorts`
      : `${langMeta?.name || course}: 4 ta kerakli ibora (${lNum}-dars) #Shorts`;
    const shortMetadata = {
      lessonId: lesson.id,
      course,
      lessonNumber: lNum,
      mode: storyboard.mode,
      renderedFile: path.basename(finalVideoPath),
      title: shortTitleRaw.slice(0, 100),
      description: `${langMeta?.flag || '🌍'} ${langMeta?.name || course} — ${lNum}-DARS Qisqa Dars (#Shorts)\n\n🎥 To'liq 8-12 daqiqalik video dars: ${mainVideoUrl}\n\n${donateBlock}\n\n#Shorts #${String(langMeta?.name || course).replace(/\s+/g, '')} #TilOrganish`,
      tags: ['Shorts', langMeta?.name || course, 'til organish', `${lNum}-dars`],
      createdAt: new Date().toISOString()
    };
    fs.writeFileSync(metaPath, JSON.stringify(shortMetadata, null, 2), 'utf8');

    return {
      videoPath: finalVideoPath,
      metadataPath: metaPath,
      metadata: shortMetadata,
      mode: storyboard.mode,
      framesCount: frames.length
    };
  } finally {
    if (browser) { try { await browser.close(); } catch (e) {} }
    if (ownAudioGen) { try { audioGen.closeAllClients(); } catch (e) {} }
    try { fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}
  }
}

module.exports = {
  generateShortFromLesson,
  buildShortStoryboard
};
