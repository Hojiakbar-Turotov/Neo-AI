// main/cluster/worker_engine.js
// Mustaqil Klaster Dvigateli: Master serverga bog'lanib qolmasdan o'zi Google Drive (5TB) va Firebase RTDB orqali
// darslarni navbat bilan band qiladi, renderlaydi, sifat nazoratidan o'tkazadi va tartib bilan Drive'ga joylaydi.

if (process.platform === 'win32') {
  try {
    const { execSync } = require('child_process');
    execSync('chcp 65001 > nul', { stdio: 'ignore', windowsHide: true });
  } catch (e) {}
}

const dns = require('dns');
if (dns.setDefaultResultOrder) {
  try { dns.setDefaultResultOrder('ipv4first'); } catch (e) {}
}

const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const { spawn } = require('child_process');

// Writable runtime papkasini aniqlash: C:\Program Files ichida EPERM chiqmasligi uchun C:\ProgramData\VideoGeneratorCluster ishlatiladi!
function resolveWritableRuntimeDir(codeDir) {
  if (process.env.VGC_RUNTIME_DIR) {
    try {
      fs.mkdirSync(process.env.VGC_RUNTIME_DIR, { recursive: true });
      return process.env.VGC_RUNTIME_DIR;
    } catch (e) {}
  }

  const isProgramFiles = String(codeDir || '').toLowerCase().includes('program files');
  const candidates = [];
  if (!isProgramFiles) {
    candidates.push(codeDir);
  }
  if (process.platform === 'win32') {
    const progData = process.env.ProgramData || 'C:\\ProgramData';
    candidates.push(path.join(progData, 'VideoGeneratorCluster'));
    if (process.env.LOCALAPPDATA) {
      candidates.push(path.join(process.env.LOCALAPPDATA, 'VideoGeneratorCluster'));
    }
  }
  candidates.push(path.join(os.tmpdir(), 'VideoGeneratorCluster'));

  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      const probe = path.join(dir, `.vgc_probe_${process.pid}_${Date.now()}`);
      fs.writeFileSync(probe, 'ok', 'utf8');
      fs.unlinkSync(probe);
      process.env.VGC_RUNTIME_DIR = dir;
      return dir;
    } catch (e) {}
  }
  return os.tmpdir();
}

const RUNTIME_DATA_DIR = resolveWritableRuntimeDir(__dirname);

// Agar Program Files ichida admin huquqisiz hot-update (C:\ProgramData\VideoGeneratorCluster\hot_code) mavjud bo'lsa va versiyasi yangiroq bo'lsa, o'shani yuklaymiz!
if (require.main === module && !process.env.VGC_HOT_DELEGATED) {
  try {
    const hotDir = path.join(RUNTIME_DATA_DIR, 'hot_code');
    const hotVerFile = path.join(hotDir, 'worker_version.json');
    const hotEntry = path.join(hotDir, 'worker_engine.js');
    if (path.resolve(hotDir) !== path.resolve(__dirname) && fs.existsSync(hotVerFile) && fs.existsSync(hotEntry)) {
      let curCode = 0;
      try {
        const cv = JSON.parse(fs.readFileSync(path.join(__dirname, 'worker_version.json'), 'utf8'));
        curCode = Number(cv.versionCode) || 0;
      } catch (e) {}
      const hv = JSON.parse(fs.readFileSync(hotVerFile, 'utf8'));
      if ((Number(hv.versionCode) || 0) > curCode) {
        const nmCandidates = [
          path.join(__dirname, 'node_modules'),
          path.join(__dirname, '..', 'node_modules')
        ].filter(p => fs.existsSync(p));
        if (nmCandidates.length > 0) {
          process.env.NODE_PATH = [process.env.NODE_PATH, ...nmCandidates].filter(Boolean).join(path.delimiter);
          require('module').Module._initPaths();
        }
        process.env.VGC_HOT_DELEGATED = '1';
        process.env.VGC_INSTALL_MAIN_DIR = __dirname;
        require(hotEntry);
        return;
      }
    }
  } catch (e) {}
}

const INSTALL_MAIN_DIR = process.env.VGC_INSTALL_MAIN_DIR || __dirname;
const {
  ClusterDriveSync,
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo
} = require('./cluster_drive_sync');

