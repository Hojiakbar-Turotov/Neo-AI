'use strict';
// main/scripts/delete_non_educational_youtube_videos.js
// Kanaldagi ta'limiy (til o'rganish) bo'lmagan eski o'yin/shaxmat/mem/fizika/tibbiyot videolarini
// hamda bo'sh P0D jonli efirlarni kvotaga ehtiyotkor tarzda bosqichma-bosqich o'chiradi.
// QAT'IY HIMOYA: Barcha N-Dars video darsliklari hamda Turk tili o'qish/lug'at/hikoya darslari SAQLANADI.

const fs = require('fs');
const path = require('path');
const { google } = require('../node_modules/googleapis');

const MAIN_DIR = path.resolve(__dirname, '..');
const QUEUE_PATH = path.join(MAIN_DIR, 'output', 'non_edu_delete_queue.json');
const STATE_PATH = path.join(MAIN_DIR, 'output', 'non_edu_delete_state.json');
const YT_DELETE_STATE_PATH = path.join(MAIN_DIR, 'output', 'youtube_delete_state.json');

const EMPTY_P0D_IDS = new Set(['mhIdYQcB7Po', '-yVP1NJoltg', 'V8NvXco6qcQ']);

const TURKISH_READING_SAFE_EXACT = new Set([
  'çikolata',
  'türkiye',
  'i̇lk yardım',
  'ilk yardım',
  'miras',
  'türkiye coğrafyası',
  'truva atı',
  'ressam ve çocuk',
  'adalar',
  'türk bilezikleri',
  'bir yıldız hikayesi: elvis presley',
  'paris',
  'türkiye’nin ilk akıllı evi',
  'türkiye\'nin ilk akıllı evi',
  'safranbolu evleri',
  'doğum günü hediyesi',
  'sinema',
  'i̇ş ve zaman',
  'iş ve zaman',
  'basın-yayının önemi',
  'aile',
  'i̇letişim araçları',
  'iletişim araçları',
  'sultanahmet camisi',
  'i̇nsan ve sevgi',
  'insan ve sevgi',
  'kelebeğin ömrü',
  'moda tasarımı',
  'shrek',
  'si̇gara ve sağilik',
  'sigara ve sağilik',
  'sağlık ve spor',
  'ori̇gami̇',
  'origami',
  'sonbahar',
  'türkiye’de spor',
  'türkiye\'de spor',
  'bir film anısı',
  'gazeteler',
  'rüstem amca',
  'yasemi̇n`i̇n çi̇çekleri̇',
  'yasemin\'in çiçekleri',
  'gürültü',
  'çocuk eğitimi',
  'anadolu’da düğün',
  'anadolu\'da düğün',
  'kediler',
  'unutkanlık',
  'büyük süpriz',
  'havra sokağı',
  'kış tatili',
  'yolculuk',
  'bir yılbaşı günü',
  'hediye',
  'fatma hanım',
  'çiftliğimiz',
  'turk tilida lug\'at',
  'turk tilida lug\'at 2 qism'
]);

