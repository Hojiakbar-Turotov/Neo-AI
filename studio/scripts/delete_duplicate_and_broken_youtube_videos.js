'use strict';
// main/scripts/delete_duplicate_and_broken_youtube_videos.js
// YouTube kanaldagi 59 ta eski takroriy shablonli 2+ dars + 3 ta bevosita dublikat juftlikdan ortiqchasini (jami 62 ta) o'chirish

const fs = require('fs');
const path = require('path');
const { google } = require('../node_modules/googleapis');
const { YouTubeUploader } = require('../youtube-uploader');

const MAIN_DIR = path.resolve(__dirname, '..');
const POLYGLOT_SCHEDULE_PATH = path.join(MAIN_DIR, 'youtube_polyglot_schedule.json');
const QUEUE_PATH = path.join(MAIN_DIR, 'output', 'youtube_delete_queue.json');
const STATE_PATH = path.join(MAIN_DIR, 'output', 'youtube_delete_state.json');

const LIVE_DUPLICATE_PAIRS = [
  { label: 'Ingliz tili 13-Dars', lessonId: 'polyglot-english-lesson-013', ids: ['VFbhsHbvgOg', 'ojKCeo3wgD8'], defaultDeleteId: 'ojKCeo3wgD8', keepIdFallback: 'VFbhsHbvgOg' },
  { label: 'Rus Tili 60-Dars', lessonId: 'rus-lesson-60', ids: ['lQd8EwlbL68', 'hJe9sCIenYw'], defaultDeleteId: 'hJe9sCIenYw', keepIdFallback: 'lQd8EwlbL68' },
  { label: 'Dariy tili 1-Dars', lessonId: 'polyglot-dari-lesson-001', ids: ['C8TQ-0Btm3A', 'OjIBbVP0K84'], defaultDeleteId: 'OjIBbVP0K84', keepIdFallback: 'C8TQ-0Btm3A' }
];

function isOldTemplatePolyglotEntry(x) {
  if (!x || !(x.youtubeVideoId || x.videoId || x.status === 'published' || x.status === 'uploaded')) return false;
  const num = Number(x.lessonNumber || x.round || 0);
  const t = String(x.title || x.youtubeTitle || '');
  return num >= 2 && (
    /Alifbo,\s*Asosiy\s*Salomlashish|Amaliy\s*So'zlashuv|So'zlashuv\s*va\s*Muloqot|Ertalabki\s*va\s*Kunduzgi\s*Muloqot|Xarid\s*va\s*Hisob-Kitobda\s*Amaliy\s*Til|\d+-Mavzu\s*\(A1/i.test(t) ||
    !/\((A1|A2|B1|B2|C1|C2)\)/.test(t)
  );
}

function loadState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    }
  } catch (e) {}
  return { deletedIds: {}, notFoundIds: {}, lastRunAt: null, lastError: null };
}

function saveState(st) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(st, null, 2), 'utf8');
}

function buildDeleteQueue(options = {}) {
  const state = loadState();
  const doneSet = new Set([
    ...Object.keys(state.deletedIds || {}),
    ...Object.keys(state.notFoundIds || {})
  ]);

  let items = [];
  if (fs.existsSync(POLYGLOT_SCHEDULE_PATH)) {
    const raw = JSON.parse(fs.readFileSync(POLYGLOT_SCHEDULE_PATH, 'utf8'));
    items = Array.isArray(raw) ? raw : (raw.schedule || raw.items || []);
  }

  const queue = [];
  const seenVideoIds = new Set();

  for (const x of items) {
    if (!isOldTemplatePolyglotEntry(x)) continue;
    const vid = x.youtubeVideoId || x.videoId;
    if (!vid || seenVideoIds.has(vid)) continue;
    seenVideoIds.add(vid);
    queue.push({
      videoId: vid,
      lessonId: x.lessonId || x.id,
      course: x.course,
      lessonNumber: Number(x.lessonNumber || x.round || 0),
      title: x.title || x.youtubeTitle || '',
      reason: 'old_repeated_template',
      resetSchedule: true
    });
  }

  for (const pair of LIVE_DUPLICATE_PAIRS) {
    const delId = (options.pairOverrides && options.pairOverrides[pair.label]) || pair.defaultDeleteId;
    if (!seenVideoIds.has(delId)) {
      seenVideoIds.add(delId);
      queue.push({
        videoId: delId,
        lessonId: pair.lessonId,
        course: null,
        lessonNumber: null,
        title: `${pair.label} (Dublikat)`,
        reason: 'live_duplicate_pair',
        pairIds: pair.ids,
        resetSchedule: false
      });
    }
  }

  const remaining = queue.filter(q => !doneSet.has(q.videoId));
  const queueDoc = {
    generatedAt: new Date().toISOString(),
    totalTargets: queue.length,
    remainingCount: remaining.length,
    deletedCount: Object.keys(state.deletedIds || {}).length + Object.keys(state.notFoundIds || {}).length,
    targets: queue,
    remaining
  };

  fs.mkdirSync(path.dirname(QUEUE_PATH), { recursive: true });
  fs.writeFileSync(QUEUE_PATH, JSON.stringify(queueDoc, null, 2), 'utf8');
  return queueDoc;
}