function getFFmpegPath() {
  const candidates = [
    path.join(__dirname, 'ffmpeg.exe'),
    path.join(INSTALL_MAIN_DIR, 'ffmpeg.exe'),
    path.join(__dirname, 'bin', 'ffmpeg.exe'),
    path.join(INSTALL_MAIN_DIR, 'bin', 'ffmpeg.exe'),
    path.join(process.cwd(), 'ffmpeg.exe'),
    path.join(process.cwd(), 'main', 'ffmpeg.exe')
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
const ffmpegPath = getFFmpegPath();

function getCloudflaredPath() {
  const candidates = [
    path.join(__dirname, 'cloudflared.exe'),
    path.join(INSTALL_MAIN_DIR, 'cloudflared.exe'),
    path.join(__dirname, 'bin', 'cloudflared.exe'),
    path.join(__dirname, '..', 'cloudflared.exe'),
    path.join(INSTALL_MAIN_DIR, '..', 'cloudflared.exe')
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  return null;
}

function getWorkerPrimaryIp() {
  try {
    const ifaces = os.networkInterfaces();
    for (const name of Object.keys(ifaces)) {
      for (const iface of ifaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254.')) {
          return iface.address;
        }
      }
    }
  } catch (e) {}
  return '127.0.0.1';
}

function resolvePolyglot(subPath) {
  const local = path.join(__dirname, 'polyglot', subPath);
  if (fs.existsSync(local + '.js') || fs.existsSync(local)) return local;
  const parent = path.join(__dirname, '..', 'polyglot', subPath);
  if (fs.existsSync(parent + '.js') || fs.existsSync(parent)) return parent;
  return './polyglot/' + subPath;
}

const { LANGUAGES_77, ACTIVE_LANGUAGES_62 } = require(resolvePolyglot('languages_catalog'));
let russianCurriculum = [];
try {
  const p1 = path.join(__dirname, '..', 'russian', 'russian-curriculum-200.js');
  const p2 = path.join(__dirname, 'russian', 'russian-curriculum-200.js');
  if (fs.existsSync(p1)) ({ russianCurriculum } = require(p1));
  else if (fs.existsSync(p2)) ({ russianCurriculum } = require(p2));
} catch (e) {}
const RUSSIAN_CURRICULUM_MAP = new Map((russianCurriculum || []).map(r => [Number(r.lessonNumber), r]));
const isRussianAlreadyPublishedRound = (round) => {
  const n = Number(round || 0);
  return n >= 1 && n <= 73 && n !== 67;
};
const getCanonicalCourseLessonMeta = (langId, round) => {
  const n = Number(round || 0);
  const pad3 = String(n).padStart(3, '0');
  if (langId === 'russian') {
    const r = RUSSIAN_CURRICULUM_MAP.get(n);
    const pad2 = String(n).padStart(2, '0');
    return {
      lessonId: r ? r.id : `rus-lesson-${pad2}`,
      fName: r ? r.renderedFile : `rus_lesson_${pad2}_.mp4`
    };
  }
  return {
    lessonId: `polyglot-${langId}-lesson-${pad3}`,
    fName: `lesson_${langId}_${pad3}.mp4`
  };
};
const ALL_POLYGLOT_75 = (() => {
  const priorityOrder = [
    'english', 'russian', 'chinese', 'arabic', 'korean', 'german',
    'spanish', 'french', 'kazakh', 'kyrgyz', 'turkmen', 'uyghur',
    'persian', 'armenian', 'bashkir', 'kurdish', 'belarusian', 'yoruba',
    'karakalpak', 'tatar', 'tajik', 'dari', 'azerbaijani', 'japanese', 'italian'
  ];
  const base = LANGUAGES_77.filter(l => l.id !== 'turkish');
  const pIndex = new Map(priorityOrder.map((id, i) => [id, i]));
  return [...base].sort((a, b) => {
    const pa = pIndex.has(a.id) ? pIndex.get(a.id) : 999;
    const pb = pIndex.has(b.id) ? pIndex.get(b.id) : 999;
    return pa - pb;
  });
})();
const { buildLessonData, buildLessonDataAsync } = require(resolvePolyglot('lesson_curriculum_builder'));
const { PolyglotSlideRenderer } = require(resolvePolyglot('polyglot-slide-renderer'));
const { PolyglotAudioGenerator } = require(resolvePolyglot('polyglot-audio-generator'));
const { compileFullStudioLesson } = require(resolvePolyglot('polyglot-studio-video-compiler'));
const { QualityInspector } = require('./quality_inspector');
let getClusterOsProfile = () => ({ osKey: 'win10', osLabel: `${os.platform()} (${os.release()})`, ffmpegThreads: 0 });
try {
  ({ getClusterOsProfile } = require('./os_cluster_profile'));
} catch (e) {}

class ClusterWorkerNode {
  constructor(masterUrl, nodeName, explicitCourse = null) {
    this.masterUrl = (masterUrl || 'http://127.0.0.1:3000').replace(/\/$/, '');
    this.nodeName = nodeName || os.hostname() || `Worker-PC-${Math.floor(Math.random() * 1000)}`;
    this.explicitCourse = explicitCourse;
    this.masterOnline = false;

    this.runtimeDir = RUNTIME_DATA_DIR;
    // Boshlang'ich sozlamalarni (master_url, node_id, creds) INSTALL_MAIN_DIR yoki __dirname dan runtimeDir ga ko'chirib olish
    for (const seedName of ['.worker_node_id', '.gdrive_worker_creds.json', 'master_url.txt']) {
      const dstSeed = path.join(this.runtimeDir, seedName);
      if (!fs.existsSync(dstSeed)) {
        for (const srcDir of [__dirname, INSTALL_MAIN_DIR]) {
          const srcSeed = path.join(srcDir, seedName);
          if (fs.existsSync(srcSeed)) {
            try { fs.copyFileSync(srcSeed, dstSeed); break; } catch (e) {}
          }
        }
      }
    }

    const idFile = path.join(this.runtimeDir, '.worker_node_id');
    let stableId = null;
    for (const candIdFile of [idFile, path.join(__dirname, '.worker_node_id'), path.join(INSTALL_MAIN_DIR, '.worker_node_id')]) {
      if (fs.existsSync(candIdFile)) {
        try {
          const v = fs.readFileSync(candIdFile, 'utf8').replace(/[\x00-\x1f\x7f]/g, '').trim();
          if (v && /^[a-zA-Z0-9_-]{3,}$/.test(v)) { stableId = v; break; }
        } catch (e) {}
      }
    }
    if (!stableId) {
      const cleanName = this.nodeName.toLowerCase().replace(/[^a-z0-9]/g, '_');
      stableId = `node_${cleanName}`;
    }
    try { fs.writeFileSync(idFile, stableId, 'utf8'); } catch (e) {}
    this.nodeId = stableId;
    this.isRunning = false;
    this.slideRenderer = null;
    this.audioGen = null;
    this.inspector = new QualityInspector();
    this.workDir = path.join(this.runtimeDir, `worker_temp_${process.pid}`);
    this.pendingDriveDir = path.join(this.runtimeDir, 'worker_pending_drive');
    try { fs.mkdirSync(this.workDir, { recursive: true }); } catch (e) {}
    try { fs.mkdirSync(this.pendingDriveDir, { recursive: true }); } catch (e) {}

    // Eski (o'lib qolgan) worker_temp_<pid> papkalarini avtomatik tozalash — disk to'lib ketishining oldini oladi
    try {
      const nowMs = Date.now();
      for (const entry of fs.readdirSync(this.runtimeDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const m = entry.name.match(/^worker_temp_(\d+)$/);
        if (m) {
          const oldPid = parseInt(m[1], 10);
          if (oldPid === process.pid) continue;
          let alive = false;
          try { process.kill(oldPid, 0); alive = true; } catch (ke) { alive = (ke && ke.code === 'EPERM'); }
          if (!alive) {
            try { fs.rmSync(path.join(this.runtimeDir, entry.name), { recursive: true, force: true }); } catch (re) {}
          }
        } else if (entry.name === 'worker_temp') {
          const legacyDir = path.join(this.runtimeDir, entry.name);
          const ageMs = nowMs - fs.statSync(legacyDir).mtimeMs;
          if (ageMs > 2 * 60 * 60 * 1000) {
            try { fs.rmSync(legacyDir, { recursive: true, force: true }); } catch (re) {}
          }
        }
      }
    } catch (e) {}

    // Eski Program Files ichida qolib ketgan pending videolarni yangi writable papkaga ko'chirish
    const oldPending = path.join(INSTALL_MAIN_DIR, 'worker_pending_drive');
    if (path.resolve(oldPending) !== path.resolve(this.pendingDriveDir) && fs.existsSync(oldPending)) {
      try {
        for (const f of fs.readdirSync(oldPending)) {
          const s = path.join(oldPending, f);
          const d = path.join(this.pendingDriveDir, f);
          if (!fs.existsSync(d)) { try { fs.copyFileSync(s, d); } catch (ce) {} }
        }
      } catch (e) {}
    }

    this.driveSync = new ClusterDriveSync({
      workerDir: this.runtimeDir,
      seedDir: INSTALL_MAIN_DIR,
      nodeName: this.nodeName,
      log: (m) => this.log(m)
    });

    this.auditLogFile = path.join(this.runtimeDir, 'worker_render_audit.log');
    this.errorLogFile = path.join(this.runtimeDir, 'worker_errors.log');
    this.monitoringJsonFile = path.join(this.runtimeDir, 'worker_monitoring_logs.json');
    this.controlFile = path.join(this.runtimeDir, 'worker_control.json');
    this.stateFile = path.join(this.runtimeDir, 'worker_runtime_state.json');
    this.pidFile = path.join(this.runtimeDir, 'worker.pid');
    try { fs.writeFileSync(this.pidFile, String(process.pid), 'utf8'); } catch (e) {}

    this.isPaused = false;
    this.completedTasksCount = 0;
    this.currentTaskInfo = null;
    this.lastMasterProbeAt = 0;
    this.workerPort = 3100;
    this.workerLocalUrl = `http://${getWorkerPrimaryIp()}:3100`;
    this.workerCloudUrl = null;
    this.workerHttpServer = null;
    this.workerTunnelProcess = null;
    this.lastTunnelPublishAt = 0;
    this.lastApiCredsSyncAt = 0;
    this.lastHeartbeatPushAt = 0;
    this.lastHeartbeatStatus = null;
    this.recentLogs = [];
    this.lastDriveLogFlushAt = 0;
    this._isFlushingDriveLogs = false;
    this._isStopping = false;
    this.activeFfmpegProc = null;
    this.osProfile = getClusterOsProfile(INSTALL_MAIN_DIR);
    this.shutdownSignalFile = path.join(this.runtimeDir, 'worker_shutdown.signal');
    this.installShutdownSignalFile = path.join(INSTALL_MAIN_DIR, 'worker_shutdown.signal');
    this.parentShutdownSignalFile = path.join(INSTALL_MAIN_DIR, '..', 'worker_shutdown.signal');
    try { if (fs.existsSync(this.shutdownSignalFile)) fs.unlinkSync(this.shutdownSignalFile); } catch (e) {}
    try { if (fs.existsSync(this.installShutdownSignalFile)) fs.unlinkSync(this.installShutdownSignalFile); } catch (e) {}
    try { if (fs.existsSync(this.parentShutdownSignalFile)) fs.unlinkSync(this.parentShutdownSignalFile); } catch (e) {}

    this.browserInitError = null;
    this.lastBrowserRetryAt = 0;
    this.workerVersion = '6.3.0';
    for (const vp of [path.join(__dirname, 'worker_version.json'), path.join(this.runtimeDir, 'worker_version.json')]) {
      try {
        if (fs.existsSync(vp)) {
          const vj = JSON.parse(fs.readFileSync(vp, 'utf8'));
          if (vj && vj.versionName) { this.workerVersion = vj.versionName; break; }
        }
      } catch (e) {}
    }

    const onOsSignal = (sig) => {
      this.stop(`OS_${sig}`);
    };
    ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP'].forEach((sig) => {
      try { process.on(sig, () => onOsSignal(sig)); } catch (e) {}
    });

    process.on('exit', () => {
      try { if (fs.existsSync(this.pidFile)) fs.unlinkSync(this.pidFile); } catch (e) {}
      try { if (this.workDir && fs.existsSync(this.workDir)) fs.rmSync(this.workDir, { recursive: true, force: true }); } catch (e) {}
    });

    process.on('uncaughtException', (err) => {
      this.recordWorkerError('uncaughtException', err, { stage: 'fatal' }).catch(() => {});
    });
    process.on('unhandledRejection', (reason) => {
      this.recordWorkerError('unhandledRejection', reason, { stage: 'promise' }).catch(() => {});
    });

    this.updateRuntimeState('INITIALIZING');
  }

  checkControlCommand() {
    if (!this._isStopping && (fs.existsSync(this.shutdownSignalFile) || fs.existsSync(this.installShutdownSignalFile) || fs.existsSync(this.parentShutdownSignalFile))) {
      try { if (fs.existsSync(this.shutdownSignalFile)) fs.unlinkSync(this.shutdownSignalFile); } catch (e) {}
      try { if (fs.existsSync(this.installShutdownSignalFile)) fs.unlinkSync(this.installShutdownSignalFile); } catch (e) {}
      try { if (fs.existsSync(this.parentShutdownSignalFile)) fs.unlinkSync(this.parentShutdownSignalFile); } catch (e) {}
      this.stop('HOST_SHUTDOWN_SIGNAL');
      return;
    }
    if (fs.existsSync(this.controlFile)) {
      try {
        const ctrl = JSON.parse(fs.readFileSync(this.controlFile, 'utf8'));
        if (ctrl.command === 'pause' && !this.isPaused) {
          this.isPaused = true;
          this.log("⏸️ Worker TANAFFUSGA OLINDI (Pause signali qabul qilindi)");
          this.updateRuntimeState('PAUSED');
        } else if (ctrl.command === 'resume' && this.isPaused) {
          this.isPaused = false;
          this.log("▶️ Worker DAVOM ETTIRILMOQDA (Resume signali qabul qilindi)");
          this.updateRuntimeState(this.currentTaskInfo ? 'RENDERING' : 'IDLE');
        } else if (ctrl.command === 'stop') {
          this.log("⏹️ Worker TO'XTATILMOQDA (Stop signali qabul qilindi)");
          this.stop();
        }
      } catch (e) {}
    }
  }

  updateRuntimeState(status, extra = {}) {
    try {
      const state = {
        pid: process.pid,
        status: status || (this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE')),
        nodeId: this.nodeId,
        nodeName: this.nodeName,
        masterUrl: this.masterUrl,
        masterOnline: this.masterOnline,
        driveAutonomousReady: this.driveSync.hasDriveCredentials(),
        isPaused: this.isPaused,
        currentTask: this.currentTaskInfo,
        completedTasksCount: this.completedTasksCount || 0,
        updatedAt: new Date().toISOString(),
        ...extra
      };
      fs.writeFileSync(this.stateFile, JSON.stringify(state, null, 2), 'utf8');
    } catch (e) {}
  }

  log(msg, stage = 'info', type = 'worker_action') {
    const timeStr = new Date().toLocaleTimeString('uz-UZ');
    const line = `[${timeStr}] ⚡ [${this.nodeName}] ${msg}`;

    let consoleMsg = msg;
    if (process.platform === 'win32') {
      consoleMsg = consoleMsg
        .replace(/⚡/g, '[*]')
        .replace(/🖼️|🖼/g, '[Slayd]')
        .replace(/🎨/g, '[Dizayn]')
        .replace(/🎬/g, '[Video]')
        .replace(/🚀/g, '[Start]')
        .replace(/✅/g, '[OK]')
        .replace(/❌/g, '[Xatolik]')
        .replace(/🎉/g, '[Tayyor]')
        .replace(/☁️/g, '[Drive]')
        .replace(/⏳/g, '[Kutish]');
    }
    console.log(`[${timeStr}] [*] [${this.nodeName}] ${consoleMsg}`);

    try { fs.appendFileSync(this.auditLogFile, line + '\n', 'utf8'); } catch (e) {}

    try {
      const entry = {
        id: 'wlog_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
        timestamp: new Date().toISOString(),
        timeStr,
        nodeId: this.nodeId,
        nodeName: this.nodeName,
        stage,
        type,
        message: msg
      };
      let list = [];
      if (fs.existsSync(this.monitoringJsonFile)) {
        try { list = JSON.parse(fs.readFileSync(this.monitoringJsonFile, 'utf8')); } catch (e) {}
      }
      list.unshift(entry);
      if (list.length > 1500) list.pop();
      fs.writeFileSync(this.monitoringJsonFile, JSON.stringify(list, null, 2), 'utf8');

      this.recentLogs.unshift({
        time: entry.timestamp,
        timeStr: entry.timeStr,
        stage,
        type,
        message: msg
      });
      if (this.recentLogs.length > 150) this.recentLogs.pop();
    } catch (e) {}

    if (process.send) {
      process.send({ type: 'log', message: line, stage, rawMsg: msg });
    }

    if (stage === 'error') {
      this.recordWorkerError('worker_log_error', msg, { stage, lessonId: this.currentTaskInfo?.lessonId || null }).catch(() => {});
    }

    if (stage === 'error' || stage === 'milestone' || (Date.now() - this.lastDriveLogFlushAt > 20000)) {
      this.flushLogsToDrive(stage === 'error' || stage === 'milestone').catch(() => {});
    }

    if (this.masterOnline && (stage === 'milestone' || stage === 'error' || msg.includes('MUVAFFAQIYAT') || msg.includes('VAZIFA') || msg.includes('Xatolik'))) {
      this.sendMonitoringToMaster(msg, type).catch(() => {});
    }
  }

  async recordWorkerError(category, errOrMsg, extra = {}) {
    try {
      const message = errOrMsg instanceof Error ? errOrMsg.message : String(errOrMsg || 'Noma\'lum xatolik');
      const stack = errOrMsg instanceof Error ? errOrMsg.stack : (extra.stack || null);
      const line = `[${new Date().toISOString()}] [${this.nodeName}] [${category}] ${message}${stack ? '\n' + stack : ''}\n`;
      try { fs.appendFileSync(this.errorLogFile, line, 'utf8'); } catch (e) {}
      if (this.driveSync && this.driveSync.hasDriveCredentials() && typeof this.driveSync.appendNodeErrorToDrive === 'function') {
        await this.driveSync.appendNodeErrorToDrive(this.nodeId, this.nodeName, {
          category,
          stage: extra.stage || 'error',
          lessonId: extra.lessonId || this.currentTaskInfo?.lessonId || null,
          osKey: this.osProfile?.osKey || 'win10',
          version: this.workerVersion,
          message,
          stack
        });
      }
    } catch (e) {}
  }

  async flushLogsToDrive(force = false) {
    if (!this.driveSync || !this.driveSync.hasDriveCredentials()) return false;
    if (this._isFlushingDriveLogs) return false;
    const now = Date.now();
    if (!force && (now - this.lastDriveLogFlushAt < 18000)) return false;
    this._isFlushingDriveLogs = true;
    this.lastDriveLogFlushAt = now;
    try {
      const st = this.browserInitError ? 'BROWSER_ERROR' : (this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE'));
      return await this.driveSync.publishNodeLogsToDrive(this.nodeId, this.nodeName, this.recentLogs, {
        status: st,
        version: this.workerVersion,
        lastError: this.browserInitError,
        localUrl: this.workerLocalUrl,
        cloudUrl: this.workerCloudUrl
      });
    } catch (e) {
      return false;
    } finally {
      this._isFlushingDriveLogs = false;
    }
  }

  async sendMonitoringToMaster(msg, type = 'worker_action') {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      await fetch(`${this.masterUrl}/api/monitoring/log`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          category: 'cluster_worker',
          title: `💻 [${this.nodeName}] ${msg}`,
          url: `worker://${this.nodeId}`,
          details: { nodeId: this.nodeId, nodeName: this.nodeName, time: new Date().toISOString() }
        }),
        signal: ctrl.signal
      });
      clearTimeout(t);
    } catch (e) {}
  }

  reportProgress(percent, stage) {
    if (process.send) {
      process.send({ type: 'progress', percent, stage });
    }
    this.sendHeartbeat('RENDERING', { percent, stage }).catch(() => {});
  }

  async sendHeartbeat(status = 'IDLE', progress = null) {
    const now = Date.now();
    const effectiveStatus = this.browserInitError ? 'BROWSER_ERROR' : status;
    const prog = progress || (this.currentTaskInfo ? {
      percent: this.currentTaskInfo.percent || 0,
      stage: this.currentTaskInfo.message || 'Render qilinmoqda...'
    } : (this.browserInitError ? { percent: 0, stage: `Brauzer xatosi: ${this.browserInitError}` } : null));

    const shouldPushDrive = (effectiveStatus !== this.lastHeartbeatStatus) || (now - this.lastHeartbeatPushAt >= 8000);

    // 1. Google Drive (_Cluster_Sync/Nodes) + Firebase RTDB ga mustaqil heartbeat va bandlik vaqtini uzaytirish
    try {
      if (shouldPushDrive) {
        this.lastHeartbeatPushAt = now;
        this.lastHeartbeatStatus = effectiveStatus;
        await this.driveSync.publishNodeHeartbeatToFirebase(this.nodeId, {
          id: this.nodeId,
          name: this.nodeName,
          version: this.workerVersion,
          status: effectiveStatus,
          progress: prog,
          currentTask: this.currentTaskInfo,
          completedCount: this.completedTasksCount || 0,
          driveAutonomousReady: this.driveSync.hasDriveCredentials(),
          masterOnline: this.masterOnline,
          localUrl: this.workerLocalUrl,
          cloudUrl: this.workerCloudUrl,
          lastError: this.browserInitError || null,
          lastLog: (this.recentLogs[0] && this.recentLogs[0].message) || null,
          specs: {
            platform: os.platform(),
            cpu: os.cpus()[0]?.model || 'CPU',
            cores: os.cpus().length,
            ramGB: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1),
            freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
            osKey: this.osProfile?.osKey || 'win10',
            osLabel: this.osProfile?.osLabel || os.release(),
            installDir: process.env.CLUSTER_INSTALL_DIR || __dirname
          },
          lastSeen: new Date().toISOString(),
          timestamp: now
        });
      }
      if (now - this.lastTunnelPublishAt > 60000) {
        this.lastTunnelPublishAt = now;
        this.driveSync.publishNodeTunnelToDrive(this.nodeId, {
          role: 'worker',
          name: this.nodeName,
          localUrl: this.workerLocalUrl,
          cloudUrl: this.workerCloudUrl,
          port: this.workerPort,
          status: effectiveStatus,
          osKey: this.osProfile?.osKey || 'win10',
          version: this.workerVersion
        }).catch(() => {});
      }
      if (this.currentTaskInfo && this.currentTaskInfo.lessonId) {
        await this.driveSync.renewClaimInFirebase(this.currentTaskInfo.lessonId, this.nodeId);
      }
    } catch (e) {}

    // 2. Agar Master tarmoqda bo'lsa, qo'shimcha xabar berish (bloksiz)
    if (!this.masterOnline) return null;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`${this.masterUrl}/api/cluster/heartbeat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodeId: this.nodeId,
          name: this.nodeName,
          status: effectiveStatus,
          progress: prog,
          currentTask: this.currentTaskInfo,
          completedCount: this.completedTasksCount,
          lastError: this.browserInitError || null,
          specs: {
            cpu: os.cpus()[0]?.model || 'CPU',
            freeMemMB: Math.round(os.freemem() / (1024 * 1024)),
            totalMemGB: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1)
          }
        }),
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (res.ok) return await res.json();
    } catch (e) {
      this.masterOnline = false;
    }
    return null;
  }

  async resolveLatestMasterUrl() {
    const candidates = [];
    try {
      const file = path.join(__dirname, 'master_url.txt');
      if (fs.existsSync(file)) {
        const u = fs.readFileSync(file, 'utf8').trim();
        if (u && u.startsWith('http')) candidates.push(u);
      }
    } catch (e) {}

    // 1. Google Drive _Cluster_Sync/network_tunnels.json va Tunnels/master_pc.json dan izlash
    try {
      const driveTunnels = await this.driveSync.readAllTunnelsFromDrive();
      if (driveTunnels && driveTunnels.master) {
        if (driveTunnels.master.localUrl) candidates.push(driveTunnels.master.localUrl);
        if (driveTunnels.master.cloudUrl) candidates.push(driveTunnels.master.cloudUrl);
      }
    } catch (e) {}

    // 2. Firebase RTDB (agar mavjud bo'lsa)
    const fbMaster = await this.driveSync.firebaseRequest('/cluster/master.json');
    if (fbMaster) {
      if (fbMaster.masterLocalUrl) candidates.push(fbMaster.masterLocalUrl);
      if (fbMaster.masterCloudUrl) candidates.push(fbMaster.masterCloudUrl);
    }

    for (const url of [...new Set(candidates)]) {
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 2000);
        const r = await fetch(`${url.replace(/\/$/, '')}/api/cluster/worker-version`, { signal: ctrl.signal });
        clearTimeout(t);
        if (r.ok) return url.replace(/\/$/, '');
      } catch (e) {}
    }
    return null;
  }

  startWorkerNetworkService() {
    const tryListen = (port) => {
      if (port > 3125) return;
      const srv = http.createServer((req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        if (req.url === '/health' || req.url === '/status') {
          res.end(JSON.stringify({
            ok: true,
            nodeId: this.nodeId,
            nodeName: this.nodeName,
            version: this.workerVersion,
            status: this.browserInitError ? 'BROWSER_ERROR' : (this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE')),
            browserInitError: this.browserInitError || null,
            localUrl: this.workerLocalUrl,
            cloudUrl: this.workerCloudUrl,
            currentTask: this.currentTaskInfo,
            completedTasksCount: this.completedTasksCount || 0,
            lastLog: (this.recentLogs[0] && this.recentLogs[0].message) || null,
            updatedAt: new Date().toISOString()
          }));
          return;
        }
        if (req.url === '/logs') {
          res.end(JSON.stringify({
            ok: true,
            nodeId: this.nodeId,
            nodeName: this.nodeName,
            version: this.workerVersion,
            status: this.browserInitError ? 'BROWSER_ERROR' : (this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE')),
            browserInitError: this.browserInitError || null,
            logs: this.recentLogs.slice(0, 100),
            updatedAt: new Date().toISOString()
          }));
          return;
        }
        if (req.url === '/shutdown') {
          const remoteIp = String((req.socket && req.socket.remoteAddress) || '');
          if (remoteIp === '127.0.0.1' || remoteIp === '::1' || remoteIp === '::ffff:127.0.0.1') {
            res.end(JSON.stringify({ ok: true, stopping: true, pid: process.pid }));
            setTimeout(() => this.stop('LOCAL_HTTP_SHUTDOWN'), 150);
            return;
          }
        }
        if (req.url === '/peers') {
          this.driveSync.readAllTunnelsFromDrive()
            .then(data => res.end(JSON.stringify({ ok: true, nodeId: this.nodeId, ...data })))
            .catch(err => res.end(JSON.stringify({ ok: false, error: err.message })));
          return;
        }
        res.end(JSON.stringify({ app: 'polyglot_cluster_worker', nodeId: this.nodeId, nodeName: this.nodeName }));
      });
      srv.on('error', () => {
        if (port >= 3105) return;
        tryListen(port + 1);
      });
      srv.listen(port, '0.0.0.0', () => {
        this.workerPort = port;
        this.workerHttpServer = srv;
        this.workerLocalUrl = `http://${getWorkerPrimaryIp()}:${port}`;
        this.driveSync.publishNodeTunnelToDrive(this.nodeId, {
          role: 'worker',
          name: this.nodeName,
          localUrl: this.workerLocalUrl,
          cloudUrl: this.workerCloudUrl,
          port,
          status: 'IDLE'
        }).catch(() => {});
        this.startWorkerCloudTunnel(port);
      });
    };
    tryListen(this.workerPort);
  }

  startWorkerCloudTunnel(port) {
    const cfExe = getCloudflaredPath();
    if (!cfExe || !this.isRunning) return;
    try {
      const proc = spawn(cfExe, ['tunnel', '--url', `http://localhost:${port}`], {
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true
      });
      this.workerTunnelProcess = proc;
      const onChunk = (buf) => {
        const match = buf.toString().match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
        if (match && match[0] && match[0] !== this.workerCloudUrl) {
          this.workerCloudUrl = match[0];
          this.lastTunnelPublishAt = Date.now();
          this.log(`🌐 [Worker Tunnel] Drive'ga saqlandi: ${this.workerCloudUrl}`);
          this.driveSync.publishNodeTunnelToDrive(this.nodeId, {
            role: 'worker',
            name: this.nodeName,
            localUrl: this.workerLocalUrl,
            cloudUrl: this.workerCloudUrl,
            port,
            status: this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE')
          }).catch(() => {});
        }
      };
      proc.stdout.on('data', onChunk);
      proc.stderr.on('data', onChunk);
      proc.on('exit', () => {
        if (this.isRunning) {
          setTimeout(() => this.startWorkerCloudTunnel(port), 8000);
        }
      });
    } catch (e) {}
  }

  async trySyncWithMaster(force = false) {
    const now = Date.now();
    if (!force && (now - this.lastMasterProbeAt < 60000)) return this.masterOnline;
    this.lastMasterProbeAt = now;

    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`${this.masterUrl}/api/cluster/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: this.nodeId,
          name: this.nodeName,
          specs: {
            platform: os.platform(),
            osKey: this.osProfile?.osKey || 'win10',
            osLabel: this.osProfile?.osLabel || os.release(),
            installDir: process.env.CLUSTER_INSTALL_DIR || __dirname,
            cpu: os.cpus()[0]?.model || 'CPU',
            cores: os.cpus().length,
            ramGB: (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1)
          }
        }),
        signal: ctrl.signal
      });
      clearTimeout(t);
      const data = await res.json();
      if (data && data.success) {
        if (!this.masterOnline) {
          this.log(`[OK] Master server bilan bog'lanildi (ixtiyoriy telemetriya): ${this.masterUrl}`);
        }
        this.masterOnline = true;
        // Faqat Drive token umuman bo'lmaganda yoki invalid_grant bilan eskirganda Masterdan zaxira olish
        if (!this.driveSync.hasDriveCredentials() || this.driveSync.driveAuthExpired) {
          await this.driveSync.bootstrapFromMasterIfReachable(this.masterUrl);
        }
        return true;
      }
    } catch (e) {
      const latest = await this.resolveLatestMasterUrl();
      if (latest && latest !== this.masterUrl) {
        this.masterUrl = latest;
        try { fs.writeFileSync(path.join(this.runtimeDir, 'master_url.txt'), latest, 'utf8'); } catch (we) {}
        return await this.trySyncWithMaster(true);
      }
      this.masterOnline = false;
    }
    return false;
  }

  isWithinSchedule(scheduleCfg) {
    if (!scheduleCfg || !scheduleCfg.enabled || scheduleCfg.forceRunNow) return true;
    const now = new Date();
    const day = now.getDay();
    const hour = now.getHours() + (now.getMinutes() / 60.0);
    if (scheduleCfg.weekend24h && (day === 0 || day === 6)) return true;
    const start = scheduleCfg.weekdayStartHour !== undefined ? scheduleCfg.weekdayStartHour : 17;
    const end = scheduleCfg.weekdayEndHour !== undefined ? scheduleCfg.weekdayEndHour : 7;
    return start > end ? (hour >= start || hour < end) : (hour >= start && hour < end);
  }

  // Mustaqil + Master-sinxron vazifa band qilish (Drive & Firebase bilan 100% sinxron)
  async claimTask() {
    // 0. Drive kvotasini tekshirish — agar Drive to'lgan bo'lsa, yangi render boshlab lokal diskni to'ldirmaslik
    if (this.driveSync && typeof this.driveSync.checkQuotaStatus === 'function' && this.driveSync.hasDriveCredentials()) {
      const qStatus = await this.driveSync.checkQuotaStatus();
      if (qStatus && qStatus.isExceeded) {
        this.log(`🚨 [Google Drive Kvota To'lgan] ${qStatus.usageGB} GB / ${qStatus.limitGB} GB (${qStatus.percent}%). Kvota bo'shaguncha render pauza rejimida!`, 'warning');
        this.updateRuntimeState('QUOTA_PAUSED', { message: `Drive to'lgan (${qStatus.usageGB}/${qStatus.limitGB} GB)` });
        await new Promise(r => setTimeout(r, 60000));
        return null;
      }
    }

    // 0.5. Navbatdagi Drivega yuklanmay qolgan tugallangan fayllarni birinchi bo'lib jo'natish
    await this.flushPendingDriveUploads();

    // 1. Firebase + Google Drive jonli suratini olish (12,000 faylli global skanersiz!)
    const snapshot = await this.driveSync.getAutonomousClusterSnapshot(true);

    if (this.driveSync.hasDriveCredentials() && !snapshot.driveSyncOk) {
      if (this.driveSync.driveAuthExpired) {
        const reloaded = this.driveSync.reloadNewerLocalOrParentCredentials();
        if (!reloaded && this.masterOnline) {
          await this.driveSync.bootstrapFromMasterIfReachable(this.masterUrl);
        }
        this.log(`🚨 [Google Drive OAuth] Token muddati tugagan (invalid_grant) — qayta ulash kutilmoqda (30s)...`, 'error');
        this.updateRuntimeState('DRIVE_AUTH_EXPIRED', { message: 'Google Drive tokeni muddati tugagan (invalid_grant)' });
      } else {
        this.log(`⚠️ [Drive Himoya] Google Drive snapshot olinmadi (kvota/ulanish) — dublikat render oldini olish uchun 30s kutilmoqda.`, 'warning');
        this.updateRuntimeState('DRIVE_WAIT');
      }
      await new Promise(r => setTimeout(r, 30000));
      return null;
    }

    if (snapshot.scheduleConfig && !this.isWithinSchedule(snapshot.scheduleConfig)) {
      this.log(`💤 [Ish Soati Cheklovi] Hozir dam olish soati, render kutish rejimida.`);
      this.updateRuntimeState('SCHEDULE_WAITING');
      await new Promise(r => setTimeout(r, 20000));
      return null;
    }

    // 2. TO'LIQ MUSTAQIL REJIM: Master serverga bog'lanmasdan to'g'ridan-to'g'ri Google Drive + Firebase orqali vazifa band qilinadi!
    // (Master server faqat ixtiyoriy monitoring/telemetriya uchun ishlatiladi.)
    const validIds = new Set(LANGUAGES_77.map(l => l.id));
    const normalizeCourseList = (raw) => {
      if (!raw || raw === 'all') return [];
      let arr = [];
      if (Array.isArray(raw)) arr = raw;
      else if (typeof raw === 'string') {
        const s = raw.trim();
        if (!s || s.toLowerCase() === 'all') return [];
        if (s.startsWith('[')) {
          try { const p = JSON.parse(s); if (Array.isArray(p)) arr = p; } catch (e) { arr = s.split(','); }
        } else arr = s.split(',');
      }
      const seen = new Set();
      const out = [];
      for (const item of arr) {
        const cid = String(item || '').toLowerCase().trim();
        if (cid && cid !== 'all' && validIds.has(cid) && !seen.has(cid)) {
          seen.add(cid);
          out.push(cid);
        }
      }
      return out;
    };

    const fbAssign = snapshot.assignments || {};
    const ownKeys = new Set([
      this.nodeId.toLowerCase(),
      (this.nodeName || '').toLowerCase(),
      `node_${(this.nodeName || '').toLowerCase()}`
    ]);
    if (ownKeys.has('node_testnode') || ownKeys.has('workernodetest')) ownKeys.add('master');
    if (ownKeys.has('node_philips') || ownKeys.has('philips')) { ownKeys.add('philips'); ownKeys.add('node_philips'); }

    const reservedByOthers = new Set();
    for (const [k, v] of Object.entries(fbAssign)) {
      if (ownKeys.has(String(k || '').toLowerCase())) continue;
      for (const cid of normalizeCourseList(v)) {
        reservedByOthers.add(cid);
      }
    }

    const nodeOwnRaw =
      this.explicitCourse ||
      fbAssign[this.nodeId] ||
      fbAssign[this.nodeName.toLowerCase()];
    const nodeOwnList = normalizeCourseList(nodeOwnRaw);

    const now = Date.now();
    const localOutDir = path.join(__dirname, '..', 'output');
    const minValidMp4 = 2 * 1024 * 1024;

    const isLessonAlreadyCompleted = (langId, round, courseFilesMap = null) => {
      if (langId === 'russian' && isRussianAlreadyPublishedRound(round)) return true;
      const { lessonId, fName } = getCanonicalCourseLessonMeta(langId, round);
      const isRus = langId === 'russian';
      const altName = `${lessonId}.mp4`;
      const sourceMap = courseFilesMap || snapshot.driveVideoFiles;
      const rfMain = sourceMap.get(fName);
      const rfAlt = sourceMap.get(altName);
      const isLeg = (fn, ts) => isRus
        ? isLegacyPreStudioProRussianVideo(fn, ts)
        : (isStalePreQuarantinePolyglotVideo(fn, ts) || isLegacyPreStudioProPolyglotVideo(fn, ts));
      const validRemote = (rfMain && rfMain.size >= minValidMp4 && !isLeg(fName, rfMain.modifiedTime)) ||
                          (rfAlt && rfAlt.size >= minValidMp4 && !isLeg(altName, rfAlt.modifiedTime));
      const smallRemote = (rfMain && rfMain.size > 0 && rfMain.size < minValidMp4) || (rfAlt && rfAlt.size > 0 && rfAlt.size < minValidMp4);
      if (validRemote) return true;
      const compRec = snapshot.completed[lessonId];
      if (compRec && !smallRemote) {
        const cTs = compRec.completedAt || compRec.updatedAt || compRec.renderedAt || 0;
        const cVer = Number(compRec.curriculumVersion || 0);
        if (cVer >= 3 && !isLeg(fName, cTs)) return true;
      }
      try {
        const metaPath = path.join(localOutDir, `video_metadata_${lessonId}.json`);
        if (fs.existsSync(metaPath)) {
          const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          const mTs = m.syncedAt || m.renderedAt || m.updatedAt;
          if (Number(m.curriculumVersion || 0) >= 3 && !isLeg(fName, mTs) && (m.transferredToPhone || m.backedUpToGDrive)) {
            return true;
          }
        }
      } catch (e) {}
      return false;
    };

    const courseScanCache = new Map();
    const ensureCourseScan = async (langId) => {
      if (courseScanCache.has(langId)) return courseScanCache.get(langId);
      const res = this.driveSync.hasDriveCredentials()
        ? await this.driveSync.refreshCourseVideoIndex(langId, LANGUAGES_77, false)
        : { ok: true, files: new Map() };
      courseScanCache.set(langId, res);
      return res;
    };

    const tryClaimFromPool = async (pool) => {
      let unfinishedSeen = 0;
      let verifiedPool = [];
      let hadScanError = false;
      for (const lang of pool) {
        const scan = await ensureCourseScan(lang.id);
        if (scan.ok) {
          verifiedPool.push({ lang, files: scan.files });
        } else {
          hadScanError = true;
        }
      }
      if (verifiedPool.length === 0) {
        return { claimed: null, unfinishedSeen: hadScanError ? -1 : 0, driveError: hadScanError };
      }

      for (let round = 1; round <= 200; round++) {
        for (const { lang, files } of verifiedPool) {
          if (isLessonAlreadyCompleted(lang.id, round, files)) continue;
          unfinishedSeen++;
          const { lessonId } = getCanonicalCourseLessonMeta(lang.id, round);
          const activeClaim = snapshot.claims[lessonId];
          if (activeClaim && activeClaim.expiresAt > now && activeClaim.nodeId !== this.nodeId) {
            continue;
          }
          const locked = await this.driveSync.tryClaimLessonInFirebase(lessonId, this.nodeId, this.nodeName, lang.id, round);
          if (!locked) continue;
          return {
            claimed: {
              id: lang.id,
              name: lang.name,
              lessonId,
              course: lang.id,
              courseName: lang.name,
              flag: lang.flag,
              round,
              native: lang.native,
              voice: lang.voice,
              t1: lang.t1,
              t2: lang.t2,
              autonomousClaim: true
            },
            unfinishedSeen,
            driveError: hadScanError
          };
        }
      }
      return { claimed: null, unfinishedSeen: hadScanError && unfinishedSeen === 0 ? -1 : unfinishedSeen, driveError: hadScanError };
    };

    if (nodeOwnList.length > 0) {
      const assignedLangs = nodeOwnList
        .filter(cid => !reservedByOthers.has(cid))
        .map(cid => LANGUAGES_77.find(l => l.id === cid))
        .filter(Boolean);

      const ownRes = await tryClaimFromPool(assignedLangs);
      if (ownRes.claimed) return ownRes.claimed;

      // Agar biriktirilgan barcha kurslarning 200 tadan darsi 100% tugallangan bo'lsa:
      // Telefon orqali belgilanmagan darslarni (unassigned courses) avtomatik vazifa qilib olamiz va telefonga xabar yuboramiz!
      if (!ownRes.driveError && ownRes.unfinishedSeen === 0 && !this.explicitCourse) {
        const unassignedCandidates = [];
        for (const lang of ALL_POLYGLOT_75) {
          if (reservedByOthers.has(lang.id)) continue;
          const scan = await ensureCourseScan(lang.id);
          if (!scan.ok) continue;
          let hasUnfinished = false;
          for (let r = 1; r <= 200; r++) {
            if (!isLessonAlreadyCompleted(lang.id, r, scan.files)) {
              hasUnfinished = true;
              break;
            }
          }
          if (hasUnfinished) {
            unassignedCandidates.push(lang);
            break;
          }
        }

        let pickedLang = null;
        for (const cand of unassignedCandidates) {
          const claimRes = await this.driveSync.autoClaimUnassignedCourseOnDrive({
            nodeId: this.nodeId,
            nodeName: this.nodeName,
            ownKeys,
            completedCourses: nodeOwnList,
            completedCourseNames: assignedLangs.map(l => `${l.flag} ${l.name}`),
            newLang: cand,
            normalizeCourseListFn: normalizeCourseList
          });
          if (claimRes && claimRes.conflict) continue;
          pickedLang = cand;
          if (claimRes && claimRes.event && this.masterOnline) {
            fetch(`${this.masterUrl}/api/cluster/events`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(claimRes.event)
            }).catch(() => {});
          }
          break;
        }

        if (pickedLang) {
          this.log(`🎉 Barcha biriktirilgan kurslar tugallandi! Telefon orqali belgilanmagan ${pickedLang.flag} ${pickedLang.name} darslari avtomatik vazifa qilib olindi (Telefonga xabar yuborildi)!`, 'milestone');
          const nextRes = await tryClaimFromPool([pickedLang]);
          if (nextRes.claimed) return nextRes.claimed;
        } else {
          // Avval Ingliz tili 1..200 Studio Pro v3 navbatiga yordam berish (75 ta papkani bekorga skan qilmaslik uchun)
          const engLang = ALL_POLYGLOT_75.find(l => l.id === 'english');
          let fallbackRes = engLang ? await tryClaimFromPool([engLang]) : { claimed: null };
          if (!fallbackRes.claimed) {
            fallbackRes = await tryClaimFromPool(ALL_POLYGLOT_75);
          }
          if (fallbackRes.claimed) {
            const evt = await this.driveSync.appendClusterEventToDrive({
              type: 'auto_helping_unclaimed_lessons',
              nodeId: this.nodeId,
              nodeName: this.nodeName,
              completedCourses: nodeOwnList,
              newCourse: fallbackRes.claimed.course,
              newCourseName: fallbackRes.claimed.courseName,
              newCourseFlag: fallbackRes.claimed.flag || '🌍',
              title: `🤝 ${this.nodeName} qo'shimcha dars oldi!`,
              message: `${this.nodeName} o'z vazifalarini tugatib, bo'sh turgan ${fallbackRes.claimed.flag || '🌍'} ${fallbackRes.claimed.courseName} (${fallbackRes.claimed.round}-dars) ni bajarishga kirishdi.`
            });
            if (evt && this.masterOnline) {
              fetch(`${this.masterUrl}/api/cluster/events`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(evt)
              }).catch(() => {});
            }
            return fallbackRes.claimed;
          }
        }
      }
      return null;
    }

    // Hech qanday kurs biriktirilmagan tugunlar uchun: barcha 75 ta poliglot tilidan belgilanmaganlarini olish
    const globalRaw =
      (snapshot.masterData && snapshot.masterData.targetCourse) ||
      (snapshot.scheduleConfig && snapshot.scheduleConfig.targetCourse) ||
      'all';
    const globalList = normalizeCourseList(globalRaw);
    const seenPool = new Set();
    const orderedPool = [];
    for (const cid of globalList) {
      const langObj = ALL_POLYGLOT_75.find(l => l.id === cid);
      if (langObj && !seenPool.has(langObj.id) && !reservedByOthers.has(langObj.id)) {
        seenPool.add(langObj.id);
        orderedPool.push(langObj);
      }
    }
    for (const langObj of ALL_POLYGLOT_75) {
      if (!seenPool.has(langObj.id) && !reservedByOthers.has(langObj.id)) {
        seenPool.add(langObj.id);
        orderedPool.push(langObj);
      }
    }
    const openRes = await tryClaimFromPool(orderedPool);
    return openRes.claimed;
  }

  async flushPendingDriveUploads() {
    if (!this.driveSync.hasDriveCredentials() || !fs.existsSync(this.pendingDriveDir)) return;
    const files = fs.readdirSync(this.pendingDriveDir).filter(f => f.endsWith('.json'));
    for (const mf of files) {
      try {
        const jobPath = path.join(this.pendingDriveDir, mf);
        const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
        if (!fs.existsSync(job.videoPath)) {
          fs.unlinkSync(jobPath);
          continue;
        }
        this.log(`☁️ [Zaxira Navbati] ${job.renderedFile} Google Drive ga qayta yuklanmoqda...`);
        const res = await this.driveSync.publishLessonDirectlyToDrive({
          ...job,
          catalogList: LANGUAGES_77
        });
        if (res.accepted) {
          await this.notifyMasterLight({ ...job, ...res });
          try { if (fs.existsSync(job.videoPath)) fs.unlinkSync(job.videoPath); } catch (e) {}
          try { if (job.thumbPath && fs.existsSync(job.thumbPath)) fs.unlinkSync(job.thumbPath); } catch (e) {}
          try { if (job.lightThumbPath && fs.existsSync(job.lightThumbPath)) fs.unlinkSync(job.lightThumbPath); } catch (e) {}
          fs.unlinkSync(jobPath);
          this.log(`✅ [Zaxira Navbati] ${job.renderedFile} Drive (${res.courseFolderName}) ga saqlandi!`);
        }
      } catch (e) {
        break; // Keyingi siklda yana urinadi
      }
    }
  }

  async notifyMasterLight(payload) {
    if (!this.masterOnline) return false;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const res = await fetch(`${this.masterUrl}/api/cluster/notify-drive-complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      });
      clearTimeout(t);
      return res.ok;
    } catch (e) {
      return false;
    }
  }

  async renderSlideToVideo(slideImg, slideAudio, outPath) {
    return new Promise((resolve, reject) => {
      if (this._isStopping) return reject(new Error('Worker shutting down'));
      const threadArgs = (this.osProfile && this.osProfile.ffmpegThreads > 0)
        ? ['-threads', String(this.osProfile.ffmpegThreads)]
        : [];
      const args = [
        '-y',
        '-loop', '1',
        '-i', slideImg,
        '-i', slideAudio,
        ...threadArgs,
        '-c:v', 'libx264',
        '-tune', 'stillimage',
        '-preset', 'ultrafast',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-pix_fmt', 'yuv420p',
        '-shortest',
        outPath
      ];
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      this.activeFfmpegProc = proc;
      proc.on('close', (code) => {
        if (this.activeFfmpegProc === proc) this.activeFfmpegProc = null;
        if (code === 0) resolve(outPath);
        else reject(new Error(`FFmpeg error: ${code}`));
      });
      proc.on('error', (err) => {
        if (this.activeFfmpegProc === proc) this.activeFfmpegProc = null;
        reject(err);
      });
    });
  }

  async concatVideos(vList, outPath) {
    if (vList.length === 1) {
      fs.copyFileSync(vList[0], outPath);
      return outPath;
    }
    const listFile = path.join(path.dirname(outPath), `vlist_${Date.now()}.txt`);
    fs.writeFileSync(listFile, vList.map(v => `file '${v.replace(/\\/g, '/')}'`).join('\n'), 'utf8');

    return new Promise((resolve, reject) => {
      const args = ['-y', '-f', 'concat', '-safe', '0', '-i', listFile, '-c', 'copy', outPath];
      const proc = spawn(ffmpegPath, args, { windowsHide: true });
      proc.on('close', (code) => {
        try { fs.unlinkSync(listFile); } catch (e) {}
        if (code === 0) resolve(outPath);
        else reject(new Error(`Concat error: ${code}`));
      });
      proc.on('error', (err) => {
        try { fs.unlinkSync(listFile); } catch (e) {}
        reject(err);
      });
    });
  }

  async probeMediaDurationSec(filePath) {
    return new Promise((resolve) => {
      try {
        const proc = spawn(ffmpegPath, ['-i', filePath], { windowsHide: true });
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

  formatTimestampMMSS(totalSeconds) {
    const s = Math.max(0, Math.floor(totalSeconds || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  async executeTask(task) {
    const startTime = Date.now();
    this.log(`🎬 VAZIFA BOSHLANDI: ${task.flag} ${task.courseName} ${task.round}-Dars`);
    this.reportProgress(5, `Boshlanmoqda: ${task.courseName}`);

    this.currentTaskInfo = {
      lessonId: task.lessonId,
      course: task.course || task.id,
      courseName: task.courseName || task.name,
      round: task.round,
      title: `${task.courseName || task.name}: ${task.round}-Dars`,
      percent: 5,
      currentStage: 'starting',
      currentSlide: 0,
      totalSlides: 10,
      startedAt: new Date().toISOString()
    };
    this.updateRuntimeState('RENDERING');

    const langMeta = {
      id: task.id || task.course,
      name: task.name || task.courseName || 'Jahon tili',
      flag: task.flag || '🌍',
      voice: task.voice,
      native: task.native || '',
      t1: task.t1 || '07:00',
      t2: task.t2 || '19:00'
    };
    const lesson = typeof buildLessonDataAsync === 'function'
      ? await buildLessonDataAsync(langMeta, task.round)
      : buildLessonData(langMeta, task.round);
    const tempDir = path.join(this.workDir, `temp_${lesson.id}`);
    if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });

    const pad3 = String(task.round).padStart(3, '0');
    const lightThumbName = `thumb_light_${langMeta.id}_${pad3}.png`;
    const finalVideoPath = path.join(this.workDir, lesson.renderedFile);
    const finalThumbPath = path.join(this.workDir, lesson.thumbnailFile);
    const lightThumbPath = path.join(this.workDir, lightThumbName);
    let taskSuccess = false;
    let queuedForRetry = false;

    try {
      // 0. Render boshlashdan oldingi qat'iy Drive dublikat tekshiruvi
      if (this.driveSync.hasDriveCredentials()) {
        try {
          const preScan = await this.driveSync.refreshCourseVideoIndex(langMeta.id, LANGUAGES_77, true);
          const existingRemote = preScan && preScan.ok
            ? (preScan.files.get(lesson.renderedFile) || preScan.files.get(`${lesson.id}.mp4`))
            : null;
          const isLegacyExisting = langMeta.id === 'russian'
            ? isLegacyPreStudioProRussianVideo(lesson.renderedFile, existingRemote?.modifiedTime)
            : (isStalePreQuarantinePolyglotVideo(lesson.renderedFile, existingRemote?.modifiedTime) || isLegacyPreStudioProPolyglotVideo(lesson.renderedFile, existingRemote?.modifiedTime));
          if (existingRemote && existingRemote.size >= 2 * 1024 * 1024 && !isLegacyExisting) {
            this.log(`⏭️ [Yakuniy Himoya] ${lesson.renderedFile} Google Drive da allaqachon mavjud (${(existingRemote.size / (1024 * 1024)).toFixed(1)} MB). Render o'tkazib yuborildi!`);
            await this.driveSync.recordCompletedInFirebase(lesson.id, {
              lessonId: lesson.id,
              course: langMeta.id,
              round: task.round,
              renderedFile: lesson.renderedFile,
              driveVideoId: existingRemote.id,
              sizeBytes: existingRemote.size,
              completedAt: existingRemote.modifiedTime || new Date().toISOString()
            }).catch(() => {});
            await this.driveSync.releaseClaimInFirebase(task.lessonId).catch(() => {});
            taskSuccess = true;
            return;
          }
        } catch (preErr) {}
      }

      // 1. Och rangli madaniy muqova
      this.log(`  🎨 Och rangli madaniy muqova tayyorlanmoqda...`);
      this.reportProgress(15, `Muqova yaratilmoqda`);
      await this.slideRenderer.renderThumbnail(lesson, task, finalThumbPath);
      if (fs.existsSync(finalThumbPath) && !fs.existsSync(lightThumbPath)) {
        try { fs.copyFileSync(finalThumbPath, lightThumbPath); } catch (e) {}
      }

      // 2-3. Studio Pro v3 (sub-slayd highlight, 24fps preset medium CRF 19, loudnorm -14 LUFS) + birlashtirish
      this.log(`  🎞️ Studio Pro v3 render va yakuniy video birlashtirilmoqda...`);
      const compileRes = await compileFullStudioLesson({
        lesson,
        langMeta,
        tempDir,
        finalVideoPath,
        slideRenderer: this.slideRenderer,
        audioGenerator: this.audioGen,
        ffmpegPath,
        ffmpegThreads: (this.osProfile && this.osProfile.ffmpegThreads) || 0,
        onProc: (proc) => { this.activeFfmpegProc = proc; },
        checkRunning: async (sIdx, totalSlides) => {
          while (this.isPaused && this.isRunning) {
            this.updateRuntimeState('PAUSED', { currentSlide: sIdx + 1, totalSlides });
            await new Promise(r => setTimeout(r, 1500));
            this.checkControlCommand();
          }
          if (!this.isRunning) throw new Error("Worker to'xtatildi");
        },
        onSlideStart: (sIdx, totalSlides, slide) => {
          const pct = Math.round(20 + (sIdx / totalSlides) * 65);
          if (this.currentTaskInfo) {
            this.currentTaskInfo.percent = pct;
            this.currentTaskInfo.currentStage = 'slide_render';
            this.currentTaskInfo.currentSlide = sIdx + 1;
            this.currentTaskInfo.totalSlides = totalSlides;
            this.currentTaskInfo.message = `Slayd ${sIdx + 1}/${totalSlides} (${slide.layout}) tayyorlanmoqda`;
          }
          this.updateRuntimeState('RENDERING');
          this.log(`  🖼️ Slayd [${sIdx + 1}/${totalSlides}] (${slide.layout}) yaratilmoqda...`);
          this.reportProgress(pct, `Slayd ${sIdx + 1}/${totalSlides} tayyorlanmoqda`);
        }
      });
      this.reportProgress(88, `Video yakunlanmoqda`);

      // 4. Sifat nazorati
      this.log(`  🛡️ Sifat tekshiruvi (AI Quality Inspector)...`);
      this.reportProgress(92, `Sifat tekshirilmoqda`);
      const inspection = await this.inspector.inspectLessonPackage(finalVideoPath, finalThumbPath, lesson);

      if (!inspection.passed) {
        throw new Error(`Sifat tekshiruvidan o'tmadi: ${inspection.issues.join(', ')}`);
      }
      this.log(`  ✨ Sifat 100% tasdiqlandi: Studio Pro 1080p 24fps va Loudnorm Ovoz!`);

      const renderDurationSec = Math.round((Date.now() - startTime) / 1000);
      const videoDurationSec = compileRes.videoDurationSec || Math.round(await this.probeMediaDurationSec(finalVideoPath));
      const slideTimestamps = compileRes.slideTimestamps || [];
      const metaPayload = {
        lessonId: task.lessonId,
        course: task.course,
        courseName: task.courseName,
        round: task.round,
        lessonNumber: task.round,
        title: lesson.title,
        renderedFile: lesson.renderedFile,
        thumbnailFile: lightThumbName,
        verifiedQualityScore: inspection.score,
        renderDurationSec,
        videoDurationSec,
        slideTimestamps,
        curriculumVersion: 3,
        studioPro: true,
        renderedByNode: { id: this.nodeId, name: this.nodeName }
      };

      // 5. MUSTAQIL GOOGLE DRIVE GA JOYLASH (Master server shart emas!)
      if (this.driveSync.hasDriveCredentials()) {
        this.log(`  ☁️ To'g'ridan-to'g'ri 5TB Google Drive ga tartibli papkaga yuklanmoqda...`);
        this.reportProgress(96, `Google Drive (5TB) ga joylanmoqda`);

        try {
          const driveRes = await this.driveSync.publishLessonDirectlyToDrive({
            lessonId: task.lessonId,
            course: task.course,
            round: task.round,
            renderedFile: lesson.renderedFile,
            thumbnailFile: lesson.thumbnailFile,
            lightThumbFile: lightThumbName,
            videoPath: finalVideoPath,
            thumbPath: finalThumbPath,
            lightThumbPath,
            metaPayload,
            catalogList: LANGUAGES_77
          });

          await this.notifyMasterLight({
            ...metaPayload,
            ...driveRes
          });

          // Top-5 tillar uchun avtomatik 30-50s vertikal Short kesish va saqlash
          if (['english', 'russian', 'chinese', 'arabic', 'korean'].includes(langMeta.id)) {
            try {
              const { generateShortFromLesson } = require(resolvePolyglot('polyglot-shorts-generator'));
              if (typeof generateShortFromLesson === 'function') {
                const shortOut = path.join(this.workDir, `short_${langMeta.id}_${pad3}.mp4`);
                const sRes = await generateShortFromLesson(lesson, langMeta, { outputPath: shortOut, slideRenderer: this.slideRenderer, audioGenerator: this.audioGen });
                if (sRes && sRes.videoPath && fs.existsSync(sRes.videoPath)) {
                  await this.driveSync.publishLessonDirectlyToDrive({
                    lessonId: `${lesson.id}-short`,
                    course: task.course,
                    round: task.round,
                    renderedFile: path.basename(sRes.videoPath),
                    videoPath: sRes.videoPath,
                    catalogList: LANGUAGES_77
                  }).catch(() => {});
                }
              }
            } catch (shortErr) {}
          }

          const elapsed = Math.round((Date.now() - startTime) / 1000);
          this.log(`🎉 MUVAFFAQIYAT! ${task.flag} ${task.courseName} ${task.round}-Dars Google Drive (${driveRes.courseFolderName}) ga mustaqil joylandi! (${elapsed}s)`, 'milestone');
          this.reportProgress(100, `Drive'ga joylandi (${elapsed}s)`);
          taskSuccess = true;
        } catch (driveErr) {
          const errMsg = String((driveErr && driveErr.message) || driveErr || '');
          const isQuotaErr = /storageQuotaExceeded|DRIVE_QUOTA_EXCEEDED|quotaExceeded/i.test(errMsg);
          if (isQuotaErr && this.driveSync && typeof this.driveSync.markQuotaExceededCooldown === 'function') {
            this.driveSync.markQuotaExceededCooldown();
            this.log(`🚨 [Google Drive Kvota] Drive xotirasi to'lgan! Video mahalliy navbatga saqlandi va keyingi renderlar pauza qilinadi.`, 'warning');
          } else {
            // Vaqtincha internet uzilsa ham video yo'qolib ketmasligi uchun navbatga saqlash
            this.log(`⚠️ Drive'ga yuklash kechikdi (${errMsg}). Mahalliy navbatga saqlandi.`);
          }
          const qVid = path.join(this.pendingDriveDir, lesson.renderedFile);
          const qLight = path.join(this.pendingDriveDir, lightThumbName);
          fs.renameSync(finalVideoPath, qVid);
          if (fs.existsSync(lightThumbPath)) fs.renameSync(lightThumbPath, qLight);
          fs.writeFileSync(
            path.join(this.pendingDriveDir, `${task.lessonId}.json`),
            JSON.stringify({
              lessonId: task.lessonId,
              course: task.course,
              round: task.round,
              renderedFile: lesson.renderedFile,
              thumbnailFile: lesson.thumbnailFile,
              lightThumbFile: lightThumbName,
              videoPath: qVid,
              lightThumbPath: qLight,
              metaPayload
            }, null, 2),
            'utf8'
          );
          queuedForRetry = true;
          taskSuccess = true;
        }
      } else {
        // Zaxira usuli (agar faqat eski Master rejimida ulangan bo'lsa)
        this.log(`  📤 Master serverga topshirilmoqda...`);
        this.reportProgress(96, `Masterga topshirilmoqda`);
        const videoBase64 = fs.readFileSync(finalVideoPath).toString('base64');
        const thumbBase64 = fs.existsSync(finalThumbPath) ? fs.readFileSync(finalThumbPath).toString('base64') : '';
        const submitRes = await fetch(`${this.masterUrl}/api/cluster/submit-task`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nodeId: this.nodeId,
            lessonId: task.lessonId,
            course: task.course,
            round: task.round,
            renderedFile: lesson.renderedFile,
            thumbnailFile: lesson.thumbnailFile,
            videoBase64,
            thumbBase64,
            renderDurationSec
          })
        });
        const submitJson = await submitRes.json();
        if (!submitJson.accepted) {
          throw new Error(`Master rad etdi: ${submitJson.error || 'Noma\'lum xato'}`);
        }
        taskSuccess = true;
      }
    } finally {
      if (taskSuccess) {
        this.completedTasksCount = (this.completedTasksCount || 0) + 1;
        this.currentTaskInfo = null;
        this.updateRuntimeState('IDLE');
        try { if (fs.existsSync(tempDir)) fs.rmSync(tempDir, { recursive: true, force: true }); } catch (e) {}
      } else {
        await this.driveSync.releaseClaimInFirebase(task.lessonId).catch(() => {});
      }
      if (!queuedForRetry) {
        try { if (fs.existsSync(finalVideoPath)) fs.unlinkSync(finalVideoPath); } catch (e) {}
        try { if (fs.existsSync(finalThumbPath)) fs.unlinkSync(finalThumbPath); } catch (e) {}
        try { if (fs.existsSync(lightThumbPath)) fs.unlinkSync(lightThumbPath); } catch (e) {}
      }
    }
  }

  async checkAndApplyAutoUpdate() {
    try {
      let localCode = 1;
      for (const vf of [path.join(__dirname, 'worker_version.json'), path.join(this.runtimeDir, 'hot_code', 'worker_version.json'), path.join(this.runtimeDir, 'worker_version.json')]) {
        if (fs.existsSync(vf)) {
          try {
            const v = JSON.parse(fs.readFileSync(vf, 'utf8'));
            if ((Number(v.versionCode) || 0) > localCode) localCode = Number(v.versionCode);
          } catch (e) {}
        }
      }

      let remote = null;
      let bundle = null;

      // 1-usul: Master server onlayn bo'lsa undan versiyani tekshirish
      if (this.masterOnline) {
        try {
          const ctrl = new AbortController();
          const t = setTimeout(() => ctrl.abort(), 5000);
          const res = await fetch(`${this.masterUrl}/api/cluster/worker-version`, { signal: ctrl.signal });
          clearTimeout(t);
          if (res.ok) {
            remote = await res.json();
            if (remote.versionCode && remote.versionCode > localCode) {
              const bRes = await fetch(`${this.masterUrl}${remote.bundleUrl || '/api/cluster/worker-scripts-bundle'}`);
              if (bRes.ok) bundle = await bRes.json();
            }
          }
        } catch (e) {}
      }

      // 2-usul: Master uxlayotgan yoki o'chiq bo'lsa — Google Drive (_Cluster_Sync/worker_release.json) dan tekshirish!
      if (!bundle && this.driveSync.hasDriveCredentials()) {
        const driveRel = await this.driveSync.readWorkerReleaseFromDrive().catch(() => null);
        if (driveRel && driveRel.versionCode && driveRel.versionCode > localCode) {
          remote = driveRel;
          bundle = driveRel;
        }
      }

      if (remote && bundle && remote.versionCode && remote.versionCode > localCode && bundle.files) {
        this.log(`[Avto-Yangilanish] Yangi worker versiyasi v${remote.versionName} (${this.masterOnline ? 'Master' : 'Google Drive'} orqali) yuklanmoqda...`, 'milestone');

        const writeBundleToTargetDir = (targetRoot) => {
          for (const [relPath, content] of Object.entries(bundle.files)) {
            const dest = path.join(targetRoot, relPath);
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.writeFileSync(dest, content, 'utf8');
          }
          fs.writeFileSync(path.join(targetRoot, 'worker_version.json'), JSON.stringify({
            versionCode: remote.versionCode,
            versionName: remote.versionName,
            updatedAt: new Date().toISOString()
          }, null, 2), 'utf8');
        };

        let targetUpdateDir = __dirname;
        try {
          writeBundleToTargetDir(__dirname);
        } catch (permErr) {
          // Agar C:\Program Files ichida oddiy foydalanuvchi huquqida ishlayotgan bo'lsa (EPERM), C:\ProgramData\VideoGeneratorCluster\hot_code ga yozamiz!
          targetUpdateDir = path.join(this.runtimeDir, 'hot_code');
          writeBundleToTargetDir(targetUpdateDir);
        }

        if (bundle.driveCredentials && bundle.driveCredentials.clientId && bundle.driveCredentials.tokens) {
          this.driveSync.saveCredentials(bundle.driveCredentials);
        }
        await this.driveSync.syncApiCredentialsWithDrive().catch(() => {});

        this.log(`[Avto-Yangilanish] v${remote.versionName} o'rnatildi! Oynasiz qayta ishga tushirilmoqda...`, 'milestone');
        await this.flushLogsToDrive(true).catch(() => {});
        this.isRunning = false;

        // MUHIM: Meros bo'lib o'tgan stdout/stderr quvurlarini (msedge_crashpad_handler / cloudflared) majburiy uzish,
        // aks holda eski PolyglotClusterWorker.exe da Process.Exited hodisasi kutib qolib qayta yonmaydi!
        const killTreeSafe = (pid) => {
          if (!pid) return;
          try {
            const { execSync } = require('child_process');
            if (process.platform === 'win32') {
              execSync(`taskkill /PID ${pid} /T /F`, { stdio: 'ignore', windowsHide: true });
            } else {
              process.kill(pid, 'SIGKILL');
            }
          } catch (e) {}
        };

        if (this.workerTunnelProcess && this.workerTunnelProcess.pid) {
          killTreeSafe(this.workerTunnelProcess.pid);
        }
        if (this.slideRenderer && this.slideRenderer.browser) {
          try {
            const bProc = typeof this.slideRenderer.browser.process === 'function' ? this.slideRenderer.browser.process() : null;
            const bPid = bProc && bProc.pid;
            await this.slideRenderer.close().catch(() => {});
            if (bPid) killTreeSafe(bPid);
          } catch (e) {}
        }
        if (this.workerHttpServer) { try { this.workerHttpServer.close(); } catch (e) {} }

        if (process.env.POLYGLOT_TRAY_HOST === '1') {
          // Host (VideoGeneratorClusterHost / PolyglotClusterWorker) kod 42 ni kutadi va o'zi yagona nusxani qayta yoqadi
          setTimeout(() => process.exit(42), 500);
        } else {
          // Mustaqil CLI rejimda ishlayotganda zaxira watchdog + qayta ishga tushirish
          try {
            const checkPort = this.workerPort || 3100;
            const nodeBin = process.execPath;
            const scriptArgs = JSON.stringify(process.argv.slice(1));
            const workCwd = __dirname;
            const watchdogJs = `setTimeout(async()=>{try{const r=await fetch('http://127.0.0.1:${checkPort}/health');if(r.ok)process.exit(0);}catch(e){}const {spawn}=require('child_process');const c=spawn(${JSON.stringify(nodeBin)},${scriptArgs},{cwd:${JSON.stringify(workCwd)},detached:true,stdio:'ignore',windowsHide:true});c.unref();process.exit(0);},4500);`;
            const wd = spawn(nodeBin, ['-e', watchdogJs], {
              cwd: workCwd,
              detached: true,
              stdio: 'ignore',
              windowsHide: true
            });
            wd.unref();
          } catch (e) {}

          setTimeout(() => {
            try {
              const child = spawn(process.execPath, process.argv.slice(1), {
                cwd: __dirname,
                detached: true,
                stdio: 'ignore',
                windowsHide: true
              });
              child.unref();
            } catch (e) {}
            process.exit(0);
          }, 600);
        }
        await new Promise(r => setTimeout(r, 6000));
      }
    } catch (e) {
      await this.recordWorkerError('self_update_error', e, { stage: 'auto_update' });
    }
  }

  async start() {
    // 0. Dublikat (2-3 ta parallel worker) jarayonlar ochilib ketmasligi uchun 127.0.0.1:3100 ni tekshiramiz
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1500);
      const existing = await fetch('http://127.0.0.1:3100/health', { signal: ctrl.signal });
      clearTimeout(t);
      if (existing && existing.ok) {
        const ej = await existing.json().catch(() => null);
        if (ej && ej.ok && ej.nodeId) {
          console.log(`[Single-Instance] ${ej.nodeId} (:3100) allaqachon faol ishlamoqda — dublikat worker jarayoni to'xtatildi (kod: 43).`);
          process.exit(43);
          return;
        }
      }
    } catch (e) {}

    this.isRunning = true;
    this.log(`🚀 Mustaqil Polyglot Klaster Worker v${this.workerVersion} ishga tushdi!`, 'milestone');
    this.updateRuntimeState('IDLE');
    this.startWorkerNetworkService();

    // 1. Darhol Drive Nodes/ va Logs/ ga o'zimizni qayd etamiz (brauzer xatosi bo'lsa ham telefonda va Masterda ko'rinishi shart!)
    await this.sendHeartbeat('INITIALIZING').catch(() => {});
    await this.flushLogsToDrive(true).catch(() => {});

    setInterval(() => {
      if (this.isRunning) {
        this.checkControlCommand();
        const currentStatus = this.browserInitError ? 'BROWSER_ERROR' : (this.isPaused ? 'PAUSED' : (this.currentTaskInfo ? 'RENDERING' : 'IDLE'));
        this.sendHeartbeat(currentStatus).catch(() => {});
        this.flushLogsToDrive(false).catch(() => {});
      }
    }, 8000);

    // 2. Brauzer (Edge/Chrome/WebView2) ishga tushirish — xato bersa ham jarayon o'chmaydi, avto-yangilanish va qayta urinish davom etadi
    this.slideRenderer = new PolyglotSlideRenderer();
    this.audioGen = new PolyglotAudioGenerator();
    try {
      await this.slideRenderer.init();
      this.browserInitError = null;
      this.log('✅ Slayd render brauzeri tayyor (Edge/Chrome/WebView2)', 'milestone');
    } catch (browserErr) {
      this.browserInitError = browserErr.message;
      this.log(`❌ [Brauzer Xatosi] ${browserErr.message}`, 'error');
      await this.sendHeartbeat('BROWSER_ERROR').catch(() => {});
      await this.flushLogsToDrive(true).catch(() => {});
    }

    // Ishga tushganda darhol Drive API Vault dan yangi Drive/YouTube/Gemini tokenlarni tekshiramiz (Masterga bog'liq emas!)
    if (this.driveSync.hasDriveCredentials()) {
      await this.driveSync.syncApiCredentialsWithDrive(false, this.nodeName).catch(() => {});
      this.lastApiCredsSyncAt = Date.now();
    }

    // Master bilan 1 marta ixtiyoriy bog'lanish (Master o'chiq bo'lsa ham kutib qolmaydi!)
    await this.trySyncWithMaster(true);
    if (!this.masterOnline && this.driveSync.hasDriveCredentials()) {
      this.log("☁️ [Avtonom Rejim] Master hozir oflayn — Worker to'g'ridan-to'g'ri 5TB Google Drive bilan ishlaydi!", 'milestone');
    }

    await this.sendHeartbeat(this.browserInitError ? 'BROWSER_ERROR' : 'IDLE').catch(() => {});
    await this.flushLogsToDrive(true).catch(() => {});

    while (this.isRunning) {
      try {
        this.checkControlCommand();
        if (this.isPaused) {
          this.updateRuntimeState('PAUSED');
          await new Promise(r => setTimeout(r, 2000));
          continue;
        }

        await this.trySyncWithMaster(false);
        if (Date.now() - this.lastApiCredsSyncAt > 300000) {
          this.lastApiCredsSyncAt = Date.now();
          const apiRes = await this.driveSync.syncApiCredentialsWithDrive(false, this.nodeName).catch(() => null);
          if (apiRes && (apiRes.updatedGDrive || apiRes.updatedYouTube || apiRes.updatedGemini)) {
            const parts = [];
            if (apiRes.updatedGDrive) parts.push('Google Drive');
            if (apiRes.updatedYouTube) parts.push('YouTube');
            if (apiRes.updatedGemini) parts.push('Gemini');
            this.log(`🔑 [Drive API Vault] Drive'dan yangilangan kalitlar qo'llandi: ${parts.join(', ')}`, 'milestone');
          }
        }
        await this.checkAndApplyAutoUpdate();

        if (this.browserInitError) {
          if (Date.now() - this.lastBrowserRetryAt > 30000) {
            this.lastBrowserRetryAt = Date.now();
            try {
              await this.slideRenderer.init();
              this.browserInitError = null;
              this.log('✅ Brauzer qayta ishga tushirildi, render boshlanmoqda!', 'milestone');
              await this.sendHeartbeat('IDLE').catch(() => {});
              await this.flushLogsToDrive(true).catch(() => {});
            } catch (retryErr) {
              this.browserInitError = retryErr.message;
            }
          }
          await new Promise(r => setTimeout(r, 5000));
          continue;
        }

        const task = await this.claimTask();
        if (task) {
          await this.executeTask(task);
        } else {
          this.updateRuntimeState('IDLE', { message: "Navbatda vazifalar kutilmoqda..." });
          this.reportProgress(0, `Navbatda vazifalar kutilmoqda...`);
          await new Promise(r => setTimeout(r, 8000));
        }
      } catch (err) {
        this.log(`❌ Ish bajarishda xatolik: ${err.message}`, 'error');
        await new Promise(r => setTimeout(r, 8000));
      }
    }
  }

  async stop(reason = 'manual') {
    if (this._isStopping) return;
    this._isStopping = true;
    this.isRunning = false;
    this.updateRuntimeState('STOPPED', { stopReason: reason });
    this.log(`🛑 Worker toza yopilmoqda (${reason})...`);
    if (this.activeFfmpegProc) {
      try { this.activeFfmpegProc.kill('SIGKILL'); } catch (e) {}
      this.activeFfmpegProc = null;
    }
    if (this.currentTaskInfo && this.currentTaskInfo.lessonId && this.driveSync) {
      try { await this.driveSync.releaseClaimInFirebase(this.currentTaskInfo.lessonId); } catch (e) {}
    }
    if (this.workerTunnelProcess) {
      try { this.workerTunnelProcess.kill(); } catch (e) {}
    }
    if (this.workerHttpServer) {
      try { this.workerHttpServer.close(); } catch (e) {}
    }
    if (this.slideRenderer) {
      try { await this.slideRenderer.close(); } catch (e) {}
    }
    try {
      const pidFile = path.join(__dirname, 'worker.pid');
      if (fs.existsSync(pidFile)) fs.unlinkSync(pidFile);
    } catch (e) {}
    process.exit(0);
  }
}