function normalizeTitle(str) {
  return String(str || '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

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

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function classifyChannelVideo(v) {
  const title = String(v.title || '').trim();
  const norm = normalizeTitle(title);
  const id = String(v.id || '').trim();
  const dur = String(v.duration || '');
  const privacy = String(v.privacy || 'public');

  // 1. P0D bo'sh efirlar (eng ustuvor)
  if (EMPTY_P0D_IDS.has(id) || (dur === 'P0D' && /efirda|jonli\s*efir/i.test(title))) {
    return { action: 'DELETE', priority: 1, category: 'empty_p0d_stream', reason: 'Bo\'sh P0D jonli efir' };
  }

  // 2. QAT'IY SAQLANADIGAN TA'LIMIY DARSLAR (hech qachon o'chirilmaydi!)
  if (/\d+\s*-\s*dars\b/i.test(title) || /türkçe\s+\d+\.\s*ders/i.test(title)) {
    return { action: 'KEEP', priority: 99, category: 'structured_lesson', reason: 'Rasmiy til darsi (N-Dars)' };
  }
  if (
    TURKISH_READING_SAFE_EXACT.has(norm) ||
    /turk\s*tilida\s*lug|türkçe.*hik[âa]ye|türkçe.*dinleme|turk\s*tilini\s*tinglab/i.test(title)
  ) {
    return { action: 'KEEP', priority: 99, category: 'turkish_reading_lesson', reason: 'Turk tili o\'qish/lug\'at/hikoya darsi' };
  }

  // 3. ANIQ TA'LIMIY BO'LMAGAN (NON-EDU) KATEGORIYALAR
  const pBase = privacy === 'public' ? 2 : 3;
  if (/command\s*&\s*conquer|generals?\s*(?:ffa|zero)|sinner\s*pro\s*turniri|usa\s*vs\s*gla|sortpuz|simple\s*chess|simple\s*game|#chess\b/i.test(title)) {
    return { action: 'DELETE', priority: pBase, category: 'gaming_chess', reason: 'O\'yin / Shaxmat / Stream (til o\'rganish emas)' };
  }
  if (/#memeedit|#memes\b|#meme\b|#aivideo|#effects\b|#football\b/i.test(title)) {
    return { action: 'DELETE', priority: pBase, category: 'memes_entertainment', reason: 'Mem / Effekt / Futbol qisqa videosi' };
  }
  if (/\bct\s*scan\b|\bmsct\b/i.test(title)) {
    return { action: 'DELETE', priority: pBase, category: 'medical_offniche', reason: 'Tibbiy CT Scan (til o\'rganishga aloqasiz)' };
  }
  if (/\bfizika\b|\bjdpu\b|jizzax\s+davlat|chertov|kinematika|mundareja|milliy\s+sertifikat|hanifa\s+ustoz|egamqulova|fm\s*105\.5|tilalova|ta[’'`]lim\s+va\s+taraqqiyot/i.test(title)) {
    return { action: 'DELETE', priority: pBase, category: 'physics_tv_archive', reason: 'Eski fizika / JDPU / TV-radio lavha' };
  }

  // Noma'lum video bo'lsa XAVFSIZLIK UCHUN SAQLAYMIZ
  return { action: 'KEEP', priority: 99, category: 'unclassified_safe_keep', reason: 'Noma\'lum sarlavha — ehtiyotkorlik uchun saqlandi' };
}

async function fetchAllChannelVideos(youtube) {
  const chRes = await youtube.channels.list({ part: 'snippet,statistics,contentDetails', mine: true });
  const ch = chRes.data.items?.[0];
  if (!ch) throw new Error('Kanal topilmadi');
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
        title: v.snippet?.title || '',
        publishedAt: v.snippet?.publishedAt || '',
        duration: v.contentDetails?.duration || '',
        uploadStatus: v.status?.uploadStatus || '',
        privacy: v.status?.privacyStatus || 'public',
        views: Number(v.statistics?.viewCount || 0)
      });
    }
  }
  return { channelStats: ch.statistics, videos };
}

function recordIntoGlobalDeleteState(item, outcome = 'deleted') {
  const gState = loadJson(YT_DELETE_STATE_PATH, { deletedIds: {}, notFoundIds: {}, lastRunAt: null, lastError: null });
  if (!gState.deletedIds) gState.deletedIds = {};
  if (!gState.notFoundIds) gState.notFoundIds = {};
  const rec = {
    videoId: item.id,
    title: item.title,
    reason: `non_educational:${item.category}`,
    at: new Date().toISOString()
  };
  if (outcome === 'not_found') {
    gState.notFoundIds[item.id] = rec;
  } else {
    gState.deletedIds[item.id] = rec;
  }
  gState.lastRunAt = new Date().toISOString();
  saveJson(YT_DELETE_STATE_PATH, gState);
}

