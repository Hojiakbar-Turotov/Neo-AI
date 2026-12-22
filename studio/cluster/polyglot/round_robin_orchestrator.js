// main/polyglot/round_robin_orchestrator.js
// 75 ta jahon tili bo'yicha Round-Robin (1-darslar, keyin 2-darslar...) render jarayonini avtomat boshqaruvchi doimiy daemon

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const ffmpegPath = require('ffmpeg-static');

const { LANGUAGES_77, ACTIVE_LANGUAGES_62, RESERVE_LANGUAGES_13, calculateEtaMetrics } = require('./languages_catalog');
const { buildLessonData, buildLessonDataAsync } = require('./lesson_curriculum_builder');
const { isStalePreQuarantinePolyglotVideo, isLegacyPreStudioProPolyglotVideo } = require('../gdrive_backup');
const { PolyglotSlideRenderer } = require('./polyglot-slide-renderer');
const { PolyglotAudioGenerator } = require('./polyglot-audio-generator');
const { compileFullStudioLesson } = require('./polyglot-studio-video-compiler');
const { CulturalThumbnailRenderer } = require('../cultural_thumbnail_renderer');

const culturalThumbRenderer = new CulturalThumbnailRenderer();

function getDiskFreeGB(drive = 'C:\\') {
  try {
    const s = fs.statfsSync(drive);
    return Number((s.bfree * s.bsize / (1024 * 1024 * 1024)).toFixed(2));
  } catch (e) {
    return null;
  }
}

const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const STATUS_FILE = path.join(OUTPUT_DIR, 'polyglot_render_status.json');
const LOG_FILE = path.join(OUTPUT_DIR, 'polyglot_render.log');
const MONITORING_FILE = path.join(__dirname, '..', 'monitoring_logs.json');

function log(msg, type = 'render_progress') {
  const timeStr = new Date().toLocaleTimeString('uz-UZ');
  const line = `[${timeStr}] 🌍 [Polyglot 77] ${msg}`;
  console.log(line);

  try {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');

    let logs = [];
    if (fs.existsSync(MONITORING_FILE)) {
      try { logs = JSON.parse(fs.readFileSync(MONITORING_FILE, 'utf8')); } catch (e) { logs = []; }
    }
    const newLogItem = {
      id: 'polyglot_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      timeStr: timeStr,
      type: type,
      category: 'polyglot_render',
      title: msg,
      url: 'http://localhost:3000',
      details: { source: 'round_robin_orchestrator' }
    };
    logs = [newLogItem, ...logs].slice(0, 5000);
    fs.writeFileSync(MONITORING_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (err) {}
}

function getPolyglotStatus() {
  if (fs.existsSync(STATUS_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(STATUS_FILE, 'utf8'));
    } catch (e) {}
  }
  return calculateEtaMetrics(0, 50);
}

function updateStatusFile(extraData = {}) {
  try {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    const current = getPolyglotStatus();
    const merged = {
      ...current,
      ...extraData,
      updatedAt: new Date().toISOString()
    };
    fs.writeFileSync(STATUS_FILE, JSON.stringify(merged, null, 2), 'utf8');
  } catch (e) {}
}

// Bitta slaydni audio bilan videoga aylantirish (FFmpeg)
async function renderSlideToVideo(slideImagePath, audioPath, outputPath) {
  return new Promise((resolve, reject) => {
    // 1920x1080 30fps h264 aac
    const args = [
      '-y',
      '-loop', '1',
      '-i', slideImagePath,
      '-i', audioPath,
      '-c:v', 'libx264',
      '-tune', 'stillimage',
      '-c:a', 'aac',
      '-b:a', '192k',
      '-pix_fmt', 'yuv420p',
      '-shortest',
      outputPath
    ];

    const proc = spawn(ffmpegPath, args);
    proc.on('close', (code) => {
      if (code === 0) resolve(outputPath);
      else reject(new Error(`FFmpeg slide video code: ${code}`));
    });
    proc.on('error', reject);
  });
}

// Bir nechta slayd videolarini bitta yakuniy dars videosiga birlashtirish
async function concatSlideVideos(videoList, finalOutputPath) {
  if (videoList.length === 1) {
    fs.copyFileSync(videoList[0], finalOutputPath);
    return finalOutputPath;
  }

  const listFile = path.join(path.dirname(finalOutputPath), `vlist_${Date.now()}_${Math.random().toString(36).substr(2, 5)}.txt`);
  const content = videoList.map(v => `file '${v.replace(/\\/g, '/')}'`).join('\n');
  fs.writeFileSync(listFile, content, 'utf8');

  return new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-f', 'concat',
      '-safe', '0',
      '-i', listFile,
      '-c', 'copy',
      finalOutputPath
    ];

    const proc = spawn(ffmpegPath, args);
    proc.on('close', (code) => {
      try { fs.unlinkSync(listFile); } catch (e) {}
      if (code === 0) resolve(finalOutputPath);
      else reject(new Error(`FFmpeg concat exited code: ${code}`));
    });
    proc.on('error', (err) => {
      try { fs.unlinkSync(listFile); } catch (e) {}
      reject(err);
    });
  });
}

