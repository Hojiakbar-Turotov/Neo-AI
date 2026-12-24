// main/russian/russian-slide-renderer.js
// Puppeteer-core yordamida Rus tili darslari uchun 1920x1080 Full HD slaydlar va YouTube Thumbnail yaratish

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

class RussianSlideRenderer {
  constructor() {
    this.browser = null;
  }

  async init() {
    if (!this.browser) {
      this.browser = await puppeteer.launch({
        executablePath: EDGE_PATH,
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--font-render-hinting=none'
        ]
      });
    }
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }

  getHTMLTemplate(slide, totalSlides, lessonNumber = 1) {
    let mainContentHtml = '';

    if (slide.layout === 'intro') {
      mainContentHtml = `
        <div class="intro-grid">
          <div class="intro-left">
            <div class="badge-flag">🇷🇺 RUS TILI NOLDAN • RASMIY O'QUV DASTURI</div>
            <h1 class="main-title">${slide.title}</h1>
            <h2 class="sub-title">${slide.subtitle}</h2>
            <div class="rule-summary-pill">
              <span class="pill-red">${lessonNumber}-Dars</span>
              <span class="pill-divider">➔</span>
              <span class="pill-blue">${slide.points ? slide.points[0]?.title : "A1 Grammatika"}</span>
              <span class="pill-label">Rus Tili Noldan</span>
            </div>
          </div>
          <div class="intro-right">
            ${(slide.points || []).map(p => `
              <div class="feature-card">
                <div class="feature-icon">${p.icon}</div>
                <div>
                  <div class="feature-title">${p.title}</div>
                  <div class="feature-desc">${p.desc}</div>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    } else if (slide.layout === 'conjugation-table') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill purple-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="conj-grid">
          ${(slide.rows || []).map(r => `
            <div class="conj-card">
              <div class="conj-pron">${r.pron}</div>
              <div class="conj-formula">
                <span class="conj-base">${r.base}</span>
                <span class="conj-suffix">${r.suffix}</span>
              </div>
              <div class="conj-arrow">➔</div>
              <div class="conj-result">${r.result}</div>
              <div class="conj-uz">${r.uz}</div>
            </div>
          `).join('')}
        </div>
        ${slide.note ? `
          <div class="harmony-tip" style="margin-top: 20px;">
            <span class="tip-icon">💡</span>
            ${slide.note}
          </div>
        ` : ''}
      `;
    } else if (slide.layout === 'comparison') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill gold-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="comparison-grid">
          ${(slide.pairs || []).map(pair => `
            <div class="compare-card">
              <div class="compare-left">${pair.left}</div>
              <div class="compare-arrow">➔</div>
              <div class="compare-right">${pair.right}</div>
              ${pair.note ? `<div class="compare-note">${pair.note}</div>` : ''}
            </div>
          `).join('')}
        </div>
        ${slide.note ? `
          <div class="harmony-tip" style="margin-top: 20px;">
            <span class="tip-icon">💡</span>
            ${slide.note}
          </div>
        ` : ''}
      `;
    } else if (slide.layout === 'pictogram-grid') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill gold-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="pictogram-grid">
          ${(slide.items || []).map(item => `
            <div class="picto-card ${item.theme || ''}">
              <div class="picto-visual">${item.icon}</div>
              <div class="picto-content">
                <div class="picto-ru">${item.ru}</div>
                ${item.trans ? `<div class="picto-trans">${item.trans}</div>` : ''}
                <div class="picto-uz">${item.uz}</div>
                ${item.badge ? `<div class="picto-badge-wrap"><span class="picto-badge">${item.badge}</span></div>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        ${slide.note ? `
          <div class="harmony-tip" style="margin-top: 20px;">
            <span class="tip-icon">💡</span>
            ${slide.note}
          </div>
        ` : ''}
      `;
    } else if (slide.layout === 'words-grid') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="words-grid">
          ${(slide.words || []).map(w => `
            <div class="word-card">
              ${w.icon ? `<div class="word-icon">${w.icon}</div>` : ''}
              <div class="word-formula">
                <span class="base-word">${w.base}</span>
                ${w.suffix ? `<span class="suffix-span suffix-blue">${w.suffix}</span>` : ''}
              </div>
              <div class="word-arrow">➔</div>
              <div class="word-result">
                <span class="plural-word">${w.result}</span>
                <span class="uz-translation">(${w.uz})</span>
              </div>
            </div>
          `).join('')}
        </div>
        ${slide.note ? `
          <div class="harmony-tip" style="margin-top: 20px;">
            <span class="tip-icon">💡</span>
            ${slide.note}
          </div>
        ` : ''}
      `;
    } else if (slide.layout === 'dialogue') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill green-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="dialogue-container">
          ${(slide.dialogues || []).map((d, idx) => `
            <div class="dialogue-bubble ${idx % 2 === 0 ? 'bubble-left' : 'bubble-right'}">
              <div class="speaker-tag">${d.speaker}</div>
              <div class="speech-text">${d.text}</div>
              <div class="speech-tr">${d.tr}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'quiz') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill warning-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="quiz-grid">
          ${(slide.questions || []).map(q => `
            <div class="quiz-card">
              <div class="quiz-q">${q.q}</div>
              <div class="quiz-options">
                ${(q.options || []).map(opt => `
                  <div class="quiz-opt ${opt.startsWith(q.correct.substring(0, 2)) ? 'opt-correct' : ''}">${opt}</div>
                `).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'outro') {
      mainContentHtml = `
        <div class="outro-container">
          <div class="outro-header">
            <span class="badge-pill gold-badge">${slide.badge}</span>
            <h1 class="slide-title">${slide.title}</h1>
            <p class="slide-subtitle">${slide.subtitle}</p>
          </div>
          <div class="summary-box">
            <h3>📌 ASOSIY QOIDALAR VA NATIJALAR</h3>
            <ul>
              ${(slide.summaryPoints || []).map(p => `<li>${p}</li>`).join('')}
            </ul>
          </div>
          ${slide.cta ? `
            <div class="cta-banner">
              <span class="cta-icon">🚀</span>
              <span class="cta-text">${slide.cta}</span>
            </div>
          ` : ''}
        </div>
      `;
    } else {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge || ''}</span>
          <h1 class="slide-title">${slide.title || ''}</h1>
          <p class="slide-subtitle">${slide.subtitle || ''}</p>
        </div>
        <div class="points-list">
          ${(slide.points || []).map(p => `
            <div class="point-item">
              <div class="point-icon">${p.icon || '📌'}</div>
              <div>
                <div class="point-title">${p.title}</div>
                <div class="point-desc">${p.desc}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    }

    return `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700;800;900&family=Inter:wght@400;500;600;700&display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      background: radial-gradient(circle at 10% 20%, #0d1b2a 0%, #09111e 50%, #030712 100%);
      color: #f8fafc;
      font-family: 'Montserrat', sans-serif;
      position: relative;
    }

    /* Ambient Background Glow */
    .glow-sphere-1 {
      position: absolute;
      top: -150px;
      right: -100px;
      width: 650px;
      height: 650px;
      background: radial-gradient(circle, rgba(14, 165, 233, 0.15) 0%, rgba(14, 165, 233, 0) 70%);
      pointer-events: none;
    }
    .glow-sphere-2 {
      position: absolute;
      bottom: -200px;
      left: -100px;
      width: 750px;
      height: 750px;
      background: radial-gradient(circle, rgba(239, 68, 68, 0.12) 0%, rgba(239, 68, 68, 0) 70%);
      pointer-events: none;
    }

    .slide-wrapper {
      width: 1920px;
      height: 1080px;
      padding: 60px 90px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      z-index: 2;
    }

    /* Top Bar */
    .header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid rgba(255, 255, 255, 0.08);
      padding-bottom: 20px;
    }
    .brand-title {
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 2px;
      color: #38bdf8;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .live-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(239, 68, 68, 0.2);
      border: 1px solid rgba(239, 68, 68, 0.5);
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 700;
      color: #fca5a5;
    }
    .pulse-dot {
      width: 10px;
      height: 10px;
      background: #ef4444;
      border-radius: 50%;
      box-shadow: 0 0 10px #ef4444;
    }

    /* Center Content Stage */
    .stage {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: center;
      padding: 30px 0;
    }

    /* Headings */
    .badge-pill {
      display: inline-block;
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.4);
      color: #7dd3fc;
      padding: 6px 16px;
      border-radius: 20px;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 1px;
      margin-bottom: 12px;
      text-transform: uppercase;
    }
    .purple-badge {
      background: rgba(168, 85, 247, 0.18);
      border-color: rgba(168, 85, 247, 0.4);
      color: #d8b4fe;
    }
    .gold-badge {
      background: rgba(245, 158, 11, 0.18);
      border-color: rgba(245, 158, 11, 0.4);
      color: #fcd34d;
    }
    .green-badge {
      background: rgba(16, 185, 129, 0.18);
      border-color: rgba(16, 185, 129, 0.4);
      color: #6ee7b7;
    }
    .warning-badge {
      background: rgba(239, 68, 68, 0.18);
      border-color: rgba(239, 68, 68, 0.4);
      color: #fca5a5;
    }

    .slide-title {
      font-size: 46px;
      font-weight: 800;
      color: #ffffff;
      line-height: 1.2;
      letter-spacing: -0.5px;
    }
    .slide-subtitle {
      font-size: 23px;
      color: #94a3b8;
      margin-top: 8px;
      font-weight: 500;
    }

    /* Layout: Intro */
    .intro-grid {
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 50px;
      align-items: center;
    }
    .badge-flag {
      display: inline-block;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      padding: 8px 18px;
      border-radius: 30px;
      font-size: 16px;
      font-weight: 700;
      color: #f8fafc;
      margin-bottom: 20px;
    }
    .main-title {
      font-size: 58px;
      font-weight: 900;
      color: #ffffff;
      line-height: 1.15;
      margin-bottom: 15px;
      letter-spacing: -1px;
    }
    .sub-title {
      font-size: 26px;
      font-weight: 500;
      color: #38bdf8;
      margin-bottom: 30px;
      line-height: 1.3;
    }
    .rule-summary-pill {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      background: #1e293b;
      padding: 10px 20px;
      border-radius: 40px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      font-size: 18px;
    }
    .pill-red {
      background: #ef4444;
      color: #ffffff;
      font-weight: 800;
      padding: 4px 12px;
      border-radius: 20px;
    }
    .pill-blue {
      color: #38bdf8;
      font-weight: 700;
    }
    .pill-divider { color: #64748b; }
    .pill-label { color: #94a3b8; }

    .feature-card {
      background: rgba(30, 41, 59, 0.7);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      padding: 22px 28px;
      margin-bottom: 16px;
      display: flex;
      align-items: center;
      gap: 20px;
      backdrop-filter: blur(10px);
    }
    .feature-icon {
      font-size: 38px;
      background: rgba(255, 255, 255, 0.08);
      width: 70px;
      height: 70px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.15);
    }
    .feature-title {
      font-size: 22px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .feature-desc {
      font-size: 17px;
      color: #94a3b8;
    }

    /* Layout: Conjugation Table */
    .conj-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-top: 25px;
    }
    .conj-card {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(168, 85, 247, 0.3);
      border-radius: 16px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.25);
    }
    .conj-pron {
      font-size: 18px;
      font-weight: 700;
      color: #c084fc;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .conj-formula {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 24px;
      font-weight: 700;
    }
    .conj-base { color: #94a3b8; }
    .conj-suffix { color: #f43f5e; font-weight: 800; }
    .conj-arrow { color: #64748b; font-size: 18px; }
    .conj-result {
      font-size: 30px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: 0.5px;
    }
    .conj-uz {
      font-size: 18px;
      color: #38bdf8;
      font-weight: 500;
    }

    /* Layout: Comparison Grid */
    .comparison-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 20px;
      margin-top: 25px;
    }
    .compare-card {
      background: rgba(30, 41, 59, 0.8);
      border: 1px solid rgba(245, 158, 11, 0.3);
      border-radius: 16px;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .compare-left {
      font-size: 28px;
      font-weight: 800;
      color: #fcd34d;
    }
    .compare-arrow { font-size: 20px; color: #64748b; }
    .compare-right {
      font-size: 22px;
      font-weight: 700;
      color: #ffffff;
    }
    .compare-note {
      font-size: 17px;
      color: #94a3b8;
      background: rgba(0, 0, 0, 0.25);
      padding: 8px 12px;
      border-radius: 8px;
    }

    /* Layout: Pictogram Grid (Vizual Piktogrammalar & Rasmli Tushuntirish) */
    .pictogram-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
      margin-top: 25px;
    }
    .picto-card {
      background: rgba(30, 41, 59, 0.85);
      border: 2px solid rgba(56, 189, 248, 0.3);
      border-radius: 20px;
      padding: 24px 26px;
      display: flex;
      align-items: center;
      gap: 20px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.35);
      backdrop-filter: blur(12px);
    }
    .picto-card.male {
      border-color: rgba(56, 189, 248, 0.5);
      background: linear-gradient(135deg, rgba(14, 165, 233, 0.15), rgba(15, 23, 42, 0.85));
    }
    .picto-card.female {
      border-color: rgba(244, 63, 94, 0.5);
      background: linear-gradient(135deg, rgba(244, 63, 94, 0.15), rgba(15, 23, 42, 0.85));
    }
    .picto-card.neutral {
      border-color: rgba(245, 158, 11, 0.5);
      background: linear-gradient(135deg, rgba(245, 158, 11, 0.15), rgba(15, 23, 42, 0.85));
    }
    .picto-visual {
      font-size: 52px;
      width: 85px;
      height: 85px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 18px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      box-shadow: 0 4px 15px rgba(0, 0, 0, 0.3);
    }
    .picto-content {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }
    .picto-ru {
      font-size: 30px;
      font-weight: 800;
      color: #ffffff;
      letter-spacing: -0.5px;
    }
    .picto-trans {
      font-size: 16px;
      color: #94a3b8;
      font-family: 'Inter', monospace;
    }
    .picto-uz {
      font-size: 19px;
      font-weight: 700;
      color: #38bdf8;
    }
    .picto-badge-wrap {
      margin-top: 4px;
    }
    .picto-badge {
      display: inline-block;
      font-size: 12px;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.12);
      color: #f1f5f9;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }

    /* Layout: Words Grid */
    .words-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 22px;
      margin-top: 25px;
    }
    .word-card {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 16px;
      padding: 24px 30px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
    }
    .word-icon {
      font-size: 38px;
      margin-right: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .word-formula {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .base-word {
      font-size: 32px;
      font-weight: 800;
      color: #ffffff;
    }
    .suffix-span {
      font-size: 18px;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 8px;
    }
    .suffix-blue {
      background: rgba(56, 189, 248, 0.2);
      color: #38bdf8;
    }
    .word-arrow {
      font-size: 24px;
      color: #64748b;
    }
    .word-result {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
    }
    .plural-word {
      font-size: 26px;
      font-weight: 700;
      color: #fcd34d;
    }
    .uz-translation {
      font-size: 18px;
      color: #94a3b8;
    }

    /* Layout: Dialogue */
    .dialogue-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      margin-top: 25px;
      max-width: 1400px;
      margin-left: auto;
      margin-right: auto;
      width: 100%;
    }
    .dialogue-bubble {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 18px;
      padding: 20px 28px;
      position: relative;
    }
    .bubble-left {
      border-left: 6px solid #38bdf8;
      align-self: flex-start;
      width: 85%;
    }
    .bubble-right {
      border-right: 6px solid #10b981;
      align-self: flex-end;
      width: 85%;
    }
    .speaker-tag {
      font-size: 16px;
      font-weight: 800;
      color: #fcd34d;
      margin-bottom: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .speech-text {
      font-size: 26px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .speech-tr {
      font-size: 19px;
      color: #94a3b8;
      font-style: italic;
    }

    /* Layout: Quiz */
    .quiz-grid {
      display: flex;
      flex-direction: column;
      gap: 18px;
      margin-top: 20px;
    }
    .quiz-card {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.1);
      border-radius: 16px;
      padding: 20px 28px;
    }
    .quiz-q {
      font-size: 24px;
      font-weight: 700;
      color: #ffffff;
      margin-bottom: 14px;
    }
    .quiz-options {
      display: flex;
      gap: 20px;
    }
    .quiz-opt {
      background: rgba(15, 23, 42, 0.6);
      border: 1px solid rgba(255, 255, 255, 0.12);
      padding: 10px 24px;
      border-radius: 12px;
      font-size: 20px;
      font-weight: 600;
      color: #cbd5e1;
    }
    .opt-correct {
      border-color: #10b981;
      background: rgba(16, 185, 129, 0.2);
      color: #6ee7b7;
      font-weight: 800;
    }

    /* Layout: Outro */
    .outro-container {
      display: flex;
      flex-direction: column;
      gap: 25px;
    }
    .summary-box {
      background: rgba(30, 41, 59, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 18px;
      padding: 30px 40px;
    }
    .summary-box h3 {
      font-size: 24px;
      font-weight: 800;
      color: #fcd34d;
      margin-bottom: 16px;
      letter-spacing: 0.5px;
    }
    .summary-box ul {
      list-style-type: none;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .summary-box li {
      font-size: 22px;
      font-weight: 600;
      color: #f1f5f9;
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .summary-box li::before {
      content: "✔";
      color: #10b981;
      font-weight: 900;
    }
    .cta-banner {
      background: linear-gradient(90deg, #ef4444, #f97316);
      border-radius: 16px;
      padding: 20px 30px;
      display: flex;
      align-items: center;
      gap: 20px;
      box-shadow: 0 10px 30px rgba(239, 68, 68, 0.35);
    }
    .cta-icon { font-size: 36px; }
    .cta-text { font-size: 24px; font-weight: 800; color: #ffffff; }

    /* Tips & Helpers */
    .harmony-tip {
      background: rgba(245, 158, 11, 0.15);
      border-left: 6px solid #f59e0b;
      border-radius: 12px;
      padding: 16px 24px;
      font-size: 20px;
      font-weight: 600;
      color: #fef3c7;
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .tip-icon { font-size: 28px; }

    /* Footer */
    .footer-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-top: 2px solid rgba(255, 255, 255, 0.08);
      padding-top: 18px;
      font-size: 16px;
      color: #64748b;
      font-weight: 600;
    }
    .footer-pill {
      background: rgba(255, 255, 255, 0.06);
      padding: 6px 14px;
      border-radius: 20px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <div class="glow-sphere-1"></div>
  <div class="glow-sphere-2"></div>
  <div class="slide-wrapper">
    <div class="header-bar">
      <div class="brand-title">
        <span>🇷🇺</span>
        <span>RUS TILI STUDIYASI</span>
      </div>
      <div class="live-badge">
        <span class="pulse-dot"></span>
        <span>SLAYD ${slide.id} / ${totalSlides}</span>
      </div>
    </div>

    <div class="stage">
      ${mainContentHtml}
    </div>

    <div class="footer-bar">
      <div class="footer-pill">🇷🇺 RUS TILI NOLDAN • 1080p FULL HD</div>
      <div class="footer-pill">Dars #${lessonNumber} • ${slide.part || ''}</div>
      <div class="footer-pill">Professional Audio & Video Studiyasi</div>
    </div>
  </div>
</body>
</html>`;
  }

  async renderSlideToPNG(slide, totalSlides, outputPath, lessonNumber = 1) {
    await this.init();
    const page = await this.browser.newPage();
    try {
      await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
      const html = this.getHTMLTemplate(slide, totalSlides, lessonNumber);
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      // Silliq shriftlar va kartalar to'liq render bo'lishi uchun 100ms kutamiz
      await new Promise(r => setTimeout(r, 100));
      await page.screenshot({ path: outputPath, type: 'png' });
    } finally {
      await page.close();
    }
  }

  // 1280x720 YouTube Thumbnail Generator (Yuqori CTR, yorqin ranglar)
  async renderThumbnail(lesson, outputPath) {
    await this.init();
    const page = await this.browser.newPage();
    try {
      await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });

      let bannerText = "RUS TILI NOLDAN";
      let hookMain = "1-KUNDANOQ GAPIRING!";
      let badge1 = "A1 BOSHLANG'ICH";
      let badge2 = "TO'G'RI TALAFFUZ";

      if (lesson.lessonNumber === 1) {
        bannerText = "RUS ALIFBOSI & URG'U";
        hookMain = "O'QISHNI 100% O'RGANING!";
        badge1 = "33 TA HARF";
        badge2 = "УДАРЕНИЕ SIRI";
      } else if (lesson.lessonNumber === 2) {
        bannerText = "OTLARNING JINSI (РОД)";
        hookMain = "1 SONIYADA ANIQLASH!";
        badge1 = "ОН, ОНА, ОНО";
        badge2 = "ENG KATTA XATO";
      } else if (lesson.lessonNumber === 3) {
        bannerText = "KO'PLIK SHAKLI (-Ы, -И)";
        hookMain = "7 TA HARF OLTIN QOIDASI!";
        badge1 = "-Ы YOKI -И?";
        badge2 = "MAXSUS ISTISNOLAR";
      } else if (lesson.lessonNumber === 4) {
        bannerText = "BU & MENING (ЭТОТ, МОЙ)";
        hookMain = "BUYUMLAR VA OLMOSHLAR!";
        badge1 = "МОЙ, ТВОЙ, НАШ";
        badge2 = "ЕГО, ЕЁ, ИХ";
      } else if (lesson.lessonNumber === 5) {
        bannerText = "FE'LLARNI TUSLASH (I СПРЯЖЕНИЕ)";
        hookMain = "HOZIRGI ZAMONDA GAPIRING!";
        badge1 = "ЧИТАТЬ, РАБОТАТЬ";
        badge2 = "JONLI GAPLAR";
      }

      const html = `<!DOCTYPE html>
<html lang="uz">
<head>
  <meta charset="UTF-8">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Montserrat:wght@800;900&display=swap');
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      width: 1280px;
      height: 720px;
      overflow: hidden;
      background: radial-gradient(circle at 85% 15%, #1e3a8a 0%, #0f172a 60%, #020617 100%);
      font-family: 'Montserrat', sans-serif;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 50px 70px;
    }
    .thumb-glow {
      position: absolute;
      top: -100px;
      right: -100px;
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, rgba(239, 68, 68, 0.3) 0%, transparent 70%);
      pointer-events: none;
    }
    .top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      z-index: 2;
    }
    .flag-badge {
      display: flex;
      align-items: center;
      gap: 12px;
      background: rgba(255, 255, 255, 0.12);
      border: 2px solid rgba(255, 255, 255, 0.25);
      padding: 10px 24px;
      border-radius: 40px;
      font-size: 22px;
      font-weight: 900;
      color: #ffffff;
      letter-spacing: 1.5px;
    }
    .hd-badge {
      background: linear-gradient(135deg, #ef4444, #dc2626);
      color: #ffffff;
      padding: 10px 22px;
      border-radius: 12px;
      font-size: 22px;
      font-weight: 900;
      box-shadow: 0 6px 20px rgba(239, 68, 68, 0.5);
    }
    .main-body {
      z-index: 2;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .lesson-number-pill {
      align-self: flex-start;
      background: #facc15;
      color: #000000;
      font-size: 26px;
      font-weight: 900;
      padding: 8px 24px;
      border-radius: 12px;
      letter-spacing: 1px;
      box-shadow: 0 4px 15px rgba(250, 204, 21, 0.4);
    }
    .headline-main {
      font-size: 64px;
      font-weight: 900;
      color: #ffffff;
      line-height: 1.1;
      text-shadow: 0 6px 18px rgba(0, 0, 0, 0.8);
      letter-spacing: -1px;
    }
    .hook-text {
      font-size: 38px;
      font-weight: 900;
      color: #38bdf8;
      letter-spacing: 0.5px;
      text-shadow: 0 4px 12px rgba(56, 189, 248, 0.4);
    }
    .bottom-row {
      display: flex;
      gap: 20px;
      z-index: 2;
    }
    .feature-pill {
      background: rgba(30, 41, 59, 0.85);
      border: 2px solid rgba(255, 255, 255, 0.2);
      padding: 12px 24px;
      border-radius: 14px;
      font-size: 20px;
      font-weight: 800;
      color: #f1f5f9;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
    }
    .highlight-pill {
      border-color: #38bdf8;
      color: #38bdf8;
    }
  </style>
</head>
<body>
  <div class="thumb-glow"></div>
  <div class="top-row">
    <div class="flag-badge">
      <span>🇷🇺</span>
      <span>RUS TILI 0 DAN</span>
    </div>
    <div class="hd-badge">4K ULTRA HD</div>
  </div>

  <div class="main-body">
    <div class="lesson-number-pill">${lesson.lessonNumber}-DARS</div>
    <div class="headline-main">${bannerText}</div>
    <div class="hook-text">${hookMain}</div>
  </div>

  <div class="bottom-row">
    <div class="feature-pill highlight-pill">${badge1}</div>
    <div class="feature-pill">${badge2}</div>
    <div class="feature-pill">O'ZBEKCHA TUSHUNTIRISH</div>
  </div>
</body>
</html>`;
      await page.setContent(html, { waitUntil: 'domcontentloaded' });
      await new Promise(r => setTimeout(r, 100));
      await page.screenshot({ path: outputPath, type: 'png' });
    } finally {
      await page.close();
    }
  }
}

module.exports = { RussianSlideRenderer };
