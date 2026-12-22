// server.js
// Turk Tili YouTube Darslari — Admin Dashboard Serveri

const express = require('express');
const path = require('path');
const fs = require('fs');
const cors = require('cors');
const { lessons } = require('./lessons-data');
const { curriculum21to50 } = require('./lessons/curriculum-21-50');
const { curriculum51to100 } = require('./lessons/curriculum-51-100');
const { russianCurriculum } = require('./russian/russian-curriculum-200');
const { generateLessonVideo } = require('./video-generator');
const { YouTubeScheduleManager } = require('./youtube-schedule-manager');
const { YouTubeUploader } = require('./youtube-uploader');
const { YouTubeSchedulerDaemon } = require('./youtube-scheduler-daemon');
const { YouTubeRussianScheduleManager } = require('./youtube-russian-schedule-manager');
const { YouTubePolyglotScheduleManager } = require('./youtube-polyglot-schedule-manager');
const {
  GDriveBackupManager,
  TARGET_ACCOUNT,
  classifyArchiveFile,
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo,
  STUDIO_PRO_CUTOFF_MS,
  RUSSIAN_STUDIO_PRO_CUTOFF_MS
} = require('./gdrive_backup');
const { getDonationLinks, updateDonationLinks } = require('./donation_config');
const { syncAllSchedulesWithYouTube } = require('./sync_all_schedules_with_youtube');
const { AIStorageCleaner } = require('./ai-storage-cleaner');
const { NetworkManager } = require('./network_manager');
const {
  getTelegramConfig,
  saveTelegramConfig,
  syncTelegramConfigWithDrive,
  syncTelegramPostedWithDrive,
  postLessonToTelegramChannel,
  recordTelegramPost,
  sendTestChannelPost,
  backfillRecentLessonsToTelegram,
  applyTelegramBranding,
  resolveDonateLinks,
  getDonateStats,
  tgApiRequest,
  TelegramBotRunner
} = require('./telegram_bot');

let getPolyglotStatus = null;
let LANGUAGES_77 = [];
let masterCluster = null;
try {
  const poly = require('./polyglot/languages_catalog');
  LANGUAGES_77 = poly.LANGUAGES_77;
  const orch = require('./polyglot/round_robin_orchestrator');
  getPolyglotStatus = orch.getPolyglotStatus;
} catch (e) {}

try {
  const cl = require('./cluster/master_cluster_controller');
  masterCluster = cl.masterCluster;
} catch (e) {
  console.error("Cluster controller load err:", e);
}

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function getCandidateMetadataFilenames(mp4Name) {
  const names = [];
  if (!mp4Name || !mp4Name.endsWith('.mp4')) return names;
  let m;
  if ((m = mp4Name.match(/^lesson_([a-z0-9_]+)_(\d+)\.mp4$/i))) {
    const pad3 = String(parseInt(m[2], 10)).padStart(3, '0');
    names.push(`video_metadata_polyglot-${m[1].toLowerCase()}-lesson-${pad3}.json`);
  } else if ((m = mp4Name.match(/^polyglot-([a-z0-9_]+)-lesson-(\d+)\.mp4$/i))) {
    const pad3 = String(parseInt(m[2], 10)).padStart(3, '0');
    names.push(`video_metadata_polyglot-${m[1].toLowerCase()}-lesson-${pad3}.json`);
  } else if ((m = mp4Name.match(/^rus_lesson_(\d+)\.mp4$/i))) {
    const n = parseInt(m[1], 10);
    names.push(`video_metadata_rus-lesson-${n}.json`);
    names.push(`video_metadata_rus-lesson-${String(n).padStart(2, '0')}.json`);
  } else if ((m = mp4Name.match(/^lesson_(\d+)\.mp4$/i))) {
    const n = parseInt(m[1], 10);
    names.push(`video_metadata_lesson-${String(n).padStart(2, '0')}.json`);
    names.push(`video_metadata_lesson-${n}.json`);
  }
  return names;
}

// Mobil ilova yoki foydalanuvchi videoni yuklab olganda telefonda saqlangan deb qayd etish (O(1) to'g'ridan-to'g'ri metadata yozuvi)
app.get('/output/:filename', (req, res, next) => {
  const fileName = req.params.filename;
  if (fileName && fileName.endsWith('.mp4')) {
    try {
      const outDir = path.join(__dirname, 'output');
      for (const mf of getCandidateMetadataFilenames(fileName)) {
        const p = path.join(outDir, mf);
        if (!fs.existsSync(p)) continue;
        const m = JSON.parse(fs.readFileSync(p, 'utf8'));
        m.transferredToPhone = true;
        m.transferredAt = new Date().toISOString();
        fs.writeFileSync(p, JSON.stringify(m, null, 2), 'utf8');
        break;
      }
    } catch (e) {}
  }
  next();
});

app.use('/output', express.static(path.join(__dirname, 'output')));

// SSE mijozlar ro'yxati (jonli loglar uchun)
let sseClients = [];
let buildLogs = [];

function broadcastLog(message) {
  const logItem = {
    time: new Date().toLocaleTimeString(),
    message: message
  };
  buildLogs.push(logItem);
  if (buildLogs.length > 300) buildLogs.shift();

  sseClients.forEach(client => {
    client.res.write(`data: ${JSON.stringify(logItem)}\n\n`);
  });
}

// Dinamik Wi-Fi va Internet (Cloudflare Tunnel) aloqa menejeri
const networkManager = new NetworkManager(PORT, (msg) => {
  broadcastLog(msg);
});
networkManager.startMonitoring();

// 0. Dinamik aloqa va qidiruv ma'lumotlari (Avto-Discovery)
app.get('/api/discovery', (req, res) => {
  res.json(networkManager.getConnectionInfo());
});

// 0.1. Qattiq disk xotirasi monitoringi va ogohlantirish tizimi
function getStorageStatus() {
  const drives = ['C:\\', 'D:\\', 'E:\\', 'F:\\', 'G:\\'];
  const results = [];
  let driveC = null;

  for (const drv of drives) {
    try {
      const s = fs.statfsSync(drv);
      const freeGB = Number((s.bfree * s.bsize / (1024 ** 3)).toFixed(2));
      const totalGB = Number((s.blocks * s.bsize / (1024 ** 3)).toFixed(2));
      const usedGB = Number((totalGB - freeGB).toFixed(2));
      const info = {
        drive: drv,
        freeGB,
        totalGB,
        usedGB,
        percentFree: Number(((freeGB / totalGB) * 100).toFixed(1))
      };
      if (drv === 'C:\\') driveC = info;
      results.push(info);
    } catch (e) {}
  }

  const isLow = driveC ? driveC.freeGB < 20.0 : false;
  const isCritical = driveC ? driveC.freeGB < 13.0 : false;
  let alertMessage = null;

  if (isCritical) {
    alertMessage = `🚨 DIQQAT: Kompyuter C: diskida atigi ${driveC.freeGB} GB qoldi (jiddiy to'lish xavfi)! Iltimos, qo'shimcha tashqi qattiq disk (HDD/SSD) ulang.`;
  } else if (isLow) {
    alertMessage = `⚠️ OGOHLANTIRISH: Kompyuter C: diskida ${driveC.freeGB} GB qoldi. Xotira to'lishining oldini olish uchun qo'shimcha qattiq disk (HDD/SSD) topib ulash tavsiya etiladi.`;
  }

  return {
    driveC,
    allDrives: results,
    isLow,
    isCritical,
    alertMessage,
    timestamp: new Date().toISOString()
  };
}

app.get('/api/system/storage-status', (req, res) => {
  res.json(getStorageStatus());
});

// Har 60 soniyada xotirani avto-tekshirish va xavfsiz tozalash
let lastDiskWarningTime = 0;
setInterval(() => {
  try {
    const st = getStorageStatus();
    if (st.isLow) {
      if (Date.now() - lastDiskWarningTime > 15 * 60 * 1000) { // Har 15 daqiqada logda eslatish
        lastDiskWarningTime = Date.now();
        broadcastLog(st.alertMessage);
      }
      // AI tozalagich faqat telefonga o'tgan yoki YouTube'ga yuklangan fayllarni tozalaydi
      const cleanRes = aiCleaner.executeAiCleanup();
      if (cleanRes.deletedCount > 0) {
        cachedSyncPackage = null;
        broadcastLog(`🧹 [Avto-Xotira Bo'shatildi] ${cleanRes.aiSummary}`);
      }
    }
  } catch (e) {}
}, 60000);

// 1. Darslar ro'yxati
app.get('/api/lessons', (req, res) => {
  const enrichedLessons = lessons.map(l => {
    const schItem = scheduleManager.schedule.find(s => s.lessonId === l.id);
    let metadata = null;
    const lessonMetaPath = path.join(__dirname, 'output', `video_metadata_${l.id}.json`);
    const fallbackMetaPath = path.join(__dirname, 'output', 'video_metadata.json');

    if (fs.existsSync(lessonMetaPath)) {
      try { metadata = JSON.parse(fs.readFileSync(lessonMetaPath, 'utf8')); } catch (e) {}
    } else if (fs.existsSync(fallbackMetaPath)) {
      try {
        const fb = JSON.parse(fs.readFileSync(fallbackMetaPath, 'utf8'));
        if (fb.lessonId === l.id) metadata = fb;
      } catch (e) {}
    }

    const realFileExists = !!(l.renderedFile && fs.existsSync(path.join(__dirname, 'output', l.renderedFile)));
    const isOnPhone = !!(schItem?.isOnPhone || schItem?.transferredToPhone || schItem?.status === 'on_phone' || metadata?.isOnPhone || metadata?.transferredToPhone || metadata?.deletedFromPC);
    const isPublished = schItem?.status === 'published';
    const isRendered = realFileExists || isOnPhone || isPublished;

    return {
      ...l,
      isRendered: isRendered,
      realFileExists: realFileExists,
      isOnPhone: isOnPhone,
      isPublished: isPublished,
      status: schItem ? schItem.status : (isOnPhone ? 'on_phone' : 'pending'),
      youtubeUrl: schItem ? schItem.youtubeUrl : null,
      metadata: metadata
    };
  });

  res.json({ lessons: enrichedLessons });
});

// 1.1. 21-50 darslar o'quv rejasi va SEO
app.get('/api/curriculum-21-50', (req, res) => {
  res.json({ curriculum: curriculum21to50 });
});

// 1.2. 51-100 darslar o'quv rejasi va SEO (C1, Akademik, Biznes, C2, TÖMER)
app.get('/api/curriculum-51-100', (req, res) => {
  res.json({ curriculum: curriculum51to100 });
});

// 1.3. Rus tili 200 ta dars to'liq o'quv dasturi (A1 - C2)
app.get('/api/russian/curriculum', (req, res) => {
  const level = req.query.level;
  if (level) {
    const filtered = russianCurriculum.filter(l => l.level.toLowerCase().includes(level.toLowerCase()));
    return res.json({ total: filtered.length, curriculum: filtered });
  }
  res.json({ total: russianCurriculum.length, curriculum: russianCurriculum });
});