// Media davomiyligini FFmpeg orqali o'lchash
function probeMediaDurationSec(filePath) {
  return new Promise((resolve) => {
    try {
      const proc = spawn(ffmpegPath, ['-i', filePath], { windowsHide: true });
      let stderr = '';
      proc.stderr.on('data', d => { stderr += d.toString(); });
      proc.on('close', () => {
        const m = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
        if (!m) return resolve(0);
        const sec = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
        resolve(Number.isFinite(sec) ? sec : 0);
      });
      proc.on('error', () => resolve(0));
    } catch (e) {
      resolve(0);
    }
  });
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function hasValidDriveBackup(fileName) {
  try {
    const gdPath = path.join(__dirname, '..', 'gdrive_state.json');
    if (!fs.existsSync(gdPath)) return false;
    const raw = JSON.parse(fs.readFileSync(gdPath, 'utf8'));
    const entry = raw && raw.backedUpFiles && raw.backedUpFiles[fileName];
    if (!entry || !entry.id) return false;
    if (entry.courseFolder && String(entry.courseFolder).includes('Karantin')) return false;
    const ts = entry.uploadedAt || entry.modifiedTime;
    if (isStalePreQuarantinePolyglotVideo(fileName, ts)) return false;
    if (isLegacyPreStudioProPolyglotVideo(fileName, ts)) return false;
    return !entry.size || entry.size >= 2 * 1024 * 1024;
  } catch (e) {
    return false;
  }
}

// Bitta darsni to'liq render qilish
async function renderSinglePolyglotLesson(langMeta, round, slideRenderer, audioGen) {
  const lesson = typeof buildLessonDataAsync === 'function'
    ? await buildLessonDataAsync(langMeta, round)
    : buildLessonData(langMeta, round);
  const targetVideoPath = path.join(OUTPUT_DIR, lesson.renderedFile);
  const targetThumbPath = path.join(OUTPUT_DIR, lesson.thumbnailFile);
  const metaPath = path.join(OUTPUT_DIR, `video_metadata_${lesson.id}.json`);

  // Google Drive faol zaxirasi bor bo'lsa takror render qilmaslik
  if (hasValidDriveBackup(lesson.renderedFile)) {
    log(`✔ Dars faol Google Drive arxivida mavjud (o'tkazildi): ${langMeta.flag} ${langMeta.name} ${round}-Dars`);
    return true;
  }

  // Agar video avval Studio Pro v3 (yoki karantindan keyin v3) sifatida tayyorlangan bo'lsa
  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const mTs = meta.syncedAt || meta.renderedAt || meta.updatedAt;
      const isStudioV3 = Number(meta.curriculumVersion || 0) >= 3 && !isLegacyPreStudioProPolyglotVideo(lesson.renderedFile, mTs);
      const nonStale = !isStalePreQuarantinePolyglotVideo(lesson.renderedFile, mTs) && !isLegacyPreStudioProPolyglotVideo(lesson.renderedFile, mTs);
      if (isStudioV3 && (((meta.transferredToPhone || meta.deletedFromPC) && nonStale) || (fs.existsSync(targetVideoPath) && fs.statSync(targetVideoPath).size > 2 * 1024 * 1024 && nonStale))) {
        log(`✔ Dars allaqachon Studio Pro v3 sifatida tayyor: ${langMeta.flag} ${langMeta.name} ${round}-Dars`);
        return true;
      }
    } catch (e) {}
  }

  const startTime = Date.now();
  log(`🎬 STUDIO PRO v3 RENDER BOSHLANDI: ${langMeta.flag} ${langMeta.name} — ${round}-Dars: "${lesson.title}"`);

  const tempDir = path.join(OUTPUT_DIR, `temp_${lesson.id}`);
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

  try {
    // 1. Muqova (Thumbnail) tayyorlash
    log(`  🎨 Madaniy muqova yaratilmoqda: ${lesson.thumbnailFile}...`);
    try {
      await culturalThumbRenderer.renderThumbnail({
        course: langMeta.id,
        courseName: langMeta.name,
        lessonNumber: round,
        title: lesson.title
      }, targetThumbPath);
    } catch (thErr) {
      log(`  ⚠️ Madaniy muqovada ogohlantirish, standart muqovadan foydalaniladi: ${thErr.message}`);
      await slideRenderer.renderThumbnail(lesson, langMeta, targetThumbPath);
    }

    // 2. Studio Pro v3 (sub-slayd highlight, 24fps preset medium CRF 19, loudnorm -14 LUFS)
    const compileRes = await compileFullStudioLesson({
      lesson,
      langMeta,
      tempDir,
      finalVideoPath: targetVideoPath,
      slideRenderer,
      audioGenerator: audioGen,
      ffmpegPath,
      onSlideStart: (sIdx, totalSlides) => {
        log(`  🎞️ Slayd [${sIdx + 1}/${totalSlides}] (${lesson.slides[sIdx].layout}) renderlanmoqda...`);
      }
    });

    const durationSec = Math.round((Date.now() - startTime) / 1000);
    const videoDurationSec = compileRes.videoDurationSec || 0;
    const slideTimestamps = compileRes.slideTimestamps || [];
    const videoSize = fs.statSync(targetVideoPath).size;
    const sizeMB = (videoSize / (1024 * 1024)).toFixed(2);

    // 4. Metadata saqlash
    const metadata = {
      lessonId: lesson.id,
      course: langMeta.id,
      courseName: langMeta.name,
      lessonNumber: round,
      title: lesson.title,
      renderedFile: lesson.renderedFile,
      thumbnailFile: lesson.thumbnailFile,
      sizeBytes: videoSize,
      sizeMB: sizeMB,
      renderDurationSec: durationSec,
      videoDurationSec,
      slideTimestamps,
      curriculumVersion: 3,
      studioPro: true,
      is10MinHighQuality: true,
      slidesCount: lesson.slides.length,
      renderedAt: new Date().toISOString(),
      tags: lesson.tags,
      dailyPublishTimes: [langMeta.t1, langMeta.t2]
    };
    fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), 'utf8');

    log(`✅ MUVAFFAQ QILINDI: ${langMeta.flag} ${langMeta.name} ${round}-Dars tayyor! (${sizeMB} MB, ${durationSec} soniyada)`);

    return true;
  } finally {
    // Temp fayllarni tozalash
    try {
      if (fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
      }
    } catch (e) {}
  }
}

