// main/auto_startup_runner.js
// Master kompyuter o'chib yonsa ham faqat markaziy server.js ni avtomatik tiklovchi nazoratchi
// ESLATMA: Master kompyuterda lokal video render (continuous_render_worker.js / ffmpeg) ISHLATILMAYDI!

const { spawn, execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const net = require('net');

const MAIN_DIR = __dirname;
const LOG_FILE = path.join(MAIN_DIR, 'startup_supervisor.log');

function log(msg) {
  const line = `[${new Date().toLocaleString('uz-UZ')}] [Supervisor] ${msg}`;
  console.log(line);
  try {
    fs.appendFileSync(LOG_FILE, line + '\n', 'utf8');
  } catch (e) {}
}

function checkPort3000Listening() {
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      try { socket.destroy(); } catch (e) {}
      resolve(val);
    };
    socket.setTimeout(1500);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
    socket.connect(3000, '127.0.0.1');
  });
}

let lastSpawnPid = 0;
let lastSpawnAtMs = 0;

function isPidAlive(pid) {
  if (!pid || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return false; }
}

async function ensureServerRunning() {
  const listening = await checkPort3000Listening();
  if (listening) return;
  if (isPidAlive(lastSpawnPid) && (Date.now() - lastSpawnAtMs < 120000)) {
    return;
  }

  log("🚀 server.js (port 3000) ishga tushirilmoqda...");
  const outLog = fs.openSync(path.join(MAIN_DIR, 'server_autostart.log'), 'a');
  const serverProcess = spawn(process.execPath || 'node', ['server.js'], {
    cwd: MAIN_DIR,
    detached: true,
    stdio: ['ignore', outLog, outLog],
    windowsHide: true
  });
  lastSpawnPid = serverProcess.pid || 0;
  lastSpawnAtMs = Date.now();
  serverProcess.unref();
  log(`✅ server.js ishga tushdi (PID: ${serverProcess.pid})`);
}

log("==================================================");
log("🤖 Master Server Startup Xizmati Ishga Tushdi (Faqat server.js, lokal render o'chiq)!");
log("==================================================");

ensureServerRunning();

setInterval(() => {
  ensureServerRunning().catch(() => {});
}, 30000);
