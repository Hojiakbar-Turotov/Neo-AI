/**
 * Neo AI Admin Dashboard Controller
 * Connects to /api/admin (Vercel Serverless Auth + SSRF-safe Proxy) + static snapshot fallback
 */

const LS_MASTER = 'neo_admin_master_url';
const state = {
  user: null,
  tab: 'monitoring',
  snapshot: null,
  live: null,
  masterUrl: localStorage.getItem(LS_MASTER) || '',
  logFilter: 'all',
  logQuery: '',
  autoRefresh: false,
  autoTimer: null
};

const loginView = document.getElementById('login-view');
const dashView = document.getElementById('dashboard-view');
const loginForm = document.getElementById('login-form');
const loginError = document.getElementById('login-error');
const content = document.getElementById('adm-content');
const livePill = document.getElementById('live-pill');
const warnBanner = document.getElementById('default-creds-banner');
const dialog = document.getElementById('admin-dialog');
const dialogTitle = document.getElementById('admin-dialog-title');
const dialogBody = document.getElementById('admin-dialog-body');

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showDialog(title, html) {
  dialogTitle.textContent = title;
  dialogBody.innerHTML = html;
  dialog.showModal();
}

function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('uz-UZ');
}

async function apiProxy(path, method = 'GET', body = null) {
  if (!state.masterUrl) return null;
  const qs = new URLSearchParams({ action: 'proxy', master: state.masterUrl, path });
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (method === 'POST') {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body || {});
  }
  const r = await fetch(`/api/admin?${qs.toString()}`, opts);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

async function loadSnapshot() {
  const r = await fetch('/data/admin_snapshot.json', { cache: 'no-store' });
  state.snapshot = await r.json();
}

async function tryRefreshLive() {
  if (!state.masterUrl) {
    state.live = null;
    livePill.className = 'pill pill-amber';
    livePill.textContent = 'Snapshot';
    return;
  }
  try {
    const [channel, analytics, shorts, watchdog, gdrive, mobileLogs, clusterNodes, clusterLogs, mobileVer] = await Promise.all([
      apiProxy('/api/youtube/channel').catch(() => null),
      apiProxy('/api/youtube/analytics').catch(() => null),
      apiProxy('/api/youtube/shorts-status').catch(() => null),
      apiProxy('/api/youtube/watchdog-status').catch(() => null),
      apiProxy('/api/gdrive/status').catch(() => null),
      apiProxy('/api/mobile/logs').catch(() => null),
      apiProxy('/api/cluster/nodes').catch(() => null),
      apiProxy('/api/cluster/logs').catch(() => null),
      apiProxy('/api/mobile/version').catch(() => null)
    ]);
    const gotAny = Boolean(channel || shorts || watchdog || gdrive || clusterNodes);
    if (gotAny) {
      state.live = { channel, analytics, shorts, watchdog, gdrive, mobileLogs, clusterNodes, clusterLogs, mobileVer, at: new Date().toISOString() };
      livePill.className = 'pill pill-green';
      livePill.textContent = '● Jonli Ulangan';
    } else {
      state.live = null;
      livePill.className = 'pill pill-red';
      livePill.textContent = 'Master Oflayn';
    }
  } catch {
    state.live = null;
    livePill.className = 'pill pill-red';
    livePill.textContent = 'Master Oflayn';
  }
}

