/**
 * Neo AI Offline Manager & PWA Installer (Chrome / Edge / Android / iOS)
 */
import { NeoStore } from './neo-store.js';

export const SHELL_CACHE = 'neo-ai-shell-v1';
export const PACK_PREFIX = 'neo-ai-pack-';

let deferredPrompt = null;
const installListeners = new Set();

export function initInstallEvents() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installListeners.forEach((fn) => fn(true));
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installListeners.forEach((fn) => fn(false));
  });
}

export function onInstallAvailabilityChange(fn) {
  installListeners.add(fn);
  return () => installListeners.delete(fn);
}

export function canPromptInstall() {
  return Boolean(deferredPrompt);
}

export function isStandalone() {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function isIOS() {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');
}

export async function promptInstall() {
  if (!deferredPrompt) return { outcome: 'unavailable' };
  deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  if (choice?.outcome === 'accepted') {
    deferredPrompt = null;
    installListeners.forEach((fn) => fn(false));
  }
  return choice;
}

export async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('./sw.js');
  } catch {
    return null;
  }
}

export async function fetchJsonCached(url) {
  if ('caches' in window) {
    try {
      const hit = await caches.match(url);
      if (hit && hit.ok) {
        if (!navigator.onLine) return hit.json();
        // Background revalidate when online for catalogs
        const isCatalog = url.includes('catalog.json');
        if (!isCatalog) return hit.json();
      }
    } catch {}
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Yuklab bo'lmadi: ${url} (${res.status})`);
  if ('caches' in window) {
    try {
      const c = await caches.open(SHELL_CACHE);
      await c.put(url, res.clone());
    } catch {}
  }
  return res.json();
}

export async function downloadBookPack(bookId, audioManifest = {}, onProgress = null) {
  if (!('caches' in window)) {
    throw new Error("Bu brauzer oflayn Cache API ni qo'llab-quvvatlamaydi.");
  }
  const cache = await caches.open(PACK_PREFIX + bookId);
  const bookUrl = `./data/books/${bookId}.json`;
  const illusUrl = `./data/illustrations/${bookId}.json`;

  const bookRes = await fetch(bookUrl);
  if (!bookRes.ok) throw new Error(`Kitob topilmadi: ${bookId}`);
  const bookData = await bookRes.json();
  await cache.put(
    bookUrl,
    new Response(JSON.stringify(bookData), { headers: { 'Content-Type': 'application/json' } })
  );

  try {
    const illusRes = await fetch(illusUrl);
    if (illusRes.ok) await cache.put(illusUrl, illusRes.clone());
  } catch {}

  const audioUrls = [];
  for (const mod of bookData.modules || []) {
    for (const w of mod.words || []) {
      const entry = audioManifest[w.id];
      if (entry?.tr) audioUrls.push('./' + String(entry.tr).replace(/^\.\//, ''));
      if (entry?.uz) audioUrls.push('./' + String(entry.uz).replace(/^\.\//, ''));
    }
  }

  const total = 2 + audioUrls.length;
  let done = 2;
  if (onProgress) onProgress(Math.round((done / total) * 100), `${done}/${total}`);

  for (let i = 0; i < audioUrls.length; i += 6) {
    const chunk = audioUrls.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (u) => {
        try {
          const r = await fetch(u);
          if (r.ok) await cache.put(u, r);
        } catch {}
        done += 1;
      })
    );
    if (onProgress) onProgress(Math.round((done / total) * 100), `${done}/${total}`);
  }

  NeoStore.setOfflinePack(bookId, {
    downloaded: true,
    at: new Date().toISOString(),
    audioCount: audioUrls.length
  });
  return { bookId, audioCount: audioUrls.length };
}

export async function removeBookPack(bookId) {
  if ('caches' in window) {
    await caches.delete(PACK_PREFIX + bookId);
  }
  NeoStore.removeOfflinePack(bookId);
}

export async function cacheCoreCatalogs(onProgress = null) {
  if (!('caches' in window)) return;
  const urls = [
    './',
    './index.html',
    './manifest.webmanifest',
    './css/neo.css',
    './js/neo-app.js',
    './js/neo-store.js',
    './js/neo-offline.js',
    './js/neo-cert.js',
    './data/catalog.json',
    './data/videos_catalog.json',
    './data/audio_manifest.json',
    './assets/icon-192.png',
    './assets/icon-512.png',
    './assets/apple-touch-icon.png'
  ];
  const cache = await caches.open(SHELL_CACHE);
  let done = 0;
  for (const u of urls) {
    try {
      const r = await fetch(u, { cache: 'reload' });
      if (r.ok) await cache.put(u, r);
    } catch {}
    done += 1;
    if (onProgress) onProgress(Math.round((done / urls.length) * 100), `${done}/${urls.length}`);
  }
}

export async function getStorageEstimateText() {
  if (!navigator.storage?.estimate) return "Ma'lumot mavjud emas";
  try {
    const est = await navigator.storage.estimate();
    const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
    const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
    return `${usedMb} MB / ${quotaMb} MB`;
  } catch {
    return "Ma'lumot mavjud emas";
  }
}
