// lessons-data.js
// Turk tili video darslari ma'lumotlar bazasi, to'liq dars ssenariylari va 1-20 darslar uchun YouTube SEO to'plamlari

const lessons = [
  require('./lessons/lesson-01'),
  require('./lessons/lesson-02'),

  // ==========================================
  // 3-DARS: KISHILIK OLMOSHLARI VA SHAXS QO'SHIMCHALARI
  // ==========================================
  {
    id: "lesson-03",
    lessonNumber: 3,
    title: "Kishilik Olmoshlari va Shaxs Qo'shimchalari (Ben, Sen, O... Ek-Fiil)",
    subtitle: "Turk tilida 'Men talabaman', 'Sen shifokorsan' kabi ot kesimli gaplar",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    targetDuration: "7:15",
    status: "ready",
    renderedFile: "lesson_03_kishilik_olmoshlari.mp4",
    thumbnailFile: "thumbnail_lesson_03.png",

    youtube: {
      title: "Turk Tili 0 dan | 3-Dars: Kishilik Olmoshlari va Shaxs Qo'shimchalari (Ben, Sen, O... Ek-Fiil) | Noldan O'rganish",
      description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 3-DARS!
Ushbu darsda turk tilida shaxslar (Kishilik olmoshlari): Ben, Sen, O, Biz, Siz, Onlar hamda ot va sifatlarga qo'shiladigan shaxs qo'shimchalari (-im, -sin, -dir, -iz, -siniz, -ler) ni mukammal o'rganamiz!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va Kishilik Olmoshlari haqida
00:40 - 2-Qism: 6 ta Asosiy Kishilik Olmoshi (Ben, Sen, O, Biz, Siz, Onlar)
01:25 - 3-Qism: 4 ta Unli Uyg'unligi (ı, i, u, ü qoidasi)
02:10 - 4-Qism: "Ben" va "Sen" uchun shaxs qo'shimchalari (-im / -sin)
02:55 - 5-Qism: "O" va "Biz" uchun shaxs qo'shimchalari (-dir / -iz)
03:40 - 6-Qism: "Siz" va "Onlar" uchun shaxs qo'shimchalari (-siniz / -ler)
04:25 - 7-Qism: Unli bilan tugagan so'zlar va "Y" oraliq harfi (Öğrenciyim...)
05:10 - 8-Qism: Inkor shakli: "DEĞİL" (Men doktor emasman...)
05:55 - 9-Qism: Savol shakli: "-mı / -mi?" (Sen talabamisan?)
06:35 - 10-Qism: Jonli muloqot va kasblar bilan amaliy misollar
07:15 - 11-Qism: Amaliy Test, Xulosa va Uyga Vazifa

#TurkTili #TurkTili3Dars #KishilikOlmoshlari #ŞahısEkleri #BenSenO #TurkchaO‘rganish #A1Grammatika #EkFiil`,
      tags: [
        "turk tili", "turk tili 3-dars", "kishilik olmoshlari", "ben sen o",
        "sahis ekleri", "shaxs qo'shimchalari", "turkcha noldan", "ek fiil",
        "turk tili a1", "turkcha suhbat", "ogrenciyim", "turk tili grammatika"
      ]
    },

    slides: [
      {
        id: 1,
        part: "1-Qism: Kirish",
        badge: "01 / 11 • 3-DARS BOSHLANISHI",
        title: "TURK TILI 0 DAN",
        subtitle: "3-Dars: Kishilik Olmoshlari va Shaxs Qo'shimchalari",
        theme: "hero",
        layout: "intro",
        points: [
          { icon: "👤", title: "Kishilik Olmoshlari", desc: "Ben, Sen, O, Biz, Siz, Onlar" },
          { icon: "🧩", title: "Shaxs Qo'shimchalari", desc: "-im, -sin, -dir, -iz, -siniz, -ler" },
          { icon: "🛡️", title: "Inkor va Savol", desc: "'Değil' (emas) va '-mi?' savol yuklamasi" }
        ],
        narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Turk tili darslarimizning uchinchi qismiga xush kelibsiz. Bugungi darsimizda turk tilida o'zingizni tanishtirish, kasbingizni va holatingizni aytish uchun eng zarur bo'lgan mavzu — Kishilik olmoshlari va ot kesimli gaplardagi shaxs qo'shimchalarini noldan o'rganamiz. Masalan: Men talabaman, Sen shifokorsan yoki Biz do'stmiz deb qanday aytiladi? Darsimizni diqqat bilan boshlaymiz!"
      },
      {
        id: 2,
        part: "2-Qism: Kishilik Olmoshlari",
        badge: "02 / 11 • ŞAHIS ZAMİRLERİ (OLMOSHLAR)",
        title: "Turk Tilidagi 6 ta Asosiy Kishilik Olmoshi",
        subtitle: "Xuddi o'zbek tilidagi kabi 3 ta birlik va 3 ta ko'plik shaxs",
        theme: "rule",
        layout: "conjugation-table",
        rows: [
          { pron: "Ben", base: "Men", suffix: "1-shaxs birlik", result: "Ben", uz: "Men" },
          { pron: "Sen", base: "Sen", suffix: "2-shaxs birlik", result: "Sen", uz: "Sen" },
          { pron: "O", base: "U", suffix: "3-shaxs birlik", result: "O", uz: "U" },
          { pron: "Biz", base: "Biz", suffix: "1-shaxs ko'plik", result: "Biz", uz: "Biz" },
          { pron: "Siz", base: "Siz", suffix: "2-shaxs ko'plik", result: "Siz", uz: "Siz" },
          { pron: "Onlar", base: "Ular", suffix: "3-shaxs ko'plik", result: "Onlar", uz: "Ular" }
        ],
        note: "Turk tilida ham 'Siz' so'zi bir kishiga hurmat ma'nosida ishlatiladi!",
        narration: "Turk tilida kishilik olmoshlari 6 ta bo'lib, o'zbek tili bilan deyarli bir xil. Birgalikda takrorlaymiz: Ben — Men. Sen — Sen. O — U. Biz — Biz. Siz — Siz. Onlar — Ular. O'zbek tilidagi kabi turk tilida ham bir kishiga xushmuomala va hurmat bilan murojaat qilganda Sen emas, Siz olmoshi ishlatiladi. Endi ushbu olmoshlar ot va sifatlarga qanday qo'shilishini ko'ramiz."
      },
      {
        id: 3,
        part: "3-Qism: Shaxs Qo'shimchalari Jadvali",
        badge: "03 / 11 • ŞAHIS EKLERİ (QO'SHIMCHALAR)",
        title: "Otlarga Qo'shiladigan Shaxs Qo'shimchalari",
        subtitle: "So'z oxiridagi unli harfga qarab 4 ta variantda qo'shiladi",
        theme: "rule",
        layout: "conjugation-table",
        rows: [
          { pron: "Ben", base: "doktor", suffix: "+um", result: "Doktorum", uz: "Men doktorman" },
          { pron: "Sen", base: "doktor", suffix: "+sun", result: "Doktorsun", uz: "Sen doktorsan" },
          { pron: "O", base: "doktor", suffix: "+(dur)", result: "Doktor(dur)", uz: "U doktor" },
          { pron: "Biz", base: "doktor", suffix: "+uz", result: "Doktoruz", uz: "Biz doktorlarmiz" },
          { pron: "Siz", base: "doktor", suffix: "+sunuz", result: "Doktorsunuz", uz: "Siz doktorsiz" },
          { pron: "Onlar", base: "doktor", suffix: "+lar", result: "Doktorlar", uz: "Ular doktorlar" }
        ],
        note: "O (3-shaxs)da ko'pincha qo'shimcha qo'shilmaydi, oddiygina 'O doktor' deyiladi!",
        narration: "Otlarga shaxs qo'shimchasi qo'shilishi to'rt unli uyg'unligiga asoslanadi. Doktor so'zi misolida ko'rib chiqamiz: Ben doktorum — Men shifokorman. Sen doktorsun — Sen shifokorsan. O doktor — U shifokor. E'tibor bering, 3-shaxsda qo'shimcha shart emas, oddiygina O doktor deyiladi. Biz doktoruz — Biz shifokorlarmiz. Siz doktorsunuz — Siz shifokorsiz. Onlar doktorlar — Ular shifokorlar. Qolip juda qulay va mantiqiy."
      },
      {
        id: 4,
        part: "4-Qism: 'Öğretmen' (O'qituvchi) Misoli",
        badge: "04 / 11 • İNCE SESLİLER İLE ÇEKİM",
        title: "'Öğretmen' (O'qituvchi) So'zi Bilan Turlanish",
        subtitle: "Oxirgi unli E bo'lgani sababli ingichka variantlar qo'shiladi",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Ben", suffix: "öğretmenim", plural: "Öğretmenim", uz: "Men o'qituvchiman", rule: "Ben + im" },
          { tr: "Sen", suffix: "öğretmensin", plural: "Öğretmensin", uz: "Sen o'qituvchisan", rule: "Sen + sin" },
          { tr: "O", suffix: "öğretmen", plural: "Öğretmen", uz: "U o'qituvchi", rule: "O (qo'shimchasiz)" },
          { tr: "Biz", suffix: "öğretmeniz", plural: "Öğretmeniz", uz: "Biz o'qituvchilarmiz", rule: "Biz + iz" }
        ],
        narration: "Endi oxirgi unlisi E bo'lgan Öğretmen ya'ni o'qituvchi so'zi bilan mashq qilamiz. Ben öğretmenim — Men o'qituvchiman. Sen öğretmensin — Sen o'qituvchisan. O öğretmen — U o'qituvchi. Biz öğretmeniz — Biz o'qituvchilarmiz. Siz öğretmensiniz — Siz o'qituvchisiz. Onlar öğretmenler — Ular o'qituvchilar. O'zbek tiliga nihoyatda o'xshash ekanligini his qilyapsizmi? Bu turk tilini o'rganishdagi eng katta afzalligimizdir."
      },
      {
        id: 5,
        part: "5-Qism: Oraliq Harf 'Y' Qoidasi",
        badge: "05 / 11 • KAYNAŞTIRMA HARFİ (Y)",
        title: "Unli Bilan Tugagan So'zlar: 'Y' Oraliq Harfi",
        subtitle: "Ikkita unli yonma-yon kelganda o'rtaga 'Y' harfi tushadi!",
        theme: "rule",
        layout: "word-grid",
        items: [
          { tr: "Öğrenci + im", suffix: "Y tushadi", plural: "Öğrenciyim", uz: "Men talabaman", rule: "i + y + im" },
          { tr: "Öğrenci + iz", suffix: "Y tushadi", plural: "Öğrenciyiz", uz: "Biz talabalarmiz", rule: "i + y + iz" },
          { tr: "İyi + im", suffix: "Y tushadi", plural: "İyiyim", uz: "Men yaxshiman", rule: "i + y + im" },
          { tr: "Evde + im", suffix: "Y tushadi", plural: "Evdeyim", uz: "Men uydaman", rule: "e + y + im" }
        ],
        narration: "Diqqat qiling! Bu juda muhim fonetik qoida. Agar so'z unli harf bilan tugasa, masalan Öğrenci ya'ni talaba so'zi İ unlisi bilan tugaydi. Unga -im qo'shimchasini qo'shganda ikkita unli to'qnashmasligi uchun o'rtaga Y harfi tushadi! Ya'ni: Öğrenci-im emas, balki Öğrenciyim — Men talabaman. Yoki eng ko'p ishlatiladigan so'z: İyiyim — Men yaxshiman. Evdeyim — Men uydaman. Ushbu Y harfini har doim yodda saqlang."
      },
      {
        id: 6,
        part: "6-Qism: Inkor Shakli — 'DEĞİL'",
        badge: "06 / 11 • OLUMSUZ CÜMLELER (DEĞİL)",
        title: "Inkor Shakli: 'DEĞİL' (Emas) So'zi Bilan",
        subtitle: "Turk tilida ot va sifatlarning inkori 'Değil' orqali yasaladi",
        theme: "rule",
        layout: "sentence-list",
        sentences: [
          { tr: "Ben doktor değilim.", uz: "Men shifokor emasman." },
          { tr: "Sen hasta değilsin.", uz: "Sen kasal emassan." },
          { tr: "O burada değil.", uz: "U bu yerda emas." },
          { tr: "Biz yabancı değiliz.", uz: "Biz begona emasmiz." },
          { tr: "Siz geç kalmış değilsiniz.", uz: "Siz kech qolgan emassiz." }
        ],
        narration: "Endi inkor shaklini, ya'ni emas deb aytishni o'rganamiz. Turk tilida ot va sifat gaplarining inkori bittagina DEĞİL so'zi yordamida yasaladi. Shaxs qo'shimchalari esa so'zga emas, aynan mana shu Değil so'ziga qo'shiladi! Misollar: Ben doktor değilim — Men shifokor emasman. Sen hasta değilsin — Sen kasal emassan. O burada değil — U bu yerda emas. Biz yabancı değiliz — Biz begona emasmiz. Qoida juda sodda va oson."
      },
      {
        id: 7,
        part: "7-Qism: Savol Shakli (-MI / -Mİ)",
        badge: "07 / 11 • SORU ŞEKLİ (-MI, -Mİ, -MU, -MÜ)",
        title: "Savol Shakli: 'Sen talabamisan?'",
        subtitle: "Savol yuklamasi alohida yoziladi va shaxs qo'shimchasini o'ziga oladi",
        theme: "rule",
        layout: "qa-dialogue",
        pairs: [
          { q: "Sen öğrenci misin?", q_uz: "Sen talabamisan?", a: "Evet, öğrenciyim.", a_uz: "Ha, talabaman." },
          { q: "O doktor mu?", q_uz: "U shifokormi?", a: "Hayır, doktor değil.", a_uz: "Yo'q, shifokor emas." },
          { q: "Siz Türk müsünüz?", q_uz: "Siz turkmisiz?", a: "Evet, Türküm.", a_uz: "Ha, turkman." },
          { q: "Yorgun musun?", q_uz: "Charchadingmi?", a: "Hayır, yorgun değilim.", a_uz: "Yo'q, charchamadim." }
        ],
        narration: "Savol berish uchun turk tilida -mı, -mi, -mu, -mü yuklamasi ishlatiladi. E'tibor bering, savol yuklamasi so'zdan ajratib alohida yoziladi va shaxs qo'shimchasini o'ziga qabul qiladi! Misollar: Sen öğrenci misin? — Sen talabamisan? Javob: Evet, öğrenciyim — Ha, talabaman. Yoki O doktor mu? — U shifokormi? Javob: Hayır, doktor değil — Yo'q, shifokor emas. Siz Türk müsünüz? — Siz turkmisiz? Javob: Evet, Türküm — Ha, turkman."
      },
      {
        id: 8,
        part: "8-Qism: Sifatlar Bilan Mashq",
        badge: "08 / 11 • SIFATLARLA KULLANIM",
        title: "Kundalik Sifatlar Bilan Ishlatish",
        subtitle: "Holat, kayfiyat va sifatlar bilan gaplar tuzish",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Mutluyum", suffix: "Mutlu + yum", plural: "Mutluyum", uz: "Men baxtliman", rule: "Sifat: Mutlu" },
          { tr: "Yorgunsun", suffix: "Yorgun + sun", plural: "Yorgunsun", uz: "Sen charchagansan", rule: "Sifat: Yorgun" },
          { tr: "Açız", suffix: "Aç + ız", plural: "Açız", uz: "Biz qornimiz och", rule: "Sifat: Aç" },
          { tr: "Hazırsınız", suffix: "Hazır + sınız", plural: "Hazırsınız", uz: "Siz tayyorsiz", rule: "Sifat: Hazır" }
        ],
        narration: "Ushbu shaxs qo'shimchalari nafaqat otlarga, balki insonning holatini bildiruvchi barcha sifatlarga ham qo'shiladi. Masalan: Mutluyum — Men baxtliman. Yorgunsun — Sen charchagansan. Açız — Biz ochmiz, qornimiz och. Hazırsınız — Siz tayyorsiz. Tokum — Qornim to'q. Ko'rganingizdek, turk tilida bitta so'z orqali butun bir gap ma'nosini to'liq ifodalash mumkin."
      },
      {
        id: 9,
        part: "9-Qism: Jonli Suhbat Matni",
        badge: "09 / 11 • DİYALOG PRATİĞİ",
        title: "Jonli Tanishuv Muloqoti (Tanışma)",
        subtitle: "Kundalik hayotda yangi inson bilan suhbatlashish",
        theme: "rule",
        layout: "sentence-list",
        sentences: [
          { tr: "— Merhaba, nasılsın?", uz: "— Salom, qalaysan?" },
          { tr: "— İyiyim, teşekkür ederim. Sen nasılsın?", uz: "— Yaxshiman, rahmat. O'zing qalaysan?" },
          { tr: "— Ben de iyiyim. Sen buralı mısın?", uz: "— Men ham yaxshiman. Sen shu yerdanmisan?" },
          { tr: "— Hayır, ben yabancıyım, Özbekistanlıyım.", uz: "— Yo'q, men chet ellikman, O'zbekistonlikman." },
          { tr: "— Memnun oldum! Ben de öğretmenim.", uz: "— Tanishganimdan xursandman! Men ham o'qituvchiman." }
        ],
        narration: "Endi esa darsimizda o'rgangan barcha qoidalarni jonli tanishuv suhbatida ko'rib chiqamiz. Birgalikda o'qiymiz: Merhaba, nasılsın? — Salom, qalaysan? İyiyim, teşekkür ederim. Sen nasılsın? — Yaxshiman, rahmat. O'zing qalaysan? Ben de iyiyim. Sen buralı mısın? — Men ham yaxshiman. Sen shu yerdanmisan? Hayır, ben yabancıyım, Özbekistanlıyım — Yo'q, men chet ellikman, O'zbekistonlikman. Memnun oldum! — Tanishganimdan xursandman! Barcha gaplar aynan bugun o'rgangan qoidalarimiz asosida qurilgan."
      },
      {
        id: 10,
        part: "10-Qism: Amaliy Viktorina",
        badge: "10 / 11 • TEST & PRATİK",
        title: "Amaliy Sinov: O'zingizni Tekshirib Ko'ring!",
        subtitle: "Bo'sh joylarga to'g'ri qo'shimchalarni qo'ying",
        theme: "quiz",
        layout: "quiz-grid",
        questions: [
          { word: "Ben öğretmen + ?", answer: "Ben öğretmenim", uz: "Men o'qituvchiman", reason: "Ben -> -im" },
          { word: "Sen doktor + ?", answer: "Sen doktorsun", uz: "Sen shifokorsan", reason: "Sen -> -sun" },
          { word: "Biz öğrenci + ?", answer: "Biz öğrenciyiz", uz: "Biz talabalarmiz", reason: "Y oraliq harfi -> -yiz" },
          { word: "O hasta + değil + ?", answer: "O hasta değil", uz: "U kasal emas", reason: "3-shaxsda qo'shimchasiz" }
        ],
        narration: "Keling, endi o'rganilgan mavzuni mustahkamlash uchun kichik viktorina o'tkazamiz. Birinchi savol: Ben öğretmen so'ziga qaysi qo'shimcha qo'shiladi? Albatta: Ben öğretmenim! Ikkinchi savol: Sen doktor qanday bo'ladi? To'g'ri: Sen doktorsun! Uchinchi savol: Biz öğrenci qanday turlanadi? E'tibor bering: Biz öğrenciyiz! Va to'rtinchi savol: O kasal emas deb qanday aytiladi? Barakalla: O hasta değil! Barchasiga to'g'ri javob bergan bo'lsangiz, demak mavzu to'liq o'zlashtirildi."
      },
      {
        id: 11,
        part: "11-Qism: Xulosa va Yakun",
        badge: "11 / 11 • DARS YAKUNI",
        title: "Dars Yakuni va Uyga Vazifa",
        subtitle: "Keyingi dars: 4-Dars: Var va Yok (Bor va Yo'q)",
        theme: "outro",
        layout: "homework",
        tasks: [
          { text: "1. O'zingizning kasbingiz yoki holatingizni turkcha 'Ben ...im' shaklida izohlarda yozing." },
          { text: "2. 'Biz do'stmiz' (arkadaş) jumlasini turkchaga tarjima qilib kommentariyada qoldiring." },
          { text: "3. Kanalga obuna bo'ling va darsni turk tilini o'rganayotganlarga ulashing!" }
        ],
        narration: "Shu bilan turk tili bo'yicha 3-darsimiz ham o'z nihoyasiga yetdi. Uyga vazifa: o'zingizning kasbingiz yoki holatingizni turkcha Ben shaklida yozib izohlarda qoldiring, hamda Biz do'stmiz jumlasini turkchaga tarjima qiling. Barcha izohlarni shaxsan tekshirib chiqamiz. Video foydali bo'lgan bo'lsa like bosing va kanalimizga obuna bo'lishni unutmang. Keyingi 4-darsimizda eng muhim mavzulardan biri — Var va Yok so'zlarini o'rganamiz. Xayr, salomat bo'ling, hoşça kalın!"
      }
    ]
  },

  // ==========================================
  // 4-DARS: VAR VA YOK (BOR VA YO'Q)
  // ==========================================
  {
    id: "lesson-04",
    lessonNumber: 4,
    title: "Var va Yok — Bor va Yo'q (Mavjudlik, Egalik va Savollar)",
    subtitle: "Turk tilida 'Menda bor', 'Stolda kitob bor', 'Pul yo'q' kabi jumlalar",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    targetDuration: "6:50",
    status: "ready",
    renderedFile: "lesson_04_var_yok.mp4",
    thumbnailFile: "thumbnail_lesson_04.png",

    youtube: {
      title: "Turk Tili 0 dan | 4-Dars: VAR va YOK (Bor va Yo'q) — Mavjudlik, Egalik & Savollar | To'liq Qo'llanma",
      description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 4-DARS!
Turk tilida eng ko'p ishlatiladigan so'zlar: VAR (bor) va YOK (yo'q).
Ushbu videoda joydagi mavjudlik, shaxsiy egalik ("Menda bor/yo'q"), savol shakllari ("Var mı? Yok mu?") va kundalik muloqot jumlalarini o'rganamiz!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va "Var" hamda "Yok" mohiyati
00:40 - 2-Qism: Asosiy ma'nosi: Mavjudlik (Bor va Yo'q)
01:25 - 3-Qism: O'rin-joy bilan ishlatish: "Xonada nima bor?" (-da / -de var)
02:10 - 4-Qism: Egalik bilan ishlatish: "Menda bor" (Bende var / Benim var)
02:55 - 5-Qism: Savol shakli: "Var mı?" (Bormi?) va javob berish
03:40 - 6-Qism: Savol shakli: "Yok mu?" (Yo'qmi?) va nozik ma'nolari
04:25 - 7-Qism: Kafe va do'kondagi jonli muloqot (Choy bormi?)
05:10 - 8-Qism: Oltin Qoida: "Yok" vs "Değil" farqi (Juda muhim!)
05:50 - 9-Qism: Kundalik eng mashhur 5 ta jumla
06:25 - 10-Qism: Interaktiv Viktorina va Test
06:55 - 11-Qism: Xulosa, Uyga Vazifa va 5-Dars Prevyusi

#TurkTili #TurkTili4Dars #VarYok #TurkchaSo‘zlashuv #TurkchaGrammatika #VarMı #TurkTiliNoldan #A1Turkcha`,
      tags: [
        "turk tili", "turk tili 4-dars", "var yok", "turkcha bor yo'q",
        "var mi", "yok mu", "turkcha so'zlashuv", "turk tili a1",
        "turkcha suhbat", "turk tili lug'at", "bende var", "turk tili grammatikasi"
      ]
    },

    slides: [
      {
        id: 1,
        part: "1-Qism: Kirish",
        badge: "01 / 11 • 4-DARS BOSHLANISHI",
        title: "TURK TILI 0 DAN",
        subtitle: "4-Dars: VAR va YOK (Bor va Yo'q)",
        theme: "hero",
        layout: "intro",
        points: [
          { icon: "✅", title: "VAR (Bor)", desc: "Mavjudlik va egalikni bildiradi" },
          { icon: "❌", title: "YOK (Yo'q)", desc: "Mavjud emaslik va yo'qlikni bildiradi" },
          { icon: "❓", title: "Var mı? / Yok mu?", desc: "Savol berish va do'konda muloqot" }
        ],
        narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Turk tili darslarimizning to'rtinchi qismiga xush kelibsiz. Bugungi darsimizda turk tilida har kuni do'konda, restoranda, ko'chada va ishda yuzlab marta ishlatiladigan ikkita sehrli so'z — VAR va YOK so'zlarini o'rganamiz. Masalan: Menda bor, Stolda kitob bor, Choy bormi yoki Vaqtim yo'q kabi gaplar qanday tuziladi? Darsimizni boshlaymiz!"
      },
      {
        id: 2,
        part: "2-Qism: Asosiy Tushuncha",
        badge: "02 / 11 • TEMEL ANLAM (ASOSIY MA'NO)",
        title: "VAR = Bor  |  YOK = Yo'q",
        subtitle: "Narsa va hodisalarning mavjudligi yoki yo'qligini bildiradi",
        theme: "rule",
        layout: "word-grid",
        items: [
          { tr: "Kitap var", suffix: "Mavjud", plural: "Kitob bor", uz: "Kitob mavjud", rule: "Ijobiy: VAR" },
          { tr: "Kitap yok", suffix: "Mavjud emas", plural: "Kitob yo'q", uz: "Kitob mavjud emas", rule: "Inkor: YOK" },
          { tr: "Zaman var", suffix: "Vaqt bor", plural: "Vaqt bor", uz: "Bo'sh vaqt bor", rule: "Ijobiy: VAR" },
          { tr: "Zaman yok", suffix: "Vaqt yo'q", plural: "Vaqt yo'q", uz: "Vaqt yetarli emas", rule: "Inkor: YOK" }
        ],
        narration: "Turk tilida VAR so'zi o'zbek tilidagi BOR so'ziga, YOK so'zi esa YO'Q so'ziga yuz foiz to'g'ri keladi. Qoida juda sodda: agar biror narsa mavjud bo'lsa, gap oxiriga VAR qo'yiladi. Agar mavjud bo'lmasa, YOK qo'yiladi. Masalan: Kitap var — Kitob bor. Kitap yok — Kitob yo'q. Zaman var — Vaqt bor. Zaman yok — Vaqtim yo'q. Eslang, o'zbek tilida qanday bo'lsa, turk tilida ham xuddi shunday ishlatiladi."
      },
      {
        id: 3,
        part: "3-Qism: O'rin-Joy Bilan Ishlatish",
        badge: "03 / 11 • BULUNMA DURUMU (-DE / -DA VAR)",
        title: "Biror Joyda Mavjudlik: '-da / -de var'",
        subtitle: "Stolda, xonada, maktabda nimalar borligini aytish",
        theme: "rule",
        layout: "sentence-list",
        sentences: [
          { tr: "Masada kitap var.", uz: "Stolda kitob bor." },
          { tr: "Sınıfta öğrenciler var.", uz: "Sinfda o'quvchilar bor." },
          { tr: "Evde kimse yok.", uz: "Uyda hech kim yo'q." },
          { tr: "Dolapta süt yok.", uz: "Muzlatgichda sut yo'q." },
          { tr: "Sokakta arabalar var.", uz: "Ko'chada mashinalar bor." }
        ],
        narration: "Endi joy bilan ishlatilishini ko'ramiz. O'zbek tilidagi kabi biror joyda narsa borligini aytganda -da yoki -de qo'shimchasi qo'shiladi. Masalan: Masada kitap var — Stolda kitob bor. Sınıfta öğrenciler var — Sinfda o'quvchilar bor. Evde kimse yok — Uyda hech kim yo'q. Dolapta süt yok — Muzlatgichda sut yo'q. Sokakta arabalar var — Ko'chada mashinalar bor. Ko'rib turganingizdek, gap tuzish nihoyatda oson."
      },
      {
        id: 4,
        part: "4-Qism: Egalik Bilan: 'Menda bor'",
        badge: "04 / 11 • SAHİPLİK ANLAMI (BENDE VAR)",
        title: "Egalik Ma'nosi: 'Bende var' va 'Benim var'",
        subtitle: "Menda bor, senda bormi deb aytishning usullari",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Bende para var.", suffix: "Menda", plural: "Menda pul bor", uz: "Yonimda naqd pul bor", rule: "Ben + de var" },
          { tr: "Bende para yok.", suffix: "Menda yo'q", plural: "Menda pul yo'q", uz: "Yonimda pul yo'q", rule: "Ben + de yok" },
          { tr: "Sende kalem var mı?", suffix: "Senda", plural: "Senda qalam bormi?", uz: "Qalaming bormi?", rule: "Sen + de var mı?" },
          { tr: "Bizde araba var.", suffix: "Bizda", plural: "Bizda mashina bor", uz: "Mashinamiz bor", rule: "Biz + de var" }
        ],
        narration: "Biron narsaga egalik qilishni ifodalashda ham VAR va YOK ishlatiladi. 'Menda bor' demoqchi bo'lsak, Bende var deb aytamiz. Masalan: Bende para var — Menda pul bor, yonimda pul bor degani. Bende para yok — Menda pul yo'q. Sende kalem var mı? — Senda qalam bormi? Bizde araba var — Bizda mashina bor. Bu kundalik so'zlashuvda eng ko'p kerak bo'ladigan iboralardir."
      },
      {
        id: 5,
        part: "5-Qism: Savol Shakli: 'Var mı?'",
        badge: "05 / 11 • SORU: VAR MI? (BORMI?)",
        title: "Savol Shakli: 'Var mı?' (Bormi?)",
        subtitle: "Do'konda, bozorda yoki kafeda buyurtma berishda",
        theme: "rule",
        layout: "qa-dialogue",
        pairs: [
          { q: "Çay var mı?", q_uz: "Choy bormi?", a: "Evet, var.", a_uz: "Ha, bor." },
          { q: "Ekmek var mı?", q_uz: "Non bormi?", a: "Maalesef, yok.", a_uz: "Afsuski, yo'q." },
          { q: "Boş masa var mı?", q_uz: "Bo'sh stol bormi?", a: "Evet, buyrun var.", a_uz: "Ha, marhamat, bor." },
          { q: "Sorunuz var mı?", q_uz: "Savolingiz bormi?", a: "Hayır, sorum yok.", a_uz: "Yo'q, savolim yo'q." }
        ],
        narration: "Endi Turkiyada eng ko'p beriladigan savolga keldik: Var mı? ya'ni Bormi? Do'konga kirganda yoki kafeda: Çay var mı? — Choy bormi? Javob: Evet, var — Ha, bor. Yoki Ekmek var mı? — Non bormi? Javob: Maalesef, yok — Afsuski, qolmadi, yo'q. Restoranga kirganda: Boş masa var mı? — Bo'sh stol bormi? Javob: Evet, buyrun var — Ha, marhamat, bor. Ushbu iboralarni albatta yodlab oling."
      },
      {
        id: 6,
        part: "6-Qism: Savol Shakli: 'Yok mu?'",
        badge: "06 / 11 • SORU: YOK MU? (YO'QMI?)",
        title: "Hayrat va Takid Savoli: 'Yok mu?' (Yo'qmi?)",
        subtitle: "Biron narsaning yo'qligidan ajablanganda ishlatiladi",
        theme: "rule",
        layout: "qa-dialogue",
        pairs: [
          { q: "Paran yok mu?", q_uz: "Puling yo'qmi?", a: "Hayır, hiç yok.", a_uz: "Yo'q, umuman yo'q." },
          { q: "Vaktin yok mu?", q_uz: "Vaqting yo'qmi?", a: "Var, ama az.", a_uz: "Bor, ammo ozgina." },
          { q: "Kimse yok mu?", q_uz: "Hech kim yo'qmi?", a: "Kimse yok.", a_uz: "Hech kim yo'q." },
          { q: "Haberin yok mu?", q_uz: "Xabaring yo'qmi?", a: "Hayır, haberim yok.", a_uz: "Yo'q, xabarim yo'q." }
        ],
        narration: "Agar siz biron narsaning yo'qligidan ajablansangiz yoki aniqlashtirmoqchi bo'lsangiz, 'Yok mu?' ya'ni Yo'qmi deb so'raysiz. Masalan: Paran yok mu? — Puling yo'qmi? Vaktin yok mu? — Vaqting yo'qmi? Kimse yok mu? — Uyda hech kim yo'qmi? Haberin yok mu? — Bu yangilikdan xabaring yo'qmi? Javob: Hayır, haberim yok — Yo'q, xabarim yo'q edi. Bu ham juda jonli va qiziqarli iboradir."
      },
      {
        id: 7,
        part: "7-Qism: Oltin Qoida: YOK vs DEĞİL",
        badge: "07 / 11 • ALTIN KURAL: YOK vs DEĞİL",
        title: "Oltin Qoida: 'YOK' va 'DEĞİL' Farqi!",
        subtitle: "Ko'pchilik yangi o'rganuvchilar chalkashtiradigan muhim qoida",
        theme: "rule",
        layout: "golden-rule",
        comparisons: [
          { correct: "Evde süt yok.  ✅", wrong: "Evde süt değil ❌", uz: "Mavjud emaslik -> YOK" },
          { correct: "Bu süt taze değil.  ✅", wrong: "Bu süt taze yok ❌", uz: "Sifatning inkori -> DEĞİL" },
          { correct: "O doktor değil.  ✅", wrong: "O doktor yok ❌", uz: "Shaxsning inkori -> DEĞİL" },
          { correct: "Hastanede doktor yok.  ✅", wrong: "Hastanede doktor değil ❌", uz: "Joyda yo'qlik -> YOK" }
        ],
        bannerText: "Mavjudlik uchun faqat YOK ishlatiladi, narsaning xususiyati yoki kasb inkori uchun DEĞİL ishlatiladi!",
        narration: "Mana bu oltin qoidaga butun diqqatingizni qarating! Ko'pchilik o'rganuvchilar YOK bilan DEĞİL so'zini chalkashtirib yuborishadi. Qoida shuki: agar biror narsaning mavjud emasligini aytsak, har doim YOK ishlatiladi. Masalan: Evde süt yok — Uyda sut yo'q. Ammo u sutning sifatini inkor qilsak: Bu süt taze değil — Bu sut yangi emas deb Değil aytiladi. Yoki: Hastanede doktor yok — Kasalxonada doktor yo'q, ammo O doktor değil — U doktor emas. Bu nozik farqni hech qachon unutmang."
      },
      {
        id: 8,
        part: "8-Qism: Do'konda Jonli Muloqot",
        badge: "08 / 11 • ALIŞVERİŞTE KULLANIM",
        title: "Do'konda Muloqot Qilish (Alışveriş)",
        subtitle: "Turkiyadagi do'kon va bozorlarda erkin gaplashing",
        theme: "rule",
        layout: "sentence-list",
        sentences: [
          { tr: "— Kolay gelsin! Taze ekmek var mı?", uz: "— Ishlar oson bo'lsin! Yangi non bormi?" },
          { tr: "— Evet, var efendim. Kaç tane?", uz: "— Ha, bor janob. Nechta kerak?" },
          { tr: "— İki tane lütfen. Soğuk su da var mı?", uz: "— Ikkita iltimos. Muzdek suv ham bormi?" },
          { tr: "— Maalesef, soğuk su kalmadı, yok.", uz: "— Afsuski, sovuq suv qolmadi, yo'q." },
          { tr: "— Tamam, teşekkür ederim.", uz: "— Mayli, rahmat." }
        ],
        narration: "Keling, endi do'kondagi haqiqiy jonli suhbatni ko'ramiz. Xaridor kiradi: Kolay gelsin! Taze ekmek var mı? — Charchamang! Yangi non bormi? Sotuvchi: Evet, var efendim. Kaç tane? — Ha, bor janob, nechta beray? Xaridor: İki tane lütfen. Soğuk su da var mı? — Ikkita iltimos. Muzdek suv ham bormi? Sotuvchi: Maalesef, soğuk su kalmadı, yok — Afsuski, sovuq suv qolmadi, yo'q. Xaridor: Tamam, teşekkür ederim — Xo'p, rahmat. Kundalik hayotda ushbu jumlalar har kuni asqotadi."
      },
      {
        id: 9,
        part: "9-Qism: Kundalik Eng Muhim 4 ta Jumla",
        badge: "09 / 11 • GÜNLÜK KALIPLAR",
        title: "Yodlab Olish Kerak Bo'lgan 4 ta Oltin Jumla",
        subtitle: "Turklar har kuni eng ko'p ishlatadigan tayyor iboralar",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Bir sorun var.", suffix: "Muammo", plural: "Bir muammo bor", uz: "Kichik bir muammo chiqdi", rule: "Ijobiy ibora" },
          { tr: "Sorun yok!", suffix: "Hammasi yaxshi", plural: "Muammo yo'q!", uz: "Hech qisi yo'q, xotirjam bo'l", rule: "Xotirjamlik iborasi" },
          { tr: "Fark yok.", suffix: "Farqi yo'q", plural: "Farqi yo'q", uz: "Menga baribir, teng", rule: "Kundalik ibora" },
          { tr: "Şüphe yok.", suffix: "Shubhasiz", plural: "Shubha yo'q", uz: "Albatta, yuz foiz aniq", rule: "Tasdiq iborasi" }
        ],
        narration: "Daftaringizga yozib oladigan eng sara to'rtta ibora: Birinchisi: Bir sorun var — Kichik bir muammo bor. Ikkinchisi: Sorun yok! — Muammo yo'q, xotirjam bo'l, hech qisi yo'q degani. Uchinchisi: Fark yok — Farqi yo'q, menga baribir. To'rtinchisi: Şüphe yok — Shubha yo'q, albatta shunday. Bu iboralarni nutqingizda ishlatsangiz, turkchangiz juda chiroyli eshitiladi."
      },
      {
        id: 10,
        part: "10-Qism: Amaliy Viktorina",
        badge: "10 / 11 • TEST & PRATİK",
        title: "Amaliy Sinov: O'zingizni Tekshirib Ko'ring!",
        subtitle: "Bo'sh joyga VAR, YOK yoki DEĞİL so'zini qo'ying",
        theme: "quiz",
        layout: "quiz-grid",
        questions: [
          { word: "Masada kitap ... (bor)", answer: "Masada kitap var", uz: "Stolda kitob bor", reason: "Mavjudlik -> VAR" },
          { word: "Evde ekmek ... (yo'q)", answer: "Evde ekmek yok", uz: "Uyda non yo'q", reason: "Yo'qlik -> YOK" },
          { word: "Bu çay sıcak ... (emas)", answer: "Bu çay sıcak değil", uz: "Bu choy issiq emas", reason: "Sifat inkori -> DEĞİL" },
          { word: "Çay ... mı? (bormi?)", answer: "Çay var mı?", uz: "Choy bormi?", reason: "Savol shakli -> VAR MI?" }
        ],
        narration: "Keling, endi bilimlarni sinab ko'ramiz. Birinchi savol: Stolda kitob bor demoqchi bo'lsak nima deymiz? To'g'ri: Masada kitap var! Ikkinchi savol: Uyda non yo'q qanday bo'ladi? Barakalla: Evde ekmek yok! Uchinchi savol: Bu choy issiq emas deganda nima ishlatiladi? Ajoyib: Bu çay sıcak değil! Va to'rtinchi savol: Choy bormi deb qanday so'raymiz? Albatta: Çay var mı? Barcha javoblar to'g'ri chiqqan bo'lsa, qoyilmaqom!"
      },
      {
        id: 11,
        part: "11-Qism: Xulosa va Yakun",
        badge: "11 / 11 • DARS YAKUNI",
        title: "Dars Yakuni va Uyga Vazifa",
        subtitle: "Keyingi dars: 5-Dars: Şimdiki Zaman (-iyor) — Hozirgi Zamon Fe'llari",
        theme: "outro",
        layout: "homework",
        tasks: [
          { text: "1. Xonangizda nimalar borligini 'Odamda ... var' deb kommentariyada turkcha yozing." },
          { text: "2. 'Vaqtim yo'q' jumlasini turkchaga tarjima qilib qoldiring." },
          { text: "3. Kanalga obuna bo'ling va videoga like bosing!" }
        ],
        narration: "Shu bilan turk tili bo'yicha 4-darsimiz ham muvaffaqiyatli yakunlandi. Uyga vazifa: xonangizda nimalar borligini Odamda var deb turkcha izohlarda yozing, hamda Vaqtim yo'q jumlasini turkchaga tarjima qiling. Barcha izohlarni shaxsan tekshirib javob qaytaramiz. Dars yoqqan bo'lsa like bosing va kanalimizga obuna bo'ling. Keyingi 5-darsimizda eng katta grammatik mavzu — Hozirgi davomli zamon fe'llari, ya'ni Şimdiki Zamanni o'rganamiz. Xayr, salomat bo'ling, hoşça kalın!"
      }
    ]
  },

  // ==========================================
  // 5-DARS: ŞİMDİKİ ZAMAN (-İYOR)
  // ==========================================
  {
    id: "lesson-05",
    lessonNumber: 5,
    title: "Şimdiki Zaman (-iyor) — Hozirgi Davomli Zamon Fe'llari",
    subtitle: "Turk tilida fe'llarning hozirgi zamon shakli, unlilar almashinuvi va tuslanishi",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    targetDuration: "7:40",
    status: "ready",
    renderedFile: "lesson_05_simdiki_zaman.mp4",
    thumbnailFile: "thumbnail_lesson_05.png",

    youtube: {
      title: "Turk Tili 0 dan | 5-Dars: Şimdiki Zaman (-İYOR) — Hozirgi Zamon Qoidalari va Fe'llar | To'liq Qo'llanma",
      description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 5-DARS!
Turk tilida eng muhim va eng ko'p ishlatiladigan zamon — Şimdiki Zaman (-iyor qo'shimchasi)!
Ushbu darsda fe'l o'zagiga zamon qo'shimchasini qo'shish qoidalari, unlilar almashinuvi (daralma), shaxslar bo'yicha tuslanishi (Geliyorum, Geliyorsun...), inkor (-mıyor) va savol shakllarini o'rganamiz!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va Şimdiki Zaman tushunchasi
00:40 - 2-Qism: Zamon Formulasi: Fe'l o'zagi + (ı/i/u/ü)yor + Shaxs eki
01:25 - 3-Qism: 1-Qoida: Undosh bilan tugagan fe'llar (Geliyor, Bakıyor)
02:10 - 4-Qism: 2-Qoida: Unli bilan tugagan fe'llar (Okuyor, Uyuyor)
02:55 - 5-Qism: 3-Qoida: 'A' va 'E' unlilarining torayishi (Anlıyor, İstiyor)
03:40 - 6-Qism: Shaxslar bo'yicha to'liq tuslanish (Geliyorum, Geliyorsun...)
04:25 - 7-Qism: Inkor Shakli: -mıyor / -miyor (Gelmiyorum, Bilmiyorum)
05:10 - 8-Qism: Savol Shakli: -iyor mu? (Geliyor musun? - Kelyapsanmi?)
05:55 - 9-Qism: Kundalik eng ko'p ishlatiladigan 10 ta fe'l
06:35 - 10-Qism: Jonli misollar va gaplar tahlili
07:05 - 11-Qism: Interaktiv Viktorina va Sinov
07:35 - 12-Qism: Xulosa, Uyga Vazifa va 6-Dars Rejasi

#TurkTili #TurkTili5Dars #ŞimdikiZaman #TurkchaFe'llar #HozirgiZamon #İyorQo'shimchasi #TurkGrammatikasi #A1Turkcha`,
      tags: [
        "turk tili", "turk tili 5-dars", "simdiki zaman", "turkcha fe'llar",
        "iyor qo'shimchasi", "turkcha hozirgi zamon", "geliyorum", "turk tili grammatikasi",
        "turk tili a1", "turkcha so'zlashuv", "fe'llar", "turk tili audio"
      ]
    },

    slides: [
      {
        id: 1,
        part: "1-Qism: Kirish",
        badge: "01 / 12 • 5-DARS BOSHLANISHI",
        title: "TURK TILI 0 DAN",
        subtitle: "5-Dars: Şimdiki Zaman (-iyor) — Hozirgi Zamon",
        theme: "hero",
        layout: "intro",
        points: [
          { icon: "⏳", title: "Şimdiki Zaman (-iyor)", desc: "Ayni damda sodir bo'layotgan harakatlar" },
          { icon: "🧩", title: "Fe'llarning Tuslanishi", desc: "Geliyorum, Okuyorsun, Yapıyor..." },
          { icon: "🚫", title: "Inkor va Savol", desc: "Gelmiyorum (kelmayapman) & Geliyor musun?" }
        ],
        narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Turk tili darslarimizning beshinchi qismiga xush kelibsiz. Bugun biz turk tili grammatikasining eng muhim va markaziy mavzusiga yetib keldik — Hozirgi davomli zamon fe'llari, ya'ni Şimdiki Zaman! Ushbu zamon orqali siz: Men kelyapman, Kitob o'qiyapman, Ishlayapman, Nima qilyapsan kabi harakatlarni to'liq erkin ayta olasiz. Qalam va daftaringizni oling, eng muhim darsimizni boshlaymiz!"
      },
      {
        id: 2,
        part: "2-Qism: Zamon Formulasi",
        badge: "02 / 12 • ZAMAN FORMÜLÜ (ASOSIY FORMULA)",
        title: "Şimdiki Zaman Qanday Yasaladi?",
        subtitle: "Fe'l o'zagi + Oraliq unli + -YOR + Shaxs qo'shimchasi",
        theme: "rule",
        layout: "golden-rule",
        comparisons: [
          { correct: "Gel + i + yor + um  ➔", wrong: "Geliyorum", uz: "Men kelyapman" },
          { correct: "Bak + ı + yor + sun  ➔", wrong: "Bakıyorsun", uz: "Sen qarayapsan" },
          { correct: "Oku + yor  ➔", wrong: "Okuyor", uz: "U o'qiyapti" },
          { correct: "Yaz + ı + yor + uz  ➔", wrong: "Yazıyoruz", uz: "Biz yozyapmiz" }
        ],
        bannerText: "Asosiy qoida: -YOR qo'shimchasining unlisi HECH QACHON o'zgarmaydi, faqat uning oldidagi oraliq unli (ı, i, u, ü) moslashadi!",
        narration: "Hozirgi zamon formulasi juda qulay. Birinchi o'rinda fe'lning o'zagini olamiz, masalan 'Gel' ya'ni kel. Unga unlilar uyg'unligiga qarab oraliq unli va -yor qo'shimchasi qo'shiladi: Geliyor. So'ngra shaxs qo'shimchasi ulanadi: Geliyorum — Men kelyapman. E'tibor bering, turk tilida -yor qo'shimchasi hech qachon o'zgarmaydi, u har doim -yor shaklida qoladi. Faqat uning oldidagi unli moslashadi."
      },
      {
        id: 3,
        part: "3-Qism: 1-Qoida (Undosh Bilan Tugagan)",
        badge: "03 / 12 • KURAL 1: ÜNSÜZ İLE BİTEN",
        title: "1-Qoida: Undosh Bilan Tugagan Fe'llar",
        subtitle: "Fe'l o'zagi undosh bilan tugasa, oraliq unli (ı, i, u, ü) qo'shiladi",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Gel (kel)", suffix: "+ i + yor", plural: "Geliyor", uz: "Kelyapti", rule: "E unlisi -> İ" },
          { tr: "Bak (qara)", suffix: "+ ı + yor", plural: "Bakıyor", uz: "Qarayapti", rule: "A unlisi -> I" },
          { tr: "Koş (yugur)", suffix: "+ u + yor", plural: "Koşuyor", uz: "Yuguryapti", rule: "O unlisi -> U" },
          { tr: "Gül (kul)", suffix: "+ ü + yor", plural: "Gülüyor", uz: "Kulyapti", rule: "Ü unlisi -> Ü" }
        ],
        narration: "Birinchi qoida: agar fe'l o'zagi undosh harf bilan tugasa, unga to'rt unli uyg'unligi bo'yicha ı, i, u yoki ü harfi ulanadi. Misollarga qaraymiz: Gel fe'lida unli E, demak: Geliyor — Kelyapti. Bak fe'lida unli A, demak: Bakıyor — Qarayapti. Koş fe'lida unli O, demak: Koşuyor — Yuguryapti. Gül fe'lida unli Ü, demak: Gülüyor — Kulyapti. Ko'rib turganingizdek, to'rtlik qoidasi mukammal ishlaydi."
      },
      {
        id: 4,
        part: "4-Qism: 2-Qoida (Unli Bilan Tugagan)",
        badge: "04 / 12 • KURAL 2: ÜNLÜ İLE BİTEN",
        title: "2-Qoida: I, İ, U, Ü Bilan Tugagan Fe'llar",
        subtitle: "Fe'l o'zagi tor unli bilan tugasa, to'g'ridan-to'g'ri -yor qo'shiladi",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Oku (o'qi)", suffix: "+ yor", plural: "Okuyor", uz: "O'qiyapti", rule: "U bilan tugagan" },
          { tr: "Uyu (uxla)", suffix: "+ yor", plural: "Uyuyor", uz: "Uxlayapti", rule: "U bilan tugagan" },
          { tr: "Yürü (yur)", suffix: "+ yor", plural: "Yürüyor", uz: "Piyoda yuryapti", rule: "Ü bilan tugagan" },
          { tr: "Eri (eri)", suffix: "+ yor", plural: "Eriyor", uz: "Eriyapti", rule: "İ bilan tugagan" }
        ],
        narration: "Ikkinchi qoida yanada osonroq. Agar fe'l o'zagining o'zi tor unli, ya'ni ı, i, u yoki ü bilan tugasa, hech qanday qo'shimcha unli shart emas, to'g'ridan-to'g'ri -yor ulanadi! Masalan: Oku — o'qi fe'li U bilan tugagan, to'g'ridan-to'g'ri: Okuyor — O'qiyapti. Uyu — uxla fe'li: Uyuyor — Uxlayapti. Yürü — yurmoq fe'li: Yürüyor — Yuryapti. Eri — erimoq: Eriyor — Eriyapti."
      },
      {
        id: 5,
        part: "5-Qism: 3-Qoida (A va E ning Torayishi)",
        badge: "05 / 12 • KURAL 3: ÜNLÜ DARALMASI",
        title: "3-Qoida: 'A' va 'E' Harflarining Torayishi!",
        subtitle: "Fe'l oxiridagi keng A va E unlilari -yor ta'sirida ı, i, u, ü ga aylanadi",
        theme: "rule",
        layout: "golden-rule",
        comparisons: [
          { correct: "Anla (tushun) ➔", wrong: "Anlayor ❌", uz: "Anlıyor ✅ (Tushunyapti)" },
          { correct: "İste (xohla) ➔", wrong: "İsteyor ❌", uz: "İstiyor ✅ (Xohlayapti)" },
          { correct: "Başla (boshla) ➔", wrong: "Başlayor ❌", uz: "Başlıyor ✅ (Boshlayapti)" },
          { correct: "Bekle (kut) ➔", wrong: "Bekleyor ❌", uz: "Bekliyor ✅ (Kutyapti)" }
        ],
        bannerText: "DIQQAT: Turk tilida hech qachon 'Anlayor' yoki 'İsteyor' deyilmaydi! A harfi I ga, E harfi İ ga aylanadi!",
        narration: "Diqqat qiling! Mana shu qoidani turk tili imtihonlarida va so'zlashuvda eng ko'p tekshirishadi. Bu fonetikada Ünlü Daralması deyiladi. Agar fe'l A yoki E harfi bilan tugasa, -yor qo'shilganda bu harflar tushib qoladi va tor unliga aylanadi! Masalan: Anla so'ziga -yor qo'shilganda Anlayor bo'lmaydi, Anlıyor bo'ladi! İste so'ziga qo'shilganda İsteyor emas, İstiyor bo'ladi! Başla — Başlıyor, Bekle — Bekliyor. Bu qoidani qizil ruchka bilan daftaringizga yozib oling!"
      },
      {
        id: 6,
        part: "6-Qism: Shaxslar Bo'yicha Tuslanish",
        badge: "06 / 12 • ŞAHISLARA GÖRE ÇEKİM",
        title: "'Gelmek' (Kelmoq) Fe'lining To'liq Tuslanishi",
        subtitle: "Hozirgi zamonda 6 ta shaxs bo'yicha to'liq o'zgarishi",
        theme: "rule",
        layout: "conjugation-table",
        rows: [
          { pron: "Ben", base: "geliyor", suffix: "+um", result: "Geliyorum", uz: "Men kelyapman" },
          { pron: "Sen", base: "geliyor", suffix: "+sun", result: "Geliyorsun", uz: "Sen kelyapsan" },
          { pron: "O", base: "geliyor", suffix: "", result: "Geliyor", uz: "U kelyapti" },
          { pron: "Biz", base: "geliyor", suffix: "+uz", result: "Geliyoruz", uz: "Biz kelyapmiz" },
          { pron: "Siz", base: "geliyor", suffix: "+sunuz", result: "Geliyorsunuz", uz: "Siz kelyapsiz" },
          { pron: "Onlar", base: "geliyor", suffix: "+lar", result: "Geliyorlar", uz: "Ular kelyaptilar" }
        ],
        note: "Ko'rib turganingizdek, barcha shaxslarda -yor o'zgarmasdan qoladi!",
        narration: "Endi kelmoq, ya'ni Gelmek fe'lini barcha shaxslar bo'yicha birgalikda tuslaymiz: Ben geliyorum — Men kelyapman. Sen geliyorsun — Sen kelyapsan. O geliyor — U kelyapti. Biz geliyoruz — Biz kelyapmiz. Siz geliyorsunuz — Siz kelyapsiz. Onlar geliyorlar — Ular kelyaptilar. Ko'rganingizdek, har bir shaxsda o'zgarmas qolip bor: -um, -sun, -, -uz, -sunuz, -lar. Buni bir marta yodlasangiz, minglab fe'llarda bemalol qo'llay olasiz."
      },
      {
        id: 7,
        part: "7-Qism: Inkor Shakli (-mıyor / -miyor)",
        badge: "07 / 12 • OLUMSUZ ŞEKİL (-MIYOR)",
        title: "Inkor Shakli: 'Kelmeyapman, Bilmayman'",
        subtitle: "Fe'l o'zagiga inkor qo'shimchasi (-ma/-me) torayib -mıyor shaklida qo'shiladi",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Bilmiyorum", suffix: "Bil + mi + yor + um", plural: "Bilmiyorum", uz: "Bilmayapman / Bilmayman", rule: "Inkor: -miyor" },
          { tr: "Gelmiyor", suffix: "Gel + mi + yor", plural: "Gelmiyor", uz: "Kelmayapti", rule: "Inkor: -miyor" },
          { tr: "Bakmıyor", suffix: "Bak + mı + yor", plural: "Bakmıyor", uz: "Qaramayapti", rule: "Inkor: -mıyor" },
          { tr: "Anlamıyorum", suffix: "Anla + mı + yor + um", plural: "Anlamıyorum", uz: "Tushunmayapman", rule: "Inkor: -mıyor" }
        ],
        narration: "Endi harakatni inkor qilishni, ya'ni qilmayapman deb aytishni o'rganamiz. Inkor qilish uchun fe'l o'zagidan keyin -mıyor, -miyor, -muyor yoki -müyor qo'yiladi. Turkiyada eng ko'p ishlatiladigan ikkita mashhur so'z: Bilmiyorum — Bilmayman, bilmayapman degani. Anlamıyorum — Tushunmayapman. Gelmiyor — Kelmayapti. Bakmıyor — Qaramayapti. Qoida nihoyatda chiroyli va ixcham."
      },
      {
        id: 8,
        part: "8-Qism: Savol Shakli (Geliyor musun?)",
        badge: "08 / 12 • SORU ŞEKLİ (-İYOR MU?)",
        title: "Savol Shakli: 'Kelyapsanmi? O'qiyapsanmi?'",
        subtitle: "Savol yuklamasi -mu shaklida bo'ladi va shaxs qo'shimchasini oladi",
        theme: "rule",
        layout: "qa-dialogue",
        pairs: [
          { q: "Geliyor musun?", q_uz: "Kelyapsanmi?", a: "Evet, geliyorum.", a_uz: "Ha, kelyapman." },
          { q: "Türkçe biliyor musun?", q_uz: "Turkcha bilasanmi?", a: "Evet, biraz biliyorum.", a_uz: "Ha, bir oz bilaman." },
          { q: "Ne yapıyorsun?", q_uz: "Nima qilyapsan?", a: "Ders çalışıyorum.", a_uz: "Dars qilyapman." },
          { q: "Nereye gidiyorsun?", q_uz: "Qayerga ketyapsan?", a: "Eve gidiyorum.", a_uz: "Uyga ketyapman." }
        ],
        narration: "Savol berishda esa -mu yuklamasi ishlatiladi. Masalan: Geliyor musun? — Kelyapsanmi? Javob: Evet, geliyorum — Ha, kelyapman. Yoki har bir turk so'raydigan mashhur savol: Türkçe biliyor musun? — Turkcha bilasanmi? Javob: Evet, biraz biliyorum — Ha, bir oz bilaman. Yoki do'stingizga qo'ng'iroq qilganda: Ne yapıyorsun? — Nima qilyapsan? Javob: Ders çalışıyorum — Dars qilyapman, o'qiyapman. Nereye gidiyorsun? — Qayerga ketyapsan? Eve gidiyorum — Uyga ketyapman."
      },
      {
        id: 9,
        part: "9-Qism: Kundalik Eng Ko'p Ishlatiladigan 5 ta Fe'l",
        badge: "09 / 12 • EN ÇOK KULLANILAN FİİLLER",
        title: "Har Kuni Ishlatiladigan Oltin Fe'llar",
        subtitle: "Ushbu fe'llarni yodlab olsangiz, erkin so'zlasha olasiz",
        theme: "cards",
        layout: "word-grid",
        items: [
          { tr: "Gitmek (ketmoq)", suffix: "T ➔ D ga aylanadi", plural: "Gidiyorum", uz: "Ketyapman", rule: "Git ➔ Gidiyor" },
          { tr: "Yemek (yemoq)", suffix: "E ➔ İ ga aylanadi", plural: "Yiyorum", uz: "Yeyapman", rule: "Ye ➔ Yiyor" },
          { tr: "İçmek (ichmoq)", suffix: "İç + i + yor", plural: "İçiyorum", uz: "Ichyapman (choy)", rule: "İç ➔ İçiyor" },
          { tr: "Çalışmak (ishlamoq)", suffix: "Çalış + ı + yor", plural: "Çalışıyorum", uz: "Ishlayapman / O'qiyapman", rule: "Çalış ➔ Çalışıyor" }
        ],
        narration: "Mana bu to'rtta o'ta muhim fe'lga e'tibor bering. Birinchisi: Gitmek ya'ni bormoq, ketmoq. Unda T harfi D ga aylanadi: Gidiyorum — Ketyapman. Ikkinchisi: Yemek — yemoq. E harfi İ ga aylanadi: Yiyorum — Yeyapman. Uchinchisi: İçmek — ichmoq: Çay içiyorum — Choy ichyapman. To'rtinchisi: Çalışmak — ishlamoq: Çalışıyorum — Ishlayapman. Bu to'rtta fe'l kundalik hayotingizning ajralmas qismiga aylanadi."
      },
      {
        id: 10,
        part: "10-Qism: Jonli Misollar va Gaplar",
        badge: "10 / 12 • CÜMLE ÖRNEKLERİ",
        title: "Jonli Nutqda Qo'llanilishi",
        subtitle: "To'liq shakllangan mazmunli jumlalar",
        theme: "rule",
        layout: "sentence-list",
        sentences: [
          { tr: "Ben şimdi Türkçe öğreniyorum.", uz: "Men hozir turk tilini o'rganyapman." },
          { tr: "Annem mutfakta yemek pişiriyor.", uz: "Onam oshxonada ovqat pishiryaptilar." },
          { tr: "Babam işe gidiyor.", uz: "Otam ishga ketyaptilar." },
          { tr: "Biz her gün yeni kelimeler ezberliyoruz.", uz: "Biz har kuni yangi so'zlarni yodlayapmiz." },
          { tr: "Çocuklar parkta top oynuyorlar.", uz: "Bolalar istirohat bog'ida to'p o'ynashyapti." }
        ],
        narration: "Endi esa butun gaplarni o'qiymiz: Ben şimdi Türkçe öğreniyorum — Men hozir turk tilini o'rganyapman. Annem mutfakta yemek pişiriyor — Onam oshxonada taom tayyorlayaptilar. Babam işe gidiyor — Otam ishga ketyaptilar. Biz her gün yeni kelimeler ezberliyoruz — Biz har kuni yangi so'zlarni yodlayapmiz. Çocuklar parkta top oynuyorlar — Bolalar bog'da to'p o'ynashyapti. Mana, endi siz bemalol turkcha gap qura olasiz!"
      },
      {
        id: 11,
        part: "11-Qism: Amaliy Viktorina",
        badge: "11 / 12 • TEST & PRATİK",
        title: "Amaliy Sinov: O'zingizni Tekshirib Ko'ring!",
        subtitle: "Fe'llarni hozirgi zamonda to'g'ri qo'ying",
        theme: "quiz",
        layout: "quiz-grid",
        questions: [
          { word: "Ben gel + (hozirgi zamon)", answer: "Geliyorum", uz: "Men kelyapman", reason: "Ben -> -iyorum" },
          { word: "Sen ne yap + ?", answer: "Ne yapıyorsun?", uz: "Nima qilyapsan?", reason: "Sen -> -ıyorsun" },
          { word: "O anla + (torayish)", answer: "Anlıyor", uz: "U tushunyapti", reason: "A -> I ga aylanadi" },
          { word: "Biz bil + (inkor)", answer: "Bilmiyoruz", uz: "Biz bilmayapmiz", reason: "Biz inkor -> -miyoruz" }
        ],
        narration: "Keling, o'rgangan bilimlarimizni mustahkamlash uchun kichik viktorina o'tkazamiz. Birinchi savol: Men kelyapman qanday bo'ladi? To'g'ri: Geliyorum! Ikkinchi savol: Sen nima qilyapsan deb qanday so'raymiz? Barakalla: Ne yapıyorsun? Uchinchi savol: U tushunyapti degan so'zda A harfi toraysa qanday aytiladi? Ajoyib: Anlıyor! Va to'rtinchi savol: Biz bilmaymiz inkor shakli qanday bo'ladi? Albatta: Bilmiyoruz! Barcha savollarga to'g'ri javob bergan bo'lsangiz, demak Şimdiki Zamanni mukammal o'zlashtiribsiz!"
      },
      {
        id: 12,
        part: "12-Qism: Xulosa va Yakun",
        badge: "12 / 12 • DARS YAKUNI",
        title: "Dars Yakuni va Uyga Vazifa",
        subtitle: "Keyingi dars: 6-Dars: Belirtme Durumu (-i hali) — Tushum Kelishigi",
        theme: "outro",
        layout: "homework",
        tasks: [
          { text: "1. Hozir nima qilayotganingizni turkcha 'Ben şimdi ...iyorum' deb izohlarda yozing." },
          { text: "2. 'Kitob o'qiyapman' jumlasini turkchaga tarjima qilib qoldiring." },
          { text: "3. Kanalga obuna bo'ling va darsni do'stlaringizga ulashing!" }
        ],
        narration: "Shu bilan turk tili bo'yicha 5-darsimiz o'z nihoyasiga yetdi. Uyga vazifa: ayni damda nima qilayotganingizni Ben şimdi deb boshlab izohlarda yozib qoldiring, hamda Kitob o'qiyapman jumlasini turkchaga tarjima qiling. Barcha izohlarni shaxsan tekshirib chiqamiz. Agar darsimiz foydali bo'lgan bo'lsa like bosing va kanalimizga obuna bo'lishni unutmang. Keyingi 6-darsimizda tushum kelishigi, ya'ni Belirtme Durumini o'rganamiz. Xayr, salomat bo'ling, görüşmek üzere!"
      }
    ]
  },

  require('./lessons/lesson-06'),
  require('./lessons/lesson-07'),
  require('./lessons/lesson-08'),
  require('./lessons/lesson-09'),
  require('./lessons/lesson-10'),
  require('./lessons/lesson-11'),
  require('./lessons/lesson-12'),
  require('./lessons/lesson-13'),
  require('./lessons/lesson-14'),
  require('./lessons/lesson-15'),
  require('./lessons/lesson-16'),
  require('./lessons/lesson-17'),
  require('./lessons/lesson-18'),
  require('./lessons/lesson-19'),
  require('./lessons/lesson-20'),
  require('./lessons/lesson-21'),
  require('./lessons/lesson-22'),
  require('./lessons/lesson-23'),
  require('./lessons/lesson-24'),
  require('./lessons/lesson-25'),
  require('./lessons/lesson-26'),
  require('./lessons/lesson-27'),
  require('./lessons/lesson-28'),
  require('./lessons/lesson-29'),
  require('./lessons/lesson-30'),
  require('./lessons/lesson-31'),
  require('./lessons/lesson-32'),
  require('./lessons/lesson-33'),
  require('./lessons/lesson-34'),
  require('./lessons/lesson-35'),
  require('./lessons/lesson-36'),
  require('./lessons/lesson-37'),
  require('./lessons/lesson-38'),
  require('./lessons/lesson-39'),
  require('./lessons/lesson-40'),
  require('./lessons/lesson-41'),
  require('./lessons/lesson-42'),
  require('./lessons/lesson-43'),
  require('./lessons/lesson-44'),
  require('./lessons/lesson-45'),
  require('./lessons/lesson-46'),
  require('./lessons/lesson-47'),
  require('./lessons/lesson-48'),
  require('./lessons/lesson-49'),
  require('./lessons/lesson-50'),
  require('./lessons/lesson-51'),
  require('./lessons/lesson-52'),
  require('./lessons/lesson-53'),
  require('./lessons/lesson-54'),
  require('./lessons/lesson-55'),
  require('./lessons/lesson-56'),
  require('./lessons/lesson-57'),
  require('./lessons/lesson-58'),
  require('./lessons/lesson-59'),
  require('./lessons/lesson-60'),
  require('./lessons/lesson-61'),
  require('./lessons/lesson-62'),
  require('./lessons/lesson-63'),
  require('./lessons/lesson-64'),
  require('./lessons/lesson-65'),
  require('./lessons/lesson-66'),
  require('./lessons/lesson-67'),
  require('./lessons/lesson-68'),
  require('./lessons/lesson-69'),
  require('./lessons/lesson-70'),
  require('./lessons/lesson-71'),
  require('./lessons/lesson-72'),
  require('./lessons/lesson-73'),
  require('./lessons/lesson-74'),
  require('./lessons/lesson-75'),
  require('./lessons/lesson-76'),
  require('./lessons/lesson-77'),
  require('./lessons/lesson-78'),
  require('./lessons/lesson-79'),
  require('./lessons/lesson-80'),
  require('./lessons/lesson-81'),
  require('./lessons/lesson-82'),
  require('./lessons/lesson-83'),
  require('./lessons/lesson-84'),
  require('./lessons/lesson-85'),
  require('./lessons/lesson-86'),
  require('./lessons/lesson-87'),
  require('./lessons/lesson-88'),
  require('./lessons/lesson-89'),
  require('./lessons/lesson-90'),
  require('./lessons/lesson-91'),
  require('./lessons/lesson-92'),
  require('./lessons/lesson-93'),
  require('./lessons/lesson-94'),
  require('./lessons/lesson-95'),
  require('./lessons/lesson-96'),
  require('./lessons/lesson-97'),
  require('./lessons/lesson-98'),
  require('./lessons/lesson-99'),
  require('./lessons/lesson-100')
];

module.exports = { lessons };
