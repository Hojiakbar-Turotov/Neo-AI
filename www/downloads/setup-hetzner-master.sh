#!/usr/bin/env bash
# ==============================================================================
# Neo AI — Hetzner CX23 24/7 Master Control Server (Ubuntu 24.04 / 26.04)
# Faqat 24/7 boshqaruv va nazorat serveri (YouTube scheduler, Watchdog,
# Telegram bot, Shorts, Drive Token Vault, Admin API, Cluster koordinatori).
# Og'ir video render esa klaster kompyuterlarda qoladi!
# ==============================================================================
set -euo pipefail

DOMAIN="${1:-}"
REPO_URL="${2:-https://github.com/Hojiakbar-Turotov/Neo-AI.git}"
APP_DIR="/opt/neo-ai"

if [ -z "$DOMAIN" ]; then
  PUB_IP="$(curl -fsSL https://api.ipify.org || hostname -I | awk '{print $1}')"
  DOMAIN="${PUB_IP//./-}.sslip.io"
fi

echo "================================================================"
echo "  NEO AI 24/7 MASTER SERVER O'RNATILMOQDA"
echo "  HTTPS Manzil: https://${DOMAIN}"
echo "  Papka:        ${APP_DIR}/studio"
echo "================================================================"

export DEBIAN_FRONTEND=noninteractive

echo "[1/6] Tizim paketlari, FFmpeg, UFW va Caddy o'rnatilmoqda..."
apt-get update -qq
apt-get install -y -qq curl git ffmpeg ca-certificates gnupg ufw caddy

echo "[2/6] Node.js 20 LTS tekshirilmoqda..."
if ! command -v node >/dev/null 2>&1; then
  mkdir -p /etc/apt/keyrings
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg --yes
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_20.x nodistro main" >/etc/apt/sources.list.d/nodesource.list
  apt-get update -qq
  apt-get install -y -qq nodejs
fi
echo "  Node: $(node -v) | npm: $(npm -v)"

echo "[3/6] Neo AI repozitoriy yuklanmoqda..."
if [ -d "${APP_DIR}/.git" ]; then
  git -C "${APP_DIR}" pull --ff-only
else
  git clone --depth=1 "${REPO_URL}" "${APP_DIR}"
fi

cd "${APP_DIR}/studio"
mkdir -p output
npm install --omit=dev --no-audit --no-fund

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

cat >"${APP_DIR}/studio/public_url.json" <<EOF
{
  "cloudUrl": "https://${DOMAIN}",
  "url": "https://${DOMAIN}",
  "updatedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
}
EOF

echo "[4/6] systemd 24/7 xizmati sozlanmoqda (neo-ai-master.service)..."
cat >/etc/systemd/system/neo-ai-master.service <<EOF
[Unit]
Description=Neo AI 24/7 Master Control Server (Port 3000)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=${APP_DIR}/studio
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=-${APP_DIR}/studio/.env
ExecStart=/usr/bin/node ${APP_DIR}/studio/server.js
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable neo-ai-master.service
systemctl restart neo-ai-master.service

echo "[5/6] Caddy avtomatik HTTPS sozlanmoqda (https://${DOMAIN})..."
cat >/etc/caddy/Caddyfile <<EOF
${DOMAIN} {
  encode gzip
  reverse_proxy 127.0.0.1:3000
}
EOF
systemctl enable caddy
systemctl restart caddy

echo "[6/6] Firewall (UFW: 22, 80, 443) ochilmoqda..."
ufw allow OpenSSH >/dev/null 2>&1 || true
ufw allow 80/tcp >/dev/null 2>&1 || true
ufw allow 443/tcp >/dev/null 2>&1 || true
ufw --force enable >/dev/null 2>&1 || true

sleep 4
echo "================================================================"
echo "  TAYYOR! Neo AI 24/7 Master Server ishga tushdi!"
echo "  HTTPS URL:   https://${DOMAIN}"
echo "  Xizmat:      systemctl status neo-ai-master --no-pager"
echo "  Jonli log:   journalctl -u neo-ai-master -f"
echo "  Tekshiruv:   curl -s https://${DOMAIN}/api/youtube/shorts-status"
echo "================================================================"
curl -s http://127.0.0.1:3000/api/youtube/shorts-status || true
echo ""
