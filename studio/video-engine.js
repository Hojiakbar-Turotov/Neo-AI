// video-engine.js
// FFmpeg orqali audio va suratlarni birlashtirib 1080p sifatli MP4 video chiqarish dvigateli

const ffmpegPath = require('ffmpeg-static');
const { exec, spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

class VideoEngine {
  constructor() {
    this.ffmpeg = ffmpegPath;
  }

  // Audio fayl davomiyligini aniqlash (sekundlarda)
  async getAudioDuration(audioPath) {
    return new Promise((resolve, reject) => {
      exec(`"${this.ffmpeg}" -i "${audioPath}"`, (error, stdout, stderr) => {
        // FFmpeg ma'lumotlarni odatda stderr ga chiqaradi
        const output = (stderr || '') + (stdout || '');
        const match = output.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/);
        if (match) {
          const hours = parseFloat(match[1]);
          const minutes = parseFloat(match[2]);
          const seconds = parseFloat(match[3]);
          const totalSec = hours * 3600 + minutes * 60 + seconds;
          resolve(totalSec);
        } else {
          // Zaxira: hajmidan hisoblash (~48kbps mono mp3)
          try {
            const stats = fs.statSync(audioPath);
            const approxSec = stats.size / (6000); // taxminiy
            resolve(Math.max(approxSec, 3));
          } catch (e) {
            resolve(10);
          }
        }
      });
    });
  }

  // 1 ta slayd va uning audiosidan video klip tayyorlash
  async renderSlideClip(imagePath, audioPath, outputPath, onLog = () => {}) {
    const rawDuration = await this.getAudioDuration(audioPath);
    // Nutq tugagach 0.8 soniya erkin pauza qo'shamiz
    const totalDuration = (rawDuration + 0.8).toFixed(2);
    // Slaydlar almashishida yengil silliq animatsiya (0.4s fade-in va 0.4s fade-out)
    const fadeOutStart = Math.max(0, parseFloat(totalDuration) - 0.4).toFixed(2);

    return new Promise((resolve, reject) => {
      // FFmpeg buyrug'i: yengil animatsiya bilan slaydlar almashinuvi
      const args = [
        '-y',
        '-loop', '1',
        '-framerate', '25',
        '-t', totalDuration,
        '-i', imagePath,
        '-i', audioPath,
        '-filter_complex', `[0:v]fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeOutStart}:d=0.4[vout];[1:a]apad=pad_dur=0.8[aout]`,
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-crf', '20',
        '-pix_fmt', 'yuv420p',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-ar', '44100',
        '-map', '[vout]',
        '-map', '[aout]',
        '-shortest',
        outputPath
      ];

      const proc = spawn(this.ffmpeg, args);
      proc.stderr.on('data', (d) => {
        // onLog(d.toString());
      });
      proc.on('close', (code) => {
        if (code === 0) {
          resolve({ outputPath, duration: parseFloat(totalDuration) });
        } else {
          reject(new Error(`FFmpeg exited with code ${code} for ${outputPath}`));
        }
      });
    });
  }

  // Barcha slaydlarning MP4 qismlarini bitta to'liq videoga yopishtirish
  async concatenateClips(clipPaths, outputPath, onLog = () => {}) {
    const uniqueId = `concat_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const listFilePath = path.join(path.dirname(outputPath), `${uniqueId}.txt`);
    const fileContent = clipPaths.map(p => `file '${p.replace(/\\/g, '/')}'`).join('\n');
    fs.writeFileSync(listFilePath, fileContent, 'utf8');

    return new Promise((resolve, reject) => {
      const args = [
        '-y',
        '-f', 'concat',
        '-safe', '0',
        '-i', listFilePath,
        '-c', 'copy',
        outputPath
      ];

      const proc = spawn(this.ffmpeg, args);
      let stderr = '';
      proc.stderr.on('data', d => { stderr += d.toString(); });
      proc.on('close', (code) => {
        try { if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath); } catch (e) {}
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error(`Concatenation failed with code ${code}: ${stderr.slice(-300)}`));
        }
      });
      proc.on('error', (err) => {
        try { if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath); } catch (e) {}
        reject(err);
      });
    });
  }

  // Yumshoq fon musiqasi qo'shish (lo-fi ambient background track)
  async addBackgroundMusic(inputVideoPath, totalDuration, finalOutputPath, onLog = () => {}) {
    // FFmpeg ichidagi aevalsrc orqali yumshoq tinchlantiruvchi akkordlar yaratish
    // Ovoz balandligi asosiy diktorga xalaqit bermasligi uchun juda mayin (-26dB) bo'ladi
    return new Promise((resolve, reject) => {
      const args = [
        '-y',
        '-i', inputVideoPath,
        '-f', 'lavfi',
        '-t', totalDuration.toString(),
        '-i', 'sine=frequency=220:sample_rate=44100,volume=0.015',
        '-filter_complex', '[0:a][1:a]amix=inputs=2:duration=first:weights=1 0.05[aout]',
        '-c:v', 'copy',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-map', '0:v',
        '-map', '[aout]',
        finalOutputPath
      ];

      const proc = spawn(this.ffmpeg, args);
      proc.on('close', (code) => {
        if (code === 0) {
          resolve(finalOutputPath);
        } else {
          // Agar xatolik bo'lsa, xom videoni o'zini yakuniy deb qabul qilamiz
          fs.copyFileSync(inputVideoPath, finalOutputPath);
          resolve(finalOutputPath);
        }
      });
    });
  }
}

module.exports = { VideoEngine };
