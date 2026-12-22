'use strict';
// main/donation_config.js
// Barcha platformalar (YouTube, Studio Pro slayd, Shorts, Telegram Bot, Android API) uchun yagona donat va PDF konspekt havolalari markazi

const fs = require('fs');
const path = require('path');

const TELEGRAM_CONFIG_PATH = path.join(__dirname, 'telegram_config.json');

const DEFAULT_DONATION_LINKS = {
  tirikchilik: 'https://taps.uz/hojiakbarturatov',
  tapsUz: 'https://taps.uz/hojiakbarturatov',
  tribute: '',
  buyMeACoffee: '',
  patreon: '',
  paymeClick: ''
};

function isValidHttpUrl(url) {
  return typeof url === 'string' && /^https?:\/\/.+/i.test(url.trim());
}

function normalizeHttpUrl(raw) {
  const v = String(raw || '').trim();
  return isValidHttpUrl(v) ? v : '';
}

function readRawConfig() {
  try {
    if (fs.existsSync(TELEGRAM_CONFIG_PATH)) {
      return JSON.parse(fs.readFileSync(TELEGRAM_CONFIG_PATH, 'utf8'));
    }
  } catch (e) {}
  return {};
}

function getDonationLinks() {
  const cfg = readRawConfig();
  const d = (cfg && cfg.donateLinks) || {};
  const tapsUz = normalizeHttpUrl(d.tapsUz) || normalizeHttpUrl(d.tirikchilik) || DEFAULT_DONATION_LINKS.tapsUz;
  const botUsername = String(cfg.botUsername || 'alllessons_bot').replace(/^@/, '').trim() || 'alllessons_bot';

  return {
    tirikchilik: tapsUz,
    taps: tapsUz,
    tapsUz,
    tribute: '',
    buyMeACoffee: '',
    patreon: '',
    paymeClick: '',
    botUsername,
    botPdfUrl: (course = '', lessonNumber = 0) => {
      const c = String(course || '').toLowerCase().replace(/[^a-z0-9_]/g, '');
      const n = Number(lessonNumber || 0);
      if (c && n > 0) return `https://t.me/${botUsername}?start=pdf_${c}_${n}`;
      return `https://t.me/${botUsername}?start=pdf`;
    }
  };
}

function updateDonationLinks(patch = {}) {
  const cfg = readRawConfig();
  const cur = cfg.donateLinks || {};
  const next = {
    ...DEFAULT_DONATION_LINKS,
    tapsUz: normalizeHttpUrl(patch.tapsUz || patch.taps || patch.tirikchilik || cur.tapsUz || DEFAULT_DONATION_LINKS.tapsUz) || DEFAULT_DONATION_LINKS.tapsUz,
    tirikchilik: normalizeHttpUrl(patch.tapsUz || patch.taps || patch.tirikchilik || cur.tapsUz || DEFAULT_DONATION_LINKS.tapsUz) || DEFAULT_DONATION_LINKS.tapsUz,
    tribute: '',
    buyMeACoffee: '',
    patreon: '',
    paymeClick: ''
  };
  cfg.donateLinks = next;
  cfg.updatedAtMs = Date.now();
  cfg.updatedBy = patch.updatedBy || 'donation_config';
  fs.writeFileSync(TELEGRAM_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  return getDonationLinks();
}

function buildYouTubeDonateBlock({ course = '', lessonNumber = 0, nativeLang = 'uz' } = {}) {
  const links = getDonationLinks();
  const pdfLink = links.botPdfUrl(course, lessonNumber);
  const starsLink = `https://t.me/${links.botUsername}?start=donate`;
  if (nativeLang === 'ru') {
    return [
      `📄 БЕСПЛАТНЫЙ PDF-словарь и конспект этого урока: ${pdfLink}`,
      `❤️ Поддержать проект (Taps.uz): ${links.tapsUz}`,
      `⭐ Поддержать через Telegram Stars: ${starsLink}`
    ].join('\n');
  }
  if (nativeLang === 'en') {
    return [
      `📄 FREE PDF vocabulary & lesson notes: ${pdfLink}`,
      `❤️ Support this project (Taps.uz): ${links.tapsUz}`,
      `⭐ Support via Telegram Stars: ${starsLink}`
    ].join('\n');
  }
  if (nativeLang === 'tr') {
    return [
      `📄 Bu dersin ÜCRETSİZ PDF sözlük ve özeti: ${pdfLink}`,
      `❤️ Projeyi destekle (Taps.uz): ${links.tapsUz}`,
      `⭐ Telegram Stars ile destek ol: ${starsLink}`
    ].join('\n');
  }
  return [
    `📄 Ushbu darsning BEPUL PDF lug'ati va konspekti: ${pdfLink}`,
    `❤️ Loyihani qo'llab-quvvatlash (Taps.uz): ${links.tapsUz}`,
    `⭐ Telegram Stars orqali donat: ${starsLink}`
  ].join('\n');
}

module.exports = {
  getDonationLinks,
  updateDonationLinks,
  buildYouTubeDonateBlock,
  DEFAULT_DONATION_LINKS
};
