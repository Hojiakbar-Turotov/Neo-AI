'use strict';
// main/polyglot/lesson_pdf_generator.js
// Har bir dars uchun chop etishga qulay A4 PDF lug'at va konspekt generatori (@alllessons_bot orqali tarqatiladi)

const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer-core');
const { buildLessonDataAsync } = require('./lesson_curriculum_builder');
const { LANGUAGES_77, ALL_LANGUAGES_WITH_MULTI } = require('./languages_catalog');
const { getDonationLinks } = require('../donation_config');

let QRCode = null;
try { QRCode = require('qrcode'); } catch (e) {}

const PDF_CACHE_DIR = path.join(__dirname, 'cache', 'pdf');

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

function buildLessonPdfHtml(lesson, langMeta, donateLinks, qrDataUri) {
  const slides = Array.isArray(lesson.slides) ? lesson.slides : [];
  const vocabItems = [];
  let grammarSlide = null;
  const mistakes = [];
  const dialogueLines = [];
  const quizQuestions = [];

  for (const s of slides) {
    if (s.layout === 'vocab' && Array.isArray(s.items)) vocabItems.push(...s.items);
    if (s.layout === 'grammar' && !grammarSlide) grammarSlide = s;
    if (s.layout === 'mistakes' && Array.isArray(s.mistakes)) mistakes.push(...s.mistakes);
    if (s.layout === 'dialogue' && Array.isArray(s.lines)) dialogueLines.push(...s.lines);
    if (s.layout === 'quiz' && Array.isArray(s.questions)) quizQuestions.push(...s.questions);
  }

  return `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4; margin: 14mm 15mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; font-size: 11.5pt; line-height: 1.45; }
    .header {
      background: linear-gradient(135deg, #0f172a, #1e3a8a);
      color: #ffffff;
      border-radius: 12px;
      padding: 16px 20px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .header-left h1 { font-size: 16pt; margin-bottom: 4px; }
    .header-left p { font-size: 10pt; color: #cbd5e1; }
    .cefr-pill {
      background: #fbbf24; color: #0f172a;
      font-weight: 900; font-size: 12pt;
      padding: 6px 14px; border-radius: 999px;
    }
    h2 {
      font-size: 12.5pt; color: #1e3a8a;
      margin: 14px 0 8px 0;
      padding-bottom: 4px;
      border-bottom: 2px solid #dbeafe;
    }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10.2pt; }
    th { background: #f1f5f9; color: #0f172a; text-align: left; padding: 7px 8px; border: 1px solid #cbd5e1; }
    td { padding: 6px 8px; border: 1px solid #e2e8f0; vertical-align: top; }
    tr:nth-child(even) td { background: #f8fafc; }
    .box { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #2563eb; border-radius: 6px; padding: 10px 12px; margin-bottom: 10px; }
    .mistake-row { background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 7px 10px; margin-bottom: 6px; font-size: 10.2pt; }
    .dl-row { padding: 5px 8px; border-bottom: 1px dashed #cbd5e1; font-size: 10.2pt; }
    .quiz-item { margin-bottom: 7px; font-size: 10pt; }
    .footer-support {
      margin-top: 16px;
      border: 1.5px solid #f59e0b;
      background: #fffbeb;
      border-radius: 10px;
      padding: 12px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      page-break-inside: avoid;
    }
    .footer-support img { width: 76px; height: 76px; background: #fff; padding: 4px; border-radius: 8px; border: 1px solid #fde68a; }
    .links-small { font-size: 9.5pt; color: #334155; line-height: 1.45; }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>${escapeHtml(langMeta.flag || '🌍')} ${escapeHtml(langMeta.name)} — ${lesson.lessonNumber}-Dars Konspekti</h1>
      <p>Mavzu: ${escapeHtml(lesson.topic || lesson.title)} • @hojiakbarturatov • @alllessons_bot</p>
    </div>
    <div class="cefr-pill">${escapeHtml(lesson.cefr || 'A1')} Studio Pro</div>
  </div>

  <h2>1. Asosiy Lug'at va Iboralar (${vocabItems.length} ta)</h2>
  <table>
    <thead>
      <tr>
        <th style="width:32%;">${escapeHtml(langMeta.name)}</th>
        <th style="width:24%;">Talaffuz</th>
        <th style="width:44%;">O'zbekcha Ma'no / Misol</th>
      </tr>
    </thead>
    <tbody>
      ${vocabItems.map(it => `
        <tr>
          <td><strong>${escapeHtml(it.target)}</strong></td>
          <td style="font-family:Consolas,monospace;color:#0369a1;">${it.pron ? `[${escapeHtml(it.pron)}]` : '—'}</td>
          <td>${escapeHtml(it.uzbek)}${it.example ? `<br/><small style="color:#475569;">Misol: ${escapeHtml(it.example)}</small>` : ''}</td>
        </tr>
      `).join('')}
    </tbody>
  </table>

  ${grammarSlide ? `
    <h2>2. Grammatik Qoida: ${escapeHtml(grammarSlide.title)}</h2>
    <div class="box">
      <div>${escapeHtml(grammarSlide.subtitle || '')}</div>
      ${grammarSlide.formula ? `<div style="margin-top:6px;font-weight:800;color:#047857;">Formula: ${escapeHtml(grammarSlide.formula)}</div>` : ''}
      ${grammarSlide.tip ? `<div style="margin-top:4px;color:#b45309;">Eslatma: ${escapeHtml(grammarSlide.tip)}</div>` : ''}
    </div>
  ` : ''}

  ${mistakes.length > 0 ? `
    <h2>3. Keng Tarqalgan Xatolar va To'g'ri Varianti</h2>
    ${mistakes.map(m => `
      <div class="mistake-row">
        <div>❌ <span style="color:#b91c1c;">${escapeHtml(m.wrong)}</span> &nbsp;➡️&nbsp; ✅ <strong style="color:#047857;">${escapeHtml(m.correct)}</strong></div>
        ${m.explainUz ? `<div style="color:#475569;margin-top:2px;">💡 ${escapeHtml(m.explainUz)}</div>` : ''}
      </div>
    `).join('')}
  ` : ''}

  ${dialogueLines.length > 0 ? `
    <h2>4. Jonli Hayotiy Dialog</h2>
    ${dialogueLines.map(d => `
      <div class="dl-row">
        <strong>${escapeHtml(d.speaker || 'A')}:</strong> ${escapeHtml(d.target)}
        ${d.pron ? `<span style="color:#0369a1;">[${escapeHtml(d.pron)}]</span>` : ''} — <em>${escapeHtml(d.uzbek)}</em>
      </div>
    `).join('')}
  ` : ''}

  ${quizQuestions.length > 0 ? `
    <h2>5. O'z-o'zini Tekshirish Testi</h2>
    ${quizQuestions.map((q, idx) => `
      <div class="quiz-item">
        <strong>${idx + 1}. ${escapeHtml(q.question)}</strong>
        <div>${(q.options || []).map(o => `${o.letter}) ${escapeHtml(o.text)}`).join(' &nbsp;|&nbsp; ')}</div>
        <div style="color:#047857;"><em>To'g'ri javob: ${escapeHtml(q.correctLetter || '')} (${escapeHtml(q.answerTarget || '')})</em></div>
      </div>
    `).join('')}
  ` : ''}

  <div class="footer-support">
    <div class="links-small">
      <strong>💛 Loyihani qo'llab-quvvatlang (100% bepul ta'lim davom etishi uchun):</strong><br/>
      • Uzcard / Humo / Visa: ${escapeHtml(donateLinks.taps)}<br/>
      ${donateLinks.paymeClick ? `• Payme / Click: ${escapeHtml(donateLinks.paymeClick)}<br/>` : ''}
      ${donateLinks.tribute ? `• Telegram Tribute: ${escapeHtml(donateLinks.tribute)}<br/>` : ''}
      ${donateLinks.buyMeACoffee ? `• BuyMeACoffee: ${escapeHtml(donateLinks.buyMeACoffee)}<br/>` : ''}
      ${donateLinks.patreon ? `• Patreon: ${escapeHtml(donateLinks.patreon)}<br/>` : ''}
      • YouTube: https://www.youtube.com/@hojiakbarturatov • Bot: @${escapeHtml(donateLinks.botUsername)}
    </div>
    ${qrDataUri ? `<img src="${qrDataUri}" alt="Donate QR" />` : ''}
  </div>
</body>
</html>`;
}

