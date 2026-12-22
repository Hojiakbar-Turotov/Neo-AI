// slide-renderer.js
// Puppeteer-core yordamida 1920x1080 Full HD slaydlar va YouTube Thumbnail yaratish

const puppeteer = require('puppeteer-core');
const fs = require('fs');
const path = require('path');

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

class SlideRenderer {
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
            <div class="badge-flag">🇹🇷 RASMIY DARSLIK • 0 DAN BOSHLAB</div>
            <h1 class="main-title">${slide.title}</h1>
            <h2 class="sub-title">${slide.subtitle}</h2>
            <div class="rule-summary-pill">
              <span class="pill-red">${lessonNumber}-Dars</span>
              <span class="pill-divider">➔</span>
              <span class="pill-blue">${slide.points ? slide.points[0]?.title : "A1 Grammatika"}</span>
              <span class="pill-label">Turk Tili Noldan</span>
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
    } else if (slide.layout === 'distance-rule') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill gold-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="distance-grid">
          ${(slide.levels || []).map(lvl => `
            <div class="distance-card ${lvl.color}">
              <div class="dist-header">
                <span class="dist-word">${lvl.word}</span>
                <span class="dist-dist">${lvl.dist}</span>
              </div>
              <div class="dist-label">${lvl.label}</div>
              <p class="dist-desc">${lvl.desc}</p>
            </div>
          `).join('')}
        </div>
        <div class="harmony-tip">
          <span class="tip-icon">💡</span>
          <strong>ASOSIY QOIDA:</strong> Yaqin narsaga <strong>BU</strong>, ko'rinib turgan o'rtacha narsaga <strong>ŞU</strong>, uzoqdagi narsaga <strong>O</strong> deyiladi!
        </div>
      `;
    } else if (slide.layout === 'pronoun-table') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill purple-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="pronoun-table-box">
          ${(slide.rows || []).map(r => `
            <div class="pronoun-row">
              <div class="p-sing">${r.sing}</div>
              <div class="p-plus">${r.suffix}</div>
              <div class="p-arrow">➔</div>
              <div class="p-plur">${r.plur}</div>
              <div class="p-uz">${r.uz}</div>
            </div>
          `).join('')}
        </div>
        <div class="warning-callout">
          ✨ <strong>"ZAMİR N-Sİ" QOIDASI:</strong> Turk tilida 'Bular' emas, o'rtaga <strong>'N'</strong> harfi tushib <strong>BUNLAR, ŞUNLAR, ONLAR</strong> bo'ladi!
        </div>
      `;
    } else if (slide.layout === 'qa-dialogue') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="qa-grid">
          ${(slide.pairs || []).map(pair => `
            <div class="qa-card">
              <div class="q-box">
                <span class="q-tag">SAVOL</span>
                <div class="q-text">${pair.q}</div>
                <div class="q-sub">(${pair.q_uz})</div>
              </div>
              <div class="a-box">
                <span class="a-tag">JAVOB</span>
                <div class="a-text">${pair.a}</div>
                <div class="a-sub">(${pair.a_uz})</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'harmony-rule') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="rules-container">
          ${(slide.rules || []).map(r => `
            <div class="rule-box ${r.color}">
              <div class="rule-box-header">
                <h3>${r.type}</h3>
                <span class="rule-suffix-tag">${r.suffix}</span>
              </div>
              <div class="rule-vowels">${r.vowels}</div>
              <div class="rule-footer-note">${r.note}</div>
            </div>
          `).join('')}
        </div>
        <div class="harmony-tip">
          <span class="tip-icon">💡</span>
          <strong>ASOSIY QOIDA:</strong> So'zning eng oxirgi bo'g'inidagi unli harfga qarab qo'shimcha tanlanadi!
        </div>
      `;
    } else if (slide.layout === 'word-grid') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="words-grid">
          ${(slide.items || []).map(item => `
            <div class="word-card">
              <div class="word-formula">
                <span class="base-word">${item.tr}</span>
                ${item.suffix ? `<span class="suffix-span ${item.suffix.includes('lar') || item.suffix.includes('Yaqin') ? 'suffix-red' : 'suffix-blue'}">${item.suffix}</span>` : ''}
              </div>
              <div class="word-arrow">➔</div>
              <div class="word-result">
                <span class="plural-word">${item.plural}</span>
                <span class="uz-translation">(${item.uz})</span>
              </div>
              <div class="word-note">${item.rule}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'exceptions') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill warning-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="exceptions-grid">
          ${(slide.items || []).map(item => `
            <div class="exception-card">
              <div class="ex-word">${item.tr} <span class="ex-uz">(${item.uz})</span></div>
              <div class="ex-compare">
                <span class="ex-wrong">${item.wrong}</span>
                <span class="ex-correct">${item.correct}</span>
              </div>
            </div>
          `).join('')}
        </div>
        <div class="warning-callout">
          ⚠️ <strong>DIQQAT:</strong> Bu so'zlar chet tildan o'zlashgan bo'lib, oxirgi unlisi qalin bo'lsa ham <strong>-ler</strong> qo'shiladi!
        </div>
      `;
    } else if (slide.layout === 'golden-rule') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill gold-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="comparisons-list">
          ${(slide.comparisons || []).map(c => `
            <div class="compare-row">
              <div class="comp-correct">${c.correct}</div>
              <div class="comp-wrong">${c.wrong}</div>
              <div class="comp-meaning">Ma'nosi: ${c.uz}</div>
            </div>
          `).join('')}
        </div>
        <div class="golden-banner">
          🌟 ${slide.bannerText || "Turk tilida grammatik qoidaga qat'iy amal qilinadi!"}
        </div>
      `;
    } else if (slide.layout === 'sentence-list') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="sentences-box">
          ${(slide.sentences || []).map((s, idx) => `
            <div class="sentence-item">
              <div class="sent-num">0${idx + 1}</div>
              <div class="sent-content">
                <div class="sent-tr">${s.tr}</div>
                <div class="sent-uz">${s.uz}</div>
              </div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'quiz-grid') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill purple-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="quiz-grid">
          ${(slide.questions || []).map((q, idx) => `
            <div class="quiz-card">
              <div class="quiz-num">SAVOL #${idx + 1}</div>
              <div class="quiz-word">${q.word}</div>
              <div class="quiz-answer">
                <span class="check-icon">✓</span> ${q.answer}
              </div>
              <div class="quiz-meta">${q.uz} • ${q.reason}</div>
            </div>
          `).join('')}
        </div>
      `;
    } else if (slide.layout === 'homework') {
      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill green-badge">${slide.badge}</span>
          <h1 class="slide-title">${slide.title}</h1>
          <p class="slide-subtitle">${slide.subtitle}</p>
        </div>
        <div class="homework-container">
          <div class="hw-tasks">
            <h3 class="hw-header">📝 Mustaqil Bajarish Uchun:</h3>
            ${(slide.tasks || []).map(t => `<div class="hw-item">${t.text}</div>`).join('')}
          </div>
          <div class="next-lesson-card">
            <div class="nl-badge">KEYINGI DARS PREVYUSI</div>
            <div class="nl-title">${slide.subtitle}</div>
            <div class="nl-desc">Tizimli o'rganishda davom etamiz</div>
            <div class="subscribe-alert">
              🔔 Kanalga obuna bo'ling va qo'ng'iroqchani bosing!
            </div>
          </div>
        </div>
      `;
    } else {
      // Universal Boyitilgan Katta Typography & Rasmli Layout (Cards, Rule, Dialogue, Quiz)
      let bodyHtml = '';

      if (slide.ruleBox) {
        bodyHtml += `
          <div class="rule-box-mega">
            <div class="rule-mega-header">
              <span class="rule-mega-icon">⚡</span>
              <span class="rule-mega-formula">${slide.ruleBox.formula}</span>
            </div>
            ${slide.ruleBox.note ? `<div class="rule-mega-note">💡 ${slide.ruleBox.note}</div>` : ''}
          </div>
        `;
      }

      if (slide.cards && slide.cards.length > 0) {
        const isDense = slide.cards.length > 3;
        bodyHtml += `
          <div class="mega-cards-grid ${isDense ? 'grid-dense' : 'grid-wide'}">
            ${slide.cards.map((c, idx) => `
              <div class="mega-card">
                <div class="mega-card-top">
                  ${c.badge ? `<span class="mega-card-badge">${c.badge}</span>` : ''}
                  <span class="mega-card-idx">#0${idx + 1}</span>
                </div>
                ${c.word ? `<div class="mega-card-word">${c.word}</div>` : ''}
                ${c.meaning ? `<div class="mega-card-meaning">🇺🇿 ${c.meaning}</div>` : ''}
                ${c.example ? `<div class="mega-card-example">"${c.example}"</div>` : ''}
                ${c.tr ? `<div class="mega-card-tr">👉 ${c.tr}</div>` : ''}
              </div>
            `).join('')}
          </div>
        `;
      }

      if (slide.dialogue && slide.dialogue.length > 0) {
        bodyHtml += `
          <div class="mega-dialogue-box">
            ${slide.dialogue.map((d, idx) => {
              const isEven = idx % 2 === 0;
              return `
                <div class="mega-dialogue-row ${isEven ? 'dialogue-left' : 'dialogue-right'}">
                  <div class="dialogue-avatar">${d.icon || (isEven ? '👨' : '👩')}</div>
                  <div class="dialogue-bubble">
                    <div class="dialogue-speaker">${d.speaker}</div>
                    <div class="dialogue-tr">${d.tr}</div>
                    <div class="dialogue-uz">👉 ${d.uz}</div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      }

      if (slide.quiz) {
        const q = slide.quiz;
        bodyHtml += `
          <div class="mega-quiz-container">
            <div class="mega-quiz-qbox">
              <span class="quiz-q-tag">❓ TEST SAVOLI</span>
              <div class="quiz-q-text">${q.question}</div>
            </div>
            <div class="mega-quiz-options">
              ${(q.options || []).map(opt => {
                const isCorrect = q.answer && (opt.startsWith(q.answer) || opt.includes(q.answer));
                return `
                  <div class="mega-quiz-opt ${isCorrect ? 'opt-correct' : 'opt-normal'}">
                    <span class="opt-indicator">${isCorrect ? '✓' : '•'}</span>
                    <span class="opt-text">${opt}</span>
                  </div>
                `;
              }).join('')}
            </div>
            ${q.explain ? `
              <div class="mega-quiz-explain">
                ✅ <strong>TO'G'RI JAVOB: ${q.answer}</strong> — ${q.explain}
              </div>
            ` : ''}
          </div>
        `;
      }

      mainContentHtml = `
        <div class="section-heading">
          <span class="badge-pill gold-badge">${slide.badge || `${lessonNumber}-DARS`}</span>
          <h1 class="slide-title-mega">${slide.title}</h1>
          <p class="slide-subtitle-mega">${slide.subtitle}</p>
        </div>
        <div class="mega-content-area">
          ${bodyHtml}
        </div>
      `;
    }

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            width: 1920px;
            height: 1080px;
            background: linear-gradient(135deg, #0b0f19 0%, #111827 50%, #1e1b4b 100%);
            color: #ffffff;
            font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
            overflow: hidden;
            position: relative;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 50px 80px;
          }

          /* Ambient Glow Background */
          .glow-1 {
            position: absolute;
            top: -150px;
            right: -100px;
            width: 650px;
            height: 650px;
            background: radial-gradient(circle, rgba(227, 10, 23, 0.18) 0%, rgba(0,0,0,0) 70%);
            pointer-events: none;
            z-index: 0;
          }
          .glow-2 {
            position: absolute;
            bottom: -150px;
            left: -100px;
            width: 650px;
            height: 650px;
            background: radial-gradient(circle, rgba(59, 130, 246, 0.18) 0%, rgba(0,0,0,0) 70%);
            pointer-events: none;
            z-index: 0;
          }

          /* Top Navigation Bar */
          .header-nav {
            position: relative;
            z-index: 10;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 2px solid rgba(255, 255, 255, 0.08);
            padding-bottom: 25px;
          }
          .brand-box {
            display: flex;
            align-items: center;
            gap: 16px;
          }
          .flag-icon {
            font-size: 38px;
            filter: drop-shadow(0 4px 10px rgba(227,10,23,0.5));
          }
          .channel-name {
            font-size: 24px;
            font-weight: 800;
            letter-spacing: 2px;
            color: #ffffff;
            text-transform: uppercase;
          }
          .channel-tag {
            font-size: 14px;
            font-weight: 600;
            color: #94a3b8;
            letter-spacing: 1px;
          }
          .lesson-nav-badge {
            background: rgba(255, 255, 255, 0.06);
            border: 1px solid rgba(255, 255, 255, 0.15);
            backdrop-filter: blur(10px);
            padding: 10px 24px;
            border-radius: 999px;
            font-size: 18px;
            font-weight: 700;
            color: #e2e8f0;
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .pulse-dot {
            width: 12px;
            height: 12px;
            background: #ef4444;
            border-radius: 50%;
            box-shadow: 0 0 12px #ef4444;
          }

          /* Main Content Layout */
          .main-stage {
            position: relative;
            z-index: 10;
            flex: 1;
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 20px 0;
          }

          .section-heading {
            margin-bottom: 25px;
          }
          .badge-pill {
            display: inline-block;
            background: rgba(239, 68, 68, 0.2);
            border: 1px solid rgba(239, 68, 68, 0.4);
            color: #fca5a5;
            padding: 6px 18px;
            border-radius: 20px;
            font-size: 16px;
            font-weight: 700;
            letter-spacing: 1.5px;
            margin-bottom: 12px;
            text-transform: uppercase;
          }
          .warning-badge {
            background: rgba(245, 158, 11, 0.2);
            border-color: rgba(245, 158, 11, 0.5);
            color: #fde68a;
          }
          .gold-badge {
            background: rgba(234, 179, 8, 0.2);
            border-color: rgba(234, 179, 8, 0.5);
            color: #fef08a;
          }
          .purple-badge {
            background: rgba(168, 85, 247, 0.2);
            border-color: rgba(168, 85, 247, 0.5);
            color: #e9d5ff;
          }
          .green-badge {
            background: rgba(16, 185, 129, 0.2);
            border-color: rgba(16, 185, 129, 0.5);
            color: #a7f3d0;
          }

          .slide-title {
            font-size: 46px;
            font-weight: 800;
            color: #ffffff;
            line-height: 1.2;
            letter-spacing: -0.5px;
          }
          .slide-subtitle {
            font-size: 24px;
            color: #94a3b8;
            margin-top: 6px;
            font-weight: 500;
          }

          /* Conjugation Grid (For Lesson 3 & 5) */
          .conj-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 20px;
          }
          .conj-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 18px;
            padding: 18px 28px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .conj-pron {
            font-size: 32px;
            font-weight: 900;
            color: #f87171;
            width: 20%;
          }
          .conj-formula {
            display: flex;
            gap: 4px;
            font-size: 26px;
            font-weight: 700;
            color: #cbd5e1;
          }
          .conj-suffix { color: #38bdf8; font-weight: 900; }
          .conj-arrow { font-size: 24px; color: #64748b; }
          .conj-result {
            font-size: 30px;
            font-weight: 900;
            color: #4ade80;
          }
          .conj-uz {
            font-size: 20px;
            color: #94a3b8;
            font-weight: 500;
            text-align: right;
          }

          /* Distance Grid */
          .distance-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 30px;
            margin-bottom: 30px;
          }
          .distance-card {
            background: rgba(255, 255, 255, 0.03);
            border: 2px solid;
            border-radius: 24px;
            padding: 36px 30px;
            backdrop-filter: blur(12px);
          }
          .distance-card.green {
            border-color: rgba(34, 197, 94, 0.5);
            background: linear-gradient(180deg, rgba(34, 197, 94, 0.1) 0%, rgba(255,255,255,0.01) 100%);
          }
          .distance-card.amber {
            border-color: rgba(245, 158, 11, 0.5);
            background: linear-gradient(180deg, rgba(245, 158, 11, 0.1) 0%, rgba(255,255,255,0.01) 100%);
          }
          .distance-card.purple {
            border-color: rgba(168, 85, 247, 0.5);
            background: linear-gradient(180deg, rgba(168, 85, 247, 0.1) 0%, rgba(255,255,255,0.01) 100%);
          }
          .dist-header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            margin-bottom: 16px;
          }
          .dist-word {
            font-size: 54px;
            font-weight: 950;
            color: #ffffff;
          }
          .dist-dist {
            font-size: 16px;
            font-weight: 800;
            padding: 6px 14px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.1);
            color: #cbd5e1;
          }
          .dist-label {
            font-size: 20px;
            font-weight: 800;
            color: #38bdf8;
            margin-bottom: 12px;
            letter-spacing: 1px;
          }
          .dist-desc {
            font-size: 19px;
            color: #e2e8f0;
            line-height: 1.5;
          }

          /* Pronoun Table */
          .pronoun-table-box {
            display: flex;
            flex-direction: column;
            gap: 20px;
            margin-bottom: 30px;
          }
          .pronoun-row {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.12);
            border-radius: 20px;
            padding: 24px 40px;
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .p-sing { font-size: 44px; font-weight: 900; color: #f87171; width: 15%; }
          .p-plus { font-size: 28px; font-weight: 700; color: #cbd5e1; width: 25%; }
          .p-arrow { font-size: 32px; color: #64748b; }
          .p-plur {
            font-size: 46px;
            font-weight: 950;
            color: #38bdf8;
            background: rgba(56, 189, 248, 0.12);
            padding: 8px 24px;
            border-radius: 14px;
            border: 1px solid rgba(56, 189, 248, 0.3);
            width: 25%;
            text-align: center;
          }
          .p-uz { font-size: 26px; color: #e2e8f0; font-weight: 600; width: 25%; text-align: right; }

          /* QA Dialogue */
          .qa-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 26px;
          }
          .qa-card {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            padding: 24px 30px;
            display: flex;
            flex-direction: column;
            gap: 16px;
          }
          .q-box {
            border-bottom: 1px dashed rgba(255, 255, 255, 0.1);
            padding-bottom: 14px;
          }
          .q-tag {
            font-size: 13px;
            font-weight: 800;
            color: #f87171;
            letter-spacing: 1.5px;
            text-transform: uppercase;
          }
          .q-text { font-size: 32px; font-weight: 800; color: #ffffff; margin-top: 4px; }
          .q-sub { font-size: 18px; color: #94a3b8; margin-top: 2px; }
          .a-tag {
            font-size: 13px;
            font-weight: 800;
            color: #4ade80;
            letter-spacing: 1.5px;
            text-transform: uppercase;
          }
          .a-text { font-size: 32px; font-weight: 800; color: #4ade80; margin-top: 4px; }
          .a-sub { font-size: 18px; color: #cbd5e1; margin-top: 2px; }

          /* Intro Layout */
          .intro-grid {
            display: grid;
            grid-template-columns: 1.2fr 0.8fr;
            gap: 60px;
            align-items: center;
          }
          .badge-flag {
            display: inline-block;
            background: rgba(227, 10, 23, 0.2);
            border: 1px solid rgba(227, 10, 23, 0.5);
            color: #fca5a5;
            padding: 8px 20px;
            border-radius: 30px;
            font-size: 18px;
            font-weight: 700;
            letter-spacing: 2px;
            margin-bottom: 20px;
          }
          .main-title {
            font-size: 64px;
            font-weight: 900;
            line-height: 1.1;
            letter-spacing: -1px;
            background: linear-gradient(135deg, #ffffff 0%, #cbd5e1 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            margin-bottom: 16px;
          }
          .sub-title {
            font-size: 30px;
            color: #94a3b8;
            font-weight: 500;
            line-height: 1.4;
            margin-bottom: 35px;
          }
          .rule-summary-pill {
            display: flex;
            align-items: center;
            gap: 16px;
            background: rgba(255, 255, 255, 0.05);
            border: 1px solid rgba(255, 255, 255, 0.15);
            padding: 16px 30px;
            border-radius: 20px;
            width: fit-content;
          }
          .pill-red {
            background: #e11d48;
            color: #fff;
            padding: 8px 22px;
            border-radius: 12px;
            font-size: 26px;
            font-weight: 800;
            letter-spacing: 1px;
          }
          .pill-blue {
            background: #2563eb;
            color: #fff;
            padding: 8px 22px;
            border-radius: 12px;
            font-size: 26px;
            font-weight: 800;
            letter-spacing: 1px;
          }
          .pill-divider { font-size: 26px; color: #64748b; font-weight: 700; }
          .pill-label { font-size: 22px; color: #e2e8f0; font-weight: 600; margin-left: 10px; }

          .feature-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            padding: 24px;
            margin-bottom: 20px;
            display: flex;
            align-items: center;
            gap: 20px;
            backdrop-filter: blur(10px);
          }
          .feature-icon {
            font-size: 40px;
            background: rgba(255, 255, 255, 0.08);
            width: 70px;
            height: 70px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 16px;
          }
          .feature-title { font-size: 22px; font-weight: 700; color: #ffffff; }
          .feature-desc { font-size: 16px; color: #94a3b8; margin-top: 4px; }

          /* Word Grid */
          .words-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 24px;
          }
          .word-card {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 20px;
            padding: 24px 32px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            backdrop-filter: blur(8px);
          }
          .word-formula {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 32px;
            font-weight: 700;
          }
          .base-word { color: #ffffff; }
          .suffix-span { font-weight: 900; }
          .suffix-red { color: #f87171; }
          .suffix-blue { color: #60a5fa; }
          .word-arrow { font-size: 28px; color: #64748b; font-weight: 300; }
          .word-result { text-align: right; }
          .plural-word {
            display: block;
            font-size: 34px;
            font-weight: 800;
            color: #38bdf8;
          }
          .uz-translation {
            font-size: 20px;
            color: #94a3b8;
            font-weight: 500;
          }
          .word-note {
            background: rgba(255, 255, 255, 0.06);
            padding: 6px 14px;
            border-radius: 10px;
            font-size: 15px;
            color: #cbd5e1;
            font-weight: 600;
          }

          /* Sentences */
          .sentences-box {
            display: flex;
            flex-direction: column;
            gap: 18px;
          }
          .sentence-item {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.08);
            border-radius: 18px;
            padding: 20px 30px;
            display: flex;
            align-items: center;
            gap: 28px;
          }
          .sent-num {
            font-size: 24px;
            font-weight: 900;
            color: #60a5fa;
            background: rgba(96, 165, 250, 0.15);
            width: 55px;
            height: 55px;
            display: flex;
            align-items: center;
            justify-content: center;
            border-radius: 14px;
          }
          .sent-tr { font-size: 30px; font-weight: 800; color: #ffffff; }
          .sent-uz { font-size: 22px; color: #94a3b8; margin-top: 4px; }

          /* Quiz */
          .quiz-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 28px;
          }
          .quiz-card {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(168, 85, 247, 0.3);
            border-radius: 20px;
            padding: 28px;
          }
          .quiz-num {
            font-size: 15px;
            font-weight: 800;
            color: #c084fc;
            letter-spacing: 2px;
            margin-bottom: 10px;
          }
          .quiz-word { font-size: 36px; font-weight: 800; color: #ffffff; margin-bottom: 16px; }
          .quiz-answer {
            background: rgba(74, 222, 128, 0.15);
            border: 1px solid rgba(74, 222, 128, 0.4);
            color: #4ade80;
            padding: 12px 20px;
            border-radius: 12px;
            font-size: 28px;
            font-weight: 800;
            display: flex;
            align-items: center;
            gap: 12px;
            margin-bottom: 12px;
          }
          .quiz-meta { font-size: 18px; color: #cbd5e1; font-weight: 500; }

          /* Homework */
          .homework-container {
            display: grid;
            grid-template-columns: 1.1fr 0.9fr;
            gap: 40px;
          }
          .hw-tasks {
            background: rgba(255, 255, 255, 0.03);
            border: 1px solid rgba(255, 255, 255, 0.1);
            border-radius: 24px;
            padding: 36px;
          }
          .hw-header { font-size: 28px; font-weight: 800; color: #a7f3d0; margin-bottom: 24px; }
          .hw-item {
            font-size: 22px;
            color: #e2e8f0;
            margin-bottom: 18px;
            padding-left: 10px;
            line-height: 1.5;
          }
          .next-lesson-card {
            background: linear-gradient(135deg, rgba(37, 99, 235, 0.2) 0%, rgba(220, 38, 38, 0.2) 100%);
            border: 1px solid rgba(255, 255, 255, 0.15);
            border-radius: 24px;
            padding: 36px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
          }
          .nl-badge { font-size: 16px; font-weight: 800; color: #93c5fd; letter-spacing: 2px; }
          .nl-title { font-size: 34px; font-weight: 900; color: #ffffff; margin-top: 10px; }
          .nl-desc { font-size: 20px; color: #cbd5e1; margin-top: 8px; }
          .subscribe-alert {
            background: #e11d48;
            color: #ffffff;
            font-size: 20px;
            font-weight: 800;
            padding: 16px;
            border-radius: 14px;
            text-align: center;
            box-shadow: 0 8px 25px rgba(225, 29, 72, 0.5);
            margin-top: 20px;
          }

          /* Mega Layout & Big Typography */
          .slide-title-mega {
            font-size: 50px;
            font-weight: 900;
            color: #ffffff;
            letter-spacing: -1px;
            line-height: 1.15;
            text-shadow: 0 4px 20px rgba(0,0,0,0.5);
          }
          .slide-subtitle-mega {
            font-size: 26px;
            font-weight: 600;
            color: #94a3b8;
            margin-top: 6px;
          }
          .mega-content-area {
            display: flex;
            flex-direction: column;
            gap: 24px;
            margin-top: 15px;
          }
          .rule-box-mega {
            background: linear-gradient(135deg, rgba(30, 27, 75, 0.8) 0%, rgba(17, 24, 39, 0.9) 100%);
            border: 2px solid #6366f1;
            border-radius: 22px;
            padding: 24px 36px;
            box-shadow: 0 10px 35px rgba(99, 102, 241, 0.25);
          }
          .rule-mega-header {
            display: flex;
            align-items: center;
            gap: 18px;
          }
          .rule-mega-icon {
            font-size: 38px;
          }
          .rule-mega-formula {
            font-size: 36px;
            font-weight: 900;
            color: #38bdf8;
            letter-spacing: 0.5px;
          }
          .rule-mega-note {
            font-size: 22px;
            color: #cbd5e1;
            margin-top: 10px;
            font-weight: 500;
          }
          .mega-cards-grid {
            display: grid;
            gap: 24px;
          }
          .grid-wide {
            grid-template-columns: repeat(2, 1fr);
          }
          .grid-dense {
            grid-template-columns: repeat(3, 1fr);
          }
          .mega-card {
            background: rgba(17, 24, 39, 0.85);
            border: 2px solid rgba(255, 255, 255, 0.1);
            border-radius: 22px;
            padding: 26px 30px;
            display: flex;
            flex-direction: column;
            gap: 12px;
            box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
            backdrop-filter: blur(12px);
          }
          .mega-card-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .mega-card-badge {
            background: #e11d48;
            color: #ffffff;
            font-size: 16px;
            font-weight: 800;
            padding: 4px 14px;
            border-radius: 8px;
            letter-spacing: 1px;
          }
          .mega-card-idx {
            font-size: 18px;
            font-weight: 800;
            color: #64748b;
          }
          .mega-card-word {
            font-size: 34px;
            font-weight: 900;
            color: #ffffff;
            letter-spacing: -0.5px;
          }
          .mega-card-meaning {
            font-size: 24px;
            font-weight: 700;
            color: #38bdf8;
          }
          .mega-card-example {
            font-size: 22px;
            color: #cbd5e1;
            font-style: italic;
          }
          .mega-card-tr {
            font-size: 21px;
            color: #94a3b8;
          }
          .mega-dialogue-box {
            display: flex;
            flex-direction: column;
            gap: 20px;
          }
          .mega-dialogue-row {
            display: flex;
            align-items: center;
            gap: 24px;
          }
          .dialogue-avatar {
            font-size: 48px;
            width: 72px;
            height: 72px;
            display: flex;
            align-items: center;
            justify-content: center;
            background: rgba(255, 255, 255, 0.08);
            border-radius: 20px;
            border: 2px solid rgba(255, 255, 255, 0.15);
          }
          .dialogue-bubble {
            flex: 1;
            background: rgba(17, 24, 39, 0.9);
            border: 2px solid rgba(59, 130, 246, 0.3);
            border-radius: 20px;
            padding: 20px 28px;
          }
          .dialogue-speaker {
            font-size: 18px;
            font-weight: 800;
            color: #f43f5e;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 4px;
          }
          .dialogue-tr {
            font-size: 30px;
            font-weight: 800;
            color: #ffffff;
          }
          .dialogue-uz {
            font-size: 22px;
            color: #94a3b8;
            margin-top: 4px;
          }
          .mega-quiz-container {
            display: flex;
            flex-direction: column;
            gap: 22px;
          }
          .mega-quiz-qbox {
            background: rgba(17, 24, 39, 0.9);
            border: 2px solid #f59e0b;
            border-radius: 22px;
            padding: 24px 32px;
          }
          .quiz-q-tag {
            font-size: 16px;
            font-weight: 800;
            color: #f59e0b;
            letter-spacing: 1.5px;
          }
          .quiz-q-text {
            font-size: 32px;
            font-weight: 800;
            color: #ffffff;
            margin-top: 8px;
          }
          .mega-quiz-options {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 18px;
          }
          .mega-quiz-opt {
            padding: 20px 28px;
            border-radius: 18px;
            display: flex;
            align-items: center;
            gap: 16px;
            font-size: 24px;
            font-weight: 700;
          }
          .opt-normal {
            background: rgba(255, 255, 255, 0.04);
            border: 1px solid rgba(255, 255, 255, 0.1);
            color: #e2e8f0;
          }
          .opt-correct {
            background: rgba(16, 185, 129, 0.2);
            border: 2px solid #10b981;
            color: #a7f3d0;
          }
          .opt-indicator {
            font-size: 28px;
            font-weight: 900;
          }
          .mega-quiz-explain {
            background: rgba(16, 185, 129, 0.15);
            border: 1px solid #10b981;
            border-radius: 16px;
            padding: 18px 28px;
            font-size: 22px;
            color: #34d399;
          }

          /* Bottom Footer Bar */
          .footer-nav {
            position: relative;
            z-index: 10;
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-top: 2px solid rgba(255, 255, 255, 0.08);
            padding-top: 20px;
          }
          .lesson-indicator {
            font-size: 19px;
            font-weight: 700;
            color: #94a3b8;
          }
          .lesson-indicator strong { color: #38bdf8; }
          .progress-bar-container {
            width: 450px;
            height: 10px;
            background: rgba(255, 255, 255, 0.1);
            border-radius: 10px;
            overflow: hidden;
          }
          .progress-bar-fill {
            height: 100%;
            background: linear-gradient(90deg, #ef4444 0%, #3b82f6 100%);
            border-radius: 10px;
          }
          .channel-watermark {
            font-size: 18px;
            font-weight: 700;
            color: #e2e8f0;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .yt-badge {
            background: #ff0000;
            color: #fff;
            padding: 4px 10px;
            border-radius: 6px;
            font-size: 13px;
            font-weight: 900;
          }
        </style>
      </head>
      <body>
        <div class="glow-1"></div>
        <div class="glow-2"></div>

        <!-- Top Bar -->
        <div class="header-nav">
          <div class="brand-box">
            <span class="flag-icon">🇹🇷</span>
            <div>
              <div class="channel-name">TURK TILI DARSLARI</div>
              <div class="channel-tag">ONLAYN TA'LIM VA SO'ZLASHUV AKADEMIYASI</div>
            </div>
          </div>
          <div class="lesson-nav-badge">
            <span class="pulse-dot"></span>
            <span>${lessonNumber}-DARS • TURK TILI NOLDAN</span>
          </div>
        </div>

        <!-- Main Content Center -->
        <div class="main-stage">
          ${mainContentHtml}
        </div>

        <!-- Bottom Footer Bar -->
        <div class="footer-nav">
          <div class="lesson-indicator">
            SLAYD: <strong>${slide.id} / ${totalSlides}</strong> • ${slide.part}
          </div>
          <div class="progress-bar-container">
            <div class="progress-bar-fill" style="width: ${(slide.id / totalSlides) * 100}%;"></div>
          </div>
          <div class="channel-watermark">
            <span class="yt-badge">YOUTUBE</span>
            <span>Turk Tili 0 dan</span>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  async renderSlideToPNG(slide, totalSlides, outputPath, lessonNumber = 1) {
    await this.init();
    const page = await this.browser.newPage();
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
    const html = this.getHTMLTemplate(slide, totalSlides, lessonNumber);
    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.screenshot({ path: outputPath, type: 'png' });
    await page.close();
  }

  // 1280x720 YouTube Thumbnail Generator (High CTR, bold colors)
  async renderThumbnail(lesson, outputPath) {
    // 1. Madaniy, 100% takrorlanmas muqova generatori (3-4 kishilik til egalari kartasi bilan)
    try {
      const { renderCulturalThumbnail } = require('./cultural_thumbnail_renderer');
      const courseId = lesson.course || lesson.langId || 'turkish';
      const courseName = lesson.courseName || lesson.langName || (courseId === 'turkish' ? 'Turk tili' : 'Jahon tili');
      const lessonNumber = lesson.lessonNumber || 1;
      const level = lesson.level || (lessonNumber <= 40 ? 'A1 BOSHLANG\'ICH' : (lessonNumber <= 80 ? 'A2 DAVOM ETTIRUVCHI' : 'B1-B2 O\'RTA'));
      const hook = lesson.title || lesson.subHook || null;

      const res = await renderCulturalThumbnail({
        course: courseId,
        courseName: courseName,
        lessonNumber: lessonNumber,
        level: level,
        hook: hook
      }, outputPath);
      if (res && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 1000) {
        return outputPath;
      }
    } catch (cErr) {
      // Madaniy generator yuklanmasa, quyidagi zaxira generator ishlaydi
    }

    await this.init();
    const page = await this.browser.newPage();
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });

    let yellowText = "GRAMMATIKA";
    let boxRed = "A1 DARS";
    let boxBlue = "NOLDAN";
    let subHook = "Nazariya, Misollar & Testlar!";

    if (lesson.lessonNumber === 1) {
      yellowText = "ÇOĞUL EKİ";
      boxRed = "-LAR";
      boxBlue = "-LER";
      subHook = "Qoidalar & Istisnolar!";
    } else if (lesson.lessonNumber === 2) {
      yellowText = "KO'RSATISH OLMOSHLARI";
      boxRed = "BU, ŞU, O";
      boxBlue = "BUNLAR...";
      subHook = "Yaqin, O'rta, Uzoq & 'Zamir N-si'!";
    } else if (lesson.lessonNumber === 3) {
      yellowText = "KISHILIK OLMOSHLARI";
      boxRed = "BEN, SEN, O";
      boxBlue = "BİZ, SİZ, ONLAR";
      subHook = "Shaxs Qo'shimchalari (-im, -sin...)!";
    } else if (lesson.lessonNumber === 4) {
      yellowText = "VAR VA YOK";
      boxRed = "VAR (BOR)";
      boxBlue = "YOK (YO'Q)";
      subHook = "Mavjudlik & Savol Shakllari!";
    } else if (lesson.lessonNumber === 5) {
      yellowText = "ŞİMDİKİ ZAMAN";
      boxRed = "-İYOR";
      boxBlue = "FE'LLAR";
      subHook = "Hozirgi Davomli Zamon Qoidalari!";
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body {
            width: 1280px;
            height: 720px;
            background: linear-gradient(135deg, #ffffff 0%, #f8fafc 45%, #eff6ff 100%);
            color: #0f172a;
            font-family: 'Segoe UI', -apple-system, sans-serif;
            overflow: hidden;
            position: relative;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            padding: 45px 60px;
            border: 8px solid #dc2626;
          }
          .glow-bg {
            position: absolute;
            right: -100px;
            top: -100px;
            width: 700px;
            height: 700px;
            background: radial-gradient(circle, rgba(250, 204, 21, 0.35) 0%, rgba(255,255,255,0) 70%);
            z-index: 1;
          }
          .header-row {
            position: relative;
            z-index: 10;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .badge-1 {
            background: #dc2626;
            color: #fff;
            padding: 12px 28px;
            border-radius: 12px;
            font-size: 28px;
            font-weight: 950;
            letter-spacing: 2px;
            box-shadow: 0 8px 25px rgba(220, 38, 38, 0.4);
          }
          .duration-badge {
            background: #ffffff;
            border: 2px solid #e2e8f0;
            color: #0f172a;
            padding: 10px 24px;
            border-radius: 30px;
            font-size: 24px;
            font-weight: 950;
            box-shadow: 0 4px 12px rgba(0,0,0,0.06);
          }
          .center-content {
            position: relative;
            z-index: 10;
          }
          .main-headline {
            font-size: 72px;
            font-weight: 950;
            line-height: 1.05;
            letter-spacing: -2px;
            color: #0f172a;
            text-shadow: 0 2px 10px rgba(0,0,0,0.06);
          }
          .yellow-text {
            color: #d97706;
            text-shadow: none;
          }
          .suffix-showcase {
            margin-top: 25px;
            display: flex;
            align-items: center;
            gap: 20px;
          }
          .box-red {
            background: #ef4444;
            color: #fff;
            font-size: 42px;
            font-weight: 950;
            padding: 12px 28px;
            border-radius: 18px;
            box-shadow: 0 10px 30px rgba(239, 68, 68, 0.7);
            border: 3px solid #fecaca;
          }
          .box-blue {
            background: #3b82f6;
            color: #fff;
            font-size: 42px;
            font-weight: 950;
            padding: 12px 28px;
            border-radius: 18px;
            box-shadow: 0 10px 30px rgba(59, 130, 246, 0.7);
            border: 3px solid #bfdbfe;
          }
          .sub-hook {
            font-size: 30px;
            font-weight: 800;
            color: #334155;
          }
          .bottom-row {
            position: relative;
            z-index: 10;
            display: flex;
            justify-content: space-between;
            align-items: center;
            background: #ffffff;
            border: 2px solid #e2e8f0;
            padding: 16px 30px;
            border-radius: 18px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.06);
          }
          .feature-tag {
            font-size: 22px;
            font-weight: 950;
            color: #059669;
            display: flex;
            align-items: center;
            gap: 10px;
          }
          .flag-mark { font-size: 36px; }
        </style>
      </head>
      <body>
        <div class="glow-bg"></div>
        <div class="header-row">
          <div class="badge-1">🔥 ${lesson.lessonNumber}-DARS • NOLDAN</div>
          <div class="duration-badge">⏱️ 5+ DAQIQA TO'LIQ DARSLIK</div>
        </div>
        <div class="center-content">
          <div class="main-headline">
            TURK TILI: <span class="yellow-text">${yellowText}</span>
          </div>
          <div class="suffix-showcase">
            <div class="box-red">${boxRed}</div>
            <div class="box-blue">${boxBlue}</div>
            <div class="sub-hook">${subHook}</div>
          </div>
        </div>
        <div class="bottom-row">
          <div class="feature-tag">✅ AMALIY TESTLAR</div>
          <div class="feature-tag">✅ O'ZBEKCHA TUSHUNTIRISH</div>
          <div class="feature-tag">✅ TO'G'RI TALAFFUZ</div>
          <div class="flag-mark">🇹🇷</div>
        </div>
      </body>
      </html>
    `;

    await page.setContent(html, { waitUntil: 'domcontentloaded' });
    await page.screenshot({ path: outputPath, type: 'png' });
    await page.close();
  }
}

module.exports = { SlideRenderer };