function getMetrics() {
  const s = state.snapshot || {};
  const l = state.live || {};
  return {
    generatedAt: l.at || s.generatedAt,
    isLive: Boolean(state.live),
    youtube: {
      channelName: l.channel?.title || s.youtube?.channelName || '@hojiakbarturatov',
      subscribers: Number(l.channel?.subscriberCount ?? s.youtube?.subscribers ?? 0),
      totalViews: Number(l.channel?.viewCount ?? s.youtube?.totalViews ?? 0),
      totalVideos: Number(l.channel?.videoCount ?? s.youtube?.totalVideos ?? 0),
      analytics365: l.analytics?.last365 || s.youtube?.analytics365 || { views: 0, watchHours: 0, yppGoalHours: 3000, yppPct: 0, netSubs: 0 },
      analytics28: l.analytics?.last28 || s.youtube?.analytics28 || { views: 0, watchHours: 0, netSubs: 0 }
    },
    shorts: (l.shorts && l.shorts.success) ? l.shorts : (s.shorts || { dailyLimit: 3, uploadedToday: 0, totalPublishedShorts: 0, recentShorts: [] }),
    watchdog: l.watchdog || s.watchdog || { verifiedCount: 0, requeuedCount: 0, pendingCount: 0, failedPermanentCount: 0 },
    gdrive: l.gdrive ? {
      account: l.gdrive.account || s.gdrive?.account,
      connected: Boolean(l.gdrive.isConnected),
      usedText: l.gdrive.storage?.usageFormatted || s.gdrive?.usedText,
      percent: Number(l.gdrive.storage?.percent ?? s.gdrive?.percent ?? 0),
      backedUpCount: Number(l.gdrive.backedUpCount ?? s.gdrive?.backedUpCount ?? 0)
    } : (s.gdrive || {}),
    tokens: s.tokens || {},
    schedules: s.schedules || { turkish: {}, russian: {}, polyglot: {}, recentPublished: [] },
    telegram: s.telegram || { recentPosts: [], donateLinks: {} },
    mobileApp: l.mobileVer ? { ...(s.mobileApp || {}), version: l.mobileVer.version, versionCode: l.mobileVer.versionCode } : (s.mobileApp || { version: '6.4.0', versionCode: 63, features: [] }),
    nodes: Array.isArray(l.clusterNodes?.nodes) ? l.clusterNodes.nodes : (Array.isArray(l.clusterNodes) ? l.clusterNodes : (s.cluster?.nodes || [])),
    events: [
      ...(Array.isArray(l.mobileLogs?.logs) ? l.mobileLogs.logs.map((x) => ({ src: 'mobile', nodeName: 'MOBILE', timestamp: x.timestamp, message: x.message })) : []),
      ...(Array.isArray(l.clusterLogs?.logs) ? l.clusterLogs.logs.map((x) => ({ src: 'cluster', nodeName: x.nodeName || 'CLUSTER', timestamp: x.timestamp, message: x.message })) : []),
      ...((s.cluster?.recentEvents || []).map((x) => ({ src: 'cluster', nodeName: x.nodeName || 'MASTER', timestamp: x.timestamp || x.timeStr, message: x.message }))),
      ...((s.telegram?.recentPosts || []).map((x) => ({ src: 'telegram', nodeName: 'TELEGRAM', timestamp: x.postedAt, message: `Kanalga joylandi: ${x.lessonId} (msgId: ${x.messageId}, ${x.postedBy})` }))),
      ...((s.schedules?.recentPublished || []).map((x) => ({ src: 'youtube', nodeName: 'YOUTUBE', timestamp: x.publishedAt, message: `Yuklandi: ${x.course} ${x.lessonNumber}-dars (${x.videoId})` })))
    ].sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
  };
}

function tokenBadge(meta) {
  if (!meta || meta.daysLeft === null || meta.daysLeft === undefined) return '<span class="pill pill-blue">Noma\'lum</span>';
  if (meta.daysLeft <= 2) return `<span class="pill pill-red">⚠️ ${meta.daysLeft} kun qoldi!</span>`;
  if (meta.daysLeft <= 4) return `<span class="pill pill-amber">${meta.daysLeft} kun qoldi</span>`;
  return `<span class="pill pill-green">✓ ${meta.daysLeft} kun qoldi</span>`;
}

