// main/russian/russian-audio-generator.js
// Rus tili darslari uchun DUAL-VOICE (Sof rus tili va sof o'zbek tili) professional diktor nutqini yaratish tizimi

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');
const ffmpegPath = require('ffmpeg-static');
const { spawn } = require('child_process');

class RussianAudioGenerator {
  constructor() {
    this.uzbekVoice = 'uz-UZ-MadinaNeural';      // Sof o'zbek tili tushuntirishlari uchun
    this.russianVoice = 'ru-RU-SvetlanaNeural';  // Sof rus tili talaffuzi va dialoglari uchun
    this.russianFallbackVoice = 'ru-RU-DmitryNeural';
  }

  static cleanText(text, segmentLang = 'uz') {
    if (!text) return '';
    let cleaned = String(text);
    const amp = segmentLang === 'ru' ? ' и ' : ' va ';

    cleaned = cleaned
      .replace(/&/g, amp)
      .replace(/</g, ' ')
      .replace(/>/g, ' ')
      .replace(/➔|->|-->/g, ', ')
      .replace(/\+/g, ' ')
      .replace(/ - /g, ' — ')
      .replace(/•/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();

    return cleaned;
  }

  // Matnni o'zbek, rus va [PAUSE: Ns] qismlariga ajratish
  static parseSegments(rawText) {
    if (!rawText) return [];
    const segments = [];
    const regex = /\[(RU|PAUSE):\s*([^\]]+)\]/gi;
    let lastIndex = 0;
    let match;

    const hasContent = (str) => /[a-zA-Zа-яА-ЯёЁ0-9\u0400-\u04FF]/.test(str);

    while ((match = regex.exec(rawText)) !== null) {
      if (match.index > lastIndex) {
        const uzText = rawText.substring(lastIndex, match.index).trim();
        const cleaned = RussianAudioGenerator.cleanText(uzText, 'uz');
        if (hasContent(cleaned)) {
          segments.push({ lang: 'uz', text: cleaned });
        }
      }

      const tag = String(match[1] || '').toUpperCase();
      const body = match[2].trim();
      if (tag === 'PAUSE') {
        const sec = parseFloat(body.replace(/s$/i, ''));
        segments.push({ lang: 'pause', durationSec: Number.isFinite(sec) ? Math.max(0.2, Math.min(5.0, sec)) : 2.0 });
      } else {
        const cleanedRu = RussianAudioGenerator.cleanText(body, 'ru');
        if (hasContent(cleanedRu)) {
          segments.push({ lang: 'ru', text: cleanedRu });
        }
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < rawText.length) {
      const remaining = rawText.substring(lastIndex).trim();
      const cleanedRemaining = RussianAudioGenerator.cleanText(remaining, 'uz');
      if (hasContent(cleanedRemaining)) {
        segments.push({ lang: 'uz', text: cleanedRemaining });
      }
    }

    if (segments.length === 0 && hasContent(rawText)) {
      segments.push({ lang: 'uz', text: RussianAudioGenerator.cleanText(rawText, 'uz') });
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

  // Bitta qismni sintez qilish (avto qayta urinish + zaxira rus ovozi bilan)
  async synthesizeSingleClip(text, voice, outputPath, retries = 4, fallbackVoice = null) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await this._doSynthesizeSingleClip(text, voice, outputPath);
      } catch (err) {
        if (attempt === retries) {
          if (fallbackVoice && fallbackVoice !== voice) {
            return await this._doSynthesizeSingleClip(text, fallbackVoice, outputPath);
          }
          throw err;
        }
        await new Promise(r => setTimeout(r, 1500 * attempt));
      }
    }
  }

