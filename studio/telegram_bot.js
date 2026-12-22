// main/telegram_bot.js
// Telegram Kanal avto-post, Muhokama Guruhi va Donat tizimlari bilan 24/7 ishlovchi bot moduli

const fs = require('fs');
const path = require('path');
const https = require('https');

const CONFIG_PATH = path.join(__dirname, 'telegram_config.json');
const POSTED_LOCAL_PATH = path.join(__dirname, 'telegram_posted.json');

function getTelegramConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch (e) {}
  return {
    enabled: false,
    autoPostOnUpload: false,
    botToken: '',
    botUsername: 'alllessons_bot',
    channelId: '-1005881293319',
    channelUsername: 'all_lessons_for_you',
    groupId: '-1005808487237',
    groupUsername: 'all_lessons_for_u',
    youtubeChannelUrl: 'https://www.youtube.com/@hojiakbarturatov',
    donateLinks: { tirikchilik: '', tapsUz: '', tribute: '', buyMeACoffee: '', patreon: '', paymeClick: '' },
    updatedAtMs: 0
  };
}

function saveTelegramConfig(patch = {}, updatedBy = 'master') {
  const cur = getTelegramConfig();
  const safePatch = { ...patch };
  // Bo'sh yuborilgan majburiy maydonlar mavjud token/ID larni o'chirib yubormasligi uchun
  ['botToken', 'botUsername', 'channelId', 'channelUsername', 'groupId', 'groupUsername', 'youtubeChannelUrl'].forEach((k) => {
    if (safePatch[k] === undefined || safePatch[k] === null || String(safePatch[k]).trim() === '') {
      delete safePatch[k];
    } else {
      safePatch[k] = String(safePatch[k]).trim();
    }
  });
  const nextDonate = {
    ...(cur.donateLinks || {}),
    ...(patch.donateLinks || {})
  };
  ['tirikchilik', 'tapsUz', 'tribute', 'buyMeACoffee', 'patreon', 'paymeClick'].forEach((k) => {
    if (nextDonate[k]) nextDonate[k] = String(nextDonate[k]).trim();
    else nextDonate[k] = '';
  });
  const merged = {
    ...cur,
    ...safePatch,
    donateLinks: nextDonate,
    updatedAtMs: patch.updatedAtMs || Date.now(),
    updatedBy
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

function tgApiRequest(botToken, method, payload = null, timeoutMs = 25000) {
  return new Promise((resolve, reject) => {
    if (!botToken) return reject(new Error('Telegram Bot Token kiritilmagan'));
    const bodyStr = payload ? JSON.stringify(payload) : null;
    const req = https.request({
      hostname: 'api.telegram.org',
      port: 443,
      path: `/bot${botToken}/${method}`,
      method: payload ? 'POST' : 'GET',
      family: 4, // IPv4 majburiy (IPv6 timeout oldini olish)
      timeout: timeoutMs,
      headers: bodyStr ? {
        'Content-Type': 'application/json; charset=UTF-8',
        'Content-Length': Buffer.byteLength(bodyStr)
      } : {}
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve(parsed);
        } catch (e) {
          reject(new Error(`Telegram JSON xato: ${data.slice(0, 150)}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error(`Telegram ${method} timeout (${timeoutMs}ms)`)));
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

function tgMultipartRequest(botToken, method, fields = {}, fileField = 'photo', filePath = null, contentType = 'image/png', timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    if (!botToken || !filePath || !fs.existsSync(filePath)) {
      return reject(new Error('Bot token yoki rasm fayli topilmadi'));
    }
    const boundary = `----TgPolyglotBoundary${Date.now()}${Math.floor(Math.random() * 1000)}`;
    const chunks = [];
    for (const [name, val] of Object.entries(fields || {})) {
      if (val === undefined || val === null) continue;
      chunks.push(Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${val}\r\n`,
        'utf8'
      ));
    }

    const fileName = path.basename(filePath);
    const fileBuf = fs.readFileSync(filePath);
    chunks.push(Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fileField}"; filename="${fileName}"\r\nContent-Type: ${contentType}\r\n\r\n`,
      'utf8'
    ));
    chunks.push(fileBuf);
    chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));

    const fullBody = Buffer.concat(chunks);
    const req = https.request({
      hostname: 'api.telegram.org',
      port: 443,
      path: `/bot${botToken}/${method}`,
      method: 'POST',
      family: 4,
      timeout: timeoutMs,
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': fullBody.length
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`Telegram ${method} JSON xato: ${data.slice(0, 150)}`));
        }
      });
    });
    req.on('timeout', () => req.destroy(new Error(`Telegram ${method} timeout`)));
    req.on('error', reject);
    req.write(fullBody);
    req.end();
  });
}

function tgSendPhotoMultipart(botToken, chatId, photoPath, caption, replyMarkup) {
  return tgMultipartRequest(botToken, 'sendPhoto', {
    chat_id: String(chatId),
    caption,
    parse_mode: 'HTML',
    reply_markup: replyMarkup ? JSON.stringify(replyMarkup) : undefined
  }, 'photo', photoPath, 'image/png', 30000);
}

function tgSendDocumentMultipart(botToken, chatId, docPath, caption, replyMarkup) {
  return tgMultipartRequest(botToken, 'sendDocument', {
    chat_id: String(chatId),
    caption,
    parse_mode: 'HTML',
    reply_markup: replyMarkup ? JSON.stringify(replyMarkup) : undefined
  }, 'document', docPath, 'application/pdf', 45000);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function isValidHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\/.+/i.test(url.trim());
}

function normalizeHttpUrl(raw) {
  const v = String(raw || '').trim();
  return isValidHttpUrl(v) ? v : '';
}

