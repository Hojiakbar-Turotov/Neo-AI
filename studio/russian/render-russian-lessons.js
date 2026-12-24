// main/russian/render-russian-lessons.js
// Rus tili 1-5 darslarini to'liq Full HD formatda audio, slayd va video bilan render qilish runneri

const path = require('path');
const fs = require('fs');
const { RussianSlideRenderer } = require('./russian-slide-renderer');
const { RussianAudioGenerator } = require('./russian-audio-generator');
const { VideoEngine } = require('../video-engine');

// Darslar ro'yxatini yuklash (dinamik ravishda barcha rus-lesson-*.js fayllar)
const lessonsDir = path.join(__dirname, 'lessons');
const lessonFiles = fs.readdirSync(lessonsDir)
  .filter(f => f.startsWith('rus-lesson-') && f.endsWith('.js'))
  .sort((a, b) => {
    const numA = parseInt(a.replace(/[^0-9]/g, ''));
    const numB = parseInt(b.replace(/[^0-9]/g, ''));
    return numA - numB;
  });

const rusLessons = lessonFiles.map(f => require(path.join(lessonsDir, f)));

const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const LOG_FILE = path.join(OUTPUT_DIR, 'russian_render.log');
const STATUS_FILE = path.join(OUTPUT_DIR, 'russian_render_status.json');
const MONITORING_FILE = path.join(__dirname, '..', 'monitoring_logs.json');

