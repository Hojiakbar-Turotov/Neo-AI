// main/russian/continuous_render_worker.js
// Barcha Rus tili darslarini avtomatik ketma-ket Full HD 1080p formatda render qilish doimiy daemon xizmati

const path = require('path');
const fs = require('fs');
const { renderSingleLesson } = require('./render-russian-lessons');

const LESSONS_DIR = path.join(__dirname, 'lessons');
const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const SCHEDULE_FILE = path.join(__dirname, '..', 'youtube_russian_schedule.json');
const LOG_FILE = path.join(OUTPUT_DIR, 'russian_render.log');
const MONITORING_FILE = path.join(__dirname, '..', 'monitoring_logs.json');

function log(msg, type = 'render_progress') {
  const timeStr = new Date().toLocaleTimeString('uz-UZ');
  const line = `[${timeStr}] 🤖 [Continuous Worker] ${msg}`;
  console.log(line);
  try {
    if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');

    let logs = [];
    if (fs.existsSync(MONITORING_FILE)) {
      try { logs = JSON.parse(fs.readFileSync(MONITORING_FILE, 'utf8')); } catch (e) { logs = []; }
    }
    const newLogItem = {
      id: 'worker_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
      timestamp: new Date().toISOString(),
      timeStr: timeStr,
      type: type,
      category: 'russian_render',
      title: msg,
      url: 'http://localhost:3000/russian',
      details: { source: 'continuous_render_worker' }
    };
    logs = [newLogItem, ...logs].slice(0, 5000);
    fs.writeFileSync(MONITORING_FILE, JSON.stringify(logs, null, 2), 'utf8');
  } catch (err) {}
}

function getScheduleMap() {
  try {
    if (fs.existsSync(SCHEDULE_FILE)) {
      const schedule = JSON.parse(fs.readFileSync(SCHEDULE_FILE, 'utf8'));
      const map = {};
      for (const item of schedule) {
        if (item.lessonNumber) {
          map[item.lessonNumber] = item.renderedFile;
        }
      }
      return map;
    }
  } catch (e) {}
  return {};
}

function ensureHardlink(targetFile, linkName) {
  if (!targetFile || !linkName || targetFile === linkName) return;
  const targetPath = path.join(OUTPUT_DIR, targetFile);
  const linkPath = path.join(OUTPUT_DIR, linkName);

  if (fs.existsSync(targetPath) && !fs.existsSync(linkPath)) {
    try {
      fs.linkSync(targetPath, linkPath);
      log(`🔗 Hardlink yaratildi: ${linkName} -> ${targetFile}`);
    } catch (e) {
      try {
        fs.copyFileSync(targetPath, linkPath);
        log(`📋 Nusxa olindi (fallback): ${linkName}`);
      } catch (err2) {}
    }
  }
}

async function loop() {
  log("🚀 Continuous Render Worker ishga tushirildi. Darslar papkasi monitoring qilinmoqda...");

  while (true) {
    try {
      const scheduleMap = getScheduleMap();
      const files = fs.readdirSync(LESSONS_DIR)
        .filter(f => f.startsWith('rus-lesson-') && f.endsWith('.js'))
        .sort((a, b) => {
          const numA = parseInt(a.replace(/[^0-9]/g, ''));
          const numB = parseInt(b.replace(/[^0-9]/g, ''));
          return numA - numB;
        });

      let renderedAny = false;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const filePath = path.join(LESSONS_DIR, file);

        // Clear require cache to get fresh updates
        delete require.cache[require.resolve(filePath)];
        const lesson = require(filePath);

        const metaFile = path.join(OUTPUT_DIR, `video_metadata_${lesson.id}.json`);
        const targetVideoPath = path.join(OUTPUT_DIR, lesson.renderedFile);
        const scheduleFileName = scheduleMap[lesson.lessonNumber];

        // Lesson is already rendered if metadata JSON exists, or if video file exists on disk
        const isAlreadyRendered = fs.existsSync(metaFile) ||
          fs.existsSync(targetVideoPath) ||
          (scheduleFileName && fs.existsSync(path.join(OUTPUT_DIR, scheduleFileName)));

        if (isAlreadyRendered) {
          // If video is still on disk and hardlink is needed for schedule, ensure hardlink
          if (fs.existsSync(targetVideoPath) && scheduleFileName && scheduleFileName !== lesson.renderedFile) {
            ensureHardlink(lesson.renderedFile, scheduleFileName);
          }
          continue;
        }

        // Not rendered yet! Let's render it!
        log(`🎬 Navbatdagi dars renderga olindi: #${lesson.lessonNumber} - "${lesson.title}"`);
        renderedAny = true;

        try {
          await renderSingleLesson(lesson, i, files.length);
          log(`✅ Dars #${lesson.lessonNumber} muvaffaqiyatli render qilindi!`);

          // Ensure hardlink
          if (scheduleFileName && scheduleFileName !== lesson.renderedFile) {
            ensureHardlink(lesson.renderedFile, scheduleFileName);
          }
        } catch (err) {
          log(`❌ Dars #${lesson.lessonNumber} da xatolik: ${err.message}`, 'error');
        }

        // Small pause between renders
        await new Promise(r => setTimeout(r, 2000));
      }

      if (!renderedAny) {
        // All available lessons rendered, wait 15 seconds before checking again
        await new Promise(r => setTimeout(r, 15000));
      }
    } catch (err) {
      log(`⚠️ Sikl xatosi: ${err.message}`, 'error');
      await new Promise(r => setTimeout(r, 10000));
    }
  }
}

loop().catch(err => {
  console.error("Continuous worker to'xtadi:", err);
});
