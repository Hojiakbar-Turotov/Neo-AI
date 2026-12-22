/**
 * Oflayn paket menejeri:
 * Har bir kitob JSON + illyustratsiyalar + tegishli Gemini TTS audio fayllarini
 * Cache API ("adizone-pack-<bookId>") ga yuklab olish va boshqarish.
 */

const PACK_PREFIX = "adizone-pack-";
const META_LS_KEY = "adizone_offline_packs_v1";

function readMeta() {
  try {
    return JSON.parse(localStorage.getItem(META_LS_KEY) || "{}");
  } catch {
    return {};
  }
}

function writeMeta(meta) {
  try {
    localStorage.setItem(META_LS_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export const OfflineManager = {
  isSupported() {
    return "caches" in window;
  },

  getStatusMap() {
    return readMeta();
  },

  isBookDownloaded(bookId) {
    const meta = readMeta();
    return Boolean(meta[bookId]?.downloaded);
  },

  async fetchJsonCached(url) {
    if ("caches" in window) {
      const hit = await caches.match(url);
      if (hit) return hit.json();
    }
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Yuklab bo'lmadi: ${url} (${res.status})`);
    return res.json();
  },

  async downloadBookPack(bookId, audioManifest = {}, onProgress = null) {
    if (!this.isSupported()) {
      throw new Error("Brauzer Cache API ni qo'llab-quvvatlamaydi.");
    }
    const cacheName = PACK_PREFIX + bookId;
    const cache = await caches.open(cacheName);

    const bookUrl = `./data/books/${bookId}.json`;
    const illusUrl = `./data/illustrations/${bookId}.json`;

    const urls = [bookUrl, illusUrl];
    // Collect any pre-generated Gemini TTS files belonging to this book
    const bookData = await (await fetch(bookUrl)).json();
    await cache.put(bookUrl, new Response(JSON.stringify(bookData), { headers: { "Content-Type": "application/json" } }));

    const illusRes = await fetch(illusUrl);
    if (illusRes.ok) {
      await cache.put(illusUrl, illusRes.clone());
    }

    const audioUrls = [];
    for (const mod of bookData.modules || []) {
      for (const w of mod.words || []) {
        const entry = audioManifest[w.id];
        if (entry?.tr) audioUrls.push("./" + entry.tr.replace(/^\.\//, ""));
        if (entry?.uz) audioUrls.push("./" + entry.uz.replace(/^\.\//, ""));
      }
    }

    const totalSteps = 2 + audioUrls.length;
    let done = 2;
    if (onProgress) onProgress(Math.round((done / totalSteps) * 100), `${done}/${totalSteps} fayl`);

    const batchSize = 6;
    for (let i = 0; i < audioUrls.length; i += batchSize) {
      const chunk = audioUrls.slice(i, i + batchSize);
      await Promise.all(
        chunk.map(async (aUrl) => {
          try {
            const res = await fetch(aUrl);
            if (res.ok) await cache.put(aUrl, res);
          } catch {
            // Skip missing optional audio
          } finally {
            done += 1;
          }
        })
      );
      if (onProgress) onProgress(Math.round((done / totalSteps) * 100), `${done}/${totalSteps} fayl`);
    }

    const meta = readMeta();
    meta[bookId] = {
      downloaded: true,
      updatedAt: Date.now(),
      filesCount: totalSteps,
      audioCount: audioUrls.length,
    };
    writeMeta(meta);
    return meta[bookId];
  },

  async removeBookPack(bookId) {
    if (this.isSupported()) {
      await caches.delete(PACK_PREFIX + bookId);
    }
    const meta = readMeta();
    delete meta[bookId];
    writeMeta(meta);
  },

  async getStorageEstimate() {
    if (navigator.storage && navigator.storage.estimate) {
      try {
        const est = await navigator.storage.estimate();
        return {
          usageMB: ((est.usage || 0) / (1024 * 1024)).toFixed(1),
          quotaMB: ((est.quota || 0) / (1024 * 1024)).toFixed(0),
        };
      } catch {
        return null;
      }
    }
    return null;
  },
};
