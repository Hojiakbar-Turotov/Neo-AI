// main/youtube_thumbnail_updater.js
// YouTube'dagi barcha 316+ ta video muqovalarini navbat bilan, xavfsiz oraliqda almashtiruvchi avtomat tizim

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');

const TOKENS_PATH = path.join(__dirname, 'youtube_tokens.json');
const SECRETS_PATH = path.join(__dirname, 'client_secrets.json');
const HISTORY_FILE = path.join(__dirname, 'youtube_thumbnail_history.json');
const OUTPUT_DIR = path.join(__dirname, 'output');

function loadHistory() {
  if (fs.existsSync(HISTORY_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    } catch (e) {}
  }
  return { updatedVideos: {}, totalUpdatedCount: 0, lastRun: null };
}

function saveHistory(history) {
  try {
    fs.writeFileSync(HISTORY_FILE, JSON.stringify(history, null, 2), 'utf8');
  } catch (e) {}
}

async function getAuthClient() {
  if (!fs.existsSync(TOKENS_PATH) || !fs.existsSync(SECRETS_PATH)) {
    throw new Error("YouTube autentifikatsiya fayllari topilmadi!");
  }
  const secrets = JSON.parse(fs.readFileSync(SECRETS_PATH, 'utf8'));
  const tokens = JSON.parse(fs.readFileSync(TOKENS_PATH, 'utf8'));
  const installed = secrets.installed || secrets.web;
  const oauth2Client = new google.auth.OAuth2(
    installed.client_id,
    installed.client_secret,
    installed.redirect_uris[0]
  );
  oauth2Client.setCredentials(tokens);
  return oauth2Client;
}

const { LANGUAGES_77 } = require('./polyglot/languages_catalog');

let renderCulturalThumbnail = null;
try {
  const cTr = require('./cultural_thumbnail_renderer');
  renderCulturalThumbnail = cTr.renderCulturalThumbnail;
} catch (e) {}

// Video sarlavhasidan kurs va dars raqamini aniqlash
function parseVideoCourseAndLesson(title) {
  const t = String(title || '').replace(/İ/g, 'i').toLowerCase();

  // O'quv kursiga tegishli bo'lmagan video, efir va vertikal #Shorts larni chetlab o'tish (kvotani tejash va 16:9 muqova bosmaslik)
  if (t.includes('#short') || /\bshorts?\b/.test(t) ||
      t.includes('generals') || t.includes('command & conquer') || t.includes('dota') || t.includes('cs:go') ||
      t.includes('chess') || t.includes('sortpuz') || t.includes('fizika') || t.includes('ct scan') ||
      t.includes('jizzax davlat') || t.includes('eshittirishi') || t.includes('chertov') || t.includes('kinematika') ||
      t.includes('jonli efir') || t.includes('efirda') || t.includes('deleted') || t.includes('ta’lim va taraqqiyot') ||
      t.includes('shrek') || t.includes('meme') || t.includes('football') || t.includes('simple game') ||
      t.includes('msct') || t.includes('egamqulova') || t.includes('mundareja')) {
    return { course: null, lessonNum: null, isExcluded: true };
  }

  // 1. Dars raqami
  let lessonNum = null;
  const mLesson = t.match(/(\d+)\s*-\s*(?:dars|mavzu)/i) || 
                  t.match(/(?:dars|ders)\s*(\d+)/i) || 
                  t.match(/(\d+)\.\s*(?:dars|ders)/i);
  if (mLesson) {
    lessonNum = parseInt(mLesson[1], 10);
  }

  // 2. Kurs
  let course = null;
  if (t.includes('turk') || t.includes('türkçe') || t.includes('turkce')) {
    course = 'turkish';
  } else if (t.includes('rus')) {
    course = 'russian';
  } else {
    for (const lang of LANGUAGES_77) {
      const cleanName = lang.name.toLowerCase().replace(/\s*tili.*/, '').trim();
      if (cleanName.length >= 3 && t.includes(cleanName)) {
        course = lang.id;
        break;
      }
    }
  }

  // 3. Turk tili o'qish matnlari (ÇİKOLATA, TÜRKİYE, İLK YARDIM, TRUVA ATI, Piknik Metni va hk.)
  const turkishReadingKeywords = [
    'çikolata', 'türkiye', 'ilk yardim', 'miras', 'coğrafyasi', 'truva', 'ressam',
    'adalar', 'bilezikleri', 'elvis presley', 'paris', 'akilli ev', 'safranbolu',
    'hediyesi', 'gürültü', 'sinema', 'zaman', 'önemi', 'aile', 'araçlari',
    'sultanahmet', 'sevgi', 'kelebeğin', 'moda', 'sağilik', 'spor', 'origami',
    'sonbahar', 'anisi', 'gazeteler', 'rüstem', 'çiçekleri', 'eğitimi', 'düğün',
    'kediler', 'unutkanlik', 'süpriz', 'sokaği', 'tatili', 'dilenci', 'köpeği',
    'mevsimler', 'lug\'at', 'lugat', 'piknik', 'yolculuk', 'yılbaşı', 'yilbaşi', 'hediye', 'fatma', 'çiftliğimiz'
  ];

  const isExplicitStory = (
    t.includes('100 metin') ||
    t.includes('metin kitabı') ||
    t.includes('piknik metni') ||
    t.includes('dinleme metni') ||
    t.includes('türkçe hikâye') ||
    t.includes('türkçe komik hikâye') ||
    t.includes('lug\'at') ||
    t.includes('lugat')
  );

  let isReadingText = false;
  if (isExplicitStory) {
    course = 'turkish';
    lessonNum = null;
    isReadingText = true;
  } else if (!course) {
    const isMatched = turkishReadingKeywords.some(kw => t.includes(kw));
    if (isMatched) {
      course = 'turkish';
      isReadingText = true;
    }
  } else if (course === 'turkish' && !lessonNum) {
    isReadingText = true;
  }

  return { course, lessonNum, isReadingText };
}

