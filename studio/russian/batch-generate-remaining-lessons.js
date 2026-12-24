// main/russian/batch-generate-remaining-lessons.js
// 42-darsdan 200-darsgacha barcha Rus tili darslari fayllarini (rus-lesson-*.js) yaratuvchi / yangilovchi generator
// Ishlatish:
//   node batch-generate-remaining-lessons.js                (faqat yo'q fayllarni yaratadi)
//   node batch-generate-remaining-lessons.js --regen-from=71 (71..200 nashr qilinmagan darslarni yangi sifatli tarkib bilan qayta yaratadi)

const fs = require('fs');
const path = require('path');
const { russianCurriculum } = require('./russian-curriculum-200');

const LESSONS_DIR = path.join(__dirname, 'lessons');
if (!fs.existsSync(LESSONS_DIR)) {
  fs.mkdirSync(LESSONS_DIR, { recursive: true });
}

// Mavzu va kategoriyalar bo'yicha boy ruscha leksik-grammatik bank (hech qachon [RU: O'zbekcha] bermaydi!)
const RUSSIAN_TOPIC_PACKS = [
  {
    match: /aeroport|vokzal|parvoz|bojxona|turizm/i,
    ruleTitle: 'Регистрация на рейс, посадка и таможенный контроль',
    rulePair: { left: 'Регистрация на рейс', right: 'Посадочный талон', note: 'Ro\'yxatdan o\'tish va chiqish taloni' },
    rulePair2: { left: 'Паспортный контроль', right: 'Ручная кладь', note: 'Bojxona va qo\'l yuki' },
    items: [
      { ru: 'Регистрация на рейс', trans: 'Registratsiya na reys', uz: 'Reysga ro\'yxatdan o\'tish', badge: 'Aeroport' },
      { ru: 'Посадочный талон', trans: 'Posadochnyy talon', uz: 'Samolyotga chiqish taloni', badge: 'Hujjat' },
      { ru: 'Выход на посадку', trans: 'Vykhod na posadku', uz: 'Chiqish darvozasi (Gate)', badge: 'Yo\'nalish' },
      { ru: 'Багажное отделение', trans: 'Bagazhnoye otdeleniye', uz: 'Yuk bo\'limi', badge: 'Bagaj' }
    ],
    vocab: [
      { ru: 'Таможенная декларация', trans: 'Tamozhennaya deklaratsiya', uz: 'Bojxona deklaratsiyasi', badge: 'Chegara' },
      { ru: 'Задержка рейса', trans: 'Zaderzhka reysa', uz: 'Reysning kechikishi', badge: 'Jadval' },
      { ru: 'Прямой перелёт', trans: 'Pryamoy perelyot', uz: 'To\'g\'ridan-to\'g\'ri parvoz', badge: 'Parvoz' },
      { ru: 'Прибытие по расписанию', trans: 'Pribytiye po raspisaniyu', uz: 'Jadval bo\'yicha yetib kelish', badge: 'Vaqt' }
    ],
    dialogue: [
      { ru: 'Здравствуйте! Где проходит регистрация на рейс в Ташкент?', uz: 'Assalomu alaykum! Toshkent reysiga ro\'yxatdan o\'tish qayerda?' },
      { ru: 'Пройдите, пожалуйста, к стойке номер двенадцать и подготовьте паспорт.', uz: 'Iltimos, o\'n ikkinchi peshtaxtaga o\'ting va pasportingizni tayyorlang.' },
      { ru: 'Вот мой паспорт. Можно ли взять эту сумку как ручную кладь?', uz: 'Mana pasportim. Bu sumkani qo\'l yuki sifatida olsam bo\'ladimi?' },
      { ru: 'Да, вес соответствует норме. Вот ваш посадочный талон!', uz: 'Ha, vazni me\'yorga mos. Mana chiqish taloningiz!' }
    ]
  },
  {
    match: /bank|moliya|hisob|karta|pul|iqtisod/i,
    ruleTitle: 'Банковские операции, переводы и финансовая безопасность',
    rulePair: { left: 'Открыть банковский счёт', right: 'Перевести средства по карте', note: 'Hisob ochish va pul o\'tkazish' },
    rulePair2: { left: 'Комиссия за перевод', right: 'Курс обмена валют', note: 'To\'lov va valyuta kursi' },
    items: [
      { ru: 'Открыть расчётный счёт', trans: 'Otkryt\' raschyotnyy schyot', uz: 'Bank hisob raqami ochmoq', badge: 'Xizmat' },
      { ru: 'Денежный перевод без комиссии', trans: 'Denezhnyy perevod bez komissii', uz: 'Komissiyasiz pul o\'tkazmasi', badge: 'O\'tkazma' },
      { ru: 'Пополнить баланс карты', trans: 'Popolnit\' balans karty', uz: 'Karta balansini to\'ldirmoq', badge: 'Karta' },
      { ru: 'Подтвердить платёж кодом', trans: 'Podtverdit\' platyozh kodom', uz: 'To\'lovni kod bilan tasdiqlamoq', badge: 'Xavfsizlik' }
    ],
    vocab: [
      { ru: 'Бесконтактная оплата', trans: 'Beskontaktnaya oplata', uz: 'Kontaktsiz to\'lov', badge: 'Ilova' },
      { ru: 'Выписка по счёту', trans: 'Vypiska po schyotu', uz: 'Hisob ko\'chirmasi', badge: 'Hujjat' },
      { ru: 'Срок действия карты', trans: 'Srok deystviya karty', uz: 'Karta amal qilish muddati', badge: 'Muddat' },
      { ru: 'Ежемесячный доход', trans: 'Yezhemesyachnyy dokhod', uz: 'Oylik daromad', badge: 'Moliya' }
    ],
    dialogue: [
      { ru: 'Добрый день! Я хотел бы открыть дебетовую карту для переводов.', uz: 'Xayrli kun! Pul o\'tkazmalari uchun debet karta ochmoqchi edim.' },
      { ru: 'С удовольствием поможем. Для оформления понадобится паспорт и номер телефона.', uz: 'Bajonidil yordam beramiz. Rasmiylashtirish uchun pasport va telefon raqami kerak.' },
      { ru: 'Какая комиссия взимается за международные переводы в приложении?', uz: 'Ilova orqali xalqaro o\'tkazmalar uchun qancha komissiya olinadi?' },
      { ru: 'Условия зависят от валюты, весь тариф виден до подтверждения.', uz: 'Shartlar valyutaga bog\'liq, barcha tarif tasdiqlashdan oldin ko\'rinadi.' }
    ]
  },
  {
    match: /ish qidirish|sobesedovanie|intervyu|korporativ|pitching/i,
    ruleTitle: 'Успешное собеседование и деловая самопрезентация',
    rulePair: { left: 'Опыт работы по специальности', right: 'Профессиональные навыки', note: 'Tajriba va malakani taqdim etish' },
    rulePair2: { left: 'Условия трудового договора', right: 'Испытательный срок', note: 'Mehnat shartnomasi mezonlari' },
    items: [
      { ru: 'Рассказать о своём опыте', trans: 'Rasskazat\' o svoyom opyte', uz: 'O\'z tajribasi haqida gapirib bermoq', badge: 'Suhbat' },
      { ru: 'Ключевые профессиональные навыки', trans: 'Klyuchevyye professional\'nyye navyki', uz: 'Asosiy kasbiy ko\'nikmalar', badge: 'Mahorat' },
      { ru: 'Умение работать в команде', trans: 'Umeniye rabotat\' v komande', uz: 'Jamoada ishlay olish qobiliyati', badge: 'Jamoa' },
      { ru: 'График и заработная плата', trans: 'Grafik i zarabotnaya plata', uz: 'Ish jadvali va maosh', badge: 'Shartnoma' }
    ],
    vocab: [
      { ru: 'Составить резюме грамотно', trans: 'Sostavit\' rezyume gramotno', uz: 'Rezyumeni savodli tuzmoq', badge: 'Tayyorlik' },
      { ru: 'Готовность к новым задачам', trans: 'Gotovnost\' k novym zadacham', uz: 'Yangi vazifalarga tayyorlik', badge: 'Intilish' },
      { ru: 'Достижение поставленных целей', trans: 'Dostizheniye postavlennykh tseley', uz: 'Qo\'yilgan maqsadlarga erishish', badge: 'Natija' },
      { ru: 'Взаимовыгодное сотрудничество', trans: 'Vzaimovygodnoye sotrudnichestvo', uz: 'O\'zaro manfaatli hamkorlik', badge: 'Hamkorlik' }
    ],
    dialogue: [
      { ru: 'Здравствуйте! Расскажите, пожалуйста, о вашем предыдущем опыте работы.', uz: 'Assalomu alaykum! Iltimos, avvalgi ish tajribangiz haqida aytib bering.' },
      { ru: 'Последние три года я руководил проектами и отвечал за качество работы.', uz: 'So\'nggi uch yil loyihalarni boshqardim va ish sifatiga javob berdim.' },
      { ru: 'Какие сильные стороны помогают вам решать сложные задачи?', uz: 'Murakkab vazifalarni hal qilishda qaysi kuchli jihatlaringiz yordam beradi?' },
      { ru: 'Дисциплина, быстрая обучаемость и чёткое планирование сроков.', uz: 'Intizom, tez o\'rganish va muddatlarni aniq rejalashtirish.' }
    ]
  },
  {
    match: /hujjat|patent|sug'urta|huquq|yurisprud|shartnoma/i,
    ruleTitle: 'Оформление официальных документов и правовая точность',
    rulePair: { left: 'Заполнить бланк заявления', right: 'Проверить подлинность подписи', note: 'Ariza va imzo rasmiyligi' },
    rulePair2: { left: 'Соблюдать требования закона', right: 'Юридическая ответственность', note: 'Qonuniy talab va javobgarlik' },
    items: [
      { ru: 'Подать заявление в срок', trans: 'Podat\' zayavleniye v srok', uz: 'Arizani o\'z vaqtida topshirmoq', badge: 'Muddat' },
      { ru: 'Нотариально заверенная копия', trans: 'Notarial\'no zaverennaya kopiya', uz: 'Notarial tasdiqlangan nusxa', badge: 'Rasmiy' },
      { ru: 'Регистрация по месту пребывания', trans: 'Registratsiya po mestu prebyvaniya', uz: 'Turar joy bo\'yicha ro\'yxat', badge: 'Qoida' },
      { ru: 'Действующий полис страхования', trans: 'Deystvuyushchiy polis strakhovaniya', uz: 'Amaldagi sug\'urta polisi', badge: 'Himoya' }
    ],
    vocab: [
      { ru: 'Согласие на обработку данных', trans: 'Soglasiye na obrabotku dannykh', uz: 'Ma\'lumotlarni qayta ishlashga rozilik', badge: 'Hujjat' },
      { ru: 'Внести изменения в договор', trans: 'Vnesti izmeneniya v dogovor', uz: 'Shartnomaga o\'zgartirish kiritmoq', badge: 'Shartnoma' },
      { ru: 'Предъявить оригинал паспорта', trans: 'Pred\'yavit\' original pasporta', uz: 'Pasport aslini taqdim etmoq', badge: 'Talab' },
      { ru: 'Получить официальную справку', trans: 'Poluchit\' ofitsial\'nuyu spravku', uz: 'Rasmiy ma\'lumotnoma olmoq', badge: 'Natija' }
    ],
    dialogue: [
      { ru: 'Подскажите, какие документы нужны для подачи этого заявления?', uz: 'Ayting-chi, bu arizani topshirish uchun qanday hujjatlar kerak?' },
      { ru: 'Потребуются паспорт, перевод документов и заполненная анкета.', uz: 'Pasport, hujjatlar tarjimasi va to\'ldirilgan anketa kerak bo\'ladi.' },
      { ru: 'Сколько рабочих дней занимает рассмотрение и выдача справки?', uz: 'Ko\'rib chiqish va ma\'lumotnoma berish necha ish kunini oladi?' },
      { ru: 'Обычно процесс занимает от трёх до пяти рабочих дней.', uz: 'Odatda jarayon uch kundan besh ish kunigacha davom etadi.' }
    ]
  },
  {
    match: /sifatdosh|причасти|ravishdosh|деепричасти|majhul|пассив/i,
    ruleTitle: 'Причастные и деепричастные обороты в литературной речи',
    rulePair: { left: 'Читающий студент (-ущ-/-ющ-)', right: 'Прочитавший книгу (-вш-/-ш-)', note: 'Hozirgi va o\'tgan zamon sifatdoshi' },
    rulePair2: { left: 'Сделанная вовремя работа', right: 'Завершив проект, мы отдохнули', note: 'Majhul sifatdosh va ravishdosh' },
    items: [
      { ru: 'Человек, говорящий по-русски', trans: 'Chelovek, govoryashchiy po-russki', uz: 'Rus tilida gapirayotgan kishi', badge: 'Sifatdosh' },
      { ru: 'Написанное нами письмо', trans: 'Napisannoye nami pis\'mo', uz: 'Biz tomondan yozilgan xat', badge: 'Majhul' },
      { ru: 'Изучая новые правила', trans: 'Izuchaya novyye pravila', uz: 'Yangi qoidalarni o\'rganib / o\'rganarkan', badge: 'Ravishdosh' },
      { ru: 'Закончив чтение текста', trans: 'Zakonchiv chteniye teksta', uz: 'Matnni o\'qib bo\'lgach', badge: 'Natija' }
    ],
    vocab: [
      { ru: 'Развивающаяся технология', trans: 'Razvivayushchayasya tekhnologiya', uz: 'Rivojlanayotgan texnologiya', badge: 'Shakl' },
      { ru: 'Проверенный специалистом файл', trans: 'Proverennyy spetsialistom fayl', uz: 'Mutaxassis tekshirgan fayl', badge: 'Tahlil' },
      { ru: 'Не зная точного ответа', trans: 'Ne znaya tochnogo otveta', uz: 'Aniq javobni bilmasdan turib', badge: 'Inkor' },
      { ru: 'Подготовив подробный отчёт', trans: 'Podgotoviv podrobnyy otchyot', uz: 'Batafsil hisobot tayyorlab', badge: 'Uslub' }
    ],
    dialogue: [
      { ru: 'Почему в письменной речи так часто используют причастия и деепричастия?', uz: 'Nima uchun yozma nutqda sifatdosh va ravishdoshlar shunchalik ko\'p ishlatiladi?' },
      { ru: 'Они делают фразу более точной, выразительной и компактной.', uz: 'Ular jumlani yanada aniq, ifodali va ixcham qiladi.' },
      { ru: 'Как не ошибиться при выборе суффикса действительного причастия?', uz: 'Haqiqiy sifatdosh qo\'shimchasini tanlashda qanday qilib adashmaslik mumkin?' },
      { ru: 'Нужно всегда смотреть на спряжение глагола и время действия.', uz: 'Har doim fe\'lning tuslanishiga (spryajenie) va harakat zamoniga qarash kerak.' }
    ]
  },
  {
    match: /padej|predlog|boshqaruv|sintaksis|zarracha|modallik|sonlar/i,
    ruleTitle: 'Точное управление глаголов, предлоги и структура сложного предложения',
    rulePair: { left: 'Зависеть от обстоятельств', right: 'Благодаря упорному труду', note: 'To\'g\'ri predlog va kelishik boshqaruvi' },
    rulePair2: { left: 'Несмотря на трудности', right: 'В связи с новым проектом', note: 'Murakkab bog\'lovchi va predloglar' },
    items: [
      { ru: 'Обратить внимание на детали', trans: 'Obratit\' vnimaniye na detali', uz: 'Tafsilotlarga e\'tibor qaratmoq', badge: 'Boshqaruv' },
      { ru: 'Согласиться с мнением коллеги', trans: 'Soglasit\'sya s mneniyem kollegi', uz: 'Hamkasb fikriga qo\'shilmoq', badge: 'Tvorit. p.' },
      { ru: 'Успех благодаря регулярной практике', trans: 'Uspekh blagodarya regulyarnoy praktike', uz: 'Muntazam mashq sharofati bilan yutuq', badge: 'Datel. p.' },
      { ru: 'Встреча состоялась вопреки прогнозу', trans: 'Vstrecha sostoyalas\' vopreki prognozu', uz: 'Uchrashuv bashoratga zid ravishda bo\'lib o\'tdi', badge: 'Ma\'no' }
    ],
    vocab: [
      { ru: 'Участвовать в обсуждении', trans: 'Uchastvovat\' v obsuzhdenii', uz: 'Muhokamada ishtirok etmoq', badge: 'Predloj. p.' },
      { ru: 'Стремиться к высокой цели', trans: 'Stremit\'sya k vysokoy tseli', uz: 'Yuksak maqsad sari intilmoq', badge: 'Yo\'nalish' },
      { ru: 'Именно в этот момент', trans: 'Imenno v etot moment', uz: 'Aynan shu lahzada', badge: 'Urg\'u' },
      { ru: 'Вряд ли это случайно', trans: 'Vryad li eto sluchayno', uz: 'Bu tasodifiy bo\'lishi amrimahol', badge: 'Modallik' }
    ],
    dialogue: [
      { ru: 'Какой предлог правильно употребить: из-за погоды или благодаря погоде?', uz: 'Qaysi predlogni ishlatish to\'g\'ri: ob-havo tufaylimi yoki sharofatidami?' },
      { ru: 'Если результат неприятный — говорим "из-за", если положительный — "благодаря".', uz: 'Agar natija noxush bo\'lsa "из-за", ijobiy bo\'lsa "благодаря" deymiz.' },
      { ru: 'А как запомнить падежи после русских глаголов?', uz: 'Rus fe\'llaridan keyingi kelishiklarni qanday yodlab qolish mumkin?' },
      { ru: 'Лучше учить глагол сразу вместе с его вопросом: интересоваться чем, гордиться кем.', uz: 'Fe\'lni darhol uning savoli bilan birga o\'rganish ma\'qul: nima bilan qiziqmoq, kim bilan faxrlanmoq.' }
    ]
  },
  {
    match: /it sohasi|texnologiya|gadjet|muhandis|oav|smm|axborot|sleng|neologizm/i,
    ruleTitle: 'Цифровые технологии, медиа и современная профессиональная лексика',
    rulePair: { left: 'Облачное хранилище данных', right: 'Обновление программного обеспечения', note: 'IT va raqamli tushunchalar' },
    rulePair2: { left: 'Надёжное шифрование канала', right: 'Проверенный источник информации', note: 'Kiberxavfsizlik va media savodxonlik' },
    items: [
      { ru: 'Разработка программного обеспечения', trans: 'Razrabotka programmnogo obespecheniya', uz: 'Dasturiy ta\'minot ishlab chiqish', badge: 'IT' },
      { ru: 'Двухфакторная аутентификация', trans: 'Dvukhfaktornaya autentifikatsiya', uz: 'Ikki bosqichli himoya', badge: 'Xavfsizlik' },
      { ru: 'Аналитика целевой аудитории', trans: 'Analitika tselevoy auditorii', uz: 'Maqsadli auditoriya tahlili', badge: 'Media' },
      { ru: 'Оптимизация рабочих процессов', trans: 'Optimizatsiya rabochikh protsessov', uz: 'Ish jarayonlarini optimallashtirish', badge: 'Samaradorlik' }
    ],
    vocab: [
      { ru: 'Резервное копирование файлов', trans: 'Rezervnoye kopirovaniye faylov', uz: 'Fayllarni zaxiralash (Backup)', badge: 'Ma\'lumot' },
      { ru: 'Высокоскоростное соединение', trans: 'Vysokoskorostnoye soyedineniye', uz: 'Yuqori tezlikdagi internet ulanishi', badge: 'Tarmoq' },
      { ru: 'Алгоритм обработки запросов', trans: 'Algoritm obrabotki zaprosov', uz: 'So\'rovlarni qayta ishlash algoritmi', badge: 'Kod' },
      { ru: 'Обратная связь от пользователей', trans: 'Obratnaya svyaz\' ot pol\'zovateley', uz: 'Foydalanuvchilar fikr-mulohazasi', badge: 'Mahsulot' }
    ],
    dialogue: [
      { ru: 'Вы уже настроили автоматическое резервное копирование базы данных?', uz: 'Ma\'lumotlar bazasini avtomatik zaxiralashni sozladingizmi?' },
      { ru: 'Да, все копии теперь ежедневно сохраняются в зашифрованном облаке.', uz: 'Ha, barcha nusxalar endi har kuni shifrlangan bulutda saqlanmoqda.' },
      { ru: 'Отлично, а скорость отклика сервера после оптимизации выросла?', uz: 'Ajoyib, optimallashtirishdan keyin server javob tezligi oshdimi?' },
      { ru: 'Существенно выросла — время загрузки сократилось почти вдвое.', uz: 'Sezilarli darajada oshdi — yuklanish vaqti deyarli ikki barobar kamaydi.' }
    ]
  },
  {
    match: /tibbiyot|muassasa|psixologiya|emotsiya/i,
    ruleTitle: 'Медицинская консультация, диагностика и культура заботы о здоровье',
    rulePair: { left: 'Записаться на приём к врачу', right: 'Получить результаты анализов', note: 'Qabulga yozilish va tahlil natijalari' },
    rulePair2: { left: 'Принимать лекарство по рецепту', right: 'Эмоциональное равновесие', note: 'Davolash va ruhiy muvozanat' },
    items: [
      { ru: 'Пройти профилактический осмотр', trans: 'Proyti profilakticheskiy osmotr', uz: 'Profilaktik ko\'rikdan o\'tmoq', badge: 'Shifoxona' },
      { ru: 'Измерить артериальное давление', trans: 'Izmerit\' arterial\'noye davleniye', uz: 'Qon bosimini o\'lchamoq', badge: 'Diagnostika' },
      { ru: 'Строго соблюдать дозировку', trans: 'Strogo soblyudat\' dozirovku', uz: 'Dorining me\'yoriga qat\'iy amal qilmoq', badge: 'Davolash' },
      { ru: 'Сохранять внутреннее спокойствие', trans: 'Sokhranyat\' vnutrenneye spokoyestviye', uz: 'Ichki xotirjamlikni saqlamoq', badge: 'Psixologiya' }
    ],
    vocab: [
      { ru: 'Сдать общий анализ крови', trans: 'Sdat\' obshchiy analiz krovi', uz: 'Umumiy qon tahlili topshirmoq', badge: 'Tahlil' },
      { ru: 'Получить электронный рецепт', trans: 'Poluchit\' elektronnyy retsept', uz: 'Elektron retsept olmoq', badge: 'Dorixona' },
      { ru: 'Восстановить режим сна', trans: 'Vosstanovit\' rezhim sna', uz: 'Uyqu rejimini tiklamoq', badge: 'Salomatlik' },
      { ru: 'Внимательно выслушать специалиста', trans: 'Vnimatel\'no vyslushat\' spetsialista', uz: 'Mutaxassisni diqqat bilan tinglamoq', badge: 'Maslahat' }
    ],
    dialogue: [
      { ru: 'Здравствуйте! Когда я смогу получить результаты моих вчерашних анализов?', uz: 'Assalomu alaykum! Kechagi tahlillarim natijasini qachon olsam bo\'ladi?' },
      { ru: 'Результаты уже готовы. Пройдите, пожалуйста, в кабинет терапевта.', uz: 'Natijalar allaqachon tayyor. Iltimos, terapevt xonasiga kiring.' },
      { ru: 'Доктор, как правильно принимать назначенный препарат?', uz: 'Doktor, tayinlangan dorini qanday to\'g\'ri ichish kerak?' },
      { ru: 'Принимайте по одной таблетке после еды и не забывайте пить больше воды.', uz: 'Ovqatdan keyin bitta tabletkadan iching va ko\'proq suv ichishni unutmang.' }
    ]
  },
  {
    match: /biznes|muzokara|marketing|logistika|krizis/i,
    ruleTitle: 'Деловые переговоры, стратегия и кризис-менеджмент',
    rulePair: { left: 'Подписать выгодный контракт', right: 'Достичь стратегического компромисса', note: 'Shartnoma va muzokara kelishuvi' },
    rulePair2: { left: 'Оптимизировать цепочку поставок', right: 'Укрепить деловую репутацию', note: 'Logistika va brend nufuzi' },
    items: [
      { ru: 'Обсудить ключевые условия сделки', trans: 'Obsudit\' klyuchevyye usloviya sdelki', uz: 'Kelishuvning asosiy shartlarini muhokama qilmoq', badge: 'Biznes' },
      { ru: 'Выполнить обязательства в срок', trans: 'Vypolnit\' obyazatel\'stva v srok', uz: 'Majburiyatlarni o\'z vaqtida bajarmoq', badge: 'Mas\'uliyat' },
      { ru: 'Сократить транспортные издержки', trans: 'Sokratit\' transportnyye izderzhki', uz: 'Transport xarajatlarini kamaytirmoq', badge: 'Logistika' },
      { ru: 'Предложить антикризисный план', trans: 'Predlozhit\' antikrizisnyy plan', uz: 'Inqirozga qarshi reja taklif qilmoq', badge: 'Strategiya' }
    ],
    vocab: [
      { ru: 'Долгосрочное партнёрство', trans: 'Dolgosrochnoye partnyorstvo', uz: 'Uzoq muddatli hamkorlik', badge: 'Kelajak' },
      { ru: 'Анализ рыночного спроса', trans: 'Analiz rynochnogo sprosa', uz: 'Bozor talabi tahlili', badge: 'Marketing' },
      { ru: 'Прозрачная отчётность', trans: 'Prozrachnaya otchyotnost\'', uz: 'Shaffof hisobot tizimi', badge: 'Ishonch' },
      { ru: 'Гарантия высокого качества', trans: 'Garantiya vysokogo kachestva', uz: 'Yuqori sifat kafolati', badge: 'Standart' }
    ],
    dialogue: [
      { ru: 'Коллеги, мы готовы перейти к обсуждению сроков поставки товара.', uz: 'Hamkasblar, mahsulot yetkazib berish muddatlarini muhokama qilishga tayyormiz.' },
      { ru: 'Нам важно обеспечить стабильную доставку без сбоев на границе.', uz: 'Bizga chegarada uzilishlarsiz barqaror yetkazib berishni ta\'minlash muhim.' },
      { ru: 'Мы подготовили резервный маршрут и зафиксировали тарифы на год.', uz: 'Biz zaxira yo\'nalish tayyorladik va tariflarni bir yilga qat\'iy belgiladik.' },
      { ru: 'Это отличное решение. Давайте перейдём к подписанию протокола!', uz: 'Bu ajoyib yechim. Keling, bayonnomani imzolashga o\'tamiz!' }
    ]
  },
  {
    match: /adabiyot|oltin asr|kumush asr|badiiy|san'at|she'r|kino|folklor|madaniyat|etiket|kross/i,
    ruleTitle: 'Русская литература, художественный образ и культурный код',
    rulePair: { left: 'Выразительность художественного слова', right: 'Глубокий авторский подтекст', note: 'Badiiy uslub va yashirin ma\'no' },
    rulePair2: { left: 'Вековые культурные традиции', right: 'Речевой этикет и тактичность', note: 'An\'analar va muomala odobi' },
    items: [
      { ru: 'Изящный поэтический слог', trans: 'Izyashchnyy poeticheskiy slog', uz: 'Nafis she\'riy uslub', badge: 'Adabiyot' },
      { ru: 'Чувство меры и такта', trans: 'Chuvstvo mery i takta', uz: 'Me\'yor va nazokat hissi', badge: 'Etiket' },
      { ru: 'Скрытый смысл произведения', trans: 'Skrytyy smysl proizvedeniya', uz: 'Asarning yashirin (tag) ma\'nosi', badge: 'Tahlil' },
      { ru: 'Богатое культурное наследие', trans: 'Bogatoye kul\'turnoye naslediye', uz: 'Boy madaniy meros', badge: 'Madaniyat' }
    ],
    vocab: [
      { ru: 'Меткое народное выражение', trans: 'Metkoye narodnoye vyrazheniye', uz: 'Topib aytilgan xalqona ibora', badge: 'Folklor' },
      { ru: 'Тонкая ирония и метафора', trans: 'Tonkaya ironiya i metafora', uz: 'Nozik kinoya va istiora', badge: 'Badiiyat' },
      { ru: 'Посещение премьеры спектакля', trans: 'Poseshcheniye prem\'yery spektaklya', uz: 'Spektakl premyerasiga tashrif', badge: 'Teatr' },
      { ru: 'Взаимное уважение культур', trans: 'Vzaimnoye uvazheniye kul\'tur', uz: 'Madaniyatlararo o\'zaro hurmat', badge: 'Muloqot' }
    ],
    dialogue: [
      { ru: 'Какое произведение русской классики произвело на вас самое сильное впечатление?', uz: 'Rus mumtoz adabiyotining qaysi asari sizda eng kuchli taassurot qoldirdi?' },
      { ru: 'Меня поразила глубина характеров и невероятная музыкальность языка.', uz: 'Meni qahramonlar teranligi va tilning betakror ohangdorligi hayratga soldi.' },
      { ru: 'Да, именно в таких текстах раскрывается подлинная красота русской речи.', uz: 'Ha, aynan shunday matnlarda rus nutqining asl go\'zalligi ochiladi.' },
      { ru: 'Чтение классики в оригинале учит чувствовать малейшие оттенки смысла.', uz: 'Mumtoz asarlarni aslida o\'qish ma\'noning eng nozik qirralarini his qilishni o\'rgatadi.' }
    ]
  },
  {
    match: /ilmiy|monografiya|munozara|debat|argument|esse|taqriz|annotatsiya|ritorika|falsafa|notiqlik|tarjima|tahrir|muharrir|trki|final|imtihon/i,
    ruleTitle: 'Академическая аргументация, научный стиль и риторическое мастерство',
    rulePair: { left: 'Обосновать тезис фактами', right: 'Критически оценить гипотезу', note: 'Ilmiy dalillash va tahlil' },
    rulePair2: { left: 'Логическая последовательность изложения', right: 'Безупречная литературная правка', note: 'Mantiqiy izchillik va tahrir' },
    items: [
      { ru: 'Выдвинуть убедительный аргумент', trans: 'Vydvinut\' ubeditel\'nyy argument', uz: 'Ishonarli dalil keltirmoq', badge: 'Mantiq' },
      { ru: 'Обобщить результаты исследования', trans: 'Obobshchit\' rezul\'taty issledovaniya', uz: 'Tadqiqot natijalarini umumlashtirmoq', badge: 'Ilm' },
      { ru: 'Сохранить точность формулировок', trans: 'Sokhranit\' tochnost\' formulirovok', uz: 'Ta\'riflar aniqligini saqlamoq', badge: 'Tahrir' },
      { ru: 'Уверенно выступать перед аудиторией', trans: 'Uverenno vystupat\' pered auditoriyey', uz: 'Auditoriya oldida ishonchli nutq so\'zlamoq', badge: 'Notiqlik' }
    ],
    vocab: [
      { ru: 'Сопоставить различные точки зрения', trans: 'Sopostavit\' razlichnyye tochki zreniya', uz: 'Turli nuqtayi nazarlarni qiyoslamoq', badge: 'Debat' },
      { ru: 'Исключить логическое противоречие', trans: 'Isklyuchit\' logicheskoye protivorechiye', uz: 'Mantiqiy ziddiyatni bartaraf etmoq', badge: 'Tahlil' },
      { ru: 'Адекватный перевод идиомы', trans: 'Adekvatnyy perevod idiomy', uz: 'Iboraning ma\'noviy to\'g\'ri tarjimasi', badge: 'Tarjima' },
      { ru: 'Свободное владение речью', trans: 'Svobodnoye vladeniye rech\'yu', uz: 'Nutqni mukammal egallash', badge: 'C1–C2' }
    ],
    dialogue: [
      { ru: 'Какие ключевые критерии важны при подготовке научной статьи и выступления?', uz: 'Ilmiy maqola va nutq tayyorlashda qaysi asosiy mezonlar muhim?' },
      { ru: 'Прежде всего чёткий тезис, проверенные данные и логические переходы.', uz: 'Avvalo aniq tezis, tekshirilgan ma\'lumotlar va mantiqiy bog\'lanishlar.' },
      { ru: 'А как реагировать на сложные вопросы оппонентов во время дискуссии?', uz: 'Munozara paytida raqiblarning murakkab savollariga qanday munosabat bildirish kerak?' },
      { ru: 'Спокойно поблагодарить за вопрос и привести конкретный пример в защиту позиции.', uz: 'Xotirjamlik bilan savol uchun minnatdorlik bildirib, fikrni tasdiqlovchi aniq misol keltirish kerak.' }
    ]
  }
];

