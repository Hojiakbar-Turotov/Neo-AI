// main/youtube-polyglot-schedule-manager.js
// 62 ta jahon tili bo'yicha YouTube yuklash jadvallari va avtomat boshqaruv tizimi

const fs = require('fs');
const path = require('path');
const { LANGUAGES_77, ACTIVE_LANGUAGES_62 } = require('./polyglot/languages_catalog');

const POLYGLOT_SCHEDULE_FILE = path.join(__dirname, 'youtube_polyglot_schedule.json');
const PLAYLISTS_FILE = path.join(__dirname, 'youtube_language_playlists.json');

const PUBLISHED_ROUND_1 = {
  english: 'M_i4EKIoTbk',
  german: 'Ipn03XVfBcw',
  spanish: 'ToZ_IMhkq-c',
  kazakh: 'bnLPIENci88',
  korean: 'AfMmcvjBty8',
  arabic: 'gV6fcshyF1A',
  french: 'g4WQ8_QwlvA',
  chinese: 'tIeLmUGy7CI',
  hindi: 't3dFNGojQVI',
  italian: 'ZpWxZX7wOYM',
  vietnamese: 'p52r1t_JDYQ',
  polish: 'VWeILbSWOMY',
  greek: 'Zwe5VXrbH8s',
  japanese: 'L10vAB0TM1Q'
};

const DAILY_SLOTS = ['11:30', '14:00', '16:30', '19:30'];

class YouTubePolyglotScheduleManager {
  constructor() {
    this.schedule = [];
    this.dailyUploadLimit = 10;
    this.minIntervalMinutes = 30;
    this.loadOrCreateSchedule();
  }

  loadOrCreateSchedule() {
    if (fs.existsSync(POLYGLOT_SCHEDULE_FILE)) {
      try {
        const data = JSON.parse(fs.readFileSync(POLYGLOT_SCHEDULE_FILE, 'utf8'));
        if (Array.isArray(data) && data.length > 0) {
          this.schedule = data;
          return;
        }
      } catch (e) {
        console.error('Xatolik youtube_polyglot_schedule.json ni yuklashda:', e.message);
      }
    }
    this.generateSchedule();
  }

  generateSchedule(startDateStr = '2026-11-02') {
    let playlists = {};
    if (fs.existsSync(PLAYLISTS_FILE)) {
      try { playlists = JSON.parse(fs.readFileSync(PLAYLISTS_FILE, 'utf8')); } catch (e) {}
    }

    const schedule = [];
    const activeLangs = LANGUAGES_77.filter(l => !l.isExisting && l.id !== 'turkish' && l.id !== 'russian');

    // 1. Allaqachon yuklangan 14 ta dars
    activeLangs.forEach(lang => {
      if (PUBLISHED_ROUND_1[lang.id]) {
        const vidId = PUBLISHED_ROUND_1[lang.id];
        const plId = playlists[lang.id]?.id || null;
        schedule.push({
          course: lang.id,
          courseName: lang.name,
          flag: lang.flag,
          native: lang.native,
          lessonId: `polyglot-${lang.id}-lesson-001`,
          lessonNumber: 1,
          round: 1,
          title: `${lang.name} 0 dan | 1-Dars: Alifbo, Asosiy Salomlashish va Jonli Muloqot`,
          level: "A1 (Boshlang'ich)",
          renderedFile: `lesson_${lang.id}_001.mp4`,
          thumbnailFile: `thumbnail_${lang.id}_001.png`,
          scheduledAt: '2026-10-24T06:00',
          status: 'published',
          progress: 100,
          youtubeVideoId: vidId,
          youtubeUrl: `https://youtu.be/${vidId}`,
          privacyStatus: 'public',
          playlistId: plId,
          lastLog: `YouTube'da tasdiqlangan: https://youtu.be/${vidId}`,
          youtubeTitle: `${lang.name} 0 dan | 1-Dars: Alifbo, Asosiy Salomlashish va Jonli Muloqot`,
          youtubeDescription: `🌍 ${lang.name} 0 dan Boshlab O'rganish — 1-DARS!\nUshbu darsda ${lang.name} alifbosi, asosiy tovushlar va birinchi jonli so'zlashuv iboralarini o'rganamiz.\n\n#${lang.name.replace(/\s+/g, '')} #TilOrganish #Poliglot #1Dars`,
          tags: [lang.name.toLowerCase(), `${lang.name.toLowerCase()} 0 dan`, `${lang.name.toLowerCase()} 1-dars`, 'til organish', 'poliglot', 'AI asosida yaratilgan video']
        });
      }
    });

    // 2. Qolgan 48 ta til uchun kunlik 4 tadan navbatli reja
    const remainingLangs = activeLangs.filter(l => !PUBLISHED_ROUND_1[l.id]);
    const [sYear, sMonth, sDay] = startDateStr.split('-').map(Number);
    let currentDay = new Date(sYear, sMonth - 1, sDay);
    let slotIndex = 0;

    remainingLangs.forEach(lang => {
      const timeStr = DAILY_SLOTS[slotIndex];
      const year = currentDay.getFullYear();
      const month = String(currentDay.getMonth() + 1).padStart(2, '0');
      const day = String(currentDay.getDate()).padStart(2, '0');
      const scheduledAtStr = `${year}-${month}-${day}T${timeStr}`;

      const plId = playlists[lang.id]?.id || null;

      schedule.push({
        course: lang.id,
        courseName: lang.name,
        flag: lang.flag,
        native: lang.native,
        lessonId: `polyglot-${lang.id}-lesson-001`,
        lessonNumber: 1,
        round: 1,
        title: `${lang.name} 0 dan | 1-Dars: Alifbo, Asosiy Salomlashish va Jonli Muloqot`,
        level: "A1 (Boshlang'ich)",
        renderedFile: `lesson_${lang.id}_001.mp4`,
        thumbnailFile: `thumbnail_${lang.id}_001.png`,
        scheduledAt: scheduledAtStr,
        status: 'scheduled',
        progress: 0,
        youtubeVideoId: null,
        youtubeUrl: null,
        privacyStatus: 'public',
        playlistId: plId,
        daySlot: `${day}/${month}/${year} ${timeStr}`,
        lastLog: `Avtomat navbat: ${day}/${month}/${year} ${timeStr} ga rejalashtirildi`,
        youtubeTitle: `${lang.name} 0 dan | 1-Dars: Alifbo, Asosiy Salomlashish va Jonli Muloqot`,
        youtubeDescription: `🌍 ${lang.name} 0 dan Boshlab O'rganish — 1-DARS!\nUshbu darsda ${lang.name} alifbosi, to'g'ri talaffuz va birinchi jonli so'zlashuv iboralarini o'rganamiz.\n\n#${lang.name.replace(/\s+/g, '')} #TilOrganish #Poliglot #1Dars`,
        tags: [lang.name.toLowerCase(), `${lang.name.toLowerCase()} 0 dan`, `${lang.name.toLowerCase()} 1-dars`, 'til organish', 'poliglot', 'AI asosida yaratilgan video']
      });

      slotIndex++;
      if (slotIndex >= DAILY_SLOTS.length) {
        slotIndex = 0;
        currentDay.setDate(currentDay.getDate() + 1);
      }
    });

    this.schedule = schedule;
    this.save();
    return this.schedule;
  }