// Kurs va dars raqami bo'yicha mos muqova faylini topish
function findMatchingThumbnail(course, lessonNum) {
  if (!course) return null;
  const padNum3 = lessonNum ? String(lessonNum).padStart(3, '0') : '';
  const padNum2 = lessonNum ? String(lessonNum).padStart(2, '0') : '';
  const rawNum = lessonNum ? String(lessonNum) : '';

  const candidates = [
    path.join(OUTPUT_DIR, `thumb_light_${course}_${padNum3}.png`),
    path.join(OUTPUT_DIR, `thumbnail_${course}_${padNum3}.png`),
    path.join(OUTPUT_DIR, `thumbnail_${course}_${padNum2}.png`),
    path.join(OUTPUT_DIR, `thumbnail_${course}_${rawNum}.png`),
    path.join(OUTPUT_DIR, `thumb_${course}_${padNum3}.png`),
    path.join(OUTPUT_DIR, `thumb_${course}_${padNum2}.png`),
    path.join(OUTPUT_DIR, `thumb_${course}_${rawNum}.png`)
  ];

  if (course === 'turkish') {
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_lesson_${padNum2}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_lesson_${padNum3}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_lesson_${rawNum}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_${padNum2}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_${padNum3}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_${rawNum}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumb_${padNum2}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumb_${padNum3}.png`));
  }
  if (course === 'russian') {
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_lesson_${padNum2}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_lesson_${padNum3}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_lesson_${rawNum}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_${padNum2}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_${padNum3}.png`));
    candidates.push(path.join(OUTPUT_DIR, `thumbnail_rus_${rawNum}.png`));
  }

  for (const c of candidates) {
    if (fs.existsSync(c) && fs.statSync(c).size > 5000) {
      return c;
    }
  }
  return null;
}

