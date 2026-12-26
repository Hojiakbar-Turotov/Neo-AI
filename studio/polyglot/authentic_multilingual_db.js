'use strict';
// main/polyglot/authentic_multilingual_db.js
// 77 ta jahon tili va 21 ta ko'p auditoriyali kurs uchun 1..200 uzviy murakkablashib boruvchi (A1 -> C2),
// tilga xos haqiqiy grammatika, fonetika va rus tili uchun asl rus-lesson-*.js ma'lumotlar bazasi

const fs = require('fs');
const path = require('path');
const { getProgressiveLessonSpec } = require('./progressive_syllabus_200');
const {
  resolveEffectiveLangId,
  getTranslatedLessonItemsAsync,
  getTranslatedLessonItemsSync
} = require('./multilingual_lesson_translator');

// Bosh/kichik harf (uppercase/lowercase) bo'lmagan yozuv tizimlari
const NO_CASE_LANGUAGES = new Set([
  'burmese', 'khmer', 'thai', 'chinese', 'japanese', 'korean',
  'arabic', 'hebrew', 'persian', 'dari', 'urdu', 'pashto', 'uyghur',
  'hindi', 'bengali', 'tamil', 'telugu', 'marathi', 'gujarati',
  'nepali', 'sinhala', 'punjabi', 'amharic', 'georgian'
]);

// Artikl ("the / a / an") tushunchasi bo'lmagan tillar
const NO_ARTICLE_LANGUAGES = new Set([
  'burmese', 'khmer', 'thai', 'vietnamese', 'chinese', 'japanese', 'korean', 'mongolian',
  'russian', 'polish', 'czech', 'slovak', 'ukrainian', 'belarusian', 'serbian', 'croatian', 'bosnian', 'slovenian', 'macedonian',
  'turkish', 'kazakh', 'karakalpak', 'kyrgyz', 'turkmen', 'azerbaijani', 'uyghur', 'tatar', 'bashkir', 'uzbek',
  'finnish', 'estonian', 'lithuanian', 'latvian',
  'georgian', 'armenian', 'hindi', 'bengali', 'tamil', 'telugu', 'marathi', 'gujarati', 'nepali', 'sinhala', 'punjabi',
  'indonesian', 'malay', 'filipino', 'swahili', 'zulu', 'yoruba'
]);

