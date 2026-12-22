// main/gdrive_backup.js
// Google Drive Cloud Backup, Organized Course Hierarchy & Restore Manager
// Maqsadli hisob: uchinchiakountim@gmail.com (5 TB xotira)
// Barcha dars videolari, och muqovalari, metama'lumotlari va klaster sinxronizatsiyasi uchun tartibli Drive tuzilmasi

const fs = require('fs');
const path = require('path');
const { google } = require('./node_modules/googleapis');

let LANGUAGES_77 = [];
try {
  ({ LANGUAGES_77 } = require('./polyglot/languages_catalog'));
} catch (e) {
  LANGUAGES_77 = [];
}

const GDRIVE_STATE_FILE = path.join(__dirname, 'gdrive_state.json');
const GDRIVE_TOKENS_FILE = path.join(__dirname, 'gdrive_tokens.json');
const GDRIVE_CLIENT_SECRETS_FILE = path.join(__dirname, 'gdrive_client_secrets.json');
const CLIENT_SECRETS_FILE = path.join(__dirname, 'client_secrets.json');
const TARGET_ACCOUNT = 'uchinchiakountim@gmail.com';
const TARGET_QUOTA = '5 TB';
const ARCHIVE_FOLDER_NAME = 'YouTube_Polyglot_Archive';
const CLUSTER_SYNC_FOLDER_NAME = '_Cluster_Sync';
const PROJECT_DOCS_FOLDER_NAME = '_Project_Code_And_Docs';
const TEST_ARCHIVE_FOLDER_NAME = '_Test_Arxiv';
const QUARANTINE_ARCHIVE_FOLDER_NAME = '_Takror_Va_Sifatsiz_Darslar_Karantini';
const QUARANTINE_ROOT_ID = '1YLndrxWSwRtz1A_MY7sng2b0R7I2Ufiu';
const QUARANTINE_FOLDER_NAMES = new Set([
  QUARANTINE_ARCHIVE_FOLDER_NAME,
  'Karantin_Videos',
  'Karantin_Thumbnails',
  'Karantin_Metadata'
]);
const QUARANTINE_CUTOFF_ISO = '2026-12-07T04:58:00.000Z';
const QUARANTINE_CUTOFF_MS = Date.parse(QUARANTINE_CUTOFF_ISO);
const STUDIO_PRO_CUTOFF_ISO = '2026-12-13T18:00:00.000Z';
const STUDIO_PRO_CUTOFF_MS = Date.parse(STUDIO_PRO_CUTOFF_ISO);
const RUSSIAN_STUDIO_PRO_CUTOFF_ISO = '2026-12-15T14:30:00.000Z';
const RUSSIAN_STUDIO_PRO_CUTOFF_MS = Date.parse(RUSSIAN_STUDIO_PRO_CUTOFF_ISO);

function isLegacyPreStudioProRussianVideo(fileName, isoOrMsTime) {
  if (!fileName || !isoOrMsTime) return false;
  const base = path.basename(String(fileName));
  let m = base.match(/^rus_lesson_(\d+)_/i);
  if (!m) m = base.match(/^lesson_russian_(\d+)\.mp4$/i);
  if (!m) m = base.match(/^polyglot-russian-lesson-(\d+)\.mp4$/i);
  if (!m) m = base.match(/^rus-lesson-(\d+)\.mp4$/i);
  if (!m) return false;
  const lessonNum = parseInt(m[1], 10);
  // 1..66 va 68..73 darslar allaqachon YouTube ga chiqqan; qolgan 67, 74..200 darslar Studio Pro v3 (8-10+ daq) bo'lishi shart
  if (!(lessonNum === 67 || lessonNum >= 74)) return false;
  const ts = typeof isoOrMsTime === 'number' ? isoOrMsTime : Date.parse(String(isoOrMsTime));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return ts < RUSSIAN_STUDIO_PRO_CUTOFF_MS;
}

function isStalePreQuarantinePolyglotVideo(fileName, isoOrMsTime) {
  if (!fileName || !isoOrMsTime) return false;
  const base = path.basename(String(fileName));
  let m = base.match(/^lesson_([a-z0-9_]+)_(\d+)\.mp4$/i);
  if (!m) {
    m = base.match(/^polyglot-([a-z0-9_]+)-lesson-(\d+)\.mp4$/i);
  }
  if (!m) return false;
  const course = m[1].toLowerCase();
  const lessonNum = parseInt(m[2], 10);
  if (course === 'turkish' || course === 'russian' || lessonNum < 2) return false;
  const ts = typeof isoOrMsTime === 'number' ? isoOrMsTime : Date.parse(String(isoOrMsTime));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return ts < QUARANTINE_CUTOFF_MS;
}

function isLegacyPreStudioProPolyglotVideo(fileName, isoOrMsTime) {
  if (!fileName || !isoOrMsTime) return false;
  const base = path.basename(String(fileName));
  let m = base.match(/^lesson_([a-z0-9_]+)_(\d+)\.mp4$/i);
  if (!m) {
    m = base.match(/^polyglot-([a-z0-9_]+)-lesson-(\d+)\.mp4$/i);
  }
  if (!m) return false;
  const course = m[1].toLowerCase();
  const lessonNum = parseInt(m[2], 10);
  if (course === 'turkish' || course === 'russian' || lessonNum < 1) return false;
  const ts = typeof isoOrMsTime === 'number' ? isoOrMsTime : Date.parse(String(isoOrMsTime));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return ts < STUDIO_PRO_CUTOFF_MS;
}

const PRIORITY_COURSE_FOLDERS = {
  turkish: '01_Turk_tili',
  russian: '02_Rus_tili',
  english: '03_Ingliz_tili',
  arabic: '04_Arab_tili',
  german: '05_Nemis_tili',
  spanish: '06_Ispan_tili',
  french: '07_Fransuz_tili',
  chinese: '08_Xitoy_tili',
  korean: '09_Koreys_tili',
  kazakh: '10_Qozoq_tili'
};

// Sort language IDs longest-first so prefixes (e.g. karakalpak vs kazakh) never collide
const SORTED_LANG_IDS = LANGUAGES_77
  .map(l => l.id)
  .filter(Boolean)
  .sort((a, b) => b.length - a.length);

function sanitizeDriveFolderName(str) {
  return String(str || 'Umumiy')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function getCourseFolderName(courseId) {
  if (!courseId) return '99_Boshqa_darslar';
  const cleanId = String(courseId).toLowerCase().trim();
  if (PRIORITY_COURSE_FOLDERS[cleanId]) {
    return PRIORITY_COURSE_FOLDERS[cleanId];
  }
  try {
    const { getMultiAudienceFolderName } = require('./polyglot/multi_audience_catalog');
    const maFolder = getMultiAudienceFolderName(cleanId);
    if (maFolder) return maFolder;
  } catch (e) {}
  const idx = LANGUAGES_77.findIndex(l => l.id === cleanId);
  if (idx !== -1) {
    const lang = LANGUAGES_77[idx];
    const orderNum = String(idx + 11).padStart(2, '0');
    const cleanName = sanitizeDriveFolderName(lang.name);
    return `${orderNum}_${cleanName}`;
  }
  return `90_${sanitizeDriveFolderName(cleanId)}`;
}

function classifyArchiveFile(fileName, explicitCourse = null) {
  const baseName = path.basename(String(fileName || ''));
  const lower = baseName.toLowerCase();

  const isTestOrTemp =
    lower.startsWith('test_') ||
    lower.startsWith('inspect_temp_') ||
    lower.startsWith('slide_vid_') ||
    lower.startsWith('temp_');

  let subFolder = 'Other';
  if (lower.endsWith('.mp4') || lower.endsWith('.mkv') || lower.endsWith('.mov')) {
    subFolder = 'Videos';
  } else if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp')) {
    subFolder = 'Thumbnails';
  } else if (lower.endsWith('.json')) {
    subFolder = 'Metadata';
  }

  let course = explicitCourse ? String(explicitCourse).toLowerCase().trim() : null;

  if (!course && !isTestOrTemp) {
    // 1. Explicit polyglot-<course>-lesson-<num>
    const polyDash = lower.match(/polyglot-([a-z0-9_]+)-lesson-/);
    if (polyDash) {
      course = polyDash[1];
    }
  }

  if (!course && !isTestOrTemp) {
    // 2. thumb_light_<course>_... or thumbnail_<course>_... or lesson_<course>_...
    for (const langId of SORTED_LANG_IDS) {
      if (
        lower.startsWith(`thumb_light_${langId}_`) ||
        lower.startsWith(`thumbnail_${langId}_`) ||
        lower.startsWith(`thumb_${langId}_`) ||
        lower.startsWith(`lesson_${langId}_`)
      ) {
        course = langId;
        break;
      }
    }
  }

  if (!course && !isTestOrTemp) {
    // 3. Russian legacy naming
    if (
      lower.startsWith('rus_lesson_') ||
      lower.startsWith('rus-lesson-') ||
      lower.startsWith('thumbnail_rus_') ||
      lower.startsWith('thumb_rus_') ||
      lower.startsWith('video_metadata_rus-')
    ) {
      course = 'russian';
    }
  }

  if (!course && !isTestOrTemp) {
    // 4. Turkish legacy naming: lesson_01_..., thumbnail_lesson_01.png, thumbnail_01.png
    if (
      /^lesson_\d+/.test(lower) ||
      /^thumbnail_lesson_\d+/.test(lower) ||
      /^thumbnail_\d+\./.test(lower) ||
      /^thumb_\d+\./.test(lower) ||
      /^video_metadata_lesson-\d+/.test(lower) ||
      lower.includes('turkish_story')
    ) {
      course = 'turkish';
    }
  }

  return {
    fileName: baseName,
    course: course || (isTestOrTemp ? 'test' : 'other'),
    courseFolderName: isTestOrTemp ? TEST_ARCHIVE_FOLDER_NAME : getCourseFolderName(course),
    subFolder: isTestOrTemp ? null : subFolder,
    isTestOrTemp
  };
}

class GDriveBackupManager {
  constructor(broadcastLog = console.log) {
    this.broadcastLog = broadcastLog;
    this.targetAccount = TARGET_ACCOUNT;
    this.targetQuota = TARGET_QUOTA;
    this.folderName = ARCHIVE_FOLDER_NAME;
    this.state = this.loadState();
    this.oauth2Client = null;
    this.drive = null;
    this.archiveFolderId = this.state.archiveFolderId || null;
    this.folderCache = this.state.folderCache || {};
    this._folderLocks = new Map();
    this._fileUploadLocks = new Map();
    this._quarantineIdsCache = null;
    this._uploadLocksFolderId = null;
    this.authExpired = false;
    this.authError = null;
    this._lastAuthAlertMs = 0;

    this.initOAuth();
  }

  handleDriveError(err, contextLabel = '') {
    const rawMsg = [
      err && err.message,
      err && err.response && err.response.data && err.response.data.error,
      err && err.response && err.response.data && err.response.data.error_description
    ].filter(Boolean).join(' ');
    if (/invalid_grant|token has been expired or revoked/i.test(rawMsg)) {
      this.authExpired = true;
      this.authError = 'invalid_grant: Token has been expired or revoked.';
      const now = Date.now();
      if (now - this._lastAuthAlertMs > 10 * 60 * 1000) {
        this._lastAuthAlertMs = now;
        this.broadcastLog(`🚨 [Google Drive OAuth] Token muddati tugagan (invalid_grant)! Yuklash va klaster sinxronizatsiyasi to'xtadi. Iltimos, Google Cloud'da ilovani "In production" qiling va Drive'ni qayta ulang.${contextLabel ? ' [' + contextLabel + ']' : ''}`);
      }
      return true;
    }
    return false;
  }

