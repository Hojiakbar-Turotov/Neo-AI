'use strict';
// main/polyglot/authentic_multilingual_db.js
// 75 ta jahon tili uchun 1..200 uzviy murakkablashib boruvchi (A1 -> C2) pedagogik ma'lumotlar bazasi

const { getProgressiveLessonSpec } = require('./progressive_syllabus_200');
const {
  getTranslatedLessonItemsAsync,
  getTranslatedLessonItemsSync
} = require('./multilingual_lesson_translator');

// Tillar oilalari bo'yicha boyitilgan fonetik va tipologik tavsiflar (har darsda xilma-xil rotatsiya uchun 6 tadan qoida)
const FAMILY_PROFILES = {
  turkic: {
    phonetics: [
      { sound: 'Ö / Ü / Á', desc: 'Yumshoq va old qator unlilar', example: 'Lab va til holatini uyg\'unlashtirib mayin talaffuz qiling' },
      { sound: 'I / Ы / Í', desc: 'Orqa qator qisqa unlisi', example: 'Til orqaga tortilib qisqa va aniq chiqariladi' },
      { sound: 'Ğ / Ǵ / Ң', desc: 'Bo\'g\'iz va burun tovushlari', example: 'Qo\'shni unlilarni mayin bog\'lab ravon o\'qishga xizmat qiladi' },
      { sound: 'Singarmonizm', desc: 'Unlilar uyg\'unligi qonuni', example: 'O\'zakdagi unli ingichka yoki yo\'g\'on bo\'lishiga qarab qo\'shimcha moslashadi' },
      { sound: 'So\'nggi Bo\'g\'in Urg\'usi', desc: 'Asosiy urg\'u ko\'pincha oxirida keladi', example: 'Yangi qo\'shimcha qo\'shilganda urg\'u ham oxiriga siljiydi' },
      { sound: 'Qo\'shaloq Undoshlar', desc: 'Ikkilangan harflarni dona-dona aytish', example: 'Ikkilangan undoshni yutib yubormasdan sal cho\'ziqroq bosing' }
    ],
    familyNote: 'Turkiy tillarda gap qurilishi o\'zbek tiliga yaqin (Ega + To\'ldiruvchi + Kesim).'
  },
  romance: {
    phonetics: [
      { sound: 'R / [ʁ / r]', desc: 'Bo\'g\'iz yoki titroq "R" tovushi', example: 'Fransuzchada yumshoq bo\'g\'izdan, ispanchada tilda jarangdor aytiladi' },
      { sound: 'Burun Unlilari (on/an/in)', desc: 'Havoni burun bo\'shlig\'idan chiqarish', example: 'Oxirgi "n/m" harfini alohida bosmasdan, unliga ohang bering' },
      { sound: 'Bog\'lanish (Liaison)', desc: 'So\'zlar o\'rtasida ohangdor ko\'prik', example: 'So\'z oxiridagi undosh keyingi unli bilan ravon ulanadi' },
      { sound: 'Ochiq Unlilar Aniqligi', desc: 'E, I, O, U unlilarini qisqartirmaslik', example: 'Urg\'usiz bo\'g\'inlarni yutib yubormasdan tiniq talaffuz qiling' },
      { sound: 'C / G Yumshashi (e/i oldida)', desc: 'Keyingi unliga qarab tovush o\'zgarishi', example: 'I, E oldida mayin, A, O, U oldida qattiq o\'qilishiga diqqat qiling' },
      { sound: 'Savol Intonatsiyasi', desc: 'Gap oxirida ovoz ko\'tarilishi', example: 'So\'roq gaplarda oxirgi bo\'g\'inda ohangni yuqoriga olib chiqing' }
    ],
    familyNote: 'Roman tillarida fe\'l egadan keyin keladi hamda ot-sifatlar jins va sonda moslashadi.'
  },
  germanic: {
    phonetics: [
      { sound: 'TH [θ / ð]', desc: 'Til uchini tishlar orasiga qo\'yib chiqarish', example: '"Thank" da jarangsiz (th), "the/this" da jarangli (dh) aytiladi — "s" yoki "z" ga almashtirmang' },
      { sound: 'W vs V Farqi', desc: 'Lablar doira shakli vs tish-lab teginishi', example: '"W" da lablarni yumaloq qiling, "V" da ustki tishni pastki labga tegizing' },
      { sound: 'Schwa [ə] Qisqa Unlisi', desc: 'Urg\'usiz bo\'g\'indagi yengil qisqa tovush', example: '"About", "teacher" kabi so\'zlarda urg\'usiz unlini yengil va erkin ayting' },
      { sound: 'Cho\'ziq va Qisqa Unlilar', desc: 'Unli uzunligi so\'z ma\'nosini farqlaydi', example: 'Masalan: ship (qisqa) va sheep (cho\'ziq) ma\'nosini uzunlik ajratadi' },
      { sound: 'Nafasli P, T, K', desc: 'So\'z boshida yengil aspiratsiya', example: 'Urg\'uli bo\'g\'in boshida P, T, K tovushini yengil nafas zarbi bilan chiqaring' },
      { sound: 'Qo\'shma So\'z Urg\'usi', desc: 'Birinchi qismga kuchliroq bosim berish', example: 'Ikki qismli iboralarda bosh so\'zni tiniqroq ajratib ko\'rsating' }
    ],
    familyNote: 'German tillarida gapda so\'z tartibi (SVO va kesimning 2-o\'rni) qat\'iy ma\'no tashiydi.'
  },
  slavic: {
    phonetics: [
      { sound: 'Yumshoq va Qattiq Undoshlar', desc: 'Undoshlarning juft talaffuz tizimi', example: 'Keyingi unliga qarab undosh mayin yoki qattiq aytiladi' },
      { sound: 'Ko\'chuvchan Urg\'u', desc: 'Urg\'u ma\'no va shaklni belgilaydi', example: 'Urg\'uli bo\'g\'inni cho\'ziqroq va tiniqroq talaffuz qiling' },
      { sound: 'Ж, Ч, Ш, Щ Tovushlari', desc: 'Aniq artikulyatsiyali shovqinli undoshlar', example: 'Har bir bo\'g\'inni dona-dona qilib mashq qiling' },
      { sound: 'Urg\'usiz Unli Qisqarishi', desc: 'Reduksiya (masalan, O -> A)', example: 'Urg\'udan uzoq bo\'lgan "O" va "Ye" tovushlari yumshoqroq eshitiladi' },
      { sound: 'So\'z Oxirida Jarangsizlashuv', desc: 'b->p, d->t, v->f, g->k qoidasi', example: 'So\'z oxiridagi jarangli undosh talaffuzda jarangsiz juftiga aylanadi' },
      { sound: 'Undoshlar Qatorlashuvi', desc: 'Ikki-uchta undoshni qoqilmasdan aytish', example: 'Ortiqcha unli qo\'shmasdan bir nafasda bog\'lab ayting' }
    ],
    familyNote: 'Slavyan tillarida kelishik qo\'shimchalari va 3 ta grammatik jins moslashuvi muhim o\'rin tutadi.'
  },
  east_asian: {
    phonetics: [
      { sound: 'Ton va Ohang Balandligi', desc: 'Ovoz baland-pastligi ma\'noni o\'zgartiradi', example: 'Diktor ohangini eshitib xuddi shu balandlikda takrorlang' },
      { sound: 'Nafasli va Nafassiz Juftliklar', desc: 'Nafas kuchi so\'zlarni farqlaydi', example: 'Kuchli va yengil nafasli undoshlarga diqqat qiling' },
      { sound: 'Tekis Bo\'g\'in Ritmi', desc: 'Har bir bo\'g\'in aniq va ravon aytiladi', example: 'Transkripsiya va belgini birgalikda ko\'z oldingizga keltiring' },
      { sound: 'Yakuniy N / Ng Farqi', desc: 'Til uchi vs tomoq orqasi yopilishi', example: 'Bo\'g\'in oxiridagi "-n" va "-ng" tovushlarini aralashtirmang' },
      { sound: 'Ikki Bo\'g\'inli Ritm', desc: 'So\'z birikmalarini juftlab talaffuz qilish', example: 'So\'zlarni bo\'laklamasdan tabiiy ohangda birlashtiring' },
      { sound: 'Yumshoq R / L Almashinuvi', desc: 'Til uchini tanglayga yengil tekkizish', example: 'Qattiq "R" bosmasdan yengil va silliq tovush chiqaring' }
    ],
    familyNote: 'Sharqiy Osiyo tillarida hurmat darajalari va grammatik yuklamalar gap mazmunini boshqaradi.'
  },
  mideast_south_asian: {
    phonetics: [
      { sound: 'Chuqur Bo\'g\'iz Tovushlari', desc: 'Tomoq va bo\'g\'izdan chiqadigan undoshlar', example: 'Bo\'g\'izni zo\'riqtirmasdan erkin nafas bilan chiqaring' },
      { sound: 'Cho\'ziq va Qisqa Unlilar', desc: 'Cho\'ziqlik o\'zak ma\'nosini belgilaydi', example: 'Cho\'ziq unlilarni ikki barobar davomliroq talaffuz qiling' },
      { sound: 'Ohangdor Jumla Zanjiri', desc: 'So\'zlar bir-biriga silliq ulanib ketadi', example: 'Iboralarni yaxlit ohangda diktor ortidan qaytaring' },
      { sound: 'Tashdid / Ikkilangan Undosh', desc: 'Urg\'uli undoshni aniq ikkilantirish', example: 'Ikkilangan tovushda kichik to\'xtalish qilib ma\'noni saqlang' },
      { sound: 'Qalin va Ingichka Undoshlar', desc: 'Tomoq kengayishi hisobiga unli tusi o\'zgaradi', example: 'Undosh ortidagi "A" ba\'zan "O" ga moyil eshitiladi' },
      { sound: 'Gap Oxiri Pauzasi', desc: 'Vaqf va sokin yakun qoidasi', example: 'Jumla tugashida oxirgi qisqa unli ohangini yengil pasaytiring' }
    ],
    familyNote: 'Ushbu tillarda boy o\'zakdosh shakllar, egalik tizimi va hurmat qoliplari yetakchilik qiladi.'
  }
};

