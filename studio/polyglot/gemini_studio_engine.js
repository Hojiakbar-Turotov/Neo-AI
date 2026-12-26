'use strict';
// main/polyglot/gemini_studio_engine.js
// Studio Pro v3 uchun Google Gemini API (Interactions API + Nano Banana 2.1) va deterministik A1->C2 boyitish dvigateli

const fs = require('fs');
const path = require('path');

const MAIN_DIR = path.resolve(__dirname, '..');
const GEMINI_CONFIG_PATH = path.join(MAIN_DIR, 'gemini_config.json');
const WORKER_KEY_PATH = path.join(MAIN_DIR, 'cluster', '.gemini_worker_key.json');
const LOCAL_ENV_PATH = path.join(MAIN_DIR, '.env');
const ROOT_ENV_PATH = path.resolve(MAIN_DIR, '..', '.env');
const CACHE_DIR = path.join(__dirname, 'cache', 'studio_v3');
const SCENES_DIR = path.join(CACHE_DIR, 'scenes');

const TEXT_MODEL_PRIMARY = 'gemini-4-hydrogen';
const TEXT_MODEL_FALLBACK = 'gemini-3.5-flash-lite';
const IMAGE_MODEL_PRIMARY = 'gemini-nano-banana-2.1';
const IMAGE_MODEL_FALLBACK = 'gemini-3.1-flash-lite-image';

const MIN_REQUEST_SPACING_MS = 4500;
let lastGeminiCallAtMs = 0;
let geminiQueue = Promise.resolve();
let imageTierUnavailableUntilMs = 0;

function paceGeminiCall() {
  const prev = geminiQueue;
  let release;
  geminiQueue = new Promise(r => { release = r; });
  return prev.then(async () => {
    const elapsed = Date.now() - lastGeminiCallAtMs;
    if (lastGeminiCallAtMs > 0 && elapsed < MIN_REQUEST_SPACING_MS) {
      await new Promise(r => setTimeout(r, MIN_REQUEST_SPACING_MS - elapsed));
    }
    lastGeminiCallAtMs = Date.now();
    return release;
  });
}

let cachedGenAIModule = null;
function tryLoadGenAISdk() {
  if (cachedGenAIModule !== null) return cachedGenAIModule;
  const candidates = [
    '@google/genai',
    path.join(MAIN_DIR, 'node_modules', '@google', 'genai')
  ];
  for (const c of candidates) {
    try {
      const m = require(c);
      if (m && m.GoogleGenAI) {
        cachedGenAIModule = m;
        return cachedGenAIModule;
      }
    } catch (e) {}
  }
  cachedGenAIModule = false;
  return null;
}

function parseEnvFileKey(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const m = raw.match(/^\s*(?:GEMINI_API_KEY|GOOGLE_API_KEY)\s*=\s*["']?([^"'\r\n]+)["']?/m);
    return m && m[1] ? m[1].trim() : null;
  } catch (e) {
    return null;
  }
}

function resolveGeminiKeyInfo() {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) {
    return { apiKey: process.env.GEMINI_API_KEY.trim(), source: 'env:GEMINI_API_KEY' };
  }
  if (process.env.GOOGLE_API_KEY && process.env.GOOGLE_API_KEY.trim()) {
    return { apiKey: process.env.GOOGLE_API_KEY.trim(), source: 'env:GOOGLE_API_KEY' };
  }
  const mainEnv = parseEnvFileKey(LOCAL_ENV_PATH);
  if (mainEnv) return { apiKey: mainEnv, source: 'main/.env' };
  const rootEnv = parseEnvFileKey(ROOT_ENV_PATH);
  if (rootEnv) return { apiKey: rootEnv, source: '.env' };

  for (const [p, label] of [
    [GEMINI_CONFIG_PATH, 'main/gemini_config.json'],
    [WORKER_KEY_PATH, 'main/cluster/.gemini_worker_key.json']
  ]) {
    try {
      if (fs.existsSync(p)) {
        const d = JSON.parse(fs.readFileSync(p, 'utf8'));
        const k = d && (d.apiKey || d.geminiApiKey || d.key);
        if (k && String(k).trim()) {
          return { apiKey: String(k).trim(), source: label };
        }
      }
    } catch (e) {}
  }
  return { apiKey: null, source: null };
}

