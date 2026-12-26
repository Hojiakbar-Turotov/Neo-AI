// main/cluster/cluster_drive_sync.js
// Master serverga bog'lanmasdan Google Drive (5TB) va Firebase RTDB bilan mustaqil sinxron ishlovchi Klaster Drive & Lock dvigateli
// Qo'shimcha kutubxonalarsiz (faqat Node.js built-in https/fs/fetch) barcha Windows va Linux (Hetzner) tugunlarida ishlaydi.

const fs = require('fs');
const path = require('path');
const https = require('https');

const ARCHIVE_FOLDER_NAME = 'YouTube_Polyglot_Archive';
const CLUSTER_SYNC_FOLDER_NAME = '_Cluster_Sync';
const QUARANTINE_ARCHIVE_FOLDER_NAME = '_Takror_Va_Sifatsiz_Darslar_Karantini';
const QUARANTINE_ROOT_ID = '1YLndrxWSwRtz1A_MY7sng2b0R7I2Ufiu';
const QUARANTINE_FOLDER_NAMES = new Set([
  QUARANTINE_ARCHIVE_FOLDER_NAME,
  'Karantin_Videos',
  'Karantin_Thumbnails',
  'Karantin_Metadata'
]);
const QUARANTINE_CUTOFF_MS = Date.parse('2026-12-07T04:58:00.000Z');
const STUDIO_PRO_CUTOFF_MS = Date.parse('2026-12-13T18:00:00.000Z');
const NON_ENGLISH_V3_FIX_MS = Date.parse('2026-12-25T03:00:00.000Z');
const RUSSIAN_STUDIO_PRO_CUTOFF_MS = Date.parse('2026-12-25T03:00:00.000Z');

function isLegacyPreStudioProRussianVideo(fileName, isoOrMsTime) {
  if (!fileName || !isoOrMsTime) return false;
  const base = path.basename(String(fileName));
  let m = base.match(/^rus_lesson_(\d+)_/i);
  if (!m) m = base.match(/^lesson_russian_(\d+)\.mp4$/i);
  if (!m) m = base.match(/^polyglot-russian-lesson-(\d+)\.mp4$/i);
  if (!m) m = base.match(/^rus-lesson-(\d+)\.mp4$/i);
  if (!m) return false;
  const lessonNum = parseInt(m[1], 10);
  if (!(lessonNum === 67 || lessonNum >= 74)) return false;
  const ts = typeof isoOrMsTime === 'number' ? isoOrMsTime : Date.parse(String(isoOrMsTime));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return ts < RUSSIAN_STUDIO_PRO_CUTOFF_MS;
}