function detectPhraseArticulationHint(phraseText, langMeta) {
  const s = String(phraseText || '');
  const low = s.toLowerCase();
  const id = (langMeta && langMeta.id) || '';
  if (id === 'english' || /th/i.test(low)) {
    if (/\b(the|this|that|there|they|with|father|mother|other|then)\b/i.test(low)) {
      return 'Jarangli "TH" (til uchini tish orasiga qo\'yib chiqariladi)';
    }
    if (/th/i.test(low)) {
      return 'Jarangsiz "TH" (tish orasidan yengil havo chiqaring, "s" demang)';
    }
  }
  if (/[äöüß]/i.test(s)) return 'Umlaut/Maxsus harf: lablarni doira qilib mayin ayting';
  if (/[éèêàâçñ]/i.test(s)) return 'Diakritik urg\'u va bo\'g\'inlararo silliq ohang';
  if (/\w+tion\b|\w+sion\b/i.test(low)) return '"-tion/-sion" qo\'shimchasini "-shon" tarzida ravon o\'qing';
  if (/[wv]/i.test(low) && (id === 'english' || id === 'german')) return '"W" (yumaloq lab) va "V" (tish-lab) farqini saqlang';
  const wordCount = s.trim().split(/\s+/).filter(Boolean).length;
  if (wordCount >= 4) return 'Gapdagi kalit so\'zlarga mantiqiy urg\'u berib, pauzasiz bog\'lang';
  return 'Har bir bo\'g\'inni aniq va ohangdor qilib diktor ketidan qaytaring';
}

