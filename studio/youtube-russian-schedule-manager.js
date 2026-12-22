// main/youtube-russian-schedule-manager.js
// 200 ta Rus tili video darslarining YouTube jadvalini boshqaruvchi tizim

const fs = require('fs');
const path = require('path');
const { russianCurriculum } = require('./russian/russian-curriculum-200');

const RUSSIAN_SCHEDULE_FILE = path.join(__dirname, 'youtube_russian_schedule.json');
const RUSSIAN_PLAYLIST_FILE = path.join(__dirname, 'youtube_russian_playlist.json');

function generateRussianTags(c) {
  const num = c.lessonNumber;
  return [
    'rus tili',
    'rus tili 0 dan',
    `rus tili ${num}-dars`,
    'rus tili noldan',
    'rus tili darslari',
    'rus tili alifbosi',
    'rus tili grammatikasi',
    'til organish',
    'rus tili ozbekcha',
    'ruscha gaplashish',
    c.category ? c.category.toLowerCase() : 'rus tili padejlar',
    'AI darslar',
    'AI video',
    "sun'iy intellekt ta'lim"
  ];
}

function generateRussianDescription(c) {
  const num = c.lessonNumber;
  return `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — ${num}-DARS!\nMavzu: ${c.title}\n${c.subtitle ? c.subtitle : ''}\n\n📌 DARSDAGI MAVZULAR:\n• Rus tilida to'g'ri va ravon so'zlashish qoidalari\n• Kundalik hayotiy misollar va dialoglar\n• Amaliy mashqlar va mustahkamlash testlari\n\n#RusTili #RusTili0dan #RusTili${num}Dars #RusTiliDarslari #TilOrganish #Grammatika\n\n---------------------------------------------------\nℹ️ MUALLIFLIK HUQUQI VA SHAFFOFLIK (AI DISCLOSURE):\n🤖 Ushbu ta'limiy video va ovozlar ilg'or Sun'iy Intellekt (AI) texnologiyalari yordamida sifatli ta'lim berish maqsadida yaratilgan.\nBarcha ta'limiy materiallar original bo'lib, mualliflik huquqlariga to'liq rioya qilingan.\nAI asosida yaratilgan video / Content created with AI for educational purposes.\n---------------------------------------------------\n#AIVideo #SuniyIntellekt #AIAsosidaYaratilgan #Talim`;
}

class YouTubeRussianScheduleManager {
  constructor() {
    this.schedule = [];
    this.loadOrCreateSchedule();
  }

  getPlaylist() {
    if (fs.existsSync(RUSSIAN_PLAYLIST_FILE)) {
      try {
        return JSON.parse(fs.readFileSync(RUSSIAN_PLAYLIST_FILE, 'utf8'));
      } catch (e) {}
    }
    return {
      playlistId: 'PLNriQKlfpcm4',
      title: "Rus Tili 0 dan Boshlab O'rganish (1-200 Darslar)",
      url: 'https://www.youtube.com/playlist?list=PLNriQKlfpcm4'
    };
  }

  loadOrCreateSchedule() {
    if (fs.existsSync(RUSSIAN_SCHEDULE_FILE)) {
      try {
        this.schedule = JSON.parse(fs.readFileSync(RUSSIAN_SCHEDULE_FILE, 'utf8'));
        if (this.schedule.length < russianCurriculum.length) {
          this.syncWithCurriculum();
        }
        return;
      } catch (e) {
        console.error('youtube_russian_schedule.json ni o\'qishda xatolik:', e.message);
      }
    }

    // Foydalanuvchi talabi: 21.10.2026 dan boshlanadi, har kuni 2 ta video: 09:00 va 15:30 da
    this.generatePreset({
      startDate: '2026-10-21',
      times: ['09:00', '15:30']
    });
  }

  syncWithCurriculum() {
    const existingMap = new Map(this.schedule.map(s => [s.lessonId, s]));
    const updated = [];

    russianCurriculum.forEach(c => {
      if (existingMap.has(c.id)) {
        updated.push(existingMap.get(c.id));
      } else {
        updated.push({
          course: 'russian',
          lessonId: c.id,
          lessonNumber: c.lessonNumber,
          title: c.title,
          subtitle: c.subtitle,
          level: c.level,
          category: c.category,
          renderedFile: c.renderedFile,
          thumbnailFile: c.thumbnailFile,
          scheduledAt: null,
          status: 'pending',
          youtubeVideoId: null,
          youtubeUrl: null,
          privacyStatus: 'public',
          lastLog: 'Rejaga kiritilmagan',
          youtubeTitle: c.youtubeTitle || `Rus Tili 0 dan | ${c.lessonNumber}-Dars: ${c.title}`,
          youtubeDescription: c.youtubeDescription || generateRussianDescription(c),
          tags: (c.youtubeTags && c.youtubeTags.length > 0) ? c.youtubeTags : generateRussianTags(c)
        });
      }
    });

    this.schedule = updated;
    this.save();
  }

