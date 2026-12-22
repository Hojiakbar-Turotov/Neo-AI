'use strict';
// main/polyglot/progressive_syllabus_200.js
// 1 dan 200 gacha (A1 -> A2 -> B1 -> B2 -> C1 -> C2) 100% takrorlanmas, uzviy murakkablashib boruvchi o'quv dasturi

const { LESSONS_1_TO_50 } = require('./progressive_syllabus_part1a');
const { LESSONS_51_TO_100 } = require('./progressive_syllabus_part1b');
const { LESSONS_101_TO_150 } = require('./progressive_syllabus_part2a');
const { LESSONS_151_TO_200 } = require('./progressive_syllabus_part2b');

const ALL_RAW_LESSONS = [
  ...LESSONS_1_TO_50,
  ...LESSONS_51_TO_100,
  ...LESSONS_101_TO_150,
  ...LESSONS_151_TO_200
];

const CEFR_LABELS = {
  A1: "A1 Boshlang'ich Bosqich",
  A2: "A2 Tayanch Bosqich",
  B1: "B1 Mustaqil O'rta Bosqich",
  B2: "B2 Yuqori O'rta Bosqich",
  C1: "C1 Ilg'or Akademik Bosqich",
  C2: "C2 Mukammal Til Ustasi"
};

const CEFR_DEPTH_NOTES = {
  A1: "sodda va aniq tayanch qoliplar asosida",
  A2: "kundalik hayotiy vaziyatlar va bog'langan gaplar orqali",
  B1: "erkin fikr bildirish, sabab-oqibat va amaliy muloqot darajasida",
  B2: "kasbiy ravonlik, tahliliy dalillar va tabiiy iboralar yordamida",
  C1: "akademik uslub, diplomatik nutq va murakkab sintaksis asosida",
  C2: "ona tilidek uslubiy nafosat, ritorika va yuksak mahorat darajasida"
};

