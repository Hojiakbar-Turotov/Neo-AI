// main/polyglot/polyglot-audio-generator.js
// 75 ta jahon tillari uchun Dual-Voice (Mahalliy til + O'zbek tili izohi) audio generatori

const dns = require('dns');
if (dns.setDefaultResultOrder) {
  try { dns.setDefaultResultOrder('ipv4first'); } catch (e) {}
}

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');
function getFFmpegPath() {
  const localExe = path.join(__dirname, '..', 'ffmpeg.exe');
  if (fs.existsSync(localExe)) return localExe;
  const currentExe = path.join(__dirname, 'ffmpeg.exe');
  if (fs.existsSync(currentExe)) return currentExe;
  const cwdExe = path.join(process.cwd(), 'ffmpeg.exe');
  if (fs.existsSync(cwdExe)) return cwdExe;
  try {
    const s = require('ffmpeg-static');
    if (s && fs.existsSync(s)) return s;
  } catch (e) {}
  return 'ffmpeg';
}
const ffmpegPath = getFFmpegPath();
const { spawn } = require('child_process');
const { LANGUAGES_77, NARRATOR_VOICE } = require('./languages_catalog');

class PolyglotAudioGenerator {
  constructor() {
    this.narratorVoice = NARRATOR_VOICE; // 'uz-UZ-MadinaNeural'
    this.clients = new Map(); // voice -> MsEdgeTTS instance
    this.synthesisLock = Promise.resolve(); // 80% yuklama bilan so'rovlarni navbatga tizish (Serial queue)
    this.lastRequestTimestamp = 0;
    this.minRequestSpacingMs = 1200; // Edge TTS 80% xavfsiz so'rovlar oralig'i (1.2 soniya)
  }

  async _throttlePacing() {
    const now = Date.now();
    const elapsed = now - this.lastRequestTimestamp;
    if (elapsed < this.minRequestSpacingMs) {
      const waitMs = this.minRequestSpacingMs - elapsed;
      await new Promise(r => setTimeout(r, waitMs));
    }
    this.lastRequestTimestamp = Date.now();
  }

  async getClient(voice) {
    if (this.clients.has(voice)) {
      const existing = this.clients.get(voice);
      if (existing && existing._ws && existing._ws.readyState === 1) { // 1 = OPEN
        return existing;
      }
      try { existing.close(); } catch (e) {}
      this.clients.delete(voice);
    }
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    this.clients.set(voice, tts);
    return tts;
  }

  closeClient(voice) {
    if (voice && this.clients.has(voice)) {
      try { this.clients.get(voice).close(); } catch (e) {}
      this.clients.delete(voice);
    }
  }

  closeAllClients() {
    for (const [voice, client] of this.clients.entries()) {
      try { client.close(); } catch (e) {}
    }
    this.clients.clear();
  }

  async generateSilence(durationSec, outPath) {
    return new Promise((resolve, reject) => {
      const args = [
        '-y',
        '-f', 'lavfi',
        '-i', 'anullsrc=r=24000:cl=mono',
        '-t', String(durationSec),
        '-c:a', 'libmp3lame',
        '-b:a', '48k',
        outPath
      ];
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      proc.on('close', (code) => {
        if (code === 0 && fs.existsSync(outPath) && fs.statSync(outPath).size > 0) resolve(outPath);
        else reject(new Error(`Silence gen failed with code ${code}`));
      });
      proc.on('error', reject);
    });
  }

