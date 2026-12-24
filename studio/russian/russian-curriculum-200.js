// main/russian/russian-curriculum-200.js
// O'zbek tilidagi auditoriya uchun 200 ta darsdan iborat to'liq Rus tili o'quv dasturi (A1, A2, B1, B2, C1, C2)

const russianCurriculum = [
  // ==========================================
  // BOSQICH 1: A1 (BOSHLANG'ICH) — 1-40 DARSLAR
  // ==========================================
  {
    lessonNumber: 1,
    id: "rus-lesson-01",
    level: "A1 (Boshlang'ich)",
    category: "Fonetika & Alifbo",
    title: "Rus Alifbosi, To'g'ri Talaffuz va Urg'u (Ударение) Qoidalari",
    subtitle: "33 ta harf, 'O' va 'A' reduktsiyasi (молоко = малако), jarangli va jarangsiz undoshlar",
    renderedFile: "rus_lesson_01_alifbo_va_urgu.mp4",
    thumbnailFile: "thumbnail_rus_lesson_01.png",
    youtubeTitle: "Rus Tili 0 dan | 1-Dars: Rus Alifbosi, To'g'ri Talaffuz va Urg'u (Ударение) | Noldan O'rganish",
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — 1-DARS!
Ushbu darsda rus tili alifbosi (33 ta harf), o'qish qoidalari, "O" harfining urg'usiz holatda "A" deb o'qilishi (молоко -> малако) va eng ko'p ishlatiladigan tanishuv so'zlarini noldan o'rganamiz!

📌 DARS REJASI (TIMESTAMPS):
00:00 - Kirish va dars maqsadi
00:45 - Rus alifbosi: 33 ta harf (10 ta unli, 21 ta undosh, 2 ta belgi)
02:15 - Urg'u (Ударение) qoidasi: O harfining A ga aylanishi
03:40 - Jarangli va jarangsiz undoshlar (город -> горат)
05:00 - Yumshoqlik (Ь) va Qattiqlik (Ъ) belgilari
06:15 - Birinchi jonli muloqot: Здравствуйте, Привет, Спасибо
07:30 - Amaliy test va xulosa

#RusTili #RusTiliNoldan #RusTili1Dars #Ударение #РусскийЯзык #RuschaO'rganish`,
    youtubeTags: ["rus tili", "rus tili 0 dan", "rus tili 1-dars", "rus alifbosi", "ruscha talaffuz", "udareniye", "rus tili noldan", "rus tili darslari", "ruscha o'rganish"]
  },
  {
    lessonNumber: 2,
    id: "rus-lesson-02",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Rus Tilida Otlarning Jinsi (Мужской, Женский, Средний род)",
    subtitle: "O'zbek tilida yo'q bo'lgan eng muhim qoida: qaysi so'z qaysi jinsga tegishli va qanday aniqlanadi?",
    renderedFile: "rus_lesson_02_otlarning_jinsi.mp4",
    thumbnailFile: "thumbnail_rus_lesson_02.png",
    youtubeTitle: "Rus Tili 0 dan | 2-Dars: Otlarning Jinsi (Мужской, Женский, Средний род) | Noldan O'rganish",
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — 2-DARS!
Rus tilida har bir ot 3 ta jinsdan biriga tegishli: Мужской род (он), Женский род (она), Средний род (оно). Bularni oxirgi harfiga qarab 1 soniyada aniqlash usulini o'rganamiz!

📌 DARS REJASI:
00:00 - Kirish: Jins (Род) nega kerak?
01:00 - Мужской род: Undosh harflar va -Й (стол, чай)
02:30 - Женский род: -А va -Я bilan tugovchi so'zlar (книга, семья)
04:00 - Средний род: -О va -Е bilan tugovchi so'zlar (окно, море)
05:30 - 'Ь' bilan tugovchi so'zlar siri (словарь vs тетрадь)
06:45 - Istisnolar: Папа, Дедушка, Кофе
08:00 - Muloqot: Кто это? Что это?
09:15 - Amaliy test va uyga vazifa`,
    youtubeTags: ["rus tili", "otlarning jinsi", "mujskoy rod", "jenskiy rod", "sredniy rod", "rus tili 2-dars", "rod", "ruscha grammatika"]
  },
  {
    lessonNumber: 3,
    id: "rus-lesson-03",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Otlarning Ko'plik Shakli (Множественное число: -Ы, -И, -А, -Я)",
    subtitle: "Qachon -Ы, qachon -И qo'yiladi? 7 ta maxsus harf qoidasi va eng mashhur istisnolar",
    renderedFile: "rus_lesson_03_koplik_shakli.mp4",
    thumbnailFile: "thumbnail_rus_lesson_03.png",
    youtubeTitle: "Rus Tili 0 dan | 3-Dars: Otlarning Ko'plik Shakli (Множественное число) | Noldan O'rganish",
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — 3-DARS!
Стол -> Столы, Книга -> Книги, Окно -> Окна. Ko'plik qo'shimchalari va Г, К, Х, Ж, Ч, Ш, Щ harflaridan keyin hech qachon Ы yozilmaslik qoidasi!`,
    youtubeTags: ["rus tili", "koplik shakli", "mnojestvennoye chislo", "rus tili 3-dars", "ruscha darslar"]
  },
  {
    lessonNumber: 4,
    id: "rus-lesson-04",
    level: "A1 (Boshlang'ich)",
    category: "Olmoshlar",
    title: "Ko'rsatish va Egalik Olmoshlari (Этот/Эта/Это/Эти va Мой/Моя/Моё/Мои)",
    subtitle: "Bu mening do'stim, bu sening kitobing: Jinsga qarab olmoshlarning moslashuv qoidalari",
    renderedFile: "rus_lesson_04_korsatish_va_egalik.mp4",
    thumbnailFile: "thumbnail_rus_lesson_04.png",
    youtubeTitle: "Rus Tili 0 dan | 4-Dars: Ko'rsatish va Egalik Olmoshlari (Этот / Мой / Твой) | Noldan O'rganish",
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — 4-DARS!
Mening, sening, bizning, sizning kabi egalik olmoshlari va bu, anavi kabi ko'rsatish olmoshlarini rus tilida erkin qo'llashni o'rganamiz.`,
    youtubeTags: ["rus tili", "egalik olmoshlari", "moy tvoy", "etot eta eto", "rus tili 4-dars"]
  },
  {
    lessonNumber: 5,
    id: "rus-lesson-05",
    level: "A1 (Boshlang'ich)",
    category: "Fe'llar",
    title: "Fe'llarning Hozirgi Zamoni va I Spryajenie (Глаголы: Читать, Знать, Работать)",
    subtitle: "Men o'qiyman, sen bilasan, u ishlaydi: Fe'l tuslanishi va kundalik so'zlashuv gaplari",
    renderedFile: "rus_lesson_05_fellarning_hozirgi_zamoni.mp4",
    thumbnailFile: "thumbnail_rus_lesson_05.png",
    youtubeTitle: "Rus Tili 0 dan | 5-Dars: Fe'llarning Hozirgi Zamoni va I Spryajenie (Читать, Работать) | Noldan O'rganish",
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — 5-DARS!
Rus tilida fe'llarni to'g'ri tuslash: Я читаю, ты читаешь, он читает, мы читаем, вы читаете, они читают. Jonli dialoglar va amaliyot!`,
    youtubeTags: ["rus tili", "rus tili fe'llari", "spryajeniye", "hozirgi zamon", "rus tili 5-dars"]
  },
  {
    lessonNumber: 6,
    id: "rus-lesson-06",
    level: "A1 (Boshlang'ich)",
    category: "Fe'llar",
    title: "II Spryajenie Fe'llari: Говорить, Смотреть, Учить, Любить",
    subtitle: "II guruh fe'llarining qo'shimchalari (-ю, -ишь, -ит, -им, -ите, -ят) va istisnolar",
    renderedFile: "rus_lesson_06_ikkinchi_spryajenie.mp4",
    thumbnailFile: "thumbnail_rus_lesson_06.png"
  },
  {
    lessonNumber: 7,
    id: "rus-lesson-07",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Imenitelniy Padej (Именительный падеж) — Bosh Kelishik va Gap Qurilishi",
    subtitle: "Bosh kelishik savollari (Кто? Что?), ega va kesim o'rtasidagi tire (—) qoidasi",
    renderedFile: "rus_lesson_07_imenitelniy_padej.mp4",
    thumbnailFile: "thumbnail_rus_lesson_07.png"
  },
  {
    lessonNumber: 8,
    id: "rus-lesson-08",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Predlojniy Padej: O'rin-joy Ma'nosi (Где? — в городе, на работе)",
    subtitle: "Qachon 'В', qachon 'НА' predlogi ishlatiladi? So'z oxiriga -Е qo'shilishi va istisnolar (в лесу, на полу)",
    renderedFile: "rus_lesson_08_predlojniy_orin_joy.mp4",
    thumbnailFile: "thumbnail_rus_lesson_08.png"
  },
  {
    lessonNumber: 9,
    id: "rus-lesson-09",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Predlojniy Padej: Fikr va Mavzu (О ком? О чём? — о друге, об учебе)",
    subtitle: "'О' va 'ОБ' predloglarining farqi va kishilik olmoshlarining turlanishi (обо мне, о тебе)",
    renderedFile: "rus_lesson_09_predlojniy_mavzu.mp4",
    thumbnailFile: "thumbnail_rus_lesson_09.png"
  },
  {
    lessonNumber: 10,
    id: "rus-lesson-10",
    level: "A1 (Boshlang'ich)",
    category: "Sifatlar",
    title: "Rus Tilida Sifatlar (Какой? Какая? Какое? Какие?)",
    subtitle: "Qattiq va yumshoq qo'shimchalar (-ый/-ий, -ая/-яя, -ое/-ее, -ые/-ие) va ranglar lug'ati",
    renderedFile: "rus_lesson_10_sifatlar.mp4",
    thumbnailFile: "thumbnail_rus_lesson_10.png"
  },
  {
    lessonNumber: 11,
    id: "rus-lesson-11",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Vinitelniy Padej: Jonsiz Narsalar va Yo'nalish (Что? Куda?)",
    subtitle: "Men kitob o'qiyman, bozorga ketyapman: -А -> -У, -Я -> -Ю o'zgarishlari",
    renderedFile: "rus_lesson_11_vinitelniy_jonsiz.mp4",
    thumbnailFile: "thumbnail_rus_lesson_11.png"
  },
  {
    lessonNumber: 12,
    id: "rus-lesson-12",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Vinitelniy Padej: Jonli Shaxslar va Hayvonlar (Кого?)",
    subtitle: "Jonli mujskoy rod so'zlarining Vinitelniyda -А / -Я qo'shimchasini olishi (Я вижу брата)",
    renderedFile: "rus_lesson_12_vinitelniy_jonli.mp4",
    thumbnailFile: "thumbnail_rus_lesson_12.png"
  },
  {
    lessonNumber: 13,
    id: "rus-lesson-13",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Roditelniy Padej: Borlik va Yo'qlik (У меня есть vs У меня нет)",
    subtitle: "Menda bor va menda yo'q konstruktsiyalari: 'Нет' so'zidan keyin otlarning o'zgarishi",
    renderedFile: "rus_lesson_13_roditelniy_yoqlik.mp4",
    thumbnailFile: "thumbnail_rus_lesson_13.png"
  },
  {
    lessonNumber: 14,
    id: "rus-lesson-14",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Roditelniy Padej: Tegishlilik va Chiqish (Книга брата, Из города)",
    subtitle: "Kimning kitobi? Qayerdan kelyapsiz? (Из, С, От predloglari bilan qo'llanishi)",
    renderedFile: "rus_lesson_14_roditelniy_tegishlilik.mp4",
    thumbnailFile: "thumbnail_rus_lesson_14.png"
  },
  {
    lessonNumber: 15,
    id: "rus-lesson-15",
    level: "A1 (Boshlang'ich)",
    category: "Sonlar & Padejlar",
    title: "Sonlar va Otlarning Birikishi (1 стол, 2 стола, 5 столов)",
    subtitle: "1 + Bosh kelishik, 2-3-4 + Roditelniy birlik, 5-20 + Roditelniy ko'plik qoidasi",
    renderedFile: "rus_lesson_15_sonlar_va_otlar.mp4",
    thumbnailFile: "thumbnail_rus_lesson_15.png"
  },
  {
    lessonNumber: 16,
    id: "rus-lesson-16",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Datelniy Padej: Qaratilgan Shaxs (Кому? Чему? — Позвонить маме)",
    subtitle: "Onalarga -Е, erkaklarga -У/-Ю: Qo'ng'iroq qilish, aytish, sovg'a qilish fe'llari",
    renderedFile: "rus_lesson_16_datelniy_shaxs.mp4",
    thumbnailFile: "thumbnail_rus_lesson_16.png"
  },
  {
    lessonNumber: 17,
    id: "rus-lesson-17",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Datelniy Padej: Yosh va Holat (Мне 25 лет, Мне холодно, Мне нужно)",
    subtitle: "Mening yoshim, menga kerak, menga yoqadi (Нравится / Нравятся) qoidalari",
    renderedFile: "rus_lesson_17_datelniy_yosh_va_holat.mp4",
    thumbnailFile: "thumbnail_rus_lesson_17.png"
  },
  {
    lessonNumber: 18,
    id: "rus-lesson-18",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Tvoritelniy Padej: Birgalik (С кем? С чем? — С другом, С сахаром)",
    subtitle: "'C' predlogi bilan birga harakat: -ом/-ем, -ой/-ей qo'shimchalari",
    renderedFile: "rus_lesson_18_tvoritelniy_birgalik.mp4",
    thumbnailFile: "thumbnail_rus_lesson_18.png"
  },
  {
    lessonNumber: 19,
    id: "rus-lesson-19",
    level: "A1 (Boshlang'ich)",
    category: "Padejlar",
    title: "Tvoritelniy Padej: Kasb va Qurol (Кем быть/работать? Чем писать?)",
    subtitle: "Shifokor bo'lib ishlamoq, qalam bilan yozmoq: Predlogsiz qo'llanilish holatlari",
    renderedFile: "rus_lesson_19_tvoritelniy_kasb.mp4",
    thumbnailFile: "thumbnail_rus_lesson_19.png"
  },
  {
    lessonNumber: 20,
    id: "rus-lesson-20",
    level: "A1 (Boshlang'ich)",
    category: "Katta Takrorlash",
    title: "Rus Tilidagi 6 ta Padejning Qiyosiy Jadvali va Katta Xulosa",
    subtitle: "Barcha 6 kelishikni bitta darsda solishtirish, farqlar va A1 test sinovi",
    renderedFile: "rus_lesson_20_olti_padej_xulosasi.mp4",
    thumbnailFile: "thumbnail_rus_lesson_20.png"
  },
  {
    lessonNumber: 21,
    id: "rus-lesson-21",
    level: "A1 (Boshlang'ich)",
    category: "Leksika & So'zlashuv",
    title: "Raqamlar (1-1000), Narx-Navo va Hisob-Kitob",
    subtitle: "O'nliklar, yuzliklar, mingliklar, valyutalar va do'konda savdolashish",
    renderedFile: "rus_lesson_21_raqamlar_va_narxlar.mp4",
    thumbnailFile: "thumbnail_rus_lesson_21.png"
  },
  {
    lessonNumber: 22,
    id: "rus-lesson-22",
    level: "A1 (Boshlang'ich)",
    category: "Leksika & So'zlashuv",
    title: "Vaqtni To'g'ri Aytish (Который час? Во сколько?)",
    subtitle: "Soat necha bo'ldi? Soat 3 da, 15 minut kam, yarimta va vaqt belgilash",
    renderedFile: "rus_lesson_22_vaqtni_aytish.mp4",
    thumbnailFile: "thumbnail_rus_lesson_22.png"
  },
  {
    lessonNumber: 23,
    id: "rus-lesson-23",
    level: "A1 (Boshlang'ich)",
    category: "Leksika & So'zlashuv",
    title: "Hafta Kunlari, Oylar va Fasllar",
    subtitle: "Dushanbadan yakshangbagacha, yanvardan dekabrgacha, fasllar va sanalar",
    renderedFile: "rus_lesson_23_hafta_kunlari_va_oylar.mp4",
    thumbnailFile: "thumbnail_rus_lesson_23.png"
  },
  {
    lessonNumber: 24,
    id: "rus-lesson-24",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Mening Oilam va Qarindoshlarim Haqida Suhbat",
    subtitle: "Ota-ona, aka-uka, opa-singil, qarindoshlar, ularning yoshi va kasbi haqida aytish",
    renderedFile: "rus_lesson_24_mening_oilam.mp4",
    thumbnailFile: "thumbnail_rus_lesson_24.png"
  },
  {
    lessonNumber: 25,
    id: "rus-lesson-25",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Mening Uyim va Xonam: Mebellar va Joylashuv",
    subtitle: "O'ngda, chapda, ro'parasida, markazda, mebellar va qulayliklar tasviri",
    renderedFile: "rus_lesson_25_mening_uyim.mp4",
    thumbnailFile: "thumbnail_rus_lesson_25.png"
  },
  {
    lessonNumber: 26,
    id: "rus-lesson-26",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Katta Supermarket va Bozor: Oziq-Ovqat va Kiyim Xaridi",
    subtitle: "Kilo, gramm, litr, qadoq, kiyim o'lchamlari va kassa bilan muloqot",
    renderedFile: "rus_lesson_26_supermarket_va_bozor.mp4",
    thumbnailFile: "thumbnail_rus_lesson_26.png"
  },
  {
    lessonNumber: 27,
    id: "rus-lesson-27",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Restoran va Kafeda: Taomnoma, Buyurtma va Hisob-Kitob",
    subtitle: "Stol band qilish, ofitsiantni chaqirish, milliy va rus taomlari, choypuli",
    renderedFile: "rus_lesson_27_restoran_va_kafe.mp4",
    thumbnailFile: "thumbnail_rus_lesson_27.png"
  },
  {
    lessonNumber: 28,
    id: "rus-lesson-28",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Shaharda Sayohat: Transport, Metro va Yo'l So'rash",
    subtitle: "Metro bekati, avtobus chiptasi, taksi chaqirish, qayerga burilish kerakligi",
    renderedFile: "rus_lesson_28_shahar_va_transport.mp4",
    thumbnailFile: "thumbnail_rus_lesson_28.png"
  },
  {
    lessonNumber: 29,
    id: "rus-lesson-29",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Mening Bir Kunim: Kundalik Tartib va Rejalar",
    subtitle: "Uyg'onish, nonushta, ishga/o'qishga borish, kechki dam olish ssenariysi",
    renderedFile: "rus_lesson_29_mening_bir_kunim.mp4",
    thumbnailFile: "thumbnail_rus_lesson_29.png"
  },
  {
    lessonNumber: 30,
    id: "rus-lesson-30",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Ob-Havo, Harorat va Tabiat Hodisalari",
    subtitle: "Bugun havo qanday? Yomg'ir yog'yapti, qor yog'yapti, shamol, quyoshli kun",
    renderedFile: "rus_lesson_30_ob_havo.mp4",
    thumbnailFile: "thumbnail_rus_lesson_30.png"
  },
  {
    lessonNumber: 31,
    id: "rus-lesson-31",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Salomatlik va Dorixona: Shamollash, Dori-Darmon va Retsept",
    subtitle: "Qayeringiz og'riyapti? Harorat, tabletka, ichish tartibi va tez yordam",
    renderedFile: "rus_lesson_31_salomatlik_va_dorixona.mp4",
    thumbnailFile: "thumbnail_rus_lesson_31.png"
  },
  {
    lessonNumber: 32,
    id: "rus-lesson-32",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Fe'llarning O'tgan Zamoni (Прошедшее время: -л, -ла, -ло, -ли)",
    subtitle: "Men qildim, u aytdi, biz keldik: Erkak, ayol, o'rta jins va ko'plikda o'zgarishi",
    renderedFile: "rus_lesson_32_otgan_zamon.mp4",
    thumbnailFile: "thumbnail_rus_lesson_32.png"
  },
  {
    lessonNumber: 33,
    id: "rus-lesson-33",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Fe'llarning Kelasi Zamoni (Будущее сложное время: Буду читать)",
    subtitle: "'Быть' yordamchi fe'li orqali kelasi zamonni hosil qilish va rejalarni aytish",
    renderedFile: "rus_lesson_33_kelasi_zamon.mp4",
    thumbnailFile: "thumbnail_rus_lesson_33.png"
  },
  {
    lessonNumber: 34,
    id: "rus-lesson-34",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Modal Konstruktsiyalar: Мочь, Хотеть, Должен, Можно, Нельзя",
    subtitle: "Qila olmoq, xohlamoq, shart, mumkin, mumkin emas — so'zlashuvda eng ko'p ishlatiluvchi iboralar",
    renderedFile: "rus_lesson_34_modal_fellari.mp4",
    thumbnailFile: "thumbnail_rus_lesson_34.png"
  },
  {
    lessonNumber: 35,
    id: "rus-lesson-35",
    level: "A1 (Boshlang'ich)",
    category: "Grammatika",
    title: "Qaytma Fe'llar: -СЯ va -СЬ Qo'shimchalari (Учиться, Одеваться)",
    subtitle: "O'zlik va birgalik harakatlari: Qachon -ся, qachon -сь yoziladi va talaffuzi [ца]",
    renderedFile: "rus_lesson_35_qaytma_fellar.mp4",
    thumbnailFile: "thumbnail_rus_lesson_35.png"
  },
  {
    lessonNumber: 36,
    id: "rus-lesson-36",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Xobbilar, Qiziqishlar va Sport (Играть в футбол, Играть на гитаре)",
    subtitle: "'В' bilan sport o'yinlari, 'НА' bilan musiqa asboblari: Qiziqishlar haqida so'zlashish",
    renderedFile: "rus_lesson_36_xobbilar_va_sport.mp4",
    thumbnailFile: "thumbnail_rus_lesson_36.png"
  },
  {
    lessonNumber: 37,
    id: "rus-lesson-37",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Mehmon Kutish va Mehmondorchilik Odobi",
    subtitle: "Xush kelibsiz, marhamat o'tiring, choy ichasizmi, mehmonga sovg'a taqdim etish",
    renderedFile: "rus_lesson_37_mehmondorchilik.mp4",
    thumbnailFile: "thumbnail_rus_lesson_37.png"
  },
  {
    lessonNumber: 38,
    id: "rus-lesson-38",
    level: "A1 (Boshlang'ich)",
    category: "Leksika",
    title: "Inson Xarakteri va Tashqi Ko'rinishini Tasvirlash",
    subtitle: "Bo'yi, ko'zlari, sochi, xarakter xususiyatlari: mehribon, jiddiy, sho'x, aqlli",
    renderedFile: "rus_lesson_38_inson_tasviri.mp4",
    thumbnailFile: "thumbnail_rus_lesson_38.png"
  },
  {
    lessonNumber: 39,
    id: "rus-lesson-39",
    level: "A1 (Boshlang'ich)",
    category: "So'zlashuv",
    title: "Telefon Orqali Muloqot va Qisqa Xabarlar (SMS, Telegram)",
    subtitle: "Salom, kim bu? Bog'lanish mumkinmi? Xabar qoldirish va rasmiy qo'ng'iroq odobi",
    renderedFile: "rus_lesson_39_telefon_muloqoti.mp4",
    thumbnailFile: "thumbnail_rus_lesson_39.png"
  },
  {
    lessonNumber: 40,
    id: "rus-lesson-40",
    level: "A1 (Boshlang'ich)",
    category: "Final & Imtihon",
    title: "A1 Bosqichining Katta Yakuniy Imtihoni va TRKI-A1 Sinov Testi",
    subtitle: "1-dan 39-gacha barcha mavzular bo'yicha 50 ta amaliy test va xalqaro baholash mezonlari",
    renderedFile: "rus_lesson_40_a1_yakuniy_imtihon.mp4",
    thumbnailFile: "thumbnail_rus_lesson_40.png"
  }
];

