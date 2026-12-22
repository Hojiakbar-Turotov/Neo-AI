// main/cluster/firebase_cluster_coordinator.js
// Global Klaster uchun Firebase va Bulutli Aloqa Koordinatori
// Yordamchi kompyuterlar dunyoning istalgan joyidan Master serverga avtomatik ulanishini ta'minlaydi.

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const os = require('os');

const CONFIG_FILE = path.join(__dirname, 'firebase_cluster_config.json');

function getLiveLocalIp() {
  try {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal && !iface.address.startsWith('169.254')) {
          return `http://${iface.address}:3000`;
        }
      }
    }
  } catch (e) {}
  return 'http://127.0.0.1:3000';
}

function getLiveCloudTunnelUrl() {
  try {
    const pubFile = path.join(__dirname, '..', 'public_url.json');
    if (fs.existsSync(pubFile)) {
      const data = JSON.parse(fs.readFileSync(pubFile, 'utf8'));
      const urlVal = data.cloudUrl || data.url;
      if (urlVal && urlVal.startsWith('https://')) return urlVal;
    }
  } catch (e) {}

  try {
    const logPath = path.join(__dirname, '..', 'cloudflared.log');
    if (fs.existsSync(logPath)) {
      const content = fs.readFileSync(logPath, 'utf8');
      const matches = content.match(/https:\/\/[a-zA-Z0-9-]+\.trycloudflare\.com/g);
      if (matches && matches.length > 0) {
        return matches[matches.length - 1];
      }
    }
  } catch (e) {}
  return 'https://transform-paul-sum-monitors.trycloudflare.com';
}

class FirebaseClusterCoordinator {
  constructor() {
    this.config = this.loadConfig();
    this.cachedMasterUrl = null;
    this.lastLookupTime = 0;
  }