  static transliterateArmenian(str) {
    const map = {
      'Ա':'A','ա':'a','Բ':'B','բ':'b','Գ':'G','գ':'g','Դ':'D','դ':'d','Ե':'E','ե':'e',
      'Զ':'Z','զ':'z','Է':'E','է':'e','Ը':'Y','ը':'y','Թ':'T','թ':'t','Ժ':'Zh','ժ':'zh',
      'Ի':'I','ի':'i','Լ':'L','լ':'l','Խ':'Kh','խ':'kh','Ծ':'Ts','ծ':'ts','Կ':'K','կ':'k',
      'Հ':'H','հ':'h','Ձ':'Dz','ձ':'dz','Ղ':'Gh','ղ':'gh','Ճ':'Ch','ճ':'ch','Մ':'M','մ':'m',
      'Յ':'Y','յ':'y','Ն':'N','ն':'n','Շ':'Sh','շ':'sh','Ո':'O','ո':'o','Չ':'Ch','չ':'ch',
      'Պ':'P','պ':'p','Ջ':'J','ջ':'j','Ռ':'R','ռ':'r','Ս':'S','ս':'s','Վ':'V','վ':'v',
      'Տ':'T','տ':'t','Ր':'R','ր':'r','Ց':'Ts','ց':'ts','Ւ':'U','ւ':'u','Փ':'P','փ':'p',
      'Ք':'K','ք':'k','և':'ev','Օ':'O','օ':'o','Ֆ':'F','ֆ':'f'
    };
    return str.split('').map(c => map[c] || c).join('');
  }

  static resolveVoicePair(langMeta = {}) {
    const id = String((langMeta && (langMeta.id || langMeta.course)) || '').toLowerCase().trim();
    const canonical = LANGUAGES_77.find(l => l.id === id);
    let multiMeta = null;
    try {
      const { parseMultiAudienceCourse } = require('./multi_audience_catalog');
      const parsed = parseMultiAudienceCourse(id);
      if (parsed && parsed.isMultiAudience) multiMeta = parsed;
    } catch (e) {}
    const primary = (multiMeta && multiMeta.targetVoice) || (canonical && canonical.voice) || (langMeta && langMeta.voice) || NARRATOR_VOICE;
    const fallback = (multiMeta && multiMeta.targetFallbackVoice) || (canonical && canonical.fallbackVoice) || (langMeta && langMeta.fallbackVoice) || null;
    const narratorVoice = (multiMeta && multiMeta.narratorVoice) || (langMeta && langMeta.narratorVoice) || NARRATOR_VOICE;
    const narratorFallbackVoice = (multiMeta && multiMeta.narratorFallbackVoice) || (langMeta && langMeta.narratorFallbackVoice) || 'uz-UZ-SardorNeural';
    return { langId: id, primary, fallback, narratorVoice, narratorFallbackVoice };
  }

  static normalizeTargetTextForVoice(text, langId, voiceName) {
    if (!text) return '';
    let s = String(text);
    const v = String(voiceName || '').toLowerCase();
    // Arman alifbosi uchun fonetik lotin transliteratsiyasi
    if (/[\u0530-\u058F]/u.test(s)) {
      s = PolyglotAudioGenerator.transliterateArmenian(s);
    }
    if (langId === 'tajik' || (v.startsWith('ru-ru') && /[қғҳҷӯӣ]/i.test(s))) {
      s = s
        .replace(/Қ/g, 'К').replace(/қ/g, 'к')
        .replace(/Ғ/g, 'Г').replace(/ғ/g, 'г')
        .replace(/Ҳ/g, 'Х').replace(/ҳ/g, 'х')
        .replace(/Ҷ/g, 'Дж').replace(/ҷ/g, 'дж')
        .replace(/Ӯ/g, 'У').replace(/ӯ/g, 'у')
        .replace(/Ӣ/g, 'И').replace(/ӣ/g, 'и');
    } else if (langId === 'turkmen' || (v.startsWith('tr-tr') && /[äňýž]/i.test(s))) {
      s = s
        .replace(/Ä/g, 'E').replace(/ä/g, 'e')
        .replace(/Ň/g, 'Ng').replace(/ň/g, 'ng')
        .replace(/Ý/g, 'Y').replace(/ý/g, 'y')
        .replace(/Ž/g, 'J').replace(/ž/g, 'j');
    } else if (langId === 'karakalpak' || (v.startsWith('uz-uz') && /[áǵńóúı]/i.test(s))) {
      s = s
        .replace(/Á/g, 'A').replace(/á/g, 'a')
        .replace(/Ǵ/g, "G'").replace(/ǵ/g, "g'")
        .replace(/Ń/g, 'Ng').replace(/ń/g, 'ng')
        .replace(/Ó/g, "O'").replace(/ó/g, "o'")
        .replace(/Ú/g, 'U').replace(/ú/g, 'u')
        .replace(/I/g, 'I').replace(/ı/g, 'i');
    } else if (langId === 'tatar' || langId === 'bashkir') {
      s = s
        .replace(/Җ/g, 'Ж').replace(/җ/g, 'ж')
        .replace(/Ң/g, 'Ң').replace(/ң/g, 'ң')
        .replace(/Һ/g, 'Х').replace(/һ/g, 'х')
        .replace(/Ҫ/g, 'С').replace(/ҫ/g, 'с')
        .replace(/Ҙ/g, 'З').replace(/ҙ/g, 'з')
        .replace(/Ҡ/g, 'Қ').replace(/ҡ/g, 'қ');
    } else if (langId === 'belarusian' && v.startsWith('uk-ua')) {
      s = s.replace(/Ў/g, 'В').replace(/ў/g, 'в').replace(/Ё/g, 'Йо').replace(/ё/g, 'йо');
    }
    return s;
  }

