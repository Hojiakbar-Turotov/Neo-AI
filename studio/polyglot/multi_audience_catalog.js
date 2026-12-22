'use strict';
// main/polyglot/multi_audience_catalog.js
// Ko'p auditoriyali kurslar katalogi:
//   - Ona tili Rus tili bo'lganlar uchun (ru_*)
//   - Ona tili Ingliz tili bo'lganlar uchun (en_*)
//   - Ona tili Turk tili bo'lganlar uchun (tr_*)

const AUDIENCE_PROFILES = {
  ru: {
    nativeLang: 'ru',
    label: 'Для русскоговорящих',
    flag: '🇷🇺',
    narratorVoice: 'ru-RU-SvetlanaNeural',
    narratorFallbackVoice: 'ru-RU-DmitryNeural',
    folderPrefix: '81_RU',
    stageTag: (num, cefr) => `(${cefr})`,
    titleTpl: (targetName, num, topic, cefr) => `${targetName} с нуля (${cefr}) | Урок ${num}: ${topic}`,
    descTpl: ({ flag, targetName, native, num, cefr, topic, grammarTopic, timestampsText, donateBlock }) => `${flag} ${targetName} (${native}) — УРОК ${num} (${cefr} Studio Pro)!
Курс для русскоговорящих | Тема: ${topic}
Грамматика: ${grammarTopic}

В этом полном видеоуроке мы разбираем тему «${topic}» с понятными объяснениями на русском языке, живым диалогом, правильным произношением, разбором ошибок и практическим тестом.

📌 ПЛАН УРОКА (ТАЙМКОДЫ):
${timestampsText}

${donateBlock}

#${targetName.replace(/[^a-zA-Zа-яА-ЯёЁ0-9]/g, '')} #Урок${num} #${cefr} #ИзучениеЯзыков #Polyglot

---------------------------------------------------
ℹ️ AI DISCLOSURE:
Видео, иллюстрации и озвучка созданы с помощью технологий искусственного интеллекта (AI) в образовательных целях.`,
    tagsBase: ['уроки языков', 'с нуля', 'полиглот', 'онлайн уроки', 'обучение']
  },
  en: {
    nativeLang: 'en',
    label: 'For English speakers',
    flag: '🇬🇧',
    narratorVoice: 'en-US-JennyNeural',
    narratorFallbackVoice: 'en-US-GuyNeural',
    folderPrefix: '82_EN',
    stageTag: (num, cefr) => `(${cefr})`,
    titleTpl: (targetName, num, topic, cefr) => `Learn ${targetName} (${cefr}) | Lesson ${num}: ${topic}`,
    descTpl: ({ flag, targetName, native, num, cefr, topic, grammarTopic, timestampsText, donateBlock }) => `${flag} Learn ${targetName} (${native}) — LESSON ${num} (${cefr} Studio Pro)!
Course for English speakers | Topic: ${topic}
Grammar: ${grammarTopic}

In this complete lesson, you will master "${topic}" with clear English explanations, native pronunciation, a real-life dialogue, common mistake alerts, speaking drills, and an interactive quiz.

📌 LESSON TIMESTAMPS:
${timestampsText}

${donateBlock}

#Learn${targetName.replace(/[^a-zA-Z0-9]/g, '')} #Lesson${num} #${cefr} #LanguageLearning #Polyglot

---------------------------------------------------
ℹ️ AI DISCLOSURE:
This educational video, visuals, and dual-voice audio were created with AI tools for educational purposes.`,
    tagsBase: ['language learning', 'from scratch', 'polyglot', 'online lesson', 'beginner course']
  },
  tr: {
    nativeLang: 'tr',
    label: 'Türkçe konuşanlar için',
    flag: '🇹🇷',
    narratorVoice: 'tr-TR-EmelNeural',
    narratorFallbackVoice: 'tr-TR-AhmetNeural',
    folderPrefix: '83_TR',
    stageTag: (num, cefr) => `(${cefr})`,
    titleTpl: (targetName, num, topic, cefr) => `Sıfırdan ${targetName} (${cefr}) | Ders ${num}: ${topic}`,
    descTpl: ({ flag, targetName, native, num, cefr, topic, grammarTopic, timestampsText, donateBlock }) => `${flag} ${targetName} (${native}) — DERS ${num} (${cefr} Studio Pro)!
Türkçe konuşanlar için | Konu: ${topic}
Dilbilgisi: ${grammarTopic}

Bu kapsamlı derste "${topic}" konusunu Türkçe açıklamalar, doğal telaffuz, canlı diyalog, sık yapılan hatalar, konuşma pratiği ve mini test ile birlikte öğreniyoruz.

📌 DERS PLANI (ZAMAN DAMGALARI):
${timestampsText}

${donateBlock}

#${targetName.replace(/[^a-zA-ZçğıöşüÇĞİÖŞÜ0-9]/g, '')} #Ders${num} #${cefr} #DilÖğrenme #Polyglot

---------------------------------------------------
ℹ️ AI DISCLOSURE:
Bu eğitim videosu, görseller ve seslendirme eğitim amacıyla yapay zeka (AI) teknolojileri ile oluşturulmuştur.`,
    tagsBase: ['dil öğrenme', 'sıfırdan', 'poliglot', 'online ders', 'telaffuz']
  }
};

