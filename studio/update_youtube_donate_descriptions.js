// update_youtube_donate_descriptions.js
// YouTube kanalidagi tahrirlash mumkin bo'lgan barcha videolarning tavsifiga (description)
// https://taps.so/hojiakbarturatov donat havolasini kvota xavfsizligi bilan qo'shuvchi modul.

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
const { YouTubeUploader } = require('./youtube-uploader');
const { getTelegramConfig, resolveDonateLinks } = require('./telegram_bot');

const STATE_FILE = path.join(__dirname, 'youtube_donate_updated.json');

function sanitizeYtField(text) {
  if (!text) return '';
  return String(text)
    .replace(/<--/g, '←')
    .replace(/-->/g, '→')
    .replace(/<-/g, '←')
    .replace(/->/g, '→')
    .replace(/</g, '‹')
    .replace(/>/g, '›');
}

function truncateUtf8Bytes(str, maxBytes) {
  let s = String(str || '');
  if (Buffer.byteLength(s, 'utf8') <= maxBytes) return s;
  while (s.length > 0 && Buffer.byteLength(s, 'utf8') > maxBytes) {
    s = s.slice(0, Math.max(0, s.length - 25));
  }
  return s.trimEnd();
}

function loadDonateUpdateState() {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        parsed.updatedIds = parsed.updatedIds || {};
        return parsed;
      }
    }
  } catch (e) {}
  return { updatedIds: {}, lastRunAt: null, lastSummary: null };
}

function saveDonateUpdateState(state) {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (e) {}
}

function hasDonateUrl(description, donateUrl) {
  const d = String(description || '').toLowerCase();
  const target = String(donateUrl || 'https://taps.so/hojiakbarturatov').toLowerCase();
  return d.includes('taps.so/hojiakbarturatov') || d.includes('taps.uz/hojiakbarturatov') || d.includes(target);
}

function isEducationalVideo(title, description) {
  const text = `${title || ''} ${description || ''}`.toLowerCase();
  return /(\bdars|\btil|turk|rus\b|ingliz|arab|koreys|xitoy|nemis|fransuz|ispan|yapon|fors|italyan|polyglot|alifbo|grammatika|lug'at|so'zlashuv|lesson)/i.test(text);
}

function injectDonateIntoDescription(originalDesc, donateUrl, tgCfg) {
  const cleanOrig = sanitizeYtField(originalDesc || '');
  if (hasDonateUrl(cleanOrig, donateUrl)) {
    return { changed: false, description: cleanOrig };
  }

  const chUser = String(tgCfg?.channelUsername || 'all_lessons_for_you').replace(/^@/, '');
  const grUser = String(tgCfg?.groupUsername || 'all_lessons_for_u').replace(/^@/, '');
  const botUser = String(tgCfg?.botUsername || 'alllessons_bot').replace(/^@/, '');

  const donateLine = `💛 Loyihani Qo'llab-quvvatlash (Donat): ${donateUrl}`;
  const fullBlock = [
    '---------------------------------------------------',
    donateLine,
    `📢 Telegram Darslar Kanali: https://t.me/${chUser}`,
    `💬 Savol-javob Guruhi: https://t.me/${grUser}`,
    `🤖 Telegram Bot (Jadval & Donat): https://t.me/${botUser}`
  ].join('\n');

  let updated = cleanOrig;

  // 1-holat: Tavsifda allaqachon Telegram bloki bor, lekin donat qatori yo'q
  if (updated.includes(`t.me/${chUser}`) || updated.includes(`t.me/${botUser}`)) {
    const lines = updated.split('\n');
    let inserted = false;
    const outLines = [];
    for (let i = 0; i < lines.length; i++) {
      outLines.push(lines[i]);
      if (!inserted && (lines[i].includes(`t.me/${botUser}`) || lines[i].includes(`t.me/${grUser}`))) {
        // Agar keyingi qatorda bot bo'lsa, botdan keyin qo'yamiz
        if (lines[i].includes(`t.me/${grUser}`) && lines[i + 1] && lines[i + 1].includes(`t.me/${botUser}`)) {
          continue;
        }
        outLines.push(donateLine);
        inserted = true;
      }
    }
    if (!inserted) {
      outLines.push(donateLine);
    }
    updated = outLines.join('\n');
  } else {
    // 2-holat: AI Disclosure bloki bo'lsa, undan oldin joylashtiramiz
    const aiMarkerIdx = updated.indexOf('ℹ️ MUALLIFLIK HUQUQI VA SHAFFOFLIK');
    const sepBeforeAi = aiMarkerIdx > 0 ? updated.lastIndexOf('---------------------------------------------------', aiMarkerIdx) : -1;
    const insertPos = sepBeforeAi >= 0 ? sepBeforeAi : aiMarkerIdx;

    if (insertPos > 0) {
      const head = updated.slice(0, insertPos).trimEnd();
      const tail = updated.slice(insertPos).trimStart();
      updated = `${head}\n\n${fullBlock}\n\n${tail}`;
    } else {
      updated = updated.trimEnd() ? `${updated.trimEnd()}\n\n${fullBlock}` : fullBlock;
    }
  }

  // YouTube snippet.description UTF-8 bayt limiti: 5000 bayt
  if (Buffer.byteLength(updated, 'utf8') > 4950) {
    const suffix = `\n\n${fullBlock}`;
    const suffixBytes = Buffer.byteLength(suffix, 'utf8');
    const trimmedBase = truncateUtf8Bytes(cleanOrig, Math.max(500, 4920 - suffixBytes));
    updated = `${trimmedBase}${suffix}`;
  }

  return { changed: true, description: updated };
}