function isStalePreQuarantinePolyglotVideo(fileName, isoOrMsTime) {
  if (!fileName || !isoOrMsTime) return false;
  const base = path.basename(String(fileName));
  let m = base.match(/^lesson_([a-z0-9_]+)_(\d+)\.mp4$/i);
  if (!m) m = base.match(/^polyglot-([a-z0-9_]+)-lesson-(\d+)\.mp4$/i);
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
  if (!m) m = base.match(/^polyglot-([a-z0-9_]+)-lesson-(\d+)\.mp4$/i);
  if (!m) return false;
  const course = m[1].toLowerCase();
  const lessonNum = parseInt(m[2], 10);
  if (course === 'turkish' || course === 'russian' || lessonNum < 1) return false;
  const ts = typeof isoOrMsTime === 'number' ? isoOrMsTime : Date.parse(String(isoOrMsTime));
  if (!Number.isFinite(ts) || ts <= 0) return false;
  if (course === 'english') return ts < STUDIO_PRO_CUTOFF_MS;
  return ts < NON_ENGLISH_V3_FIX_MS;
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

function sanitizeFolderName(str) {
  return String(str || 'Umumiy')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}

class ClusterDriveSync {
  constructor(options = {}) {
    this.workerDir = options.workerDir || __dirname;
    this.seedDir = options.seedDir || __dirname;
    this.nodeName = options.nodeName || 'cluster_worker';
    this.logFn = options.log || console.log;
    this.credsFile = path.join(this.workerDir, '.gdrive_worker_creds.json');
    this.cacheFile = path.join(this.workerDir, '.cluster_drive_cache.json');
    this.firebaseDbUrl = (options.firebaseDbUrl || 'https://imposing-ring-429007-n7-default-rtdb.firebaseio.com').replace(/\/$/, '');

    this.clientId = null;
    this.clientSecret = null;
    this.tokens = null;
    this.credsUpdatedAtMs = 0;
    this.driveAuthExpired = false;
    this.driveAuthError = null;
    this._lastAuthAlertMs = 0;
    this._isPushingDriveToken = false;
    this.archiveFolderId = null;
    this.syncFolderId = null;
    this.folderCache = {};
    this._folderLocks = new Map();
    this.knownRemoteFiles = new Map(); // fileName -> { id, size, modifiedTime }
    this.courseVideoCache = new Map(); // courseId -> { ok, fetchedAt, files: Map }
    this.lastDriveScanAt = 0;
    this.lastDriveScanOk = false;
    this.rateLimitUntil = 0;
    this._rateLimitBackoffMs = 15000;

    this.loadLocalCredentials();
    this.loadLocalCache();
  }

  loadLocalCredentials() {
    // 1. Worker ichidagi keshlangan Drive hisob ma'lumotlari (yoki seedDir dagi boshlang'ich nusxa)
    const credCandidates = [
      this.credsFile,
      path.join(this.seedDir, '.gdrive_worker_creds.json'),
      path.join(__dirname, '.gdrive_worker_creds.json')
    ];
    for (const cp of credCandidates) {
      if (cp && fs.existsSync(cp)) {
        try {
          const d = JSON.parse(fs.readFileSync(cp, 'utf8'));
          if (d && d.clientId && d.tokens) {
            this.clientId = d.clientId || null;
            this.clientSecret = d.clientSecret || null;
            this.tokens = d.tokens || null;
            this.credsUpdatedAtMs = Number(d.updatedAtMs || (d.tokens && d.tokens.updatedAtMs) || 0) || Math.round(fs.statSync(cp).mtimeMs);
            break;
          }
        } catch (e) {}
      }
    }

    // 2. Agar asosiy main/ papka bilan birga ishlayotgan bo'lsa, undan eng yangisini o'qish
    const parentSecrets = path.join(this.workerDir, '..', 'gdrive_client_secrets.json');
    const fallbackSecrets = path.join(this.workerDir, '..', 'client_secrets.json');
    const parentTokens = path.join(this.workerDir, '..', 'gdrive_tokens.json');

    try {
      const secPath = fs.existsSync(parentSecrets) ? parentSecrets : (fs.existsSync(fallbackSecrets) ? fallbackSecrets : null);
      if (!this.clientId && secPath) {
        const sec = JSON.parse(fs.readFileSync(secPath, 'utf8'));
        const conf = sec.web || sec.installed;
        if (conf) {
          this.clientId = conf.client_id;
          this.clientSecret = conf.client_secret;
        }
      }
      if (fs.existsSync(parentTokens)) {
        const pTok = JSON.parse(fs.readFileSync(parentTokens, 'utf8'));
        const pTs = Number(pTok.updatedAtMs || 0) || Math.round(fs.statSync(parentTokens).mtimeMs);
        if (!this.tokens || !this.tokens.refresh_token || pTs > (this.credsUpdatedAtMs || 0) + 2000) {
          this.tokens = this._mergeTokensSafe(this.tokens, pTok);
          this.credsUpdatedAtMs = pTs;
        }
      }
    } catch (e) {}
  }

  _isInvalidGrantError(errOrText) {
    const msg = typeof errOrText === 'string'
      ? errOrText
      : String((errOrText && (errOrText.message || errOrText.error || '')) || '');
    return /invalid_grant|token has been expired or revoked/i.test(msg);
  }

  _mergeTokensSafe(oldTokens, newTokens) {
    const base = (oldTokens && typeof oldTokens === 'object') ? oldTokens : {};
    const inc = (newTokens && typeof newTokens === 'object') ? newTokens : {};
    const merged = { ...base, ...inc };
    if (!merged.refresh_token && base.refresh_token) {
      merged.refresh_token = base.refresh_token;
    }
    return merged;
  }

  _logAuthExpiredThrottled(detail = '') {
    const now = Date.now();
    if (now - this._lastAuthAlertMs > 5 * 60 * 1000) {
      this._lastAuthAlertMs = now;
      this.logFn(`🚨 [Google Drive OAuth] Token muddati tugagan (invalid_grant)! Istalgan qurilmadan (Master yoki Mobil ilova) Google Drive'ni qayta ulang.${detail ? ' (' + detail + ')' : ''}`);
    }
  }

  reloadNewerLocalOrParentCredentials() {
    const curTs = Number(this.credsUpdatedAtMs || (this.tokens && this.tokens.updatedAtMs) || 0);
    const curRefresh = this.tokens && this.tokens.refresh_token ? String(this.tokens.refresh_token) : '';
    const candidates = [
      this.credsFile,
      path.join(this.workerDir, '..', 'gdrive_tokens.json'),
      path.join(this.seedDir, '.gdrive_worker_creds.json')
    ];
    for (const file of candidates) {
      try {
        if (!file || !fs.existsSync(file)) continue;
        const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
        const tok = (raw && raw.tokens && typeof raw.tokens === 'object') ? raw.tokens : raw;
        if (!tok || (!tok.refresh_token && !tok.access_token)) continue;
        const fileTs = Number(raw.updatedAtMs || tok.updatedAtMs || 0) || Math.round(fs.statSync(file).mtimeMs);
        const newRefresh = tok.refresh_token ? String(tok.refresh_token) : '';
        const hasDifferentRefresh = !!(newRefresh && newRefresh !== curRefresh);
        if (fileTs > curTs + 2000 || (this.driveAuthExpired && hasDifferentRefresh)) {
          const clientId = (raw && raw.clientId) || this.clientId;
          const clientSecret = (raw && raw.clientSecret) || this.clientSecret;
          this.saveCredentials({
            clientId,
            clientSecret,
            tokens: { ...this._mergeTokensSafe(this.tokens, tok), updatedAtMs: fileTs }
          });
          this.driveAuthExpired = false;
          this.driveAuthError = null;
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  saveCredentials({ clientId, clientSecret, tokens, updatedAtMs: explicitUpdatedAtMs, updatedBy }) {
    if (clientId) this.clientId = clientId;
    if (clientSecret) this.clientSecret = clientSecret;
    if (tokens) this.tokens = this._mergeTokensSafe(this.tokens, tokens);
    const updatedAtMs = Number(explicitUpdatedAtMs || (this.tokens && this.tokens.updatedAtMs) || Date.now());
    if (this.tokens) {
      this.tokens.updatedAtMs = updatedAtMs;
      if (updatedBy) this.tokens.updatedBy = updatedBy;
    }
    this.credsUpdatedAtMs = updatedAtMs;
    this.driveAuthExpired = false;
    this.driveAuthError = null;
    try {
      fs.writeFileSync(
        this.credsFile,
        JSON.stringify({
          clientId: this.clientId,
          clientSecret: this.clientSecret,
          tokens: this.tokens,
          updatedAtMs,
          updatedAt: new Date(updatedAtMs).toISOString(),
          updatedBy: updatedBy || (this.tokens && this.tokens.updatedBy) || this.nodeName
        }, null, 2),
        'utf8'
      );
    } catch (e) {}
  }

  hasDriveCredentials() {
    return !!(this.clientId && this.clientSecret && this.tokens && (this.tokens.refresh_token || this.tokens.access_token));
  }

  loadLocalCache() {
    if (fs.existsSync(this.cacheFile)) {
      try {
        const c = JSON.parse(fs.readFileSync(this.cacheFile, 'utf8'));
        this.archiveFolderId = c.archiveFolderId || null;
        this.syncFolderId = c.syncFolderId || null;
        this.folderCache = c.folderCache || {};
      } catch (e) {}
    }
  }

  saveLocalCache() {
    try {
      fs.writeFileSync(
        this.cacheFile,
        JSON.stringify({
          archiveFolderId: this.archiveFolderId,
          syncFolderId: this.syncFolderId,
          folderCache: this.folderCache,
          updatedAt: new Date().toISOString()
        }, null, 2),
        'utf8'
      );
    } catch (e) {}
  }

  async bootstrapFromMasterIfReachable(masterUrl) {
    if (!masterUrl) return false;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const res = await fetch(`${masterUrl.replace(/\/$/, '')}/api/cluster/drive-credentials`, { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        if (data && data.clientId && data.clientSecret && data.tokens) {
          const hasLocal = this.hasDriveCredentials() && !!(this.tokens && this.tokens.refresh_token);
          const localTs = Number(this.credsUpdatedAtMs || (this.tokens && this.tokens.updatedAtMs) || 0);
          const masterTs = Number((data.tokens && data.tokens.updatedAtMs) || data.updatedAtMs || 0);
          const masterRefresh = data.tokens && data.tokens.refresh_token ? String(data.tokens.refresh_token) : '';
          const localRefresh = this.tokens && this.tokens.refresh_token ? String(this.tokens.refresh_token) : '';
          const expiredAndDifferent = this.driveAuthExpired && !!(masterRefresh && masterRefresh !== localRefresh);
          if (!hasLocal || expiredAndDifferent || (masterTs > localTs + 2000)) {
            this.saveCredentials({
              clientId: data.clientId,
              clientSecret: data.clientSecret,
              tokens: data.tokens,
              updatedAtMs: masterTs || Date.now(),
              updatedBy: (data.tokens && data.tokens.updatedBy) || 'master_bootstrap'
            });
            return true;
          }
        }
      }
    } catch (e) {}
    return false;
  }

  async getValidAccessToken(_isRetry = false) {
    if (!this.hasDriveCredentials()) {
      this.reloadNewerLocalOrParentCredentials();
    }
    if (!this.hasDriveCredentials()) {
      throw new Error('Google Drive hisob ma\'lumotlari (OAuth token) topilmadi');
    }
    const now = Date.now();
    if (!this.driveAuthExpired && this.tokens.access_token && this.tokens.expiry_date && this.tokens.expiry_date > now + 120000) {
      return this.tokens.access_token;
    }
    if (!this.tokens.refresh_token) {
      return this.tokens.access_token;
    }

    const body = new URLSearchParams({
      client_id: this.clientId,
      client_secret: this.clientSecret,
      refresh_token: this.tokens.refresh_token,
      grant_type: 'refresh_token'
    });

    const resp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.access_token) {
      const errText = `${data.error || ''} ${data.error_description || ''} ${resp.status}`.trim();
      if (this._isInvalidGrantError(errText)) {
        this.driveAuthExpired = true;
        this.driveAuthError = 'invalid_grant';
        if (!_isRetry && this.reloadNewerLocalOrParentCredentials()) {
          return await this.getValidAccessToken(true);
        }
        this._logAuthExpiredThrottled(data.error_description || 'invalid_grant');
        throw new Error(`Drive OAuth tokeni muddati tugagan (invalid_grant): ${data.error_description || data.error || resp.status}`);
      }
      throw new Error(`Drive token yangilanmadi: ${data.error_description || data.error || resp.status}`);
    }
    const refreshTs = Date.now();
    const updater = this.nodeName || 'cluster_worker';
    const updatedTokens = {
      ...this._mergeTokensSafe(this.tokens, data),
      access_token: data.access_token,
      refresh_token: data.refresh_token || this.tokens.refresh_token,
      expiry_date: refreshTs + ((data.expires_in || 3600) * 1000),
      updatedAtMs: refreshTs,
      updatedBy: updater
    };
    this.saveCredentials({ tokens: updatedTokens, updatedAtMs: refreshTs, updatedBy: updater });

    // Token yangilangach boshqa barcha klaster va mobil ilovaga tarqatish uchun Drive Vault'ga darhol yozamiz
    if (!this._isPushingDriveToken) {
      setImmediate(() => {
        this.syncApiCredentialsWithDrive(true, updater).catch(() => {});
      });
    }
    return data.access_token;
  }

  markQuotaExceededCooldown(durationMs = 5 * 60 * 1000) {
    const prev = this._cachedQuotaStatus || { limit: 0, usage: 0, limitGB: '?', usageGB: '?', percent: 100 };
    this._cachedQuotaStatus = {
      ...prev,
      isExceeded: true,
      checkedAt: Date.now(),
      cooldownUntil: Date.now() + durationMs
    };
  }

  async checkQuotaStatus(force = false) {
    if (!this.hasDriveCredentials()) return { isExceeded: false };
    const now = Date.now();
    if (!force && this._cachedQuotaStatus) {
      if (this._cachedQuotaStatus.cooldownUntil && now < this._cachedQuotaStatus.cooldownUntil) {
        return this._cachedQuotaStatus;
      }
      if (now - (this._cachedQuotaStatus.checkedAt || 0) < 180000) {
        return this._cachedQuotaStatus;
      }
    }
    try {
      const about = await this.driveJsonRequest('https://www.googleapis.com/drive/v3/about?fields=storageQuota(limit,usage)');
      const sq = about.storageQuota || {};
      const limit = parseInt(sq.limit || '0', 10);
      const usage = parseInt(sq.usage || '0', 10);
      const isExceeded = limit > 0 && (usage >= limit - 50 * 1024 * 1024);
      const st = {
        isExceeded,
        limit,
        usage,
        limitGB: (limit / (1024 ** 3)).toFixed(1),
        usageGB: (usage / (1024 ** 3)).toFixed(1),
        percent: limit > 0 ? Math.round((usage / limit) * 100) : 0,
        checkedAt: now,
        cooldownUntil: isExceeded ? now + 180000 : 0
      };
      this._cachedQuotaStatus = st;
      return st;
    } catch (e) {
      return { isExceeded: false };
    }
  }

  async driveJsonRequest(url, options = {}, retries = 2) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (this.rateLimitUntil && Date.now() < this.rateLimitUntil) {
        const waitMs = Math.min(this.rateLimitUntil - Date.now(), 20000);
        if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
      }
      const token = await this.getValidAccessToken();
      const res = await fetch(url, {
        ...options,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.headers || {})
        }
      });
      if (res.ok) {
        this._rateLimitBackoffMs = 15000;
        this.rateLimitUntil = 0;
        return await res.json();
      }
      const errTxt = await res.text();
      if (res.status === 401 && this._isInvalidGrantError(errTxt)) {
        this.driveAuthExpired = true;
        this.driveAuthError = 'invalid_grant';
        this._logAuthExpiredThrottled('HTTP 401');
      }
      const isRateLimit = res.status === 429 || (res.status === 403 && /rateLimitExceeded|userRateLimitExceeded|Total Query Cost|quota/i.test(errTxt));
      if (isRateLimit && attempt < retries) {
        const delayMs = Math.min(this._rateLimitBackoffMs * (attempt + 1), 60000);
        this.rateLimitUntil = Date.now() + delayMs;
        this._rateLimitBackoffMs = Math.min(this._rateLimitBackoffMs * 2, 120000);
        await new Promise(r => setTimeout(r, Math.min(delayMs, 8000)));
        continue;
      }
      if (isRateLimit) {
        this.rateLimitUntil = Date.now() + Math.min(this._rateLimitBackoffMs, 120000);
        this._rateLimitBackoffMs = Math.min(this._rateLimitBackoffMs * 2, 120000);
      }
      throw new Error(`Drive API ${res.status}: ${errTxt.slice(0, 200)}`);
    }
  }

  getCourseFolderName(courseId, catalogList = []) {
    const cleanId = String(courseId || 'other').toLowerCase().trim();
    if (PRIORITY_COURSE_FOLDERS[cleanId]) return PRIORITY_COURSE_FOLDERS[cleanId];
    const maMatch = cleanId.match(/^(ru|en|tr)_([a-z]+)$/);
    if (maMatch) {
      const pfxMap = { ru: '81_RU', en: '82_EN', tr: '83_TR' };
      const tName = maMatch[2].charAt(0).toUpperCase() + maMatch[2].slice(1);
      return `${pfxMap[maMatch[1]]}_${tName}`;
    }
    const idx = catalogList.findIndex(l => l.id === cleanId);
    if (idx !== -1) {
      return `${String(idx + 11).padStart(2, '0')}_${sanitizeFolderName(catalogList[idx].name)}`;
    }
    return `90_${sanitizeFolderName(cleanId)}`;
  }

  async ensureArchiveFolder() {
    if (this.archiveFolderId) return this.archiveFolderId;
    const q = encodeURIComponent(`name = '${ARCHIVE_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
    const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`);
    if (list.files && list.files.length > 0) {
      this.archiveFolderId = list.files[0].id;
      this.saveLocalCache();
      return this.archiveFolderId;
    }
    const created = await this.driveJsonRequest('https://www.googleapis.com/drive/v3/files?fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: ARCHIVE_FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder'
      })
    });
    this.archiveFolderId = created.id;
    this.saveLocalCache();
    return this.archiveFolderId;
  }

  async ensureSubFolder(folderName, parentId) {
    const key = `${parentId}:${folderName}`;
    if (this.folderCache[key]) return this.folderCache[key];
    if (this._folderLocks.has(key)) return await this._folderLocks.get(key);

    const job = (async () => {
      try {
        const escaped = String(folderName).replace(/'/g, "\\'");
        const q = encodeURIComponent(`name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
        const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`);
        if (list.files && list.files.length > 0) {
          this.folderCache[key] = list.files[0].id;
          this.saveLocalCache();
          return list.files[0].id;
        }
        const created = await this.driveJsonRequest('https://www.googleapis.com/drive/v3/files?fields=id', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: folderName,
            mimeType: 'application/vnd.google-apps.folder',
            parents: [parentId]
          })
        });
        this.folderCache[key] = created.id;
        this.saveLocalCache();
        return created.id;
      } finally {
        this._folderLocks.delete(key);
      }
    })();

    this._folderLocks.set(key, job);
    return await job;
  }

  async ensureCourseSubFolders(courseId, catalogList = []) {
    const rootId = await this.ensureArchiveFolder();
    const courseFolderName = this.getCourseFolderName(courseId, catalogList);
    const courseFolderId = await this.ensureSubFolder(courseFolderName, rootId);
    const videosFolderId = await this.ensureSubFolder('Videos', courseFolderId);
    const thumbsFolderId = await this.ensureSubFolder('Thumbnails', courseFolderId);
    const metaFolderId = await this.ensureSubFolder('Metadata', courseFolderId);
    return { rootId, courseFolderName, courseFolderId, videosFolderId, thumbsFolderId, metaFolderId };
  }

  async findSubFolderReadOnly(folderName, parentId) {
    if (!parentId || !folderName) return null;
    const key = `${parentId}:${folderName}`;
    if (this.folderCache[key]) return this.folderCache[key];
    const escaped = String(folderName).replace(/'/g, "\\'");
    const q = encodeURIComponent(`name = '${escaped}' and '${parentId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`);
    const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=10`);
    if (list.files && list.files.length > 0) {
      this.folderCache[key] = list.files[0].id;
      this.saveLocalCache();
      return list.files[0].id;
    }
    return null;
  }

  async findCourseSubFolderReadOnly(courseId, subName = 'Videos', catalogList = []) {
    const rootId = await this.ensureArchiveFolder();
    if (!rootId) return null;
    const courseFolderName = this.getCourseFolderName(courseId, catalogList);
    const courseFolderId = await this.findSubFolderReadOnly(courseFolderName, rootId);
    if (!courseFolderId) return null;
    return await this.findSubFolderReadOnly(subName, courseFolderId);
  }

  async findFileInFolder(fileName, parentId) {
    const escaped = String(fileName).replace(/'/g, "\\'");
    const q = encodeURIComponent(`name = '${escaped}' and '${parentId}' in parents and trashed = false`);
    const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,size,webViewLink)`);
    return (list.files && list.files.length > 0) ? list.files[0] : null;
  }

  // Resumable Google Drive REST Upload (Katta video fayllar va rasmlar uchun 100% ishonchli)
  async uploadFileToFolder(localFilePath, fileName, parentId, mimeType = 'application/octet-stream') {
    const stat = fs.statSync(localFilePath);
    const totalBytes = stat.size;
    const token = await this.getValidAccessToken();

    const existing = await this.findFileInFolder(fileName, parentId);
    const minDedupBytes = fileName.endsWith('.mp4') ? 2 * 1024 * 1024 : 1;
    const existingSize = existing ? parseInt(existing.size || '0', 10) : 0;
    if (existing && existingSize >= minDedupBytes && Math.abs(existingSize - totalBytes) < 1024 && totalBytes >= minDedupBytes) {
      return { id: existing.id, name: existing.name, size: totalBytes, deduplicated: true, webViewLink: existing.webViewLink };
    }

    const initUrl = existing
      ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=resumable&fields=id,name,size,webViewLink`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,webViewLink';
    const initMethod = existing ? 'PATCH' : 'POST';

    const metadata = existing ? { name: fileName } : { name: fileName, parents: [parentId] };

    const initRes = await fetch(initUrl, {
      method: initMethod,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': String(totalBytes)
      },
      body: JSON.stringify(metadata)
    });

    if (!initRes.ok) {
      throw new Error(`Drive upload init xatosi (${initRes.status}): ${await initRes.text()}`);
    }

    const sessionUri = initRes.headers.get('location');
    if (!sessionUri) {
      throw new Error('Drive resumable session URI olinmadi');
    }

    const fileBuffer = fs.readFileSync(localFilePath);
    const putRes = await new Promise((resolve, reject) => {
      const u = new URL(sessionUri);
      const req = https.request({
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: 'PUT',
        headers: {
          'Content-Type': mimeType,
          'Content-Length': totalBytes
        },
        timeout: 300000
      }, res => {
        let body = '';
        res.on('data', d => body += d);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(body));
            } catch (e) {
              resolve({ id: existing?.id || null, name: fileName, size: totalBytes });
            }
          } else {
            reject(new Error(`Drive PUT xatosi (${res.statusCode}): ${body.slice(0, 200)}`));
          }
        });
      });
      req.on('timeout', () => req.destroy(new Error('Drive upload timeout (300s)')));
      req.on('error', reject);
      req.write(fileBuffer);
      req.end();
    });

    this.knownRemoteFiles.set(fileName, {
      id: putRes.id,
      size: totalBytes,
      modifiedTime: new Date().toISOString()
    });
    // Parallel yuklash sababli shu papkada aynan bir xil nomli 2 ta fayl hosil bo'lib qolsa, ortiqchasini darhol tozalaymiz
    if (parentId && putRes.id) {
      try {
        const escaped = String(fileName).replace(/'/g, "\\'");
        const dupQ = encodeURIComponent(`name = '${escaped}' and '${parentId}' in parents and trashed = false`);
        const dupList = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${dupQ}&orderBy=modifiedTime%20desc&fields=files(id,size)&pageSize=10`);
        for (const df of (dupList.files || [])) {
          if (df.id && df.id !== putRes.id) {
            await this.deleteDriveFileById(df.id);
          }
        }
      } catch (e) {}
    }
    return { id: putRes.id, name: putRes.name || fileName, size: totalBytes, webViewLink: putRes.webViewLink };
  }

  async uploadBufferAsJson(docName, parentId, obj) {
    const tmpPath = path.join(this.workerDir, `tmp_${docName}_${process.pid}.json`);
    try {
      fs.writeFileSync(tmpPath, JSON.stringify(obj, null, 2), 'utf8');
      return await this.uploadFileToFolder(tmpPath, docName, parentId, 'application/json');
    } finally {
      try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (e) {}
    }
  }

  // Worker tayyor darsni (video + och muqova + metadata) to'g'ridan-to'g'ri Drivega joylashi
  async publishLessonDirectlyToDrive({ lessonId, course, round, renderedFile, thumbnailFile, lightThumbFile, videoPath, thumbPath, lightThumbPath, metaPayload, catalogList = [] }) {
    const folders = await this.ensureCourseSubFolders(course, catalogList);

    const videoUpload = await this.uploadFileToFolder(videoPath, renderedFile, folders.videosFolderId, 'video/mp4');

    const chosenLightName = lightThumbFile || `thumb_light_${course}_${String(round).padStart(3, '0')}.png`;
    let thumbUpload = null;
    if (lightThumbPath && fs.existsSync(lightThumbPath)) {
      thumbUpload = await this.uploadFileToFolder(lightThumbPath, chosenLightName, folders.thumbsFolderId, 'image/png');
    } else if (thumbPath && fs.existsSync(thumbPath)) {
      thumbUpload = await this.uploadFileToFolder(thumbPath, thumbnailFile || chosenLightName, folders.thumbsFolderId, 'image/png');
    }

    const fullMeta = {
      ...metaPayload,
      lessonId,
      course,
      round,
      renderedFile,
      thumbnailFile: chosenLightName,
      courseFolderName: folders.courseFolderName,
      driveVideoId: videoUpload.id,
      driveThumbId: thumbUpload ? thumbUpload.id : null,
      backedUpToGDrive: true,
      uploadedDirectlyByWorker: true,
      syncedAt: new Date().toISOString()
    };

    const metaUpload = await this.uploadBufferAsJson(`video_metadata_${lessonId}.json`, folders.metaFolderId, fullMeta);

    // Firebase RTDB ga sinxron natija yozish va bandlik qulfini bo'shatish
    await this.recordCompletedInFirebase(lessonId, {
      lessonId,
      course,
      round,
      renderedFile,
      thumbnailFile: chosenLightName,
      courseFolderName: folders.courseFolderName,
      driveVideoId: videoUpload.id,
      driveThumbId: thumbUpload ? thumbUpload.id : null,
      driveMetaId: metaUpload.id,
      sizeBytes: videoUpload.size,
      completedAt: new Date().toISOString(),
      renderedByNode: metaPayload.renderedByNode || null
    });

    await this.releaseClaimInFirebase(lessonId);

    return {
      accepted: true,
      directDrive: true,
      courseFolderName: folders.courseFolderName,
      driveVideoId: videoUpload.id,
      driveThumbId: thumbUpload ? thumbUpload.id : null,
      driveMetaId: metaUpload.id
    };
  }

  // Kursga bog'langan faol Drive Videos/ papkasini tejamkor tekshirish (12,392 faylni global skaner qilmaydi, Karantin_Videos ni chetlab o'tadi!)
  async refreshCourseVideoIndex(courseId, catalogList = [], force = false) {
    const cleanCourse = String(courseId || '').toLowerCase().trim();
    if (!cleanCourse) return { ok: false, files: new Map() };
    const cached = this.courseVideoCache.get(cleanCourse);
    const now = Date.now();
    if (!force && cached && cached.ok && (now - cached.fetchedAt < 180000)) {
      return cached;
    }
    if (!this.hasDriveCredentials()) {
      return { ok: false, files: new Map() };
    }
    try {
      const videosFolderId = await this.findCourseSubFolderReadOnly(cleanCourse, 'Videos', catalogList);
      const freshMap = new Map();
      if (videosFolderId) {
        let pageToken = null;
        const q = encodeURIComponent(`'${videosFolderId}' in parents and trashed = false`);
        do {
          const pp = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
          const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(id,name,size,modifiedTime,parents)&pageSize=250${pp}`);
          for (const f of (list.files || [])) {
            if (!f || !f.name || !f.name.endsWith('.mp4')) continue;
            if (isStalePreQuarantinePolyglotVideo(f.name, f.modifiedTime)) continue;
            if (isLegacyPreStudioProPolyglotVideo(f.name, f.modifiedTime)) continue;
            if (isLegacyPreStudioProRussianVideo(f.name, f.modifiedTime)) continue;
            const sz = parseInt(f.size || '0', 10);
            if (sz > 0 && sz < 2 * 1024 * 1024) continue;
            const prev = freshMap.get(f.name);
            const prevTs = prev ? Date.parse(prev.modifiedTime || '') || 0 : 0;
            const curTs = Date.parse(f.modifiedTime || '') || 0;
            if (!prev || curTs > prevTs || (curTs === prevTs && sz > prev.size)) {
              const info = { id: f.id, size: sz, modifiedTime: f.modifiedTime };
              freshMap.set(f.name, info);
              this.knownRemoteFiles.set(f.name, info);
            }
          }
          pageToken = list.nextPageToken;
        } while (pageToken);
      }
      const entry = { ok: true, fetchedAt: Date.now(), files: freshMap };
      this.courseVideoCache.set(cleanCourse, entry);
      this.lastDriveScanOk = true;
      this.lastDriveScanAt = Date.now();
      return entry;
    } catch (e) {
      this.lastDriveScanOk = false;
      this.logFn(`⚠️ [Drive Kurs Skaneri Xatosi] (${cleanCourse}): ${e.message} — kvotani saqlash uchun render vaqtincha to'xtatildi.`);
      return { ok: false, error: e.message, files: (cached && cached.files) || new Map() };
    }
  }

  // Orqaga muvofiqlik uchun saqlangan yordamchi — global 12k skaner o'rniga berilgan kurslar kesimida ishlaydi va xatolikni yashirmaydi
  async refreshDriveVideoIndex(force = false, targetCourseIds = null, catalogList = []) {
    const now = Date.now();
    if (!force && this.lastDriveScanOk && (now - this.lastDriveScanAt < 180000) && this.knownRemoteFiles.size > 0) {
      return this.knownRemoteFiles;
    }
    if (!this.hasDriveCredentials()) {
      this.lastDriveScanOk = false;
      return this.knownRemoteFiles;
    }
    const courseList = Array.isArray(targetCourseIds) && targetCourseIds.length > 0
      ? targetCourseIds
      : (catalogList.length > 0 ? catalogList.slice(0, 12).map(l => l.id) : Object.keys(PRIORITY_COURSE_FOLDERS));
    let anyOk = false;
    let allOk = true;
    for (const cid of courseList) {
      const res = await this.refreshCourseVideoIndex(cid, catalogList, force);
      if (res.ok) anyOk = true;
      else allOk = false;
    }
    this.lastDriveScanOk = anyOk && allOk;
    if (this.lastDriveScanOk) this.lastDriveScanAt = Date.now();
    return this.knownRemoteFiles;
  }

  async ensureClusterSyncFolders() {
    const rootId = await this.ensureArchiveFolder();
    if (!this.syncFolderId) {
      this.syncFolderId = await this.ensureSubFolder(CLUSTER_SYNC_FOLDER_NAME, rootId);
    }
    const claimsFolderId = await this.ensureSubFolder('Claims', this.syncFolderId);
    const nodesFolderId = await this.ensureSubFolder('Nodes', this.syncFolderId);
    const completedFolderId = await this.ensureSubFolder('Completed', this.syncFolderId);
    const tunnelsFolderId = await this.ensureSubFolder('Tunnels', this.syncFolderId);
    const logsFolderId = await this.ensureSubFolder('Logs', this.syncFolderId);
    const errorLogsFolderId = await this.ensureSubFolder('ErrorLogs', this.syncFolderId);
    const packagesFolderId = await this.ensureSubFolder('Packages', this.syncFolderId);
    return {
      syncFolderId: this.syncFolderId,
      claimsFolderId,
      nodesFolderId,
      completedFolderId,
      tunnelsFolderId,
      logsFolderId,
      errorLogsFolderId,
      packagesFolderId
    };
  }

  async publishNodeTunnelToDrive(nodeId, entry) {
    if (!this.hasDriveCredentials() || !nodeId || !entry) return false;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      const payload = {
        ...entry,
        nodeId,
        updatedAt: new Date().toISOString(),
        timestamp: Date.now()
      };
      await this.upsertDriveJson(`${nodeId}.json`, dirs.tunnelsFolderId, payload, {
        role: String(entry.role || 'worker'),
        nodeId: String(nodeId),
        name: String(entry.name || nodeId).slice(0, 60),
        cloudUrl: String(entry.cloudUrl || ''),
        localUrl: String(entry.localUrl || ''),
        status: String(entry.status || 'IDLE'),
        osKey: String(entry.osKey || ''),
        version: String(entry.version || ''),
        timestamp: String(payload.timestamp)
      });

      // Barcha tunellar reestrini (network_tunnels.json) yangilash (master yozuvini yo'qotmasdan!)
      const [currentReg, masterDoc] = await Promise.all([
        this.readDriveJson('network_tunnels.json', dirs.syncFolderId),
        this.readDriveJson('master.json', dirs.syncFolderId)
      ]);
      const tunnelsMap = (currentReg && currentReg.tunnels && typeof currentReg.tunnels === 'object') ? { ...currentReg.tunnels } : {};
      tunnelsMap[nodeId] = payload;
      const preservedMaster = (masterDoc && (masterDoc.masterCloudUrl || masterDoc.masterLocalUrl))
        ? {
            role: 'master',
            nodeId: 'master_pc',
            localUrl: masterDoc.masterLocalUrl || null,
            cloudUrl: masterDoc.masterCloudUrl || null,
            updatedAt: masterDoc.updatedAt || payload.updatedAt,
            timestamp: masterDoc.timestamp || 0
          }
        : ((currentReg && currentReg.master) || tunnelsMap.master_pc || null);

      await this.upsertDriveJson('network_tunnels.json', dirs.syncFolderId, {
        updatedAt: payload.updatedAt,
        master: preservedMaster,
        tunnels: tunnelsMap
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async readAllTunnelsFromDrive() {
    if (!this.hasDriveCredentials()) return { master: null, tunnels: {} };
    try {
      const dirs = await this.ensureClusterSyncFolders();
      const [regDoc, listRes, masterDoc] = await Promise.all([
        this.readDriveJson('network_tunnels.json', dirs.syncFolderId),
        this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(`'${dirs.tunnelsFolderId}' in parents and trashed = false`)}&fields=files(id,name,appProperties,modifiedTime)&pageSize=100`).catch(() => ({ files: [] })),
        this.readDriveJson('master.json', dirs.syncFolderId)
      ]);
      const tunnels = (regDoc && regDoc.tunnels && typeof regDoc.tunnels === 'object') ? { ...regDoc.tunnels } : {};
      for (const f of (listRes.files || [])) {
        const nid = f.name.replace(/\.json$/i, '');
        const ap = f.appProperties || {};
        const apTs = parseInt(ap.timestamp || '0', 10);
        const hasApUrls = Boolean(ap.cloudUrl || ap.localUrl);
        if (!tunnels[nid] || (hasApUrls && apTs >= (tunnels[nid].timestamp || 0))) {
          tunnels[nid] = {
            ...(tunnels[nid] || {}),
            nodeId: nid,
            name: ap.name || tunnels[nid]?.name || nid,
            role: ap.role || tunnels[nid]?.role || (nid === 'master_pc' ? 'master' : 'worker'),
            cloudUrl: ap.cloudUrl || tunnels[nid]?.cloudUrl || null,
            localUrl: ap.localUrl || tunnels[nid]?.localUrl || null,
            status: ap.status || tunnels[nid]?.status || 'IDLE',
            osKey: ap.osKey || tunnels[nid]?.osKey || null,
            version: ap.version || tunnels[nid]?.version || null,
            timestamp: apTs || tunnels[nid]?.timestamp || Date.parse(f.modifiedTime || '') || 0
          };
        }
      }
      const masterCandidates = [
        masterDoc && (masterDoc.masterCloudUrl || masterDoc.masterLocalUrl) ? {
          role: 'master',
          nodeId: 'master_pc',
          localUrl: masterDoc.masterLocalUrl || null,
          cloudUrl: masterDoc.masterCloudUrl || null,
          timestamp: masterDoc.timestamp || 0
        } : null,
        regDoc && regDoc.master && (regDoc.master.cloudUrl || regDoc.master.localUrl) ? regDoc.master : null,
        tunnels.master_pc && (tunnels.master_pc.cloudUrl || tunnels.master_pc.localUrl) ? tunnels.master_pc : null
      ].filter(Boolean).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

      const masterEntry = masterCandidates[0] || null;
      return { master: masterEntry, tunnels };
    } catch (e) {
      return { master: null, tunnels: {} };
    }
  }

  async readDriveJson(fileName, parentId) {
    if (!this.hasDriveCredentials() || !parentId) return null;
    try {
      const existing = await this.findFileInFolder(fileName, parentId);
      if (!existing) return null;
      const token = await this.getValidAccessToken();
      const res = await fetch(`https://www.googleapis.com/drive/v3/files/${existing.id}?alt=media`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async upsertDriveJson(fileName, parentId, payload, appProperties = null) {
    if (!this.hasDriveCredentials() || !parentId) return null;
    try {
      const existing = await this.findFileInFolder(fileName, parentId);
      const token = await this.getValidAccessToken();
      const boundary = `cluster_json_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const metaObj = existing ? {} : { name: fileName, parents: [parentId] };
      if (appProperties) metaObj.appProperties = appProperties;
      const metadataPart = JSON.stringify(metaObj);
      const dataPart = JSON.stringify(payload);
      const body = [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadataPart}\r\n`,
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${dataPart}\r\n`,
        `--${boundary}--`
      ].join('');

      const endpoint = existing
        ? `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=multipart&fields=id,name`
        : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name';
      const method = existing ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async createDriveJsonUnique(fileName, parentId, payload, appProperties = null) {
    if (!this.hasDriveCredentials() || !parentId) return null;
    try {
      const token = await this.getValidAccessToken();
      const boundary = `cluster_lock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const metaObj = { name: fileName, parents: [parentId] };
      if (appProperties) metaObj.appProperties = appProperties;
      const body = [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metaObj)}\r\n`,
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(payload)}\r\n`,
        `--${boundary}--`
      ].join('');
      const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,appProperties', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': `multipart/related; boundary=${boundary}`
        },
        body
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async deleteDriveFileById(fileId) {
    if (!fileId || !this.hasDriveCredentials()) return;
    try {
      const token = await this.getValidAccessToken();
      await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch (e) {}
  }

  async firebaseRequest(subPath, method = 'GET', body = null) {
    if (!this.firebaseDbUrl) return null;
    if (this._fbDisabledUntil && Date.now() < this._fbDisabledUntil) return null;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const res = await fetch(`${this.firebaseDbUrl}${subPath}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal
      });
      if (res.status === 404 || res.status === 401) {
        this._fbDisabledUntil = Date.now() + 5 * 60 * 1000;
        return null;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async listFolderFilesPaginated(folderId, fields = 'id,name,appProperties,modifiedTime', pageSize = 500) {
    const all = [];
    let pageToken = null;
    do {
      const pp = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
      const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
      const res = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=nextPageToken,files(${fields})&pageSize=${pageSize}${pp}`);
      all.push(...(res.files || []));
      pageToken = res.nextPageToken;
    } while (pageToken);
    return all;
  }

  async getAutonomousClusterSnapshot(skipVideoScan = true) {
    const [fbClaims, fbCompleted, fbAssignments, fbScheduleCfg, fbMaster] = await Promise.all([
      this.firebaseRequest('/cluster/claims.json'),
      this.firebaseRequest('/cluster/completed.json'),
      this.firebaseRequest('/cluster/assignments.json'),
      this.firebaseRequest('/cluster/schedule_config.json'),
      this.firebaseRequest('/cluster/master.json')
    ]);
    if (!skipVideoScan) {
      await this.refreshDriveVideoIndex(false);
    }

    let driveClaims = {};
    let driveCompleted = {};
    let driveAssignments = {};
    let driveScheduleCfg = null;
    let driveMaster = null;
    let driveTunnels = { master: null, tunnels: {} };
    let driveSyncOk = false;

    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        const now = Date.now();
        const [claimsFiles, compFiles, assignDoc, schedDoc, masterDoc, tunnelData] = await Promise.all([
          this.listFolderFilesPaginated(dirs.claimsFolderId, 'id,name,appProperties', 500),
          this.listFolderFilesPaginated(dirs.completedFolderId, 'id,name,appProperties,modifiedTime', 500),
          this.readDriveJson('assignments.json', dirs.syncFolderId),
          this.readDriveJson('schedule_config.json', dirs.syncFolderId),
          this.readDriveJson('master.json', dirs.syncFolderId),
          this.readAllTunnelsFromDrive()
        ]);
        driveSyncOk = true;
        if (tunnelData) driveTunnels = tunnelData;
        for (const cf of claimsFiles) {
          const ap = cf.appProperties || {};
          const lid = cf.name.replace(/^claim_/i, '').replace(/\.json$/i, '');
          const exp = parseInt(ap.expiresAt || '0', 10);
          if (exp > now) {
            driveClaims[lid] = { nodeId: ap.nodeId || '', expiresAt: exp };
          }
        }
        for (const cmp of compFiles) {
          const ap = cmp.appProperties || {};
          const lid = cmp.name.replace(/\.json$/i, '');
          const rf = ap.renderedFile || undefined;
          if (rf && isStalePreQuarantinePolyglotVideo(rf, cmp.modifiedTime)) continue;
          if (rf && isLegacyPreStudioProPolyglotVideo(rf, cmp.modifiedTime)) continue;
          if (rf && isLegacyPreStudioProRussianVideo(rf, cmp.modifiedTime)) continue;
          driveCompleted[lid] = {
            lessonId: lid,
            renderedFile: rf,
            course: ap.course || undefined
          };
        }
        if (assignDoc && typeof assignDoc === 'object') driveAssignments = assignDoc;
        if (schedDoc && typeof schedDoc === 'object') driveScheduleCfg = schedDoc;
        if (masterDoc && typeof masterDoc === 'object') driveMaster = masterDoc;
      } catch (e) {
        driveSyncOk = false;
      }
    }

    return {
      driveSyncOk,
      claims: { ...driveClaims, ...(fbClaims || {}) },
      completed: { ...driveCompleted, ...(fbCompleted || {}) },
      assignments: { ...driveAssignments, ...(fbAssignments || {}) },
      scheduleConfig: fbScheduleCfg || driveScheduleCfg || null,
      masterData: fbMaster || driveMaster || (driveTunnels.master ? {
        masterLocalUrl: driveTunnels.master.localUrl,
        masterCloudUrl: driveTunnels.master.cloudUrl
      } : null),
      tunnels: driveTunnels.tunnels || {},
      driveVideoFiles: this.knownRemoteFiles
    };
  }

  async tryClaimLessonInFirebase(lessonId, nodeId, nodeName, course, round, ttlMs = 20 * 60 * 1000) {
    const now = Date.now();
    const claimPayload = {
      nodeId,
      nodeName,
      lessonId,
      course,
      round,
      claimedAt: now,
      expiresAt: now + ttlMs
    };

    // 1. Firebase RTDB sinovi
    let fbWinner = null;
    try {
      const existing = await this.firebaseRequest(`/cluster/claims/${lessonId}.json`);
      if (existing && existing.expiresAt > now && existing.nodeId !== nodeId) {
        return false;
      }
      const putRes = await this.firebaseRequest(`/cluster/claims/${lessonId}.json`, 'PUT', claimPayload);
      if (putRes) {
        await new Promise(r => setTimeout(r, 300));
        const verify = await this.firebaseRequest(`/cluster/claims/${lessonId}.json`);
        fbWinner = !!(verify && verify.nodeId === nodeId);
        if (!fbWinner) return false;
      }
    } catch (e) {}

    // 2. Google Drive _Cluster_Sync/Claims orqali linearizable atomik qulf (Firebase 404/ishlamasa ham 100% ishlaydi)
    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        const lockName = `claim_${lessonId}.json`;
        const q = encodeURIComponent(`name = '${lockName}' and '${dirs.claimsFolderId}' in parents and trashed = false`);
        const curList = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime%20asc&fields=files(id,createdTime,appProperties)`);
        const activeLocks = [];
        for (const f of (curList.files || [])) {
          const exp = parseInt((f.appProperties && f.appProperties.expiresAt) || '0', 10);
          if (exp > now) {
            activeLocks.push(f);
          } else {
            await this.deleteDriveFileById(f.id);
          }
        }

        const foreignLock = activeLocks.find(f => (f.appProperties && f.appProperties.nodeId) !== nodeId);
        if (foreignLock) return false;

        if (activeLocks.length === 0) {
          const created = await this.createDriveJsonUnique(lockName, dirs.claimsFolderId, claimPayload, {
            nodeId: String(nodeId),
            expiresAt: String(now + ttlMs),
            course: String(course || '')
          });
          await new Promise(r => setTimeout(r, 350));
          const verifyList = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime%20asc&fields=files(id,createdTime,appProperties)`);
          const validWinner = (verifyList.files || []).find(f => parseInt((f.appProperties && f.appProperties.expiresAt) || '0', 10) > Date.now());
          if (!validWinner || (validWinner.appProperties && validWinner.appProperties.nodeId) !== nodeId) {
            if (created && created.id) await this.deleteDriveFileById(created.id);
            return false;
          }
          // Dublikat yozuvlar bo'lsa o'zimizdan ortiqchasini tozalash
          for (const extra of (verifyList.files || [])) {
            if (extra.id !== validWinner.id && extra.appProperties && extra.appProperties.nodeId === nodeId) {
              await this.deleteDriveFileById(extra.id);
            }
          }
        }
        return true;
      } catch (e) {}
    }

    return !!fbWinner;
  }

  async renewClaimInFirebase(lessonId, nodeId, ttlMs = 20 * 60 * 1000) {
    if (!lessonId || !nodeId) return;
    const newExp = Date.now() + ttlMs;
    await this.firebaseRequest(`/cluster/claims/${lessonId}.json`, 'PATCH', {
      expiresAt: newExp,
      heartbeatAt: Date.now()
    });
    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        const lockName = `claim_${lessonId}.json`;
        const existing = await this.findFileInFolder(lockName, dirs.claimsFolderId);
        if (existing) {
          const token = await this.getValidAccessToken();
          await fetch(`https://www.googleapis.com/drive/v3/files/${existing.id}`, {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({ appProperties: { nodeId: String(nodeId), expiresAt: String(newExp) } })
          });
        }
      } catch (e) {}
    }
  }

  async releaseClaimInFirebase(lessonId) {
    if (!lessonId) return;
    await this.firebaseRequest(`/cluster/claims/${lessonId}.json`, 'DELETE');
    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        const lockName = `claim_${lessonId}.json`;
        const q = encodeURIComponent(`name = '${lockName}' and '${dirs.claimsFolderId}' in parents and trashed = false`);
        const list = await this.driveJsonRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)`);
        for (const f of (list.files || [])) {
          await this.deleteDriveFileById(f.id);
        }
      } catch (e) {}
    }
  }

  async recordCompletedInFirebase(lessonId, payload) {
    if (!lessonId) return;
    await this.firebaseRequest(`/cluster/completed/${lessonId}.json`, 'PUT', payload);
    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        await this.upsertDriveJson(`${lessonId}.json`, dirs.completedFolderId, payload, {
          course: String(payload.course || ''),
          renderedFile: String(payload.renderedFile || '')
        });
      } catch (e) {}
    }
  }

  async publishNodeHeartbeatToFirebase(nodeId, payload) {
    if (!nodeId) return;
    await this.firebaseRequest(`/cluster/nodes/${nodeId}.json`, 'PUT', payload);
    if (this.hasDriveCredentials()) {
      try {
        const dirs = await this.ensureClusterSyncFolders();
        await this.upsertDriveJson(`${nodeId}.json`, dirs.nodesFolderId, payload, {
          status: String(payload.status || 'IDLE'),
          timestamp: String(payload.timestamp || Date.now())
        });
      } catch (e) {}
    }
  }

  async publishNodeLogsToDrive(nodeId, nodeName, logsArray, meta = {}) {
    if (!this.hasDriveCredentials() || !nodeId) return false;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.logsFolderId) return false;
      const trimmed = Array.isArray(logsArray) ? logsArray.slice(0, 120) : [];
      const payload = {
        nodeId,
        nodeName: nodeName || nodeId,
        status: meta.status || 'IDLE',
        version: meta.version || null,
        lastError: meta.lastError || null,
        localUrl: meta.localUrl || null,
        cloudUrl: meta.cloudUrl || null,
        updatedAt: new Date().toISOString(),
        timestamp: Date.now(),
        count: trimmed.length,
        logs: trimmed
      };
      const res = await this.upsertDriveJson(`${nodeId}.json`, dirs.logsFolderId, payload, {
        nodeName: String(nodeName || nodeId).slice(0, 80),
        status: String(meta.status || 'IDLE'),
        timestamp: String(payload.timestamp)
      });
      return !!res;
    } catch (e) {
      return false;
    }
  }
  async readWorkerReleaseFromDrive() {
    if (!this.hasDriveCredentials()) return null;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.syncFolderId) return null;
      return await this.readDriveJson('worker_release.json', dirs.syncFolderId);
    } catch (e) {
      return null;
    }
  }

  async syncApiCredentialsWithDrive(forcePushLocal = false, updatedBy = null) {
    if (!this.hasDriveCredentials() || this._isPushingDriveToken) return null;
    const actor = updatedBy || this.nodeName || 'cluster_worker';
    this._isPushingDriveToken = true;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.syncFolderId) return null;
      const remote = await this.readDriveJson('api_credentials.json', dirs.syncFolderId);
      const nextDoc = (remote && typeof remote === 'object') ? { ...remote } : {};
      let changed = false;
      let updatedGDrive = false;
      let updatedYouTube = false;
      let updatedGemini = false;

      // 1. Google Drive API tokenlarini ikki tomonlama sinxronlash (eng yangi timestamp ustunlik qiladi)
      let localGdTs = Number(this.credsUpdatedAtMs || (this.tokens && this.tokens.updatedAtMs) || 0);
      if (!localGdTs && fs.existsSync(this.credsFile)) {
        try { localGdTs = Math.round(fs.statSync(this.credsFile).mtimeMs); } catch (e) {}
      }
      const remGd = remote && remote.gdrive;
      const remGdTs = Number((remGd && remGd.updatedAtMs) || 0);

      if (!forcePushLocal && remGd && remGd.tokens && remGdTs > localGdTs + 2000) {
        const mergedGdTok = {
          ...this._mergeTokensSafe(this.tokens, remGd.tokens),
          updatedAtMs: remGdTs,
          updatedBy: remGd.updatedBy || 'drive_vault'
        };
        this.saveCredentials({
          clientId: remGd.clientId || this.clientId,
          clientSecret: remGd.clientSecret || this.clientSecret,
          tokens: mergedGdTok,
          updatedAtMs: remGdTs,
          updatedBy: remGd.updatedBy || 'drive_vault'
        });
        updatedGDrive = true;
      } else if (this.tokens && ((forcePushLocal && localGdTs >= remGdTs) || localGdTs > remGdTs + 2000)) {
        const pushTs = Math.max(localGdTs || Date.now(), Date.now());
        const mergedPushTok = {
          ...this._mergeTokensSafe(remGd && remGd.tokens, this.tokens),
          updatedAtMs: pushTs,
          updatedBy: actor
        };
        nextDoc.gdrive = {
          clientId: this.clientId || (remGd && remGd.clientId) || null,
          clientSecret: this.clientSecret || (remGd && remGd.clientSecret) || null,
          tokens: mergedPushTok,
          updatedAtMs: pushTs,
          updatedAt: new Date(pushTs).toISOString(),
          updatedBy: actor
        };
        changed = true;
      }

      // 2. YouTube API tokenlarini ikki tomonlama sinxronlash (Master va standalone workerlar uchun)
      const ytCachePath = path.join(this.workerDir, '.youtube_worker_creds.json');
      const parentYtTokPath = path.join(this.workerDir, '..', 'youtube_tokens.json');
      const parentClientSecPath = path.join(this.workerDir, '..', 'client_secrets.json');
      const remYt = remote && remote.youtube;
      const remYtTs = Number((remYt && remYt.updatedAtMs) || 0);

      let localYtBundle = null;
      let localYtTs = 0;
      if (fs.existsSync(parentYtTokPath)) {
        try {
          const pTok = JSON.parse(fs.readFileSync(parentYtTokPath, 'utf8'));
          const pTs = Number(pTok.updatedAtMs || 0) || Math.round(fs.statSync(parentYtTokPath).mtimeMs);
          if (pTs > localYtTs) {
            localYtTs = pTs;
            let secrets = null;
            let clientId = null;
            let clientSecret = null;
            if (fs.existsSync(parentClientSecPath)) {
              try {
                secrets = JSON.parse(fs.readFileSync(parentClientSecPath, 'utf8'));
                const conf = secrets.installed || secrets.web;
                if (conf) { clientId = conf.client_id; clientSecret = conf.client_secret; }
              } catch (e) {}
            }
            localYtBundle = { tokens: pTok, secrets, clientId, clientSecret, updatedAtMs: pTs, updatedBy: pTok.updatedBy || actor };
          }
        } catch (e) {}
      }
      if (fs.existsSync(ytCachePath)) {
        try {
          const cTok = JSON.parse(fs.readFileSync(ytCachePath, 'utf8'));
          const cTs = Number(cTok.updatedAtMs || (cTok.tokens && cTok.tokens.updatedAtMs) || 0);
          if (cTok && cTok.tokens && cTs > localYtTs) {
            localYtTs = cTs;
            localYtBundle = { ...cTok, updatedAtMs: cTs };
          }
        } catch (e) {}
      }

      if (remYt && remYt.tokens && remYtTs > localYtTs + 2000) {
        const mergedYtTokens = {
          ...this._mergeTokensSafe(localYtBundle && localYtBundle.tokens, remYt.tokens),
          updatedAtMs: remYtTs,
          updatedBy: remYt.updatedBy || 'drive_vault'
        };
        const cachePayload = { ...remYt, tokens: mergedYtTokens, updatedAtMs: remYtTs };
        try { fs.writeFileSync(ytCachePath, JSON.stringify(cachePayload, null, 2), 'utf8'); } catch (e) {}
        if (fs.existsSync(parentYtTokPath)) {
          try { fs.writeFileSync(parentYtTokPath, JSON.stringify(mergedYtTokens, null, 2), 'utf8'); } catch (e) {}
        }
        updatedYouTube = true;
      } else if (localYtBundle && localYtBundle.tokens && ((forcePushLocal && localYtTs > 0 && localYtTs >= remYtTs) || localYtTs > remYtTs + 2000)) {
        const ytPushTs = Math.max(localYtTs, Date.now());
        nextDoc.youtube = {
          ...(remYt || {}),
          ...localYtBundle,
          tokens: {
            ...this._mergeTokensSafe(remYt && remYt.tokens, localYtBundle.tokens),
            updatedAtMs: ytPushTs,
            updatedBy: localYtBundle.updatedBy || actor
          },
          updatedAtMs: ytPushTs,
          updatedAt: new Date(ytPushTs).toISOString(),
          updatedBy: localYtBundle.updatedBy || actor
        };
        changed = true;
      }

      // 3. Google Gemini API kalitini ikki tomonlama sinxronlash (Studio Pro v3 AI ssenariy va rasmlar uchun)
      const gemCachePath = path.join(this.workerDir, '.gemini_worker_key.json');
      const parentGemPath = path.join(this.workerDir, '..', 'polyglot', 'gemini_config.json');
      const remGem = remote && remote.gemini;
      const remGemTs = Number((remGem && remGem.updatedAtMs) || 0);

      let localGem = null;
      let localGemTs = 0;
      for (const gp of [parentGemPath, gemCachePath]) {
        try {
          if (fs.existsSync(gp)) {
            const g = JSON.parse(fs.readFileSync(gp, 'utf8'));
            const gTs = Number(g.updatedAtMs || 0) || Math.round(fs.statSync(gp).mtimeMs);
            if (g && g.apiKey && gTs > localGemTs) {
              localGemTs = gTs;
              localGem = { apiKey: String(g.apiKey).trim(), updatedAtMs: gTs, updatedBy: g.updatedBy || actor };
            }
          }
        } catch (e) {}
      }

      if (remGem && remGem.apiKey && remGemTs > localGemTs + 2000) {
        const gPayload = {
          apiKey: String(remGem.apiKey).trim(),
          updatedAtMs: remGemTs,
          updatedAt: new Date(remGemTs).toISOString(),
          updatedBy: remGem.updatedBy || 'drive_vault'
        };
        try { fs.writeFileSync(gemCachePath, JSON.stringify(gPayload, null, 2), 'utf8'); } catch (e) {}
        if (fs.existsSync(parentGemPath)) {
          try { fs.writeFileSync(parentGemPath, JSON.stringify(gPayload, null, 2), 'utf8'); } catch (e) {}
        }
        updatedGemini = true;
      } else if (localGem && localGem.apiKey && localGemTs > remGemTs + 2000) {
        nextDoc.gemini = {
          ...localGem,
          updatedAt: new Date(localGem.updatedAtMs).toISOString()
        };
        changed = true;
      }

      if (changed) {
        nextDoc.updatedAt = new Date().toISOString();
        nextDoc.updatedBy = actor;
        await this.upsertDriveJson('api_credentials.json', dirs.syncFolderId, nextDoc, {
          type: 'api_credentials',
          updatedBy: actor
        });
      }

      return { ...nextDoc, updatedGDrive, updatedYouTube, updatedGemini, pushedToDrive: changed };
    } catch (e) {
      return null;
    } finally {
      this._isPushingDriveToken = false;
    }
  }

  async appendNodeErrorToDrive(nodeId, nodeName, errorObj = {}) {
    if (!this.hasDriveCredentials() || !nodeId) return false;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.errorLogsFolderId) return false;
      const docName = `${nodeId}_errors.json`;
      const existing = await this.readDriveJson(docName, dirs.errorLogsFolderId);
      const prevList = (existing && Array.isArray(existing.errors)) ? existing.errors : [];
      const now = Date.now();
      const entry = {
        id: `err_${now}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: new Date(now).toISOString(),
        timestampMs: now,
        nodeId,
        nodeName: nodeName || nodeId,
        category: errorObj.category || 'runtime',
        stage: errorObj.stage || 'error',
        lessonId: errorObj.lessonId || null,
        osKey: errorObj.osKey || null,
        version: errorObj.version || null,
        message: String(errorObj.message || 'Noma\'lum xatolik').slice(0, 600),
        stack: errorObj.stack ? String(errorObj.stack).slice(0, 1400) : null
      };
      const nextList = [entry, ...prevList].slice(0, 120);
      const payload = {
        nodeId,
        nodeName: nodeName || nodeId,
        osKey: errorObj.osKey || existing?.osKey || null,
        version: errorObj.version || existing?.version || null,
        updatedAt: entry.timestamp,
        timestamp: now,
        totalErrors: (existing?.totalErrors || prevList.length) + 1,
        lastError: entry.message,
        errors: nextList
      };
      await this.upsertDriveJson(docName, dirs.errorLogsFolderId, payload, {
        nodeId: String(nodeId),
        nodeName: String(nodeName || nodeId).slice(0, 60),
        lastError: String(entry.message).slice(0, 90),
        errorCount: String(payload.totalErrors),
        timestamp: String(now)
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  async appendClusterEventToDrive(eventObj) {
    if (!this.hasDriveCredentials() || !eventObj) return null;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.syncFolderId) return null;
      const existing = await this.readDriveJson('cluster_events.json', dirs.syncFolderId);
      const prevEvents = (existing && Array.isArray(existing.events)) ? existing.events : [];
      const now = Date.now();
      const stamped = {
        id: eventObj.id || `evt_${now}_${Math.random().toString(36).slice(2, 6)}`,
        createdAt: new Date(now).toISOString(),
        timestampMs: now,
        ...eventObj
      };
      // Deduplicate identical auto-assign event within last 5 minutes
      const isDup = prevEvents.some(ev =>
        ev.nodeId === stamped.nodeId &&
        ev.type === stamped.type &&
        ev.newCourse === stamped.newCourse &&
        Math.abs((ev.timestampMs || 0) - now) < 5 * 60 * 1000
      );
      if (isDup) return stamped;

      const nextEvents = [stamped, ...prevEvents].slice(0, 100);
      await this.upsertDriveJson('cluster_events.json', dirs.syncFolderId, {
        updatedAt: stamped.createdAt,
        timestamp: now,
        events: nextEvents
      }, {
        type: 'cluster_events',
        latestEventId: String(stamped.id),
        timestamp: String(now)
      });
      return stamped;
    } catch (e) {
      return null;
    }
  }

  async autoClaimUnassignedCourseOnDrive({
    nodeId,
    nodeName,
    ownKeys = new Set(),
    completedCourses = [],
    completedCourseNames = [],
    newLang,
    normalizeCourseListFn
  }) {
    if (!this.hasDriveCredentials() || !nodeId || !newLang || !newLang.id) return null;
    try {
      const dirs = await this.ensureClusterSyncFolders();
      if (!dirs || !dirs.syncFolderId) return null;
      const currentAssign = (await this.readDriveJson('assignments.json', dirs.syncFolderId)) || {};
      const normFn = normalizeCourseListFn || ((v) => Array.isArray(v) ? v : (typeof v === 'string' ? v.split(',') : []));

      // Verify newLang.id wasn't just claimed by another node
      for (const [k, v] of Object.entries(currentAssign)) {
        if (ownKeys.has(String(k || '').toLowerCase())) continue;
        const list = normFn(v).map(x => String(x || '').toLowerCase().trim());
        if (list.includes(newLang.id)) {
          return { conflict: true };
        }
      }

      const nextAssign = { ...currentAssign };
      for (const k of Object.keys(nextAssign)) {
        if (ownKeys.has(String(k || '').toLowerCase())) {
          delete nextAssign[k];
        }
      }
      nextAssign[nodeId] = [newLang.id];
      if (nodeName) {
        nextAssign[String(nodeName).toLowerCase().trim()] = [newLang.id];
      }

      await this.upsertDriveJson('assignments.json', dirs.syncFolderId, nextAssign, {
        updatedBy: String(nodeId),
        timestamp: String(Date.now())
      });

      const compLabel = completedCourseNames.length > 0 ? completedCourseNames.join(', ') : completedCourses.join(', ');
      const evt = await this.appendClusterEventToDrive({
        type: 'auto_assigned_unassigned_course',
        nodeId,
        nodeName: nodeName || nodeId,
        completedCourses,
        completedCourseNames,
        newCourse: newLang.id,
        newCourseName: newLang.name,
        newCourseFlag: newLang.flag || '🌍',
        title: `🎉 ${nodeName || nodeId} barcha vazifalarini tugatdi!`,
        message: `${nodeName || nodeId} biriktirilgan darslarni (${compLabel || 'oldingi kurslar'}) yakunlab, telefon orqali belgilanmagan ${newLang.flag || '🌍'} ${newLang.name} darslarini avtomatik vazifa qilib oldi!`
      });

      return { success: true, assignments: nextAssign, event: evt };
    } catch (e) {
      return null;
    }
  }

  async publishLocalDriveCredsToVault(updatedBy = 'cluster_worker_oauth') {
    return await this.syncApiCredentialsWithDrive(true, updatedBy);
  }
}

