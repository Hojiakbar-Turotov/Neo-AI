/**
 * Interaktiv lug'at yodlash rejimlari:
 * 1) Kartochkalar (3D Flip + rasm + fonetik o'qilish + sodda tushuntirish + mnemonika + SM-2)
 * 2) Juftlash o'yini (Match: 6 juftlik, kombo va taymer)
 * 3) Yozib o'rganish (Spelling: rasm + audio + o'zbekcha ma'no -> turkcha yozish)
 * 4) Audio-Blits (Qo'lsiz TR -> pauza -> UZ eshitib yodlash)
 */

import { AudioEngine } from "./audio.js";
import { Store } from "./store.js";

const TR_CHARS = ["ç", "ğ", "ı", "İ", "ö", "ş", "ü"];

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normTr(s) {
  return (s || "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/[.,!?;:'"()]/g, "")
    .replace(/\s+/g, " ");
}

export function renderLearnView(container, ctx) {
  const { words, title, renderIllustration, onBack, initialMode = "flashcards" } = ctx;
  if (!words || !words.length) {
    container.innerHTML = `
      <div class="empty-card">
        <p>Yodlash uchun so'zlar topilmadi.</p>
        <button class="btn btn-primary" id="learn-back">Orqaga</button>
      </div>`;
    container.querySelector("#learn-back")?.addEventListener("click", onBack);
    return;
  }

  let mode = initialMode;
  let blitzActive = false;
  let blitzTimer = null;

  const stopBlitz = () => {
    blitzActive = false;
    if (blitzTimer) {
      clearTimeout(blitzTimer);
      blitzTimer = null;
    }
    AudioEngine.stop();
  };

  const renderShell = () => {
    stopBlitz();
    container.innerHTML = `
      <div class="section-header compact">
        <button class="icon-btn" id="learn-back" aria-label="Orqaga">←</button>
        <div class="header-meta">
          <div class="eyebrow">Interaktiv Yodlash</div>
          <h2>${ctx.escapeHtml(title)} (${words.length} so'z)</h2>
        </div>
      </div>

      <div class="mode-tabs" role="tablist">
        <button class="mode-tab ${mode === "flashcards" ? "active" : ""}" data-mode="flashcards">🃏 Kartochka</button>
        <button class="mode-tab ${mode === "match" ? "active" : ""}" data-mode="match">🧩 Juftlash</button>
        <button class="mode-tab ${mode === "spelling" ? "active" : ""}" data-mode="spelling">✍️ Yozish</button>
        <button class="mode-tab ${mode === "blitz" ? "active" : ""}" data-mode="blitz">🎧 Audio-Blits</button>
      </div>

      <div id="learn-stage"></div>
    `;

    container.querySelector("#learn-back").addEventListener("click", () => {
      stopBlitz();
      onBack();
    });

    container.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        mode = btn.dataset.mode;
        renderShell();
      });
    });

    const stage = container.querySelector("#learn-stage");
    if (mode === "flashcards") startFlashcards(stage);
    else if (mode === "match") startMatch(stage);
    else if (mode === "spelling") startSpelling(stage);
    else startBlitz(stage);
  };

  function startFlashcards(stage) {
    let idx = 0;
    let flipped = false;

    const draw = () => {
      const w = words[idx];
      const bookmarked = Store.getBookmarks().includes(w.id);
      const hasAiAudio = AudioEngine.hasGeminiAudio(w.id, "tr");

      stage.innerHTML = `
        <div class="fc-topbar">
          <span>${idx + 1} / ${words.length}</span>
          <div class="fc-progress-track"><div class="fc-progress-fill" style="width:${Math.round(((idx + 1) / words.length) * 100)}%"></div></div>
          <button class="chip-btn ${bookmarked ? "active" : ""}" id="fc-bm">${bookmarked ? "★ Saqlangan" : "☆ Saqlash"}</button>
        </div>

        <div class="flashcard-wrap">
          <div class="flashcard ${flipped ? "is-flipped" : ""}" id="fc-card">
            <div class="fc-face fc-front">
              <div class="fc-badges">
                <span class="badge">${ctx.escapeHtml(w.pos || "so'z")}</span>
                ${hasAiAudio ? '<span class="badge badge-teal">Gemini Audio</span>' : ""}
              </div>
              <div class="fc-illus">${renderIllustration(w)}</div>
              <h3 class="fc-word-tr">${ctx.escapeHtml(w.tr)}</h3>
              <div class="fc-phonetic">O'qilishi: <span>${ctx.escapeHtml(w.tr_read)}</span></div>
              <div class="fc-audio-row" data-noflip="1">
                <button class="audio-pill" id="fc-play-tr">🔊 Turkcha</button>
                <button class="audio-pill" id="fc-play-both">🔁 TR + UZ</button>
              </div>
              <p class="fc-hint-tap">Tarjima va yodlash sirini ko'rish uchun kartaga bosing</p>
            </div>

            <div class="fc-face fc-back">
              <div class="fc-back-head">
                <div>
                  <div class="fc-back-tr">${ctx.escapeHtml(w.tr)} <small>${ctx.escapeHtml(w.tr_read)}</small></div>
                  <h3 class="fc-word-uz">${ctx.escapeHtml(w.uz)}</h3>
                  <div class="fc-phonetic">O'zbekcha o'qilishi: <span>${ctx.escapeHtml(w.uz_read)}</span></div>
                </div>
                <div class="fc-mini-illus">${renderIllustration(w)}</div>
              </div>

              <div class="fc-info-box">
                <div class="info-label">💡 Sodda tushuntirish</div>
                <p>${ctx.escapeHtml(w.exp)}</p>
              </div>

              <div class="fc-info-box tip-box">
                <div class="info-label">🧠 Yodlash usuli (Mnemonika)</div>
                <p>${ctx.escapeHtml(w.tip)}</p>
              </div>

              <div class="fc-info-box ex-box">
                <div class="info-label">💬 Misol gap</div>
                <p class="ex-tr">${ctx.escapeHtml(w.ex_tr)}</p>
                <p class="ex-uz">${ctx.escapeHtml(w.ex_uz)}</p>
              </div>

              <div class="fc-audio-row" data-noflip="1">
                <button class="audio-pill" id="fc-play-uz">🔊 O'zbekcha</button>
                <button class="audio-pill" id="fc-play-ex">🔊 Misol gap</button>
              </div>
            </div>
          </div>
        </div>

        <div class="srs-actions">
          <button class="srs-btn hard" data-q="1">😓 Qiyin</button>
          <button class="srs-btn mid" data-q="3">🤔 Takrorlayman</button>
          <button class="srs-btn easy" data-q="5">✅ Yodladim</button>
        </div>

        <div class="fc-nav">
          <button class="btn btn-soft" id="fc-prev" ${idx === 0 ? "disabled" : ""}>← Oldingi</button>
          <button class="btn btn-soft" id="fc-flip-btn">🔄 Aylantirish</button>
          <button class="btn btn-soft" id="fc-next">${idx === words.length - 1 ? "Boshiga ↺" : "Keyingi →"}</button>
        </div>
      `;

      const cardEl = stage.querySelector("#fc-card");
      cardEl.addEventListener("click", (e) => {
        if (e.target.closest("[data-noflip]")) return;
        flipped = !flipped;
        cardEl.classList.toggle("is-flipped", flipped);
      });

      stage.querySelector("#fc-flip-btn").addEventListener("click", () => {
        flipped = !flipped;
        cardEl.classList.toggle("is-flipped", flipped);
      });

      stage.querySelector("#fc-bm").addEventListener("click", () => {
        Store.toggleBookmark(w.id);
        draw();
      });

      stage.querySelector("#fc-play-tr").addEventListener("click", () => AudioEngine.speakWord(w, "tr"));
      stage.querySelector("#fc-play-both").addEventListener("click", () => AudioEngine.speakBoth(w));
      stage.querySelector("#fc-play-uz").addEventListener("click", () => AudioEngine.speakWord(w, "uz"));
      stage.querySelector("#fc-play-ex").addEventListener("click", () => AudioEngine.speakSentence(w.ex_tr, "tr"));

      stage.querySelector("#fc-prev").addEventListener("click", () => {
        if (idx > 0) {
          idx -= 1;
          flipped = false;
          draw();
        }
      });

      const goNext = () => {
        idx = idx < words.length - 1 ? idx + 1 : 0;
        flipped = false;
        draw();
      };
      stage.querySelector("#fc-next").addEventListener("click", goNext);

      stage.querySelectorAll(".srs-btn").forEach((b) => {
        b.addEventListener("click", async () => {
          await Store.updateSrs(w.id, Number(b.dataset.q));
          goNext();
        });
      });
    };

    draw();
  }

  function startMatch(stage) {
    let roundWords = shuffle(words).slice(0, Math.min(6, words.length));
    let selectedTr = null;
    let selectedUz = null;
    let matchedIds = new Set();
    let combo = 0;
    let errors = 0;
    let startTime = Date.now();
    let trOrder = shuffle(roundWords);
    let uzOrder = shuffle(roundWords);

    const draw = () => {
      if (matchedIds.size === roundWords.length) {
        const sec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
        stage.innerHTML = `
          <div class="result-banner">
            <div class="result-emoji">🎉</div>
            <h3>Ajoyib! Barcha ${roundWords.length} juftlik topildi!</h3>
            <p>Sarflangan vaqt: <b>${sec} soniya</b> • Xato urinishlar: <b>${errors}</b></p>
            <button class="btn btn-primary" id="match-again">Yangi raund o'ynash</button>
          </div>
        `;
        stage.querySelector("#match-again").addEventListener("click", () => startMatch(stage));
        return;
      }

      stage.innerHTML = `
        <div class="match-stats">
          <span>Topildi: <b>${matchedIds.size}/${roundWords.length}</b></span>
          <span>Kombo: <b>🔥 ${combo}</b></span>
          <button class="chip-btn" id="match-reset">🔄 Yangilash</button>
        </div>
        <div class="match-grid">
          <div class="match-col">
            <div class="match-col-title">🇹🇷 Turkcha</div>
            ${trOrder
              .map(
                (w) => `
              <button class="match-tile ${matchedIds.has(w.id) ? "matched" : ""} ${selectedTr === w.id ? "selected" : ""}"
                data-side="tr" data-id="${w.id}" ${matchedIds.has(w.id) ? "disabled" : ""}>
                <span>${ctx.escapeHtml(w.tr)}</span>
                <small>${ctx.escapeHtml(w.tr_read)}</small>
              </button>`
              )
              .join("")}
          </div>
          <div class="match-col">
            <div class="match-col-title">🇺🇿 O'zbekcha</div>
            ${uzOrder
              .map(
                (w) => `
              <button class="match-tile ${matchedIds.has(w.id) ? "matched" : ""} ${selectedUz === w.id ? "selected" : ""}"
                data-side="uz" data-id="${w.id}" ${matchedIds.has(w.id) ? "disabled" : ""}>
                <span>${ctx.escapeHtml(w.uz)}</span>
              </button>`
              )
              .join("")}
          </div>
        </div>
      `;

      stage.querySelector("#match-reset").addEventListener("click", () => startMatch(stage));

      stage.querySelectorAll(".match-tile").forEach((btn) => {
        btn.addEventListener("click", () => {
          const side = btn.dataset.side;
          const id = btn.dataset.id;
          if (side === "tr") {
            selectedTr = selectedTr === id ? null : id;
            const wObj = roundWords.find((x) => x.id === id);
            if (wObj) AudioEngine.speakWord(wObj, "tr");
          } else {
            selectedUz = selectedUz === id ? null : id;
          }

          if (selectedTr && selectedUz) {
            if (selectedTr === selectedUz) {
              matchedIds.add(selectedTr);
              combo += 1;
              selectedTr = null;
              selectedUz = null;
              draw();
            } else {
              combo = 0;
              errors += 1;
              const wrongBtns = stage.querySelectorAll(
                `.match-tile[data-id="${selectedTr}"][data-side="tr"], .match-tile[data-id="${selectedUz}"][data-side="uz"]`
              );
              wrongBtns.forEach((b) => b.classList.add("wrong-shake"));
              setTimeout(() => {
                selectedTr = null;
                selectedUz = null;
                draw();
              }, 420);
            }
          } else {
            draw();
          }
        });
      });
    };

    draw();
  }

  function startSpelling(stage) {
    const queue = shuffle(words);
    let idx = 0;
    let feedback = null;

    const draw = () => {
      const w = queue[idx];
      stage.innerHTML = `
        <div class="fc-topbar">
          <span>Yozish mashqi: ${idx + 1} / ${queue.length}</span>
          <button class="chip-btn" id="sp-hint">💡 Harf ko'rsat</button>
        </div>

        <div class="spelling-card">
          <div class="sp-illus">${renderIllustration(w)}</div>
          <div class="sp-meaning">${ctx.escapeHtml(w.uz)}</div>
          <div class="fc-phonetic">Turkcha o'qilishi yordamchisi: <span>${ctx.escapeHtml(w.tr_read)}</span></div>
          <div class="fc-audio-row">
            <button class="audio-pill" id="sp-listen">🔊 Turkcha eshitish</button>
            <button class="audio-pill" id="sp-listen-uz">🔊 O'zbekcha</button>
          </div>

          <input type="text" id="sp-input" class="sp-input" placeholder="Turkcha so'zni yozing..." autocomplete="off" autocapitalize="none" />

          <div class="tr-keyboard">
            ${TR_CHARS.map((ch) => `<button type="button" class="tr-key" data-ch="${ch}">${ch}</button>`).join("")}
          </div>

          ${
            feedback
              ? `<div class="sp-feedback ${feedback.ok ? "ok" : "bad"}">
                   ${feedback.ok ? "✅ To'g'ri!" : `❌ To'g'ri yozilishi: <b>${ctx.escapeHtml(w.tr)}</b>`}
                   <div class="sp-tip">${ctx.escapeHtml(w.tip)}</div>
                 </div>`
              : ""
          }

          <div class="sp-actions">
            <button class="btn btn-primary" id="sp-check">${feedback ? "Keyingi so'z →" : "Tekshirish"}</button>
          </div>
        </div>
      `;

      const input = stage.querySelector("#sp-input");
      if (feedback) input.value = feedback.value || "";

      stage.querySelector("#sp-listen").addEventListener("click", () => AudioEngine.speakWord(w, "tr"));
      stage.querySelector("#sp-listen-uz").addEventListener("click", () => AudioEngine.speakWord(w, "uz"));

      stage.querySelectorAll(".tr-key").forEach((k) => {
        k.addEventListener("click", () => {
          const pos = input.selectionStart ?? input.value.length;
          input.value = input.value.slice(0, pos) + k.dataset.ch + input.value.slice(pos);
          input.focus();
          input.setSelectionRange(pos + 1, pos + 1);
        });
      });

      stage.querySelector("#sp-hint").addEventListener("click", () => {
        const cur = input.value.trim();
        const nextLen = Math.min(w.tr.length, cur.length + 2);
        input.value = w.tr.slice(0, nextLen);
        input.focus();
      });

      const handleCheck = () => {
        if (feedback) {
          idx = idx < queue.length - 1 ? idx + 1 : 0;
          feedback = null;
          draw();
          return;
        }
        const val = input.value;
        const ok = normTr(val) === normTr(w.tr);
        feedback = { ok, value: val };
        if (ok) AudioEngine.speakWord(w, "tr");
        draw();
      };

      stage.querySelector("#sp-check").addEventListener("click", handleCheck);
      input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") handleCheck();
      });
    };

    draw();
  }

  function startBlitz(stage) {
    let idx = 0;

    const runStep = async () => {
      if (!blitzActive) return;
      const w = words[idx];
      draw();
      await AudioEngine.speakBoth(w);
      if (!blitzActive) return;
      blitzTimer = setTimeout(() => {
        if (!blitzActive) return;
        idx = idx < words.length - 1 ? idx + 1 : 0;
        runStep();
      }, 1500);
    };

    const draw = () => {
      const w = words[idx];
      stage.innerHTML = `
        <div class="blitz-card">
          <div class="badge">${idx + 1} / ${words.length} • Qo'lsiz rejim</div>
          <div class="fc-illus">${renderIllustration(w)}</div>
          <h3 class="fc-word-tr">${ctx.escapeHtml(w.tr)}</h3>
          <div class="fc-phonetic">${ctx.escapeHtml(w.tr_read)}</div>
          <div class="blitz-uz">${ctx.escapeHtml(w.uz)}</div>
          <p class="blitz-tip">${ctx.escapeHtml(w.exp)}</p>
          <div class="blitz-controls">
            <button class="btn ${blitzActive ? "btn-danger" : "btn-primary"}" id="blitz-toggle">
              ${blitzActive ? "⏹ To'xtatish" : "▶ Avtomatik o'qishni boshlash"}
            </button>
            <button class="btn btn-soft" id="blitz-next">Keyingi →</button>
          </div>
        </div>
      `;

      stage.querySelector("#blitz-toggle").addEventListener("click", () => {
        if (blitzActive) {
          stopBlitz();
          draw();
        } else {
          blitzActive = true;
          runStep();
        }
      });

      stage.querySelector("#blitz-next").addEventListener("click", () => {
        stopBlitz();
        idx = idx < words.length - 1 ? idx + 1 : 0;
        draw();
      });
    };

    draw();
  }

  renderShell();
}