function hasGeminiKey() {
  return Boolean(resolveGeminiKeyInfo().apiKey);
}

function getGeminiKeySource() {
  return resolveGeminiKeyInfo().source;
}

function saveGeminiKey(apiKey, updatedBy = 'local') {
  const clean = String(apiKey || '').trim();
  if (!clean || clean.length < 15) {
    throw new Error("Noto'g'ri GEMINI_API_KEY formati");
  }
  const payload = {
    apiKey: clean,
    updatedAt: new Date().toISOString(),
    updatedAtMs: Date.now(),
    updatedBy
  };
  fs.mkdirSync(path.dirname(GEMINI_CONFIG_PATH), { recursive: true });
  fs.writeFileSync(GEMINI_CONFIG_PATH, JSON.stringify(payload, null, 2), 'utf8');
  try {
    fs.mkdirSync(path.dirname(WORKER_KEY_PATH), { recursive: true });
    fs.writeFileSync(WORKER_KEY_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (e) {}
  process.env.GEMINI_API_KEY = clean;
  return { saved: true, source: 'main/gemini_config.json', updatedAtMs: payload.updatedAtMs };
}

function extractTextFromInteraction(interaction) {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const st = steps[i];
    if (!st || (st.type && st.type !== 'model_output')) continue;
    const content = Array.isArray(st.content) ? st.content : [];
    const texts = content.filter(c => c && c.type === 'text' && c.text).map(c => c.text);
    if (texts.length > 0) return texts.join('\n').trim();
  }
  return '';
}

function extractImageB64FromInteraction(interaction) {
  if (!interaction) return null;
  if (interaction.output_image && interaction.output_image.data) {
    return interaction.output_image.data;
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const st = steps[i];
    if (!st || !Array.isArray(st.content)) continue;
    for (const c of st.content) {
      if (c && c.type === 'image' && c.data) return c.data;
    }
  }
  return null;
}

async function callGeminiInteraction(payload, timeoutMs = 90000) {
  const { apiKey } = resolveGeminiKeyInfo();
  if (!apiKey) throw new Error('GEMINI_API_KEY ulanmagan');

  const execOnce = async () => {
    const release = await paceGeminiCall();
    try {
      const sdk = tryLoadGenAISdk();
      if (sdk && sdk.GoogleGenAI) {
        const ai = new sdk.GoogleGenAI({
          apiKey,
          httpOptions: { apiVersion: 'v1beta', timeout: timeoutMs }
        });
        return await ai.interactions.create(payload);
      }

      // Zero-dependency REST fallback (portable cluster tugunlari uchun)
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const restBody = {
          model: payload.model,
          input: typeof payload.input === 'string'
            ? [{ type: 'text', text: payload.input }]
            : payload.input
        };
        if (payload.response_format) restBody.response_format = payload.response_format;
        if (payload.response_modalities) restBody.response_modalities = payload.response_modalities;
        if (payload.system_instruction) restBody.system_instruction = payload.system_instruction;

        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'x-goog-api-key': apiKey,
            'Content-Type': 'application/json',
            'Api-Revision': '2026-05-20'
          },
          body: JSON.stringify(restBody),
          signal: ctrl.signal
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg = (data && data.error && data.error.message) || `HTTP ${res.status}`;
          throw new Error(`Gemini API xatosi: ${msg}`);
        }
        return data;
      } finally {
        clearTimeout(timer);
      }
    } finally {
      release();
    }
  };

  try {
    return await execOnce();
  } catch (err) {
    const msg = String((err && err.message) || err || '');
    const isHardZeroLimit = /limit:\s*0|Free Tier|paid tier|upgrade your tier|billing/i.test(msg);
    const isTransient429 = !isHardZeroLimit && /429|RESOURCE_EXHAUSTED|rate limit/i.test(msg);
    if (isTransient429) {
      await new Promise(r => setTimeout(r, 15000));
      return await execOnce();
    }
    throw err;
  }
}

