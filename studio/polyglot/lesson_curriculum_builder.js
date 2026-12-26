'use strict';
// main/polyglot/lesson_curriculum_builder.js
// Studio Pro v3: 77 ta jahon tili uchun A1 -> C2 uzviy murakkablashib boruvchi, sub-segment animatsiyali darslar generatori

const {
  getEnrichedLessonDataset,
  getEnrichedLessonDatasetAsync,
  containsEnglishGrammarLeak
} = require('./authentic_multilingual_db');
const { resolveEffectiveLangId } = require('./multilingual_lesson_translator');
const { LANGUAGES_77, MULTI_AUDIENCE_COURSES } = require('./languages_catalog');
const { AUDIENCE_PROFILES, parseMultiAudienceCourse } = require('./multi_audience_catalog');
const geminiStudio = require('./gemini_studio_engine');

let russianCurriculum = [];
try {
  ({ russianCurriculum } = require('../russian/russian-curriculum-200'));
} catch (e) {
  try { ({ russianCurriculum } = require('./russian/russian-curriculum-200')); } catch (e2) {}
}

let buildYouTubeDonateBlock = null;
try {
  ({ buildYouTubeDonateBlock } = require('../donation_config'));
} catch (e) {
  try { ({ buildYouTubeDonateBlock } = require('./donation_config')); } catch (e2) {}
}

const STUDIO_PRO_VERSION = 3;
const DONATION_URL = 'https://taps.uz/hojiakbarturatov';

function resolveLangMeta(rawLangMeta) {
  if (typeof rawLangMeta === 'string') {
    const id = rawLangMeta.trim().toLowerCase();
    const multi = parseMultiAudienceCourse(id);
    if (multi && multi.isMultiAudience) return { ...multi.courseMeta };
    const found = (LANGUAGES_77 || []).find(l => l.id === id);
    if (found) return { ...found };
    return { id, name: id, flag: '🌍', native: id, nativeLang: 'uz' };
  }
  const obj = rawLangMeta && typeof rawLangMeta === 'object' ? rawLangMeta : {};
  const idGuess = (obj.id || obj.course || '').toLowerCase();
  const multi = idGuess ? parseMultiAudienceCourse(idGuess) : null;
  if (multi && multi.isMultiAudience) {
    return { ...multi.courseMeta, ...obj, id: multi.courseMeta.id, nativeLang: multi.nativeLang, targetLangId: multi.targetLangId, narratorVoice: multi.narratorVoice, narratorFallbackVoice: multi.narratorFallbackVoice };
  }
  const found = idGuess ? (LANGUAGES_77 || []).find(l => l.id === idGuess) : null;
  const merged = { ...(found || {}), ...obj };
  return {
    ...merged,
    id: merged.id || merged.course || 'english',
    name: (obj.name && obj.name !== 'Jahon tili') ? obj.name : (merged.name || merged.courseName || 'Ingliz tili'),
    flag: merged.flag || '🌍',
    native: merged.native || '',
    nativeLang: merged.nativeLang || 'uz'
  };
}

function formatMMSS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const DEFAULT_CHAPTER_LABELS = [
  'Kirish va Dars Maqsadi',
  'Fonetika va Talaffuz Qoidalari',
  '1-Qism: Tayanch So\'z va Iboralar',
  '2-Qism: Amaliy Leksika va Qo\'llanish',
  'Grammatika va Gap Tuzilishi',
  'Xatolardan Saqlanish',
  'Jonli Hayotiy Dialog',
  '3-Qism: Faol Nutq Qoliplari',
  'Jonli Gapirish Mashqi',
  'Madaniyat va Muomala Mezonlari',
  'Interaktiv Test va Mustahkamlash',
  'Xulosa va Uyga Vazifa'
];

function buildTimestampsBlock(totalDurationSec = 480, slideTimestamps = null, customLabels = null) {
  const labels = Array.isArray(customLabels) && customLabels.length > 0 ? customLabels : DEFAULT_CHAPTER_LABELS;

  if (Array.isArray(slideTimestamps) && slideTimestamps.length >= 3) {
    return slideTimestamps.map((st, idx) => {
      const t = st.time || formatMMSS(st.seconds || st.startSec || 0);
      const lbl = st.label || st.part || st.title || labels[idx] || `${idx + 1}-Qism`;
      return `${t} - ${lbl}`;
    }).join('\n');
  }

  const dur = Math.max(60, Math.floor(Number(totalDurationSec) || 480));
  const count = labels.length;
  let prevSec = -1;
  const lines = [];
  for (let i = 0; i < count; i++) {
    let sec = i === 0 ? 0 : Math.floor((dur * i) / count);
    const maxAllowed = Math.max(i * 5, dur - (count - i) * 6);
    if (i > 0 && sec > maxAllowed) sec = maxAllowed;
    if (sec <= prevSec) sec = prevSec + 5;
    if (sec >= dur - 3 && i > 0) sec = Math.max(prevSec + 1, dur - 4);
    prevSec = sec;
    lines.push(`${formatMMSS(sec)} - ${labels[i]}`);
  }
  return lines.join('\n');
}