// 12 ta aniq lingvistik oila profillari (har bir tilda o'ziga xos haqiqiy fonetika va sintaksis!)
const FAMILY_PROFILES = {
  turkic: {
    wordOrder: 'SOV',
    formulaPattern: 'Ega + To\'ldiruvchi + Kesim (Fe\'l oxirida)',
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
    wordOrder: 'SVO',
    formulaPattern: 'Ega + Fe\'l + To\'ldiruvchi',
    phonetics: [
      { sound: 'R [ʁ / r]', desc: 'Bo\'g\'iz yoki titroq "R" tovushi', example: 'Fransuzchada yumshoq bo\'g\'izdan, ispanchada tilda jarangdor aytiladi' },
      { sound: 'Burun Unlilari', desc: 'Havoni burun bo\'shlig\'idan chiqarish', example: 'Oxirgi "n/m" harfini alohida bosmasdan, unliga ohang bering' },
      { sound: 'Bog\'lanish (Liaison)', desc: 'So\'zlar o\'rtasida ohangdor ko\'prik', example: 'So\'z oxiridagi undosh keyingi unli bilan ravon ulanadi' },
      { sound: 'Ochiq Unlilar', desc: 'E, I, O, U unlilarini qisqartirmaslik', example: 'Urg\'usiz bo\'g\'inlarni yutib yubormasdan tiniq talaffuz qiling' },
      { sound: 'C / G Yumshashi', desc: 'e/i oldida tovush o\'zgarishi', example: 'I, E oldida mayin, A, O, U oldida qattiq o\'qilishiga diqqat qiling' },
      { sound: 'Savol Intonatsiyasi', desc: 'Gap oxirida ovoz ko\'tarilishi', example: 'So\'roq gaplarda oxirgi bo\'g\'inda ohangni yuqoriga olib chiqing' }
    ],
    familyNote: 'Roman tillarida fe\'l egadan keyin keladi hamda ot-sifatlar jins va sonda moslashadi.'
  },
  germanic: {
    wordOrder: 'SVO',
    formulaPattern: 'Ega + Fe\'l (2-o\'rin) + To\'ldiruvchi',
    phonetics: [
      { sound: 'TH [θ / ð]', desc: 'Til uchini tishlar orasiga qo\'yib chiqarish', example: 'Inglizchada jarangsiz va jarangli farqini saqlang' },
      { sound: 'W vs V', desc: 'Lab shakli va tish-lab teginishi', example: 'Har bir tildagi W/V qoidasini diktor ohangida takrorlang' },
      { sound: 'Umlaut / Schwa', desc: 'Yumshoq va qisqa unli tovushlar', example: 'Urg\'usiz bo\'g\'inlarni yengil va erkin ayting' },
      { sound: 'Unli Uzunligi', desc: 'Cho\'ziq va qisqa unli farqi', example: 'Unli davomiyligi so\'z ma\'nosini o\'zgartirishi mumkin' },
      { sound: 'Aspiratsiya', desc: 'P, T, K boshida yengil nafas', example: 'Urg\'uli bo\'g\'in boshida yengil havo zarbi bilan chiqaring' },
      { sound: 'Qo\'shma Urg\'u', desc: 'Birinchi qismga kuchliroq bosim', example: 'Qo\'shma so\'zlarda asosiy o\'zakni tiniqroq ajratib ko\'rsating' }
    ],
    familyNote: 'German tillarida gapda so\'z tartibi (SVO va kesimning 2-o\'rni) qat\'iy ma\'no tashiydi.'
  },
  slavic: {
    wordOrder: 'SVO',
    formulaPattern: 'Ega + Fe\'l + To\'ldiruvchi (Kelishik bilan)',
    phonetics: [
      { sound: 'Yumshoq / Qattiq', desc: 'Undoshlarning juft talaffuz tizimi', example: 'Keyingi unliga qarab undosh mayin yoki qattiq aytiladi' },
      { sound: 'Ko\'chuvchan Urg\'u', desc: 'Urg\'u ma\'no va shaklni belgilaydi', example: 'Urg\'uli bo\'g\'inni cho\'ziqroq va tiniqroq talaffuz qiling' },
      { sound: 'Ж / Ч / Ш / Щ', desc: 'Aniq artikulyatsiyali shovqinli undoshlar', example: 'Har bir bo\'g\'inni dona-dona qilib mashq qiling' },
      { sound: 'Reduksiya', desc: 'Urg\'usiz unli yumshashi (masalan, O -> A)', example: 'Urg\'udan uzoq bo\'lgan unli yumshoqroq eshitiladi' },
      { sound: 'Jarangsizlashuv', desc: 'So\'z oxirida b->p, d->t, v->f, g->k', example: 'Jarangli undosh so\'z oxirida jarangsiz juftiga aylanadi' },
      { sound: 'Undosh Zanjiri', desc: 'Yonma-yon undoshlarni ravon aytish', example: 'Ortiqcha unli qo\'shmasdan bir nafasda bog\'lab ayting' }
    ],
    familyNote: 'Slavyan tillarida kelishik qo\'shimchalari, fe\'l turi va 3 ta grammatik jins moslashuvi muhim o\'rin tutadi.'
  },
  east_asian: {
    wordOrder: 'SOV / SVO',
    formulaPattern: 'Ega + Vaqt/Joy + To\'ldiruvchi + Fe\'l',
    phonetics: [
      { sound: 'Ton / Ohang', desc: 'Ovoz baland-pastligi ma\'noni o\'zgartiradi', example: 'Diktor ohangini eshitib xuddi shu balandlikda takrorlang' },
      { sound: 'Aspiratsiya', desc: 'Nafasli va nafassiz juftliklar', example: 'Kuchli va yengil nafasli undoshlarga diqqat qiling' },
      { sound: 'Tekis Ritm', desc: 'Har bir bo\'g\'in aniq va ravon aytiladi', example: 'Belgi va transkripsiyani birga kuzatib o\'qing' },
      { sound: '-n / -ng Farqi', desc: 'Til uchi va tomoq orqasi yopilishi', example: 'Bo\'g\'in oxiridagi burun tovushlarini aralashtirmang' },
      { sound: 'Mora / Juft Ritm', desc: 'Bo\'g\'inlar teng vaqtni egallaydi', example: 'So\'zlarni shoshilmasdan bir maromda talaffuz qiling' },
      { sound: 'Yumshoq R/L', desc: 'Til uchini tanglayga yengil tekkizish', example: 'Qattiq "R" bosmasdan yengil va silliq tovush chiqaring' }
    ],
    familyNote: 'Sharqiy Osiyo tillarida hurmat darajalari, tasniflovchilar va grammatik yuklamalar gap mazmunini boshqaradi.'
  },
  southeast_asian: {
    wordOrder: 'SOV / SVO',
    formulaPattern: 'Ega + To\'ldiruvchi + Fe\'l + Hurmat Yuklamasi',
    phonetics: [
      { sound: 'Ton Tizimi', desc: 'Yuqori, past va pasayuvchi ohanglar', example: 'Bir xil yozilgan bo\'g\'in ohangiga qarab butunlay boshqa ma\'no beradi' },
      { sound: 'Nafasli Undosh', desc: 'Nafas zarbi bilan chiqadigan tovushlar', example: 'p/ph, t/th, k/kh juftliklarini aniq ajratib talaffuz qiling' },
      { sound: 'Yopiq Bo\'g\'in', desc: 'So\'z oxiridagi qisqa to\'xtalish', example: 'Oxirgi bo\'g\'inni cho\'zmasdan, qisqa va ravon yakunlang' },
      { sound: 'Hurmat Yuklamasi', desc: 'Gap oxiridagi muloyim qo\'shimchalar', example: 'Suhbatdoshga ehtirom uchun gap oxiridagi yumshoq yuklamani saqlang' },
      { sound: 'Yozuv / Alifbo', desc: 'Abugida (bo\'g\'inli) an\'anaviy yozuv', example: 'Ushbu tilda katta va kichik harf farqi bo\'lmaydi' },
      { sound: 'Yumshoq Ritm', desc: 'Bo\'g\'inlarni bir-biriga bog\'lab aytish', example: 'Diktor ortidan ohang balandligini aynan qaytaring' }
    ],
    familyNote: 'Janubi-Sharqiy Osiyo tillarida ohang (ton), hurmat yuklamalari va gap oxiri ko\'rsatkichlari asosiy rol o\'ynaydi.'
  },
  austronesian: {
    wordOrder: 'SVO',
    formulaPattern: 'Ega + Fe\'l + To\'ldiruvchi',
    phonetics: [
      { sound: 'Ochiq Unlilar', desc: 'a, e, i, o, u tiniq talaffuz qilinadi', example: 'Unlilar yozilganidek qisqa va aniq o\'qiladi' },
      { sound: 'NG / NY', desc: 'Yumshoq burun undoshlari', example: '"ng" va "ny" birikmalarini bitta ravon tovush sifatida ayting' },
      { sound: 'Urg\'u Muvozanati', desc: 'Odatda oxirdan bitta oldingi bo\'g\'inda', example: 'So\'zlarni sokin va bir tekis ohangda talaffuz qiling' },
      { sound: 'C = "ch"', desc: 'Harf birikmalarining aniq qoidasi', example: 'Indonez va malay tillarida "c" harfi "ch" kabi yumshoq o\'qiladi' },
      { sound: 'Affikslar', desc: 'Old va orqa qo\'shimchalar ritmi', example: 'O\'zak va qo\'shimchani uzluksiz bitta so\'z sifatida bog\'lang' },
      { sound: 'Takror So\'zlar', desc: 'Ko\'plik va urg\'u uchun takrorlanish', example: 'Takroriy so\'zlarni bir maromda va aniq pauzasiz ayting' }
    ],
    familyNote: 'Avstroneziya tillarida fe\'l zamonga qarab tuslanmaydi — ma\'no vaqt ravishlari va qo\'shimchalar bilan beriladi.'
  },
  uralic_baltic: {
    wordOrder: 'SVO',
    formulaPattern: 'Ega + Fe\'l + To\'ldiruvchi (Kelishik qo\'shimchasi bilan)',
    phonetics: [
      { sound: 'Cho\'ziq / Qisqa', desc: 'Unli va undosh uzunligi ma\'no farqlaydi', example: 'Qo\'shaloq harflarni ikki barobar cho\'ziqroq talaffuz qiling' },
      { sound: '1-bo\'g\'in Urg\'usi', desc: 'Urg\'u ko\'pincha birinchi bo\'g\'inga tushadi', example: 'Fin, eston va venger tillarida urg\'uni so\'z boshida saqlang' },
      { sound: 'Unli Uyg\'unligi', desc: 'Old va orqa unlilar muvozanati', example: 'Ö, Ü, Ä tovushlarini lab va til uyg\'unligida ayting' },
      { sound: 'Diftonglar', desc: 'Ikki unlining silliq qo\'shilishi', example: 'Yonma-yon unlilarni bitta ohangda ravon bog\'lang' },
      { sound: 'Kelishik Oxiri', desc: 'So\'z oxiridagi qo\'shimchalar aniqligi', example: 'Kelishik o\'zgarishini yutib yubormasdan aniq tugating' },
      { sound: 'Intonatsiya', desc: 'Xotirjam va ravon jumla ohangi', example: 'Savol va darak gaplarda urg\'u pasayishiga diqqat qiling' }
    ],
    familyNote: 'Ural va Boltiq tillarida boy kelishik qo\'shimchalari predloglar o\'rnini bosib, gap ma\'nosini aniq ifodalaydi.'
  },
  caucasian_hellenic_celtic: {
    wordOrder: 'SVO / VSO',
    formulaPattern: 'Ega + Fe\'l + To\'ldiruvchi (yoki Fe\'l + Ega)',
    phonetics: [
      { sound: 'Aniq Undosh', desc: 'Har bir undosh toza artikulyatsiyada', example: 'Undoshlar qatorlashuvida ortiqcha unli qo\'shmasdan ayting' },
      { sound: 'Urg\'uli Bo\'g\'in', desc: 'Urg\'u belgisi so\'z ma\'nosini ajratadi', example: 'Urg\'uli bo\'g\'inga aniq bosim berib, qolganini ravon o\'qing' },
      { sound: 'Ochiq Unli', desc: 'Unlilar yorqin va toza chiqariladi', example: 'Bo\'g\'inlar orasida uzilishsiz ohista bog\'lang' },
      { sound: 'O\'ziga Xos Yozuv', desc: 'Grek, gruzin yoki arman alifbosi', example: 'Har bir belgini ovoz bilan bog\'lab yodlash eng tez usuldir' },
      { sound: 'Kelishik / Ko\'makchi', desc: 'So\'z shakli bog\'liqligini saqlash', example: 'Gapdagi ega va to\'ldiruvchi vazifasini qo\'shimchadan biling' },
      { sound: 'Ohangdor Ritm', desc: 'Tabiiy savol va javob intonatsiyasi', example: 'Diktorning so\'roq va ta\'kid ohangini takrorlang' }
    ],
    familyNote: 'Ushbu tillar boy morfologiya, o\'ziga xos alifbo/fonetika va aniq urg\'u tizimi bilan ajralib turadi.'
  },
  african: {
    wordOrder: 'SVO',
    formulaPattern: 'Ega (Sinf prefiksi) + Zamon + Fe\'l + To\'ldiruvchi',
    phonetics: [
      { sound: 'Sinf Prefiksi', desc: 'Old qo\'shimchalar so\'zlarni bog\'laydi', example: 'Ot va fe\'ldagi bosh prefikslarni bir-biriga uyg\'un talaffuz qiling' },
      { sound: 'Toza Unlilar', desc: 'a, e, i, o, u qisqa va ravon', example: 'Har bir unlini bir tekis va aniq ayting' },
      { sound: 'NG / MB / ND', desc: 'Burun tovushi bilan boshlanuvchi undosh', example: 'Ikki harfni birlashtirib, uzilishsiz talaffuz qiling' },
      { sound: 'Ton / Urg\'u', desc: 'Ohang balandligi va ritmik urg\'u', example: 'Diktor ovoz balandligini kuzatib takrorlang' },
      { sound: 'Bo\'g\'in Aniqligi', desc: 'Ko\'pchilik bo\'g\'inlar unli bilan tugaydi', example: 'Har bir bo\'g\'inni aniq va ohangdor chiqaring' },
      { sound: 'Muloqot Ohangi', desc: 'Samimiy va iliq salomlashuv intonatsiyasi', example: 'Hurmat va samimiylikni ovoz ohangida ifodalang' }
    ],
    familyNote: 'Afrika tillarida (Suaxili, Zulu, Yoruba, Amxar) prefikslar, o\'zak uyg\'unligi va ohang muhim o\'rin tutadi.'
  },
  indic: {
    wordOrder: 'SOV',
    formulaPattern: 'Ega + To\'ldiruvchi + Fe\'l (oxirida)',
    phonetics: [
      { sound: 'Aspiratsiya', desc: 'Nafasli (kh, gh, th, bh) va nafassiz', example: 'Nafas zarbi bilan aytish so\'z ma\'nosini butunlay o\'zgartiradi' },
      { sound: 'Retrofleks', desc: 'Til uchini tanglayga biroz qayirish', example: 'Yumshoq (dental) va qattiq (retrofleks) tovushlarni ajrating' },
      { sound: 'Burun Unli', desc: 'Chuqur burun orqali unli ohang', example: 'Unlini burun bo\'shlig\'i orqali mayin cho\'zib chiqaring' },
      { sound: 'Postpozitsiya', desc: 'Ko\'makchilar otdan keyin keladi', example: 'O\'zbek tilidagi kabi ko\'makchi so\'z ot ortidan qo\'yiladi' },
      { sound: 'Abugida Yozuvi', desc: 'Unli belgili bo\'g\'inli alifbo', example: 'Ushbu yozuvlarda katta-kichik harf farqi bo\'lmaydi' },
      { sound: 'Hurmat Shakli', desc: 'Siz / Sen va ehtirom darajalari', example: 'Kattalar va notanishlar bilan hurmat shaklidan foydalaning' }
    ],
    familyNote: 'Hindiston va Janubiy Osiyo tillarida gap tuzilishi o\'zbek tiliga yaqin (Ega + To\'ldiruvchi + Kesim).'
  },
  semitic_iranian: {
    wordOrder: 'SVO / VSO / SOV',
    formulaPattern: 'Ega + To\'ldiruvchi / Fe\'l + Hurmat Qolipi',
    phonetics: [
      { sound: 'Bo\'g\'iz Tovushlari', desc: 'Tomoq va bo\'g\'izdan chiqadigan undoshlar', example: 'Bo\'g\'izni zo\'riqtirmasdan erkin nafas bilan chiqaring' },
      { sound: 'Cho\'ziq / Qisqa', desc: 'Unli uzunligi o\'zak ma\'nosini belgilaydi', example: 'Cho\'ziq unlilarni ikki barobar davomliroq talaffuz qiling' },
      { sound: 'Tashdid', desc: 'Ikkilangan undoshni aniq urg\'ulash', example: 'Ikkilangan tovushda kichik to\'xtalish qilib ma\'noni saqlang' },
      { sound: 'Qalin / Ingichka', desc: 'Emfatik undoshlar unli tusini o\'zgartiradi', example: 'Undosh ortidagi "A" ba\'zan "O" ga moyil eshitiladi' },
      { sound: 'Izofa / Egalik', desc: 'Otlarni bog\'lashning maxsus qoliplari', example: 'So\'z birikmalarini yaxlit ohang zanjirida ayting' },
      { sound: 'Vaqf / Pauza', desc: 'Gap oxiridagi sokin yakun qoidasi', example: 'Jumla tugashida oxirgi qisqa unli ohangini yengil pasaytiring' }
    ],
    familyNote: 'Samiy va Eroniy tillarda boy o\'zakdosh shakllar, egalik tizimi va hurmat qoliplari yetakchilik qiladi.'
  }
};