async function testGeminiKey() {
  const { apiKey, source } = resolveGeminiKeyInfo();
  if (!apiKey) return { ok: false, configured: false, error: 'GEMINI_API_KEY topilmadi' };
  let lastErr = null;
  for (const model of [TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK]) {
    try {
      const resp = await callGeminiInteraction({
        model,
        input: 'Return JSON {"status":"ok"} only.',
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: { status: { type: 'string' } },
            required: ['status']
          }
        }
      }, 30000);
      const txt = extractTextFromInteraction(resp);
      return { ok: true, configured: true, source, model, reply: txt.slice(0, 60) };
    } catch (e) {
      lastErr = e;
    }
  }
  return { ok: false, configured: true, source, error: lastErr ? lastErr.message : 'Unknown error' };
}

function buildDeterministicStudioEnrichment(langMeta, lessonNumber, dataset) {
  const bp = dataset.blueprint || {};
  const cefr = String(bp.cefr || 'A1').toUpperCase();
  const topic = bp.topic || `${lessonNumber}-dars`;
  const scenario = bp.scenario || 'Kundalik muloqot';
  const grammarTopic = bp.grammarTopic || 'Gap tuzilishi';
  const v1 = dataset.vocabPart1 || [];
  const v2 = dataset.vocabPart2 || [];
  const v3 = dataset.vocabPart3 || [];
  const dl = dataset.dialogueLines || [];

  const langId = (langMeta && (langMeta.id || langMeta.course)) || 'english';
  const langName = (langMeta && (langMeta.name || langMeta.courseName)) || 'Xorijiy til';

  const ex1 = v1[0] || { target: 'Hello', pron: '', uzbek: 'Salom' };
  const ex2 = v2[0] || v1[1] || ex1;
  const ex3 = v3[0] || v2[1] || ex1;

  // 1. Keng tarqalgan xatolar (CEFR darajasiga mos va har dars uchun unikal)
  const commonMistakes = [
    {
      wrong: `"${ex1.target}" iborasida o'zbekcha so'z tartibini to'g'ridan-to'g'ri nusxalash yoki bog'lovchini tushirib qoldirish`,
      correct: ex1.target,
      pron: ex1.pron || '',
      explainUz: `${grammarTopic} qoidasiga ko'ra (${cefr}), so'z tartibi va ohang qat'iy saqlanadi: "${ex1.uzbek}".`
    },
    {
      wrong: `${scenario} vaziyatida "${ex2.target}" o'rniga rasmiy/norasmiy shaklini aralashtirib yuborish`,
      correct: ex2.target,
      pron: ex2.pron || '',
      explainUz: `Tabiiy nutqda aynan "${ex2.target}" ("${ex2.uzbek}") shakli to'g'ri va ravon sanaladi.`
    }
  ];

  // 2. Faol gapirish mashqlari (Speaking Drills)
  const speakingDrills = [
    {
      promptUz: `${scenario} vaziyatida: "${ex1.uzbek}" deb ayting`,
      answerTarget: ex1.target,
      answerPron: ex1.pron || '',
      hintUz: `${cefr} tayanch qolipidan foydalaning`
    },
    {
      promptUz: `Endi esa "${ex3.uzbek}" fikrini mustaqil ifodalang`,
      answerTarget: ex3.target,
      answerPron: ex3.pron || '',
      hintUz: `Talaffuz va urg'uni aniq bering`
    }
  ];
  if (lessonNumber >= 36) {
    const dlLast = dl[dl.length - 1] || ex2;
    speakingDrills.push({
      promptUz: `Suhbatni mantiqan yakunlash uchun: "${dlLast.uzbek}" deb javob bering`,
      answerTarget: dlLast.target,
      answerPron: dlLast.pron || '',
      hintUz: `${bp.grammarFormula || grammarTopic} qolipini qo'llang`
    });
  }

  // 3. A2 -> C2 Tinglab va o'qib tushunish matni (Reading & Listening Mini-Story)
  let readingPassage = null;
  if (lessonNumber >= 36) {
    const l1 = dl[0] || ex1;
    const l2 = dl[1] || ex2;
    const l3 = dl[2] || ex3;
    const l4 = dl[3] || v2[2] || ex2;
    readingPassage = {
      title: `${scenario}: ${topic} (${cefr})`,
      sentences: [
        { target: l1.target, pron: l1.pron || '', uzbek: l1.uzbek },
        { target: `${ex1.target}. ${l2.target}`, pron: [ex1.pron, l2.pron].filter(Boolean).join(' • '), uzbek: `${ex1.uzbek}. ${l2.uzbek}` },
        { target: `${ex3.target} — ${l3.target}`, pron: [ex3.pron, l3.pron].filter(Boolean).join(' • '), uzbek: `${ex3.uzbek} — ${l3.uzbek}` },
        { target: l4.target, pron: l4.pron || '', uzbek: l4.uzbek }
      ],
      takeawayUz: `Ushbu ${cefr} matn "${topic}" mavzusidagi real muloqotda "${grammarTopic}" qoidasining amaliy qo'llanishini ko'rsatadi.`
    };
  }

  // 4. B2 -> C2 Uslubiy noziklik va register farqi (Formal vs Casual / Idiom)
  let nuanceComparison = null;
  if (lessonNumber >= 111) {
    nuanceComparison = [
      {
        context: `${topic} — Rasmiy / Akademik uslub (${cefr})`,
        formalTarget: v3[0] ? v3[0].target : ex3.target,
        formalPron: v3[0] ? v3[0].pron : ex3.pron,
        everydayTarget: v1[0] ? v1[0].target : ex1.target,
        everydayPron: v1[0] ? v1[0].pron : ex1.pron,
        diffUz: `Rasmiy muzokara va akademik nutqda "${v3[0] ? v3[0].uzbek : ex3.uzbek}" uslubi afzal, kundalik suhbatda esa "${v1[0] ? v1[0].uzbek : ex1.uzbek}" tabiiyroq eshitiladi.`
      },
      {
        context: `${scenario} — Nutqiy ta'sirchanlik va aniqlik`,
        formalTarget: v3[1] ? v3[1].target : ex2.target,
        formalPron: v3[1] ? v3[1].pron : ex2.pron,
        everydayTarget: v2[1] ? v2[1].target : ex2.target,
        everydayPron: v2[1] ? v2[1].pron : ex2.pron,
        diffUz: `${cefr} darajasida vaziyatga qarab ohang va so'z tanlovini moslashtirish nutq madaniyatini ko'rsatadi.`
      }
    ];
  }

  // 5. Kengaytirilgan dialog (A2+: 6 qator, B2+: 6-8 qator)
  const extraDialogueLines = [];
  if (lessonNumber >= 36 && v3[0] && v2[1]) {
    extraDialogueLines.push(
      { speaker: 'A', avatar: '👨🏻', target: v2[1].target, pron: v2[1].pron || '', uzbek: v2[1].uzbek },
      { speaker: 'B', avatar: '👩🏻‍💼', target: v3[0].target, pron: v3[0].pron || '', uzbek: v3[0].uzbek }
    );
  }
  if (lessonNumber >= 111 && v3[2] && v3[3]) {
    extraDialogueLines.push(
      { speaker: 'A', avatar: '👨🏻', target: v3[2].target, pron: v3[2].pron || '', uzbek: v3[2].uzbek },
      { speaker: 'B', avatar: '👩🏻‍💼', target: v3[3].target, pron: v3[3].pron || '', uzbek: v3[3].uzbek }
    );
  }

  return {
    source: 'deterministic_studio_v3',
    langId,
    langName,
    lessonNumber,
    cefr,
    commonMistakes,
    speakingDrills,
    readingPassage,
    nuanceComparison,
    extraDialogueLines,
    extraQuizItems: lessonNumber >= 36 ? [
      {
        question: `"${v3[1] ? v3[1].uzbek : ex3.uzbek}" ma'nosini ${cefr} darajasida qaysi ibora to'g'ri beradi?`,
        answerTarget: v3[1] ? v3[1].target : ex3.target,
        distractors: [v1[2] ? v1[2].target : ex1.target, v2[2] ? v2[2].target : ex2.target],
        explain: `"${v3[1] ? v3[1].target : ex3.target}" — "${v3[1] ? v3[1].uzbek : ex3.uzbek}" degani.`
      },
      ...(lessonNumber >= 111 ? [{
        question: `"${scenario}" vaziyatida "${v2[2] ? v2[2].uzbek : ex2.uzbek}" fikrini qanday aytish tabiiy?`,
        answerTarget: v2[2] ? v2[2].target : ex2.target,
        distractors: [v1[1] ? v1[1].target : ex1.target, v3[2] ? v3[2].target : ex3.target],
        explain: `To'g'ri akademik/amaliy javob: "${v2[2] ? v2[2].target : ex2.target}".`
      }] : [])
    ] : []
  };
}

