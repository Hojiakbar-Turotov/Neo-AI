// main/scripts/fix_channel_seo_and_metadata.js
// Non-destructive YouTube Channel SEO Branding & Video Timestamp / Metadata Repair Script
// Qat'iy qoida: Hech bir video o'chirilmaydi va yashirilmaydi (private qilinmaydi). Faqat branding va metadata tuzatiladi.

const fs = require('fs');
const path = require('path');
const { google } = require('../node_modules/googleapis');
const { YouTubeUploader } = require('../youtube-uploader');

const STATE_PATH = path.join(__dirname, '..', 'output', 'metadata_repair_state.json');
const NON_EDU_QUEUE_PATH = path.join(__dirname, '..', 'output', 'non_edu_delete_queue.json');
const YT_DELETE_STATE_PATH = path.join(__dirname, '..', 'output', 'youtube_delete_state.json');

function loadSkipVideoIds() {
  const skip = new Set();
  try {
    if (fs.existsSync(NON_EDU_QUEUE_PATH)) {
      const q = JSON.parse(fs.readFileSync(NON_EDU_QUEUE_PATH, 'utf8'));
      for (const item of (q.deleteQueue || [])) {
        if (item && item.id) skip.add(item.id);
      }
    }
  } catch (e) {}
  try {
    if (fs.existsSync(YT_DELETE_STATE_PATH)) {
      const ds = JSON.parse(fs.readFileSync(YT_DELETE_STATE_PATH, 'utf8'));
      Object.keys(ds.deletedIds || {}).forEach(id => skip.add(id));
      Object.keys(ds.notFoundIds || {}).forEach(id => skip.add(id));
    }
  } catch (e) {}
  return skip;
}