function canonicalTapsKey(url) {
  return String(url || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?(tirikchilik\.uz|taps\.uz|taps\.so)\//, 'taps/')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

function resolveDonateLinks(cfg = {}) {
  const d = (cfg && cfg.donateLinks) || {};
  const tapsUz = normalizeHttpUrl(d.tapsUz) || normalizeHttpUrl(d.tirikchilik) || 'https://taps.uz/hojiakbarturatov';
  return {
    primaryUzUrl: tapsUz,
    distinctTapsUz: '',
    paymeClick: '',
    tribute: '',
    buyMeACoffee: '',
    patreon: '',
    botUsername: String(cfg.botUsername || 'alllessons_bot').replace(/^@/, '')
  };
}

function buildDonateRows(cfg) {
  const links = resolveDonateLinks(cfg);
  const rows = [];
  const row1 = [];
  if (links.primaryUzUrl) row1.push({ text: '🇺🇿 Taps.uz (Donat)', url: links.primaryUzUrl });
  if (links.botUsername) {
    row1.push({ text: '⭐ Telegram Stars', url: `https://t.me/${links.botUsername}?start=donate` });
  }
  if (row1.length > 0) rows.push(row1);
  return rows;
}

function getDonateStats() {
  const donLogPath = path.join(__dirname, 'telegram_donations.json');
  let list = [];
  try {
    if (fs.existsSync(donLogPath)) {
      const parsed = JSON.parse(fs.readFileSync(donLogPath, 'utf8'));
      if (Array.isArray(parsed)) list = parsed;
    }
  } catch (e) {}
  const starsDonations = list.filter(x => String(x?.currency || '').toUpperCase() === 'XTR');
  const totalStars = starsDonations.reduce((acc, x) => acc + (Number(x?.amount) || 0), 0);
  return {
    count: list.length,
    totalStars,
    recent: list.slice(-10).reverse()
  };
}

function loadLocalPostedMap() {
  try {
    if (fs.existsSync(POSTED_LOCAL_PATH)) {
      return JSON.parse(fs.readFileSync(POSTED_LOCAL_PATH, 'utf8'));
    }
  } catch (e) {}
  return { posts: {} };
}

function saveLocalPostedMap(mapObj) {
  try {
    fs.writeFileSync(POSTED_LOCAL_PATH, JSON.stringify(mapObj, null, 2), 'utf8');
  } catch (e) {}
}

async function syncTelegramPostedWithDrive(gdriveBackup) {
  const localMap = loadLocalPostedMap();
  if (!localMap.posts) localMap.posts = {};
  if (!gdriveBackup || !gdriveBackup.drive) return localMap;
  try {
    const remoteDoc = (await gdriveBackup.readClusterJson('telegram_posted.json')) || { posts: {} };
    const remotePosts = remoteDoc.posts || {};
    let changedLocal = false;
    let changedRemote = false;

    for (const [k, v] of Object.entries(remotePosts)) {
      if (v && v.messageId && !localMap.posts[k]) {
        localMap.posts[k] = v;
        changedLocal = true;
      }
    }
    for (const [k, v] of Object.entries(localMap.posts)) {
      if (v && v.messageId && !remotePosts[k]) {
        remotePosts[k] = v;
        changedRemote = true;
      }
    }
    if (changedLocal) saveLocalPostedMap(localMap);
    if (changedRemote) {
      await gdriveBackup.writeClusterJson('telegram_posted.json', { posts: remotePosts });
    }
  } catch (e) {}
  return localMap;
}

async function syncTelegramConfigWithDrive(gdriveBackup, forcePush = false) {
  if (!gdriveBackup || !gdriveBackup.drive) return getTelegramConfig();
  try {
    await syncTelegramPostedWithDrive(gdriveBackup);
    const localCfg = getTelegramConfig();
    const remote = await gdriveBackup.readClusterJson('telegram_config.json');
    if (!forcePush && remote && (remote.updatedAtMs || 0) > (localCfg.updatedAtMs || 0) + 1500) {
      return saveTelegramConfig(remote, remote.updatedBy || 'drive_sync');
    }
    await gdriveBackup.writeClusterJson('telegram_config.json', localCfg);
    return localCfg;
  } catch (e) {
    return getTelegramConfig();
  }
}

async function postLessonToTelegramChannel({ lesson, videoId, thumbPath = null, gdriveBackup = null, broadcastLog = console.log }) {
  const cfg = getTelegramConfig();
  if (!cfg.enabled || !cfg.autoPostOnUpload || !cfg.botToken || !cfg.channelId) {
    return { skipped: true, reason: 'telegram_disabled_or_missing_config' };
  }
  const lessonId = lesson?.lessonId || lesson?.id || videoId;
  const resolvedCourse = lesson?.course || (String(lessonId).startsWith('rus-') ? 'russian' : 'turkish');
  const videoUrl = `https://youtu.be/${videoId}`;

  // 1. Duplikat postga qarshi tekshiruv (lokal + Drive _Cluster_Sync/telegram_posted.json)
  const localMap = loadLocalPostedMap();
  if (!localMap.posts) localMap.posts = {};
  const existingLocal = localMap.posts[lessonId];
  if (existingLocal && existingLocal.messageId && (!existingLocal.videoId || existingLocal.videoId === videoId)) {
    return { skipped: true, reason: 'already_posted_local', entry: existingLocal };
  }

  let remoteDoc = null;
  if (gdriveBackup && gdriveBackup.drive) {
    try {
      remoteDoc = (await gdriveBackup.readClusterJson('telegram_posted.json')) || { posts: {} };
      const existingRemote = remoteDoc.posts && remoteDoc.posts[lessonId];
      if (existingRemote && existingRemote.messageId && (!existingRemote.videoId || existingRemote.videoId === videoId)) {
        localMap.posts[lessonId] = existingRemote;
        saveLocalPostedMap(localMap);
        return { skipped: true, reason: 'already_posted_drive', entry: existingRemote };
      }
    } catch (e) {}
  }

  const courseName = lesson.courseName || (resolvedCourse === 'russian' ? 'Rus tili' : (resolvedCourse === 'turkish' ? 'Turk tili' : resolvedCourse));
  const flag = lesson.flag || (resolvedCourse === 'russian' ? '🇷🇺' : (resolvedCourse === 'turkish' ? '🇹🇷' : '🌍'));
  const lNum = lesson.lessonNumber || lesson.round || '';
  const rawTitle = lesson.youtubeTitle || lesson.title || `${courseName} ${lNum}-Dars`;
  const tagCourse = String(resolvedCourse || 'polyglot').replace(/[^a-zA-Z0-9_]/g, '');

  const links = resolveDonateLinks(cfg);
  const donateMainUrl = links.primaryUzUrl || 'https://taps.uz/hojiakbarturatov';
  const captionLines = [
    `${flag} <b>${escapeHtml(rawTitle)}</b>`,
    '',
    `📚 Kurs: <b>${escapeHtml(courseName)}</b>${lNum ? ` • <b>${lNum}-dars</b>` : ''}`,
    `🎬 Full HD video dars YouTube kanalga joylandi!`,
    '',
    `👉 <a href="${videoUrl}">YouTube'da tomosha qilish</a>`,
    `💬 Savollar va muhokama: @${cfg.groupUsername || 'all_lessons_for_u'}`,
    `💛 Loyihani qo'llab-quvvatlash (Donat): <a href="${escapeHtml(donateMainUrl)}">${escapeHtml(donateMainUrl)}</a>`,
    '',
    `#${tagCourse} #TilOrganish #AllLessons`
  ];
  const caption = captionLines.join('\n').slice(0, 1020);

  const inlineKeyboard = [
    [
      { text: '▶️ YouTube\'da Tomosha Qilish', url: videoUrl },
      ...(lNum ? [{ text: '📄 Bepul PDF Konspekt', url: `https://t.me/${links.botUsername || 'alllessons_bot'}?start=pdf_${resolvedCourse}_${lNum}` }] : [])
    ],
    ...buildDonateRows(cfg)
  ];
  const replyMarkup = { inline_keyboard: inlineKeyboard };

  // Och muqovani topish (avval diskdan, bo'lmasa Google Drive'dan)
  let chosenThumb = (thumbPath && fs.existsSync(thumbPath)) ? thumbPath : null;
  if (!chosenThumb && resolvedCourse && lNum) {
    const pad3 = String(lNum).padStart(3, '0');
    const lightName = `thumb_light_${resolvedCourse}_${pad3}.png`;
    const candidate = path.join(__dirname, 'output', lightName);
    if (!fs.existsSync(candidate) && gdriveBackup && gdriveBackup.drive && gdriveBackup.restoreFile) {
      await gdriveBackup.restoreFile(lightName, candidate, resolvedCourse).catch(() => {});
    }
    if (fs.existsSync(candidate) && fs.statSync(candidate).size > 5000) {
      chosenThumb = candidate;
    } else if (lesson.thumbnailFile) {
      const fb = path.join(__dirname, 'output', lesson.thumbnailFile);
      if (fs.existsSync(fb) && fs.statSync(fb).size > 5000) chosenThumb = fb;
    }
  }

  let tgRes = null;
  if (chosenThumb) {
    try {
      tgRes = await tgSendPhotoMultipart(cfg.botToken, cfg.channelId, chosenThumb, caption, replyMarkup);
    } catch (e) {
      tgRes = null;
    }
  }
  if (!tgRes || !tgRes.ok) {
    tgRes = await tgApiRequest(cfg.botToken, 'sendMessage', {
      chat_id: cfg.channelId,
      text: `${caption}\n\n🔗 ${videoUrl}`,
      parse_mode: 'HTML',
      disable_web_page_preview: false,
      reply_markup: replyMarkup
    });
  }

  if (!tgRes || !tgRes.ok) {
    throw new Error(tgRes?.description || 'Telegram post xatosi');
  }

  const record = {
    lessonId,
    videoId,
    videoUrl,
    channelId: cfg.channelId,
    messageId: tgRes.result?.message_id || null,
    postedBy: 'master',
    postedAt: new Date().toISOString()
  };
  localMap.posts[lessonId] = record;
  saveLocalPostedMap(localMap);
  if (gdriveBackup && gdriveBackup.drive) {
    try {
      const nextRemote = remoteDoc || (await gdriveBackup.readClusterJson('telegram_posted.json')) || { posts: {} };
      if (!nextRemote.posts) nextRemote.posts = {};
      nextRemote.posts[lessonId] = record;
      await gdriveBackup.writeClusterJson('telegram_posted.json', nextRemote);
    } catch (e) {}
  }

  broadcastLog(`📢 [Telegram] Yangi dars kanalga joylandi: ${rawTitle} (msgId: ${record.messageId})`);
  return { success: true, ...record };
}

async function recordTelegramPost({ lessonId, videoId, messageId = null, postedBy = 'mobile', gdriveBackup = null }) {
  if (!lessonId && !videoId) return { skipped: true };
  const cfg = getTelegramConfig();
  const key = lessonId || videoId;
  const localMap = loadLocalPostedMap();
  if (!localMap.posts) localMap.posts = {};
  const record = {
    lessonId: key,
    videoId: videoId || '',
    videoUrl: videoId ? `https://youtu.be/${videoId}` : '',
    channelId: cfg.channelId,
    messageId: messageId || (localMap.posts[key] && localMap.posts[key].messageId) || 'posted',
    postedBy,
    postedAt: new Date().toISOString()
  };
  localMap.posts[key] = record;
  saveLocalPostedMap(localMap);
  if (gdriveBackup && gdriveBackup.drive) {
    try {
      const remoteDoc = (await gdriveBackup.readClusterJson('telegram_posted.json')) || { posts: {} };
      if (!remoteDoc.posts) remoteDoc.posts = {};
      remoteDoc.posts[key] = record;
      await gdriveBackup.writeClusterJson('telegram_posted.json', remoteDoc);
    } catch (e) {}
  }
  return { success: true, record };
}

async function sendTestChannelPost({ customText = null, sampleLesson = null, broadcastLog = console.log } = {}) {
  const cfg = getTelegramConfig();
  if (!cfg.botToken || !cfg.channelId) {
    throw new Error('Telegram Bot Token yoki Kanal ID kiritilmagan');
  }
  const donateRows = buildDonateRows(cfg);
  const ytUrl = sampleLesson?.youtubeVideoId
    ? `https://youtu.be/${sampleLesson.youtubeVideoId}`
    : (cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov');
  const text = customText || [
    `🎓 <b>All Lessons — Avtomatik Tizim Faol!</b>`,
    '',
    sampleLesson
      ? `🆕 Oxirgi dars: <b>${escapeHtml(sampleLesson.title || sampleLesson.courseName || 'Video dars')}</b>`
      : `🌍 77 ta til bo'yicha yangi video darslar avtomatik shu kanalga joylab boriladi.`,
    '',
    `▶️ YouTube: <a href="${ytUrl}">Tomosha qilish</a>`,
    `💬 Muhokama guruhi: @${cfg.groupUsername || 'all_lessons_for_u'}`,
    `🤖 24/7 Bot: @${cfg.botUsername || 'alllessons_bot'}`,
    '',
    `#AllLessons #TilOrganish #AvtoPost`
  ].join('\n');

  const tgRes = await tgApiRequest(cfg.botToken, 'sendMessage', {
    chat_id: cfg.channelId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: false,
    reply_markup: {
      inline_keyboard: [
        [{ text: sampleLesson ? '▶️ Oxirgi Darsni Ko\'rish' : '▶️ YouTube Kanal', url: ytUrl }],
        ...donateRows
      ]
    }
  });
  if (!tgRes || !tgRes.ok) {
    throw new Error(tgRes?.description || 'Telegram sinov postini yuborib bo\'lmadi');
  }
  broadcastLog(`📢 [Telegram] Sinov posti kanalga yuborildi (msgId: ${tgRes.result?.message_id || '?'})`);
  return { success: true, messageId: tgRes.result?.message_id || null, channelId: cfg.channelId };
}

class TelegramBotRunner {
  constructor({ broadcastLog = console.log, scheduleManager, russianScheduleManager, polyglotScheduleManager, gdriveBackup } = {}) {
    this.broadcastLog = broadcastLog;
    this.scheduleManager = scheduleManager;
    this.russianScheduleManager = russianScheduleManager;
    this.polyglotScheduleManager = polyglotScheduleManager;
    this.gdriveBackup = gdriveBackup;
    this.isRunning = false;
    this.offset = 0;
    this.commandsRegistered = false;
    this.lastErrorLogAt = 0;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.registerCommands().catch(() => {});
    this.pollLoop();
    this.broadcastLog('🤖 [Telegram Bot] @alllessons_bot 24/7 buyruq va guruh nazoratchisi ishga tushdi.');
  }

  stop() {
    this.isRunning = false;
  }

  async registerCommands() {
    const cfg = getTelegramConfig();
    if (!cfg.botToken || this.commandsRegistered) return;
    const res = await tgApiRequest(cfg.botToken, 'setMyCommands', {
      commands: [
        { command: 'start', description: 'Botni boshlash va tillar kursi haqida' },
        { command: 'pdf', description: 'Darslarning bepul PDF lug\'ati va konspekti' },
        { command: 'darslar', description: 'Oxirgi chiqqan va rejadagi darslar' },
        { command: 'kurslar', description: 'Barcha tillar va YouTube pleylistlari' },
        { command: 'donat', description: 'Loyihani qo\'llab-quvvatlash (Donat)' },
        { command: 'guruh', description: 'Muhokama guruhi va kanal havolasi' },
        { command: 'help', description: 'Yordam va buyruqlar ro\'yxati' }
      ]
    });
    if (res && res.ok) this.commandsRegistered = true;
  }

  async pollLoop() {
    while (this.isRunning) {
      const cfg = getTelegramConfig();
      if (!cfg.enabled || !cfg.botToken) {
        await new Promise(r => setTimeout(r, 10000));
        continue;
      }
      try {
        const res = await tgApiRequest(
          cfg.botToken,
          `getUpdates?offset=${this.offset}&timeout=20&allowed_updates=${encodeURIComponent(JSON.stringify(['message', 'callback_query', 'pre_checkout_query']))}`,
          null,
          30000
        );
        if (res && res.ok && Array.isArray(res.result)) {
          for (const upd of res.result) {
            if (upd.update_id >= this.offset) this.offset = upd.update_id + 1;
            if (upd.pre_checkout_query) await this.handlePreCheckout(upd.pre_checkout_query, cfg);
            else if (upd.callback_query) await this.handleCallbackQuery(upd.callback_query, cfg);
            else if (upd.message) await this.handleMessage(upd.message, cfg);
          }
        } else {
          await new Promise(r => setTimeout(r, 4000));
        }
      } catch (err) {
        const now = Date.now();
        if (now - this.lastErrorLogAt > 120000) {
          this.lastErrorLogAt = now;
          this.broadcastLog(`⚠️ [Telegram Polling] Vaqtinchalik ulanish xatosi: ${err.message}`);
        }
        await new Promise(r => setTimeout(r, 5000));
      }
    }
  }

  async handlePreCheckout(pcq, cfg) {
    if (!pcq || !pcq.id) return;
    await tgApiRequest(cfg.botToken, 'answerPreCheckoutQuery', {
      pre_checkout_query_id: pcq.id,
      ok: true
    }).catch(() => {});
  }

  async handleCallbackQuery(cq, cfg) {
    if (!cq || !cq.id) return;
    const data = String(cq.data || '');
    const mStars = data.match(/^donate_stars_(\d+)$/);
    if (mStars) {
      const amount = Math.min(2500, Math.max(1, parseInt(mStars[1], 10)));
      const targetChatId = cq.message?.chat?.id || cq.from?.id;
      await tgApiRequest(cfg.botToken, 'answerCallbackQuery', {
        callback_query_id: cq.id,
        text: `⭐ ${amount} Telegram Stars hisobi tayyorlanmoqda...`
      }).catch(() => {});
      if (targetChatId) {
        const inv = await tgApiRequest(cfg.botToken, 'sendInvoice', {
          chat_id: targetChatId,
          title: `All Lessons — ${amount} ⭐ Donat`,
          description: '77 ta til bepul video darslari va yangi kurslarni yaratish uchun loyiha rivojiga hissa.',
          payload: `donate_stars_${amount}_${Date.now()}`,
          provider_token: '',
          currency: 'XTR',
          prices: [{ label: `${amount} Telegram Stars`, amount }]
        }).catch(() => null);
        if ((!inv || !inv.ok) && cq.from?.id && cq.from.id !== targetChatId) {
          await tgApiRequest(cfg.botToken, 'sendMessage', {
            chat_id: targetChatId,
            text: `⭐ ${amount} Stars orqali donat qilish uchun @${cfg.botUsername || 'alllessons_bot'} bilan shaxsiy chatga o'ting:`,
            reply_markup: {
              inline_keyboard: [[{ text: '💛 Botda Donat Qilish', url: `https://t.me/${cfg.botUsername || 'alllessons_bot'}?start=donate` }]]
            }
          }).catch(() => {});
        }
      }
      return;
    }
    const mPdfCourse = data.match(/^pdf_course:([a-z0-9_]+)$/);
    if (mPdfCourse) {
      const course = mPdfCourse[1];
      const chatId = cq.message?.chat?.id || cq.from?.id;
      await tgApiRequest(cfg.botToken, 'answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
      if (chatId) {
        const nums = course === 'russian' ? [1, 2, 10, 57, 67, 74] : [1, 2, 3, 5, 10, 20];
        const row1 = nums.slice(0, 3).map(n => ({ text: `📄 ${n}-Dars`, callback_data: `pdf_dl:${course}:${n}` }));
        const row2 = nums.slice(3, 6).map(n => ({ text: `📄 ${n}-Dars`, callback_data: `pdf_dl:${course}:${n}` }));
        await tgApiRequest(cfg.botToken, 'sendMessage', {
          chat_id: chatId,
          text: `📚 <b>${escapeHtml(course.toUpperCase())}</b> kursi uchun PDF dars raqamini tanlang yoki <code>/pdf ${escapeHtml(course)} 15</code> deb yozing:`,
          parse_mode: 'HTML',
          reply_markup: { inline_keyboard: [row1, row2] }
        }).catch(() => {});
      }
      return;
    }

    const mPdfDl = data.match(/^pdf_dl:([a-z0-9_]+):(\d+)$/);
    if (mPdfDl) {
      const chatId = cq.message?.chat?.id || cq.from?.id;
      await tgApiRequest(cfg.botToken, 'answerCallbackQuery', {
        callback_query_id: cq.id,
        text: '⏳ PDF konspekt tayyorlanmoqda...'
      }).catch(() => {});
      if (chatId) {
        await this.sendLessonPdfFlow(chatId, mPdfDl[1], Number(mPdfDl[2]), cfg);
      }
      return;
    }

    await tgApiRequest(cfg.botToken, 'answerCallbackQuery', { callback_query_id: cq.id }).catch(() => {});
  }

  async sendLessonPdfFlow(chatId, courseRaw, lessonNumRaw, cfg) {
    const aliasMap = { rus: 'russian', turk: 'turkish', ingliz: 'english', xitoy: 'chinese', arab: 'arabic', koreys: 'korean' };
    const cleanCourse = aliasMap[String(courseRaw || 'english').toLowerCase().trim()] || String(courseRaw || 'english').toLowerCase().trim();
    const safeNum = Math.max(1, Math.min(200, Math.floor(Number(lessonNumRaw) || 1)));
    try {
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: `⏳ <b>${escapeHtml(cleanCourse)} ${safeNum}-dars</b> uchun PDF lug'at va konspekt tayyorlanmoqda...`,
        parse_mode: 'HTML'
      }).catch(() => {});
      const { generateLessonPdf } = require('./polyglot/lesson_pdf_generator');
      const res = await generateLessonPdf(cleanCourse, safeNum);
      const caption = [
        `📄 <b>${escapeHtml(res.title || `${cleanCourse} ${safeNum}-dars`)}</b>`,
        '',
        `✅ Ichida: Asosiy lug'at + talaffuz, grammatika, keng tarqalgan xatolar, jonli dialog va test kaliti.`,
        '',
        `💛 Agar bepul darslar va PDF konspektlar foydali bo'lsa, loyihani qo'llab-quvvatlang:`
      ].join('\n');
      const replyMarkup = {
        inline_keyboard: [
          ...buildDonateRows(cfg),
          [{ text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' }]
        ]
      };
      await tgSendDocumentMultipart(cfg.botToken, chatId, res.pdfPath, caption, replyMarkup);
    } catch (pdfErr) {
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: `⚠️ PDF tayyorlashda xatolik: ${escapeHtml(pdfErr.message || String(pdfErr))}`,
        parse_mode: 'HTML'
      }).catch(() => {});
    }
  }

  getLiveScheduleSummary() {
    const all = [
      ...(this.scheduleManager?.getSchedule?.() || []),
      ...(this.russianScheduleManager?.getSchedule?.() || []),
      ...(this.polyglotScheduleManager?.getSchedule?.() || [])
    ];
    const published = all
      .filter(s => s.status === 'published' && s.youtubeVideoId && !String(s.youtubeVideoId).startsWith('mock_'))
      .sort((a, b) => (b.scheduledAt || '').localeCompare(a.scheduledAt || ''));
    const upcoming = all
      .filter(s => s.status === 'scheduled' && s.scheduledAt)
      .sort((a, b) => (a.scheduledAt || '').localeCompare(b.scheduledAt || ''));
    return {
      totalPublished: published.length,
      totalScheduled: upcoming.length,
      latestPublished: published.slice(0, 5),
      nextUpcoming: upcoming.slice(0, 3)
    };
  }

  async handleMessage(msg, cfg) {
    const chatId = msg.chat?.id;
    if (!chatId) return;

    // Kanal postlari avtomatik muhokama guruhiga forward bo'lganda bot javob yozib shovqin qilmaydi
    if (msg.is_automatic_forward) return;

    // Telegram Stars orqali muvaffaqiyatli donat qabul qilinganda
    if (msg.successful_payment) {
      const sp = msg.successful_payment;
      const amt = sp.total_amount || 0;
      const donorName = escapeHtml(msg.from?.first_name || 'Do\'stimiz');
      try {
        const donLogPath = path.join(__dirname, 'telegram_donations.json');
        const list = fs.existsSync(donLogPath) ? JSON.parse(fs.readFileSync(donLogPath, 'utf8')) : [];
        list.push({
          userId: msg.from?.id,
          username: msg.from?.username || null,
          name: msg.from?.first_name || null,
          currency: sp.currency,
          amount: amt,
          payload: sp.invoice_payload,
          at: new Date().toISOString()
        });
        fs.writeFileSync(donLogPath, JSON.stringify(list, null, 2), 'utf8');
      } catch (e) {}
      this.broadcastLog(`💛 [Telegram Donat] ${msg.from?.first_name || 'Foydalanuvchi'} tomonidan ${amt} ${sp.currency} donat qabul qilindi!`);
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: `💛 <b>Katta rahmat, ${donorName}!</b>\n\nSizning <b>⭐ ${amt} Telegram Stars</b> ko'maginingiz 77 ta tilda yangi bepul darslar yaratishga sarflanadi!`,
        parse_mode: 'HTML'
      }).catch(() => {});
      return;
    }

    // Yangi a'zolar guruhga kirganda xush kelibsiz xabari
    if (Array.isArray(msg.new_chat_members) && msg.new_chat_members.length > 0) {
      const names = msg.new_chat_members
        .filter(u => !u.is_bot)
        .map(u => escapeHtml(u.first_name || 'Do\'st'));
      if (names.length > 0) {
        const welcome = [
          `👋 Xush kelibsiz, <b>${names.join(', ')}</b>!`,
          '',
          `Bu yerda 77 ta til bo'yicha bepul video darslar va muhokamalar olib boriladi.`,
          `📢 Asosiy darslar kanali: @${cfg.channelUsername || 'all_lessons_for_you'}`,
          `🎥 Barcha darslarni ko'rish uchun /darslar, qo'llab-quvvatlash uchun /donat buyrug'idan foydalaning.`
        ].join('\n');
        await tgApiRequest(cfg.botToken, 'sendMessage', {
          chat_id: chatId,
          text: welcome,
          parse_mode: 'HTML',
          reply_markup: {
            inline_keyboard: [
              [
                { text: '📢 Darslar Kanali', url: `https://t.me/${cfg.channelUsername || 'all_lessons_for_you'}` },
                { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' }
              ]
            ]
          }
        }).catch(() => {});
      }
      return;
    }

    const rawText = (msg.text || '').trim();
    if (!rawText.startsWith('/')) return;
    const cmd = rawText.split(/\s+/)[0].split('@')[0].toLowerCase();
    const arg = rawText.split(/\s+/).slice(1).join(' ').trim().toLowerCase();

    if (cmd === '/start' && /^pdf_([a-z0-9_]+)_(\d+)$/i.test(arg)) {
      const pm = arg.match(/^pdf_([a-z0-9_]+)_(\d+)$/i);
      await this.sendLessonPdfFlow(chatId, pm[1], Number(pm[2]), cfg);
      return;
    }

    if (cmd === '/pdf' || (cmd === '/start' && arg === 'pdf')) {
      const mArgs = arg.replace(/^pdf\s*/i, '').trim().match(/^([a-z0-9_]+)\s+(\d+)$/i);
      if (mArgs) {
        await this.sendLessonPdfFlow(chatId, mArgs[1], Number(mArgs[2]), cfg);
        return;
      }
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: `📄 <b>Bepul PDF Lug'at va Konspektlar</b>\n\nQaysi til darsi kerak? Quyidagi tillardan tanlang yoki to'g'ridan-to'g'ri yozing:\nMasalan: <code>/pdf english 2</code> yoki <code>/pdf russian 74</code>`,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '🇬🇧 Ingliz tili', callback_data: 'pdf_course:english' },
              { text: '🇷🇺 Rus tili', callback_data: 'pdf_course:russian' }
            ],
            [
              { text: '🇹🇷 Turk tili', callback_data: 'pdf_course:turkish' },
              { text: '🇨🇳 Xitoy tili', callback_data: 'pdf_course:chinese' }
            ],
            [
              { text: '🇸🇦 Arab tili', callback_data: 'pdf_course:arabic' },
              { text: '🇰🇷 Koreys tili', callback_data: 'pdf_course:korean' }
            ]
          ]
        }
      }).catch(() => {});
      return;
    }

    if (cmd === '/donat' || cmd === '/donate' || (cmd === '/start' && arg === 'donate')) {
      const donateRows = [];
      const links = resolveDonateLinks(cfg);
      if (links.primaryUzUrl) donateRows.push([{ text: '🇺🇿 Taps.uz / Tirikchilik (Uzcard / Humo / Payme / Click)', url: links.primaryUzUrl }]);
      if (links.distinctTapsUz) donateRows.push([{ text: '💳 Taps.uz (Qo\'shimcha havola)', url: links.distinctTapsUz }]);
      if (links.paymeClick) donateRows.push([{ text: '💳 Payme / Click orqali Donat', url: links.paymeClick }]);
      if (links.tribute) donateRows.push([{ text: '✈️ Telegram Tribute (Xalqaro)', url: links.tribute }]);
      if (links.buyMeACoffee) donateRows.push([{ text: '☕ BuyMeACoffee (Xorijdagi o\'zbeklar)', url: links.buyMeACoffee }]);
      if (links.patreon) donateRows.push([{ text: '🌍 Patreon (Visa / Mastercard / PayPal)', url: links.patreon }]);

      // Telegram Stars orqali darhol ilova ichidan donat tugmalari (qo'shimcha ro'yxatdan o'tishsiz ishlaydi)
      donateRows.push([
        { text: '⭐ 50 Stars', callback_data: 'donate_stars_50' },
        { text: '⭐ 100 Stars', callback_data: 'donate_stars_100' },
        { text: '⭐ 250 Stars', callback_data: 'donate_stars_250' }
      ]);

      const hasExternalDonate = Boolean(links.primaryUzUrl || links.distinctTapsUz || links.paymeClick || links.tribute || links.buyMeACoffee || links.patreon);
      const textLines = [
        '💛 <b>Loyihani Qo\'llab-quvvatlash (Donat)</b>',
        '',
        'Sizning hissangiz 77 ta tilda yangi bepul video darslarni yanada ko\'proq va sifatli chiqarishga yordam beradi!',
        '',
        ...(links.primaryUzUrl ? [`🇺🇿 O\'zbekiston kartalari (<b>Taps.uz / sobiq Tirikchilik.uz</b>): <a href="${escapeHtml(links.primaryUzUrl)}">Uzcard / Humo / Payme / Click</a>`, ''] : []),
        hasExternalDonate
          ? '👇 O\'zingizga qulay to\'lov tizimi yoki Telegram Stars orqali qo\'llab-quvvatlashingiz mumkin:'
          : `👇 Hozirda <b>Telegram Stars</b> orqali 1 bosishda donat qilishingiz mumkin.\n<i>(Uzcard / Humo uchun Taps.uz / Tirikchilik.uz va Payme/Click havolalari ilova sozlamalaridan qo'shilishi bilan shu yerda chiqadi.)</i>`
      ];
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: textLines.join('\n'),
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            ...donateRows,
            [{ text: '📢 Darslar Kanali', url: `https://t.me/${cfg.channelUsername || 'all_lessons_for_you'}` }]
          ]
        }
      }).catch(() => {});
      return;
    }

    if (cmd === '/kurslar' || cmd === '/playlists') {
      const playlistsPath = path.join(__dirname, 'youtube_language_playlists.json');
      let plMap = {};
      try {
        if (fs.existsSync(playlistsPath)) plMap = JSON.parse(fs.readFileSync(playlistsPath, 'utf8'));
      } catch (e) {}

      const countsByCourse = {};
      const all = [
        ...(this.scheduleManager?.getSchedule?.() || []).map(x => ({ ...x, course: 'turkish', courseName: 'Turk tili', flag: '🇹🇷' })),
        ...(this.russianScheduleManager?.getSchedule?.() || []).map(x => ({ ...x, course: 'russian', courseName: 'Rus tili', flag: '🇷🇺' })),
        ...(this.polyglotScheduleManager?.getSchedule?.() || [])
      ];
      for (const s of all) {
        if (s.status !== 'published' || !s.youtubeVideoId || String(s.youtubeVideoId).startsWith('mock_')) continue;
        const cKey = s.course || 'turkish';
        if (!countsByCourse[cKey]) {
          countsByCourse[cKey] = { count: 0, name: s.courseName || cKey, flag: s.flag || '🌍' };
        }
        countsByCourse[cKey].count++;
      }

      const activeCourses = Object.entries(countsByCourse)
        .sort((a, b) => b[1].count - a[1].count)
        .slice(0, 14)
        .map(([cId, info]) => {
          const plUrl = plMap[cId]?.url || (cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov');
          return `${info.flag} <a href="${plUrl}">${escapeHtml(info.name)}</a> — <b>${info.count} ta dars</b>`;
        });

      const totalLangs = Object.keys(plMap).length || 77;
      const msgText = [
        `📚 <b>All Lessons — ${totalLangs} ta Til Kurslari Katalogi</b>`,
        '',
        activeCourses.length > 0 ? activeCourses.join('\n') : 'Kurslar tayyorlanmoqda...',
        '',
        `🎥 Qolgan barcha tillar ham kunlik navbat asosida YouTube kanalga yuklanmoqda.`
      ].join('\n');
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: msgText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' },
              { text: '💛 Donat Qilish', url: `https://t.me/${cfg.botUsername || 'alllessons_bot'}?start=donate` }
            ]
          ]
        }
      }).catch(() => {});
      return;
    }

    if (cmd === '/darslar' || cmd === '/jadval' || cmd === '/tillar') {
      const sum = this.getLiveScheduleSummary();
      const latestText = sum.latestPublished.length > 0
        ? sum.latestPublished.map((s, idx) => `${idx + 1}. <a href="https://youtu.be/${s.youtubeVideoId}">${escapeHtml(s.title)}</a>`).join('\n')
        : 'Hozircha ro\'yxat bo\'sh';
      const nextText = sum.nextUpcoming.length > 0
        ? sum.nextUpcoming.map(s => `• ${escapeHtml(s.scheduledAt)} — ${escapeHtml(s.courseName || s.course)} ${s.lessonNumber}-dars`).join('\n')
        : 'Yangi darslar tayyorlanmoqda';
      const reply = [
        `🎓 <b>All Lessons — Video Darslar Holati</b>`,
        '',
        `✅ YouTube'da chiqqan darslar: <b>${sum.totalPublished} ta</b>`,
        `📋 Navbatdagi reja: <b>${sum.totalScheduled} ta</b>`,
        '',
        `🆕 <b>Oxirgi 5 ta video dars:</b>`,
        latestText,
        '',
        `⏰ <b>Yaqin rejadagi darslar:</b>`,
        nextText
      ].join('\n');
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: reply,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        reply_markup: {
          inline_keyboard: [
            [
              { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' },
              { text: '💛 Donat Qilish', url: `https://t.me/${cfg.botUsername || 'alllessons_bot'}?start=donate` }
            ]
          ]
        }
      }).catch(() => {});
      return;
    }

    if (cmd === '/start' || cmd === '/help' || cmd === '/guruh') {
      const intro = [
        `🌍 <b>All Lessons Bot</b>ga xush kelibsiz!`,
        '',
        `Har kuni yangi til darslari avtomatik tarzda kanalimizga joylab boriladi:`,
        `📢 Kanal: @${cfg.channelUsername || 'all_lessons_for_you'}`,
        `💬 Muhokama guruhi: @${cfg.groupUsername || 'all_lessons_for_u'}`,
        '',
        `<b>Buyruqlar:</b>`,
        `• /pdf — Darslarning bepul PDF lug'ati va konspekti`,
        `• /darslar — Oxirgi video darslar va jadval`,
        `• /kurslar — Barcha tillar va pleylistlar katalogi`,
        `• /donat — Loyihani qo'llab-quvvatlash`,
        `• /help — Yordam`
      ].join('\n');
      await tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: chatId,
        text: intro,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '📢 Kanalga O\'tish', url: `https://t.me/${cfg.channelUsername || 'all_lessons_for_you'}` },
              { text: '💬 Guruhga Qo\'shilish', url: `https://t.me/${cfg.groupUsername || 'all_lessons_for_u'}` }
            ],
            [
              { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' },
              { text: '💛 Donat', url: `https://t.me/${cfg.botUsername || 'alllessons_bot'}?start=donate` }
            ]
          ]
        }
      }).catch(() => {});
    }
  }
}

