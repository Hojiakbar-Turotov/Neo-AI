#!/usr/bin/env node
// main/cluster/cluster-cli.js
// Polyglot Klaster Worker Terminal CLI Boshqaruv Dasturi
// Yordamchi kompyuterlarda terminal yopilsa ham fonda to'xtovsiz ishlashni ta'minlaydi.

if (process.platform === 'win32') {
  try {
    const { execSync } = require('child_process');
    execSync('chcp 65001 > nul', { stdio: 'ignore' });
  } catch (e) {}
}

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn } = require('child_process');

const PID_FILE = path.join(__dirname, 'worker.pid');
const STATE_FILE = path.join(__dirname, 'worker_runtime_state.json');
const CONTROL_FILE = path.join(__dirname, 'worker_control.json');
const LOG_FILE = path.join(__dirname, 'worker_render_audit.log');
const ID_FILE = path.join(__dirname, '.worker_node_id');

function isPidRunning(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return false;
  }
}

function getRunningPid() {
  if (fs.existsSync(PID_FILE)) {
    try {
      const pid = parseInt(fs.readFileSync(PID_FILE, 'utf8').trim(), 10);
      if (isPidRunning(pid)) return pid;
    } catch (e) {}
  }
  return null;
}

function formatDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}s ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function drawProgressBar(percent, length = 20) {
  const p = Math.max(0, Math.min(100, percent || 0));
  const filled = Math.round((p / 100) * length);
  const empty = length - filled;
  return `[${'█'.repeat(filled)}${'░'.repeat(empty)}] ${p}%`;
}

// 1. START BUYRUG'I
async function cmdStart(args) {
  const currentPid = getRunningPid();
  if (currentPid) {
    console.log(`\n⚠️  Klaster Worker allaqachon fonda ishlamoqda! (PID: ${currentPid})`);
    console.log(`👉 Holatni ko'rish: cluster status`);
    console.log(`👉 To'xtatish:      cluster stop\n`);
    return;
  }

  let masterUrl = 'http://127.0.0.1:3000';
  let nodeName = os.hostname();

  // Argumentlarni tahlil qilish
  args.forEach(arg => {
    if (arg.startsWith('--master=')) masterUrl = arg.split('=')[1];
    if (arg.startsWith('--name=')) nodeName = arg.split('=')[1];
  });

  console.log(`\n===============================================================`);
  console.log(`  🚀 POLYGLOT KLASTER WORKER - ISHGA TUSHIRILMOQDA`);
  console.log(`===============================================================`);
  console.log(`  💻 Kompyuter Nomi:  ${nodeName}`);
  console.log(`  🌐 Master Serveri:  ${masterUrl} (Master o'chiq bo'lsa ham mustaqil ishlaydi)`);
  console.log(`  ☁️ Bulutli Sinxron: 5TB Google Drive + Firebase RTDB (Avtonom)`);
  console.log(`---------------------------------------------------------------`);

  // Nazorat buyrug'ini tozalash (agar avval stop bo'lgan bo'lsa)
  try {
    fs.writeFileSync(CONTROL_FILE, JSON.stringify({ command: 'start', timestamp: Date.now() }), 'utf8');
  } catch (e) {}

  const workerScript = path.resolve(__dirname, 'worker_engine.js');
  const spawnArgs = [workerScript, `--master=${masterUrl}`, `--name=${nodeName}`];

  const errLog = fs.openSync(path.join(__dirname, 'worker_error.log'), 'a');
  const outLog = fs.openSync(path.join(__dirname, 'worker_stdout.log'), 'a');

  // 100% Yashirin va ajratilgan (Detached) fonda ishga tushirish
  const child = spawn(process.execPath, spawnArgs, {
    cwd: __dirname,
    detached: true,
    stdio: ['ignore', outLog, errLog],
    windowsHide: true
  });

  child.unref();

  const pid = child.pid;
  fs.writeFileSync(PID_FILE, String(pid), 'utf8');

  console.log(`  ✅ Muvaffaqiyatli ishga tushdi! (Jarayon PID: ${pid})`);
  console.log(`  🛡️ Rejim: TO'LIQ FONDA (Detached Background Daemon)`);
  console.log(`---------------------------------------------------------------`);
  console.log(`  💡 TERMINALNI BEMALOL YOPIB YUBORISHINGIZ MUMKIN!`);
  console.log(`     Dastur fonda to'xtovsiz Ingliz tili darslarini render qiladi.`);
  console.log(`\n  Boshqaruv buyruqlari:`);
  console.log(`     cluster status   - Ishlayotganini va dars progressini ko'rish`);
  console.log(`     cluster pause    - Vaqtinchalik tanaffus qilish (pauza)`);
  console.log(`     cluster resume   - Tanaffusdan keyin davom ettirish`);
  console.log(`     cluster stop     - Worker faoliyatini to'xtatish`);
  console.log(`     cluster logs     - Jonli render loglarini kuzatish\n`);
}