async function runYoutubeDonateDescriptionBatch({
  maxUpdates = 95,
  delayMs = 350,
  dryRun = false,
  uploader = null,
  onLog = console.log
} = {}) {
  const ytUploader = uploader || new YouTubeUploader();
  if (!ytUploader.isConnected()) {
    return { success: false, error: 'YouTube OAuth ulanmagan' };
  }

  const tgCfg = getTelegramConfig();
  const links = resolveDonateLinks(tgCfg);
  const donateUrl = links.primaryUzUrl || 'https://taps.so/hojiakbarturatov';
  const state = loadDonateUpdateState();

  const youtube = google.youtube({ version: 'v3', auth: ytUploader.oauth2Client });

  // 1. Kanaldagi barcha videolarni uploads pleylistidan olish (~9-10 kvota birligi)
  const fullVideos = [];
  try {
    const chRes = await youtube.channels.list({ part: ['contentDetails'], mine: true });
    const uploadsPlaylistId = chRes.data?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsPlaylistId) {
      return { success: false, error: 'Uploads pleylisti topilmadi' };
    }

    const videoIds = [];
    let nextPageToken = null;
    do {
      const plRes = await youtube.playlistItems.list({
        part: ['contentDetails'],
        playlistId: uploadsPlaylistId,
        maxResults: 50,
        pageToken: nextPageToken || undefined
      });
      for (const item of (plRes.data?.items || [])) {
        const vid = item.contentDetails?.videoId;
        if (vid && !videoIds.includes(vid)) videoIds.push(vid);
      }
      nextPageToken = plRes.data?.nextPageToken || null;
    } while (nextPageToken);

    // 2. Har 50 tadan videos.list orqali to'liq snippet, status va ko'rishlar sonini olish (~9 kvota birligi)
    for (let i = 0; i < videoIds.length; i += 50) {
      const chunk = videoIds.slice(i, i + 50);
      const vRes = await youtube.videos.list({
        part: ['snippet', 'status', 'statistics'],
        id: chunk
      });
      for (const v of (vRes.data?.items || [])) {
        fullVideos.push(v);
      }
    }
  } catch (listErr) {
    const msg = String(listErr?.message || listErr);
    if (/quota|dailyLimitExceeded/i.test(msg)) {
      onLog(`⚠️ [YouTube Donat] Kunlik YouTube API kvotasi band (soat 13:00 da yangilangach avtomatik davom etadi).`);
      return {
        success: true,
        stoppedByQuota: true,
        updatedInThisBatch: 0,
        remainingMissing: state.lastSummary?.remainingMissing ?? null,
        checkedAt: new Date().toISOString()
      };
    }
    throw listErr;
  }

  let alreadyHasDonate = 0;
  let uneditableCount = 0;
  const candidates = [];

  for (const v of fullVideos) {
    const vid = v.id;
    const snip = v.snippet || {};
    const stat = v.status || {};

    if (stat.uploadStatus && !['processed', 'uploaded'].includes(stat.uploadStatus)) {
      uneditableCount++;
      continue;
    }

    if (hasDonateUrl(snip.description, donateUrl)) {
      alreadyHasDonate++;
      if (!state.updatedIds[vid]) {
        state.updatedIds[vid] = { at: new Date().toISOString(), mode: 'existing' };
      }
      continue;
    }

    const edu = isEducationalVideo(snip.title, snip.description);
    const views = parseInt(v.statistics?.viewCount || '0', 10) || 0;
    const pubMs = snip.publishedAt ? new Date(snip.publishedAt).getTime() : 0;

    candidates.push({
      video: v,
      edu,
      views,
      pubMs
    });
  }

  // Avval ta'limiy darslar, so'ngra ko'p ko'rilgan va yangi videolar
  candidates.sort((a, b) => {
    if (a.edu !== b.edu) return a.edu ? -1 : 1;
    if (b.views !== a.views) return b.views - a.views;
    return b.pubMs - a.pubMs;
  });

  let updatedCount = 0;
  let failedCount = 0;
  let stoppedByQuota = false;
  const errors = [];
  const sampleUpdated = [];

  const targetSlice = candidates.slice(0, Math.max(0, Number(maxUpdates) || 0));

  for (const item of targetSlice) {
    const v = item.video;
    const vid = v.id;
    const snip = v.snippet || {};
    const { changed, description } = injectDonateIntoDescription(snip.description, donateUrl, tgCfg);
    if (!changed) {
      alreadyHasDonate++;
      continue;
    }

    const safeTitle = truncateUtf8Bytes(sanitizeYtField(snip.title || 'Dars'), 100) || 'Dars';
    const updateSnippet = {
      title: safeTitle,
      description,
      categoryId: String(snip.categoryId || '27')
    };
    if (Array.isArray(snip.tags) && snip.tags.length > 0) {
      updateSnippet.tags = snip.tags.map(t => sanitizeYtField(t)).filter(Boolean);
    }
    if (snip.defaultLanguage) updateSnippet.defaultLanguage = snip.defaultLanguage;
    if (snip.defaultAudioLanguage) updateSnippet.defaultAudioLanguage = snip.defaultAudioLanguage;

    if (dryRun) {
      updatedCount++;
      if (sampleUpdated.length < 5) sampleUpdated.push({ id: vid, title: safeTitle });
      continue;
    }

    try {
      await youtube.videos.update({
        part: ['snippet'],
        requestBody: {
          id: vid,
          snippet: updateSnippet
        }
      });
      updatedCount++;
      state.updatedIds[vid] = {
        at: new Date().toISOString(),
        title: safeTitle,
        edu: item.edu
      };
      if (sampleUpdated.length < 8) {
        sampleUpdated.push({ id: vid, title: safeTitle, views: item.views });
      }
      if (updatedCount % 15 === 0) {
        saveDonateUpdateState(state);
        onLog(`💛 [YouTube Donat] ${updatedCount}/${targetSlice.length} ta video tavsifi yangilandi...`);
      }
    } catch (err) {
      const msg = String(err?.message || err);
      const reason = err?.errors?.[0]?.reason || '';
      if (/quota|dailyLimitExceeded/i.test(msg) || /quotaExceeded|dailyLimitExceeded/i.test(reason)) {
        stoppedByQuota = true;
        onLog(`⚠️ [YouTube Donat] Kunlik API kvota chegarasiga yetildi (${updatedCount} ta yangilangach to'xtatildi, qolganlari keyingi avto-siklda davom etadi).`);
        break;
      }
      failedCount++;
      errors.push({ id: vid, title: safeTitle, error: msg });
    }

    if (delayMs > 0) {
      await new Promise(r => setTimeout(r, delayMs));
    }
  }

  const remainingMissing = Math.max(0, candidates.length - updatedCount);
  const summary = {
    success: true,
    dryRun,
    donateUrl,
    totalChannelVideos: fullVideos.length,
    alreadyHasDonate: alreadyHasDonate + updatedCount,
    hadDonateBeforeRun: alreadyHasDonate,
    updatedInThisBatch: updatedCount,
    remainingMissing,
    uneditableCount,
    failedCount,
    stoppedByQuota,
    sampleUpdated,
    errors: errors.slice(0, 10),
    checkedAt: new Date().toISOString()
  };

  if (!dryRun) {
    state.lastRunAt = summary.checkedAt;
    state.lastSummary = summary;
    saveDonateUpdateState(state);
  }

  return summary;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const maxArg = args.find(a => a.startsWith('--max='));
  const maxUpdates = maxArg ? parseInt(maxArg.split('=')[1], 10) : 95;

  runYoutubeDonateDescriptionBatch({ maxUpdates, dryRun })
    .then(res => {
      console.log('YT_DONATE_BATCH_RESULT:', JSON.stringify(res, null, 2));
      process.exit(0);
    })
    .catch(err => {
      console.error('YT_DONATE_BATCH_ERROR:', err);
      process.exit(1);
    });
}

module.exports = {
  runYoutubeDonateDescriptionBatch,
  loadDonateUpdateState,
  hasDonateUrl,
  injectDonateIntoDescription
};
