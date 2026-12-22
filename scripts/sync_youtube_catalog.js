'use strict';
/**
 * YouTube jadvallari (Turk, Rus, Poliglot) va Shorts holatidan
 * Neo AI veb-platformasi uchun tartiblangan `www/data/videos_catalog.json` katalogini yaratadi.
 */
const fs = require('fs');
const path = require('path');

const NEO_ROOT = path.resolve(__dirname, '..');
const SOURCE_MAIN = fs.existsSync(path.join(NEO_ROOT, '..', 'main'))
  ? path.join(NEO_ROOT, '..', 'main')
  : path.join(NEO_ROOT, 'studio');
const OUT_FILE = path.join(NEO_ROOT, 'www', 'data', 'videos_catalog.json');

function readJsonSafe(filePath, fallback = null) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {}
  return fallback;
}

function normalizeCefr(raw) {
  const s = String(raw || '').toUpperCase();
  const m = s.match(/\b(A1|A2|B1|B2|C1|C2)\b/);
  return m ? m[1] : 'A1';
}

function loadLangMetaMap() {
  const map = new Map();
  const defaults = [
    { id: 'turkish', name: 'Turk tili', native: 'Türkçe', flag: '🇹🇷' },
    { id: 'russian', name: 'Rus tili', native: 'Русский', flag: '🇷🇺' },
    { id: 'english', name: 'Ingliz tili', native: 'English', flag: '🇬🇧' },
    { id: 'arabic', name: 'Arab tili', native: 'العربية', flag: '🇸🇦' },
    { id: 'chinese', name: 'Xitoy tili', native: '中文', flag: '🇨🇳' },
    { id: 'korean', name: 'Koreys tili', native: '한국어', flag: '🇰🇷' },
    { id: 'german', name: 'Nemis tili', native: 'Deutsch', flag: '🇩🇪' },
    { id: 'dutch', name: 'Niderland tili', native: 'Nederlands', flag: '🇳🇱' }
  ];
  for (const d of defaults) map.set(d.id, d);

  const catPath = path.join(SOURCE_MAIN, 'polyglot', 'languages_catalog.js');
  if (fs.existsSync(catPath)) {
    try {
      const cat = require(catPath);
      const list = cat.ALL_LANGUAGES_WITH_MULTI || cat.LANGUAGES_77 || [];
      for (const l of list) {
        if (l && l.id) {
          map.set(l.id, {
            id: l.id,
            name: l.name || l.id,
            native: l.native || l.name || l.id,
            flag: l.flag || '🌍'
          });
        }
      }
    } catch (e) {}
  }
  return map;
}

