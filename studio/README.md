# Neo AI Studio — Avtomatik Video, Shorts va Klaster Studiyasi

Ushbu papka **Neo AI** platformasining YouTube video darslari va vertikal `#Shorts` (`Reels`) ishlab chiqaruvchi dvigatelini o'z ichiga oladi.

## Imkoniyatlari
- **77+ jahon tili** uchun A1 → C2 progressiv darslar (`polyglot/lesson_curriculum_builder.js`).
- **Yorqin och rangli Studio Pro v3** Full HD `1920×1080` slayd rendereri (`polyglot/polyglot-slide-renderer.js` — 8 xil kunduzgi palitra).
- **Vertikal #Shorts / Reels generatori** (`polyglot/polyglot-shorts-generator.js` — 6 xil yorqin 1080×1920 palitra, oxirgi kadrda *"Havolalar kommentariyada!"* CTA).
- **Xavfsiz Shorts jadvali:** kuniga `MAX_DAILY_SHORTS = 3` (≥ 3 soat oraliq), yangi va eski darslardan aralash tanlash, komentariyada to'liq video + PDF + Telegram + Donat havolalari.
- **Taqsimlangan klaster dvigateli** (`cluster/worker_engine.js`) — Google Drive 5TB Token Vault orqali mustaqil ishlash.
- **Telegram avto-post** (`telegram_bot.js`) va **YouTube Watchdog** (`youtube-scheduler-daemon.js`).

## Lokal ishga tushirish
1. `.env.example` faylidan `.env` yarating va kalitlarni kiriting (token/sekret fayllar `.gitignore` bilan himoyalangan).
2. `npm install`
3. Master server: `node auto_startup_runner.js` (`http://127.0.0.1:3000`)
4. Klaster worker: `node cluster/worker_engine.js --name=MASTER_STUDIO_PRO`
5. Sayt video katalogini yangilash (ildiz papkadan): `node scripts/sync_youtube_catalog.js`
