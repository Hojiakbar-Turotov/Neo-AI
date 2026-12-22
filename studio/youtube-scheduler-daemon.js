// youtube-scheduler-daemon.js
// Belgilangan vaqti yetganda videolarni avtomatik YouTube kanalga yuklovchi fon xizmati (Daemon)
// Yangilangan: Adolatli ko'p tilli rotatsiya (Turk, Rus, Ingliz, Arab, Nemis, Poliglot)
// Google Drive zaxirasi bilan integratsiya va fayl yetishmovchiligida bloklanib qolmaslik (No-Deadlock)

const fs = require('fs');
const path = require('path');
const { google } = require('./node_modules/googleapis');
const { YouTubeScheduleManager } = require('./youtube-schedule-manager');
const { YouTubeUploader } = require('./youtube-uploader');
const { postLessonToTelegramChannel } = require('./telegram_bot');
const {
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo
} = require('./gdrive_backup');

const PENDING_VERIFICATIONS_PATH = path.join(__dirname, 'output', 'pending_upload_verifications.json');
const YT_DELETE_STATE_PATH = path.join(__dirname, 'output', 'youtube_delete_state.json');
const SHORTS_STATE_PATH = path.join(__dirname, 'youtube_shorts_state.json');
const MAX_DAILY_SHORTS = 3; // YouTube anti-spam xavfsiz kundalik Shorts limiti
const MIN_SHORT_SPACING_MS = 3 * 60 * 60 * 1000; // Ikki Short orasida kamida 3 soat