function resetScheduleAndLocalMeta(deletedTargets, polyglotScheduleManager = null, onLog = console.log) {
  if (!Array.isArray(deletedTargets) || deletedTargets.length === 0) return 0;
  const resetLessonIds = new Set(deletedTargets.filter(t => t.resetSchedule && t.lessonId).map(t => t.lessonId));
  if (resetLessonIds.size === 0) return 0;

  let changedCount = 0;
  if (fs.existsSync(POLYGLOT_SCHEDULE_PATH)) {
    const raw = JSON.parse(fs.readFileSync(POLYGLOT_SCHEDULE_PATH, 'utf8'));
    const list = Array.isArray(raw) ? raw : [];
    for (const item of list) {
      if (item && resetLessonIds.has(item.lessonId)) {
        item.status = 'scheduled';
        item.progress = 0;
        item.youtubeVideoId = null;
        item.youtubeUrl = null;
        item.studioProRequired = true;
        item.lastLog = 'Eski takroriy shablon YouTube dan o\'chirildi — Studio Pro v3 qayta yuklashga tayyor';
        changedCount++;
      }
    }
    fs.writeFileSync(POLYGLOT_SCHEDULE_PATH, JSON.stringify(list, null, 2), 'utf8');
    if (polyglotScheduleManager && typeof polyglotScheduleManager.loadOrCreateSchedule === 'function') {
      try { polyglotScheduleManager.loadOrCreateSchedule(); } catch (e) {}
    }
  }

  for (const lid of resetLessonIds) {
    const metaPath = path.join(MAIN_DIR, 'output', `video_metadata_${lid}.json`);
    if (fs.existsSync(metaPath)) {
      try {
        const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        m.publishedToYoutube = false;
        m.youtubeVideoId = null;
        m.youtubeUrl = null;
        m.studioProRequired = true;
        fs.writeFileSync(metaPath, JSON.stringify(m, null, 2), 'utf8');
      } catch (e) {}
    }
  }

  if (changedCount > 0) {
    onLog(`🔄 [Jadval Reset] ${changedCount} ta o'chirilgan eski dars Studio Pro v3 qayta yuklash navbatiga qaytarildi.`);
  }
  return changedCount;
}

async function resolveHigherViewPairChoices(youtube) {
  const overrides = {};
  try {
    const allPairIds = LIVE_DUPLICATE_PAIRS.flatMap(p => p.ids);
    const res = await youtube.videos.list({
      part: ['statistics', 'snippet'],
      id: allPairIds.join(',')
    });
    const byId = new Map();
    for (const v of (res.data.items || [])) {
      byId.set(v.id, {
        views: parseInt(v.statistics?.viewCount || '0', 10) || 0,
        publishedAt: Date.parse(v.snippet?.publishedAt || '') || 0
      });
    }
    for (const pair of LIVE_DUPLICATE_PAIRS) {
      const a = byId.get(pair.ids[0]);
      const b = byId.get(pair.ids[1]);
      if (a && b) {
        if (b.views > a.views) overrides[pair.label] = pair.ids[0];
        else overrides[pair.label] = pair.ids[1];
      }
    }
  } catch (e) {
    // Kvota bo'lmasa default tanlovda qoladi
  }
  return overrides;
}

