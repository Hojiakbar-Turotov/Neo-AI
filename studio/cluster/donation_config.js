'use strict';
// main/donation_config.js
// Barcha platformalar (YouTube, Studio Pro slayd, Shorts, Telegram Bot, Android API) uchun yagona donat va PDF konspekt havolalari markazi

const fs = require('fs');
const path = require('path');

const TELEGRAM_CONFIG_PATH = path.join(__dirname, 'telegram_config.json');

const DEFAULT_DONATION_LINKS = {
  tirikchilik: 'https://taps.so/hojiakbarturatov',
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
  const tirikchilik = normalizeHttpUrl(d.tirikchilik) || DEFAULT_DONATION_LINKS.tirikchilik;
  const tapsUz = normalizeHttpUrl(d.tapsUz) || DEFAULT_DONATION_LINKS.tapsUz;
  const tribute = normalizeHttpUrl(d.tribute);
  const buyMeACoffee = normalizeHttpUrl(d.buyMeACoffee);
  const patreon = normalizeHttpUrl(d.patreon);
  const paymeClick = normalizeHttpUrl(d.paymeClick);
  const botUsername = String(cfg.botUsername || 'alllessons_bot').replace(/^@/, '').trim() || 'alllessons_bot';

  return {
    tirikchilik,
    taps: tirikchilik,
    tapsUz,
    tribute,
    buyMeACoffee,
    patreon,
    paymeClick,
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
  const next = { ...DEFAULT_DONATION_LINKS, ...cur };
  for (const key of ['tirikchilik', 'tapsUz', 'tribute', 'buyMeACoffee', 'patreon', 'paymeClick']) {
    if (patch[key] !== undefined) {
      const v = String(patch[key] || '').trim();
      next[key] = (!v || isValidHttpUrl(v)) ? v : next[key];
    }
  }
  if (patch.taps !== undefined && patch.tirikchilik === undefined) {
    const v = String(patch.taps || '').trim();
    if (!v || isValidHttpUrl(v)) next.tirikchilik = v;
  }
  cfg.donateLinks = next;
  cfg.updatedAtMs = Date.now();
  cfg.updatedBy = patch.updatedBy || 'donation_config';
  fs.writeFileSync(TELEGRAM_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  return getDonationLinks();
}

function buildYouTubeDonateBlock({ course = '', lessonNumber = 0 } = {}) {
  const links = getDonationLinks();
  const pdfLink = links.botPdfUrl(course, lessonNumber);
  const lines = [
    `📄 Ushbu darsning BEPUL PDF lug'ati va konspekti: ${pdfLink}`,
    `❤️ Loyihani qo'llab-quvvatlash (Uzcard / Humo / Visa): ${links.taps}`
  ];
  if (links.paymeClick) lines.push(`💳 Payme / Click: ${links.paymeClick}`);
  if (links.tribute) lines.push(`✈️ Telegram Tribute (Xalqaro): ${links.tribute}`);
  if (links.buyMeACoffee) lines.push(`☕ BuyMeACoffee (Xalqaro karta): ${links.buyMeACoffee}`);
  if (links.patreon) lines.push(`🌍 Patreon (Visa / Mastercard / PayPal): ${links.patreon}`);
  lines.push(`⭐ Telegram Stars orqali donat: https://t.me/${links.botUsername}?start=donate`);
  return lines.join('\n');
}

module.exports = {
  getDonationLinks,
  updateDonationLinks,
  buildYouTubeDonateBlock,
  DEFAULT_DONATION_LINKS
};
