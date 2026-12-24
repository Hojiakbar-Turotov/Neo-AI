// lessons/lesson-14.js
// 14-Dars: Öğrenilen Geçmiş Zaman (-miş / -mış) — Eshitilgan O'tgan Zamon

module.exports = {
  id: "lesson-14",
  lessonNumber: 14,
  title: "Öğrenilen Geçmiş Zaman (-miş / -mış) — Eshitilgan O'tgan Zamon",
  subtitle: "Birovdan eshitilgan yoki keyinroq payqalgan xabarlar: Gelmiş, Unutmuşum...",
  level: "A2",
  category: "Grammatika",
  targetDuration: "6:45",
  status: "ready",
  renderedFile: "lesson_14_ogrenilen_gecmis_zaman.mp4",
  thumbnailFile: "thumbnail_lesson_14.png",

  youtube: {
    title: "Turk Tili 0 dan | 14-Dars: Eshitilgan O'tgan Zamon (-MİŞ, -MIŞ) — Duyulan Geçmiş Zaman Qoidalari",
    description: `🇹🇷 Turk Tili 0 dan Boshlab O'rganish — 14-DARS!
Eshitilgan yoki kutilmaganda anglab yetilgan hodisalar: Ali gelmiş (Ali kelibdi), Yağmur yağmış (yomg'ir yog'ibdi), Uyuya kalmışım (uxlab qolibman)!

📌 DARSDAGI MAVZULAR VA VAQT REJASI (TIMESTAMPS):
00:00 - 1-Qism: Kirish va -miş zamoni mohiyati
00:35 - 2-Qism: Zamon formulasi va 4 ta unli uyg'unligi (-miş, -mış, -muş, -müş)
01:10 - 3-Qism: Shaxsan ko'rilmagan voqealar hikoyasi (Ali gelmiş)
01:45 - 4-Qism: Kutilmagan kashfiyot ma'nosi: "Unutmuşum!" (Unutibman)
02:20 - 5-Qism: Shaxslar bo'yicha to'liq tuslanish
02:55 - 6-Qism: Inkor shakli: -memiş / -mamış (Gelmemiş, Duymamış)
03:30 - 7-Qism: Savol shakli: -miş mi? (Gelmiş mi?)
04:05 - 8-Qism: Ertaklar va yangiliklar tili: "Bir varmış, bir yokmuş..."
04:45 - 9-Qism: Jonli muloqot va hayratlanish dialoglari
05:20 - 10-Qism: Amaliy Test va Viktorina
05:55 - 11-Qism: Dars Yakuni va 15-Dars Rejasi

#TurkTili #TurkTili14Dars #MisZamoni #OgrenilenGecmisZaman #DuyulanGecmis #Unutmusum #A2Turkcha`,
    tags: [
      "turk tili", "turk tili 14-dars", "mis zamoni", "ogrenilen gecmis zaman",
      "duyulan gecmis zaman", "ali gelmis", "unutmusum", "turkcha ertaklar",
      "turk tili a2", "turkcha fe'llar", "turkcha suhbat"
    ]
  },

  slides: [
    {
      id: 1,
      part: "1-Qism: Kirish",
      badge: "01 / 11 • 14-DARS BOSHLANISHI",
      title: "TURK TILI 0 DAN",
      subtitle: "14-Dars: Öğrenilen Geçmiş Zaman — Eshitilgan O'tgan Zamon",
      theme: "hero",
      layout: "intro",
      points: [
        { icon: "👂", title: "Eshitilgan Xabar", desc: "Voqeaga o'zingiz guvoh bo'lmagansiz, birovdan eshitgansiz" },
        { icon: "💡", title: "Kutilmagan Kashfiyot", desc: "O'zingiz sezmay qolib, keyin payqagansiz (Uxlab qolibman!)" },
        { icon: "📜", title: "Ertaklar va Xabarlar", desc: "'Bir varmış bir yokmuş' kabi qadimiy qissa va rivoyatlar" }
      ],
      narration: "Assalomu alaykum qadrli do'stlar va turk tilini o'rganuvchilar! Darslarimizning o'n to'rtinchi qismiga xush kelibsiz. Bugungi darsimizda turk tili va madaniyatiga xos eng ajoyib zamonlardan biri — Öğrenilen Geçmiş Zaman, ya'ni eshitilgan o'tgan zamonni o'rganamiz. Masalan: Ali kelibdi, yomg'ir yog'ibdi, voy, tuz solishni unutibman-ku, uxlab qolibman kabi o'zbek tilidagi -ibdi qo'shimchasiga to'g'ri keluvchi barcha nozikliklarni noldan ko'rib chiqamiz. Darsimizni boshladik!"
    },
    {
      id: 2,
      part: "2-Qism: Zamon Formulasi",
      badge: "02 / 11 • ZAMAN FORMÜLÜ",
      title: "Zamon Formulasi va 4 Ta Qo'shimcha",
      subtitle: "Fe'l o'zagi + (-miş / -mış / -muş / -müş) + Shaxs qo'shimchasi",
      theme: "rule",
      layout: "harmony-rule",
      rules: [
        { type: "A, I unlilari", suffix: "+ MIŞ", vowels: "A, I ➔ -MIŞ", note: "Yap ➔ Yapmış (qilibdi), Al ➔ Almış (olibdi)", color: "rule-red" },
        { type: "E, İ unlilari", suffix: "+ MİŞ", vowels: "E, İ ➔ -MİŞ", note: "Gel ➔ Gelmiş (kelibdi), Git ➔ Gitmiş (ketibdi)", color: "rule-blue" },
        { type: "O, U unlilari", suffix: "+ MUŞ", vowels: "O, U ➔ -MUŞ", note: "Ol ➔ Olmuş (bo'libdi), Uyu ➔ Uyumuş (uxlabdi)", color: "rule-red" },
        { type: "Ö, Ü unlilari", suffix: "+ MÜŞ", vowels: "Ö, Ü ➔ -MÜŞ", note: "Gör ➔ Görmüş (ko'ribdi), Gül ➔ Gülmüş (kulibdi)", color: "rule-blue" }
      ],
      narration: "Eshitilgan o'tgan zamon to'rt unli uyg'unligiga bo'ysunadi. Agar fe'l o'zagining oxirgi unlisi A yoki I bo'lsa, -mish qo'shiladi: Yapmish — qilibdi, Almish — olibdi. Agar E yoki I bo'lsa, -mish qo'shiladi: Gelmish — kelibdi, Gitmish — ketibdi. Agar O yoki U bo'lsa, -mush qo'shiladi: Olmush — bo'libdi, Uyumush — uxlabdi. Agar O' yoki U bo'lsa, -mush qo'shiladi: Go'rmush — ko'ribdi, Gulmush — kulibdi. O'zbek tilidagi -ibdi bilan ma'no yuz foiz bir xil."
    },
    {
      id: 3,
      part: "3-Qism: Eshitilgan Xabarlar",
      badge: "03 / 11 • BAŞKASINDAN DUYMA",
      title: "1-Ma'no: Birovdan Eshitilgan Xabarlar",
      subtitle: "So'zlovchi voqeani o'z ko'zi bilan ko'rmagan, boshqalar aytgan",
      theme: "cards",
      layout: "word-grid",
      items: [
        { tr: "Ali gelmiş.", suffix: "Eshitildi", plural: "Ali kelibdi", uz: "O'zim ko'rmadim, eshitdim", rule: "Gel + miş" },
        { tr: "Yağmur yağmış.", suffix: "Ko'rildi", plural: "Yomg'ir yog'ibdi", uz: "Yerlar ho'l, yog'ib o'tibdi", rule: "Yağ + mış" },
        { tr: "Sınavı geçmiş.", suffix: "Xabar", plural: "Imtihondan o'tibdi", uz: "Natijani eshitdim", rule: "Geç + miş" },
        { tr: "Çok yorulmuş.", suffix: "Holat", plural: "Juda charchabdi", uz: "Rangidan ko'rinib turibdi", rule: "Yorul + muş" }
      ],
      narration: "Bu zamonning birinchi ma'nosi — eshitilgan xabardir. Masalan: Ali gelmish — Ali kelibdi, ya'ni men ko'rmadim, kimdir aytdi. Yag'mur yag'mish — Derazadan qarasam yerlar ho'l, yomg'ir yog'ibdi degani. Sinavi gechmish — Imtihondan muvaffaqiyatli o'tibdi. Chok yorulmush — Bechora juda charchabdi. Bu jumlalar kundalik g'iybat, yangilik va xabarlarda doimiy ishlatiladi."
    },
    {
      id: 4,
      part: "4-Qism: Kutilmagan Kashfiyot",
      badge: "04 / 11 • SONRADAN FARKINA VARMA",
      title: "2-Ma'no: Kutilmaganda Anglab Yetish",
      subtitle: "Inson o'zi bilmagan holda sodir bo'lgan ishni birdan payqasa",
      theme: "rule",
      layout: "exceptions",
      items: [
        { tr: "Unutmuşum!", uz: "unutibman", wrong: "Unuttum (aniq bildim)", correct: "A, unutib qo'yibman-ku! 💡" },
        { tr: "Uyuya kalmışım!", uz: "uxlab qolibman", wrong: "Uyudum (atayin uxladim)", correct: "Sezmay uxlab qolibman! 😴" },
        { tr: "Tuz koymayı unutmuşum.", uz: "tuz solishni", wrong: "Tatib ko'rgach bildim", correct: "Tuz solish yodimdan ko'tarilibdi!" },
        { tr: "Cüzdanımı evde bırakmışım.", uz: "qoldiribman", wrong: "Cho'ntakni qidirgach", correct: "Hamyonim uyda qolib ketibdi!" }
      ],
      narration: "Bu zamonning ikkinchi eng qiziq ma'nosi — kutilmaganda o'z xatosini payqashdir! Masalan, cho'ntagingizni qarasangiz hamyon yo'q: Cuzdanimi evde birakmishim! deb baqirasiz, ya'ni Hamyonimni uyda unutib qoldiribman-ku! Yoki ertalab soatga qarasangiz kech qolibsiz: Uyuya qalmishim! — Sezmay uxlab qolibman! Taomni tatib ko'rib: Tuz koymayi unutmushum — Tuz solishni unutibman-ku deyiladi. Bu holatlarda -mish zamoni tengsizdir."
    },
    {
      id: 5,
      part: "5-Qism: Shaxslar Bo'yicha Tuslanish",
      badge: "05 / 11 • KİŞİ ÇEKİMİ (GELMEK)",
      title: "Shaxslar Bo'yicha To'liq Tuslanish",
      subtitle: "'Gelmek' fe'lining barcha 6 ta shaxs shakli",
      theme: "rule",
      layout: "conjugation-table",
      rows: [
        { pron: "Ben", base: "gel", suffix: "+ miş + im", result: "Gelmişim", uz: "Men kelibman (sezmay)" },
        { pron: "Sen", base: "gel", suffix: "+ miş + sin", result: "Gelmişsin", uz: "Sen kelibsan" },
        { pron: "O", base: "gel", suffix: "+ miş", result: "Gelmiş", uz: "U kelibdi" },
        { pron: "Biz", base: "gel", suffix: "+ miş + iz", result: "Gelmişiz", uz: "Biz kelibmiz" },
        { pron: "Siz", base: "gel", suffix: "+ miş + siniz", result: "Gelmişsiniz", uz: "Siz kelibsiz" },
        { pron: "Onlar", base: "gel", suffix: "+ miş + ler", result: "Gelmişler", uz: "Ular kelibdilar" }
      ],
      note: "Ko'pincha 3-shaxsda (O va Onlar) hamda 1-shaxsda (Unutmuşum) ishlatiladi!",
      narration: "Shaxslar bo'yicha tuslanishini o'qiymiz: Ben gelmishim — Men kelibman. Sen gelmishsin — Sen kelibsan. O gelmish — U kelibdi. Biz gelmishiz — Biz kelibmiz. Siz gelmishsiniz — Siz kelibsiz. Onlar gelmishler — Ular kelibdilar. Masalan, mehmonga kelsangiz va mezbon kutmagan bo'lsa: Hosh gelmishsiniz deyishi mumkin, ya'ni kutilmaganda xush kelibsiz degan samimiy ohangda."
    },
    {
      id: 6,
      part: "6-Qism: Inkor Shakli (-memiş / -mamış)",
      badge: "06 / 11 • OLUMSUZ ŞEKİL",
      title: "Inkor Shakli: '-memiş / -mamış'",
      subtitle: "Kelmagan emish, bilmagan ekan deb aytish",
      theme: "cards",
      layout: "word-grid",
      items: [
        { tr: "Gelmemiş", suffix: "Gel + me + miş", plural: "Kelmapdi", uz: "U kelmabdi (eshitdim)", rule: "Inkor: -memiş" },
        { tr: "Aramamış", suffix: "Ara + ma + mış", plural: "Qo'ng'iroq qilmabdi", uz: "Telefon qilmabdi", rule: "Inkor: -mamış" },
        { tr: "Duymamışım", suffix: "Duy + ma + mış + ım", plural: "Eshitmapman", uz: "Sezmay qolibman", rule: "Inkor: -mamışım" },
        { tr: "Anlamamışlar", suffix: "Anla + ma + mış + lar", plural: "Tushunmabdilar", uz: "Ular anglamabdilar", rule: "Inkor: -mamışlar" }
      ],
      narration: "Inkor shakli fe'l o'zagiga -me yoki -ma inkor qo'shimchasini qo'shish orqali yasaladi: Gelmemish — Kelmabdi. Aramamish — Qo'ng'iroq qilmabdi. Duymamishim — Qulog'imga kirmabdi, eshitmabman. Anlamamishlar — Ular tushunmabdilar. Ko'rib turganingizdek, xuddi o'zbek tilidagi kabi sodda va tushunarli."
    },
    {
      id: 7,
      part: "7-Qism: Savol Shakli (-miş mi?)",
      badge: "07 / 11 • SORU ŞEKLİ",
      title: "Savol Shakli: '-miş mi?'",
      subtitle: "Kelibdimi? O'tibdimi? deb xabarni aniqlashtirish",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Ali gelmiş mi?", q_uz: "Ali kelibdimi?", a: "Evet, az önce gelmiş.", a_uz: "Ha, hozirgina kelibdi." },
        { q: "Sınav sonuçları açıklanmış mı?", q_uz: "Imtihon javoblari chiqibdimi?", a: "Evet, açıklanmış.", a_uz: "Ha, e'lon qilinibdi." },
        { q: "Mehmet beni aramış mı?", q_uz: "Mehmet meni yo'qlabdimi?", a: "Hayır, aramamış.", a_uz: "Yo'q, qo'ng'iroq qilmabdi." },
        { q: "Film başlamış mı?", q_uz: "Kino boshlanibdimi?", a: "Henüz başlamamış.", a_uz: "Hali boshlanmabdi." }
      ],
      narration: "Savol shakli: Ali gelmish mi? — Ali kelibdimi? Javob: Evet, az o'nje gelmish — Ha, hozirgina kelibdi. Sinav sonuchlari achiklanmish mi? — Imtihon natijalari e'lon qilinibdimi? Javob: Evet, achiklanmish — Ha, chiqibdi. Mehmet beni aramish mi? — Mehmet menga telefon qilibdimi? Javob: Hayir, aramamish — Yo'q, qilmabdi. Bu savollar axborot almashishda juda qo'l keladi."
    },
    {
      id: 8,
      part: "8-Qism: Ertaklar Tili",
      badge: "08 / 11 • MASAL DİLİ",
      title: "Ertaklar Tili: 'Bir Varmış, Bir Yokmuş...'",
      subtitle: "Turk ertaklari va qadimiy qissalarning boshlanishi",
      theme: "cards",
      layout: "sentence-list",
      sentences: [
        { tr: "Bir varmış, bir yokmuş.", uz: "Bor ekan, yo'q ekan (bir zamonlar)." },
        { tr: "Evvel zaman içinde, kalbur saman içinde...", uz: "Qadim zamonda, o'tgan asrlarda..." },
        { tr: "Bir padişah ve onun güzel kızı yaşarmış.", uz: "Bir podshoh va uning go'zal qizi yashagan ekan." },
        { tr: "Günün birinde köye bir yabancı gelmiş.", uz: "Kunlarning birida qishloqqa bir notanish kelibdi." },
        { tr: "Ve sonsuza kadar mutlu yaşamışlar.", uz: "Va umrlarining oxirigacha baxtli yashabdilar." }
      ],
      narration: "Turkiyada ertaklar doimo -mish zamonida boshlanadi va aytiladi: Bir varmish, bir yokmush — Bor ekan, yo'q ekan. Evvel zaman ichinde — Qadim zamon ichida. Bir padishah ve onun guzel kizi yasharmish — Bir podshoh va uning go'zal qizi yashagan ekan. Kunlarning birida notanish kishi kelibdi va nihoyat baxtli yashabdilar. Agar turk ertaklarini o'qisangiz, butunlay shu zamonga guvoh bo'lasiz."
    },
    {
      id: 9,
      part: "9-Qism: Jonli Hayotiy Muloqot",
      badge: "09 / 11 • GÜNLÜK DİYALOG",
      title: "Do'stlar O'rtasidagi Xabar va Yangiliklar",
      subtitle: "Ish joyida va ko'chada yangiliklarni muhokama qilish",
      theme: "cards",
      layout: "qa-dialogue",
      pairs: [
        { q: "Duydun mu? Ahmet evlenmiş!", q_uz: "Eshitdingmi? Ahmet uylanibdi!", a: "Gerçekten mi? Çok sevindim!", a_uz: "Rostdanmi? Juda xursand bo'ldim!" },
        { q: "Müdür toplantıyı iptal etmiş.", q_uz: "Rahbar majlisni bekor qilibdi.", a: "Neden iptal etmiş?", a_uz: "Nega bekor qilibdi?" },
        { q: "Hava bugün çok soğukmuş.", q_uz: "Bugun ob-havo juda sovuq emish.", a: "Evet, montunu giy.", a_uz: "Ha, kurtkangni kiyib ol." }
      ],
      narration: "Endi hayotiy yangiliklar almashishni ko'ramiz: Duydun mu? Ahmet evlenmish! — Eshitdingmi? Ahmet uylanibdi! Javob: Gerchekten mi? Chok sevindim! — Rostdanmi? Juda quvondim! Mudur toplantiyi iptal etmish — Rahbar majlisni bekor qilibdi. Neden iptal etmish? — Nega bekor qilibdi? Hava bugun chok sog'ukmush — Bugun havo juda sovuq emish. Ha, issiq kiyinib ol deb javob beriladi."
    },
    {
      id: 10,
      part: "10-Qism: Amaliy Viktorina",
      badge: "10 / 11 • TEST & PRATİK",
      title: "Amaliy Sinov: O'zingizni Tekshiring!",
      subtitle: "Fe'llarni eshitilgan o'tgan zamonda to'g'ri tuslang",
      theme: "quiz",
      layout: "quiz-grid",
      questions: [
        { word: "Ali gel + (eshitildi)", answer: "Gelmiş", uz: "Kelibdi", reason: "E unlisi ➔ -miş" },
        { word: "Ben unut + (sezmay qoldim)", answer: "Unutmuşum", uz: "Unutibman", reason: "Ben ➔ -muşum" },
        { word: "O yap + (inkor)", answer: "Yapmamış", uz: "Qilmabdi", reason: "Inkor: -mamış" },
        { word: "Film başla + (savol)", answer: "Başlamış mı?", uz: "Boshlanibdimi?", reason: "Savol: -mış mı?" }
      ],
      narration: "Keling, o'rgangan bilimlarimizni mustahkamlash uchun kichik viktorina o'tkazamiz. Birinchi savol: Ali kelibdi qanday bo'ladi? To'g'ri: Gelmish! Ikkinchi savol: Men unutib qo'yibman-ku deb qanday aytamiz? Barakalla: Unutmushum! Uchinchi savol: U qilmabdi inkor shakli qanday? Ajoyib: Yapmamish! Va to'rtinchi savol: Kino boshlanibdimi savoli-chi? Albatta: Bashlamish mi bo'ladi! Barchasiga to'g'ri javob bergan bo'lsangiz, ofarin!"
    },
    {
      id: 11,
      part: "11-Qism: Xulosa va Yakun",
      badge: "11 / 11 • DARS YAKUNI",
      title: "Dars Yakuni va Uyga Vazifa",
      subtitle: "Keyingi dars: 15-Dars: Emir ve İstek Kipi — Buyruq va Istak Mayli (Gel, Yapalım)",
      theme: "outro",
      layout: "homework",
      tasks: [
        { text: "1. Kutilmaganda payqagan biror xatongizni '...muşum' deb izohlarda yozing." },
        { text: "2. 'Ali yangi mashina sotib olibdi' jumlasini turkchaga tarjima qiling." },
        { text: "3. Videoga like bosing va kanalimizga obuna bo'ling!" }
      ],
      narration: "Shu bilan turk tili bo'yicha 14-darsimiz ham o'z nihoyasiga yetdi. Uyga vazifa: Kutilmaganda payqagan biror holatingizni masalan Unutmushum deb yozing hamda Ali yangi mashina sotib olibdi jumlasini turkchaga tarjima qilib izohlarda qoldiring. Barcha javoblarni shaxsan tekshirib chiqamiz. Agar darsimiz ma'qul kelgan bo'lsa like bosing va do'stlaringizga ulashing. Keyingi 15-darsimizda buyruq va taklif mayli, ya'ni Emir ve Istek Kipini o'rganamiz. Xayr, salomat bo'ling, ko'rishguncha!"
    }
  ]
};
