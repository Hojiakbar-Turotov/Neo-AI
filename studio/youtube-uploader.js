// youtube-uploader.js
// YouTube Data API v3 orqali videolarni avtomatlashtirilgan tarzda va rejalashtirilgan vaqtda yuklovchi modul
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
let ffmpegPath = null;
try { ffmpegPath = require('ffmpeg-static'); } catch (e) { ffmpegPath = 'ffmpeg'; }
const { google } = require('googleapis');
const { lessons } = require('./lessons-data');
const { getTelegramConfig, resolveDonateLinks } = require('./telegram_bot');
const { getDonationLinks, buildYouTubeDonateBlock } = require('./donation_config');
let LANGUAGES_77 = [];
try { ({ LANGUAGES_77 } = require('./polyglot/languages_catalog')); } catch (e) {}

function findSecretsPath() {
  const possiblePaths = [
    path.join(__dirname, 'client_secrets.json'),
    path.join(__dirname, '..', 'client_secrets.json'),
    path.join(__dirname, 'client_secret.json'),
    path.join(__dirname, '..', 'client_secret.json')
  ];
  for (const p of possiblePaths) {
    if (fs.existsSync(p)) return p;
  }
  const dirs = [__dirname, path.join(__dirname, '..')];
  for (const d of dirs) {
    try {
      if (fs.existsSync(d)) {
        const files = fs.readdirSync(d);
        const secretFile = files.find(f => f.toLowerCase().startsWith('client_secret') && f.endsWith('.json'));
        if (secretFile) return path.join(d, secretFile);
      }
    } catch (e) {}
  }
  return path.join(__dirname, 'client_secrets.json');
}

function findTokensPath() {
  const p1 = path.join(__dirname, 'youtube_tokens.json');
  const p2 = path.join(__dirname, '..', 'youtube_tokens.json');
  if (fs.existsSync(p1)) return p1;
  if (fs.existsSync(p2)) return p2;
  return p1;
}

function sanitizeYouTubeText(text) {
  if (!text) return '';
  return text
    .replace(/SHAFQONLIK/gi, 'SHAFFOFLIK')
    .replace(/<--/g, '←')
    .replace(/-->/g, '→')
    .replace(/<-/g, '←')
    .replace(/->/g, '→')
    .replace(/[<>]/g, '');
}