// ASOSIY ROUND-ROBIN SIKLI
async function runRoundRobinDaemon() {
  log("🚀 ROUND-ROBIN MASTER DAEMON ISHGA TUSHIRILDI!");
  log(`📋 Reja: 75 ta yangi jahon tillari x 200 ta dars (Jami 15,000 yangi dars) + Mavjud Rus (200) va Turk (100) tillari.`);
  log(`⏰ Tartib: 1-aylanada barcha 75 tildan 1-darslar, keyin 2-aylanada 2-darslar... 200-aylanagacha.`);

  const slideRenderer = new PolyglotSlideRenderer();
  const audioGen = new PolyglotAudioGenerator();

  try {
    await slideRenderer.init();

    let totalCompleted = 0;

    // Mavjud render qilingan darslarni sanash (telefonga o'tganlar va mavjud fayllar)
    if (fs.existsSync(OUTPUT_DIR)) {
      const files = fs.readdirSync(OUTPUT_DIR);
      totalCompleted = files.filter(f => f.startsWith('video_metadata_polyglot-') && f.endsWith('.json')).length;
    }

    // Avval Ingliz tili 1..200 Studio Pro v3 darslarini ustuvor navbatda tayyorlash
    const englishMeta = ACTIVE_LANGUAGES_62.find(l => l.id === 'english') || LANGUAGES_77.find(l => l.id === 'english');
    if (englishMeta) {
      log(`🇺🇸 USTUVOR STUDIO PRO v3 REJA: Ingliz tili 1–200 darslar birinchi navbatda tekshirilmoqda...`);
      for (let engRound = 1; engRound <= 200; engRound++) {
        try {
          await renderSinglePolyglotLesson(englishMeta, engRound, slideRenderer, audioGen);
        } catch (engErr) {
          log(`❌ XATOLIK (Ingliz tili ${engRound}-dars): ${engErr.message}`, 'error');
          try { await slideRenderer.ensureBrowser(); } catch (e) {}
          await new Promise(r => setTimeout(r, 4000));
        }
      }
    }

    for (let round = 1; round <= 200; round++) {
      log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
      log(`🔄 ROUND-ROBIN ${round}-AYLANA BOSHLANDI (62 ta rasmiy tildan ${round}-darslar)`);
      log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);

      for (let lIdx = 0; lIdx < ACTIVE_LANGUAGES_62.length; lIdx++) {
        const langMeta = ACTIVE_LANGUAGES_62[lIdx];

        // QATTIQ DISK XOTIRASINI TEKSHIRISH VA OGOHLANTIRISH
        const freeGB = getDiskFreeGB('C:\\');
        if (freeGB !== null && freeGB < 15.0) {
          log(`⚠️ [XOTIRA OGOHLANTIRISHI] C: diskida atigi ${freeGB} GB joy qoldi! Iltimos, qo'shimcha qattiq disk (HDD/SSD) ulang.`, 'disk_warning');
        }
        
        try {
          const success = await renderSinglePolyglotLesson(langMeta, round, slideRenderer, audioGen);
          
          // Haqiqiy tugatilgan darslar sonini diskdan aniq hisoblash (takroriy sanashdan himoya)
          const actualPolyCount = fs.existsSync(OUTPUT_DIR) 
            ? fs.readdirSync(OUTPUT_DIR).filter(f => f.startsWith('video_metadata_polyglot-') && f.endsWith('.json')).length 
            : 0;

          // Real-vaqt ETA va statusni yangilash
          const eta = calculateEtaMetrics(actualPolyCount, 50);
          updateStatusFile({
            ...eta,
            currentRound: round,
            currentRoundIndex: lIdx + 1,
            remainingInRound: ACTIVE_LANGUAGES_62.length - (lIdx + 1),
            diskFreeGB: freeGB,
            lastRendered: {
              course: langMeta.id,
              name: langMeta.name,
              flag: langMeta.flag,
              round: round,
              at: new Date().toISOString()
            }
          });
        } catch (err) {
          log(`❌ XATOLIK (${langMeta.name} ${round}-dars): ${err.message}`, 'error');
          // Xatolik bo'lsa brauzerni tekshirib 4 soniya kutish
          try { await slideRenderer.ensureBrowser(); } catch (e) {}
          await new Promise(r => setTimeout(r, 4000));
        }
      }
    }

    log("🎉 TABRIKLAYMIZ! BARCHA 75 TA TILDAN 200 TADAN DARS TO'LIQ RENDER QILINDI!");
  } finally {
    await slideRenderer.close().catch(() => {});
    await culturalThumbRenderer.close().catch(() => {});
  }
}

// To'g'ridan-to'g'ri chaqirilganda ishga tushirish
if (require.main === module) {
  runRoundRobinDaemon().catch(err => {
    console.error("Daemon fatal error:", err);
  });
}

module.exports = {
  runRoundRobinDaemon,
  renderSinglePolyglotLesson,
  getPolyglotStatus,
  updateStatusFile
};