  _doSynthesizeSingleClip(text, voice, outputPath) {
    return new Promise(async (resolve, reject) => {
      let tts = null;
      let timeoutId = null;

      try {
        tts = new MsEdgeTTS();
        await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

        timeoutId = setTimeout(() => {
          try { tts.close(); } catch (e) {}
          reject(new Error(`Edge TTS timeout (${voice})`));
        }, 45000);

        const { audioStream } = await tts.toStream(text, {
          rate: voice.startsWith('ru') ? '-6%' : '-2%', // Ruscha talaffuz o'rganuvchilar uchun dona-dona va aniq
          pitch: '+0Hz'
        });

        const writeStream = fs.createWriteStream(outputPath);
        audioStream.pipe(writeStream);

        writeStream.on('finish', () => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          try {
            const stats = fs.statSync(outputPath);
            if (stats.size > 0) {
              resolve(outputPath);
            } else {
              reject(new Error('Audio hajmi 0 bayt: ' + stats.size));
            }
          } catch (e) {
            reject(e);
          }
        });

        writeStream.on('error', err => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          reject(err);
        });

        audioStream.on('error', err => {
          clearTimeout(timeoutId);
          try { tts.close(); } catch (e) {}
          reject(err);
        });

      } catch (err) {
        clearTimeout(timeoutId);
        if (tts) try { tts.close(); } catch (e) {}
        reject(err);
      }
    });
  }

  // Bir nechta MP3 fayllarini FFmpeg orqali choksiz birlashtirish
  async concatenateClips(clipPaths, finalOutputPath) {
    if (clipPaths.length === 1) {
      fs.copyFileSync(clipPaths[0], finalOutputPath);
      return finalOutputPath;
    }

    const listPath = path.join(path.dirname(finalOutputPath), `concat_${Date.now()}_${Math.random().toString(36).substr(2, 4)}.txt`);
    const content = clipPaths.map(p => `file '${path.resolve(p).replace(/\\/g, '/')}'`).join('\n');
    fs.writeFileSync(listPath, content, 'utf8');

    return new Promise((resolve, reject) => {
      const p = spawn(ffmpegPath, [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listPath,
        '-c', 'copy',
        finalOutputPath
      ]);

      p.on('close', code => {
        try { fs.unlinkSync(listPath); } catch (e) {}
        if (code === 0) {
          resolve(finalOutputPath);
        } else {
          reject(new Error(`FFmpeg audio birlashtirishda xatolik (code ${code})`));
        }
      });

      p.on('error', err => {
        try { fs.unlinkSync(listPath); } catch (e) {}
        reject(err);
      });
    });
  }

  // Har bir slayd uchun sof o'zbek va sof ruscha talaffuz bilan audio generatsiya qilish
  async synthesizeToFile(rawText, outputPath, maxRetries = 3) {
    const segments = RussianAudioGenerator.parseSegments(rawText);

    // Agar matnda faqat bitta qism bo'lsa
    if (segments.length === 1 && segments[0].lang !== 'pause') {
      const isRu = segments[0].lang === 'ru';
      const voice = isRu ? this.russianVoice : this.uzbekVoice;
      const fb = isRu ? this.russianFallbackVoice : null;
      await this.synthesizeSingleClip(segments[0].text, voice, outputPath, 3, fb);
      return outputPath;
    }

    // Dual-Voice: har bir qismni o'zining tili bilan sintez qilamiz
    const tempDir = path.join(path.dirname(outputPath), 'temp_segments_' + Date.now());
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const tempClips = [];
    try {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const partPath = path.join(tempDir, `part_${String(i).padStart(3, '0')}.mp3`);
        if (seg.lang === 'pause') {
          await this.generateSilence(seg.durationSec || 0.3, partPath);
          tempClips.push(partPath);
          continue;
        }
        const isRu = seg.lang === 'ru';
        const voice = isRu ? this.russianVoice : this.uzbekVoice;
        const fb = isRu ? this.russianFallbackVoice : null;
        await this.synthesizeSingleClip(seg.text, voice, partPath, 3, fb);
        tempClips.push(partPath);
        await new Promise(r => setTimeout(r, 200));
      }

      // Barcha qismlarni bitta silliq MP3 ga yopishtirish
      await this.concatenateClips(tempClips, outputPath);
      return outputPath;

    } finally {
      // Vaqtinchalik qismlarni tozalash
      try {
        tempClips.forEach(f => { if (fs.existsSync(f)) fs.unlinkSync(f); });
        if (fs.existsSync(tempDir)) fs.rmdirSync(tempDir);
      } catch (e) {}
    }
  }

  async generateAllSlidesAudio(slides, outputDir, onProgress = () => {}) {
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    const results = [];
    for (let i = 0; i < slides.length; i++) {
      const slide = slides[i];
      const audioPath = path.join(outputDir, `audio_${String(slide.id).padStart(2, '0')}.mp3`);

      onProgress({
        index: i + 1,
        total: slides.length,
        slideId: slide.id,
        status: `Sintez qilinmoqda (Dual-Voice: Sof Ruscha + Sof O'zbekcha)...`
      });

      await this.synthesizeToFile(slide.narration, audioPath);

      results.push({
        slideId: slide.id,
        audioPath: audioPath
      });
    }

    return results;
  }
}

module.exports = { RussianAudioGenerator };