const TARGET_LANG_META = {
  english: { id: 'english', voice: 'en-US-JennyNeural', fallbackVoice: 'en-US-GuyNeural', flag: '🇬🇧', native: 'English', names: { ru: 'Английский язык', en: 'English', tr: 'İngilizce' } },
  russian: { id: 'russian', voice: 'ru-RU-SvetlanaNeural', fallbackVoice: 'ru-RU-DmitryNeural', flag: '🇷🇺', native: 'Русский', names: { ru: 'Русский язык', en: 'Russian', tr: 'Rusça' } },
  uzbek:   { id: 'uzbek',   voice: 'uz-UZ-MadinaNeural', fallbackVoice: 'uz-UZ-SardorNeural', flag: '🇺🇿', native: "O'zbek tili", names: { ru: 'Узбекский язык', en: 'Uzbek', tr: 'Özbekçe' } },
  chinese: { id: 'chinese', voice: 'zh-CN-XiaoxiaoNeural', fallbackVoice: 'zh-CN-YunxiNeural', flag: '🇨🇳', native: '中文', names: { ru: 'Китайский язык', en: 'Chinese', tr: 'Çince' } },
  arabic:  { id: 'arabic',  voice: 'ar-SA-ZariyahNeural', fallbackVoice: 'ar-SA-HamedNeural', flag: '🇸🇦', native: 'العربية', names: { ru: 'Арабский язык', en: 'Arabic', tr: 'Arapça' } },
  korean:  { id: 'korean',  voice: 'ko-KR-SunHiNeural', fallbackVoice: 'ko-KR-InJoonNeural', flag: '🇰🇷', native: '한국어', names: { ru: 'Корейский язык', en: 'Korean', tr: 'Korece' } },
  turkish: { id: 'turkish', voice: 'tr-TR-EmelNeural', fallbackVoice: 'tr-TR-AhmetNeural', flag: '🇹🇷', native: 'Türkçe', names: { ru: 'Турецкий язык', en: 'Turkish', tr: 'Türkçe' } },
  german:  { id: 'german',  voice: 'de-DE-TanjaNeural', fallbackVoice: 'de-DE-ChristophNeural', flag: '🇩🇪', native: 'Deutsch', names: { ru: 'Немецкий язык', en: 'German', tr: 'Almanca' } },
  spanish: { id: 'spanish', voice: 'es-ES-ElviraNeural', fallbackVoice: 'es-ES-XimenaNeural', flag: '🇪🇸', native: 'Español', names: { ru: 'Испанский язык', en: 'Spanish', tr: 'İspanyolca' } }
};

