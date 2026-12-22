'use strict';
// main/scripts/cleanup_broken_and_legacy_youtube.js
// 6 ta buzilgan (P0D/uploaded) dars + 34 ta eski shablonli (Pre-Studio-Pro v3) Polyglot 2+ darsni (jami 40 ta)
// YouTube kanaldan o'chirish, Drive _Cluster_Sync/youtube_upload_locks.json va lokal metadatalarni tozalash.

const fs = require('fs');
const path = require('path');
const { google } = require('../node_modules/googleapis');
const { GDriveBackupManager } = require('../gdrive_backup');

const MAIN_DIR = path.resolve(__dirname, '..');
const DELETE_STATE_PATH = path.join(MAIN_DIR, 'output', 'youtube_delete_state.json');
const DELETE_QUEUE_PATH = path.join(MAIN_DIR, 'output', 'youtube_delete_queue.json');
const CLEANUP_REPORT_PATH = path.join(MAIN_DIR, 'output', 'youtube_cleanup_v6_report.json');

const TARGET_VIDEOS = [
  // 1) 6 ta buzilgan (P0D, uploadStatus: uploaded, 0 views) ta'limiy video
  { videoId: 'NXnle7LwGVc', lessonId: 'polyglot-english-lesson-002', course: 'english', lessonNumber: 2, reason: 'broken_p0d_uploaded', title: "Ingliz tili 0 dan (A1) | 2-Dars" },
  { videoId: '8Q_BW7Msvsw', lessonId: 'rus-lesson-67', course: 'russian', lessonNumber: 67, reason: 'broken_p0d_uploaded', title: "Rus Tili 0 dan | 67-Dars" },
  { videoId: 'GczUnbxjt_w', lessonId: 'rus-lesson-57', course: 'russian', lessonNumber: 57, reason: 'broken_p0d_uploaded', title: "Rus Tili 0 dan | 57-Dars" },
  { videoId: '2IY2_bkFq2A', lessonId: 'lesson-99', course: 'turkish', lessonNumber: 99, reason: 'broken_p0d_uploaded', title: "TÖMER Imtihoni 2026 | 99-Dars" },
  { videoId: 'VWeILbSWOMY', lessonId: 'polyglot-polish-lesson-001', course: 'polish', lessonNumber: 1, reason: 'broken_p0d_uploaded', title: "Polyak tili 0 dan | 1-Dars" },
  { videoId: 'p52r1t_JDYQ', lessonId: 'polyglot-vietnamese-lesson-001', course: 'vietnamese', lessonNumber: 1, reason: 'broken_p0d_uploaded', title: "Vyetnam tili 0 dan | 1-Dars" },

  // 2) 34 ta eski shablonli (Pre-Studio-Pro v3) Polyglot 2+ dars (Venger 2-dars tcpeuA8ggFo va Rumin 2-dars EulEYd-Hkg0 SAQLANADI)
  // Ingliz tili (11 ta)
  { videoId: 'VFbhsHbvgOg', lessonId: 'polyglot-english-lesson-013', course: 'english', lessonNumber: 13, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 13-Dars" },
  { videoId: 'qWy3EWyxwEc', lessonId: 'polyglot-english-lesson-017', course: 'english', lessonNumber: 17, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 17-Dars" },
  { videoId: 'PQO3Ux7Zu6c', lessonId: 'polyglot-english-lesson-018', course: 'english', lessonNumber: 18, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 18-Dars" },
  { videoId: 'JFxZ8J_qCCg', lessonId: 'polyglot-english-lesson-019', course: 'english', lessonNumber: 19, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 19-Dars" },
  { videoId: 'tNWAN5jd3aw', lessonId: 'polyglot-english-lesson-020', course: 'english', lessonNumber: 20, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 20-Dars" },
  { videoId: 'jXwFCKZ6VJs', lessonId: 'polyglot-english-lesson-021', course: 'english', lessonNumber: 21, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 21-Dars" },
  { videoId: 'QnSPId-rOmw', lessonId: 'polyglot-english-lesson-022', course: 'english', lessonNumber: 22, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 22-Dars" },
  { videoId: 'QFnqjL8PKC8', lessonId: 'polyglot-english-lesson-023', course: 'english', lessonNumber: 23, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 23-Dars" },
  { videoId: 'r-qaJiFrEi0', lessonId: 'polyglot-english-lesson-025', course: 'english', lessonNumber: 25, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 25-Dars" },
  { videoId: '8kNsUnVlSBU', lessonId: 'polyglot-english-lesson-026', course: 'english', lessonNumber: 26, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 26-Dars" },
  { videoId: 'a8lWhz4sh-I', lessonId: 'polyglot-english-lesson-027', course: 'english', lessonNumber: 27, reason: 'legacy_pre_studio_pro', title: "Ingliz tili 0 dan (A1) | 27-Dars" },

  // Xitoy tili (9 ta)
  { videoId: 'qbDWEUfjKH8', lessonId: 'polyglot-chinese-lesson-003', course: 'chinese', lessonNumber: 3, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 3-Dars" },
  { videoId: 'EVGbdbSzvd8', lessonId: 'polyglot-chinese-lesson-004', course: 'chinese', lessonNumber: 4, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 4-Dars" },
  { videoId: 'iASOekTThs8', lessonId: 'polyglot-chinese-lesson-005', course: 'chinese', lessonNumber: 5, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 5-Dars" },
  { videoId: 'zTYeyvDVVKo', lessonId: 'polyglot-chinese-lesson-006', course: 'chinese', lessonNumber: 6, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 6-Dars" },
  { videoId: 'cAuT9BVwT78', lessonId: 'polyglot-chinese-lesson-007', course: 'chinese', lessonNumber: 7, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 7-Dars" },
  { videoId: 'pjalP4JmkPU', lessonId: 'polyglot-chinese-lesson-008', course: 'chinese', lessonNumber: 8, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 8-Dars" },
  { videoId: 'LFY0to8L0EQ', lessonId: 'polyglot-chinese-lesson-009', course: 'chinese', lessonNumber: 9, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 9-Dars" },
  { videoId: 'U9X-RJVYUpE', lessonId: 'polyglot-chinese-lesson-010', course: 'chinese', lessonNumber: 10, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 10-Dars" },
  { videoId: 'GRcJAEkyQrY', lessonId: 'polyglot-chinese-lesson-011', course: 'chinese', lessonNumber: 11, reason: 'legacy_pre_studio_pro', title: "Xitoy tili 0 dan (A1) | 11-Dars" },

  // Boshqa 14 til 2-darslari (14 ta)
  { videoId: 'OG__bY5LXh4', lessonId: 'polyglot-finnish-lesson-002', course: 'finnish', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Fin tili 0 dan (A1) | 2-Dars" },
  { videoId: '_ydoADF5U9o', lessonId: 'polyglot-danish-lesson-002', course: 'danish', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Daniya tili 0 dan (A1) | 2-Dars" },
  { videoId: 'kxNaKomKh7s', lessonId: 'polyglot-norwegian-lesson-002', course: 'norwegian', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Norveg tili 0 dan (A1) | 2-Dars" },
  { videoId: 'N2vSr0hxTBE', lessonId: 'polyglot-swedish-lesson-002', course: 'swedish', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Shved tili 0 dan (A1) | 2-Dars" },
  { videoId: 'Bbx1MBXVyrg', lessonId: 'polyglot-dutch-lesson-002', course: 'dutch', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Niderland (Golland) 0 dan (A1) | 2-Dars" },
  { videoId: 'WGwJyNs2AUw', lessonId: 'polyglot-portuguese-lesson-002', course: 'portuguese', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Portugal tili 0 dan (A1) | 2-Dars" },
  { videoId: 'v2e0MpFbFCg', lessonId: 'polyglot-tajik-lesson-002', course: 'tajik', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Tojik tili 0 dan (A1) | 2-Dars" },
  { videoId: 'qVL3rr_skQU', lessonId: 'polyglot-bosnian-lesson-002', course: 'bosnian', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Bosniya tili 0 dan (A1) | 2-Dars" },
  { videoId: '0H9xKt2hpVk', lessonId: 'polyglot-japanese-lesson-002', course: 'japanese', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Yapon tili 0 dan (A1) | 2-Dars" },
  { videoId: '8e3CoslCva0', lessonId: 'polyglot-greek-lesson-002', course: 'greek', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Grek tili 0 dan (A1) | 2-Dars" },
  { videoId: 'dkkMXAasfdc', lessonId: 'polyglot-polish-lesson-002', course: 'polish', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Polyak tili 0 dan (A1) | 2-Dars" },
  { videoId: 'CzzNFD5BN8g', lessonId: 'polyglot-dari-lesson-002', course: 'dari', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Dariy tili 0 dan (A1) | 2-Dars" },
  { videoId: '6tVpwn431jo', lessonId: 'polyglot-azerbaijani-lesson-002', course: 'azerbaijani', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Ozarbayjon tili 0 dan (A1) | 2-Dars" },
  { videoId: 'lpdINTJIA-0', lessonId: 'polyglot-persian-lesson-002', course: 'persian', lessonNumber: 2, reason: 'legacy_pre_studio_pro', title: "Fors tili 0 dan (A1) | 2-Dars" }
];

function getYoutubeClient() {
  const secrets = JSON.parse(fs.readFileSync(path.join(MAIN_DIR, 'client_secrets.json'), 'utf8'));
  const creds = secrets.installed || secrets.web;
  const tokensPath = path.join(MAIN_DIR, 'youtube_tokens.json');
  const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
  const auth = new google.auth.OAuth2(creds.client_id, creds.client_secret, creds.redirect_uris[0]);
  auth.setCredentials(tokens);
  auth.on('tokens', (nt) => {
    try {
      const merged = { ...tokens, ...nt, updatedAtMs: Date.now() };
      fs.writeFileSync(tokensPath, JSON.stringify(merged, null, 2), 'utf8');
    } catch (e) {}
  });
  return google.youtube({ version: 'v3', auth });
}

function loadJson(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {}
  return fallback;
}

function resetLocalMetadata(lessonId) {
  if (!lessonId) return false;
  const metaPath = path.join(MAIN_DIR, 'output', `video_metadata_${lessonId}.json`);
  if (!fs.existsSync(metaPath)) return false;
  try {
    const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    m.publishedToYoutube = false;
    m.youtubeVideoId = null;
    m.youtubeUrl = null;
    m.studioProRequired = true;
    fs.writeFileSync(metaPath, JSON.stringify(m, null, 2), 'utf8');
    return true;
  } catch (e) {
    return false;
  }
}

async function scanLiveChannel(youtube) {
  const chRes = await youtube.channels.list({ part: 'snippet,statistics,contentDetails', mine: true });
  const ch = chRes.data.items[0];
  const uploadsId = ch.contentDetails.relatedPlaylists.uploads;
  const allIds = [];
  let pageToken = undefined;
  do {
    const pl = await youtube.playlistItems.list({ part: 'contentDetails', playlistId: uploadsId, maxResults: 50, pageToken });
    for (const item of pl.data.items || []) allIds.push(item.contentDetails.videoId);
    pageToken = pl.data.nextPageToken;
  } while (pageToken);

  const videos = [];
  for (let i = 0; i < allIds.length; i += 50) {
    const batch = allIds.slice(i, i + 50);
    const vRes = await youtube.videos.list({ part: 'snippet,contentDetails,statistics,status', id: batch.join(',') });
    for (const v of vRes.data.items || []) {
      videos.push({
        id: v.id,
        title: v.snippet.title,
        publishedAt: v.snippet.publishedAt,
        duration: v.contentDetails.duration,
        uploadStatus: v.status.uploadStatus,
        privacy: v.status.privacyStatus,
        views: Number(v.statistics.viewCount || 0)
      });
    }
  }
  return { channelStats: ch.statistics, videos };
}

async function main() {
  const youtube = getYoutubeClient();
  const state = loadJson(DELETE_STATE_PATH, { deletedIds: {}, notFoundIds: {}, lastRunAt: null, lastError: null });
  if (!state.deletedIds) state.deletedIds = {};
  if (!state.notFoundIds) state.notFoundIds = {};

  let deletedNow = 0;
  let alreadyGone = 0;
  let metaResetCount = 0;
  let quotaExceeded = false;
  let errorMsg = null;
  const processedTargets = [];

  for (const t of TARGET_VIDEOS) {
    if (state.deletedIds[t.videoId] || state.notFoundIds[t.videoId]) {
      processedTargets.push(t);
      continue;
    }
    try {
      await youtube.videos.delete({ id: t.videoId });
      state.deletedIds[t.videoId] = {
        ...t,
        deletedAt: new Date().toISOString()
      };
      deletedNow++;
      processedTargets.push(t);
      if (resetLocalMetadata(t.lessonId)) metaResetCount++;
      console.log(`DELETED ${t.videoId} (${t.lessonId}) [${t.reason}]`);
    } catch (err) {
      const code = err?.code || err?.response?.status;
      const msg = String(err?.message || '');
      if (code === 404 || /videoNotFound|not found/i.test(msg)) {
        state.notFoundIds[t.videoId] = { ...t, checkedAt: new Date().toISOString() };
        alreadyGone++;
        processedTargets.push(t);
        if (resetLocalMetadata(t.lessonId)) metaResetCount++;
        console.log(`NOT_FOUND_ALREADY_GONE ${t.videoId} (${t.lessonId})`);
      } else if (code === 403 && /quota/i.test(msg)) {
        quotaExceeded = true;
        errorMsg = msg;
        console.log(`QUOTA_EXCEEDED_STOP after deleting ${deletedNow}`);
        break;
      } else {
        errorMsg = msg;
        console.log(`ERROR_DELETING ${t.videoId}: ${msg}`);
      }
    }
  }

  state.lastRunAt = new Date().toISOString();
  state.lastError = errorMsg;
  fs.mkdirSync(path.dirname(DELETE_STATE_PATH), { recursive: true });
  fs.writeFileSync(DELETE_STATE_PATH, JSON.stringify(state, null, 2), 'utf8');

  const remaining = TARGET_VIDEOS.filter(t => !state.deletedIds[t.videoId] && !state.notFoundIds[t.videoId]);
  const queueDoc = {
    generatedAt: new Date().toISOString(),
    totalTargets: TARGET_VIDEOS.length,
    remainingCount: remaining.length,
    deletedCount: Object.keys(state.deletedIds).length + Object.keys(state.notFoundIds).length,
    targets: TARGET_VIDEOS,
    remaining
  };
  fs.writeFileSync(DELETE_QUEUE_PATH, JSON.stringify(queueDoc, null, 2), 'utf8');

  // Google Drive _Cluster_Sync/youtube_upload_locks.json dan o'chirilgan darslar qulfini tozalash
  let driveLocksRemoved = 0;
  let driveLocksReleaseErrors = null;
  try {
    const gd = new GDriveBackupManager();
    if (gd.drive) {
      const locksDoc = await gd.readClusterJson('youtube_upload_locks.json');
      if (locksDoc && locksDoc.uploads) {
        const deletedVidSet = new Set(Object.keys(state.deletedIds));
        const processedLessonIds = new Set(processedTargets.map(x => x.lessonId));
        for (const [lid, entry] of Object.entries(locksDoc.uploads)) {
          if (processedLessonIds.has(lid) || (entry && deletedVidSet.has(entry.youtubeVideoId))) {
            delete locksDoc.uploads[lid];
            driveLocksRemoved++;
          }
        }
        if (driveLocksRemoved > 0) {
          locksDoc.updatedAt = new Date().toISOString();
          locksDoc.cleanedBy = 'cleanup_broken_and_legacy_youtube';
          await gd.writeClusterJson('youtube_upload_locks.json', locksDoc);
        }
      }
    }
  } catch (gdErr) {
    driveLocksReleaseErrors = gdErr.message;
  }

  // O'chirishdan keyin jonli YouTube kanal holatini tekshirish
  let postScan = null;
  if (!quotaExceeded) {
    try {
      const live = await scanLiveChannel(youtube);
      const liveIds = new Set(live.videos.map(v => v.id));
      const leftoverTargets = TARGET_VIDEOS.filter(t => liveIds.has(t.videoId)).map(t => t.videoId);
      const brokenEdu = live.videos.filter(v => /(\d+)\s*-\s*dars/i.test(v.title) && (v.uploadStatus !== 'processed' || v.duration === 'P0D'));
      postScan = {
        totalLiveVideos: live.videos.length,
        channelStats: live.channelStats,
        leftoverTargetIds: leftoverTargets,
        brokenEduRemaining: brokenEdu.map(v => ({ id: v.id, title: v.title, duration: v.duration, uploadStatus: v.uploadStatus }))
      };
    } catch (scanErr) {
      postScan = { scanError: scanErr.message };
    }
  }

  const report = {
    ok: !quotaExceeded && remaining.length === 0,
    totalTargets: TARGET_VIDEOS.length,
    deletedNow,
    alreadyGone,
    remainingCount: remaining.length,
    metaResetCount,
    driveLocksRemoved,
    driveLocksReleaseErrors,
    quotaExceeded,
    errorMsg,
    postScan
  };
  fs.writeFileSync(CLEANUP_REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  console.log('CLEANUP_REPORT:', JSON.stringify(report, null, 2));
}

main().catch(err => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