function renderMonitoring() {
  const m = getMetrics();
  const yppHours = Number(m.youtube.analytics365.watchHours || 0);
  const yppPct = Math.min(100, Number(((yppHours / 3000) * 100).toFixed(2)));

  content.innerHTML = `
    <div class="card" style="margin-bottom:1rem;">
      <div class="row" style="justify-content:space-between;">
        <div class="field" style="flex:1 1 320px;">
          <label for="master-url-input">Master / Hetzner HTTPS Server URL (jonli ulanish uchun)</label>
          <input id="master-url-input" type="url" placeholder="https://api.sizning-domeningiz.uz yoki Cloudflare Tunnel" value="${esc(state.masterUrl)}" />
        </div>
        <div class="row" style="align-self:flex-end;">
          <button type="button" class="btn btn-primary" id="btn-save-master">Ulanish</button>
          <button type="button" class="btn btn-outline" id="btn-discover-master">🔍 Firebase'dan topish</button>
        </div>
      </div>
      <div id="master-msg" style="margin-top:0.45rem; font-size:0.84rem; color:var(--muted); font-weight:600;">
        Oxirgi yangilanish: ${esc(fmtDate(m.generatedAt))} (${m.isLive ? 'Jonli Master API' : 'Statik snapshot'})
      </div>
    </div>

    <div class="grid kpi-grid" style="margin-bottom:1rem;">
      <div class="card">
        <div class="kpi-lbl">YouTube Obunachi</div>
        <div class="kpi-val">${m.youtube.subscribers.toLocaleString('uz-UZ')}</div>
        <div class="kpi-sub">${m.youtube.totalVideos} video • ${m.youtube.totalViews.toLocaleString('uz-UZ')} ko'rish</div>
      </div>
      <div class="card">
        <div class="kpi-lbl">YPP Tomosha Soati (365 kun)</div>
        <div class="kpi-val">${yppHours.toFixed(1)} s</div>
        <div class="kpi-sub">${yppPct}% / 3,000 soat maqsadi</div>
        <progress value="${yppPct}" max="100"></progress>
      </div>
      <div class="card">
        <div class="kpi-lbl">Bugungi #Shorts</div>
        <div class="kpi-val">${m.shorts.uploadedToday || 0} / ${m.shorts.dailyLimit || 3}</div>
        <div class="kpi-sub">Oraliq ≥ ${m.shorts.minSpacingHours || 3} soat • Jami: ${m.shorts.totalPublishedShorts || 0}</div>
      </div>
      <div class="card">
        <div class="kpi-lbl">Google Drive 5TB</div>
        <div class="kpi-val">${m.gdrive.percent || 9}%</div>
        <div class="kpi-sub">${esc(m.gdrive.usedText || '—')} • ${Number(m.gdrive.backedUpCount || 0).toLocaleString('uz-UZ')} fayl</div>
        <progress value="${m.gdrive.percent || 9}" max="100"></progress>
      </div>
    </div>

    <div class="grid two-col">
      <div class="card">
        <h2>🔑 API Token Muddatlari</h2>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Xizmat</th><th>Tugash sanasi</th><th>Holat</th></tr></thead>
            <tbody>
              <tr>
                <td><strong>YouTube API</strong></td>
                <td>${esc(fmtDate(m.tokens.youtube?.expiresAt))}</td>
                <td>${tokenBadge(m.tokens.youtube)}</td>
              </tr>
              <tr>
                <td><strong>Google Drive 5TB</strong></td>
                <td>${esc(fmtDate(m.tokens.gdrive?.expiresAt))}</td>
                <td>${tokenBadge(m.tokens.gdrive)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="card">
        <h2>🛡️ Watchdog va Jadval Holati</h2>
        <div class="grid" style="grid-template-columns:repeat(2,1fr); gap:0.6rem;">
          <div class="pill pill-green">Tasdiqlangan: ${m.watchdog.verifiedCount || 0}</div>
          <div class="pill pill-amber">Qayta yuklangan: ${m.watchdog.requeuedCount || 0}</div>
          <div class="pill pill-blue">Kutilmoqda: ${m.watchdog.pendingCount || 0}</div>
          <div class="pill pill-red">Doimiy xato: ${m.watchdog.failedPermanentCount || 0}</div>
        </div>
        <div style="margin-top:0.85rem; font-size:0.88rem; color:var(--muted);">
          <strong>Turk tili:</strong> ${m.schedules.turkish?.published || 0}/${m.schedules.turkish?.total || 0} •
          <strong>Rus tili:</strong> ${m.schedules.russian?.published || 0}/${m.schedules.russian?.total || 0} •
          <strong>Poliglot:</strong> ${m.schedules.polyglot?.published || 0}/${m.schedules.polyglot?.total || 0}
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:1rem;">
      <h2>🎬 Oxirgi yuklangan videolar</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Kurs</th><th>Dars</th><th>Sarlavha</th><th>Video</th><th>Sana</th></tr></thead>
          <tbody>
            ${(m.schedules.recentPublished || []).slice(0, 10).map((v) => `
              <tr>
                <td><span class="pill pill-blue">${esc(v.course)}</span></td>
                <td>${v.lessonNumber}-dars</td>
                <td>${esc(v.title)}</td>
                <td><a href="https://youtu.be/${esc(v.videoId)}" target="_blank" rel="noopener noreferrer">${esc(v.videoId)}</a></td>
                <td>${esc(fmtDate(v.publishedAt))}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-save-master')?.addEventListener('click', async () => {
    const val = document.getElementById('master-url-input').value.trim().replace(/\/+$/, '');
    state.masterUrl = val;
    localStorage.setItem(LS_MASTER, val);
    await tryRefreshLive();
    renderTab();
  });

  document.getElementById('btn-discover-master')?.addEventListener('click', async () => {
    const msg = document.getElementById('master-msg');
    msg.textContent = "Firebase'dan Master server manzili qidirilmoqda...";
    try {
      const r = await fetch('/api/admin?action=discover', { credentials: 'same-origin' });
      const d = await r.json();
      if (d.ok && d.masterCloudUrl) {
        state.masterUrl = d.masterCloudUrl.replace(/\/+$/, '');
        localStorage.setItem(LS_MASTER, state.masterUrl);
        document.getElementById('master-url-input').value = state.masterUrl;
        await tryRefreshLive();
        renderTab();
      } else {
        msg.textContent = `Topilmadi: ${d.error || 'url bo\'sh'}`;
      }
    } catch (e) {
      msg.textContent = `Xatolik: ${e.message}`;
    }
  });
}