function buildLessonPhoneticCards(langMeta, safeNum, spec, v1, v2, baseProfile) {
  const p1 = v1 && v1[0];
  const p2 = (v2 && v2[1]) || (v2 && v2[0]) || (v1 && v1[1]);
  const pool = baseProfile.phonetics || [];
  const rotatedRule = pool[(Math.max(1, safeNum) - 1) % pool.length];

  const cards = [];
  if (p1) {
    cards.push({
      sound: p1.target,
      desc: `Asosiy ibora (${safeNum}-dars)${p1.pron ? `: [${p1.pron}]` : ''}`,
      example: `${p1.uzbek} — ${detectPhraseArticulationHint(p1.target, langMeta)}`
    });
  }
  if (p2) {
    cards.push({
      sound: p2.target,
      desc: `Amaliy talaffuz${p2.pron ? `: [${p2.pron}]` : ''}`,
      example: `${p2.uzbek} — ${detectPhraseArticulationHint(p2.target, langMeta)}`
    });
  }
  if (rotatedRule) {
    cards.push(rotatedRule);
  }
  if (spec && spec.stagePhonetic) {
    cards.push(spec.stagePhonetic);
  }
  return cards.slice(0, 4);
}

function getLanguageProfile(langMeta = {}) {
  const cat = langMeta.cat || '';
  const id = langMeta.id || '';

  if (cat === 'turkic' || ['kazakh', 'karakalpak', 'kyrgyz', 'turkmen', 'azerbaijani', 'uyghur', 'tatar', 'bashkir', 'uzbek'].includes(id)) {
    return FAMILY_PROFILES.turkic;
  }
  if (['french', 'spanish', 'italian', 'portuguese', 'romanian', 'catalan', 'galician'].includes(id)) {
    return FAMILY_PROFILES.romance;
  }
  if (['english', 'german', 'dutch', 'swedish', 'norwegian', 'danish', 'icelandic', 'afrikaans'].includes(id)) {
    return FAMILY_PROFILES.germanic;
  }
  if (['russian', 'polish', 'czech', 'slovak', 'ukrainian', 'belarusian', 'bulgarian', 'serbian', 'croatian', 'bosnian', 'slovenian', 'macedonian'].includes(id)) {
    return FAMILY_PROFILES.slavic;
  }
  if (['chinese', 'japanese', 'korean', 'vietnamese', 'cantonese', 'taiwanese', 'thai', 'burmese', 'khmer', 'mongolian'].includes(id)) {
    return FAMILY_PROFILES.east_asian;
  }
  return FAMILY_PROFILES.mideast_south_asian;
}

