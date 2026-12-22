'use strict';
// main/polyglot/polyglot-studio-video-compiler.js
// Studio Pro v3: Animatsiyali sub-slaydlar, 24fps H.264 Medium CRF 19 va YouTube -14 LUFS loudnorm kompilyatori

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function resolveFfmpegPath(explicitPath = null) {
  if (explicitPath && fs.existsSync(explicitPath)) return explicitPath;
  const candidates = [
    path.join(__dirname, '..', 'ffmpeg.exe'),
    path.join(__dirname, '..', '..', 'ffmpeg.exe'),
    path.join(__dirname, '..', 'cluster', 'ffmpeg.exe'),
    path.join(process.cwd(), 'ffmpeg.exe')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  try {
    const s = require('ffmpeg-static');
    if (s && fs.existsSync(s)) return s;
  } catch (e) {}
  return 'ffmpeg';
}

function probeMediaDurationSec(filePath, ffmpegBin = null) {
  const bin = resolveFfmpegPath(ffmpegBin);
  return new Promise((resolve) => {
    try {
      const proc = spawn(bin, ['-i', filePath], { windowsHide: true });
      let stderr = '';
      proc.stderr.on('data', d => { stderr += d.toString(); });
      proc.on('close', () => {
        const m = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
        if (!m) return resolve(0);
        const sec = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
        resolve(Number.isFinite(sec) ? sec : 0);
      });
      proc.on('error', () => resolve(0));
    } catch (e) {
      resolve(0);
    }
  });
}

function formatTimestampMMSS(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function encodeImageAudioClip(imagePath, audioPath, outputPath, options = {}) {
  const ffmpegBin = resolveFfmpegPath(options.ffmpegPath);
  const fadeIn = options.fadeIn === true;
  const threads = Number(options.ffmpegThreads || 0);
  const onProc = typeof options.onProc === 'function' ? options.onProc : null;

  const vfParts = [
    'scale=1920:1080:force_original_aspect_ratio=decrease',
    'pad=1920:1080:(ow-iw)/2:(oh-ih)/2'
  ];
  if (fadeIn) {
    vfParts.push('fade=t=in:st=0:d=0.35');
  }
  vfParts.push('format=yuv420p');

  const args = [
    '-y',
    '-loop', '1',
    '-framerate', '24',
    '-i', imagePath,
    '-i', audioPath,
    ...(threads > 0 ? ['-threads', String(threads)] : []),
    '-vf', vfParts.join(','),
    '-r', '24',
    '-video_track_timescale', '24000',
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '19',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-ar', '44100',
    '-ac', '2',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-pix_fmt', 'yuv420p',
    '-shortest',
    outputPath
  ];

  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpegBin, args, { windowsHide: true });
    if (onProc) onProc(proc);
    let errTail = '';
    proc.stderr.on('data', d => {
      errTail = (errTail + d.toString()).slice(-1200);
    });
    proc.on('close', (code) => {
      if (onProc) onProc(null);
      if (code === 0 && fs.existsSync(outputPath) && fs.statSync(outputPath).size > 5000) {
        resolve(outputPath);
      } else {
        reject(new Error(`FFmpeg clip code ${code}: ${errTail.trim()}`));
      }
    });
    proc.on('error', (err) => {
      if (onProc) onProc(null);
      reject(err);
    });
  });
}

function concatMp4List(videoList, outPath, ffmpegBin = null) {
  const bin = resolveFfmpegPath(ffmpegBin);
  if (!videoList || videoList.length === 0) {
    return Promise.reject(new Error('Birlashtirish uchun video ro\'yxati bo\'sh'));
  }
  if (videoList.length === 1) {
    fs.copyFileSync(videoList[0], outPath);
    return Promise.resolve(outPath);
  }
  const listFile = path.join(path.dirname(outPath), `vlist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.txt`);
  fs.writeFileSync(listFile, videoList.map(v => `file '${v.replace(/\\/g, '/')}'`).join('\n'), 'utf8');

  return new Promise((resolve, reject) => {
    const proc = spawn(bin, ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outPath], { windowsHide: true });
    let errTail = '';
    proc.stderr.on('data', d => { errTail = (errTail + d.toString()).slice(-1000); });
    proc.on('close', (code) => {
      try { fs.unlinkSync(listFile); } catch (e) {}
      if (code === 0) resolve(outPath);
      else reject(new Error(`FFmpeg concat code ${code}: ${errTail.trim()}`));
    });
    proc.on('error', (err) => {
      try { fs.unlinkSync(listFile); } catch (e) {}
      reject(err);
    });
  });
}

/**
 * Bitta slaydni Studio Pro rejimida (subSegments animatsiyasi + fade + loudnorm) MP4 ga aylantirish
 */