async function generateLessonPdf(courseId = 'english', lessonNumber = 1, options = {}) {
  const cleanCourse = String(courseId || 'english').toLowerCase().trim();
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const pad3 = String(safeNum).padStart(3, '0');
  fs.mkdirSync(PDF_CACHE_DIR, { recursive: true });
  const pdfPath = path.join(PDF_CACHE_DIR, `pdf_${cleanCourse}_${pad3}.pdf`);

  if (!options.force && fs.existsSync(pdfPath)) {
    try {
      const st = fs.statSync(pdfPath);
      const ageMs = Date.now() - st.mtimeMs;
      if (st.size > 15 * 1024 && ageMs < 30 * 24 * 3600 * 1000) {
        return { pdfPath, cached: true, sizeBytes: st.size };
      }
    } catch (e) {}
  }

  const allLangs = ALL_LANGUAGES_WITH_MULTI || LANGUAGES_77;
  const langMeta = allLangs.find(l => l.id === cleanCourse) || {
    id: cleanCourse,
    name: cleanCourse === 'turkish' ? 'Turk tili' : (cleanCourse === 'russian' ? 'Rus tili' : cleanCourse),
    flag: cleanCourse === 'turkish' ? '🇹🇷' : (cleanCourse === 'russian' ? '🇷🇺' : '🌍'),
    native: cleanCourse
  };
  const lesson = await buildLessonDataAsync(langMeta, safeNum);
  const donateLinks = getDonationLinks();

  let qrDataUri = null;
  if (QRCode) {
    try {
      qrDataUri = await QRCode.toDataURL(donateLinks.taps, { width: 160, margin: 1 });
    } catch (e) {}
  }

  const html = buildLessonPdfHtml(lesson, langMeta, donateLinks, qrDataUri);
  const execPath = findBrowserExecutable();
  if (!execPath) throw new Error('PDF yaratish uchun Chrome yoki Edge topilmadi');

  const browser = await puppeteer.launch({
    executablePath: execPath,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true
    });
    const st = fs.statSync(pdfPath);
    return { pdfPath, cached: false, sizeBytes: st.size, title: lesson.title };
  } finally {
    await browser.close().catch(() => {});
  }
}

module.exports = {
  generateLessonPdf,
  PDF_CACHE_DIR
};
