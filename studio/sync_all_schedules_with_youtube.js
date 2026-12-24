// main/sync_all_schedules_with_youtube.js
// YouTube kanaldagi barcha haqiqiy videolarni tekshirib, barcha jadval fayllarini
// (Turk, Rus, Poliglot 77 tillar) 100% sinxronlashtirish

const fs = require('fs');
const path = require('path');
const { google } = require('./node_modules/googleapis');
const { YouTubeUploader } = require('./youtube-uploader');
const { LANGUAGES_77 } = require('./polyglot/languages_catalog');

// Eng uzun so'zlar birinchi tekshirilishi uchun tillarni saralash
const LANG_MATCHERS = LANGUAGES_77
  .filter(l => l.id !== 'turkish' && l.id !== 'russian')
  .map(l => {
    const shortName = l.name
      .toLowerCase()
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s*tili.*/i, '')
      .trim();
    return { id: l.id, name: l.name, flag: l.flag, shortName };
  })
  .filter(m => m.shortName.length >= 3)
  .sort((a, b) => b.shortName.length - a.shortName.length);

const EXTRA_ALIASES = [
  { pattern: 'ibroniy', id: 'hebrew' },
  { pattern: 'ivrit', id: 'hebrew' },
  { pattern: 'niderland', id: 'dutch' },
  { pattern: 'golland', id: 'dutch' },
  { pattern: 'gruzin', id: 'georgian' },
  { pattern: 'amxar', id: 'amharic' },
  { pattern: "mo'g'ul", id: 'mongolian' },
  { pattern: 'mogul', id: 'mongolian' },
  { pattern: 'singal', id: 'sinhala' },
  { pattern: 'birma', id: 'burmese' },
  { pattern: 'yapon', id: 'japanese' },
  { pattern: 'xitoy', id: 'chinese' },
  { pattern: 'nemis', id: 'german' },
  { pattern: 'ingliz', id: 'english' },
  { pattern: 'arab', id: 'arabic' },
  { pattern: 'fransuz', id: 'french' },
  { pattern: 'ispan', id: 'spanish' },
  { pattern: 'koreys', id: 'korean' },
  { pattern: 'qozoq', id: 'kazakh' }
];

function detectCourseFromYouTubeTitle(title) {
  const t = String(title || '').toLowerCase();

  // O'quv kursi bo'lmagan eski videolar
  if (
    t.includes('generals') || t.includes('command & conquer') || t.includes('dota') ||
    t.includes('cs:go') || t.includes('chess') || t.includes('sortpuz') ||
    t.includes('fizika') || t.includes('ct scan') || t.includes('jizzax davlat') ||
    t.includes('eshittirishi') || t.includes('chertov') || t.includes('kinematika') ||
    t.includes('jonli efir') || t.includes('efirda') || t.includes('shrek') ||
    t.includes('meme') || t.includes('football')
  ) {
    return { course: null, lessonNum: null, isExcluded: true };
  }

  let lessonNum = null;
  const mLesson = t.match(/(\d+)\s*-\s*(?:dars|mavzu)/i) ||
    t.match(/(?:dars|ders)\s*(\d+)/i) ||
    t.match(/(\d+)\.\s*(?:dars|ders)/i);
  if (mLesson) {
    lessonNum = parseInt(mLesson[1], 10);
  }

  let course = null;
  if (t.includes('rus tili') || t.includes('ruscha')) {
    course = 'russian';
  } else if (t.includes('turk tili') || t.includes('turkcha') || t.includes('türkçe')) {
    course = 'turkish';
  } else {
    for (const alias of EXTRA_ALIASES) {
      if (t.includes(alias.pattern)) {
        course = alias.id;
        break;
      }
    }
    if (!course) {
      for (const m of LANG_MATCHERS) {
        if (t.includes(m.shortName)) {
          course = m.id;
          break;
        }
      }
    }
  }

  return { course, lessonNum, isExcluded: false };
}

