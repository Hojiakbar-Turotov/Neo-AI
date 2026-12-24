// main/network_manager.js
// Wi-Fi va Internet orqali avtomatik ulanish, dinamik IP aniqlash va Cloudflare Tunnel menejeri

const os = require('os');
const dgram = require('dgram');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');

const UDP_PORT = 41234;
const RENDEZVOUS_TOPIC = 'turktili_studio_hub_b933057927';
const RENDEZVOUS_URL = `https://ntfy.sh/${RENDEZVOUS_TOPIC}`;
const CLOUDFLARED_PATH = path.join(__dirname, 'cloudflared.exe');
const PUBLIC_URL_FILE = path.join(__dirname, 'public_url.json');

class NetworkManager {
  constructor(httpPort = 3000, onLog = console.log) {
    this.httpPort = httpPort;
    this.onLog = onLog;
    let initialCloud = '';
    try {
      if (fs.existsSync(PUBLIC_URL_FILE)) {
        const pData = JSON.parse(fs.readFileSync(PUBLIC_URL_FILE, 'utf8'));
        if (pData.cloudUrl) initialCloud = pData.cloudUrl;
      }
    } catch (e) {}
    this.cloudUrl = initialCloud;
    this.fallbackCloudUrl = initialCloud;
    this.udpSocket = null;
    this.cloudProcess = null;
    this.beaconTimer = null;
    this.rendezvousTimer = null;
    this.tunnelHealthTimer = null;
    this.consecutiveTunnelFailures = 0;
    this.isStopping = false;
    this.onTunnelUpdated = null;
    this.currentLocalIp = this.getPrimaryLocalIp();
  }

