// main/cluster/master_cluster_controller.js
// 5+ ta kompyuterni yagona Render Klasteriga birlashtiruvchi va sifatni 100% nazorat qiluvchi Master Dvigateli

const fs = require('fs');
const path = require('path');
const { QualityInspector } = require('./quality_inspector');
const {
  isStalePreQuarantinePolyglotVideo,
  isLegacyPreStudioProPolyglotVideo,
  isLegacyPreStudioProRussianVideo
} = require('../gdrive_backup');
const { LANGUAGES_77, ACTIVE_LANGUAGES_62, calculateEtaMetrics } = require('../polyglot/languages_catalog');
let russianCurriculum = [];
try { ({ russianCurriculum } = require('../russian/russian-curriculum-200')); } catch (e) {}
const RUSSIAN_CURRICULUM_MAP = new Map((russianCurriculum || []).map(r => [Number(r.lessonNumber), r]));
const isRussianAlreadyPublishedRound = (round) => {
  const n = Number(round || 0);
  return n >= 1 && n <= 73 && n !== 67;
};
const getCanonicalCourseLessonMeta = (langId, round) => {
  const n = Number(round || 0);
  const pad3 = String(n).padStart(3, '0');
  if (langId === 'russian') {
    const r = RUSSIAN_CURRICULUM_MAP.get(n);
    const pad2 = String(n).padStart(2, '0');
    return {
      lessonId: r ? r.id : `rus-lesson-${pad2}`,
      fName: r ? r.renderedFile : `rus_lesson_${pad2}_.mp4`
    };
  }
  return {
    lessonId: `polyglot-${langId}-lesson-${pad3}`,
    fName: `lesson_${langId}_${pad3}.mp4`
  };
};
const ALL_POLYGLOT_75 = (() => {
  const priorityOrder = [
    'english', 'russian', 'chinese', 'arabic', 'korean', 'german',
    'spanish', 'french', 'kazakh', 'kyrgyz', 'turkmen', 'uyghur',
    'persian', 'armenian', 'bashkir', 'kurdish', 'belarusian', 'yoruba',
    'karakalpak', 'tatar', 'tajik', 'dari', 'azerbaijani', 'japanese', 'italian'
  ];
  const base = LANGUAGES_77.filter(l => l.id !== 'turkish');
  const pIndex = new Map(priorityOrder.map((id, i) => [id, i]));
  return [...base].sort((a, b) => {
    const pa = pIndex.has(a.id) ? pIndex.get(a.id) : 999;
    const pb = pIndex.has(b.id) ? pIndex.get(b.id) : 999;
    return pa - pb;
  });
})();

const OUTPUT_DIR = path.join(__dirname, '..', 'output');
const STATUS_FILE = path.join(OUTPUT_DIR, 'polyglot_render_status.json');
const CLUSTER_STATE_FILE = path.join(OUTPUT_DIR, 'cluster_nodes_state.json');
const SCHEDULE_CONFIG_FILE = path.join(__dirname, 'cluster_schedule_config.json');
const NODE_ASSIGNMENTS_FILE = path.join(OUTPUT_DIR, 'cluster_node_assignments.json');
const CLUSTER_EVENTS_FILE = path.join(OUTPUT_DIR, 'cluster_events.json');
const FIREBASE_DB_URL = 'https://imposing-ring-429007-n7-default-rtdb.firebaseio.com';

class MasterClusterController {
  constructor() {
    this.nodes = new Map(); // nodeId -> nodeDetails
    this.inspector = new QualityInspector();
    this.activeTasks = new Map(); // lessonId -> { nodeId, claimedAt, expiresAt }
    this.remoteDriveClaims = new Map(); // lessonId -> { nodeId, expiresAt }
    this.gdriveBackup = null;
    this.targetCourse = process.env.CLUSTER_TARGET_COURSE || 'english'; // Global Studio Pro ustuvor kurs
    this.scheduleConfig = this.loadScheduleConfig();
    this.nodeAssignments = this.loadNodeAssignments();
    this.clusterEvents = this.loadClusterEvents();
    this.nodeErrorLogs = {};
    this._lastLocalAssignmentWriteMs = 0;
    this.loadState();

    // Har 15 soniyada node'lar salomatligini va muddati o'tgan vazifalarni tekshirish
    setInterval(() => this.healthCheck(), 15000);
    // Har 20 soniyada Google Drive (Nodes + Tunnels + Logs + Completed) va Firebase dan barcha kompyuterlarni sinxronlash
    setInterval(() => this.syncFromFirebaseAutonomousNodes(), 20000);
  }

  attachGDriveBackup(gdriveBackup) {
    this.gdriveBackup = gdriveBackup;
    setTimeout(() => this.syncFromFirebaseAutonomousNodes(), 2500);
  }

