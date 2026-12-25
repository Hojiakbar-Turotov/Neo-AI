import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const workspaceRoot = path.resolve(repoRoot, '..');
const pdfDir = path.join(workspaceRoot, 'Jahongir');
const outDir = path.join(repoRoot, 'www', 'jahongir');
const outPath = path.join(outDir, 'vocab-data.json');

const SCRATCH_PDFJS =
  'C:\\Users\\933057927\\.gemini\\antigravity\\brain\\c25ce578-5c02-4a86-9ca7-2024669eac89\\scratch\\pdf-tools\\node_modules\\pdfjs-dist\\legacy\\build\\pdf.mjs';

async function loadPdfjs() {
  const candidates = [];
  if (process.env.PDFJS_PATH) candidates.push(process.env.PDFJS_PATH);
  candidates.push('pdfjs-dist/legacy/build/pdf.mjs');
  candidates.push(SCRATCH_PDFJS);

  for (const c of candidates) {
    try {
      const target = path.isAbsolute(c) ? pathToFileURL(c).href : c;
      return await import(target);
    } catch {
      // try next candidate
    }
  }
  throw new Error('Could not load pdfjs-dist. Set PDFJS_PATH or install pdfjs-dist.');
}

const pdfjsLib = await loadPdfjs();

const UNIT_META = {
  'b1-u3':  { titleUz: "O'yin-kulgi va o'yinlar", themeId: 'fun-culture' },
  'b1-u6':  { titleUz: "O'rganish va faoliyat", themeId: 'education-work' },
  'b1-u9':  { titleUz: "Kelish va ketish (Sayohat)", themeId: 'travel-nature' },
  'b1-u12': { titleUz: "Do'stlar va munosabatlar", themeId: 'people-society' },
  'b1-u15': { titleUz: "Sotib olish va sotish", themeId: 'money-law' },
  'b1-u18': { titleUz: "Ixtirolar va kashfiyotlar", themeId: 'science-media' },
  'b1-u21': { titleUz: "Yuborish va qabul qilish", themeId: 'science-media' },
  'b1-u24': { titleUz: "Odamlar va kundalik hayot", themeId: 'people-society' },
  'b1-u27': { titleUz: "Ishlash va daromad", themeId: 'education-work' },
  'b1-u30': { titleUz: "Tana va turmush tarzi", themeId: 'health-lifestyle' },
  'b1-u33': { titleUz: "Yaratish va qurish", themeId: 'fun-culture' },
  'b1-u36': { titleUz: "Tabiat va koinot", themeId: 'travel-nature' },
  'b1-u39': { titleUz: "Kulish va yig'lash (Tuyg'ular)", themeId: 'people-society' },
  'b1-u42': { titleUz: "Muammolar va yechimlar", themeId: 'money-law' },

  'b2-u2':  { titleUz: "Sayohat va transport", themeId: 'travel-nature' },
  'b2-u4':  { titleUz: "Xobbi, sport va o'yinlar", themeId: 'fun-culture' },
  'b2-u6':  { titleUz: "Fan va texnologiya", themeId: 'science-media' },
  'b2-u8':  { titleUz: "Ommaviy axborot vositalari", themeId: 'science-media' },
  'b2-u10': { titleUz: "Odamlar va jamiyat", themeId: 'people-society' },
  'b2-u12': { titleUz: "Qonun va jinoyat", themeId: 'money-law' },
  'b2-u14': { titleUz: "Sog'liq va fitnes", themeId: 'health-lifestyle' },
  'b2-u16': { titleUz: "Oziq-ovqat va ichimliklar", themeId: 'health-lifestyle' },
  'b2-u18': { titleUz: "Ta'lim va o'rganish", themeId: 'education-work' },
  'b2-u20': { titleUz: "Ob-havo va atrof-muhit", themeId: 'travel-nature' },
  'b2-u22': { titleUz: "Pul va xarid qilish", themeId: 'money-law' },
  'b2-u24': { titleUz: "Ko'ngilochar va san'at", themeId: 'fun-culture' },
  'b2-u26': { titleUz: "Moda va dizayn", themeId: 'health-lifestyle' },
  'b2-u28': { titleUz: "Ish va biznes", themeId: 'education-work' }
};

