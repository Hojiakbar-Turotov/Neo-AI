/**
 * Test Dvigateli:
 * - Modul, Kitob, Mavzu yoki Xatolarim bo'yicha test yaratish
 * - Foydalanuvchi talabiga ko'ra 20 tadan 50 tagacha savol tanlash
 * - Cheksiz urinishlar
 * - Har bir xato va kamchilikni qurilma xotirasiga (Store) saqlash
 */

import { AudioEngine } from "./audio.js";
import { Store } from "./store.js";

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const Q_TYPES = ["tr-uz", "uz-tr", "img-tr", "audio-uz"];

function buildQuestions(pool, allWordsPool, requestedCount) {
  const count = Math.max(20, Math.min(50, Number(requestedCount) || 25));
  const distractorSource = allWordsPool.length >= 12 ? allWordsPool : pool;

  const selectedWords = [];
  let bag = shuffle(pool);
  let cycle = 0;

  while (selectedWords.length < count) {
    if (bag.length === 0) {
      bag = shuffle(pool);
      cycle += 1;
    }
    const w = bag.pop();
    const qType = Q_TYPES[(selectedWords.length + cycle) % Q_TYPES.length];
    selectedWords.push({ word: w, qType });
  }

  return selectedWords.map(({ word, qType }, idx) => {
    const askTurkishPrompt = qType === "tr-uz" || qType === "audio-uz";
    const correctText = askTurkishPrompt ? word.uz : word.tr;

    // Pick 3 unique distractors
    const distractors = [];
    const seen = new Set([correctText.toLowerCase()]);
    const candidates = shuffle(distractorSource.filter((x) => x.id !== word.id));
    for (const c of candidates) {
      const txt = askTurkishPrompt ? c.uz : c.tr;
      if (txt && !seen.has(txt.toLowerCase())) {
        seen.add(txt.toLowerCase());
        distractors.push(txt);
        if (distractors.length === 3) break;
      }
    }
    while (distractors.length < 3) {
      distractors.push(askTurkishPrompt ? `Variant ${distractors.length + 1}` : `Kelime ${distractors.length + 1}`);
    }

    const options = shuffle([correctText, ...distractors]);
    return {
      index: idx + 1,
      qType,
      word,
      correctText,
      options,
    };
  });
}