function renderLogs() {
  const m = getMetrics();
  const q = state.logQuery.trim().toLowerCase();
  const filtered = m.events.filter((e) => {
    if (state.logFilter !== 'all' && e.src !== state.logFilter) return false;
    if (q && !`${e.nodeName} ${e.message}`.toLowerCase().includes(q)) return false;
    return true;
  });

  content.innerHTML = `
    <div class="card">
      <div class="row" style="justify-content:space-between; margin-bottom:0.8rem;">
        <h2 style="margin:0;">📜 Barcha harakat va hodisalar (${filtered.length})</h2>
        <label style="display:flex; align-items:center; gap:0.4rem; font-size:0.86rem; font-weight:700;">
          <input type="checkbox" id="chk-auto-refresh" ${state.autoRefresh ? 'checked' : ''} />
          Avto-yangilash (30s)
        </label>
      </div>
      <div class="row" style="margin-bottom:0.85rem;">
        <div class="field" style="flex:1 1 260px;">
          <label for="log-search">Qidirish</label>
          <input id="log-search" type="search" placeholder="videoId, mobil, cluster, error..." value="${esc(state.logQuery)}" />
        </div>
        <div class="field" style="flex:0 1 190px;">
          <label for="log-src">Manba</label>
          <select id="log-src">
            ${[['all', 'Barchasi'], ['youtube', 'YouTube'], ['telegram', 'Telegram'], ['mobile', 'Mobil ilova'], ['cluster', 'Klaster']].map(([v, l]) => `<option value="${v}" ${state.logFilter === v ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="log-box">
        ${filtered.slice(0, 120).map((e) => `
          <div class="log-line">
            <span class="log-meta">[${esc(e.nodeName)}]</span>
            <span style="color:#94a3b8; margin-right:0.45rem;">${esc(e.timestamp || '')}</span>
            <span>${esc(e.message)}</span>
          </div>
        `).join('') || '<div class="log-line">Hodisalar topilmadi.</div>'}
      </div>
    </div>
  `;

  document.getElementById('log-src')?.addEventListener('change', (e) => { state.logFilter = e.target.value; renderLogs(); });
  document.getElementById('log-search')?.addEventListener('input', (e) => {
    state.logQuery = e.target.value;
    const caret = e.target.selectionStart;
    renderLogs();
    const inp = document.getElementById('log-search');
    if (inp) { inp.focus(); try { inp.setSelectionRange(caret, caret); } catch {} }
  });
  document.getElementById('chk-auto-refresh')?.addEventListener('change', (e) => {
    state.autoRefresh = e.target.checked;
    if (state.autoTimer) clearInterval(state.autoTimer);
    if (state.autoRefresh) {
      state.autoTimer = setInterval(async () => { await tryRefreshLive(); renderTab(); }, 30000);
    }
  });
}

function renderMobile() {
  const m = getMetrics();
  content.innerHTML = `
    <div class="grid two-col">
      <div class="card">
        <h2>📱 Android Mobil Ilova (v${esc(m.mobileApp.version)} • kod ${esc(m.mobileApp.versionCode)})</h2>
        <ul class="checklist">
          ${(m.mobileApp.features || []).map((f) => `<li>${esc(f)}</li>`).join('')}
        </ul>
        <div class="row" style="margin-top:1rem;">
          ${state.masterUrl
            ? `<a class="btn btn-primary btn-sm" href="${esc(state.masterUrl)}/api/mobile/apk" target="_blank" rel="noopener noreferrer">⬇️ APK Yuklab Olish</a>`
            : `<span class="pill pill-amber">APK uchun Master/Hetzner URL ulang</span>`}
          <button type="button" class="btn btn-outline btn-sm" id="btn-toggle-daemon">⏯️ Jadval Daemon (Start/Stop)</button>
        </div>
      </div>

      <div class="card">
        <h2>📢 Telegram Kanal va Donat</h2>
        <p style="margin:0.2rem 0 0.7rem; color:var(--muted); font-size:0.9rem;">
          Kanal: <strong>@${esc(m.telegram.channelUsername || 'all_lessons_for_you')}</strong> • Bot: <strong>@${esc(m.telegram.botUsername || 'alllessons_bot')}</strong><br>
          Jami joylangan postlar: <strong>${m.telegram.totalPosted || 0}</strong>
        </p>
        <div class="row">
          <button type="button" class="btn btn-success btn-sm" id="btn-tg-test">📨 Test Post</button>
          <button type="button" class="btn btn-outline btn-sm" id="btn-tg-backfill">🔄 Qolib ketganlarni joylash</button>
          <a class="btn btn-amber btn-sm" href="https://taps.uz/hojiakbarturatov" target="_blank" rel="noopener noreferrer">Taps.uz</a>
        </div>
      </div>
    </div>

    <div class="card" style="margin-top:1rem;">
      <h2>🔑 Masofaviy Boshqaruv (OAuth Qayta Ulash)</h2>
      <p style="color:var(--muted); font-size:0.9rem; margin-top:0;">Master/Hetzner ulanganda YouTube va Google Drive tokenlarini yangilash havolalarini shu yerdan olishingiz mumkin.</p>
      <div class="row">
        <button type="button" class="btn btn-outline btn-sm" id="btn-yt-oauth">YouTube OAuth URL</button>
        <button type="button" class="btn btn-outline btn-sm" id="btn-gd-oauth">Google Drive OAuth URL</button>
      </div>
    </div>
  `;

  const runAction = async (path, label) => {
    try {
      const res = await apiProxy(path, 'POST', {});
      showDialog(label, `<pre class="code-block">${esc(JSON.stringify(res, null, 2))}</pre>`);
    } catch (e) {
      showDialog('Xatolik', `<p>${esc(e.message)} — avval Monitoring bo'limida jonli Master/Hetzner HTTPS URL ni ulang.</p>`);
    }
  };
  document.getElementById('btn-toggle-daemon')?.addEventListener('click', () => runAction('/api/youtube/schedule/daemon/toggle', 'Daemon holati'));
  document.getElementById('btn-tg-test')?.addEventListener('click', () => runAction('/api/telegram/test-post', 'Telegram Test Post'));
  document.getElementById('btn-tg-backfill')?.addEventListener('click', () => runAction('/api/telegram/backfill-recent', 'Telegram Backfill'));
  document.getElementById('btn-yt-oauth')?.addEventListener('click', async () => {
    try {
      const res = await apiProxy('/api/youtube/auth/url');
      showDialog('YouTube OAuth', res?.authUrl ? `<a class="btn btn-primary" href="${esc(res.authUrl)}" target="_blank" rel="noopener noreferrer">YouTube'ga kirish</a>` : '<p>OAuth URL topilmadi.</p>');
    } catch (e) { showDialog('Xatolik', `<p>${esc(e.message)}</p>`); }
  });
  document.getElementById('btn-gd-oauth')?.addEventListener('click', async () => {
    try {
      const res = await apiProxy('/api/gdrive/auth-url');
      showDialog('Google Drive OAuth', res?.authUrl ? `<a class="btn btn-primary" href="${esc(res.authUrl)}" target="_blank" rel="noopener noreferrer">Google Drive'ga kirish</a>` : '<p>OAuth URL topilmadi.</p>');
    } catch (e) { showDialog('Xatolik', `<p>${esc(e.message)}</p>`); }
  });
}

