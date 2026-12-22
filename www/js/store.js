/**
 * Qurilmaning mahalliy (IndexedDB + localStorage) xotira qatlami:
 * - cheksiz test urinishlari (attempts)
 * - yo'l qo'yilgan xatolar va kamchiliklar (mistakes)
 * - SM-2 interval yodlash holati (srs)
 * - sevimli so'zlar (bookmarks) va sozlamalar (settings)
 */

const DB_NAME = "adizone_turkce_db";
const DB_VERSION = 1;
const LS_PREFIX = "adizone_ls_";

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      resolve(null);
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("attempts")) {
        const s = db.createObjectStore("attempts", { keyPath: "id" });
        s.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("mistakes")) {
        const s = db.createObjectStore("mistakes", { keyPath: "wordId" });
        s.createIndex("lastWrongAt", "lastWrongAt", { unique: false });
      }
      if (!db.objectStoreNames.contains("srs")) {
        db.createObjectStore("srs", { keyPath: "wordId" });
      }
      if (!db.objectStoreNames.contains("kv")) {
        db.createObjectStore("kv", { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
  return dbPromise;
}

function lsGet(key, fallback) {
  try {
    const raw = localStorage.getItem(LS_PREFIX + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function lsSet(key, val) {
  try {
    localStorage.setItem(LS_PREFIX + key, JSON.stringify(val));
  } catch {
    // quota fallback
  }
}

async function idbGetAll(storeName) {
  const db = await openDB();
  if (!db) return lsGet(storeName, []);
  return new Promise((resolve) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => resolve(lsGet(storeName, []));
  });
}

async function idbPut(storeName, value) {
  const db = await openDB();
  if (!db) {
    const arr = lsGet(storeName, []);
    const keyField = storeName === "attempts" ? "id" : storeName === "kv" ? "key" : "wordId";
    const idx = arr.findIndex((x) => x[keyField] === value[keyField]);
    if (idx >= 0) arr[idx] = value;
    else arr.push(value);
    lsSet(storeName, arr);
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function idbDelete(storeName, key) {
  const db = await openDB();
  if (!db) {
    const arr = lsGet(storeName, []);
    const keyField = storeName === "attempts" ? "id" : storeName === "kv" ? "key" : "wordId";
    lsSet(
      storeName,
      arr.filter((x) => x[keyField] !== key)
    );
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function idbClear(storeName) {
  const db = await openDB();
  if (!db) {
    lsSet(storeName, []);
    return;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

export const Store = {
  getSettings() {
    return {
      theme: "light",
      speed: 1,
      quizCount: 25,
      autoPlayAudio: false,
      ...lsGet("settings", {}),
    };
  },

  saveSettings(patch) {
    const next = { ...this.getSettings(), ...patch };
    lsSet("settings", next);
    return next;
  },

  getBookmarks() {
    return lsGet("bookmarks", []);
  },

  toggleBookmark(wordId) {
    const list = this.getBookmarks();
    const exists = list.includes(wordId);
    const next = exists ? list.filter((x) => x !== wordId) : [...list, wordId];
    lsSet("bookmarks", next);
    return !exists;
  },

  async saveAttempt(attempt) {
    await idbPut("attempts", attempt);
    // Record every mistake into device temporary/local mistake memory
    for (const item of attempt.details || []) {
      if (!item.correct) {
        await this.recordMistake(item);
      } else if (attempt.mode === "mistakes") {
        await this.markMistakeFixed(item.wordId);
      }
    }
  },

  async getAttempts() {
    const list = await idbGetAll("attempts");
    return list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  },

  async recordMistake(detail) {
    const all = await idbGetAll("mistakes");
    const prev = all.find((x) => x.wordId === detail.wordId);
    const record = {
      wordId: detail.wordId,
      bookId: detail.bookId,
      moduleId: detail.moduleId,
      moduleTitle: detail.moduleTitle || "",
      topic: detail.topic || "",
      tr: detail.tr,
      uz: detail.uz,
      tr_read: detail.tr_read || "",
      uz_read: detail.uz_read || "",
      exp: detail.exp || "",
      tip: detail.tip || "",
      wrongCount: (prev?.wrongCount || 0) + 1,
      lastWrongAnswer: detail.chosenText || "",
      lastCorrectAnswer: detail.correctText || detail.uz,
      questionType: detail.qType || "tr-uz",
      fixed: false,
      lastWrongAt: Date.now(),
    };
    await idbPut("mistakes", record);
    return record;
  },

  async markMistakeFixed(wordId) {
    const all = await idbGetAll("mistakes");
    const prev = all.find((x) => x.wordId === wordId);
    if (!prev) return;
    prev.fixed = true;
    prev.fixedAt = Date.now();
    await idbPut("mistakes", prev);
  },

  async removeMistake(wordId) {
    await idbDelete("mistakes", wordId);
  },

  async clearAllMistakes() {
    await idbClear("mistakes");
  },

  async clearAllAttempts() {
    await idbClear("attempts");
  },

  async getMistakes() {
    const list = await idbGetAll("mistakes");
    return list.sort((a, b) => {
      if (!!a.fixed !== !!b.fixed) return a.fixed ? 1 : -1;
      return (b.lastWrongAt || 0) - (a.lastWrongAt || 0);
    });
  },

  async getSrsMap() {
    const arr = await idbGetAll("srs");
    const map = {};
    for (const item of arr) map[item.wordId] = item;
    return map;
  },

  async updateSrs(wordId, quality) {
    // quality: 1 (Qiyin), 3 (O'rtacha), 5 (Yodladim)
    const map = await this.getSrsMap();
    const cur = map[wordId] || { wordId, reps: 0, intervalDays: 0, ease: 2.5, known: false };
    let reps = cur.reps;
    let intervalDays = cur.intervalDays;
    let ease = cur.ease;

    if (quality < 3) {
      reps = 0;
      intervalDays = 0;
    } else {
      reps += 1;
      if (reps === 1) intervalDays = 1;
      else if (reps === 2) intervalDays = 3;
      else intervalDays = Math.round(intervalDays * ease);
    }
    ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

    const next = {
      wordId,
      reps,
      intervalDays,
      ease,
      known: quality >= 4 || reps >= 2,
      lastReviewedAt: Date.now(),
      nextReviewAt: Date.now() + intervalDays * 86400000,
    };
    await idbPut("srs", next);
    return next;
  },
};
