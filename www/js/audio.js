/**
 * Gibrid Audio Dvigatel:
 * 1) Tayyor Gemini 3.8 TTS WAV faylini (oflayn kesh yoki tarmoqdan) o'qiydi.
 * 2) Agar fayl hali yaratilmagan bo'lsa, Web Speech API (tr-TR / uz-UZ) ga o'tadi.
 * 3) Sekin (0.75x) va Normal (1.0x) tezlik, hamda TR + UZ ketma-ket o'qishni qo'llaydi.
 */

let currentAudio = null;
let audioManifest = {};
let playbackSpeed = 1.0;

function stopAll() {
  if (currentAudio) {
    try {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    } catch {
      // ignore
    }
    currentAudio = null;
  }
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

function pickVoice(langCode) {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const lower = langCode.toLowerCase();
  const exact = voices.find((v) => v.lang.toLowerCase() === lower);
  if (exact) return exact;
  const prefix = lower.split("-")[0];
  const byPrefix = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (byPrefix) return byPrefix;
  if (prefix === "uz") {
    // Fallback to Turkish voice if device lacks uz-UZ TTS pack (closer phonetics than English)
    return voices.find((v) => v.lang.toLowerCase().startsWith("tr")) || null;
  }
  return null;
}

function speakWithSynthesis(text, langCode, speed) {
  return new Promise((resolve) => {
    if (!("speechSynthesis" in window) || !text) {
      resolve(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    const voice = pickVoice(langCode);
    if (voice) utter.voice = voice;
    utter.rate = speed;
    utter.pitch = 1.0;
    utter.onend = () => resolve(true);
    utter.onerror = () => resolve(false);
    window.speechSynthesis.speak(utter);
  });
}

async function playWavUrl(url, speed) {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.playbackRate = speed;
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve(true);
    };
    audio.onerror = () => {
      if (currentAudio === audio) currentAudio = null;
      resolve(false);
    };
    audio.play().catch(() => {
      if (currentAudio === audio) currentAudio = null;
      resolve(false);
    });
  });
}

export const AudioEngine = {
  setManifest(manifest) {
    audioManifest = manifest || {};
  },

  setSpeed(speed) {
    playbackSpeed = Number(speed) === 0.75 ? 0.75 : 1.0;
  },

  getSpeed() {
    return playbackSpeed;
  },

  hasGeminiAudio(wordId, lang = "tr") {
    return Boolean(audioManifest?.[wordId]?.[lang]);
  },

  stop: stopAll,

  async speakWord(word, lang = "tr") {
    stopAll();
    const text = lang === "tr" ? word.tr : word.uz;
    const rel = audioManifest?.[word.id]?.[lang];
    if (rel) {
      const ok = await playWavUrl("./" + rel.replace(/^\.\//, ""), playbackSpeed);
      if (ok) return true;
    }
    return speakWithSynthesis(text, lang === "tr" ? "tr-TR" : "uz-UZ", playbackSpeed);
  },

  async speakBoth(word) {
    stopAll();
    const relTr = audioManifest?.[word.id]?.tr;
    let okTr = false;
    if (relTr) okTr = await playWavUrl("./" + relTr.replace(/^\.\//, ""), playbackSpeed);
    if (!okTr) await speakWithSynthesis(word.tr, "tr-TR", playbackSpeed);

    await new Promise((r) => setTimeout(r, 260));

    const relUz = audioManifest?.[word.id]?.uz;
    let okUz = false;
    if (relUz) okUz = await playWavUrl("./" + relUz.replace(/^\.\//, ""), playbackSpeed);
    if (!okUz) await speakWithSynthesis(word.uz, "uz-UZ", playbackSpeed);
  },

  async speakSentence(text, lang = "tr") {
    stopAll();
    return speakWithSynthesis(text, lang === "tr" ? "tr-TR" : "uz-UZ", playbackSpeed);
  },
};