  loadState() {
    if (fs.existsSync(GDRIVE_STATE_FILE)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(GDRIVE_STATE_FILE, 'utf8'));
        return {
          backedUpFiles: parsed.backedUpFiles || {},
          totalBackedUp: parsed.totalBackedUp || 0,
          folderCache: parsed.folderCache || {},
          ...parsed
        };
      } catch (e) {
        return { backedUpFiles: {}, totalBackedUp: 0, folderCache: {} };
      }
    }
    return { backedUpFiles: {}, totalBackedUp: 0, folderCache: {} };
  }

  saveState() {
    try {
      this.state.lastSaved = new Date().toISOString();
      this.state.targetAccount = this.targetAccount;
      this.state.archiveFolderId = this.archiveFolderId;
      this.state.folderCache = this.folderCache;
      this.state.totalBackedUp = Object.keys(this.state.backedUpFiles || {}).length;
      const payload = JSON.stringify(this.state);
      const tmpPath = `${GDRIVE_STATE_FILE}.tmp.${process.pid}`;
      fs.writeFileSync(tmpPath, payload, 'utf8');
      fs.renameSync(tmpPath, GDRIVE_STATE_FILE);
    } catch (e) {
      try {
        fs.writeFileSync(GDRIVE_STATE_FILE, JSON.stringify(this.state), 'utf8');
      } catch (e2) {
        console.error('GDrive state saqlashda xatolik:', e2.message);
      }
    }
  }

  getActiveSecretsPath() {
    if (fs.existsSync(GDRIVE_CLIENT_SECRETS_FILE)) {
      return { path: GDRIVE_CLIENT_SECRETS_FILE, isCustom: true };
    }
    return { path: CLIENT_SECRETS_FILE, isCustom: false };
  }

  saveCustomClientConfig(clientId, clientSecret, redirectUri = 'http://localhost:3000/api/gdrive/oauth2callback') {
    const cleanId = String(clientId || '').trim();
    const cleanSecret = String(clientSecret || '').trim();
    if (!cleanId || !cleanSecret) {
      throw new Error("Client ID va Client Secret bo'sh bo'lmasligi kerak");
    }
    const payload = {
      web: {
        client_id: cleanId,
        client_secret: cleanSecret,
        auth_uri: 'https://accounts.google.com/o/oauth2/auth',
        token_uri: 'https://oauth2.googleapis.com/token',
        redirect_uris: [
          redirectUri,
          'http://localhost:3000/api/youtube/auth/callback'
        ]
      }
    };
    fs.writeFileSync(GDRIVE_CLIENT_SECRETS_FILE, JSON.stringify(payload, null, 2), 'utf8');
    this.initOAuth();
    return payload;
  }

  initOAuth() {
    const { path: secretsFile, isCustom } = this.getActiveSecretsPath();
    this.usingCustomClient = isCustom;
    if (!fs.existsSync(secretsFile)) return;
    try {
      const secrets = JSON.parse(fs.readFileSync(secretsFile, 'utf8'));
      const conf = secrets.installed || secrets.web;
      if (!conf) return;

      const defaultCallback = isCustom
        ? 'http://localhost:3000/api/gdrive/oauth2callback'
        : 'http://localhost:3000/api/youtube/auth/callback';
      const redirectUri = (conf.redirect_uris && conf.redirect_uris[0]) || defaultCallback;
      this.activeRedirectUri = redirectUri;
      this.activeClientId = conf.client_id;

      this.oauth2Client = new google.auth.OAuth2(
        conf.client_id,
        conf.client_secret,
        redirectUri
      );

      this.oauth2Client.on('tokens', (newTokens) => {
        try {
          let merged = {};
          if (fs.existsSync(GDRIVE_TOKENS_FILE)) {
            merged = JSON.parse(fs.readFileSync(GDRIVE_TOKENS_FILE, 'utf8'));
          }
          const nowMs = Date.now();
          const hasNewRefresh = !!(newTokens && newTokens.refresh_token && newTokens.refresh_token !== merged.refresh_token);
          const tokenAcquiredAt = hasNewRefresh ? nowMs : (merged.token_acquired_at || nowMs);
          let refreshExpiresAt = Number(merged.refresh_token_expires_at || 0);
          if (newTokens && Number(newTokens.refresh_token_expires_in) > 0) {
            refreshExpiresAt = nowMs + (Number(newTokens.refresh_token_expires_in) * 1000);
          } else if (newTokens && Number(newTokens.refresh_token_expires_at) > 0) {
            refreshExpiresAt = Number(newTokens.refresh_token_expires_at);
          }
          merged = {
            ...merged,
            ...newTokens,
            refresh_token: (newTokens && newTokens.refresh_token) || merged.refresh_token,
            token_acquired_at: tokenAcquiredAt,
            ...(refreshExpiresAt > 0 ? { refresh_token_expires_at: refreshExpiresAt } : {}),
            updated_at: new Date(nowMs).toISOString(),
            updatedAtMs: nowMs
          };
          this.authExpired = false;
          this.authError = null;
          fs.writeFileSync(GDRIVE_TOKENS_FILE, JSON.stringify(merged, null, 2), 'utf8');
          if (typeof this.onTokensUpdated === 'function') {
            try { this.onTokensUpdated(merged); } catch (cbErr) {}
          }
        } catch (e) {}
      });

      if (fs.existsSync(GDRIVE_TOKENS_FILE)) {
        const tokens = JSON.parse(fs.readFileSync(GDRIVE_TOKENS_FILE, 'utf8'));
        this.oauth2Client.setCredentials(tokens);
        this.drive = google.drive({ version: 'v3', auth: this.oauth2Client });
      }
    } catch (e) {
      console.error('GDrive OAuth sozlashda xatolik:', e.message);
    }
  }

  getAuthUrl() {
    if (!this.oauth2Client) return null;
    const scopes = [
      'https://www.googleapis.com/auth/drive'
    ];
    return this.oauth2Client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: scopes,
      state: 'gdrive_auth',
      login_hint: this.targetAccount
    });
  }

  async setTokens(tokens) {
    if (!this.oauth2Client) return;
    let existing = {};
    try {
      if (fs.existsSync(GDRIVE_TOKENS_FILE)) {
        existing = JSON.parse(fs.readFileSync(GDRIVE_TOKENS_FILE, 'utf8'));
      }
    } catch (e) {}
    const nowMs = Date.now();
    const hasNewRefresh = !!(tokens && tokens.refresh_token && tokens.refresh_token !== existing.refresh_token);
    const tokenAcquiredAt = (tokens && tokens.token_acquired_at) || (hasNewRefresh ? nowMs : (existing.token_acquired_at || nowMs));
    let refreshExpiresAt = (!hasNewRefresh ? Number(existing.refresh_token_expires_at || 0) : 0);
    if (tokens && Number(tokens.refresh_token_expires_at) > 0) {
      refreshExpiresAt = hasNewRefresh
        ? Number(tokens.refresh_token_expires_at)
        : Math.max(refreshExpiresAt, Number(tokens.refresh_token_expires_at));
    }
    if (tokens && Number(tokens.refresh_token_expires_in) > 0) {
      const calcExp = nowMs + (Number(tokens.refresh_token_expires_in) * 1000);
      refreshExpiresAt = hasNewRefresh ? calcExp : Math.max(refreshExpiresAt, calcExp);
    }
    const stamped = {
      ...existing,
      ...tokens,
      refresh_token: (tokens && tokens.refresh_token) || existing.refresh_token,
      token_acquired_at: tokenAcquiredAt,
      ...(refreshExpiresAt > 0 ? { refresh_token_expires_at: refreshExpiresAt } : {}),
      updated_at: new Date(nowMs).toISOString(),
      updatedAtMs: (tokens && tokens.updatedAtMs) || nowMs
    };
    this.authExpired = false;
    this.authError = null;
    this.oauth2Client.setCredentials(stamped);
    this.drive = google.drive({ version: 'v3', auth: this.oauth2Client });
    fs.writeFileSync(GDRIVE_TOKENS_FILE, JSON.stringify(stamped, null, 2), 'utf8');
    this.broadcastLog(`☁️ [Google Drive] ${this.targetAccount} muvaffaqiyatli ulandi!`);
    await this.ensureArchiveFolder();
    if (typeof this.onTokensUpdated === 'function') {
      try { this.onTokensUpdated(stamped); } catch (cbErr) {}
    }
  }

  async pullLatestApiCredentialsFromDrive() {
    if (!this.drive) return null;
    try {
      const doc = await this.readClusterJson('api_credentials.json');
      return (doc && typeof doc === 'object') ? doc : null;
    } catch (e) {
      return null;
    }
  }

  async publishApiCredentialsSnapshot(youtubeBundle = null, gdriveBundle = null, updatedBy = 'master', geminiBundle = null) {
    if (!this.drive) return false;
    try {
      const existing = (await this.pullLatestApiCredentialsFromDrive()) || {};
      const nextDoc = { ...existing };
      let changed = false;

      if (youtubeBundle && youtubeBundle.tokens && (youtubeBundle.tokens.refresh_token || youtubeBundle.tokens.access_token)) {
        const curYtTs = (existing.youtube && existing.youtube.updatedAtMs) || 0;
        const incYtTs = youtubeBundle.updatedAtMs || Date.now();
        if (incYtTs >= curYtTs) {
          const prevYtTok = (existing.youtube && existing.youtube.tokens) || {};
          const sameYtRefresh = !youtubeBundle.tokens.refresh_token || !prevYtTok.refresh_token || youtubeBundle.tokens.refresh_token === prevYtTok.refresh_token;
          const incYtExp = Number(youtubeBundle.tokens.refresh_token_expires_at || 0);
          const incYtExpFromIn = Number(youtubeBundle.tokens.refresh_token_expires_in || 0) > 0 ? (incYtTs + Number(youtubeBundle.tokens.refresh_token_expires_in) * 1000) : 0;
          const prevYtExp = sameYtRefresh ? Number(prevYtTok.refresh_token_expires_at || 0) : 0;
          const mergedYtExp = Math.max(incYtExp, incYtExpFromIn, prevYtExp);
          nextDoc.youtube = {
            ...(existing.youtube || {}),
            ...youtubeBundle,
            tokens: {
              ...prevYtTok,
              ...youtubeBundle.tokens,
              refresh_token: youtubeBundle.tokens.refresh_token || prevYtTok.refresh_token,
              token_acquired_at: youtubeBundle.tokens.token_acquired_at || prevYtTok.token_acquired_at,
              ...(mergedYtExp > 0 ? { refresh_token_expires_at: mergedYtExp } : {})
            },
            updatedAtMs: incYtTs,
            updatedAt: new Date(incYtTs).toISOString(),
            updatedBy: youtubeBundle.updatedBy || updatedBy
          };
          changed = true;
        }
      }

      if (gdriveBundle && gdriveBundle.tokens && (gdriveBundle.tokens.refresh_token || gdriveBundle.tokens.access_token)) {
        const curGdTs = (existing.gdrive && existing.gdrive.updatedAtMs) || 0;
        const incGdTs = gdriveBundle.updatedAtMs || Date.now();
        if (incGdTs >= curGdTs) {
          const prevGdTok = (existing.gdrive && existing.gdrive.tokens) || {};
          const sameGdRefresh = !gdriveBundle.tokens.refresh_token || !prevGdTok.refresh_token || gdriveBundle.tokens.refresh_token === prevGdTok.refresh_token;
          const incGdExp = Number(gdriveBundle.tokens.refresh_token_expires_at || 0);
          const incGdExpFromIn = Number(gdriveBundle.tokens.refresh_token_expires_in || 0) > 0 ? (incGdTs + Number(gdriveBundle.tokens.refresh_token_expires_in) * 1000) : 0;
          const prevGdExp = sameGdRefresh ? Number(prevGdTok.refresh_token_expires_at || 0) : 0;
          const mergedGdExp = Math.max(incGdExp, incGdExpFromIn, prevGdExp);
          nextDoc.gdrive = {
            ...(existing.gdrive || {}),
            ...gdriveBundle,
            tokens: {
              ...prevGdTok,
              ...gdriveBundle.tokens,
              refresh_token: gdriveBundle.tokens.refresh_token || prevGdTok.refresh_token,
              token_acquired_at: gdriveBundle.tokens.token_acquired_at || prevGdTok.token_acquired_at,
              ...(mergedGdExp > 0 ? { refresh_token_expires_at: mergedGdExp } : {})
            },
            updatedAtMs: incGdTs,
            updatedAt: new Date(incGdTs).toISOString(),
            updatedBy: gdriveBundle.updatedBy || updatedBy
          };
          changed = true;
        }
      }

      if (geminiBundle && geminiBundle.apiKey) {
        const curGemTs = (existing.gemini && existing.gemini.updatedAtMs) || 0;
        const incGemTs = geminiBundle.updatedAtMs || Date.now();
        if (incGemTs >= curGemTs) {
          nextDoc.gemini = {
            apiKey: String(geminiBundle.apiKey).trim(),
            updatedAtMs: incGemTs,
            updatedAt: new Date(incGemTs).toISOString(),
            updatedBy: geminiBundle.updatedBy || updatedBy
          };
          changed = true;
        }
      }

      if (changed) {
        nextDoc.updatedAt = new Date().toISOString();
        nextDoc.updatedBy = updatedBy;
        await this.writeClusterJson('api_credentials.json', nextDoc);
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  async isConnected() {
    if (!this.drive) return false;
    try {
      const res = await this.drive.about.get({ fields: 'user, storageQuota' });
      this.authExpired = false;
      this.authError = null;
      return !!res.data.user;
    } catch (e) {
      this.handleDriveError(e, 'isConnected');
      return false;
    }
  }

  async ensureArchiveFolder() {
    if (!this.drive) return null;
    if (this.archiveFolderId) return this.archiveFolderId;

    const lockKey = '__root_archive__';
    if (this._folderLocks.has(lockKey)) {
      return await this._folderLocks.get(lockKey);
    }

    const job = (async () => {
      try {
        const list = await this.drive.files.list({
          q: `name = '${this.folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
          fields: 'files(id, name)'
        });

        if (list.data.files && list.data.files.length > 0) {
          this.archiveFolderId = list.data.files[0].id;
          this.saveState();
          return this.archiveFolderId;
        }

        const folder = await this.drive.files.create({
          resource: {
            name: this.folderName,
            mimeType: 'application/vnd.google-apps.folder',
            description: `Polyglot 77 Tillar Video Arxivi (5 TB Zaxira: ${this.targetAccount})`
          },
          fields: 'id'
        });

        this.archiveFolderId = folder.data.id;
        this.saveState();
        this.broadcastLog(`📁 [Google Drive] Yangi arxiv jildi yaratildi: "${this.folderName}" (ID: ${this.archiveFolderId})`);
        return this.archiveFolderId;
      } catch (e) {
        console.error('Google Drive jildini tekshirishda xatolik:', e.message);
        return null;
      } finally {
        this._folderLocks.delete(lockKey);
      }
    })();

    this._folderLocks.set(lockKey, job);
    return await job;
  }

  // Dublikatsiz ichki papka yaratish / topish
  async ensureSubFolder(folderName, parentId) {
    if (!this.drive || !parentId || !folderName) return parentId;
    const cacheKey = `${parentId}:${folderName}`;
    if (this.folderCache[cacheKey]) {
      return this.folderCache[cacheKey];
    }

    if (this._folderLocks.has(cacheKey)) {
      return await this._folderLocks.get(cacheKey);
    }

    const job = (async () => {
      try {
        const escaped = String(folderName).replace(/'/g, "\\'");
        const q = `name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
        const res = await this.drive.files.list({
          q,
          fields: 'files(id, name)',
          pageSize: 10
        });

        if (res.data.files && res.data.files.length > 0) {
          const foundId = res.data.files[0].id;
          this.folderCache[cacheKey] = foundId;
          this.saveState();
          return foundId;
        }

        const created = await this.drive.files.create({
          resource: {
            name: folderName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parentId]
          },
          fields: 'id'
        });

        const newId = created.data.id;
        this.folderCache[cacheKey] = newId;
        this.saveState();
        return newId;
      } finally {
        this._folderLocks.delete(cacheKey);
      }
    })();

    this._folderLocks.set(cacheKey, job);
    return await job;
  }

  async ensureClusterSyncFolder() {
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) return null;
    return await this.ensureSubFolder(CLUSTER_SYNC_FOLDER_NAME, rootId);
  }

  // Har bir fayl uchun qat'iy til va media papkasini yaratish: YouTube_Polyglot_Archive/<Til>/<Videos|Thumbnails>/
  async ensureTargetFolderForFile(fileName, explicitCourse = null) {
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) return { folderId: null, classification: classifyArchiveFile(fileName, explicitCourse) };

    const info = classifyArchiveFile(fileName, explicitCourse);
    const courseFolderId = await this.ensureSubFolder(info.courseFolderName, rootId);
    let targetFolderId = courseFolderId;
    if (info.subFolder) {
      targetFolderId = await this.ensureSubFolder(info.subFolder, courseFolderId);
    }
    return { folderId: targetFolderId, courseFolderId, classification: info };
  }

  async findFileInFolder(fileName, folderId) {
    if (!this.drive || !folderId || !fileName) return null;
    const escaped = String(fileName).replace(/'/g, "\\'");
    const q = `name = '${escaped}' and '${folderId}' in parents and trashed = false`;
    const res = await this.drive.files.list({
      q,
      fields: 'files(id, name, size, webViewLink, webContentLink, modifiedTime)',
      pageSize: 5
    });
    return (res.data.files && res.data.files.length > 0) ? res.data.files[0] : null;
  }

  async findSubFolderReadOnly(folderName, parentId) {
    if (!this.drive || !parentId || !folderName) return null;
    const cacheKey = `${parentId}:${folderName}`;
    if (this.folderCache[cacheKey]) return this.folderCache[cacheKey];
    const escaped = String(folderName).replace(/'/g, "\\'");
    const q = `name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`;
    const res = await this.drive.files.list({
      q,
      fields: 'files(id, name)',
      pageSize: 5
    });
    if (res.data.files && res.data.files.length > 0) {
      this.folderCache[cacheKey] = res.data.files[0].id;
      return res.data.files[0].id;
    }
    return null;
  }

  async getQuarantineFolderIds(forceRefresh = false) {
    const now = Date.now();
    if (!forceRefresh && this._quarantineIdsCache && (now - this._quarantineIdsCache.at < 10 * 60 * 1000)) {
      return this._quarantineIdsCache.ids;
    }
    const qIds = new Set([QUARANTINE_ROOT_ID]);
    if (!this.drive) return qIds;
    try {
      const qFolders = [];
      let pageToken = null;
      do {
        const res = await this.drive.files.list({
          q: "mimeType = 'application/vnd.google-apps.folder' and trashed = false",
          fields: 'nextPageToken, files(id, name, parents)',
          pageSize: 1000,
          pageToken: pageToken || undefined
        });
        qFolders.push(...(res.data.files || []));
        pageToken = res.data.nextPageToken;
      } while (pageToken);

      const childrenByParent = new Map();
      for (const f of qFolders) {
        if (QUARANTINE_FOLDER_NAMES.has(f.name)) {
          qIds.add(f.id);
        }
        for (const p of (f.parents || [])) {
          const arr = childrenByParent.get(p) || [];
          arr.push(f);
          childrenByParent.set(p, arr);
        }
      }
      const bfs = [...qIds];
      while (bfs.length > 0) {
        const curId = bfs.shift();
        for (const child of (childrenByParent.get(curId) || [])) {
          if (!qIds.has(child.id)) {
            qIds.add(child.id);
            bfs.push(child.id);
          }
        }
      }
      this._quarantineIdsCache = { at: now, ids: qIds };
    } catch (e) {
      if (this._quarantineIdsCache) return this._quarantineIdsCache.ids;
    }
    return qIds;
  }

  isStalePreQuarantinePolyglotVideo(fileName, isoOrMsTime) {
    return isStalePreQuarantinePolyglotVideo(fileName, isoOrMsTime);
  }

  isLegacyPreStudioProPolyglotVideo(fileName, isoOrMsTime) {
    return isLegacyPreStudioProPolyglotVideo(fileName, isoOrMsTime);
  }

  isFileInQuarantine(fileObj, qIds) {
    if (!fileObj) return true;
    const parents = Array.isArray(fileObj.parents) ? fileObj.parents : [];
    if (qIds && parents.some(pid => qIds.has(pid))) return true;
    if (fileObj.courseFolder && QUARANTINE_FOLDER_NAMES.has(fileObj.courseFolder)) return true;
    if (fileObj.subFolder && QUARANTINE_FOLDER_NAMES.has(fileObj.subFolder)) return true;
    if (isStalePreQuarantinePolyglotVideo(fileObj.name, fileObj.modifiedTime || fileObj.uploadedAt)) return true;
    if (isLegacyPreStudioProPolyglotVideo(fileObj.name, fileObj.modifiedTime || fileObj.uploadedAt)) return true;
    if (isLegacyPreStudioProRussianVideo(fileObj.name, fileObj.modifiedTime || fileObj.uploadedAt)) return true;
    return false;
  }

  async getUploadLocksFolderId() {
    if (this._uploadLocksFolderId) return this._uploadLocksFolderId;
    const syncId = await this.ensureClusterSyncFolder();
    if (!syncId) return null;
    this._uploadLocksFolderId = await this.ensureSubFolder('UploadLocks', syncId);
    return this._uploadLocksFolderId;
  }

  async tryClaimYouTubeUploadLock(lessonId, owner = 'pc', extra = {}) {
    if (!this.drive || !lessonId) {
      return { allowed: true, offlineFallback: true };
    }
    const { Readable } = require('stream');
    const STALE_LOCK_MS = 15 * 60 * 1000;
    const now = Date.now();

    // 1. Nashr qilingan umumiy reestrni tekshirish
    try {
      const ledger = await this.readClusterJson('youtube_upload_locks.json');
      const dEntry = ledger && ledger.uploads && ledger.uploads[lessonId];
      if (dEntry && dEntry.status === 'published' && dEntry.youtubeVideoId && !String(dEntry.youtubeVideoId).startsWith('mock_')) {
        return {
          allowed: false,
          reason: 'already_published_in_drive_lock',
          youtubeVideoId: dEntry.youtubeVideoId
        };
      }
    } catch (e) {}

    // 2. Linearizable per-lesson Drive lock: _Cluster_Sync/UploadLocks/ytlock_<lessonId>.json
    try {
      const locksFolderId = await this.getUploadLocksFolderId();
      if (!locksFolderId) return { allowed: true, offlineFallback: true };
      const lockName = `ytlock_${lessonId}.json`;
      const escaped = lockName.replace(/'/g, "\\'");
      const q = `name = '${escaped}' and '${locksFolderId}' in parents and trashed = false`;

      const existingRes = await this.drive.files.list({
        q,
        orderBy: 'createdTime asc',
        fields: 'files(id, createdTime, appProperties)',
        pageSize: 20
      });
      const activeForeign = [];
      for (const f of (existingRes.data.files || [])) {
        const ap = f.appProperties || {};
        const lockedAtMs = parseInt(ap.lockedAtMs || '0', 10) || Date.parse(f.createdTime || '') || 0;
        if (lockedAtMs > 0 && (now - lockedAtMs) >= STALE_LOCK_MS) {
          this.drive.files.delete({ fileId: f.id }).catch(() => {});
        } else {
          activeForeign.push({ f, ap });
        }
      }

      const conflict = activeForeign.find(item => item.ap.owner && item.ap.owner !== owner);
      if (conflict) {
        return {
          allowed: false,
          reason: `locked_by_${conflict.ap.owner}`
        };
      }

      const claimToken = `${owner}_${now}_${Math.random().toString(36).slice(2, 10)}`;
      const payload = {
        lessonId,
        owner,
        claimToken,
        course: extra.course || '',
        lessonNumber: Number(extra.lessonNumber || 0),
        lockedAtMs: now,
        updatedAt: new Date(now).toISOString()
      };

      const created = await this.drive.files.create({
        resource: {
          name: lockName,
          parents: [locksFolderId],
          appProperties: {
            lessonId: String(lessonId),
            owner: String(owner),
            claimToken,
            lockedAtMs: String(now)
          }
        },
        media: { mimeType: 'application/json', body: Readable.from([JSON.stringify(payload, null, 2)]) },
        fields: 'id, createdTime'
      });
      const lockFileId = created.data && created.data.id;

      // Read-back verification after 2000ms to resolve simultaneous PC+Mobile races deterministically
      await new Promise(r => setTimeout(r, 2000));
      const verifyRes = await this.drive.files.list({
        q,
        orderBy: 'createdTime asc',
        fields: 'files(id, createdTime, appProperties)',
        pageSize: 20
      });
      const validLocks = (verifyRes.data.files || []).filter(f => {
        const ap = f.appProperties || {};
        const ts = parseInt(ap.lockedAtMs || '0', 10) || Date.parse(f.createdTime || '') || 0;
        return ts === 0 || (Date.now() - ts) < STALE_LOCK_MS;
      });
      const winner = validLocks[0];
      if (!winner || (winner.id !== lockFileId && (winner.appProperties || {}).claimToken !== claimToken)) {
        if (lockFileId) {
          await this.drive.files.delete({ fileId: lockFileId }).catch(() => {});
        }
        const winOwner = (winner && winner.appProperties && winner.appProperties.owner) || 'other';
        return {
          allowed: false,
          reason: `locked_by_${winOwner}`
        };
      }

      // Clean up any duplicate lock files from our own owner except the winning one
      for (let i = 1; i < validLocks.length; i++) {
        if ((validLocks[i].appProperties || {}).owner === owner && validLocks[i].id !== winner.id) {
          this.drive.files.delete({ fileId: validLocks[i].id }).catch(() => {});
        }
      }

      return { allowed: true, lockFileId: winner.id, claimToken };
    } catch (e) {
      this.broadcastLog(`⚠️ [Drive UploadLock] Tekshirishda xato (${lessonId}): ${e.message}`);
      return { allowed: true, errorFallback: true };
    }
  }

  async releaseYouTubeUploadLock(lessonId, lockFileIdOrOwner = null) {
    if (!this.drive || !lessonId) return;
    try {
      const locksFolderId = await this.getUploadLocksFolderId();
      if (!locksFolderId) return;
      const lockName = `ytlock_${lessonId}.json`;
      const escaped = lockName.replace(/'/g, "\\'");
      const res = await this.drive.files.list({
        q: `name = '${escaped}' and '${locksFolderId}' in parents and trashed = false`,
        fields: 'files(id, appProperties)',
        pageSize: 20
      });
      for (const f of (res.data.files || [])) {
        const apOwner = f.appProperties && f.appProperties.owner;
        if (!lockFileIdOrOwner || f.id === lockFileIdOrOwner || apOwner === lockFileIdOrOwner) {
          await this.drive.files.delete({ fileId: f.id }).catch(() => {});
        }
      }
    } catch (e) {}
  }

  async markYouTubeUploadPublished(lessonId, youtubeVideoId, owner = 'pc', extra = {}) {
    if (!this.drive || !lessonId || !youtubeVideoId || String(youtubeVideoId).startsWith('mock_')) return;
    try {
      const doc = (await this.readClusterJson('youtube_upload_locks.json')) || { uploads: {} };
      if (!doc.uploads) doc.uploads = {};
      doc.uploads[lessonId] = {
        lessonId,
        course: extra.course || '',
        lessonNumber: Number(extra.lessonNumber || 0),
        status: 'published',
        youtubeVideoId,
        publishedBy: owner,
        publishedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      doc.updatedAt = new Date().toISOString();
      await this.writeClusterJson('youtube_upload_locks.json', doc);
    } catch (e) {}
    await this.releaseYouTubeUploadLock(lessonId, null).catch(() => {});
  }

  async clearYouTubeUploadLock(lessonId) {
    if (!this.drive || !lessonId) return false;
    try {
      const doc = (await this.readClusterJson('youtube_upload_locks.json')) || { uploads: {} };
      if (doc.uploads && doc.uploads[lessonId]) {
        delete doc.uploads[lessonId];
        doc.updatedAt = new Date().toISOString();
        await this.writeClusterJson('youtube_upload_locks.json', doc);
      }
      await this.releaseYouTubeUploadLock(lessonId, null).catch(() => {});
      return true;
    } catch (e) {
      return false;
    }
  }

  async findFileGlobally(fileName, options = {}) {
    if (!this.drive || !fileName) return null;
    const qIds = options.allowQuarantine ? null : await this.getQuarantineFolderIds();
    const escaped = String(fileName).replace(/'/g, "\\'");
    const res = await this.drive.files.list({
      q: `name = '${escaped}' and mimeType != 'application/vnd.google-apps.folder' and trashed = false`,
      orderBy: 'modifiedTime desc',
      fields: 'files(id, name, size, parents, modifiedTime, webViewLink, webContentLink)',
      pageSize: 25
    });
    const candidates = (res.data.files || []).filter(f => options.allowQuarantine || !this.isFileInQuarantine(f, qIds));
    if (candidates.length === 0) return null;
    const isMp4 = String(fileName).toLowerCase().endsWith('.mp4');
    if (isMp4) {
      const validSized = candidates.find(f => parseInt(f.size || '0', 10) >= 2 * 1024 * 1024);
      if (validSized) return validSized;
    }
    return candidates[0];
  }

  // Faylni Google Drive ga tartib bilan yuklash (Dublikatga qarshi himoya bilan)
  async uploadFile(filePath, customName = null, options = {}) {
    const lockKey = customName || path.basename(filePath);
    if (!this._fileUploadLocks) this._fileUploadLocks = new Map();
    if (this._fileUploadLocks.has(lockKey)) {
      return await this._fileUploadLocks.get(lockKey);
    }
    const task = this._uploadFileSerialized(filePath, customName, options).finally(() => {
      this._fileUploadLocks.delete(lockKey);
    });
    this._fileUploadLocks.set(lockKey, task);
    return await task;
  }

  async checkQuotaAvailable(requiredBytes = 50 * 1024 * 1024, force = false) {
    if (!this.drive) return { ok: false, reason: 'Drive ulanmagan' };
    const now = Date.now();
    if (!force && this._cachedQuotaCheck && (now - this._cachedQuotaCheck.at < 120000)) {
      const q = this._cachedQuotaCheck;
      if (q.limit > 0 && q.usage + requiredBytes >= q.limit) {
        return { ok: false, ...q, reason: `Google Drive xotira limiti to'lgan (${q.usageFormatted} / ${q.limitFormatted})` };
      }
      return { ok: true, ...q };
    }
    try {
      const about = await this.drive.about.get({ fields: 'storageQuota' });
      const sq = about.data?.storageQuota || {};
      const limit = parseInt(sq.limit || '0', 10);
      const usage = parseInt(sq.usage || '0', 10);
      const formatCap = (b) => b >= (1024 ** 4)
        ? `${(b / (1024 ** 4)).toFixed(1)} TB`
        : `${(b / (1024 ** 3)).toFixed(1)} GB`;
      const info = {
        at: now,
        limit,
        usage,
        limitFormatted: limit > 0 ? formatCap(limit) : this.targetQuota,
        usageFormatted: formatCap(usage),
        percent: limit > 0 ? Math.round((usage / limit) * 100) : 0
      };
      this._cachedQuotaCheck = info;
      if (limit > 0 && usage + requiredBytes >= limit) {
        return { ok: false, ...info, reason: `Google Drive xotira limiti to'lgan (${info.usageFormatted} / ${info.limitFormatted})` };
      }
      return { ok: true, ...info };
    } catch (e) {
      return { ok: true };
    }
  }

  async _uploadFileSerialized(filePath, customName = null, options = {}) {
    if (!fs.existsSync(filePath)) {
      throw new Error(`Fayl topilmadi: ${filePath}`);
    }

    const fileName = customName || path.basename(filePath);
    const { folderId, classification } = await this.ensureTargetFolderForFile(fileName, options.course || null);
    if (classification.isTestOrTemp && !options.allowTest) {
      throw new Error(`Test/vaqtinchalik fayl Drive arxiviga yuborilmaydi: ${fileName}`);
    }

    const mimeType = fileName.endsWith('.mp4')
      ? 'video/mp4'
      : (fileName.endsWith('.png') ? 'image/png' : (fileName.endsWith('.json') ? 'application/json' : 'application/octet-stream'));
    const fileSize = fs.statSync(filePath).size;

    if (fileSize > 1024 * 1024) {
      const quotaCheck = await this.checkQuotaAvailable(fileSize + 10 * 1024 * 1024);
      if (!quotaCheck.ok) {
        this.broadcastLog(`🚨 [Google Drive Kvota] ${quotaCheck.reason} — "${fileName}" yuklanmadi!`);
        throw new Error(`DRIVE_QUOTA_EXCEEDED: ${quotaCheck.reason}`);
      }
    }

    // Shu papkada yoki faol arxivda xuddi shunday fayl mavjudligini tekshirish (karantindagi eski faylni hech qachon qaytarmaydi va ko'chirmaydi!)
    const qIds = await this.getQuarantineFolderIds();
    let existing = await this.findFileInFolder(fileName, folderId);
    if (existing && this.isFileInQuarantine(existing, qIds)) {
      existing = null;
    }
    if (!existing) {
      const globalMatch = await this.findFileGlobally(fileName).catch(() => null);
      if (globalMatch && globalMatch.id && !this.isFileInQuarantine(globalMatch, qIds)) {
        const gSize = parseInt(globalMatch.size || '0', 10);
        if (!options.overwrite && (Math.abs(gSize - fileSize) < 4096 || (fileSize > 0 && gSize === fileSize))) {
          try {
            const meta = await this.drive.files.get({ fileId: globalMatch.id, fields: 'id, parents' });
            const curParents = meta.data.parents || [];
            if (!curParents.some(p => qIds.has(p))) {
              const oldParents = curParents.filter(p => p !== folderId).join(',');
              if (oldParents) {
                await this.drive.files.update({
                  fileId: globalMatch.id,
                  addParents: folderId,
                  removeParents: oldParents,
                  fields: 'id, parents'
                });
              }
              existing = globalMatch;
            }
          } catch (mvErr) {}
        }
      }
    }
    if (existing) {
      const existingSize = parseInt(existing.size || '0', 10);
      if (!options.overwrite && Math.abs(existingSize - fileSize) < 1024 && existingSize > 0) {
        const existingInfo = {
          id: existing.id,
          name: existing.name,
          size: existingSize,
          course: classification.course,
          courseFolder: classification.courseFolderName,
          subFolder: classification.subFolder,
          parentId: folderId,
          uploadedAt: existing.modifiedTime || new Date().toISOString(),
          webViewLink: existing.webViewLink,
          webContentLink: existing.webContentLink
        };
        this.state.backedUpFiles[fileName] = existingInfo;
        this.saveState();
        return existingInfo;
      }

      // Yangilangan versiya (masalan och muqova) -> mavjud faylni yangilash (dublikat yaratmaydi)
      const res = await this.drive.files.update({
        fileId: existing.id,
        media: { mimeType, body: fs.createReadStream(filePath) },
        fields: 'id, name, webViewLink, webContentLink, size'
      });
      const updatedInfo = {
        id: res.data.id,
        name: res.data.name,
        size: fileSize,
        course: classification.course,
        courseFolder: classification.courseFolderName,
        subFolder: classification.subFolder,
        parentId: folderId,
        uploadedAt: new Date().toISOString(),
        webViewLink: res.data.webViewLink,
        webContentLink: res.data.webContentLink
      };
      this.state.backedUpFiles[fileName] = updatedInfo;
      this.saveState();
      return updatedInfo;
    }

    this.broadcastLog(`☁️ [Google Drive] Zaxiralash: ${classification.courseFolderName}/${classification.subFolder || ''}/${fileName} (${(fileSize / (1024 * 1024)).toFixed(1)} MB)...`);

    const res = await this.drive.files.create({
      resource: {
        name: fileName,
        parents: folderId ? [folderId] : []
      },
      media: {
        mimeType,
        body: fs.createReadStream(filePath)
      },
      fields: 'id, name, webViewLink, webContentLink, size'
    });

    const fileInfo = {
      id: res.data.id,
      name: res.data.name,
      size: fileSize,
      course: classification.course,
      courseFolder: classification.courseFolderName,
      subFolder: classification.subFolder,
      parentId: folderId,
      uploadedAt: new Date().toISOString(),
      webViewLink: res.data.webViewLink,
      webContentLink: res.data.webContentLink
    };

    // Shu papkada bir vaqtda parallel yuklash oqibatida takroriy fayl tushib qolgan bo'lsa tozalash
    if (folderId) {
      try {
        const escaped = String(fileName).replace(/'/g, "\\'");
        const dupRes = await this.drive.files.list({
          q: `name = '${escaped}' and '${folderId}' in parents and trashed = false`,
          orderBy: 'modifiedTime desc',
          fields: 'files(id, size)',
          pageSize: 10
        });
        const dupFiles = dupRes.data.files || [];
        for (const df of dupFiles) {
          if (df.id && df.id !== fileInfo.id) {
            await this.drive.files.update({ fileId: df.id, resource: { trashed: true } }).catch(() => {});
          }
        }
      } catch (e) {}
    }

    this.state.backedUpFiles[fileName] = fileInfo;
    this.saveState();

    this.broadcastLog(`✅ [Google Drive] Saqlandi: ${classification.courseFolderName}/${classification.subFolder || ''}/${fileName}`);
    return fileInfo;
  }

  // Oqim (Stream) orqali to'g'ridan-to'g'ri tegishli til papkasiga yuklash
  async uploadStream(readableStream, fileName, mimeType = null, fileSize = 0, options = {}) {
    if (!this.drive) {
      throw new Error("Google Drive ulanmagan! Avval uchinchiakountim@gmail.com hisobini ulang.");
    }

    const { folderId, classification } = await this.ensureTargetFolderForFile(fileName, options.course || null);
    const actualMime = mimeType || (fileName.endsWith('.mp4') ? 'video/mp4' : (fileName.endsWith('.png') ? 'image/png' : 'application/octet-stream'));

    this.broadcastLog(`☁️ [Google Drive Oqim] Telefondan bulutga: ${classification.courseFolderName}/${classification.subFolder || ''}/${fileName}...`);

    const res = await this.drive.files.create({
      resource: {
        name: fileName,
        parents: folderId ? [folderId] : []
      },
      media: {
        mimeType: actualMime,
        body: readableStream
      },
      fields: 'id, name, webViewLink, webContentLink, size'
    });

    const fileInfo = {
      id: res.data.id,
      name: res.data.name,
      size: fileSize || parseInt(res.data.size || '0', 10),
      course: classification.course,
      courseFolder: classification.courseFolderName,
      subFolder: classification.subFolder,
      parentId: folderId,
      uploadedAt: new Date().toISOString(),
      source: 'phone_direct_stream',
      webViewLink: res.data.webViewLink,
      webContentLink: res.data.webContentLink
    };

    this.state.backedUpFiles[fileName] = fileInfo;
    this.saveState();

    this.broadcastLog(`✅ [Google Drive Oqim] Muvaffaqiyatli saqlandi: ${fileName} (ID: ${res.data.id})`);
    return fileInfo;
  }

  // Google Drive dan faylni qayta tiklash (Faqat faol kurs papkalaridan tiklaydi, Karantindan HECH QACHON olmaydi!)
  async restoreFile(fileName, destinationPath, course = null) {
    if (!this.drive) {
      throw new Error(`Google Drive ulanmagan (${this.targetAccount}).`);
    }
    const qIds = await this.getQuarantineFolderIds();
    let fileRecord = this.state.backedUpFiles[fileName];

    // Lokal keshdagi yozuv eskirgan/karantin ekanligini tekshirish
    if (fileRecord && (this.isFileInQuarantine({ ...fileRecord, name: fileName }, qIds) || (fileRecord.parentId && qIds.has(fileRecord.parentId)))) {
      delete this.state.backedUpFiles[fileName];
      this.saveState();
      fileRecord = null;
    }

    // Drive'dan fayl ID haqiqatan ham faol papkada ekanini tekshirish
    if (fileRecord && fileRecord.id) {
      try {
        const meta = await this.drive.files.get({ fileId: fileRecord.id, fields: 'id, name, parents, modifiedTime, size, trashed' });
        if (!meta.data || meta.data.trashed || this.isFileInQuarantine(meta.data, qIds)) {
          delete this.state.backedUpFiles[fileName];
          this.saveState();
          fileRecord = null;
        }
      } catch (e) {
        fileRecord = null;
      }
    }

    if (!fileRecord || !fileRecord.id) {
      try {
        const cls = classifyArchiveFile(fileName, course);
        const rootId = await this.ensureArchiveFolder();
        let found = null;
        if (rootId && !cls.isTestOrTemp) {
          const courseFolderId = await this.findSubFolderReadOnly(cls.courseFolderName, rootId);
          if (courseFolderId) {
            const subId = cls.subFolder ? await this.findSubFolderReadOnly(cls.subFolder, courseFolderId) : courseFolderId;
            if (subId) {
              const cand = await this.findFileInFolder(fileName, subId);
              if (cand && !this.isFileInQuarantine(cand, qIds)) found = cand;
            }
          }
        }
        if (!found) {
          found = await this.findFileGlobally(fileName);
        }
        if (found && !this.isFileInQuarantine(found, qIds)) {
          fileRecord = {
            id: found.id,
            name: found.name,
            size: parseInt(found.size || '0', 10),
            course: cls.course,
            courseFolder: cls.courseFolderName,
            subFolder: cls.subFolder,
            uploadedAt: found.modifiedTime || new Date().toISOString()
          };
          this.state.backedUpFiles[fileName] = fileRecord;
          this.saveState();
        }
      } catch (e) {}
    }

    if (!fileRecord || !fileRecord.id) {
      throw new Error(`Google Drive faol arxivida "${fileName}" topilmadi (karantin/takror fayllar chetlab o'tildi).`);
    }

    this.broadcastLog(`⬇️ [Google Drive Tiklash] ${fileName} yuklab olinmoqda...`);
    const destDir = path.dirname(destinationPath);
    if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
    const tempPath = `${destinationPath}.downloading`;
    const dest = fs.createWriteStream(tempPath);

    const res = await this.drive.files.get(
      { fileId: fileRecord.id, alt: 'media' },
      { responseType: 'stream' }
    );

    return new Promise((resolve, reject) => {
      dest.on('finish', () => {
        try {
          if (fs.existsSync(destinationPath)) fs.unlinkSync(destinationPath);
          fs.renameSync(tempPath, destinationPath);
          this.broadcastLog(`✅ [Google Drive Tiklash] Muvaffaqiyatli tiklandi: ${destinationPath}`);
          resolve(destinationPath);
        } catch (renErr) {
          reject(renErr);
        }
      });
      res.data.on('error', err => {
        try { dest.close(); } catch (e) {}
        try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (e) {}
        this.broadcastLog(`❌ [Google Drive Tiklash] Xatolik: ${err.message}`);
        reject(err);
      });
      dest.on('error', err => {
        try { if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath); } catch (e) {}
        reject(err);
      });
      res.data.pipe(dest);
    });
  }

  // Mavjud root papkada aralashib yotgan barcha fayllarni o'z til va tur papkalariga ko'chirish
  async organizeExistingDriveFiles(onProgress = null) {
    if (!this.drive) throw new Error('Google Drive ulanmagan');
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) throw new Error('Arxiv papkasi topilmadi');

    let rootItems = [];
    let pageToken = null;
    do {
      const res = await this.drive.files.list({
        q: `'${rootId}' in parents and trashed = false`,
        fields: 'nextPageToken, files(id, name, mimeType, size, parents)',
        pageSize: 1000,
        pageToken: pageToken || undefined
      });
      rootItems = rootItems.concat(res.data.files || []);
      pageToken = res.data.nextPageToken;
    } while (pageToken);

    const filesToMove = rootItems.filter(f => f.mimeType !== 'application/vnd.google-apps.folder');
    let moved = 0;
    let deduplicated = 0;
    let errors = 0;

    for (let i = 0; i < filesToMove.length; i++) {
      const file = filesToMove[i];
      try {
        const { folderId, classification } = await this.ensureTargetFolderForFile(file.name);
        if (!folderId || folderId === rootId) continue;

        const existingInTarget = await this.findFileInFolder(file.name, folderId);
        if (existingInTarget && existingInTarget.id !== file.id) {
          // Nishonda nusxasi allaqachon bo'lsa, ildizdagi ortiqcha nusxani trashed ga olamiz
          await this.drive.files.update({
            fileId: file.id,
            resource: { trashed: true }
          });
          deduplicated++;
        } else {
          await this.drive.files.update({
            fileId: file.id,
            addParents: folderId,
            removeParents: rootId,
            fields: 'id, parents'
          });
          moved++;

          if (!classification.isTestOrTemp) {
            this.state.backedUpFiles[file.name] = {
              id: file.id,
              name: file.name,
              size: parseInt(file.size || '0', 10),
              course: classification.course,
              courseFolder: classification.courseFolderName,
              subFolder: classification.subFolder,
              parentId: folderId,
              organizedAt: new Date().toISOString()
            };
          } else {
            delete this.state.backedUpFiles[file.name];
          }
        }

        if (onProgress && ((i + 1) % 25 === 0 || i === filesToMove.length - 1)) {
          onProgress(i + 1, filesToMove.length, moved, deduplicated);
        }
      } catch (e) {
        errors++;
      }
    }

    this.saveState();
    return {
      totalRootFilesScanned: filesToMove.length,
      moved,
      deduplicated,
      errors
    };
  }

  // Arxiv ichidagi barcha papkalardan haqiqiy fayllar indeksini tezkor paginatsiya bilan sinxronlash
  async syncIndexFromDrive() {
    if (!this.drive) return { synced: 0 };
    if (this._syncIndexPromise) return await this._syncIndexPromise;
    this._syncIndexPromise = (async () => {
      const rootId = await this.ensureArchiveFolder();
      if (!rootId) return { synced: 0 };

      const skipTopFolders = new Set([CLUSTER_SYNC_FOLDER_NAME, PROJECT_DOCS_FOLDER_NAME, TEST_ARCHIVE_FOLDER_NAME, QUARANTINE_ARCHIVE_FOLDER_NAME]);
      const qIds = await this.getQuarantineFolderIds(true);
      const listAll = async (q, fields) => {
        const items = [];
        let pageToken = null;
        do {
          const res = await this.drive.files.list({
            q,
            fields: `nextPageToken, files(${fields})`,
            pageSize: 1000,
            pageToken: pageToken || undefined
          });
          items.push(...(res.data.files || []));
          pageToken = res.data.nextPageToken;
        } while (pageToken);
        return items;
      };

      const allFolders = await listAll("mimeType = 'application/vnd.google-apps.folder' and trashed = false", 'id, name, parents');
      const childrenByParent = new Map();
      for (const f of allFolders) {
        for (const p of (f.parents || [])) {
          const arr = childrenByParent.get(p) || [];
          arr.push(f);
          childrenByParent.set(p, arr);
        }
      }

      const folderMetaById = new Map();
      folderMetaById.set(rootId, { courseFolderName: '', depth: 0 });
      const qFolders = [{ id: rootId, depth: 0, topCourseFolder: '' }];
      while (qFolders.length > 0) {
        const cur = qFolders.shift();
        if (cur.depth >= 4) continue;
        for (const ch of (childrenByParent.get(cur.id) || [])) {
          if (qIds.has(ch.id) || QUARANTINE_FOLDER_NAMES.has(ch.name)) continue;
          if (cur.depth === 0 && skipTopFolders.has(ch.name)) continue;
          if (!folderMetaById.has(ch.id)) {
            const cfn = cur.depth === 0 ? ch.name : cur.topCourseFolder;
            folderMetaById.set(ch.id, { courseFolderName: cfn, depth: cur.depth + 1 });
            qFolders.push({ id: ch.id, depth: cur.depth + 1, topCourseFolder: cfn });
          }
        }
      }

      const allFiles = await listAll("mimeType != 'application/vnd.google-apps.folder' and trashed = false", 'id, name, size, modifiedTime, parents');
      const index = {};
      for (const item of allFiles) {
        const pid = (item.parents && item.parents[0]) || null;
        if (!pid || !folderMetaById.has(pid)) continue;
        if (this.isFileInQuarantine(item, qIds)) continue;
        const cls = classifyArchiveFile(item.name);
        if (cls.isTestOrTemp) continue;
        const fMeta = folderMetaById.get(pid);
        if (QUARANTINE_FOLDER_NAMES.has(fMeta.courseFolderName)) continue;
        const sz = parseInt(item.size || '0', 10);
        const prev = index[item.name];
        const prevTs = prev ? Date.parse(prev.uploadedAt || '') || 0 : 0;
        const curTs = Date.parse(item.modifiedTime || '') || 0;
        if (!prev || curTs > prevTs || (curTs === prevTs && sz > (prev.size || 0))) {
          index[item.name] = {
            id: item.id,
            name: item.name,
            size: sz,
            course: cls.course,
            courseFolder: fMeta.courseFolderName || cls.courseFolderName,
            subFolder: cls.subFolder,
            parentId: pid,
            uploadedAt: item.modifiedTime || new Date().toISOString()
          };
        }
      }

      this.state.backedUpFiles = index;
      this.saveState();
      return { synced: Object.keys(index).length };
    })().finally(() => {
      this._syncIndexPromise = null;
    });
    return await this._syncIndexPromise;
  }

  // _Cluster_Sync/ ichida JSON hujjatlarni o'qish/yozish (Klaster sinxronizatsiyasi uchun)
  async readClusterJson(docName) {
    if (!this.drive) return null;
    try {
      const syncFolderId = await this.ensureClusterSyncFolder();
      if (!syncFolderId) return null;
      const existing = await this.findFileInFolder(docName, syncFolderId);
      if (!existing) return null;
      const res = await this.drive.files.get(
        { fileId: existing.id, alt: 'media' },
        { responseType: 'text' }
      );
      if (typeof res.data === 'string') return JSON.parse(res.data);
      return res.data;
    } catch (e) {
      this.handleDriveError(e, `readClusterJson:${docName}`);
      return null;
    }
  }

  async writeClusterJson(docName, obj) {
    if (!this.drive) return false;
    if (!this._clusterJsonLocks) this._clusterJsonLocks = new Map();
    if (this._clusterJsonLocks.has(docName)) {
      await this._clusterJsonLocks.get(docName).catch(() => {});
    }
    const task = (async () => {
      const syncFolderId = await this.ensureClusterSyncFolder();
      if (!syncFolderId) return false;
      const jsonText = JSON.stringify(obj, null, 2);
      const { Readable } = require('stream');

      const escaped = String(docName).replace(/'/g, "\\'");
      const listRes = await this.drive.files.list({
        q: `name = '${escaped}' and '${syncFolderId}' in parents and trashed = false`,
        orderBy: 'modifiedTime desc',
        fields: 'files(id, name)',
        pageSize: 10
      });
      const docs = (listRes.data && listRes.data.files) || [];
      if (docs.length > 0) {
        const keeper = docs[0];
        await this.drive.files.update({
          fileId: keeper.id,
          media: { mimeType: 'application/json', body: Readable.from([jsonText]) },
          fields: 'id'
        });
        for (let k = 1; k < docs.length; k++) {
          try { await this.drive.files.update({ fileId: docs[k].id, resource: { trashed: true } }); } catch (e) {}
        }
      } else {
        await this.drive.files.create({
          resource: {
            name: docName,
            parents: [syncFolderId]
          },
          media: { mimeType: 'application/json', body: Readable.from([jsonText]) },
          fields: 'id'
        });
      }
      return true;
    })().finally(() => {
      this._clusterJsonLocks.delete(docName);
    });
    this._clusterJsonLocks.set(docName, task);
    return await task;
  }

  async listClusterSubfolderJson(subFolderName) {
    const result = {};
    if (!this.drive) return result;
    try {
      const syncFolderId = await this.ensureClusterSyncFolder();
      if (!syncFolderId) return result;
      const subId = await this.ensureSubFolder(subFolderName, syncFolderId);
      if (!subId) return result;

      const allFiles = [];
      let pageToken = null;
      do {
        const list = await this.drive.files.list({
          q: `'${subId}' in parents and trashed = false`,
          fields: 'nextPageToken, files(id, name, modifiedTime)',
          pageSize: 1000,
          pageToken: pageToken || undefined
        });
        allFiles.push(...(list.data.files || []));
        pageToken = list.data.nextPageToken;
      } while (pageToken);

      if (!this._clusterJsonFileCache) this._clusterJsonFileCache = new Map();
      const jsonFiles = allFiles.filter(f => f.name && f.name.endsWith('.json'));
      const toFetch = [];
      for (const f of jsonFiles) {
        const key = f.name.replace(/\.json$/i, '');
        const cached = this._clusterJsonFileCache.get(f.id);
        if (cached && cached.modifiedTime === f.modifiedTime) {
          result[key] = cached.data;
        } else {
          toFetch.push({ f, key });
        }
      }

      for (let i = 0; i < toFetch.length; i += 10) {
        const batch = toFetch.slice(i, i + 10);
        await Promise.all(batch.map(async ({ f, key }) => {
          try {
            const res = await this.drive.files.get({ fileId: f.id, alt: 'media' }, { responseType: 'text' });
            const parsed = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
            if (parsed && typeof parsed === 'object') {
              result[key] = parsed;
              this._clusterJsonFileCache.set(f.id, { modifiedTime: f.modifiedTime, data: parsed });
            }
          } catch (e) {}
        }));
      }
    } catch (e) {}
    return result;
  }

  async writeClusterSubfolderJson(subFolderName, docName, obj, appProperties = null) {
    if (!this.drive) return false;
    try {
      const syncId = await this.ensureClusterSyncFolder();
      if (!syncId) return false;
      const subId = await this.ensureSubFolder(subFolderName, syncId);
      if (!subId) return false;
      const jsonText = JSON.stringify(obj, null, 2);
      const { Readable } = require('stream');
      const escaped = String(docName).replace(/'/g, "\\'");
      const listRes = await this.drive.files.list({
        q: `name = '${escaped}' and '${subId}' in parents and trashed = false`,
        orderBy: 'modifiedTime desc',
        fields: 'files(id, name)',
        pageSize: 10
      });
      const files = (listRes.data && listRes.data.files) || [];
      const existing = files[0] || null;
      if (files.length > 1) {
        for (let i = 1; i < files.length; i++) {
          this.drive.files.delete({ fileId: files[i].id }).catch(() => {});
        }
      }
      const resource = appProperties ? { appProperties } : {};
      if (existing) {
        await this.drive.files.update({
          fileId: existing.id,
          resource,
          media: { mimeType: 'application/json', body: Readable.from([jsonText]) },
          fields: 'id'
        });
      } else {
        await this.drive.files.create({
          resource: { name: docName, parents: [subId], ...(appProperties ? { appProperties } : {}) },
          media: { mimeType: 'application/json', body: Readable.from([jsonText]) },
          fields: 'id'
        });
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  async publishMasterTunnel(tunnelInfo) {
    if (!this.drive || !tunnelInfo) return false;
    const entry = {
      role: 'master',
      nodeId: 'master_pc',
      name: require('os').hostname(),
      localUrl: tunnelInfo.localUrl || null,
      cloudUrl: tunnelInfo.cloudUrl || null,
      port: tunnelInfo.port || 3000,
      updatedAt: new Date().toISOString(),
      timestamp: Date.now()
    };
    await this.writeClusterSubfolderJson('Tunnels', 'master_pc.json', entry, {
      role: 'master',
      nodeId: 'master_pc',
      localUrl: String(entry.localUrl || ''),
      cloudUrl: String(entry.cloudUrl || ''),
      timestamp: String(entry.timestamp)
    });
    const allTunnels = await this.listClusterSubfolderJson('Tunnels');
    allTunnels.master_pc = entry;
    const registry = {
      updatedAt: new Date().toISOString(),
      master: entry,
      tunnels: allTunnels
    };
    await this.writeClusterJson('network_tunnels.json', registry);
    await this.writeClusterJson('master.json', {
      status: 'ONLINE',
      masterLocalUrl: entry.localUrl,
      masterCloudUrl: entry.cloudUrl,
      updatedAt: entry.updatedAt,
      timestamp: entry.timestamp
    });
    return true;
  }

  async ensureProjectDocsFolder() {
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) return null;
    return await this.ensureSubFolder(PROJECT_DOCS_FOLDER_NAME, rootId);
  }

  async uploadFileToExactFolder(filePath, folderId, customName = null, overwrite = true) {
    if (!this.drive || !folderId || !fs.existsSync(filePath)) return null;
    const fileName = customName || path.basename(filePath);
    const mimeType = fileName.endsWith('.json')
      ? 'application/json'
      : (fileName.endsWith('.md') || fileName.endsWith('.txt') ? 'text/markdown' : (fileName.endsWith('.zip') ? 'application/zip' : 'application/octet-stream'));
    const existing = await this.findFileInFolder(fileName, folderId);
    if (existing) {
      if (!overwrite) return existing;
      const res = await this.drive.files.update({
        fileId: existing.id,
        media: { mimeType, body: fs.createReadStream(filePath) },
        fields: 'id, name, size'
      });
      return res.data;
    }
    const res = await this.drive.files.create({
      resource: { name: fileName, parents: [folderId] },
      media: { mimeType, body: fs.createReadStream(filePath) },
      fields: 'id, name, size'
    });
    return res.data;
  }

  async backupProjectCodeAndDocs() {
    if (!this.drive) return { success: false, error: 'Google Drive ulanmagan' };
    const docsFolderId = await this.ensureProjectDocsFolder();
    if (!docsFolderId) return { success: false, error: 'Docs papka yaratilmadi' };

    const repoRoot = path.join(__dirname, '..');
    const docFiles = [
      { path: path.join(repoRoot, 'README.md'), name: 'README.md' },
      { path: path.join(repoRoot, 'PROJECT_STRUCTURE.md'), name: 'PROJECT_STRUCTURE.md' },
      { path: path.join(repoRoot, 'build-apk.ps1'), name: 'build-apk.ps1' },
      { path: path.join(__dirname, 'package.json'), name: 'package.json' },
      { path: path.join(__dirname, 'youtube_schedule.json'), name: 'youtube_schedule.json' },
      { path: path.join(__dirname, 'youtube_russian_schedule.json'), name: 'youtube_russian_schedule.json' },
      { path: path.join(__dirname, 'youtube_polyglot_schedule.json'), name: 'youtube_polyglot_schedule.json' },
      { path: path.join(__dirname, 'youtube_language_playlists.json'), name: 'youtube_language_playlists.json' },
      { path: path.join(__dirname, 'youtube_thumbnail_history.json'), name: 'youtube_thumbnail_history.json' },
      { path: path.join(__dirname, 'gdrive_state.json'), name: 'gdrive_state.json' },
      { path: path.join(__dirname, 'output', 'cluster_node_assignments.json'), name: 'cluster_node_assignments.json' },
      { path: path.join(__dirname, 'cluster', 'cluster_schedule_config.json'), name: 'cluster_schedule_config.json' },
      { path: path.join(__dirname, 'YouTube_Asistenti.apk'), name: 'YouTube_Asistenti.apk' }
    ];

    let uploaded = 0;
    for (const item of docFiles) {
      if (fs.existsSync(item.path)) {
        try {
          await this.uploadFileToExactFolder(item.path, docsFolderId, item.name, true);
          uploaded++;
        } catch (e) {}
      }
    }

    // Loyiha barcha dastur kodlarini ixcham .zip arxiv qilib Drive'ga zaxiralash
    const codeZipPath = path.join(require('os').tmpdir(), 'YouTube_Polyglot_Project_Code.zip');
    const codeStage = path.join(require('os').tmpdir(), 'yt_code_stage_' + Date.now());
    try {
      const { execFile } = require('child_process');
      const copySourceTree = (srcDir, dstDir) => {
        if (!fs.existsSync(srcDir)) return;
        fs.mkdirSync(dstDir, { recursive: true });
        for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
          if (['node_modules', 'output', 'phone_backup', 'worker_temp', 'test_standalone', 'test_standalone_full', 'portable_stage', 'cache', 'worker_package_stage', '.cache', '.git', 'build'].includes(ent.name)) continue;
          const sp = path.join(srcDir, ent.name);
          const dp = path.join(dstDir, ent.name);
          if (ent.isDirectory()) {
            copySourceTree(sp, dp);
          } else if (/\.(js|java|html|xml|css|cs|ps1|sh|md|json|bat|vbs)$/i.test(ent.name)) {
            try {
              const maxSz = /\.json$/i.test(ent.name) ? (1024 * 1024) : (15 * 1024 * 1024);
              if (fs.statSync(sp).size < maxSz) fs.copyFileSync(sp, dp);
            } catch (e) {}
          }
        }
      };

      fs.mkdirSync(codeStage, { recursive: true });
      ['README.md', 'PROJECT_STRUCTURE.md', 'build-apk.ps1', 'package.json'].forEach(rf => {
        const sp = path.join(repoRoot, rf);
        if (fs.existsSync(sp)) fs.copyFileSync(sp, path.join(codeStage, rf));
      });
      copySourceTree(path.join(repoRoot, 'main'), path.join(codeStage, 'main'));
      copySourceTree(path.join(repoRoot, 'android_project'), path.join(codeStage, 'android_project'));
      copySourceTree(path.join(repoRoot, 'scripts'), path.join(codeStage, 'scripts'));

      if (fs.existsSync(codeZipPath)) fs.unlinkSync(codeZipPath);
      const psCmd = `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${codeStage.replace(/'/g, "''")}', '${codeZipPath.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::Optimal, $false)`;
      await new Promise((resolve, reject) => {
        execFile('powershell.exe', ['-NoProfile', '-Command', psCmd], { windowsHide: true, timeout: 120000 }, (err) => {
          if (err) reject(err); else resolve();
        });
      });
      if (fs.existsSync(codeZipPath)) {
        await this.uploadFileToExactFolder(codeZipPath, docsFolderId, 'YouTube_Polyglot_Project_Code.zip', true);
        uploaded++;
      }
    } catch (e) {
      this.broadcastLog(`⚠️ [Drive Kod Zaxirasi] ${e.message}`);
    } finally {
      try { if (fs.existsSync(codeStage)) fs.rmSync(codeStage, { recursive: true, force: true }); } catch (e) {}
      try { if (fs.existsSync(codeZipPath)) fs.unlinkSync(codeZipPath); } catch (e) {}
    }

    this.broadcastLog(`📦 [Google Drive] Loyiha kodlari, README va strukturasi (${uploaded} ta) _Project_Code_And_Docs papkasiga zaxiralandi.`);
    return { success: true, uploaded };
  }

  // Barcha kurs papkalari va ostki papkalaridagi takroriy (dublikat) fayllarni tezkor aniqlash va tozalash
  async deduplicateAllCourseFolders(onProgress = null) {
    if (this._dedupPromise) {
      return await this._dedupPromise;
    }
    this._dedupPromise = this._runDeduplicateAllCourseFolders(onProgress).finally(() => {
      this._dedupPromise = null;
    });
    return await this._dedupPromise;
  }

  async _runDeduplicateAllCourseFolders(onProgress = null) {
    if (!this.drive) throw new Error('Google Drive ulanmagan');
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) throw new Error('Arxiv papkasi topilmadi');

    const skipTopFolders = new Set([CLUSTER_SYNC_FOLDER_NAME, PROJECT_DOCS_FOLDER_NAME, TEST_ARCHIVE_FOLDER_NAME, QUARANTINE_ARCHIVE_FOLDER_NAME]);
    const qIds = await this.getQuarantineFolderIds(true);
    const listAll = async (q, fields) => {
      const items = [];
      let pageToken = null;
      do {
        const res = await this.drive.files.list({
          q,
          fields: `nextPageToken, files(${fields})`,
          pageSize: 1000,
          pageToken: pageToken || undefined
        });
        items.push(...(res.data.files || []));
        pageToken = res.data.nextPageToken;
      } while (pageToken);
      return items;
    };

    const allFolders = await listAll("mimeType = 'application/vnd.google-apps.folder' and trashed = false", 'id, name, parents');
    const childrenByParent = new Map();
    for (const f of allFolders) {
      for (const p of (f.parents || [])) {
        const arr = childrenByParent.get(p) || [];
        arr.push(f);
        childrenByParent.set(p, arr);
      }
    }

    const folderPathById = new Map();
    folderPathById.set(rootId, ARCHIVE_FOLDER_NAME);
    const qFolders = [{ id: rootId, depth: 0 }];
    while (qFolders.length > 0) {
      const cur = qFolders.shift();
      if (cur.depth >= 4) continue;
      const curPath = folderPathById.get(cur.id);
      for (const ch of (childrenByParent.get(cur.id) || [])) {
        if (qIds.has(ch.id) || QUARANTINE_FOLDER_NAMES.has(ch.name)) continue;
        if (cur.depth === 0 && skipTopFolders.has(ch.name)) continue;
        if (!folderPathById.has(ch.id)) {
          folderPathById.set(ch.id, `${curPath}/${ch.name}`);
          qFolders.push({ id: ch.id, depth: cur.depth + 1 });
        }
      }
    }

    const allFiles = await listAll("mimeType != 'application/vnd.google-apps.folder' and trashed = false", 'id, name, size, modifiedTime, parents');
    let scannedFiles = 0;
    const byFolderAndName = new Map();
    const filesInFolderMap = new Map();
    for (const file of allFiles) {
      const pid = (file.parents && file.parents[0]) || null;
      if (!pid || !folderPathById.has(pid)) continue;
      if (this.isFileInQuarantine(file, qIds)) continue;
      scannedFiles++;
      let fMap = filesInFolderMap.get(pid);
      if (!fMap) {
        fMap = new Map();
        filesInFolderMap.set(pid, fMap);
      }
      if (!fMap.has(file.name)) fMap.set(file.name, file);

      const key = `${pid}::${file.name}`;
      const arr = byFolderAndName.get(key) || [];
      arr.push({ file, folderId: pid, folderPath: folderPathById.get(pid) });
      byFolderAndName.set(key, arr);
    }

    const toTrash = [];
    const survivingByName = new Map();

    // 1-bosqich: Har bir papkaning o'z ichidagi bir xil nomli dublikatlar
    for (const entries of byFolderAndName.values()) {
      entries.sort((a, b) => {
        const sa = parseInt(a.file.size || '0', 10);
        const sb = parseInt(b.file.size || '0', 10);
        if ((sb > 0) !== (sa > 0)) return sb > 0 ? 1 : -1;
        if (sb !== sa) return sb - sa;
        return new Date(b.file.modifiedTime || 0).getTime() - new Date(a.file.modifiedTime || 0).getTime();
      });
      const keeper = entries[0];
      for (let k = 1; k < entries.length; k++) {
        toTrash.push({ id: entries[k].file.id, label: `${entries[k].folderPath}/${entries[k].file.name} (dup ${entries[k].file.id})` });
      }
      const cls = classifyArchiveFile(keeper.file.name);
      const isCanonical = !cls.isTestOrTemp && keeper.folderPath.includes(`/${cls.courseFolderName}`) && (!cls.subFolder || keeper.folderPath.endsWith(`/${cls.subFolder}`));
      const allForName = survivingByName.get(keeper.file.name) || [];
      allForName.push({ ...keeper, cls, isCanonical });
      survivingByName.set(keeper.file.name, allForName);
    }

    // 2-bosqich: Turli papkalarga sochilib qolgan bir xil dars nusxalari + noto'g'ri papkadagilarni kanonik til papkasiga ko'chirish
    let moved = 0;
    const filesToMove = [];

    for (const [name, entries] of survivingByName.entries()) {
      entries.sort((a, b) => {
        if (a.isCanonical !== b.isCanonical) return b.isCanonical ? 1 : -1;
        const sa = parseInt(a.file.size || '0', 10);
        const sb = parseInt(b.file.size || '0', 10);
        if (sb !== sa) return sb - sa;
        return new Date(b.file.modifiedTime || 0).getTime() - new Date(a.file.modifiedTime || 0).getTime();
      });
      const keeper = entries[0];
      for (let k = 1; k < entries.length; k++) {
        toTrash.push({ id: entries[k].file.id, label: `${entries[k].folderPath}/${name} (cross-dup ${entries[k].file.id})` });
      }
      if (!keeper.isCanonical && !keeper.cls.isTestOrTemp && keeper.cls.course !== 'other') {
        filesToMove.push({ keeper, name, cls: keeper.cls });
      } else {
        this.state.backedUpFiles[name] = {
          id: keeper.file.id,
          name: keeper.file.name,
          size: parseInt(keeper.file.size || '0', 10),
          course: keeper.cls.course,
          courseFolder: keeper.cls.courseFolderName,
          subFolder: keeper.cls.subFolder,
          parentId: keeper.folderId,
          uploadedAt: keeper.file.modifiedTime || new Date().toISOString()
        };
      }
    }

    let deduplicated = 0;
    let errors = 0;
    const removedSamples = [];
    for (let i = 0; i < toTrash.length; i += 8) {
      const batch = toTrash.slice(i, i + 8);
      await Promise.all(batch.map(async (item) => {
        try {
          await this.drive.files.update({ fileId: item.id, resource: { trashed: true } });
          deduplicated++;
          if (removedSamples.length < 30) removedSamples.push(item.label);
        } catch (e) {
          errors++;
        }
      }));
      if (typeof onProgress === 'function') {
        try { onProgress({ done: Math.min(i + 8, toTrash.length), total: toTrash.length, deduplicated, moved }); } catch (e) {}
      }
    }

    // Maqsadli kanonik papkalarni bir marta keshlab tayyorlash (100x tez)
    const targetFolderCache = new Map();
    const targetFolderPromise = new Map();
    const getCachedTargetFolder = async (fileName, course) => {
      const cls = classifyArchiveFile(fileName, course);
      const cacheKey = `${cls.courseFolderName}/${cls.subFolder || ''}`;
      if (targetFolderCache.has(cacheKey)) {
        return { folderId: targetFolderCache.get(cacheKey), classification: cls };
      }
      if (!targetFolderPromise.has(cacheKey)) {
        targetFolderPromise.set(cacheKey, this.ensureTargetFolderForFile(fileName, course).then(res => {
          if (res && res.folderId) targetFolderCache.set(cacheKey, res.folderId);
          return res;
        }));
      }
      return await targetFolderPromise.get(cacheKey);
    };

    // Noto'g'ri yoki dublikat til papkasida turgan fayllarni o'z til papkasiga tezkor ko'chirish
    for (let i = 0; i < filesToMove.length; i += 8) {
      const batch = filesToMove.slice(i, i + 8);
      await Promise.all(batch.map(async (mv) => {
        try {
          const { folderId: targetFolderId, classification } = await getCachedTargetFolder(mv.name, mv.cls.course);
          if (targetFolderId && targetFolderId !== mv.keeper.folderId) {
            const folderFiles = filesInFolderMap.get(targetFolderId);
            const existingInTarget = folderFiles ? folderFiles.get(mv.name) : null;
            if (existingInTarget && existingInTarget.id !== mv.keeper.file.id) {
              await this.drive.files.update({ fileId: mv.keeper.file.id, resource: { trashed: true } });
              deduplicated++;
              this.state.backedUpFiles[mv.name] = {
                id: existingInTarget.id,
                name: existingInTarget.name,
                size: parseInt(existingInTarget.size || '0', 10),
                course: classification.course,
                courseFolder: classification.courseFolderName,
                subFolder: classification.subFolder,
                parentId: targetFolderId,
                uploadedAt: existingInTarget.modifiedTime || mv.keeper.file.modifiedTime || new Date().toISOString()
              };
            } else {
              const oldParents = (mv.keeper.file.parents && mv.keeper.file.parents.length)
                ? mv.keeper.file.parents.join(',')
                : mv.keeper.folderId;
              await this.drive.files.update({
                fileId: mv.keeper.file.id,
                addParents: targetFolderId,
                removeParents: oldParents,
                fields: 'id, parents'
              });
              moved++;
              if (!filesInFolderMap.has(targetFolderId)) filesInFolderMap.set(targetFolderId, new Map());
              filesInFolderMap.get(targetFolderId).set(mv.name, mv.keeper.file);
              this.state.backedUpFiles[mv.name] = {
                id: mv.keeper.file.id,
                name: mv.keeper.file.name,
                size: parseInt(mv.keeper.file.size || '0', 10),
                course: classification.course,
                courseFolder: classification.courseFolderName,
                subFolder: classification.subFolder,
                parentId: targetFolderId,
                uploadedAt: mv.keeper.file.modifiedTime || new Date().toISOString()
              };
            }
          }
        } catch (mvErr) {
          errors++;
        }
      }));
    }

    // Bo'shab qolgan eski dublikat papkalarni (masalan 51_Czech, 20_Japanese, 90_other) tozalash
    let removedEmptyFolders = 0;
    const validCourseFolders = new Set(Object.values(PRIORITY_COURSE_FOLDERS));
    for (const lang of LANGUAGES_77) {
      validCourseFolders.add(getCourseFolderName(lang.id));
    }
    const topWrongFolders = (childrenByParent.get(rootId) || []).filter(
      ch => !skipTopFolders.has(ch.name) && !validCourseFolders.has(ch.name)
    );
    for (let i = 0; i < topWrongFolders.length; i += 6) {
      const batch = topWrongFolders.slice(i, i + 6);
      await Promise.all(batch.map(async (wf) => {
        try {
          const subChildren = await listAll(`'${wf.id}' in parents and trashed = false`, 'id, mimeType');
          let empty = true;
          for (const sc of subChildren) {
            if (sc.mimeType !== 'application/vnd.google-apps.folder') {
              empty = false;
              break;
            }
            const inner = await listAll(`'${sc.id}' in parents and trashed = false`, 'id');
            if (inner.length > 0) {
              empty = false;
              break;
            }
          }
          if (empty) {
            await this.drive.files.update({ fileId: wf.id, resource: { trashed: true } });
            removedEmptyFolders++;
          }
        } catch (e) {}
      }));
    }

    if (deduplicated > 0 || moved > 0 || survivingByName.size > 0) {
      this.saveState();
    }
    this.broadcastLog(`🧹 [Google Drive 5TB] Tartiblash va dublikat tozalash: ${folderPathById.size} papka, ${scannedFiles} fayl ko'rildi, ${moved} ko'chirildi, ${deduplicated} dublikat va ${removedEmptyFolders} bo'sh papka tozalandi.`);
    return { success: true, foldersScanned: folderPathById.size, scannedFiles, moved, deduplicated, removedEmptyFolders, errors, removedSamples };
  }

  // Umumiy status
  async getStatus() {
    let driveOk = false;
    let driveUser = null;
    let quotaInfo = null;

    if (this.drive) {
      try {
        const about = await this.drive.about.get({ fields: 'user, storageQuota' });
        driveOk = true;
        this.authExpired = false;
        this.authError = null;
        driveUser = about.data.user?.emailAddress || null;
        if (about.data.storageQuota) {
          const limit = parseInt(about.data.storageQuota.limit || '0', 10);
          const usage = parseInt(about.data.storageQuota.usage || '0', 10);
          const trash = parseInt(about.data.storageQuota.usageInDriveTrash || '0', 10);
          const formatCap = (b) => b >= (1024 ** 4)
            ? `${(b / (1024 ** 4)).toFixed(1)} TB`
            : `${(b / (1024 ** 3)).toFixed(1)} GB`;
          const pct = limit > 0 ? Math.round((usage / limit) * 100) : 0;
          quotaInfo = {
            limitBytes: limit,
            usageBytes: usage,
            trashBytes: trash,
            limitFormatted: limit > 0 ? formatCap(limit) : this.targetQuota,
            usageFormatted: formatCap(usage),
            trashFormatted: `${(trash / (1024 ** 2)).toFixed(1)} MB`,
            percent: pct,
            isQuotaWarning: pct >= 90,
            isQuotaCritical: pct >= 98
          };
        }
      } catch (e) {
        this.handleDriveError(e, 'getStatus');
        driveOk = false;
      }
    }

    return {
      configuredAccount: this.targetAccount,
      connectedAccount: driveUser,
      targetQuota: this.targetQuota,
      isConnected: driveOk,
      authExpired: !!this.authExpired,
      authError: this.authError || null,
      archiveFolderName: this.folderName,
      archiveFolderId: this.archiveFolderId,
      totalBackedUp: Object.keys(this.state.backedUpFiles || {}).length,
      quota: quotaInfo || {
        limitFormatted: this.targetQuota,
        usageFormatted: 'Mavjud emas',
        percent: 0
      },
      usingCustomClient: !!this.usingCustomClient,
      activeRedirectUri: this.activeRedirectUri || null,
      lastSaved: this.state.lastSaved || null,
      authUrl: !driveOk ? this.getAuthUrl() : null
    };
  }
}

module.exports = {
  GDriveBackupManager,
  TARGET_ACCOUNT,
  ARCHIVE_FOLDER_NAME,
  CLUSTER_SYNC_FOLDER_NAME,
  QUARANTINE_ARCHIVE_FOLDER_NAME,
  QUARANTINE_ROOT_ID,
  QUARANTINE_FOLDER_NAMES,
  QUARANTINE_CUTOFF_ISO,
  QUARANTINE_CUTOFF_MS,
  STUDIO_PRO_CUTOFF_ISO,
  STUDIO_PRO_CUTOFF_MS,
  RUSSIAN_STUDIO_PRO_CUTOFF_ISO,
  RUSSIAN_STUDIO_PRO_CUTOFF_MS,
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo,
  classifyArchiveFile,
  getCourseFolderName
};