const STUDIO_ENRICH_SCHEMA = {
  type: 'object',
  properties: {
    commonMistakes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          wrong: { type: 'string' },
          correct: { type: 'string' },
          pron: { type: 'string' },
          explainUz: { type: 'string' }
        },
        required: ['wrong', 'correct', 'explainUz']
      }
    },
    speakingDrills: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          promptUz: { type: 'string' },
          answerTarget: { type: 'string' },
          answerPron: { type: 'string' },
          hintUz: { type: 'string' }
        },
        required: ['promptUz', 'answerTarget', 'hintUz']
      }
    },
    readingPassage: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        sentences: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              target: { type: 'string' },
              pron: { type: 'string' },
              uzbek: { type: 'string' }
            },
            required: ['target', 'uzbek']
          }
        },
        takeawayUz: { type: 'string' }
      },
      required: ['title', 'sentences', 'takeawayUz']
    },
    nuanceComparison: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          context: { type: 'string' },
          formalTarget: { type: 'string' },
          formalPron: { type: 'string' },
          everydayTarget: { type: 'string' },
          everydayPron: { type: 'string' },
          diffUz: { type: 'string' }
        },
        required: ['context', 'formalTarget', 'everydayTarget', 'diffUz']
      }
    },
    extraDialogueLines: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          target: { type: 'string' },
          pron: { type: 'string' },
          uzbek: { type: 'string' }
        },
        required: ['target', 'uzbek']
      }
    },
    languageGrammar: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        formula: { type: 'string' },
        tip: { type: 'string' }
      },
      required: ['title', 'formula', 'tip']
    },
    scenePromptEn: { type: 'string' }
  },
  required: ['commonMistakes', 'speakingDrills', 'scenePromptEn']
};