// 2. STATUS BUYRUG'I
async function cmdStatus() {
  const pid = getRunningPid();
  console.log(`\n===============================================================`);
  console.log(`  📊 POLYGLOT KLASTER WORKER - JORIY HOLAT`);
  console.log(`===============================================================`);

  if (!pid) {
    console.log(`  🔴 Holati:              TO'XTATILGAN (STOPPED / OFFLINE)`);
    console.log(`  💡 Ishga tushirish uchun: cluster start`);
    console.log(`===============================================================\n`);
    return;
  }

  let state = null;
  if (fs.existsSync(STATE_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    } catch (e) {}
  }

  const isPaused = state && state.isPaused;
  const statusBadge = isPaused
    ? '⏸️  TANAFFUSDA (PAUSED)'
    : (state && state.currentTask ? '🟢 ISHLAYAPTI (RENDERING)' : '💤 KUTILMOQDA (IDLE)');

  console.log(`  Holat:                  ${statusBadge}`);
  console.log(`  Jarayon (PID):          ${pid}`);
  console.log(`  Kompyuter (Node):       ${state?.nodeName || os.hostname()} (${state?.nodeId || 'Aniqlanmoqda'})`);
  console.log(`  Master Server:          ${state?.masterUrl || 'Ulanmoqda...'}`);
  console.log(`  Jami Tayyorlangan:      ${state?.completedTasksCount || 0} ta dars`);

  if (state && state.currentTask) {
    const t = state.currentTask;
    console.log(`---------------------------------------------------------------`);
    console.log(`  🎯 Joriy Vazifa:        ${t.title || t.lessonId}`);
    console.log(`  🖼️ Slayd Progressi:     ${t.currentSlide || 1}/${t.totalSlides || 10}-slayd`);
    console.log(`  📈 Dars Jarayoni:       ${drawProgressBar(t.percent || 0)}`);
    console.log(`  💬 Bosqich:             ${t.message || 'Ishlanmoqda'}`);
  } else {
    console.log(`---------------------------------------------------------------`);
    console.log(`  🎯 Joriy Vazifa:        Navbatdagi Ingliz tili darsi kutilmoqda`);
  }

  const memFreeMB = Math.round(os.freemem() / (1024 * 1024));
  const memTotalGB = (os.totalmem() / (1024 * 1024 * 1024)).toFixed(1);
  console.log(`---------------------------------------------------------------`);
  console.log(`  ⚡ Tizim Resurslari:     RAM: ${memFreeMB}MB bo'sh / ${memTotalGB}GB jami`);
  console.log(`  🕒 Oxirgi Signal:       ${state?.updatedAt ? new Date(state.updatedAt).toLocaleTimeString('uz-UZ') : 'Hozir'}`);
  console.log(`===============================================================\n`);
}

// 3. PAUSE BUYRUG'I
async function cmdPause() {
  const pid = getRunningPid();
  if (!pid) {
    console.log(`\n❌ Worker ishlamayapti. Ishga tushirish: cluster start\n`);
    return;
  }

  fs.writeFileSync(CONTROL_FILE, JSON.stringify({ command: 'pause', timestamp: Date.now() }), 'utf8');
  console.log(`\n⏸️  Klaster Worker tanaffusga olindi (Pauza).`);
  console.log(`   Jarayon fonda saqlanib turadi, lekin yangi render qilinmaydi.`);
  console.log(`   👉 Qayta davom ettirish uchun: cluster resume\n`);
}

