# Neo AI — Video Darslar, Darsliklar, Testlar va Sertifikatlash Platformasi

**Neo AI** — 77+ jahon tilidagi video darslar, vertikal `#Shorts` / `Reels`, A1–C1+ darsliklar, interaktiv testlar va sertifikatlash tizimini birlashtirgan yagona ta'lim platformasi.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/import?s=https://github.com/Hojiakbar-Turotov/Neo-AI)

## Asosiy imkoniyatlar
- **🎬 Video Darslar va #Shorts:** 283+ tayyor YouTube video darsi va vertikal `#Shorts` tillar hamda CEFR darajalar (A1–C2) bo'yicha tartiblangan. Sayt ichida bevosita ko'rish, ko'rilgan darslarni belgilash va bepul PDF havolalari mavjud.
- **📚 Darsliklar va Lug'atlar:** `adizone-turkce` bazasidagi **7 ta to'liq kitob** (`ADIZONE A1/A2`, `İstanbul A1–C1+`), **4,583 ta so'z**, bo'g'inli o'qilish, mnemonika va ovozli talaffuz.
- **📝 Interaktiv Testlar:** Kitob, modul, xatolarim bo'yicha mashq testlari (cheksiz urinishlar) hamda **CEFR Sertifikat Imtihoni**.
- **🎓 Sertifikatlash:** Imtihondan **75%+** natija olganlarga noyob ID kodli yuqori aniqlikdagi **PNG / PDF sertifikat** beriladi va ID bo'yicha tekshirish mumkin.
- **📲 Oflayn PWA (Kompyuter, Android, iOS):**
  - **Kompyuter (Chrome / Edge):** manzil satridagi `⊕ O'rnatish` tugmasi orqali alohida ilova sifatida o'rnatiladi.
  - **Android:** Chrome menyusi → `Ilovani o'rnatish` yoki GitHub Actions orqali `Neo-AI-android.apk`.
  - **iOS (Safari):** `Ulashish (↑)` → `Bosh ekranga qo'shish` (`Add to Home Screen`).
- **🎥 Neo AI Studio (`studio/`):** YouTube Full HD och rangli video darslar, yorqin `#Shorts` generatori, Telegram avto-post va taqsimlangan klaster dvigateli. *(Maxfiy OAuth/API tokenlar `.gitignore` bilan himoyalangan.)*

## Tuzilishi
```
neo-ai/
├── www/                         # Vercel static & PWA ilova
│   ├── index.html               # Neo AI asosiy SPA qobig'i
│   ├── css/neo.css              # Yorqin och rangli responsive dizayn
│   ├── js/neo-app.js            # Asosiy ilova mantiqi
│   ├── js/neo-store.js          # localStorage saqlash (video/test/sertifikat)
│   ├── js/neo-offline.js        # PWA installer va Cache API oflayn menejeri
│   ├── js/neo-cert.js           # 1600×1130 Canvas sertifikat generatori
│   ├── data/videos_catalog.json # 283+ video va #Shorts katalogi
│   ├── data/books/*.json        # 7 ta A1–C1+ darslik bazasi
│   ├── manifest.webmanifest     # PWA manifest
│   └── sw.js                    # Service Worker (oflayn rejim)
├── studio/                      # YouTube video, #Shorts va klaster studiyasi
├── scripts/
│   └── sync_youtube_catalog.js  # YouTube jadvallaridan videos_catalog.json yaratish
├── capacitor.config.json        # Android / iOS Capacitor sozlamasi
├── vercel.json                  # Vercel deploy sozlamalari
└── .github/workflows/build-mobile.yml
```

## Ishga tushirish
```bash
# Video katalogini yangilash
npm run sync:videos

# Lokal ko'rish
python start_app.py
```

## Vercel hostingiga joylash
Yuqoridagi **Deploy with Vercel** tugmasini bosing (yoki Vercel Dashboard → Add New Project → `Hojiakbar-Turotov/Neo-AI`). `vercel.json` orqali `outputDirectory: "www"` va PWA sarlavhalari oldindan sozlangan.