// 41-200 Darslar generatori (A2, B1, B2, C1, C2)
const remainingLessons = [
  // A2 BOSQICHI (41-80)
  { num: 41, lvl: "A2 (Davom ettiruvchi)", cat: "Fe'l Vidlari", title: "Fe'llar Aspekti: Sovershenniy vs Nesovershenniy Vid (СВ vs НСВ Asosiy Farqi)" },
  { num: 42, lvl: "A2 (Davom ettiruvchi)", cat: "Fe'l Vidlari", title: "Fe'l Vidlarining Yasalish Yo'llari: Prefiks va Suffikslar (Делать / Сделать)" },
  { num: 43, lvl: "A2 (Davom ettiruvchi)", cat: "Fe'l Vidlari", title: "O'tgan Zamonda Fe'l Vidlari: Jarayon (НСВ) vs Aniq Natija (СВ)" },
  { num: 44, lvl: "A2 (Davom ettiruvchi)", cat: "Fe'l Vidlari", title: "Kelasi Zamonda Fe'l Vidlari: Oddiy (СВ) vs Murakkab (НСВ)" },
  { num: 45, lvl: "A2 (Davom ettiruvchi)", cat: "Buyruq Mayli", title: "Buyruq Mayli va Vidlar: Читай / Прочитай, Открывай / Открой" },
  { num: 46, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'llari: Идти va Ходить Farqi (Bir Tomonga vs Doimiy/Qaytma)" },
  { num: 47, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'llari: Ехать va Ездить Farqi (Transportda Harakatlanish)" },
  { num: 48, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Boshqa Harakat Fe'llari: Бежать/Бегать, Лететь/Летать, Плыть/Плавать" },
  { num: 49, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefiksi: ПО- (Harakatning Boshlanishi va Qisqa Sayohat)" },
  { num: 50, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefikslari: ПРИ- (Yetib Kelish) va У- (Butunlay Ketish)" },
  { num: 51, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefikslari: В- (Ichkariga Kirish) va ВЫ- (Tashqariga Chiqish)" },
  { num: 52, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefikslari: ПОД- (Yaqinlashish) va ОТ- (Chetlanish/Uzoqlashish)" },
  { num: 53, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefikslari: ДО- (Yetib Borish), ПЕРЕ- (Kesib O'tish), ПРО- (Yonidan O'tish)" },
  { num: 54, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "Harakat Fe'li Prefikslari: ЗА- (Yo'l-Yo'lakay Kirish) va ОБ- (Aylanib O'tish)" },
  { num: 55, lvl: "A2 (Davom ettiruvchi)", cat: "Harakat Fe'llari", title: "O'timli Harakat Fe'llari: Нести/Носить, Вести/Водить, Везти/Возить" },
  { num: 56, lvl: "A2 (Davom ettiruvchi)", cat: "Sifatlar", title: "Sifatlarning Barcha 6 Padejda Turlanishi (Birlik va Ko'plik)" },
  { num: 57, lvl: "A2 (Davom ettiruvchi)", cat: "Sifatlar", title: "Sifatlarning Qiyosiy Darajasi (Красивее, Быстрее, Лучше, Хуже)" },
  { num: 58, lvl: "A2 (Davom ettiruvchi)", cat: "Sifatlar", title: "Sifatlarning Orttirma Darajasi (Самый красивый, Наилучший)" },
  { num: 59, lvl: "A2 (Davom ettiruvchi)", cat: "Sifatlar", title: "Qisqa Sifatlar (Краткие прилагательные: Рад, Должен, Готов, Здоров)" },
  { num: 60, lvl: "A2 (Davom ettiruvchi)", cat: "Olmoshlar", title: "Egalik Olmoshlarining Barcha Padejlarda Turlanishi (Моего, Моему, О Моем)" },
  { num: 61, lvl: "A2 (Davom ettiruvchi)", cat: "Olmoshlar", title: "O'zlik Olmoshi: СВОЙ va uning Rus Tilidagi O'ziga Xos Qoidalari" },
  { num: 62, lvl: "A2 (Davom ettiruvchi)", cat: "Olmoshlar", title: "Belgilash Olmoshlari: Сам, Самый, Каждый, Любой, Всякий" },
  { num: 63, lvl: "A2 (Davom ettiruvchi)", cat: "Olmoshlar", title: "Inkor Olmoshlari: Никто, Ничто, Никакой, Ничей (Padejlarda)" },
  { num: 64, lvl: "A2 (Davom ettiruvchi)", cat: "Olmoshlar", title: "Noaniq Olmoshlar: Кто-то vs Кто-нибудь, Что-то vs Что-нибудь" },
  { num: 65, lvl: "A2 (Davom ettiruvchi)", cat: "Murakkab Gap", title: "Ergash Gaplar: ЧТО va ЧТОБЫ Bog'lovchilarining Aniq Farqi" },
  { num: 66, lvl: "A2 (Davom ettiruvchi)", cat: "Murakkab Gap", title: "Sabab-Oqibat Gaplari: Потому что, Так как, Из-за того что, Поэтому" },
  { num: 67, lvl: "A2 (Davom ettiruvchi)", cat: "Murakkab Gap", title: "Shart Ergash Gaplar: Если va Agar Bo'lganda Edi (Если бы... то бы...)" },
  { num: 68, lvl: "A2 (Davom ettiruvchi)", cat: "Murakkab Gap", title: "Zidlik Ergash Gaplari: Хотя, Несмотря на то что, Однако" },
  { num: 69, lvl: "A2 (Davom ettiruvchi)", cat: "Murakkab Gap", title: "Nisbiy Olmosh: КОТОРЫЙ so'zining Barcha Padejlarda Qo'llanishi" },
  { num: 70, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Mehmonxona Xizmatlari: Band Qilish, Ro'yxatdan O'tish va Shikoyatlar" },
  { num: 71, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Aeroport va Vokzal: Registratsiya, Bojxona va Parvoz" },
  { num: 72, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Bank Xizmatlari: Karta Ochish, Pul O'tkazmalari va Mobil Ilovalar" },
  { num: 73, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Ish Qidirish va Suhbat (Собеседование): O'zingizni Ko'rsatish" },
  { num: 74, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Rossiyada Hujjatlar: Patent, Ro'yxatdan O'tish, INN va Sug'urta" },
  { num: 75, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Avtomobil va Haydovchilik: YPX, Yo'l Qoidalari va Jarimalar" },
  { num: 76, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Zamonaviy Texnologiyalar, Gadjetlar va Internet Terminlari" },
  { num: 77, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Ta'lim Hayoti: Talabalik, Ma'ruzalar, Kurs Ishlari va Imtihonlar" },
  { num: 78, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Tibbiy Muassasalar: Mutaxassis Shifokorlar va Tahlillar Topshirish" },
  { num: 79, lvl: "A2 (Davom ettiruvchi)", cat: "So'zlashuv", title: "Madaniy Hayot: Muzeylar, Teatr, Balet va San'at Galereyalari" },
  { num: 80, lvl: "A2 (Davom ettiruvchi)", cat: "Final & Imtihon", title: "A2 Bosqichi Katta Yakuniy Nazorati va TRKI-A2 Sinov Testi" },

  // B1 BOSQICHI (81-120) — TRKI-1
  { num: 81, lvl: "B1 (O'rta Daraja)", cat: "TRKI-1", title: "B1 Bosqichiga Kirish va Xalqaro TRKI-1 Standartlari" },
  { num: 82, lvl: "B1 (O'rta Daraja)", cat: "Padejlar", title: "Padejlarning Murakkab Ma'nolari: Vaqt, Sabab va O'lchov Konstruksiyalari" },
  { num: 83, lvl: "B1 (O'rta Daraja)", cat: "Predloglar", title: "Predloglar Juftliklari: В/НА — ИЗ/С, К — ОТ, ПО, ПРИ" },
  { num: 84, lvl: "B1 (O'rta Daraja)", cat: "Predloglar", title: "Murakkab Predloglar: Из-за, Из-под, Благодаря, В связи с, Вопреки" },
  { num: 85, lvl: "B1 (O'rta Daraja)", cat: "Boshqaruv", title: "Fe'llar Boshqaruvi (Глагольное управление): Eng Muhim 100 Fe'l" },
  { num: 86, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Sifatdosh (Причастие) Haqida Umumiy Tushuncha va Turlari" },
  { num: 87, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Haqiqiy Sifatdosh Hozirgi Zamoni (-ущ-, -ющ-, -ащ-, -ящ-)" },
  { num: 88, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Haqiqiy Sifatdosh O'tgan Zamoni (-вш-, -ш-)" },
  { num: 89, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Majhul Sifatdosh Hozirgi Zamoni (-ем-, -им-)" },
  { num: 90, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Majhul Sifatdosh O'tgan Zamoni (-нн-, -енн-, -т-)" },
  { num: 91, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Qisqa Majhul Sifatdoshlar (Построена, Решено, Написан)" },
  { num: 92, lvl: "B1 (O'rta Daraja)", cat: "Sifatdosh", title: "Sifatdosh Oborotlari (Причастный оборот) va Tinish Belgilari" },
  { num: 93, lvl: "B1 (O'rta Daraja)", cat: "Ravishdosh", title: "Ravishdosh (Деепричастие) Haqida Umumiy Tushuncha" },
  { num: 94, lvl: "B1 (O'rta Daraja)", cat: "Ravishdosh", title: "Nesovershenniy Vid Ravishdoshi (-а, -я: Читая, Слушая)" },
  { num: 95, lvl: "B1 (O'rta Daraja)", cat: "Ravishdosh", title: "Sovershenniy Vid Ravishdoshi (-в, -вши, -ши: Прочитав, Сказав)" },
  { num: 96, lvl: "B1 (O'rta Daraja)", cat: "Ravishdosh", title: "Ravishdosh Oborotlari (Деепричастный оборот) va Gapda Qo'llanishi" },
  { num: 97, lvl: "B1 (O'rta Daraja)", cat: "Majhul Nisbat", title: "Majhul Nisbat (Пассивные конструкции) va Ularning Yasalishi" },
  { num: 98, lvl: "B1 (O'rta Daraja)", cat: "Sintaksis", title: "Bevosita Nutqni O'zlashtirma Gapga Aylantirish (Косвенная речь)" },
  { num: 99, lvl: "B1 (O'rta Daraja)", cat: "Modallik", title: "Modal Konstruktsiyalar: Приходится / Пришлось / Придется" },
  { num: 100, lvl: "B1 (O'rta Daraja)", cat: "Zarrachalar", title: "Nutq Boyituvchi Zarrachalar: Ведь, Же, То, Ли, Неужели, Разве" },
  { num: 101, lvl: "B1 (O'rta Daraja)", cat: "Sonlar", title: "Murakkab Sanoq va Tartib Sonlarining Padejlarda Turlanishi" },
  { num: 102, lvl: "B1 (O'rta Daraja)", cat: "Sonlar", title: "Kasr Sonlar, Jamlovchi Sonlar (Двое, Трое) va Оба/Обе" },
  { num: 103, lvl: "B1 (O'rta Daraja)", cat: "Matn Ishlash", title: "Katta Matnlarni Qisqartirish, Tezislar va Konspekt Yozish" },
  { num: 104, lvl: "B1 (O'rta Daraja)", cat: "Hujjatlar", title: "Rasmiy Hujjatlar: Ariza (Заявление) va Tushuntirish Xati" },
  { num: 105, lvl: "B1 (O'rta Daraja)", cat: "Hujjatlar", title: "Ishonchnoma (Доверенность) va Tilxat (Расписка) Yozish Odobi" },
  { num: 106, lvl: "B1 (O'rta Daraja)", cat: "Madaniyat", title: "Rus Klassik Kinolari va Mashhur Iqtiboslar Tahlili" },
  { num: 107, lvl: "B1 (O'rta Daraja)", cat: "Folklor", title: "Rus Maqollari, Matallari va Ularning O'zbekcha Muqobillari" },
  { num: 108, lvl: "B1 (O'rta Daraja)", cat: "Etiket", title: "Rus Milliy An'analari, Bayramlar va So'zlashuv Etiketi" },
  { num: 109, lvl: "B1 (O'rta Daraja)", cat: "Global Mavzular", title: "Ekologiya, Iqlim O'zgarishi va Sayyora Muhofazasi" },
  { num: 110, lvl: "B1 (O'rta Daraja)", cat: "Iqtisod", title: "Iqtisodiyot Asoslari, Narx-Navo va Moliyaviy Savodxonlik" },
  { num: 111, lvl: "B1 (O'rta Daraja)", cat: "Huquq", title: "Mehnat Huquqi: Shartnoma Bandlari, Ta'til va Ishchi Huquqlari" },
  { num: 112, lvl: "B1 (O'rta Daraja)", cat: "Hamkorlik", title: "O'zbekiston-Rossiya Hamkorligi va Savdo Munozaralari" },
  { num: 113, lvl: "B1 (O'rta Daraja)", cat: "Xavfsizlik", title: "Internet Madaniyati, Kiberxavfsizlik va Ma'lumot Himoyasi" },
  { num: 114, lvl: "B1 (O'rta Daraja)", cat: "Leksikologiya", title: "Rus Tilidagi Omonimlar, Sinonimlar va Antonimlar Boyligi" },
  { num: 115, lvl: "B1 (O'rta Daraja)", cat: "Paronimlar", title: "Eng Ko'p Adashtiriladigan Paronimlar (Одеть vs Надеть)" },
  { num: 116, lvl: "B1 (O'rta Daraja)", cat: "Frazeologiya", title: "Kundalik Hayotdagi Eng Mashhur 50 ta Rus Frazeologizmi" },
  { num: 117, lvl: "B1 (O'rta Daraja)", cat: "Ilmiy Uslub", title: "Ilmiy Matn Tahlili: Muammo Qo'yilishi, Dalil va Xulosa" },
  { num: 118, lvl: "B1 (O'rta Daraja)", cat: "Notiqlik", title: "Taqdimot Qilish, Nutq So'zlash va Tinglovchi E'tiborini Tortish" },
  { num: 119, lvl: "B1 (O'rta Daraja)", cat: "TRKI Sinovi", title: "TRKI-1 (B1) Namunaviy Test Sinovlari: Grammatika, O'qish, Tinglash" },
  { num: 120, lvl: "B1 (O'rta Daraja)", cat: "Final & Imtihon", title: "B1 Bosqichi Katta Yakuniy Imtihoni va TRKI-1 Sertifikati" },

  // B2 BOSQICHI (121-160) — BIZNES VA KASBIY MULOQOT
  { num: 121, lvl: "B2 (Ilg'or So'zlashuv)", cat: "TRKI-2", title: "B2 Bosqichiga Kirish va Kasbiy Muloqot Talablari" },
  { num: 122, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Sintaksis", title: "Sintaktik Sinonimiya: Bitta Fikrni 5 Xil Usulda Ifodalash" },
  { num: 123, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Predloglar", title: "Ko'p Ma'noli Predloglarning Nozik Farqlari (По, При, За, До)" },
  { num: 124, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Stilistika", title: "Uslubiyat (Стилистика): Rasmiy, Ilmiy, Publitsistik va Badiiy" },
  { num: 125, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Biznes", title: "Biznes Xatlarini Yozish: Tijorat Taklifi va Hamkorlik Maktubi" },
  { num: 126, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Shartnoma", title: "Shartnomalar Tili: Taraflarning Majburiyatlari va Jarimalar" },
  { num: 127, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Muzokara", title: "Biznes Muzokaralari: Shartlarni O'zgartirish va Narx Kelishish" },
  { num: 128, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Korporativ", title: "Korporativ Madaniyat: Majlis Olib Borish va Protokollashtirish" },
  { num: 129, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Marketing", title: "Marketing, Reklama va Brending Sohasidagi Zamonaviy Rus Tili" },
  { num: 130, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Logistika", title: "Xalqaro Logistika, Yuk Tashish va Ta'minot Zanjiri Tili" },
  { num: 131, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Bojxona", title: "Bojxona Rasmiylashtiruvi va Import-Eksport Hujjatlari" },
  { num: 132, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Moliya", title: "Bank Ishi: Kreditlar, Lizing, Garov va Investitsiya Tili" },
  { num: 133, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Hisob-Kitob", title: "Buxgalteriya, Audit va Soliq Kodeksi Asosiy Tushunchalari" },
  { num: 134, lvl: "B2 (Ilg'or So'zlashuv)", cat: "IT Sohasi", title: "Axborot Texnologiyalari va Dasturchilarning Ishchi Tili" },
  { num: 135, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Muhandislik", title: "Muhandislik, Sanoat Ishlab Chiqarishi va Qurilish Terminlari" },
  { num: 136, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Tibbiyot", title: "Kasbiy Rus Tili: Shifokorlar, Farmatsevtika va Klinika Tili" },
  { num: 137, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Pedagogika", title: "Ta'lim Tizimi: O'qitish Metodikasi va Dars Tahlili" },
  { num: 138, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Yurisprudensiya", title: "Yuridik Rus Tili: Qonunchilik, Da'vo va Sud Jarayoni" },
  { num: 139, lvl: "B2 (Ilg'or So'zlashuv)", cat: "OAV & Media", title: "Jurnalistika va Yangiliklar Tili: Siyosiy Sharhlar" },
  { num: 140, lvl: "B2 (Ilg'or So'zlashuv)", cat: "SMM", title: "Ijtimoiy Tarmoqlar, Kontent Yaratish va Blogerlik Rus Tili" },
  { num: 141, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Psixologiya", title: "Inson Psixologiyasi: Konfliktologiya va Murosaga Kelish" },
  { num: 142, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Emotsiya", title: "Manipulyatsiyalarni Sezish va Diplomatik Rad Javobini Berish" },
  { num: 143, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Subtekst", title: "Rus Yumori, Sarkazm, Kinoya va Nozik Qochirimlarni Tushunish" },
  { num: 144, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Klassik San'at", title: "Rus Klassik Musiqasi: Chaykovskiy, Raxmaninov va Opera" },
  { num: 145, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Tasviriy San'at", title: "Tretyakov Galereyasi, Ermitaj va Rus Rassomchilik Maktabi" },
  { num: 146, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Geografiya", title: "Rossiya Geografiyasi: Moskva, Piter, Sibir va Baykal Sirlari" },
  { num: 147, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Turizm", title: "Xalqaro Turizm Tili va Professional Gidlik Mahorati" },
  { num: 148, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Kino Tahlili", title: "Zamonaviy Rus Kinolari va Rejissyorlik Tilini Tahlil Qilish" },
  { num: 149, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Tagma'no", title: "Matn Osti Ma'nosi (Подтекст) va Mantiqiy Urg'ularni O'qish" },
  { num: 150, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Argumentatsiya", title: "Argumentatsiya Mahorati: Isbotlash, Faktlar va Dalillash" },
  { num: 151, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Debatlar", title: "Rasmiy Bahs-Munozaralar (Дебаты) va Muloqot Etiketi" },
  { num: 152, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Esse Yozish", title: "Muammoli Masalalar Bo'yicha Chuqur Esse Yozish Texnikasi" },
  { num: 153, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Taqriz", title: "Kitob, Spektakl yoki Filmga Professional Taqriz (Рецензия)" },
  { num: 154, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Annotatsiya", title: "Ilmiy Ishlar va Loyihalarga Qisqa Annotatsiya Tayyorlash" },
  { num: 155, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Pitching", title: "Startap Pitching va Qisqa Taqdimot Qilish San'ati" },
  { num: 156, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Intervyu", title: "Professional Intervyu Berish va Savollarga Javob Berish" },
  { num: 157, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Krizis Muloqoti", title: "Noqulay Savollarga Chiroyli Javob Berish San'ati" },
  { num: 158, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Leksika Testi", title: "B2 Darajadagi 2500 ta Faol So'z Boyligi Bo'yicha Katta Test" },
  { num: 159, lvl: "B2 (Ilg'or So'zlashuv)", cat: "TRKI Sinovi", title: "TRKI-2 (B2) Davlat Imtihoni Bo'yicha To'liq Namunaviy Test" },
  { num: 160, lvl: "B2 (Ilg'or So'zlashuv)", cat: "Final & Imtihon", title: "B2 Bosqichi Katta Yakuniy Imtihoni va Kasbiy Til Sertifikati" },

  // C1-C2 BOSQICHI (161-200) — PROFESSIONAL, ADABIY VA MUKAMMAL RUS TILI
  { num: 161, lvl: "C1-C2 (Professional)", cat: "Kirish", title: "C1-C2 Bosqichiga Kirish: Ona Tili Darajasida Erkin Fikrlash" },
  { num: 162, lvl: "C1-C2 (Professional)", cat: "Etimologiya", title: "Rus Tilining Tarixiy Qatlamlari: Arxaizmlar va Istorizmlar" },
  { num: 163, lvl: "C1-C2 (Professional)", cat: "Neologizmlar", title: "Zamonaviy Neologizmlar va Rus Tilining Yangi O'zlashma So'zlari" },
  { num: 164, lvl: "C1-C2 (Professional)", cat: "Yozuv Tarixi", title: "Slavyan Yozuvi Tarixi: Glagolitsa, Kirillitsa va Islohotlar" },
  { num: 165, lvl: "C1-C2 (Professional)", cat: "Qadimgi Rus", title: "Qadimgi Rus Tili (Древнерусский язык) va Zamonaviy Aks-Sado" },
  { num: 166, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "A.S. Pushkin: Rus Adabiy Tili Asoschisi va She'riyat Qudrati" },
  { num: 167, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "M.Yu. Lermontov: Falsafiy Romantizm va Psixologizm" },
  { num: 168, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "N.V. Gogol: Badiiy Til Boyligi, Satira va Milliy Rux" },
  { num: 169, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "L.N. Tolstoy: 'Urush va Tinchlik' — Fikr Dialektikasi va Sintaksis" },
  { num: 170, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "F.M. Dostoyevskiy: Qahramonlar Ruhiyetti va Ichki Monologlar" },
  { num: 171, lvl: "C1-C2 (Professional)", cat: "Oltin Asr", title: "A.P. Chexov: Lakonizm, Qisqalik va Detallar Yuksakligi" },
  { num: 172, lvl: "C1-C2 (Professional)", cat: "Kumush Asr", title: "Kumush Asr She'riyati: Blok, Axmatova, Yesenin, Mayakovskiy" },
  { num: 173, lvl: "C1-C2 (Professional)", cat: "XX Asr", title: "M.A. Bulgakov: 'Master i Margarita' Asaridagi Falsafiy Til" },
  { num: 174, lvl: "C1-C2 (Professional)", cat: "Falsafa", title: "Rus Falsafasi Tili: Berdyayev, Solovyov va Ma'naviy Qadriyatlar" },
  { num: 175, lvl: "C1-C2 (Professional)", cat: "Badiiy San'at", title: "Badiiy Tasvir Vositalari: Metafora, Metonimiya, Giperbola" },
  { num: 176, lvl: "C1-C2 (Professional)", cat: "Etimologiya", title: "Murakkab Frazeologizmlarning Chuqur Tarixiy Ildizlari" },
  { num: 177, lvl: "C1-C2 (Professional)", cat: "Ilmiy Monografiya", title: "Doktorlik va Fan Nomzodligi Dissertatsiyasi Yozish Tili" },
  { num: 178, lvl: "C1-C2 (Professional)", cat: "Ilmiy Munozara", title: "Xalqaro Ilmiy Simpoziumlarda Ma'ruza va Bahslashuv Tili" },
  { num: 179, lvl: "C1-C2 (Professional)", cat: "Diplomatiya", title: "Oliy Diplomatiya Tili: Xalqaro Notlar, Bayonotlar va Sammitlar" },
  { num: 180, lvl: "C1-C2 (Professional)", cat: "Sinxron Tarjima", title: "Sinxron Tarjima Mahorati: Ruschadan O'zbekchaga Tezkor Fikr" },
  { num: 181, lvl: "C1-C2 (Professional)", cat: "Badiiy Tarjima", title: "Badiiy Tarjima Nozikliklari: Milliy Ruh va Koloritni Saqlash" },
  { num: 182, lvl: "C1-C2 (Professional)", cat: "She'riy Tarjima", title: "She'riy Asarlarni Tarjima Qilish: Qofiya va Ritmni Tiklash" },
  { num: 183, lvl: "C1-C2 (Professional)", cat: "Dialektologiya", title: "Rus Dialektlari va Lahjalari: Shimoliy, Janubiy va O'rta Shevalar" },
  { num: 184, lvl: "C1-C2 (Professional)", cat: "Sleng & Mem", title: "Zamonaviy Yoshlar Slengi, Kiber-Til va Internet Madaniyati" },
  { num: 185, lvl: "C1-C2 (Professional)", cat: "Kasbiy Jargon", title: "Professional Jargonlar: Birjalar, Tibbiyot va Huquq Soho Tili" },
  { num: 186, lvl: "C1-C2 (Professional)", cat: "Fonetik Tejam", title: "Jonli Nutqda So'zlarning Qisqarishi va Tezkor Fonetika" },
  { num: 187, lvl: "C1-C2 (Professional)", cat: "Tahrir", title: "Kantselyarizmga Qarshi Kurash: Matnni Ravon va Tirik Qilish" },
  { num: 188, lvl: "C1-C2 (Professional)", cat: "Muharrirlik", title: "Matn Tahriri (Редактура): Stilistik Xatolarni Aniqlash" },
  { num: 189, lvl: "C1-C2 (Professional)", cat: "Ritorika", title: "Oliy Ritorika: Ommaviy Auditoriyani Ehtiros bilan Ishontirish" },
  { num: 190, lvl: "C1-C2 (Professional)", cat: "Axborot Tahlili", title: "Manipulyativ Axborot va Soxta Yangiliklarni Tahlil Qilish" },
  { num: 191, lvl: "C1-C2 (Professional)", cat: "Kross-Madaniyat", title: "O'zbek va Rus Muloqot Madaniyatlarining Qiyosiy Tahlili" },
  { num: 192, lvl: "C1-C2 (Professional)", cat: "Mentalitet", title: "'Keng Rus Qalbi' (Русская душа) Tushunchasining Falsafiy Ma'nosi" },
  { num: 193, lvl: "C1-C2 (Professional)", cat: "Falsafiy Debat", title: "Global Muammolar: Axloq, Adolat va Insoniyat Kelajagi" },
  { num: 194, lvl: "C1-C2 (Professional)", cat: "Murakkab Sintaksis", title: "C1 Darajadagi Murakkab Davriy Gaplar (Период в синтаксисе)" },
  { num: 195, lvl: "C1-C2 (Professional)", cat: "TRKI-3 Sinovi", title: "TRKI-3 (C1) Davlat Imtihoni Bo'yicha Katta Tayyorgarlik" },
  { num: 196, lvl: "C1-C2 (Professional)", cat: "TRKI-3 Amaliyot", title: "TRKI-3 Bo'yicha Barcha 5 Ta Subtestning To'liq Simulyatsiyasi" },
  { num: 197, lvl: "C1-C2 (Professional)", cat: "TRKI-4 (C2)", title: "TRKI-4 (C2) Xalqaro Standartlari: Ona Tili Darajasidagi Mahorat" },
  { num: 198, lvl: "C1-C2 (Professional)", cat: "Jonli Efir", title: "Master-Klass: Jonli Efirda Erkin Teleboshlovchilik Qilish" },
  { num: 199, lvl: "C1-C2 (Professional)", cat: "Katta Xulosa", title: "200 Ta Darsning Katta Xulosasi: Noldan Mukammallikkacha Bosib O'tilgan Yo'l" },
  { num: 200, lvl: "C1-C2 (Professional)", cat: "Katta Final", title: "RUS TILI 200 TA DARS KATTA FINAL TANTANASI VA OLTIN SERTIFIKAT" }
];

remainingLessons.forEach(item => {
  const pad = String(item.num).padStart(2, '0');
  const slug = item.title.toLowerCase()
    .replace(/[^\w\sа-яёўқғҳ]/gi, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 30);

  russianCurriculum.push({
    lessonNumber: item.num,
    id: `rus-lesson-${pad}`,
    level: item.lvl,
    category: item.cat,
    title: item.title,
    subtitle: `Rus tili ${item.lvl} bosqichi: ${item.title} qoidalari, amaliy muloqot va testlar`,
    renderedFile: `rus_lesson_${pad}_${slug}.mp4`,
    thumbnailFile: `thumbnail_rus_lesson_${pad}.png`,
    youtubeTitle: `Rus Tili 0 dan | ${item.num}-Dars: ${item.title} | Noldan O'rganish`,
    youtubeDescription: `🇷🇺 Rus Tili 0 dan Boshlab O'rganish — ${item.num}-DARS!\nMavzu: ${item.title}\nDaraja: ${item.lvl}\n\nUshbu darsda ${item.title} mavzusini o'zbek tilida sodda va aniq misollar bilan o'rganamiz.\n\n#RusTili #RusTiliNoldan #RusTili${item.num}Dars #RuschaDarslar #РусскийЯзык`,
    youtubeTags: ["rus tili", `rus tili ${item.num}-dars`, "rus tili noldan", "ruscha o'rganish", "rus tili grammatika", item.title.toLowerCase().slice(0, 30)]
  });
});

module.exports = { russianCurriculum };
