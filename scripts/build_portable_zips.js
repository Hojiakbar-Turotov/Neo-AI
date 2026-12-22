'use strict';
/**
 * Builds two clean, secret-free portable ZIP packages inside www/downloads/:
 *  1. Neo-AI-Cluster-Portable.zip (Windows + Linux cross-platform render worker)
 *  2. Neo-AI-Hetzner-VPS-Pack.zip (Ubuntu 22.04/24.04 Hetzner Master + Worker setup)
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const NEO_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_ROOT = path.resolve(NEO_ROOT, '..');
const DOWNLOADS_DIR = path.join(NEO_ROOT, 'www', 'downloads');
fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

function copyDirClean(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const name = entry.name;
    if (/secret|token|\.env$|gdrive_worker_creds|monitoring_logs|node_modules|^output$|^temp/i.test(name)) {
      continue;
    }
    const sPath = path.join(src, name);
    const dPath = path.join(dest, name);
    if (entry.isDirectory()) {
      copyDirClean(sPath, dPath);
    } else if (entry.isFile() && /\.(js|json|md|txt|sh|bat|ps1)$/i.test(name)) {
      fs.copyFileSync(sPath, dPath);
    }
  }
}

function zipDir(srcDir, outZip) {
  if (fs.existsSync(outZip)) fs.unlinkSync(outZip);
  const psCmd = `Compress-Archive -Path "${srcDir}\\*" -DestinationPath "${outZip}" -CompressionLevel Optimal -Force`;
  execFileSync('powershell.exe', ['-NoProfile', '-Command', psCmd], { stdio: 'inherit' });
}

function buildClusterPortable(tmpBase) {
  const stage = path.join(tmpBase, 'cluster_portable');
  fs.mkdirSync(stage, { recursive: true });

  copyDirClean(path.join(NEO_ROOT, 'studio', 'cluster'), path.join(stage, 'cluster'));
  copyDirClean(path.join(NEO_ROOT, 'studio', 'polyglot'), path.join(stage, 'polyglot'));
  const pkgSrc = path.join(NEO_ROOT, 'studio', 'package.json');
  if (fs.existsSync(pkgSrc)) fs.copyFileSync(pkgSrc, path.join(stage, 'package.json'));

  const winBat = [
    '@echo off',
    'chcp 65001 >nul',
    'title Neo AI Cluster Worker (Portable)',
    'cd /d "%~dp0"',
    'if not exist "node_modules" (',
    '  echo [1/2] Bogliqliklar o\'rnatilmoqda (npm install)...',
    '  call npm install --omit=dev',
    ')',
    'set "NODE_NAME=%COMPUTERNAME%"',
    'set /p CUSTOM_NAME="Tugun nomi (Enter = %NODE_NAME%): "',
    'if not "%CUSTOM_NAME%"=="" set "NODE_NAME=%CUSTOM_NAME%"',
    'echo [2/2] Neo AI Worker ishga tushirilmoqda: %NODE_NAME%',
    'node cluster\\worker_engine.js --name="%NODE_NAME%"',
    'pause'
  ].join('\r\n');
  fs.writeFileSync(path.join(stage, 'Start_Worker_Windows.bat'), winBat, 'utf8');

  const linuxSh = [
    '#!/usr/bin/env bash',
    'set -e',
    'cd "$(dirname "$0")"',
    'if [ ! -d "node_modules" ]; then',
    '  echo "[1/2] Installing dependencies..."',
    '  npm install --omit=dev',
    'fi',
    'NODE_NAME="${1:-$(hostname)}"',
    'echo "[2/2] Starting Neo AI Cluster Worker: $NODE_NAME"',
    'exec node cluster/worker_engine.js --name="$NODE_NAME"'
  ].join('\n');
  fs.writeFileSync(path.join(stage, 'start_worker_linux.sh'), linuxSh, 'utf8');

  const readme = [
    'NEO AI — PORTATIV KLASTER WORKER PAKETI',
    '======================================',
    '',
    'Talablar:',
    '  - Node.js 20 LTS (https://nodejs.org)',
    '  - FFmpeg (PATH ichida)',
    '  - Google Chrome yoki Microsoft Edge (Windows) / Chromium (Linux)',
    '',
    'Windows da ishga tushirish:',
    '  1. ZIP ni oching (masalan C:\\NeoAI-Worker)',
    '  2. Start_Worker_Windows.bat ni ishga tushiring',
    '  3. Google Drive tokenlar uchun .env yoki Admin paneldagi Master URL ni sozlang',
    '',
    'Linux / macOS da ishga tushirish:',
    '  chmod +x start_worker_linux.sh',
    '  ./start_worker_linux.sh Mening-Kompyuterim',
    '',
    'DIQQAT: Ushbu paketda hech qanday maxfiy token yoki API kalit mavjud emas.'
  ].join('\r\n');
  fs.writeFileSync(path.join(stage, 'README.txt'), readme, 'utf8');

  const outZip = path.join(DOWNLOADS_DIR, 'Neo-AI-Cluster-Portable.zip');
  zipDir(stage, outZip);
  return outZip;
}

function buildHetznerPack(tmpBase) {
  const stage = path.join(tmpBase, 'hetzner_pack');
  fs.mkdirSync(stage, { recursive: true });

  const masterSh = [
    '#!/usr/bin/env bash',
    '# Neo AI Master Server + Worker — Hetzner VPS (Ubuntu 22.04 / 24.04) 1-Command Setup',
    'set -euo pipefail',
    '',
    'REPO_URL="${1:-https://github.com/Hojiakbar-Turotov/Neo-AI.git}"',
    'APP_DIR="/opt/neo-ai"',
    'DOMAIN="${2:-}"',
    '',
    'echo "=== [1/5] Tizim paketlari, FFmpeg va Chromium o\'rnatilmoqda ==="',
    'export DEBIAN_FRONTEND=noninteractive',
    'apt-get update -qq',
    'apt-get install -y -qq curl git ffmpeg ca-certificates gnupg ufw fonts-liberation fonts-noto-color-emoji fonts-dejavu-core \\',
    '  chromium-browser || apt-get install -y -qq chromium || true',
    '',
    'echo "=== [2/5] Node.js 20 LTS o\'rnatilmoqda ==="',
    'if ! command -v node >/dev/null 2>&1; then',
    '  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -',
    '  apt-get install -y -qq nodejs',
    'fi',
    '',
    'echo "=== [3/5] Neo AI repozitoriy yuklanmoqda ==="',
    'if [ -d "$APP_DIR/.git" ]; then',
    '  git -C "$APP_DIR" pull --ff-only',
    'else',
    '  git clone --depth=1 "$REPO_URL" "$APP_DIR"',
    'fi',
    'cd "$APP_DIR/studio"',
    'npm install --omit=dev',
    'if [ ! -f ".env" ] && [ -f ".env.example" ]; then cp .env.example .env; fi',
    '',
    'echo "=== [4/5] systemd xizmatlari sozlanmoqda ==="',
    'cp -f "$APP_DIR/studio/cluster/worker_engine.js" "$APP_DIR/studio/cluster/worker_engine.js"',
    'cat >/etc/systemd/system/neo-ai-master.service <<EOF',
    '[Unit]',
    'Description=Neo AI Master Server (Port 3000)',
    'After=network.target',
    '[Service]',
    'Type=simple',
    'WorkingDirectory=/opt/neo-ai/studio',
    'EnvironmentFile=-/opt/neo-ai/studio/.env',
    'ExecStart=/usr/bin/node /opt/neo-ai/studio/server.js',
    'Restart=always',
    'RestartSec=5',
    '[Install]',
    'WantedBy=multi-user.target',
    'EOF',
    '',
    'cat >/etc/systemd/system/neo-ai-worker.service <<EOF',
    '[Unit]',
    'Description=Neo AI Hetzner Render Worker',
    'After=network.target neo-ai-master.service',
    '[Service]',
    'Type=simple',
    'WorkingDirectory=/opt/neo-ai/studio',
    'EnvironmentFile=-/opt/neo-ai/studio/.env',
    'ExecStart=/usr/bin/node /opt/neo-ai/studio/cluster/worker_engine.js --name=HETZNER_$(hostname)',
    'Restart=always',
    'RestartSec=10',
    '[Install]',
    'WantedBy=multi-user.target',
    'EOF',
    'systemctl daemon-reload',
    'systemctl enable --now neo-ai-master.service',
    '',
    'echo "=== [5/5] Firewall & Caddy HTTPS (ixtiyoriy domen) ==="',
    'ufw allow OpenSSH || true',
    'ufw allow 80/tcp || true',
    'ufw allow 443/tcp || true',
    'if [ -n "$DOMAIN" ]; then',
    '  apt-get install -y -qq caddy',
    '  printf "%s {\\n  reverse_proxy 127.0.0.1:3000\\n}\\n" "$DOMAIN" >/etc/caddy/Caddyfile',
    '  systemctl reload caddy || systemctl restart caddy',
    '  echo "HTTPS tayyor: https://$DOMAIN"',
    'fi',
    'echo "Tayyor! .env va OAuth JSON fayllarini /opt/neo-ai/studio/ ga joylab:"',
    'echo "  systemctl restart neo-ai-master && systemctl enable --now neo-ai-worker"'
  ].join('\n');
  fs.writeFileSync(path.join(stage, 'setup-hetzner-master.sh'), masterSh, 'utf8');

  const existingWorkerSh = path.join(WORKSPACE_ROOT, 'scripts', 'setup-hetzner-worker.sh');
  if (fs.existsSync(existingWorkerSh)) {
    let wSh = fs.readFileSync(existingWorkerSh, 'utf8');
    wSh = wSh.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, 'https://api.yourdomain.uz');
    fs.writeFileSync(path.join(stage, 'setup-hetzner-worker.sh'), wSh, 'utf8');
  }

  fs.writeFileSync(path.join(stage, 'Caddyfile.example'), 'api.yourdomain.uz {\n  encode gzip\n  reverse_proxy 127.0.0.1:3000\n}\n', 'utf8');

  const envEx = path.join(NEO_ROOT, 'studio', '.env.example');
  if (fs.existsSync(envEx)) fs.copyFileSync(envEx, path.join(stage, '.env.example'));

  fs.writeFileSync(path.join(stage, 'README.txt'), [
    'NEO AI — HETZNER VPS JOYLASHTIRISH PAKETI',
    '=========================================',
    '',
    'Tavsiya etilgan server: Hetzner Cloud CX32 (4 vCPU, 8 GB RAM, 80 GB NVMe, Ubuntu 24.04)',
    '',
    '1. Serverga SSH bilan kiring:',
    '   ssh root@SERVER_IP',
    '',
    '2. 1 buyruq bilan o\'rnating (domen bilan):',
    '   bash setup-hetzner-master.sh https://github.com/Hojiakbar-Turotov/Neo-AI.git api.yourdomain.uz',
    '',
    '3. /opt/neo-ai/studio/ ichiga .env va OAuth JSON fayllaringizni yuklang (GitHub\'ga EMAS!).',
    '   systemctl restart neo-ai-master',
    '   systemctl enable --now neo-ai-worker',
    '',
    '4. Vercel loyihangiz Environment Variables bo\'limiga qo\'shing:',
    '   MASTER_API_URL=https://api.yourdomain.uz'
  ].join('\r\n'), 'utf8');

  const outZip = path.join(DOWNLOADS_DIR, 'Neo-AI-Hetzner-VPS-Pack.zip');
  zipDir(stage, outZip);
  return outZip;
}

const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'neo_zips_'));
try {
  const z1 = buildClusterPortable(tmpBase);
  const z2 = buildHetznerPack(tmpBase);
  console.log('OK:', path.basename(z1), fs.statSync(z1).size, 'bytes');
  console.log('OK:', path.basename(z2), fs.statSync(z2).size, 'bytes');
} finally {
  try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch {}
}