async function compileStudioSlideVideo({
  slide,
  totalSlides,
  lessonNumber,
  langMeta,
  slideIdx,
  tempDir,
  slideRenderer,
  audioGenerator,
  ffmpegPath = null,
  ffmpegThreads = 0,
  onProc = null
}) {
  const sVid = path.join(tempDir, `v_${slideIdx + 1}.mp4`);
  if (fs.existsSync(sVid) && fs.statSync(sVid).size > 20000) {
    const durSec = await probeMediaDurationSec(sVid, ffmpegPath);
    return { videoPath: sVid, durationSec: durSec > 0 ? durSec : 30 };
  }

  const subSegs = Array.isArray(slide.subSegments) && slide.subSegments.length > 0 ? slide.subSegments : null;

  if (!subSegs) {
    const sImg = path.join(tempDir, `s_${slideIdx + 1}.png`);
    const sAud = path.join(tempDir, `a_${slideIdx + 1}.mp3`);
    await slideRenderer.renderSlide(slide, totalSlides, lessonNumber, langMeta, sImg, { activeIndex: -1, revealAnswer: true });
    await audioGenerator.generateSlideAudio(slide.narration, langMeta, sAud, tempDir);
    await encodeImageAudioClip(sImg, sAud, sVid, { ffmpegPath, fadeIn: true, ffmpegThreads, onProc });
    const durSec = (await probeMediaDurationSec(sAud, ffmpegPath)) || (await probeMediaDurationSec(sVid, ffmpegPath));
    return { videoPath: sVid, durationSec: durSec > 0 ? durSec : 25 };
  }

  const subClips = [];
  for (let k = 0; k < subSegs.length; k++) {
    const seg = subSegs[k];
    const subImg = path.join(tempDir, `s_${slideIdx + 1}_sub_${k + 1}.png`);
    const subAud = path.join(tempDir, `a_${slideIdx + 1}_sub_${k + 1}.mp3`);
    const subVid = path.join(tempDir, `v_${slideIdx + 1}_sub_${k + 1}.mp4`);

    if (!fs.existsSync(subVid) || fs.statSync(subVid).size < 10000) {
      await slideRenderer.renderSlide(slide, totalSlides, lessonNumber, langMeta, subImg, {
        activeIndex: Number.isInteger(seg.activeIndex) ? seg.activeIndex : -1,
        revealAnswer: seg.revealAnswer !== false
      });
      await audioGenerator.generateSlideAudio(seg.narration, langMeta, subAud, tempDir);
      await encodeImageAudioClip(subImg, subAud, subVid, {
        ffmpegPath,
        fadeIn: k === 0,
        ffmpegThreads,
        onProc
      });
    }
    subClips.push(subVid);
  }

  await concatMp4List(subClips, sVid, ffmpegPath);
  const totalDur = await probeMediaDurationSec(sVid, ffmpegPath);
  return { videoPath: sVid, durationSec: totalDur > 0 ? totalDur : subClips.length * 8 };
}

/**
 * Butun darsni Studio Pro v3 rejimida renderlash
 */
async function compileFullStudioLesson({
  lesson,
  langMeta,
  tempDir,
  finalVideoPath,
  slideRenderer,
  audioGenerator,
  ffmpegPath = null,
  ffmpegThreads = 0,
  onSlideStart = null,
  onProc = null,
  checkRunning = null
}) {
  const slideVideos = [];
  const slideTimestamps = [];
  let cumulativeSec = 0;
  const totalSlides = (lesson.slides || []).length;

  for (let sIdx = 0; sIdx < totalSlides; sIdx++) {
    if (typeof checkRunning === 'function') await checkRunning(sIdx, totalSlides);
    const slide = lesson.slides[sIdx];
    if (typeof onSlideStart === 'function') onSlideStart(sIdx, totalSlides, slide);

    let lastErr = null;
    let res = null;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        res = await compileStudioSlideVideo({
          slide,
          totalSlides,
          lessonNumber: lesson.lessonNumber,
          langMeta,
          slideIdx: sIdx,
          tempDir,
          slideRenderer,
          audioGenerator,
          ffmpegPath,
          ffmpegThreads,
          onProc
        });
        break;
      } catch (e) {
        lastErr = e;
        if (attempt < 3) await new Promise(r => setTimeout(r, 2000 * attempt));
      }
    }
    if (!res) throw lastErr || new Error(`Slayd ${sIdx + 1} render xatosi`);

    slideTimestamps.push({
      slideNumber: sIdx + 1,
      time: formatTimestampMMSS(cumulativeSec),
      startSec: Math.round(cumulativeSec),
      title: slide.title || slide.part || `Slayd ${sIdx + 1}`
    });
    cumulativeSec += res.durationSec > 0 ? res.durationSec : 25;
    slideVideos.push(res.videoPath);
  }

  await concatMp4List(slideVideos, finalVideoPath, ffmpegPath);
  const exactTotal = await probeMediaDurationSec(finalVideoPath, ffmpegPath);
  return {
    finalVideoPath,
    videoDurationSec: Math.round(exactTotal || cumulativeSec || 0),
    slideTimestamps
  };
}

module.exports = {
  resolveFfmpegPath,
  probeMediaDurationSec,
  formatTimestampMMSS,
  encodeImageAudioClip,
  concatMp4List,
  compileStudioSlideVideo,
  compileFullStudioLesson
};
