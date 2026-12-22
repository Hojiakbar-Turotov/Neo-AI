'use strict';
// main/scripts/set_gemini_key.js
// GEMINI_API_KEY ni xavfsiz saqlash, jonli testdan o'tkazish va Drive API Vault ga yuklash

const path = require('path');
const { saveGeminiKey, testGeminiKey } = require('../polyglot/gemini_studio_engine');
const { GDriveBackupManager } = require('../gdrive_backup');

async function main() {
  const key = process.argv[2] || process.env.GEMINI_API_KEY;
  if (!key || !String(key).trim()) {
    console.error('Foydalanish: node main\\scripts\\set_gemini_key.js <YOUR_GEMINI_API_KEY>');
    process.exit(1);
  }

  saveGeminiKey(key, 'cli');
  console.log('1. GEMINI_API_KEY lokal faylga (main/gemini_config.json) xavfsiz saqlandi.');

  const testRes = await testGeminiKey();
  if (!testRes.ok) {
    console.error('2. Gemini API jonli sinovi muvaffaqiyatsiz:', testRes.error);
    process.exit(1);
  }
  console.log(`2. Gemini API jonli sinovi MUVAFFAQIYATLI (model: ${testRes.model}, javob: ${testRes.reply}).`);

  try {
    const gd = new GDriveBackupManager();
    if (gd.drive && typeof gd.publishApiCredentialsSnapshot === 'function') {
      const ok = await gd.publishApiCredentialsSnapshot(null, null, 'cli_gemini', {
        apiKey: String(key).trim(),
        updatedAtMs: Date.now(),
        updatedBy: 'cli'
      });
      console.log('3. Google Drive API Vault (_Cluster_Sync/api_credentials.json):', ok ? 'SAQLANDI' : 'saqlanmadi');
    } else {
      console.log('3. Google Drive ulanmagan (faqat lokal saqlandi).');
    }
  } catch (e) {
    console.log('3. Drive Vault sinxronlash ogohlantirishi:', e.message);
  }
}

main().catch(err => {
  console.error('Xato:', err.message);
  process.exit(1);
});