function selectTopicPack(curriculumItem) {
  const haystack = `${curriculumItem.category || ''} ${curriculumItem.title || ''} ${curriculumItem.subtitle || ''}`;
  for (const pack of RUSSIAN_TOPIC_PACKS) {
    if (pack.match.test(haystack)) return pack;
  }
  return RUSSIAN_TOPIC_PACKS[curriculumItem.lessonNumber % RUSSIAN_TOPIC_PACKS.length];
}

function generateLessonFile(curriculumItem) {
  const num = curriculumItem.lessonNumber;
  const pad = String(num).padStart(2, '0');
  const id = `rus-lesson-${pad}`;
  const title = curriculumItem.title;
  const subtitle = curriculumItem.subtitle;
  const level = curriculumItem.level;
  const category = curriculumItem.category;
  const renderedFile = curriculumItem.renderedFile;
  const thumbnailFile = curriculumItem.thumbnailFile;

  const cleanTitle = title.replace(/\([^)]*\)/g, '').trim();
  const pack = selectTopicPack(curriculumItem);
  const shift = num % pack.items.length;
  const shiftedItems = pack.items.map((_, i) => pack.items[(i + shift) % pack.items.length]);
  const shiftedVocab = pack.vocab.map((_, i) => pack.vocab[(i + (num % pack.vocab.length)) % pack.vocab.length]);
  const dl = pack.dialogue;

  const quizCorrectIdx = num % 3;
  const letters = ['A', 'B', 'C'];
  const correctLetter = letters[quizCorrectIdx];
  const quizCorrectItem = shiftedItems[0];
  const quizWrong1 = shiftedVocab[1];
  const quizWrong2 = shiftedItems[2];
  const quizPool = [null, null, null];
  quizPool[quizCorrectIdx] = `${correctLetter}) ${quizCorrectItem.ru} — "${quizCorrectItem.uz}"`;
  let wPtr = 0;
  const wrongs = [quizWrong1, quizWrong2];
  for (let i = 0; i < 3; i++) {
    if (!quizPool[i]) {
      const w = wrongs[wPtr++];
      quizPool[i] = `${letters[i]}) ${w.ru} — "${w.uz}"`;
    }
  }

  const introOpenings = [
    `Assalomu alaykum qadrli do'stlar! Rus tili akademiyamizning ${num}-darsiga xush kelibsiz.`,
    `Xush kelibsiz aziz o'quvchilar! Bugun Rus tilidan ${num}-darsda yangi muhim mavzuni o'rganamiz.`,
    `Salom do'stlar! Navbatdagi ${num}-mashg'ulotimizda siz bilan ${level} bosqichini davom ettiramiz.`
  ];
  const introLine = introOpenings[num % introOpenings.length];

  const youtubeDesc = `🇷🇺 Rus Tili 0 dan Mukammallikkacha — ${num}-DARS!
Mavzu: ${title}
Daraja: ${level} | Bo'lim: ${category}

Ushbu darsda "${cleanTitle}" mavzusini o'zbek tilida tushunarli tahlillar, ona tili diktori ([RU: ${quizCorrectItem.ru}]) talaffuzi, amaliy dialog va bilim sinovi bilan o'rganamiz!

📌 DARS REJASI (TIMESTAMPS):
00:00 - Kirish va dars maqsadi
00:45 - Asosiy qoida va grammatik mohiyat
01:50 - Jonli amaliy misollar (${shiftedItems[0].ru})
03:00 - Taqqoslash va nozik farqlar
04:15 - Mavzuga oid faol so'z boyligi (${shiftedVocab[0].ru})
05:25 - Eng muhim oltin qoidalar va istisnolar
06:30 - So'zlashuv madaniyati
07:20 - Jonli hayotiy dialog
08:15 - Mustahkamlash testi va xulosa

---------------------------------------------------
ℹ️ MUALLIFLIK HUQUQI VA SHAFFOFLIK (AI DISCLOSURE):
🤖 Ushbu ta'limiy video va ovozlar ilg'or Sun'iy Intellekt (AI) texnologiyalari yordamida sifatli ta'lim berish maqsadida yaratilgan.
Barcha ta'limiy materiallar original metodika asosida tayyorlangan.
AI asosida yaratilgan video / Content created with AI for educational purposes.
---------------------------------------------------
#AIVideo #SuniyIntellekt #AIAsosidaYaratilgan #Talim #RusTili #RusTili${num}Dars #${level.split(' ')[0]}RusTili`;

  const slides = [
    {
      id: 1,
      part: "1-Qism: Kirish",
      badge: `01 / 10 • ${num}-DARS • ${level}`,
      title: `RUS TILI: ${level.toUpperCase()}`,
      subtitle: `${num}-Dars: ${title}`,
      theme: "hero",
      layout: "intro",
      points: [
        { icon: "🎯", title: "Mavzu Maqsadi", desc: `${cleanTitle} qoidalarini puxta o'rganish` },
        { icon: "💡", title: "Kalit Iboralar", desc: `${shiftedItems[0].ru} • ${shiftedItems[1].ru}` },
        { icon: "🗣️", title: "Jonli Ruscha Nutq", desc: `Sof rus tili talaffuzi: "${pack.ruleTitle}"` }
      ],
      narration: `${introLine} Bugun biz "${cleanTitle}" mavzusini chuqur o'rganamiz. Darsimiz davomida asosiy qoidalar, amaliy iboralar — masalan, [RU: ${shiftedItems[0].ru}] va hayotiy dialogni mashq qilamiz.`
    },
    {
      id: 2,
      part: "2-Qism: Asosiy Qoida",
      badge: "02 / 10 • ASOSIY QOIDA",
      title: `${cleanTitle}: Asosiy Qoida`,
      subtitle: pack.ruleTitle,
      theme: "rule",
      layout: "comparison",
      pairs: [
        pack.rulePair,
        pack.rulePair2,
        { left: "Yo'nalish va Bosqich", right: `${category} (${level})`, note: `${num}-dars dasturi` }
      ],
      note: `Asosiy tamoyil: [RU] ${shiftedItems[0].ru} — "${shiftedItems[0].uz}" va ${shiftedItems[1].ru} — "${shiftedItems[1].uz}".`,
      narration: `Ushbu mavzuning asosiy tayanch tushunchalariga diqqat qiling: [RU: ${pack.rulePair.left}] hamda [RU: ${pack.rulePair.right}]. Shuningdek, [RU: ${pack.rulePair2.left}] kabi qoliplar og'zaki va yozma nutqda keng qo'llaniladi.`
    },
    {
      id: 3,
      part: "3-Qism: Amaliy Misollar",
      badge: "03 / 10 • AMALIY MISOLLAR",
      title: `${cleanTitle}: Jonli Iboralar`,
      subtitle: "Mavzuning nutqda aniq qo'llanilishi",
      theme: "rule",
      layout: "pictogram-grid",
      items: [
        { icon: "📌", ru: shiftedItems[0].ru, trans: `[${shiftedItems[0].trans}]`, uz: shiftedItems[0].uz, badge: shiftedItems[0].badge, theme: "neutral" },
        { icon: "📝", ru: shiftedItems[1].ru, trans: `[${shiftedItems[1].trans}]`, uz: shiftedItems[1].uz, badge: shiftedItems[1].badge, theme: "neutral" },
        { icon: "💬", ru: shiftedItems[2].ru, trans: `[${shiftedItems[2].trans}]`, uz: shiftedItems[2].uz, badge: shiftedItems[2].badge, theme: "neutral" },
        { icon: "⭐", ru: shiftedItems[3].ru, trans: `[${shiftedItems[3].trans}]`, uz: shiftedItems[3].uz, badge: shiftedItems[3].badge, theme: "neutral" }
      ],
      note: "Har bir ruscha iborani diktor ketidan ovoz chiqarib takrorlang.",
      narration: `Endi amaliy iboralarni ruscha talaffuzi bilan tinglaymiz. Birinchi ifoda: [RU: ${shiftedItems[0].ru}] — "${shiftedItems[0].uz}". Ikkinchi ibora: [RU: ${shiftedItems[1].ru}] — "${shiftedItems[1].uz}". Shuningdek, [RU: ${shiftedItems[2].ru}] va [RU: ${shiftedItems[3].ru}] iboralarini ham eslab qoling.`
    },
    {
      id: 4,
      part: "4-Qism: Taqqoslash va Farqlar",
      badge: "04 / 10 • FARQLAR",
      title: "Taqqoslash: To'g'ri Kontekst Tanlash",
      subtitle: "Rasmiy va kundalik uslub farqlari",
      theme: "tip",
      layout: "comparison",
      pairs: [
        { left: shiftedItems[0].ru, right: shiftedItems[0].uz, note: "Rasmiy va aniq shakl" },
        { left: shiftedVocab[0].ru, right: shiftedVocab[0].uz, note: "Faol kundalik birikma" },
        { left: pack.rulePair2.right, right: pack.rulePair2.note, note: "Kontekstda qo'llash" }
      ],
      note: "To'g'ri iborani vaziyatga qarab tanlash nutqingizni ona tili darajasiga yaqinlashtiradi.",
      narration: `Taqqoslab ko'ramiz: [RU: ${shiftedItems[0].ru}] iborasi ko'proq rasmiy aniqlikda ishlatilsa, [RU: ${shiftedVocab[0].ru}] kundalik amaliyotda juda faol qo'llaniladi.`
    },
    {
      id: 5,
      part: "5-Qism: Faol Lug'at Boyligi",
      badge: "05 / 10 • FAOL LUG'AT",
      title: "Mavzuga Oid Faol Leksika",
      subtitle: "Nutqingizni boyituvchi 4 ta muhim birikma",
      theme: "rule",
      layout: "pictogram-grid",
      items: [
        { icon: "📚", ru: shiftedVocab[0].ru, trans: `[${shiftedVocab[0].trans}]`, uz: shiftedVocab[0].uz, badge: shiftedVocab[0].badge, theme: "neutral" },
        { icon: "🧠", ru: shiftedVocab[1].ru, trans: `[${shiftedVocab[1].trans}]`, uz: shiftedVocab[1].uz, badge: shiftedVocab[1].badge, theme: "neutral" },
        { icon: "🗣️", ru: shiftedVocab[2].ru, trans: `[${shiftedVocab[2].trans}]`, uz: shiftedVocab[2].uz, badge: shiftedVocab[2].badge, theme: "neutral" },
        { icon: "✅", ru: shiftedVocab[3].ru, trans: `[${shiftedVocab[3].trans}]`, uz: shiftedVocab[3].uz, badge: shiftedVocab[3].badge, theme: "neutral" }
      ],
      note: "Yangi birikmalarni ovoz chiqarib talaffuz qiling va daftaringizga yozib oling.",
      narration: `Mavzuga oid faol so'z boyligimiz: birinchisi [RU: ${shiftedVocab[0].ru}] — "${shiftedVocab[0].uz}". Ikkinchisi [RU: ${shiftedVocab[1].ru}] — "${shiftedVocab[1].uz}". Uchinchisi [RU: ${shiftedVocab[2].ru}] va to'rtinchisi [RU: ${shiftedVocab[3].ru}].`
    },
    {
      id: 6,
      part: "6-Qism: Oltin Qoidalar va Istisnolar",
      badge: "06 / 10 • OLTIN QOIDA",
      title: "Xatosiz Gapirish Uchun Muhim Nozikliklar",
      subtitle: "Urg'u va so'z birikmasi mosligi",
      theme: "alert",
      layout: "comparison",
      pairs: [
        { left: `To'g'ri: ${shiftedItems[1].ru}`, right: shiftedItems[1].uz, note: "Adabiy me'yor" },
        { left: `Muhim: ${shiftedVocab[2].ru}`, right: shiftedVocab[2].uz, note: "Aniq qo'llash" },
        { left: "Oltin Qoida", right: "Predlog va kelishik yakunini to'liq talaffuz qiling", note: `${level} talabi` }
      ],
      note: "Rus tilida so'z oxiridagi kelishik qo'shimchalari butun gap mazmunini belgilaydi.",
      narration: `Oltin qoidani esda tuting: [RU: ${shiftedItems[1].ru}] hamda [RU: ${shiftedVocab[2].ru}] kabi birikmalarda so'z oxiridagi qo'shimcha va urg'uni aniq saqlash shart.`
    },
    {
      id: 7,
      part: "7-Qism: So'zlashuv Madaniyati",
      badge: "07 / 10 • NUTQ MADANIYATI",
      title: "Madaniyatli va Ishonchli Muloqot",
      subtitle: "Rasmiy va samimiy uslubda murojaat qoliplari",
      theme: "rule",
      layout: "pictogram-grid",
      items: [
        { icon: "🤝", ru: "Будьте добры, подскажите...", trans: "[Bud'te dobry, podskazhite...]", uz: "Marhamat, aytib yubora olasizmi...", badge: "Muloyim", theme: "neutral" },
        { icon: "💼", ru: "С уважением и благодарностью", trans: "[S uvazheniyem i blagodarnost'yu]", uz: "Hurmat va minnatdorlik bilan", badge: "Rasmiy", theme: "neutral" },
        { icon: "☕", ru: "Договорились, буду рад помочь", trans: "[Dogovorilis', budu rad pomoch']", uz: "Kelishdik, yordam berishdan mamnunman", badge: "Samimiy", theme: "neutral" },
        { icon: "🌐", ru: "Грамотная и чёткая речь", trans: "[Gramotnaya i chyotkaya rech']", uz: "Savodli va aniq nutq", badge: "Maqsad", theme: "neutral" }
      ],
      note: "Xushmuomalalik va aniqlik har qanday rus tilidagi suhbatda eshiklarni ochadi.",
      narration: `Muloqot madaniyatida muloyim murojaat juda katta rol o'ynaydi: [RU: Будьте добры, подскажите] hamda [RU: с уважением и благодарностью].`
    },
    {
      id: 8,
      part: "8-Qism: Jonli Hayotiy Dialog",
      badge: "08 / 10 • AMALIY DIALOG",
      title: `Hayotiy Muloqot: ${cleanTitle}`,
      subtitle: "Real vaziyatda savol va javoblar",
      theme: "dialogue",
      layout: "dialogue",
      dialogues: [
        { speaker: "Suhbatdosh A (👨)", text: dl[0].ru, tr: `[${dl[0].uz}]` },
        { speaker: "Suhbatdosh B (👩)", text: dl[1].ru, tr: `[${dl[1].uz}]` },
        { speaker: "Suhbatdosh A (👨)", text: dl[2].ru, tr: `[${dl[2].uz}]` },
        { speaker: "Suhbatdosh B (👩)", text: dl[3].ru, tr: `[${dl[3].uz}]` }
      ],
      narration: `Jonli dialogni tinglaymiz. Birinchi suhbatdosh: [RU: ${dl[0].ru}] — "${dl[0].uz}". Javob: [RU: ${dl[1].ru}] — "${dl[1].uz}". Suhbat davom etadi: [RU: ${dl[2].ru}]. Yakuniy javob: [RU: ${dl[3].ru}].`
    },
    {
      id: 9,
      part: "9-Qism: Mustahkamlash Testi",
      badge: `09 / 10 • TEST SINOVI (${num}-DARS)`,
      title: "O'z Bilimingizni Tekshiring!",
      subtitle: `"${cleanTitle}" mavzusi bo'yicha nazorat savoli`,
      theme: "quiz",
      layout: "quiz",
      questions: [
        {
          q: `Rus tilida "${quizCorrectItem.uz}" ma'nosini qaysi ibora to'g'ri bildiradi?`,
          options: quizPool,
          correct: quizPool[quizCorrectIdx]
        }
      ],
      note: `To'g'ri javob — ${correctLetter}) ${quizCorrectItem.ru}.`,
      narration: `Endi test sinovi! Savol: rus tilida "${quizCorrectItem.uz}" degani qaysi variantda berilgan? [PAUSE: 2.5] To'g'ri javob — ${correctLetter} varianti: [RU: ${quizCorrectItem.ru}]!`
    },
    {
      id: 10,
      part: "10-Qism: Xulosa va Uyga Vazifa",
      badge: "10 / 10 • DARS XULOSASI",
      title: `${num}-Dars Muvaffaqiyatli Yakunlandi!`,
      subtitle: "Bugungi natijalar va uyga vazifa",
      theme: "summary",
      layout: "outro",
      summaryPoints: [
        `"${cleanTitle}" mavzusining asosiy qoidalari va formulalari o'rganildi`,
        `Faol lug'at: ${shiftedItems[0].ru}, ${shiftedItems[1].ru}, ${shiftedVocab[0].ru}`,
        "Hayotiy dialog va mustahkamlash testi orqali bilim sinovdan o'tkazildi",
        num < 200 ? `Keyingi ${num + 1}-darsga tayyorgarlik olindi!` : "Kursning barcha 200 darsi muvaffaqiyatli yakunlandi!"
      ],
      cta: `Uyga vazifa: "${shiftedItems[0].ru}" va "${shiftedVocab[0].ru}" iboralari bilan izohlarda 2 ta ruscha gap tuzing!`,
      narration: `Bugungi ${num}-darsimizda "${cleanTitle}" mavzusini to'liq o'rgandik. Uyga vazifa sifatida [RU: ${shiftedItems[0].ru}] iborasi bilan izohlarda o'z gapingizni yozib qoldiring. Keyingi darsda ko'rishguncha xayr!`
    }
  ];

  const content = `// main/russian/lessons/${id}.js
// ${num}-Dars: ${title}

module.exports = {
  id: "${id}",
  lessonNumber: ${num},
  language: "russian",
  title: ${JSON.stringify(title)},
  subtitle: ${JSON.stringify(subtitle)},
  level: ${JSON.stringify(level)},
  category: ${JSON.stringify(category)},
  targetDuration: "8:40",
  status: "ready",
  renderedFile: "${renderedFile}",
  thumbnailFile: "${thumbnailFile}",

  youtube: {
    title: ${JSON.stringify(`Rus Tili 0 dan | ${num}-Dars: ${title} | Noldan O'rganish`)},
    description: ${JSON.stringify(youtubeDesc)},
    tags: ${JSON.stringify(curriculumItem.youtubeTags || ["rus tili", `rus tili ${num}-dars`, "rus tili noldan", "AI asosida yaratilgan video", "sun'iy intellekt ta'lim"])}
  },

  slides: ${JSON.stringify(slides, null, 2)}
};
`;

  const filePath = path.join(LESSONS_DIR, `${id}.js`);
  fs.writeFileSync(filePath, content, 'utf8');
}

const regenArg = process.argv.find(a => a.startsWith('--regen-from='));
const regenFrom = regenArg ? parseInt(regenArg.split('=')[1], 10) : null;

console.log(`🚀 Rus tili dars fayllari generatori ishga tushdi (regenFrom=${regenFrom || 'faqat yangilari'})...`);
let createdCount = 0;

for (let i = 0; i < russianCurriculum.length; i++) {
  const item = russianCurriculum[i];
  if (item.lessonNumber >= 42 && item.lessonNumber <= 200) {
    const pad = String(item.lessonNumber).padStart(2, '0');
    const filePath = path.join(LESSONS_DIR, `rus-lesson-${pad}.js`);
    const shouldWrite = (regenFrom && item.lessonNumber >= regenFrom) || !fs.existsSync(filePath);
    if (shouldWrite) {
      generateLessonFile(item);
      createdCount++;
    }
  }
}

console.log(`✅ Jami ${createdCount} ta dars fayli yaratildi/yangilandi!`);