const MODULES = [
  {
    id: 'topic',
    title: 'Topic Vocabulary',
    titleUz: 'Mavzuga oid asosiy lug\'at',
    icon: '📖',
    description: "Har bir bo'limning asosiy so'zlari va ma'no farqlari"
  },
  {
    id: 'phrasal',
    title: 'Phrasal Verbs',
    titleUz: "Ibora fe'llar (Phrasal verbs)",
    icon: '⚡',
    description: "Fe'l + predlog birikmalaridan tuzilgan ko'p ma'noli iboralar"
  },
  {
    id: 'phrases',
    title: 'Phrases & Collocations',
    titleUz: 'Predlogli iboralar va birikmalar',
    icon: '🔗',
    description: "Turgun iboralar, predlogli birikmalar va kollokatsiyalar"
  },
  {
    id: 'formation',
    title: 'Word Formation',
    titleUz: "So'z yasalishi",
    icon: '🧩',
    description: "So'z oilalari: ot, sifat, ravish, fe'l va inkor qo'shimchalari"
  },
  {
    id: 'patterns',
    title: 'Word Patterns',
    titleUz: "So'z qoliplari (Predloglar)",
    icon: '🎯',
    description: "So'zlardan keyin keladigan to'g'ri predlog va gerund/infinitiv qoliplari"
  }
];

const THEMES = [
  {
    id: 'travel-nature',
    title: 'Sayohat, Tabiat va Atrof-muhit',
    titleEn: 'Travel, Nature & Environment',
    icon: '🌍',
    description: "Sayohat, transport, tabiat, ob-havo va koinotga oid B1 va B2 so'z boyligi",
    unitIds: ['b1-u9', 'b1-u36', 'b2-u2', 'b2-u20']
  },
  {
    id: 'education-work',
    title: "Ta'lim, Ish va Biznes",
    titleEn: 'Education, Work & Business',
    icon: '🎓',
    description: "O'qish, imtihonlar, kasblar, ish yuritish va biznes mavzulari",
    unitIds: ['b1-u6', 'b1-u27', 'b2-u18', 'b2-u28']
  },
  {
    id: 'fun-culture',
    title: "O'yin-kulgi, Sport va San'at",
    titleEn: 'Sport, Entertainment & Creation',
    icon: '🎭',
    description: "O'yinlar, sport, ijod, qurilish va ko'ngilochar sohalar",
    unitIds: ['b1-u3', 'b1-u33', 'b2-u4', 'b2-u24']
  },
  {
    id: 'science-media',
    title: 'Fan, Texnologiya va Media',
    titleEn: 'Science, Tech & Media',
    icon: '🔬',
    description: "Ixtirolar, aloqa, ilm-fan, texnologiya va ommaviy axborot vositalari",
    unitIds: ['b1-u18', 'b1-u21', 'b2-u6', 'b2-u8']
  },
  {
    id: 'people-society',
    title: "Insonlar, Do'stlik va Jamiyat",
    titleEn: 'People, Emotions & Society',
    icon: '🤝',
    description: "Do'stlik, kundalik hayot, his-tuyg'ular va jamiyat munosabatlari",
    unitIds: ['b1-u12', 'b1-u24', 'b1-u39', 'b2-u10']
  },
  {
    id: 'health-lifestyle',
    title: "Sog'liq, Ovqat va Moda",
    titleEn: 'Health, Food & Fashion',
    icon: '🌿',
    description: "Sog'lom turmush tarzi, fitnes, oziq-ovqat va kiyinish madaniyati",
    unitIds: ['b1-u30', 'b2-u14', 'b2-u16', 'b2-u26']
  },
  {
    id: 'money-law',
    title: 'Pul, Savdo, Qonun va Muammolar',
    titleEn: 'Money, Law & Solutions',
    icon: '⚖️',
    description: "Xarid qilish, moliya, qonun, jinoyat va muammolarga yechim topish",
    unitIds: ['b1-u15', 'b1-u42', 'b2-u12', 'b2-u22']
  }
];