async function runNonEduCleanupStep(options = {}) {
  const dryRun = Boolean(options.dryRun);
  const maxDeletes = Number(options.maxDeletes || 120);
  const refreshQueue = Boolean(options.refreshQueue);
  const onLog = typeof options.onLog === 'function' ? options.onLog : console.log;

  const state = loadJson(STATE_PATH, {
    deletedIds: {},
    notFoundIds: {},
    lastRunAt: null,
    lastQuotaExceededAt: null,
    completedAll: false
  });
  if (!state.deletedIds) state.deletedIds = {};
  if (!state.notFoundIds) state.notFoundIds = {};

  const youtube = getYoutubeClient();
  let queueDoc = loadJson(QUEUE_PATH, null);

  if (dryRun || refreshQueue || !queueDoc || !Array.isArray(queueDoc.deleteQueue)) {
    const { channelStats, videos } = await fetchAllChannelVideos(youtube);
    const keepList = [];
    const deleteQueue = [];

    for (const v of videos) {
      const cls = classifyChannelVideo(v);
      const entry = {
        id: v.id,
        title: v.title,
        privacy: v.privacy,
        duration: v.duration,
        views: v.views,
        category: cls.category,
        priority: cls.priority,
        reason: cls.reason
      };
      if (cls.action === 'DELETE') {
        deleteQueue.push(entry);
      } else {
        keepList.push(entry);
      }
    }

    deleteQueue.sort((a, b) => (a.priority - b.priority) || (b.views - a.views));

    queueDoc = {
      generatedAt: new Date().toISOString(),
      totalChannelVideos: videos.length,
      channelVideoCountStat: channelStats?.videoCount,
      keepCount: keepList.length,
      deleteCount: deleteQueue.length,
      categorySummary: deleteQueue.reduce((acc, x) => {
        acc[x.category] = (acc[x.category] || 0) + 1;
        return acc;
      }, {}),
      keepCategorySummary: keepList.reduce((acc, x) => {
        acc[x.category] = (acc[x.category] || 0) + 1;
        return acc;
      }, {}),
      deleteQueue,
      keepSampleTurkish: keepList.filter(k => k.category === 'turkish_reading_lesson').map(k => ({ id: k.id, title: k.title }))
    };
    saveJson(QUEUE_PATH, queueDoc);
  }

  const pending = queueDoc.deleteQueue.filter(item => !state.deletedIds[item.id] && !state.notFoundIds[item.id]);
  if (dryRun) {
    return {
      dryRun: true,
      totalChannelVideos: queueDoc.totalChannelVideos,
      keepCount: queueDoc.keepCount,
      keepCategorySummary: queueDoc.keepCategorySummary,
      deleteTotal: queueDoc.deleteCount,
      pendingCount: pending.length,
      categorySummary: queueDoc.categorySummary,
      sampleDeletes: pending.slice(0, 20),
      keepTurkishReadingCount: (queueDoc.keepSampleTurkish || []).length,
      keepTurkishReadingSample: (queueDoc.keepSampleTurkish || []).slice(0, 15)
    };
  }

  if (pending.length === 0) {
    state.completedAll = true;
    state.lastRunAt = new Date().toISOString();
    saveJson(STATE_PATH, state);
    return {
      completedAll: true,
      deletedNow: 0,
      alreadyGone: 0,
      remaining: 0
    };
  }

  let deletedNow = 0;
  let alreadyGone = 0;
  let quotaExceeded = false;
  let lastError = null;

  for (const item of pending) {
    if (deletedNow >= maxDeletes) break;
    try {
      await youtube.videos.delete({ id: item.id });
      state.deletedIds[item.id] = {
        ...item,
        deletedAt: new Date().toISOString()
      };
      recordIntoGlobalDeleteState(item, 'deleted');
      deletedNow++;
      state.lastRunAt = new Date().toISOString();
      saveJson(STATE_PATH, state);
      onLog(`🗑️ [Non-Edu Cleanup] (${deletedNow}) [${item.category}] ${item.id} | ${item.title}`);
      await new Promise(r => setTimeout(r, 250));
    } catch (err) {
      const code = err?.code || err?.response?.status;
      const msg = String(err?.message || err);
      if (code === 404 || /videoNotFound|not found/i.test(msg)) {
        state.notFoundIds[item.id] = { ...item, at: new Date().toISOString() };
        recordIntoGlobalDeleteState(item, 'not_found');
        alreadyGone++;
        saveJson(STATE_PATH, state);
      } else if (code === 403 && /quota/i.test(msg)) {
        quotaExceeded = true;
        lastError = msg;
        state.lastQuotaExceededAt = new Date().toISOString();
        onLog(`⏸️ [Non-Edu Cleanup] YouTube kunlik kvota tugadi. Qolgani kvota yangilanganda avtomatik davom etadi.`);
        break;
      } else {
        lastError = `${code}: ${msg}`;
        onLog(`⚠️ [Non-Edu Cleanup] Xato (${item.id}): ${lastError}`);
        break;
      }
    }
  }

  const remaining = queueDoc.deleteQueue.filter(item => !state.deletedIds[item.id] && !state.notFoundIds[item.id]).length;
  state.completedAll = remaining === 0;
  state.lastRunAt = new Date().toISOString();
  saveJson(STATE_PATH, state);

  return {
    completedAll: state.completedAll,
    deletedNow,
    alreadyGone,
    totalDeletedSoFar: Object.keys(state.deletedIds).length,
    remaining,
    quotaExceeded,
    lastError
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const refreshQueue = args.includes('--refresh');
  const maxArg = args.find(a => a.startsWith('--max='));
  const maxDeletes = maxArg ? Number(maxArg.split('=')[1]) : 120;

  runNonEduCleanupStep({ dryRun, refreshQueue, maxDeletes })
    .then(res => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error('❌ Non-edu cleanup failed:', err.message || err);
      process.exit(1);
    });
}

module.exports = {
  runNonEduCleanupStep,
  classifyChannelVideo,
  QUEUE_PATH,
  STATE_PATH
};