  save() {
    const payload = JSON.stringify(this.schedule);
    const tmpPath = `${POLYGLOT_SCHEDULE_FILE}.tmp.${process.pid}`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        fs.writeFileSync(tmpPath, payload, 'utf8');
        fs.renameSync(tmpPath, POLYGLOT_SCHEDULE_FILE);
        return;
      } catch (e) {
        try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (ue) {}
        if ((e.code === 'EBUSY' || e.code === 'EPERM' || e.code === 'EACCES') && attempt < 2) {
          const waitUntil = Date.now() + 80 * (attempt + 1);
          while (Date.now() < waitUntil) {}
          continue;
        }
        if (attempt === 2) {
          console.error('youtube_polyglot_schedule.json ni saqlashda xatolik:', e.message);
        }
      }
    }
  }

  getSchedule(courseFilter = null) {
    if (fs.existsSync(POLYGLOT_SCHEDULE_FILE)) {
      try {
        this.schedule = JSON.parse(fs.readFileSync(POLYGLOT_SCHEDULE_FILE, 'utf8'));
      } catch (e) {}
    }
    if (!courseFilter) return this.schedule;
    return this.schedule.filter(s => s.course === courseFilter);
  }

  getLesson(lessonId) {
    return this.schedule.find(s => s.lessonId === lessonId);
  }

  updateLesson(lessonId, patch = {}) {
    const idx = this.schedule.findIndex(s => s.lessonId === lessonId);
    if (idx !== -1) {
      this.schedule[idx] = {
        ...this.schedule[idx],
        ...patch,
        updatedAt: new Date().toISOString()
      };
      this.save();
      return this.schedule[idx];
    }
    return null;
  }

  getNextScheduledLesson() {
    const now = new Date();
    const outputDir = path.join(__dirname, 'output');

    // 'scheduled' holatdagi vaqti yetgan darslar
    const dueLessons = this.schedule
      .filter(s => s.status === 'scheduled' && s.scheduledAt)
      .filter(s => new Date(s.scheduledAt) <= now)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));

    for (const l of dueLessons) {
      const videoPath = path.join(outputDir, l.renderedFile);
      if (fs.existsSync(videoPath) && fs.statSync(videoPath).size > 1024) {
        return l;
      }
    }

    return null;
  }

  getStats() {
    const total = this.schedule.length;
    const published = this.schedule.filter(s => s.status === 'published').length;
    const scheduled = this.schedule.filter(s => s.status === 'scheduled').length;
    const uploading = this.schedule.filter(s => s.status === 'uploading').length;
    const failed = this.schedule.filter(s => s.status === 'failed').length;

    return {
      total,
      published,
      scheduled,
      uploading,
      failed,
      progressPercent: total > 0 ? Math.round((published / total) * 100) : 0
    };
  }
}

module.exports = { YouTubePolyglotScheduleManager };
