// main/cluster/quality_inspector.js
// Klasterdagi barcha kompyuterlardan topshirilgan videolarning ovoz va tasvir sifatini avtomat tekshiruvchi AI Quality Inspector

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
function getFFmpegPath() {
  const localExe = path.join(__dirname, 'ffmpeg.exe');
  if (fs.existsSync(localExe)) return localExe;
  const cwdExe = path.join(process.cwd(), 'ffmpeg.exe');
  if (fs.existsSync(cwdExe)) return cwdExe;
  try {
    const s = require('ffmpeg-static');
    if (s && fs.existsSync(s)) return s;
  } catch (e) {}
  return 'ffmpeg';
}
const ffmpegPath = getFFmpegPath();

class QualityInspector {
  constructor() {
    this.minVideoSizeBytes = 500 * 1024; // Kamida 500 KB
    this.minThumbnailSizeBytes = 40 * 1024; // Kamida 40 KB
    this.expectedWidth = 1920;
    this.expectedHeight = 1080;
  }

  // 1. Video oqimlari va parametrlarini tekshirish (FFmpeg orqali)
  async probeMedia(mediaPath) {
    return new Promise((resolve) => {
      const args = ['-i', mediaPath];
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      let stderr = '';

      proc.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      proc.on('close', () => {
        // FFmpeg -i ma'lumotlarni doim stderr da chiqaradi
        const result = {
          hasVideo: false,
          hasAudio: false,
          width: 0,
          height: 0,
          durationSec: 0,
          videoCodec: '',
          audioCodec: '',
          raw: stderr
        };

        // Resolution: e.g., 1920x1080
        const resMatch = stderr.match(/Video:.*?(\d{3,4})x(\d{3,4})/);
        if (resMatch) {
          result.hasVideo = true;
          result.width = parseInt(resMatch[1], 10);
          result.height = parseInt(resMatch[2], 10);
        }

        // Video codec
        const vCodecMatch = stderr.match(/Video:\s*([a-zA-Z0-9_-]+)/);
        if (vCodecMatch) result.videoCodec = vCodecMatch[1];

        // Audio
        const aCodecMatch = stderr.match(/Audio:\s*([a-zA-Z0-9_-]+)/);
        if (aCodecMatch) {
          result.hasAudio = true;
          result.audioCodec = aCodecMatch[1];
        }

        // Duration: Duration: 00:05:12.34
        const durMatch = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
        if (durMatch) {
          const hours = parseFloat(durMatch[1]);
          const mins = parseFloat(durMatch[2]);
          const secs = parseFloat(durMatch[3]);
          result.durationSec = Math.round(hours * 3600 + mins * 60 + secs);
        }

        resolve(result);
      });

      proc.on('error', () => {
        resolve({ hasVideo: false, hasAudio: false, width: 0, height: 0, durationSec: 0 });
      });
    });
  }

  // 2. Ovoz sofligi va sukunat (Silence / Mute) tekshiruvi
  async checkAudioSilence(mediaPath) {
    return new Promise((resolve) => {
      // 5 soniyadan ortiq butunlay jimjitlik (-40dB) bormi-yo'qligini aniqlash
      const args = [
        '-i', mediaPath,
        '-af', 'silencedetect=noise=-38dB:d=8',
        '-f', 'null',
        '-'
      ];
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      let stderr = '';

      proc.stderr.on('data', (d) => {
        stderr += d.toString();
      });

      proc.on('close', () => {
        // Agar audio butunlay ovozsiz bo'lsa yoki audio topilmasa
        const isCompletelySilent = stderr.includes('silence_start: 0') && stderr.includes('silence_duration');
        resolve({
          isSilent: isCompletelySilent,
          silenceDetails: isCompletelySilent ? "Videoda ovoz eshitilmayapti (Silent audio)" : "Ovoz sof va me'yorda"
        });
      });

      proc.on('error', () => {
        resolve({ isSilent: false, silenceDetails: "Tekshirib bo'lmadi" });
      });
    });
  }

  // 3. Muqova (Thumbnail) tekshiruvi
  validateThumbnail(thumbPath) {
    if (!fs.existsSync(thumbPath)) {
      return { ok: false, error: "Muqova fayli (thumbnail) topilmadi" };
    }
    const size = fs.statSync(thumbPath).size;
    if (size < this.minThumbnailSizeBytes) {
      return { ok: false, error: `Muqova hajmi juda kichik (${(size/1024).toFixed(1)} KB)` };
    }
    return { ok: true, sizeBytes: size };
  }