function renderCluster() {
  const m = getMetrics();
  const hetznerCmd = `curl -fsSL ${state.masterUrl || 'https://api.sizning-domeningiz.uz'}/setup-hetzner.sh | sudo bash`;

  content.innerHTML = `
    <div class="grid three-col" style="margin-bottom:1rem;">
      <div class="card">
        <h3>📦 Neo AI Cluster Portable ZIP</h3>
        <p style="font-size:0.86rem; color:var(--muted);">Windows &amp; Linux uchun yengil, toza (maxfiy kalitsiz) klaster worker paketi. Vercel'dan 24/7 yuklab olish mumkin!</p>
        <a class="btn btn-primary btn-full" href="/downloads/Neo-AI-Cluster-Portable.zip" download>⬇️ Neo-AI-Cluster-Portable.zip</a>
      </div>
      <div class="card">
        <h3>☁️ Hetzner VPS Setup Pack ZIP</h3>
        <p style="font-size:0.86rem; color:var(--muted);">Ubuntu 22.04/24.04 uchun Master + Worker + Caddy HTTPS + systemd xizmatlari to'liq to'plami.</p>
        <a class="btn btn-success btn-full" href="/downloads/Neo-AI-Hetzner-VPS-Pack.zip" download>⬇️ Neo-AI-Hetzner-VPS-Pack.zip</a>
      </div>
      <div class="card">
        <h3>⚡ Master / Hetzner Direct ZIP</h3>
        <p style="font-size:0.86rem; color:var(--muted);">Master server ulanganda to'liq 190 MB paket va Windows 1-klik <code>Worker_Setup.bat</code>.</p>
        <div class="row">
          ${state.masterUrl
            ? `<a class="btn btn-outline btn-sm" href="${esc(state.masterUrl)}/download/Polyglot_Cluster_Portable.zip">⬇️ 190 MB ZIP</a>
               <a class="btn btn-outline btn-sm" href="${esc(state.masterUrl)}/download/Worker_Setup.bat">⬇️ Worker_Setup.bat</a>`
            : `<span class="pill pill-amber">Master URL ulanmagan</span>`}
        </div>
      </div>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <h2>🚀 Hetzner VPS da 1-buyruq bilan Worker ishga tushirish</h2>
      <div class="code-block">${esc(hetznerCmd)}</div>
    </div>

    <div class="card">
      <div class="row" style="justify-content:space-between; margin-bottom:0.75rem;">
        <h2 style="margin:0;">🖥️ Klaster tugunlari (${m.nodes.length})</h2>
        <button type="button" class="btn btn-outline btn-sm" id="btn-cluster-sync">↻ Drive bilan sinxronlash</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tugun</th><th>Holat</th><th>Biriktirilgan kurs</th><th>Bajarilgan</th><th>Oxirgi faollik</th></tr></thead>
          <tbody>
            ${m.nodes.map((n) => `
              <tr>
                <td><strong>${esc(n.nodeName || n.nodeId)}</strong></td>
                <td><span class="pill ${String(n.status).toUpperCase() === 'ONLINE' ? 'pill-green' : 'pill-red'}">${esc(n.status)}</span></td>
                <td>${esc(n.course || n.assignedCourse || '-')}</td>
                <td>${Number(n.completedCount || 0)}</td>
                <td>${esc(fmtDate(n.lastSeen || n.updatedAt))}</td>
              </tr>
            `).join('') || '<tr><td colspan="5">Klaster tugunlari ma\'lumoti topilmadi. Jonli Master/Hetzner URL ni ulang.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;

  document.getElementById('btn-cluster-sync')?.addEventListener('click', async () => {
    try {
      const r = await apiProxy('/api/cluster/sync-now', 'POST', {});
      showDialog('Sinxronlash', `<pre class="code-block">${esc(JSON.stringify(r, null, 2))}</pre>`);
    } catch (e) { showDialog('Xatolik', `<p>${esc(e.message)}</p>`); }
  });
}

function renderInfra() {
  content.innerHTML = `
    <div class="grid two-col">
      <div class="card">
        <h2>☁️ Hetzner Cloud Server (24/7 Master + Render)</h2>
        <ul class="checklist">
          <li><strong>Server tarifi:</strong> Hetzner Cloud <strong>CX32</strong> (4 vCPU, 8 GB RAM, 80 GB NVMe, Ubuntu 24.04) — oyiga ~€6–7.</li>
          <li><strong>Domen (ixtiyoriy, lekin tavsiya):</strong> masalan <code>api.neoai.uz</code> → A-record bilan Hetzner IP ga yo'naltirasiz.</li>
          <li><strong>SSH orqali o'rnatish:</strong> <code>Neo-AI-Hetzner-VPS-Pack.zip</code> dagi <code>setup-hetzner-master.sh</code> ni ishga tushiring — Node 20, FFmpeg, Chromium, Caddy HTTPS va systemd avtomatik sozlanadi.</li>
          <li><strong>Maxfiy fayllarni yuklash:</strong> <code>.env</code>, <code>client_secrets.json</code>, <code>youtube_tokens.json</code>, <code>gdrive_tokens.json</code> ni SCP orqali <code>/opt/neo-ai/studio/</code> ga joylang (GitHub'ga EMAS!).</li>
        </ul>
      </div>

      <div class="card">
        <h2>🔥 Firebase (Sayt foydalanuvchilari avtorizatsiyasi)</h2>
        <ul class="checklist">
          <li><strong>Firebase Console:</strong> loyiha yarating (yoki mavjud <code>imposing-ring-429007-n7</code> ni ishlating).</li>
          <li><strong>Authentication:</strong> <code>Google</code> va <code>Email/Password</code> usullarini yoqing.</li>
          <li><strong>Authorized Domains:</strong> <code>neo-ai-rosy-one.vercel.app</code> (va shaxsiy domeningiz) ni qo'shing.</li>
          <li><strong>Cloud Firestore:</strong> <code>users</code>, <code>progress</code>, <code>certificates</code> kolleksiyalari uchun yoqing.</li>
          <li><strong>Bizga kerakli ma'lumot:</strong> Web App <code>firebaseConfig</code> (apiKey, authDomain, projectId, appId) — shuni berishingiz bilan saytga Login/Ro'yxatdan o'tish va sertifikat sinxronini ulab beraman!</li>
        </ul>
      </div>
    </div>

    <div class="card" style="margin-top:1rem;">
      <h2>⚙️ Vercel Environment Variables</h2>
      <div class="code-block">ADMIN_USER=admin
ADMIN_PASS=kuchli_parolingiz_2026
ADMIN_SESSION_SECRET=tasodifiy_uzun_kalit_32_belgidan_kop
MASTER_API_URL=https://api.sizning-domeningiz.uz</div>
    </div>
  `;
}

function renderTab() {
  document.querySelectorAll('.nav-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === state.tab);
  });
  switch (state.tab) {
    case 'logs': return renderLogs();
    case 'mobile': return renderMobile();
    case 'cluster': return renderCluster();
    case 'infra': return renderInfra();
    default: return renderMonitoring();
  }
}

async function enterDashboard(userInfo) {
  state.user = userInfo;
  if (!state.masterUrl && userInfo.defaultMasterUrl) {
    state.masterUrl = userInfo.defaultMasterUrl;
  }
  loginView.hidden = true;
  dashView.hidden = false;
  warnBanner.hidden = !userInfo.usingDefaultCreds;
  document.getElementById('adm-subtitle').textContent = `Kirgan: ${userInfo.user}`;
  await loadSnapshot();
  await tryRefreshLive();
  renderTab();
}

function showLogin() {
  dashView.hidden = true;
  loginView.hidden = false;
}

loginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.hidden = true;
  const username = document.getElementById('admin-user').value.trim();
  const password = document.getElementById('admin-pass').value;
  try {
    const r = await fetch('/api/admin?action=login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password })
    });
    const d = await r.json();
    if (!r.ok || !d.ok) {
      loginError.textContent = d.error || "Login yoki parol noto'g'ri";
      loginError.hidden = false;
      return;
    }
    await enterDashboard(d);
  } catch (err) {
    loginError.textContent = `Server xatosi: ${err.message}`;
    loginError.hidden = false;
  }
});

document.getElementById('btn-logout')?.addEventListener('click', async () => {
  await fetch('/api/admin?action=logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
  if (state.autoTimer) clearInterval(state.autoTimer);
  showLogin();
});

document.getElementById('btn-refresh-all')?.addEventListener('click', async () => {
  await loadSnapshot();
  await tryRefreshLive();
  renderTab();
});

document.querySelectorAll('.nav-tab').forEach((b) => {
  b.addEventListener('click', () => { state.tab = b.dataset.tab; renderTab(); });
});

document.getElementById('admin-dialog-close')?.addEventListener('click', () => dialog.close());
dialog?.addEventListener('close', () => { dialog.returnValue = ''; });

(async () => {
  try {
    const r = await fetch('/api/admin?action=me', { credentials: 'same-origin' });
    const d = await r.json();
    if (d.authenticated) await enterDashboard(d);
    else showLogin();
  } catch {
    showLogin();
  }
})();