async function backfillRecentLessonsToTelegram({ scheduleManager, russianScheduleManager, polyglotScheduleManager, gdriveBackup, broadcastLog = console.log, limit = 6 } = {}) {
  await syncTelegramPostedWithDrive(gdriveBackup);
  const postedMap = loadLocalPostedMap();
  const postedIds = postedMap.posts || {};

  const all = [
    ...(scheduleManager?.getSchedule?.() || []).map(x => ({ ...x, course: 'turkish', courseName: 'Turk tili', flag: '🇹🇷' })),
    ...(russianScheduleManager?.getSchedule?.() || []).map(x => ({ ...x, course: 'russian', courseName: 'Rus tili', flag: '🇷🇺' })),
    ...(polyglotScheduleManager?.getSchedule?.() || [])
  ];

  const published = all
    .filter(s => s.status === 'published' && s.youtubeVideoId && !String(s.youtubeVideoId).startsWith('mock_') && !postedIds[s.lessonId])
    .sort((a, b) => (b.publishedAt || b.scheduledAt || '').localeCompare(a.publishedAt || a.scheduledAt || ''));

  const picked = [];
  const usedCourses = new Set();
  for (const s of published) {
    if (picked.length >= limit) break;
    const cKey = s.course || 'turkish';
    if (!usedCourses.has(cKey)) {
      usedCourses.add(cKey);
      picked.push(s);
    }
  }
  for (const s of published) {
    if (picked.length >= limit) break;
    if (!picked.includes(s)) picked.push(s);
  }

  const results = [];
  for (const lesson of picked) {
    try {
      const r = await postLessonToTelegramChannel({
        lesson,
        videoId: lesson.youtubeVideoId,
        gdriveBackup,
        broadcastLog
      });
      results.push({ lessonId: lesson.lessonId, title: lesson.title, ...r });
      await new Promise(res => setTimeout(res, 1800));
    } catch (err) {
      results.push({ lessonId: lesson.lessonId, error: err.message });
    }
  }
  return { success: true, count: results.filter(r => r.success).length, results };
}