// Log yozish va monitoring tizimiga yuborish
function logMessage(msg, category = 'internal', type = 'render_progress') {
  const timeStr = new Date().toLocaleTimeString('uz-UZ');
  const isoTime = new Date().toISOString();
  const line = `[${timeStr}] ${msg}`;
  console.log(line);

  try {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');

    // Monitoring logs fayliga qo'shish
    let logs = [];
    if (fs.existsSync(MONITORING_FILE)) {
      try { logs = JSON.parse(fs.readFileSync(MONITORING_FILE, 'utf8')); } catch (e) { logs = []; }
    }
    const newLogItem = {
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: isoTime,
      timeStr: timeStr,
      type: type,
      category: category,
      title: msg,
      url: 'http://localhost:3000/russian',
      details: { source: 'render-russian-lessons' }
    };
    logs = [newLogItem, ...logs].slice(0, 5000);
    fs.writeFileSync(MONITORING_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (err) {
    // console xatosi
  }
}

function updateStatus(data) {
  try {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.writeFileSync(STATUS_FILE, JSON.stringify({
      updatedAt: new Date().toISOString(),
      ...data
    }, null, 2), 'utf8');
  } catch (e) {}
}

async function renderSingleLesson(lesson, lessonIndex, totalLessons) {
  const lessonOutputDir = path.join(OUTPUT_DIR, lesson.id);
  const slidesDir = path.join(lessonOutputDir, 'slides');
  const audioDir = path.join(lessonOutputDir, 'audio');
  const clipsDir = path.join(lessonOutputDir, 'clips');

  [OUTPUT_DIR, lessonOutputDir, slidesDir, audioDir, clipsDir].forEach(d => {
    if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
  });

  const renderer = new RussianSlideRenderer();
  const audioGen = new RussianAudioGenerator('uz-UZ-MadinaNeural');
  const videoEngine = new VideoEngine();

  const finalVideoPath = path.join(OUTPUT_DIR, lesson.renderedFile);
  const thumbnailPath = path.join(OUTPUT_DIR, lesson.thumbnailFile);

  logMessage(`🎬 ============================================================`);
  logMessage(`🚀 Dars ${lesson.lessonNumber}/${totalLessons} BOSHLANDI: "${lesson.title}"`);
  logMessage(`📌 Slaydlar soni: ${lesson.slides.length} ta | Daraja: ${lesson.level}`);
  logMessage(`🎬 ============================================================`);

  updateStatus({
    currentLessonId: lesson.id,
    currentLessonNumber: lesson.lessonNumber,
    currentLessonTitle: lesson.title,
    overallLessonIndex: lessonIndex + 1,
    totalLessons: totalLessons,
    step: 'thumbnail',
    progressPercent: Math.round(((lessonIndex) / totalLessons) * 100),
    status: 'rendering'
  });

  // 1-QADAM: YouTube Thumbnail
  logMessage(`📸 [1/4] YouTube 1280x720 muqovasi (Thumbnail) chizilmoqda...`);
  await renderer.renderThumbnail(lesson, thumbnailPath);
  logMessage(`✅ YouTube muqovasi tayyor: ${path.basename(thumbnailPath)}`);

  // 2-QADAM: Audio generatsiya
  logMessage(`🎙️ [2/4] Ovoz yozish boshlandi (msedge-tts, uz-UZ-MadinaNeural)...`);
  const audioResults = await audioGen.generateAllSlidesAudio(lesson.slides, audioDir, (p) => {
    logMessage(`   🔊 Audio [${p.index}/${p.total}]: ${p.status}`);
  });
  logMessage(`✅ Barcha ${lesson.slides.length} ta audio fayl muvaffaqiyatli sintez qilindi!`);

  // 3-QADAM: Slaydlarni PNG rasmga olish (1920x1080 Full HD)
  logMessage(`🎨 [3/4] 1920x1080 Full HD slaydlar chizilmoqda...`);
  const slideImagePaths = [];
  try {
    for (let i = 0; i < lesson.slides.length; i++) {
      const slide = lesson.slides[i];
      const imagePath = path.join(slidesDir, `slide_${String(slide.id).padStart(2, '0')}.png`);
      logMessage(`   🖼️ Slayd [${i + 1}/${lesson.slides.length}]: ${slide.badge} chizilmoqda...`);
      await renderer.renderSlideToPNG(slide, lesson.slides.length, imagePath, lesson.lessonNumber);
      slideImagePaths.push({ slideId: slide.id, imagePath });
    }
  } finally {
    await renderer.close();
  }
  logMessage(`✅ Barcha ${lesson.slides.length} ta slayd Full HD formatda tayyorlandi!`);

  // 4-QADAM: FFmpeg orqali kliplarni kodlash va yakuniy videoni yopishtirish
  logMessage(`🎬 [4/4] Video kliplar kodlanmoqda va birlashtirilmoqda...`);
  const clipPaths = [];
  const slideTimestamps = [];
  let currentSecond = 0;

  for (let i = 0; i < lesson.slides.length; i++) {
    const slide = lesson.slides[i];
    const audioObj = audioResults.find(a => a.slideId === slide.id);
    const imgObj = slideImagePaths.find(img => img.slideId === slide.id);
    const clipPath = path.join(clipsDir, `clip_${String(slide.id).padStart(2, '0')}.mp4`);

    const minutes = Math.floor(currentSecond / 60);
    const seconds = Math.floor(currentSecond % 60);
    const timeFormatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    slideTimestamps.push({
      time: timeFormatted,
      part: slide.part || `Qism ${slide.id}`,
      title: slide.title
    });

    logMessage(`   🎞️ Klip [${i + 1}/${lesson.slides.length}]: ${slide.part || 'Slayd ' + slide.id} (${timeFormatted})...`);

    await videoEngine.renderSlideClip(imgObj.imagePath, audioObj.audioPath, clipPath);

    const duration = await videoEngine.getAudioDuration(audioObj.audioPath);
    currentSecond += duration + 0.8;
    clipPaths.push(clipPath);
  }

  // Birlashtirish (Concatenate)
  logMessage(`📦 Yakuniy MP4 video yig'ilmoqda: ${path.basename(finalVideoPath)}...`);
  await videoEngine.concatenateClips(clipPaths, finalVideoPath);

  // Statistika
  const stat = fs.statSync(finalVideoPath);
  const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);
  const totalMin = Math.floor(currentSecond / 60);
  const totalSec = Math.floor(currentSecond % 60);
  const durationStr = `${totalMin}:${String(totalSec).padStart(2, '0')}`;

  logMessage(`🎉 ============================================================`);
  logMessage(`✅ DARS TAYYOR! ${lesson.title}`);
  logMessage(`📁 Video fayl: ${finalVideoPath} (${sizeMB} MB)`);
  logMessage(`⏱️ Davomiyligi: ${durationStr}`);
  logMessage(`🎉 ============================================================`);

  // Metadata faylini saqlash (YouTube uchun)
  const metadata = {
    lessonId: lesson.id,
    lessonNumber: lesson.lessonNumber,
    title: lesson.youtube.title,
    description: lesson.youtube.description,
    tags: lesson.youtube.tags,
    duration: durationStr,
    totalSeconds: Math.round(currentSecond),
    fileSizeMB: sizeMB,
    videoPath: lesson.renderedFile,
    thumbnailPath: lesson.thumbnailFile,
    timestamps: slideTimestamps,
    renderedAt: new Date().toISOString()
  };

  const metaPath = path.join(OUTPUT_DIR, `video_metadata_${lesson.id}.json`);
  fs.writeFileSync(metaPath, JSON.stringify(metadata, null, 2), 'utf8');

  return metadata;
}

async function main() {
  logMessage(`🌟 RUS TILI 1-5 DARSLARNI RENDER QILISH BOSHLANDI`);
  logMessage(`📂 Chiqish papkasi: ${OUTPUT_DIR}`);

  const startTime = Date.now();
  const completed = [];

  const startFromLesson = parseInt(process.argv.find(a => a.startsWith('--start='))?.split('=')[1] || process.argv[2] || '1');
  logMessage(`📌 Boshlanish darsi: #${startFromLesson}`);

  for (let idx = 0; idx < rusLessons.length; idx++) {
    const lesson = rusLessons[idx];
    if (lesson.lessonNumber < startFromLesson) {
      logMessage(`⏩ Dars #${lesson.lessonNumber} o'tkazib yuborildi (avval tayyorlangan).`);
      completed.push({ lessonId: lesson.id, status: 'already_rendered' });
      continue;
    }

    const finalVideoPath = path.join(OUTPUT_DIR, lesson.renderedFile);
    if (fs.existsSync(finalVideoPath) && !process.argv.includes('--force')) {
      logMessage(`⏩ Dars #${lesson.lessonNumber} allaqachon tayyor (${lesson.renderedFile}), o'tkazib yuborildi.`);
      completed.push({ lessonId: lesson.id, status: 'already_rendered' });
      continue;
    }
    try {
      const meta = await renderSingleLesson(lesson, idx, rusLessons.length);
      completed.push(meta);

      updateStatus({
        status: idx === rusLessons.length - 1 ? 'completed' : 'rendering',
        completedCount: completed.length,
        totalLessons: rusLessons.length,
        progressPercent: Math.round(((idx + 1) / rusLessons.length) * 100),
        lastCompleted: lesson.id
      });
    } catch (err) {
      logMessage(`❌ Dars ${lesson.lessonNumber} da xatolik yuz berdi: ${err.message}`, 'internal', 'error');
      console.error(err);
      updateStatus({
        status: 'error',
        errorLesson: lesson.id,
        errorMessage: err.message
      });
      // Boshqa darslarni to'xtatmaymiz, davom etamiz
    }
  }

  const elapsedMin = ((Date.now() - startTime) / 60000).toFixed(1);
  logMessage(`🎊 BARCHA 1-5 DARSLARNI RENDER QILISH YAKUNLANDI!`);
  logMessage(`⏱️ Jami sarflangan vaqt: ${elapsedMin} daqiqa`);
  logMessage(`✅ Tayyorlangan darslar: ${completed.length} / ${rusLessons.length}`);

  updateStatus({
    status: 'all_completed',
    completedCount: completed.length,
    totalLessons: rusLessons.length,
    progressPercent: 100,
    elapsedMinutes: elapsedMin
  });
}

if (require.main === module) {
  main().catch(err => {
    logMessage(`Kutilmagan xatolik: ${err.message}`, 'internal', 'error');
    process.exit(1);
  });
}

module.exports = { renderSingleLesson, rusLessons };