function cleanText(raw) {
  return String(raw || '')
    .replace(/\uF0FC/g, '')
    .replace(/\u00AD/g, '')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F]/g, ' ')
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function toTitleCase(str) {
  const minor = new Set(['and', 'the', 'of', 'in', 'on', 'for', 'to', 'a', 'an']);
  return cleanText(str)
    .toLowerCase()
    .split(/\s+/)
    .map((w, idx) => (idx > 0 && minor.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

function detectModuleId(lineText) {
  const t = cleanText(lineText).toLowerCase();
  if (t === 'topic vocabulary' || t === 'topic vocabulary in contrast') return 'topic';
  if (t === 'phrasal verbs') return 'phrasal';
  if (t === 'prepositional phrases' || t === 'phrases and collocations') return 'phrases';
  if (t === 'word formation') return 'formation';
  if (t === 'word patterns') return 'patterns';
  return null;
}

function detectPosSubheader(lineText, isBold) {
  if (!isBold) return null;
  const t = cleanText(lineText).toLowerCase();
  if (t === 'adjectives' || t === 'verbs' || t === 'nouns') return t;
  return null;
}

function stripLeadingDash(str) {
  return cleanText(str).replace(/^[\-–—:]+\s*/, '').trim();
}

function stripTrailingDash(str) {
  return cleanText(str).replace(/\s*[\-–—]+$/, '').trim();
}

function splitFallbackTermUz(fullLine) {
  const t = cleanText(fullLine);
  // First prefer spaced dash/en-dash/em-dash
  let m = t.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  if (m) return { term: stripTrailingDash(m[1]), uz: stripLeadingDash(m[2]) };
  // Next prefer tight dash before digit or paren (e.g. "Drop off -1)")
  m = t.match(/^(.+?)\s+[–—-](.+)$/);
  if (m) return { term: stripTrailingDash(m[1]), uz: stripLeadingDash(m[2]) };
  // Next prefer tight dash followed by space (e.g. "Clever- aqlli")
  m = t.match(/^(.+?)[–—-]\s+(.+)$/);
  if (m) return { term: stripTrailingDash(m[1]), uz: stripLeadingDash(m[2]) };
  return { term: t, uz: '' };
}

function parseEntryHeader(items, roles) {
  // Collect segments after removing bullet glyph
  const nonBullet = items.filter((it) => !it.str.includes('\uF0FC') && it.fontName !== roles.bullet);
  const fullText = cleanText(nonBullet.map((i) => i.str).join(''));

  let termParts = [];
  let uzParts = [];
  let seenRegular = false;

  for (const it of nonBullet) {
    if (it.fontName === roles.bold && !seenRegular) {
      termParts.push(it.str);
    } else if (it.fontName === roles.regular || it.fontName === roles.italic) {
      seenRegular = true;
      uzParts.push(it.str);
    } else if (seenRegular) {
      uzParts.push(it.str);
    } else {
      termParts.push(it.str);
    }
  }

  let term = cleanText(termParts.join(''));
  let uz = cleanText(uzParts.join(''));

  // Handle cases where dash was inside bold term or space was missing
  if (!uz) {
    const fb = splitFallbackTermUz(fullText);
    term = fb.term;
    uz = fb.uz;
  } else {
    // Sometimes bold includes trailing "-" like "Clever-"
    if (/[\-–—]$/.test(term)) {
      term = stripTrailingDash(term);
    }
    // Sometimes bold swallowed " - ... " (rare PDF glitch)
    if (/\s+[–—-]\s+/.test(term) && !/[a-zA-Z]/.test(uz)) {
      const fb = splitFallbackTermUz(fullText);
      term = fb.term;
      uz = fb.uz;
    }
    uz = stripLeadingDash(uz);
  }

  return { term: cleanText(term), uz: cleanText(uz) };
}

function splitExamples(rawLines, bookId) {
  if (!rawLines.length) return [];
  const merged = [];

  for (const line of rawLines) {
    const txt = cleanText(line);
    if (!txt) continue;

    if (bookId === 'b1') {
      // B1 examples usually have English – Uzbek translation
      const hasSep = /\s+[–—]\s+/.test(txt);
      if (merged.length === 0) {
        merged.push(txt);
      } else {
        const prev = merged[merged.length - 1];
        const prevHasSep = /\s+[–—]\s+/.test(prev);
        const prevEnds = /[.!?)"']$/.test(prev);
        if (hasSep && (!prevHasSep || prevEnds)) {
          // Wait: if previous had NO sep, this line might be the Uzbek tail continuing from the English sentence!
          if (!prevHasSep) {
            merged[merged.length - 1] = `${prev} ${txt}`;
          } else {
            merged.push(txt);
          }
        } else if (prevHasSep && prevEnds && /^[A-Z"']/.test(txt) && !/^[A-Z][a-z]+(?:ni|ga|da|dan|ning|lar)\b/.test(txt)) {
          // New English example that may wrap onto next line
          merged.push(txt);
        } else {
          merged[merged.length - 1] = `${prev} ${txt}`;
        }
      }
    } else {
      // B2 examples are English sentences (sometimes separated by ` | `)
      const parts = txt.split(/\s*\|\s*/).map((p) => cleanText(p)).filter(Boolean);
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i];
        if (merged.length === 0 || i > 0) {
          merged.push(p);
        } else {
          const prev = merged[merged.length - 1];
          const prevEnds = /[.!?)"']$/.test(prev);
          if (prevEnds && /^[A-Z"'(]/.test(p) && !/^(=)/.test(p)) {
            merged.push(p);
          } else {
            merged[merged.length - 1] = `${prev} ${p}`;
          }
        }
      }
    }
  }

  const examples = [];
  for (const m of merged) {
    if (bookId === 'b1') {
      // Split English – Uzbek example (allow missing space after en/em-dash like "–Jek")
      const sepMatch = m.match(/^(.+?)\s+[–—]\s*(.+)$/) || m.match(/^(.+?[?.!])\s+-\s+(.+)$/);
      if (sepMatch) {
        examples.push({ en: cleanText(sepMatch[1]), uz: cleanText(sepMatch[2]) });
      } else {
        examples.push({ en: cleanText(m) });
      }
    } else {
      // B2: skip pure gloss notes like "a brickworks/a steelworks - ..."
      if (/^([a-zA-Z /()'’\-]+)\s+-\s+/.test(m) && !/[.!?]$/.test(m)) {
        examples.push({ en: cleanText(m) });
      } else {
        examples.push({ en: cleanText(m) });
      }
    }
  }
  return examples;
}

function normalizeTermKey(term) {
  return cleanText(term)
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function mergeDuplicateEntries(items) {
  const map = new Map();
  const ordered = [];

  for (const item of items) {
    const key = `${item.unitId}::${item.moduleId}::${normalizeTermKey(item.term)}`;
    if (!map.has(key)) {
      const clone = { ...item, _uzList: [item.uz], examples: [...item.examples] };
      map.set(key, clone);
      ordered.push(clone);
    } else {
      const existing = map.get(key);
      if (!existing._uzList.some((u) => u.toLowerCase() === item.uz.toLowerCase())) {
        existing._uzList.push(item.uz);
      }
      if (!existing.pos && item.pos) existing.pos = item.pos;
      for (const ex of item.examples) {
        if (!existing.examples.some((e) => e.en.toLowerCase() === ex.en.toLowerCase())) {
          existing.examples.push(ex);
        }
      }
    }
  }

  return ordered.map((item) => {
    const uzCombined = item._uzList.length === 1
      ? item._uzList[0]
      : item._uzList.map((u, idx) => `${idx + 1}) ${u}`).join('; ');
    const { _uzList, ...rest } = item;
    return { ...rest, uz: uzCombined };
  });
}

async function parseBook({ bookId, filename, startPage, roles }) {
  const fullPath = path.join(pdfDir, filename);
  const data = new Uint8Array(fs.readFileSync(fullPath));
  const doc = await pdfjsLib.getDocument({ data, useSystemFonts: true, verbosity: 0 }).promise;

  const units = [];
  const rawItems = [];

  let currentUnit = null;
  let currentModuleId = null;
  let currentPos = null;
  let currentEntry = null;

  function flushEntry() {
    if (!currentEntry) return;
    const term = cleanText(currentEntry.term);
    const uz = cleanText(currentEntry.uzLines.join(' '));
    const examples = splitExamples(currentEntry.exampleLines, bookId);
    if (term && uz) {
      rawItems.push({
        bookId,
        unitId: currentEntry.unitId,
        moduleId: currentEntry.moduleId,
        ...(currentEntry.pos ? { pos: currentEntry.pos } : {}),
        term,
        uz,
        examples
      });
    } else {
      console.warn(`[WARN ${bookId} p${currentEntry.page}] Incomplete entry dropped:`, {
        unitId: currentEntry.unitId,
        moduleId: currentEntry.moduleId,
        term,
        uz
      });
    }
    currentEntry = null;
  }

  for (let p = startPage; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();

    const lines = [];
    for (const item of tc.items) {
      if (!('str' in item) || item.str === '') continue;
      const x = item.transform[4];
      const y = item.transform[5];
      let line = lines.find((l) => Math.abs(l.y - y) <= 2.5);
      if (!line) { line = { y, items: [] }; lines.push(line); }
      line.items.push({ x, str: item.str, fontName: item.fontName });
    }
    lines.sort((a, b) => b.y - a.y);

    for (const line of lines) {
      line.items.sort((a, b) => a.x - b.x);
      const rawJoined = line.items.map((i) => i.str).join('');
      const text = cleanText(rawJoined);

      // Skip empty lines, footers, headers, page numbers
      if (!text) continue;
      if (text.toLowerCase().includes('@destination_vocabulary')) continue;
      if (/^\d{1,3}$/.test(text)) continue;
      if (/^zoirjon$/i.test(text)) continue;

      const hasBullet = line.items.some((i) => i.str.includes('\uF0FC') || i.fontName === roles.bullet);
      const firstFont = line.items.find((i) => cleanText(i.str) !== '')?.fontName || '';
      const isUnitFont = firstFont === roles.unit;
      const isBoldStart = firstFont === roles.bold;
      const nonSpaceItems = line.items.filter((i) => i.str.trim().length > 0);
      const majorityItalic =
        nonSpaceItems.length > 0 &&
        nonSpaceItems.filter((i) => i.fontName === roles.italic).length >= nonSpaceItems.length * 0.6;
      const majorityRegular =
        nonSpaceItems.length > 0 &&
        nonSpaceItems.filter((i) => i.fontName === roles.regular).length >= nonSpaceItems.length * 0.6;

      // Unit heading
      const unitMatch = text.match(/^UNIT\s+(\d+)\.\s*(.+)$/i);
      if (unitMatch && (isUnitFont || isBoldStart)) {
        flushEntry();
        const num = parseInt(unitMatch[1], 10);
        const unitId = `${bookId}-u${num}`;
        const meta = UNIT_META[unitId];
        if (!meta) throw new Error(`Missing UNIT_META for ${unitId} (${text})`);
        currentUnit = {
          id: unitId,
          bookId,
          number: num,
          title: toTitleCase(unitMatch[2]),
          titleUz: meta.titleUz,
          themeId: meta.themeId,
          counts: { total: 0, topic: 0, phrasal: 0, phrases: 0, formation: 0, patterns: 0 }
        };
        units.push(currentUnit);
        currentModuleId = null;
        currentPos = null;
        continue;
      }

      if (!currentUnit) continue;

      // Module heading
      if (!hasBullet && (isBoldStart || isUnitFont)) {
        const modId = detectModuleId(text);
        if (modId) {
          flushEntry();
          currentModuleId = modId;
          currentPos = null;
          continue;
        }
        // POS subheader inside Word patterns (adjectives / verbs / nouns)
        if (currentModuleId === 'patterns') {
          const pos = detectPosSubheader(text, true);
          if (pos) {
            flushEntry();
            currentPos = pos;
            continue;
          }
        }
      }

      if (!currentModuleId) continue;

      // New bullet entry
      if (hasBullet) {
        flushEntry();
        const { term, uz } = parseEntryHeader(line.items, roles);
        currentEntry = {
          page: p,
          unitId: currentUnit.id,
          moduleId: currentModuleId,
          pos: currentPos,
          term,
          uzLines: uz ? [uz] : [],
          exampleLines: []
        };
        continue;
      }

      // Continuation lines
      if (currentEntry) {
        if (majorityItalic) {
          currentEntry.exampleLines.push(text);
        } else if (currentEntry.exampleLines.length === 0) {
          // Still in header / Uzbek definition wrap
          if (currentEntry.uzLines.length === 0 && isBoldStart && !line.items.some((i) => i.fontName === roles.regular)) {
            currentEntry.term = cleanText(`${currentEntry.term} ${text}`);
          } else if (currentEntry.uzLines.length === 0) {
            const { term: tPart, uz: uPart } = parseEntryHeader(line.items, roles);
            if (uPart) {
              currentEntry.term = cleanText(`${currentEntry.term} ${tPart}`);
              currentEntry.uzLines.push(uPart);
            } else {
              currentEntry.uzLines.push(stripLeadingDash(text));
            }
          } else {
            currentEntry.uzLines.push(text);
          }
        } else {
          // Sometimes an example line loses italic styling (e.g. B2 p141 "a brickworks/a steelworks - ...")
          currentEntry.exampleLines.push(text);
        }
      }
    }
  }

  flushEntry();

  const mergedItems = mergeDuplicateEntries(rawItems);
  return { units, items: mergedItems, rawCount: rawItems.length };
}

function validateAndComputeCounts(allUnits, allItems) {
  const unitMap = new Map(allUnits.map((u) => [u.id, u]));
  for (const u of allUnits) {
    u.counts = { total: 0, topic: 0, phrasal: 0, phrases: 0, formation: 0, patterns: 0 };
  }

  const moduleTotals = { topic: 0, phrasal: 0, phrases: 0, formation: 0, patterns: 0 };
  let badCount = 0;

  for (const item of allItems) {
    const u = unitMap.get(item.unitId);
    if (!u) throw new Error(`Unknown unitId: ${item.unitId}`);
    u.counts[item.moduleId] = (u.counts[item.moduleId] || 0) + 1;
    u.counts.total++;
    moduleTotals[item.moduleId] = (moduleTotals[item.moduleId] || 0) + 1;

    if (!item.term || !item.uz || item.term.includes('\uFFFD') || item.uz.includes('\uFFFD') || item.term.includes('\uF0FC') || item.uz.includes('\uF0FC')) {
      console.error('BAD ITEM:', item);
      badCount++;
    }
    if (item.term.length > 80) {
      console.warn('LONG TERM CHECK:', item.id, item.unitId, item.term, '->', item.uz.slice(0, 60));
    }
  }

  if (badCount > 0) throw new Error(`Validation failed: ${badCount} bad items.`);

  const b1Units = allUnits.filter((u) => u.bookId === 'b1');
  const b2Units = allUnits.filter((u) => u.bookId === 'b2');
  if (b1Units.length !== 14) throw new Error(`Expected 14 B1 units, got ${b1Units.length}`);
  if (b2Units.length !== 14) throw new Error(`Expected 14 B2 units, got ${b2Units.length}`);

  for (const u of allUnits) {
    for (const mod of ['topic', 'phrasal', 'phrases', 'formation', 'patterns']) {
      if (u.counts[mod] <= 0) {
        throw new Error(`Unit ${u.id} (${u.title}) has 0 items in module '${mod}'`);
      }
    }
  }

  return moduleTotals;
}

const b1 = await parseBook({
  bookId: 'b1',
  filename: 'Destination B1 tarjimalari.pdf',
  startPage: 6,
  roles: { unit: 'g_d0_f1', bold: 'g_d0_f2', bullet: 'g_d0_f3', regular: 'g_d0_f4', italic: 'g_d0_f5' }
});

const b2 = await parseBook({
  bookId: 'b2',
  filename: 'Destination B2 tarjimalari.pdf',
  startPage: 6,
  roles: { unit: 'g_d1_f1', bold: 'g_d1_f2', bullet: 'g_d1_f3', regular: 'g_d1_f4', italic: 'g_d1_f5' }
});

const allUnits = [...b1.units, ...b2.units];
let nextId = 1;
const allItems = [...b1.items, ...b2.items].map((item) => ({
  id: nextId++,
  ...item
}));

const moduleTotals = validateAndComputeCounts(allUnits, allItems);

const payload = {
  generatedAt: new Date().toISOString(),
  source: 'Destination B1 & B2 Tarjimalari (Zoir Akramov)',
  stats: {
    totalItems: allItems.length,
    b1Items: b1.items.length,
    b2Items: b2.items.length,
    b1RawEntries: b1.rawCount,
    b2RawEntries: b2.rawCount,
    totalUnits: allUnits.length,
    totalModules: MODULES.length,
    totalThemes: THEMES.length,
    moduleTotals,
    withExamples: allItems.filter((i) => i.examples.length > 0).length
  },
  books: [
    {
      id: 'b1',
      title: 'Destination B1',
      level: 'B1',
      subtitle: 'Pre-Intermediate & Intermediate',
      unitIds: b1.units.map((u) => u.id),
      totalItems: b1.items.length
    },
    {
      id: 'b2',
      title: 'Destination B2',
      level: 'B2',
      subtitle: 'Upper-Intermediate',
      unitIds: b2.units.map((u) => u.id),
      totalItems: b2.items.length
    }
  ],
  modules: MODULES,
  themes: THEMES,
  units: allUnits,
  items: allItems
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(payload), 'utf8');
const bytes = fs.statSync(outPath).size;

console.log(`\nWrote ${outPath} (${(bytes / 1024).toFixed(1)} KB)`);
console.log('Stats:', JSON.stringify(payload.stats, null, 2));

console.log('\nPer-unit breakdown:');
for (const u of allUnits) {
  console.log(
    `  ${u.id.padEnd(7)} ${u.title.padEnd(28)} total=${String(u.counts.total).padStart(3)} ` +
    `(T:${u.counts.topic} PV:${u.counts.phrasal} Ph:${u.counts.phrases} WF:${u.counts.formation} WP:${u.counts.patterns})`
  );
}

console.log('\nRandom samples (B1):');
for (let i = 0; i < 5; i++) {
  const it = b1.items[Math.floor((i + 0.5) * (b1.items.length / 5))];
  console.log(' ', it.unitId, it.moduleId, '|', it.term, '=>', it.uz, '| ex:', it.examples[0]?.en || '');
}
console.log('\nRandom samples (B2):');
for (let i = 0; i < 5; i++) {
  const it = b2.items[Math.floor((i + 0.5) * (b2.items.length / 5))];
  console.log(' ', it.unitId, it.moduleId, '|', it.term, '=>', it.uz, '| ex:', it.examples[0]?.en || '');
}