function normalizeMatchText(s) {
  return String(s || '')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/['’ʻ`]/g, '')
    .replace(/[^a-z0-9а-яёўқғҳçğıöşü]+/g, ' ')
    .trim();
}

function buildCourseTitleAliases(course, courseName) {
  const aliases = new Set();
  const add = (val) => {
    const n = normalizeMatchText(val);
    if (!n) return;
    aliases.add(n);
    const bare = n.replace(/\btili\b/g, '').trim();
    if (bare.length >= 2) aliases.add(bare);
  };
  add(course);
  add(courseName);
  if (course && Array.isArray(LANGUAGES_77)) {
    const found = LANGUAGES_77.find(l => l.id === String(course).toLowerCase());
    if (found) {
      add(found.name);
      add(found.native);
    }
  }
  if (String(course).toLowerCase() === 'turkish') { add('turk'); add('turk tili'); }
  if (String(course).toLowerCase() === 'russian') { add('rus'); add('rus tili'); }
  if (String(course).toLowerCase() === 'english') { add('ingliz'); add('ingliz tili'); }
  if (String(course).toLowerCase() === 'dari') { add('dariy'); add('dariy tili'); }
  if (String(course).toLowerCase() === 'persian') { add('fors'); add('fors tili'); }
  return Array.from(aliases);
}

function probeVideoDurationSec(videoPath) {
  return new Promise((resolve) => {
    try {
      const proc = spawn(ffmpegPath || 'ffmpeg', ['-i', videoPath], { windowsHide: true });
      let stderr = '';
      proc.stderr.on('data', d => { stderr += d.toString(); });
      proc.on('close', () => {
        const m = stderr.match(/Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/);
        if (!m) return resolve(0);
        const sec = parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseFloat(m[3]);
        resolve(Number.isFinite(sec) ? Math.round(sec) : 0);
      });
      proc.on('error', () => resolve(0));
    } catch (e) {
      resolve(0);
    }
  });
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function syncDescriptionTimestampsToDuration(description, actualDurationSec, slideTimestamps = null) {
  if (!description) return '';
  let out = String(description);

  // Agar render paytida har bir slaydning aniq boshlanish soniyasi saqlangan bo'lsa, o'shani qo'yamiz
  if (Array.isArray(slideTimestamps) && slideTimestamps.length >= 2) {
    const validDur = actualDurationSec > 0 ? actualDurationSec : 999999;
    const chapterLines = slideTimestamps
      .filter(s => Number(s.startSec || 0) < validDur - 2)
      .map(s => `${s.time || formatMMSS(s.startSec || 0)} - ${s.title || `Slayd ${s.slideNumber}`}`);
    if (chapterLines.length >= 2) {
      const tsBlockRe = /(\d{1,2}:\d{2}\s*[-–—].*(?:\r?\n\d{1,2}:\d{2}\s*[-–—].*)+)/;
      if (tsBlockRe.test(out)) {
        return out.replace(tsBlockRe, chapterLines.join('\n'));
      }
    }
  }

  // Aks holda mavjud MM:SS qatorlarini haqiqiy video davomiyligidan oshmaydigan qilib proportsional moslaymiz
  if (!actualDurationSec || actualDurationSec < 15) return out;
  const lineRe = /^(\s*)(\d{1,2}):(\d{2})(\s*[-–—]\s*.*)$/gm;
  const matches = [];
  let m;
  while ((m = lineRe.exec(out)) !== null) {
    const sec = parseInt(m[2], 10) * 60 + parseInt(m[3], 10);
    matches.push({ sec });
  }
  if (matches.length === 0) return out;
  const maxTs = Math.max(...matches.map(x => x.sec));
  const safeCap = Math.max(10, actualDurationSec - 8);
  if (maxTs <= safeCap) return out;

  const scale = maxTs > 0 ? (safeCap / maxTs) : 1;
  let lastAssigned = -1;
  return out.replace(lineRe, (_full, indent, mm, ss, rest) => {
    const origSec = parseInt(mm, 10) * 60 + parseInt(ss, 10);
    let nextSec = origSec === 0 ? 0 : Math.min(safeCap, Math.max(lastAssigned + 1, Math.round(origSec * scale)));
    if (origSec === 0) lastAssigned = 0;
    else lastAssigned = nextSec;
    return `${indent}${formatMMSS(nextSec)}${rest}`;
  });
}

function formatETA(etaSec) {
  if (!etaSec || etaSec <= 0) return 'Deyarli tayyor...';
  if (etaSec < 60) return `~${etaSec} soniya`;
  const m = Math.floor(etaSec / 60);
  const s = etaSec % 60;
  return s > 0 ? `~${m} daqiqa ${s} soniya` : `~${m} daqiqa`;
}

class YouTubeUploader {
  constructor() {
    this.oauth2Client = null;
    this._cachedChannelInfo = null;
    this._cachedChannelInfoAt = 0;
    this._cachedChannelVideos = null;
    this._cachedChannelVideosAt = 0;
    this._channelQuotaBackoffUntil = 0;
    this._channelCachePath = path.join(__dirname, 'youtube_channel_cache.json');
    try {
      if (fs.existsSync(this._channelCachePath)) {
        const cached = JSON.parse(fs.readFileSync(this._channelCachePath, 'utf8'));
        if (cached && cached.info) {
          this._cachedChannelInfo = cached.info;
          this._cachedChannelInfoAt = cached.cachedAt || 0;
        }
      }
    } catch (e) {}
    this.initClient();
  }

  // 1. OAuth2 mijozini ishga tushirish
  initClient() {
    let credentials = null;
    const secretsPath = findSecretsPath();
    const tokensPath = findTokensPath();

    if (fs.existsSync(secretsPath)) {
      try {
        const fileContent = JSON.parse(fs.readFileSync(secretsPath, 'utf8'));
        credentials = fileContent.installed || fileContent.web;
      } catch (e) {
        console.error('client_secrets.json ni o\'qishda xatolik:', e.message);
      }
    }

    if (credentials) {
      const redirectUri = credentials.redirect_uris ? credentials.redirect_uris[0] : 'http://localhost:3000/api/youtube/auth/callback';
      this.oauth2Client = new google.auth.OAuth2(
        credentials.client_id,
        credentials.client_secret,
        redirectUri
      );

      // Agar saqlangan token mavjud bo'lsa, yuklaymiz
      if (fs.existsSync(tokensPath)) {
        try {
          const tokens = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
          this.oauth2Client.setCredentials(tokens);
        } catch (e) {
          console.error('youtube_tokens.json ni o\'qishda xatolik:', e.message);
        }
      }

      if (!this.oauth2Client._hasTokenListener) {
        this.oauth2Client._hasTokenListener = true;
        this.oauth2Client.on('tokens', (newTokens) => {
          try {
            let current = {};
            if (fs.existsSync(tokensPath)) {
              current = JSON.parse(fs.readFileSync(tokensPath, 'utf8'));
            }
            const nowMs = Date.now();
            const merged = {
              ...current,
              ...newTokens,
              ...(Number(newTokens && newTokens.refresh_token_expires_in) > 0
                ? { refresh_token_expires_at: nowMs + (Number(newTokens.refresh_token_expires_in) * 1000) }
                : {}),
              updatedAtMs: nowMs,
              updatedAt: new Date(nowMs).toISOString(),
              updatedBy: 'master_refresh'
            };
            fs.writeFileSync(tokensPath, JSON.stringify(merged, null, 2), 'utf8');
            if (typeof this.onTokensUpdated === 'function') {
              try { this.onTokensUpdated(merged); } catch (cbErr) {}
            }
          } catch (e) {
            console.error('youtube_tokens.json ni avto-yangilashda xatolik:', e.message);
          }
        });
      }
    }
  }

  // 2. Google OAuth ulanish holatini tekshirish
  isConnected() {
    const tokensPath = findTokensPath();
    return !!(this.oauth2Client && fs.existsSync(tokensPath));
  }

  // 3. Foydalanuvchi kanali uchun avtorizatsiya URL manzilini olish
  getAuthUrl() {
    this.initClient();
    if (!this.oauth2Client) {
      return null;
    }

    const scopes = [
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube',
      'https://www.googleapis.com/auth/youtube.force-ssl',
      'https://www.googleapis.com/auth/yt-analytics.readonly'
    ];

    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      prompt: 'consent'
    });
  }

  // 4. Callback orqali kelgan avtorizatsiya kodini tokenlarga almashtirish
  async handleAuthCallback(code) {
    if (!this.oauth2Client) throw new Error('OAuth2 mijozi sozlanmagan');
    const { tokens } = await this.oauth2Client.getToken(code);
    const nowMs = Date.now();
    const refreshExpSec = tokens.refresh_token_expires_in ? Number(tokens.refresh_token_expires_in) : (7 * 24 * 3600);
    const stamped = {
      ...tokens,
      token_acquired_at: nowMs,
      refresh_token_expires_at: nowMs + (refreshExpSec * 1000),
      updatedAtMs: nowMs,
      updatedAt: new Date(nowMs).toISOString(),
      updatedBy: 'master_oauth'
    };
    this.oauth2Client.setCredentials(stamped);
    const tokensPath = findTokensPath();
    fs.writeFileSync(tokensPath, JSON.stringify(stamped, null, 2), 'utf8');
    if (typeof this.onTokensUpdated === 'function') {
      try { this.onTokensUpdated(stamped); } catch (cbErr) {}
    }
    return stamped;
  }

  // 5. Ulanilgan YouTube kanali ma'lumotlarini olish (kvota himoyasi va 10 daqiqalik kesh bilan)
  async getChannelInfo(forceRefresh = false) {
    if (!this.isConnected()) return null;
    const now = Date.now();
    if (!forceRefresh && this._cachedChannelInfo && (now - this._cachedChannelInfoAt) < 10 * 60 * 1000) {
      return this._cachedChannelInfo;
    }
    if (!forceRefresh && this._channelQuotaBackoffUntil && now < this._channelQuotaBackoffUntil) {
      return this._cachedChannelInfo || null;
    }
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const res = await youtube.channels.list({
        part: ['snippet', 'statistics'],
        mine: true
      });

      if (res.data.items && res.data.items.length > 0) {
        const ch = res.data.items[0];
        const subCount = parseInt(ch.statistics?.subscriberCount || '0', 10);
        const viewCount = parseInt(ch.statistics?.viewCount || '0', 10);
        const videoCount = parseInt(ch.statistics?.videoCount || '0', 10);

        const info = {
          id: ch.id,
          title: ch.snippet.title,
          customUrl: ch.snippet.customUrl,
          thumbnail: ch.snippet.thumbnails?.default?.url,
          videoCount: videoCount,
          subscriberCount: subCount,
          viewCount: viewCount,
          watchHours: null,
          watchHoursText: "Mavjud emas",
          monetization: {
            subsGoal: 1000,
            watchHoursGoal: 4000,
            subsProgress: Math.min(100, Math.round((subCount / 1000) * 100)),
            watchHoursProgress: null,
            status: subCount >= 1000 ? "Ko'rib chiqilmoqda" : "Faol emas (Talab: 1,000 obunachi)",
            isEligible: false,
            revenue: "Mavjud emas",
            rpm: "Mavjud emas"
          }
        };
        this._cachedChannelInfo = info;
        this._cachedChannelInfoAt = now;
        this._channelQuotaBackoffUntil = 0;
        try {
          fs.writeFileSync(this._channelCachePath, JSON.stringify({ info, cachedAt: now }, null, 2), 'utf8');
        } catch (e) {}
        return info;
      }
    } catch (e) {
      const msg = String(e && e.message ? e.message : e);
      if (msg.toLowerCase().includes('quota')) {
        if (!this._channelQuotaBackoffUntil || now >= this._channelQuotaBackoffUntil) {
          console.error('Kanal ma\'lumotlarini olishda xatolik (30 daqiqa kesh rejimiga o\'tildi):', msg);
        }
        this._channelQuotaBackoffUntil = now + 30 * 60 * 1000;
      } else {
        console.error('Kanal ma\'lumotlarini olishda xatolik:', msg);
      }
    }
    return this._cachedChannelInfo || null;
  }

  // 5.1. Kanaldagi barcha mavjud videolarni olish
  async getAllChannelVideos() {
    if (!this.isConnected()) return [];
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const chRes = await youtube.channels.list({
        part: ['contentDetails'],
        mine: true
      });

      const uploadsPlaylistId = chRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploadsPlaylistId) return [];

      let allVideos = [];
      let nextPageToken = null;

      do {
        const vRes = await youtube.playlistItems.list({
          part: ['snippet', 'contentDetails', 'status'],
          playlistId: uploadsPlaylistId,
          maxResults: 50,
          pageToken: nextPageToken || undefined
        });

        if (vRes.data.items) {
          allVideos = allVideos.concat(vRes.data.items.map(item => ({
            id: item.contentDetails.videoId,
            title: item.snippet.title,
            description: item.snippet.description,
            publishedAt: item.snippet.publishedAt,
            thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
            url: `https://youtu.be/${item.contentDetails.videoId}`,
            privacyStatus: item.status?.privacyStatus || 'public'
          })));
        }
        nextPageToken = vRes.data.nextPageToken;
      } while (nextPageToken);

      return allVideos;
    } catch (e) {
      console.error('Barcha videolarni olishda xatolik:', e.message);
      return [];
    }
  }

  async getAllChannelVideosCached(ttlMs = 5 * 60 * 1000, forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && Array.isArray(this._cachedChannelVideos) && (now - this._cachedChannelVideosAt) < ttlMs) {
      return this._cachedChannelVideos;
    }
    const list = await this.getAllChannelVideos();
    if (Array.isArray(list) && list.length > 0) {
      this._cachedChannelVideos = list;
      this._cachedChannelVideosAt = Date.now();
    }
    return list;
  }

  // 5.2. Rasmiy kurs pleylisti identifikatorini olish
  getCoursePlaylistId() {
    const plPath = path.join(__dirname, 'youtube_playlist.json');
    if (fs.existsSync(plPath)) {
      try {
        const pl = JSON.parse(fs.readFileSync(plPath, 'utf8'));
        if (pl.playlistId) return pl.playlistId;
      } catch (e) {}
    }
    return 'PLOjB6jgPvuFA';
  }

  // 5.3. Videoni YouTube pleylistiga qo'shish
  async addVideoToPlaylist(videoId, playlistId = null) {
    if (!this.isConnected()) return null;
    try {
      const pid = playlistId || this.getCoursePlaylistId();
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const res = await youtube.playlistItems.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            playlistId: pid,
            resourceId: {
              kind: 'youtube#video',
              videoId: videoId
            }
          }
        }
      });
      return res.data;
    } catch (err) {
      console.warn(`Pleylistga qo'shishda ogohlantirish (Video ID: ${videoId}):`, err.message);
      return null;
    }
  }

  // 5.4. Har bir til uchun maxsus pleylist ID sini olish yoki avtomatik yaratish
  async getOrCreateLanguagePlaylist(courseKey, courseName) {
    if (!courseKey) return null;
    const mapPath = path.join(__dirname, 'youtube_language_playlists.json');
    let map = {};
    if (fs.existsSync(mapPath)) {
      try { map = JSON.parse(fs.readFileSync(mapPath, 'utf8')); } catch (e) {}
    }

    if (map[courseKey]?.id || map[courseKey]?.playlistId) {
      return map[courseKey].id || map[courseKey].playlistId;
    }

    // Agar xaritada bo'lmasa, YouTube'da yangi pleylist ochish
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const displayName = courseName || courseKey;
      const title = `${displayName} 0 dan Boshlab O'rganish (1-200 Darslar)`;
      const res = await youtube.playlists.insert({
        part: ['snippet', 'status'],
        requestBody: {
          snippet: {
            title,
            description: `${displayName}ni 0 dan mukammal darajagacha o'rganish uchun to'liq video darsliklar to'plami (1-200 Darslar). Grammatika, so'z boyligi va jonli so'zlashuv.`
          },
          status: { privacyStatus: 'public' }
        }
      });
      const newId = res.data.id;
      map[courseKey] = {
        id: newId,
        title,
        url: `https://www.youtube.com/playlist?list=${newId}`
      };
      fs.writeFileSync(mapPath, JSON.stringify(map, null, 2), 'utf8');
      return newId;
    } catch (e) {
      console.warn(`[Playlist] Yangi pleylist ochishda ogohlantirish (${courseKey}):`, e.message);
      return 'PLDKVmjTlN5Bs'; // Fallback umumiy poliglot pleylist
    }
  }

  // 5.4. Loyiha darslarini YouTube dagi real videolar bilan tekshirish va sinxronlash
  async syncScheduleWithChannel(scheduleManager) {
    const channelInfo = await this.getChannelInfo();
    const ytVideos = await this.getAllChannelVideos();

    let schedule = scheduleManager.getSchedule();
    let resetCount = 0;
    let matchedRealVideos = [];

    schedule = schedule.map(item => {
      // 1. Agar avvaldan tasdiqlangan haqiqiy YouTube ID bo'lsa va u kanalda mavjud bo'lsa
      if (item.youtubeVideoId && !item.youtubeVideoId.startsWith('mock_')) {
        const exactMatch = ytVideos.find(v => v.id === item.youtubeVideoId);
        if (exactMatch) {
          matchedRealVideos.push({ lessonId: item.lessonId, videoId: exactMatch.id, title: exactMatch.title });
          return {
            ...item,
            status: 'published',
            youtubeVideoId: exactMatch.id,
            youtubeUrl: exactMatch.url,
            lastLog: `YouTube'da tasdiqlangan: "${exactMatch.title}" (${exactMatch.url})`
          };
        }
      }

      // 2. YouTube dagi real videolardan maqsadli sarlavha va dars raqami bo'yicha qidirish
      const lessonObj = lessons.find(l => l.id === item.lessonId);
      const ytTargetTitle = lessonObj?.youtube?.title?.toLowerCase() || '';
      const lessonNum = item.lessonNumber;

      const found = ytVideos.find(v => {
        const vTitle = (v.title || '').toLowerCase();
        // A) Sarlavha to'liq yoki deyarli mos kelishi
        if (ytTargetTitle && (vTitle === ytTargetTitle || vTitle.includes(ytTargetTitle) || ytTargetTitle.includes(vTitle))) {
          return true;
        }
        // B) Dars raqami ("1-dars", "1-Dars") va Turk tili mavzusi
        const darsPattern = new RegExp(`\\b${lessonNum}-dars\\b|dars\\s*${lessonNum}\\b`, 'i');
        const hasTurkContext = vTitle.includes('turk') || vTitle.includes('tili') || vTitle.includes('a1');
        if (hasTurkContext && darsPattern.test(vTitle)) {
          return true;
        }
        // C) Bazaviy mavzu nomi
        const baseTitle = item.title.split('—')[0].trim().toLowerCase();
        return baseTitle.length > 5 && vTitle.includes(baseTitle);
      });

      if (found) {
        matchedRealVideos.push({ lessonId: item.lessonId, videoId: found.id, title: found.title });
        return {
          ...item,
          status: 'published',
          youtubeVideoId: found.id,
          youtubeUrl: found.url,
          lastLog: `YouTube'da mavjud: "${found.title}" (${found.url})`
        };
      } else {
        // Agar topilmasa va oldin mock_ yoki noto'g'ri bo'lsa, scheduled ga qaytaramiz
        if (item.status === 'published' || item.youtubeVideoId) {
          resetCount++;
        }
        return {
          ...item,
          status: 'scheduled',
          youtubeVideoId: null,
          youtubeUrl: null,
          lastLog: 'Rejalashtirilgan (Hali YouTube kanaliga yuklanmagan)'
        };
      }
    });

    scheduleManager.setSchedule(schedule);

    return {
      success: true,
      channel: channelInfo,
      totalChannelVideos: ytVideos.length,
      realMatchedCount: matchedRealVideos.length,
      resetCount: resetCount,
      matchedVideos: matchedRealVideos,
      allChannelVideos: ytVideos
    };
  }

  // 6. Videoni YouTube kanalga yuklash va rejalashtirish (Foiz, Tezlik va Qolgan Vaqt - ETA)
  /**
   * @param {Object} options
   * @param {string} options.lessonId - masalan: 'lesson-01'
   * @param {string|null} options.scheduledAt - ISO sana/vaqt (masalan: '2026-10-16T06:00:00+05:00')
   * @param {string} [options.privacyStatus] - 'public' | 'private' | 'unlisted'
   * @param {Function} [options.onProgress]
   * @param {Function} [options.onProgressDetail]
   */
  async uploadLessonVideo({ lessonId, scheduledAt = null, privacyStatus = 'public', onProgress = console.log, onProgressDetail = null }) {
    let lesson = null;
    const baseOutputDir = path.join(__dirname, 'output');

    // 1. Turk tili darslari
    const turk = lessons.find(l => l.id === lessonId);
    if (turk) {
      lesson = {
        id: turk.id,
        course: 'turkish',
        lessonNumber: turk.lessonNumber,
        title: turk.title,
        renderedFile: turk.renderedFile,
        thumbnailFile: turk.thumbnailFile,
        youtubeTitle: turk.youtube?.title || turk.title,
        youtubeDescription: turk.youtube?.description || '',
        youtubeTags: turk.youtube?.tags || []
      };
    }

    // 2. Rus tili darslari
    if (!lesson) {
      try {
        const { russianCurriculum } = require('./russian/russian-curriculum-200');
        const rus = russianCurriculum.find(l => l.id === lessonId);
        if (rus) {
          lesson = {
            id: rus.id,
            course: 'russian',
            lessonNumber: rus.lessonNumber,
            title: rus.title,
            renderedFile: rus.renderedFile,
            thumbnailFile: rus.thumbnailFile,
            youtubeTitle: rus.youtubeTitle || rus.title,
            youtubeDescription: rus.youtubeDescription || '',
            youtubeTags: rus.youtubeTags || []
          };
        }
      } catch (e) {}
    }

    // 3. Polyglot 75 ta til darslari
    if (!lesson && lessonId.startsWith('polyglot-')) {
      try {
        const { LANGUAGES_77 } = require('./polyglot/languages_catalog');
        const { buildLessonData, buildLessonDataAsync } = require('./polyglot/lesson_curriculum_builder');
        const metaPath = path.join(baseOutputDir, `video_metadata_${lessonId}.json`);
        const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
        const parts = lessonId.split('-');
        const langId = meta.course || parts[1];
        const lessonNum = meta.lessonNumber || meta.round || parseInt(parts[3] || '1', 10);
        const langMeta = LANGUAGES_77.find(l => l.id === langId);
        const built = langMeta
          ? (typeof buildLessonDataAsync === 'function' ? await buildLessonDataAsync(langMeta, lessonNum) : buildLessonData(langMeta, lessonNum))
          : {};

        lesson = {
          id: lessonId,
          course: langId,
          courseName: meta.courseName || (langMeta ? langMeta.name : langId),
          lessonNumber: lessonNum,
          title: meta.title || built.title || lessonId,
          renderedFile: meta.renderedFile || built.renderedFile,
          thumbnailFile: meta.thumbnailFile || built.thumbnailFile,
          youtubeTitle: meta.youtubeTitle || built.youtubeTitle || meta.title || lessonId,
          youtubeDescription: meta.youtubeDescription || built.youtubeDescription || '',
          youtubeTags: meta.youtubeTags || built.youtubeTags || ['polyglot', 'til organish'],
          slideTimestamps: meta.slideTimestamps || null,
          videoDurationSec: meta.videoDurationSec || 0
        };
      } catch (e) {}
    }

    if (!lesson) throw new Error(`Dars topilmadi: ${lessonId}`);

    let videoPath = path.join(baseOutputDir, lesson.renderedFile);
    const phoneBackupPath = path.join(__dirname, 'phone_backup', lesson.renderedFile);
    if (!fs.existsSync(videoPath) && fs.existsSync(phoneBackupPath)) {
      videoPath = phoneBackupPath;
    }
    const pad3Num = String(lesson.lessonNumber || 1).padStart(3, '0');
    const lightThumbName = `thumb_light_${lesson.course}_${pad3Num}.png`;
    const lightThumbPath = path.join(baseOutputDir, lightThumbName);
    let thumbPath = path.join(baseOutputDir, lesson.thumbnailFile || `thumbnail_${lesson.course}_${pad3Num}.png`);
    if (fs.existsSync(lightThumbPath) && fs.statSync(lightThumbPath).size > 1024) {
      thumbPath = lightThumbPath;
    }

    if (!fs.existsSync(videoPath)) {
      throw new Error(`Video fayl hali render qilinmagan: ${lesson.renderedFile}`);
    }

    const totalBytes = fs.statSync(videoPath).size;
    if (totalBytes < 2 * 1024 * 1024) {
      throw new Error(`Video fayli juda kichik/buzilgan (${Math.round(totalBytes / 1024)} KB < 2 MB): ${lesson.renderedFile}. Qayta render talab etiladi!`);
    }
    const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);

    onProgress(`🚀 YouTube yuklash tayyorgarligi: "${lesson.title}"...`);
    onProgress(`📦 Fayl hajmi: ${totalMB} MB`);

    const emitProgress = (progressData) => {
      if (onProgressDetail) {
        onProgressDetail(progressData);
      }
      if (progressData.message) {
        onProgress(progressData.message);
      }
    };

    // Agar haqiqiy Google API token mavjud bo'lsa
    if (this.isConnected()) {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });

      const rawTitle = lesson.youtubeTitle || lesson.youtube?.title || lesson.title;
      const safeTitle = sanitizeYouTubeText(rawTitle).slice(0, 100);

      // Duplikatga qarshi to'liq jonli kanal tekshiruvi (Barcha 500+ videolarni keshi bilan qidiradi!)
      try {
        const existingYt = await this.findExistingChannelVideo({
          ...lesson,
          youtubeTitle: safeTitle
        });
        if (existingYt && existingYt.videoId) {
          const exUrl = `https://youtu.be/${existingYt.videoId}`;
          onProgress(`🛡️ [Duplikat Oldi Olindi] "${safeTitle}" allaqachon YouTube'da mavjud: ${exUrl}`);
          return {
            success: true,
            videoId: existingYt.videoId,
            videoUrl: exUrl,
            scheduledAt,
            deduplicated: true,
            publishedAt: new Date().toISOString()
          };
        }
      } catch (dupCheckErr) {}

      let safeDescription = sanitizeYouTubeText(lesson.youtubeDescription || lesson.youtube?.description || '');
      try {
        const realDurSec = (await probeVideoDurationSec(videoPath)) || lesson.videoDurationSec || 0;
        safeDescription = syncDescriptionTimestampsToDuration(safeDescription, realDurSec, lesson.slideTimestamps || null);
      } catch (tsErr) {}
      try {
        const tgCfg = getTelegramConfig();
        const links = resolveDonateLinks(tgCfg);
        const chUser = String(tgCfg.channelUsername || 'all_lessons_for_you').replace(/^@/, '');
        const grUser = String(tgCfg.groupUsername || 'all_lessons_for_u').replace(/^@/, '');
        const botUser = links.botUsername || 'alllessons_bot';
        if (!safeDescription.includes('start=pdf_')) {
          const dBlock = buildYouTubeDonateBlock({
            course: lesson.course || '',
            lessonNumber: lesson.lessonNumber || 0
          });
          const footerLines = [
            '',
            '---------------------------------------------------',
            `📢 Telegram Darslar Kanali: https://t.me/${chUser}`,
            `💬 Savol-javob Guruhi: https://t.me/${grUser}`,
            dBlock
          ];
          safeDescription += footerLines.join('\n');
        }
      } catch (e) {}
      const aiDisclaimer = `\n\n---------------------------------------------------\nℹ️ MUALLIFLIK HUQUQI VA SHAFFOFLIK (AI DISCLOSURE):\n🤖 Ushbu ta'limiy video va ovozlar ilg'or Sun'iy Intellekt (AI) texnologiyalari yordamida sifatli ta'lim berish maqsadida yaratilgan.\nBarcha ta'limiy materiallar original metodika asosida tayyorlangan.\nAI asosida yaratilgan video / Content created with AI for educational purposes.\n---------------------------------------------------\n#AIVideo #SuniyIntellekt #AIAsosidaYaratilgan #Talim`;

      if (!safeDescription.includes('AI asosida yaratilgan video') && !safeDescription.includes('Sun\'iy Intellekt')) {
        safeDescription = (safeDescription + aiDisclaimer).slice(0, 5000);
      } else {
        safeDescription = safeDescription.slice(0, 5000);
      }

      let safeTags = (lesson.youtubeTags || lesson.youtube?.tags || []).map(t => sanitizeYouTubeText(t)).filter(Boolean);
      const aiTags = ['AI asosida yaratilgan video', "sun'iy intellekt ta'lim", 'AI video', 'AI darslar', 'AI generated'];
      aiTags.forEach(t => {
        if (!safeTags.includes(t)) safeTags.push(t);
      });

      const requestBody = {
        snippet: {
          title: safeTitle,
          description: safeDescription,
          tags: safeTags,
          categoryId: '27', // Ta'lim (Education)
          defaultLanguage: 'uz',
          defaultAudioLanguage: 'uz'
        },
        status: {
          selfDeclaredMadeForKids: false
        }
      };

      // YouTube Scheduled Publishing (Rejalashtirilgan nashr - faqat kelajakdagi vaqt uchun publishAt qo'yiladi)
      if (scheduledAt) {
        const publishDate = new Date(scheduledAt);
        if (!isNaN(publishDate.getTime()) && publishDate.getTime() > Date.now() + 120000) {
          requestBody.status.privacyStatus = 'private';
          requestBody.status.publishAt = publishDate.toISOString();
          onProgress(`⏱️ YouTube Rejali Nashr (PublishAt): ${publishDate.toLocaleString('uz-UZ')}`);
        } else {
          requestBody.status.privacyStatus = privacyStatus || 'public';
          onProgress(`🌐 Vaqti yetganligi sababli darhol 'public' holatda chop etilmoqda!`);
        }
      } else {
        requestBody.status.privacyStatus = privacyStatus || 'public';
      }

      onProgress(`📡 Video YouTube serverlariga uzatilmoqda (Full HD 1080p)...`);

      const fileStream = fs.createReadStream(videoPath);
      let uploadedBytes = 0;
      const startTime = Date.now();
      let lastReportTime = 0;

      // Haqiqiy stream oqimini monitoring qilish
      fileStream.on('data', (chunk) => {
        uploadedBytes += chunk.length;
        const now = Date.now();
        if (now - lastReportTime >= 400 || uploadedBytes === totalBytes) {
          lastReportTime = now;
          const percent = Math.min(99, Math.round((uploadedBytes / totalBytes) * 100));
          const elapsedSec = (now - startTime) / 1000;
          const speedBytes = elapsedSec > 0 ? uploadedBytes / elapsedSec : 0;
          const speedMB = (speedBytes / (1024 * 1024)).toFixed(1);
          const uploadedMB = (uploadedBytes / (1024 * 1024)).toFixed(1);
          const remainingBytes = Math.max(0, totalBytes - uploadedBytes);
          const etaSec = speedBytes > 0 ? Math.round(remainingBytes / speedBytes) : 0;
          const etaFormatted = formatETA(etaSec);

          emitProgress({
            lessonId,
            lessonNumber: lesson.lessonNumber,
            title: lesson.title,
            percent,
            uploadedBytes,
            totalBytes,
            uploadedMB,
            totalMB,
            speedMB,
            etaSec,
            etaFormatted,
            stage: 'video_upload',
            message: `📊 [Yuklash] ${percent}% (${uploadedMB} / ${totalMB} MB) • Tezlik: ${speedMB} MB/s • Qolgan vaqt: ${etaFormatted}`
          });
        }
      });

      const res = await youtube.videos.insert(
        {
          part: ['snippet', 'status'],
          requestBody,
          media: {
            body: fileStream
          }
        },
        {
          onUploadProgress: (evt) => {
            if (evt && evt.bytesRead) {
              const now = Date.now();
              const percent = Math.min(99, Math.round((evt.bytesRead / totalBytes) * 100));
              const elapsedSec = (now - startTime) / 1000;
              const speedBytes = elapsedSec > 0 ? evt.bytesRead / elapsedSec : 0;
              const speedMB = (speedBytes / (1024 * 1024)).toFixed(1);
              const uploadedMB = (evt.bytesRead / (1024 * 1024)).toFixed(1);
              const remainingBytes = Math.max(0, totalBytes - evt.bytesRead);
              const etaSec = speedBytes > 0 ? Math.round(remainingBytes / speedBytes) : 0;
              const etaFormatted = formatETA(etaSec);

              emitProgress({
                lessonId,
                lessonNumber: lesson.lessonNumber,
                title: lesson.title,
                percent,
                uploadedBytes: evt.bytesRead,
                totalBytes,
                uploadedMB,
                totalMB,
                speedMB,
                etaSec,
                etaFormatted,
                stage: 'video_upload'
              });
            }
          }
        }
      );

      const videoId = res.data.id;
      const videoUrl = `https://youtu.be/${videoId}`;
      if (Array.isArray(this._cachedChannelVideos)) {
        this._cachedChannelVideos.unshift({ id: videoId, title: safeTitle, url: videoUrl, publishedAt: new Date().toISOString() });
      }
      onProgress(`✅ Video oqimi to'liq uzatildi! YouTube ID: ${videoId}`);

      // Och rangli madaniy muqovani (Bright Cultural Thumbnail) tayyorlash va YouTube'ga yuklash
      try {
        const pad3 = String(lesson.lessonNumber || 1).padStart(3, '0');
        const lightThumbPath = path.join(baseOutputDir, `thumb_light_${lesson.course}_${pad3}.png`);
        let finalThumbPath = null;

        if (fs.existsSync(lightThumbPath) && fs.statSync(lightThumbPath).size > 10000) {
          finalThumbPath = lightThumbPath;
        } else {
          // Mavjud muqova allaqachon yangi och rangli (450KB+ va 21-noyabrdan keyin yaratilgan) ekanini tekshirish
          const minCulturalDate = new Date('2026-11-21T00:00:00Z').getTime();
          if (fs.existsSync(thumbPath)) {
            const st = fs.statSync(thumbPath);
            if (st.size > 450000 && st.mtimeMs >= minCulturalDate) {
              finalThumbPath = thumbPath;
            }
          }
          if (!finalThumbPath) {
            try {
              const { renderCulturalThumbnail } = require('./cultural_thumbnail_renderer');
              const { LANGUAGES_77 } = require('./polyglot/languages_catalog');
              const langObj = LANGUAGES_77.find(l => l.id === lesson.course);
              onProgress(`🎨 Yangi och rangli madaniy muqova yaratilmoqda (${lesson.course} ${lesson.lessonNumber}-dars)...`);
              await renderCulturalThumbnail({
                course: lesson.course,
                courseName: lesson.courseName || (langObj ? langObj.name : lesson.course),
                nativeLang: lesson.nativeLang || (String(lesson.course || '').startsWith('ru_') ? 'ru' : (String(lesson.course || '').startsWith('en_') ? 'en' : (String(lesson.course || '').startsWith('tr_') ? 'tr' : 'uz'))),
                lessonNumber: lesson.lessonNumber || 1
              }, lightThumbPath);
              if (fs.existsSync(lightThumbPath) && fs.statSync(lightThumbPath).size > 10000) {
                finalThumbPath = lightThumbPath;
              }
            } catch (genErr) {
              onProgress(`⚠️ Och muqova generatorida ogohlantirish: ${genErr.message}`);
            }
          }
          if (!finalThumbPath && fs.existsSync(thumbPath)) {
            finalThumbPath = thumbPath;
          }
        }

        if (finalThumbPath && fs.existsSync(finalThumbPath)) {
          emitProgress({
            lessonId,
            lessonNumber: lesson.lessonNumber,
            title: lesson.title,
            percent: 99,
            uploadedMB: totalMB,
            totalMB,
            speedMB: '0.0',
            etaSec: 2,
            etaFormatted: '~2 soniya',
            stage: 'thumbnail_upload',
            message: `📸 Och rangli YouTube muqovasi (Thumbnail) yuklanmoqda...`
          });

          await youtube.thumbnails.set({
            videoId: videoId,
            media: {
              mimeType: 'image/png',
              body: fs.createReadStream(finalThumbPath)
            }
          });
          onProgress(`✅ Och rangli YouTube muqovasi muvaffaqiyatli yuklandi! (${path.basename(finalThumbPath)})`);
        }
      } catch (thumbErr) {
        onProgress(`⚠️ Muqova yuklashda ogohlantirish: ${thumbErr.message}`);
      }

      // YouTube kurs pleylistiga qo'shish (Har bir til alohida mustaqil pleylistga)
      let playlistId = null;
      if (lesson.course === 'turkish') {
        playlistId = this.getCoursePlaylistId();
      } else if (lesson.course === 'russian') {
        playlistId = 'PLNriQKlfpcm4';
      } else if (lesson.course) {
        playlistId = await this.getOrCreateLanguagePlaylist(lesson.course, lesson.courseName);
      } else {
        playlistId = 'PLDKVmjTlN5Bs'; // Jahon tillari (Poliglot) umumiy pleylisti
      }

      if (playlistId) {
        try {
          onProgress(`📑 Video rasmiy kurs pleylistiga joylashtirilmoqda...`);
          await this.addVideoToPlaylist(videoId, playlistId);
          onProgress(`✅ Video rasmiy kurs pleylistiga muvaffaqiyatli qo'shildi!`);
        } catch (plErr) {
          onProgress(`⚠️ Pleylistga qo'shishda ogohlantirish: ${plErr.message}`);
        }
      }

      try {
        await this.postOwnerLessonComment(videoId, lesson);
      } catch (cErr) {}

      emitProgress({
        lessonId,
        lessonNumber: lesson.lessonNumber,
        title: lesson.title,
        percent: 100,
        uploadedMB: totalMB,
        totalMB,
        speedMB: '0.0',
        etaSec: 0,
        etaFormatted: 'Tugatildi',
        stage: 'completed',
        message: `🎉 Video 100% muvaffaqiyatli yuklandi: ${videoUrl}`
      });

      return {
        success: true,
        videoId,
        videoUrl,
        scheduledAt,
        publishedAt: new Date().toISOString()
      };
    } else {
      // API kalitlari ulanmagan holatda realistik simulyatsiya
      onProgress(`ℹ️ Google Cloud client_secrets.json ulanmagan — Sinov / Simulyatsiya rejimi.`);
      const simulatedSteps = [15, 35, 55, 75, 90, 100];
      for (const pct of simulatedSteps) {
        await new Promise(r => setTimeout(r, 400));
        const upMB = ((totalBytes * pct / 100) / (1024 * 1024)).toFixed(1);
        emitProgress({
          lessonId,
          lessonNumber: lesson.lessonNumber,
          title: lesson.title,
          percent: pct,
          uploadedMB: upMB,
          totalMB,
          speedMB: '3.5',
          etaSec: Math.round((100 - pct) * 0.1),
          etaFormatted: formatETA(Math.round((100 - pct) * 0.1)),
          stage: pct === 100 ? 'completed' : 'video_upload',
          message: `📊 [Yuklash] ${pct}% (${upMB} / ${totalMB} MB) • Qolgan vaqt: ${formatETA(Math.round((100 - pct) * 0.1))}`
        });
      }

      const simulatedId = `mock_${lesson.id}_${Date.now().toString(36)}`;
      return {
        success: true,
        isSimulated: true,
        videoId: simulatedId,
        videoUrl: `https://youtu.be/${simulatedId}`,
        scheduledAt,
        publishedAt: new Date().toISOString()
      };
    }
  }

  // Kanaldagi BARCHA yuklangan videolardan takroriy dars bor-yo'qligini keshlangan holda aniq tekshirish
  async findExistingChannelVideo(lesson) {
    if (!this.isConnected() || !lesson) return null;
    try {
      const videos = await this.getAllChannelVideosCached(5 * 60 * 1000, false);
      const targetTitle = normalizeMatchText(lesson.youtubeTitle || lesson.title);
      const lessonNum = Number(lesson.lessonNumber || 0);
      const aliases = buildCourseTitleAliases(lesson.course, lesson.courseName);
      const numRe = lessonNum > 0 ? new RegExp(`(?:^|\\s)${lessonNum}\\s*dars(?:\\s|$)`) : null;

      for (const it of (videos || [])) {
        const vTitle = it.title || '';
        const vNorm = normalizeMatchText(vTitle);
        const vid = it.id;
        if (!vid || !vNorm) continue;
        if (targetTitle && (vNorm === targetTitle || (targetTitle.length >= 16 && vNorm.includes(targetTitle)))) {
          return { videoId: vid, title: vTitle };
        }
        if (numRe && numRe.test(vNorm) && aliases.length > 0) {
          const matchedCourse = aliases.some(a => a.length >= 3 && new RegExp(`(?:^|\\s)${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s|$)`).test(vNorm));
          if (matchedCourse) {
            return { videoId: vid, title: vTitle };
          }
        }
      }
    } catch (e) {}
    return null;
  }

  // Har bir yangi yuklangan video yoki Short ostiga havolalar, PDF lug'at va Donat izohini avtomatik joylash
  async postOwnerLessonComment(videoId, lesson = {}, options = {}) {
    if (!this.isConnected() || !videoId || String(videoId).startsWith('mock_')) return null;
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const course = lesson.course || (String(lesson.lessonId || '').startsWith('rus-') ? 'russian' : '');
      const lNum = Number(lesson.lessonNumber || 0);
      const links = getDonationLinks();
      const pdfUrl = links.botPdfUrl(course, lNum);
      const donateBlock = buildYouTubeDonateBlock({ course, lessonNumber: lNum });
      const topicHint = lesson.title ? `"${lesson.title}"` : 'bugungi dars';
      const mainVideoUrl = options.mainVideoUrl || '';
      const isShort = Boolean(options.isShort || mainVideoUrl);
      let tgChannelUrl = 'https://t.me/all_lessons_for_u';
      try {
        const tgCfg = getTelegramConfig();
        const chName = tgCfg?.channelUsername || tgCfg?.groupUsername || 'all_lessons_for_u';
        tgChannelUrl = `https://t.me/${String(chName).replace(/^@/, '')}`;
      } catch (e) {}

      const rawLines = isShort ? [
        mainVideoUrl ? `🎬 TO'LIQ VIDEO DARS (8–12 daqiqa): ${mainVideoUrl}` : '',
        `📄 BEPUL PDF LUG'AT VA KONSPEKT (${lNum > 0 ? `${lNum}-dars` : 'darslik'}): ${pdfUrl}`,
        `📢 Telegram kanal: ${tgChannelUrl}`,
        '',
        `✍️ Bugungi darsdan o'rgangan kamida bitta so'z yoki gapingizni shu kommentariyaga yozib qoldiring!`,
        '',
        donateBlock
      ] : [
        `📄 BEPUL PDF LUG'AT VA KONSPEKT (${lNum > 0 ? `${lNum}-dars` : 'darslik'}): ${pdfUrl}`,
        '',
        `✍️ Uyga vazifa: ${topicHint} bo'yicha o'rgangan kamida bitta gapingizni shu izohga yozib qoldiring!`,
        '',
        donateBlock
      ];

      const commentText = rawLines.filter((line, i, arr) => !(line === '' && arr[i - 1] === '')).join('\n').trim();

      const res = await youtube.commentThreads.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            videoId,
            topLevelComment: {
              snippet: {
                textOriginal: commentText
              }
            }
          }
        }
      });
      const cid = res.data?.id || true;
      if (onProgress) onProgress(`💬 [Izoh Joylandi] ${isShort ? 'Short havolalari' : 'Dars izohi'} yozildi (commentId: ${cid})`);
      return cid;
    } catch (e) {
      if (onProgress) onProgress(`⚠️ [Izoh Xatosi] ${videoId}: ${e.message}`);
      return null;
    }
  }

  // 30-50 soniyalik vertikal #Shorts videosini YouTube ga yuklash va asosiy darsga bog'lash
  async uploadShortVideo({ shortPath, lesson = {}, shortMetadata = {}, mainVideoUrl = '', onProgress = console.log }) {
    if (!this.isConnected()) return { success: false, reason: 'not_connected' };
    if (!shortPath || !fs.existsSync(shortPath)) return { success: false, reason: 'missing_file' };
    try {
      const youtube = google.youtube({ version: 'v3', auth: this.oauth2Client });
      const course = lesson.course || shortMetadata.course || 'english';
      const lNum = Number(lesson.lessonNumber || shortMetadata.lessonNumber || 1);
      const langName = lesson.courseName || course;
      const rawTitle = shortMetadata.title || `${langName}: Eng muhim iboralar (${lNum}-dars) #Shorts`;
      const safeTitle = sanitizeYouTubeText(rawTitle).slice(0, 100);
      const donateBlock = buildYouTubeDonateBlock({ course, lessonNumber: lNum });
      const rawDesc = shortMetadata.description || [
        `⚡ ${langName} ${lNum}-Dars (Qisqa #Shorts)`,
        mainVideoUrl ? `🎥 To'liq 8-12 daqiqalik dars: ${mainVideoUrl}` : '',
        '',
        donateBlock,
        '',
        `#Shorts #${String(langName).replace(/\s+/g, '')} #TilOrganish`
      ].filter(Boolean).join('\n');
      const safeDescription = sanitizeYouTubeText(rawDesc).slice(0, 4900);

      onProgress(`📲 [Short Yuklash] "${safeTitle}" YouTube #Shorts ga yuklanmoqda...`);
      const res = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: {
          snippet: {
            title: safeTitle,
            description: safeDescription,
            tags: shortMetadata.tags || ['Shorts', langName.toLowerCase(), 'til organish'],
            categoryId: '27',
            defaultLanguage: 'uz',
            defaultAudioLanguage: 'uz'
          },
          status: {
            privacyStatus: 'public',
            selfDeclaredMadeForKids: false
          }
        },
        media: {
          body: fs.createReadStream(shortPath)
        }
      });
      const vid = res.data?.id;
      if (vid) {
        onProgress(`✅ [Short Yuklandi] https://youtube.com/shorts/${vid}`);
        await this.postOwnerLessonComment(vid, { ...lesson, course, lessonNumber: lNum }, { mainVideoUrl, isShort: true, onProgress }).catch(() => {});
        return { success: true, videoId: vid, url: `https://youtube.com/shorts/${vid}` };
      }
      return { success: false, reason: 'no_video_id' };
    } catch (e) {
      onProgress(`⚠️ [Short Yuklash] Xatolik: ${e.message}`);
      return { success: false, error: e.message };
    }
  }
}

module.exports = { YouTubeUploader };