function parseIsoDurationSecDaemon(iso) {
  if (!iso || iso === 'P0D') return 0;
  const m = String(iso).match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

class YouTubeSchedulerDaemon {
  constructor(broadcastLog = console.log, scheduleManager = null, uploader = null, russianScheduleManager = null, polyglotScheduleManager = null, gdriveBackup = null) {
    this.scheduleManager = scheduleManager || new YouTubeScheduleManager();
    this.russianScheduleManager = russianScheduleManager;
    this.polyglotScheduleManager = polyglotScheduleManager;
    this.uploader = uploader || new YouTubeUploader();
    this.gdriveBackup = gdriveBackup;
    this.broadcastLog = broadcastLog;
    this.timerId = null;
    this.isRunning = false;
    this.isProcessing = false;
    
    // Foydalanuvchi talabi: Kuniga 6-7 ta video (Toq kunlari 2 Rus + 1 Ingliz + 1 Xitoy + 2-3 Boshqa; Juft kunlari 1 Rus + 2 Ingliz + 1 Xitoy + 2-3 Boshqa)
    this.dailyUploadLimit = 7;
    this.dailyStreamLimits = {
      turkish: 2,
      russian: 2,
      polyglot: 5
    };
    this.dailyUploadsByStream = { turkish: 0, russian: 0, polyglot: 0 };
    this.lastUploadedCourse = null;
    this.minUploadSpacingMs = 20 * 60 * 1000; // 20 daqiqa xavfsiz oraliq
    this.quotaBackoffUntilMs = 0;
    this.lastUploadTime = 0;
    this.dailyUploadsCount = 0;
    this.currentUploadDate = new Date().toISOString().slice(0, 10);
    this.onProgressDetail = null;
    this.lastDriveLockSyncAt = 0;
    this.lastDuplicateCleanupAt = 0;
    this.lastPostUploadVerifyAt = 0;
    this.lastMetadataRepairAt = 0;
    this.lastScheduledShortCheckAt = 0;
    this._isCheckingVerifications = false;
    this._isProcessingShort = false;
  }

  loadShortsState() {
    try {
      if (fs.existsSync(SHORTS_STATE_PATH)) {
        const d = JSON.parse(fs.readFileSync(SHORTS_STATE_PATH, 'utf8'));
        return {
          dailyLimit: MAX_DAILY_SHORTS,
          minSpacingMs: MIN_SHORT_SPACING_MS,
          lastUploadedAtMs: Number(d.lastUploadedAtMs || 0),
          publishedByLesson: d.publishedByLesson || {},
          history: Array.isArray(d.history) ? d.history : []
        };
      }
    } catch (e) {}
    return {
      dailyLimit: MAX_DAILY_SHORTS,
      minSpacingMs: MIN_SHORT_SPACING_MS,
      lastUploadedAtMs: 0,
      publishedByLesson: {},
      history: []
    };
  }

  saveShortsState(st) {
    try {
      fs.writeFileSync(SHORTS_STATE_PATH, JSON.stringify(st, null, 2), 'utf8');
    } catch (e) {}
  }

  getShortsStatus() {
    const st = this.loadShortsState();
    const today = new Date().toISOString().slice(0, 10);
    const uploadedToday = (st.history || []).filter(h => String(h.uploadedAt || '').slice(0, 10) === today).length;
    const nextSlotMs = st.lastUploadedAtMs > 0 ? Math.max(Date.now(), st.lastUploadedAtMs + MIN_SHORT_SPACING_MS) : Date.now();
    return {
      dailyLimit: MAX_DAILY_SHORTS,
      minSpacingHours: 3,
      uploadedToday,
      canUploadNow: uploadedToday < MAX_DAILY_SHORTS && (Date.now() - (st.lastUploadedAtMs || 0)) >= MIN_SHORT_SPACING_MS,
      nextSlotAt: new Date(nextSlotMs).toISOString(),
      totalPublishedShorts: Object.keys(st.publishedByLesson || {}).length,
      recentShorts: (st.history || []).slice(-10).reverse()
    };
  }

  start(intervalMs = 30000) {
    if (this.isRunning) return;
    this.isRunning = true;
    this.broadcastLog('⏰ YouTube Jadval Nazoratchisi (Scheduler Daemon) ishga tushdi!');
    this.broadcastLog(`⏱️ Har ${intervalMs / 1000} soniyada barcha tillar bo\'yicha navbat tekshiriladi.`);

    // Birinchi tekshiruv
    this.checkAndProcess();

    this.timerId = setInterval(() => {
      this.checkAndProcess();
    }, intervalMs);
  }

  stop() {
    if (!this.isRunning) return;
    clearInterval(this.timerId);
    this.timerId = null;
    this.isRunning = false;
    this.broadcastLog('⏹️ YouTube Jadval Nazoratchisi to\'xtatildi.');
  }

  async checkAndProcess() {
    if (this.isProcessing) return;

    await this.syncScheduleFromDriveUploadLocks(false);

    // Har 2 daqiqada 10 daqiqa oldin yuklangan videolarning processed + duration > 0 holatini tekshirish
    await this.checkPendingUploadVerifications();

    // Har 15 daqiqada xavfsiz anti-ban Shorts navbatini tekshirish (kuniga max 3 ta, oraliq >= 3 soat)
    const nowShortMs = Date.now();
    if (nowShortMs - (this.lastScheduledShortCheckAt || 0) >= 15 * 60 * 1000 && (!this.quotaBackoffUntilMs || nowShortMs >= this.quotaBackoffUntilMs)) {
      this.lastScheduledShortCheckAt = nowShortMs;
      this.checkAndUploadScheduledShort().catch(() => {});
    }

    // Har 30 daqiqada YouTube takroriy/eski video o'chirish va metadata ta'mirlash navbatini tekshirish
    const nowMs = Date.now();
    if (nowMs - (this.lastDuplicateCleanupAt || 0) >= 30 * 60 * 1000 && (!this.quotaBackoffUntilMs || nowMs >= this.quotaBackoffUntilMs)) {
      this.lastDuplicateCleanupAt = nowMs;
      try {
        const { QUEUE_PATH, runDuplicateCleanup } = require('./scripts/delete_duplicate_and_broken_youtube_videos');
        if (fs.existsSync(QUEUE_PATH)) {
          const qDoc = JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
          if (qDoc && Number(qDoc.remainingCount || 0) > 0) {
            await runDuplicateCleanup({
              maxDeletesPerRun: 65,
              uploader: this.uploader,
              gdriveBackup: this.gdriveBackup,
              polyglotScheduleManager: this.polyglotScheduleManager,
              onLog: this.broadcastLog
            });
          }
        }
      } catch (cleanupErr) {}
      try {
        const { STATE_PATH: NON_EDU_STATE, QUEUE_PATH: NON_EDU_QUEUE, runNonEduCleanupStep } = require('./scripts/delete_non_educational_youtube_videos');
        let needNonEdu = false;
        if (fs.existsSync(NON_EDU_QUEUE)) {
          const st = fs.existsSync(NON_EDU_STATE) ? JSON.parse(fs.readFileSync(NON_EDU_STATE, 'utf8')) : {};
          if (!st.completedAll) needNonEdu = true;
        }
        if (needNonEdu) {
          await runNonEduCleanupStep({ maxDeletes: 40, onLog: this.broadcastLog });
        }
      } catch (nonEduErr) {}
      try {
        const metaStatePath = path.join(__dirname, 'output', 'metadata_repair_state.json');
        let needMeta = false;
        if (fs.existsSync(metaStatePath)) {
          const ms = JSON.parse(fs.readFileSync(metaStatePath, 'utf8'));
          if (!ms.seoUpdatedAt || Number(ms.remainingMismatches || 0) > 0) needMeta = true;
        }
        if (needMeta) {
          const { runRepair } = require('./scripts/fix_channel_seo_and_metadata');
          await runRepair({ maxRepairsPerRun: 35 });
        }
      } catch (metaErr) {}
    }

    // Kunlik 60% limit tekshiruvi
    const todayStr = new Date().toISOString().slice(0, 10);
    if (todayStr !== this.currentUploadDate) {
      this.currentUploadDate = todayStr;
      this.dailyUploadsCount = 0;
      this.dailyUploadsByStream = { turkish: 0, russian: 0, polyglot: 0 };
    }

    if (this.dailyUploadsCount >= this.dailyUploadLimit) {
      return;
    }
    if (this.quotaBackoffUntilMs && Date.now() < this.quotaBackoffUntilMs) {
      return;
    }

    const elapsedSinceLast = Date.now() - this.lastUploadTime;
    if (this.lastUploadTime > 0 && elapsedSinceLast < this.minUploadSpacingMs) {
      return;
    }

    const now = new Date();
    const baseOutputDir = path.join(__dirname, 'output');
    const phoneBackupDir = path.join(__dirname, 'phone_backup');

    // Barcha menejerlardan vaqti yetgan nomzod darslarni to'plash
    const candidates = [];

    if (this.scheduleManager && this.scheduleManager.schedule) {
      const tList = this.scheduleManager.schedule.filter(s => s.status === 'scheduled' && s.scheduledAt && new Date(s.scheduledAt) <= now);
      tList.forEach(item => candidates.push({ item, manager: this.scheduleManager, type: 'turkish' }));
    }
    if (this.russianScheduleManager && this.russianScheduleManager.schedule) {
      const rList = this.russianScheduleManager.schedule.filter(s => s.status === 'scheduled' && s.scheduledAt && new Date(s.scheduledAt) <= now);
      rList.forEach(item => candidates.push({ item, manager: this.russianScheduleManager, type: 'russian' }));
    }
    if (this.polyglotScheduleManager && this.polyglotScheduleManager.schedule) {
      const pList = this.polyglotScheduleManager.schedule.filter(s => s.status === 'scheduled' && s.scheduledAt && new Date(s.scheduledAt) <= now);
      pList.forEach(item => candidates.push({ item, manager: this.polyglotScheduleManager, type: 'polyglot' }));
    }

    if (candidates.length === 0) {
      return;
    }

    // Adolatli saralash: kunlik stream limiti oshmagan tillarga va avval chiqmagan tilga ustuvorlik berish
    candidates.sort((a, b) => {
      const aUnder = (this.dailyUploadsByStream[a.type] || 0) < (this.dailyStreamLimits[a.type] || 6);
      const bUnder = (this.dailyUploadsByStream[b.type] || 0) < (this.dailyStreamLimits[b.type] || 6);
      if (aUnder !== bUnder) return aUnder ? -1 : 1;

      const aSameLast = (a.item.course || a.type) === this.lastUploadedCourse ? 1 : 0;
      const bSameLast = (b.item.course || b.type) === this.lastUploadedCourse ? 1 : 0;
      if (aSameLast !== bSameLast) return aSameLast - bSameLast;

      return new Date(a.item.scheduledAt) - new Date(b.item.scheduledAt);
    });

    // Har bir til uchun eng kichik hali chiqmagan dars raqamini aniqlash (sakrab ketmaslik kafolati)
    const minUnpublishedByCourse = {};
    const trackMin = (arr, defCourse) => {
      for (const s of (arr || [])) {
        if (!s || s.status === 'published' || (s.youtubeVideoId && !String(s.youtubeVideoId).startsWith('mock_'))) continue;
        const cKey = s.course || defCourse;
        const n = Number(s.lessonNumber || s.round || 0);
        if (cKey && n > 0 && (!minUnpublishedByCourse[cKey] || n < minUnpublishedByCourse[cKey])) {
          minUnpublishedByCourse[cKey] = n;
        }
      }
    };
    if (this.scheduleManager?.schedule) trackMin(this.scheduleManager.schedule, 'turkish');
    if (this.russianScheduleManager?.schedule) trackMin(this.russianScheduleManager.schedule, 'russian');
    if (this.polyglotScheduleManager?.schedule) trackMin(this.polyglotScheduleManager.schedule, null);

    // Fayli mavjud bo'lgan birinchi nomzodni topish (Output -> Phone Backup -> Google Drive 5TB)
    // Kamida 2MB bo'lmagan (buzilgan ~470KB stub) va eski (pre-Studio-Pro) videolar yuklashga kiritilmaydi!
    const MIN_VALID_MP4 = 2 * 1024 * 1024;
    let selected = null;
    const driveIndex = (this.gdriveBackup && this.gdriveBackup.state && this.gdriveBackup.state.backedUpFiles) || {};

    for (const c of candidates) {
      const cCourse = c.item.course || c.type;
      const cNum = Number(c.item.lessonNumber || c.item.round || 0);
      if (cCourse && cNum > 0 && minUnpublishedByCourse[cCourse] && cNum > minUnpublishedByCourse[cCourse]) {
        continue;
      }
      const fName = c.item.renderedFile || '';
      if (!fName) continue;
      const vPath = path.join(baseOutputDir, fName);
      if (fs.existsSync(vPath) && fs.statSync(vPath).size >= MIN_VALID_MP4 &&
          (c.type !== 'polyglot' || !isLegacyPreStudioProPolyglotVideo(fName, fs.statSync(vPath).mtimeMs)) &&
          (c.type !== 'russian' || !isLegacyPreStudioProRussianVideo(fName, fs.statSync(vPath).mtimeMs))) {
        selected = c;
        break;
      }

      const pbPath = path.join(phoneBackupDir, fName);
      if (fs.existsSync(pbPath) && fs.statSync(pbPath).size >= MIN_VALID_MP4 &&
          (c.type !== 'polyglot' || !isLegacyPreStudioProPolyglotVideo(fName, fs.statSync(pbPath).mtimeMs)) &&
          (c.type !== 'russian' || !isLegacyPreStudioProRussianVideo(fName, fs.statSync(pbPath).mtimeMs))) {
        selected = c;
        break;
      }

      // Google Drive 5TB indeksida yoki to'g'ridan-to'g'ri Klaster papkalarida mavjud bo'lsa tiklash (Karantin va eski static/pre-Studio-Pro MP4 larni chetlab o'tish)
      const pad3 = String(c.item.lessonNumber || 1).padStart(3, '0');
      const altDriveName = `polyglot-${c.item.course || c.type}-lesson-${pad3}.mp4`;
      const rawIdxEntry = driveIndex[fName] || driveIndex[altDriveName] || null;
      const remoteKey = driveIndex[fName] ? fName : (driveIndex[altDriveName] ? altDriveName : fName);
      const entryTs = rawIdxEntry && (rawIdxEntry.uploadedAt || rawIdxEntry.modifiedTime);
      const isQuarantinedIdx = rawIdxEntry && (
        isStalePreQuarantinePolyglotVideo(remoteKey, entryTs) ||
        isLegacyPreStudioProPolyglotVideo(remoteKey, entryTs) ||
        isLegacyPreStudioProRussianVideo(remoteKey, entryTs) ||
        (rawIdxEntry.courseFolder && String(rawIdxEntry.courseFolder).includes('Karantin'))
      );
      if (isQuarantinedIdx) {
        if (c.type === 'polyglot' && !driveIndex[fName] && !driveIndex[altDriveName]) continue;
        // Agar lokal Drive indeksida eski (pre-Studio-Pro) fayl turgan bo'lsa, faqat Drive'dan yangiroq Studio Pro fayl borligini tekshirishdan oldin uni indeksdan tozalaymiz
        if (this.gdriveBackup?.state?.backedUpFiles?.[remoteKey]) {
          delete this.gdriveBackup.state.backedUpFiles[remoteKey];
        }
      }
      const idxEntry = isQuarantinedIdx ? null : rawIdxEntry;
      const knownTooSmall = idxEntry && idxEntry.size > 0 && idxEntry.size < MIN_VALID_MP4;
      if (this.gdriveBackup && this.gdriveBackup.drive && !knownTooSmall) {
        try {
          this.broadcastLog(`☁️ [Google Drive 5TB] ${remoteKey} zaxiradan YouTube yuklashi uchun tekshirilmoqda/tiklanmoqda...`);
          await this.gdriveBackup.restoreFile(remoteKey, vPath, c.item.course || c.type);
          if (fs.existsSync(vPath) && fs.statSync(vPath).size >= MIN_VALID_MP4) {
            selected = c;
            break;
          } else if (fs.existsSync(vPath)) {
            this.broadcastLog(`⚠️ [Sifat Himoyasi] ${remoteKey} hajmi 2MB dan kichik (<16s stub), YouTube'ga yuklanmadi.`);
            try { fs.unlinkSync(vPath); } catch (ue) {}
          }
        } catch (e) {
          // Navbat to'xtamaydi, keyingisiga o'tadi
        }
      }
    }

    if (!selected) {
      return;
    }

    const nextLesson = selected.item;
    const currentManager = selected.manager;
    const lId = nextLesson.lessonId;
    const lNum = nextLesson.lessonNumber;
    const courseTitle = nextLesson.courseName || nextLesson.course || '';

    // Telefon va Master o'rtasida duplikat yuklashga qarshi umumiy qulflash (Drive Lock + Live YouTube Channel check)
    const claimCheck = await this.claimOrCheckUploadLock(lId, nextLesson.course || selected.type, lNum);
    if (!claimCheck.allowed) {
      if (claimCheck.publishedVideoId) {
        currentManager.updateLesson(lId, {
          status: 'published',
          progress: 100,
          youtubeVideoId: claimCheck.publishedVideoId,
          youtubeUrl: `https://youtu.be/${claimCheck.publishedVideoId}`,
          lastLog: `Duplikat oldi olindi (${claimCheck.reason}): https://youtu.be/${claimCheck.publishedVideoId}`
        });
      }
      this.broadcastLog(`🛡️ [Duplikat Himoyasi] ${courseTitle} ${lNum}-dars (${lId}) o'tkazib yuborildi: ${claimCheck.reason}`);
      return;
    }

    if (this.uploader && this.uploader.findExistingChannelVideo) {
      const existingYt = await this.uploader.findExistingChannelVideo(nextLesson);
      if (existingYt && existingYt.videoId) {
        currentManager.updateLesson(lId, {
          status: 'published',
          progress: 100,
          youtubeVideoId: existingYt.videoId,
          youtubeUrl: `https://youtu.be/${existingYt.videoId}`,
          lastLog: `YouTube'da allaqachon mavjud: https://youtu.be/${existingYt.videoId}`
        });
        await this.markDriveUploadPublished(lId, existingYt.videoId, 'existing_yt', nextLesson);
        await this.releaseDriveUploadLock(lId, claimCheck.lockFileId);
        this.broadcastLog(`🛡️ [Duplikat Himoyasi] ${courseTitle} ${lNum}-dars kanalda allaqachon mavjud (${existingYt.videoId})!`);
        return;
      }
    }

    this.isProcessing = true;
    this.broadcastLog(`\n🔔 [YouTube Jadval] Vaqti yetdi! ${courseTitle} ${lNum}-Darsni yuklash boshlanmoqda...`);
    this.broadcastLog(`📅 Rejalashtirilgan vaqt: ${new Date(nextLesson.scheduledAt).toLocaleString('uz-UZ')}`);
    this.broadcastLog(`📺 Dars nomi: "${nextLesson.title}"`);

    // Statusni yangilash
    currentManager.updateLesson(lId, {
      status: 'uploading',
      lastLog: `Yuklanmoqda... (${new Date().toLocaleTimeString()})`
    });

    try {
      const result = await this.uploader.uploadLessonVideo({
        lessonId: lId,
        scheduledAt: nextLesson.scheduledAt,
        privacyStatus: nextLesson.privacyStatus || 'public',
        onProgress: (msg) => this.broadcastLog(`   [Yuklash] ${msg}`),
        onProgressDetail: (prog) => {
          currentManager.updateLesson(lId, {
            status: 'uploading',
            progress: prog.percent,
            speedMB: prog.speedMB,
            etaFormatted: prog.etaFormatted,
            lastLog: `Yuklanmoqda: ${prog.percent}% • Tezlik: ${prog.speedMB} MB/s • Qolgan: ${prog.etaFormatted}`
          });
          if (this.onProgressDetail) this.onProgressDetail(prog);
        }
      });

      currentManager.updateLesson(lId, {
        status: 'published',
        progress: 100,
        youtubeVideoId: result.videoId,
        youtubeUrl: result.videoUrl,
        lastLog: `Muvaffaqiyatli yuklandi: ${result.videoUrl}`
      });

      await this.markDriveUploadPublished(lId, result.videoId, 'master', nextLesson);
      await this.finalizePublishedBackup(nextLesson, result);
      this.enqueueUploadVerification({
        lessonId: lId,
        course: nextLesson.course || selected.type,
        lessonNumber: lNum,
        videoId: result.videoId,
        renderedFile: nextLesson.renderedFile,
        uploadedBy: 'master'
      });
      this.tryUploadCompanionShortAsync(nextLesson, result.videoId).catch(() => {});

      try {
        await postLessonToTelegramChannel({
          lesson: nextLesson,
          videoId: result.videoId,
          thumbPath: result.thumbPath || null,
          gdriveBackup: this.gdriveBackup,
          broadcastLog: this.broadcastLog
        });
      } catch (tgErr) {
        this.broadcastLog(`⚠️ [Telegram Avto-Post] Xatolik (YouTube yuklash saqlandi): ${tgErr.message}`);
      }

      this.dailyUploadsCount++;
      this.dailyUploadsByStream[selected.type] = (this.dailyUploadsByStream[selected.type] || 0) + 1;
      this.lastUploadedCourse = nextLesson.course || selected.type;
      this.lastUploadTime = Date.now();
      this.broadcastLog(`🎉 [YouTube Jadval] ${courseTitle} ${lNum}-Dars muvaffaqiyatli yuklandi! (Bugun 60% limitdan: ${this.dailyUploadsCount}/${this.dailyUploadLimit}). Manzil: ${result.videoUrl}`);
    } catch (err) {
      await this.releaseDriveUploadLock(lId, claimCheck.lockFileId);
      currentManager.updateLesson(lId, {
        status: 'failed',
        progress: 0,
        lastLog: `Xatolik: ${err.message}`
      });
      this.broadcastLog(`❌ [YouTube Jadval] ${courseTitle} ${lNum}-Darsda xatolik: ${err.message}`);
    } finally {
      await this.releaseDriveUploadLock(lId, claimCheck.lockFileId);
      this.isProcessing = false;
    }
  }

  // Alohida bitta darsni zudlik bilan yuklash (Atomik qulf va jonli kanal dublikat himoyasi bilan!)
  async uploadImmediately(lessonId) {
    let item = this.scheduleManager ? this.scheduleManager.schedule.find(s => s.lessonId === lessonId) : null;
    let currentManager = this.scheduleManager;

    if (!item && this.russianScheduleManager) {
      item = this.russianScheduleManager.schedule.find(s => s.lessonId === lessonId);
      if (item) currentManager = this.russianScheduleManager;
    }

    if (!item && this.polyglotScheduleManager) {
      item = this.polyglotScheduleManager.schedule.find(s => s.lessonId === lessonId);
      if (item) currentManager = this.polyglotScheduleManager;
    }

    if (!item) throw new Error(`Dars topilmadi: ${lessonId}`);

    const courseTitle = item.courseName || item.course || '';
    const claimCheck = await this.claimOrCheckUploadLock(lessonId, item.course || '', item.lessonNumber || 0);
    if (!claimCheck.allowed) {
      if (claimCheck.publishedVideoId) {
        currentManager.updateLesson(lessonId, {
          status: 'published',
          progress: 100,
          youtubeVideoId: claimCheck.publishedVideoId,
          youtubeUrl: `https://youtu.be/${claimCheck.publishedVideoId}`,
          lastLog: `Duplikat oldi olindi (${claimCheck.reason}): https://youtu.be/${claimCheck.publishedVideoId}`
        });
        return { success: true, videoId: claimCheck.publishedVideoId, videoUrl: `https://youtu.be/${claimCheck.publishedVideoId}`, deduplicated: true };
      }
      throw new Error(`Yuklash bloklangan: ${claimCheck.reason}`);
    }

    if (this.uploader && this.uploader.findExistingChannelVideo) {
      const existingYt = await this.uploader.findExistingChannelVideo(item);
      if (existingYt && existingYt.videoId) {
        currentManager.updateLesson(lessonId, {
          status: 'published',
          progress: 100,
          youtubeVideoId: existingYt.videoId,
          youtubeUrl: `https://youtu.be/${existingYt.videoId}`,
          lastLog: `YouTube'da allaqachon mavjud: https://youtu.be/${existingYt.videoId}`
        });
        await this.markDriveUploadPublished(lessonId, existingYt.videoId, 'existing_yt', item);
        await this.releaseDriveUploadLock(lessonId, claimCheck.lockFileId);
        return { success: true, videoId: existingYt.videoId, videoUrl: `https://youtu.be/${existingYt.videoId}`, deduplicated: true };
      }
    }

    this.broadcastLog(`\n⚡ Zudlik bilan yuklash buyrug'i: ${courseTitle} ${item.lessonNumber}-Dars ("${item.title}")`);

    currentManager.updateLesson(lessonId, {
      status: 'uploading',
      progress: 0,
      lastLog: 'Zudlik bilan yuklanmoqda (Tayyorlanmoqda)...'
    });

    try {
      const result = await this.uploader.uploadLessonVideo({
        lessonId,
        scheduledAt: null, // zudlik bilan
        privacyStatus: 'public',
        onProgress: (msg) => this.broadcastLog(`   [Yuklash] ${msg}`),
        onProgressDetail: (prog) => {
          currentManager.updateLesson(lessonId, {
            status: 'uploading',
            progress: prog.percent,
            speedMB: prog.speedMB,
            etaFormatted: prog.etaFormatted,
            lastLog: `Yuklanmoqda: ${prog.percent}% • Tezlik: ${prog.speedMB} MB/s • Qolgan: ${prog.etaFormatted}`
          });
          if (this.onProgressDetail) this.onProgressDetail(prog);
        }
      });

      currentManager.updateLesson(lessonId, {
        status: 'published',
        progress: 100,
        youtubeVideoId: result.videoId,
        youtubeUrl: result.videoUrl,
        lastLog: `Muvaffaqiyatli yuklandi: ${result.videoUrl}`
      });

      await this.markDriveUploadPublished(lessonId, result.videoId, 'master', item);
      await this.finalizePublishedBackup(item, result);
      this.enqueueUploadVerification({
        lessonId,
        course: item.course || '',
        lessonNumber: item.lessonNumber || 0,
        videoId: result.videoId,
        renderedFile: item.renderedFile,
        uploadedBy: 'master_immediate'
      });
      this.tryUploadCompanionShortAsync(item, result.videoId).catch(() => {});

      this.dailyUploadsCount++;
      this.lastUploadTime = Date.now();
      this.broadcastLog(`🎉 [YouTube Zudlik] ${courseTitle} ${item.lessonNumber}-Dars muvaffaqiyatli yuklandi! Manzil: ${result.videoUrl}`);
      return result;
    } catch (err) {
      await this.releaseDriveUploadLock(lessonId, claimCheck.lockFileId);
      currentManager.updateLesson(lessonId, {
        status: 'failed',
        progress: 0,
        lastLog: `Xatolik: ${err.message}`
      });
      this.broadcastLog(`❌ [YouTube Zudlik] Xatolik: ${err.message}`);
      throw err;
    } finally {
      await this.releaseDriveUploadLock(lessonId, claimCheck.lockFileId);
    }
  }

  async syncScheduleFromDriveUploadLocks(force = false) {
    try {
      const now = Date.now();
      if (!force && (now - this.lastDriveLockSyncAt < 120000)) return 0;
      if (!this.gdriveBackup || !this.gdriveBackup.drive) return 0;
      this.lastDriveLockSyncAt = now;
      const doc = await this.gdriveBackup.readClusterJson('youtube_upload_locks.json');
      if (!doc || !doc.uploads) return 0;
      const deletedVidIds = new Set();
      try {
        const dsPath = path.join(__dirname, 'output', 'youtube_delete_state.json');
        if (fs.existsSync(dsPath)) {
          const ds = JSON.parse(fs.readFileSync(dsPath, 'utf8'));
          Object.keys(ds.deletedIds || {}).forEach(id => deletedVidIds.add(id));
          Object.keys(ds.notFoundIds || {}).forEach(id => deletedVidIds.add(id));
        }
      } catch (de) {}
      let updated = 0;
      const mgrs = [this.scheduleManager, this.russianScheduleManager, this.polyglotScheduleManager].filter(Boolean);
      for (const [lessonId, info] of Object.entries(doc.uploads)) {
        if (!info || info.status !== 'published' || !info.youtubeVideoId) continue;
        if (deletedVidIds.has(info.youtubeVideoId)) continue;
        for (const mgr of mgrs) {
          const item = (mgr.schedule || []).find(s => s.lessonId === lessonId);
          if (item && (item.status !== 'published' || !item.youtubeVideoId)) {
            const lockTs = Number(info.lockedAtMs || 0) || Date.parse(info.publishedAt || info.updatedAt || 0) || 0;
            const itemTs = Date.parse(item.updatedAt || 0) || 0;
            if (item.resetByRebuild === true && lockTs > 0 && itemTs > 0 && lockTs < itemTs) {
              continue;
            }
            mgr.updateLesson(lessonId, {
              status: 'published',
              progress: 100,
              youtubeVideoId: info.youtubeVideoId,
              youtubeUrl: info.youtubeUrl || `https://youtu.be/${info.youtubeVideoId}`,
              lastLog: `Drive lock orqali sinxronlandi (${info.publishedBy || 'mobile'}): https://youtu.be/${info.youtubeVideoId}`
            });
            if (info.youtubeVideoId && !String(info.youtubeVideoId).startsWith('mock_') && lockTs >= (Date.now() - 7 * 24 * 3600 * 1000)) {
              postLessonToTelegramChannel({
                lesson: { ...item, youtubeVideoId: info.youtubeVideoId },
                videoId: info.youtubeVideoId,
                gdriveBackup: this.gdriveBackup,
                broadcastLog: this.broadcastLog
              }).catch(() => {});
            }
            updated++;
          }
        }
      }
      if (updated > 0) {
        this.broadcastLog(`🔄 [Drive Sync] Telefonda yuklangan ${updated} ta video Master jadvaliga qayd etildi.`);
      }
      return updated;
    } catch (e) {
      return 0;
    }
  }

  async claimOrCheckUploadLock(lessonId, course = '', lessonNumber = 0) {
    try {
      if (!this.gdriveBackup || !this.gdriveBackup.drive) return { allowed: true };
      const res = await this.gdriveBackup.tryClaimYouTubeUploadLock(lessonId, 'master', { course, lessonNumber });
      if (!res.allowed) {
        return {
          allowed: false,
          publishedVideoId: res.youtubeVideoId || null,
          reason: res.reason === 'already_published_in_drive_lock'
            ? 'Drive lock: allaqachon yuklangan'
            : `Drive qulfi band (${res.reason})`
        };
      }
      return { allowed: true, lockFileId: res.lockFileId || null, claimToken: res.claimToken || null };
    } catch (e) {
      return { allowed: true };
    }
  }

  async markDriveUploadPublished(lessonId, videoId, by = 'master', meta = {}) {
    try {
      if (!this.gdriveBackup || !this.gdriveBackup.drive || !lessonId || !videoId) return;
      await this.gdriveBackup.markYouTubeUploadPublished(lessonId, videoId, by, {
        course: meta.course || '',
        lessonNumber: meta.lessonNumber || 0
      });
    } catch (e) {}
  }

  async releaseDriveUploadLock(lessonId, lockFileId = null) {
    try {
      if (!this.gdriveBackup || !this.gdriveBackup.drive || !lessonId) return;
      await this.gdriveBackup.releaseYouTubeUploadLock(lessonId, lockFileId || 'master');
    } catch (e) {}
  }

  /**
   * YouTube'ga yuklangan dars metama'lumotini yangilash va 5TB Google Drive'ga zaxiralashni kafolatlash
   */
  async finalizePublishedBackup(lessonItem, result) {
    if (!lessonItem || !lessonItem.lessonId) return;
    const baseOutputDir = path.join(__dirname, 'output');
    const fName = lessonItem.renderedFile;
    try {
      const metaPath = path.join(baseOutputDir, `video_metadata_${lessonItem.lessonId}.json`);
      if (fs.existsSync(metaPath)) {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        meta.publishedToYoutube = true;
        meta.youtubeVideoId = result.videoId;
        meta.youtubeUrl = result.videoUrl;
        meta.publishedAt = new Date().toISOString();
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');
      }
    } catch (e) {}

    if (this.gdriveBackup && fName && !this.gdriveBackup.state?.backedUpFiles?.[fName]) {
      const outPath = path.join(baseOutputDir, fName);
      const pbPath = path.join(__dirname, 'phone_backup', fName);
      const sourcePath = fs.existsSync(outPath) ? outPath : (fs.existsSync(pbPath) ? pbPath : null);
      if (sourcePath) {
        try {
          if (await this.gdriveBackup.isConnected()) {
            await this.gdriveBackup.uploadFile(sourcePath, fName, { course: lessonItem.course });
          }
        } catch (e) {
          this.broadcastLog(`⚠️ [GDrive Zaxira] ${fName} bulutga zaxiralanmadi: ${e.message}`);
        }
      }
    }

    // YouTube'ga yuklanib va Drive'da zaxiralanganidan keyin diskdagi vaqtinchalik nusxani bo'shatish
    if (this.gdriveBackup && fName && this.gdriveBackup.state?.backedUpFiles?.[fName]) {
      const outPath = path.join(baseOutputDir, fName);
      if (fs.existsSync(outPath)) {
        try {
          fs.unlinkSync(outPath);
          this.broadcastLog(`🧹 [Avto-Xotira] YouTube + 5TB Drive tasdiqlandi: ${fName} PC diskidan bo'shatildi.`);
        } catch (e) {}
      }
    }
  }

  loadPendingVerifications() {
    try {
      if (fs.existsSync(PENDING_VERIFICATIONS_PATH)) {
        const parsed = JSON.parse(fs.readFileSync(PENDING_VERIFICATIONS_PATH, 'utf8'));
        return {
          items: Array.isArray(parsed.items) ? parsed.items : [],
          history: Array.isArray(parsed.history) ? parsed.history.slice(-100) : []
        };
      }
    } catch (e) {}
    return { items: [], history: [] };
  }

  savePendingVerifications(doc) {
    try {
      fs.mkdirSync(path.dirname(PENDING_VERIFICATIONS_PATH), { recursive: true });
      fs.writeFileSync(PENDING_VERIFICATIONS_PATH, JSON.stringify({
        updatedAt: new Date().toISOString(),
        items: doc.items || [],
        history: (doc.history || []).slice(-100)
      }, null, 2), 'utf8');
    } catch (e) {}
  }

  enqueueUploadVerification({ lessonId, course = '', lessonNumber = 0, videoId, renderedFile = '', uploadedBy = 'master' }) {
    if (!videoId || String(videoId).startsWith('mock_')) return false;
    const doc = this.loadPendingVerifications();
    if (doc.items.some(x => x.videoId === videoId && x.status === 'pending')) {
      return false;
    }
    const now = Date.now();
    doc.items.push({
      lessonId: lessonId || videoId,
      course,
      lessonNumber: Number(lessonNumber || 0),
      videoId,
      renderedFile,
      uploadedBy,
      uploadedAt: new Date(now).toISOString(),
      checkAfterMs: now + 10 * 60 * 1000,
      attempts: 0,
      maxRetries: 2,
      status: 'pending'
    });
    this.savePendingVerifications(doc);
    this.broadcastLog(`🛡️ [Post-Upload Watchdog] ${lessonId || videoId} (${videoId}) 10 daqiqadan keyin processed tekshiruviga qo'yildi.`);
    return true;
  }

  getWatchdogStatus() {
    const doc = this.loadPendingVerifications();
    const pending = doc.items.filter(x => x.status === 'pending');
    const history = doc.history || [];
    return {
      pendingCount: pending.length,
      pending,
      verifiedCount: history.filter(h => h.status === 'verified').length,
      requeuedCount: history.filter(h => h.status === 'requeued').length,
      failedPermanentCount: history.filter(h => h.status === 'failed_processing').length,
      recentHistory: history.slice(-15).reverse()
    };
  }

  recordDeletedBrokenVideo(entry, reason = 'watchdog_broken_p0d') {
    try {
      let ds = { deletedIds: {}, notFoundIds: {} };
      if (fs.existsSync(YT_DELETE_STATE_PATH)) {
        ds = JSON.parse(fs.readFileSync(YT_DELETE_STATE_PATH, 'utf8'));
        if (!ds.deletedIds) ds.deletedIds = {};
      }
      ds.deletedIds[entry.videoId] = {
        videoId: entry.videoId,
        lessonId: entry.lessonId,
        course: entry.course,
        lessonNumber: entry.lessonNumber,
        reason,
        at: new Date().toISOString()
      };
      ds.lastRunAt = new Date().toISOString();
      fs.writeFileSync(YT_DELETE_STATE_PATH, JSON.stringify(ds, null, 2), 'utf8');
    } catch (e) {}
  }

  findManagerAndItem(lessonId, course = '', lessonNumber = 0) {
    const candidates = [
      { mgr: this.scheduleManager, type: 'turkish' },
      { mgr: this.russianScheduleManager, type: 'russian' },
      { mgr: this.polyglotScheduleManager, type: 'polyglot' }
    ].filter(x => x.mgr && Array.isArray(x.mgr.schedule));

    for (const c of candidates) {
      const found = c.mgr.schedule.find(s =>
        (lessonId && s.lessonId === lessonId) ||
        (course && lessonNumber > 0 && s.course === course && Number(s.lessonNumber) === Number(lessonNumber))
      );
      if (found) return { manager: c.mgr, item: found };
    }
    return { manager: null, item: null };
  }

  async checkPendingUploadVerifications() {
    if (this._isCheckingVerifications) return;
    const now = Date.now();
    if (now - (this.lastPostUploadVerifyAt || 0) < 2 * 60 * 1000) return;
    if (!this.uploader || !this.uploader.isConnected()) return;
    if (this.quotaBackoffUntilMs && now < this.quotaBackoffUntilMs) return;

    const doc = this.loadPendingVerifications();
    const due = doc.items.filter(x => x.status === 'pending' && now >= Number(x.checkAfterMs || 0));
    if (due.length === 0) return;

    this._isCheckingVerifications = true;
    this.lastPostUploadVerifyAt = now;
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.uploader.oauth2Client });
      for (let i = 0; i < due.length; i += 25) {
        const batch = due.slice(i, i + 25);
        const ids = batch.map(b => b.videoId);
        let itemsMap = new Map();
        try {
          const vRes = await youtube.videos.list({
            part: ['status', 'contentDetails', 'snippet'],
            id: ids.join(',')
          });
          for (const v of (vRes.data.items || [])) {
            itemsMap.set(v.id, v);
          }
        } catch (apiErr) {
          if (/quota/i.test(String(apiErr?.message || ''))) {
            this.quotaBackoffUntilMs = Date.now() + 30 * 60 * 1000;
            this.broadcastLog(`⏸️ [Post-Upload Watchdog] Kvota limiti tufayli tekshiruv 30 daqiqaga kechiktirildi.`);
          }
          break;
        }

        for (const entry of batch) {
          const v = itemsMap.get(entry.videoId);
          const durSec = v ? parseIsoDurationSecDaemon(v.contentDetails?.duration) : 0;
          const upStatus = v?.status?.uploadStatus || 'missing';
          const uploadedAtMs = Date.parse(entry.uploadedAt || 0) || now;
          const elapsedMin = Math.round((now - uploadedAtMs) / 60000);

          if (v && upStatus === 'processed' && durSec > 0) {
            entry.status = 'verified';
            entry.verifiedAt = new Date().toISOString();
            entry.durationSec = durSec;
            doc.history.push({ ...entry });
            doc.items = doc.items.filter(x => x.videoId !== entry.videoId);
            this.broadcastLog(`✅ [Post-Upload Watchdog] ${entry.lessonId} (${entry.videoId}) processed va davomiyligi ${durSec}s — tasdiqlandi.`);
            continue;
          }

          // Agar hali 'uploaded' bosqichida bo'lsa va 20 daqiqadan kam o'tgan bo'lsa yana 10 daqiqa kutamiz
          entry.attempts = Number(entry.attempts || 0) + 1;
          if (v && upStatus === 'uploaded' && entry.attempts === 1 && elapsedMin < 20) {
            entry.checkAfterMs = now + 10 * 60 * 1000;
            this.broadcastLog(`⏳ [Post-Upload Watchdog] ${entry.lessonId} (${entry.videoId}) hali processingda (${elapsedMin} daq), +10 daq kutilmoqda.`);
            continue;
          }

          // P0D / failed / rejected / missing deb topildi -> o'chiramiz va qayta navbatga qo'yamiz
          this.broadcastLog(`🚨 [Post-Upload Watchdog] ${entry.lessonId} (${entry.videoId}) buzilgan holatda (${upStatus}, dur=${durSec}s). O'chirilmoqda va qayta yuklashga qo'yilmoqda...`);
          if (v) {
            try {
              await youtube.videos.delete({ id: entry.videoId });
            } catch (delErr) {
              const code = delErr?.code || delErr?.response?.status;
              if (code === 403 && /quota/i.test(String(delErr?.message || ''))) {
                this.quotaBackoffUntilMs = Date.now() + 30 * 60 * 1000;
                break;
              }
            }
          }
          this.recordDeletedBrokenVideo(entry, `watchdog_${upStatus}_dur${durSec}`);
          if (this.gdriveBackup && this.gdriveBackup.clearYouTubeUploadLock) {
            await this.gdriveBackup.clearYouTubeUploadLock(entry.lessonId).catch(() => {});
          }

          const { manager, item } = this.findManagerAndItem(entry.lessonId, entry.course, entry.lessonNumber);
          if (manager && item) {
            const retryCount = Number(item.retryCount || 0) + 1;
            const maxRetries = Number(entry.maxRetries || 2);
            if (retryCount <= maxRetries) {
              manager.updateLesson(item.lessonId, {
                status: 'scheduled',
                youtubeVideoId: null,
                youtubeUrl: null,
                progress: 0,
                retryCount,
                scheduledAt: new Date(Date.now() + 5 * 60 * 1000).toISOString().slice(0, 16),
                lastLog: `Watchdog (${upStatus}/P0D): qayta yuklash navbatiga qo'yildi (${retryCount}/${maxRetries})`
              });
              entry.status = 'requeued';
              this.broadcastLog(`🔄 [Post-Upload Watchdog] ${item.lessonId} qayta yuklashga qo'yildi (urinish ${retryCount}/${maxRetries}).`);
            } else {
              manager.updateLesson(item.lessonId, {
                status: 'failed_processing',
                progress: 0,
                retryCount,
                lastLog: `Watchdog: ${maxRetries} marta P0D/failed bo'ldi, qo'lda tekshiruv kerak`
              });
              entry.status = 'failed_processing';
              this.broadcastLog(`❌ [Post-Upload Watchdog] ${item.lessonId} ${maxRetries} marta muvaffaqiyatsiz bo'ldi (failed_processing).`);
            }
          } else {
            entry.status = 'requeued';
          }
          entry.resolvedAt = new Date().toISOString();
          entry.resolutionReason = `${upStatus}_dur${durSec}`;
          doc.history.push({ ...entry });
          doc.items = doc.items.filter(x => x.videoId !== entry.videoId);
        }
        this.savePendingVerifications(doc);
      }
    } finally {
      this._isCheckingVerifications = false;
    }
  }

  async tryUploadCompanionShortAsync(lessonItem, mainVideoId, pickMode = 'recent') {
    if (!lessonItem || !mainVideoId || String(mainVideoId).startsWith('mock_')) return { uploaded: false, reason: 'invalid_lesson' };
    if (!this.uploader || !this.uploader.uploadShortVideo) return { uploaded: false, reason: 'no_uploader' };
    const course = lessonItem.course || (String(lessonItem.lessonId || '').startsWith('rus-') ? 'russian' : (String(lessonItem.lessonId || '').startsWith('lesson-') ? 'turkish' : ''));
    const num = Number(lessonItem.lessonNumber || 0);
    if (!course || num < 1) return { uploaded: false, reason: 'invalid_course_num' };

    // Xavfsiz anti-ban Shorts limiti tekshiruvi (kuniga max 3 ta, oraliq >= 3 soat)
    const sState = this.loadShortsState();
    if (sState.publishedByLesson[lessonItem.lessonId]) return { uploaded: false, reason: 'already_published' };
    const today = new Date().toISOString().slice(0, 10);
    const todayCount = (sState.history || []).filter(h => String(h.uploadedAt || '').slice(0, 10) === today).length;
    if (todayCount >= MAX_DAILY_SHORTS || (Date.now() - (sState.lastUploadedAtMs || 0)) < MIN_SHORT_SPACING_MS) {
      this.broadcastLog(`   [Short Navbat] ${course} ${num}-dars Short'i xavfsiz limit sababli keyingi slotga qoldirildi (${todayCount}/${MAX_DAILY_SHORTS}).`);
      return { uploaded: false, reason: 'rate_limited' };
    }

    const pad3 = String(num).padStart(3, '0');
    const shortName = `short_${course}_${pad3}.mp4`;
    const shortPath = path.join(__dirname, 'output', shortName);
    if (!fs.existsSync(shortPath) && this.gdriveBackup && this.gdriveBackup.drive) {
      await this.gdriveBackup.restoreFile(shortName, shortPath, course).catch(() => {});
    }
    if (!fs.existsSync(shortPath) || fs.statSync(shortPath).size < 200 * 1024) return { uploaded: false, reason: 'missing_short_file' };
    const metaPath = path.join(__dirname, 'output', `short_metadata_${lessonItem.lessonId}.json`);
    let shortMeta = {};
    try {
      if (fs.existsSync(metaPath)) shortMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch (e) {}
    if (shortMeta.publishedShortId) return { uploaded: false, reason: 'meta_already_published' };
    const res = await this.uploader.uploadShortVideo({
      shortPath,
      lesson: { ...lessonItem, course, lessonNumber: num },
      shortMetadata: shortMeta,
      mainVideoUrl: `https://youtu.be/${mainVideoId}`,
      onProgress: (m) => this.broadcastLog(`   [Short] ${m}`)
    });
    if (res && res.success && res.videoId) {
      const nowIso = new Date().toISOString();
      shortMeta.publishedShortId = res.videoId;
      shortMeta.mainVideoId = mainVideoId;
      shortMeta.publishedAt = nowIso;
      try { fs.writeFileSync(metaPath, JSON.stringify(shortMeta, null, 2), 'utf8'); } catch (e) {}
      sState.lastUploadedAtMs = Date.now();
      sState.lastPickMode = pickMode;
      sState.publishedByLesson[lessonItem.lessonId] = res.videoId;
      sState.history.push({ lessonId: lessonItem.lessonId, course, lessonNumber: num, shortVideoId: res.videoId, mainVideoId, pickMode, uploadedAt: nowIso });
      if (sState.history.length > 200) sState.history = sState.history.slice(-200);
      this.saveShortsState(sState);
      this.enqueueUploadVerification({
        lessonId: `${lessonItem.lessonId}-short`,
        course,
        lessonNumber: num,
        videoId: res.videoId,
        renderedFile: shortName,
        uploadedBy: 'master_short'
      });
      return { uploaded: true, videoId: res.videoId, shortPath };
    }
    return { uploaded: false, reason: res?.error || res?.reason || 'upload_failed' };
  }

  async checkAndUploadScheduledShort() {
    if (this._isProcessingShort || this.isProcessing) return;
    const st = this.getShortsStatus();
    if (!st.canUploadNow) return;
    this._isProcessingShort = true;
    try {
      const deletedVidIds = new Set();
      try {
        const dsPath = path.join(__dirname, 'output', 'youtube_delete_state.json');
        if (fs.existsSync(dsPath)) {
          const ds = JSON.parse(fs.readFileSync(dsPath, 'utf8'));
          Object.keys(ds.deletedIds || {}).forEach(id => deletedVidIds.add(id));
          Object.keys(ds.notFoundIds || {}).forEach(id => deletedVidIds.add(id));
        }
      } catch (e) {}

      const normalizeItem = (item, fallbackCourse, fallbackName) => {
        if (!item) return null;
        const course = item.course || fallbackCourse || (String(item.lessonId || '').startsWith('rus-') ? 'russian' : (String(item.lessonId || '').startsWith('lesson-') ? 'turkish' : ''));
        const courseName = item.courseName || fallbackName || course;
        const lessonNumber = Number(item.lessonNumber || item.round || 0);
        return { ...item, course, courseName, lessonNumber };
      };

      const rawPools = [
        ...(this.scheduleManager ? (this.scheduleManager.getSchedule() || []).map(x => normalizeItem(x, 'turkish', 'Turk tili')) : []),
        ...(this.russianScheduleManager ? (this.russianScheduleManager.getSchedule() || []).map(x => normalizeItem(x, 'russian', 'Rus tili')) : []),
        ...(this.polyglotScheduleManager ? (this.polyglotScheduleManager.getSchedule() || []).map(x => normalizeItem(x, '', '')) : [])
      ].filter(Boolean);

      const sState = this.loadShortsState();
      if (!sState.publishedByLesson) sState.publishedByLesson = {};

      const eligible = rawPools.filter(x =>
        x.status === 'published' &&
        x.lessonId &&
        x.course &&
        x.lessonNumber >= 1 &&
        x.youtubeVideoId &&
        !String(x.youtubeVideoId).startsWith('mock_') &&
        !deletedVidIds.has(String(x.youtubeVideoId)) &&
        !sState.publishedByLesson[x.lessonId]
      );
      if (eligible.length === 0) return;

      const topCourses = new Set(['turkish', 'russian', 'english', 'arabic', 'chinese', 'korean']);
      const recentPool = [...eligible].sort((a, b) =>
        String(b.publishedAt || b.updatedAt || '').localeCompare(String(a.publishedAt || a.updatedAt || ''))
      );
      const archivePool = [...eligible].sort((a, b) => {
        const aTop = topCourses.has(String(a.course).toLowerCase()) ? 0 : 1;
        const bTop = topCourses.has(String(b.course).toLowerCase()) ? 0 : 1;
        if (aTop !== bTop) return aTop - bTop;
        const tsCmp = String(a.publishedAt || a.updatedAt || '').localeCompare(String(b.publishedAt || b.updatedAt || ''));
        if (tsCmp !== 0) return tsCmp;
        return Number(a.lessonNumber || 0) - Number(b.lessonNumber || 0);
      });

      // Har kuni 3 ta Short: kamida 1 tasi eski darslardan (archivePool), qolganlari yangi darslardan (recentPool)
      const preferArchive = (st.uploadedToday === 2) || (st.uploadedToday >= 1 && sState.lastPickMode === 'recent');
      const orderedCandidates = [];
      const seenIds = new Set();
      const pushList = (arr, mode) => {
        for (const item of arr) {
          if (!seenIds.has(item.lessonId)) {
            seenIds.add(item.lessonId);
            orderedCandidates.push({ item, mode });
          }
        }
      };
      if (preferArchive) {
        pushList(archivePool.slice(0, 8), 'archive');
        pushList(recentPool.slice(0, 8), 'recent');
      } else {
        pushList(recentPool.slice(0, 8), 'recent');
        pushList(archivePool.slice(0, 8), 'archive');
      }

      const { ALL_LANGUAGES_WITH_MULTI, LANGUAGES_77 } = require('./polyglot/languages_catalog');
      const { buildLessonData } = require('./polyglot/lesson_curriculum_builder');
      const { generateShortFromLesson } = require('./polyglot/polyglot-shorts-generator');
      const langList = ALL_LANGUAGES_WITH_MULTI || LANGUAGES_77 || [];

      for (const { item: candidate, mode } of orderedCandidates) {
        const metaPath = path.join(__dirname, 'output', `short_metadata_${candidate.lessonId}.json`);
        if (fs.existsSync(metaPath)) {
          try {
            const sm = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
            if (sm && sm.publishedShortId) {
              sState.publishedByLesson[candidate.lessonId] = sm.publishedShortId;
              this.saveShortsState(sState);
              continue;
            }
          } catch (e) {}
        }

        const course = candidate.course;
        const num = Number(candidate.lessonNumber || 0);
        const pad3 = String(num).padStart(3, '0');
        const shortName = `short_${course}_${pad3}.mp4`;
        const shortPath = path.join(__dirname, 'output', shortName);
        if (!fs.existsSync(shortPath) && this.gdriveBackup && this.gdriveBackup.drive) {
          await this.gdriveBackup.restoreFile(shortName, shortPath, course).catch(() => {});
        }

        let generatedOnFly = false;
        if (!fs.existsSync(shortPath) || fs.statSync(shortPath).size < 200 * 1024) {
          const langMeta = langList.find(l => l && l.id === course);
          if (!langMeta) continue;
          try {
            this.broadcastLog(`🎬 [Short Generator] ${mode === 'archive' ? 'Eski' : 'Yangi'} darsdan yorqin Short tayyorlanmoqda: ${langMeta.name || course} ${num}-dars...`);
            const lessonData = buildLessonData(langMeta, num);
            lessonData.id = candidate.lessonId;
            await generateShortFromLesson(lessonData, langMeta, {
              outputPath: shortPath,
              mainVideoUrl: `https://youtu.be/${candidate.youtubeVideoId}`
            });
            generatedOnFly = true;
            if (this.gdriveBackup && this.gdriveBackup.drive && typeof this.gdriveBackup.backupFile === 'function') {
              await this.gdriveBackup.backupFile(shortPath, course).catch(() => {});
            }
          } catch (genErr) {
            this.broadcastLog(`⚠️ [Short Generator] ${course} ${num}-dars xatosi: ${genErr.message}`);
            continue;
          }
        }

        if (fs.existsSync(shortPath) && fs.statSync(shortPath).size >= 200 * 1024) {
          const upRes = await this.tryUploadCompanionShortAsync(candidate, candidate.youtubeVideoId, mode);
          if (upRes && upRes.uploaded) {
            // C: diskni toza saqlash uchun yuklangan Short faylini lokaldan o'chiramiz
            if (generatedOnFly || fs.existsSync(shortPath)) {
              try { fs.unlinkSync(shortPath); } catch (e) {}
            }
            this.broadcastLog(`✅ [Short Scheduler] ${mode === 'archive' ? 'Eski' : 'Yangi'} dars Short'i chiqdi: ${course} ${num}-dars → https://youtube.com/shorts/${upRes.videoId}`);
            break;
          }
        }
      }
    } catch (e) {
      this.broadcastLog(`⚠️ [Short Scheduler] Xatolik: ${e.message}`);
    } finally {
      this._isProcessingShort = false;
    }
  }
}

module.exports = { YouTubeSchedulerDaemon };