function buildQuizQuestion(questionText, correctItem, distractor1, distractor2, lessonNumber, qIndex) {
  const letters = ['A', 'B', 'C'];
  const correctPos = (Math.max(1, lessonNumber) + qIndex) % 3;
  const distractors = [distractor1, distractor2];
  let dIdx = 0;

  const options = letters.map((letter, idx) => {
    if (idx === correctPos) {
      return { letter, text: correctItem.target, isCorrect: true };
    }
    const d = distractors[dIdx++] || distractor1;
    return { letter, text: d.target, isCorrect: false };
  });

  const correctLetter = letters[correctPos];
  return {
    question: questionText,
    options,
    correctLetter,
    answerTarget: correctItem.target,
    answerUzbek: correctItem.uzbek,
    explain: `To'g'ri javob: ${correctLetter}) ${correctItem.target} — "${correctItem.uzbek}".`
  };
}

function _assembleDatasetFromTranslated(langMeta, safeNum, spec, translated) {
  const baseProfile = getLanguageProfile(langMeta);

  const blueprint = {
    lessonNumber: safeNum,
    cefr: spec.cefr,
    levelLabel: spec.levelLabel,
    depthNote: spec.depthNote,
    unitIndex: spec.unitIndex,
    visualThemeId: spec.visualThemeId,
    topic: spec.topic,
    focus: spec.focus,
    grammarTopic: spec.grammarTopic,
    grammarFormula: spec.grammarFormula,
    grammarTip: spec.grammarTip,
    scenario: spec.scenario
  };

  // Har bir darsning o'z leksikasidan kelib chiqib takrorlanmas fonetika va madaniyat bloklari yasash
  const phonetics = buildLessonPhoneticCards(langMeta, safeNum, spec, translated.v1, translated.v2, baseProfile);

  const unitTips = Array.isArray(spec.unitCulture?.tips) ? spec.unitCulture.tips : [];
  const leadUnitTip = unitTips.length > 0 ? unitTips[(safeNum - 1) % unitTips.length] : `Muloqotda "${spec.topic}" qoidalariga amal qiling`;
  const leadPhrase = (translated.v1 && translated.v1[0]) ? translated.v1[0].target : spec.topic;
  const secondPhrase = (translated.v2 && translated.v2[0]) ? translated.v2[0].target : '';
  const etiquetteAngles = [
    'Murojaat ohangida samimiylik va aniq talaffuz ishonch uyg\'otadi',
    'Rasmiy suhbatda qisqartmalar o\'rniga to\'liq hurmat shakllarini ishlating',
    'Suhbatdosh fikrini tinglagandan keyin muloyim tasdiq bilan javob bering',
    'Tanishuv va savol-javobda ko\'z aloqasi va muloyim intonatsiya muhimdir'
  ];

  const profile = {
    phonetics,
    grammarRule: {
      title: spec.grammarTopic,
      desc: `${baseProfile.familyNote} ${safeNum}-darsda "${spec.topic}" mavzusini ${spec.depthNote} o'zlashtiramiz.`,
      formula: spec.grammarFormula,
      tip: spec.grammarTip
    },
    culture: {
      icon: spec.unitCulture.icon,
      title: `${spec.unitCulture.title}: ${spec.scenario} (${safeNum}-Dars • ${spec.cefr})`,
      desc: `${spec.unitCulture.desc} Bugungi "${spec.scenario}" vaziyatida "${leadPhrase}" kabi iboralarni vaziyat ruhiga mos ohangda qo'llash suhbatingizni tabiiy va madaniyatli qiladi.`,
      tips: [
        leadUnitTip,
        `${spec.scenario} holatida "${leadPhrase}"${secondPhrase ? ` hamda "${secondPhrase}"` : ''} iboralarini muloyim ohangda ayting`,
        etiquetteAngles[(safeNum - 1) % etiquetteAngles.length]
      ]
    }
  };

  const usageNotes1 = [
    `"${spec.topic}" mavzusidagi asosiy tayanch ifoda (${spec.cefr})`,
    `${spec.scenario} jarayonida bevosita qo'llaniladigan birlik`,
    `To'g'ri urg'u va ravon ohang bilan aytish mashqi`,
    `Og'zaki nutqda fikrni aniq yetkazuvchi shakl`
  ];
  const usageNotes2 = [
    `${spec.cefr} bosqichida faol ishlatiladigan amaliy birikma`,
    `Jonli suhbat va savol-javobda tayanch qolip vazifasini bajaradi`,
    `Diktor ketidan ovoz chiqarib ikki marta takrorlang`,
    `Yozma va og'zaki muloqotda birdek muhim ibora`
  ];
  const usageNotes3 = [
    `Nutqni tabiiy va bog'langan qilish uchun kalit ibora`,
    `${spec.scenario} vaziyatida fikrni boyituvchi ifoda`,
    `Muloqot madaniyati va uslubiy aniqlik namunasi`,
    `Suhbatda ishonchli va ravon eshitiladigan birikma`
  ];

  const vocabPart1 = translated.v1.map((item, idx) => ({
    target: item.target,
    pron: item.pron,
    uzbek: item.uzbek,
    example: usageNotes1[idx % usageNotes1.length]
  }));

  const vocabPart2 = translated.v2.map((item, idx) => ({
    target: item.target,
    pron: item.pron,
    uzbek: item.uzbek,
    example: usageNotes2[idx % usageNotes2.length]
  }));

  const vocabPart3 = translated.v3.map((item, idx) => ({
    target: item.target,
    pron: item.pron,
    uzbek: item.uzbek,
    example: usageNotes3[idx % usageNotes3.length]
  }));

  const speakers = ['A', 'B', 'A', 'B'];
  const dialogueLines = translated.dl.map((line, idx) => ({
    speaker: speakers[idx],
    avatar: speakers[idx],
    target: line.target,
    pron: line.pron,
    uzbek: line.uzbek
  }));

  // Mini Test — faqat joriy darsning 12 ta yangi iborasidan tuziladi (eski salomlashish so'zlari qatnashmaydi!)
  const qItem1 = vocabPart1[0];
  const qItem2 = vocabPart2[1] || vocabPart2[0];
  const qItem3 = vocabPart3[0] || vocabPart1[2];

  const allLessonVocab = [...vocabPart1, ...vocabPart2, ...vocabPart3];
  const pickDistractors = (correct, offset) => {
    const candidates = allLessonVocab.filter(x => x && x.target !== correct.target && x.uzbek !== correct.uzbek);
    const d1 = candidates[offset % candidates.length] || vocabPart2[2] || vocabPart1[3];
    const d2 = candidates[(offset + 4) % candidates.length] || vocabPart3[2] || vocabPart1[1];
    return [d1, d2];
  };

  const [d1a, d1b] = pickDistractors(qItem1, 2);
  const [d2a, d2b] = pickDistractors(qItem2, 5);
  const [d3a, d3b] = pickDistractors(qItem3, 7);

  const quizQuestions = [
    buildQuizQuestion(
      `1. ${langMeta.name}da "${qItem1.uzbek}" ma'nosini qaysi ifoda bildiradi?`,
      qItem1, d1a, d1b, safeNum, 0
    ),
    buildQuizQuestion(
      `2. "${spec.scenario}" suhbatida "${qItem2.uzbek}" deb qanday aytiladi?`,
      qItem2, d2a, d2b, safeNum, 1
    ),
    buildQuizQuestion(
      `3. "${qItem3.uzbek}" tushunchasining to'g'ri tarjimasi qaysi qatorda berilgan?`,
      qItem3, d3a, d3b, safeNum, 2
    )
  ];

  return {
    blueprint,
    profile,
    vocabPart1,
    vocabPart2,
    vocabPart3,
    dialogueLines,
    quizQuestions
  };
}

async function getEnrichedLessonDatasetAsync(langMeta, lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const spec = getProgressiveLessonSpec(safeNum);
  const translated = await getTranslatedLessonItemsAsync(langMeta, safeNum);
  return _assembleDatasetFromTranslated(langMeta, safeNum, spec, translated);
}

function getEnrichedLessonDataset(langMeta, lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const spec = getProgressiveLessonSpec(safeNum);
  const translated = getTranslatedLessonItemsSync(langMeta, safeNum);
  return _assembleDatasetFromTranslated(langMeta, safeNum, spec, translated);
}

module.exports = {
  getLanguageProfile,
  getEnrichedLessonDataset,
  getEnrichedLessonDatasetAsync
};