// 20 ta mavzuiy modul (har 10 ta darsda yangi madaniy kontekst va vizual ohang!)
const UNIT_CULTURAL_CONTEXTS = [
  {
    icon: '🤝',
    title: 'Muloqotni Boshlash va Tanishuv Etikasi',
    desc: 'Yangi insonlar bilan tanishganda samimiy ohang, aniq talaffuz va suhbatdoshga ehtirom bildirish ilk ijobiy taassurotning kalitidir.',
    tips: ['Rasmiy vaziyatlarda to\'liq murojaat shaklini tanlang', 'Ism va mamlakat nomlarini aniq urg\'u bilan talaffuz qiling']
  },
  {
    icon: '🏡',
    title: 'Xonadon, Dasturxon va Kundalik Turmush Odobi',
    desc: 'Har bir xalqda uyga mehmonga borish, dasturxon atrofida suhbatlashish va mezbonga minnatdorchilik bildirishning o\'ziga xos go\'zal qoidalari bor.',
    tips: ['Taom yoki choy taklif qilinganda muloyim javob qaytaring', 'Mezbonning xonadoni va mehnatini iliq so\'z bilan e\'tirof eting']
  },
  {
    icon: '🧭',
    title: 'Shahar Muhiti, Vaqt va Jamoat Joylarida Muomala',
    desc: 'Transportda, do\'konda yoki ko\'chada yo\'l so\'raganda qisqa uzr iborasi bilan murojaat boshlash barcha madaniyatlarda yuqori baholanadi.',
    tips: ['Notanish insonga murojaat qilishdan oldin muloyim kirish so\'zini ayting', 'Belgilangan uchrashuv vaqtiga 5 daqiqa oldin yetib borishga odatlaning']
  },
  {
    icon: '✈️',
    title: 'Sayohat, Aeroport va Xalqaro Mehmondo\'stlik',
    desc: 'Safar davomida xotirjam va tushunarli so\'zlashish, hujjat va yo\'nalishlarni aniq aytish har qanday mamlakatda ishonchli muloqot yaratadi.',
    tips: ['Aeroport va mehmonxonada muhim sanalar hamda raqamlarni dona-dona ayting', 'Mahalliy an\'analar va tartib-qoidalarga hurmat bilan yondashing']
  },
  {
    icon: '🛍️',
    title: 'Zamonaviy Xizmatlar, Xarid va Sog\'lom Turmush',
    desc: 'Xizmat ko\'rsatish maskanlarida o\'z ehtiyojini aniq va xushmuomala tushuntirish masalani tez hamda ijobiy hal etishga yordam beradi.',
    tips: ['Buyurtma yoki almashtirishda sababni sokin va aniq tushuntiring', 'Ko\'rsatilgan yordam uchun suhbat yakunida minnatdorlik bildiring']
  },
  {
    icon: '💼',
    title: 'Ish Joyi, Ta\'lim va Hamkorlik Madaniyati',
    desc: 'Kasbiy va o\'quv muhitida elektron xatlar, uchrashuvlar hamda jamoaviy muhokamalarda aniq va hurmatli uslub muvaffaqiyat garovidir.',
    tips: ['Rasmiy yozishmalarda mavzu va murojaat qismini aniq yozing', 'Hamkasblar fikrini diqqat bilan tinglab, asosli javob qaytaring']
  },
  {
    icon: '🎭',
    title: 'Bayramlar, San\'at va Madaniy Qadriyatlar',
    desc: 'Milliy bayramlar, adabiyot va san\'at haqida suhbatlashish xalqning qalbini va dunyoqarashini chuqur anglashga yo\'l ochadi.',
    tips: ['Bayram va muhim kunlarda samimiy tabrik iboralarini ishlating', 'Boshqa xalqlarning tarixiy va madaniy merosiga qiziqish bildiring']
  },
  {
    icon: '💡',
    title: 'Mustaqil Fikr va Asosli Munozara Odobi',
    desc: 'B1 bosqichida o\'z fikrini dalillar bilan bayon etish bilan birga suhbatdoshning nuqtai nazarini hurmat qilish yetuk muloqot belgisidir.',
    tips: ['Fikrga qo\'shilmaganda ham muloyim ko\'prik iboralardan foydalaning', 'Har bir taklifni hayotiy misol bilan mustahkamlang']
  },
  {
    icon: '🌍',
    title: 'Axborot Asri, Ekologiya va Ijtimoiy Mas\'uliyat',
    desc: 'Global mavzularda suhbatlashganda ishonchli manbalarga tayanish va muvozanatli tahlil qilish ziyoli suhbatdosh sifatida hurmat qozontiradi.',
    tips: ['Fakt va shaxsiy taxminni nutqda aniq farqlab ayting', 'Tabiat va jamiyat haqidagi suhbatlarda amaliy yechimlarga urg\'u bering']
  },
  {
    icon: '🏛️',
    title: 'Tarixiy Meros va Xalqaro Madaniy Ko\'priklar',
    desc: 'O\'z yurtingizning boy tarixi va obidalarini xorijiy tilda ravon tanishtira olish — xalqaro muloqotdagi eng faxrli ko\'nikmalardan biridir.',
    tips: ['Samarqand, Buxoro va Xiva kabi maskanlarni xorijliklarga faxr bilan tasvirlang', 'Madaniyatlararo o\'xshashliklar orqali samimiy suhbat quring']
  },
  {
    icon: '📊',
    title: 'Xalqaro Biznes va Muzokara Etikasi',
    desc: 'Ishbilarmonlik muzokaralarida ochiqlik, muddatlarga sodiqlik va ikki tomonlama manfaatni ko\'zlash uzoq muddatli hamkorlik poydevoridir.',
    tips: ['Shartlar va muddatlarni yozma hamda og\'zaki aniq tasdiqlang', 'Murakkab savollarga hissiyotsiz, raqam va faktlar bilan javob bering']
  },
  {
    icon: '🔬',
    title: 'Ilm-Fan, Texnologiya va Innovatsion Tafakkur',
    desc: 'Texnik va ilmiy tushunchalarni murakkablashtirmasdan, sodda va mantiqiy tilda tushuntira bilish haqiqiy mutaxassis mahoratidir.',
    tips: ['Atamalarni tushunarli hayotiy qiyoslar bilan izohlang', 'Yangi texnologiyalarning foydasi bilan birga xavfsizlik jihatlarini ham yoriting']
  },
  {
    icon: '⚖️',
    title: 'Huquqiy Savodxonlik va Shartnoma Madaniyati',
    desc: 'Xalqaro shartnomalar, intellektual mulk va rasmiy hujjatlar bilan ishlashda har bir atamaning aniq ma\'nosini bilish muhim ahamiyatga ega.',
    tips: ['Rasmiy hujjat matnida noaniq so\'zlardan qoching', 'Majburiyat va huquq bandlarini diqqat bilan o\'qib muhokama qiling']
  },
  {
    icon: '🎤',
    title: 'Notiqlik San\'ati va Auditoriya Bilan Ishlash',
    desc: 'Taqdimot va ommaviy nutqda ovoz sur\'ati, mantiqiy pauzalar va tinglovchiga hurmat fikringiz ta\'sirchanligini bir necha barobar oshiradi.',
    tips: ['Asosiy g\'oyadan oldin va keyin qisqa ma\'noli pauza qiling', 'Auditoriya savollariga minnatdorlik bildirib, aniq javob qaytaring']
  },
  {
    icon: '🧠',
    title: 'Tabiiy Idiomalar va Til Egalariga Xos Uslub',
    desc: 'Ibora va frazeologizmlarni o\'z o\'rnida me\'yori bilan qo\'llash nutqingizga tabiiylik, joziba va yuqori B2 darajasidagi ravonlik bag\'ishlaydi.',
    tips: ['Idiomani qaysi vaziyatda (rasmiy yoki do\'stona) ishlatilishiga e\'tibor bering', 'Iboralarni alohida so\'zma-so\'z emas, yaxlit ma\'nosi bilan eslab qoling']
  },
  {
    icon: '🎓',
    title: 'Akademik Tadqiqot va Ilmiy Xolislik',
    desc: 'C1 darajasidagi ilmiy va tahliliy muloqotda dalillarning ishonchliligi, manbaga hurmat va xolis xulosa chiqarish eng oliy mezondir.',
    tips: ['Keskin hukm o\'rniga asoslangan akademik ehtimollik shakllarini qo\'llang', 'Qarama-qarshi ilmiy qarashlarni ham adolatli tahlil qiling']
  },
  {
    icon: '🕊️',
    title: 'Diplomatiya, Xalqaro Protokol va Xushmuomalalik',
    desc: 'Diplomatik tilda hatto e\'tiroz yoki rad javobi ham shunday nafis va hurmatli ifodalanadiki, tomonlar o\'rtasidagi ishonch to\'liq saqlanib qoladi.',
    tips: ['Nozik masalalarda yumshatuvchi diplomatik iboralardan foydalaning', 'Rasmiy uchrashuvlarda protokol va murojaat tartibiga rioya qiling']
  },
  {
    icon: '📚',
    title: 'Falsafa, Adabiyot va Uslubiy Nafosat',
    desc: 'Badiiy matnlar, metaforalar va falsafiy mushohadalarni anglash til o\'rganuvchini oddiy so\'zlashuvchidan chinakam til bilimdoni darajasiga ko\'taradi.',
    tips: ['Yozuvchi va ma\'ruzachining yashirin ohangi hamda uslubini ilg\'ashga intiling', 'Maqol va hikmatli so\'zlarni suhbat mazmuniga moslab ishlating']
  },
  {
    icon: '🚀',
    title: 'Strategik Yetakchilik va Ekspert Muloqoti',
    desc: 'Katta loyihalar va jamoalarni boshqarishda qisqa, ruhlantiruvchi va strategik aniq nutq insonlarni yagona maqsad atrofida birlashtiradi.',
    tips: ['Murakkab muammoni aniq bosqichlarga bo\'lib yechim taklif eting', 'Jamoa yutuqlarini e\'tirof etib, mas\'uliyatni adolatli taqsimlang']
  },
  {
    icon: '👑',
    title: 'C2 Poliglot Mahorati va Umrbod Ilm Yo\'li',
    desc: 'Tilni C2 darajasida egallash — turli xalqlar o\'rtasida ilm, ma\'rifat va do\'stlik ko\'prigini qurishdek ulug\' imkoniyatdir.',
    tips: ['O\'rgangan tilingizda har kuni mutolaa qilish va fikrlash odatini davom ettiring', 'Bilimingizni yosh o\'rganuvchilar bilan ulashib, yangi tillarni zabt eting']
  }
];