function main() {
  const langMap = loadLangMetaMap();
  const deleteState = readJsonSafe(path.join(SOURCE_MAIN, 'output', 'youtube_delete_state.json'), {});
  const deletedIds = new Set([
    ...Object.keys(deleteState?.deletedIds || {}),
    ...Object.keys(deleteState?.notFoundIds || {})
  ]);

  const sources = [
    { file: 'youtube_schedule.json', fallbackCourse: 'turkish' },
    { file: 'youtube_russian_schedule.json', fallbackCourse: 'russian' },
    { file: 'youtube_polyglot_schedule.json', fallbackCourse: '' }
  ];

  const seenVideoIds = new Set();
  const videos = [];

  for (const src of sources) {
    const raw = readJsonSafe(path.join(SOURCE_MAIN, src.file), null);
    if (!raw) continue;
    const arr = Array.isArray(raw) ? raw : (raw.schedule || raw.lessons || []);
    for (const item of arr) {
      if (!item || item.status !== 'published') continue;
      const vid = String(item.youtubeVideoId || '').trim();
      if (!vid || vid.startsWith('mock_') || deletedIds.has(vid) || seenVideoIds.has(vid)) continue;
      seenVideoIds.add(vid);

      const course = String(item.course || src.fallbackCourse || (String(item.lessonId || '').startsWith('rus-') ? 'russian' : 'turkish')).toLowerCase();
      const meta = langMap.get(course) || { id: course, name: item.courseName || course, native: course, flag: '🌍' };
      const lessonNumber = Number(item.lessonNumber || item.round || 1);
      const cefr = normalizeCefr(item.cefr || item.level || (lessonNumber <= 35 ? 'A1' : lessonNumber <= 75 ? 'A2' : lessonNumber <= 115 ? 'B1' : lessonNumber <= 155 ? 'B2' : lessonNumber <= 185 ? 'C1' : 'C2'));

      videos.push({
        id: item.lessonId || `${course}-${lessonNumber}`,
        lessonId: item.lessonId || `${course}-${lessonNumber}`,
        course,
        courseName: item.courseName || meta.name,
        flag: meta.flag || '🌍',
        lessonNumber,
        cefr,
        title: String(item.title || item.youtubeTitle || `${meta.name} ${lessonNumber}-dars`).trim(),
        youtubeTitle: String(item.youtubeTitle || item.title || `${meta.name} ${lessonNumber}-dars`).trim(),
        videoId: vid,
        watchUrl: `https://youtu.be/${vid}`,
        embedUrl: `https://www.youtube-nocookie.com/embed/${vid}?rel=0`,
        thumbUrl: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
        pdfUrl: `https://t.me/alllessons_bot?start=pdf_${course}_${lessonNumber}`,
        publishedAt: item.publishedAt || item.updatedAt || ''
      });
    }
  }

  // Sort: newest publishedAt first for display, fallback by course + lessonNumber
  videos.sort((a, b) => {
    const t = String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
    if (t !== 0) return t;
    if (a.course !== b.course) return a.course.localeCompare(b.course);
    return a.lessonNumber - b.lessonNumber;
  });

  // Collect Shorts (from live state + known active Rus 80 Short)
  const shortsState = readJsonSafe(path.join(SOURCE_MAIN, 'youtube_shorts_state.json'), { history: [] });
  const rawShorts = [
    ...(Array.isArray(shortsState?.history) ? shortsState.history : []),
    {
      lessonId: 'rus-lesson-80',
      course: 'russian',
      lessonNumber: 80,
      shortVideoId: '_wTGmu4cqfw',
      mainVideoId: '7IeuSiv4gJk',
      title: 'Rus tili 80-dars — Muhim iboralar #Shorts',
      uploadedAt: '2026-12-20T02:10:00.000Z'
    }
  ];

  const seenShorts = new Set();
  const shorts = [];
  for (const s of rawShorts) {
    const sid = String(s?.shortVideoId || '').trim();
    if (!sid || sid.startsWith('mock_') || deletedIds.has(sid) || seenShorts.has(sid)) continue;
    seenShorts.add(sid);
    const course = String(s.course || 'english').toLowerCase();
    const meta = langMap.get(course) || { id: course, name: course, flag: '🌍' };
    const lessonNumber = Number(s.lessonNumber || 1);
    shorts.push({
      id: `${s.lessonId || course}-short`,
      lessonId: s.lessonId || `${course}-${lessonNumber}`,
      course,
      courseName: meta.name,
      flag: meta.flag || '🌍',
      lessonNumber,
      title: s.title || `${meta.name} — ${lessonNumber}-dars qisqa dars #Shorts`,
      shortVideoId: sid,
      mainVideoId: s.mainVideoId || '',
      shortUrl: `https://youtube.com/shorts/${sid}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${sid}?rel=0`,
      thumbUrl: `https://i.ytimg.com/vi/${sid}/hqdefault.jpg`,
      pdfUrl: `https://t.me/alllessons_bot?start=pdf_${course}_${lessonNumber}`,
      uploadedAt: s.uploadedAt || ''
    });
  }
  shorts.sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')));

  // Build language summary
  const langStats = new Map();
  for (const v of videos) {
    if (!langStats.has(v.course)) {
      const m = langMap.get(v.course) || { id: v.course, name: v.courseName, native: v.courseName, flag: v.flag };
      langStats.set(v.course, {
        id: v.course,
        name: m.name || v.courseName,
        native: m.native || v.courseName,
        flag: m.flag || v.flag || '🌍',
        count: 0,
        levelsSet: new Set()
      });
    }
    const entry = langStats.get(v.course);
    entry.count += 1;
    entry.levelsSet.add(v.cefr);
  }
  const priorityOrder = ['turkish', 'russian', 'english', 'arabic', 'chinese', 'korean', 'german'];
  const languages = Array.from(langStats.values())
    .map(e => ({
      id: e.id,
      name: e.name,
      native: e.native,
      flag: e.flag,
      count: e.count,
      levels: Array.from(e.levelsSet).sort()
    }))
    .sort((a, b) => {
      const ai = priorityOrder.indexOf(a.id);
      const bi = priorityOrder.indexOf(b.id);
      if (ai !== -1 && bi !== -1) return ai - bi;
      if (ai !== -1) return -1;
      if (bi !== -1) return 1;
      return b.count - a.count;
    });

  const payload = {
    app: 'Neo AI',
    generatedAt: new Date().toISOString(),
    channelUrl: 'https://www.youtube.com/@hojiakbarturatov',
    telegramBot: 'https://t.me/alllessons_bot',
    telegramChannel: 'https://t.me/all_lessons_for_you',
    donateUrl: 'https://taps.uz/hojiakbarturatov',
    stats: {
      totalVideos: videos.length,
      totalShorts: shorts.length,
      totalLanguages: languages.length,
      totalBooks: 7
    },
    languages,
    videos,
    shorts
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(payload, null, 2), 'utf8');
  console.log(`OK: Generated ${OUT_FILE} -> ${videos.length} videos, ${shorts.length} shorts, ${languages.length} languages.`);
}

main();