function syncDescriptionTimestampsToDuration(description, actualDurationSec, slideTimestamps = null) {
  if (!description || !actualDurationSec || actualDurationSec < 30) return description;
  const lines = String(description).split('\n');
  const tsIndices = [];
  const extractedLabels = [];

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—]\s*(.+)$/);
    if (m) {
      tsIndices.push(i);
      extractedLabels.push(m[2].trim());
    }
  }

  if (tsIndices.length < 3) return description;

  if (Array.isArray(slideTimestamps) && slideTimestamps.length >= 3) {
    const startIdx = tsIndices[0];
    const endIdx = tsIndices[tsIndices.length - 1];
    // Agar slaydlar soni o'zgargan bo'lsa (masalan 10 -> 12/13/14), to'liq real slideTimestamps ni yozish
    if (slideTimestamps.length !== tsIndices.length) {
      const newBlock = slideTimestamps.map((st, k) => {
        const t = st.time || formatMMSS(st.seconds || st.startSec || 0);
        const lbl = st.label || st.part || st.title || extractedLabels[k] || `${k + 1}-Qism`;
        return `${t} - ${lbl}`;
      });
      return [
        ...lines.slice(0, startIdx),
        ...newBlock,
        ...lines.slice(endIdx + 1)
      ].join('\n');
    }
    tsIndices.forEach((lineIdx, k) => {
      const t = slideTimestamps[k].time || formatMMSS(slideTimestamps[k].seconds || slideTimestamps[k].startSec || 0);
      lines[lineIdx] = `${t} - ${extractedLabels[k]}`;
    });
    return lines.join('\n');
  }

  const rebuilt = buildTimestampsBlock(actualDurationSec, null, extractedLabels).split('\n');
  tsIndices.forEach((lineIdx, k) => {
    if (rebuilt[k]) lines[lineIdx] = rebuilt[k];
  });
  return lines.join('\n');
}

function buildExtraQuizObject(rawItem, qIdx, lessonNumber) {
  const letters = ['A', 'B', 'C'];
  const correctPos = (lessonNumber + qIdx) % 3;
  const distractors = (rawItem.distractors || ['...', '...']).filter(Boolean);
  const options = [];
  let dCursor = 0;
  for (let i = 0; i < 3; i++) {
    if (i === correctPos) {
      options.push({ letter: letters[i], text: rawItem.answerTarget, isCorrect: true });
    } else {
      options.push({ letter: letters[i], text: distractors[dCursor++] || 'Boshqa javob', isCorrect: false });
    }
  }
  return {
    question: rawItem.question,
    options,
    correctLetter: letters[correctPos],
    answerTarget: rawItem.answerTarget,
    answerUzbek: '',
    explain: rawItem.explain || `To'g'ri javob: "${rawItem.answerTarget}"`
  };
}

function buildVocabSubSegments(items, leadInText) {
  const segs = [];
  const ordNames = ['Birinchi ibora', 'Ikkinchi ifoda', 'Uchinchi birikma', "To'rtinchi ibora"];
  (items || []).forEach((it, idx) => {
    const prefix = idx === 0 && leadInText ? `${leadInText} ` : '';
    const rep = idx < 2 ? ` Birga qaytaramiz: [TARGET: ${it.target}].` : '';
    segs.push({
      activeIndex: idx,
      revealAnswer: true,
      narration: `${prefix}${ordNames[idx] || `${idx + 1}-ibora`}: [TARGET: ${it.target}] — o'zbek tilida "${it.uzbek}".${rep}`
    });
  });
  return segs;
}