async function generateStudioLessonEnrichment(langMeta, lessonNumber, dataset) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const langId = (langMeta && (langMeta.id || langMeta.course)) || 'english';
  const langName = (langMeta && (langMeta.name || langMeta.courseName)) || 'Ingliz tili';
  const nativeName = (langMeta && langMeta.native) || '';
  const bp = dataset.blueprint || {};
  const cefr = String(bp.cefr || 'A1').toUpperCase();

  const fallback = buildDeterministicStudioEnrichment(langMeta, safeNum, dataset);
  if (!hasGeminiKey()) {
    return fallback;
  }

  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const cachePath = path.join(CACHE_DIR, `${langId}_${String(safeNum).padStart(3, '0')}.json`);
  try {
    if (fs.existsSync(cachePath)) {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (cached && cached.source === 'gemini_ai' && Array.isArray(cached.commonMistakes) && cached.commonMistakes.length >= 2) {
        return { ...fallback, ...cached };
      }
    }
  } catch (e) {}

  const seedPhrases = [...(dataset.vocabPart1 || []), ...(dataset.vocabPart2 || []), ...(dataset.vocabPart3 || [])]
    .slice(0, 8)
    .map(x => `${x.target} = ${x.uzbek}`)
    .join('; ');

  const needReading = safeNum >= 36;
  const needNuance = safeNum >= 111;
  const prompt = [
    `You are an elite polyglot textbook author creating Lesson ${safeNum}/200 (${cefr}) of "${langName}" (${nativeName}) for Uzbek-speaking learners.`,
    `Topic: "${bp.topic}". Focus: "${bp.focus}". Scenario: "${bp.scenario}". Grammar: "${bp.grammarTopic}" (${bp.grammarFormula || ''}).`,
    `Core phrases in this lesson: ${seedPhrases}.`,
    `Complexity MUST strictly match CEFR ${cefr} (Lesson ${safeNum} of 200):`,
    safeNum <= 35
      ? `- Early A1: very short, crystal-clear everyday phrasing.`
      : safeNum <= 110
      ? `- A2/B1: richer connected sentences, realistic social/workplace context.`
      : `- B2/C1/C2: sophisticated academic, business, idiomatic, and nuanced discourse.`,
    `Return valid JSON matching the schema:`,
    `- commonMistakes: 2 realistic Uzbek-learner mistakes for this exact lesson in ${langName} ("wrong" example in ${langName}, "correct" in ${langName}, Uzbek phonetic "pron" in hyphens, "explainUz" in natural Uzbek).`,
    `- speakingDrills: ${safeNum >= 36 ? 3 : 2} active Uzbek->${langName} speaking prompts ("promptUz" in Uzbek, "answerTarget" in natural ${langName}, "answerPron", "hintUz").`,
    needReading
      ? `- readingPassage: coherent 4-sentence ${cefr} mini-story/dialogue passage in ${langName} ("title" in Uzbek, "sentences": [{target, pron, uzbek}], "takeawayUz" in Uzbek).`
      : `- readingPassage: null or omit.`,
    needNuance
      ? `- nuanceComparison: 2 formal vs everyday register pairs in ${langName} with Uzbek explanation ("diffUz").`
      : `- nuanceComparison: null or omit.`,
    safeNum >= 36
      ? `- extraDialogueLines: ${safeNum >= 111 ? 3 : 2} natural follow-up dialogue turns in ${langName} extending the "${bp.scenario}" conversation.`
      : `- extraDialogueLines: [].`,
    `- languageGrammar: authentic grammar explanation specifically for "${langName}" in Uzbek ("title", "formula", "tip"). ` +
    (langId === 'english' || langMeta.targetLangId === 'english'
      ? `Provide clear English formula and Uzbek tip.`
      : `CRITICAL: Since this lesson is "${langName}" (NOT English!), NEVER include English grammar terms, English words, English formulas (no am/is/are, do/does, the, a/an, -ing, -ed, in order to), or uppercase/lowercase rules for scripts that have no case! Explain the REAL structure of "${langName}" in Uzbek.`),
    `- scenePromptEn: concise 1-sentence visual description in English for a warm editorial illustration depicting "${bp.scenario}" with NO text or letters.`
  ].join('\n');

  for (const model of [TEXT_MODEL_PRIMARY, TEXT_MODEL_FALLBACK]) {
    try {
      const resp = await callGeminiInteraction({
        model,
        input: prompt,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: STUDIO_ENRICH_SCHEMA
        }
      }, 65000);
      let rawText = extractTextFromInteraction(resp);
      rawText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(rawText);
      const merged = {
        ...fallback,
        source: 'gemini_ai',
        model,
        commonMistakes: Array.isArray(parsed.commonMistakes) && parsed.commonMistakes.length >= 2
          ? parsed.commonMistakes.slice(0, 2)
          : fallback.commonMistakes,
        speakingDrills: Array.isArray(parsed.speakingDrills) && parsed.speakingDrills.length >= 2
          ? parsed.speakingDrills.slice(0, 3)
          : fallback.speakingDrills,
        readingPassage: (needReading && parsed.readingPassage && Array.isArray(parsed.readingPassage.sentences) && parsed.readingPassage.sentences.length >= 2)
          ? parsed.readingPassage
          : fallback.readingPassage,
        nuanceComparison: (needNuance && Array.isArray(parsed.nuanceComparison) && parsed.nuanceComparison.length >= 2)
          ? parsed.nuanceComparison.slice(0, 2)
          : fallback.nuanceComparison,
        extraDialogueLines: (safeNum >= 36 && Array.isArray(parsed.extraDialogueLines) && parsed.extraDialogueLines.length > 0)
          ? parsed.extraDialogueLines.map((l, idx) => ({
              speaker: idx % 2 === 0 ? 'A' : 'B',
              avatar: idx % 2 === 0 ? '👨🏻' : '👩🏻‍💼',
              target: String(l.target || '').trim(),
              pron: String(l.pron || '').trim(),
              uzbek: String(l.uzbek || '').trim()
            })).filter(l => l.target && l.uzbek)
          : fallback.extraDialogueLines,
        languageGrammar: (parsed.languageGrammar && parsed.languageGrammar.title && parsed.languageGrammar.formula)
          ? {
              title: String(parsed.languageGrammar.title).trim(),
              formula: String(parsed.languageGrammar.formula).trim(),
              tip: String(parsed.languageGrammar.tip || fallback.languageGrammar?.tip || '').trim()
            }
          : null,
        scenePromptEn: String(parsed.scenePromptEn || '').trim() || null
      };
      try { fs.writeFileSync(cachePath, JSON.stringify(merged, null, 2), 'utf8'); } catch (e) {}
      return merged;
    } catch (e) {
      // Try next fallback model or deterministic fallback
    }
  }

  return fallback;
}

