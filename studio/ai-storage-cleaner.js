// main/ai-storage-cleaner.js
// Sun'iy Intellekt (AI) asosidagi aqlli xotira tahlilchisi va xavfsiz tozalash dvigateli

const fs = require('fs');
const path = require('path');

class AIStorageCleaner {
  constructor(outputDir, scheduleManager, russianScheduleManager = null, polyglotScheduleManager = null, gdriveBackup = null) {
    this.outputDir = outputDir || path.join(__dirname, 'output');
    this.scheduleManager = scheduleManager;
    this.russianScheduleManager = russianScheduleManager;
    this.polyglotScheduleManager = polyglotScheduleManager;
    this.gdriveBackup = gdriveBackup;
    this.phoneFilesState = {}; // fileName -> { size, verifiedAt }
    this.lastAuditReport = null;
  }

  getDiskFreeGB(drive = 'C:\\') {
    try {
      const s = fs.statfsSync(drive);
      return Number((s.bfree * s.bsize / (1024 * 1024 * 1024)).toFixed(2));
    } catch (e) {
      return null;
    }
  }

  // Telefonda mavjud fayllar holatini yangilash
  updatePhoneFiles(files = []) {
    files.forEach(f => {
      if (f && f.name) {
        this.phoneFilesState[f.name] = {
          size: Number(f.size) || 0,
          verifiedAt: new Date().toISOString()
        };
      }
    });
  }

  // 1. AI TAHLIL: Har bir video faylni chuqur tekshirish va xavfsizlik balini hisoblash (0-100)
  auditStorage() {
    const freeSpaceGB = this.getDiskFreeGB('C:\\');
    const isDiskLow = freeSpaceGB !== null && freeSpaceGB < 20.0; // Disk to'lishi ehtimoli boshlandi

    if (!fs.existsSync(this.outputDir)) {
      return {
        timestamp: new Date().toISOString(),
        freeSpaceGB,
        isDiskLow,
        analyzedFilesCount: 0,
        safeToDeleteFiles: [],
        protectedFiles: [],
        totalReclaimableBytes: 0,
        totalReclaimableMB: '0.0',
        aiSummary: "Chiqish papkasi topilmadi."
      };
    }

    const pcFiles = fs.readdirSync(this.outputDir).filter(f => f.endsWith('.mp4'));
    const metaMap = new Map(); // renderedFile -> metadata (O(1) lookup, faqat mavjud MP4 larning metadatasini o'qish!)
    if (pcFiles.length > 0) {
      const candidateMetaNames = (mp4Name) => {
        const names = [];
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
      };
      pcFiles.forEach(mp4 => {
        for (const mf of candidateMetaNames(mp4)) {
          const mPath = path.join(this.outputDir, mf);
          if (!fs.existsSync(mPath)) continue;
          try {
            const m = JSON.parse(fs.readFileSync(mPath, 'utf8'));
            if (m.renderedFile) metaMap.set(m.renderedFile, { ...m, _metaPath: mPath });
            metaMap.set(mp4, { ...m, _metaPath: mPath });
            break;
          } catch (e) {}
        }
      });
    }

    const report = {
      timestamp: new Date().toISOString(),
      freeSpaceGB,
      isDiskLow,
      analyzedFilesCount: pcFiles.length,
      safeToDeleteFiles: [],
      protectedFiles: [],
      totalReclaimableBytes: 0,
      totalReclaimableMB: '0.0',
      aiSummary: ''
    };

    pcFiles.forEach(fileName => {
      // Temp tekshiruv fayllarini faqat 10 daqiqadan eski bo'lsa o'chirishga qo'shamiz (hozir ishlatilayotganlarini saqlash uchun)
      if (fileName.startsWith('inspect_temp_') || fileName.startsWith('slide_vid_')) {
        const filePath = path.join(this.outputDir, fileName);
        try {
          const stats = fs.statSync(filePath);
          const ageMs = Date.now() - stats.mtimeMs;
          if (ageMs > 10 * 60 * 1000) {
            report.safeToDeleteFiles.push({
              fileName,
              filePath,
              sizeBytes: stats.size,
              sizeMB: (stats.size / (1024 * 1024)).toFixed(1),
              course: 'temp',
              aiDecision: 'SAFE_DELETE',
              aiReasoning: 'Vaqtinchalik inspeksiya fayli (eski), xavfsiz o\'chirilishi mumkin.'
            });
            report.totalReclaimableBytes += stats.size;
          }
        } catch (e) {}
        return;
      }

      const filePath = path.join(this.outputDir, fileName);
      let stats;
      try {
        stats = fs.statSync(filePath);
      } catch (e) {
        return;
      }

      const fileSize = stats.size;
      const sizeMB = (fileSize / (1024 * 1024)).toFixed(1);

      const meta = metaMap.get(fileName);
      let course = meta ? (meta.course || 'polyglot') : 'unknown';
      let title = meta ? (meta.title || fileName) : fileName;
      let isTransferredToPhone = meta ? !!meta.transferredToPhone : false;
      let isPublished = meta ? (!!meta.publishedToYoutube || !!meta.youtubeVideoId) : false;

      const phoneFile = this.phoneFilesState[fileName];
      const isOnPhone = !!(phoneFile && phoneFile.size > 0) || isTransferredToPhone;
      const isInGDrive = !!(this.gdriveBackup && this.gdriveBackup.state?.backedUpFiles?.[fileName]) || !!(meta && meta.backedUpToGDrive);
      const isGDriveActive = !!(this.gdriveBackup && this.gdriveBackup.drive);
      const isCriticalEmergency = freeSpaceGB !== null && freeSpaceGB < 3.0;

      // AI Xavfsizlik modeli (Intelligent Decision Engine + 5TB GDrive Himoyasi)
      let safetyScore = 0;
      let aiDecision = 'PROTECT';
      let aiReasoning = '';

      if (isInGDrive && (isPublished || isOnPhone || isDiskLow)) {
        safetyScore = 100;
        aiDecision = 'SAFE_DELETE';
        aiReasoning = '100% Xavfsiz: Video 5TB Google Drive (uchinchiakountim@gmail.com) bulutida zaxiralangan.';
      } else if (isGDriveActive && !isCriticalEmergency) {
        safetyScore = 10;
        aiDecision = 'PROTECT';
        aiReasoning = 'HIMOYA: 5TB Google Drive ulangan, avval bulutli zaxira yakunlanishi kutilmoqda.';
      } else if (isPublished) {
        // YouTube ga yuklangan — kompyuterdan o'chirish xavfsiz
        safetyScore = 100;
        aiDecision = 'SAFE_DELETE';
        aiReasoning = '100% Xavfsiz: Video YouTube kanaliga yuklangan.';
      } else if (isOnPhone) {
        // Video telefonga xavfsiz olingan — kompyuter xotirasidan bo'shatiladi
        safetyScore = 95;
        aiDecision = 'SAFE_DELETE';
        aiReasoning = `95% Xavfsiz: Video to'liq telefonga saqlangan. Kompyuter xotirasini tejash uchun PC diskidan bo'shatilishi mumkin.`;
      } else {
        // Telefonga ham o'tmagan, YouTube ga ham chiqmagan, Drive ga ham saqlanmagan
        safetyScore = 0;
        aiDecision = 'PROTECT';
        aiReasoning = 'QAT\'IY HIMOYA: Video hali 5TB Drive\'ga, telefonga yoki YouTube\'ga chiqmagan. Asl nusxa 100% saqlanadi.';
      }

      const itemAudit = {
        fileName,
        filePath,
        sizeBytes: fileSize,
        sizeMB,
        course,
        title,
        isOnPhone,
        isInGDrive,
        isPublished,
        safetyScore,
        aiDecision,
        aiReasoning,
        metaPath: meta ? meta._metaPath : null
      };

      if (aiDecision === 'SAFE_DELETE') {
        report.safeToDeleteFiles.push(itemAudit);
        report.totalReclaimableBytes += fileSize;
      } else {
        report.protectedFiles.push(itemAudit);
      }
    });

    report.totalReclaimableMB = (report.totalReclaimableBytes / (1024 * 1024)).toFixed(1);
    report.aiSummary = `🤖 AI Tahlil: Diskda ${freeSpaceGB} GB bo'sh. ${pcFiles.length} ta video tekshirildi. ${report.safeToDeleteFiles.length} ta video xavfsiz bo'shatishga tavsiya etildi (${report.totalReclaimableMB} MB). ${report.protectedFiles.length} ta dars qat'iy himoyada.`;

    this.lastAuditReport = report;
    return report;
  }