async function runThumbnailUpdater(options = {}) {
  const maxToUpdate = options.max || 50; // Kunlik xavfsiz chegara (quota va spamdan himoya)
  const delaySec = options.delay || 25; // Darslar orasidagi 25 soniyalik xavfsiz interval

  console.log(`\n===============================================================`);
  console.log(`  🖼️ YOUTUBE MUQOVALARINI NAVBAT BILAN YANGILASH TIZIMI`);
  console.log(`===============================================================`);
  console.log(`  Reja:             Maksimal ${maxToUpdate} ta video muqovasi`);
  console.log(`  Oraliq:           Har bir video orasida ${delaySec} soniya`);
  console.log(`  Anti-Quota:       10,000 YouTube kvotasidan oshib ketmaslik`);
  console.log(`---------------------------------------------------------------\n`);

  const auth = await getAuthClient();
  const yt = google.youtube({ version: 'v3', auth });

  // 1. Kanal videolarini olish
  console.log(`🔍 YouTube kanalidagi videolar ro'yxati olinmoqda...`);
  const channelRes = await yt.channels.list({ part: 'contentDetails', mine: true });
  const uploadsPlaylistId = channelRes.data.items[0].contentDetails.relatedPlaylists.uploads;

  let allVideos = [];
  let nextPageToken = null;
  do {
    const res = await yt.playlistItems.list({
      part: 'snippet',
      playlistId: uploadsPlaylistId,
      maxResults: 50,
      pageToken: nextPageToken
    });
    res.data.items.forEach(item => {
      allVideos.push({
        videoId: item.snippet.resourceId.videoId,
        title: item.snippet.title,
        publishedAt: item.snippet.publishedAt
      });
    });
    nextPageToken = res.data.nextPageToken;
  } while (nextPageToken);

  console.log(`✅ Jami kanaldagi videolar: ${allVideos.length} ta\n`);

  const history = loadHistory();
  let updatedInThisRun = 0;

  for (let i = 0; i < allVideos.length; i++) {
    if (updatedInThisRun >= maxToUpdate) {
      console.log(`\n🛑 Kunlik xavfsiz limitga (${maxToUpdate} ta) yetildi. Ertaga navbat davom etadi.`);
      break;
    }

    const v = allVideos[i];

    // Faqat haqiqiy, takrorlanmas va noyob och rangli (thumb_light_*) muqova bo'lsagina o'tkazib yuborish
    const histEntry = history.updatedVideos[v.videoId];
    const { course, lessonNum, isReadingText, isExcluded } = parseVideoCourseAndLesson(v.title);
    if (isExcluded || !course) {
      continue;
    }
    if (!lessonNum && !isReadingText) {
      continue;
    }

    const expectedStoryFile = `thumb_light_turkish_story_${v.videoId}.png`;
    if (histEntry && String(histEntry.thumbFile || '').startsWith('thumb_light_')) {
      if (!isReadingText || histEntry.thumbFile === expectedStoryFile) {
        continue;
      }
    }

    let thumbFile = null;

    if (lessonNum) {
      const padNum3 = String(lessonNum).padStart(3, '0');
      const lightThumbPath = path.join(OUTPUT_DIR, `thumb_light_${course}_${padNum3}.png`);

      // 1. Agar och rangli madaniy muqova mavjud bo'lsa
      if (fs.existsSync(lightThumbPath) && fs.statSync(lightThumbPath).size > 10000) {
        thumbFile = lightThumbPath;
      } else if (renderCulturalThumbnail) {
        // 2. Yangi och madaniy muqovani darhol generatsiya qilish
        try {
          const langObj = LANGUAGES_77.find(l => l.id === course);
          console.log(`    🎨 Yangi och va yorqin muqova generatsiya qilinmoqda (${course} ${lessonNum}-dars)...`);
          await renderCulturalThumbnail({
            course: course,
            courseName: langObj ? langObj.name : (course === 'turkish' ? 'Turk Tili' : 'Rus Tili'),
            lessonNumber: lessonNum
          }, lightThumbPath);
          if (fs.existsSync(lightThumbPath) && fs.statSync(lightThumbPath).size > 10000) {
            thumbFile = lightThumbPath;
          }
        } catch (genErr) {
          console.warn(`    ⚠️ Yangi och muqova yaratishda ogohlantirish: ${genErr.message}`);
        }
      }
    } else if (isReadingText && renderCulturalThumbnail) {
      // Har bir Turk tili o'qish matni uchun video ID ga bog'langan 100% noyob och rangli muqova
      const storyThumbPath = path.join(OUTPUT_DIR, expectedStoryFile);
      const storyIndex = (String(v.videoId).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 45) + 2;
      const cleanStoryTitle = String(v.title || '')
        .replace(/\|.*/g, '')
        .replace(/Türkçe\s*\d+\.\s*Ders\s*/i, '')
        .replace(/[🎧✨📖🔥]/g, '')
        .trim() || v.title.substring(0, 28);
      if (fs.existsSync(storyThumbPath) && fs.statSync(storyThumbPath).size > 10000) {
        thumbFile = storyThumbPath;
      } else {
        try {
          console.log(`    🎨 Turk tili matni uchun 100% noyob och muqova yaratilmoqda: "${cleanStoryTitle}"...`);
          await renderCulturalThumbnail({
            course: 'turkish',
            courseName: 'Turk Tili',
            lessonNumber: storyIndex,
            customTopPill: "TURK TILI • TINGLAB O'RGANISH",
            customBadge: "TURK TILI • HIKOYA VA MATN",
            customTitle: cleanStoryTitle.substring(0, 32),
            customHook: "ORIGINAL AUDIO VA TARJIMA BILAN O'QING"
          }, storyThumbPath);
          if (fs.existsSync(storyThumbPath) && fs.statSync(storyThumbPath).size > 10000) {
            thumbFile = storyThumbPath;
          }
        } catch (storyErr) {
          console.warn(`    ⚠️ Matn muqovasini yaratishda xato: ${storyErr.message}`);
        }
      }
    }

    if (!thumbFile) {
      continue;
    }

    console.log(`[${updatedInThisRun + 1}/${maxToUpdate}] 🎨 Och rangli muqova YouTube'ga yuklanmoqda: "${v.title}"`);
    console.log(`    Fayl: ${path.basename(thumbFile)} (${(fs.statSync(thumbFile).size / 1024).toFixed(1)} KB)`);

    try {
      await yt.thumbnails.set({
        videoId: v.videoId,
        media: {
          mimeType: 'image/png',
          body: fs.createReadStream(thumbFile)
        }
      });

      console.log(`    ✅ MUVAFFAQIYAT! YouTube'da muqova yangilandi! (Video ID: ${v.videoId})\n`);
      history.updatedVideos[v.videoId] = {
        title: v.title,
        course: course,
        lessonNum: lessonNum,
        thumbFile: path.basename(thumbFile),
        updatedAt: new Date().toISOString()
      };
      history.totalUpdatedCount = Object.keys(history.updatedVideos).length;
      history.lastRun = new Date().toISOString();
      saveHistory(history);

      updatedInThisRun++;

      // Keyingi videodan oldin xavfsiz kutish
      if (updatedInThisRun < maxToUpdate) {
        console.log(`    ⏳ Xavfsiz oraliq: ${delaySec} soniya kutilmoqda...`);
        await new Promise(r => setTimeout(r, delaySec * 1000));
      }
    } catch (err) {
      console.error(`    ❌ Xatolik (${v.videoId}):`, err.message);
      if (err.message && (err.message.includes('quota') || err.message.includes('rateLimitExceeded') || err.message.includes('too many'))) {
        console.log(`\n⚠️ YouTube API kunlik limiti to'ldi (${updatedInThisRun} ta yangilandi). Ertaga avtomatik davom ettiriladi.`);
        break;
      }
    }
  }

  console.log(`\n===============================================================`);
  console.log(`  🎉 NATIJA: Bu safar ${updatedInThisRun} ta video muqovasi almashtirildi!`);
  console.log(`  Jami almashtirilgan: ${history.totalUpdatedCount || 0} ta`);
  console.log(`===============================================================\n`);
}

if (require.main === module) {
  const args = process.argv.slice(2);
  let max = 20; // Standart: 20 ta video
  let delay = 25; // 25 soniya oraliq

  args.forEach(a => {
    if (a.startsWith('--max=')) max = parseInt(a.split('=')[1], 10);
    if (a.startsWith('--delay=')) delay = parseInt(a.split('=')[1], 10);
  });

  runThumbnailUpdater({ max, delay })
    .then(() => process.exit(0))
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { runThumbnailUpdater, parseVideoCourseAndLesson, findMatchingThumbnail };