if (require.main === module) {
  if (process.argv.includes('--diagnose')) {
    (async () => {
      const diag = {
        timestamp: new Date().toISOString(),
        pid: process.pid,
        runtimeDir: RUNTIME_DATA_DIR,
        installMainDir: INSTALL_MAIN_DIR,
        osKey: null,
        osLabel: null,
        writableOk: false,
        writableError: null,
        driveAuthOk: false,
        driveError: null,
        browserOk: false,
        browserError: null,
        ffmpegOk: false,
        ffmpegPath,
        ffmpegError: null,
        port3100Busy: false,
        activeNode: null
      };

      try {
        const osProf = getClusterOsProfile(INSTALL_MAIN_DIR);
        diag.osKey = osProf.osKey || null;
        diag.osLabel = osProf.osLabel || os.release();
      } catch (e) {}

      // 1. Writable probe
      try {
        fs.mkdirSync(RUNTIME_DATA_DIR, { recursive: true });
        const testFile = path.join(RUNTIME_DATA_DIR, `.diag_write_${process.pid}.tmp`);
        fs.writeFileSync(testFile, 'ok', 'utf8');
        fs.unlinkSync(testFile);
        diag.writableOk = true;
      } catch (e) {
        diag.writableError = e.message;
      }

      // 2. Google Drive auth probe
      try {
        const ds = new ClusterDriveSync({
          workerDir: RUNTIME_DATA_DIR,
          seedDir: INSTALL_MAIN_DIR,
          log: () => {}
        });
        if (!ds.hasDriveCredentials()) {
          diag.driveError = 'Google Drive hisob ma\'lumotlari (.gdrive_worker_creds.json) topilmadi';
        } else {
          const tok = await ds.getValidAccessToken();
          if (tok) {
            diag.driveAuthOk = true;
          } else {
            diag.driveError = 'Drive access_token olinmadi';
          }
        }
      } catch (e) {
        diag.driveError = e.message;
      }

      // 3. Browser init/close probe
      const sr = new PolyglotSlideRenderer();
      try {
        await sr.init();
        diag.browserOk = true;
      } catch (e) {
        diag.browserError = e.message;
      } finally {
        try { await sr.close(); } catch (ce) {}
      }

      // 4. FFmpeg version probe (no rendering!)
      try {
        const { execFileSync } = require('child_process');
        execFileSync(ffmpegPath, ['-version'], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, timeout: 8000 });
        diag.ffmpegOk = true;
      } catch (e) {
        diag.ffmpegError = e.message;
      }

      // 5. Port 3100 probe
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), 1200);
        const res = await fetch('http://127.0.0.1:3100/health', { signal: ctrl.signal });
        clearTimeout(t);
        if (res && res.ok) {
          const j = await res.json().catch(() => null);
          if (j && j.ok) {
            diag.port3100Busy = true;
            diag.activeNode = j.nodeId || j.nodeName || 'active';
          }
        }
      } catch (e) {}

      console.log('DIAGNOSE_JSON:' + JSON.stringify(diag));
      const okAll = diag.writableOk && diag.driveAuthOk && diag.browserOk && diag.ffmpegOk;
      process.exit(okAll ? 0 : 1);
    })().catch((err) => {
      console.log('DIAGNOSE_JSON:' + JSON.stringify({ fatalError: err.message }));
      process.exit(1);
    });
  } else {
    let masterUrl = 'http://127.0.0.1:3000';
    let nodeName = os.hostname();
    let explicitCourse = null;

    process.argv.forEach(arg => {
      if (arg.startsWith('--master=')) masterUrl = arg.split('=')[1];
      if (arg.startsWith('--name=')) nodeName = arg.split('=')[1];
      if (arg.startsWith('--course=')) explicitCourse = arg.split('=')[1];
    });

    const worker = new ClusterWorkerNode(masterUrl, nodeName, explicitCourse);
    worker.start().catch(err => {
      console.error("Worker fatal:", err);
      process.exit(1);
    });
  }
}

module.exports = { ClusterWorkerNode };