// Bosqichlar bo'yicha rivojlanib boruvchi talaffuz va prosodiya mashqlari
const STAGE_PHONETICS_FOCUS = {
  A1: { sound: 'Aniq Bo\'g\'in va Tovush', desc: 'Har bir asosiy tovushni toza aytish', example: 'Yangi so\'zlarni shoshilmasdan bo\'g\'inlab, diktor ortidan takrorlang' },
  A2: { sound: 'Gap Ohangi (Intonatsiya)', desc: 'Darak va so\'roq gaplar ohangi farqi', example: 'So\'roq gaplarda gap oxiridagi ohang o\'zgarishiga diqqat qiling' },
  B1: { sound: 'Ravon Ulanish (Linking)', desc: 'So\'zlarni to\'xtalib qolmasdan bog\'lab o\'qish', example: 'Iboralarni alohida so\'z emas, bitta ohang zanjiri sifatida ayting' },
  B2: { sound: 'Mantiqiy Urg\'u (Stress)', desc: 'Gapdagi eng muhim fikrni ovoz bilan ajratish', example: 'Asosiy ma\'no tashuvchi ot va fe\'llarga aniqroq urg\'u bering' },
  C1: { sound: 'Akademik Ritm va Pauza', desc: 'Murakkab qo\'shma gaplarda ma\'noli pauza', example: 'Kirish so\'zlar va bog\'lovchilardan so\'ng qisqa nafas pauzasi qiling' },
  C2: { sound: 'Notiqlik va Tabiiy Ohangdorlik', desc: 'Til egalaridek erkin, ta\'sirchan talaffuz', example: 'Hissiyot, ishonch va uslubiy noziklikni ovoz tembri bilan ifodalang' }
};