function detectPhraseArticulationHint(phraseText, langMeta) {
  const s = String(phraseText || '');
  const low = s.toLowerCase();
  const id = resolveEffectiveLangId(langMeta);
  if (id === 'english') {
    if (/\b(the|this|that|there|they|with|father|mother|other|then)\b/i.test(low)) {
      return 'Jarangli "TH" (til uchini tish orasiga qo\'yib chiqariladi)';
    }
    if (/th/i.test(low)) {
      return 'Jarangsiz "TH" (tish orasidan yengil havo chiqaring, "s" demang)';
    }
    if (/[wv]/i.test(low)) return '"W" (yumaloq lab) va "V" (tish-lab) farqini saqlang';
  }
  if (id === 'german' && /[äöüß]/i.test(s)) return 'Umlaut/Maxsus harf: lablarni doira qilib mayin ayting';
  if (['french', 'spanish', 'italian', 'portuguese'].includes(id) && /[éèêàâçñ]/i.test(s)) {
    return 'Diakritik urg\'u va bo\'g\'inlararo silliq ohang';
  }
  if (['burmese', 'thai', 'khmer'].includes(id)) {
    return 'Ton (ohang) balandligi va gap oxiridagi hurmat yuklamasiga e\'tibor bering';
  }
  if (id === 'russian') {
    return 'Urg\'uli bo\'g\'inni aniq bosing, urg\'usiz "о" ni yumshoq talaffuz qiling';
  }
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
  if (rotatedRule) cards.push(rotatedRule);
  if (spec && spec.stagePhonetic) cards.push(spec.stagePhonetic);
  return cards.slice(0, 4);
}

