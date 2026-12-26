'use strict';
// main/polyglot/multilingual_lesson_translator.js
// 75 ta jahon tili uchun 200 darslik uzviy o'quv dasturini maqsadli tilga + transkripsiyaga o'girish va keshlash moduli

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');
const { getProgressiveLessonSpec } = require('./progressive_syllabus_200');

// 75 ta til ID -> rasmiy ISO tarjima kodi
const LANGUAGE_ISO_MAP = {
  english: 'en',
  german: 'de',
  spanish: 'es',
  kazakh: 'kk',
  korean: 'ko',
  karakalpak: 'kk', // Kazakh -> Karakalpak rasmiy lotin konvertatsiyasi bilan
  arabic: 'ar',
  french: 'fr',
  chinese: 'zh-CN',
  hindi: 'hi',
  italian: 'it',
  persian: 'fa',
  vietnamese: 'vi',
  urdu: 'ur',
  azerbaijani: 'az',
  dari: 'fa',
  polish: 'pl',
  greek: 'el',
  japanese: 'ja',
  bosnian: 'bs',
  tajik: 'tg',
  kyrgyz: 'ky',
  turkmen: 'tk',
  portuguese: 'pt',
  dutch: 'nl',
  swedish: 'sv',
  norwegian: 'no',
  danish: 'da',
  finnish: 'fi',
  hungarian: 'hu',
  romanian: 'ro',
  ukrainian: 'uk',
  czech: 'cs',
  bulgarian: 'bg',
  serbian: 'sr',
  croatian: 'hr',
  slovak: 'sk',
  slovenian: 'sl',
  lithuanian: 'lt',
  latvian: 'lv',
  estonian: 'et',
  indonesian: 'id',
  malay: 'ms',
  thai: 'th',
  filipino: 'tl',
  burmese: 'my',
  khmer: 'km',
  mongolian: 'mn',
  irish: 'ga',
  icelandic: 'is',
  albanian: 'sq',
  georgian: 'ka',
  armenian: 'hy',
  swahili: 'sw',
  afrikaans: 'af',
  amharic: 'am',
  yoruba: 'yo',
  zulu: 'zu',
  hebrew: 'iw',
  tamil: 'ta',
  telugu: 'te',
  marathi: 'mr',
  gujarati: 'gu',
  nepali: 'ne',
  sinhala: 'si',
  catalan: 'ca',
  kurdish: 'ku',
  pashto: 'ps',
  bengali: 'bn',
  punjabi: 'pa',
  tatar: 'tt',
  bashkir: 'ba',
  uyghur: 'ug',
  macedonian: 'mk',
  belarusian: 'be',
  russian: 'ru',
  turkish: 'tr',
  uzbek: 'uz'
};

const BUNDLED_CURRICULA_DIR = path.join(__dirname, 'curricula');

function resolveWritableCurriculaDir() {
  if (process.env.VGC_RUNTIME_DIR) {
    return path.join(process.env.VGC_RUNTIME_DIR, 'curricula');
  }
  if (process.platform === 'win32') {
    // Agar joriy __dirname yozish uchun ochiq bo'lsa (Master server yoki foydalanuvchi papkasi), BUNDLED_CURRICULA_DIR ishlatamiz
    const norm = __dirname.toLowerCase();
    if (!norm.includes('program files')) {
      return BUNDLED_CURRICULA_DIR;
    }
    const progData = process.env.ProgramData || 'C:\\ProgramData';
    return path.join(progData, 'VideoGeneratorCluster', 'curricula');
  }
  return path.join(os.tmpdir(), 'VideoGeneratorCluster', 'curricula');
}

