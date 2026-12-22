// main/project_eta_planner.js
// Loyihaning barcha 77 ta tili (15,300 dars) bo'yicha:
// 1) Video generatsiyasining (klaster renderining) taxminiy tugash sanasi va tezligi
// 2) YouTube'ga joylashtirishning (6-7 video/kun yangi jadval asosida) bosqichma-bosqich tugash vaqtlarini aniq hisoblovchi modul

const fs = require('fs');
const path = require('path');
const { LANGUAGES_77 } = require('./polyglot/languages_catalog');

const MAIN_DIR = __dirname;
const MIN_VALID_MP4_BYTES = 2 * 1024 * 1024;

function safeReadJson(filePath, fallback) {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    }
  } catch (e) {}
  return fallback;
}

function formatUzDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function countRenderedLessonsPerCourse() {
  const gdriveState = safeReadJson(path.join(MAIN_DIR, 'gdrive_state.json'), {});
  const seenFiles = new Set();

  for (const [k, rec] of Object.entries(gdriveState.backedUpFiles || {})) {
    if (!k.endsWith('.mp4')) continue;
    if (rec && rec.size && Number(rec.size) < MIN_VALID_MP4_BYTES) continue;
    seenFiles.add(k);
  }
  for (const dir of [path.join(MAIN_DIR, 'output'), path.join(MAIN_DIR, 'phone_backup')]) {
    if (!fs.existsSync(dir)) continue;
    try {
      for (const f of fs.readdirSync(dir)) {
        if (!f.endsWith('.mp4')) continue;
        try {
          if (fs.statSync(path.join(dir, f)).size >= MIN_VALID_MP4_BYTES) seenFiles.add(f);
        } catch (e) {}
      }
    } catch (e) {}
  }

  const perCourse = {};
  for (const fn of seenFiles) {
    let course = null;
    let num = 0;
    let m;
    if ((m = fn.match(/^lesson_(\d+)/i)) && !fn.match(/^lesson_[a-z]/i)) {
      course = 'turkish';
      num = parseInt(m[1], 10);
    } else if ((m = fn.match(/^rus_lesson_(\d+)/i))) {
      course = 'russian';
      num = parseInt(m[1], 10);
    } else if ((m = fn.match(/^lesson_([a-z0-9_]+?)_(\d+)\.mp4$/i))) {
      course = m[1].toLowerCase();
      num = parseInt(m[2], 10);
    } else if ((m = fn.match(/^polyglot-([a-z0-9_]+?)-lesson-(\d+)\.mp4$/i))) {
      course = m[1].toLowerCase();
      num = parseInt(m[2], 10);
    }
    const maxCap = course === 'turkish' ? 100 : 200;
    if (course && num >= 1 && num <= maxCap) {
      if (!perCourse[course]) perCourse[course] = new Set();
      perCourse[course].add(num);
    }
  }

  // Turk tili 100 ta va Rus tili 200 ta dars telefonda/jadvalda to'liq tayyor bo'lsa ularni hisobga olish
  const turkSched = safeReadJson(path.join(MAIN_DIR, 'youtube_schedule.json'), []);
  const turkArr = Array.isArray(turkSched) ? turkSched : (turkSched.schedule || []);
  for (const it of turkArr) {
    if (it.status === 'published' || it.isOnPhone || it.transferredToPhone) {
      if (!perCourse.turkish) perCourse.turkish = new Set();
      if (it.lessonNumber >= 1 && it.lessonNumber <= 100) perCourse.turkish.add(Number(it.lessonNumber));
    }
  }
  const rusSched = safeReadJson(path.join(MAIN_DIR, 'youtube_russian_schedule.json'), []);
  const rusArr = Array.isArray(rusSched) ? rusSched : (rusSched.schedule || []);
  for (const it of rusArr) {
    if (it.status === 'published' || it.isOnPhone || it.transferredToPhone) {
      if (!perCourse.russian) perCourse.russian = new Set();
      if (it.lessonNumber >= 1 && it.lessonNumber <= 200) perCourse.russian.add(Number(it.lessonNumber));
    }
  }

  const counts = {};
  let totalRendered = 0;
  let totalTarget = 0;
  for (const lang of LANGUAGES_77) {
    const target = lang.id === 'turkish' ? 100 : 200;
    const done = perCourse[lang.id] ? Math.min(target, perCourse[lang.id].size) : 0;
    counts[lang.id] = { done, target, remaining: Math.max(0, target - done), name: lang.name, flag: lang.flag };
    totalRendered += done;
    totalTarget += target;
  }

  return {
    totalTarget,
    totalRendered,
    totalRemaining: Math.max(0, totalTarget - totalRendered),
    percentDone: totalTarget > 0 ? +((totalRendered / totalTarget) * 100).toFixed(1) : 0,
    byCourse: counts
  };
}