async function runDuplicateCleanup(options = {}) {
  const maxDeletesPerRun = Math.min(100, Math.max(1, Number(options.maxDeletesPerRun) || 65));
  const onLog = typeof options.onLog === 'function' ? options.onLog : console.log;
  const uploader = options.uploader || new YouTubeUploader();
  const gdriveBackup = options.gdriveBackup || null;
  const polyglotScheduleManager = options.polyglotScheduleManager || null;

  let queueDoc = buildDeleteQueue();
  if (queueDoc.remainingCount === 0) {
    return { ok: true, deletedNow: 0, remainingCount: 0, totalTargets: queueDoc.totalTargets, quotaExceeded: false };
  }

  if (!uploader.isConnected()) {
    return { ok: false, error: 'YouTube OAuth ulanmagan', deletedNow: 0, remainingCount: queueDoc.remainingCount, totalTargets: queueDoc.totalTargets };
  }

  const youtube = google.youtube({ version: 'v3', auth: uploader.oauth2Client });
  const pairOverrides = await resolveHigherViewPairChoices(youtube);
  if (Object.keys(pairOverrides).length > 0) {
    queueDoc = buildDeleteQueue({ pairOverrides });
  }

  const state = loadState();
  const newlyDeleted = [];
  let quotaExceeded = false;
  let lastError = null;

  for (const target of queueDoc.remaining.slice(0, maxDeletesPerRun)) {
    try {
      await youtube.videos.delete({ id: target.videoId });
      state.deletedIds[target.videoId] = {
        at: new Date().toISOString(),
        lessonId: target.lessonId,
        reason: target.reason,
        title: target.title
      };
      newlyDeleted.push(target);
      saveState(state);
      onLog(`🗑️ [YouTube O'chirish] O'chirildi: ${target.videoId} — ${target.title}`);

      if (gdriveBackup && gdriveBackup.drive && target.resetSchedule && target.lessonId && typeof gdriveBackup.releaseYouTubeUploadLock === 'function') {
        await gdriveBackup.releaseYouTubeUploadLock(target.lessonId, 'duplicate_cleanup').catch(() => {});
      }
      await new Promise(r => setTimeout(r, 200));
    } catch (err) {
      const msg = String(err && err.message || err || '');
      if (err && (err.code === 404 || /videoNotFound|not found/i.test(msg))) {
        state.notFoundIds[target.videoId] = { at: new Date().toISOString(), lessonId: target.lessonId };
        newlyDeleted.push(target);
        saveState(state);
        continue;
      }
      lastError = msg;
      state.lastError = msg;
      saveState(state);
      if (/quota/i.test(msg)) {
        quotaExceeded = true;
        onLog(`⏸️ [YouTube O'chirish] Kunlik kvota tugadi; qolgan videolar keyingi kvota yangilanishida avtomatik o'chiriladi.`);
        break;
      }
    }
  }

  if (newlyDeleted.length > 0) {
    resetScheduleAndLocalMeta(newlyDeleted, polyglotScheduleManager, onLog);
  }
  state.lastRunAt = new Date().toISOString();
  saveState(state);
  const refreshed = buildDeleteQueue({ pairOverrides });

  return {
    ok: !quotaExceeded && refreshed.remainingCount === 0,
    deletedNow: newlyDeleted.length,
    remainingCount: refreshed.remainingCount,
    totalTargets: refreshed.totalTargets,
    quotaExceeded,
    lastError
  };
}

if (require.main === module) {
  runDuplicateCleanup()
    .then(res => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error(err.message || err);
      process.exit(1);
    });
}

module.exports = {
  QUEUE_PATH,
  STATE_PATH,
  LIVE_DUPLICATE_PAIRS,
  isOldTemplatePolyglotEntry,
  buildDeleteQueue,
  runDuplicateCleanup
};