// 1.4. Rus tili 1-5 darslari va render holati
app.get('/api/russian/lessons', (req, res) => {
  const outputDir = path.join(__dirname, 'output');
  const enriched = [1, 2, 3, 4, 5].map(num => {
    const pad = String(num).padStart(2, '0');
    const id = `rus-lesson-${pad}`;
    const curr = russianCurriculum.find(c => c.lessonNumber === num);
    const isRendered = curr && curr.renderedFile && fs.existsSync(path.join(outputDir, curr.renderedFile));
    const thumbExists = curr && curr.thumbnailFile && fs.existsSync(path.join(outputDir, curr.thumbnailFile));
    let metadata = null;
    const metaPath = path.join(outputDir, `video_metadata_${id}.json`);
    if (fs.existsSync(metaPath)) {
      try { metadata = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
    }
    return {
      ...(curr || {}),
      isRendered: !!isRendered,
      thumbExists: !!thumbExists,
      metadata
    };
  });
  res.json({ lessons: enriched });
});

// 1.5. Rus tili render qilish statusi
app.get('/api/russian/render-status', (req, res) => {
  const statusFile = path.join(__dirname, 'output', 'russian_render_status.json');
  if (fs.existsSync(statusFile)) {
    try {
      const data = JSON.parse(fs.readFileSync(statusFile, 'utf8'));
      return res.json(data);
    } catch (e) {}
  }
  res.json({ status: 'idle', progressPercent: 0 });
});

// 1.5b. Polyglot barcha tayyorlangan darslar ro'yxati (206+ darslar)
app.get('/api/polyglot/all-lessons', (req, res) => {
  try {
    const outputDir = path.join(__dirname, 'output');
    if (!fs.existsSync(outputDir)) return res.json({ total: 0, lessons: [] });

    const metaFiles = fs.readdirSync(outputDir).filter(f => f.startsWith('video_metadata_polyglot-') && f.endsWith('.json'));
    const { LANGUAGES_77 } = require('./polyglot/languages_catalog');

    const lessons = [];
    metaFiles.forEach(mf => {
      try {
        const m = JSON.parse(fs.readFileSync(path.join(outputDir, mf), 'utf8'));
        const lang = LANGUAGES_77.find(l => l.id === m.course) || { name: m.courseName || m.course, flag: '🌍', native: '' };
        const vPath = path.join(outputDir, m.renderedFile);
        const tPath = path.join(outputDir, m.thumbnailFile);
        const videoExists = fs.existsSync(vPath);
        const thumbExists = fs.existsSync(tPath);

        lessons.push({
          ...m,
          flag: lang.flag,
          native: lang.native,
          videoExists,
          thumbExists,
          videoDownloadUrl: `/output/${m.renderedFile}`,
          thumbDownloadUrl: `/output/${m.thumbnailFile}`
        });
      } catch (e) {}
    });

    // Saralash: round, keyin til nomi
    lessons.sort((a, b) => {
      const rA = a.lessonNumber || a.round || 1;
      const rB = b.lessonNumber || b.round || 1;
      if (rA !== rB) return rA - rB;
      return (a.courseName || '').localeCompare(b.courseName || '');
    });

    const courseFilter = req.query.course;
    const roundFilter = req.query.round ? parseInt(req.query.round, 10) : null;
    let filtered = lessons;
    if (courseFilter) filtered = filtered.filter(l => l.course === courseFilter);
    if (roundFilter) filtered = filtered.filter(l => (l.round || l.lessonNumber) === roundFilter);

    res.json({
      total: lessons.length,
      filteredCount: filtered.length,
      lessons: filtered
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const MIN_VALID_MP4_BYTES = 2 * 1024 * 1024;

function extractLessonRefFromFilename(fname, fallbackCourse = null) {
  const base = path.basename(String(fname || ''));
  let m;
  if ((m = base.match(/^polyglot-([a-z0-9_]+?)-lesson-(\d+)\.mp4$/i))) {
    return { course: m[1].toLowerCase(), num: parseInt(m[2], 10) };
  }
  if ((m = base.match(/^lesson_([a-z0-9_]+?)_(\d+)\.mp4$/i))) {
    return { course: m[1].toLowerCase(), num: parseInt(m[2], 10) };
  }
  if ((m = base.match(/^turk_lesson_(\d+)/i)) || (m = base.match(/^lesson_(\d+)(?:_|\.)/i))) {
    return { course: 'turkish', num: parseInt(m[1], 10) };
  }
  if ((m = base.match(/^rus_lesson_(\d+)/i)) || (m = base.match(/^rus-lesson-(\d+)/i))) {
    return { course: 'russian', num: parseInt(m[1], 10) };
  }
  return fallbackCourse ? { course: String(fallbackCourse).toLowerCase(), num: null } : null;
}

function getCanonicalLanguagePlaylists() {
  const plPath = path.join(__dirname, 'youtube_language_playlists.json');
  let rawMap = {};
  if (fs.existsSync(plPath)) {
    try { rawMap = JSON.parse(fs.readFileSync(plPath, 'utf8')); } catch (e) {}
  }
  const canonical = {};
  const validIds = new Set(LANGUAGES_77.map(l => l.id));
  for (const [k, v] of Object.entries(rawMap)) {
    if (validIds.has(k) && v && (v.id || v.playlistId)) {
      canonical[k] = v;
    }
  }
  if (!canonical.turkish) {
    canonical.turkish = { id: 'PLOjB6jgPvuFA', title: "Turk Tili 0 dan Boshlab O'rganish (1-100 Darslar)", url: 'https://www.youtube.com/playlist?list=PLOjB6jgPvuFA' };
  }
  if (!canonical.russian) {
    canonical.russian = { id: 'PLNriQKlfpcm4', title: "Rus Tili 0 dan Boshlab O'rganish (1-200 Darslar)", url: 'https://www.youtube.com/playlist?list=PLNriQKlfpcm4' };
  }
  return canonical;
}

function computeAllCoursesMetrics() {
  const outputDir = path.join(__dirname, 'output');
  const phoneBackupDir = path.join(__dirname, 'phone_backup');
  const outputFiles = fs.existsSync(outputDir) ? fs.readdirSync(outputDir) : [];
  const outputFilesSet = new Set(outputFiles);
  const gdFiles = (gdriveBackup && gdriveBackup.state && gdriveBackup.state.backedUpFiles) || {};

  const statsMap = new Map();
  LANGUAGES_77.forEach(l => {
    statsMap.set(l.id, {
      id: l.id,
      name: l.name,
      flag: l.flag,
      native: l.native,
      cat: l.cat || 'popular',
      t1: l.t1,
      t2: l.t2,
      totalPlanned: l.total || 200,
      status: l.status || 'active',
      readyNums: new Set(),
      publishedNums: new Set(),
      localNums: new Set(),
      driveNums: new Set(),
      phoneNums: new Set()
    });
  });

  const addReady = (courseId, num, source) => {
    const item = statsMap.get(courseId);
    if (!item || !num || num < 1 || num > item.totalPlanned) return;
    item.readyNums.add(num);
    if (source === 'local') item.localNums.add(num);
    if (source === 'drive') item.driveNums.add(num);
    if (source === 'phone') item.phoneNums.add(num);
  };

  // 1. Google Drive 5TB indeksi (haqiqiy >= 2MB videolar)
  for (const [fname, rec] of Object.entries(gdFiles)) {
    if (!fname.endsWith('.mp4')) continue;
    const sz = Number((rec && rec.size) || 0);
    if (sz > 0 && sz < MIN_VALID_MP4_BYTES) continue;
    const ref = extractLessonRefFromFilename(fname, rec && rec.course);
    if (ref && ref.num) addReady(ref.course, ref.num, 'drive');
  }

  // 2. Lokal output/ va phone_backup/ papkalaridagi valid .mp4 fayllar
  for (const dir of [outputDir, phoneBackupDir]) {
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.mp4')) continue;
      try {
        if (fs.statSync(path.join(dir, f)).size < MIN_VALID_MP4_BYTES) continue;
        const ref = extractLessonRefFromFilename(f);
        if (ref && ref.num) addReady(ref.course, ref.num, 'local');
      } catch (e) {}
    }
  }

  // 3. Jadvaldagi published darslar va YouTube holati (haqiqiy sonlar)
  const turkSched = scheduleManager ? scheduleManager.getSchedule() : [];
  const rusSched = russianScheduleManager ? russianScheduleManager.getSchedule() : [];
  const polySched = polyglotScheduleManager ? polyglotScheduleManager.getSchedule() : [];

  const markPub = (courseId, num, item) => {
    const entry = statsMap.get(courseId);
    if (!entry || !num) return;
    const isPub = item.status === 'published' || item.isPublished || (item.youtubeVideoId && !String(item.youtubeVideoId).startsWith('mock_'));
    if (isPub) {
      entry.publishedNums.add(num);
      addReady(courseId, num, 'published');
    }
    if (item.transferredToPhone || item.isOnPhone || item.status === 'on_phone') {
      entry.phoneNums.add(num);
      const gdRec = item.renderedFile ? gdFiles[item.renderedFile] : null;
      if (!gdRec || !gdRec.size || gdRec.size >= MIN_VALID_MP4_BYTES) {
        addReady(courseId, num, 'phone');
      }
    }
  };

  turkSched.forEach(s => markPub('turkish', Number(s.lessonNumber), s));
  rusSched.forEach(s => markPub('russian', Number(s.lessonNumber), s));
  polySched.forEach(s => markPub(s.course, Number(s.lessonNumber || s.round), s));

  const courses = Array.from(statsMap.values()).map(item => {
    const readyCount = item.readyNums.size;
    const publishedCount = item.publishedNums.size;
    const roundsReady = Array.from(item.readyNums).sort((a, b) => a - b);
    return {
      id: item.id,
      name: item.name,
      flag: item.flag,
      native: item.native,
      cat: item.cat,
      t1: item.t1,
      t2: item.t2,
      totalPlanned: item.totalPlanned,
      readyCount,
      publishedCount,
      driveReadyCount: item.driveNums.size,
      readyPercent: Math.min(100, Math.round((readyCount / item.totalPlanned) * 100)),
      publishedPercent: Math.min(100, Math.round((publishedCount / item.totalPlanned) * 100)),
      roundsReady,
      status: item.status
    };
  });

  const totalAllLessons = courses.reduce((s, c) => s + c.totalPlanned, 0);
  const totalReadyVideos = courses.reduce((s, c) => s + c.readyCount, 0);
  const totalPublishedVideos = courses.reduce((s, c) => s + c.publishedCount, 0);
  const allCombinedSchedule = [
    ...turkSched.map(s => ({ ...s, course: 'turkish' })),
    ...rusSched.map(s => ({ ...s, course: 'russian' })),
    ...polySched
  ];
  const totalScheduledVideos = allCombinedSchedule.filter(s => s.status === 'scheduled').length;
  const totalScheduleCount = allCombinedSchedule.length;

  return {
    outputDir,
    outputFiles,
    outputFilesSet,
    gdFiles,
    turkSched,
    rusSched,
    polySched,
    courses,
    totalAllLessons,
    totalReadyVideos,
    totalPublishedVideos,
    totalScheduledVideos,
    totalScheduleCount
  };
}

// 1.6b. Polyglot barcha 77 ta til bo'yicha to'liq statistika (Drive + Lokal + YouTube sinxron)
app.get('/api/polyglot/courses-stats', (req, res) => {
  try {
    const m = computeAllCoursesMetrics();
    res.json({
      totalCourses: m.courses.length,
      totalAllLessons: m.totalAllLessons,
      totalPolyglotReady: m.totalReadyVideos,
      totalReadyVideos: m.totalReadyVideos,
      totalPublishedVideos: m.totalPublishedVideos,
      courses: m.courses
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Bitta dars ma'lumotlari
app.get('/api/lesson/:id', (req, res) => {
  const lesson = lessons.find(l => l.id === req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Dars topilmadi' });
  
  const realFileExists = !!(lesson.renderedFile && fs.existsSync(path.join(__dirname, 'output', lesson.renderedFile)));
  const thumbExists = !!(lesson.thumbnailFile && fs.existsSync(path.join(__dirname, 'output', lesson.thumbnailFile)));

  let metadata = null;
  const lessonMetaPath = path.join(__dirname, 'output', `video_metadata_${lesson.id}.json`);
  if (fs.existsSync(lessonMetaPath)) {
    try { metadata = JSON.parse(fs.readFileSync(lessonMetaPath, 'utf8')); } catch (e) {}
  }

  const schItem = scheduleManager.schedule.find(s => s.lessonId === lesson.id);
  const isOnPhone = !!(schItem?.isOnPhone || schItem?.transferredToPhone || schItem?.status === 'on_phone' || metadata?.isOnPhone || metadata?.transferredToPhone || metadata?.deletedFromPC);
  const isPublished = schItem?.status === 'published';

  res.json({
    lesson,
    videoExists: realFileExists || isOnPhone || isPublished,
    realFileExists,
    isOnPhone,
    isPublished,
    status: schItem ? schItem.status : (isOnPhone ? 'on_phone' : (realFileExists ? 'ready' : 'pending')),
    youtubeUrl: schItem ? schItem.youtubeUrl : null,
    thumbExists: thumbExists,
    metadata
  });
});

// 3. YouTube Paketi (Title, Description, Tags, Timestamps)
app.get('/api/youtube-kit/:id', (req, res) => {
  const lesson = lessons.find(l => l.id === req.params.id);
  if (!lesson) return res.status(404).json({ error: 'Dars topilmadi' });

  const lessonMetaPath = path.join(__dirname, 'output', `video_metadata_${lesson.id}.json`);
  const fallbackMetaPath = path.join(__dirname, 'output', 'video_metadata.json');
  let meta = null;

  if (fs.existsSync(lessonMetaPath)) {
    try { meta = JSON.parse(fs.readFileSync(lessonMetaPath, 'utf8')); } catch (e) {}
  } else if (fs.existsSync(fallbackMetaPath)) {
    try { meta = JSON.parse(fs.readFileSync(fallbackMetaPath, 'utf8')); } catch (e) {}
  }

  let timestampsText = '';
  if (meta && meta.timestamps && meta.timestamps.length > 0) {
    timestampsText = meta.timestamps.map(t => `${t.time} - ${t.part}`).join('\n');
  }

  res.json({
    title: lesson.youtube.title,
    description: lesson.youtube.description,
    tags: lesson.youtube.tags,
    tagsString: lesson.youtube.tags.join(', '),
    timestamps: timestampsText
  });
});

// 4. Video Streaming (HTML5 Range Request qo'llab-quvvatlash)
app.get('/api/video/:filename', (req, res) => {
  const videoPath = path.join(__dirname, 'output', req.params.filename);
  if (!fs.existsSync(videoPath)) {
    return res.status(404).send('Video topilmadi');
  }

  const stat = fs.statSync(videoPath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(videoPath, { start, end });
    const head = {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': 'video/mp4',
    };
    res.writeHead(206, head);
    file.pipe(res);
  } else {
    const head = {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
    };
    res.writeHead(200, head);
    fs.createReadStream(videoPath).pipe(res);
  }
});

// 5. Videoni yuklab olish
app.get('/api/download/video/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'output', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).send('Fayl topilmadi');
  }
});

// 6. Muqovani yuklab olish
app.get('/api/download/thumbnail/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'output', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).send('Fayl topilmadi');
  }
});

// 6.1. PPTX Taqdimotni yuklab olish
app.get('/api/download/pptx/:filename', (req, res) => {
  const filePath = path.join(__dirname, 'output', req.params.filename);
  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).send('PPTX fayl topilmadi');
  }
});

// 7. Video Render SSE hodisalari
app.get('/api/render-stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const clientId = Date.now();
  const newClient = { id: clientId, res };
  sseClients.push(newClient);

  // Oldingi loglarni yuborish
  buildLogs.forEach(log => {
    res.write(`data: ${JSON.stringify(log)}\n\n`);
  });

  req.on('close', () => {
    sseClients = sseClients.filter(c => c.id !== clientId);
  });
});

// 8. Yangi render boshlash
let isRendering = false;
let stopRequested = false;

app.post('/api/render/:id', async (req, res) => {
  if (isRendering) {
    return res.status(400).json({ error: 'Boshqa video ayni vaqtda render qilinmoqda...' });
  }

  const schItem = scheduleManager.schedule.find(s => s.lessonId === req.params.id);
  const isOnPhone = !!(schItem?.isOnPhone || schItem?.transferredToPhone || schItem?.status === 'on_phone' || schItem?.status === 'published');
  if (isOnPhone && !req.query.force) {
    return res.json({ 
      message: 'Ushbu dars allaqachon tayyor va telefonda mavjud! Qayta render qilish talab etilmaydi.',
      isOnPhone: true 
    });
  }

  isRendering = true;
  stopRequested = false;
  broadcastLog(`🎬 Foydalanuvchi buyrug'i: "${req.params.id}" darsi renderi boshlandi!`);
  res.json({ message: 'Render jarayoni boshlandi' });

  try {
    await generateLessonVideo(req.params.id, (msg) => {
      broadcastLog(msg);
    });
    broadcastLog('🎉 Dars muvaffaqiyatli yakunlandi!');
  } catch (err) {
    broadcastLog(`❌ Xatolik: ${err.message}`);
  } finally {
    isRendering = false;
  }
});

// 8.1. Avto-render: Barcha qolgan darslarni ketma-ket render qilish (1-100)
app.post('/api/auto-render/start', async (req, res) => {
  if (isRendering) {
    return res.status(400).json({ error: 'Boshqa render jarayoni ayni paytda faol!' });
  }

  isRendering = true;
  stopRequested = false;
  broadcastLog('🚀 AVTO-RENDER: Darslar tekshiruvi boshlandi...');
  res.json({ message: 'Avto-render boshlandi' });

  (async () => {
    try {
      let renderCount = 0;
      for (let i = 0; i < lessons.length; i++) {
        if (stopRequested) {
          broadcastLog('⏹️ Foydalanuvchi buyrug\'i bilan avto-render to\'xtatildi!');
          break;
        }

        const l = lessons[i];
        const schItem = scheduleManager.schedule.find(s => s.lessonId === l.id);
        const isOnPhone = !!(schItem?.isOnPhone || schItem?.transferredToPhone || schItem?.status === 'on_phone' || schItem?.status === 'published');
        const videoPath = path.join(__dirname, 'output', l.renderedFile || `lesson_${l.id}.mp4`);

        // Turk tili darslari telefonda to'liq mavjud bo'lsa yoki allaqachon e'lon qilingan bo'lsa, mutlaqo qayta render qilinmaydi!
        if (isOnPhone || (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 2000000)) {
          continue;
        }

        renderCount++;
        broadcastLog(`\n▶️ [Avto-Render] ${l.lessonNumber}-Dars boshlandi: ${l.title}`);
        await generateLessonVideo(l.id, (msg) => broadcastLog(msg));
        broadcastLog(`✅ [Avto-Render] ${l.lessonNumber}-Dars muvaffaqiyatli yakunlandi!`);
      }

      if (!stopRequested) {
        if (renderCount === 0) {
          broadcastLog('✅ Barcha turk tili darslari (1-100) telefonda mavjud yoki YouTube\'da e\'lon qilingan. Hech qanday qayta render talab etilmaydi!');
        } else {
          broadcastLog('🎉 BARCHA DARSLAR MUVAFFAQIYATLI RENDER QILINDI!');
        }
      }
    } catch (err) {
      broadcastLog(`❌ Avto-renderda xatolik: ${err.message}`);
    } finally {
      isRendering = false;
      stopRequested = false;
    }
  })();
});

// 8.2. Renderni to'xtatish (Stop Render)
app.post('/api/render/stop', (req, res) => {
  stopRequested = true;
  isRendering = false;
  broadcastLog('🛑 To\'xtatish buyrug\'i yuborildi. Render to\'xtatilmoqda...');
  res.json({ message: 'Render to\'xtatish buyrug\'i yuborildi' });
});

// ==========================================
// 9. YOUTUBE AVTO-JADVAL VA YUKLASH TIZIMI
// ==========================================
const scheduleManager = new YouTubeScheduleManager();
const russianScheduleManager = new YouTubeRussianScheduleManager();
const polyglotScheduleManager = new YouTubePolyglotScheduleManager();
const youtubeUploader = new YouTubeUploader();
const gdriveBackup = new GDriveBackupManager(broadcastLog);
if (masterCluster && typeof masterCluster.attachGDriveBackup === 'function') {
  masterCluster.attachGDriveBackup(gdriveBackup);
}
const schedulerDaemon = new YouTubeSchedulerDaemon(broadcastLog, scheduleManager, youtubeUploader, russianScheduleManager, polyglotScheduleManager, gdriveBackup);
const aiCleaner = new AIStorageCleaner(path.join(__dirname, 'output'), scheduleManager, russianScheduleManager, polyglotScheduleManager, gdriveBackup);

let currentUploadProgress = null;
schedulerDaemon.onProgressDetail = (prog) => {
  currentUploadProgress = {
    ...prog,
    isUploading: prog.stage !== 'completed'
  };
  if (prog.stage === 'completed') {
    setTimeout(() => {
      currentUploadProgress = null;
    }, 4000);
  }
};

// Server ishga tushganda daemon har 30 soniyada tekshiradi
schedulerDaemon.start(30000);

// Telegram Bot 24/7 (Kanal avto-post + Guruh nazoratchisi + Donat buyruqlari)
const telegramBotRunner = new TelegramBotRunner({
  broadcastLog,
  scheduleManager,
  russianScheduleManager,
  polyglotScheduleManager,
  gdriveBackup
});
telegramBotRunner.start();

// 9.0. Jonli yuklash jarayoni foiz va vaqt ma'lumotlari
app.get('/api/youtube/upload-progress', (req, res) => {
  res.json({ progress: currentUploadProgress });
});

// 9.1. Jadvalni olish
app.get('/api/youtube/schedule', (req, res) => {
  res.json({
    schedule: scheduleManager.getSchedule(),
    stats: scheduleManager.getStats(),
    isDaemonRunning: schedulerDaemon.isRunning,
    isConnected: youtubeUploader.isConnected()
  });
});

// 9.2. Aqlli Jadval Generatorini ishga tushirish (Preset: Kuniga 2 marta - 06:00 va 13:00)
app.post('/api/youtube/schedule/preset', (req, res) => {
  const { startDate = '2026-10-16', times = ['06:00', '13:00'] } = req.body;
  const updatedSchedule = scheduleManager.generatePreset({ startDate, times });
  broadcastLog(`📅 [YouTube Jadval] Yangi avtomatik jadval o'rnatildi: ${startDate} dan boshlab, ${times.join(', ')}`);
  res.json({
    message: 'Jadval muvaffaqiyatli tuzildi va 100 ta darsga tadbiq qilindi!',
    schedule: updatedSchedule,
    stats: scheduleManager.getStats()
  });
});

// 9.3. Bitta darsning rejasini tahrirlash
app.post('/api/youtube/schedule/update', (req, res) => {
  const { lessonId, scheduledAt, privacyStatus, status } = req.body;
  try {
    const updated = scheduleManager.updateLesson(lessonId, {
      ...(scheduledAt !== undefined && { scheduledAt }),
      ...(privacyStatus !== undefined && { privacyStatus }),
      ...(status !== undefined && { status })
    });
    res.json({ success: true, item: updated });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// 9.4. Darsni zudlik bilan YouTube'ga yuklash
app.post('/api/youtube/upload-now/:lessonId', async (req, res) => {
  try {
    res.json({ message: 'Yuklash jarayoni boshlandi. Terminal loglarini kuzating.' });
    await schedulerDaemon.uploadImmediately(req.params.lessonId);
  } catch (err) {
    console.error('Yuklashda xatolik:', err.message);
  }
});

// 9.4.1. Polyglot YouTube jadvali va yuklash
app.get('/api/youtube/polyglot/schedule', (req, res) => {
  res.json({
    schedule: polyglotScheduleManager.getSchedule(req.query.course || null),
    stats: polyglotScheduleManager.getStats(),
    isDaemonRunning: schedulerDaemon.isRunning,
    isConnected: youtubeUploader.isConnected()
  });
});

app.post('/api/youtube/polyglot/upload/:lessonId', async (req, res) => {
  try {
    res.json({ message: `Polyglot darsni (${req.params.lessonId}) yuklash boshlandi.` });
    await schedulerDaemon.uploadImmediately(req.params.lessonId);
  } catch (err) {
    console.error('Polyglot yuklashda xatolik:', err.message);
  }
});

// Helper PC uchun avtomatik o'rnatuvchi va fayllarni yuklab olish yo'llari
app.get(['/install.ps1', '/install-worker.ps1', '/api/cluster/install-worker.ps1', '/api/cluster/setup.ps1'], (req, res) => {
  const filePath = path.join(__dirname, 'install-worker.ps1');
  if (fs.existsSync(filePath)) {
    let script = fs.readFileSync(filePath, 'utf8');
    const currentHost = req.headers.host || '10.34.54.209:3000';
    const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
    const currentLocalUrl = `${proto}://${currentHost}`;
    const liveCloudUrl = networkManager.cloudUrl || currentLocalUrl;

    script = script.replace(/\$masterUrl = "https:\/\/[^"]+"/g, `$masterUrl = "${liveCloudUrl}"`);
    script = script.replace(/\$localMaster = "http:\/\/[^"]+"/g, `$localMaster = "${currentLocalUrl}"`);
    script = script.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, liveCloudUrl);

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(script);
  } else {
    res.status(404).send('install-worker.ps1 topilmadi');
  }
});

// Hetzner Online / Linux VPS uchun 1-klikda avtomatik o'rnatuvchi bash skripti
app.get(['/setup-hetzner.sh', '/install-worker.sh', '/api/cluster/setup-hetzner.sh'], (req, res) => {
  const hetznerScriptPath = path.join(__dirname, '..', 'scripts', 'setup-hetzner-worker.sh');
  if (fs.existsSync(hetznerScriptPath)) {
    let script = fs.readFileSync(hetznerScriptPath, 'utf8');
    const currentHost = req.headers.host || '10.34.54.209:3000';
    const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
    const liveCloudUrl = networkManager.cloudUrl || `${proto}://${currentHost}`;

    script = script.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, liveCloudUrl);
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(script);
  } else {
    res.status(404).send('setup-hetzner-worker.sh topilmadi');
  }
});

// 1-Klikda ishlovchi tayyor Worker_Setup.bat faylini dinamik generatsiya qilish (Cluster_Update.bat bilan mos)
app.get(['/download/Worker_Setup.bat', '/download/setup-worker.bat', '/api/cluster/download-setup-bat'], (req, res) => {
  const currentHost = req.headers.host || '10.34.54.209:3000';
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const originUrl = `${proto}://${currentHost}`;
  const ps1Url = `${originUrl}/download/Cluster_Update.ps1`;

  const bat = [
    '@echo off',
    'chcp 65001 >nul',
    'title VideoGeneratorCluster - Windows 10 / Windows 11 Auto-Installer',
    `set "MASTER_URL=${originUrl}"`,
    'set "TMP_PS1=%TEMP%\\Cluster_Update.ps1"',
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '${ps1Url}' -OutFile '%TEMP%\\Cluster_Update.ps1' -UseBasicParsing"`,
    'net session >nul 2>&1',
    'if %errorlevel% neq 0 (',
    '    echo Administrator huquqi so\'ralmoqda (C:\\Program Files\\VideoGeneratorCluster uchun)...',
    '    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath \'powershell.exe\' -ArgumentList \'-NoProfile -ExecutionPolicy Bypass -File \\""%TMP_PS1%\\"" -MasterUrl \\""%MASTER_URL%\\""\' -Verb RunAs"',
    '    exit /b 0',
    ')',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%TMP_PS1%" -MasterUrl "%MASTER_URL%"',
    'echo.',
    'pause'
  ].join('\r\n');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', 'attachment; filename="Worker_Setup.bat"');
  res.send(bat);
});

app.get(['/download/worker-package.zip', '/download/Polyglot_Worker_Package.zip', '/download/Polyglot_Cluster_Portable.zip'], (req, res) => {
  const portablePath = path.join(__dirname, '..', 'Polyglot_Cluster_Portable.zip');
  const pkgPath = path.join(__dirname, 'output', 'Polyglot_Worker_Package.zip');
  const chosen = fs.existsSync(portablePath) ? portablePath : (fs.existsSync(pkgPath) ? pkgPath : null);
  if (chosen) {
    res.download(chosen, 'Polyglot_Cluster_Portable.zip');
  } else {
    res.status(404).send('Polyglot_Cluster_Portable.zip topilmadi');
  }
});

app.get(['/download/worker-package.tar', '/download/Polyglot_Worker_Package.tar'], (req, res) => {
  const filePath = path.join(__dirname, 'output', 'Polyglot_Worker_Package.tar');
  if (fs.existsSync(filePath)) {
    res.download(filePath, 'Polyglot_Worker_Package.tar');
  } else {
    res.status(404).send('Polyglot_Worker_Package.tar topilmadi');
  }
});

// 9.5. Daemonni yoqish / o'chirish
app.post('/api/youtube/schedule/daemon/toggle', (req, res) => {
  if (schedulerDaemon.isRunning) {
    schedulerDaemon.stop();
  } else {
    schedulerDaemon.start(30000);
  }
  res.json({ isRunning: schedulerDaemon.isRunning });
});

// 9.6. YouTube OAuth avtorizatsiya URL
app.get('/api/youtube/auth/url', (req, res) => {
  const url = youtubeUploader.getAuthUrl();
  res.json({
    authUrl: url,
    isConnected: youtubeUploader.isConnected()
  });
});

// 9.7. YouTube & Google Drive OAuth Callback
app.get('/api/youtube/auth/callback', async (req, res) => {
  const code = req.query.code;
  const state = req.query.state;
  if (!code) {
    return res.status(400).send('Avtorizatsiya kodi topilmadi');
  }

  try {
    if (state === 'gdrive_auth') {
      const { tokens } = await gdriveBackup.oauth2Client.getToken(code);
      await gdriveBackup.setTokens(tokens);
      broadcastLog(`🎉 Google Drive 5TB (${TARGET_ACCOUNT}) loyihaga muvaffaqiyatli ulandi!`);
      triggerBackgroundGDriveBackup();
      return res.send(`
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Google Drive 5TB Ulandi</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0c101c; color: #fff; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center; }
            .card { background: #161f36; padding: 40px; border-radius: 20px; border: 1px solid #10b981; box-shadow: 0 10px 25px rgba(0,0,0,0.5); max-width: 480px; }
            h2 { color: #34d399; margin: 0 0 10px 0; font-size: 22px; }
            p { color: #94a3b8; font-size: 14px; margin: 8px 0; line-height: 1.5; }
            .badge { background: #0f172a; padding: 8px 16px; border-radius: 8px; font-family: monospace; color: #38bdf8; display: inline-block; margin: 12px 0; }
          </style>
        </head>
        <body>
          <div class="card">
            <h2>☁️ Google Drive 5TB Muvaffaqiyatli Ulandi!</h2>
            <div class="badge">${TARGET_ACCOUNT} (5 TB)</div>
            <p>Arxiv jildi: <b>YouTube_Polyglot_Archive</b></p>
            <p>Endi barcha videolar va telefondagi darslar ushbu 5TB bulutda xavfsiz saqlanadi.</p>
          </div>
          <script>
            if (window.opener) {
              try { window.opener.location.reload(); } catch(e){}
            }
            setTimeout(() => { window.close(); }, 3000);
          </script>
        </body>
        </html>
      `);
    }

    await youtubeUploader.handleAuthCallback(code);
    broadcastLog('🎉 YouTube kanalingiz loyihaga muvaffaqiyatli ulandi!');
    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>YouTube Ulandi</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0c101c; color: #fff; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; text-align: center; }
          .card { background: #161f36; padding: 40px; border-radius: 20px; border: 1px solid #10b981; box-shadow: 0 10px 25px rgba(0,0,0,0.5); }
          h2 { color: #34d399; margin: 0 0 10px 0; font-size: 22px; }
          p { color: #94a3b8; font-size: 14px; margin: 6px 0; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>🎉 Tabriklaymiz!</h2>
          <p>YouTube kanalingiz loyihaga muvaffaqiyatli ulandi.</p>
          <p>Ushbu oyna avtomatik yopilmoqda...</p>
        </div>
        <script>
          if (window.opener) {
            try { window.opener.location.reload(); } catch(e){}
          }
          setTimeout(() => { window.close(); }, 2000);
        </script>
      </body>
      </html>
    `);
  } catch (err) {
    broadcastLog(`❌ YouTube ulanishida xatolik: ${err.message}`);
    res.status(500).send('Avtorizatsiya xatoligi: ' + err.message);
  }
});

// 9.8. Ulanilgan kanal ma'lumotlari
app.get('/api/youtube/channel', async (req, res) => {
  const info = await youtubeUploader.getChannelInfo();
  res.json({ channel: info, isConnected: !!info });
});

// 9.8.1. YouTube Kurs Pleylisti ma'lumotlari
app.get('/api/youtube/playlist', (req, res) => {
  const plFile = path.join(__dirname, 'youtube_playlist.json');
  if (fs.existsSync(plFile)) {
    try {
      const plData = JSON.parse(fs.readFileSync(plFile, 'utf8'));
      return res.json({ success: true, playlist: plData });
    } catch (e) {}
  }
  res.json({
    success: true,
    playlist: {
      playlistId: 'PLOjB6jgPvuFA',
      title: "Turk Tili 0 dan Boshlab O'rganish (1-100 Darslar)",
      url: 'https://www.youtube.com/playlist?list=PLOjB6jgPvuFA'
    }
  });
});

// 9.8.2. Barcha Jahon Tillari Pleylistlari (77 ta til xaritasi va taqsimot)
app.get('/api/youtube/playlists', (req, res) => {
  const playlists = getCanonicalLanguagePlaylists();
  res.json({
    success: true,
    count: Object.keys(playlists).length,
    playlists
  });
});

// 9.8.3. Videolarni tegishli til pleylistlariga avtomatik taqsimlash
app.post('/api/youtube/distribute-playlists', async (req, res) => {
  try {
    if (!youtubeUploader.isConnected()) {
      return res.status(400).json({ error: 'YouTube kanali ulanmagan' });
    }
    broadcastLog('📁 Videolarni til pleylistlariga taqsimlash boshlandi...');
    
    const plMapPath = path.join(__dirname, 'youtube_language_playlists.json');
    let map = fs.existsSync(plMapPath) ? JSON.parse(fs.readFileSync(plMapPath, 'utf8')) : {};
    
    const chRes = await youtubeUploader.getAllChannelVideos();
    const { LANGUAGES_77 } = require('./polyglot/languages_catalog');
    
    let distributed = 0;
    let created = 0;
    
    for (const v of chRes) {
      const t = v.title;
      let key = null;
      let name = null;

      if (!t.includes('Turkman') && (t.includes('AKILLI DİLENCİ') || t.includes('SOKAK KÖPEĞİ') || t.includes('MEVSİMLER') || t.includes('Biznes Turk') || t.includes('Turk'))) {
        key = 'turkish';
        name = 'Turk tili';
      } else {
        const sortedLangs = [...LANGUAGES_77].sort((a, b) => b.name.length - a.name.length);
        for (const l of sortedLangs) {
          const baseName = l.name.replace(' tili', '').trim().toLowerCase();
          if (baseName && t.toLowerCase().includes(baseName)) {
            key = l.id;
            name = l.name;
            break;
          }
        }
      }

      if (!key) {
        if (t.includes('Ibroniy')) { key = 'hebrew'; name = 'Ibroniy tili'; }
        else if (t.includes('Niderland')) { key = 'dutch'; name = 'Niderland tili'; }
        else if (t.includes('Gruzin')) { key = 'georgian'; name = 'Gruzin tili'; }
        else if (t.includes('Amxar')) { key = 'amharic'; name = 'Amxar tili'; }
        else if (t.includes('Mo\'g\'ul')) { key = 'mongolian'; name = 'Mo\'g\'ul tili'; }
      }

      if (key) {
        let pid = (map[key] && (map[key].id || map[key].playlistId)) ? (map[key].id || map[key].playlistId) : null;
        if (!pid && key === 'turkish') pid = 'PLOjB6jgPvuFA';
        if (!pid && key === 'russian') pid = 'PLNriQKlfpcm4';

        if (!pid) {
          try {
            pid = await youtubeUploader.getOrCreateLanguagePlaylist(key, name);
            if (pid) {
              created++;
              map[key] = { id: pid, playlistId: pid, title: name };
            }
          } catch (e) {}
        }

        if (pid) {
          try {
            const added = await youtubeUploader.addVideoToPlaylist(v.id, pid);
            if (added) distributed++;
          } catch (e) {}
        }
      }
    }

    broadcastLog(`✅ Pleylistlarga taqsimlash yakunlandi: ${distributed} ta dars biriktirildi.`);
    res.json({
      success: true,
      distributed,
      createdPlaylists: created,
      totalPlaylists: Object.keys(map).length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.9. YouTube Kanal bilan to'liq sinxronlash (Barcha tillar jadvallarini sinxronlash)
app.get('/api/youtube/sync', async (req, res) => {
  try {
    if (!youtubeUploader.isConnected()) {
      return res.status(400).json({ error: 'YouTube kanali ulanmagan' });
    }
    broadcastLog('🔄 YouTube kanali bilan barcha 77 ta til jadvallari sinxronlash boshlandi...');
    const syncRes = await syncAllSchedulesWithYouTube();
    const turkResult = await youtubeUploader.syncScheduleWithChannel(scheduleManager);
    cachedSyncPackage = null;
    broadcastLog(`✅ Sinxronlash yakunlandi: Kanalda ${syncRes.totalChannelVideos} ta video | Rus: +${syncRes.rusUpdated}, Turk: +${syncRes.turkUpdated}, Poliglot: +${syncRes.polyUpdated}.`);
    res.json({ ...turkResult, multiLangSync: syncRes });
  } catch (err) {
    broadcastLog(`❌ YouTube sinxronlash xatosi: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// 9.10. Kanaldagi barcha mavjud videolar ro'yxatini olish
app.get('/api/youtube/my-videos', async (req, res) => {
  try {
    if (!youtubeUploader.isConnected()) {
      return res.status(400).json({ error: 'YouTube kanali ulanmagan' });
    }
    const videos = await youtubeUploader.getAllChannelVideos();
    const info = await youtubeUploader.getChannelInfo();
    res.json({ channel: info, total: videos.length, videos });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.11. Soxta mock_ statuslarni tozalash (barchasini scheduled ga o'tkazish)
app.post('/api/youtube/reset-mock', (req, res) => {
  try {
    let schedule = scheduleManager.getSchedule();
    let resetCount = 0;
    schedule = schedule.map(item => {
      if (item.status === 'published' && (!item.youtubeVideoId || item.youtubeVideoId.startsWith('mock_'))) {
        resetCount++;
        return {
          ...item,
          status: 'scheduled',
          youtubeVideoId: null,
          youtubeUrl: null,
          lastLog: 'Rejalashtirilgan (Hali YouTube ga yuklanmagan)'
        };
      }
      return item;
    });
    scheduleManager.setSchedule(schedule);
    broadcastLog(`🧹 ${resetCount} ta darsning sinov holati tozalandi va Rejalashtirilgan holatiga qaytarildi.`);
    res.json({ success: true, resetCount, stats: scheduleManager.getStats() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Sync package in-memory kesh (Tezkor Wi-Fi javobi uchun)
let cachedSyncPackage = null;
let lastSyncPackageTime = 0;
const SYNC_PACKAGE_TTL = 20000; // 20 soniya

let cachedRusLessons = null;
function getCachedRusLessons() {
  if (cachedRusLessons) return cachedRusLessons;
  const rusLessonsDir = path.join(__dirname, 'russian', 'lessons');
  if (!fs.existsSync(rusLessonsDir)) return [];
  const rusFiles = fs.readdirSync(rusLessonsDir).filter(f => f.startsWith('rus-lesson-') && f.endsWith('.js'));
  cachedRusLessons = [];
  rusFiles.forEach(rf => {
    try {
      cachedRusLessons.push(require(path.join(rusLessonsDir, rf)));
    } catch (e) {}
  });
  return cachedRusLessons;
}

// ==========================================
// 9.11. GOOGLE DRIVE 5TB BULUTLI ZAXIRA (uchinchiakountim@gmail.com)
// ==========================================
app.get('/api/gdrive/status', async (req, res) => {
  try {
    const status = await gdriveBackup.getStatus();
    res.json(status);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 1-klik bilan Google Drive ga yo'naltirish (PC va Mobil uchun)
app.get(['/auth/gdrive', '/gdrive-auth'], (req, res) => {
  const url = gdriveBackup.getAuthUrl();
  if (url) {
    res.redirect(url);
  } else {
    res.status(500).send("Google OAuth mijoz sozlamalari topilmadi.");
  }
});

app.get('/api/gdrive/auth-url', (req, res) => {
  const url = gdriveBackup.getAuthUrl();
  if (req.query.redirect === '1' || (req.headers.accept && req.headers.accept.includes('text/html'))) {
    return res.redirect(url);
  }
  res.json({ url, targetAccount: TARGET_ACCOUNT, quota: '5 TB' });
});

// Google Drive 5TB fonga avtomatik zaxiralash yordamchisi
let isBgBackupRunning = false;
async function triggerBackgroundGDriveBackup() {
  if (isBgBackupRunning) return { started: false, reason: 'already_running' };
  const outDir = path.join(__dirname, 'output');
  const phoneDir = path.join(__dirname, 'phone_backup');
  const filesToScan = [];
  const filterValid = (f) => {
    const isMedia = f.endsWith('.mp4') || f.endsWith('.png');
    if (!isMedia) return false;
    const cls = classifyArchiveFile(f);
    return !cls.isTestOrTemp;
  };
  if (fs.existsSync(outDir)) {
    fs.readdirSync(outDir)
      .filter(filterValid)
      .forEach(f => filesToScan.push({ name: f, fullPath: path.join(outDir, f), isPhoneBackup: false }));
  }
  if (fs.existsSync(phoneDir)) {
    fs.readdirSync(phoneDir)
      .filter(filterValid)
      .forEach(f => filesToScan.push({ name: f, fullPath: path.join(phoneDir, f), isPhoneBackup: true }));
  }

  // Avval barcha .mp4 videolar, so'ng thumb_light_* och muqovalar, keyin .png
  filesToScan.sort((a, b) => {
    const rank = (n) => n.endsWith('.mp4') ? 0 : (n.startsWith('thumb_light_') ? 1 : 2);
    return rank(a.name) - rank(b.name);
  });

  isBgBackupRunning = true;
  (async () => {
    let done = 0;
    try {
      if (!(await gdriveBackup.isConnected())) return;
      broadcastLog(`☁️ [Google Drive 5TB] Mavjud ${filesToScan.length} ta media fayl yordamchi akkountga (${TARGET_ACCOUNT}) tekshirilmoqda...`);
      const lastCodeAt = Number(gdriveBackup?.state?.lastCodeBackupAtMs || 0);
      if (Date.now() - lastCodeAt >= 12 * 60 * 60 * 1000) {
        await gdriveBackup.backupProjectCodeAndDocs().then(() => {
          if (gdriveBackup?.state) {
            gdriveBackup.state.lastCodeBackupAtMs = Date.now();
            gdriveBackup.saveState();
          }
        }).catch(() => {});
      }
      for (const item of filesToScan) {
        if (!fs.existsSync(item.fullPath)) continue;
        if (!gdriveBackup.state.backedUpFiles[item.name]) {
          try {
            const cls = classifyArchiveFile(item.name);
            await gdriveBackup.uploadFile(item.fullPath, item.name, { course: cls.course });
            done++;
            if (item.isPhoneBackup && item.name.endsWith('.mp4') && !isLessonScheduledSoon(item.name)) {
              try { fs.unlinkSync(item.fullPath); } catch (e) {}
            }
          } catch (e) {
            broadcastLog(`⚠️ [GDrive Backup] ${item.name} yuklanmadi: ${e.message}`);
          }
        }
      }
      broadcastLog(`🎉 [Google Drive 5TB] ${done} ta yangi fayl bulutga saqlandi!`);
      const cleanRes = aiCleaner.executeAiCleanup();
      if (cleanRes.deletedCount > 0) {
        broadcastLog(`🧹 [Avto-Xotira] ${cleanRes.aiSummary}`);
      }
    } finally {
      isBgBackupRunning = false;
    }
  })();

  return { started: true, totalFiles: filesToScan.length };
}

function isLessonScheduledSoon(renderedFile) {
  if (!renderedFile) return false;
  const horizonMs = Date.now() + 48 * 60 * 60 * 1000;
  const allSchedules = [
    ...(scheduleManager.getSchedule() || []),
    ...(russianScheduleManager.getSchedule() || []),
    ...(polyglotScheduleManager.getSchedule() || [])
  ];
  return allSchedules.some(s =>
    s.renderedFile === renderedFile &&
    s.status === 'scheduled' &&
    s.scheduledAt &&
    new Date(s.scheduledAt).getTime() <= horizonMs
  );
}

// Kodni qo'lda kiritish / tasdiqlash yo'li (agar telefonda yoki alohida oynada kod olingan bo'lsa)
app.post('/api/gdrive/exchange-code', async (req, res) => {
  let { code } = req.body;
  if (!code) return res.status(400).json({ error: "Avtorizatsiya kodi kiritilmadi" });
  
  if (code.includes('code=')) {
    try {
      const parsedUrl = new URL(code.startsWith('http') ? code : 'http://localhost/?' + code);
      code = parsedUrl.searchParams.get('code') || code;
    } catch(e) {}
  }
  
  try {
    const { tokens } = await gdriveBackup.oauth2Client.getToken(code.trim());
    await gdriveBackup.setTokens(tokens);
    broadcastLog(`🎉 Google Drive 5TB (${TARGET_ACCOUNT}) qo'lda kod orqali muvaffaqiyatli ulandi!`);
    triggerBackgroundGDriveBackup();
    res.json({ success: true, message: "Google Drive 5TB muvaffaqiyatli ulandi!", account: TARGET_ACCOUNT });
  } catch (err) {
    res.status(500).json({ error: "Token olishda xatolik: " + err.message });
  }
});

// Yordamchi 5TB akkountning o'zidan yaratilgan mustaqil OAuth Client ID/Secret ni saqlash
app.post('/api/gdrive/save-client-config', (req, res) => {
  try {
    let { clientId, clientSecret, rawJson } = req.body || {};
    if (rawJson && String(rawJson).trim()) {
      const parsed = JSON.parse(String(rawJson).trim());
      const conf = parsed.installed || parsed.web || parsed;
      clientId = conf.client_id;
      clientSecret = conf.client_secret;
    }
    if (!clientId || !clientSecret) {
      return res.status(400).json({ error: "Client ID va Client Secret (yoki JSON fayl matni) kiritilmadi." });
    }
    const trimmedSecret = String(clientSecret).trim();
    if (/\s/.test(trimmedSecret) || trimmedSecret.toLowerCase().includes('web client')) {
      return res.status(400).json({
        error: `Siz Client Secret o'rniga mijoz nomini ("${trimmedSecret}") kiritdingiz! Google Cloud Console jadvalida "Web client 1" (yoki ✏️) ustiga bosing — o'ng tomonda haqiqiy Client secret (GOCSPX-... bilan boshlanadi) ko'rinadi yoki "Download JSON" qilib shu yerga yuklang.`
      });
    }
    gdriveBackup.saveCustomClientConfig(clientId, trimmedSecret, 'http://localhost:3000/api/gdrive/oauth2callback');
    broadcastLog(`🔑 [Google Drive] Yordamchi 5TB akkount (${TARGET_ACCOUNT}) uchun mustaqil OAuth kalitlari saqlandi!`);
    res.json({ success: true, authUrl: '/auth/gdrive' });
  } catch (err) {
    res.status(500).json({ error: "Saqlashda xatolik: " + err.message });
  }
});

// Google Drive 5TB Boshqaruv va Ulash Paneli
app.get('/gdrive', async (req, res) => {
  const isConnected = await gdriveBackup.isConnected();
  const status = await gdriveBackup.getStatus();
  const ytConnected = youtubeUploader && youtubeUploader.isConnected();
  let savedCustomId = '';
  let hasInvalidSecret = false;
  try {
    const customPath = path.join(__dirname, 'gdrive_client_secrets.json');
    if (fs.existsSync(customPath)) {
      const parsed = JSON.parse(fs.readFileSync(customPath, 'utf8'));
      const conf = parsed.installed || parsed.web || {};
      savedCustomId = conf.client_id || '';
      if (!conf.client_secret || /\s/.test(conf.client_secret) || conf.client_secret.toLowerCase().includes('web client')) {
        hasInvalidSecret = true;
      }
    }
  } catch (e) {}
  res.send(`
    <!DOCTYPE html>
    <html lang="uz">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Ikki Akkount & Google Drive 5TB Boshqaruvi</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0b1120; color: #f8fafc; margin: 0; padding: 24px; display: flex; justify-content: center; align-items: flex-start; min-height: 90vh; }
        .card { background: #1e293b; border-radius: 20px; padding: 28px; max-width: 600px; width: 100%; border: 1px solid rgba(56, 189, 248, 0.25); box-shadow: 0 20px 40px rgba(0,0,0,0.5); }
        h1 { font-size: 21px; margin-top: 0; color: #38bdf8; display: flex; align-items: center; gap: 10px; }
        .badge { display: inline-block; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 800; }
        .badge-success { background: #065f46; color: #34d399; }
        .badge-warning { background: #854d0e; color: #fde047; }
        .btn { display: inline-block; width: 100%; box-sizing: border-box; text-align: center; padding: 13px 18px; border-radius: 12px; font-weight: 800; font-size: 14px; text-decoration: none; cursor: pointer; transition: all 0.2s; border: none; }
        .btn-primary { background: linear-gradient(135deg, #0284c7, #2563eb); color: #fff; box-shadow: 0 4px 15px rgba(37, 99, 235, 0.4); }
        .btn-secondary { background: #334155; color: #f8fafc; }
        .input-box { width: 100%; box-sizing: border-box; padding: 11px; border-radius: 10px; background: #0f172a; border: 1px solid #334155; color: #fff; font-size: 13px; margin: 6px 0 10px 0; }
        .info-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 13px; color: #94a3b8; gap: 12px; }
        .info-val { color: #f1f5f9; font-weight: 700; text-align: right; }
        .box-section { margin-top: 18px; padding: 16px; border-radius: 14px; background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(255,255,255,0.08); }
        code { background: #0f172a; padding: 2px 6px; border-radius: 6px; color: #7dd3fc; font-size: 12px; user-select: all; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>☁️ Ikki Akkount & Google Drive 5TB</h1>

        <div class="box-section" style="margin-top:0; margin-bottom:18px;">
          <div class="info-row"><span>📺 1. Asosiy (YouTube & Jadval):</span> <span class="badge ${ytConnected ? 'badge-success' : 'badge-warning'}">${ytConnected ? '✅ Faol' : '⚠️ Ulanmagan'}</span></div>
          <div class="info-row"><span>☁️ 2. Yordamchi (Drive 5 TB Zaxira):</span> <span class="badge ${isConnected ? 'badge-success' : 'badge-warning'}">${isConnected ? '✅ Faol' : '⚠️ Ulanmagan'}</span></div>
          <div class="info-row"><span>Maqsadli 5TB hisob:</span> <span class="info-val">${TARGET_ACCOUNT}</span></div>
          <div class="info-row"><span>Ulangan hisob:</span> <span class="info-val">${status.connectedAccount || 'Hali ulanmagan'}</span></div>
          <div class="info-row"><span>Bulutdagi jild:</span> <span class="info-val">${status.archiveFolderName}</span></div>
          <div class="info-row"><span>Zaxiralangan fayllar:</span> <span class="info-val">${status.totalBackedUp || 0} ta (${status.quota?.usageFormatted || 'Mavjud emas'} / ${status.quota?.limitFormatted || '5 TB'})</span></div>
        </div>

        ${isConnected ? `
          <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid #10b981; border-radius: 12px; padding: 16px; text-align: center; color: #34d399; font-weight: 700;">
            🎉 Google Drive (${status.connectedAccount || TARGET_ACCOUNT}) muvaffaqiyatli ulangan! YouTube shaxsiy akkountda rejalashtirish bo'yicha och muqovalar bilan chiqadi, barcha video zaxirasi esa yordamchi 5TB akkountda saqlanadi.
          </div>
          <button onclick="runBackupNow()" class="btn btn-primary" style="margin-top:14px;">🚀 Mavjud Videolarni 5TB Drive ga Zaxiralash</button>
          <div id="backupMsg" style="margin-top:8px; font-size:12px; color:#38bdf8; text-align:center;"></div>
        ` : `
          <a href="/auth/gdrive" class="btn btn-primary">🚀 1-klik bilan Google Drive (${TARGET_ACCOUNT}) ga Ulanish</a>

          <div class="box-section">
            <div style="font-weight:800; color:#fbbf24; font-size:13px; margin-bottom:8px;">🔑 Yordamchi 5TB akkountning O'ZIDAN mustaqil kalit ulash (403 xatosiz!):</div>
            ${hasInvalidSecret ? `
              <div style="background:rgba(239,68,68,0.18); border:1px solid #ef4444; color:#fecaca; padding:10px 12px; border-radius:10px; font-size:12px; margin-bottom:10px; line-height:1.45;">
                ⚠️ <b>Diqqat:</b> Hozirgi saqlangan Client Secret noto'g'ri (<code>"Web client 1"</code> nomi saqlanib qolgan).<br>
                Google Cloud Console jadvalida <b>"Web client 1"</b> (yoki o'ngdagi ✏️ qalamcha) ustiga bosing:
                <ul style="margin:4px 0 0 0; padding-left:18px;">
                  <li>Ichidagi haqiqiy <b>Client secret</b> ni (<code>GOCSPX-...</code>) nusxalang, <b>YOKI</b></li>
                  <li>O'sha yerdagi <b>Download JSON</b> tugmasini bosib yuklangan <code>.json</code> faylni quyida tanlang!</li>
                </ul>
              </div>
            ` : ''}
            <div style="font-size:12px; color:#cbd5e1; line-height:1.5; margin-bottom:10px;">
              Hozir ochiq turgan <b>${TARGET_ACCOUNT}</b> akkountida:
              <ol style="margin:6px 0; padding-left:18px;">
                <li><b>APIs &amp; Services &rarr; Library &rarr; Google Drive API &rarr; Enable</b> yoqilgan bo'lsin</li>
                <li><b>Audience / OAuth consent screen &rarr; Test users</b> ro'yxatiga <code>${TARGET_ACCOUNT}</code> qo'shilgan bo'lsin (yoki <i>Publish App</i> bosing)</li>
                <li><b>"Web client 1"</b> ichida Authorized redirect URI ga shuni qo'ying: <br><code>http://localhost:3000/api/gdrive/oauth2callback</code></li>
              </ol>
            </div>
            <div style="margin-bottom:10px; padding:10px; background:rgba(56,189,248,0.08); border:1px dashed rgba(56,189,248,0.4); border-radius:10px;">
              <label style="display:block; font-size:12px; font-weight:700; color:#7dd3fc; margin-bottom:6px;">📂 Yoki "Download JSON" qilingan faylni tanlang (avtomatik to'ldiradi):</label>
              <input type="file" accept=".json,application/json" onchange="handleJsonFile(this)" style="font-size:12px; color:#cbd5e1; width:100%;">
            </div>
            <form onsubmit="saveCustomClient(event)">
              <input type="text" id="gdClientId" class="input-box" value="${savedCustomId}" placeholder="Client ID (masalan: 768148023013-...apps.googleusercontent.com)">
              <input type="text" id="gdClientSecret" class="input-box" placeholder="Haqiqiy Client Secret (masalan: GOCSPX-...)">
              <button type="submit" class="btn btn-secondary">💾 Saqlash va 5TB Drive ga Ulanish</button>
            </form>
            <div id="customClientResult" style="margin-top:8px; font-size:12px; font-weight:700;"></div>
          </div>

          <div class="box-section">
            <div style="font-size: 12px; color: #94a3b8; margin-bottom: 6px;">
              Yoki Google ruxsatidan keyin brauzer manzilida <code>?code=...</code> ko'rinsa, shu yerga tashlang:
            </div>
            <form onsubmit="submitCode(event)">
              <input type="text" id="manualCode" class="input-box" placeholder="Google kodi yoki manzil satridagi havola..." required>
              <button type="submit" class="btn btn-secondary">Tasdiqlash va Ulash</button>
            </form>
            <div id="exchangeResult" style="margin-top:8px; font-size:12px; font-weight:700;"></div>
          </div>
        `}

        <script>
          function handleJsonFile(input) {
            const file = input.files && input.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
              try {
                const parsed = JSON.parse(reader.result);
                const conf = parsed.installed || parsed.web || parsed;
                if (conf.client_id) document.getElementById('gdClientId').value = conf.client_id;
                if (conf.client_secret) document.getElementById('gdClientSecret').value = conf.client_secret;
                const resDiv = document.getElementById('customClientResult');
                resDiv.innerText = "✅ JSON fayldan Client ID va Secret o'qildi! Endi tugmani bosing.";
                resDiv.style.color = "#34d399";
              } catch (err) {
                alert("JSON faylni o'qib bo'lmadi: " + err.message);
              }
            };
            reader.readAsText(file);
          }
          async function saveCustomClient(e) {
            e.preventDefault();
            const clientId = document.getElementById('gdClientId').value.trim();
            const clientSecret = document.getElementById('gdClientSecret').value.trim();
            const resDiv = document.getElementById('customClientResult');
            resDiv.innerText = "Saqlanmoqda...";
            resDiv.style.color = "#38bdf8";
            try {
              const resp = await fetch('/api/gdrive/save-client-config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clientId, clientSecret })
              });
              const data = await resp.json();
              if (data.success) {
                resDiv.innerText = "✅ Saqlandi! Google avtorizatsiya oynasiga yo'naltirilmoqda...";
                resDiv.style.color = "#34d399";
                setTimeout(() => { window.location.href = data.authUrl || '/auth/gdrive'; }, 800);
              } else {
                resDiv.innerText = "❌ " + (data.error || "Xatolik");
                resDiv.style.color = "#f87171";
              }
            } catch (err) {
              resDiv.innerText = "❌ Xatolik: " + err.message;
              resDiv.style.color = "#f87171";
            }
          }
          async function submitCode(e) {
            e.preventDefault();
            const val = document.getElementById('manualCode').value;
            const resDiv = document.getElementById('exchangeResult');
            resDiv.innerText = "Tekshirilmoqda...";
            resDiv.style.color = "#38bdf8";
            try {
              const resp = await fetch('/api/gdrive/exchange-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code: val })
              });
              const data = await resp.json();
              if (data.success) {
                resDiv.innerText = "✅ " + data.message + " Sahifa yangilanmoqda...";
                resDiv.style.color = "#34d399";
                setTimeout(() => location.reload(), 1500);
              } else {
                resDiv.innerText = "❌ " + (data.error || "Xatolik yuz berdi");
                resDiv.style.color = "#f87171";
              }
            } catch(err) {
              resDiv.innerText = "❌ Aloqa xatosi: " + err.message;
              resDiv.style.color = "#f87171";
            }
          }
          async function runBackupNow() {
            const msg = document.getElementById('backupMsg');
            msg.innerText = "Zaxiralash boshlanmoqda...";
            const r = await fetch('/api/gdrive/backup-all', { method: 'POST' });
            const d = await r.json();
            msg.innerText = "✅ " + (d.message || "Jarayon fonga olindi") + " (" + (d.totalFiles || 0) + " ta fayl)";
          }
        </script>
      </div>
    </body>
    </html>
  `);
});

app.get('/api/gdrive/oauth2callback', async (req, res) => {
  const code = req.query.code;
  if (!code) return res.status(400).send("Kod topilmadi.");
  try {
    const { tokens } = await gdriveBackup.oauth2Client.getToken(code);
    await gdriveBackup.setTokens(tokens);
    broadcastLog(`☁️ [Google Drive] ${TARGET_ACCOUNT} 5TB xotirasi muvaffaqiyatli ulandi!`);
    triggerBackgroundGDriveBackup();
    res.send("<h2 style='font-family:sans-serif; text-align:center; margin-top:50px; color:#10b981;'>✅ Google Drive (uchinchiakountim@gmail.com - 5 TB) muvaffaqiyatli ulandi! Endi barcha videolar bulutga avtomatik zaxiralanadi. Ushbu oynani yopishingiz mumkin.</h2>");
  } catch (err) {
    res.status(500).send("Xatolik yuz berdi: " + err.message);
  }
});

app.post('/api/gdrive/backup-all', async (req, res) => {
  try {
    const result = await triggerBackgroundGDriveBackup();
    res.json({ message: "Zaxiralash fonga olindi", totalFiles: result.totalFiles || 0 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gdrive/backup-project', async (req, res) => {
  try {
    if (!gdriveBackup || !(await gdriveBackup.isConnected())) {
      return res.status(400).json({ error: "Google Drive 5TB ulanmagan" });
    }
    const resObj = await gdriveBackup.backupProjectCodeAndDocs();
    res.json(resObj);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Mavjud Google Drive fayllarini tillar va turlar bo'yicha papkalarga tartiblash (+ dublikatlarni tozalash)
app.post('/api/gdrive/organize', async (req, res) => {
  try {
    if (!gdriveBackup || !(await gdriveBackup.isConnected())) {
      return res.status(400).json({ error: "Google Drive 5TB ulanmagan" });
    }
    broadcastLog(`🗂️ [Google Drive 5TB] Fayllarni tillar bo'yicha papkalarga tartiblash boshlandi...`);
    const orgRes = await gdriveBackup.organizeExistingDriveFiles();
    const dedupRes = await gdriveBackup.deduplicateAllCourseFolders();
    const syncRes = await gdriveBackup.syncIndexFromDrive();
    cachedSyncPackage = null;
    const totalDedup = (orgRes.deduplicated || 0) + (dedupRes.deduplicated || 0);
    broadcastLog(`✅ [Google Drive 5TB] Tartiblandi: ${orgRes.moved} ko'chirildi, ${totalDedup} dublikat tozalandi, jami indeks: ${syncRes.synced}`);
    res.json({ success: true, ...orgRes, deepDeduplicated: dedupRes.deduplicated, deduplicated: totalDedup, indexedCount: syncRes.synced });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/gdrive/deduplicate', async (req, res) => {
  try {
    if (!gdriveBackup || !(await gdriveBackup.isConnected())) {
      return res.status(400).json({ error: "Google Drive 5TB ulanmagan" });
    }
    const dedupRes = await gdriveBackup.deduplicateAllCourseFolders();
    cachedSyncPackage = null;
    res.json(dedupRes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.11.1. Telefondagi videolarni to'g'ridan-to'g'ri Google Drive 5TB yoki Master PC ga zahiralash
const inFlightMobileBackups = new Set();

app.post('/api/mobile/backup-video-to-gdrive', async (req, res) => {
  const fileName = req.query.name || req.headers['x-file-name'];
  const explicitCourse = req.query.course || req.headers['x-course-id'] || null;
  const fileSize = parseInt(req.query.size || req.headers['content-length'] || '0', 10);
  if (!fileName) {
    return res.status(400).json({ error: "Fayl nomi ko'rsatilmadi (?name=...)" });
  }

  const drainReq = () => {
    try { req.resume(); } catch (e) {}
  };

  // 1. Dublikat tekshiruvi: allaqachon yuklanayotgan yoki Drive'da mavjud bo'lsa qayta yozmaymiz!
  const cachedDriveRec = gdriveBackup?.state?.backedUpFiles?.[fileName];
  if (cachedDriveRec && cachedDriveRec.id) {
    drainReq();
    return res.json({
      success: true,
      fileName,
      size: cachedDriveRec.size || fileSize,
      backedUpToCloud: true,
      deduplicated: true,
      driveId: cachedDriveRec.id,
      message: "Allaqachon Google Drive (5TB) da mavjud (takror yuklanmadi)"
    });
  }

  if (inFlightMobileBackups.has(fileName)) {
    drainReq();
    return res.json({
      success: true,
      fileName,
      size: fileSize,
      backedUpToCloud: false,
      inFlight: true,
      deduplicated: true,
      message: "Ushbu fayl hozirgina yuklanmoqda (takror so'rov o'tkazib yuborildi)"
    });
  }

  if (gdriveBackup && await gdriveBackup.isConnected()) {
    const existingGlobal = await gdriveBackup.findFileGlobally(fileName).catch(() => null);
    if (existingGlobal && existingGlobal.id) {
      gdriveBackup.state.backedUpFiles[fileName] = {
        id: existingGlobal.id,
        name: existingGlobal.name,
        size: parseInt(existingGlobal.size || String(fileSize || 0), 10),
        uploadedAt: existingGlobal.modifiedTime || new Date().toISOString()
      };
      gdriveBackup.saveState();
      drainReq();
      return res.json({
        success: true,
        fileName,
        size: parseInt(existingGlobal.size || String(fileSize || 0), 10),
        backedUpToCloud: true,
        deduplicated: true,
        driveId: existingGlobal.id,
        message: "Google Drive (5TB) da mavjudligi tasdiqlandi"
      });
    }
  }

  inFlightMobileBackups.add(fileName);
  broadcastLog(`📲 [Telefon Zaxirasi] "${fileName}" qabul qilinmoqda (${(fileSize / (1024 * 1024)).toFixed(1)} MB)...`);

  const backupDir = path.join(__dirname, 'phone_backup');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }
  const localDestPath = path.join(backupDir, fileName);
  const partDestPath = `${localDestPath}.part`;

  try {
    const writeStream = fs.createWriteStream(partDestPath);
    await new Promise((resolve, reject) => {
      req.pipe(writeStream);
      req.on('error', reject);
      req.on('aborted', () => reject(new Error('Ulanish uzildi (aborted)')));
      writeStream.on('finish', resolve);
      writeStream.on('error', reject);
    });
    if (fs.existsSync(localDestPath)) {
      try { fs.unlinkSync(localDestPath); } catch (e) {}
    }
    fs.renameSync(partDestPath, localDestPath);

    const savedSize = fs.statSync(localDestPath).size;
    broadcastLog(`💾 [Telefon Zaxirasi] "${fileName}" master PC ga xavfsiz qabul qilindi (${(savedSize / (1024 * 1024)).toFixed(1)} MB).`);

    let driveRes = gdriveBackup?.state?.backedUpFiles?.[fileName] || null;
    let backedUpToCloud = !!(driveRes && driveRes.id);
    if (backedUpToCloud) {
      broadcastLog(`☁️ [Telefon Zaxirasi] "${fileName}" allaqachon 5TB Google Drive'da mavjud (ID: ${driveRes.id}).`);
    } else if (gdriveBackup && await gdriveBackup.isConnected()) {
      try {
        const cls = classifyArchiveFile(fileName, explicitCourse);
        driveRes = await gdriveBackup.uploadFile(localDestPath, fileName, { course: cls.course });
        backedUpToCloud = true;
        broadcastLog(`☁️ [Telefon Zaxirasi] "${fileName}" Google Drive (${cls.courseFolderName}/${cls.subFolder || ''}) ga saqlandi! (ID: ${driveRes.id})`);
      } catch (cloudErr) {
        broadcastLog(`⚠️ [Telefon Zaxirasi] Google Drive ga yuklashda xatolik: ${cloudErr.message}. Fayl master PC da saqlandi.`);
      }
    } else {
      broadcastLog(`ℹ️ [Telefon Zaxirasi] Google Drive hozircha oflayn. "${fileName}" master PC arxiviga saqlandi.`);
    }

    if (backedUpToCloud) {
      // Agar dars yaqin 48 soatda YouTube'ga chiqishi kerak bo'lsa, output/ papkaga tayyorlab qo'yamiz
      const outDir = path.join(__dirname, 'output');
      const outPath = path.join(outDir, fileName);
      if (isLessonScheduledSoon(fileName) && !fs.existsSync(outPath)) {
        try {
          fs.copyFileSync(localDestPath, outPath);
          cachedSyncPackage = null;
        } catch (ce) {}
      }
      // Bulutda nusxasi borligi uchun C: diskdagi vaqtinchalik nusxani bo'shatamiz
      try { fs.unlinkSync(localDestPath); } catch (ue) {}
    }

    res.json({
      success: true,
      fileName,
      size: savedSize,
      backedUpToCloud,
      driveId: driveRes ? driveRes.id : null,
      message: backedUpToCloud ? "Google Drive (5TB) ga saqlandi" : "Master server arxiviga saqlandi"
    });
  } catch (err) {
    try { if (fs.existsSync(partDestPath)) fs.unlinkSync(partDestPath); } catch (e) {}
    broadcastLog(`❌ [Telefon Zaxirasi Xatosi] ${fileName}: ${err.message}`);
    res.status(500).json({ error: err.message });
  } finally {
    inFlightMobileBackups.delete(fileName);
  }
});

// Telefondan zaxiralangan fayllar ro'yxatini tekshirish
app.get('/api/mobile/backed-up-files', async (req, res) => {
  const rawGdriveFiles = (gdriveBackup && gdriveBackup.state && gdriveBackup.state.backedUpFiles) || {};
  const validGdriveKeys = Object.entries(rawGdriveFiles)
    .filter(([name, entry]) => {
      if (!entry || !entry.id) return false;
      if (entry.courseFolder && String(entry.courseFolder).includes('Karantin')) return false;
      if (gdriveBackup && typeof gdriveBackup.isStalePreQuarantinePolyglotVideo === 'function' && gdriveBackup.isStalePreQuarantinePolyglotVideo(name, entry.uploadedAt || entry.modifiedTime)) {
        return false;
      }
      return true;
    })
    .map(([name]) => name);
  const backupDir = path.join(__dirname, 'phone_backup');
  const pcBackupFiles = fs.existsSync(backupDir)
    ? fs.readdirSync(backupDir).filter(f => !f.endsWith('.part') && !f.endsWith('.tmp') && !f.endsWith('.downloading'))
    : [];
  const isDriveOn = gdriveBackup ? await gdriveBackup.isConnected() : false;
  const outputFiles = (!isDriveOn && fs.existsSync(path.join(__dirname, 'output')))
    ? fs.readdirSync(path.join(__dirname, 'output'))
    : [];

  const combinedSet = new Set([...validGdriveKeys, ...pcBackupFiles, ...outputFiles]);
  res.json({
    backedUpFiles: Array.from(combinedSet),
    gdriveCount: validGdriveKeys.length,
    pcCount: pcBackupFiles.length,
    isGDriveConnected: isDriveOn
  });
});

// 9.12. Android ilovasi uchun Wi-Fi Sinxronizatsiya paketi
app.get('/api/mobile/sync-package', async (req, res) => {
  try {
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
    const now = Date.now();
    if (cachedSyncPackage && (now - lastSyncPackageTime < SYNC_PACKAGE_TTL)) {
      return res.json(cachedSyncPackage);
    }

    const clientVer = req.query.v ? `, Ilova: v${req.query.v}` : '';
    broadcastLog(`📱 [Mobile Wi-Fi] Telefon ulandi (IP: ${clientIp}${clientVer}): /api/mobile/sync-package so'rovi qabul qilindi.`);

    const tokensPath = path.join(__dirname, 'youtube_tokens.json');
    const secretsPath = path.join(__dirname, 'client_secrets.json');
    const plPath = path.join(__dirname, 'youtube_playlist.json');

    const tokens = fs.existsSync(tokensPath) ? JSON.parse(fs.readFileSync(tokensPath, 'utf8')) : null;
    const clientSecrets = fs.existsSync(secretsPath) ? JSON.parse(fs.readFileSync(secretsPath, 'utf8')) : null;
    const playlist = fs.existsSync(plPath) ? JSON.parse(fs.readFileSync(plPath, 'utf8')) : { playlistId: 'PLOjB6jgPvuFA' };

    const metrics = computeAllCoursesMetrics();
    const { outputDir, outputFiles, outputFilesSet, gdFiles, turkSched, rusSched, polySched, courses: coursesStats } = metrics;
    const langPlaylists = getCanonicalLanguagePlaylists();

    const resolveThumbInfo = (courseId, lessonNum, fallbackThumb) => {
      const lightName = `thumb_light_${courseId}_${String(lessonNum || 1).padStart(3, '0')}.png`;
      const chosen = outputFilesSet.has(lightName) ? lightName : fallbackThumb;
      const exists = !!(chosen && outputFilesSet.has(chosen));
      const size = exists ? fs.statSync(path.join(outputDir, chosen)).size : 0;
      return { chosen, exists, size };
    };

    const isDriveEntryAllowed = (fname, rec) => {
      if (!rec || !rec.id) return false;
      if (rec.size && rec.size < MIN_VALID_MP4_BYTES) return false;
      if (rec.courseFolder && String(rec.courseFolder).includes('Karantin')) return false;
      const ts = rec.uploadedAt || rec.modifiedTime;
      if (isStalePreQuarantinePolyglotVideo(fname, ts)) return false;
      if (isLegacyPreStudioProPolyglotVideo(fname, ts)) return false;
      if (isLegacyPreStudioProRussianVideo(fname, ts)) return false;
      return true;
    };

    const hasDriveMedia = (renderedFile, altFile = null) => {
      if (renderedFile && isDriveEntryAllowed(renderedFile, gdFiles[renderedFile])) return gdFiles[renderedFile];
      if (altFile && isDriveEntryAllowed(altFile, gdFiles[altFile])) return gdFiles[altFile];
      return null;
    };

    const videoFiles = [];
    const seenVideoKeys = new Set();

    // 1. Turk tili darslari
    turkSched.forEach(item => {
      const vExists = outputFilesSet.has(item.renderedFile);
      const tInfo = resolveThumbInfo('turkish', item.lessonNumber, item.thumbnailFile);
      const vPath = vExists ? path.join(outputDir, item.renderedFile) : null;
      const gdRec = hasDriveMedia(item.renderedFile);
      const isOnPhone = !!(item.isOnPhone || item.transferredToPhone || item.status === 'on_phone' || item.status === 'published');
      seenVideoKeys.add(`turkish:${item.lessonNumber}`);
      videoFiles.push({
        course: 'turkish',
        lessonId: item.lessonId,
        lessonNumber: item.lessonNumber,
        title: item.title,
        renderedFile: item.renderedFile,
        thumbnailFile: item.thumbnailFile,
        videoExists: vExists,
        driveExists: !!gdRec,
        thumbExists: tInfo.exists,
        videoSize: vExists ? fs.statSync(vPath).size : ((gdRec && gdRec.size) || 0),
        thumbSize: tInfo.size,
        videoDownloadUrl: `/output/${item.renderedFile}`,
        thumbDownloadUrl: `/output/${tInfo.chosen}`,
        isOnPhone,
        isPublished: item.status === 'published' || !!item.youtubeVideoId,
        status: item.status,
        isRendered: vExists || !!gdRec || isOnPhone,
        transferredToPhone: isOnPhone
      });
    });

    // 2. Rus tili darslari
    const rusLessons = getCachedRusLessons();
    rusLessons.forEach(lData => {
      try {
        const sItem = rusSched.find(s => s.lessonNumber === lData.lessonNumber || s.lessonId === lData.id);
        let chosenRenderedFile = (sItem && sItem.renderedFile) ? sItem.renderedFile : lData.renderedFile;
        if (!outputFilesSet.has(chosenRenderedFile) && lData.renderedFile && outputFilesSet.has(lData.renderedFile)) {
          chosenRenderedFile = lData.renderedFile;
        }
        let chosenThumbFile = (sItem && sItem.thumbnailFile) ? sItem.thumbnailFile : lData.thumbnailFile;
        if (!outputFilesSet.has(chosenThumbFile) && lData.thumbnailFile && outputFilesSet.has(lData.thumbnailFile)) {
          chosenThumbFile = lData.thumbnailFile;
        }
        let vExists = outputFilesSet.has(chosenRenderedFile);
        const tInfo = resolveThumbInfo('russian', lData.lessonNumber, chosenThumbFile);
        const vPath = vExists ? path.join(outputDir, chosenRenderedFile) : null;
        if (vExists && vPath) {
          try {
            const st = fs.statSync(vPath);
            if (st.size < MIN_VALID_MP4_BYTES || isLegacyPreStudioProRussianVideo(chosenRenderedFile, st.mtimeMs)) {
              vExists = false;
            }
          } catch (e) { vExists = false; }
        }
        const gdRec = hasDriveMedia(chosenRenderedFile);
        seenVideoKeys.add(`russian:${lData.lessonNumber}`);
        videoFiles.push({
          course: 'russian',
          lessonId: lData.id,
          lessonNumber: lData.lessonNumber,
          title: lData.title,
          renderedFile: chosenRenderedFile,
          thumbnailFile: chosenThumbFile,
          videoExists: vExists,
          driveExists: !!gdRec,
          thumbExists: tInfo.exists,
          videoSize: vExists ? fs.statSync(vPath).size : ((gdRec && gdRec.size) || 0),
          thumbSize: tInfo.size,
          isPublished: !!(sItem && (sItem.status === 'published' || sItem.youtubeVideoId)),
          videoDownloadUrl: `/output/${chosenRenderedFile}`,
          thumbDownloadUrl: `/output/${tInfo.chosen}`
        });
      } catch (e) {}
    });

    // 3. 75 ta Polyglot Tillar: Avval Drive + Jadval + Lokal metadatalar bo'yicha yagona ro'yxat
    const polyMap = new Map();
    const polySchedLookup = new Map();
    polySched.forEach(ps => polySchedLookup.set(ps.lessonId, ps));

    // A) Drive'dagi barcha valid (Studio Pro v3 cutoffdan keyingi) poliglot videolarini qo'shish
    for (const [fname, rec] of Object.entries(gdFiles)) {
      if (!fname.endsWith('.mp4')) continue;
      if (!isDriveEntryAllowed(fname, rec)) continue;
      const ref = extractLessonRefFromFilename(fname, rec && rec.course);
      if (!ref || !ref.num || ref.course === 'turkish' || ref.course === 'russian') continue;
      const langMeta = LANGUAGES_77.find(l => l.id === ref.course);
      if (!langMeta || ref.num > (langMeta.total || 200)) continue;
      const pad3 = String(ref.num).padStart(3, '0');
      const lessonId = `polyglot-${langMeta.id}-lesson-${pad3}`;
      const ps = polySchedLookup.get(lessonId);
      const canonicalFile = `lesson_${langMeta.id}_${pad3}.mp4`;
      const vExists = outputFilesSet.has(canonicalFile) || outputFilesSet.has(fname);
      const tInfo = resolveThumbInfo(langMeta.id, ref.num, `thumb_light_${langMeta.id}_${pad3}.png`);
      polyMap.set(lessonId, {
        course: langMeta.id,
        courseName: langMeta.name,
        flag: langMeta.flag,
        lessonId,
        lessonNumber: ref.num,
        round: ref.num,
        title: (ps && ps.title) || `${langMeta.name}: ${ref.num}-Dars`,
        renderedFile: (ps && ps.renderedFile) || canonicalFile,
        thumbnailFile: tInfo.chosen || `thumb_light_${langMeta.id}_${pad3}.png`,
        videoExists: vExists,
        driveExists: true,
        thumbExists: tInfo.exists,
        videoSize: rec.size || 0,
        thumbSize: tInfo.size,
        transferredToPhone: !!(ps && ps.transferredToPhone),
        isPublished: !!(ps && (ps.status === 'published' || ps.youtubeVideoId)),
        scheduledAt: ps ? ps.scheduledAt : null,
        status: ps ? ps.status : 'ready',
        videoDownloadUrl: `/output/${(ps && ps.renderedFile) || canonicalFile}`,
        thumbDownloadUrl: `/output/${tInfo.chosen}`
      });
    }

    // B) Faqat lokal diskda mavjud .mp4 fayllarning metadatasini O(1) bilan boyitish (8500+ eski JSONlarni o'qimasdan!)
    const localPolyMp4s = outputFiles.filter(f => f.endsWith('.mp4'));
    localPolyMp4s.forEach(mp4 => {
      try {
        const ref = extractLessonRefFromFilename(mp4);
        if (!ref || !ref.num || ref.course === 'turkish' || ref.course === 'russian') return;
        const langMeta = LANGUAGES_77.find(l => l.id === ref.course);
        if (!langMeta) return;
        const vPath = path.join(outputDir, mp4);
        const st = fs.statSync(vPath);
        if (st.size < MIN_VALID_MP4_BYTES) return;
        if (isLegacyPreStudioProPolyglotVideo(mp4, st.mtimeMs)) return;

        const pad3 = String(ref.num).padStart(3, '0');
        const lessonId = `polyglot-${ref.course}-lesson-${pad3}`;
        let m = {};
        const mf = `video_metadata_${lessonId}.json`;
        if (outputFilesSet.has(mf)) {
          try { m = JSON.parse(fs.readFileSync(path.join(outputDir, mf), 'utf8')); } catch (je) {}
        }
        const ps = polySchedLookup.get(lessonId);
        const prev = polyMap.get(lessonId) || {};
        const altName = `polyglot-${ref.course}-lesson-${pad3}.mp4`;
        const gdRec = hasDriveMedia(mp4, altName);
        const tInfo = resolveThumbInfo(ref.course, ref.num, m.thumbnailFile || prev.thumbnailFile);
        polyMap.set(lessonId, {
          ...prev,
          course: ref.course,
          courseName: langMeta.name,
          flag: langMeta.flag,
          lessonId,
          lessonNumber: ref.num,
          round: ref.num,
          title: m.title || prev.title || (ps && ps.title) || `${langMeta.name}: ${ref.num}-Dars`,
          renderedFile: m.renderedFile || mp4,
          thumbnailFile: m.thumbnailFile || prev.thumbnailFile || tInfo.chosen,
          videoExists: true,
          driveExists: !!gdRec || !!prev.driveExists,
          thumbExists: tInfo.exists || !!prev.thumbExists,
          videoSize: st.size,
          thumbSize: tInfo.size || prev.thumbSize || 0,
          transferredToPhone: !!(m.transferredToPhone || (ps && ps.transferredToPhone)),
          isPublished: !!(m.publishedToYoutube || m.youtubeVideoId || (ps && (ps.status === 'published' || ps.youtubeVideoId))),
          scheduledAt: (ps && ps.scheduledAt) || prev.scheduledAt || null,
          status: (ps && ps.status) || ((m.publishedToYoutube || m.youtubeVideoId) ? 'published' : 'ready'),
          videoDownloadUrl: `/output/${m.renderedFile || mp4}`,
          thumbDownloadUrl: `/output/${tInfo.chosen}`
        });
      } catch (e) {}
    });

    for (const vItem of polyMap.values()) {
      videoFiles.push(vItem);
    }

    // Haqiqiy rejalashtirilgan navbat (faktsiz stublarsiz)
    const enrichSchedItem = (item, fallbackCourse) => {
      const c = item.course || fallbackCourse;
      const gdRec = hasDriveMedia(item.renderedFile, `polyglot-${c}-lesson-${String(item.lessonNumber || 1).padStart(3, '0')}.mp4`);
      const pEntry = item.lessonId ? polyMap.get(item.lessonId) : null;
      return {
        ...item,
        course: c,
        videoExists: !!(item.renderedFile && outputFilesSet.has(item.renderedFile)),
        driveExists: !!gdRec || !!(pEntry && pEntry.driveExists),
        transferredToPhone: !!(item.transferredToPhone || item.isOnPhone || (pEntry && pEntry.transferredToPhone))
      };
    };

    const fullSchedule = [
      ...turkSched.map(s => enrichSchedItem(s, 'turkish')),
      ...rusSched.map(s => enrichSchedItem(s, 'russian')),
      ...polySched.map(s => enrichSchedItem(s, s.course))
    ];

    let channelInfo = null;
    try {
      if (youtubeUploader && youtubeUploader.isConnected && youtubeUploader.isConnected()) {
        channelInfo = await youtubeUploader.getChannelInfo();
      }
    } catch (e) {}

    const activeClusterStats = masterCluster ? masterCluster.getClusterStats() : null;
    const { buildProjectTimeline } = require('./project_eta_planner');
    const liveTimeline = buildProjectTimeline(masterCluster);
    const responsePayload = {
      success: true,
      scheduleRevision: now,
      studioProCutoffMs: STUDIO_PRO_CUTOFF_MS,
      tokens,
      clientSecrets,
      playlist,
      russianPlaylist: russianScheduleManager.getPlaylist(),
      languagePlaylists: langPlaylists,
      totalPlaylistsCount: Object.keys(langPlaylists).length,
      youtubeChannel: channelInfo,
      gdrive: await gdriveBackup.getStatus(),
      driveCredentials: readWorkerDriveCredentials(),
      telegramConfig: getTelegramConfig(),
      schedule: fullSchedule,
      resetLessonIds: fullSchedule.filter(x => x.status !== 'published' && x.lessonId).map(x => x.lessonId),
      videoFiles,
      renderStatus: buildLiveRenderStatus(metrics),
      clusterNodes: activeClusterStats ? activeClusterStats.nodes : [],
      clusterEvents: masterCluster ? masterCluster.getClusterEvents(30) : [],
      clusterErrorLogs: masterCluster ? masterCluster.getNodeErrorLogs() : {},
      timeline: liveTimeline,
      languages: LANGUAGES_77,
      coursesStats,
      totalAllLessons: metrics.totalAllLessons,
      totalReadyVideos: metrics.totalReadyVideos,
      totalPublishedVideos: metrics.totalPublishedVideos,
      totalScheduledVideos: metrics.totalScheduledVideos,
      totalScheduleCount: metrics.totalScheduleCount,
      youtubePublishingPlan: {
        dailySafeLimit: 7,
        antiBlacklistNotice: "YouTube API kvotasi va xavfsizligi uchun kuniga 6-7 ta video: Toq kunlari 2 Rus + 1 Ingliz + 1 Xitoy + 2-3 Boshqa; Juft kunlari 1 Rus + 2 Ingliz + 1 Xitoy + 2-3 Boshqa til.",
        pacingStrategy: `77 ta til navbatma-navbat xavfsiz me'yorda (kuniga 6-7 ta video) chop etiladi.`,
        roundDays: Number((LANGUAGES_77.length / 6.5).toFixed(1)),
        totalDays: liveTimeline.publishing?.milestones?.all77Languages?.totalDaysRequired || Math.ceil(metrics.totalAllLessons / 6.5),
        timeline: liveTimeline
      },
      serverTime: new Date().toISOString()
    };

    cachedSyncPackage = responsePayload;
    lastSyncPackageTime = Date.now();
    res.json(responsePayload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.12b. Android ilovasi uchun yangi faol YouTube tokenini berish
app.get(['/api/mobile/youtube-token', '/api/youtube/token'], async (req, res) => {
  try {
    const tokensPath = path.join(__dirname, 'youtube_tokens.json');
    let rawTokens = {};
    if (fs.existsSync(tokensPath)) {
      try { rawTokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8')); } catch (e) {}
    }
    const tokenStat = fs.existsSync(tokensPath) ? fs.statSync(tokensPath) : null;
    const now = Date.now();
    const tokenAcquiredAt = rawTokens.token_acquired_at || (tokenStat ? tokenStat.mtimeMs : now);
    const refreshTokenExpiresAt = rawTokens.refresh_token_expires_at || (tokenAcquiredAt + 7 * 24 * 60 * 60 * 1000);
    const msLeft = refreshTokenExpiresAt - now;
    const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
    const hoursLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60)));
    const isExpired = msLeft <= 0;

    let accessToken = null;
    let refreshFailed = false;
    if (youtubeUploader && youtubeUploader.isConnected && youtubeUploader.isConnected()) {
      try {
        const tokenRes = await youtubeUploader.oauth2Client.getAccessToken();
        accessToken = tokenRes && tokenRes.token ? tokenRes.token : null;
      } catch (e) {
        refreshFailed = true;
      }
    }
    if (!accessToken && !refreshFailed && rawTokens.access_token && rawTokens.expiry_date && rawTokens.expiry_date > now + 60000) {
      accessToken = rawTokens.access_token;
    }

    const updatedAtMs = rawTokens.updatedAtMs || tokenAcquiredAt || 0;
    const isUsable = Boolean(accessToken && !refreshFailed && !isExpired);

    res.json({
      success: isUsable,
      hasTokens: !!rawTokens.refresh_token,
      accessToken: isUsable ? accessToken : null,
      tokens: isUsable ? { ...rawTokens, updatedAtMs } : null,
      updatedAtMs,
      tokenAcquiredAt,
      refreshTokenExpiresAt,
      daysLeft: refreshFailed ? 0 : daysLeft,
      hoursLeft: refreshFailed ? 0 : hoursLeft,
      isExpired: isExpired || refreshFailed,
      statusText: (isExpired || refreshFailed) ? "Muddati tugagan (Yangilash kerak)" : `Faol (${daysLeft} kun qoldi)`,
      expiryDate: rawTokens.expiry_date || 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.13. Android ilovasi uchun Versiya va Yangilanish tekshiruvi (Self-updater)
app.get('/api/mobile/version', (req, res) => {
  const apkName = 'YouTube_Asistenti.apk';
  let apkPath = path.join(__dirname, apkName);
  if (!fs.existsSync(apkPath)) {
    apkPath = path.join(__dirname, 'Turk_Tili_Studio.apk');
  }
  let apkSize = 0;
  if (fs.existsSync(apkPath)) {
    try { apkSize = fs.statSync(apkPath).size; } catch (e) {}
  }

  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
  const clientVer = req.query.v || 'noma\'lum';
  const clientCode = req.query.vc || 'noma\'lum';
  broadcastLog(`📱 [Mobile] Telefon yangilanish tekshirdi (IP: ${clientIp}, Ilova: v${clientVer} [kod: ${clientCode}]): Serverdagi yangi versiya v6.4.0 [kod: 63].`);

  res.json({
    versionCode: 63, versionName: "6.4.0",
    apkUrl: "/api/mobile/apk",
    apkName: "YouTube_Asistenti.apk",
    apkSize: apkSize,
    localUrl: networkManager.getLocalUrl(),
    cloudUrl: networkManager.cloudUrl,
    releaseNotes: "🌍 YouTube Asistenti v6.4.0: PHILIPS eski bildirishnomalari tozalandi, YouTube Analytics API v2, xavfsiz Shorts jadvali (kuniga 3 ta), RU/EN/TR ko'p auditoriyali kurslar va faqat Taps.uz + Telegram Stars donat.",
    serverTime: new Date().toISOString()
  });
});

app.get('/api/youtube/watchdog-status', (req, res) => {
  try {
    res.json({ success: true, ...(schedulerDaemon ? schedulerDaemon.getWatchdogStatus() : { pendingCount: 0 }) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/youtube/shorts-status', (req, res) => {
  try {
    res.json({ success: true, ...(schedulerDaemon && schedulerDaemon.getShortsStatus ? schedulerDaemon.getShortsStatus() : { dailyLimit: 3, uploadedToday: 0 }) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

let cachedYtAnalytics = { data: null, fetchedAtMs: 0 };
app.get('/api/youtube/analytics', async (req, res) => {
  try {
    const force = req.query.refresh === '1';
    const nowMs = Date.now();
    if (!force && cachedYtAnalytics.data && (nowMs - cachedYtAnalytics.fetchedAtMs < 15 * 60 * 1000)) {
      return res.json(cachedYtAnalytics.data);
    }
    if (!youtubeUploader || !youtubeUploader.oauth2Client) {
      return res.status(400).json({ success: false, error: 'YouTube OAuth ulanmagan' });
    }
    const { google } = require('./node_modules/googleapis');
    const yta = google.youtubeAnalytics({ version: 'v2', auth: youtubeUploader.oauth2Client });
    const yt = google.youtube({ version: 'v3', auth: youtubeUploader.oauth2Client });
    const fmtDate = (d) => d.toISOString().slice(0, 10);
    const today = new Date();
    const d365 = new Date(today.getTime() - 365 * 24 * 3600 * 1000);
    const d28 = new Date(today.getTime() - 28 * 24 * 3600 * 1000);

    const parseAggRow = (resp) => {
      const row = (resp?.data?.rows && resp.data.rows[0]) || [0, 0, 0, 0, 0];
      const views = Number(row[0] || 0);
      const estimatedMinutesWatched = Number(row[1] || 0);
      const averageViewDurationSec = Number(row[2] || 0);
      const subscribersGained = Number(row[3] || 0);
      const subscribersLost = Number(row[4] || 0);
      return {
        views,
        estimatedMinutesWatched,
        watchHours: Number((estimatedMinutesWatched / 60).toFixed(2)),
        averageViewDurationSec,
        subscribersGained,
        subscribersLost,
        netSubscribers: subscribersGained - subscribersLost
      };
    };

    const [r365, r28, rTop] = await Promise.all([
      yta.reports.query({ ids: 'channel==MINE', startDate: fmtDate(d365), endDate: fmtDate(today), metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost' }),
      yta.reports.query({ ids: 'channel==MINE', startDate: fmtDate(d28), endDate: fmtDate(today), metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost' }),
      yta.reports.query({ ids: 'channel==MINE', startDate: fmtDate(d365), endDate: fmtDate(today), dimensions: 'video', metrics: 'views,estimatedMinutesWatched,averageViewDuration', sort: '-estimatedMinutesWatched', maxResults: 10 })
    ]);

    const last365Days = parseAggRow(r365);
    const last28Days = parseAggRow(r28);
    const topRows = rTop?.data?.rows || [];
    const topIds = topRows.map(r => r[0]).filter(Boolean);
    const titleMap = {};
    if (topIds.length > 0) {
      const vRes = await yt.videos.list({ part: 'snippet', id: topIds.join(',') }).catch(() => null);
      for (const v of (vRes?.data?.items || [])) {
        titleMap[v.id] = v.snippet?.title || v.id;
      }
    }
    const topVideos = topRows.map(r => ({
      videoId: r[0],
      title: titleMap[r[0]] || r[0],
      views: Number(r[1] || 0),
      estimatedMinutesWatched: Number(r[2] || 0),
      watchHours: Number((Number(r[2] || 0) / 60).toFixed(2)),
      averageViewDurationSec: Number(r[3] || 0)
    }));

    const payload = {
      success: true,
      yppTargetHours: 3000,
      yppWatchHoursProgressPct: Number(Math.min(100, (last365Days.watchHours / 3000) * 100).toFixed(2)),
      last365Days,
      last28Days,
      topVideos,
      fetchedAt: new Date().toISOString()
    };
    cachedYtAnalytics = { data: payload, fetchedAtMs: nowMs };
    res.json(payload);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/settings/donation-links', (req, res) => {
  try {
    res.json({ success: true, donateLinks: getDonationLinks() });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/settings/donation-links', async (req, res) => {
  try {
    const updated = updateDonationLinks({ ...(req.body || {}), updatedBy: 'api_settings' });
    await syncTelegramConfigWithDrive(gdriveBackup, true).catch(() => {});
    broadcastLog(`💛 [Donat Sozlamalari] Donat havolalari yangilandi.`);
    res.json({ success: true, donateLinks: updated });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 9.13a. Telegram Kanal, Guruh, Bot va Donat sozlamalari API
app.get('/api/telegram/config', async (req, res) => {
  try {
    const cfg = getTelegramConfig();
    res.json({ success: true, config: cfg });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/telegram/config', async (req, res) => {
  try {
    const patch = req.body || {};
    const saved = saveTelegramConfig(patch, 'mobile_or_api');
    await syncTelegramConfigWithDrive(gdriveBackup, true).catch(() => {});
    if (telegramBotRunner && saved.enabled && saved.botToken) {
      telegramBotRunner.commandsRegistered = false;
      telegramBotRunner.registerCommands().catch(() => {});
    }
    cachedSyncPackage = null;
    broadcastLog(`📢 [Telegram] Sozlamalar yangilandi va Google Drive bilan sinxronlandi (Avto-post: ${saved.autoPostOnUpload ? 'Yoqilgan' : 'O\'chirilgan'}).`);
    res.json({ success: true, config: saved });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/telegram/status', async (req, res) => {
  try {
    const cfg = getTelegramConfig();
    let botInfo = null;
    let channelInfo = null;
    if (cfg.botToken) {
      try {
        const me = await tgApiRequest(cfg.botToken, 'getMe', null, 10000);
        if (me && me.ok) botInfo = me.result;
      } catch (e) {}
      if (cfg.channelId) {
        try {
          const ch = await tgApiRequest(cfg.botToken, `getChat?chat_id=${encodeURIComponent(cfg.channelId)}`, null, 10000);
          if (ch && ch.ok) channelInfo = { id: ch.result.id, title: ch.result.title, username: ch.result.username };
        } catch (e) {}
      }
    }
    res.json({
      success: true,
      enabled: !!cfg.enabled,
      autoPostOnUpload: !!cfg.autoPostOnUpload,
      pollingActive: !!(telegramBotRunner && telegramBotRunner.isRunning),
      botInfo,
      channelInfo,
      donateResolved: resolveDonateLinks(cfg),
      donateStats: getDonateStats(),
      config: cfg
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/telegram/test-post', async (req, res) => {
  try {
    const sum = telegramBotRunner ? telegramBotRunner.getLiveScheduleSummary() : { latestPublished: [] };
    const sampleLesson = sum.latestPublished && sum.latestPublished[0] ? sum.latestPublished[0] : null;
    const out = await sendTestChannelPost({
      customText: req.body?.text || null,
      sampleLesson,
      broadcastLog
    });
    res.json(out);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/telegram/backfill-recent', async (req, res) => {
  try {
    const limit = Math.min(12, Math.max(1, Number(req.body?.limit || 6)));
    const out = await backfillRecentLessonsToTelegram({
      scheduleManager,
      russianScheduleManager,
      polyglotScheduleManager,
      gdriveBackup,
      broadcastLog,
      limit
    });
    res.json(out);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/telegram/apply-branding', async (req, res) => {
  try {
    const out = await applyTelegramBranding({
      pinGroupWelcome: req.body?.pinGroupWelcome !== false,
      broadcastLog
    });
    await syncTelegramConfigWithDrive(gdriveBackup, true).catch(() => {});
    res.json(out);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

function buildLiveRenderStatus(metrics = null) {
  const m = metrics || computeAllCoursesMetrics();
  const prev = getPolyglotStatus ? getPolyglotStatus() : {};
  const totalAllLessons = m.totalAllLessons || 15300;
  const allCompleted = m.totalReadyVideos;
  const turkRusDone = (m.courses.find(c => c.id === 'turkish')?.readyCount || 0) + (m.courses.find(c => c.id === 'russian')?.readyCount || 0);
  const completedPolyglotCount = Math.max(0, allCompleted - turkRusDone);
  const totalPolyglotLessons = Math.max(1, totalAllLessons - 300);
  const polyCoursesCount = Math.max(1, LANGUAGES_77.length - 2);
  const onlineWorkers = masterCluster ? masterCluster.getClusterStats().onlineNodesCount : 0;
  const effectiveSpeedPerLesson = onlineWorkers >= 4 ? Math.max(15, Math.round(50 / Math.min(onlineWorkers, 6))) : 50;
  const currentRound = Math.min(200, Math.floor(completedPolyglotCount / polyCoursesCount) + 1);
  const currentRoundIndex = completedPolyglotCount % polyCoursesCount;
  const remainingInRound = polyCoursesCount - currentRoundIndex;
  const roundSec = remainingInRound * effectiveSpeedPerLesson;
  const roundH = Math.floor(roundSec / 3600);
  const roundM = Math.max(1, Math.floor((roundSec % 3600) / 60));

  return {
    ...prev,
    totalLanguages: LANGUAGES_77.length,
    newLanguagesCount: polyCoursesCount,
    existingLanguagesCount: 2,
    reserveLanguagesCount: 0,
    totalAllLessons,
    allCompleted,
    completedPolyglotCount,
    totalPolyglotLessons,
    totalPublishedVideos: m.totalPublishedVideos,
    percentComplete: Number(((allCompleted / totalAllLessons) * 100).toFixed(1)),
    currentRound,
    currentRoundIndex,
    remainingInRound,
    avgSecondsPerLesson: effectiveSpeedPerLesson,
    roundEtaText: roundH > 0 ? `~${roundH}s ${roundM}daq` : `~${roundM} daqiqa`,
    roundPublishDays: Number((polyCoursesCount / 10).toFixed(1)),
    totalPublishDays: Math.ceil(totalPolyglotLessons / 10),
    onlineWorkers,
    updatedAt: new Date().toISOString()
  };
}

// 9.13b. 77 Tillar Polyglot Render Status va Ehtimoliy Vaqt (ETA)
app.get('/api/mobile/render-status', (req, res) => {
  try {
    res.json(buildLiveRenderStatus());
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.14. Android APK faylini to'g'ridan-to'g'ri yuklab olish (Mavjud ilova bilan 100% mos - Debug imzo)
app.get('/api/mobile/apk', (req, res) => {
  let apkPath = path.join(__dirname, 'YouTube_Asistenti.apk');
  let downloadFilename = 'YouTube_Asistenti.apk';
  if (!fs.existsSync(apkPath)) {
    apkPath = path.join(__dirname, 'Turk_Tili_Studio.apk');
    downloadFilename = 'Turk_Tili_Studio.apk';
  }
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
  if (fs.existsSync(apkPath)) {
    broadcastLog(`📱 [Mobile] Telefon APK faylini yuklab olmoqda (IP: ${clientIp})!`);
    res.download(apkPath, downloadFilename);
  } else {
    res.status(404).send('APK hali yig\'ilmagan');
  }
});

// 9.14a. Android APK Release (turktili_release.keystore bilan imzolangan)
app.get('/api/mobile/apk-release', (req, res) => {
  const apkPath = path.join(__dirname, 'YouTube_Asistenti_Release.apk');
  if (fs.existsSync(apkPath)) {
    res.download(apkPath, 'YouTube_Asistenti_Release.apk');
  } else {
    res.status(404).send('Release APK hali yig\'ilmagan');
  }
});

// 9.14b. Telefonda yangilangan YouTube OAuth tokenlarini qabul qilish (+ Google Drive _Cluster_Sync/api_credentials.json ga yozish)
app.post('/api/mobile/save-tokens', async (req, res) => {
  try {
    const { tokens } = req.body;
    if (tokens && (tokens.access_token || tokens.refresh_token)) {
      const now = Date.now();
      tokens.token_acquired_at = tokens.token_acquired_at || now;
      tokens.refresh_token_expires_at = tokens.refresh_token_expires_at || (now + 7 * 24 * 60 * 60 * 1000);
      tokens.updatedAtMs = now;
      tokens.updatedBy = 'mobile';
      const tokensPath = path.join(__dirname, 'youtube_tokens.json');
      fs.writeFileSync(tokensPath, JSON.stringify(tokens, null, 2), 'utf8');
      if (youtubeUploader && youtubeUploader.oauth2Client) {
        youtubeUploader.oauth2Client.setCredentials(tokens);
      }
      cachedSyncPackage = null;
      syncApiCredentialsWithDrive(true, 'mobile').catch(() => {});
      broadcastLog('📱 [Mobil Ilova] YouTube OAuth tokenlari telefon orqali yangilandi, kompyuter va Drive ga sinxronlandi!');
      return res.json({ 
        success: true, 
        message: 'Tokenlar kompyuter va Google Drive ga muvaffaqiyatli saqlandi',
        tokenAcquiredAt: tokens.token_acquired_at,
        refreshTokenExpiresAt: tokens.refresh_token_expires_at
      });
    }
    return res.status(400).json({ success: false, error: 'Tokenlar topilmadi' });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 9.14c. Telefonda yoki klaster tugunida yangilangan Google Drive API kalitini qabul qilish
app.post('/api/mobile/save-drive-credentials', async (req, res) => {
  try {
    const { clientId, clientSecret, tokens, updatedBy = 'mobile' } = req.body || {};
    if (!tokens || (!tokens.refresh_token && !tokens.access_token)) {
      return res.status(400).json({ success: false, error: 'Google Drive tokenlari topilmadi' });
    }
    if (clientId && clientSecret && gdriveBackup) {
      gdriveBackup.saveCustomClientConfig(clientId, clientSecret);
    }
    const stamped = { ...tokens, updated_at: new Date().toISOString(), updatedAtMs: Date.now(), updatedBy };
    if (gdriveBackup) {
      await gdriveBackup.setTokens(stamped);
    }
    cachedSyncPackage = null;
    syncApiCredentialsWithDrive(true, updatedBy).catch(() => {});
    broadcastLog(`🔑 [Drive API Sinxron] ${updatedBy} orqali yangilangan Google Drive kaliti saqlandi va tarqatildi!`);
    return res.json({ success: true, updatedAt: stamped.updated_at });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
});

// 9.14d. Studio Pro v3 Google Gemini API holati va kalit ulash endpointlari
app.get('/api/ai/status', (req, res) => {
  try {
    const gem = require('./polyglot/gemini_studio_engine');
    return res.json({
      configured: gem.hasGeminiKey(),
      source: gem.getGeminiKeySource(),
      textModel: gem.TEXT_MODEL_PRIMARY,
      imageModel: gem.IMAGE_MODEL_PRIMARY
    });
  } catch (err) {
    return res.status(500).json({ configured: false, error: err.message });
  }
});

app.post('/api/ai/save-gemini-key', async (req, res) => {
  try {
    const { apiKey, updatedBy = 'dashboard' } = req.body || {};
    const gem = require('./polyglot/gemini_studio_engine');
    const saved = gem.saveGeminiKey(apiKey, updatedBy);
    const testRes = await gem.testGeminiKey();
    if (!testRes.ok) {
      return res.status(400).json({ success: false, error: testRes.error || 'Gemini API test failed' });
    }
    if (gdriveBackup && gdriveBackup.drive) {
      gdriveBackup.publishApiCredentialsSnapshot(null, null, updatedBy, {
        apiKey: String(apiKey).trim(),
        updatedAtMs: saved.updatedAtMs,
        updatedBy
      }).catch(() => {});
    }
    broadcastLog(`✨ [Studio Pro AI] Google Gemini API kaliti ulandi va tekshirildi (${testRes.model})!`);
    return res.json({ success: true, source: saved.source, model: testRes.model });
  } catch (err) {
    return res.status(400).json({ success: false, error: err.message });
  }
});

// 9.15. Telefonda bajarilgan amallar loglarini qabul qilish
app.post('/api/mobile/log', (req, res) => {
  try {
    const { message, type = 'mobile_action', details = {} } = req.body;
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;

    const formattedLog = {
      id: 'log_mobile_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      timeStr: new Date().toLocaleTimeString('uz-UZ'),
      type: type,
      category: 'mobile_phone',
      title: `📱 [Telefon: ${clientIp}] ${message || 'Harakat bajarildi'}`,
      url: 'mobile://app',
      details: { ...details, clientIp }
    };

    let currentLogs = getMonitoringLogs();
    currentLogs = [formattedLog, ...currentLogs].slice(0, 5000);
    fs.writeFileSync(MONITORING_LOG_FILE, JSON.stringify(currentLogs, null, 2), 'utf8');

    broadcastLog(formattedLog.title);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.15b. Telefonda to'plangan oflayn harakat loglarini batch tarzda qabul qilish
app.post('/api/mobile/logs-batch', (req, res) => {
  try {
    const { logs = [] } = req.body;
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
    if (!Array.isArray(logs) || logs.length === 0) {
      return res.json({ success: true, count: 0 });
    }

    let currentLogs = getMonitoringLogs();
    const newItems = logs.map(l => ({
      id: 'log_mobile_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: l.timestamp ? new Date(l.timestamp).toISOString() : new Date().toISOString(),
      timeStr: l.timeStr || new Date().toLocaleTimeString('uz-UZ'),
      type: l.type || 'mobile_action',
      category: 'mobile_phone',
      title: `📱 [Telefon: ${clientIp}] ${l.message || 'Harakat bajarildi'}`,
      url: 'mobile://app',
      details: { ...(l.details || {}), clientIp, buffered: true }
    }));

    currentLogs = [...newItems, ...currentLogs].slice(0, 5000);
    fs.writeFileSync(MONITORING_LOG_FILE, JSON.stringify(currentLogs, null, 2), 'utf8');

    broadcastLog(`📱 [Telefon: ${clientIp}] ${newItems.length} ta mobil harakat loglari serverga sinxronlandi.`);
    res.json({ success: true, count: newItems.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.16. Telefon loglarini olish
app.get('/api/mobile/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const logs = getMonitoringLogs().filter(l => l.category === 'mobile_phone');
  res.json({ logs: logs.slice(0, limit), total: logs.length });
});

// 9.16b. Mobil ilova yuklashni boshlashdan oldin duplikatga qarshi qulflash (Atomic Upload Claim)
const activeMobileUploadClaims = new Map(); // lessonId -> timestampMs

app.post('/api/mobile/claim-upload', async (req, res) => {
  try {
    const { lessonId, course = '', lessonNumber = 0, title = '', release = false } = req.body || {};
    if (!lessonId) return res.status(400).json({ error: 'lessonId required' });

    if (release) {
      activeMobileUploadClaims.delete(lessonId);
      if (gdriveBackup && gdriveBackup.drive) {
        await gdriveBackup.releaseYouTubeUploadLock(lessonId, 'mobile').catch(() => {});
      }
      return res.json({ success: true, released: true });
    }

    const allLists = [
      ...(scheduleManager.getSchedule() || []),
      ...(russianScheduleManager.getSchedule() || []),
      ...(polyglotScheduleManager.getSchedule() || [])
    ];
    const existing = allLists.find(s => s.lessonId === lessonId);
    const targetCourse = String(existing?.course || course || (lessonId.startsWith('rus') ? 'russian' : (lessonId.startsWith('polyglot-') ? (lessonId.split('-')[1] || '') : 'turkish'))).toLowerCase();
    const targetNum = Number(existing?.lessonNumber || existing?.round || lessonNumber || 0);

    if (existing && (existing.status === 'published' || (existing.youtubeVideoId && !String(existing.youtubeVideoId).startsWith('mock_')))) {
      return res.json({
        success: true,
        allowed: false,
        reason: 'already_published_on_master',
        youtubeVideoId: existing.youtubeVideoId || null
      });
    }
    if (existing && existing.status === 'uploading' && !activeMobileUploadClaims.has(lessonId)) {
      return res.json({
        success: true,
        allowed: false,
        reason: 'master_currently_uploading'
      });
    }

    // Ketma-ketlik himoyasi: oldingi dars hali chiqmagan bo'lsa, keyingi darsga sakrab yuklashni bloklash
    if (targetCourse && targetNum > 1) {
      const courseList = targetCourse === 'turkish'
        ? (scheduleManager.getSchedule() || [])
        : (targetCourse === 'russian'
            ? (russianScheduleManager.getSchedule() || [])
            : (polyglotScheduleManager.getSchedule() || []).filter(s => s.course === targetCourse));
      const pendingEarlier = courseList.find(s => {
        const n = Number(s.lessonNumber || s.round || 0);
        const isPub = s.status === 'published' || (s.youtubeVideoId && !String(s.youtubeVideoId).startsWith('mock_'));
        return n > 0 && n < targetNum && !isPub;
      });
      if (pendingEarlier) {
        return res.json({
          success: true,
          allowed: false,
          reason: 'earlier_lesson_pending',
          pendingLessonId: pendingEarlier.lessonId,
          pendingLessonNumber: Number(pendingEarlier.lessonNumber || pendingEarlier.round || 0)
        });
      }
    }

    // Studio Pro v3 cutoff himoyasi: 75 ta poliglot tillar + Rus tili (67, 74..200) uchun eski MP4 ni mobil ilovaga yuklashga bermaslik
    if ((targetCourse && targetCourse !== 'turkish' && targetCourse !== 'russian' && targetNum >= 1) ||
        (targetCourse === 'russian' && (targetNum === 67 || targetNum >= 74))) {
      const pad3 = String(targetNum).padStart(3, '0');
      const canonName = (existing && existing.renderedFile) || (targetCourse === 'russian' ? `rus_lesson_${targetNum}_.mp4` : `lesson_${targetCourse}_${pad3}.mp4`);
      const altName = `polyglot-${targetCourse}-lesson-${pad3}.mp4`;
      const gdMap = (gdriveBackup && gdriveBackup.state && gdriveBackup.state.backedUpFiles) || {};
      const isRus = targetCourse === 'russian';
      const checkLocalValid = (dirName, fname) => {
        if (!fname) return false;
        const p = path.join(__dirname, dirName, fname);
        if (!fs.existsSync(p)) return false;
        try {
          const st = fs.statSync(p);
          if (st.size < MIN_VALID_MP4_BYTES) return false;
          return isRus ? !isLegacyPreStudioProRussianVideo(fname, st.mtimeMs) : !isLegacyPreStudioProPolyglotVideo(fname, st.mtimeMs);
        } catch (e) { return false; }
      };
      const hasValidLocal = checkLocalValid('output', canonName) || checkLocalValid('phone_backup', canonName);
      const checkDriveValid = (fname) => {
        const rec = fname ? gdMap[fname] : null;
        if (!rec || !rec.id) return false;
        if (rec.size && rec.size < MIN_VALID_MP4_BYTES) return false;
        if (rec.courseFolder && String(rec.courseFolder).includes('Karantin')) return false;
        const ts = rec.uploadedAt || rec.modifiedTime;
        if (isRus) return !isLegacyPreStudioProRussianVideo(fname, ts);
        return !isStalePreQuarantinePolyglotVideo(fname, ts) && !isLegacyPreStudioProPolyglotVideo(fname, ts);
      };
      const hasValidDrive = checkDriveValid(canonName) || checkDriveValid(altName);
      if (!hasValidLocal && !hasValidDrive) {
        return res.json({
          success: true,
          allowed: false,
          reason: isRus ? 'legacy_pre_studio_pro_russian_blocked' : 'legacy_pre_studio_pro_blocked'
        });
      }
    }

    if (youtubeUploader && typeof youtubeUploader.findExistingChannelVideo === 'function') {
      const existingYt = await youtubeUploader.findExistingChannelVideo({
        lessonId,
        course: existing?.course || course,
        courseName: existing?.courseName || '',
        lessonNumber: existing?.lessonNumber || lessonNumber,
        youtubeTitle: existing?.youtubeTitle || existing?.title || title
      }).catch(() => null);
      if (existingYt && existingYt.videoId) {
        return res.json({
          success: true,
          allowed: false,
          reason: 'already_published_on_youtube',
          youtubeVideoId: existingYt.videoId
        });
      }
    }

    if (gdriveBackup && gdriveBackup.drive) {
      const lockRes = await gdriveBackup.tryClaimYouTubeUploadLock(lessonId, 'mobile', {
        course: existing?.course || course,
        lessonNumber: existing?.lessonNumber || lessonNumber
      });
      if (!lockRes.allowed) {
        return res.json({
          success: true,
          allowed: false,
          reason: lockRes.reason || 'locked_in_drive',
          youtubeVideoId: lockRes.youtubeVideoId || null
        });
      }
    }

    activeMobileUploadClaims.set(lessonId, Date.now());
    return res.json({ success: true, allowed: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.17. Mobil ilova yuklagan dars natijasini hisobot qilish (duplikatlarning 100% oldini olish)
function triggerTelegramSyncOnMobileReport({ lesson, lessonId, lessonNumber, videoId, course, telegramMessageId, title, courseName, flag }) {
  if (!videoId || String(videoId).startsWith('mock_')) return;
  if (telegramMessageId) {
    recordTelegramPost({
      lessonId: lesson?.lessonId || lessonId,
      videoId,
      messageId: telegramMessageId,
      postedBy: 'mobile',
      gdriveBackup
    }).catch(() => {});
  } else {
    const targetLesson = lesson || { lessonId, lessonNumber, course, title, courseName, flag };
    postLessonToTelegramChannel({ lesson: targetLesson, videoId, gdriveBackup, broadcastLog }).catch(() => {});
  }
}

function loadDeletedYouTubeVideoIds() {
  const deleted = new Set();
  try {
    const dsPath = path.join(__dirname, 'output', 'youtube_delete_state.json');
    if (fs.existsSync(dsPath)) {
      const ds = JSON.parse(fs.readFileSync(dsPath, 'utf8'));
      Object.keys(ds.deletedIds || {}).forEach(id => deleted.add(id));
      Object.keys(ds.notFoundIds || {}).forEach(id => deleted.add(id));
    }
  } catch (e) {}
  return deleted;
}

app.post('/api/mobile/report-uploaded', (req, res) => {
  try {
    const { lessonId, lessonNumber, videoId, status = 'published', course, telegramMessageId, title, courseName, flag } = req.body;
    if (lessonId) activeMobileUploadClaims.delete(lessonId);
    const deletedVidIds = loadDeletedYouTubeVideoIds();
    if (videoId && deletedVidIds.has(String(videoId))) {
      return res.json({ success: false, ignored: true, reason: 'deleted_video_id' });
    }
    if (schedulerDaemon && lessonId && videoId) {
      schedulerDaemon.markDriveUploadPublished(lessonId, videoId, 'mobile').catch(() => {});
      schedulerDaemon.enqueueUploadVerification({
        lessonId,
        course: course || (String(lessonId).startsWith('rus-') ? 'russian' : ''),
        lessonNumber: lessonNumber || 0,
        videoId,
        uploadedBy: 'mobile'
      });
    }
    if (youtubeUploader && typeof youtubeUploader.postOwnerLessonComment === 'function' && videoId && !String(videoId).startsWith('mock_')) {
      youtubeUploader.postOwnerLessonComment(videoId, {
        lessonId,
        course: course || (String(lessonId).startsWith('rus-') ? 'russian' : ''),
        lessonNumber: lessonNumber || 0,
        title,
        courseName
      }).catch(() => {});
    }
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;

    const isRussian = course === 'russian' || (lessonId && lessonId.startsWith('rus-'));

    if (isRussian) {
      const rusSchedule = russianScheduleManager.getSchedule();
      let rusItem = rusSchedule.find(s => s.lessonId === lessonId || (lessonNumber && s.lessonNumber === Number(lessonNumber)));
      if (rusItem) {
        const updated = russianScheduleManager.updateLesson(rusItem.lessonId, {
          status: 'published',
          resetByRebuild: false,
          youtubeVideoId: videoId,
          youtubeUrl: `https://youtu.be/${videoId}`,
          lastLog: `Mobil ilova orqali muvaffaqiyatli yuklandi: https://youtu.be/${videoId}`,
          progress: 100,
          etaFormatted: 'Tugatildi'
        });
        const outputDir = path.join(__dirname, 'output');
        const pcFilePath = path.join(outputDir, rusItem.renderedFile);
        if (fs.existsSync(pcFilePath)) {
          try {
            const sz = fs.statSync(pcFilePath).size;
            fs.unlinkSync(pcFilePath);
            russianScheduleManager.updateLesson(rusItem.lessonId, { deletedFromPC: true });
            broadcastLog(`🗑️ [Xotira Bo'shatildi] ${rusItem.renderedFile} YouTube'ga yuklanganligi sababli kompyuterdan o'chirildi (${(sz/(1024*1024)).toFixed(1)} MB bo'shatildi)`);
          } catch (e) {}
        }
        triggerTelegramSyncOnMobileReport({ lesson: updated || rusItem, lessonId, lessonNumber, videoId, course: 'russian', telegramMessageId, title, courseName, flag });
        broadcastLog(`📱 [Mobil Ilova] Rus tili ${rusItem.lessonNumber}-dars YouTube'ga yuklandi! Video ID: ${videoId} (https://youtu.be/${videoId})`);
        return res.json({ success: true, item: updated, message: 'Rus tili darsi muvaffaqiyatli qayd etildi va kompyuter diskidan tozalandi' });
      }
    }

    // Poliglot jahon tillari darslari
    const isPolyglot = (course && course !== 'turkish' && course !== 'russian') || (lessonId && lessonId.startsWith('polyglot-'));
    if (isPolyglot) {
      let pItem = polyglotScheduleManager.getLesson(lessonId);
      if (pItem) {
        polyglotScheduleManager.updateLesson(lessonId, {
          status: 'published',
          resetByRebuild: false,
          youtubeVideoId: videoId,
          youtubeUrl: `https://youtu.be/${videoId}`,
          lastLog: `Mobil ilova orqali muvaffaqiyatli yuklandi: https://youtu.be/${videoId}`,
          progress: 100,
          etaFormatted: 'Tugatildi'
        });
      }
      const outputDir = path.join(__dirname, 'output');
      const metaPath = path.join(outputDir, `video_metadata_${lessonId}.json`);
      let renderedFile = pItem?.renderedFile;
      if (fs.existsSync(metaPath)) {
        try {
          const mData = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          mData.publishedToYoutube = true;
          mData.youtubeVideoId = videoId;
          mData.youtubeUrl = `https://youtu.be/${videoId}`;
          mData.deletedFromPC = true;
          if (mData.renderedFile) renderedFile = mData.renderedFile;
          fs.writeFileSync(metaPath, JSON.stringify(mData, null, 2), 'utf8');
        } catch (e) {}
      }

      // Xotirani bo'shatish: YouTube'ga yuklangan poliglot videoni kompyuterdan tozalash
      if (renderedFile) {
        const pcFilePath = path.join(outputDir, renderedFile);
        if (fs.existsSync(pcFilePath)) {
          try {
            const sz = fs.statSync(pcFilePath).size;
            fs.unlinkSync(pcFilePath);
            broadcastLog(`🗑️ [Xotira Bo'shatildi] ${renderedFile} YouTube'ga yuklanganligi sabli kompyuterdan o'chirildi (${(sz/(1024*1024)).toFixed(1)} MB bo'shatildi)`);
          } catch (e) {}
        }
      }

      triggerTelegramSyncOnMobileReport({ lesson: pItem, lessonId, lessonNumber, videoId, course, telegramMessageId, title, courseName, flag });
      broadcastLog(`📱 [Mobil Ilova] Poliglot (${course || lessonId}) YouTube'ga yuklandi! Video ID: ${videoId} (https://youtu.be/${videoId})`);
      return res.json({ success: true, message: 'Poliglot darsi muvaffaqiyatli qayd etildi va kompyuter diskidan tozalandi' });
    }

    // Turk tili yoki umumiy
    const schedule = scheduleManager.getSchedule();
    let item = schedule.find(s => s.lessonId === lessonId || (lessonNumber && s.lessonNumber === Number(lessonNumber)));
    if (item) {
      const updated = scheduleManager.updateLesson(item.lessonId, {
        status: 'published',
        resetByRebuild: false,
        youtubeVideoId: videoId,
        youtubeUrl: `https://youtu.be/${videoId}`,
        lastLog: `Mobil ilova orqali muvaffaqiyatli yuklandi: https://youtu.be/${videoId}`,
        progress: 100,
        etaFormatted: 'Tugatildi'
      });

      // YouTube'ga muvaffaqiyatli yuklanganligi sababli videoni kompyuterdan ham o'chiramiz (xotirani bo'shatish)
      const outputDir = path.join(__dirname, 'output');
      const pcFilePath = path.join(outputDir, item.renderedFile);
      if (fs.existsSync(pcFilePath)) {
        try {
          const sz = fs.statSync(pcFilePath).size;
          fs.unlinkSync(pcFilePath);
          scheduleManager.updateLesson(item.lessonId, { deletedFromPC: true });
          broadcastLog(`🗑️ [Xotira Bo'shatildi] ${item.renderedFile} YouTube'ga yuklanganligi sababli kompyuterdan o'chirildi (${(sz/(1024*1024)).toFixed(1)} MB bo'shatildi)`);
        } catch (e) {}
      }

      triggerTelegramSyncOnMobileReport({ lesson: updated || item, lessonId, lessonNumber, videoId, course: 'turkish', telegramMessageId, title, courseName, flag });
      broadcastLog(`📱 [Mobil Ilova] Turk tili ${item.lessonNumber}-dars YouTube'ga yuklandi! Video ID: ${videoId} (https://youtu.be/${videoId})`);
      return res.json({ success: true, item: updated });
    }

    triggerTelegramSyncOnMobileReport({ lesson: null, lessonId, lessonNumber, videoId, course, telegramMessageId, title, courseName, flag });
    broadcastLog(`📱 [Mobil Ilova] ${lessonId || lessonNumber} YouTube'ga yuklandi! Video ID: ${videoId} (https://youtu.be/${videoId})`);
    res.json({ success: true, message: 'Dars muvaffaqiyatli qayd etildi' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.18. Telefonda saqlangan fayllarni PC bilan sinxronlashtirish va tekshirish
let phoneFilesState = {}; // Filename -> { size, verifiedAt }

app.post('/api/mobile/sync-phone-files', (req, res) => {
  try {
    const { files = [], publishedLessons = [] } = req.body;
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;

    files.forEach(f => {
      phoneFilesState[f.name] = {
        size: Number(f.size),
        verifiedAt: new Date().toISOString()
      };
    });

    // Telefonda yuklangan deb qayd etilgan videolarni asosiy kompyuter jadvalida sinxronlashtirish
    // MUHIM: O'chirilgan eski video ID lar va qayta ochilgan (resetByRebuild/studioProRequired) darslarni telefon keshi qayta 'published' qilib buzib qo'ymasligi shart!
    let ignoredDeletedCount = 0;
    if (Array.isArray(publishedLessons) && publishedLessons.length > 0) {
      const deletedVidIds = loadDeletedYouTubeVideoIds();
      const schedule = scheduleManager.getSchedule();
      const rusSched = russianScheduleManager.getSchedule();
      const polySched = polyglotScheduleManager.getSchedule();
      let updatedCount = 0;
      let turkDirty = false;
      let rusDirty = false;
      let polyDirty = false;
      const nowIso = new Date().toISOString();

      publishedLessons.forEach(pl => {
        const lid = pl.lessonId || '';
        const vid = pl.youtubeVideoId;
        if (!vid || String(vid) === 'null' || String(vid).startsWith('mock_')) return;
        if (deletedVidIds.has(String(vid))) {
          ignoredDeletedCount++;
          return;
        }
        const patch = {
          status: 'published',
          resetByRebuild: false,
          youtubeVideoId: vid,
          youtubeUrl: pl.youtubeUrl || `https://youtu.be/${vid}`,
          lastLog: `Telefonda yuklangan deb tasdiqlandi: https://youtu.be/${vid}`,
          progress: 100,
          etaFormatted: 'Tugatildi',
          updatedAt: nowIso
        };
        if (lid.startsWith('rus-')) {
          const rItem = rusSched.find(s => s.lessonId === lid || (pl.lessonNumber && s.lessonNumber === Number(pl.lessonNumber)));
          if (rItem && rItem.status !== 'published') {
            if (rItem.resetByRebuild) { ignoredDeletedCount++; return; }
            Object.assign(rItem, patch);
            rusDirty = true;
            updatedCount++;
          }
        } else if (lid.startsWith('polyglot-')) {
          const pItem = polySched.find(s => s.lessonId === lid);
          if (pItem && pItem.status !== 'published') {
            if (pItem.resetByRebuild || pItem.studioProRequired) { ignoredDeletedCount++; return; }
            Object.assign(pItem, patch);
            polyDirty = true;
            updatedCount++;
          }
        } else {
          const item = schedule.find(s => s.lessonId === lid || (pl.lessonNumber && s.lessonNumber === Number(pl.lessonNumber)));
          if (item && item.status !== 'published') {
            if (item.resetByRebuild) { ignoredDeletedCount++; return; }
            Object.assign(item, patch);
            turkDirty = true;
            updatedCount++;
          }
        }
      });
      if (turkDirty) scheduleManager.save();
      if (rusDirty) russianScheduleManager.save();
      if (polyDirty) polyglotScheduleManager.save();
      if (updatedCount > 0) {
        broadcastLog(`🔄 [Sinxron] Telefonda e'lon qilingan ${updatedCount} ta yangi dars YouTube jadvaliga kiritildi.`);
      }
      if (ignoredDeletedCount > 0) {
        broadcastLog(`🛡️ [Jadval Himoyasi] Telefon keshidan kelgan ${ignoredDeletedCount} ta o'chirilgan/eski video yozuvi bloklandi.`);
      }
    }

    broadcastLog(`📱 [Telefon Hisoboti] Telefonda saqlanayotgan: ${files.length} ta video • YouTube'ga yuklangan: ${publishedLessons.length} ta.`);

    // AI xotira tahlilchisiga ma'lumotlarni berish va avto-tozalashni ishga tushirish
    aiCleaner.updatePhoneFiles(files);
    const aiAudit = aiCleaner.auditStorage();
    let aiCleanResult = null;
    if (aiAudit.safeToDeleteFiles.length > 0) {
      aiCleanResult = aiCleaner.executeAiCleanup();
      broadcastLog(aiCleanResult.aiSummary);
    }

    const outputDir = path.join(__dirname, 'output');
    const schedule = scheduleManager.getSchedule();

    const comparison = schedule.map(s => {
      const pcFilePath = path.join(outputDir, s.renderedFile);
      const pcExists = fs.existsSync(pcFilePath);
      const pcSize = pcExists ? fs.statSync(pcFilePath).size : 0;
      const phoneFile = phoneFilesState[s.renderedFile];
      const phoneExists = !!(phoneFile && phoneFile.size > 0);
      const phoneSize = phoneExists ? phoneFile.size : 0;
      const canSafelyDeleteFromPC = phoneExists && pcExists && (phoneSize === pcSize || phoneSize > 5000000);

      return {
        lessonId: s.lessonId,
        lessonNumber: s.lessonNumber,
        title: s.title,
        renderedFile: s.renderedFile,
        pcExists,
        pcSizeMB: (pcSize / (1024 * 1024)).toFixed(1),
        phoneExists,
        phoneSizeMB: (phoneSize / (1024 * 1024)).toFixed(1),
        canSafelyDeleteFromPC,
        status: s.status,
        youtubeVideoId: s.youtubeVideoId
      };
    });

    const totalReclaimableMB = comparison
      .filter(c => c.canSafelyDeleteFromPC)
      .reduce((acc, c) => acc + parseFloat(c.pcSizeMB), 0)
      .toFixed(1);

    broadcastLog(`📱 [Mobil Xotira] Telefon ${files.length} ta video mavjudligini bildirdi. PC'dan xavfsiz bo'shatilishi mumkin bo'lgan joy: ${totalReclaimableMB} MB`);

    res.json({
      success: true,
      filesCount: files.length,
      totalReclaimableMB,
      comparison
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.19. Telefonga to'liq o'tgan videoni kompyuterdan xavfsiz o'chirish (Disk xotirasini bo'shatish)
app.post('/api/mobile/cleanup-pc-video', async (req, res) => {
  try {
    const { lessonId, renderedFile } = req.body;
    const outputDir = path.join(__dirname, 'output');
    const schedule = scheduleManager.getSchedule();

    let item = schedule.find(s => s.lessonId === lessonId || s.renderedFile === renderedFile);
    if (!item && renderedFile) {
      item = { lessonId: lessonId || renderedFile, renderedFile: renderedFile };
    }
    if (!item) return res.status(404).json({ error: 'Dars topilmadi' });

    const targetFile = item.renderedFile || renderedFile;
    const targetPath = path.join(outputDir, targetFile);

    if (!fs.existsSync(targetPath)) {
      return res.json({ success: true, message: 'Fayl kompyuterda allaqachon mavjud emas', alreadyCleaned: true });
    }

    const fileSize = fs.statSync(targetPath).size;
    const sizeMB = (fileSize / (1024 * 1024)).toFixed(1);

    // Xavfsizlik tekshiruvi: Video YouTube'ga yuklanganmi yoki telefonga tasdiqlanganmi?
    const phoneFile = phoneFilesState[targetFile];
    const isPublishedOnYouTube = item.status === 'published' || item.isUploaded === true;
    const isVerifiedByPhone = (req.body.verifySize && Math.abs(Number(req.body.verifySize) - fileSize) < 2048) || 
                              (phoneFile && phoneFile.size > 0);

    // Agar YouTube'ga chiqmagan bo'lsa va req.body.force berilmagan bo'lsa, o'chirish qat'iyan taqiqlanadi
    if (!isPublishedOnYouTube && !req.body.force) {
      return res.status(400).json({
        error: 'Xavfsizlik ogohlantirishi: Ushbu video hali YouTube kanaliga yuklanmagan! YouTube uploader yuklab bo\'lmaguncha kompyuterdan o\'chirilmaydi.'
      });
    }

    if (!isVerifiedByPhone && !req.body.force) {
      return res.status(400).json({
        error: 'Xavfsizlik ogohlantirishi: Ushbu video telefonga yuklangani hali tasdiqlanmadi. O\'chirish bekor qilindi!'
      });
    }

    if (gdriveBackup && !gdriveBackup.state?.backedUpFiles?.[targetFile]) {
      try {
        if (await gdriveBackup.isConnected()) {
          await gdriveBackup.uploadFile(targetPath, targetFile);
        }
      } catch (cloudErr) {
        broadcastLog(`⚠️ [GDrive Zaxira] ${targetFile} o'chirishdan oldin bulutga yuklanmadi: ${cloudErr.message}`);
      }
    }

    fs.unlinkSync(targetPath);
    cachedSyncPackage = null;

    // Metadataga transferredToPhone belgisini qo'yish (O(1) to'g'ridan-to'g'ri yozuv)
    try {
      const metaCandidates = new Set(getCandidateMetadataFilenames(targetFile));
      if (item.lessonId) metaCandidates.add(`video_metadata_${item.lessonId}.json`);
      for (const mf of metaCandidates) {
        const mPath = path.join(outputDir, mf);
        if (!fs.existsSync(mPath)) continue;
        try {
          const mData = JSON.parse(fs.readFileSync(mPath, 'utf8'));
          mData.transferredToPhone = true;
          mData.transferredAt = new Date().toISOString();
          fs.writeFileSync(mPath, JSON.stringify(mData, null, 2), 'utf8');
        } catch (e) {}
      }
    } catch (e) {}

    if (item.lessonId && schedule.some(s => s.lessonId === item.lessonId)) {
      scheduleManager.updateLesson(item.lessonId, {
        deletedFromPC: true,
        lastLog: `${item.lastLog || ''} | PC xotirasidan o'chirildi (${sizeMB} MB bo'shatildi)`
      });
    }

    broadcastLog(`🗑️ [Xotira Bo'shatildi] ${targetFile} telefonga to'liq ko'chirilgani uchun kompyuterdan o'chirildi! Bo'shatilgan joy: ${sizeMB} MB`);

    res.json({
      success: true,
      message: `${targetFile} kompyuterdan muvaffaqiyatli o'chirildi!`,
      freedMB: sizeMB
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.20. Telefonda tasdiqlangan barcha videolarni kompyuterdan ommaviy tozalash
app.post('/api/mobile/cleanup-all-safe', async (req, res) => {
  try {
    const outputDir = path.join(__dirname, 'output');
    const schedule = scheduleManager.getSchedule();
    let freedBytes = 0;
    let cleanedCount = 0;
    const isDriveOn = gdriveBackup ? await gdriveBackup.isConnected() : false;

    for (const s of schedule) {
      const phoneFile = phoneFilesState[s.renderedFile];
      const targetPath = path.join(outputDir, s.renderedFile);

      const isUploadedToYouTube = s.status === 'published' || s.isUploaded === true;
      if (isUploadedToYouTube && phoneFile && phoneFile.size > 0 && fs.existsSync(targetPath)) {
        try {
          const sz = fs.statSync(targetPath).size;
          if (isDriveOn && !gdriveBackup.state?.backedUpFiles?.[s.renderedFile]) {
            try {
              await gdriveBackup.uploadFile(targetPath, s.renderedFile);
            } catch (cloudErr) {
              broadcastLog(`⚠️ [GDrive Zaxira] ${s.renderedFile} o'chirishdan oldin bulutga yuklanmadi: ${cloudErr.message}`);
            }
          }
          fs.unlinkSync(targetPath);
    cachedSyncPackage = null;
          freedBytes += sz;
          cleanedCount++;
          scheduleManager.updateLesson(s.lessonId, {
            deletedFromPC: true
          });
        } catch (e) {}
      }
    }

    const totalFreedMB = (freedBytes / (1024 * 1024)).toFixed(1);
    broadcastLog(`🧹 [Ommaviy Xotira Tozalash] Jami ${cleanedCount} ta dars videosi kompyuterdan o'chirildi. Bo'shatilgan joy: ${totalFreedMB} MB!`);

    res.json({
      success: true,
      cleanedCount,
      totalFreedMB
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.21. Xotira holati (PC vs Telefon)
app.get('/api/mobile/storage-status', (req, res) => {
  try {
    const outputDir = path.join(__dirname, 'output');
    const schedule = [
      ...scheduleManager.getSchedule().map(s => ({ ...s, course: 'turkish' })),
      ...russianScheduleManager.getSchedule()
    ];

    let pcCount = 0;
    let pcTotalBytes = 0;
    let phoneCount = 0;
    let phoneTotalBytes = 0;
    let safeToCleanCount = 0;
    let safeToCleanBytes = 0;

    const list = schedule.map(s => {
      const pcFilePath = path.join(outputDir, s.renderedFile);
      const pcExists = fs.existsSync(pcFilePath);
      const pcSize = pcExists ? fs.statSync(pcFilePath).size : 0;
      if (pcExists) {
        pcCount++;
        pcTotalBytes += pcSize;
      }

      const phoneFile = phoneFilesState[s.renderedFile];
      const phoneExists = !!(phoneFile && phoneFile.size > 0);
      const phoneSize = phoneExists ? phoneFile.size : 0;
      if (phoneExists) {
        phoneCount++;
        phoneTotalBytes += phoneSize;
      }

      const safe = pcExists && phoneExists;
      if (safe) {
        safeToCleanCount++;
        safeToCleanBytes += pcSize;
      }

      return {
        lessonId: s.lessonId,
        lessonNumber: s.lessonNumber,
        title: s.title,
        renderedFile: s.renderedFile,
        pcExists,
        pcSizeMB: (pcSize / (1024 * 1024)).toFixed(1),
        phoneExists,
        phoneSizeMB: (phoneSize / (1024 * 1024)).toFixed(1),
        safeToClean: safe,
        deletedFromPC: !pcExists,
        status: s.status,
        youtubeVideoId: s.youtubeVideoId,
        youtubeUrl: s.youtubeUrl
      };
    });

    res.json({
      pcCount,
      pcTotalMB: (pcTotalBytes / (1024 * 1024)).toFixed(1),
      phoneCount,
      phoneTotalMB: (phoneTotalBytes / (1024 * 1024)).toFixed(1),
      safeToCleanCount,
      safeToCleanMB: (safeToCleanBytes / (1024 * 1024)).toFixed(1),
      list
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.22. AI Xotira Tahlili (Storage Audit)
app.get('/api/ai/storage/audit', (req, res) => {
  try {
    const audit = aiCleaner.auditStorage();
    res.json({ success: true, audit });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 9.23. AI Xotira Tozalash (Safe Deletion)
app.post('/api/ai/storage/cleanup', (req, res) => {
  try {
    const result = aiCleaner.executeAiCleanup();
    broadcastLog(result.aiSummary);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// 10. BRAUZER MONITORING LOGLARI TIZIMI
// ==========================================
const MONITORING_LOG_FILE = path.join(__dirname, 'monitoring_logs.json');

function getMonitoringLogs() {
  if (fs.existsSync(MONITORING_LOG_FILE)) {
    try {
      const raw = fs.readFileSync(MONITORING_LOG_FILE, 'utf8');
      if (!raw || raw.includes('\u0000')) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

app.post('/api/monitoring/log', (req, res) => {
  try {
    const newLogs = Array.isArray(req.body) ? req.body : [req.body];
    let currentLogs = getMonitoringLogs();

    const formatted = newLogs.map(item => ({
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: item.timestamp || new Date().toISOString(),
      timeStr: item.timeStr || new Date().toLocaleTimeString('uz-UZ'),
      type: item.type || 'action',
      category: item.category || 'internal',
      title: item.title || '',
      url: item.url || '',
      details: item.details || {}
    }));

    currentLogs = [...formatted, ...currentLogs].slice(0, 5000);
    const tmpLog = `${MONITORING_LOG_FILE}.tmp`;
    fs.writeFileSync(tmpLog, JSON.stringify(currentLogs, null, 2), 'utf8');
    fs.renameSync(tmpLog, MONITORING_LOG_FILE);

    if (formatted.length > 0) {
      const f = formatted[0];
      broadcastLog(`👁️ [Monitoring] ${f.category === 'internal' ? 'Ichki' : 'Tashqi'}: ${f.type.toUpperCase()} | ${f.title || f.url}`);
    }

    res.json({ success: true, count: formatted.length, total: currentLogs.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/monitoring/logs', (req, res) => {
  const limit = parseInt(req.query.limit) || 100;
  const logs = getMonitoringLogs();
  res.json({ logs: logs.slice(0, limit), total: logs.length });
});

app.post('/api/monitoring/clear', (req, res) => {
  fs.writeFileSync(MONITORING_LOG_FILE, '[]', 'utf8');
  broadcastLog('🧹 [Monitoring] Barcha brauzer harakat loglari tozalandi.');
  res.json({ success: true });
});

// ==========================================
// 11. KLASTER MASTER BOSHQARUV TIZIMI VA APILAR
// ==========================================

// 11.1. Klaster Monitoring Dashboard Web Sahifasi
app.get('/cluster', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'cluster.html'));
});

// 11.2. Klaster holati va ulangan kompyuterlar ro'yxati
app.get('/api/cluster/nodes', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster boshqaruvchisi yuklanmagan" });
  res.json(masterCluster.getClusterStats());
});

app.get('/api/cluster/status', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster boshqaruvchisi yuklanmagan" });
  res.json(masterCluster.getClusterStats());
});

app.get('/api/cluster/target-course', (req, res) => {
  res.json({ targetCourse: masterCluster ? masterCluster.getTargetCourse() : 'chinese' });
});

app.post('/api/cluster/target-course', (req, res) => {
  const course = req.body.course || 'chinese';
  if (masterCluster) masterCluster.setTargetCourse(course);
  res.json({ success: true, targetCourse: course });
});

// 11.2.0. Har bir kompyuterga alohida 1 yoki bir necha til biriktirish (Bitta til faqat bitta kompyuterga!)
app.post('/api/cluster/node-assign', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const { nodeId, course, courses, forceReassign } = req.body;
  if (!nodeId) return res.status(400).json({ error: "nodeId ko'rsatilishi shart" });
  const payload = courses !== undefined ? courses : course;
  const result = masterCluster.assignNodeCourse(nodeId, payload, { forceReassign: !!forceReassign });
  if (!result.success && result.conflict) {
    return res.status(409).json(result);
  }
  broadcastLog(`🎯 [Klaster Boshqaruvi] Telefondan topshiriq: ${result.nodeName || nodeId} -> ${result.targetCourseName}`);
  res.json(result);
});

app.get('/api/cluster/node-assignments', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  res.json({
    assignments: masterCluster.getNodeAssignments(),
    nodes: masterCluster.getClusterNodesList()
  });
});

// 11.2.1. Klaster Ish Soatlari Jadvali Sozlamalari (Telefon va Web orqali boshqaruv)
app.get('/api/cluster/schedule-settings', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  res.json(masterCluster.getScheduleSettings());
});

app.post('/api/cluster/schedule-settings', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const updated = masterCluster.saveScheduleConfig(req.body);
  broadcastLog(`⏰ [Klaster Ish Jadvali] Yangilandi: Dush-Juma ${updated.weekdayStartHour}:00 - ${updated.weekdayEndHour}:00, Weekend24h: ${updated.weekend24h}, Cheklov: ${updated.enabled ? 'Faol' : 'O\'chirilgan'}`);
  res.json({ success: true, settings: updated });
});

// 11.2.2. Klaster Tarmoq Tugunlari (Jonli monitoring + Drive sinxron)
app.get('/api/cluster/nodes', async (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  if (req.query.refresh === '1') {
    await masterCluster.syncFromFirebaseAutonomousNodes().catch(() => {});
  }
  res.json({
    nodes: masterCluster.getClusterNodesList(),
    stats: masterCluster.getClusterStats(),
    schedule: masterCluster.getScheduleSettings()
  });
});

// 11.2.3. Drive'dagi barcha klaster kompyuterlari loglarini ko'rish (_Cluster_Sync/Logs/*.json)
app.get('/api/cluster/logs', async (req, res) => {
  try {
    const driveLogs = (gdriveBackup && gdriveBackup.drive)
      ? await gdriveBackup.listClusterSubfolderJson('Logs').catch(() => ({}))
      : {};
    res.json({
      success: true,
      nodeCount: Object.keys(driveLogs || {}).length,
      logsByNode: driveLogs || {},
      nodes: masterCluster ? masterCluster.getClusterNodesList() : []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cluster/sync-now', async (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  await masterCluster.syncFromFirebaseAutonomousNodes().catch(() => {});
  res.json({ success: true, stats: masterCluster.getClusterStats() });
});

// 11.3. Yangi kompyuterni ro'yxatdan o'tkazish
app.post('/api/cluster/register', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip;
  const result = masterCluster.registerNode(req.body, clientIp);
  broadcastLog(`🌐 [Klaster] Yangi kompyuter ulandi: ${result.node?.name || 'Worker'} (${clientIp})`);
  res.json(result);
});

// 11.4. Heartbeat (Tiriklik va joriy progress signali)
app.post('/api/cluster/heartbeat', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const { nodeId } = req.body;
  const result = masterCluster.receiveHeartbeat(nodeId, req.body);
  res.json(result);
});

// 11.5. Navbatdagi darsni band qilish (Claim Task)
const handleClaim = (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const nodeId = req.query.nodeId || req.body?.nodeId;
  if (!nodeId) return res.status(400).json({ error: "nodeId ko'rsatilmagan" });
  try {
    const taskResult = masterCluster.claimNextTask(nodeId);
    if (taskResult.hasTask) {
      broadcastLog(`⚡ [Klaster] Kompyuter ${nodeId} vazifani qabul qildi: ${taskResult.task.courseName} ${taskResult.task.round}-Dars`);
    }
    res.json(taskResult);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
app.get('/api/cluster/claim-task', handleClaim);
app.post('/api/cluster/claim-task', handleClaim);

// 11.6. Tayyor darsni qabul qilish va Sifat Nazoratidan o'tkazish (Submit Task)
app.post('/api/cluster/submit-task', async (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const { nodeId, lessonId, course, round, renderedFile, thumbnailFile, videoBase64, thumbBase64, renderDurationSec } = req.body;
  if (!nodeId || !lessonId || !videoBase64) {
    return res.status(400).json({ error: "nodeId, lessonId yoki videoBase64 mavjud emas" });
  }

  try {
    broadcastLog(`📥 [Klaster] Kompyuter ${nodeId} dan dars qabul qilinmoqda: ${lessonId}... Sifat tekshiruvi boshlandi.`);
    const videoBuf = Buffer.from(videoBase64, 'base64');
    const thumbBuf = thumbBase64 ? Buffer.from(thumbBase64, 'base64') : null;

    const result = await masterCluster.submitTaskResult(nodeId, lessonId, videoBuf, thumbBuf, {
      lessonId,
      course,
      round,
      renderedFile,
      thumbnailFile,
      renderDurationSec
    });

    if (result.accepted) {
      broadcastLog(`✅ [Klaster] SIFAT TASDIQLANDI (100/100): ${renderedFile} qabul qilindi va arxivalandi!`);
      cachedSyncPackage = null;
      // Google Drive 5TB (uchinchiakountim@gmail.com) ga tartibli papkaga avtomatik zaxiralash
      if (gdriveBackup) {
        const outVideoPath = path.join(__dirname, 'output', renderedFile);
        gdriveBackup.uploadFile(outVideoPath, renderedFile, { course }).catch(() => {});
      }
    } else {
      broadcastLog(`❌ [Klaster] Sifat talabiga mos kelmadi: ${result.error || ''} (${(result.issues || []).join(', ')})`);
    }

    res.json(result);
  } catch (err) {
    broadcastLog(`⚠️ [Klaster] Topshirishda xatolik: ${err.message}`);
    res.status(500).json({ error: err.message });
  }
});

// 11.6b. Mustaqil Klaster Workerlari uchun Drive OAuth konfiguratsiyasi (faqat ichki/klaster sinxroni uchun)
function readWorkerDriveCredentials() {
  try {
    const customSec = path.join(__dirname, 'gdrive_client_secrets.json');
    const fallSec = path.join(__dirname, 'client_secrets.json');
    const tokFile = path.join(__dirname, 'gdrive_tokens.json');
    const secPath = fs.existsSync(customSec) ? customSec : (fs.existsSync(fallSec) ? fallSec : null);
    if (!secPath || !fs.existsSync(tokFile)) return null;
    const sec = JSON.parse(fs.readFileSync(secPath, 'utf8'));
    const conf = sec.web || sec.installed;
    const tokens = JSON.parse(fs.readFileSync(tokFile, 'utf8'));
    if (!conf || !tokens) return null;
    return { clientId: conf.client_id, clientSecret: conf.client_secret, tokens };
  } catch (e) {
    return null;
  }
}

app.get('/api/cluster/drive-credentials', (req, res) => {
  const creds = readWorkerDriveCredentials();
  if (!creds) {
    return res.status(404).json({ error: 'Google Drive hisob ma\'lumotlari topilmadi' });
  }
  res.json(creds);
});

// 11.6c. Mustaqil Worker darsni to'g'ridan-to'g'ri Google Drive ga joylagandan keyin Master ga yengil xabar berishi
app.post('/api/cluster/notify-drive-complete', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const info = req.body || {};
  if (!info.lessonId || !info.renderedFile) {
    return res.status(400).json({ error: "lessonId va renderedFile shart" });
  }
  try {
    const isNew = masterCluster.applyDriveCompletedRecord(info);
    cachedSyncPackage = null;
    if (isNew) {
      broadcastLog(`☁️ [Mustaqil Klaster] ${info.renderedByNode?.name || 'Worker'} darsni bevosita Drive (${info.courseFolderName || info.course}) ga joyladi: ${info.renderedFile}`);
    }
    res.json({ success: true, recorded: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11.7. Worker To'plamini to'g'ridan-to'g'ri yuklab olish (Portativ .zip)
app.get('/api/cluster/tunnels', async (req, res) => {
  try {
    const reg = (gdriveBackup && gdriveBackup.drive) ? (await gdriveBackup.readClusterJson('network_tunnels.json')) : null;
    res.json({
      success: true,
      master: networkManager.getConnectionInfo(),
      registry: reg || { tunnels: {} }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cluster/download-worker', (req, res) => {
  const portablePath = path.join(__dirname, '..', 'Polyglot_Cluster_Portable.zip');
  const pkgPath = path.join(__dirname, 'output', 'Polyglot_Worker_Package.zip');
  const chosen = fs.existsSync(portablePath) ? portablePath : (fs.existsSync(pkgPath) ? pkgPath : null);
  if (chosen) {
    res.download(chosen, 'Polyglot_Cluster_Portable.zip');
  } else {
    res.status(404).send('Polyglot_Cluster_Portable.zip hali yig\'ilmagan.');
  }
});

const WORKER_VERSION_CODE = 63;
const WORKER_VERSION_NAME = "6.4.0";
const WORKER_RELEASE_NOTES = "🌍 Polyglot Klaster v6.4.0: PHILIPS nodeId himoyasi, RU/EN/TR ko'p auditoriyali kurslar, yuqori CTR muqovalar, xavfsiz Shorts va faqat Taps.uz + Telegram Stars.";

const { buildOsClusterProfile } = require('./cluster/os_cluster_profile');

function buildWorkerScriptsBundleObject(includeCredentials = true, requestedOsKey = null) {
  const polyglotDir = path.join(__dirname, 'polyglot');
  const clusterDir = path.join(__dirname, 'cluster');

  const bundle = {
    versionCode: WORKER_VERSION_CODE,
    versionName: WORKER_VERSION_NAME,
    releaseNotes: WORKER_RELEASE_NOTES,
    osKey: requestedOsKey || null,
    updatedAt: new Date().toISOString(),
    files: {}
  };
  if (includeCredentials) {
    bundle.driveCredentials = readWorkerDriveCredentials();
  }

  const workerFiles = [
    'worker_engine.js',
    'cluster_drive_sync.js',
    'os_cluster_profile.js',
    'quality_inspector.js',
    'cluster-cli.js',
    'firebase_cluster_coordinator.js',
    'VideoGeneratorClusterHost.cs',
    'ClusterUpdater.cs',
    'Cluster_Update.ps1',
    'Cluster_Update.bat'
  ];
  workerFiles.forEach(f => {
    const p = path.join(clusterDir, f);
    if (fs.existsSync(p)) bundle.files[f] = fs.readFileSync(p, 'utf8');
  });
  if (requestedOsKey === 'win10' || requestedOsKey === 'win11') {
    bundle.files['cluster_os_profile.json'] = JSON.stringify(buildOsClusterProfile(requestedOsKey), null, 2);
  }

  ['cultural_thumbnail_renderer.js', 'cultural_asset_manager.js', 'donation_config.js'].forEach(f => {
    const p = path.join(__dirname, f);
    if (fs.existsSync(p)) bundle.files[f] = fs.readFileSync(p, 'utf8');
  });
  const rusCurrPath = path.join(__dirname, 'russian', 'russian-curriculum-200.js');
  if (fs.existsSync(rusCurrPath)) bundle.files['russian/russian-curriculum-200.js'] = fs.readFileSync(rusCurrPath, 'utf8');

  const polyFiles = [
    'gemini_studio_engine.js',
    'polyglot-studio-video-compiler.js',
    'lesson_curriculum_builder.js',
    'polyglot-slide-renderer.js',
    'polyglot-audio-generator.js',
    'polyglot-shorts-generator.js',
    'lesson_pdf_generator.js',
    'authentic_data.js',
    'authentic_multilingual_db.js',
    'languages_catalog.js',
    'multi_audience_catalog.js',
    'polyglot_curriculum_200.js',
    'progressive_syllabus_part1a.js',
    'progressive_syllabus_part1b.js',
    'progressive_syllabus_part2a.js',
    'progressive_syllabus_part2b.js',
    'progressive_syllabus_200.js',
    'multilingual_lesson_translator.js'
  ];
  polyFiles.forEach(f => {
    const p = path.join(polyglotDir, f);
    if (fs.existsSync(p)) bundle.files['polyglot/' + f] = fs.readFileSync(p, 'utf8');
  });
  return bundle;
}

function readLocalYouTubeApiBundle() {
  try {
    const tokensPath = path.join(__dirname, 'youtube_tokens.json');
    const secretsPath = path.join(__dirname, 'client_secrets.json');
    if (!fs.existsSync(tokensPath)) return null;
    const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
    const secrets = fs.existsSync(secretsPath) ? JSON.parse(fs.readFileSync(secretsPath, 'utf8')) : null;
    const stat = fs.statSync(tokensPath);
    const updatedAtMs = tokens.updatedAtMs || tokens.token_acquired_at || Math.round(stat.mtimeMs);
    return { tokens, secrets, updatedAtMs, updatedBy: tokens.updatedBy || 'master' };
  } catch (e) {
    return null;
  }
}

async function syncApiCredentialsWithDrive(forcePush = false, sourceLabel = 'master') {
  if (!gdriveBackup || !gdriveBackup.drive) return null;
  try {
    const remote = await gdriveBackup.pullLatestApiCredentialsFromDrive();
    const localYt = readLocalYouTubeApiBundle();
    const localGdCreds = readWorkerDriveCredentials();
    let localGdTs = 0;
    try {
      const gdTokStat = fs.statSync(path.join(__dirname, 'gdrive_tokens.json'));
      localGdTs = (localGdCreds && localGdCreds.tokens && localGdCreds.tokens.updatedAtMs) || Math.round(gdTokStat.mtimeMs);
    } catch (e) {}

    // 1. Agar Drive da telefonda yangilangan YouTube token va/yoki client_secrets bo'lsa, Masterga tortish
    if (!forcePush && remote && remote.youtube && remote.youtube.tokens) {
      const remYtTs = remote.youtube.updatedAtMs || 0;
      const curYtTs = (localYt && localYt.updatedAtMs) || 0;
      if (remYtTs > curYtTs + 2000) {
        if (remote.youtube.secrets) {
          fs.writeFileSync(path.join(__dirname, 'client_secrets.json'), JSON.stringify(remote.youtube.secrets, null, 2), 'utf8');
        } else if (remote.youtube.clientId && remote.youtube.clientSecret) {
          const curSecPath = path.join(__dirname, 'client_secrets.json');
          let baseSec = { installed: { redirect_uris: ['http://localhost:3000/api/youtube/auth/callback'] } };
          try { if (fs.existsSync(curSecPath)) baseSec = JSON.parse(fs.readFileSync(curSecPath, 'utf8')); } catch (e) {}
          const targetBranch = baseSec.installed || baseSec.web || (baseSec.installed = {});
          targetBranch.client_id = remote.youtube.clientId;
          targetBranch.client_secret = remote.youtube.clientSecret;
          fs.writeFileSync(curSecPath, JSON.stringify(baseSec, null, 2), 'utf8');
        }
        const ytTokPath = path.join(__dirname, 'youtube_tokens.json');
        let existingYtTok = {};
        try { if (fs.existsSync(ytTokPath)) existingYtTok = JSON.parse(fs.readFileSync(ytTokPath, 'utf8')); } catch (e) {}
        const mergedYt = {
          ...existingYtTok,
          ...remote.youtube.tokens,
          refresh_token: remote.youtube.tokens.refresh_token || existingYtTok.refresh_token,
          updatedAtMs: remYtTs,
          updatedBy: remote.youtube.updatedBy || 'drive'
        };
        fs.writeFileSync(ytTokPath, JSON.stringify(mergedYt, null, 2), 'utf8');
        if (youtubeUploader) {
          youtubeUploader.initClient();
          if (youtubeUploader.oauth2Client) youtubeUploader.oauth2Client.setCredentials(mergedYt);
        }
        cachedSyncPackage = null;
        broadcastLog(`🔑 [Drive API Vault] ${mergedYt.updatedBy} tomonidan yangilangan YouTube API kaliti Master serverga qo'llandi!`);
      }
    }

    // 2. Agar Drive da yangilangan Google Drive token bo'lsa, Masterga tortish
    if (!forcePush && remote && remote.gdrive && remote.gdrive.tokens) {
      const remGdTs = remote.gdrive.updatedAtMs || 0;
      if (remGdTs > localGdTs + 2000) {
        if (remote.gdrive.clientId && remote.gdrive.clientSecret) {
          gdriveBackup.saveCustomClientConfig(remote.gdrive.clientId, remote.gdrive.clientSecret);
        }
        const gdTokPath = path.join(__dirname, 'gdrive_tokens.json');
        let existingGdTok = {};
        try { if (fs.existsSync(gdTokPath)) existingGdTok = JSON.parse(fs.readFileSync(gdTokPath, 'utf8')); } catch (e) {}
        await gdriveBackup.setTokens({
          ...existingGdTok,
          ...remote.gdrive.tokens,
          refresh_token: remote.gdrive.tokens.refresh_token || existingGdTok.refresh_token,
          updatedAtMs: remGdTs,
          updatedBy: remote.gdrive.updatedBy || 'drive'
        });
        cachedSyncPackage = null;
        broadcastLog(`🔑 [Drive API Vault] ${remote.gdrive.updatedBy || 'remote'} tomonidan yangilangan Drive API kaliti qabul qilindi!`);
      }
    }

    // 3. Joriy Master/lokal API holatini Drive _Cluster_Sync/api_credentials.json ga saqlash
    const freshYt = readLocalYouTubeApiBundle();
    const freshGd = readWorkerDriveCredentials();
    const freshGdPayload = freshGd ? {
      ...freshGd,
      updatedAtMs: (freshGd.tokens && freshGd.tokens.updatedAtMs) || localGdTs || Date.now(),
      updatedBy: (freshGd.tokens && freshGd.tokens.updatedBy) || sourceLabel
    } : null;

    let freshGemPayload = null;
    try {
      const gem = require('./polyglot/gemini_studio_engine');
      let localGemTs = 0;
      try {
        if (fs.existsSync(gem.GEMINI_CONFIG_PATH)) {
          const gd = JSON.parse(fs.readFileSync(gem.GEMINI_CONFIG_PATH, 'utf8'));
          localGemTs = gd.updatedAtMs || Math.round(fs.statSync(gem.GEMINI_CONFIG_PATH).mtimeMs);
          if (gd.apiKey) freshGemPayload = { apiKey: gd.apiKey, updatedAtMs: localGemTs, updatedBy: gd.updatedBy || sourceLabel };
        }
      } catch (e) {}
      if (!forcePush && remote && remote.gemini && remote.gemini.apiKey) {
        const remGemTs = remote.gemini.updatedAtMs || 0;
        if (remGemTs > localGemTs + 2000) {
          gem.saveGeminiKey(remote.gemini.apiKey, remote.gemini.updatedBy || 'drive');
          freshGemPayload = remote.gemini;
          broadcastLog(`🔑 [Drive API Vault] ${remote.gemini.updatedBy || 'remote'} orqali yangilangan Gemini AI kaliti qabul qilindi!`);
        }
      }
    } catch (e) {}

    await gdriveBackup.publishApiCredentialsSnapshot(freshYt, freshGdPayload, sourceLabel, freshGemPayload);
    return await gdriveBackup.pullLatestApiCredentialsFromDrive();
  } catch (e) {
    return null;
  }
}

async function publishWorkerReleaseToDrive() {
  if (!gdriveBackup || !gdriveBackup.drive) return false;
  try {
    const releaseObj = buildWorkerScriptsBundleObject(false);
    releaseObj.masterLocalUrl = networkManager.getLocalUrl();
    releaseObj.masterCloudUrl = networkManager.cloudUrl || null;
    await gdriveBackup.writeClusterJson('worker_release.json', releaseObj);

    const plObj = getCanonicalLanguagePlaylists();
    await gdriveBackup.writeClusterJson('youtube_language_playlists.json', plObj);

    const isRealPub = (x) => x && x.status === 'published' && x.youtubeVideoId && !String(x.youtubeVideoId).startsWith('mock_');
    const turkLive = scheduleManager ? (scheduleManager.getSchedule() || []) : [];
    const rusLive = russianScheduleManager ? (russianScheduleManager.getSchedule() || []) : [];
    const polyLive = polyglotScheduleManager ? (polyglotScheduleManager.getSchedule() || []) : [];
    const { buildProjectTimeline } = require('./project_eta_planner');
    const liveTimeline = buildProjectTimeline(masterCluster);
    const snapObj = {
      updatedAt: new Date().toISOString(),
      timestampMs: Date.now(),
      scheduleRevision: Date.now(),
      studioProCutoffMs: STUDIO_PRO_CUTOFF_MS,
      resetLessonIds: [...turkLive, ...rusLive, ...polyLive].filter(x => !isRealPub(x) && x.lessonId).map(x => x.lessonId),
      timeline: liveTimeline,
      languagePlaylists: plObj,
      schedule: [
        ...turkLive,
        ...rusLive,
        ...polyLive.filter(isRealPub),
        ...polyLive.filter(x => !isRealPub(x)).slice(0, 600)
      ]
    };
    const snapPath = path.join(__dirname, 'mobile_schedule_snapshot.json');
    fs.writeFileSync(snapPath, JSON.stringify(snapObj, null, 2), 'utf8');
    await gdriveBackup.writeClusterJson('mobile_schedule_snapshot.json', snapObj);
    return true;
  } catch (e) {
    return false;
  }
}

app.get('/api/cluster/api-credentials-status', async (req, res) => {
  try {
    const doc = await syncApiCredentialsWithDrive(false);
    res.json({
      success: true,
      youtubeUpdatedAt: doc?.youtube?.updatedAt || null,
      youtubeUpdatedBy: doc?.youtube?.updatedBy || null,
      gdriveUpdatedAt: doc?.gdrive?.updatedAt || null,
      gdriveUpdatedBy: doc?.gdrive?.updatedBy || null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 11.8. Worker Avto-Yangilanish Versiyasi
app.get('/api/cluster/worker-version', (req, res) => {
  res.json({
    versionCode: WORKER_VERSION_CODE, versionName: WORKER_VERSION_NAME,
    releaseNotes: WORKER_RELEASE_NOTES,
    bundleUrl: "/api/cluster/worker-scripts-bundle"
  });
});

// 11.9. Worker Skriptlari To'plami (Windows 10 va Windows 11 uchun alohida profil bilan)
app.get('/api/cluster/worker-scripts-bundle', (req, res) => {
  try {
    const osKey = req.query.os === 'win11' ? 'win11' : (req.query.os === 'win10' ? 'win10' : null);
    res.json(buildWorkerScriptsBundleObject(true, osKey));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get(['/download/clusterUpdater.exe', '/api/cluster/download-updater-exe'], (req, res) => {
  const p1 = path.join(__dirname, '..', 'clusterUpdater.exe');
  const p2 = path.join(__dirname, 'cluster', 'clusterUpdater.exe');
  const chosen = fs.existsSync(p1) ? p1 : (fs.existsSync(p2) ? p2 : null);
  if (!chosen) return res.status(404).send('clusterUpdater.exe topilmadi');
  res.download(chosen, 'clusterUpdater.exe');
});

app.get('/api/project/timeline', (req, res) => {
  try {
    const { buildProjectTimeline } = require('./project_eta_planner');
    res.json({ success: true, timeline: buildProjectTimeline(masterCluster) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cluster/events', async (req, res) => {
  try {
    if (masterCluster && gdriveBackup && gdriveBackup.drive) {
      const doc = await gdriveBackup.readClusterJson('cluster_events.json').catch(() => null);
      if (doc && Array.isArray(doc.events)) masterCluster.mergeClusterEvents(doc.events);
    }
    res.json({
      success: true,
      events: masterCluster ? masterCluster.getClusterEvents(50) : []
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/cluster/events', (req, res) => {
  try {
    if (!masterCluster) return res.status(500).json({ error: 'Klaster faol emas' });
    const ev = masterCluster.recordClusterEvent(req.body || {});
    broadcastLog(`📱 [Klaster Bildirishnoma] ${ev.message || ev.title || ev.type}`);
    cachedSyncPackage = null;
    res.json({ success: true, event: ev });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/cluster/error-logs', async (req, res) => {
  try {
    let logs = masterCluster ? masterCluster.getNodeErrorLogs() : {};
    if (gdriveBackup && gdriveBackup.drive) {
      const fresh = await gdriveBackup.listClusterSubfolderJson('ErrorLogs').catch(() => null);
      if (fresh) logs = fresh;
    }
    res.json({ success: true, errorLogs: logs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get(['/download/Cluster_Update.ps1', '/api/cluster/update-script'], (req, res) => {
  const p = path.join(__dirname, 'cluster', 'Cluster_Update.ps1');
  if (!fs.existsSync(p)) return res.status(404).send('Cluster_Update.ps1 topilmadi');
  res.download(p, 'Cluster_Update.ps1');
});

app.get(['/download/Cluster_Update.bat', '/api/cluster/download-updater'], (req, res) => {
  const liveOrigin = networkManager.cloudUrl || networkManager.getLocalUrl();
  const batContent = [
    '@echo off',
    'chcp 65001 >nul',
    'title VideoGeneratorCluster - Windows 10 / Windows 11 Auto-Updater',
    `set "MASTER_URL=${liveOrigin}"`,
    'set "SCRIPT_PS1=%~dp0Cluster_Update.ps1"',
    'if not exist "%SCRIPT_PS1%" (',
    '    set "SCRIPT_PS1=%TEMP%\\Cluster_Update.ps1"',
    '    powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri \'%MASTER_URL%/download/Cluster_Update.ps1\' -OutFile \'%TEMP%\\Cluster_Update.ps1\' -UseBasicParsing"',
    ')',
    'net session >nul 2>&1',
    'if %errorlevel% neq 0 (',
    '    echo Administrator huquqi so\'ralmoqda (C:\\Program Files\\VideoGeneratorCluster uchun)...',
    '    powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath \'powershell.exe\' -ArgumentList \'-NoProfile -ExecutionPolicy Bypass -File \\""%SCRIPT_PS1%\\"" -MasterUrl \\""%MASTER_URL%\\""\' -Verb RunAs"',
    '    exit /b 0',
    ')',
    'powershell -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_PS1%" -MasterUrl "%MASTER_URL%"',
    'echo.',
    'pause'
  ].join('\r\n');
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', 'attachment; filename="Cluster_Update.bat"');
  res.send(batContent);
});

// 11.10. Takroriy va oflayn arvoh tugunlarni tozalash (Prune Ghost Nodes)
app.post(['/api/cluster/prune-ghost-nodes', '/api/cluster/cleanup-nodes'], (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  try { masterCluster.loadState(); } catch (e) {}
  masterCluster.pruneDuplicateNodes();
  broadcastLog("🧹 [Klaster] Barcha takroriy va oflayn arvoh tugunlar tozalandi!");
  res.json({ success: true, message: "Takroriy va oflayn tugunlar tozalandi", stats: masterCluster.getClusterStats() });
});

// 11.11. Bitta tugunni ro'yxatdan butunlay o'chirish
app.delete('/api/cluster/nodes/:nodeId', (req, res) => {
  if (!masterCluster) return res.status(500).json({ error: "Klaster faol emas" });
  const success = masterCluster.deleteNode(req.params.nodeId);
  if (success) {
    broadcastLog(`🗑️ [Klaster] Tugun o'chirildi: ${req.params.nodeId}`);
  }
  res.json({ success, message: success ? "Tugun muvaffaqiyatli o'chirildi" : "Tugun topilmadi", stats: masterCluster.getClusterStats() });
});

// 11.12. YouTube videolari va Telegram postlariga donat havolasini qo'shish API yo'llari
app.get('/api/youtube/donate-descriptions-status', (req, res) => {
  try {
    const { loadDonateUpdateState } = require('./update_youtube_donate_descriptions');
    res.json({ success: true, state: loadDonateUpdateState() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/youtube/update-donate-descriptions', async (req, res) => {
  try {
    const maxUpdates = Math.min(200, Math.max(1, Number(req.body?.maxUpdates) || 85));
    const { runYoutubeDonateDescriptionBatch } = require('./update_youtube_donate_descriptions');
    const summary = await runYoutubeDonateDescriptionBatch({
      maxUpdates,
      uploader: youtubeUploader,
      onLog: broadcastLog
    });
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/youtube/run-duplicate-cleanup', async (req, res) => {
  try {
    const maxDeletesPerRun = Math.min(100, Math.max(1, Number(req.body?.maxDeletesPerRun) || 65));
    const { runDuplicateCleanup } = require('./scripts/delete_duplicate_and_broken_youtube_videos');
    const summary = await runDuplicateCleanup({
      maxDeletesPerRun,
      uploader: youtubeUploader,
      gdriveBackup,
      polyglotScheduleManager,
      onLog: broadcastLog
    });
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/telegram/update-donate-posts', async (req, res) => {
  try {
    const { updateExistingTelegramPostsWithDonate } = require('./telegram_bot');
    const result = await updateExistingTelegramPostsWithDonate({
      gdriveBackup,
      broadcastLog
    });
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Serverni ishga tushirish
const { coordinator: firebaseCoordinator } = require('./cluster/firebase_cluster_coordinator');

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`====================================================`);
  console.log(`🚀 TURK TILI YOUTUBE ADMIN DASHBOARD ISHGA TUSHDI!`);
  console.log(`🌐 Lokal Wi-Fi Manzil: ${networkManager.getLocalUrl()}`);
  console.log(`📡 UDP Discovery: Port 41234 (Auto-beacon faol)`);
  console.log(`🔥 Firebase Global Klaster: Faol (Maqsad: ${masterCluster ? masterCluster.getTargetCourse() : 'english'})`);
  console.log(`====================================================`);

  try {
    firebaseCoordinator.publishMasterPresence({
      targetCourse: masterCluster ? masterCluster.getTargetCourse() : 'english'
    }).catch(() => {});

    if (masterCluster) {
      masterCluster.pushToFirebase('/cluster/schedule_config.json', 'PUT', masterCluster.scheduleConfig).catch(() => {});
    }

    const mirrorMasterToDrive = () => {
      try {
        if (gdriveBackup && gdriveBackup.drive) {
          gdriveBackup.publishMasterTunnel(networkManager.getConnectionInfo()).catch(() => {});
        }
      } catch (ignored) {}
    };
    networkManager.onTunnelUpdated = () => mirrorMasterToDrive();
    if (gdriveBackup) {
      gdriveBackup.onTokensUpdated = () => syncApiCredentialsWithDrive(true, 'master_refresh').catch(() => {});
    }
    if (youtubeUploader) {
      youtubeUploader.onTokensUpdated = () => syncApiCredentialsWithDrive(true, 'master_yt_refresh').catch(() => {});
    }
    setTimeout(() => {
      mirrorMasterToDrive();
      publishWorkerReleaseToDrive().catch(() => {});
      syncApiCredentialsWithDrive(false).catch(() => {});
      syncTelegramConfigWithDrive(gdriveBackup, false).catch(() => {});
    }, 5000);
    setTimeout(() => {
      try { triggerBackgroundGDriveBackup(); } catch (e) {}
    }, 90000);

    setInterval(() => {
      try {
        firebaseCoordinator.publishMasterPresence({
          targetCourse: masterCluster ? masterCluster.getTargetCourse() : 'english',
          activeNodesCount: masterCluster ? masterCluster.getClusterStats().activeNodesCount : 0
        }).catch(() => {});
        mirrorMasterToDrive();
      } catch (ignored) {}
    }, 30000);
    setInterval(() => {
      syncApiCredentialsWithDrive(false).catch(() => {});
      syncTelegramConfigWithDrive(gdriveBackup, false).catch(() => {});
    }, 120000);

    // Har 15 daqiqada Google Drive 5TB arxiv indeksini tezkor yangilab turish (workerlar to'g'ridan-to'g'ri yuklagan darslar uchun)
    const runFastDriveIndexSync = () => {
      if (gdriveBackup && gdriveBackup.drive) {
        gdriveBackup.syncIndexFromDrive()
          .then(() => { cachedSyncPackage = null; })
          .catch(() => {});
      }
    };
    setTimeout(runFastDriveIndexSync, 10000);
    setInterval(runFastDriveIndexSync, 15 * 60 * 1000);

    // Davriy ravishda chiqqan videolarning och rangli muqovalarini YouTube'da davomiy yangilash (har 6 soatda)
    const scheduleThumbRollout = () => {
      setTimeout(async () => {
        try {
          if (youtubeUploader && youtubeUploader.isConnected()) {
            const { runThumbnailUpdater } = require('./youtube_thumbnail_updater');
            await runThumbnailUpdater({ max: 25, delay: 25 });
            cachedSyncPackage = null;
          }
        } catch (e) {}
      }, 20000);
    };
    scheduleThumbRollout();
    setInterval(scheduleThumbRollout, 6 * 60 * 60 * 1000);

    // Davriy ravishda YouTube videolari tavsifiga donat havolasini (taps.so/hojiakbarturatov) kvota xavfsizligi bilan qo'shib borish (har 8 soatda)
    const scheduleDonateDescRollout = () => {
      try {
        if (youtubeUploader && youtubeUploader.isConnected()) {
          const { runYoutubeDonateDescriptionBatch, loadDonateUpdateState } = require('./update_youtube_donate_descriptions');
          const st = loadDonateUpdateState();
          if (!st.lastSummary || st.lastSummary.remainingMissing > 0) {
            runYoutubeDonateDescriptionBatch({
              maxUpdates: 80,
              uploader: youtubeUploader,
              onLog: broadcastLog
            }).catch(() => {});
          }
        }
      } catch (e) {}
    };
    setInterval(scheduleDonateDescRollout, 8 * 60 * 60 * 1000);
  } catch (e) {}
});
server.on('error', (err) => {
  console.error(`❌ SERVER PORT XATOSI:`, err);
});