  // Aqlli Preset generator (kuniga 2 ta dars: 09:00 va 15:30)
  generatePreset({ startDate = '2026-10-21', times = ['09:00', '15:30'] }) {
    const result = [];
    const [year, month, day] = startDate.split('-').map(Number);
    let currentDate = new Date(year, month - 1, day);
    let timeIndex = 0;

    for (let i = 0; i < russianCurriculum.length; i++) {
      const c = russianCurriculum[i];
      const timeStr = times[timeIndex];
      const [hour, min] = timeStr.split(':').map(Number);

      const scheduledDate = new Date(currentDate);
      scheduledDate.setHours(hour, min, 0, 0);

      const pad = (n) => String(n).padStart(2, '0');
      const isoLocal = `${scheduledDate.getFullYear()}-${pad(scheduledDate.getMonth() + 1)}-${pad(scheduledDate.getDate())}T${pad(scheduledDate.getHours())}:${pad(scheduledDate.getMinutes())}`;

      const existing = this.schedule.find(s => s.lessonId === c.id);
      const isReallyPublished = existing?.status === 'published' && existing?.youtubeVideoId;

      result.push({
        course: 'russian',
        lessonId: c.id,
        lessonNumber: c.lessonNumber,
        title: c.title,
        subtitle: c.subtitle,
        level: c.level,
        category: c.category,
        renderedFile: c.renderedFile,
        thumbnailFile: c.thumbnailFile,
        scheduledAt: isoLocal,
        status: isReallyPublished ? 'published' : 'scheduled',
        youtubeVideoId: isReallyPublished ? existing.youtubeVideoId : null,
        youtubeUrl: isReallyPublished ? existing.youtubeUrl : null,
        privacyStatus: 'public',
        lastLog: isReallyPublished ? existing.lastLog : `Rejalashtirildi: ${isoLocal.replace('T', ' ')}`,
        youtubeTitle: c.youtubeTitle || `Rus Tili 0 dan | ${c.lessonNumber}-Dars: ${c.title}`,
        youtubeDescription: c.youtubeDescription || generateRussianDescription(c),
        tags: (c.youtubeTags && c.youtubeTags.length > 0) ? c.youtubeTags : generateRussianTags(c)
      });

      timeIndex++;
      if (timeIndex >= times.length) {
        timeIndex = 0;
        currentDate.setDate(currentDate.getDate() + 1);
      }
    }

    this.schedule = result;
    this.save();
    return this.schedule;
  }

  updateLesson(lessonId, updateFields) {
    const item = this.schedule.find(s => s.lessonId === lessonId);
    if (!item) throw new Error(`Rus jadvalida dars topilmadi: ${lessonId}`);

    Object.assign(item, updateFields);
    this.save();
    return item;
  }

  getNextScheduledLesson() {
    const now = new Date();
    return this.schedule
      .filter(s => s.status === 'scheduled' && s.scheduledAt)
      .filter(s => new Date(s.scheduledAt) <= now)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0] || null;
  }

  getUpcomingLesson() {
    const now = new Date();
    return this.schedule
      .filter(s => s.status === 'scheduled' && s.scheduledAt && new Date(s.scheduledAt) > now)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0] || null;
  }

  getSchedule() {
    return this.schedule;
  }

  getStats() {
    const total = this.schedule.length;
    const published = this.schedule.filter(s => s.status === 'published').length;
    const scheduled = this.schedule.filter(s => s.status === 'scheduled').length;
    const pending = this.schedule.filter(s => s.status === 'pending').length;
    const failed = this.schedule.filter(s => s.status === 'failed').length;

    return {
      course: 'russian',
      total,
      published,
      scheduled,
      pending,
      failed,
      nextScheduled: this.getNextScheduledLesson() || this.getUpcomingLesson()
    };
  }

  save() {
    try {
      fs.writeFileSync(RUSSIAN_SCHEDULE_FILE, JSON.stringify(this.schedule, null, 2), 'utf8');
    } catch (e) {
      console.error('youtube_russian_schedule.json ni saqlashda xatolik:', e.message);
    }
  }
}

module.exports = { YouTubeRussianScheduleManager };
