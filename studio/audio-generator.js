// audio-generator.js
// msedge-tts yordamida har bir slayd uchun tabiiy va professional ovoz yozish

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
let ffmpegPath = 'ffmpeg';
try { ffmpegPath = require('ffmpeg-static') || 'ffmpeg'; } catch (e) {}

class AudioGenerator {
  constructor(voice = 'uz-UZ-MadinaNeural', turkishVoice = 'tr-TR-EmelNeural') {
    this.voice = voice;
    this.turkishVoice = turkishVoice;
    this.turkishFallbackVoice = 'tr-TR-AhmetNeural';
  }

  static optimizeTurkishPronunciation(text) {
    if (!text) return '';
    let cleaned = text;

    // 1. O'zbek diktor (uz-UZ-MadinaNeural) turkcha so'zlarni o'zbekchaga tarjima qilmasdan, haqiqiy turkcha fonetika bilan o'qishi uchun:
    cleaned = cleaned
      .replace(/\bdeğil\b/gi, 'deyil')
      .replace(/\bdeğilim\b/gi, 'deyilim')
      .replace(/\bdeğilsin\b/gi, 'deyilsin')
      .replace(/\bdeğildir\b/gi, 'deyildir')
      .replace(/\bdeğiliz\b/gi, 'deyiliz')
      .replace(/\bdeğilsiniz\b/gi, 'deyilsiniz')
      .replace(/\bdeğiller\b/gi, 'deyiller')
      .replace(/\bgörüşmek üzere\b/gi, "go'rushmek uzere")
      .replace(/\bhoşça kalın\b/gi, "xoshcha qalin")
      .replace(/\bhoşça kal\b/gi, "xoshcha qal")
      .replace(/\bhoş geldiniz\b/gi, "xosh geldiniz")
      .replace(/\bhoş bulduk\b/gi, "xosh bulduq")
      .replace(/\bteşekkür ederim\b/gi, "teshekkur ederim")
      .replace(/\bteşekkürler\b/gi, "teshekkurler")
      .replace(/\bmerhaba\b/gi, "merhaba")
      .replace(/\bgünaydın\b/gi, "gunaydin")
      .replace(/\bi̇yi akşamlar\b/gi, "iyi aqshamlar")
      .replace(/\bi̇yi geceler\b/gi, "iyi gejeler")
      .replace(/\bfıstıkçı şahap\b/gi, "Fistiqchi Shahap")
      .replace(/\bçoğul eki\b/gi, "Chog'ul eki")
      .replace(/\bzamir n-si\b/gi, "Zamir En-si")
      .replace(/\bek-fiil\b/gi, "Ek-fi'il");

    // 2. Belgilar va strelkalarni tabiiy nutqqa aylantirish (XML / SSML xatoliklarini oldini olish):
    cleaned = cleaned
      .replace(/&/g, " va ")
      .replace(/</g, " ")
      .replace(/>/g, " ")
      .replace(/➔|->|-->/g, " aylanadi, ya'ni ")
      .replace(/\+/g, " qo'shuv ")
      .replace(/ - /g, " — ")
      .replace(/•/g, ", ");

    // 3. Turk alifbosidagi harflarni o'zbek neyron modeli benuqson talaffuz qilishi uchun fonetik moslashtirish:
    cleaned = cleaned
      .replace(/ç/g, 'ch')
      .replace(/Ç/g, 'Ch')
      .replace(/ş/g, 'sh')
      .replace(/Ş/g, 'Sh')
      .replace(/ğ/g, "g'")
      .replace(/Ğ/g, "G'")
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'I')
      .replace(/ö/g, "o'")
      .replace(/Ö/g, "O'")
      .replace(/ü/g, 'u')
      .replace(/Ü/g, 'U');

    // 4. Turkcha 'c' harfini 'j' deb talaffuz qilish (ch birikmasidan tashqari):
    // Turk tilida har bir 'c' /dʒ/ (o'zbekcha 'j') deb o'qiladi, o'zbek TTS esa buni 's' yoki 'ts' deb noto'g'ri o'qimasligi uchun:
    cleaned = cleaned
      .replace(/c(?!h)/g, 'j')
      .replace(/C(?!h|H)/g, 'J');

