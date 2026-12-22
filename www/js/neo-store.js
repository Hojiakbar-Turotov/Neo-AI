/**
 * Neo AI Persistent Local Store (100% offline-safe localStorage)
 */

const KEYS = {
  watched: 'neo_watched_v1',
  mistakes: 'neo_mistakes_v1',
  quizHistory: 'neo_quiz_history_v1',
  certs: 'neo_certs_v1',
  studentName: 'neo_student_name_v1',
  offlinePacks: 'neo_offline_packs_v1'
};

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // quota fallback
  }
}

export const NeoStore = {
  getWatchedMap() {
    return readJson(KEYS.watched, {});
  },
  isWatched(videoId) {
    return Boolean(this.getWatchedMap()[videoId]);
  },
  toggleWatched(videoId) {
    const map = this.getWatchedMap();
    if (map[videoId]) {
      delete map[videoId];
    } else {
      map[videoId] = Date.now();
    }
    writeJson(KEYS.watched, map);
    return Boolean(map[videoId]);
  },
  getWatchedCount() {
    return Object.keys(this.getWatchedMap()).length;
  },

  getMistakes() {
    return readJson(KEYS.mistakes, {});
  },
  recordMistake(word) {
    if (!word?.id) return;
    const m = this.getMistakes();
    m[word.id] = {
      id: word.id,
      tr: word.tr,
      uz: word.uz,
      tr_read: word.tr_read || '',
      exp: word.exp || '',
      count: (m[word.id]?.count || 0) + 1,
      lastAt: Date.now()
    };
    writeJson(KEYS.mistakes, m);
  },
  clearMistake(wordId) {
    const m = this.getMistakes();
    if (m[wordId]) {
      delete m[wordId];
      writeJson(KEYS.mistakes, m);
    }
  },
  getMistakeList() {
    return Object.values(this.getMistakes()).sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  },

  addQuizResult(entry) {
    const list = readJson(KEYS.quizHistory, []);
    list.unshift({ ...entry, at: new Date().toISOString() });
    writeJson(KEYS.quizHistory, list.slice(0, 50));
  },
  getQuizHistory() {
    return readJson(KEYS.quizHistory, []);
  },

  getCertificates() {
    return readJson(KEYS.certs, []);
  },
  saveCertificate(cert) {
    const list = this.getCertificates().filter((c) => c.id !== cert.id);
    list.unshift(cert);
    writeJson(KEYS.certs, list.slice(0, 30));
    return cert;
  },
  findCertificate(code) {
    const norm = String(code || '').trim().toUpperCase();
    return this.getCertificates().find((c) => String(c.id || '').toUpperCase() === norm) || null;
  },

  getStudentName() {
    try {
      return localStorage.getItem(KEYS.studentName) || '';
    } catch {
      return '';
    }
  },
  setStudentName(name) {
    try {
      localStorage.setItem(KEYS.studentName, String(name || '').trim());
    } catch {}
  },

  getOfflinePacks() {
    return readJson(KEYS.offlinePacks, {});
  },
  setOfflinePack(packId, info) {
    const all = this.getOfflinePacks();
    all[packId] = info;
    writeJson(KEYS.offlinePacks, all);
  },
  removeOfflinePack(packId) {
    const all = this.getOfflinePacks();
    delete all[packId];
    writeJson(KEYS.offlinePacks, all);
  }
};