// 4. RESUME BUYRUG'I
async function cmdResume() {
  const pid = getRunningPid();
  if (!pid) {
    console.log(`\n❌ Worker ishlamayapti. Ishga tushirish: cluster start\n`);
    return;
  }

  fs.writeFileSync(CONTROL_FILE, JSON.stringify({ command: 'resume', timestamp: Date.now() }), 'utf8');
  console.log(`\n▶️  Klaster Worker faoliyati qayta davom ettirildi!`);
  console.log(`   👉 Holatni ko'rish uchun: cluster status\n`);
}

// 5. STOP BUYRUG'I
async function cmdStop() {
  const pid = getRunningPid();
  if (!pid) {
    console.log(`\nℹ️  Klaster Worker allaqachon to'xtatilgan.\n`);
    if (fs.existsSync(PID_FILE)) try { fs.unlinkSync(PID_FILE); } catch (e) {}
    return;
  }

  console.log(`\n⏹️  Klaster Worker to'xtatilmoqda (PID: ${pid})...`);
  fs.writeFileSync(CONTROL_FILE, JSON.stringify({ command: 'stop', timestamp: Date.now() }), 'utf8');

  // Jarayon yopilishini 3 soniyagacha kutish
  let stopped = false;
  for (let i = 0; i < 6; i++) {
    await new Promise(r => setTimeout(r, 500));
    if (!isPidRunning(pid)) {
      stopped = true;
      break;
    }
  }

  // Agar yopilmagan bo'lsa majburiy to'xtatish
  if (!stopped) {
    try {
      process.kill(pid, 'SIGKILL');
    } catch (e) {}
  }

  if (fs.existsSync(PID_FILE)) try { fs.unlinkSync(PID_FILE); } catch (e) {}

  console.log(`✅ Klaster Worker to'liq to'xtatildi.\n`);
}

// 6. LOGS BUYRUG'I
async function cmdLogs(count = 25) {
  console.log(`\n===============================================================`);
  console.log(`  📜 KLASTER WORKER JONLI LOGLARI (Oxirgi ${count} ta yozuv)`);
  console.log(`  (Loglarni yopish uchun: Ctrl + C. Worker fonda ishlashda davom etadi)`);
  console.log(`===============================================================\n`);

  if (!fs.existsSync(LOG_FILE)) {
    console.log(`  [Hozircha audit log fayli mavjud emas]\n`);
    return;
  }

  const content = fs.readFileSync(LOG_FILE, 'utf8');
  const lines = content.trim().split('\n').filter(Boolean);
  const tail = lines.slice(-count);

  tail.forEach(line => console.log('  ' + line));
  console.log(`\n===============================================================\n`);
}

// Asosiy CLI router
async function main() {
  const args = process.argv.slice(2);
  const command = (args[0] || 'status').toLowerCase();
  const subArgs = args.slice(1);

  switch (command) {
    case 'start':
      await cmdStart(subArgs);
      break;
    case 'status':
    case 'info':
    case 'check':
      await cmdStatus();
      break;
    case 'pause':
    case 'wait':
      await cmdPause();
      break;
    case 'resume':
    case 'unpause':
    case 'continue':
      await cmdResume();
      break;
    case 'stop':
    case 'kill':
      await cmdStop();
      break;
    case 'log':
    case 'logs':
      const num = parseInt(subArgs[0], 10) || 25;
      await cmdLogs(num);
      break;
    case 'help':
    case '--help':
    case '-h':
      console.log(`
Polyglot Klaster Worker CLI (Buyruqlar ro'yxati):
  cluster start [--master=<url>] [--name=<name>]   Worker'ni fonda ishga tushirish
  cluster status                                  Joriy holat va progressni tekshirish
  cluster pause                                   Render jarayonini tanaffusga olish
  cluster resume                                  Tanaffusdan keyin davom ettirish
  cluster stop                                    Worker'ni to'xtatish
  cluster logs [soni]                             Oxirgi loglarni ko'rish
`);
      break;
    default:
      console.log(`\nNoma'lum buyruq: "${command}". Yordam uchun: cluster help\n`);
      await cmdStatus();
      break;
  }
}

main().catch(err => {
  console.error("\n❌ CLI Xatolik:", err.message);
  process.exit(1);
});