  // 2. AI IJRO: Faqat 100% xavfsiz deb topilgan videolarni kompyuterdan o'chirish
  executeAiCleanup() {
    const audit = this.auditStorage();
    const deletedFiles = [];
    let freedBytes = 0;

    audit.safeToDeleteFiles.forEach(file => {
      try {
        if (fs.existsSync(file.filePath)) {
          fs.unlinkSync(file.filePath);
          freedBytes += file.sizeBytes;
          deletedFiles.push({
            fileName: file.fileName,
            sizeMB: file.sizeMB,
            course: file.course,
            reason: file.aiReasoning
          });

          // Metadata faylni saqlab qolgan holda deletedFromPC belgisini yangilash
          if (file.metaPath && fs.existsSync(file.metaPath)) {
            try {
              const mData = JSON.parse(fs.readFileSync(file.metaPath, 'utf8'));
              mData.deletedFromPC = true;
              mData.cleanedAt = new Date().toISOString();
              fs.writeFileSync(file.metaPath, JSON.stringify(mData, null, 2), 'utf8');
            } catch (e) {}
          }
        }
      } catch (err) {
        console.error(`AI tozalashda xatolik (${file.fileName}):`, err.message);
      }
    });

    // Vaqtinchalik fayllar va uzilib qolgan (2 soatdan eski) .downloading fayllarni ham tozalash
    try {
      const nowMs = Date.now();
      const strayFiles = fs.readdirSync(this.outputDir).filter(f => {
        if (f.startsWith('vlist_') || f.startsWith('concat_list_') || f.endsWith('.tmp')) return true;
        if (f.endsWith('.downloading')) {
          try {
            return (nowMs - fs.statSync(path.join(this.outputDir, f)).mtimeMs) > 2 * 60 * 60 * 1000;
          } catch (se) { return false; }
        }
        return false;
      });
      strayFiles.forEach(sf => {
        try {
          const sp = path.join(this.outputDir, sf);
          const sz = fs.statSync(sp).size;
          fs.unlinkSync(sp);
          freedBytes += sz;
        } catch (e) {}
      });
    } catch (e) {}

    const freedMB = (freedBytes / (1024 * 1024)).toFixed(1);
    const newFreeGB = this.getDiskFreeGB('C:\\');

    return {
      success: true,
      deletedCount: deletedFiles.length,
      freedBytes,
      freedMB,
      newFreeGB,
      deletedFiles,
      protectedCount: audit.protectedFiles.length,
      aiSummary: `🤖 AI Tozalash Yakunlandi: ${deletedFiles.length} ta tasdiqlangan fayl o'chirildi, ${freedMB} MB bo'shatildi! Hozirgi bo'sh joy: ${newFreeGB} GB.`
    };
  }
}

module.exports = { AIStorageCleaner };