export function renderQuizSession(container, ctx) {
  const {
    pool,
    allWordsPool,
    questionCount,
    title,
    mode,
    renderIllustration,
    escapeHtml,
    onExit,
  } = ctx;

  if (!pool || pool.length === 0) {
    container.innerHTML = `
      <div class="empty-card">
        <p>Test tuzish uchun so'zlar topilmadi.</p>
        <button class="btn btn-primary" id="qz-exit">Orqaga</button>
      </div>`;
    container.querySelector("#qz-exit")?.addEventListener("click", onExit);
    return;
  }

  const questions = buildQuestions(pool, allWordsPool || pool, questionCount);
  const startTime = Date.now();
  let cur = 0;
  let score = 0;
  const answers = [];
  let locked = false;
  let selectedOpt = null;

  const drawQuestion = () => {
    const q = questions[cur];
    const w = q.word;
    const pct = Math.round(((cur + 1) / questions.length) * 100);

    let promptHtml = "";
    if (q.qType === "tr-uz") {
      promptHtml = `
        <div class="q-type-tag">🇹🇷 → 🇺🇿 Turkcha so'zning tarjimasini toping</div>
        <div class="q-illus-sm">${renderIllustration(w)}</div>
        <h3 class="q-main-word">${escapeHtml(w.tr)}</h3>
        <div class="fc-phonetic">${escapeHtml(w.tr_read)}</div>
        <button class="audio-pill" id="qz-audio">🔊 Talaffuzni eshitish</button>
      `;
    } else if (q.qType === "uz-tr") {
      promptHtml = `
        <div class="q-type-tag">🇺🇿 → 🇹🇷 O'zbekcha ma'nosiga mos turkcha so'zni toping</div>
        <div class="q-illus-sm">${renderIllustration(w)}</div>
        <h3 class="q-main-word">${escapeHtml(w.uz)}</h3>
        <div class="fc-phonetic">${escapeHtml(w.uz_read)}</div>
        <button class="audio-pill" id="qz-audio">🔊 O'zbekcha eshitish</button>
      `;
    } else if (q.qType === "img-tr") {
      promptHtml = `
        <div class="q-type-tag">🖼️ Rasm va izoh bo'yicha turkcha so'zni toping</div>
        <div class="q-illus-lg">${renderIllustration(w)}</div>
        <p class="q-exp-hint">"${escapeHtml(w.exp)}"</p>
      `;
    } else {
      promptHtml = `
        <div class="q-type-tag">🎧 Eshitib o'zbekcha tarjimasini toping</div>
        <div class="q-illus-sm">${renderIllustration(w)}</div>
        <button class="btn btn-soft" id="qz-audio">🔊 Turkcha so'zni tinglash</button>
        <div class="fc-phonetic">Talaffuz: ${escapeHtml(w.tr_read)}</div>
      `;
    }

    container.innerHTML = `
      <div class="quiz-header">
        <button class="icon-btn" id="qz-quit" aria-label="Chiqish">✕</button>
        <div class="quiz-progress-box">
          <div class="quiz-progress-meta">
            <span>${escapeHtml(title)}</span>
            <b>${cur + 1} / ${questions.length}</b>
          </div>
          <div class="fc-progress-track"><div class="fc-progress-fill" style="width:${pct}%"></div></div>
        </div>
        <div class="quiz-score-pill">✅ ${score}</div>
      </div>

      ${
        pool.length < questions.length && cur === 0
          ? `<div class="info-strip">ℹ️ Ushbu to'plamda ${pool.length} ta so'z bor. Tanlangan ${questions.length} ta savol turli savol shakllari (TR→UZ, UZ→TR, Rasm, Audio) orqali shakllantirildi.</div>`
          : ""
      }

      <div class="quiz-card">
        <div class="quiz-prompt">${promptHtml}</div>
        <div class="quiz-options">
          ${q.options
            .map((opt, idx) => {
              let cls = "quiz-opt";
              if (locked) {
                if (opt === q.correctText) cls += " is-correct";
                else if (opt === selectedOpt) cls += " is-wrong";
              }
              return `<button class="${cls}" data-idx="${idx}" ${locked ? "disabled" : ""}>
                <span class="opt-letter">${["A", "B", "C", "D"][idx]}</span>
                <span class="opt-text">${escapeHtml(opt)}</span>
              </button>`;
            })
            .join("")}
        </div>

        ${
          locked
            ? `<div class="quiz-explain ${selectedOpt === q.correctText ? "ok" : "bad"}">
                 <div><strong>${selectedOpt === q.correctText ? "✅ Barakalla!" : "❌ Xato — qurilma xotirasiga saqlandi"}</strong></div>
                 <p><b>${escapeHtml(w.tr)}</b> ${escapeHtml(w.tr_read)} = <b>${escapeHtml(w.uz)}</b></p>
                 <p class="small-muted">${escapeHtml(w.exp)} — <em>${escapeHtml(w.tip)}</em></p>
                 <button class="btn btn-primary full-w" id="qz-next">${cur === questions.length - 1 ? "Natijani ko'rish →" : "Keyingi savol →"}</button>
               </div>`
            : ""
        }
      </div>
    `;

    container.querySelector("#qz-quit").addEventListener("click", () => {
      AudioEngine.stop();
      onExit();
    });

    const audioBtn = container.querySelector("#qz-audio");
    if (audioBtn) {
      audioBtn.addEventListener("click", () => {
        AudioEngine.speakWord(w, q.qType === "uz-tr" ? "uz" : "tr");
      });
      if (q.qType === "audio-uz" && !locked) {
        setTimeout(() => AudioEngine.speakWord(w, "tr"), 150);
      }
    }

    container.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (locked) return;
        locked = true;
        selectedOpt = q.options[Number(btn.dataset.idx)];
        const isCorrect = selectedOpt === q.correctText;
        if (isCorrect) score += 1;

        answers.push({
          wordId: w.id,
          bookId: w.bookId || "",
          moduleId: w.moduleId || "",
          moduleTitle: w.moduleTitle || title,
          topic: w.topic || "",
          tr: w.tr,
          uz: w.uz,
          tr_read: w.tr_read,
          uz_read: w.uz_read,
          exp: w.exp,
          tip: w.tip,
          qType: q.qType,
          chosenText: selectedOpt,
          correctText: q.correctText,
          correct: isCorrect,
        });
        AudioEngine.speakWord(w, "tr");
        drawQuestion();
      });
    });

    container.querySelector("#qz-next")?.addEventListener("click", async () => {
      if (cur < questions.length - 1) {
        cur += 1;
        locked = false;
        selectedOpt = null;
        drawQuestion();
      } else {
        await finishQuiz();
      }
    });
  };

  const finishQuiz = async () => {
    const durationSec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
    const percent = Math.round((score / questions.length) * 100);
    const attempt = {
      id: "att-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      title,
      mode,
      total: questions.length,
      correct: score,
      wrong: questions.length - score,
      percent,
      durationSec,
      createdAt: Date.now(),
      details: answers,
    };
    await Store.saveAttempt(attempt);

    const wrongItems = answers.filter((a) => !a.correct);

    container.innerHTML = `
      <div class="result-screen">
        <div class="result-hero">
          <div class="score-ring" style="--pct:${percent}">
            <span>${percent}%</span>
          </div>
          <h2>${percent >= 80 ? "Zo'r natija!" : percent >= 50 ? "Yaxshi harakat!" : "Yana mashq qilamiz!"}</h2>
          <p>${escapeHtml(title)}</p>
          <div class="result-kpis">
            <div class="kpi ok"><b>${score}</b><span>To'g'ri</span></div>
            <div class="kpi bad"><b>${wrongItems.length}</b><span>Xato</span></div>
            <div class="kpi"><b>${durationSec}s</b><span>Vaqt</span></div>
          </div>
        </div>

        ${
          wrongItems.length > 0
            ? `<div class="mistakes-preview">
                 <h3>📌 Yo'l qo'yilgan xatolar (${wrongItems.length} ta) — Qurilma xotirasiga saqlandi</h3>
                 <p class="small-muted">Har bir xatoni "Xatolar va Oflayn" bo'limidan qayta ko'rishingiz va tuzatish testini ishlashingiz mumkin.</p>
                 <div class="mistake-list">
                   ${wrongItems
                     .map(
                       (m) => `
                     <div class="mistake-row">
                       <div>
                         <strong>${escapeHtml(m.tr)}</strong> <small>${escapeHtml(m.tr_read)}</small>
                         <div class="m-ans">Sizning javobingiz: <span class="bad-txt">${escapeHtml(m.chosenText)}</span></div>
                         <div class="m-ans">To'g'ri javob: <span class="ok-txt">${escapeHtml(m.correctText)}</span></div>
                       </div>
                       <button class="icon-btn play-m" data-tr="${escapeHtml(m.tr)}" data-id="${escapeHtml(m.wordId)}">🔊</button>
                     </div>`
                     )
                     .join("")}
                 </div>
               </div>`
            : `<div class="empty-card">🌟 Birorta ham xato qilmadingiz!</div>`
        }

        <div class="result-actions">
          <button class="btn btn-primary" id="qz-retry">🔄 Qayta yechish (cheksiz)</button>
          <button class="btn btn-soft" id="qz-done">Bosh menyuga</button>
        </div>
      </div>
    `;

    container.querySelectorAll(".play-m").forEach((b) => {
      b.addEventListener("click", () => {
        AudioEngine.speakWord({ id: b.dataset.id, tr: b.dataset.tr, uz: "" }, "tr");
      });
    });

    container.querySelector("#qz-retry").addEventListener("click", () => {
      renderQuizSession(container, ctx);
    });
    container.querySelector("#qz-done").addEventListener("click", onExit);
  };

  drawQuestion();
}