function cyrillicKazakhToKarakalpakLatin(str) {
  const map = {
    'А':'A','а':'a','Ә':'Á','ә':'á','Б':'B','б':'b','В':'V','в':'v','Г':'G','г':'g',
    'Ғ':'Ǵ','ғ':'ǵ','Д':'D','д':'d','Е':'E','е':'e','Ё':'Yo','ё':'yo','Ж':'J','ж':'j',
    'З':'Z','з':'z','И':'I','и':'i','Й':'Y','й':'y','К':'K','к':'k','Қ':'Q','қ':'q',
    'Л':'L','л':'l','М':'M','м':'m','Н':'N','н':'n','Ң':'Ń','ң':'ń','О':'O','о':'o',
    'Ө':'Ó','ө':'ó','П':'P','п':'p','Р':'R','р':'r','С':'S','с':'s','Т':'T','т':'t',
    'У':'W','у':'w','Ұ':'U','ұ':'u','Ү':'Ú','ү':'ú','Ф':'F','ф':'f','Х':'X','х':'x',
    'Һ':'H','һ':'h','Ц':'Ts','ц':'ts','Ч':'Ch','ч':'ch','Ш':'Sh','ш':'sh','Щ':'Sh','щ':'sh',
    'Ъ':'','ъ':'','Ы':'Í','ы':'í','І':'I','і':'i','Ь':'','ь':'','Э':'E','э':'e',
    'Ю':'Yu','ю':'yu','Я':'Ya','я':'ya'
  };
  return String(str || '').split('').map(ch => (map[ch] !== undefined ? map[ch] : ch)).join('');
}