  // Barcha mavjud lokal IPv4 manzillarni olish (127.0.0.1 va virtual adapterlar filtrlangan)
  getLocalIps() {
    const interfaces = os.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          // 169.254.x.x (APIPA) larni chetlab o'tamiz
          if (!iface.address.startsWith('169.254.')) {
            ips.push({ name, address: iface.address });
          }
        }
      }
    }
    return ips;
  }

  // Eng asosiy LAN/Wi-Fi manzilni tanlash (192.168.x.x yoki 10.x.x.x)
  getPrimaryLocalIp() {
    const ips = this.getLocalIps();
    if (ips.length === 0) return '127.0.0.1';

    // 192.168.137.x bu Windows Mobile Hotspot, agar boshqa 192.168.x yoki 10.x bo'lsa uni afzal ko'ramiz
    const preferred = ips.find(i => 
      !i.address.startsWith('192.168.137.') && 
      (i.address.startsWith('192.168.') || i.address.startsWith('10.') || i.address.startsWith('172.'))
    );
    if (preferred) return preferred.address;

    return ips[0].address;
  }

  getLocalUrl() {
    return `http://${this.getPrimaryLocalIp()}:${this.httpPort}`;
  }

  getConnectionInfo() {
    const localIp = this.getPrimaryLocalIp();
    return {
      app: 'turk_tili_studio',
      localIp: localIp,
      port: this.httpPort,
      localUrl: `http://${localIp}:${this.httpPort}`,
      cloudUrl: this.cloudUrl,
      updatedAt: new Date().toISOString(),
      timestamp: Date.now()
    };
  }

  // 1. UDP Discovery & Beacon Broadcaster
  startUdpDiscovery() {
    try {
      this.udpSocket = dgram.createSocket({ type: 'udp4', reuseAddr: true });

      this.udpSocket.on('error', (err) => {
        this.onLog(`⚠️ [UDP Discovery] Xatolik: ${err.message}`);
      });

      this.udpSocket.on('message', (msg, rinfo) => {
        const text = msg.toString().trim();
        let isDiscover = text.includes('TURK_TILI_DISCOVER');
        try {
          const json = JSON.parse(text);
          if (json.type === 'TURK_TILI_DISCOVER') isDiscover = true;
        } catch (e) {}

        if (isDiscover) {
          this.onLog(`📡 [UDP Discovery] Telefon so'rovi qabul qilindi (${rinfo.address}:${rinfo.port}). Javob yuborilmoqda...`);
          const info = this.getConnectionInfo();
          info.type = 'TURK_TILI_OFFER';
          const resp = Buffer.from(JSON.stringify(info));
          this.udpSocket.send(resp, 0, resp.length, rinfo.port, rinfo.address);
        }
      });

      this.udpSocket.bind(UDP_PORT, () => {
        try {
          this.udpSocket.setBroadcast(true);
          this.onLog(`📡 [UDP Discovery] Port ${UDP_PORT} da avtomatik Wi-Fi qidiruv tinglanmoqda.`);
        } catch (e) {}
      });

      // Har 3 soniyada Wi-Fi tarmog'iga beacon signal yuborish
      this.beaconTimer = setInterval(() => {
        try {
          if (!this.udpSocket) return;
          const info = this.getConnectionInfo();
          info.type = 'TURK_TILI_BEACON';
          const msg = Buffer.from(JSON.stringify(info));
          this.udpSocket.send(msg, 0, msg.length, UDP_PORT, '255.255.255.255');
        } catch (e) {}
      }, 3000);

    } catch (err) {
      this.onLog(`⚠️ [UDP Discovery] Ishga tushirishda xatolik: ${err.message}`);
    }
  }

  // 2. Cloudflare Tunnel orqali Internet orqali ulanish imkoniyati
  startCloudTunnel() {
    if (!fs.existsSync(CLOUDFLARED_PATH)) {
      this.onLog(`⚠️ [Cloud Tunnel] cloudflared.exe topilmadi. Faqat lokal Wi-Fi ishlaydi.`);
      return;
    }

    this.onLog(`🌐 [Cloud Tunnel] Cloudflare xavfsiz internet tunneli ishga tushirilmoqda...`);

    const args = ['tunnel', '--protocol', 'http2', '--url', `http://127.0.0.1:${this.httpPort}`];
    this.cloudProcess = spawn(CLOUDFLARED_PATH, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });

    const handleData = (chunk) => {
      const text = chunk.toString();
      // https://xxxx.trycloudflare.com manzilini olamiz
      const match = text.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/);
      if (match && match[0]) {
        const changed = (this.cloudUrl !== match[0]);
        this.cloudUrl = match[0];
        this.fallbackCloudUrl = match[0];
        this.onLog(`🚀 [Cloud Tunnel] Doimiy internet manzili faol: ${this.cloudUrl}`);
        fs.writeFileSync(PUBLIC_URL_FILE, JSON.stringify(this.getConnectionInfo(), null, 2), 'utf8');
        this.publishRendezvous();
        if (changed && typeof this.onTunnelUpdated === 'function') {
          try { this.onTunnelUpdated(this.getConnectionInfo()); } catch (e) {}
        }
      }
    };

    this.cloudProcess.stdout.on('data', handleData);
    this.cloudProcess.stderr.on('data', handleData);

    this.cloudProcess.on('exit', (code) => {
      this.cloudProcess = null;
      if (this.isStopping) return;
      this.onLog(`⚠️ [Cloud Tunnel] Jarayon to'xtadi (kod: ${code}). 5 soniyadan keyin qayta tiklanadi...`);
      setTimeout(() => this.startCloudTunnel(), 5000);
    });
  }

  verifyTunnelHealth() {
    if (!this.cloudUrl || !this.cloudProcess) return;
    const req = https.get(`${this.cloudUrl}/api/mobile/version`, { timeout: 8000 }, (res) => {
      res.resume();
      if (res.statusCode === 200) {
        this.consecutiveTunnelFailures = 0;
      } else {
        this.consecutiveTunnelFailures++;
      }
    });
    const onFail = () => {
      this.consecutiveTunnelFailures++;
      if (this.consecutiveTunnelFailures >= 3 && this.cloudProcess) {
        this.consecutiveTunnelFailures = 0;
        this.onLog(`🔄 [Cloud Tunnel] Eskirgan tunnel (${this.cloudUrl}) javob bermadi — qayta ishga tushirilmoqda...`);
        try { this.cloudProcess.kill(); } catch (e) {}
      }
    };
    req.on('timeout', () => { req.destroy(); onFail(); });
    req.on('error', onFail);
  }

  // 3. Bulutli Rendezvous markaziga (ntfy.sh) joriy lokal va internet manzillarni e'lon qilish
  publishRendezvous() {
    try {
      const info = this.getConnectionInfo();
      const payload = JSON.stringify(info);

      const req = https.request(RENDEZVOUS_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Title': 'Turk Tili Studio Connection Hub',
          'Tags': 'satellite,computer'
        }
      }, (res) => {
        // muvaffaqiyatli jo'natildi
      });

      req.on('error', (err) => {
        // internet vaqtincha bo'lmasa xato chiqarmaydi
      });

      req.write(payload);
      req.end();
    } catch (e) {}
  }

  // 4. Doimiy monitoring va heartbeat
  startMonitoring() {
    this.startUdpDiscovery();
    this.startCloudTunnel();

    // Har 45 soniyada Rendezvous yangilab turish va Wi-Fi IP o'zgarishini kuzatish
    this.rendezvousTimer = setInterval(() => {
      const newIp = this.getPrimaryLocalIp();
      if (newIp !== this.currentLocalIp) {
        this.onLog(`🔄 [Wi-Fi o'zgardi] Yangi lokal IP: ${newIp} (avval: ${this.currentLocalIp})`);
        this.currentLocalIp = newIp;
      }
      this.publishRendezvous();
    }, 45000);

    // Har 3 daqiqada Cloudflare tunnel jonli ekanini tekshirish
    this.tunnelHealthTimer = setInterval(() => {
      try { this.verifyTunnelHealth(); } catch (e) {}
    }, 180000);

    // Dastlabki e'lon
    setTimeout(() => this.publishRendezvous(), 3000);
  }

  stop() {
    this.isStopping = true;
    if (this.beaconTimer) clearInterval(this.beaconTimer);
    if (this.rendezvousTimer) clearInterval(this.rendezvousTimer);
    if (this.tunnelHealthTimer) clearInterval(this.tunnelHealthTimer);
    if (this.udpSocket) {
      try { this.udpSocket.close(); } catch (e) {}
    }
    if (this.cloudProcess) {
      try { this.cloudProcess.kill(); } catch (e) {}
    }
  }
}

module.exports = { NetworkManager, RENDEZVOUS_TOPIC, RENDEZVOUS_URL };