async function applyTelegramBranding({ pinGroupWelcome = true, broadcastLog = console.log } = {}) {
  const cfg = getTelegramConfig();
  if (!cfg.botToken) throw new Error('Telegram Bot Token topilmadi');
  const brandingDir = path.join(__dirname, 'branding');
  const chLogo = path.join(brandingDir, 'logo_channel.png');
  const grLogo = path.join(brandingDir, 'logo_group.png');
  const botLogo = path.join(brandingDir, 'logo_bot.png');

  const safeCall = async (label, fn) => {
    try {
      const r = await fn();
      return { ok: !!(r && r.ok), description: r?.description || null, result: r?.result ?? null };
    } catch (e) {
      return { ok: false, description: e.message };
    }
  };

  const results = { bot: {}, channel: {}, group: {} };
  const botUser = (cfg.botUsername || 'alllessons_bot').replace(/^@/, '');
  const chUser = (cfg.channelUsername || 'all_lessons_for_you').replace(/^@/, '');
  const grUser = (cfg.groupUsername || 'all_lessons_for_u').replace(/^@/, '');

  const links = resolveDonateLinks(cfg);
  const donateMainUrl = links.primaryUzUrl || 'https://taps.uz/hojiakbarturatov';

  // 1. BOT PROFILI SOZLAMALARI
  const botShortDesc = `🌍 77 ta til bepul video darslari: @${chUser} kanali va donat (${donateMainUrl.replace(/^https?:\/\//, '')}).`.slice(0, 120);
  const botDesc = [
    `🎓 All Lessons — 77 ta tilni noldan bepul o'rganish uchun 24/7 yordamchi bot!`,
    '',
    `✨ Imkoniyatlar:`,
    `• /darslar — YouTube'da chiqqan oxirgi va rejadagi video darslar`,
    `• /kurslar — Tillar katalogi va YouTube pleylistlari`,
    `• /donat — Loyihani qo'llab-quvvatlash`,
    `• /guruh — O'quvchilar muhokama guruhi va kanal havolasi`,
    '',
    `📢 Kanal: @${chUser}`,
    `💬 Guruh: @${grUser}`,
    `▶️ YouTube: youtube.com/@hojiakbarturatov`,
    `💛 Donat: ${donateMainUrl}`
  ].join('\n').slice(0, 512);

  results.bot.setMyName = await safeCall('setMyName', () => tgApiRequest(cfg.botToken, 'setMyName', { name: 'All Lessons Bot' }));
  results.bot.setMyShortDescription = await safeCall('setMyShortDescription', () => tgApiRequest(cfg.botToken, 'setMyShortDescription', { short_description: botShortDesc }));
  results.bot.setMyDescription = await safeCall('setMyDescription', () => tgApiRequest(cfg.botToken, 'setMyDescription', { description: botDesc }));
  if (fs.existsSync(botLogo)) {
    results.bot.setMyProfilePhoto = await safeCall('setMyProfilePhoto', () =>
      tgMultipartRequest(
        cfg.botToken,
        'setMyProfilePhoto',
        { photo: JSON.stringify({ type: 'static', photo: 'attach://botlogo' }) },
        'botlogo',
        botLogo,
        'image/png',
        30000
      )
    );
  }
  results.bot.setChatMenuButton = await safeCall('setChatMenuButton', () => tgApiRequest(cfg.botToken, 'setChatMenuButton', { menu_button: { type: 'commands' } }));
  const privCmds = [
    { command: 'start', description: 'Botni boshlash va tillar kursi haqida' },
    { command: 'darslar', description: 'Oxirgi chiqqan va rejadagi darslar' },
    { command: 'kurslar', description: 'Barcha tillar va YouTube pleylistlari' },
    { command: 'donat', description: 'Loyihani qo\'llab-quvvatlash (Donat)' },
    { command: 'guruh', description: 'Muhokama guruhi va kanal havolasi' },
    { command: 'help', description: 'Yordam va buyruqlar ro\'yxati' }
  ];
  results.bot.setMyCommandsDefault = await safeCall('setMyCommands', () => tgApiRequest(cfg.botToken, 'setMyCommands', { commands: privCmds }));
  results.bot.setMyCommandsGroups = await safeCall('setMyCommandsGroups', () => tgApiRequest(cfg.botToken, 'setMyCommands', {
    commands: privCmds.filter(c => c.command !== 'start'),
    scope: { type: 'all_group_chats' }
  }));
  results.bot.setMyDefaultAdministratorRightsGroup = await safeCall('setAdminRightsGroup', () => tgApiRequest(cfg.botToken, 'setMyDefaultAdministratorRights', {
    for_channels: false,
    rights: {
      is_anonymous: false,
      can_manage_chat: true,
      can_delete_messages: true,
      can_restrict_members: true,
      can_invite_users: true,
      can_pin_messages: true,
      can_change_info: true,
      can_manage_video_chats: true
    }
  }));
  results.bot.setMyDefaultAdministratorRightsChannel = await safeCall('setAdminRightsChannel', () => tgApiRequest(cfg.botToken, 'setMyDefaultAdministratorRights', {
    for_channels: true,
    rights: {
      is_anonymous: false,
      can_manage_chat: true,
      can_post_messages: true,
      can_edit_messages: true,
      can_delete_messages: true,
      can_change_info: true,
      can_invite_users: true
    }
  }));

  // 2. KANAL SOZLAMALARI
  if (cfg.channelId) {
    const chTitle = 'All Lessons — 77 Ta Til Darslari';
    const chDesc = [
      `🌍 77 ta tilda bepul Full HD video darslar (Turk, Rus, Ingliz, Arab, Nemis va b.).`,
      `▶️ YouTube: youtube.com/@hojiakbarturatov`,
      `💬 Muhokama: @${grUser} | 🤖 @${botUser}`,
      `💛 Donat: ${donateMainUrl}`
    ].join('\n').slice(0, 255);

    results.channel.setChatTitle = await safeCall('chTitle', () => tgApiRequest(cfg.botToken, 'setChatTitle', { chat_id: cfg.channelId, title: chTitle }));
    results.channel.setChatDescription = await safeCall('chDesc', () => tgApiRequest(cfg.botToken, 'setChatDescription', { chat_id: cfg.channelId, description: chDesc }));
    if (fs.existsSync(chLogo)) {
      results.channel.setChatPhoto = await safeCall('chPhoto', () => tgMultipartRequest(cfg.botToken, 'setChatPhoto', { chat_id: String(cfg.channelId) }, 'photo', chLogo));
    }
    saveTelegramConfig({ channelTitle: chTitle }, 'branding_api');
  }

  // 3. MUHOKAMA GURUHI SOZLAMALARI
  if (cfg.groupId) {
    const grTitle = 'AllLessons — Muhokama Guruhi';
    const grDesc = [
      `💬 @${chUser} kanalining savol-javob guruhi!`,
      `🌍 77 ta til darslari muhokamasi.`,
      `🤖 Bot: @${botUser} (/darslar • /donat)`,
      `💛 Donat: ${donateMainUrl}`
    ].join('\n').slice(0, 255);

    results.group.setChatTitle = await safeCall('grTitle', () => tgApiRequest(cfg.botToken, 'setChatTitle', { chat_id: cfg.groupId, title: grTitle }));
    results.group.setChatDescription = await safeCall('grDesc', () => tgApiRequest(cfg.botToken, 'setChatDescription', { chat_id: cfg.groupId, description: grDesc }));
    if (fs.existsSync(grLogo)) {
      results.group.setChatPhoto = await safeCall('grPhoto', () => tgMultipartRequest(cfg.botToken, 'setChatPhoto', { chat_id: String(cfg.groupId) }, 'photo', grLogo));
    }
    results.group.setChatPermissions = await safeCall('grPerms', () => tgApiRequest(cfg.botToken, 'setChatPermissions', {
      chat_id: cfg.groupId,
      use_independent_chat_permissions: true,
      permissions: {
        can_send_messages: true,
        can_send_audios: true,
        can_send_documents: true,
        can_send_photos: true,
        can_send_videos: true,
        can_send_video_notes: true,
        can_send_voice_notes: true,
        can_send_polls: false,
        can_send_other_messages: true,
        can_add_web_page_previews: true,
        can_change_info: false,
        can_invite_users: true,
        can_pin_messages: false,
        can_manage_topics: false
      }
    }));

    if (pinGroupWelcome) {
      const welcomeGuide = [
        `🎓 <b>${escapeHtml(grTitle)}ga xush kelibsiz!</b>`,
        '',
        `Bu guruhda siz @${chUser} kanalida chiqayotgan 77 ta til darslari bo'yicha:`,
        `• Savol so'rashingiz va talaffuzni ovozli xabar orqali mashq qilishingiz mumkin`,
        `• Yangi darslar jadvali uchun /darslar, barcha tillar uchun /kurslar buyrug'idan foydalaning`,
        `• Loyihani qo'llab-quvvatlash uchun /donat`,
        '',
        `⚖️ <i>Qoidalar: o'zaro hurmatni saqlang, ruxsatsiz reklama va spam tarqatmang.</i>`
      ].join('\n');
      const sentWelcome = await safeCall('grWelcomeSend', () => tgApiRequest(cfg.botToken, 'sendMessage', {
        chat_id: cfg.groupId,
        text: welcomeGuide,
        parse_mode: 'HTML',
        reply_markup: {
          inline_keyboard: [
            [
              { text: '📢 Darslar Kanali', url: `https://t.me/${chUser}` },
              { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' }
            ],
            ...buildDonateRows(cfg)
          ]
        }
      }));
      results.group.sendWelcome = sentWelcome;
      if (sentWelcome.ok && sentWelcome.result?.message_id) {
        results.group.pinWelcome = await safeCall('grWelcomePin', () => tgApiRequest(cfg.botToken, 'pinChatMessage', {
          chat_id: cfg.groupId,
          message_id: sentWelcome.result.message_id,
          disable_notification: true
        }));
      }
    }
    saveTelegramConfig({ groupTitle: grTitle }, 'branding_api');
  }

  broadcastLog('🎨 [Telegram Branding] Kanal, guruh va bot logotipi/bio/tavsiflari Bot API orqali yangilandi.');
  return { success: true, results };
}

module.exports = {
  getTelegramConfig,
  saveTelegramConfig,
  syncTelegramConfigWithDrive,
  syncTelegramPostedWithDrive,
  postLessonToTelegramChannel,
  recordTelegramPost,
  sendTestChannelPost,
  backfillRecentLessonsToTelegram,
  applyTelegramBranding,
  updateExistingTelegramPostsWithDonate,
  resolveDonateLinks,
  getDonateStats,
  tgApiRequest,
  TelegramBotRunner
};

async function updateExistingTelegramPostsWithDonate({ gdriveBackup = null, broadcastLog = console.log } = {}) {
  const cfg = getTelegramConfig();
  if (!cfg.botToken || !cfg.channelId) {
    throw new Error('Telegram botToken yoki channelId topilmadi');
  }

  const postedMap = await syncTelegramPostedWithDrive(gdriveBackup);
  const posts = postedMap.posts || {};
  const links = resolveDonateLinks(cfg);
  const donateMainUrl = links.primaryUzUrl || 'https://taps.uz/hojiakbarturatov';

  // Barcha 3 jadvaldan dars sarlavha va kurs ma'lumotlarini o'qish
  const lessonIndex = new Map();
  const schedFiles = [
    { file: 'youtube_schedule.json', defCourse: 'turkish', defName: 'Turk tili', defFlag: '🇹🇷' },
    { file: 'youtube_russian_schedule.json', defCourse: 'russian', defName: 'Rus tili', defFlag: '🇷🇺' },
    { file: 'youtube_polyglot_schedule.json', defCourse: '', defName: '', defFlag: '🌍' }
  ];
  for (const sf of schedFiles) {
    try {
      const p = path.join(__dirname, sf.file);
      if (!fs.existsSync(p)) continue;
      const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
      const arr = Array.isArray(raw) ? raw : (raw.schedule || []);
      for (const it of arr) {
        const lid = it.lessonId || it.id;
        const vid = it.youtubeVideoId;
        const rec = {
          ...it,
          course: it.course || sf.defCourse,
          courseName: it.courseName || sf.defName || it.course,
          flag: it.flag || sf.defFlag
        };
        if (lid) lessonIndex.set(lid, rec);
        if (vid) lessonIndex.set(vid, rec);
      }
    } catch (e) {}
  }

  let updatedCaptions = 0;
  let updatedMarkupsOnly = 0;
  let unchangedCount = 0;
  let failedCount = 0;
  const errors = [];

  const entries = Object.entries(posts).filter(([, v]) => v && v.messageId && !isNaN(Number(v.messageId)));
  for (const [key, post] of entries) {
    const msgId = Number(post.messageId);
    const chId = post.channelId || cfg.channelId;
    const videoUrl = post.videoUrl || (post.videoId ? `https://youtu.be/${post.videoId}` : cfg.youtubeChannelUrl);
    const meta = lessonIndex.get(post.lessonId || key) || lessonIndex.get(post.videoId) || {};
    const resolvedCourse = meta.course || (String(key).startsWith('rus-') ? 'russian' : (String(key).startsWith('lesson-') ? 'turkish' : 'polyglot'));
    const courseName = meta.courseName || (resolvedCourse === 'russian' ? 'Rus tili' : (resolvedCourse === 'turkish' ? 'Turk tili' : resolvedCourse));
    const flag = meta.flag || (resolvedCourse === 'russian' ? '🇷🇺' : (resolvedCourse === 'turkish' ? '🇹🇷' : '🌍'));
    const lNum = meta.lessonNumber || meta.round || '';
    const rawTitle = meta.youtubeTitle || meta.title || `${courseName}${lNum ? ' ' + lNum + '-Dars' : ''}`;
    const tagCourse = String(resolvedCourse || 'polyglot').replace(/[^a-zA-Z0-9_]/g, '');

    const newCaption = [
      `${flag} <b>${escapeHtml(rawTitle)}</b>`,
      '',
      `📚 Kurs: <b>${escapeHtml(courseName)}</b>${lNum ? ` • <b>${lNum}-dars</b>` : ''}`,
      `🎬 Full HD video dars YouTube kanalda!`,
      '',
      `👉 <a href="${videoUrl}">YouTube'da tomosha qilish</a>`,
      `💬 Savollar va muhokama: @${cfg.groupUsername || 'all_lessons_for_u'}`,
      `💛 Loyihani qo'llab-quvvatlash (Donat): <a href="${escapeHtml(donateMainUrl)}">${escapeHtml(donateMainUrl)}</a>`,
      '',
      `#${tagCourse} #TilOrganish #AllLessons`
    ].join('\n').slice(0, 1020);

    const replyMarkup = {
      inline_keyboard: [
        [{ text: '▶️ YouTube\'da Tomosha Qilish', url: videoUrl }],
        ...buildDonateRows(cfg)
      ]
    };

    const callTgWithRetry = async (method, payload) => {
      for (let attempt = 0; attempt < 3; attempt++) {
        const resp = await tgApiRequest(cfg.botToken, method, payload);
        const desc = String(resp?.description || '');
        const retrySec = Number(resp?.parameters?.retry_after || (desc.match(/retry after\s+(\d+)/i) || [])[1] || 0);
        if (!resp?.ok && retrySec > 0 && attempt < 2) {
          await new Promise(r => setTimeout(r, (retrySec + 2) * 1000));
          continue;
        }
        return resp;
      }
      return { ok: false, description: 'Max retries exceeded' };
    };

    try {
      let res = await callTgWithRetry('editMessageCaption', {
        chat_id: chId,
        message_id: msgId,
        caption: newCaption,
        parse_mode: 'HTML',
        reply_markup: replyMarkup
      });
      if (!res || !res.ok) {
        const desc = String(res?.description || '');
        if (/not modified/i.test(desc)) {
          unchangedCount++;
          continue;
        }
        if (/there is no caption|message has no caption/i.test(desc)) {
          res = await callTgWithRetry('editMessageText', {
            chat_id: chId,
            message_id: msgId,
            text: `${newCaption}\n\n🔗 ${videoUrl}`,
            parse_mode: 'HTML',
            disable_web_page_preview: false,
            reply_markup: replyMarkup
          });
        }
      }
      if (res && res.ok) {
        updatedCaptions++;
      } else if (/not modified/i.test(String(res?.description || ''))) {
        unchangedCount++;
      } else {
        const mkRes = await callTgWithRetry('editMessageReplyMarkup', {
          chat_id: chId,
          message_id: msgId,
          reply_markup: replyMarkup
        });
        if (mkRes && mkRes.ok) updatedMarkupsOnly++;
        else if (/not modified/i.test(String(mkRes?.description || ''))) unchangedCount++;
        else {
          failedCount++;
          errors.push({ msgId, error: res?.description || mkRes?.description || 'unknown' });
        }
      }
    } catch (err) {
      failedCount++;
      errors.push({ msgId, error: err.message });
    }
    await new Promise(r => setTimeout(r, 1200));
  }

  // Muhokama guruhida qadalgan (pinned) post mavjud bo'lsa, uni ham bildirishnomasiz joyida yangilash
  let groupPinnedUpdated = false;
  if (cfg.groupId) {
    try {
      const grChat = await tgApiRequest(cfg.botToken, 'getChat', { chat_id: cfg.groupId });
      const pinned = grChat?.result?.pinned_message;
      if (pinned && pinned.message_id) {
        const chUser = (cfg.channelUsername || 'all_lessons_for_you').replace(/^@/, '');
        const grTitle = cfg.groupTitle || 'AllLessons — Muhokama Guruhi';
        const welcomeGuide = [
          `🎓 <b>${escapeHtml(grTitle)}ga xush kelibsiz!</b>`,
          '',
          `Bu guruhda siz @${chUser} kanalida chiqayotgan 77 ta til darslari bo'yicha:`,
          `• Savol so'rashingiz va talaffuzni ovozli xabar orqali mashq qilishingiz mumkin`,
          `• Yangi darslar jadvali uchun /darslar, barcha tillar uchun /kurslar buyrug'idan foydalaning`,
          `• Loyihani qo'llab-quvvatlash (Donat): <a href="${escapeHtml(donateMainUrl)}">${escapeHtml(donateMainUrl)}</a> yoki /donat`,
          '',
          `⚖️ <i>Qoidalar: o'zaro hurmatni saqlang, ruxsatsiz reklama va spam tarqatmang.</i>`
        ].join('\n');
        const pRes = await tgApiRequest(cfg.botToken, 'editMessageText', {
          chat_id: cfg.groupId,
          message_id: pinned.message_id,
          text: welcomeGuide,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
          reply_markup: {
            inline_keyboard: [
              [
                { text: '📢 Darslar Kanali', url: `https://t.me/${chUser}` },
                { text: '▶️ YouTube Kanal', url: cfg.youtubeChannelUrl || 'https://www.youtube.com/@hojiakbarturatov' }
              ],
              ...buildDonateRows(cfg)
            ]
          }
        });
        groupPinnedUpdated = !!(pRes && pRes.ok);
      }
    } catch (e) {}
  }

  broadcastLog(`💛 [Telegram Donat Tahriri] Kanal postlari yangilandi: ${updatedCaptions} matn+tugma, ${updatedMarkupsOnly} tugma, ${unchangedCount} o'zgarishsiz, ${failedCount} xato.`);
  return {
    totalChecked: entries.length,
    updatedCaptions,
    updatedMarkupsOnly,
    unchangedCount,
    failedCount,
    groupPinnedUpdated,
    errors: errors.slice(0, 10)
  };
}