// Lotin yozuvidagi tillar uchun o'zbek o'quvchisiga qulay fonetik o'qilish yo'riqnomasi
function buildLatinPhoneticGuide(targetText, langId) {
  let s = String(targetText || '').trim().toLowerCase();
  if (!s) return '';
  s = s.replace(/[¡¿?!.,;:"""''«»()[\]]/g, '').replace(/\s+/g, ' ').trim();

  if (langId === 'german') {
    s = s.replace(/sch/g, 'sh').replace(/tsch/g, 'ch').replace(/ei/g, 'ay').replace(/eu|äu/g, 'oy').replace(/ie/g, 'ii').replace(/ß/g, 'ss').replace(/ä/g, 'e').replace(/ö/g, 'o\'').replace(/ü/g, 'yu').replace(/\bv/g, 'f').replace(/\bw/g, 'v');
  } else if (langId === 'spanish') {
    s = s.replace(/ll/g, 'y').replace(/ñ/g, 'ny').replace(/que/g, 'ke').replace(/qui/g, 'ki').replace(/qu/g, 'k').replace(/ción/g, 'syon').replace(/j/g, 'x').replace(/\bh/g, '');
  } else if (langId === 'french') {
    s = s.replace(/eau/g, 'o').replace(/ou/g, 'u').replace(/oi/g, 'ua').replace(/ch/g, 'sh').replace(/gn/g, 'ny').replace(/ç/g, 's').replace(/[éèêë]/g, 'e').replace(/[àâ]/g, 'a');
  } else if (langId === 'italian') {
    s = s.replace(/gli/g, 'lyi').replace(/gn/g, 'ny').replace(/che/g, 'ke').replace(/chi/g, 'ki').replace(/sce/g, 'she').replace(/sci/g, 'shi').replace(/zione/g, 'tsione');
  } else if (langId === 'portuguese') {
    s = s.replace(/nh/g, 'ny').replace(/lh/g, 'ly').replace(/ão/g, 'aun').replace(/ões/g, 'oynsh').replace(/ch/g, 'sh').replace(/ç/g, 's').replace(/j/g, 'j');
  } else if (langId === 'dutch') {
    s = s.replace(/ij/g, 'ey').replace(/ui/g, 'oy').replace(/oe/g, 'u').replace(/sch/g, 'sx').replace(/ee/g, 'ey').replace(/oo/g, 'o\'');
  } else if (langId === 'swedish' || langId === 'norwegian' || langId === 'danish') {
    s = s.replace(/skj|sj|stj/g, 'sh').replace(/kj|tj/g, 'ch').replace(/å/g, 'o').replace(/[äæ]/g, 'e').replace(/[öø]/g, 'o\'');
  } else if (langId === 'czech' || langId === 'slovak' || langId === 'slovenian' || langId === 'croatian') {
    s = s.replace(/č/g, 'ch').replace(/š/g, 'sh').replace(/ž/g, 'j').replace(/ř/g, 'rj').replace(/ň/g, 'ny').replace(/č/g, 'ch');
  } else if (langId === 'hungarian') {
    s = s.replace(/sz/g, 's').replace(/s/g, 'sh').replace(/cs/g, 'ch').replace(/zs/g, 'j').replace(/gy/g, 'dy').replace(/ny/g, 'ny');
  } else if (langId === 'romanian') {
    s = s.replace(/che/g, 'ke').replace(/chi/g, 'ki').replace(/ce/g, 'che').replace(/ci/g, 'chi').replace(/[şș]/g, 'sh').replace(/[ţț]/g, 'ts').replace(/[ăâî]/g, 'a');
  } else if (langId === 'polish') {
    s = s.replace(/szcz/g, 'shch').replace(/sz/g, 'sh').replace(/cz/g, 'ch').replace(/rz|ż/g, 'j').replace(/ł/g, 'w').replace(/ą/g, 'on').replace(/ę/g, 'en');
  } else if (langId === 'azerbaijani' || langId === 'turkish' || langId === 'turkmen') {
    s = s.replace(/ç/g, 'ch').replace(/ş/g, 'sh').replace(/ğ/g, 'g\'').replace(/ı/g, 'i').replace(/ö/g, 'o\'').replace(/ü/g, 'u').replace(/ä/g, 'e').replace(/ý/g, 'y').replace(/ň/g, 'ng');
  }

  // Diakritik belgilarni soddalashtirish
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return s.slice(0, 95);
}

function resolveEffectiveLangId(langMeta) {
  if (!langMeta) return 'english';
  if (langMeta.targetLangId) {
    return String(langMeta.targetLangId).toLowerCase().trim();
  }
  const rawId = String(langMeta.id || langMeta.course || '').toLowerCase().trim();
  if (!rawId) return 'english';
  const multiMatch = rawId.match(/^(?:ru|en|tr)_([a-z_]+)$/);
  if (multiMatch && LANGUAGE_ISO_MAP[multiMatch[1]]) {
    return multiMatch[1];
  }
  return rawId;
}

function cleanTranslitOutput(rawPron) {
  let s = String(rawPron || '').trim();
  // Collapse spaced multi-digit markers like "( 1 3)" -> "(13)" before stripping
  s = s.replace(/^([(\[（【\u200E\u200F]*)\s*(\d)\s+(\d)\s*([)\]）】.:：\-]+)/, '$1$2$3$4');
  s = s.replace(/^[(\[（【\u200E\u200F]*\s*[\d\s]{1,4}\s*[)\]）】.:：\-]+\s*/, '');
  s = s.replace(/^'+|'+$/g, '');
  s = s.replace(/\s+\./g, '.').replace(/\s+,/g, ',').replace(/\s+/g, ' ').trim();
  return s.slice(0, 95);
}

function cleanTargetOutput(rawTarget) {
  let s = String(rawTarget || '').trim();
  s = _stripLeadingMarker(s);
  return s.replace(/\s+/g, ' ').trim();
}

// So'rovlarni navbat bilan (380ms oraliqda) yuborish — 429 xatolikdan 100% himoya
let _translateQueue = Promise.resolve();
let _lastTranslateTs = 0;
const MIN_TRANSLATE_GAP_MS = 380;

async function _paceTranslate() {
  const elapsed = Date.now() - _lastTranslateTs;
  if (elapsed < MIN_TRANSLATE_GAP_MS) {
    await new Promise(r => setTimeout(r, MIN_TRANSLATE_GAP_MS - elapsed));
  }
  _lastTranslateTs = Date.now();
}

function _httpsRequest(hostname, reqPath, method, headers, bodyStr) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname,
      path: reqPath,
      method,
      timeout: 15000,
      headers
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data);
        } else {
          reject(new Error(`Translate HTTP ${res.statusCode} from ${hostname}`));
        }
      });
    });
    req.on('timeout', () => { req.destroy(new Error(`Translate timeout (${hostname})`)); });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function _normalizeDigits(str) {
  return String(str || '').replace(/[\u0660-\u0669\u06F0-\u06F9\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0BE6-\u0BEF\u0C66-\u0C6F\u0DE6-\u0DEF\u0E50-\u0E59\u1040-\u1049\u17E0-\u17E9\uFF10-\uFF19]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660); // Arabic-Indic
    if (code >= 0x06F0 && code <= 0x06F9) return String(code - 0x06F0); // Extended Arabic-Indic
    if (code >= 0x0966 && code <= 0x096F) return String(code - 0x0966); // Devanagari
    if (code >= 0x09E6 && code <= 0x09EF) return String(code - 0x09E6); // Bengali
    if (code >= 0x0A66 && code <= 0x0A6F) return String(code - 0x0A66); // Gurmukhi
    if (code >= 0x0AE6 && code <= 0x0AEF) return String(code - 0x0AE6); // Gujarati
    if (code >= 0x0BE6 && code <= 0x0BEF) return String(code - 0x0BE6); // Tamil
    if (code >= 0x0C66 && code <= 0x0C6F) return String(code - 0x0C66); // Telugu
    if (code >= 0x0DE6 && code <= 0x0DEF) return String(code - 0x0DE6); // Sinhala
    if (code >= 0x0E50 && code <= 0x0E59) return String(code - 0x0E50); // Thai
    if (code >= 0x1040 && code <= 0x1049) return String(code - 0x1040); // Myanmar
    if (code >= 0x17E0 && code <= 0x17E9) return String(code - 0x17E0); // Khmer
    if (code >= 0xFF10 && code <= 0xFF19) return String(code - 0xFF10); // Fullwidth
    return ch;
  });
}

function _collapseSpacedMarkerDigits(str) {
  let s = String(str || '').trim();
  // Fixes Burmese / Asian transliteration markers like "( 1 0)" or "( 1 3 )" -> "(10)" / "(13)"
  s = s.replace(/^([(\[（【\u200E\u200F]*)\s*(\d)\s+(\d)\s*([)\]）】.:：\-]+)/, '$1$2$3$4');
  return s;
}

function _stripLeadingMarker(str) {
  let s = _collapseSpacedMarkerDigits(_normalizeDigits(str));
  s = s.replace(/^[(\[（【\u200E\u200F]*\s*\d{1,2}\s*[)\]）】.:：\-]+\s*/, '').trim();
  return s;
}

function _parseNumberedBlock(rawBlock, expectedCount) {
  const map = new Map();
  if (!rawBlock) return map;
  let normalizedBlock = String(rawBlock);
  let lines = normalizedBlock.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  // Japanese (ja) sometimes returns all romaji on a single line like "(1) ... (2) ... (3) ..."
  if (lines.length < expectedCount && (normalizedBlock.match(/[(\[（【]\s*\d{1,2}\s*[)\]）】]/g) || []).length >= Math.max(3, expectedCount - 2)) {
    lines = normalizedBlock
      .split(/(?=[(\[（【]\s*\d{1,2}\s*[)\]）】])/)
      .map(l => l.trim())
      .filter(Boolean);
  }
  for (const line of lines) {
    const normLine = _collapseSpacedMarkerDigits(_normalizeDigits(line));
    const m = normLine.match(/^[(\[（【\u200E\u200F]*\s*(\d{1,2})\s*[)\]）】.:：\-]+\s*(.+)$/);
    if (m) {
      const idx = Number(m[1]) - 1;
      if (idx >= 0 && idx < expectedCount && !map.has(idx)) {
        map.set(idx, _stripLeadingMarker(m[2].trim()));
      }
    }
  }
  // Agar qatorlar soni aynan mos tushsa va raqam prefiksi qisman o'zgargan bo'lsa
  if (map.size < expectedCount && lines.length === expectedCount) {
    lines.forEach((line, idx) => {
      if (!map.has(idx)) {
        const cleaned = _stripLeadingMarker(line);
        if (cleaned) map.set(idx, cleaned);
      }
    });
  }
  return map;
}

async function _translate16BatchRaw(isoCode, englishLines) {
  const numberedInput = englishLines.map((t, i) => `(${i + 1}) ${t}`).join('\n');
  const formBody = `sl=en&tl=${encodeURIComponent(isoCode)}&q=${encodeURIComponent(numberedInput)}`;

  const endpoints = [
    {
      host: 'translate.google.com',
      path: '/translate_a/single?client=at&dt=t&dt=rm&dj=1',
      ua: 'GoogleTranslate/6.29.59279 (Linux; U; Android 11; Pixel 5)',
      mode: 'dj1'
    },
    {
      host: 'clients5.google.com',
      path: '/translate_a/t?client=dict-chrome-ex',
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
      mode: 'clients5'
    },
    {
      host: 'translate.googleapis.com',
      path: '/translate_a/single?client=gtx&dt=t&dt=rm&dj=1',
      ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
      mode: 'dj1'
    }
  ];

  let lastErr = null;
  for (const ep of endpoints) {
    try {
      await _paceTranslate();
      const raw = await _httpsRequest(
        ep.host,
        ep.path,
        'POST',
        {
          'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8',
          'User-Agent': ep.ua
        },
        formBody
      );
      const parsed = JSON.parse(raw);
      let transBlock = '';
      let pronBlock = '';

      if (ep.mode === 'dj1' && parsed && Array.isArray(parsed.sentences)) {
        transBlock = parsed.sentences.map(s => s.trans || '').join('');
        pronBlock = parsed.sentences.map(s => s.translit || '').filter(Boolean).join('\n');
      } else if (Array.isArray(parsed)) {
        transBlock = typeof parsed[0] === 'string'
          ? parsed[0]
          : (Array.isArray(parsed[0]) ? parsed[0].map(x => (Array.isArray(x) ? x[0] : x)).join('') : '');
      }

      const transMap = _parseNumberedBlock(transBlock, englishLines.length);
      const pronMap = _parseNumberedBlock(pronBlock, englishLines.length);

      if (transMap.size >= englishLines.length - 1) {
        return englishLines.map((orig, idx) => ({
          target: cleanTargetOutput(transMap.get(idx) || orig),
          pron: cleanTranslitOutput(pronMap.get(idx) || '')
        }));
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Tarjima xizmati javob bermadi (${isoCode})`);
}

function translate16BatchQueued(isoCode, englishLines) {
  const run = () => _translate16BatchRaw(isoCode, englishLines);
  _translateQueue = _translateQueue.then(run, run);
  return _translateQueue;
}

function getCachePaths(langId, lessonNumber) {
  const pad3 = String(lessonNumber).padStart(3, '0');
  const fileName = `lesson_${pad3}.json`;
  const bundledPath = path.join(BUNDLED_CURRICULA_DIR, langId, fileName);
  const writablePath = path.join(resolveWritableCurriculaDir(), langId, fileName);
  return { bundledPath, writablePath };
}

function readCachedLessonTranslation(langId, lessonNumber) {
  const { bundledPath, writablePath } = getCachePaths(langId, lessonNumber);
  for (const p of [writablePath, bundledPath]) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (parsed && Array.isArray(parsed.v1) && parsed.v1.length === 4 && Array.isArray(parsed.dl) && parsed.dl.length === 4) {
          return parsed;
        }
      }
    } catch (e) {}
  }
  return null;
}

function writeCachedLessonTranslation(langId, lessonNumber, payload) {
  const { bundledPath, writablePath } = getCachePaths(langId, lessonNumber);
  const targets = [writablePath];
  // Agar BUNDLED_CURRICULA_DIR yozishga ochiq bo'lsa, u yerga ham yozib qo'yamiz
  if (path.resolve(bundledPath) !== path.resolve(writablePath) && !__dirname.toLowerCase().includes('program files')) {
    targets.push(bundledPath);
  }
  for (const p of targets) {
    try {
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, JSON.stringify(payload, null, 2), 'utf8');
    } catch (e) {}
  }
}

function buildEnglishDirectPayload(spec) {
  const mapItem = (it) => ({
    target: it.enTarget,
    pron: it.enPron,
    uzbek: it.uzbek
  });
  return {
    langId: 'english',
    lessonNumber: spec.lessonNumber,
    cefr: spec.cefr,
    v1: spec.v1.map(mapItem),
    v2: spec.v2.map(mapItem),
    v3: spec.v3.map(mapItem),
    dl: spec.dl.map(mapItem)
  };
}

async function getTranslatedLessonItemsAsync(langMeta, lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const langId = resolveEffectiveLangId(langMeta);
  const spec = getProgressiveLessonSpec(safeNum);

  if (langId === 'english') {
    return buildEnglishDirectPayload(spec);
  }

  const cached = readCachedLessonTranslation(langId, safeNum);
  if (cached) {
    // Also sanitize any legacy marker residue when reading cache
    const cleanArr = (arr) => (arr || []).map(it => ({
      ...it,
      target: cleanTargetOutput(it.target),
      pron: cleanTranslitOutput(it.pron)
    }));
    const allCached = [...cleanArr(cached.v1), ...cleanArr(cached.v2), ...cleanArr(cached.v3), ...cleanArr(cached.dl)];
    const allOrig = [...spec.v1, ...spec.v2, ...spec.v3, ...spec.dl];
    let sameEn = 0;
    for (let i = 0; i < Math.min(allCached.length, allOrig.length); i++) {
      if (allCached[i].target.toLowerCase() === allOrig[i].enTarget.toLowerCase()) sameEn++;
    }
    if (sameEn <= Math.floor(allOrig.length / 2)) {
      return {
        ...cached,
        langId,
        v1: cleanArr(cached.v1),
        v2: cleanArr(cached.v2),
        v3: cleanArr(cached.v3),
        dl: cleanArr(cached.dl)
      };
    }
  }

  const isoCode = LANGUAGE_ISO_MAP[langId];
  if (!isoCode) {
    throw new Error(`Tarjima uchun ISO kodi topilmadi: "${langId}" (ingliz tiliga qulab tushish bloklandi!)`);
  }
  const all16 = [...spec.v1, ...spec.v2, ...spec.v3, ...spec.dl];
  const englishStrings = all16.map(x => x.enTarget);

  const translated16 = await translate16BatchQueued(isoCode, englishStrings);

  // Post-translation English-leak guard
  let exactEnglishMatches = 0;
  const finalized16 = all16.map((orig, idx) => {
    let target = (translated16[idx] && translated16[idx].target) ? cleanTargetOutput(translated16[idx].target) : orig.enTarget;
    let pron = (translated16[idx] && translated16[idx].pron) ? cleanTranslitOutput(translated16[idx].pron) : '';

    if (langId === 'karakalpak') {
      target = cyrillicKazakhToKarakalpakLatin(target);
      pron = buildLatinPhoneticGuide(target, langId);
    } else if (!pron) {
      pron = buildLatinPhoneticGuide(target, langId);
    }

    if (target.trim().toLowerCase() === orig.enTarget.trim().toLowerCase()) {
      exactEnglishMatches++;
    }

    return {
      target,
      pron,
      uzbek: orig.uzbek
    };
  });

  if (exactEnglishMatches > Math.floor(all16.length / 2)) {
    throw new Error(`Tarjima tekshiruvida xato: "${langId}" darsining ${exactEnglishMatches}/${all16.length} iborasi inglizcha qolib ketdi!`);
  }

  const payload = {
    langId,
    lessonNumber: safeNum,
    cefr: spec.cefr,
    generatedAt: new Date().toISOString(),
    v1: finalized16.slice(0, 4),
    v2: finalized16.slice(4, 8),
    v3: finalized16.slice(8, 12),
    dl: finalized16.slice(12, 16)
  };

  writeCachedLessonTranslation(langId, safeNum, payload);
  return payload;
}

function getTranslatedLessonItemsSync(langMeta, lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const langId = resolveEffectiveLangId(langMeta);
  const spec = getProgressiveLessonSpec(safeNum);

  if (langId === 'english') {
    return buildEnglishDirectPayload(spec);
  }
  const cached = readCachedLessonTranslation(langId, safeNum);
  if (cached) {
    const cleanArr = (arr) => (arr || []).map(it => ({
      ...it,
      target: cleanTargetOutput(it.target),
      pron: cleanTranslitOutput(it.pron)
    }));
    return {
      ...cached,
      langId,
      v1: cleanArr(cached.v1),
      v2: cleanArr(cached.v2),
      v3: cleanArr(cached.v3),
      dl: cleanArr(cached.dl)
    };
  }

  // Sinxron chaqirilganda kesh yo'q bo'lsa inglizcha iboralarni jim chiqarmasdan aniq belgilab qaytaramiz
  return buildEnglishDirectPayload(spec);
}

module.exports = {
  LANGUAGE_ISO_MAP,
  BUNDLED_CURRICULA_DIR,
  resolveEffectiveLangId,
  resolveWritableCurriculaDir,
  readCachedLessonTranslation,
  cleanTargetOutput,
  cleanTranslitOutput,
  getTranslatedLessonItemsAsync,
  getTranslatedLessonItemsSync
};