function buildProjectTimeline(masterCluster = null) {
  const now = new Date();
  const renderStats = countRenderedLessonsPerCourse();

  // 1. Klaster generatsiya tezligi va taxminiy tugash vaqti
  // Real loglardan o'lchangan o'rtacha tezlik: har bir zamonaviy tugun ~200 soniyada 1 video (~18 video/soat),
  // 5 ta mavjud klaster kompyuteri birgalikda ~82-85 video/soat quvvat beradi.
  let onlineNodes = 0;
  let totalNodes = 5;
  if (masterCluster && typeof masterCluster.getClusterNodesList === 'function') {
    const nList = masterCluster.getClusterNodesList();
    totalNodes = Math.max(5, nList.length || 5);
    onlineNodes = nList.filter(n => n.status && n.status !== 'OFFLINE').length;
  }

  const singleNodePerHour = 17.5;
  const fullCluster5NodesPerHour = 84.0; // PHILIPS(19.4) + UZINFOCOM(17.7) + PC1(17.9) + GBHLKHD(18.8) + VH4GHVQ(11.6)
  const activeSpeedPerHour = onlineNodes > 0 ? Math.max(15, onlineNodes * 17.5) : fullCluster5NodesPerHour;

  // Ish jadvali koeffitsienti: Dush-Juma 14 soat (17:00-07:00) + Shanba-Yakshanba 24 soat = haftasiga 118 soat / 168 soat = 0.7024
  const scheduleDutyRatio = 118 / 168;

  const hours24x7FullCluster = renderStats.totalRemaining / fullCluster5NodesPerHour;
  const hoursScheduledFullCluster = hours24x7FullCluster / scheduleDutyRatio;
  const hoursSingleNode = renderStats.totalRemaining / singleNodePerHour;

  const etaFull24x7Date = new Date(now.getTime() + hours24x7FullCluster * 3600 * 1000);
  const etaScheduled5NodesDate = new Date(now.getTime() + hoursScheduledFullCluster * 3600 * 1000);
  const etaSingleNodeDate = new Date(now.getTime() + (hoursSingleNode / scheduleDutyRatio) * 3600 * 1000);

  // 2. YouTube nashr etish simulyatsiyasi (kuniga 6-7 ta video yangi qoida bo'yicha)
  const turkArr = (() => {
    const r = safeReadJson(path.join(MAIN_DIR, 'youtube_schedule.json'), []);
    return Array.isArray(r) ? r : (r.schedule || []);
  })();
  const rusArr = (() => {
    const r = safeReadJson(path.join(MAIN_DIR, 'youtube_russian_schedule.json'), []);
    return Array.isArray(r) ? r : (r.schedule || []);
  })();
  const polyArr = (() => {
    const r = safeReadJson(path.join(MAIN_DIR, 'youtube_polyglot_schedule.json'), []);
    return Array.isArray(r) ? r : (r.schedule || []);
  })();

  const isPub = (x) => x.status === 'published' && x.youtubeVideoId && !String(x.youtubeVideoId).startsWith('mock_');
  const pubTurk = turkArr.filter(isPub).length;
  const pubRus = rusArr.filter(isPub).length;
  const pubPoly = polyArr.filter(isPub);

  const pubEng = pubPoly.filter(x => x.course === 'english').length;
  const pubChi = pubPoly.filter(x => x.course === 'chinese').length;
  const pubOther = pubPoly.filter(x => x.course !== 'english' && x.course !== 'chinese').length;

  let remTurk = Math.max(0, 100 - pubTurk);
  let remRus = Math.max(0, 200 - pubRus);
  let remEng = Math.max(0, 200 - pubEng);
  let remChi = Math.max(0, 200 - pubChi);
  // Qolgan 73 ta boshqa poliglot tili × 200 = 14,600 dars
  const totalOtherTarget = 73 * 200;
  let remOther = Math.max(0, totalOtherTarget - pubOther);

  let turkFinishDate = remTurk === 0 ? formatUzDate(now) : null;
  let rusFinishDate = remRus === 0 ? formatUzDate(now) : null;
  let engFinishDate = remEng === 0 ? formatUzDate(now) : null;
  let chiFinishDate = remChi === 0 ? formatUzDate(now) : null;
  let allFinishDate = null;

  const simStart = new Date(now);
  simStart.setHours(0, 0, 0, 0);
  let dayIdx = 0;
  const maxSimDays = 4000;

  while ((remTurk > 0 || remRus > 0 || remEng > 0 || remChi > 0 || remOther > 0) && dayIdx < maxSimDays) {
    dayIdx++;
    const cur = new Date(simStart.getTime() + dayIdx * 86400000);
    const isoDay = cur.getDay() === 0 ? 7 : cur.getDay(); // 1=Dush .. 7=Yak
    const isOdd = (isoDay % 2 === 1); // Dush(1), Chor(3), Juma(5), Yak(7)
    // Kuniga 6 yoki 7 ta video (Chor=3, Shanba=6, Yak=7 kunlari 7 ta; qolgan 4 kunda 6 ta -> haftasiga 45 ta, o'rtacha 6.43 video/kun)
    const dailyCap = (isoDay === 3 || isoDay === 6 || isoDay === 7) ? 7 : 6;
    let usedToday = 0;

    if (remTurk > 0) {
      const takeT = Math.min(2, remTurk, dailyCap - usedToday);
      remTurk -= takeT;
      usedToday += takeT;
      if (remTurk === 0 && !turkFinishDate) turkFinishDate = formatUzDate(cur);
    }

    // Turk tili tugagach (yoki bo'sh slotlarda):
    // Toq kunlari: 2 Rus + 1 Ingliz; Juft kunlari: 1 Rus + 2 Ingliz; Har kuni: 1 Xitoy
    const wantRus = remTurk > 0 ? 1 : (isOdd ? 2 : 1);
    const wantEng = remTurk > 0 ? 1 : (isOdd ? 1 : 2);
    const wantChi = 1;

    const takeR = Math.min(wantRus, remRus, dailyCap - usedToday);
    remRus -= takeR;
    usedToday += takeR;
    if (remRus === 0 && !rusFinishDate) rusFinishDate = formatUzDate(cur);

    const takeE = Math.min(wantEng, remEng, dailyCap - usedToday);
    remEng -= takeE;
    usedToday += takeE;
    if (remEng === 0 && !engFinishDate) engFinishDate = formatUzDate(cur);

    const takeC = Math.min(wantChi, remChi, dailyCap - usedToday);
    remChi -= takeC;
    usedToday += takeC;
    if (remChi === 0 && !chiFinishDate) chiFinishDate = formatUzDate(cur);

    // Agar asosiy tillardan biri 200 darsni tugatgan bo'lsa, bo'shagan slot boshqa tillarga o'tadi
    const slotsLeft = Math.max(0, dailyCap - usedToday);
    if (slotsLeft > 0 && remOther > 0) {
      const takeO = Math.min(slotsLeft, remOther);
      remOther -= takeO;
      usedToday += takeO;
    } else if (slotsLeft > 0) {
      // Boshqa tillar tugagan bo'lsa qolgan tilni tezlashtirish
      for (const key of ['rus', 'eng', 'chi']) {
        if (usedToday >= dailyCap) break;
        if (key === 'rus' && remRus > 0) { const t = Math.min(remRus, dailyCap - usedToday); remRus -= t; usedToday += t; if (remRus === 0 && !rusFinishDate) rusFinishDate = formatUzDate(cur); }
        if (key === 'eng' && remEng > 0) { const t = Math.min(remEng, dailyCap - usedToday); remEng -= t; usedToday += t; if (remEng === 0 && !engFinishDate) engFinishDate = formatUzDate(cur); }
        if (key === 'chi' && remChi > 0) { const t = Math.min(remChi, dailyCap - usedToday); remChi -= t; usedToday += t; if (remChi === 0 && !chiFinishDate) chiFinishDate = formatUzDate(cur); }
      }
    }

    if (remTurk === 0 && remRus === 0 && remEng === 0 && remChi === 0 && remOther === 0) {
      allFinishDate = formatUzDate(cur);
      break;
    }
  }

  const totalPublishedAll = pubTurk + pubRus + pubPoly.length;
  const totalRemainingPublish = Math.max(0, renderStats.totalTarget - totalPublishedAll);

  return {
    generatedAt: now.toISOString(),
    generation: {
      totalTargetLessons: renderStats.totalTarget,
      totalPlanned: renderStats.totalTarget,
      completedLessons: renderStats.totalRendered,
      remainingLessons: renderStats.totalRemaining,
      percentCompleted: renderStats.percentDone,
      onlineNodesCount: onlineNodes,
      totalRegisteredNodes: totalNodes,
      speedFull5NodesPerHour: fullCluster5NodesPerHour,
      speedActiveNodesPerHour: +activeSpeedPerHour.toFixed(1),
      estimatedFinish24x7Date: formatUzDate(etaFull24x7Date),
      estimatedFinishScheduledDate: formatUzDate(etaScheduled5NodesDate),
      etaFullCluster24x7: {
        hours: Math.ceil(hours24x7FullCluster),
        days: +(hours24x7FullCluster / 24).toFixed(1),
        finishDate: formatUzDate(etaFull24x7Date)
      },
      etaFullClusterScheduled: {
        hours: Math.ceil(hoursScheduledFullCluster),
        days: +(hoursScheduledFullCluster / 24).toFixed(1),
        finishDate: formatUzDate(etaScheduled5NodesDate)
      },
      etaSinglePcScheduled: {
        days: +((hoursSingleNode / scheduleDutyRatio) / 24).toFixed(1),
        finishDate: formatUzDate(etaSingleNodeDate)
      }
    },
    publishing: {
      dailyVideosRange: '5–6 ta video/kun (~92% Top-5 Fokus: Rus, Ingliz, Xitoy, Arab, Koreys; ~8% Haftalik Global Vitrina)',
      scheduleRuleSummary: {
        oddDays: 'Dushanba, Chorshanba, Juma, Yakshanba: 2 Rus + 1 Ingliz + 1 Xitoy + 1 Arab (+ Chor/Yak 1 Vitrina)',
        evenDays: 'Seshanba, Payshanba, Shanba: 1 Rus + 2 Ingliz + 1 Xitoy + 1 Koreys (+ Shan 1 Vitrina)'
      },
      totalTargetLessons: renderStats.totalTarget,
      totalPublishedLessons: totalPublishedAll,
      totalRemainingToPublish: totalRemainingPublish,
      milestones: {
        turkishFinishDate: turkFinishDate,
        russianFinishDate: rusFinishDate,
        englishFinishDate: engFinishDate,
        chineseFinishDate: chiFinishDate,
        all77FinishDate: allFinishDate,
        turkish: {
          published: pubTurk,
          total: 100,
          remaining: Math.max(0, 100 - pubTurk),
          estimatedFinishDate: turkFinishDate
        },
        russian: {
          published: pubRus,
          total: 200,
          remaining: Math.max(0, 200 - pubRus),
          weeklyRate: 11,
          estimatedFinishDate: rusFinishDate
        },
        english: {
          published: pubEng,
          total: 200,
          remaining: Math.max(0, 200 - pubEng),
          weeklyRate: 10,
          estimatedFinishDate: engFinishDate
        },
        chinese: {
          published: pubChi,
          total: 200,
          remaining: Math.max(0, 200 - pubChi),
          weeklyRate: 7,
          estimatedFinishDate: chiFinishDate
        },
        all77Languages: {
          published: totalPublishedAll,
          total: renderStats.totalTarget,
          remaining: totalRemainingPublish,
          totalDaysRequired: dayIdx,
          estimatedFinishDate: allFinishDate
        }
      }
    }
  };
}

module.exports = {
  countRenderedLessonsPerCourse,
  buildProjectTimeline
};
