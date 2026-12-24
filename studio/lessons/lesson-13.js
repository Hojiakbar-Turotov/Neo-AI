// lessons/lesson-13.js
// 13-Dars: Geniş Zaman (-r / -ar / -er / -ir) — Oddiy Hozirgi / Odat Zamon

module.exports = {
  id: "lesson-13",
  lessonNumber: 13,
  title: "Geniş Zaman (-r / -ar / -er / -ir) — Oddiy Hozirgi / Odat Zamon",
  subtitle: "Doimiy odatlar, tabiat qonunlari va xushmuomala iltimoslar: Bakar mısınız?",
  level: "A2",
  category: "Grammatika",
  targetDuration: "6:50",
  status: "ready",
  renderedFile: "lesson_13_genis_zaman.mp4",
  thumbnailFile: "thumbnail_lesson_13.png",

  youtube: {
    title: "Turk Tili 0 dan | 13-Dars: Geniş Zaman (-R, -AR, -ER, -İR) — Oddiy Zamon & Xushmuomala Iltimoslar",
    description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 13-DARS!
Turk tilida doimiy odatlar va xushmuomala iltimoslar: Kahve içerim (kofe ichaman), Yardım eder misiniz? (yordam bera olasizmi?), 13 ta istisno fe'llar!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va Geniş Zaman mohiyati
00:35 - 2-Qism: 3 ta asosiy qo'shilish qoidasi (-r, -ar/-er, -ir)
01:10 - 3-Qism: 13 ta mashhur bir bo'g'inli istisno fe'llar (Alır, Gelir, Bilir...)
01:45 - 4-Qism: Shaxslar bo'yicha to'liq tuslanish (Yaparım, Yaparsın...)
02:20 - 5-Qism: Inkor shakli: -maz / -mez (Yapmam, Yapmazsın...)
02:55 - 6-Qism: Xushmuomala iltimos savollari: "Bakar mısınız?"
03:30 - 7-Qism: Kafeda va restoranda xushmuomala buyurtma berish
04:05 - 8-Qism: Doimiy odatlarni aytish (Her sabah spor yaparım)
04:45 - 9-Qism: Maqollar va hikmatli so'zlarda Geniş Zaman
05:20 - 10-Qism: Amaliy Test va Viktorina
05:55 - 11-Qism: Dars Yakuni va 14-Dars Rejasi

#TurkTili #TurkTili13Dars #GenisZaman #BakarMisiniz #OddiyZamon #TurkchaIltimos #A2Turkcha`,
    tags: [
      "turk tili", "turk tili 13-dars", "genis zaman", "oddiy hozirgi zamon",
      "bakar misiniz", "turkcha iltimos", "yardim eder misiniz", "turk tili a2",
      "turkcha fe'llar", "turkcha suhbat", "turkcha darslik"
    ]
  },

  slides: [
    {
      id: 1,
      part: "1-Qism: Kirish",
      badge: "01 / 11 • 13-DARS BOSHLANISHI",
      title: "TURK TILI 0 DAN",
      subtitle: "13-Dars: Geniş Zaman — Oddiy Hozirgi / Odatdagi Zamon",
      theme: "hero",
      layout: "intro",
      points: [
        { icon: "🔄", title: "Doimiy Odatlar", desc: "Har kuni yoki muntazam takrorlanadigan ish-harakatlar" },
        { icon: "☕", title: "Xushmuomala Iltimos", desc: "'Bakar mısınız?', 'Çay içer misiniz?' kabi iltifotlar" },
        { icon: "⭐", title: "13 Ta Istisno", desc: "Turk tilidagi 13 ta maxsus bir bo'g'inli fe'llar qoidasi" }
      ],
      narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Darslarimizning o'n uchinchi qismiga xush kelibsiz. Bugungi darsimizda turk tili madaniyatida eng ko'p ishlatiladigan, odob-axloq va xushmuomala iltimoslar zamoni — Geniş Zaman, ya'ni oddiy hozirgi zamonni o'rganamiz. Masalan: Har kuni ertalab kofe ichaman, qarab yubora olasizmi, yordam bera olasizmi kabi barcha chiroyli iboralarni qanday to'g'ri tuzishni, hamda 13 ta mashhur istisno fe'llarni noldan ko'rib chiqamiz. Darsimizni boshladik!"
    },
    {
      id: 2,
      part: "2-Qism: Qo'shimchalar Tanlash Qoidasi",
      badge: "02 / 11 • EK SEÇİMİ KURALLARI",
      title: "Geniş Zaman Qo'shimchalari Qanday Tanlanadi?",
      subtitle: "Fe'l bo'g'inlari soni va oxirgi harfiga ko'ra 3 ta qoida",
      theme: "rule",
      layout: "harmony-rule",
      rules: [
        { type: "1. Unli bilan tugasa", suffix: "+ R", vowels: "Unlidan so'ng ➔ -R", note: "Oku ➔ Okur (o'qiydi), Uyu ➔ Uyur (uxlaydi)", color: "rule-red" },
        { type: "2. Bir bo'g'inli bo'lsa", suffix: "+ AR / + ER", vowels: "Bir bo'g'in ➔ -AR / -ER", note: "Yap ➔ Yapar (qiladi), Git ➔ Gider (boradi)", color: "rule-blue" },
        { type: "3. Ko'p bo'g'inli bo'lsa", suffix: "+ IR / + İR / + UR / + ÜR", vowels: "Ko'p bo'g'in ➔ 4 unli", note: "Konuş ➔ Konuşur, Çalış ➔ Çalışır", color: "rule-red" }
      ],
      narration: "Geniş Zamanda qo'shimcha tanlashning uchta asosiy qoidasi bor: Birinchisi, agar fe'l o'zagi unli bilan tugasa, shunchaki R harfi qo'shiladi: Okur — o'qiydi, Uyur — uxlaydi. Ikkinchisi, agar fe'l bir bo'g'inli bo'lsa, qoidaga ko'ra -ar yoki -er qo'shiladi: Yapar — qiladi, Gider — boradi, Sever — sevadi. Uchinchisi, agar fe'l ikki yoki undan ortiq bo'g'inli bo'lsa, to'rt unliga ko'ra -ir, -ir, -ur, -ur qo'shiladi: Konushur — gapiradi, Chalishir — ishlaydi. Qoidalar juda mantiqiy."
    },
    {
      id: 3,
      part: "3-Qism: 13 Ta Mashhur Istisno",
      badge: "03 / 11 • 13 İSTİSNA FİİL",
      title: "DIQQAT: 13 Ta Bir Bo'g'inli Istisno Fe'llar",
      subtitle: "Bir bo'g'inli bo'lsa ham '-ar/-er' emas, '-ir/-ir/-ur/-ür' oladi",
      theme: "rule",
      layout: "exceptions",
      items: [
        { tr: "Almak", uz: "olmoq", wrong: "Alar ❌", correct: "Alır ✅ (Oladi)" },
        { tr: "Gelmek", uz: "kelmoq", wrong: "Geler ❌", correct: "Gelir ✅ (Keladi)" },
        { tr: "Bilmek", uz: "bilmoq", wrong: "Biler ❌", correct: "Bilir ✅ (Biladi)" },
        { tr: "Görmek", uz: "ko'rmoq", wrong: "Görer ❌", correct: "Görür ✅ (Ko'radi)" }
      ],
      narration: "Endi turk tilining mashhur 13 ta istisnosiga e'tibor bering. Bu fe'llar bir bo'g'inli bo'lsa-da, qoidadan tashqari to'rt unli qo'shimchasini oladi: Almak fe'li Alar emas, Alir bo'ladi! Gelmek fe'li Geler emas, Gelir bo'ladi! Bilmek fe'li Bilir bo'ladi! Go'rmek fe'li Go'rur bo'ladi! Shuningdek: Kalir, Olur, O'lur, Verir, Vurur, Bulur, Denir, Sanir, Yag'ar fe'llari ham shular jumlasidandir. Bu fe'llarni yaxshilab yodlab oling."
    },
    {
      id: 4,
      part: "4-Qism: Shaxslar Bo'yicha Tuslanish",
      badge: "04 / 11 • KİŞİ ÇEKİMİ (YAPMAK)",
      title: "Shaxslar Bo'yicha To'liq Tuslanish",
      subtitle: "'Yapmak' (Qilmoq) fe'lining barcha 6 ta shaxs shakli",
      theme: "rule",
      layout: "conjugation-table",
      rows: [
        { pron: "Ben", base: "yap", suffix: "+ ar + ım", result: "Yaparım", uz: "Men qilaman (odatda)" },
        { pron: "Sen", base: "yap", suffix: "+ ar + sın", result: "Yaparsın", uz: "Sen qilasan" },
        { pron: "O", base: "yap", suffix: "+ ar", result: "Yapar", uz: "U qiladi" },
        { pron: "Biz", base: "yap", suffix: "+ ar + ız", result: "Yaparız", uz: "Biz qilamiz" },
        { pron: "Siz", base: "yap", suffix: "+ ar + sınız", result: "Yaparsınız", uz: "Siz qilasiz" },
        { pron: "Onlar", base: "yap", suffix: "+ ar + lar", result: "Yaparlar", uz: "Ular qiladilar" }
      ],
      note: "Geniş Zaman nafaqat odatni, balki 'Bajonidil qilaman' degan tayyorlikni ham bildiradi!",
      narration: "Shaxslar bo'yicha tuslanishini birga ko'ramiz: Ben yaparim — Men qilaman. Sen yaparsin — Sen qilasan. O yapar — U qiladi. Biz yapariz — Biz qilamiz. Siz yaparsiniz — Siz qilasiz. Onlar yaparlar — Ular qiladilar. Masalan: Bu ishi sen bajara olasanmi deyishsa, Ben yaparim deb javob beriladi, ya'ni bajonidil qilaman degan ma'noda ishlatiladi."
    },
    {
      id: 5,
      part: "5-Qism: Inkor Shakli (-maz / -mez)",
      badge: "05 / 11 • OLUMSUZ ŞEKİL (-MAZ / -MEZ)",
      title: "Inkor Shakli: '-maz / -mez'",
      subtitle: "1-shaxsda 'R' tushib qoladi: Yapmam, Yapmayız",
      theme: "rule",
      layout: "conjugation-table",
      rows: [
        { pron: "Ben", base: "yap", suffix: "+ ma + m", result: "Yapmam", uz: "Men qilmayman (aslo)" },
        { pron: "Sen", base: "yap", suffix: "+ maz + sın", result: "Yapmazsın", uz: "Sen qilmaysan" },
        { pron: "O", base: "yap", suffix: "+ maz", result: "Yapmaz", uz: "U qilmaydi" },
        { pron: "Biz", base: "yap", suffix: "+ ma + yız", result: "Yapmayız", uz: "Biz qilmaymiz" },
        { pron: "Siz", base: "yap", suffix: "+ maz + sınız", result: "Yapmazsınız", uz: "Siz qilmaysiz" },
        { pron: "Onlar", base: "yap", suffix: "+ maz + lar", result: "Yapmazlar", uz: "Ular qilmaydilar" }
      ],
      note: "Diqqat: Ben va Biz shaxslarida 'Z' harfi yo'q: Yapmam va Yapmayız!",
      narration: "Geniş Zamanning inkor shakli o'ziga xos: uchinchi va ikkinchi shaxslarda -maz yoki -mez bo'ladi: Yapmaz — qilmaydi, Gelmez — kelmaydi. Ammo Ben va Biz shaxslarida Z harfi tushib qolib, Yapmam — qilmayman, Yapmayiz — qilmaymiz bo'ladi. Masalan: Sigara ichmem — Men chekmayman. Yalan so'ylemem — Yolg'on gapirmayman. Bu inkor qat'iy odatni ifodalaydi."
    },
    {
      id: 6,
      part: "6-Qism: Xushmuomala Iltimoslar",
      badge: "06 / 11 • NEZAKET VE RİCA",
      title: "Eng Mashhur Iltimos: 'Bakar mısınız?'",
      subtitle: "Turkiyada odob bilan murojaat qilishning yagona usuli",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Bakar mısınız?", q_uz: "Qarab yubora olasizmi?", a: "Buyrun efendim, nasıl yardımcı olabilirim?", a_uz: "Marhamat janob/xonim, qanday yordam beray?" },
        { q: "Yardım eder misiniz?", q_uz: "Yordam bera olasizmi?", a: "Tabii ki, memnuniyetle.", a_uz: "Albatta, bajonidil." },
        { q: "Tuz uzatır mısınız?", q_uz: "Tuzni uzatib yubora olasizmi?", a: "Buyrun, afiyet olsun.", a_uz: "Marhamat, yoqimli ishtaha." },
        { q: "Kapıyı kapatır mısınız?", q_uz: "Eshikni yopib yubora olasizmi?", a: "Hemen kapatıyorum.", a_uz: "Hozirroq yopaman." }
      ],
      narration: "Mana endi Geniş Zamanning eng asosiy xususiyatiga keldik: turk tilida xushmuomala iltimos faqat shu zamonda beriladi! Restoranga yoki do'konga kirganda ofitsiantni chaqirish uchun: Bakar misiniz? deb aytiladi, ya'ni Qarab yubora olasizmi? Biron kishidan yordam so'rashda: Yardim eder misiniz? — Yordam bera olasizmi? Stolda: Tuz uzatir misiniz? — Tuzni uzatib yuborasizmi? Eshikni yopishda: Kapiyi kapatir misiniz? Bu iboralarni bilsangiz, sizni Turkiyada eng odobli mehmonday kutib olishadi."
    },
    {
      id: 7,
      part: "7-Qism: Restorandagi Jonli Dialog",
      badge: "07 / 11 • RESTORANDA RİCA",
      title: "Kafe va Restoranda Buyurtma Berish",
      subtitle: "Ofitsiant bilan xushmuomala muloqot",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Bir bardak çay alabilir miyim?", q_uz: "Bir stakan choy olsam bo'ladimi?", a: "Hemen getiriyorum efendim.", a_uz: "Hozir keltiraman janob." },
        { q: "Menüyü getirir misiniz?", q_uz: "Menyuni keltirib bera olasizmi?", a: "Tabii, buyrun menümüz.", a_uz: "Albatta, marhamat menyuyimiz." },
        { q: "Hesabı alabilir miyiz?", q_uz: "Hisobni olsak bo'ladimi?", a: "Nakit mi kart mı?", a_uz: "Naqdmi yoki kartami?" }
      ],
      narration: "Keling, restorandagi dialogga quloq tutamiz: Menuyu getirir misiniz? — Menyuni keltirib bera olasizmi? Javob: Tabii, buyrun menumuz — Albatta, marhamat. Bir bardak chay alabilir miyim? — Bir stakan choy olsam bo'ladimi? Javob: Hemen getiriyorum efendim — Hozir olib kelaman janob. Hesabi alabilir miyiz? — Hisobni olsak bo'ladimi? Barcha iltimoslar naqadar silliq va muloyim jaranglaydi."
    },
    {
      id: 8,
      part: "8-Qism: Kundalik Odatlar",
      badge: "08 / 11 • GÜNLÜK ALIŞKANLIKLAR",
      title: "Doimiy Odatlarni Aytish",
      subtitle: "Har kuni nimalar qilishimiz haqida gapirish",
      theme: "cards",
      layout: "sentence-list",
      sentences: [
        { tr: "Her sabah saat yedide uyanırım.", uz: "Har kuni ertalab soat yettida uyg'onaman." },
        { tr: "Kahvaltıda mutlaka kahve içerim.", uz: "Nonushtada albatta kofe ichaman." },
        { tr: "Akşamları kitap okurum.", uz: "Kechqurunlari kitob o'qiyman." },
        { tr: "Hafta sonları yürüyüş yaparım.", uz: "Dam olish kunlari piyoda sayr qilaman." },
        { tr: "Asla yalan söylemem.", uz: "Hech qachon yolg'on gapirmayman." }
      ],
      narration: "Endi odatlarni aytish misollarini ko'ramiz: Her sabah saat yedide uyanirim — Har tong soat yettida uyg'onaman. Kahvaltida mutlaka kahve icherim — Nonushtada albatta kofe ichaman. Akshamlari kitap okurum — Kechqurunlari kitob mutolaa qilaman. Hafta sonlari yuroyush yaparim — Dam olish kunlari sayr qilaman. Asla yalan so'ylemem — Aslo yolg'on gapirmayman. Bu gaplar sizning turmush tarzingizni ifodalashda juda qo'l keladi."
    },
    {
      id: 9,
      part: "9-Qism: Maqollar va Hikmatlar",
      badge: "09 / 11 • ATASÖZLERİNDE GENİŞ ZAMAN",
      title: "Turk Maqollarida Geniş Zaman",
      subtitle: "Umumiy haqiqatlar va xalq maqollari",
      theme: "cards",
      layout: "word-grid",
      items: [
        { tr: "Damlaya damlaya göl olur.", suffix: "Maqol", plural: "Ko'l bo'ladi", uz: "Tomchi-tomchi ko'l bo'lur", rule: "Olur (bo'ladi)" },
        { tr: "İti an, çomağı hazırla.", suffix: "Maqol", plural: "Tayyorla", uz: "Bo'rini yo'qlasang qulog'i ko'rinadi", rule: "Xalq iborasi" },
        { tr: "İşleyen demir ışıldar.", suffix: "Maqol", plural: "Yaltiraydi", uz: "Harakatdagi temir zanglamas", rule: "Işıldar" },
        { tr: "Güneş balçıkla sıvanmaz.", suffix: "Maqol", plural: "Suvalmaydi", uz: "Haqiqatni yashirib bo'lmaydi", rule: "Inkor: Sıvanmaz" }
      ],
      narration: "Turk tilida deyarli barcha xalq maqollari Geniş Zamanda aytiladi, chunki ular o'zgarmas hayotiy haqiqatlardir. Masalan: Damlaya damlaya go'l olur — Tomchi-tomchi ko'l bo'lar. Ishleyen demir ishildar — Ishlayotgan temir yaltiraydi, ya'ni harakatdagi inson kam bo'lmaydi. Gunesh balchikla sivanmaz — Quyoshni loy bilan suvoqlab bo'lmaydi. Bu maqollarni nutqingizda qo'llasangiz, tilingiz juda boy va go'zal chiqadi."
    },
    {
      id: 10,
      part: "10-Qism: Amaliy Viktorina",
      badge: "10 / 11 • TEST & PRATİK",
      title: "Amaliy Sinov: O'zingizni Tekshiring!",
      subtitle: "Fe'llarni Geniş Zamanda to'g'ri tuslang",
      theme: "quiz",
      layout: "quiz-grid",
      questions: [
        { word: "Bak + (iltimos savol)", answer: "Bakar mısınız?", uz: "Qarab yuborasizmi?", reason: "Nezaket: -ar mısınız?" },
        { word: "Gel + (istisno)", answer: "Gelir", uz: "Keladi", reason: "13 istisnodan biri ➔ -ir" },
        { word: "Ben iç + (odat)", answer: "İçerim", uz: "Ichaman", reason: "Ben ➔ -erim" },
        { word: "O yap + (inkor)", answer: "Yapmaz", uz: "Qilmaydi", reason: "Inkor: -maz" }
      ],
      narration: "Keling, o'rgangan bilimlarimizni mustahkamlash uchun kichik viktorina o'tkazamiz. Birinchi savol: Bak fe'lidan xushmuomala iltimos qanday yasaladi? To'g'ri: Bakar misiniz? Ikkinchi savol: Gel fe'li 13 ta istisnodan biri bo'lsa, qanday bo'ladi? Barakalla: Gelir bo'ladi! Uchinchi savol: Men ichaman odat shakli qanday? Ajoyib: Icherim! Va to'rtinchi savol: U qilmaydi inkor shakli-chi? Albatta: Yapmaz bo'ladi! Barchasini to'g'ri bajargan bo'lsangiz, ofarin!"
    },
    {
      id: 11,
      part: "11-Qism: Xulosa va Yakun",
      badge: "11 / 11 • DARS YAKUNI",
      title: "Dars Yakuni va Uyga Vazifa",
      subtitle: "Keyingi dars: 14-Dars: Öğrenilen Geçmiş Zaman (-miş / -mış) — Eshitilgan O'tgan Zamon",
      theme: "outro",
      layout: "homework",
      tasks: [
        { text: "1. O'zingizning kundalik sevimli odatingizni 'Her gün ...rım' deb izohlarda yozing." },
        { text: "2. 'Yordam bera olasizmi?' jumlasini turkchada kommentariyada qoldiring." },
        { text: "3. Videoga like bosing va kanalimizga obuna bo'ling!" }
      ],
      narration: "Shu bilan turk tili bo'yicha 13-darsimiz ham o'z nihoyasiga yetdi. Uyga vazifa: O'zingizning kundalik biror odatingizni Geniş Zamanda yozing hamda Yordam bera olasizmi jumlasini turkchaga tarjima qilib izohlarda qoldiring. Barcha javoblarni shaxsan tekshirib chiqamiz. Agar darsimiz ma'qul bo'lgan bo'lsa like bosing va do'stlaringizga ulashing. Keyingi 14-darsimizda eshitilgan o'tgan zamon, ya'ni Duyulan Gechmish Zamanni o'rganamiz. Xayr, salomat bo'ling, ko'rishguncha!"
    }
  ]
};
