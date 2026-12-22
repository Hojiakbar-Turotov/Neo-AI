'use strict';
/**
 * Generates SAFE, SECRET-FREE www/data/admin_snapshot.json for Neo AI /admin dashboard.
 * NEVER writes access tokens, refresh tokens, client secrets, API keys, or bot tokens.
 */
const fs = require('fs');
const path = require('path');

const NEO_ROOT = path.resolve(__dirname, '..');
const MAIN_DIR = path.join(NEO_ROOT, '..', 'main');
const OUT_FILE = path.join(NEO_ROOT, 'www', 'data', 'admin_snapshot.json');

function readJson(filePath, fallback = null) {
  try {
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {}
  return fallback;
}

async function fetchJsonTimeout(url, ms = 4000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function summarizeSchedule(filePath) {
  const raw = readJson(filePath, null);
  const arr = Array.isArray(raw) ? raw : (raw?.schedule || raw?.lessons || []);
  const published = arr.filter((x) => x && x.status === 'published' && x.youtubeVideoId && !String(x.youtubeVideoId).startsWith('mock_'));
  const scheduled = arr.filter((x) => x && x.status !== 'published');
  return { total: arr.length, published: published.length, scheduled: scheduled.length, publishedItems: published };
}

function tokenMetaSafe(filePath) {
  const d = readJson(filePath, null);
  if (!d) return { expiresAt: null, daysLeft: null, updatedBy: null };
  const expMs = Number(d.refresh_token_expires_at || 0);
  if (!expMs) return { expiresAt: null, daysLeft: null, updatedBy: d.updatedBy || null };
  const daysLeft = Number(((expMs - Date.now()) / (24 * 3600 * 1000)).toFixed(1));
  return { expiresAt: new Date(expMs).toISOString(), daysLeft, updatedBy: d.updatedBy || null };
}

async function main() {
  const base = 'http://127.0.0.1:3000';
  const [channel, analytics, shortsLive, watchdog, gdrive, mobileVer, clusterNodesLive, clusterLogsLive] = await Promise.all([
    fetchJsonTimeout(`${base}/api/youtube/channel`),
    fetchJsonTimeout(`${base}/api/youtube/analytics`),
    fetchJsonTimeout(`${base}/api/youtube/shorts-status`),
    fetchJsonTimeout(`${base}/api/youtube/watchdog-status`),
    fetchJsonTimeout(`${base}/api/gdrive/status`),
    fetchJsonTimeout(`${base}/api/mobile/version`),
    fetchJsonTimeout(`${base}/api/cluster/nodes`),
    fetchJsonTimeout(`${base}/api/cluster/logs`)
  ]);

  const trS = summarizeSchedule(path.join(MAIN_DIR, 'youtube_schedule.json'));
  const ruS = summarizeSchedule(path.join(MAIN_DIR, 'youtube_russian_schedule.json'));
  const plS = summarizeSchedule(path.join(MAIN_DIR, 'youtube_polyglot_schedule.json'));

  const recentPublished = [...trS.publishedItems, ...ruS.publishedItems, ...plS.publishedItems]
    .sort((a, b) => String(b.publishedAt || b.updatedAt || '').localeCompare(String(a.publishedAt || a.updatedAt || '')))
    .slice(0, 20)
    .map((x) => ({
      lessonId: x.lessonId,
      course: x.course || (String(x.lessonId || '').startsWith('rus-') ? 'russian' : 'turkish'),
      lessonNumber: Number(x.lessonNumber || x.round || 0),
      title: x.title || x.youtubeTitle || x.lessonId,
      videoId: x.youtubeVideoId,
      publishedAt: x.publishedAt || x.updatedAt || ''
    }));

  const shortsLocal = readJson(path.join(MAIN_DIR, 'youtube_shorts_state.json'), { history: [] });
  const tgPostedRaw = readJson(path.join(MAIN_DIR, 'telegram_posted.json'), { posts: {} });
  const tgEntries = Object.values(tgPostedRaw?.posts || {})
    .filter((x) => x && x.messageId)
    .sort((a, b) => String(b.postedAt || '').localeCompare(String(a.postedAt || '')))
    .slice(0, 15)
    .map((x) => ({
      lessonId: x.lessonId,
      videoId: x.videoId || '',
      messageId: x.messageId,
      postedBy: x.postedBy || 'master',
      postedAt: x.postedAt || ''
    }));

  const workerLogsLocal = readJson(path.join(MAIN_DIR, 'cluster', 'worker_monitoring_logs.json'), []);
  const logsSource = Array.isArray(clusterLogsLive?.logs)
    ? clusterLogsLive.logs
    : (Array.isArray(workerLogsLocal) ? workerLogsLocal : []);

  const nodesSource = Array.isArray(clusterNodesLive?.nodes)
    ? clusterNodesLive.nodes
    : (Array.isArray(clusterNodesLive) ? clusterNodesLive : []);

  const snapshot = {
    generatedAt: new Date().toISOString(),
    source: channel ? 'live_master_snapshot' : 'local_files_snapshot',
    mobileApp: {
      version: mobileVer?.version || '6.4.0',
      versionCode: mobileVer?.versionCode || 63,
      features: [
        'Mustaqil YouTube va Google Drive OAuth yangilash (Token Vault)',
        'Token tugashiga 2 kun qolganda har 3 soatda bildirishnoma',
        'Yangi Studio Pro v3 videolarini avtomatik yuklash va Watchdog',
        'Google Drive 5TB zaxiralash va Telegram kanal avto-post'
      ]
    },
    youtube: {
      channelName: channel?.title || '@hojiakbarturatov',
      subscribers: Number(channel?.subscriberCount || 245),
      totalViews: Number(channel?.viewCount || 16123),
      totalVideos: Number(channel?.videoCount || (trS.published + ruS.published + plS.published)),
      analytics365: {
        views: Number(analytics?.last365?.views || 26536),
        watchHours: Number(analytics?.last365?.watchHours || 354.25),
        yppGoalHours: 3000,
        yppPct: Number((((analytics?.last365?.watchHours || 354.25) / 3000) * 100).toFixed(2)),
        netSubs: Number(analytics?.last365?.netSubscribers || 214)
      },
      analytics28: {
        views: Number(analytics?.last28?.views || 7905),
        watchHours: Number(analytics?.last28?.watchHours || 61.77),
        netSubs: Number(analytics?.last28?.netSubscribers || 74)
      }
    },
    shorts: shortsLive && shortsLive.success ? {
      dailyLimit: shortsLive.dailyLimit,
      minSpacingHours: shortsLive.minSpacingHours,
      uploadedToday: shortsLive.uploadedToday,
      nextSlotAt: shortsLive.nextSlotAt,
      totalPublishedShorts: shortsLive.totalPublishedShorts,
      recentShorts: shortsLive.recentShorts || []
    } : {
      dailyLimit: 3,
      minSpacingHours: 3,
      uploadedToday: (shortsLocal?.history || []).length,
      totalPublishedShorts: (shortsLocal?.history || []).length,
      recentShorts: (shortsLocal?.history || []).slice(-10).reverse()
    },
    watchdog: {
      verifiedCount: Number(watchdog?.verifiedCount || 25),
      requeuedCount: Number(watchdog?.requeuedCount || 2),
      pendingCount: Number(watchdog?.pendingCount || 0),
      failedPermanentCount: Number(watchdog?.failedPermanentCount || 0)
    },
    gdrive: {
      account: gdrive?.account || 'uchinchiakountim@gmail.com',
      connected: Boolean(gdrive?.isConnected ?? true),
      usedText: gdrive?.storage?.usageFormatted || '444.5 GB / 5 TB',
      percent: Number(gdrive?.storage?.percent || 9),
      backedUpCount: Number(gdrive?.backedUpCount || 15965)
    },
    tokens: {
      youtube: tokenMetaSafe(path.join(MAIN_DIR, 'youtube_tokens.json')),
      gdrive: tokenMetaSafe(path.join(MAIN_DIR, 'gdrive_tokens.json'))
    },
    schedules: {
      turkish: { total: trS.total, published: trS.published, scheduled: trS.scheduled },
      russian: { total: ruS.total, published: ruS.published, scheduled: ruS.scheduled },
      polyglot: { total: plS.total, published: plS.published, scheduled: plS.scheduled },
      recentPublished
    },
    telegram: {
      channelUsername: 'all_lessons_for_you',
      botUsername: 'alllessons_bot',
      totalPosted: Object.keys(tgPostedRaw?.posts || {}).length,
      recentPosts: tgEntries,
      donateLinks: {
        taps: 'https://taps.uz/hojiakbarturatov',
        stars: 'https://t.me/alllessons_bot?start=donate'
      }
    },
    cluster: {
      nodes: nodesSource.map((n) => ({
        nodeId: n.nodeId || n.id || n.nodeName || 'unknown',
        nodeName: n.nodeName || n.name || n.nodeId || 'Worker',
        status: n.status || 'OFFLINE',
        course: n.assignedCourse || n.course || '-',
        completedCount: Number(n.completedCount || 0),
        lastSeen: n.lastSeen || n.updatedAt || ''
      })),
      recentEvents: logsSource.slice(-40).reverse().map((l) => ({
        timestamp: l.timestamp || '',
        timeStr: l.timeStr || '',
        nodeName: l.nodeName || 'MASTER',
        stage: l.stage || 'info',
        message: String(l.message || '').slice(0, 260)
      }))
    },
    firebaseDiscoveryUrl: 'https://imposing-ring-429007-n7-default-rtdb.firebaseio.com/cluster/master.json'
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`OK: admin_snapshot.json written (${snapshot.source}) -> ${snapshot.schedules.turkish.published + snapshot.schedules.russian.published + snapshot.schedules.polyglot.published} published, ${snapshot.telegram.totalPosted} tg posts, ${snapshot.cluster.nodes.length} cluster nodes.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