if (require.main === module && process.argv.includes('--renew-drive-auth')) {
  (async () => {
    const http = require('http');
    const { exec } = require('child_process');
    const sync = new ClusterDriveSync();
    const clientId = sync.clientId || process.env.GDRIVE_CLIENT_ID || '';
    const clientSecret = sync.clientSecret || process.env.GDRIVE_CLIENT_SECRET || '';
    const redirectUri = 'http://localhost:3000/api/gdrive/oauth2callback';

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'https://www.googleapis.com/auth/drive',
      access_type: 'offline',
      prompt: 'consent'
    });
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;

    const server = http.createServer(async (req, res) => {
      try {
        const u = new URL(req.url, 'http://localhost:3000');
        if (u.pathname !== '/api/gdrive/oauth2callback') {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const code = u.searchParams.get('code');
        const err = u.searchParams.get('error');
        if (err || !code) {
          res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(`<h3>Google Drive avtorizatsiyasi rad etildi: ${err || 'kod yo\'q'}</h3>`);
          server.close();
          process.exit(1);
          return;
        }

        const body = new URLSearchParams({
          code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code'
        });
        const tokResp = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString()
        });
        const tokData = await tokResp.json();
        if (!tokResp.ok || !tokData.access_token) {
          throw new Error(tokData.error_description || tokData.error || 'Token olinmadi');
        }

        const stampedTokens = {
          access_token: tokData.access_token,
          refresh_token: tokData.refresh_token || (sync.tokens && sync.tokens.refresh_token) || undefined,
          token_type: tokData.token_type || 'Bearer',
          scope: tokData.scope || 'https://www.googleapis.com/auth/drive',
          expiry_date: Date.now() + ((tokData.expires_in || 3600) * 1000),
          updatedAtMs: Date.now(),
          updatedBy: 'cluster_worker_oauth'
        };
        sync.saveCredentials({ clientId, clientSecret, tokens: stampedTokens });
        await sync.syncApiCredentialsWithDrive(true, 'cluster_worker_oauth').catch(() => {});

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end('<html><body style="font-family:sans-serif;text-align:center;padding:40px;background:#0f172a;color:#f8fafc;"><h2>✅ Google Drive API kaliti yangilandi!</h2><p>Yangi token Drive sinxronizatsiya omboriga (_Cluster_Sync/api_credentials.json) yozildi. Barcha tugunlar va telefon avtomatik yangilanadi. Ushbu oynani yopishingiz mumkin.</p></body></html>');
        setTimeout(() => {
          server.close();
          process.exit(0);
        }, 800);
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(`<h3>Xatolik: ${e.message}</h3>`);
        setTimeout(() => {
          server.close();
          process.exit(1);
        }, 800);
      }
    });

    server.on('error', (e) => {
      console.error(`Drive OAuth server xatosi (${e.code || e.message}):`, e.message);
      process.exit(2);
    });

    server.listen(3000, '127.0.0.1', () => {
      try {
        exec(`cmd /c start "" "${authUrl}"`, { windowsHide: true });
      } catch (e) {}
    });

    setTimeout(() => {
      console.error('Drive OAuth kutish vaqti tugadi (180s)');
      try { server.close(); } catch (e) {}
      process.exit(3);
    }, 180000);
  })();
}

module.exports = {
  ClusterDriveSync,
  ARCHIVE_FOLDER_NAME,
  CLUSTER_SYNC_FOLDER_NAME,
  QUARANTINE_ARCHIVE_FOLDER_NAME,
  QUARANTINE_ROOT_ID,
  QUARANTINE_FOLDER_NAMES,
  QUARANTINE_CUTOFF_MS,
  STUDIO_PRO_CUTOFF_MS,
  RUSSIAN_STUDIO_PRO_CUTOFF_MS,
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo
};