    return cleaned;
  }

  static cleanTurkishSegment(text) {
    if (!text) return '';
    return String(text)
      .replace(/&/g, ' ve ')
      .replace(/</g, ' ')
      .replace(/>/g, ' ')
      .replace(/➔|->|-->/g, ', ')
      .replace(/\+/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  static parseSegments(rawText) {
    if (!rawText) return [];
    const regex = /\[(TR|PAUSE):\s*([^\]]+)\]/gi;
    const segments = [];
    let lastIdx = 0;
    let m;
    while ((m = regex.exec(rawText)) !== null) {
      if (m.index > lastIdx) {
        const uz = rawText.slice(lastIdx, m.index).trim();
        if (uz) segments.push({ lang: 'uz', text: AudioGenerator.optimizeTurkishPronunciation(uz) });
      }
      const tag = m[1].toUpperCase();
      const body = m[2].trim();
      if (tag === 'PAUSE') {
        const sec = parseFloat(body.replace(/s$/i, ''));
        segments.push({ lang: 'pause', durationSec: Number.isFinite(sec) ? Math.max(0.2, Math.min(5.0, sec)) : 2.0 });
      } else {
        const tr = AudioGenerator.cleanTurkishSegment(body);
        if (tr) segments.push({ lang: 'tr', text: tr });
      }
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < rawText.length) {
      const uz = rawText.slice(lastIdx).trim();
      if (uz) segments.push({ lang: 'uz', text: AudioGenerator.optimizeTurkishPronunciation(uz) });
    }
    const spaced = [];
    for (const cur of segments) {
      const prev = spaced[spaced.length - 1];
      if (prev && prev.lang !== 'pause' && cur.lang !== 'pause' && prev.lang !== cur.lang) {
        spaced.push({ lang: 'pause', durationSec: 0.25 });
      }
      spaced.push(cur);
    }
    return spaced;
  }

  async generateSilence(durationSec, outPath) {
    return new Promise((resolve, reject) => {
      const p = spawn(ffmpegPath, [
        '-y', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=mono',
        '-t', String(durationSec), '-c:a', 'libmp3lame', '-b:a', '48k', outPath
      ], { windowsHide: true });
      p.on('close', c => (c === 0 ? resolve(outPath) : reject(new Error(`Silence exit ${c}`))));
      p.on('error', reject);
    });
  }

  async concatenateClips(clipPaths, outputPath) {
    if (clipPaths.length === 1) {
      fs.copyFileSync(clipPaths[0], outputPath);
      return outputPath;
    }
    const listFile = path.join(path.dirname(outputPath), `tr_concat_${Date.now()}.txt`);
    fs.writeFileSync(listFile, clipPaths.map(p => `file '${path.resolve(p).replace(/\\/g, '/')}'`).join('\n'), 'utf8');
    return new Promise((resolve, reject) => {
      const p = spawn(ffmpegPath, ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outputPath], { windowsHide: true });
      p.on('close', c => {
        try { fs.unlinkSync(listFile); } catch (e) {}
        if (c === 0) resolve(outputPath);
        else reject(new Error(`FFmpeg concat exit ${c}`));
      });
      p.on('error', err => {
        try { fs.unlinkSync(listFile); } catch (e) {}
        reject(err);
      });
    });
  }

  async synthesizeToFileOnce(text, outputPath, voiceOverride = null, rateOverride = null, skipOptimize = false) {
    return new Promise(async (resolve, reject) => {
      let tts;
      let timeoutId;
      try {
        const targetVoice = voiceOverride || this.voice;
        tts = new MsEdgeTTS();
        await tts.setMetadata(targetVoice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

        const spokenText = skipOptimize ? text : AudioGenerator.optimizeTurkishPronunciation(text);

        // 60 soniyali xavfsizlik taymeri
        timeoutId = setTimeout(() => {
          try { tts.close(); } catch (e) {}
          reject(new Error('Edge TTS sintezi vaqt chegarasidan oshib ketdi (60s timeout)'));
        }, 60000);

        const { audioStream } = await tts.toStream(spokenText, {
          rate: rateOverride || '-2%',
          pitch: '+0Hz'
        });

        const writeStream = fs.createWriteStream(outputPath);
        audioStream.pipe(writeStream);

        writeStream.on('finish', () => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          // Fayl hajmini tekshirish
          try {
            const stats = fs.statSync(outputPath);
            if (stats.size > 500) {
              resolve(outputPath);
            } else {
              reject(new Error('Sintezlangan audio fayl hajmi juda kichik yoki buzilgan'));
            }
          } catch (e) {
            reject(e);
          }
        });

        writeStream.on('error', (err) => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          reject(err);
        });

        audioStream.on('error', (err) => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          reject(err);
        });
      } catch (err) {
        clearTimeout(timeoutId);
        if (tts) {
          try { tts.close(); } catch (e) {}
        }
        reject(err);
      }
    });
  }

  // Tarmoq yoki server uzilishlarida avtomatik qayta urinish ([TR: ...] va [PAUSE: Ns] qo'llab-quvvatlovi bilan)
  async synthesizeToFile(text, outputPath, maxRetries = 4) {
    const hasTags = /\[(TR|PAUSE):/i.test(String(text || ''));
    if (hasTags) {
      const segments = AudioGenerator.parseSegments(text);
      const tmpDir = path.join(path.dirname(outputPath), `tr_segs_${Date.now()}`);
      fs.mkdirSync(tmpDir, { recursive: true });
      const clips = [];
      try {
        for (let i = 0; i < segments.length; i++) {
          const seg = segments[i];
          const clipPath = path.join(tmpDir, `seg_${String(i).padStart(3, '0')}.mp3`);
          if (seg.lang === 'pause') {
            await this.generateSilence(seg.durationSec || 0.3, clipPath);
            clips.push(clipPath);
            continue;
          }
          const isTr = seg.lang === 'tr';
          const vPrimary = isTr ? this.turkishVoice : this.voice;
          const rate = isTr ? '-6%' : '-2%';
          let done = false;
          for (let attempt = 1; attempt <= maxRetries; attempt++) {
            try {
              await this.synthesizeToFileOnce(seg.text, clipPath, vPrimary, rate, true);
              done = true;
              break;
            } catch (e) {
              if (attempt === maxRetries && isTr && this.turkishFallbackVoice) {
                await this.synthesizeToFileOnce(seg.text, clipPath, this.turkishFallbackVoice, rate, true);
                done = true;
                break;
              }
              if (attempt === maxRetries) throw e;
              await new Promise(r => setTimeout(r, attempt * 1500));
            }
          }
          if (done) clips.push(clipPath);
        }
        await this.concatenateClips(clips, outputPath);
        return outputPath;
      } finally {
        clips.forEach(c => { try { if (fs.existsSync(c)) fs.unlinkSync(c); } catch (e) {} });
        try { if (fs.existsSync(tmpDir)) fs.rmdirSync(tmpDir); } catch (e) {}
      }
    }

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        // Oldingi yarim qolgan faylni tozalash
        if (fs.existsSync(outputPath)) {
          try { fs.unlinkSync(outputPath); } catch (e) {}
        }

        const result = await this.synthesizeToFileOnce(text, outputPath);
        return result;
      } catch (err) {
        console.warn(`⚠️ [Edge TTS] Sintezda uzilish (${attempt}/${maxRetries}): ${err.message}`);
        if (attempt === maxRetries) {
          throw err;
        }
        const delay = attempt * 2500; // 2.5s, 5.0s, 7.5s kutish
        console.log(`   ⏳ ${delay / 1000} soniyadan keyin qayta uriniladi...`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }

  async generateAllSlidesAudio(slides, outputDir, onProgress = () => {}) {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const results = [];
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const audioFileName = `slide_${String(slide.id).padStart(2, '0')}.mp3`;
      const audioPath = path.join(outputDir, audioFileName);

      onProgress({
        index: i + 1,
        total: slides.length,
        status: `Generating voice for slide ${slide.id}: ${slide.part}...`
      });

      // Agar oldin yaratilgan bo'lsa va hajmi mavjud bo'lsa, qayta yaratish shart emas
      if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 1000) {
        results.push({ slideId: slide.id, path: audioPath });
        continue;
      }

      await this.synthesizeToFile(slide.narration, audioPath);
      results.push({ slideId: slide.id, path: audioPath });

      // Kichik tanaffus (Edge TTS rate limitga tushmaslik uchun)
      await new Promise(r => setTimeout(r, 800));
    }

    return results;
  }
}

module.exports = { AudioGenerator };