  async pushToFirebase(subPath, method = 'PUT', body = null) {
    if (body && this.gdriveBackup && this.gdriveBackup.drive && method === 'PUT') {
      if (subPath === '/cluster/assignments.json') {
        this.gdriveBackup.writeClusterJson('assignments.json', body).catch(() => {});
      } else if (subPath === '/cluster/schedule_config.json') {
        this.gdriveBackup.writeClusterJson('schedule_config.json', body).catch(() => {});
      }
    }
    if (this._fbDisabledUntil && Date.now() < this._fbDisabledUntil) return;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`${FIREBASE_DB_URL}${subPath}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal: ctrl.signal
      });
      clearTimeout(t);
      if (res.status === 404 || res.status === 401) {
        this._fbDisabledUntil = Date.now() + 5 * 60 * 1000;
      }
    } catch (e) {}
  }

  async probeWorkerStatusUrl(baseUrl) {
    if (!baseUrl) return null;
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 2200);
      const res = await fetch(`${baseUrl.replace(/\/$/, '')}/status`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  async syncFromFirebaseAutonomousNodes() {
    if (this._isSyncingAutonomous) return;
    this._isSyncingAutonomous = true;
    try {
      const fbDisabled = this._fbDisabledUntil && Date.now() < this._fbDisabledUntil;
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const hasDrive = !!(this.gdriveBackup && this.gdriveBackup.drive);

      const [fbNodes, fbComp, driveNodes, driveComp, driveTunnels, driveTunnelReg, driveLogs, driveAssign, driveErrLogs, driveEventsDoc, driveClaims] = await Promise.all([
        fbDisabled ? Promise.resolve(null) : fetch(`${FIREBASE_DB_URL}/cluster/nodes.json`, { signal: ctrl.signal }).then(r => { if (r.status === 404 || r.status === 401) this._fbDisabledUntil = Date.now() + 300000; return r.ok ? r.json() : null; }).catch(() => null),
        fbDisabled ? Promise.resolve(null) : fetch(`${FIREBASE_DB_URL}/cluster/completed.json`, { signal: ctrl.signal }).then(r => r.ok ? r.json() : null).catch(() => null),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('Nodes').catch(() => ({})) : Promise.resolve({}),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('Completed').catch(() => ({})) : Promise.resolve({}),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('Tunnels').catch(() => ({})) : Promise.resolve({}),
        hasDrive ? this.gdriveBackup.readClusterJson('network_tunnels.json').catch(() => null) : Promise.resolve(null),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('Logs').catch(() => ({})) : Promise.resolve({}),
        hasDrive ? this.gdriveBackup.readClusterJson('assignments.json').catch(() => null) : Promise.resolve(null),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('ErrorLogs').catch(() => ({})) : Promise.resolve({}),
        hasDrive ? this.gdriveBackup.readClusterJson('cluster_events.json').catch(() => null) : Promise.resolve(null),
        hasDrive ? this.gdriveBackup.listClusterSubfolderJson('Claims').catch(() => ({})) : Promise.resolve({})
      ]);
      clearTimeout(t);

      if (driveClaims && typeof driveClaims === 'object') {
        const nextClaims = new Map();
        const nowClaimMs = Date.now();
        for (const [k, cData] of Object.entries(driveClaims)) {
          if (!cData || typeof cData !== 'object') continue;
          const lid = cData.lessonId || String(k).replace(/^claim_/i, '');
          const exp = Number(cData.expiresAt || 0);
          if (lid && exp > nowClaimMs && cData.nodeId) {
            nextClaims.set(lid, { nodeId: cData.nodeId, expiresAt: exp });
          }
        }
        this.remoteDriveClaims = nextClaims;
      }

      if (driveErrLogs && typeof driveErrLogs === 'object') {
        this.nodeErrorLogs = driveErrLogs;
      }
      if (driveEventsDoc && Array.isArray(driveEventsDoc.events)) {
        this.mergeClusterEvents(driveEventsDoc.events);
      }

      const mergedTunnels = {
        ...((driveTunnelReg && driveTunnelReg.tunnels && typeof driveTunnelReg.tunnels === 'object') ? driveTunnelReg.tunnels : {}),
        ...(driveTunnels || {})
      };
      const nodesRes = { ...(driveNodes || {}), ...(fbNodes || {}) };
      const compRes = { ...(driveComp || {}), ...(fbComp || {}) };
      const logsMap = driveLogs || {};

      // Drive Tunnels/ da qayd etilgan barcha worker kompyuterlarni (hatto Nodes/ hali yozilmagan bo'lsa ham) qo'shamiz
      for (const [tid, tData] of Object.entries(mergedTunnels)) {
        if (!tData || !tid || tid === 'master_pc' || tData.role === 'master') continue;
        if (!nodesRes[tid]) {
          const tTs = Number(tData.timestamp || 0);
          const isFreshTunnel = tTs > 0 && (Date.now() - tTs < 150000);
          nodesRes[tid] = {
            id: tid,
            name: tData.name || tid.replace(/^node_/i, '').toUpperCase(),
            status: isFreshTunnel ? (tData.status || 'IDLE') : 'OFFLINE',
            localUrl: tData.localUrl || null,
            cloudUrl: tData.cloudUrl || null,
            timestamp: tTs,
            lastSeen: tData.updatedAt || (tTs ? new Date(tTs).toISOString() : '1970-01-01T00:00:00.000Z'),
            completedCount: 0,
            driveAutonomousReady: true,
            fromTunnelRegistry: true
          };
        }
      }

      // Drive assignments.json dan yangi topshiriqlarni qabul qilish (telefon yoki worker avto-vazifa olgan bo'lsa)
      if (driveAssign && typeof driveAssign === 'object' && (Date.now() - (this._lastLocalAssignmentWriteMs || 0) > 12000)) {
        const cleanedRemote = this.enforceExclusiveMap(driveAssign);
        if (JSON.stringify(cleanedRemote) !== JSON.stringify(this.nodeAssignments)) {
          this.nodeAssignments = cleanedRemote;
          this.saveNodeAssignments();
          for (const n of this.nodes.values()) {
            const aliases = this.getAliasKeysForNode(n.id, n);
            let matchedVal = null;
            for (const ak of aliases) {
              if (this.nodeAssignments[ak]) { matchedVal = this.nodeAssignments[ak]; break; }
            }
            const list = this.normalizeCourseList(matchedVal);
            n.targetCourses = list;
            n.targetCourse = list.length > 0 ? list.join(',') : null;
          }
        }
      }

      let updated = false;
      const now = Date.now();
      const probePromises = [];

      if (nodesRes && typeof nodesRes === 'object') {
        for (const [nid, nData] of Object.entries(nodesRes)) {
          if (!nData || !nid || nid === 'master_pc' || nData.role === 'master') continue;
          const tun = mergedTunnels[nid];
          const logEntry = logsMap[nid];
          const existing = this.nodes.get(nid) || { id: nid, name: nData.name || nid, completedCount: 0 };
          existing.name = nData.name || existing.name;
          existing.specs = nData.specs || existing.specs;
          existing.completedCount = Math.max(existing.completedCount || 0, nData.completedCount || 0);
          existing.localUrl = nData.localUrl || (tun && tun.localUrl) || existing.localUrl || null;
          existing.cloudUrl = nData.cloudUrl || (tun && tun.cloudUrl) || existing.cloudUrl || null;
          if (!existing.ip && existing.localUrl) {
            const ipMatch = existing.localUrl.match(/https?:\/\/([^:/]+)/);
            if (ipMatch) existing.ip = ipMatch[1];
          }
          existing.version = nData.version || (logEntry && logEntry.version) || existing.version || null;
          existing.lastError = nData.lastError || (logEntry && logEntry.lastError) || existing.lastError || null;
          existing.lastLog = nData.lastLog || (logEntry && logEntry.logs && logEntry.logs[0] && logEntry.logs[0].message) || existing.lastLog || null;
          existing.driveAutonomousReady = !!nData.driveAutonomousReady || !!logEntry || !!(driveNodes && driveNodes[nid]);

          const ts = Math.max(nData.timestamp || 0, (tun && tun.timestamp) || 0, (logEntry && logEntry.timestamp) || 0);
          const ageMs = now - ts;
          if (ageMs < 120000) {
            existing.status = nData.status || 'IDLE';
            existing.currentTask = nData.currentTask || null;
            existing.currentProgress = nData.progress || null;
            existing.lastSeen = nData.lastSeen || (ts ? new Date(ts).toISOString() : new Date().toISOString());
          } else if (existing.cloudUrl || existing.localUrl) {
            probePromises.push((async () => {
              const live = (await this.probeWorkerStatusUrl(existing.cloudUrl)) || (await this.probeWorkerStatusUrl(existing.localUrl));
              if (live && live.ok) {
                existing.status = live.status || 'IDLE';
                existing.currentTask = live.currentTask || null;
                existing.completedCount = Math.max(existing.completedCount || 0, live.completedTasksCount || 0);
                existing.version = live.version || existing.version;
                existing.lastError = live.browserInitError || existing.lastError;
                existing.lastLog = live.lastLog || existing.lastLog;
                existing.lastSeen = new Date().toISOString();
              }
            })());
          }
          this.nodes.set(nid, existing);
          updated = true;
        }
      }

      if (probePromises.length > 0) {
        await Promise.all(probePromises);
      }

      if (compRes && typeof compRes === 'object') {
        let driveIndexDirty = false;
        for (const [lessonId, info] of Object.entries(compRes)) {
          if (!info || !info.renderedFile) continue;
          if (this.applyDriveCompletedRecord(info, true)) {
            driveIndexDirty = true;
          }
        }
        if (driveIndexDirty && this.gdriveBackup) {
          this.gdriveBackup.saveState();
        }
      }

      if (updated) this.saveState();
    } catch (e) {} finally {
      this._isSyncingAutonomous = false;
    }
  }

  applyDriveCompletedRecord(info, deferDriveSave = false) {
    if (!info || !info.lessonId) return false;
    const metaPath = path.join(OUTPUT_DIR, `video_metadata_${info.lessonId}.json`);
    let existing = {};
    if (fs.existsSync(metaPath)) {
      try { existing = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch (e) {}
    }

    const alreadyRecorded = !!(existing.backedUpToGDrive && existing.driveVideoId === info.driveVideoId);
    const merged = {
      ...existing,
      ...info,
      lessonId: info.lessonId,
      course: info.course || existing.course,
      round: info.round || existing.round,
      lessonNumber: info.round || info.lessonNumber || existing.lessonNumber,
      renderedFile: info.renderedFile || existing.renderedFile,
      thumbnailFile: info.thumbnailFile || existing.thumbnailFile,
      backedUpToGDrive: true,
      syncedFromClusterDrive: true,
      updatedAt: existing.updatedAt || new Date().toISOString()
    };

    if (!alreadyRecorded || !fs.existsSync(metaPath)) {
      merged.updatedAt = new Date().toISOString();
      try {
        fs.writeFileSync(metaPath, JSON.stringify(merged, null, 2), 'utf8');
      } catch (e) {}
    }

    let driveUpdated = false;
    if (this.gdriveBackup && merged.renderedFile && merged.driveVideoId) {
      const existingGd = this.gdriveBackup.state.backedUpFiles[merged.renderedFile];
      if (!existingGd || existingGd.id !== merged.driveVideoId || (merged.sizeBytes && (!existingGd.size || existingGd.size < merged.sizeBytes))) {
        this.gdriveBackup.state.backedUpFiles[merged.renderedFile] = {
          id: merged.driveVideoId,
          name: merged.renderedFile,
          size: merged.sizeBytes || (existingGd && existingGd.size) || 0,
          course: merged.course,
          courseFolder: merged.courseFolderName,
          subFolder: 'Videos',
          uploadedAt: merged.completedAt || new Date().toISOString()
        };
        driveUpdated = true;
      }
      if (merged.thumbnailFile && merged.driveThumbId) {
        const existingTh = this.gdriveBackup.state.backedUpFiles[merged.thumbnailFile];
        if (!existingTh || existingTh.id !== merged.driveThumbId) {
          this.gdriveBackup.state.backedUpFiles[merged.thumbnailFile] = {
            id: merged.driveThumbId,
            name: merged.thumbnailFile,
            course: merged.course,
            courseFolder: merged.courseFolderName,
            subFolder: 'Thumbnails',
            uploadedAt: merged.completedAt || new Date().toISOString()
          };
          driveUpdated = true;
        }
      }
      if (driveUpdated && !deferDriveSave) {
        this.gdriveBackup.saveState();
      }
    }

    this.activeTasks.delete(info.lessonId);
    return !alreadyRecorded || driveUpdated;
  }

  normalizeCourseList(raw) {
    if (!raw || raw === 'all') return [];
    let items = [];
    if (Array.isArray(raw)) {
      items = raw;
    } else if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.toLowerCase() === 'all') return [];
      if (trimmed.startsWith('[')) {
        try {
          const parsed = JSON.parse(trimmed);
          if (Array.isArray(parsed)) items = parsed;
        } catch (e) {
          items = trimmed.split(',');
        }
      } else {
        items = trimmed.split(',');
      }
    }
    const validIds = new Set(LANGUAGES_77.map(l => l.id));
    const seen = new Set();
    const out = [];
    for (const entry of items) {
      const id = String(entry || '').toLowerCase().trim();
      if (id && id !== 'all' && validIds.has(id) && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }

  getAliasKeysForNode(nodeIdentifier, targetNode = null) {
    const keys = new Set();
    const addKey = (k) => {
      if (!k) return;
      const raw = String(k).toLowerCase().trim();
      if (!raw) return;
      keys.add(raw);
      const norm = raw.replace(/[\s-]+/g, '_');
      keys.add(norm);
      const bare = norm.replace(/^node_/, '');
      if (bare) {
        keys.add(bare);
        keys.add(`node_${bare}`);
      }
    };
    addKey(nodeIdentifier);
    if (targetNode) {
      addKey(targetNode.id);
      if (targetNode.name) addKey(targetNode.name);
    }
    if (keys.has('master') || keys.has('node_testnode') || keys.has('workernodetest') || keys.has('testnode')) {
      keys.add('master');
      keys.add('node_testnode');
      keys.add('testnode');
      keys.add('workernodetest');
    }
    return keys;
  }

  enforceExclusiveMap(rawMap) {
    const claimed = new Set();
    const cleaned = {};
    for (const [k, v] of Object.entries(rawMap || {})) {
      const list = this.normalizeCourseList(v);
      const lowK = String(k).toLowerCase();
      const isAliasGroup = Object.keys(cleaned).some(existingKey => {
        const g = this.getAliasKeysForNode(existingKey);
        return g.has(lowK);
      });
      if (isAliasGroup) {
        cleaned[k] = list.length === 0 ? null : (list.length === 1 ? list[0] : list);
        continue;
      }
      const filtered = list.filter(cid => !claimed.has(cid));
      filtered.forEach(cid => claimed.add(cid));
      cleaned[k] = filtered.length === 0 ? null : (filtered.length === 1 ? filtered[0] : filtered);
    }
    return cleaned;
  }

  loadNodeAssignments() {
    const defaults = {
      "node_testnode": "arabic",
      "node_philips": "german"
    };
    if (fs.existsSync(NODE_ASSIGNMENTS_FILE)) {
      try {
        const loaded = JSON.parse(fs.readFileSync(NODE_ASSIGNMENTS_FILE, 'utf8'));
        return this.enforceExclusiveMap(loaded);
      } catch (e) {}
    }
    try {
      fs.writeFileSync(NODE_ASSIGNMENTS_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    } catch (e) {}
    return defaults;
  }

  saveNodeAssignments() {
    try {
      fs.writeFileSync(NODE_ASSIGNMENTS_FILE, JSON.stringify(this.nodeAssignments, null, 2), 'utf8');
    } catch (e) {}
  }

  getCourseDisplayName(courseInput) {
    const list = this.normalizeCourseList(courseInput);
    if (list.length === 0) return "Avtomatik (Barcha tillar)";
    return list.map(courseId => {
      const found = LANGUAGES_77.find(l => l.id === courseId);
      return found ? `${found.flag} ${found.name}` : courseId;
    }).join(', ');
  }

  getNodeDisplayNameByKey(key) {
    const low = String(key || '').toLowerCase();
    for (const n of this.nodes.values()) {
      if ((n.id || '').toLowerCase() === low || (n.name || '').toLowerCase() === low || (`node_${(n.name || '').toLowerCase()}`) === low) {
        return n.name || n.id;
      }
    }
    return key;
  }

  assignNodeCourse(nodeIdentifier, courseOrCourses, options = {}) {
    const selectedList = this.normalizeCourseList(courseOrCourses);
    let targetNode = this.nodes.get(nodeIdentifier);

    if (!targetNode) {
      const lower = (nodeIdentifier || '').toLowerCase();
      for (const [id, n] of this.nodes.entries()) {
        const nameLower = (n.name || '').toLowerCase();
        if (id.toLowerCase() === lower || nameLower === lower || nameLower.includes(lower) || (lower === 'master' && (n.ip === '127.0.0.1' || nameLower.includes('test')))) {
          targetNode = n;
          break;
        }
      }
    }

    const ownKeys = this.getAliasKeysForNode(nodeIdentifier, targetNode);

    // Bitta til bir vaqtda boshqa kompyuterga berilganligini tekshirish
    const conflicts = [];
    const seenConflictKeys = new Set();
    const checkConflict = (ownerKey, ownerLabel, rawAssigned) => {
      if (ownKeys.has(String(ownerKey || '').toLowerCase())) return;
      const otherList = this.normalizeCourseList(rawAssigned);
      for (const cid of selectedList) {
        if (otherList.includes(cid)) {
          const ck = `${ownerLabel}:${cid}`;
          if (!seenConflictKeys.has(ck)) {
            seenConflictKeys.add(ck);
            const langObj = LANGUAGES_77.find(l => l.id === cid);
            conflicts.push({
              course: cid,
              courseName: langObj ? `${langObj.flag} ${langObj.name}` : cid,
              ownerNodeId: ownerKey,
              ownerNodeName: ownerLabel
            });
          }
        }
      }
    };

    for (const n of this.nodes.values()) {
      checkConflict(n.id, n.name || n.id, n.targetCourses || n.targetCourse || this.nodeAssignments[n.id]);
    }
    for (const [k, v] of Object.entries(this.nodeAssignments || {})) {
      checkConflict(k, this.getNodeDisplayNameByKey(k), v);
    }

    if (conflicts.length > 0 && !options.forceReassign) {
      const msg = conflicts.map(c => `${c.courseName} → "${c.ownerNodeName}"`).join('; ');
      return {
        success: false,
        conflict: true,
        conflicts,
        error: `Bitta til bir vaqtda bir necha kompyuterga berilmaydi! Allaqachon band: ${msg}`
      };
    }

    // Agar forceReassign=true bo'lsa, band qilingan tillarni boshqa kompyuterlardan olib tashlaymiz
    if (conflicts.length > 0 && options.forceReassign) {
      const selectedSet = new Set(selectedList);
      for (const [k, v] of Object.entries(this.nodeAssignments || {})) {
        if (ownKeys.has(k.toLowerCase())) continue;
        const filtered = this.normalizeCourseList(v).filter(cid => !selectedSet.has(cid));
        this.nodeAssignments[k] = filtered.length === 0 ? null : (filtered.length === 1 ? filtered[0] : filtered);
      }
      for (const n of this.nodes.values()) {
        if (ownKeys.has((n.id || '').toLowerCase())) continue;
        const filtered = this.normalizeCourseList(n.targetCourses || n.targetCourse).filter(cid => !selectedSet.has(cid));
        n.targetCourses = filtered;
        n.targetCourse = filtered.length === 0 ? null : (filtered.length === 1 ? filtered[0] : filtered.join(','));
      }
    }

    const storedVal = selectedList.length === 0 ? null : (selectedList.length === 1 ? selectedList[0] : selectedList);
    const targetCourseStr = selectedList.length === 0 ? null : selectedList.join(',');

    this._lastLocalAssignmentWriteMs = Date.now();
    for (const k of Object.keys(this.nodeAssignments)) {
      if (ownKeys.has(k.toLowerCase())) {
        delete this.nodeAssignments[k];
      }
    }
    if (targetNode) {
      targetNode.targetCourse = targetCourseStr;
      targetNode.targetCourses = selectedList;
      if (storedVal !== null) {
        this.nodeAssignments[targetNode.id] = storedVal;
        if (targetNode.name) {
          this.nodeAssignments[targetNode.name.toLowerCase()] = storedVal;
        }
      }
    } else if (storedVal !== null) {
      this.nodeAssignments[nodeIdentifier] = storedVal;
      this.nodeAssignments[(nodeIdentifier || '').toLowerCase()] = storedVal;
    }

    this.saveNodeAssignments();
    this.saveState();
    this.pushToFirebase('/cluster/assignments.json', 'PUT', this.nodeAssignments).catch(() => {});

    const courseTitle = this.getCourseDisplayName(selectedList);
    const nodeDisplayName = targetNode ? targetNode.name : nodeIdentifier;
    console.log(`🎯 [Cluster Node] ${nodeDisplayName} ga topshiriq biriktirildi: ${courseTitle}`);

    return {
      success: true,
      nodeId: targetNode ? targetNode.id : nodeIdentifier,
      nodeName: nodeDisplayName,
      targetCourse: targetCourseStr,
      targetCourses: selectedList,
      targetCourseName: courseTitle
    };
  }

  getNodeAssignments() {
    return this.nodeAssignments;
  }

  loadScheduleConfig() {
    const defaults = {
      enabled: true,
      weekdayStartHour: 17,
      weekdayEndHour: 7,
      weekend24h: true,
      forceRunNow: false,
      targetCourse: "chinese"
    };
    if (fs.existsSync(SCHEDULE_CONFIG_FILE)) {
      try {
        return { ...defaults, ...JSON.parse(fs.readFileSync(SCHEDULE_CONFIG_FILE, 'utf8')) };
      } catch (e) {}
    }
    try {
      fs.writeFileSync(SCHEDULE_CONFIG_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    } catch (e) {}
    return defaults;
  }

  saveScheduleConfig(updates) {
    this.scheduleConfig = { ...this.scheduleConfig, ...updates };
    if (updates.targetCourse) {
      this.targetCourse = updates.targetCourse;
    }
    try {
      fs.writeFileSync(SCHEDULE_CONFIG_FILE, JSON.stringify(this.scheduleConfig, null, 2), 'utf8');
    } catch (e) {}
    this.pushToFirebase('/cluster/schedule_config.json', 'PUT', this.scheduleConfig).catch(() => {});
    return this.scheduleConfig;
  }

  getScheduleSettings() {
    const isAllowed = this.isWithinAllowedWorkHours();
    return {
      ...this.scheduleConfig,
      isCurrentlyAllowed: isAllowed,
      serverTime: new Date().toISOString()
    };
  }

  isWithinAllowedWorkHours() {
    if (!this.scheduleConfig || !this.scheduleConfig.enabled) return true;
    if (this.scheduleConfig.forceRunNow) return true;

    const now = new Date();
    const day = now.getDay(); // 0 = Yakshanba, 6 = Shanba
    const hour = now.getHours() + (now.getMinutes() / 60.0);

    // Shanba va Yakshanba 24 soat to'xtovsiz ishlaydi
    if (this.scheduleConfig.weekend24h && (day === 0 || day === 6)) {
      return true;
    }

    // Dushanbadan Jumagacha: 17:00 dan ertasi 07:00 gacha (kechki va tungi soatlar)
    const start = this.scheduleConfig.weekdayStartHour !== undefined ? this.scheduleConfig.weekdayStartHour : 17;
    const end = this.scheduleConfig.weekdayEndHour !== undefined ? this.scheduleConfig.weekdayEndHour : 7;

    if (start > end) {
      return hour >= start || hour < end;
    } else {
      return hour >= start && hour < end;
    }
  }

  loadClusterEvents() {
    const cutoff = Date.parse('2026-12-13T18:00:00.000Z');
    try {
      if (fs.existsSync(CLUSTER_EVENTS_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(CLUSTER_EVENTS_FILE, 'utf8'));
        const list = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.events) ? parsed.events : []);
        return list.filter(ev => ev && Number(ev.timestampMs || 0) > cutoff && !/\x00/.test(String(ev.nodeId || '')));
      }
    } catch (e) {}
    return [];
  }

  saveClusterEvents() {
    try {
      fs.writeFileSync(CLUSTER_EVENTS_FILE, JSON.stringify({
        updatedAt: new Date().toISOString(),
        timestamp: Date.now(),
        events: this.clusterEvents.slice(0, 100)
      }, null, 2), 'utf8');
    } catch (e) {}
  }

  mergeClusterEvents(incomingList = []) {
    if (!Array.isArray(incomingList) || incomingList.length === 0) return;
    const cutoff = Date.parse('2026-12-13T18:00:00.000Z');
    const byId = new Map();
    for (const ev of [...incomingList, ...(this.clusterEvents || [])]) {
      if (ev && ev.id && Number(ev.timestampMs || 0) > cutoff && !/\x00/.test(String(ev.nodeId || '')) && !byId.has(ev.id)) {
        byId.set(ev.id, ev);
      }
    }
    this.clusterEvents = Array.from(byId.values())
      .sort((a, b) => (b.timestampMs || 0) - (a.timestampMs || 0))
      .slice(0, 100);
    this.saveClusterEvents();
  }

  recordClusterEvent(eventObj) {
    const now = Date.now();
    const stamped = {
      id: eventObj.id || `evt_${now}_${Math.random().toString(36).slice(2, 6)}`,
      createdAt: eventObj.createdAt || new Date(now).toISOString(),
      timestampMs: eventObj.timestampMs || now,
      ...eventObj
    };
    const isDup = (this.clusterEvents || []).some(ev =>
      ev.id === stamped.id ||
      (ev.nodeId === stamped.nodeId && ev.type === stamped.type && ev.newCourse === stamped.newCourse && Math.abs((ev.timestampMs || 0) - stamped.timestampMs) < 5 * 60 * 1000)
    );
    if (!isDup) {
      this.clusterEvents = [stamped, ...(this.clusterEvents || [])].slice(0, 100);
      this.saveClusterEvents();
      if (this.gdriveBackup && this.gdriveBackup.drive) {
        this.gdriveBackup.writeClusterJson('cluster_events.json', {
          updatedAt: stamped.createdAt,
          timestamp: stamped.timestampMs,
          events: this.clusterEvents
        }).catch(() => {});
      }
    }
    return stamped;
  }

  getClusterEvents(limit = 30) {
    return (this.clusterEvents || []).slice(0, limit);
  }

  getNodeErrorLogs() {
    return this.nodeErrorLogs || {};
  }

  getClusterNodesList() {
    const list = [];
    this.nodes.forEach(node => {
      const aliases = this.getAliasKeysForNode(node.id, node);
      let mapVal = null;
      for (const ak of aliases) {
        if (this.nodeAssignments[ak]) { mapVal = this.nodeAssignments[ak]; break; }
      }
      const rawAssigned = mapVal || node.targetCourses || node.targetCourse || null;
      const assignedList = this.normalizeCourseList(rawAssigned);
      const targetCourseStr = assignedList.length === 0 ? null : assignedList.join(',');
      list.push({
        id: node.id,
        name: node.name,
        ip: node.ip,
        localUrl: node.localUrl || (node.ip && node.ip !== '127.0.0.1' ? `http://${node.ip}:3100` : null),
        cloudUrl: node.cloudUrl || null,
        status: node.status,
        lastSeen: node.lastSeen,
        completedCount: node.completedCount || 0,
        specs: node.specs || null,
        currentTask: node.currentTask || null,
        currentProgress: node.currentProgress || null,
        targetCourse: targetCourseStr,
        targetCourses: assignedList,
        targetCourseName: this.getCourseDisplayName(assignedList),
        version: node.version || null,
        lastError: node.lastError || null,
        lastLog: node.lastLog || null,
        driveAutonomousReady: !!node.driveAutonomousReady
      });
    });
    return list;
  }

  loadState() {
    if (fs.existsSync(CLUSTER_STATE_FILE)) {
      try {
        const raw = JSON.parse(fs.readFileSync(CLUSTER_STATE_FILE, 'utf8'));
        if (raw.nodes) {
          raw.nodes.forEach(n => {
            n.status = 'OFFLINE';
            n.currentTask = null;
            n.targetCourse = this.nodeAssignments[n.id] || (n.name ? this.nodeAssignments[n.name.toLowerCase()] : null) || n.targetCourse || null;
            this.nodes.set(n.id, n);
          });
        }
      } catch (e) {}
    }
  }

  saveState() {
    try {
      const arr = Array.from(this.nodes.values()).map(n => ({
        id: n.id,
        name: n.name,
        ip: n.ip,
        specs: n.specs,
        completedCount: n.completedCount || 0,
        targetCourse: n.targetCourse || null,
        lastSeen: n.lastSeen
      }));
      fs.writeFileSync(CLUSTER_STATE_FILE, JSON.stringify({ nodes: arr, updatedAt: new Date().toISOString() }, null, 2), 'utf8');
    } catch (e) {}
  }

  // 1. Yangi kompyuterni klasterga ro'yxatga olish (Smart Deduplication & Reconnect)
  registerNode(nodeData, clientIp) {
    const rawIp = (clientIp || nodeData.ip || '127.0.0.1').replace(/^::ffff:/, '');
    const cleanName = (nodeData.name || '').trim();
    const normalizedName = cleanName.toLowerCase();

    // 1. Bir xil nomdagi yoki bir xil ID ga ega mavjud tugunlarni topish
    let existingNode = null;
    let oldIdsToDelete = [];

    for (const [existingId, n] of this.nodes.entries()) {
      const matchId = (nodeData.id && existingId === nodeData.id);
      const matchName = (normalizedName && (n.name || '').trim().toLowerCase() === normalizedName);
      if (matchId || matchName) {
        if (!existingNode) {
          existingNode = n;
        } else {
          // Boshqa eski dublikatlarning yakunlangan darslarini jamlash
          existingNode.completedCount = Math.max(existingNode.completedCount || 0, (existingNode.completedCount || 0) + (n.completedCount || 0));
          oldIdsToDelete.push(existingId);
        }
      }
    }

    // Eski ortiqcha oflayn nusxalarni xotiradan tozalash
    for (const deadId of oldIdsToDelete) {
      this.nodes.delete(deadId);
    }

    const primaryId = nodeData.id || (existingNode ? existingNode.id : `node_${normalizedName.replace(/[^a-z0-9]/g, '_') || Date.now()}`);

    const node = {
      id: primaryId,
      name: cleanName || (existingNode ? existingNode.name : `Worker-PC-${this.nodes.size + 1}`),
      ip: rawIp,
      specs: nodeData.specs || (existingNode ? existingNode.specs : { cpu: 'N/A', gpu: 'N/A', ramGB: 'N/A' }),
      status: 'IDLE',
      currentTask: null,
      targetCourse: this.nodeAssignments[primaryId] || (cleanName ? this.nodeAssignments[cleanName.toLowerCase()] : null) || (existingNode ? existingNode.targetCourse : null) || null,
      completedCount: (existingNode ? existingNode.completedCount : 0) || 0,
      registeredAt: existingNode?.registeredAt || new Date().toISOString(),
      lastSeen: new Date().toISOString()
    };

    // Agar ID yangilangan bo'lsa, eski kalitni o'chirish
    if (existingNode && existingNode.id !== primaryId) {
      this.nodes.delete(existingNode.id);
    }

    this.nodes.set(primaryId, node);
    this.saveState();
    return { success: true, node: node, id: primaryId };
  }

  // 2. Heartbeat (Tiriklik signali va progress)
  receiveHeartbeat(nodeId, heartbeatData) {
    let node = this.nodes.get(nodeId);
    // Agar ID topilmasa, nom orqali qidirish (fallback)
    if (!node && heartbeatData?.name) {
      const nName = heartbeatData.name.trim().toLowerCase();
      for (const n of this.nodes.values()) {
        if ((n.name || '').trim().toLowerCase() === nName) {
          node = n;
          break;
        }
      }
    }

    if (!node) return { ok: false, error: "Node ro'yxatdan o'tmagan" };

    node.lastSeen = new Date().toISOString();
    node.status = heartbeatData.status || (node.currentTask ? 'RENDERING' : 'IDLE');
    if (heartbeatData.currentTask) {
      node.currentTask = heartbeatData.currentTask;
    }
    if (heartbeatData.progress) {
      node.currentProgress = heartbeatData.progress; // e.g. { percent: 50, stage: 'Slide 2/4 Audio' }
    }
    if (heartbeatData.lastError !== undefined) {
      node.lastError = heartbeatData.lastError || null;
    }
    return { ok: true };
  }

  setTargetCourse(course) {
    this.targetCourse = course;
    console.log(`🎯 [Cluster Master] Maqsadli render kursi o'rnatildi: ${course || 'Barcha tillar'}`);
    return this.targetCourse;
  }

  getTargetCourse() {
    return this.targetCourse;
  }

  // 3. Navbatdagi darsni birorta kompyuterga topshirish (Atomic Claim)
  claimNextTask(nodeId) {
    const node = this.nodes.get(nodeId);
    if (!node) throw new Error("Worker ro'yxatdan o'tmagan");

    // Ish soatlari nazorati: Dushanbadan jumagacha 17:00 dan 07:00 gacha, Shanba-Yakshanba 24 soat
    if (!this.isWithinAllowedWorkHours()) {
      node.status = 'SCHEDULE_WAITING';
      return {
        hasTask: false,
        scheduleRestricted: true,
        message: `Hozir ish vaqti emas. Ish soatlari: Dushanba-Juma ${this.scheduleConfig.weekdayStartHour}:00 - ${this.scheduleConfig.weekdayEndHour}:00 (Shanba-Yakshanba 24 soat).`,
        schedule: this.getScheduleSettings()
      };
    }

    const now = Date.now();
    const TASK_TIMEOUT_MS = 15 * 60 * 1000; // 15 daqiqa

    // Maqsadli til(lar) bo'yicha saralash + eksklyuziv himoya (bitta til bir vaqtda ikki kompyuterda ishlamasin):
    const rawNodeAssign = (node && (node.targetCourses || node.targetCourse)) ||
                          this.nodeAssignments[nodeId] ||
                          (node && node.name && this.nodeAssignments[node.name.toLowerCase()]);
    const nodeAssignedList = this.normalizeCourseList(rawNodeAssign);
    const ownKeys = this.getAliasKeysForNode(nodeId, node);

    const reservedByOthers = new Set();
    for (const other of this.nodes.values()) {
      if (ownKeys.has((other.id || '').toLowerCase())) continue;
      for (const cid of this.normalizeCourseList(other.targetCourses || other.targetCourse || this.nodeAssignments[other.id])) {
        reservedByOthers.add(cid);
      }
    }
    for (const [k, v] of Object.entries(this.nodeAssignments || {})) {
      if (ownKeys.has(k.toLowerCase())) continue;
      for (const cid of this.normalizeCourseList(v)) {
        reservedByOthers.add(cid);
      }
    }

    const driveIndex = (this.gdriveBackup && this.gdriveBackup.state && this.gdriveBackup.state.backedUpFiles) || {};
    const minValidMp4 = 2 * 1024 * 1024;

    const isLessonDone = (langId, round) => {
      if (langId === 'russian' && isRussianAlreadyPublishedRound(round)) return true;
      const { lessonId, fName } = getCanonicalCourseLessonMeta(langId, round);
      const isRus = langId === 'russian';
      const d1 = driveIndex[fName];
      const d2 = driveIndex[`${lessonId}.mp4`];
      const d1Ts = d1 && (d1.uploadedAt || d1.modifiedTime);
      const d2Ts = d2 && (d2.uploadedAt || d2.modifiedTime);
      const isLegacyFile = (fn, ts) => isRus
        ? isLegacyPreStudioProRussianVideo(fn, ts)
        : (isStalePreQuarantinePolyglotVideo(fn, ts) || isLegacyPreStudioProPolyglotVideo(fn, ts));
      const d1Valid = d1 && (!d1.size || d1.size >= minValidMp4) && !isLegacyFile(fName, d1Ts) && !(d1.courseFolder && String(d1.courseFolder).includes('Karantin'));
      const d2Valid = d2 && (!d2.size || d2.size >= minValidMp4) && !isLegacyFile(`${lessonId}.mp4`, d2Ts) && !(d2.courseFolder && String(d2.courseFolder).includes('Karantin'));
      if (d1Valid || d2Valid) return true;
      const metaPath = path.join(OUTPUT_DIR, `video_metadata_${lessonId}.json`);
      const targetVideo = path.join(OUTPUT_DIR, fName);
      if (fs.existsSync(metaPath)) {
        try {
          const m = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
          const mTs = m.syncedAt || m.renderedAt || m.updatedAt;
          const isV3 = Number(m.curriculumVersion || 0) >= 3 && !isLegacyFile(fName, mTs);
          if (isV3 && (m.transferredToPhone || m.backedUpToGDrive)) {
            return true;
          }
          if (isV3 && fs.existsSync(targetVideo) && fs.statSync(targetVideo).size >= minValidMp4 && !isLegacyFile(fName, fs.statSync(targetVideo).mtimeMs)) {
            return true;
          }
        } catch (e) {}
      }
      return false;
    };

    const pickFromPool = (pool) => {
      let unfinishedSeen = 0;
      for (let round = 1; round <= 200; round++) {
        for (const lang of pool) {
          if (isLessonDone(lang.id, round)) continue;
          unfinishedSeen++;
          const { lessonId } = getCanonicalCourseLessonMeta(lang.id, round);
          const active = this.activeTasks.get(lessonId);
          if (active && active.expiresAt > now && active.nodeId !== nodeId) continue;
          const remoteClaim = this.remoteDriveClaims.get(lessonId);
          if (remoteClaim && remoteClaim.expiresAt > now && remoteClaim.nodeId !== nodeId) continue;

          this.activeTasks.set(lessonId, {
            nodeId: nodeId,
            claimedAt: now,
            expiresAt: now + TASK_TIMEOUT_MS
          });
          node.status = 'RENDERING';
          node.currentTask = {
            lessonId,
            course: lang.id,
            courseName: lang.name,
            flag: lang.flag,
            round,
            title: `${lang.name}: ${round}-Dars`
          };
          return {
            claimed: {
              hasTask: true,
              task: {
                id: lang.id,
                name: lang.name,
                lessonId,
                course: lang.id,
                courseName: lang.name,
                flag: lang.flag,
                round,
                native: lang.native,
                voice: lang.voice,
                t1: lang.t1,
                t2: lang.t2
              }
            },
            unfinishedSeen
          };
        }
      }
      return { claimed: null, unfinishedSeen };
    };

    if (nodeAssignedList.length > 0) {
      const assignedLangs = nodeAssignedList
        .filter(id => !reservedByOthers.has(id))
        .map(id => LANGUAGES_77.find(l => l.id === id))
        .filter(Boolean);

      const ownRes = pickFromPool(assignedLangs);
      if (ownRes.claimed) return ownRes.claimed;

      // Barcha biriktirilgan kurslar tugallangan bo'lsa -> belgilanmagan kursni avtomatik vazifa qilib oladi va telefonga xabar yuboradi!
      if (ownRes.unfinishedSeen === 0) {
        const nextUnassigned = ALL_POLYGLOT_75.find(lang => {
          if (reservedByOthers.has(lang.id)) return false;
          for (let r = 1; r <= 200; r++) {
            if (!isLessonDone(lang.id, r)) return true;
          }
          return false;
        });

        if (nextUnassigned) {
          const completedNames = assignedLangs.map(l => `${l.flag} ${l.name}`);
          this.assignNodeCourse(nodeId, [nextUnassigned.id], { forceReassign: false });
          this.recordClusterEvent({
            type: 'auto_assigned_unassigned_course',
            nodeId,
            nodeName: node.name || nodeId,
            completedCourses: nodeAssignedList,
            completedCourseNames: completedNames,
            newCourse: nextUnassigned.id,
            newCourseName: nextUnassigned.name,
            newCourseFlag: nextUnassigned.flag || '🌍',
            title: `🎉 ${node.name || nodeId} barcha vazifalarini tugatdi!`,
            message: `${node.name || nodeId} biriktirilgan darslarni (${completedNames.join(', ')}) yakunlab, telefon orqali belgilanmagan ${nextUnassigned.flag || '🌍'} ${nextUnassigned.name} darslarini o'ziga vazifa qilib oldi!`
          });
          const nextPick = pickFromPool([nextUnassigned]);
          if (nextPick.claimed) return nextPick.claimed;
        }
      }
      return { hasTask: false, message: "Biriktirilgan darslar yakunlangan yoki hozir band." };
    }

    const globalList = this.normalizeCourseList(this.targetCourse);
    const seenPool = new Set();
    const orderedPool = [];
    for (const id of globalList) {
      const langObj = ALL_POLYGLOT_75.find(l => l.id === id);
      if (langObj && !seenPool.has(langObj.id) && !reservedByOthers.has(langObj.id)) {
        seenPool.add(langObj.id);
        orderedPool.push(langObj);
      }
    }
    for (const langObj of ALL_POLYGLOT_75) {
      if (!seenPool.has(langObj.id) && !reservedByOthers.has(langObj.id)) {
        seenPool.add(langObj.id);
        orderedPool.push(langObj);
      }
    }
    const openRes = pickFromPool(orderedPool);
    if (openRes.claimed) return openRes.claimed;

    return { hasTask: false, message: "Hozircha navbatda barcha darslar tugagan!" };
  }

  // 4. Kompyuterdan tayyor darsni qabul qilish va Sifat Nazorati (Quality Gate)
  async submitTaskResult(nodeId, lessonId, videoBuffer, thumbBuffer, metadata) {
    let node = this.nodes.get(nodeId);
    if (!node) {
      node = { id: nodeId, name: 'Worker-PC', ip: 'remote', completedCount: 0 };
      this.nodes.set(nodeId, node);
    }

    const tempVideo = path.join(OUTPUT_DIR, `inspect_temp_${lessonId}.mp4`);
    const tempThumb = path.join(OUTPUT_DIR, `inspect_temp_${lessonId}.png`);

    try {
      fs.writeFileSync(tempVideo, videoBuffer);
      if (thumbBuffer) fs.writeFileSync(tempThumb, thumbBuffer);

      // SIFAT NAZORATI: Ovoz va tasvir sifatini to'liq tekshirish
      const inspection = await this.inspector.inspectLessonPackage(tempVideo, tempThumb, metadata);

      if (!inspection.passed) {
        // Sifat tekshiruvidan o'tmadi!
        try { fs.unlinkSync(tempVideo); } catch (e) {}
        try { fs.unlinkSync(tempThumb); } catch (e) {}
        return {
          accepted: false,
          error: "Sifat talablariga mos kelmadi",
          issues: inspection.issues,
          score: inspection.score
        };
      }

      // Sifat 100% tasdiqlandi! Asosiy fayllarni joylashtirish (xavfsiz usulda)
      const targetVideo = path.join(OUTPUT_DIR, metadata.renderedFile || `lesson_${metadata.course}_${String(metadata.round).padStart(3, '0')}.mp4`);
      const targetThumb = path.join(OUTPUT_DIR, metadata.thumbnailFile || `thumbnail_${metadata.course}_${String(metadata.round).padStart(3, '0')}.png`);
      const metaPath = path.join(OUTPUT_DIR, `video_metadata_${lessonId}.json`);

      if (fs.existsSync(tempVideo)) {
        try {
          fs.copyFileSync(tempVideo, targetVideo);
        } catch (copyErr) {
          fs.writeFileSync(targetVideo, videoBuffer);
        }
      } else {
        fs.writeFileSync(targetVideo, videoBuffer);
      }

      if (thumbBuffer) {
        if (fs.existsSync(tempThumb)) {
          try {
            fs.copyFileSync(tempThumb, targetThumb);
          } catch (copyErr) {
            fs.writeFileSync(targetThumb, thumbBuffer);
          }
        } else {
          fs.writeFileSync(targetThumb, thumbBuffer);
        }
      }

      // Metadata yozish
      const metaToSave = {
        ...metadata,
        verifiedQualityScore: inspection.score,
        inspectedAt: new Date().toISOString(),
        renderedByNode: { id: node.id, name: node.name, ip: node.ip }
      };
      fs.writeFileSync(metaPath, JSON.stringify(metaToSave, null, 2), 'utf8');

      // Tozalash
      try { fs.unlinkSync(tempVideo); } catch (e) {}
      try { fs.unlinkSync(tempThumb); } catch (e) {}

      // Vazifani yopish
      this.activeTasks.delete(lessonId);
      node.status = 'IDLE';
      node.currentTask = null;
      node.completedCount = (node.completedCount || 0) + 1;
      this.saveState();

      return {
        accepted: true,
        score: inspection.score,
        metrics: inspection.metrics,
        message: `✅ Sifat 100% tasdiqlandi: ${metadata.renderedFile}`
      };
    } catch (err) {
      try { fs.unlinkSync(tempVideo); } catch (e) {}
      try { fs.unlinkSync(tempThumb); } catch (e) {}
      throw err;
    }
  }

  // 5. Sog'liq nazorati (Muddati o'tgan vazifalarni qaytarish va eski arvohlarni tozalash)
  healthCheck() {
    const now = Date.now();
    const HEARTBEAT_TIMEOUT_MS = 150 * 1000; // 2.5 daqiqa jimlik (og'ir FFmpeg/slayd renderi paytida uzilmaslik uchun)

    for (const [id, node] of this.nodes.entries()) {
      const lastSeenTime = new Date(node.lastSeen).getTime();
      if (now - lastSeenTime > HEARTBEAT_TIMEOUT_MS) {
        if (node.status !== 'OFFLINE') {
          node.status = 'OFFLINE';
          if (node.currentTask) {
            // Vazifani bekor qilib navbatga qaytaramiz
            this.activeTasks.delete(node.currentTask.lessonId);
            node.currentTask = null;
          }
        }
      }
    }

    // Bir xil nomli takroriy oflayn tugunlarni avtomatik birlashtirish va tozalash
    this.pruneDuplicateNodes();
  }

  // 5.1. Takroriy va soxta (arvoh) oflayn tugunlarni tozalash
  pruneDuplicateNodes() {
    const byName = new Map(); // normalizedName -> array of nodes
    for (const [id, node] of this.nodes.entries()) {
      const key = (node.name || '').trim().toLowerCase();
      if (!byName.has(key)) byName.set(key, []);
      byName.get(key).push(node);
    }

    let modified = false;
    for (const [name, list] of byName.entries()) {
      if (list.length > 1) {
        // Eng yangi yoki faol tugunni aniqlash
        list.sort((a, b) => {
          if (a.status !== 'OFFLINE' && b.status === 'OFFLINE') return -1;
          if (b.status !== 'OFFLINE' && a.status === 'OFFLINE') return 1;
          return new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime();
        });

        const primary = list[0];
        // Barcha nusxalardagi maksimal yoki umumiy darslar sonini olish
        let maxCompleted = primary.completedCount || 0;
        list.forEach(n => {
          if ((n.completedCount || 0) > maxCompleted) maxCompleted = n.completedCount;
        });
        primary.completedCount = maxCompleted;

        // Qolgan barcha eski/arvoh nusxalarni xotiradan o'chirish
        for (let i = 1; i < list.length; i++) {
          this.nodes.delete(list[i].id);
          modified = true;
        }
      }
    }

    // test_node yoki 0 darsli eski qoldiqlarni tozalash
    for (const [id, node] of this.nodes.entries()) {
      if ((id.startsWith('test_node') || id === 'node_livetestnode') && node.status === 'OFFLINE') {
        this.nodes.delete(id);
        modified = true;
      }
      // 48 soatdan oshiq oflayn bo'lgan qadimiy tugunlarni tozalash (foydalanuvchi interfeysini toza saqlash)
      const lastSeenTime = new Date(node.lastSeen).getTime();
      const now = Date.now();
      if (node.status === 'OFFLINE' && (now - lastSeenTime > 48 * 60 * 60 * 1000) && id !== 'node_philips' && id !== 'node_testnode') {
        this.nodes.delete(id);
        modified = true;
      }
    }

    if (modified) {
      this.saveState();
    }
    return { prunedCount: modified ? 1 : 0 };
  }

  // 5.2. Muayyan tugunni qo'lda butunlay o'chirish
  deleteNode(nodeId) {
    if (this.nodes.has(nodeId)) {
      const n = this.nodes.get(nodeId);
      if (n.currentTask) {
        this.activeTasks.delete(n.currentTask.lessonId);
      }
      this.nodes.delete(nodeId);
      this.saveState();
      return true;
    }
    return false;
  }

  // 6. Klaster umumiy statistikasi
  getClusterStats() {
    this.pruneDuplicateNodes(); // Har safar toza holatda ko'rsatish
    const nodesList = this.getClusterNodesList();
    const onlineNodes = nodesList.filter(n => n.status !== 'OFFLINE');
    const renderingNodes = nodesList.filter(n => n.status === 'RENDERING');

    return {
      totalRegisteredNodes: nodesList.length,
      onlineNodesCount: onlineNodes.length,
      activeRenderingCount: renderingNodes.length,
      activeTasksCount: this.activeTasks.size,
      nodes: nodesList
    };
  }
}

const masterCluster = new MasterClusterController();

module.exports = { MasterClusterController, masterCluster };