function parseIsoDurationSec(iso) {
  const m = String(iso || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return 0;
  return (parseInt(m[1] || '0', 10) * 3600) + (parseInt(m[2] || '0', 10) * 60) + parseInt(m[3] || '0', 10);
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function repairDescription(desc, actualDurationSec) {
  if (!desc) return { changed: false, text: desc };
  let next = String(desc);
  let changed = false;

  if (/SHAFQONLIK/i.test(next)) {
    next = next.replace(/SHAFQONLIK/gi, 'SHAFFOFLIK');
    changed = true;
  }

  if (actualDurationSec >= 15) {
    const lineRe = /^(\s*)(\d{1,2}):(\d{2})(\s*[-–—]\s*.*)$/gm;
    const matches = [];
    let m;
    while ((m = lineRe.exec(next)) !== null) {
      matches.push(parseInt(m[2], 10) * 60 + parseInt(m[3], 10));
    }
    if (matches.length > 0) {
      const maxTs = Math.max(...matches);
      const safeCap = Math.max(10, actualDurationSec - 8);
      if (maxTs > safeCap) {
        const scale = maxTs > 0 ? (safeCap / maxTs) : 1;
        let lastAssigned = -1;
        next = next.replace(lineRe, (_full, indent, mm, ss, rest) => {
          const origSec = parseInt(mm, 10) * 60 + parseInt(ss, 10);
          const nextSec = origSec === 0 ? 0 : Math.min(safeCap, Math.max(lastAssigned + 1, Math.round(origSec * scale)));
          lastAssigned = origSec === 0 ? 0 : nextSec;
          return `${indent}${formatMMSS(nextSec)}${rest}`;
        });
        changed = true;
      }
    }
  }

  return { changed, text: next.slice(0, 5000) };
}

async function runRepair(options = {}) {
  const maxRepairsPerRun = Number(options.maxRepairsPerRun || 70);
  const skipVideoIds = loadSkipVideoIds();
  const uploader = new YouTubeUploader();
  if (!uploader.isConnected()) {
    throw new Error('YouTube OAuth token topilmadi.');
  }

  let state = { seoUpdatedAt: null, repairedVideoIds: {}, duplicatePairs: [] };
  try {
    if (fs.existsSync(STATE_PATH)) {
      state = { ...state, ...JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')) };
    }
  } catch (e) {}
  if (!state.repairedVideoIds) state.repairedVideoIds = {};

  const saveState = () => {
    try {
      fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
      fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
    } catch (e) {}
  };

  const youtube = google.youtube({ version: 'v3', auth: uploader.oauth2Client });

  // 1. Kanal Branding SEO yangilash
  const chRes = await youtube.channels.list({
    part: ['snippet', 'brandingSettings', 'contentDetails'],
    mine: true
  });
  const channel = chRes.data.items?.[0];
  if (!channel) throw new Error('Kanal topilmadi');

  const targetDescription =
    "Hojiakbar Turatov — 77 Jahon Tillari Akademiyasi!\n\n" +
    "Ushbu rasmiy ta'limiy kanalda o'zbek tilida so'zlashuvchilar uchun dunyoning 77 ta tilini (Rus tili, Turk tili, Ingliz tili, Arab tili, Nemis tili, Xitoy tili, Koreys tili, Qozoq tili, Fors tili va boshqalar) noldan mukammal darajagacha (A1 dan C2 gacha) o'rganish bo'yicha tizimli video darsliklar taqdim etiladi.\n\n" +
    "Har bir dars tarkibida:\n" +
    "- Ona tilida so'zlashuvchi diktor (Dual-Voice TTS) talaffuzi va fonetik tahlil\n" +
    "- Kunlik muhim so'zlar, real hayotiy dialoglar va grammatik qoidalar\n" +
    "- Bilimni mustahkamlash uchun interaktiv mini-test va madaniy eslatmalar\n\n" +
    "Telegram kanal: https://t.me/all_lessons_for_you\n" +
    "Savol-javob guruhi: https://t.me/all_lessons_for_u";

  const targetKeywords =
    '"ingliz tili" "rus tili" "turk tili" "arab tili" "nemis tili" "xitoy tili" "koreys tili" poliglot "chet tillari" "online darslar" "hojiakbar turatov"';

  const curBranding = (channel.brandingSettings && channel.brandingSettings.channel) || {};
  let seoUpdated = false;
  let seoError = null;
  if (
    !curBranding.description ||
    curBranding.description.trim().length < 120 ||
    !curBranding.keywords ||
    !curBranding.keywords.toLowerCase().includes('hojiakbar')
  ) {
    // Muhim: YouTube Data API brandingSettings.channel ichida read-only 'title' va '>' / '<' belgisini qabul qilmaydi!
    const cleanChannelBranding = {
      description: targetDescription.replace(/[<>]/g, ''),
      keywords: targetKeywords,
      country: curBranding.country || 'TR'
    };
    try {
      await youtube.channels.update({
        part: ['brandingSettings'],
        requestBody: {
          id: channel.id,
          brandingSettings: {
            channel: cleanChannelBranding
          }
        }
      });
      seoUpdated = true;
      state.seoUpdatedAt = new Date().toISOString();
      state.seoLastError = null;
      saveState();
      console.log('SEO brandingSettings muvaffaqiyatli yangilandi.');
    } catch (seoErr) {
      seoError = (seoErr.response && seoErr.response.data ? JSON.stringify(seoErr.response.data) : null) || seoErr.message || String(seoErr);
      state.seoLastError = seoError;
      saveState();
      console.warn('SEO branding yangilashda ogohlantirish:', seoError);
    }
  }

  // 2. Barcha videolarni yuklash
  const uploadsId = channel.contentDetails?.relatedPlaylists?.uploads;
  const playlistIds = [];
  let nextPageToken = null;
  do {
    const pl = await youtube.playlistItems.list({
      part: ['contentDetails', 'snippet'],
      playlistId: uploadsId,
      maxResults: 50,
      pageToken: nextPageToken || undefined
    });
    for (const it of (pl.data.items || [])) {
      if (it.contentDetails?.videoId) {
        playlistIds.push(it.contentDetails.videoId);
      }
    }
    nextPageToken = pl.data.nextPageToken;
  } while (nextPageToken);

  const videos = [];
  for (let i = 0; i < playlistIds.length; i += 50) {
    const batch = playlistIds.slice(i, i + 50);
    const vr = await youtube.videos.list({
      part: ['snippet', 'contentDetails', 'status'],
      id: batch.join(',')
    });
    videos.push(...(vr.data.items || []));
  }

  // 3. Jonli kanal dublikatlarini aniqlash (faqat hisobot uchun — HECH NARSANI O'CHIRMAYDI!)
  const byTitleKey = new Map();
  for (const v of videos) {
    const rawT = v.snippet?.title || '';
    if (!rawT || rawT === 'Deleted video' || rawT === 'Private video') continue;
    const key = rawT.toLowerCase().replace(/[^a-z0-9\u0400-\u04ff]+/gi, ' ').trim();
    const list = byTitleKey.get(key) || [];
    list.push({ id: v.id, title: rawT, publishedAt: v.snippet?.publishedAt, privacy: v.status?.privacyStatus });
    byTitleKey.set(key, list);
  }
  const duplicatePairs = [];
  for (const [k, list] of byTitleKey.entries()) {
    if (list.length > 1) {
      duplicatePairs.push({ normalizedTitle: k, items: list });
    }
  }
  state.duplicatePairs = duplicatePairs;
  saveState();

  // 4. Tavsifidagi SHAFQONLIK yozuvi yoki muddatdan oshib ketgan timestamp larni tuzatish
  let patchedCount = 0;
  let remainingMismatches = 0;
  let quotaExceeded = false;
  for (const v of videos) {
    if (skipVideoIds.has(v.id)) continue;
    if (v.status?.privacyStatus !== 'public') continue;
    if (state.repairedVideoIds[v.id]) continue;
    const durSec = parseIsoDurationSec(v.contentDetails?.duration);
    const rep = repairDescription(v.snippet?.description || '', durSec);
    if (!rep.changed) continue;
    if (quotaExceeded || patchedCount >= maxRepairsPerRun) {
      remainingMismatches++;
      continue;
    }
    try {
      await youtube.videos.update({
        part: ['snippet'],
        requestBody: {
          id: v.id,
          snippet: {
            title: v.snippet.title,
            description: rep.text,
            tags: v.snippet.tags || [],
            categoryId: v.snippet.categoryId || '27',
            defaultLanguage: v.snippet.defaultLanguage || 'uz',
            defaultAudioLanguage: v.snippet.defaultAudioLanguage || 'uz'
          }
        }
      });
      state.repairedVideoIds[v.id] = { at: new Date().toISOString(), durationSec: durSec };
      patchedCount++;
      saveState();
      await new Promise(r => setTimeout(r, 250));
    } catch (updErr) {
      const msg = String(updErr?.message || updErr);
      console.warn(`Video ${v.id} yangilashda to'xtadi:`, msg);
      if (/quota/i.test(msg)) {
        quotaExceeded = true;
        remainingMismatches++;
      }
    }
  }

  state.remainingMismatches = remainingMismatches;
  state.lastRunAt = new Date().toISOString();
  saveState();
  return {
    totalVideos: videos.length,
    seoUpdated,
    seoError,
    duplicatePairsCount: duplicatePairs.length,
    duplicatePairs,
    patchedCount,
    remainingMismatches,
    quotaExceeded
  };
}

if (require.main === module) {
  runRepair()
    .then(res => {
      console.log(JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error(err.message);
      process.exit(1);
    });
}

module.exports = { runRepair, parseIsoDurationSec, repairDescription };