  static cleanText(text, segmentLang = 'uz', targetLangId = null, voiceName = null) {
    if (!text) return '';
    let res = String(text);
    // [phonetic ...] qo'shimcha qavslarni tozalash (lekin [TARGET:...] dan ajratilgandan keyin)
    res = res.replace(/\s*\[[^\]\n]{1,60}\]/g, '');

    if (segmentLang === 'target') {
      res = PolyglotAudioGenerator.normalizeTargetTextForVoice(res, targetLangId, voiceName);
      const ampRepl = targetLangId === 'english' ? ' and ' : ', ';
      return res
        .replace(/&/g, ampRepl)
        .replace(/</g, ' ')
        .replace(/>/g, ' ')
        .replace(/➔|->|-->/g, ', ')
        .replace(/\+/g, ', ')
        .replace(/[""«»„]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    }

    if (/[\u0530-\u058F]/u.test(res)) {
      res = PolyglotAudioGenerator.transliterateArmenian(res);
    }
    return res
      .replace(/&/g, ' va ')
      .replace(/</g, ' ')
      .replace(/>/g, ' ')
      .replace(/➔|->|-->/g, ', ')
      .replace(/\+/g, ' ')
      .replace(/ - /g, ' — ')
      .replace(/•/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // Matnni o'zbek, chet tili va [PAUSE: Ns] bo'laklariga ajratish
  static parseSegments(rawText, targetLangId = null, targetVoiceName = null) {
    if (!rawText) return [];
    const segments = [];
    const regex = /\[(TARGET|PAUSE|[A-Z]{2,6}):\s*([^\]]+)\]/gi;
    let lastIndex = 0;
    let match;

    const hasContent = (str) => /[\p{L}\p{N}]/u.test(str);

    while ((match = regex.exec(rawText)) !== null) {
      if (match.index > lastIndex) {
        const uzText = rawText.substring(lastIndex, match.index).trim();
        const cleaned = PolyglotAudioGenerator.cleanText(uzText, 'uz');
        if (hasContent(cleaned)) {
          segments.push({ lang: 'uz', text: cleaned });
        }
      }

      const tagType = String(match[1] || '').toUpperCase();
      const tagBody = match[2].trim();
      if (tagType === 'PAUSE') {
        const parsedSec = parseFloat(tagBody.replace(/s$/i, ''));
        const dur = Number.isFinite(parsedSec) ? Math.max(0.2, Math.min(5.0, parsedSec)) : 2.0;
        segments.push({ lang: 'pause', durationSec: dur });
      } else {
        const cleanedTarget = PolyglotAudioGenerator.cleanText(tagBody, 'target', targetLangId, targetVoiceName);
        if (hasContent(cleanedTarget)) {
          segments.push({ lang: 'target', text: cleanedTarget });
        }
      }

      lastIndex = regex.lastIndex;
    }

    if (lastIndex < rawText.length) {
      const remaining = rawText.substring(lastIndex).trim();
      const cleanedRemaining = PolyglotAudioGenerator.cleanText(remaining, 'uz');
      if (hasContent(cleanedRemaining)) {
        segments.push({ lang: 'uz', text: cleanedRemaining });
      }
    }

    if (segments.length === 0 && hasContent(rawText)) {
      segments.push({ lang: 'uz', text: PolyglotAudioGenerator.cleanText(rawText, 'uz') });
    }

    // O'zbekcha va chet tili qismlari tutashib qolmasligi uchun orasiga 0.28s tabiiy nafas pauzasi qo'shish
    const spaced = [];
    for (let i = 0; i < segments.length; i++) {
      const cur = segments[i];
      const prev = spaced[spaced.length - 1];
      if (prev && prev.lang !== 'pause' && cur.lang !== 'pause' && prev.lang !== cur.lang) {
        spaced.push({ lang: 'pause', durationSec: 0.28 });
      }
      spaced.push(cur);
    }
    return spaced;
  }

  async synthesizeClip(text, voice, outputPath, retries = 3, options = {}) {
    // 80% yuklama kalibrovkasi: har bir so'rovni navbatda bittadan va 1.2s oraliq bilan yuborish
    const executeSerialized = () => this._synthesizeClipInternal(text, voice, outputPath, retries, options);
    this.synthesisLock = this.synthesisLock.then(executeSerialized, executeSerialized);
    return this.synthesisLock;
  }

  async _synthesizeClipInternal(text, voice, outputPath, retries = 3, options = {}) {
    const rate = options.rate || '-2%';
    const fallbackVoice = options.fallbackVoice || null;
    const isTarget = !!options.isTarget;
    let currentVoice = voice;
    let triedFallback = false;

    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await this._throttlePacing();
        return await Promise.race([
          this._doSynthesize(text, currentVoice, outputPath, rate),
          new Promise((_, reject) => setTimeout(() => reject(new Error(`Global TTS timeout 25s (${currentVoice})`)), 25000))
        ]);
      } catch (err) {
        this.closeClient(currentVoice);
        const is429 = err && err.message && (err.message.includes('429') || err.message.includes('Unexpected server response'));

        if (attempt === retries) {
          if (!triedFallback && fallbackVoice && fallbackVoice !== currentVoice) {
            triedFallback = true;
            console.warn(`[TTS Fallback] ${currentVoice} xato berdi (${err.message}). Zaxira ona tili ovozi (${fallbackVoice}) bilan urinilmoqda...`);
            currentVoice = fallbackVoice;
            for (let fbTry = 1; fbTry <= 2; fbTry++) {
              try {
                await this._throttlePacing();
                return await Promise.race([
                  this._doSynthesize(text, currentVoice, outputPath, rate),
                  new Promise((_, reject) => setTimeout(() => reject(new Error(`Fallback TTS timeout 25s (${currentVoice})`)), 25000))
                ]);
              } catch (fbErr) {
                this.closeClient(currentVoice);
                if (fbTry === 2) throw new Error(`Primary (${voice}) va Fallback (${fallbackVoice}) ovozlari ishlamadi: ${fbErr.message}`);
                await new Promise(r => setTimeout(r, 2500));
              }
            }
          }
          // Chet tili segmentini hech qachon jimjitlikka yoki o'zbek Madina ovoziga yashirincha o'tkazmaymiz
          if (isTarget) {
            throw new Error(`Chet tili talaffuzi (${voice}) sintezi muvaffaqiyatsiz: ${err.message}`);
          }
          throw err;
        }

        const waitTime = is429 ? (15000 * attempt) : (2500 * attempt);
        console.log(`[TTS 80% Pacing] Urinish ${attempt}/${retries} muvaffaqiyatsiz (${err.message}). Xavfsiz oraliq: ${waitTime / 1000}s...`);
        await new Promise(r => setTimeout(r, waitTime));
      }
    }
  }

  async _doSynthesize(text, voice, outputPath, rate = '-2%') {
    const tts = await this.getClient(voice);

    return new Promise((resolve, reject) => {
      let isDone = false;
      const timer = setTimeout(() => {
        if (isDone) return;
        isDone = true;
        this.closeClient(voice);
        reject(new Error(`Edge TTS timeout (${voice})`));
      }, 20000);

      try {
        const { audioStream } = tts.toStream(text, {
          rate: rate || '-2%',
          pitch: '+0Hz'
        });

        const writeStream = fs.createWriteStream(outputPath);
        audioStream.pipe(writeStream);

        writeStream.on('finish', () => {
          if (isDone) return;
          isDone = true;
          clearTimeout(timer);
          try {
            const stats = fs.statSync(outputPath);
            if (stats.size > 0) resolve(outputPath);
            else reject(new Error('0-byte audio file generated'));
          } catch (e) {
            reject(e);
          }
        });

        const handleError = (err) => {
          if (isDone) return;
          isDone = true;
          clearTimeout(timer);
          this.closeClient(voice);
          reject(err);
        };

        writeStream.on('error', handleError);
        audioStream.on('error', handleError);
      } catch (err) {
        if (isDone) return;
        isDone = true;
        clearTimeout(timer);
        this.closeClient(voice);
        reject(err);
      }
    });
  }

  async concatenateClips(clipPaths, finalOutputPath) {
    if (clipPaths.length === 0) throw new Error("No clips to concatenate");
    if (clipPaths.length === 1) {
      fs.copyFileSync(clipPaths[0], finalOutputPath);
      return finalOutputPath;
    }

    const listFilePath = path.join(path.dirname(finalOutputPath), `concat_list_${Date.now()}_${Math.random().toString(36).substr(2, 5)}.txt`);
    const listContent = clipPaths.map(p => `file '${p.replace(/\\/g, '/')}'`).join('\n');
    fs.writeFileSync(listFilePath, listContent, 'utf8');

    return new Promise((resolve, reject) => {
      const args = [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listFilePath,
        '-c', 'copy',
        finalOutputPath
      ];

      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      proc.on('close', (code) => {
        try { fs.unlinkSync(listFilePath); } catch (e) {}
        if (code === 0) resolve(finalOutputPath);
        else reject(new Error(`FFmpeg concat exited with code ${code}`));
      });
      proc.on('error', (err) => {
        try { fs.unlinkSync(listFilePath); } catch (e) {}
        reject(err);
      });
    });
  }

  async generateSlideAudio(rawNarration, langMeta, slideOutputPath, tempDir) {
    const { langId, primary, fallback, narratorVoice, narratorFallbackVoice } = PolyglotAudioGenerator.resolveVoicePair(langMeta);
    const segments = PolyglotAudioGenerator.parseSegments(rawNarration, langId, primary);
    if (segments.length === 0) return null;

    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const hostVoice = narratorVoice || this.narratorVoice;
    const hostFallback = narratorFallbackVoice || 'uz-UZ-SardorNeural';

    const clipPaths = [];
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const clipPath = path.join(tempDir, `clip_${Date.now()}_${i}.mp3`);

      if (seg.lang === 'pause') {
        await this.generateSilence(seg.durationSec || 0.3, clipPath);
        clipPaths.push(clipPath);
        continue;
      }

      const isTarget = seg.lang === 'target';
      const voice = isTarget ? (primary || hostVoice) : hostVoice;
      const rate = isTarget ? '-7%' : '-2%';
      const fallbackVoice = isTarget ? fallback : hostFallback;

      await this.synthesizeClip(seg.text, voice, clipPath, 3, {
        rate,
        fallbackVoice,
        isTarget
      });

      clipPaths.push(clipPath);
      await new Promise(r => setTimeout(r, 900));
    }

    await this.concatenateClips(clipPaths, slideOutputPath);

    clipPaths.forEach(cp => {
      try { fs.unlinkSync(cp); } catch (e) {}
    });

    return slideOutputPath;
  }
}

module.exports = { PolyglotAudioGenerator };