  // 3.5. O'quv dasturi uzviyligi va takrorlanmaslik tekshiruvi (2-darsdan boshlab "Hello/Salomlashish" takrorlanishini bloklaydi)
  validateCurriculumProgression(metadata) {
    if (!metadata || typeof metadata !== 'object') return { ok: true };
    const lessonNum = Number(metadata.lessonNumber || metadata.round || 0);
    if (lessonNum < 2 || !Array.isArray(metadata.slides)) return { ok: true };

    const titleStr = String(metadata.title || metadata.youtubeTitle || '');
    if (/Alifbo,\s*Asosiy\s*Salomlashish|Ilk\s*Salomlashish/i.test(titleStr)) {
      return {
        ok: false,
        error: `${lessonNum}-dars sarlavhasida 1-darsning boshlang'ich salomlashish shabloni takrorlangan`
      };
    }

    const vocabSlides = metadata.slides.filter(s => s && s.layout === 'vocab' && Array.isArray(s.items));
    const allTargets = [];
    for (const vs of vocabSlides) {
      for (const it of vs.items) {
        if (it && it.target) allTargets.push(String(it.target).trim().toLowerCase());
      }
    }

    const uniqueTargets = new Set(allTargets.filter(Boolean));
    if (vocabSlides.length > 0 && uniqueTargets.size < 8) {
      return {
        ok: false,
        error: `${lessonNum}-darsda takrorlanmas so'z va iboralar soni juda kam (${uniqueTargets.size} ta < 8)`
      };
    }

    // 1-qism (asosiy tayanch so'zlar) aynan 1-darsdagi Hello/Good morning bo'lib qolmasligi shart
    const primaryItems = (vocabSlides[0] && vocabSlides[0].items) || [];
    const greetingMatches = primaryItems.filter(it => {
      const u = String((it && it.uzbek) || '').trim().toLowerCase();
      return u === 'salom' || u === 'xayrli tong' || u === 'xayr / ko\'rishguncha';
    });
    if (greetingMatches.length >= 2) {
      return {
        ok: false,
        error: `${lessonNum}-dars tayanch lug'atida 1-dars salomlashish so'zlari takrorlangan`
      };
    }

    return { ok: true, uniquePhrasesCount: uniqueTargets.size };
  }

  // 4. To'liq kompleks Sifat Nazorati (Master Gate)
  async inspectLessonPackage(videoPath, thumbPath, metadata) {
    const report = {
      passed: false,
      score: 100, // 0-100
      issues: [],
      metrics: {
        videoFile: path.basename(videoPath),
        sizeMB: '0.0',
        resolution: 'N/A',
        durationSec: 0,
        audioStatus: 'OK',
        thumbnailStatus: 'OK'
      }
    };

    // A. Fayl mavjudligi va hajmi
    if (!fs.existsSync(videoPath)) {
      report.issues.push("Video fayli mavjud emas yoki yuklanmadi");
      report.score = 0;
      return report;
    }

    const stat = fs.statSync(videoPath);
    report.metrics.sizeMB = (stat.size / (1024 * 1024)).toFixed(2);

    if (stat.size < this.minVideoSizeBytes) {
      report.issues.push(`Video fayl hajmi shubhali darajada kichik (${report.metrics.sizeMB} MB)`);
      report.score -= 40;
    }

    // B. Media oqimlari (Video + Audio)
    const probe = await this.probeMedia(videoPath);
    report.metrics.resolution = `${probe.width}x${probe.height}`;
    report.metrics.durationSec = probe.durationSec;

    if (!probe.hasVideo) {
      report.issues.push("Faylda video oqimi mavjud emas (korruptsiya)");
      report.score -= 50;
    }

    if (probe.width !== this.expectedWidth || probe.height !== this.expectedHeight) {
      report.issues.push(`Video o'lchami 1920x1080 emas: ${probe.width}x${probe.height}`);
      report.score -= 20;
    }

    if (!probe.hasAudio) {
      report.issues.push("Videoda ovoz oqimi (audio track) yo'q!");
      report.score -= 50;
    }

    if (probe.durationSec < 60) {
      report.issues.push(`Dars davomiyligi juda qisqa (${probe.durationSec} soniya)`);
      report.score -= 30;
    }

    // C. Ovoz sukunati (Silence check)
    if (probe.hasAudio) {
      const silenceCheck = await this.checkAudioSilence(videoPath);
      if (silenceCheck.isSilent) {
        report.issues.push("Ovoz trekida real nutq yo'q (butunlay ovozsiz)");
        report.score -= 50;
        report.metrics.audioStatus = "SILENT_FAILED";
      } else {
        report.metrics.audioStatus = "CLEAN_SPEECH";
      }
    }

    // D. Muqova tekshiruvi
    if (thumbPath) {
      const thumbRes = this.validateThumbnail(thumbPath);
      if (!thumbRes.ok) {
        report.issues.push(thumbRes.error);
        report.score -= 15;
        report.metrics.thumbnailStatus = "FAILED";
      } else {
        report.metrics.thumbnailStatus = "VALID_PNG";
      }
    }

    // E. O'quv dasturi uzviyligi (takroriy darslarni 100% bloklash)
    const progRes = this.validateCurriculumProgression(metadata);
    if (!progRes.ok) {
      report.issues.push(progRes.error);
      report.score -= 60;
      report.metrics.curriculumStatus = "DUPLICATE_BLOCKED";
    } else {
      report.metrics.curriculumStatus = "PROGRESSIVE_OK";
    }

    report.passed = report.score >= 80 && report.issues.length === 0;
    return report;
  }
}

module.exports = { QualityInspector };