function _composeLessonFromDataset(rawLangMeta, safeNum, dataset, enrichment = null, scenePaths = {}) {
  const langMeta = resolveLangMeta(rawLangMeta);
  const rusOfficial = langMeta.id === 'russian'
    ? (russianCurriculum || []).find(r => Number(r.lessonNumber) === Number(safeNum))
    : null;
  const lessonId = rusOfficial
    ? rusOfficial.id
    : `polyglot-${langMeta.id}-lesson-${String(safeNum).padStart(3, '0')}`;
  const renderedFile = rusOfficial
    ? rusOfficial.renderedFile
    : `lesson_${langMeta.id}_${String(safeNum).padStart(3, '0')}.mp4`;
  const thumbnailFile = rusOfficial
    ? rusOfficial.thumbnailFile
    : `thumbnail_${langMeta.id}_${String(safeNum).padStart(3, '0')}.png`;

  const bp = {
    ...(dataset.blueprint || {}),
    ...(rusOfficial && dataset.isAuthenticRussian ? {
      topic: rusOfficial.title || dataset.blueprint.topic,
      grammarTopic: rusOfficial.category || dataset.blueprint.grammarTopic,
      levelLabel: rusOfficial.level || dataset.blueprint.levelLabel
    } : {})
  };
  const p = dataset.profile;
  const effectiveLangId = resolveEffectiveLangId(langMeta);
  const studio = enrichment || geminiStudio.buildDeterministicStudioEnrichment(langMeta, safeNum, dataset);

  // If Gemini provided authentic languageGrammar and it passes non-English check, apply it to Slide 5
  const effectiveGrammarRule = { ...(p.grammarRule || {}) };
  if (studio && studio.languageGrammar && studio.languageGrammar.title && studio.languageGrammar.formula) {
    const g = studio.languageGrammar;
    const isSafe = effectiveLangId === 'english' || (
      !containsEnglishGrammarLeak(g.title) &&
      !containsEnglishGrammarLeak(g.formula) &&
      !containsEnglishGrammarLeak(g.tip)
    );
    if (isSafe) {
      effectiveGrammarRule.title = g.title;
      effectiveGrammarRule.formula = g.formula;
      if (g.tip) effectiveGrammarRule.tip = g.tip;
      bp.grammarTopic = g.title;
    }
  }
  const v1 = dataset.vocabPart1;
  const v2 = dataset.vocabPart2;
  const v3 = dataset.vocabPart3;
  const baseDl = dataset.dialogueLines || [];
  const baseQq = dataset.quizQuestions || [];

  // CEFR murakkablashuv parametrlar:
  // A1 (1..35): 12 slayd, 4 dialog, 2 mashq, 3 test
  // A2-B1 (36..110): 13 slayd (+ reading), 6 dialog, 3 mashq, 4 test
  // B2-C2 (111..200): 14 slayd (+ reading + nuance), 6-8 dialog, 3 mashq, 5 test
  const dl = [
    ...baseDl,
    ...(safeNum >= 36 && Array.isArray(studio.extraDialogueLines) ? studio.extraDialogueLines : [])
  ].slice(0, safeNum >= 111 ? 8 : (safeNum >= 36 ? 6 : 4));

  const extraQuizObjs = (studio.extraQuizItems || []).map((it, idx) => buildExtraQuizObject(it, idx, safeNum));
  const qq = [
    ...baseQq,
    ...(safeNum >= 36 ? extraQuizObjs : [])
  ].slice(0, safeNum >= 111 ? 5 : (safeNum >= 36 ? 4 : 3));

  const level = bp.levelLabel;
  const stageTag = bp.cefr === 'A1' ? '0 dan (A1)' : bp.cefr;
  const title = `${langMeta.name} ${stageTag} | ${safeNum}-Dars: ${bp.topic}`;
  const subtitle = `${bp.focus} — O'zbek tilida tushuntirish va talaffuz mashqi (${langMeta.native})`;

  const pickVar = (arr, offset = 0) => arr[(Math.max(1, safeNum) - 1 + offset) % arr.length];

  const introOpenings = [
    `Assalomu alaykum qadrli til o'rganuvchilar! ${langMeta.name} Studio Pro dasturimizning ${safeNum}-darsiga xush kelibsiz.`,
    `Xush kelibsiz, aziz o'quvchilar! Bugun ${langMeta.name}dan ${bp.cefr} darajadagi ${safeNum}-mashg'ulotimizni boshlaymiz.`,
    `Salom do'stlar! ${langMeta.name} akademiyamizda siz bilan ${safeNum}-darsda uchrashib turganimizdan xursandmiz.`,
    `Hurmatli til ixlosmandlari, ${langMeta.name} bo'yicha ${safeNum}-darsimizga marhamat!`
  ];
  const introClosings = [
    `Har bir qismda faol kartalar ekranda yonib ko'rsatiladi — diktor ortidan ovoz chiqarib takrorlang!`,
    `Ekrandagi qadamma-qadam ko'rsatmalarga ergashib, har bir iborani baland ovozda qaytaring.`,
    `Diqqat bilan tinglang, xatolar tahlilini o'rganing va jonli mashqda javob bering. Boshladik!`
  ];
  const v1Transitions = [
    `Endi bugungi ${safeNum}-darsning birinchi guruh tayanch iboralarini o'rganamiz.`,
    `Darsning asosiy tayanch so'zlari bilan tanishamiz.`,
    `Birinchi lug'at blokimizga o'tamiz — har bir iborani diqqat bilan eshiting.`,
    `Keling, "${bp.topic}" mavzusining birinchi tayanch birikmalarini ko'rib chiqamiz.`
  ];
  const v2Transitions = [
    `Lug'at boyligimizni ikkinchi guruh amaliy birikmalar bilan kengaytiramiz.`,
    `Endi suhbatda eng faol ishlatiladigan ikkinchi guruh iboralarga o'tamiz.`,
    `Ikkinchi qismda "${bp.scenario}" vaziyatida qo'l keladigan zarur birliklarni o'rganamiz.`,
    `Navbat amaliy leksikaning ikkinchi qismiga.`
  ];
  const v3Transitions = [
    `Nutqimizni yanada boyituvchi faol qoliplarni ko'rib chiqamiz.`,
    `Endi fikringizni tabiiy va ravon ifodalashga xizmat qiluvchi qo'shimcha iboralarni o'rganamiz.`,
    `Kengaytirilgan nutq qoliplari bilan tanishamiz.`,
    `Uchinchi lug'at blokimizga navbat.`
  ];
  const outClosings = [
    `Shu bilan ${langMeta.name} kursimizning ${safeNum}-darsi yakunlandi. Bugun "${bp.topic}" mavzusini grammatika, xatolar tahlili, dialog va jonli mashqlar orqali mustahkamladik.`,
    `Tabriklaymiz, ${langMeta.name}dan ${safeNum}-darsni muvaffaqiyatli tugatdingiz! Bugungi "${bp.topic}" mavzusini amalda qo'llang.`,
    `Ajoyib natija! Siz ${langMeta.name}da ${bp.cefr} bosqichining navbatdagi muhim qadamini — "${bp.topic}" mavzusini egalladingiz.`
  ];

  const gramEx1 = v3[0] || v1[0];
  const gramEx2 = dl[0] || v2[0];
  const slides = [];

  // 1. KIRISH
  slides.push({
    layout: 'intro',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    sceneImagePath: scenePaths.intro || null,
    title: `${langMeta.flag} ${langMeta.name.toUpperCase()} • ${safeNum}-DARS (${bp.cefr})`,
    subtitle: `${bp.topic}`,
    narration: `${pickVar(introOpenings)} Bugungi mashg'ulotimiz ${bp.levelLabel} darajasiga mansub bo'lib, mavzumiz — "${bp.topic}". Ushbu darsda biz ${bp.focus.toLowerCase()} hamda "${bp.grammarTopic}" qoidasini amaliy misollar, xatolar tahlili va jonli nutq mashqlari orqali o'zlashtiramiz. ${pickVar(introClosings)}`,
    points: [
      { icon: '🎯', title: bp.topic, desc: bp.focus },
      { icon: '🧩', title: `Grammatika (${bp.cefr})`, desc: bp.grammarTopic },
      { icon: '🗣️', title: 'Amaliy Dialog va Mashq', desc: bp.scenario }
    ]
  });

  // 2. FONETIKA
  slides.push({
    layout: 'phonetics',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Talaffuz va Ohang (${bp.cefr})`,
    title: `${langMeta.name}da ${bp.cefr} Bosqich Talaffuz Mezonlari`,
    subtitle: `"${bp.topic}" mavzusidagi birikmalarni tabiiy ohangda aytish sirlari`,
    sounds: p.phonetics,
    narration: `Dastlab ${langMeta.name}dagi talaffuz va jumla ohangi mezonlariga e'tibor qaratamiz. Masalan, bugungi asosiy ibora: [TARGET: ${v1[0].target}] — bo'g'in urg'usi va tovush aniqligini saqlash juda muhim. Shuningdek, [TARGET: ${v2[0].target}] birikmasini ravon bog'lab aytishni mashq qilamiz.`
  });

  // 3. TAYANCH LUG'AT (1-QISM) — Sub-segment animatsiyali
  const v1Sub = buildVocabSubSegments(v1, pickVar(v1Transitions));
  slides.push({
    layout: 'vocab',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Tayanch Lug'at — 1-Qism (${bp.cefr})`,
    title: `"${bp.topic}" — Asosiy Tayanch Iboralar`,
    subtitle: `Har bir ibora ekranda navbat bilan ajratib ko'rsatiladi — ovoz chiqarib takrorlang`,
    items: v1,
    subSegments: v1Sub,
    narration: v1Sub.map(s => s.narration).join(' ')
  });

  // 4. AMALIY LEKSIKA (2-QISM) — Sub-segment animatsiyali
  const v2Sub = buildVocabSubSegments(v2, pickVar(v2Transitions));
  slides.push({
    layout: 'vocab',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Amaliy Qo'llanish — 2-Qism (${bp.cefr})`,
    title: `${bp.scenario} Uchun Faol Birikmalar`,
    subtitle: `Mavzuni kengaytirish va ravon gap tuzish uchun zarur birliklar`,
    items: v2,
    subSegments: v2Sub,
    narration: v2Sub.map(s => s.narration).join(' ')
  });

  // 5. GRAMMATIKA
  slides.push({
    layout: 'grammar',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Grammatik Qoida (${bp.cefr})`,
    title: effectiveGrammarRule.title,
    subtitle: effectiveGrammarRule.desc,
    formula: effectiveGrammarRule.formula,
    tip: effectiveGrammarRule.tip,
    examples: [
      { target: gramEx1.target, pron: gramEx1.pron, uzbek: gramEx1.uzbek },
      { target: gramEx2.target, pron: gramEx2.pron, uzbek: gramEx2.uzbek }
    ],
    narration: `Endi bugungi grammatik qoidani chuqur tahlil qilamiz: ${effectiveGrammarRule.title}. ${effectiveGrammarRule.desc} Ekrandagi tuzilmaga e'tibor bering: ${effectiveGrammarRule.formula}. Misollar: [TARGET: ${gramEx1.target}] ("${gramEx1.uzbek}") hamda [TARGET: ${gramEx2.target}] ("${gramEx2.uzbek}"). Muhim eslatma: ${effectiveGrammarRule.tip}`
  });

  // 6. KENG TARQALGAN XATOLAR VA TUZATISH — Sub-segment animatsiyali
  const mistakes = studio.commonMistakes || [];
  const mistakesSub = mistakes.map((m, idx) => ({
    activeIndex: idx,
    revealAnswer: true,
    narration: `${idx === 0 ? 'Endi o\'zbek tilida so\'zlashuvchilar ko\'p uchraydigan xatolarni oldini olamiz. Birinchi xato:' : 'Ikkinchi muhim tuzatish:'} ${m.wrong}. Buning o\'rniga to\'g\'ri shaklni ishlating: [TARGET: ${m.correct}]. Sababi: ${m.explainUz}`
  }));
  slides.push({
    layout: 'mistakes',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Xatolardan Saqlanish (${bp.cefr})`,
    title: `Ko'p Uchraydigan Xatolar va To'g'ri Variant`,
    subtitle: `"${bp.topic}" mavzusida noto'g'ri tarjima qoliplaridan qoching`,
    mistakes,
    subSegments: mistakesSub,
    narration: mistakesSub.map(s => s.narration).join(' ')
  });

  // 7. JONLI DIALOG (A1: 4 qator, A2-B1: 6 qator, B2-C2: 8 qatorgacha) — Sub-segment animatsiyali
  const dlSub = dl.map((line, idx) => ({
    activeIndex: idx,
    revealAnswer: true,
    narration: `${idx === 0 ? `Endi "${bp.scenario}" vaziyatidagi jonli dialogni navbatma-navbat tinglaymiz. Birinchi suhbatdosh gap boshlaydi:` : `Keyingi javob:`} [TARGET: ${line.target}] — "${line.uzbek}".`
  }));
  slides.push({
    layout: 'dialogue',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    sceneImagePath: scenePaths.dialogue || scenePaths.intro || null,
    badge: `Jonli Muloqot (${bp.cefr})`,
    title: `Amaliy Dialog: ${bp.scenario}`,
    subtitle: `${dl.length} qismdan iborat tabiiy hayotiy suhbat`,
    lines: dl,
    subSegments: dlSub,
    narration: dlSub.map(s => s.narration).join(' ')
  });

  // 8. FAOL IBORALAR (3-QISM) — Sub-segment animatsiyali
  const v3Sub = buildVocabSubSegments(v3, pickVar(v3Transitions));
  slides.push({
    layout: 'vocab',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Faol Nutq Qoliplari — 3-Qism (${bp.cefr})`,
    title: `Mavzuni Mustahkamlovchi Qo'shimcha Iboralar`,
    subtitle: `${bp.topic} bo'yicha nutqingizni tabiiy va boy qiluvchi qoliplar`,
    items: v3,
    subSegments: v3Sub,
    narration: v3Sub.map(s => s.narration).join(' ')
  });

  // 9. (A2 -> C2: 36-darsdan boshlab) TINGLAB VA O'QIB TUSHUNISH MATNI
  if (safeNum >= 36 && studio.readingPassage) {
    const rp = studio.readingPassage;
    const rpSents = rp.sentences || [];
    const rpSub = rpSents.map((sent, idx) => ({
      activeIndex: idx,
      revealAnswer: true,
      narration: `${idx === 0 ? `Navbat ${bp.cefr} darajadagi tinglab va o'qib tushunish matniga.` : ''} [TARGET: ${sent.target}] — "${sent.uzbek}". ${idx === rpSents.length - 1 ? (rp.takeawayUz || '') : ''}`
    }));
    slides.push({
      layout: 'reading',
      cefr: bp.cefr,
      visualThemeId: bp.visualThemeId,
      sceneImagePath: scenePaths.dialogue || scenePaths.intro || null,
      badge: `O'qib va Tinglab Tushunish (${bp.cefr})`,
      title: rp.title || `${bp.scenario} — Matn Tahlili`,
      subtitle: `${bp.cefr} bosqich bog'langan nutq amaliyoti`,
      sentences: rpSents,
      takeawayUz: rp.takeawayUz || '',
      subSegments: rpSub,
      narration: rpSub.map(s => s.narration).join(' ')
    });
  }

  // 10. (B2 -> C2: 111-darsdan boshlab) USLUBIY NOZIKLIK (Formal vs Everyday)
  if (safeNum >= 111 && Array.isArray(studio.nuanceComparison) && studio.nuanceComparison.length > 0) {
    const ncList = studio.nuanceComparison;
    const ncSub = ncList.map((nc, idx) => ({
      activeIndex: idx,
      revealAnswer: true,
      narration: `${idx === 0 ? `Yuqori ${bp.cefr} darajasida rasmiy va kundalik uslub farqini bilish shart.` : `Navbatdagi uslubiy taqqoslash:`} Kundalik nutqda: [TARGET: ${nc.everydayTarget}]. Rasmiy yoki akademik uslubda esa: [TARGET: ${nc.formalTarget}]. ${nc.diffUz}`
    }));
    slides.push({
      layout: 'nuance',
      cefr: bp.cefr,
      visualThemeId: bp.visualThemeId,
      badge: `Uslub va Register (${bp.cefr})`,
      title: `Rasmiy vs Kundalik Nutq Taqqoslanishi`,
      subtitle: `${bp.cefr} bosqichda vaziyatga mos so'z tanlash mahorati`,
      items: ncList,
      subSegments: ncSub,
      narration: ncSub.map(s => s.narration).join(' ')
    });
  }

  // 11. JONLI GAPIRISH MASHQI (Speaking Drill) — Pauzada javob berkitiladi, keyin ochiladi!
  const drills = studio.speakingDrills || [];
  const drillSub = [];
  drills.forEach((dr, idx) => {
    drillSub.push({
      activeIndex: idx,
      revealAnswer: false,
      narration: `${idx === 0 ? `Endi navbat sizga — jonli gapirish mashqi! Birinchi vazifa:` : `${idx + 1}-mashq:`} ${dr.promptUz}. Ovoz chiqarib aytib ko'ring! [PAUSE: 3.0]`
    });
    drillSub.push({
      activeIndex: idx,
      revealAnswer: true,
      narration: `To'g'ri javob: [TARGET: ${dr.answerTarget}]!`
    });
  });
  slides.push({
    layout: 'speaking_drill',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Jonli Gapirish Mashqi (${bp.cefr})`,
    title: `O'zbekchadan ${langMeta.name}ga Mustaqil Tarjima Mashqi`,
    subtitle: `Pauza vaqtida diktordan oldin ovoz chiqarib gapirib ko'ring`,
    drills,
    subSegments: drillSub,
    narration: drillSub.map(s => s.narration).join(' ')
  });

  // 12. MADANIY KONTEKST
  slides.push({
    layout: 'culture',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    sceneImagePath: scenePaths.intro || null,
    badge: `Madaniy va Uslubiy Kontekst`,
    title: p.culture.title,
    subtitle: `${langMeta.name}da muloqot madaniyati va amaliy tavsiyalar`,
    cultureIcon: p.culture.icon,
    cultureDesc: p.culture.desc,
    tips: p.culture.tips,
    narration: `Endi "${bp.scenario}" vaziyatiga oid muloqot madaniyatini ko'rib chiqamiz. ${p.culture.desc} Muhim maslahat: ${p.culture.tips[0] || ''}.`
  });

  // 13. MINI-TEST — Savol vaqtida javob yashirin, pauzadan keyin yashil rangda ochiladi!
  const quizSub = [];
  qq.forEach((q, idx) => {
    quizSub.push({
      activeIndex: idx,
      revealAnswer: false,
      narration: `${idx === 0 ? `Navbat ${safeNum}-dars bo'yicha bilim sinoviga!` : ''} ${idx + 1}-savol: ${q.question} [PAUSE: 2.5]`
    });
    quizSub.push({
      activeIndex: idx,
      revealAnswer: true,
      narration: `To'g'ri javob — ${q.correctLetter} varianti: [TARGET: ${q.answerTarget || v1[0].target}]!`
    });
  });
  slides.push({
    layout: 'quiz',
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Bilim Sinovi (${qq.length} ta Savol • ${bp.cefr})`,
    title: `"${bp.topic}" Mavzusi Bo'yicha Sinov`,
    subtitle: `Har bir savoldan keyin o'ylash uchun pauza beriladi, so'ng to'g'ri javob ochiladi`,
    questions: qq,
    subSegments: quizSub,
    narration: quizSub.map(s => s.narration).join(' ')
  });

  // 14. XULOSA VA UYGA VAZIFA (Oxirgi ~20 soniya: End-Screen safe zona + PDF konspekt + Donat QR)
  const pdfDeepLink = `https://t.me/alllessons_bot?start=pdf_${langMeta.id}_${safeNum}`;
  slides.push({
    layout: 'summary',
    course: langMeta.id,
    lessonNumber: safeNum,
    donationUrl: DONATION_URL,
    botPdfUrl: pdfDeepLink,
    cefr: bp.cefr,
    visualThemeId: bp.visualThemeId,
    badge: `Yakun: ${safeNum}-Dars Xulosasi (${bp.cefr})`,
    title: `${safeNum}-Dars Muvaffaqiyatli Yakunlandi!`,
    subtitle: safeNum < 200
      ? `Keyingi ${safeNum + 1}-darsda yanada yangi va murakkabroq bosqichga ko'tarilamiz`
      : `Tabriklaymiz! Kursning barcha 200 ta bosqichi (A1–C2) to'liq yakunlandi!`,
    achievements: [
      `"${bp.topic}" mavzusidagi 12 ta yangi ibora va xatolar tahlilini o'rgandingiz`,
      `${bp.grammarTopic} qoidasi va ${dl.length} qatorli dialogni mashq qildingiz`,
      `${drills.length} ta jonli gapirish mashqi va ${qq.length} ta testni yechdingiz`
    ],
    homeworkTitle: `Uyga Vazifa (${safeNum}-Dars • ${bp.cefr})`,
    homeworkDesc: `Bugungi yangi iboralarni daftaringizga yozing va izohlarda "${bp.topic}" mavzusida ${langMeta.name}da kamida bitta mustaqil gap yozib qoldiring!`,
    narration: `${pickVar(outClosings)} Ushbu darsning bepul PDF lug'ati va konspektini Telegramda all lessons bot orqali yuklab olishingiz mumkin — havola tavsifda va birinchi izohda. Agar darsimiz foydali bo'lgan bo'lsa, ekrandagi QR-kod yoki tavsifdagi havola orqali loyihani qo'llab-quvvatlang, videoga layk bosing va keyingi darsni tomosha qiling. Keyingi darsda uchrashguncha xayr!`
  });

  // Raqamlash
  slides.forEach((s, i) => { s.slideNumber = i + 1; });

  const chapterLabels = slides.map(s => s.title || `Slayd ${s.slideNumber}`);
  const estimatedDur = safeNum >= 111 ? 680 : (safeNum >= 36 ? 560 : 460);
  const timestampsText = buildTimestampsBlock(estimatedDur, null, chapterLabels);
  const cleanLangHashtag = langMeta.name.replace(/[^a-zA-Z0-9а-яА-ЯёЁ]/g, '');

  const nativeLang = langMeta.nativeLang || 'uz';
  const audProfile = (nativeLang !== 'uz') ? AUDIENCE_PROFILES[nativeLang] : null;
  const displayLangName = (audProfile && langMeta.shortName) ? langMeta.shortName : langMeta.name;

  const rawYtTitle = (rusOfficial && rusOfficial.youtubeTitle)
    ? rusOfficial.youtubeTitle
    : (audProfile
      ? audProfile.titleTpl(displayLangName, safeNum, bp.topic, bp.cefr)
      : `${langMeta.name} ${stageTag} | ${safeNum}-Dars: ${bp.topic}`);
  const youtubeTitle = rawYtTitle.length <= 100 ? rawYtTitle : `${displayLangName} (${bp.cefr}) | ${safeNum}: ${bp.topic}`.slice(0, 100);

  const donateAndPdfBlock = typeof buildYouTubeDonateBlock === 'function'
    ? buildYouTubeDonateBlock({ course: langMeta.id, lessonNumber: safeNum, nativeLang })
    : `📄 PDF: ${pdfDeepLink}\n❤️ Taps.uz: ${DONATION_URL}\n⭐ Telegram Stars: https://t.me/alllessons_bot?start=donate`;

  const youtubeDescription = audProfile
    ? audProfile.descTpl({
        flag: langMeta.flag,
        targetName: displayLangName,
        native: langMeta.native,
        num: safeNum,
        cefr: bp.cefr,
        topic: bp.topic,
        grammarTopic: bp.grammarTopic,
        timestampsText,
        donateBlock: donateAndPdfBlock
      })
    : `${langMeta.flag} ${langMeta.name} (${langMeta.native}) — ${safeNum}-DARS (${bp.cefr} Studio Pro)!
Mavzu: ${bp.topic}
Bosqich: ${bp.levelLabel} | Yo'nalish: ${bp.focus}
Grammatika: ${bp.grammarTopic}

Ushbu Studio Pro video darsda ${langMeta.name}da "${bp.topic}" mavzusini o'zbek tilidagi batafsil tushuntirishlar, xatolar tahlili, "${bp.scenario}" vaziyatidagi ${dl.length} qatorli jonli dialog, gapirish mashqi va ${qq.length} ta bilim sinovi orqali o'rganamiz.

📌 DARS REJASI (TIMESTAMPS):
${timestampsText}

${donateAndPdfBlock}

#${cleanLangHashtag} #${cleanLangHashtag}${safeNum}Dars #${bp.cefr} #TilOrganish #Polyglot #OnlineTalim

---------------------------------------------------
ℹ️ MUALLIFLIK HUQUQI VA SHAFFOFLIK (AI DISCLOSURE):
🤖 Ushbu ta'limiy video, illustratsiyalar va ovozlar Sun'iy Intellekt (AI) texnologiyalari yordamida sifatli ta'lim berish maqsadida yaratilgan.
AI asosida yaratilgan video / Content created with AI for educational purposes.
---------------------------------------------------
#AIVideo #SuniyIntellekt #AIAsosidaYaratilgan #Talim`;

  const youtubeTags = audProfile
    ? [displayLangName.toLowerCase(), `${displayLangName.toLowerCase()} ${bp.cefr.toLowerCase()}`, ...audProfile.tagsBase]
    : [
        langMeta.name.toLowerCase(),
        `${langMeta.name.toLowerCase()} ${bp.cefr.toLowerCase()}`,
        `${langMeta.name.toLowerCase()} ${safeNum}-dars`,
        bp.topic.toLowerCase().slice(0, 45),
        `${langMeta.name.toLowerCase()} o'rganish`,
        `${langMeta.name.toLowerCase()} darslari`,
        `${langMeta.name.toLowerCase()} o'zbekcha`,
        'til o\'rganish',
        'polyglot',
        'AI video',
        'AI asosida yaratilgan video'
      ];

  return {
    id: lessonId,
    curriculumVersion: STUDIO_PRO_VERSION,
    studioPro: true,
    aiSource: studio.source || 'deterministic_studio_v3',
    course: langMeta.id,
    courseName: langMeta.name,
    nativeLang,
    narratorVoice: langMeta.narratorVoice || 'uz-UZ-MadinaNeural',
    lessonNumber: safeNum,
    cefr: bp.cefr,
    levelLabel: bp.levelLabel,
    visualThemeId: bp.visualThemeId,
    title,
    subtitle,
    level,
    topic: bp.topic,
    grammarTopic: bp.grammarTopic,
    scenario: bp.scenario,
    chapterLabels,
    renderedFile,
    thumbnailFile,
    youtubeTitle,
    youtubeDescription,
    youtubeTags,
    tags: youtubeTags,
    slides
  };
}

