/**
 * Neo AI Admin Serverless API (Vercel Node.js Function)
 * - Cookie-based HMAC-SHA256 authentication (default login: admin / admin; override via Vercel Env Vars)
 * - Firebase RTDB discovery for live Master/Hetzner tunnel URL
 * - Strict SSRF-safe allowlisted proxy for live monitoring endpoints
 */
const crypto = require('crypto');

const COOKIE_NAME = 'neo_admin_session';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const FIREBASE_DISCOVERY_URL = process.env.FIREBASE_DISCOVERY_URL
  || 'https://imposing-ring-429007-n7-default-rtdb.firebaseio.com/cluster/master.json';

const ALLOWED_PROXY_PREFIXES = [
  '/api/youtube/channel',
  '/api/youtube/analytics',
  '/api/youtube/shorts-status',
  '/api/youtube/watchdog-status',
  '/api/youtube/schedule',
  '/api/youtube/polyglot/schedule',
  '/api/youtube/schedule/daemon/toggle',
  '/api/youtube/upload-now/',
  '/api/youtube/polyglot/upload/',
  '/api/youtube/auth/url',
  '/api/gdrive/status',
  '/api/gdrive/auth-url',
  '/api/mobile/storage-status',
  '/api/mobile/logs',
  '/api/mobile/version',
  '/api/mobile/render-status',
  '/api/telegram/status',
  '/api/telegram/test-post',
  '/api/telegram/backfill-recent',
  '/api/cluster/nodes',
  '/api/cluster/status',
  '/api/cluster/logs',
  '/api/cluster/node-assign',
  '/api/cluster/sync-now'
];

function getCreds() {
  const user = process.env.ADMIN_USER || 'admin';
  const pass = process.env.ADMIN_PASS || 'admin';
  const secret = process.env.ADMIN_SESSION_SECRET || `neo-ai-hmac-v1-${pass}-${user}`;
  return {
    user,
    pass,
    secret,
    usingDefaultCreds: user === 'admin' && pass === 'admin'
  };
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function signToken(username, secret) {
  const payload = Buffer.from(JSON.stringify({ u: username, exp: Date.now() + SESSION_TTL_MS })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token, secret) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!safeEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed || !parsed.u || Date.now() > Number(parsed.exp || 0)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

function isSecureReq(req) {
  return String(req.headers['x-forwarded-proto'] || '').includes('https');
}

function setSessionCookie(req, res, token) {
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
  ];
  if (isSecureReq(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req, res) {
  const parts = [`${COOKIE_NAME}=`, 'HttpOnly', 'Path=/', 'SameSite=Lax', 'Max-Age=0'];
  if (isSecureReq(req)) parts.push('Secure');
  res.setHeader('Set-Cookie', parts.join('; '));
}

function isValidPublicHttpsUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '::1' ||
    h.endsWith('.local') ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h)
  ) {
    return null;
  }
  return u.origin;
}

function isAllowedPath(p) {
  if (!p || typeof p !== 'string' || !p.startsWith('/api/') || p.includes('..')) return false;
  const clean = p.split('?')[0];
  return ALLOWED_PROXY_PREFIXES.some((prefix) => (prefix.endsWith('/') ? clean.startsWith(prefix) : clean === prefix));
}

async function readBodyJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) return JSON.parse(req.body);
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; if (data.length > 100000) req.destroy(); });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const creds = getCreds();
  const url = new URL(req.url, 'https://neo-ai.local');
  const action = url.searchParams.get('action') || 'me';

  if (action === 'login' && req.method === 'POST') {
    const body = await readBodyJson(req);
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    if (safeEqual(username, creds.user) && safeEqual(password, creds.pass)) {
      const token = signToken(username, creds.secret);
      setSessionCookie(req, res, token);
      return res.status(200).json({
        ok: true,
        user: username,
        usingDefaultCreds: creds.usingDefaultCreds,
        defaultMasterUrl: process.env.MASTER_API_URL || ''
      });
    }
    return res.status(401).json({ ok: false, error: 'Login yoki parol noto\'g\'ri' });
  }

  if (action === 'logout' && req.method === 'POST') {
    clearSessionCookie(req, res);
    return res.status(200).json({ ok: true });
  }

  const cookies = parseCookies(req.headers.cookie);
  const session = verifyToken(cookies[COOKIE_NAME], creds.secret);

  if (action === 'me') {
    return res.status(200).json({
      authenticated: Boolean(session),
      user: session?.u || null,
      usingDefaultCreds: creds.usingDefaultCreds,
      defaultMasterUrl: process.env.MASTER_API_URL || ''
    });
  }

  if (!session) {
    return res.status(401).json({ ok: false, error: 'Avtorizatsiya talab qilinadi' });
  }

  if (action === 'discover') {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(FIREBASE_DISCOVERY_URL, { signal: ctrl.signal });
      if (!r.ok) return res.status(502).json({ ok: false, error: `Firebase HTTP ${r.status}` });
      const data = await r.json();
      return res.status(200).json({
        ok: true,
        status: data?.status || 'UNKNOWN',
        masterCloudUrl: data?.masterCloudUrl || '',
        updatedAt: data?.updatedAt || null,
        targetCourse: data?.targetCourse || null
      });
    } catch (err) {
      return res.status(502).json({ ok: false, error: err.message });
    } finally {
      clearTimeout(timer);
    }
  }

  if (action === 'proxy') {
    const targetPath = url.searchParams.get('path') || '';
    const masterParam = url.searchParams.get('master') || process.env.MASTER_API_URL || '';
    const origin = isValidPublicHttpsUrl(masterParam);
    if (!origin) {
      return res.status(400).json({ ok: false, error: 'Faqat ommaviy HTTPS Master/Hetzner URL ruxsat etiladi.' });
    }
    if (!isAllowedPath(targetPath)) {
      return res.status(403).json({ ok: false, error: `Ruxsat etilmagan API yo'li: ${targetPath}` });
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const fetchOpts = {
        method: req.method === 'POST' ? 'POST' : 'GET',
        headers: { 'Accept': 'application/json' },
        signal: ctrl.signal
      };
      if (fetchOpts.method === 'POST') {
        const body = await readBodyJson(req);
        fetchOpts.headers['Content-Type'] = 'application/json';
        fetchOpts.body = JSON.stringify(body);
      }
      const upstream = await fetch(`${origin}${targetPath}`, fetchOpts);
      const text = await upstream.text();
      res.status(upstream.status);
      res.setHeader('Content-Type', upstream.headers.get('content-type') || 'application/json; charset=utf-8');
      return res.send(text);
    } catch (err) {
      return res.status(502).json({ ok: false, error: `Master serverga ulanib bo'lmadi: ${err.message}` });
    } finally {
      clearTimeout(timer);
    }
  }

  return res.status(400).json({ ok: false, error: 'Noma\'lum action' });
};