  loadConfig() {
    const defaults = {
      projectId: "imposing-ring-429007-n7",
      firebaseDatabaseUrl: "https://imposing-ring-429007-n7-default-rtdb.firebaseio.com",
      cloudTunnelUrl: "https://vancouver-winning-cheaper-delivered.trycloudflare.com",
      localWifiUrl: getLiveLocalIp(),
      ntfyHubUrl: "https://ntfy.sh/turktili_studio_hub_b933057927",
      targetCourse: "chinese",
      activeQueue: "sequential_chinese"
    };

    if (fs.existsSync(CONFIG_FILE)) {
      try {
        const fileData = JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
        return { ...defaults, ...fileData };
      } catch (e) {}
    }

    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    } catch (e) {}
    return defaults;
  }

  saveConfig(updates) {
    this.config = { ...this.config, ...updates };
    try {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify(this.config, null, 2), 'utf8');
    } catch (e) {}
  }

  // 1. Master Server tomonidan o'z holatini e'lon qilish (Presence Announcement)
  async publishMasterPresence(data = {}) {
    const liveLocal = getLiveLocalIp();
    const liveCloud = getLiveCloudTunnelUrl() || this.config.cloudTunnelUrl;

    const payload = {
      status: "ONLINE",
      masterLocalUrl: liveLocal,
      masterCloudUrl: liveCloud,
      targetCourse: data.targetCourse || this.config.targetCourse || "chinese",
      activeTasksCount: data.activeTasksCount || 0,
      activeNodesCount: data.activeNodesCount || 0,
      updatedAt: new Date().toISOString(),
      timestamp: Date.now()
    };

    // Mahalliy konfiguratsiyani yangilash
    this.saveConfig(payload);

    // 1-Kanal: Firebase Realtime Database REST orqali yangilash
    try {
      if (this.config.firebaseDatabaseUrl && (!this._fbDisabledUntil || Date.now() >= this._fbDisabledUntil)) {
        const ok = await this.httpPostJson(`${this.config.firebaseDatabaseUrl}/cluster/master.json`, payload);
        if (ok === false) {
          this._fbDisabledUntil = Date.now() + 30 * 60 * 1000;
        }
      }
    } catch (ignored) {}

    // 2-Kanal: Global ntfy Relay orqali barcha nodelarga bildirish
    try {
      if (this.config.ntfyHubUrl) {
        await this.httpPostJson(this.config.ntfyHubUrl, {
          topic: "turktili_studio_hub_b933057927",
          title: "Master Online",
          message: JSON.stringify({ type: 'master_url', url: liveCloud, localUrl: liveLocal }),
          tags: ["computer", "cloud"]
        });
      }
    } catch (ignored) {}

    return payload;
  }

  async fetchUrlFromNtfy() {
    try {
      const res = await this.httpGetJson('https://ntfy.sh/turktili_studio_hub_b933057927/json?poll=1');
      if (res && res.message) {
        const parsed = JSON.parse(res.message);
        return parsed.url || parsed.cloudUrl || null;
      }
    } catch (e) {}
    return null;
  }

  // 2. Yordamchi kompyuter (Worker) uchun eng tezkor va ishchi Master URL ni aniqlash
  async resolveWorkingMasterUrl(preferredUrl = null) {
    const now = Date.now();
    if (this.cachedMasterUrl && (now - this.lastLookupTime < 15000)) {
      return this.cachedMasterUrl;
    }

    const candidateUrls = [];
    if (preferredUrl) candidateUrls.push(preferredUrl);

    // 1-QADAM: Firebase Realtime Database dan dinamik o'qish (eng ishonchli bulut koordinatori)
    try {
      if (this.config.firebaseDatabaseUrl) {
        const remoteData = await this.httpGetJson(`${this.config.firebaseDatabaseUrl}/cluster/master.json`);
        if (remoteData) {
          if (remoteData.masterLocalUrl) candidateUrls.push(remoteData.masterLocalUrl);
          if (remoteData.masterCloudUrl) candidateUrls.push(remoteData.masterCloudUrl);
        }
      }
    } catch (ignored) {}

    // 2-QADAM: ntfy.sh dan tekshirish
    try {
      const ntfyUrl = await this.fetchUrlFromNtfy();
      if (ntfyUrl) candidateUrls.push(ntfyUrl);
    } catch (ignored) {}

    // 3-QADAM: Mahalliy IP va localhost
    if (this.config.localWifiUrl) candidateUrls.push(this.config.localWifiUrl);
    candidateUrls.push('http://127.0.0.1:3000');
    if (this.config.cloudTunnelUrl) candidateUrls.push(this.config.cloudTunnelUrl);

    const uniqueCandidates = [...new Set(candidateUrls.filter(Boolean))];

    // Har bir nomzod manzilni tezkor tekshirish (1500ms timeout)
    for (const url of uniqueCandidates) {
      const cleanUrl = url.replace(/\/$/, '');
      const isAlive = await this.pingMasterUrl(cleanUrl);
      if (isAlive) {
        this.cachedMasterUrl = cleanUrl;
        this.lastLookupTime = now;
        return cleanUrl;
      }
    }

    const fallback = preferredUrl || this.config.localWifiUrl || 'http://127.0.0.1:3000';
    this.cachedMasterUrl = fallback;
    return fallback;
  }

  async pingMasterUrl(baseUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 2500);
      const res = await fetch(`${baseUrl}/api/cluster/worker-version`, { signal: controller.signal });
      clearTimeout(timeout);
      return res.status === 200;
    } catch (e) {
      return false;
    }
  }

  httpPostJson(urlString, data) {
    return new Promise((resolve, reject) => {
      try {
        const u = new URL(urlString);
        const postData = JSON.stringify(data);
        const isHttps = u.protocol === 'https:';
        const client = isHttps ? https : http;

        const req = client.request({
          hostname: u.hostname,
          port: u.port || (isHttps ? 443 : 80),
          path: u.pathname + u.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(postData)
          },
          timeout: 4000
        }, res => {
          res.on('data', () => {});
          res.on('end', () => resolve(res.statusCode !== 404 && res.statusCode !== 401));
        });

        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
        req.write(postData);
        req.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  httpGetJson(urlString) {
    return new Promise((resolve, reject) => {
      try {
        const u = new URL(urlString);
        const isHttps = u.protocol === 'https:';
        const client = isHttps ? https : http;

        const req = client.get({
          hostname: u.hostname,
          port: u.port || (isHttps ? 443 : 80),
          path: u.pathname + u.search,
          timeout: 4000
        }, res => {
          let body = '';
          res.on('data', d => body += d);
          res.on('end', () => {
            try {
              resolve(JSON.parse(body));
            } catch (e) {
              resolve(null);
            }
          });
        });

        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
      } catch (err) {
        reject(err);
      }
    });
  }
}

module.exports = {
  FirebaseClusterCoordinator,
  coordinator: new FirebaseClusterCoordinator()
};