async function buildLessonDataAsync(rawLangMeta, lessonNumber = 1) {
  const langMeta = resolveLangMeta(rawLangMeta);
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const dataset = await getEnrichedLessonDatasetAsync(langMeta, safeNum);
  const enrichment = await geminiStudio.generateStudioLessonEnrichment(langMeta, safeNum, dataset);

  const scenePaths = {};
  if (enrichment && enrichment.scenePromptEn && geminiStudio.hasGeminiKey()) {
    const pad3 = String(safeNum).padStart(3, '0');
    const sceneImg = await geminiStudio.generateSceneIllustration(
      enrichment.scenePromptEn,
      `${langMeta.id}_${pad3}_scene`
    ).catch(() => null);
    if (sceneImg) {
      scenePaths.intro = sceneImg;
      scenePaths.dialogue = sceneImg;
    }
  }

  return _composeLessonFromDataset(langMeta, safeNum, dataset, enrichment, scenePaths);
}

function buildLessonData(rawLangMeta, lessonNumber = 1) {
  const langMeta = resolveLangMeta(rawLangMeta);
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const dataset = getEnrichedLessonDataset(langMeta, safeNum);
  return _composeLessonFromDataset(langMeta, safeNum, dataset);
}

module.exports = {
  STUDIO_PRO_VERSION,
  buildLessonData,
  buildLessonDataAsync,
  buildTimestampsBlock,
  syncDescriptionTimestampsToDuration,
  formatMMSS
};
