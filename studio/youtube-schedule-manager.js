// youtube-schedule-manager.js
// 100 ta video darsning YouTube kanaliga rejalashtirilgan vaqtda yuklanish jadvalini boshqaruvchi tizim
const fs = require('fs');
const path = require('path');
const { lessons } = require('./lessons-data');

const SCHEDULE_FILE = path.join(__dirname, 'youtube_schedule.json');

class YouTubeScheduleManager {
  constructor() {
    this.schedule = [];
    this.loadOrCreateSchedule();
  }

  // 1. Jadvalni yuklash yoki 100 ta dars asosida boshlang'ich jadval yaratish
  loadOrCreateSchedule() {
    if (fs.existsSync(SCHEDULE_FILE)) {
      try {
        this.schedule = JSON.parse(fs.readFileSync(SCHEDULE_FILE, 'utf8'));
        // Darslar sonini tekshirib yangilash
        if (this.schedule.length < lessons.length) {
          this.syncWithLessons();
        }
        return;
      } catch (e) {
        console.error('youtube_schedule.json ni o\'qishda xatolik:', e.message);
      }
    }

    // Yangi boshlang'ich jadval: Boshlanish sanasi 16.10.2026, soat 06:00 va 13:00 (Foydalanuvchi talabi)
    this.generatePreset({
      startDate: '2026-10-16',
      times: ['06:00', '13:00']
    });
  }

  // Darslar ro'yxati bilan sinxronlashtirish
  syncWithLessons() {
    const existingIds = new Set(this.schedule.map(s => s.lessonId));
    lessons.forEach(l => {
      if (!existingIds.has(l.id)) {
        this.schedule.push({
          lessonId: l.id,
          lessonNumber: l.lessonNumber,
          title: l.title,
          renderedFile: l.renderedFile,
          thumbnailFile: l.thumbnailFile,
          scheduledAt: null,
          status: 'pending', // pending, scheduled, uploading, published, failed
          youtubeVideoId: null,
          youtubeUrl: null,
          privacyStatus: 'public',
          lastLog: 'Rejaga kiritilmagan'
        });
      }
    });
    this.save();
  }

  // 2. Aqlli Jadval Generator (Preset: Masalan, kuniga 2 ta dars — 06:00 va 13:00)
  generatePreset({ startDate = '2026-10-16', times = ['06:00', '13:00'] }) {
    const result = [];
    let [year, month, day] = startDate.split('-').map(Number);
    let currentDate = new Date(year, month - 1, day);
    let timeIndex = 0;

    for (let i = 0; i < lessons.length; i++) {
      const l = lessons[i];
      const timeStr = times[timeIndex];
      const [hour, min] = timeStr.split(':').map(Number);

      const scheduledDate = new Date(currentDate);
      scheduledDate.setHours(hour, min, 0, 0);

      // Format ISO with local offset or readable string
      const pad = (n) => String(n).padStart(2, '0');
      const isoLocal = `${scheduledDate.getFullYear()}-${pad(scheduledDate.getMonth() + 1)}-${pad(scheduledDate.getDate())}T${pad(scheduledDate.getHours())}:${pad(scheduledDate.getMinutes())}`;

      // Oldingi statusni saqlab qolish
      const existing = this.schedule.find(s => s.lessonId === l.id);
      const isReallyPublished = existing?.status === 'published' && existing?.youtubeVideoId && !existing.youtubeVideoId.startsWith('mock_');

      result.push({
        lessonId: l.id,
        lessonNumber: l.lessonNumber,
        title: l.title,
        subtitle: l.subtitle,
        level: l.level,
        renderedFile: l.renderedFile,
        thumbnailFile: l.thumbnailFile,
        scheduledAt: isoLocal,
        status: isReallyPublished ? 'published' : 'scheduled',
        youtubeVideoId: isReallyPublished ? existing.youtubeVideoId : null,
        youtubeUrl: isReallyPublished ? existing.youtubeUrl : null,
        privacyStatus: 'public',
        lastLog: isReallyPublished ? existing.lastLog : 'Rejalashtirildi'
      });

      timeIndex++;
      if (timeIndex >= times.length) {
        timeIndex = 0;
        // Keyingi kunga o'tish
        currentDate.setDate(currentDate.getDate() + 1);
      }
    }

    this.schedule = result;
    this.save();
    return this.schedule;
  }

  // 3. Alohida bitta darsning rejasini tahrirlash
  updateLesson(lessonId, updateFields) {
    const item = this.schedule.find(s => s.lessonId === lessonId);
    if (!item) throw new Error(`Jadvalda dars topilmadi: ${lessonId}`);

    Object.assign(item, updateFields);
    this.save();
    return item;
  }

  // 4. Navbatdagi yuklanishi kerak bo'lgan darsni aniqlash
  getNextScheduledLesson() {
    const now = new Date();
    // Rejalashtirilgan, vaqti yetgan va hali yuklanmagan darslar
    return this.schedule
      .filter(s => s.status === 'scheduled' && s.scheduledAt)
      .filter(s => new Date(s.scheduledAt) <= now)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0] || null;
  }

  // 5. Umumiy statistika
  getStats() {
    return {
      total: this.schedule.length,
      scheduled: this.schedule.filter(s => s.status === 'scheduled').length,
      published: this.schedule.filter(s => s.status === 'published').length,
      uploading: this.schedule.filter(s => s.status === 'uploading').length,
      failed: this.schedule.filter(s => s.status === 'failed').length,
      pending: this.schedule.filter(s => s.status === 'pending').length
    };
  }

  // 6. Jadvalni faylga saqlash
  save() {
    fs.writeFileSync(SCHEDULE_FILE, JSON.stringify(this.schedule, null, 2), 'utf8');
  }

  getSchedule() {
    return this.schedule;
  }

  setSchedule(newSchedule) {
    this.schedule = newSchedule;
    this.save();
    return this.schedule;
  }
}

module.exports = { YouTubeScheduleManager };