async function syncAllSchedulesWithYouTube() {
  const uploader = new YouTubeUploader();
  if (!uploader.isConnected()) {
    throw new Error('YouTube kanali ulanmagan');
  }
  const youtube = google.youtube({ version: 'v3', auth: uploader.oauth2Client });

  const chRes = await youtube.channels.list({ part: ['contentDetails'], mine: true });
  const uploadsId = chRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) throw new Error('Uploads playlist topilmadi');

  let allVideos = [];
  let pageToken = null;
  do {
    const res = await youtube.playlistItems.list({
      part: ['snippet'],
      playlistId: uploadsId,
      maxResults: 50,
      pageToken: pageToken || undefined
    });
    allVideos = allVideos.concat(res.data.items || []);
    pageToken = res.data.nextPageToken;
  } while (pageToken);

  const publishedMap = new Map(); // key: `${course}_${lessonNum}` -> { videoId, title, publishedAt }
  allVideos.forEach(v => {
    const title = v.snippet?.title || '';
    const vId = v.snippet?.resourceId?.videoId;
    if (!vId) return;
    const { course, lessonNum, isExcluded } = detectCourseFromYouTubeTitle(title);
    if (!isExcluded && course && lessonNum) {
      publishedMap.set(`${course}_${lessonNum}`, {
        videoId: vId,
        title,
        publishedAt: v.snippet?.publishedAt || null
      });
    }
  });

  // 1. Rus tili jadvalini yangilash
  let rusUpdated = 0;
  const rusFile = path.join(__dirname, 'youtube_russian_schedule.json');
  if (fs.existsSync(rusFile)) {
    const rusData = JSON.parse(fs.readFileSync(rusFile, 'utf8'));
    (rusData.schedule || rusData).forEach(s => {
      const key = `russian_${s.lessonNumber}`;
      if (publishedMap.has(key)) {
        const p = publishedMap.get(key);
        if (s.status !== 'published' || s.youtubeVideoId !== p.videoId) {
          s.status = 'published';
          s.youtubeVideoId = p.videoId;
          s.youtubeUrl = `https://youtu.be/${p.videoId}`;
          s.progress = 100;
          s.lastLog = `YouTube'da tasdiqlangan: https://youtu.be/${p.videoId}`;
          rusUpdated++;
        }
      }
    });
    fs.writeFileSync(rusFile, JSON.stringify(rusData, null, 2), 'utf8');
  }

  // 2. Turk tili jadvalini yangilash
  let turkUpdated = 0;
  const turkFile = path.join(__dirname, 'youtube_schedule.json');
  if (fs.existsSync(turkFile)) {
    const turkData = JSON.parse(fs.readFileSync(turkFile, 'utf8'));
    (turkData.schedule || turkData).forEach(s => {
      const key = `turkish_${s.lessonNumber}`;
      if (publishedMap.has(key)) {
        const p = publishedMap.get(key);
        if (s.status !== 'published' || s.youtubeVideoId !== p.videoId) {
          s.status = 'published';
          s.youtubeVideoId = p.videoId;
          s.youtubeUrl = `https://youtu.be/${p.videoId}`;
          s.progress = 100;
          s.lastLog = `YouTube'da tasdiqlangan: https://youtu.be/${p.videoId}`;
          turkUpdated++;
        }
      }
    });
    fs.writeFileSync(turkFile, JSON.stringify(turkData, null, 2), 'utf8');
  }

  // 3. Poliglot jadvalini yangilash va yetishmayotgan chiqqan darslarni qo'shish
  let polyUpdated = 0;
  const polyFile = path.join(__dirname, 'youtube_polyglot_schedule.json');
  if (fs.existsSync(polyFile)) {
    const polyData = JSON.parse(fs.readFileSync(polyFile, 'utf8'));
    const polyArr = Array.isArray(polyData) ? polyData : (polyData.schedule || []);
    const seenKeys = new Set();

    polyArr.forEach(s => {
      const key = `${s.course}_${s.lessonNumber}`;
      seenKeys.add(key);
      if (publishedMap.has(key)) {
        const p = publishedMap.get(key);
        if (s.status !== 'published' || s.youtubeVideoId !== p.videoId) {
          s.status = 'published';
          s.youtubeVideoId = p.videoId;
          s.youtubeUrl = `https://youtu.be/${p.videoId}`;
          s.progress = 100;
          s.lastLog = `YouTube'da tasdiqlangan: https://youtu.be/${p.videoId}`;
          polyUpdated++;
        }
      }
    });

    // Kanalda bor, lekin polyglot jadvalida yo'q bo'lgan chiqqan poliglot darslarni qo'shish
    for (const [key, p] of publishedMap.entries()) {
      const [course, numStr] = key.split('_');
      if (course === 'turkish' || course === 'russian' || seenKeys.has(key)) continue;
      const lessonNumber = parseInt(numStr, 10);
      const lang = LANGUAGES_77.find(l => l.id === course) || { id: course, name: course, flag: '🌍' };
      const pad3 = String(lessonNumber).padStart(3, '0');
      polyArr.push({
        course,
        courseName: lang.name,
        flag: lang.flag || '🌍',
        lessonId: `polyglot-${course}-lesson-${pad3}`,
        lessonNumber,
        round: lessonNumber,
        title: p.title,
        renderedFile: `lesson_${course}_${pad3}.mp4`,
        thumbnailFile: `thumb_light_${course}_${pad3}.png`,
        scheduledAt: p.publishedAt ? p.publishedAt.slice(0, 16) : new Date().toISOString().slice(0, 16),
        status: 'published',
        progress: 100,
        youtubeVideoId: p.videoId,
        youtubeUrl: `https://youtu.be/${p.videoId}`,
        lastLog: `YouTube'da tasdiqlangan: https://youtu.be/${p.videoId}`
      });
      polyUpdated++;
    }

    fs.writeFileSync(polyFile, JSON.stringify(polyArr, null, 2), 'utf8');
  }

  return {
    totalChannelVideos: allVideos.length,
    matchedLessons: publishedMap.size,
    rusUpdated,
    turkUpdated,
    polyUpdated
  };
}

if (require.main === module) {
  console.log('🔄 YouTube kanalidagi barcha videolar skanerlanmoqda...');
  syncAllSchedulesWithYouTube()
    .then(r => {
      console.log(`✅ Jami YouTube video: ${r.totalChannelVideos} ta | Aniqlangan darslar: ${r.matchedLessons} ta`);
      console.log(`   🇷🇺 Rus tili yangilandi: ${r.rusUpdated} | 🇹🇷 Turk tili: ${r.turkUpdated} | 🌍 Poliglot: ${r.polyUpdated}`);
    })
    .catch(err => {
      console.error('❌ Sinxronlash xatosi:', err.message);
      process.exit(1);
    });
}

module.exports = { syncAllSchedulesWithYouTube, detectCourseFromYouTubeTitle };