function getLanguageProfile(langMeta = {}) {
  const cat = langMeta.cat || '';
  const id = resolveEffectiveLangId(langMeta);

  if (cat === 'turkic' || ['turkish', 'kazakh', 'karakalpak', 'kyrgyz', 'turkmen', 'azerbaijani', 'uyghur', 'tatar', 'bashkir', 'uzbek'].includes(id)) {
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
  if (['chinese', 'japanese', 'korean', 'mongolian'].includes(id)) {
    return FAMILY_PROFILES.east_asian;
  }
  if (['burmese', 'khmer', 'thai', 'vietnamese'].includes(id)) {
    return FAMILY_PROFILES.southeast_asian;
  }
  if (['indonesian', 'malay', 'filipino'].includes(id)) {
    return FAMILY_PROFILES.austronesian;
  }
  if (['finnish', 'hungarian', 'estonian', 'lithuanian', 'latvian'].includes(id)) {
    return FAMILY_PROFILES.uralic_baltic;
  }
  if (['georgian', 'armenian', 'greek', 'albanian', 'irish'].includes(id)) {
    return FAMILY_PROFILES.caucasian_hellenic_celtic;
  }
  if (['swahili', 'zulu', 'yoruba', 'amharic'].includes(id)) {
    return FAMILY_PROFILES.african;
  }
  if (['hindi', 'bengali', 'tamil', 'telugu', 'marathi', 'gujarati', 'nepali', 'sinhala', 'punjabi'].includes(id)) {
    return FAMILY_PROFILES.indic;
  }
  return FAMILY_PROFILES.semitic_iranian;
}

const ENGLISH_GRAMMAR_TOKENS_RE = /\b(am\/is\/are|there is|there are|present simple|present continuous|present perfect|past simple|past continuous|past perfect|future simple|future continuous|do\s*\/\s*does|don't|doesn't|my name is|i am from|how old|what time|o'clock|would like|how much|work as|work in|it is|have\s*\/\s*has|going to|used to|passive voice|gerund|infinitive|modal|conditional|reported speech|relative clause|question tag|phrasal|in order to|so as to|wear|put on|may i|can\s*\+\s*v|want to|need to|like\s*\/\s*enjoy|feel\s*\+|was\s*\/\s*were|for\s*\/\s*since|to be|either|neither|unless|although|despite|however|whereas|furthermore|nevertheless|first,\s*then,\s*after that|this\s*\/\s*that|these\s*\/\s*those|mine\s*\/\s*yours|by\s*\/\s*take|hurts|have a headache|subject|verb|object|-ing|-ed|-s)\b/i;
const ENGLISH_QUOTED_PREPS_RE = /"(on|in|at|by|the|a|an|is|are|am|do|does|did|have|has|had|will|would|can|could|should|must|to|for|since|from|wear|put on|make|let|get|if|unless|wish|used to|there is|there are|it is|i would like|how much|work as|work in|in order to|so as to|may i)"/i;

function containsEnglishGrammarLeak(str) {
  const s = String(str || '');
  if (!s) return false;
  if (ENGLISH_GRAMMAR_TOKENS_RE.test(s) || ENGLISH_QUOTED_PREPS_RE.test(s)) return true;
  if (/\b(the|this|that|there|here|with|from|into|about|which|what|where|when|why|how|should|could|would|must|have|has|had|been|being|doing|going|eat|balanced|meals|high|energy)\b/i.test(s)) return true;
  return false;
}

function adaptGrammarForLanguage(langMeta, safeNum, spec, translated, baseProfile) {
  const effectiveLangId = resolveEffectiveLangId(langMeta);
  const langName = (langMeta && (langMeta.shortName || langMeta.name)) || 'Xorijiy til';

  if (effectiveLangId === 'english') {
    return {
      topic: spec.grammarTopic,
      formula: spec.grammarFormula,
      tip: spec.grammarTip
    };
  }

  // 1. Clean grammarTopic: remove parenthetical/quoted English rules or synthesize clean Uzbek title
  let cleanTopic = String(spec.grammarTopic || '')
    .replace(/\([^)]*[a-zA-Z]{2,}[^)]*\)/g, '')
    .replace(/"[^"]*[a-zA-Z][^"]*"/g, '')
    .replace(/'[^']*[a-zA-Z][^']*'/g, '')
    .replace(/:\s*$/, '')
    .replace(/\s+bilan\s*,\s*/gi, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    !cleanTopic ||
    cleanTopic.length < 8 ||
    containsEnglishGrammarLeak(cleanTopic) ||
    /(^|[\s,(])(va|yoki|bilan|va\s+boshqa)$/i.test(cleanTopic) ||
    /\b(bosh harf|artikl)\b/i.test(cleanTopic) && (NO_CASE_LANGUAGES.has(effectiveLangId) || NO_ARTICLE_LANGUAGES.has(effectiveLangId))
  ) {
    cleanTopic = `${spec.topic} — ${langName} Grammatik Qoliplari`;
  }
  cleanTopic = cleanTopic.replace(/\s*[-–:,]+\s*$/, '').replace(/^\s*[-–:,]+\s*/, '').trim();
  if (/^\s*bilan\b|\bbilan\s*$/i.test(cleanTopic) || /\s{2,}/.test(cleanTopic)) {
    cleanTopic = `${spec.topic} (${langName})`;
  }

  // 2. Language-authentic formula using actual translated target-language phrase from THIS lesson!
  const samplePhrase = (translated && translated.v1 && translated.v1[0] && translated.v1[0].target) || '';
  const formula = samplePhrase
    ? `[${baseProfile.formulaPattern}]  •  Namuna: ${samplePhrase}`
    : `[${baseProfile.formulaPattern}]`;

  // 3. Language-authentic tip — NEVER let English rules or wrong script rules leak!
  let tip = String(spec.grammarTip || '').trim();
  const hasWrongCaseRule = NO_CASE_LANGUAGES.has(effectiveLangId) && /bosh harf|kichik harf|katta harf/i.test(tip);
  const hasWrongArticleRule = NO_ARTICLE_LANGUAGES.has(effectiveLangId) && /\bartikl/i.test(tip);
  if (!tip || containsEnglishGrammarLeak(tip) || hasWrongCaseRule || hasWrongArticleRule) {
    if (effectiveLangId === 'burmese') {
      tip = `Birma tilida katta-kichik harf va artikl yo'q; asosiy fe'l gap oxirida keladi va muloyimlik uchun "ပါ" (pa/ba) yuklamasi qo'shiladi.`;
    } else if (NO_CASE_LANGUAGES.has(effectiveLangId)) {
      tip = `${langName}da katta-kichik harf farqi bo'lmaydi. Gap qurilishida "${baseProfile.formulaPattern}" tartibi va hurmat ohangiga rioya qiling.`;
    } else if (baseProfile.wordOrder === 'SOV') {
      tip = `${langName}da asosiy fe'l odatda gap oxirida keladi. Yangi iboralarni tayanch qolip bilan birga ovoz chiqarib mashq qiling.`;
    } else {
      tip = `${langName}da "${baseProfile.formulaPattern}" tartibini saqlang va so'z oxiridagi shakllarni aniq talaffuz qiling.`;
    }
  }

  return { topic: cleanTopic, formula, tip };
}

function isPlaceholderRussianItem(txt) {
  const s = String(txt || '');
  return !s || /пример\s*1:|sifatlarning qiyosiy|namunaviy misol/i.test(s) || !/[а-яА-ЯёЁ]/.test(s);
}

// Rus tili uchun main/russian/lessons/rus-lesson-XX.js ichidan HAQIQIY ruscha lug'at, dialog va qoidani chiqarish
function extractAuthenticRussianDataset(safeNum, langMeta) {
  const pad2 = String(safeNum).padStart(2, '0');
  const candidates = [
    path.join(__dirname, '..', 'russian', 'lessons', `rus-lesson-${pad2}.js`),
    path.join(__dirname, '..', 'russian', 'lessons', `rus-lesson-${safeNum}.js`),
    path.join(__dirname, '..', '..', 'russian', 'lessons', `rus-lesson-${pad2}.js`),
    path.join(__dirname, '..', '..', 'russian', 'lessons', `rus-lesson-${safeNum}.js`)
  ];
  const lessonFile = candidates.find(p => fs.existsSync(p));
  if (!lessonFile) return null;

  let mod = null;
  try {
    delete require.cache[require.resolve(lessonFile)];
    mod = require(lessonFile);
  } catch (e) {
    return null;
  }
  if (!mod || !Array.isArray(mod.slides) || mod.slides.length < 5) return null;

  const gridItems = [];
  const dialogueRows = [];
  const comparisonPairs = [];
  let ruleNote = '';
  let ruleSubtitle = '';

  for (const s of mod.slides) {
    if (s.layout === 'pictogram-grid' && Array.isArray(s.items)) {
      for (const it of s.items) {
        if (it && !isPlaceholderRussianItem(it.ru) && it.uz) {
          gridItems.push({
            target: String(it.ru).trim(),
            pron: String(it.trans || '').replace(/^\[|\]$/g, '').trim(),
            uzbek: String(it.uz).trim(),
            example: it.badge ? `${it.badge} — ${mod.category || 'Rus tili'} amaliy ifodasi` : 'Rus tili jonli nutq birikmasi'
          });
        }
      }
    }
    if (s.layout === 'dialogue' && Array.isArray(s.dialogues || s.lines)) {
      for (const d of (s.dialogues || s.lines)) {
        const ruTxt = String(d.ru || d.text || d.target || '').trim();
        const uzRaw = String(d.uz || d.tr || d.uzbek || '').trim();
        const uzTxt = uzRaw.replace(/^\[|\]$/g, '').trim();
        if (ruTxt && /[а-яА-ЯёЁ]/.test(ruTxt) && !/пример\s*1:/i.test(ruTxt) && uzTxt) {
          dialogueRows.push({
            speaker: /B|2|👩|Б/i.test(String(d.speaker || '')) ? 'B' : 'A',
            avatar: /B|2|👩|Б/i.test(String(d.speaker || '')) ? 'B' : 'A',
            target: ruTxt,
            pron: String(d.trans || d.pron || '').replace(/^\[|\]$/g, '').trim(),
            uzbek: uzTxt
          });
        }
      }
    }
    if (s.layout === 'comparison' && Array.isArray(s.pairs)) {
      if (!ruleNote && s.note) ruleNote = String(s.note).replace(/\[RU\]\s*/g, '').trim();
      if (!ruleSubtitle && s.subtitle) ruleSubtitle = String(s.subtitle).trim();
      for (const pr of s.pairs) {
        if (pr && pr.left && pr.right) comparisonPairs.push(pr);
      }
    }
  }

  // Deduplicate vocab items by target
  const seenTargets = new Set();
  const uniqueVocab = gridItems.filter(it => {
    const k = it.target.toLowerCase();
    if (seenTargets.has(k)) return false;
    seenTargets.add(k);
    return true;
  });

  if (uniqueVocab.length < 8 || dialogueRows.length < 2) {
    return null; // Placeholder or incomplete lesson file -> fall back to translated Russian syllabus
  }

  // Guarantee 12 vocab items (3x4)
  while (uniqueVocab.length < 12) {
    uniqueVocab.push(uniqueVocab[uniqueVocab.length % gridItems.length]);
  }
  const vocabPart1 = uniqueVocab.slice(0, 4);
  const vocabPart2 = uniqueVocab.slice(4, 8);
  const vocabPart3 = uniqueVocab.slice(8, 12);
  const dialogueLines = dialogueRows.slice(0, 6);

  const cefrMatch = String(mod.level || 'A1').match(/\b(A1|A2|B1|B2|C1|C2)\b/i);
  const cefr = cefrMatch ? cefrMatch[1].toUpperCase() : (safeNum <= 35 ? 'A1' : safeNum <= 80 ? 'A2' : safeNum <= 120 ? 'B1' : safeNum <= 160 ? 'B2' : 'C1');
  const spec = getProgressiveLessonSpec(safeNum);
  const baseProfile = getLanguageProfile(langMeta);

  const pairFormula = comparisonPairs
    .filter(pr => /[а-яА-ЯёЁ]/.test(pr.left) && /[а-яА-ЯёЁ]/.test(pr.right))
    .slice(0, 2)
    .map(pr => `${pr.left} ↔ ${pr.right}`)
    .join('  |  ');

  const blueprint = {
    lessonNumber: safeNum,
    cefr,
    levelLabel: mod.level || spec.levelLabel,
    depthNote: spec.depthNote,
    unitIndex: spec.unitIndex,
    visualThemeId: spec.visualThemeId,
    topic: mod.title || spec.topic,
    focus: ruleSubtitle || mod.subtitle || `${mod.category || 'Rus tili'} amaliy qoidalari`,
    grammarTopic: mod.title || `${mod.category || 'Rus tili'} Grammatikasi`,
    grammarFormula: pairFormula || `[${baseProfile.formulaPattern}]  •  Namuna: ${vocabPart1[0].target}`,
    grammarTip: ruleNote || `Rus tilida kelishik qo'shimchalari va urg'uli bo'g'inni aniq talaffuz qiling.`,
    scenario: `${mod.category || 'Rus tili'} bo'yicha jonli muloqot`
  };

  const phonetics = buildLessonPhoneticCards(langMeta, safeNum, spec, vocabPart1, vocabPart2, baseProfile);
  const profile = {
    phonetics,
    grammarRule: {
      title: blueprint.grammarTopic,
      desc: `${baseProfile.familyNote} ${safeNum}-darsda "${blueprint.topic}" mavzusini real ruscha misollar va dialog orqali chuqur o'rganamiz.`,
      formula: blueprint.grammarFormula,
      tip: blueprint.grammarTip
    },
    culture: {
      icon: '🇷🇺',
      title: `Rus Tili Nutq Madaniyati: ${blueprint.topic} (${safeNum}-Dars • ${cefr})`,
      desc: `Rus tilida "${blueprint.topic}" mavzusini rasmiy va kundalik uslubda to'g'ri qo'llash savodli muloqot garovidir.`,
      tips: [
        `Rasmiy suhbatda hurmat shakli ("Вы") va to'liq qo'shimchalarni saqlang`,
        `"${vocabPart1[0].target}" va "${vocabPart2[0].target}" kabi iboralarni urg'usi bilan takrorlang`,
        `So'z oxiridagi kelishik qo'shimchasini yutib yubormasdan aniq tugating`
      ]
    }
  };

  const allVocab = [...vocabPart1, ...vocabPart2, ...vocabPart3];
  const pickDistractors = (correct, offset) => {
    const cands = allVocab.filter(x => x.target !== correct.target && x.uzbek !== correct.uzbek);
    return [cands[offset % cands.length] || vocabPart2[2], cands[(offset + 4) % cands.length] || vocabPart3[1]];
  };
  const q1 = vocabPart1[0];
  const q2 = vocabPart2[1] || vocabPart2[0];
  const q3 = vocabPart3[0] || vocabPart1[2];
  const [d1a, d1b] = pickDistractors(q1, 2);
  const [d2a, d2b] = pickDistractors(q2, 5);
  const [d3a, d3b] = pickDistractors(q3, 7);

  return {
    isAuthenticRussian: true,
    blueprint,
    profile,
    vocabPart1,
    vocabPart2,
    vocabPart3,
    dialogueLines,
    quizQuestions: [
      buildQuizQuestion(`1. Rus tilida "${q1.uzbek}" ma'nosini qaysi ifoda bildiradi?`, q1, d1a, d1b, safeNum, 0),
      buildQuizQuestion(`2. "${blueprint.topic}" mavzusida "${q2.uzbek}" deb qanday aytiladi?`, q2, d2a, d2b, safeNum, 1),
      buildQuizQuestion(`3. "${q3.uzbek}" tushunchasining to'g'ri tarjimasi qaysi qatorda berilgan?`, q3, d3a, d3b, safeNum, 2)
    ]
  };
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
  const adaptedGrammar = adaptGrammarForLanguage(langMeta, safeNum, spec, translated, baseProfile);

  const blueprint = {
    lessonNumber: safeNum,
    cefr: spec.cefr,
    levelLabel: spec.levelLabel,
    depthNote: spec.depthNote,
    unitIndex: spec.unitIndex,
    visualThemeId: spec.visualThemeId,
    topic: spec.topic,
    focus: spec.focus,
    grammarTopic: adaptedGrammar.topic,
    grammarFormula: adaptedGrammar.formula,
    grammarTip: adaptedGrammar.tip,
    scenario: spec.scenario
  };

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
      title: adaptedGrammar.topic,
      desc: `${baseProfile.familyNote} ${safeNum}-darsda "${spec.topic}" mavzusini ${spec.depthNote} o'zlashtiramiz.`,
      formula: adaptedGrammar.formula,
      tip: adaptedGrammar.tip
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
    isAuthenticRussian: false,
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
  const effectiveLangId = resolveEffectiveLangId(langMeta);
  if (effectiveLangId === 'russian') {
    const authentic = extractAuthenticRussianDataset(safeNum, langMeta);
    if (authentic) return authentic;
  }
  const spec = getProgressiveLessonSpec(safeNum);
  const translated = await getTranslatedLessonItemsAsync(langMeta, safeNum);
  return _assembleDatasetFromTranslated(langMeta, safeNum, spec, translated);
}

function getEnrichedLessonDataset(langMeta, lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const effectiveLangId = resolveEffectiveLangId(langMeta);
  if (effectiveLangId === 'russian') {
    const authentic = extractAuthenticRussianDataset(safeNum, langMeta);
    if (authentic) return authentic;
  }
  const spec = getProgressiveLessonSpec(safeNum);
  const translated = getTranslatedLessonItemsSync(langMeta, safeNum);
  return _assembleDatasetFromTranslated(langMeta, safeNum, spec, translated);
}

module.exports = {
  getLanguageProfile,
  adaptGrammarForLanguage,
  containsEnglishGrammarLeak,
  extractAuthenticRussianDataset,
  getEnrichedLessonDataset,
  getEnrichedLessonDatasetAsync
};
