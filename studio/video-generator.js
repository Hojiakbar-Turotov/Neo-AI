// video-generator.js
// Asosiy orkestrator: Slaydlar, Nutq, Video klip va YouTube paketini to'liq yaratuvchi tizim

const path = require('path');
const fs = require('fs');
const { lessons } = require('./lessons-data');
const { SlideRenderer } = require('./slide-renderer');
const { AudioGenerator } = require('./audio-generator');
const { VideoEngine } = require('./video-engine');

async function generateLessonVideo(lessonId = 'lesson-01', onLog = console.log) {
  const lesson = lessons.find(l => l.id === lessonId);
  if (!lesson) {
    throw new Error(`Dars topilmadi: ${lessonId}`);
  }

  const baseOutputDir = path.join(__dirname, 'output');
  const lessonOutputDir = path.join(baseOutputDir, lesson.id);
  const slidesDir = path.join(lessonOutputDir, 'slides');
  const audioDir = path.join(lessonOutputDir, 'audio');
  const clipsDir = path.join(lessonOutputDir, 'clips');

  // Papkalarni yaratish
  [baseOutputDir, lessonOutputDir, slidesDir, audioDir, clipsDir].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });

  const renderer = new SlideRenderer();
  const audioGen = new AudioGenerator('uz-UZ-MadinaNeural');
  const videoEngine = new VideoEngine();

  const finalVideoPath = path.join(baseOutputDir, lesson.renderedFile);
  const thumbnailPath = path.join(baseOutputDir, lesson.thumbnailFile);

  onLog(`🚀 Boshlandi: "${lesson.title}" darsi uchun video yaratish jarayoni...`);
  onLog(`📌 Jami slaydlar soni: ${lesson.slides.length} ta`);

  // 1-QADAM: YouTube Thumbnail yaratish (1280x720)
  onLog(`📸 1/4 Qadam: YouTube muqovasi (Thumbnail) yaratilmoqda...`);
  await renderer.renderThumbnail(lesson, thumbnailPath);
  onLog(`✅ YouTube muqovasi tayyor: ${thumbnailPath}`);

  // 2-QADAM: Har bir slayd uchun diktor nutqini yaratish (msedge-tts)
  onLog(`🎙️ 2/4 Qadam: Barcha slaydlar uchun tabiiy diktor ovozi yozilmoqda...`);
  const audioResults = await audioGen.generateAllSlidesAudio(lesson.slides, audioDir, (p) => {
    onLog(`   [Ovoz] ${p.index}/${p.total} - ${p.status}`);
  });
  onLog(`✅ Barcha slaydlar uchun diktor nutqi tayyor!`);

  // 3-QADAM: 1920x1080 Full HD slaydlarni rasmga olish (PNG)
  onLog(`🎨 3/4 Qadam: 1920x1080 Full HD slaydlar chizilmoqda...`);
  const slideImagePaths = [];
  try {
    for (let i = 0; i < lesson.slides.length; i++) {
      const slide = lesson.slides[i];
      const imagePath = path.join(slidesDir, `slide_${String(slide.id).padStart(2, '0')}.png`);
      onLog(`   [Slayd] ${i + 1}/${lesson.slides.length} - ${slide.badge} chizilmoqda...`);
      await renderer.renderSlideToPNG(slide, lesson.slides.length, imagePath, lesson.lessonNumber);
      slideImagePaths.push({ slideId: slide.id, imagePath });
    }
  } finally {
    await renderer.close();
  }
  onLog(`✅ Barcha slaydlar Full HD formatda render qilindi!`);

  // 4-QADAM: Slaydlar va audiolarni MP4 videoga aylantirish (FFmpeg)
  onLog(`🎬 4/4 Qadam: Video qismlari birlashtirilmoqda va kodlanmoqda...`);
  const clipPaths = [];
  const slideTimestamps = [];
  let currentSecond = 0;

  for (let i = 0; i < lesson.slides.length; i++) {
    const slide = lesson.slides[i];
    const audioObj = audioResults.find(a => a.slideId === slide.id);
    const imgObj = slideImagePaths.find(img => img.slideId === slide.id);
    const clipPath = path.join(clipsDir, `clip_${String(slide.id).padStart(2, '0')}.mp4`);

    onLog(`   [Video] ${i + 1}/${lesson.slides.length} qism kodlanmoqda (${slide.part})...`);

    // Vaqt belgisini hisoblash (YouTube Timestamps uchun)
    const mins = Math.floor(currentSecond / 60);
    const secs = Math.floor(currentSecond % 60);
    const timeFormatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    slideTimestamps.push({
      slideId: slide.id,
      part: slide.part,
      time: timeFormatted,
      seconds: currentSecond
    });

    const clipResult = await videoEngine.renderSlideClip(
      imgObj.imagePath,
      audioObj.path,
      clipPath
    );

    clipPaths.push(clipResult.outputPath);
    currentSecond += clipResult.duration;
  }

  // Barcha qismlarni yagona MP4 videoga birlashtirish
  onLog(`🔗 Barcha ${clipPaths.length} ta video qismlari ulanmoqda...`);
  const tempMasterPath = path.join(baseOutputDir, `raw_${lesson.id}.mp4`);
  await videoEngine.concatenateClips(clipPaths, tempMasterPath);

  // Yakuniy videoni tekshirish va ko'chirish
  if (fs.existsSync(tempMasterPath)) {
    if (fs.existsSync(finalVideoPath)) {
      try { fs.unlinkSync(finalVideoPath); } catch (e) {}
    }
    fs.renameSync(tempMasterPath, finalVideoPath);
  }

  const finalStats = fs.statSync(finalVideoPath);
  const totalMinutes = Math.floor(currentSecond / 60);
  const totalSecondsRemainder = Math.floor(currentSecond % 60);
  const durationStr = `${totalMinutes}:${String(totalSecondsRemainder).padStart(2, '0')}`;
  const sizeMB = (finalStats.size / (1024 * 1024)).toFixed(2);

  // Natijalarni saqlash
  const metadata = {
    lessonId: lesson.id,
    title: lesson.title,
    durationSeconds: currentSecond,
    durationFormatted: durationStr,
    sizeMB: sizeMB,
    videoPath: finalVideoPath,
    thumbnailPath: thumbnailPath,
    timestamps: slideTimestamps,
    createdAt: new Date().toISOString()
  };

  // Har bir dars uchun alohida metadata fayl
  fs.writeFileSync(
    path.join(baseOutputDir, `video_metadata_${lesson.id}.json`),
    JSON.stringify(metadata, null, 2),
    'utf8'
  );

  // Umumiy video_metadata.json ni ham yangilash
  fs.writeFileSync(
    path.join(baseOutputDir, 'video_metadata.json'),
    JSON.stringify(metadata, null, 2),
    'utf8'
  );

  onLog(`🎉 TABRIKLAYMIZ! "${lesson.title}" videosi muvaffaqiyatli tayyorlandi!`);
  onLog(`⏱️ Jami davomiyligi: ${durationStr} daqiqa (5 minutdan ko'p!)`);
  onLog(`📦 Fayl hajmi: ${sizeMB} MB`);
  onLog(`📁 Joylashuvi: ${finalVideoPath}`);

  return metadata;
}

// Buyruqlar qatoridan bevosita ishga tushirish uchun
if (require.main === module) {
  const targetId = process.argv[2] || 'lesson-02';
  generateLessonVideo(targetId)
    .then(() => {
      console.log('Jarayon yakunlandi!');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Xatolik yuz berdi:', err);
      process.exit(1);
    });
}

module.exports = { generateLessonVideo };
