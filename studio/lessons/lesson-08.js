// lessons/lesson-08.js
// 8-Dars: Bulunma Durumu (-de / -da / -te / -ta) — O'rin-Payt Kelishigi

module.exports = {
  id: "lesson-08",
  lessonNumber: 8,
  title: "Bulunma Durumu (-de / -da / -te / -ta) — O'rin-Payt Kelishigi (Uyda, Ishda...)",
  subtitle: "O'rin, joy va vaqtni ifodalash hamda mashhur 'Fıstıkçı Şahap' qoidasi",
  level: "A1 (Boshlang'ich)",
  category: "Grammatika",
  targetDuration: "6:45",
  status: "ready",
  renderedFile: "lesson_08_bulunma_durumu.mp4",
  thumbnailFile: "thumbnail_lesson_08.png",

  youtube: {
    title: "Turk Tili 0 dan | 8-Dars: Bulunma Durumu (-DE, -DA, -TE, -TA) — O'rin-Payt Kelishigi & Fıstıkçı Şahap",
    description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 8-DARS!
Turk tilida o'rin va joyni bildirish: Evde (uyda), Masada (stolda), Sokakta (ko'chada), Saat üçte (soat uchda). Fıstıkçı Şahap jarangli undoshlar qoidasi!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va O'rin-payt kelishigi mohiyati
00:35 - 2-Qism: Asosiy qo'shimchalar: -de va -da
01:10 - 3-Qism: Mashhur "Fıstıkçı Şahap" qoidasi (-te / -ta ga aylanish)
01:45 - 4-Qism: "Fıstıkçı Şahap" ga doir jonli misollar (Sokakta, Mutfakta)
02:20 - 5-Qism: "Nerede?" (Qayerda?) va "Kimde?" (Kimda?) so'roqlari
02:55 - 6-Qism: Kishilik olmoshlarida (Bende, Sende, Onda...)
03:30 - 7-Qism: Vaqt va soatlarni aytish (Saat beşte, Pazartesi günü)
04:05 - 8-Qism: Kundalik foydali va amaliy jumlalar
04:45 - 9-Qism: Shahar va mehmonxonadagi suhbat dialogi
05:20 - 10-Qism: Amaliy Test va Viktorina
05:55 - 11-Qism: Dars Yakuni va Uyga Vazifa

#TurkTili #TurkTili8Dars #BulunmaDurumu #DeDaTeTa #FistikciSahap #Nerede #TurkchaNoldan`,
    tags: [
      "turk tili", "turk tili 8-dars", "bulunma durumu", "de da te ta",
      "fistikci sahap", "nerede", "kimde", "turk tili a1",
      "turkcha noldan", "evde", "turkcha suhbat"
    ]
  },

  slides: [
    {
      id: 1,
      part: "1-Qism: Kirish",
      badge: "01 / 11 • 8-DARS BOSHLANISHI",
      title: "TURK TILI 0 DAN",
      subtitle: "8-Dars: Bulunma Durumu (-de / -da / -te / -ta) — O'rin-Payt Kelishigi",
      theme: "hero",
      layout: "intro",
      points: [
        { icon: "📍", title: "Joy va Vaqt", desc: "Narsa qayerda, kimda yoki qachon ekanini bildiradi" },
        { icon: "🥜", title: "Fıstıkçı Şahap", desc: "D harfining T ga aylanishining oltin qoidasi" },
        { icon: "👥", title: "Kimda Bor?", desc: "Bende, sende, onda mavjudlikni aytish" }
      ],
      narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Darslarimizning sakkizinchi qismiga xush kelibsiz. Bugungi darsimizda turk tilida buyum va hodisalarning qayerda joylashganini va qachon sodir bo'lishini ifodalovchi eng asosiy mavzu — Bulunma Durumu, ya'ni o'rin-payt kelishigini o'rganamiz. Masalan: Uyda, ishda, stolda, soat beshda, menda pul bor kabi jumlalarni to'g'ri tuzishni, hamda turk tili fonetikasining eng mashhur 'Fistiqchi Shahap' qoidasini noldan o'rganamiz. Darsimizni boshladik!"
    },
    {
      id: 2,
      part: "2-Qism: -de va -da Qoidalari",
      badge: "02 / 11 • TEMEL EKLER (-DE / -DA)",
      title: "Asosiy Qo'shimchalar: -de va -da",
      subtitle: "O'zbek tilidagi '-da' qo'shimchasiga to'liq to'g'ri keladi",
      theme: "rule",
      layout: "harmony-rule",
      rules: [
        { type: "Qalin Unlilar (A, I, O, U)", suffix: "+ DA", vowels: "A, I, O, U ➔ -DA", note: "Masa ➔ Masada (stolda), Okul ➔ Okulda (maktabda)", color: "rule-red" },
        { type: "Ingichka Unlilar (E, İ, Ö, Ü)", suffix: "+ DE", vowels: "E, İ, Ö, Ü ➔ -DE", note: "Ev ➔ Evde (uyda), İş ➔ İş yerinde (ish joyida)", color: "rule-blue" }
      ],
      narration: "Turk tilida o'rin-payt qo'shimchasi o'zbek tilidagi kabi -da yoki -de shaklida bo'ladi. Agar so'zning oxirgi unlisi qalin bo'lsa, ya'ni A, I, O, U bo'lsa, -da qo'shiladi: Masa so'ziga Masada — stolda, Okul so'ziga Okulda — maktabda, Oda so'ziga Odada — xonada. Agar oxirgi unli ingichka bo'lsa, ya'ni E, I, O', U bo'lsa, -de qo'shiladi: Ev so'ziga Evde — uyda, Deniz so'ziga Denizde — dengizda, Go'l so'ziga Go'lde — ko'lda deyiladi. Ko'rib turganingizdek, tushunish juda oson."
    },
    {
      id: 3,
      part: "3-Qism: Fıstıkçı Şahap Qoidasi",
      badge: "03 / 11 • FISTIKÇI ŞAHAP (SERTLEŞME)",
      title: "Mashhur 'Fıstıkçı Şahap' Qoidasi",
      subtitle: "8 ta jarangsiz undoshdan keyin 'D' harfi qattiq 'T' ga aylanadi",
      theme: "rule",
      layout: "golden-rule",
      comparisons: [
        { correct: "F, S, T, K, Ç, Ş, H, P", wrong: "Jarangli D qattiqlashadi", uz: "Fıstıkçı Şahap harflari" },
        { correct: "-de / -da", wrong: "➔ -te / -ta ga aylanadi", uz: "Qo'shimchaning o'zgarishi" },
        { correct: "Sokak + da ➔ Sokakta", wrong: "Sokakda ❌", uz: "Ko'chada" },
        { correct: "Mutfak + da ➔ Mutfakta", wrong: "Mutfakda ❌", uz: "Oshxonada" }
      ],
      bannerText: "Fıstıkçı Şahap (F, S, T, K, Ç, Ş, H, P) harflaridan so'ng -te yoki -ta qo'shiladi!",
      narration: "Endi turk tilining eng mashhur fonetik qoidasiga keldik. Bu qoida Fistiqchi Shahap deb ataladi. Sababi bu so'z birikmasidagi harflar — F, S, T, K, CH, SH, H, P harflaridir. Agar so'z ushbu sakkizta jarangsiz undoshdan biri bilan tugasa, unga qo'shiladigan -de yoki -da qo'shimchasidagi D harfi qattiqlashib T ga aylanadi! Ya'ni -te yoki -ta bo'ladi. Masalan: Sokakda emas, Sokakta deyiladi! Mutfakda emas, Mutfakta deyiladi. Bu turk tilining eng qat'iy qoidalaridan biridir."
    },
    {
      id: 4,
      part: "4-Qism: -te / -ta Misollari",
      badge: "04 / 11 • -TE / -TA ÖRNEKLERİ",
      title: "'Fıstıkçı Şahap' Bilan Boy Misollar",
      subtitle: "Jarangsiz undoshlar bilan tugagan so'zlar jadvali",
      theme: "cards",
      layout: "word-grid",
      items: [
        { tr: "Park", suffix: "+ ta", plural: "Parkta", uz: "Bog'da (istirohat bog'ida)", rule: "K ➔ -ta" },
        { tr: "Market", suffix: "+ te", plural: "Markette", uz: "Do'konda / Supermarketda", rule: "T ➔ -te" },
        { tr: "Ağaç", suffix: "+ ta", plural: "Ağaçta", uz: "Daraxtda", rule: "Ç ➔ -ta" },
        { tr: "Saat 3", suffix: "+ te", plural: "Saat üçte", uz: "Soat uchda", rule: "Ç ➔ -te" }
      ],
      narration: "Keling, Fistiqchi Shahap qoidasiga doir jonli misollarni ko'rib chiqamiz: Park istirohat bog'i so'zida oxirgi harf K bo'lgani uchun Parkta deyiladi — bog'da. Market supermarket so'zida oxirgi harf T bo'lgani uchun Markette deyiladi — magazinda. Ag'ach daraxt so'zida oxirgi harf CH bo'lgani uchun Ag'achta deyiladi — daraxtda. Saat uch uch so'zi CH bilan tugagani uchun Saat uchte deyiladi — soat uchda. E'tibor bering, har doim nutqda jarangli va qattiq tovushlar bir-biriga moslashadi."
    },
    {
      id: 5,
      part: "5-Qism: 'Nerede?' va 'Kimde?' So'roqlari",
      badge: "05 / 11 • SORU KALIPLARI",
      title: "Savol Qoliplari: 'Nerede?' & 'Kimde?'",
      subtitle: "Qayerda va kimda savollari bilan kundalik muloqot",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Nerede oturuyorsun?", q_uz: "Qayerda yashaysan/o'tiribsan?", a: "İstanbul'da oturuyorum.", a_uz: "Istanbulda yashayman." },
        { q: "Kitap nerede?", q_uz: "Kitob qayerda?", a: "Kitap masada.", a_uz: "Kitob stolda." },
        { q: "Anahtar kimde?", q_uz: "Kalit kimda?", a: "Anahtar Ali'de.", a_uz: "Kalit Alida." },
        { q: "Telefonun nerede?", q_uz: "Telefoning qayerda?", a: "Çantamda.", a_uz: "Sumkamda." }
      ],
      narration: "O'rin-payt kelishigining asosiy so'roqlari: Nerede? ya'ni Qayerda? va Kimde? ya'ni Kimda? so'roqlaridir. Misollar: Nerede oturuyorsun? — Qayerda yashaysan? Javob: Istanbul'da oturuyorum — Istanbulda yashayman. Kitap nerede? — Kitob qayerda? Javob: Kitap masada — Kitob stolda. Anahtar kimde? — Kalit kimda? Javob: Anahtar Ali'de — Kalit Alida. Telefonun nerede? — Telefoning qayerda? Javob: Chantamda — Sumkamda. O'zbek tili bilan mantiq yuz foiz bir xil."
    },
    {
      id: 6,
      part: "6-Qism: Kishilik Olmoshlarida",
      badge: "06 / 11 • ZAMİRLERDE BULUNMA",
      title: "Kishilik Olmoshlarida Bulunma Durumu",
      subtitle: "Menda, senda, unda, bizda, sizda, ularda",
      theme: "rule",
      layout: "conjugation-table",
      rows: [
        { pron: "Ben", base: "+ de", suffix: "➔ Bende", result: "Bende", uz: "Menda (Bende para var)" },
        { pron: "Sen", base: "+ de", suffix: "➔ Sende", result: "Sende", uz: "Senda (Sende kalem var mı?)" },
        { pron: "O", base: "+ n + da", suffix: "➔ Onda", result: "Onda", uz: "Unda (Onda araba var)" },
        { pron: "Biz", base: "+ de", suffix: "➔ Bizde", result: "Bizde", uz: "Bizda (Bizde misafir var)" },
        { pron: "Siz", base: "+ de", suffix: "➔ Sizde", result: "Sizde", uz: "Sizda (Sizde çay var mı?)" },
        { pron: "Onlar", base: "+ da", suffix: "➔ Onlarda", result: "Onlarda", uz: "Ularda (Onlarda kitap çok)" }
      ],
      note: "'O' olmoshiga qo'shilganda o'rtaga 'N' tushib ONDA bo'ladi!",
      narration: "Kishilik olmoshlariga qo'shilishi ham juda sodda. Birgalikda o'qiymiz: Bende — Menda. Sende — Senda. Onda — Unda. E'tibor bering, bu yerda ham oraliq N harfi tushib Onda bo'lmoqda. Bizde — Bizda. Sizde — Sizda. Onlarda — Ularda. Masalan: Bende para var — Menda pul bor. Sende kalem var mi? — Senda qalam bormi? Bizde misafir var — Biznikida mehmon bor. Sizde chay var mi? — Sizda choy bormi? Bu iboralarni yaxshilab o'zlashtirib oling."
    },
    {
      id: 7,
      part: "7-Qism: Vaqt va Soatlarni Aytish",
      badge: "07 / 11 • ZAMAN İFADELERİ",
      title: "Vaqt va Soatlarda O'rin-Payt Kelishigi",
      subtitle: "Soat nechada, qaysi kunda yoki qaysi oyda",
      theme: "cards",
      layout: "word-grid",
      items: [
        { tr: "Saat kaçta?", suffix: "Soat nechada?", plural: "Saat beşte", uz: "Soat 5 da", rule: "5 (Beş) + te" },
        { tr: "Pazartesi", suffix: "Dushanba", plural: "Pazartesi günü", uz: "Dushanba kuni", rule: "Kunlar" },
        { tr: "Mayıs", suffix: "May oyi", plural: "Mayısta", uz: "May oyida", rule: "Oylar + ta" },
        { tr: "2026", suffix: "Yil", plural: "2026'da", uz: "2026 yilda", rule: "Yillar + da" }
      ],
      narration: "O'rin-payt kelishigi vaqtni ifodalashda ham keng qo'llanadi. Savol: Saat kachta? — Soat nechada? Javob: Saat beshte — Soat beshda. E'tibor bering, besh so'zi SH bilan tugagani sababli -te qo'shiladi: Saat beshte. Mayis oy nomiga: Mayista — May oyida. 2026 yilda demoqchi bo'lsak: 2026'da deyiladi. Demak, nafaqat joy, balki vaqt ham aynan ushbu kelishik orqali ko'rsatiladi."
    },
    {
      id: 8,
      part: "8-Qism: Hayotiy Foydali Gaplar",
      badge: "08 / 11 • GÜNLÜK CÜMLELER",
      title: "Turk Tilida Kundalik Eng Mashhur Gaplar",
      subtitle: "O'rin-payt kelishigi ishtirokidagi jonli misollar",
      theme: "cards",
      layout: "sentence-list",
      sentences: [
        { tr: "Babam şu an işte, annem evde.", uz: "Otam hozir ishda, onam esa uyda." },
        { tr: "Bu akşam evde misiniz?", uz: "Bugun kechqurun uydamisiz?" },
        { tr: "Metroda çok insan var.", uz: "Metroda juda ko'p odam bor." },
        { tr: "Sınıfta kaç öğrenci var?", uz: "Sinfda nechta o'quvchi bor?" },
        { tr: "Cüzdanım arabada kaldı.", uz: "Hamyonim mashinada qolib ketdi." }
      ],
      narration: "Keling, hayotiy misollarni tahlil qilamiz: Babam shu an ishte, annem evde — Otam ayni damda ishda, onam uyda. Bu aqsham evde misiniz? — Bugun oqshom uydamisiz? Metroda chok insan var — Metroda juda ko'p odam bor. Sinifta kach o'grenji var? — Sinfda nechta o'quvchi bor? Cuzdanim arabada kaldi — Hamyonim mashinada qolib ketdi. Ushbu jumlalarni har kuni bemalol ishlatishingiz mumkin."
    },
    {
      id: 9,
      part: "9-Qism: Mehmonxonadagi Dialog",
      badge: "09 / 11 • OTELDE DİYALOG",
      title: "Mehmonxona va Shahardagi Jonli Muloqot",
      subtitle: "Sayyoh va qabulxona xodimi o'rtasidagi suhbat",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Otelde boş oda var mı?", q_uz: "Mehmonxonada bo'sh xona bormi?", a: "Evet, üçüncü katta odamız var.", a_uz: "Ha, uchinchi qavatda xonamiz bor." },
        { q: "Kahvaltı saat kaçta?", q_uz: "Nonushta soat nechada?", a: "Sabah saat sekizde.", a_uz: "Ertalab soat sakkizda." },
        { q: "Wi-Fi şifresi nerede yazıyor?", q_uz: "Vayfay paroli qayerda yozilgan?", a: "Masadaki kartta yazıyor.", a_uz: "Stoldagi kartada yozilgan." }
      ],
      narration: "Endi Turkiyada mehmonxonaga borganingizdagi jonli suhbatni ko'ramiz: Otelde bosh oda var mi? — Mehmonxonada bo'sh xona bormi? Javob: Evet, uchunchu katta odamiz var — Ha, uchinchi qavatda xonamiz bor. E'tibor bering, kat so'ziga T bo'lgani uchun katta bo'ldi. Keyin esa: Kahvalti saat kachta? — Nonushta soat nechada? Javob: Sabah saat sekizde — Ertalab soat sakkizda. Wi-Fi shifresi nerede yaziyor? — Wi-Fi paroli qayerda yozilgan? Javob: Masadaki kartta yaziyor — Stoldagi kartochkada yozilgan."
    },
    {
      id: 10,
      part: "10-Qism: Amaliy Viktorina",
      badge: "10 / 11 • TEST & PRATİK",
      title: "Amaliy Sinov: O'zingizni Tekshiring!",
      subtitle: "Qavs ichidagi so'zlarga to'g'ri o'rin-payt qo'shimchasini qo'ying",
      theme: "quiz",
      layout: "quiz-grid",
      questions: [
        { word: "Ev + (o'rin-payt)", answer: "Evde", uz: "Uyda", reason: "E unlisi ➔ -de" },
        { word: "Sokak + (Fıstıkçı)", answer: "Sokakta", uz: "Ko'chada", reason: "K harfi ➔ -ta" },
        { word: "Mutfak + (Fıstıkçı)", answer: "Mutfakta", uz: "Oshxonada", reason: "K harfi ➔ -ta" },
        { word: "Biz + (o'rin-payt)", answer: "Bizde", uz: "Bizda", reason: "Biz ➔ Bizde olmoshi" }
      ],
      narration: "Keling, o'rganilgan bilimlarimizni mustahkamlash uchun kichik viktorina o'tkazamiz. Birinchi savol: Ev so'ziga qaysi qo'shimcha qo'shiladi? To'g'ri: Evde — uyda! Ikkinchi savol: Sokak so'zida K harfidan keyin nima bo'ladi? Barakalla: Sokakta — ko'chada! Uchinchi savol: Mutfak oshxona so'ziga-chi? Ajoyib: Mutfakta! Va to'rtinchi savol: Biz olmoshi qanday bo'ladi? Albatta: Bizde — bizda! Barchasini to'g'ri topgan bo'lsangiz, ofarin!"
    },
    {
      id: 11,
      part: "11-Qism: Xulosa va Yakun",
      badge: "11 / 11 • DARS YAKUNI",
      title: "Dars Yakuni va Uyga Vazifa",
      subtitle: "Keyingi dars: 9-Dars: Ayrılma Durumu (-den / -dan / -ten / -tan) — Chiqish Kelishigi",
      theme: "outro",
      layout: "homework",
      tasks: [
        { text: "1. 'Men hozir uyda kitob o'qiyapman' jumlasini turkcha izohlarda yozing." },
        { text: "2. 'Menda naqd pul yo'q' jumlasini tarjima qilib qoldiring." },
        { text: "3. Videoga like bosing va kanalimizga obuna bo'ling!" }
      ],
      narration: "Shu bilan turk tili bo'yicha 8-darsimiz ham muvaffaqiyatli yakunlandi. Uyga vazifa: Men hozir uyda kitob o'qiyapman hamda Menda naqd pul yo'q jumlalarini turk tiliga tarjima qilib izohlarda qoldiring. Barcha kommentariyalarni shaxsan tekshirib chiqamiz. Agar darsimiz ma'qul kelgan bo'lsa like bosing va do'stlaringizga ulashing. Keyingi 9-darsimizda chiqish kelishigi, ya'ni Ayrilma Durumini o'rganamiz. Xayr, salomat bo'ling, ko'rishguncha!"
    }
  ]
};