async function generateSceneIllustration(promptText, cacheKey) {
  if (!hasGeminiKey() || !promptText) return null;
  if (imageTierUnavailableUntilMs > Date.now()) return null;

  fs.mkdirSync(SCENES_DIR, { recursive: true });
  const safeKey = String(cacheKey || 'scene').replace(/[^a-z0-9_-]/gi, '_');
  const outPath = path.join(SCENES_DIR, `${safeKey}.png`);
  if (fs.existsSync(outPath) && fs.statSync(outPath).size > 20 * 1024) {
    return outPath;
  }

  const fullPrompt = `${promptText}. Clean modern editorial flat-vector educational illustration, warm dark ambient lighting, rich detail, cinematic composition, strictly NO text, NO letters, NO words, NO watermarks.`;
  for (const model of [IMAGE_MODEL_PRIMARY, IMAGE_MODEL_FALLBACK]) {
    try {
      const resp = await callGeminiInteraction({
        model,
        input: fullPrompt,
        response_modalities: ['image'],
        response_format: {
          type: 'image',
          aspect_ratio: '16:9',
          mime_type: 'image/png'
        }
      }, 120000);
      const b64 = extractImageB64FromInteraction(resp);
      if (b64) {
        const buf = Buffer.from(b64, 'base64');
        if (buf.length > 10 * 1024) {
          fs.writeFileSync(outPath, buf);
          return outPath;
        }
      }
    } catch (e) {
      const msg = String((e && e.message) || e || '');
      if (/limit:\s*0|Free Tier|paid tier|upgrade your tier|billing|PERMISSION_DENIED/i.test(msg)) {
        imageTierUnavailableUntilMs = Date.now() + (6 * 60 * 60 * 1000);
        return null;
      }
    }
  }
  return null;
}

module.exports = {
  TEXT_MODEL_PRIMARY,
  IMAGE_MODEL_PRIMARY,
  GEMINI_CONFIG_PATH,
  WORKER_KEY_PATH,
  hasGeminiKey,
  getGeminiKeySource,
  saveGeminiKey,
  testGeminiKey,
  buildDeterministicStudioEnrichment,
  generateStudioLessonEnrichment,
  generateSceneIllustration
};