function buildCourseEntry(nativeLang, targetLangId, t1, t2) {
  const aud = AUDIENCE_PROFILES[nativeLang];
  const tgt = TARGET_LANG_META[targetLangId];
  const id = `${nativeLang}_${targetLangId}`;
  const localizedName = tgt.names[nativeLang] || tgt.native;
  return {
    id,
    name: `${localizedName} (${aud.label})`,
    shortName: localizedName,
    flag: tgt.flag,
    native: tgt.native,
    cat: 'multi_audience',
    nativeLang,
    targetLangId,
    isMultiAudience: true,
    narratorVoice: aud.narratorVoice,
    narratorFallbackVoice: aud.narratorFallbackVoice,
    voice: tgt.voice,
    fallbackVoice: tgt.fallbackVoice,
    folderName: `${aud.folderPrefix}_${targetLangId.charAt(0).toUpperCase() + targetLangId.slice(1)}`,
    t1,
    t2,
    total: 200
  };
}

// 21 ta ko'p auditoriyali kurs (RU, EN, TR ona tilidagi auditoriya uchun)
const MULTI_AUDIENCE_COURSES = [
  // Rus tili ona tilidagi auditoriya uchun (7 kurs)
  buildCourseEntry('ru', 'english', '08:05', '18:05'),
  buildCourseEntry('ru', 'uzbek',   '08:25', '18:25'),
  buildCourseEntry('ru', 'chinese', '08:45', '18:45'),
  buildCourseEntry('ru', 'arabic',  '09:05', '19:05'),
  buildCourseEntry('ru', 'korean',  '09:25', '19:25'),
  buildCourseEntry('ru', 'turkish', '09:45', '19:45'),
  buildCourseEntry('ru', 'german',  '10:05', '20:05'),

  // Ingliz tili ona tilidagi auditoriya uchun (7 kurs)
  buildCourseEntry('en', 'russian', '11:05', '21:05'),
  buildCourseEntry('en', 'uzbek',   '11:25', '21:25'),
  buildCourseEntry('en', 'chinese', '11:45', '21:45'),
  buildCourseEntry('en', 'arabic',  '12:05', '22:05'),
  buildCourseEntry('en', 'korean',  '12:25', '22:25'),
  buildCourseEntry('en', 'turkish', '12:45', '22:45'),
  buildCourseEntry('en', 'spanish', '13:05', '23:05'),

  // Turk tili ona tilidagi auditoriya uchun (7 kurs)
  buildCourseEntry('tr', 'english', '07:05', '17:05'),
  buildCourseEntry('tr', 'russian', '07:25', '17:25'),
  buildCourseEntry('tr', 'uzbek',   '07:45', '17:45'),
  buildCourseEntry('tr', 'chinese', '08:05', '18:05'),
  buildCourseEntry('tr', 'arabic',  '08:25', '18:25'),
  buildCourseEntry('tr', 'korean',  '08:45', '18:45'),
  buildCourseEntry('tr', 'german',  '09:05', '19:05')
];

const MULTI_COURSE_MAP = new Map(MULTI_AUDIENCE_COURSES.map(c => [c.id, c]));

function parseMultiAudienceCourse(courseId) {
  const clean = String(courseId || '').toLowerCase().trim();
  const entry = MULTI_COURSE_MAP.get(clean);
  if (entry) {
    return {
      isMultiAudience: true,
      nativeLang: entry.nativeLang,
      targetLangId: entry.targetLangId,
      narratorVoice: entry.narratorVoice,
      narratorFallbackVoice: entry.narratorFallbackVoice,
      targetVoice: entry.voice,
      targetFallbackVoice: entry.fallbackVoice,
      courseMeta: entry
    };
  }
  return {
    isMultiAudience: false,
    nativeLang: 'uz',
    targetLangId: clean,
    narratorVoice: 'uz-UZ-MadinaNeural',
    narratorFallbackVoice: 'uz-UZ-SardorNeural',
    targetVoice: null,
    targetFallbackVoice: null,
    courseMeta: null
  };
}

function getMultiAudienceFolderName(courseId) {
  const entry = MULTI_COURSE_MAP.get(String(courseId || '').toLowerCase().trim());
  return entry ? entry.folderName : null;
}

module.exports = {
  AUDIENCE_PROFILES,
  TARGET_LANG_META,
  MULTI_AUDIENCE_COURSES,
  parseMultiAudienceCourse,
  getMultiAudienceFolderName
};