const LESSON_MAP = new Map();
for (const row of ALL_RAW_LESSONS) {
  const [
    num, cefr, topic, focus,
    grammarTopic, grammarFormula, grammarTip, scenario,
    v1Raw, v2Raw, v3Raw, dlRaw
  ] = row;

  const lessonNumber = Number(num);
  const cleanTopic = String(topic || '').replace(/^\d+-dars:\s*/i, '').trim();
  const unitIndex = Math.min(19, Math.floor((lessonNumber - 1) / 10));
  // 10 ta vizual rang mavzusi (har 10 darsda almashadi, 171..200 esa yorqin C1/C2 akademik oq-oltin/moviy mavzuda)
  const visualThemeId = unitIndex % 10;

  const mapTuple = (arr) => arr.map(([enTarget, enPron, uzbek]) => ({
    enTarget: String(enTarget).trim(),
    enPron: String(enPron).trim(),
    uzbek: String(uzbek).trim()
  }));

  LESSON_MAP.set(lessonNumber, {
    lessonNumber,
    cefr,
    levelLabel: CEFR_LABELS[cefr] || CEFR_LABELS.A1,
    depthNote: CEFR_DEPTH_NOTES[cefr] || CEFR_DEPTH_NOTES.A1,
    unitIndex,
    visualThemeId,
    topic: cleanTopic,
    focus,
    grammarTopic,
    grammarFormula,
    grammarTip,
    scenario,
    v1: mapTuple(v1Raw),
    v2: mapTuple(v2Raw),
    v3: mapTuple(v3Raw),
    dl: mapTuple(dlRaw),
    unitCulture: UNIT_CULTURAL_CONTEXTS[unitIndex] || UNIT_CULTURAL_CONTEXTS[0],
    stagePhonetic: STAGE_PHONETICS_FOCUS[cefr] || STAGE_PHONETICS_FOCUS.A1
  });
}

function getProgressiveLessonSpec(lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumber) || 1)));
  const found = LESSON_MAP.get(safeNum);
  if (!found) {
    throw new Error(`Progressive syllabus lesson #${safeNum} topilmadi!`);
  }
  return found;
}

module.exports = {
  LESSON_MAP,
  CEFR_LABELS,
  UNIT_CULTURAL_CONTEXTS,
  getProgressiveLessonSpec
};
