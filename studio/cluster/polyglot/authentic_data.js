// main/polyglot/authentic_data.js
// 75 ta jahon tilining 1-darsi uchun aniq so'zlar, talaffuzlar va o'zbekcha tarjimalari

const AUTHENTIC_GREETINGS = {
  english: {
    w1: { target: 'Hello', pron: 'he-lo', uzbek: 'Salom' },
    w2: { target: 'Good morning', pron: 'gud mor-ning', uzbek: 'Xayrli tong' },
    w3: { target: 'Thank you', pron: 'senk yu', uzbek: 'Rahmat / Tashakkur' },
    w4: { target: 'Goodbye', pron: 'gud-bay', uzbek: 'Xayr / Ko\'rishguncha' }
  },
  german: {
    w1: { target: 'Hallo', pron: 'hal-lo', uzbek: 'Salom' },
    w2: { target: 'Guten Morgen', pron: 'gu-ten mor-gen', uzbek: 'Xayrli tong' },
    w3: { target: 'Danke', pron: 'dan-ke', uzbek: 'Rahmat' },
    w4: { target: 'Auf Wiedersehen', pron: 'auf vi-der-ze-hen', uzbek: 'Ko\'rishguncha xayr' }
  },
  spanish: {
    w1: { target: 'Hola', pron: 'o-la', uzbek: 'Salom' },
    w2: { target: 'Buenos días', pron: 'bwe-nos di-as', uzbek: 'Xayrli tong' },
    w3: { target: 'Gracias', pron: 'gra-syas', uzbek: 'Rahmat' },
    w4: { target: 'Adiós', pron: 'a-dyos', uzbek: 'Xayr' }
  },
  kazakh: {
    w1: { target: 'Сәлеметсіз бе', pron: 'sä-le-met-siz be', uzbek: 'Salom / Assalomu alaykum' },
    w2: { target: 'Қайырлы таң', pron: 'qa-yır-lı tañ', uzbek: 'Xayrli tong' },
    w3: { target: 'Рақмет', pron: 'raq-met', uzbek: 'Rahmat' },
    w4: { target: 'Сау болыңыз', pron: 'saw bo-lı-ñız', uzbek: 'Sog\' bo\'ling / Xayr' }
  },
  korean: {
    w1: { target: '안녕하세요', pron: 'an-nyeong-ha-se-yo', uzbek: 'Assalomu alaykum' },
    w2: { target: '좋은 아침입니다', pron: 'jo-eun a-chim-im-ni-da', uzbek: 'Xayrli tong' },
    w3: { target: '감사합니다', pron: 'gam-sa-ham-ni-da', uzbek: 'Rahmat / Minnatdorman' },
    w4: { target: '안녕히 계세요', pron: 'an-nyeong-hi gye-se-yo', uzbek: 'Xayr / Yaxshi qoling' }
  },
  karakalpak: {
    w1: { target: 'Assalawma aleykum', pron: 'as-sa-law-ma a-ley-kum', uzbek: 'Assalomu alaykum' },
    w2: { target: 'Qayırlı tań', pron: 'qa-yır-lı tañ', uzbek: 'Xayrli tong' },
    w3: { target: 'Raxmet', pron: 'rax-met', uzbek: 'Rahmat' },
    w4: { target: 'Saw bolıń', pron: 'saw bo-lıñ', uzbek: 'Xayr / Omon bo\'ling' }
  },
  arabic: {
    w1: { target: 'مرحباً', pron: 'mar-ha-ban', uzbek: 'Salom / Marhabo' },
    w2: { target: 'صباح الخير', pron: 'sa-ba-hul xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'شكراً', pron: 'shuk-ran', uzbek: 'Rahmat / Tashakkur' },
    w4: { target: 'مع السلامة', pron: 'ma-as-sa-la-ma', uzbek: 'Xayr / Salomat bo\'ling' }
  },
  french: {
    w1: { target: 'Bonjour', pron: 'bon-jur', uzbek: 'Salom / Xayrli kun' },
    w2: { target: 'Bon matin', pron: 'bon ma-ten', uzbek: 'Xayrli tong' },
    w3: { target: 'Merci', pron: 'mer-si', uzbek: 'Rahmat' },
    w4: { target: 'Au revoir', pron: 'o re-vwar', uzbek: 'Ko\'rishguncha xayr' }
  },
  chinese: {
    w1: { target: '你好', pron: 'ni hao', uzbek: 'Salom' },
    w2: { target: '早上好', pron: 'zao shang hao', uzbek: 'Xayrli tong' },
    w3: { target: '谢谢', pron: 'xie xie', uzbek: 'Rahmat' },
    w4: { target: '再见', pron: 'zai jian', uzbek: 'Ko\'rishguncha' }
  },
  hindi: {
    w1: { target: 'नमस्ते', pron: 'na-mas-te', uzbek: 'Salom / Namaste' },
    w2: { target: 'शुभ प्रभात', pron: 'shubh pra-bhat', uzbek: 'Xayrli tong' },
    w3: { target: 'धन्यवाद', pron: 'dhan-ya-vaad', uzbek: 'Rahmat / Tashakkur' },
    w4: { target: 'अलविदा', pron: 'al-vi-daa', uzbek: 'Xayr' }
  },
  italian: {
    w1: { target: 'Ciao', pron: 'chao', uzbek: 'Salom' },
    w2: { target: 'Buongiorno', pron: 'bwon-jor-no', uzbek: 'Xayrli tong / Xayrli kun' },
    w3: { target: 'Grazie', pron: 'grat-sye', uzbek: 'Rahmat' },
    w4: { target: 'Arrivederci', pron: 'ar-ri-ve-der-chi', uzbek: 'Ko\'rishguncha' }
  },
  persian: {
    w1: { target: 'سلام', pron: 'sa-lom', uzbek: 'Salom' },
    w2: { target: 'صبح بخیر', pron: 'subh ba-xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'متشکرم', pron: 'muta-shak-ki-ram', uzbek: 'Rahmat / Minnatdorman' },
    w4: { target: 'خداحافظ', pron: 'xu-do-ho-fiz', uzbek: 'Xudo panohida bo\'ling / Xayr' }
  },
  vietnamese: {
    w1: { target: 'Xin chào', pron: 'sin chao', uzbek: 'Salom' },
    w2: { target: 'Chào buổi sáng', pron: 'chao buoy sang', uzbek: 'Xayrli tong' },
    w3: { target: 'Cảm ơn', pron: 'kam on', uzbek: 'Rahmat' },
    w4: { target: 'Tạm biệt', pron: 'tam biyet', uzbek: 'Xayr' }
  },
  urdu: {
    w1: { target: 'السلام علیکم', pron: 'as-sa-lam a-lay-kum', uzbek: 'Assalomu alaykum' },
    w2: { target: 'صبح بخیر', pron: 'subh ba-xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'شکریہ', pron: 'shuk-ri-ya', uzbek: 'Rahmat' },
    w4: { target: 'خدا حافظ', pron: 'xu-da ha-fiz', uzbek: 'Xayr' }
  },
  azerbaijani: {
    w1: { target: 'Salam', pron: 'sa-lam', uzbek: 'Salom' },
    w2: { target: 'Sabahınız xeyir', pron: 'sa-ba-hı-nız xeyr', uzbek: 'Xayrli tong' },
    w3: { target: 'Təşəkkür edirəm', pron: 'ta-shak-kur e-di-ram', uzbek: 'Rahmat / Minnatdorman' },
    w4: { target: 'Sağ olun', pron: 'sağ o-lun', uzbek: 'Sog\' bo\'ling / Xayr' }
  },
  dari: {
    w1: { target: 'سلام', pron: 'sa-lom', uzbek: 'Salom' },
    w2: { target: 'صبح بخیر', pron: 'subh ba-xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'تشکر', pron: 'ta-shak-kur', uzbek: 'Rahmat' },
    w4: { target: 'به امید دیدار', pron: 'ba u-mi-di di-dor', uzbek: 'Ko\'rishguncha' }
  },
  polish: {
    w1: { target: 'Cześć', pron: 'cheshch', uzbek: 'Salom' },
    w2: { target: 'Dzień dobry', pron: 'jyen dob-rı', uzbek: 'Xayrli kun / Xayrli tong' },
    w3: { target: 'Dziękuję', pron: 'jyen-ku-ye', uzbek: 'Rahmat' },
    w4: { target: 'Do widzenia', pron: 'do vi-dze-nya', uzbek: 'Ko\'rishguncha xayr' }
  },
  greek: {
    w1: { target: 'Γεια σας', pron: 'ya sas', uzbek: 'Salom' },
    w2: { target: 'Καλημέρα', pron: 'ka-li-me-ra', uzbek: 'Xayrli tong' },
    w3: { target: 'Ευχαριστώ', pron: 'ef-xa-ri-sto', uzbek: 'Rahmat' },
    w4: { target: 'Αντίο', pron: 'an-di-o', uzbek: 'Xayr' }
  },
  japanese: {
    w1: { target: 'こんにちは', pron: 'kon-ni-chi-wa', uzbek: 'Salom / Xayrli kun' },
    w2: { target: 'おはようございます', pron: 'o-ha-yo go-zai-mas', uzbek: 'Xayrli tong' },
    w3: { target: 'ありがとうございます', pron: 'a-ri-ga-to go-zai-mas', uzbek: 'Katta rahmat' },
    w4: { target: 'さようなら', pron: 'sa-yo-na-ra', uzbek: 'Xayr' }
  },
  bosnian: {
    w1: { target: 'Zdravo', pron: 'zdra-vo', uzbek: 'Salom' },
    w2: { target: 'Dobro jutro', pron: 'dob-ro yu-tro', uzbek: 'Xayrli tong' },
    w3: { target: 'Hvala', pron: 'hva-la', uzbek: 'Rahmat' },
    w4: { target: 'Doviđenja', pron: 'do-vi-jen-ya', uzbek: 'Ko\'rishguncha' }
  },
  tajik: {
    w1: { target: 'Салом', pron: 'sa-lom', uzbek: 'Salom' },
    w2: { target: 'Субҳ ба хайр', pron: 'subh ba xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'Ташаккур', pron: 'ta-shak-kur', uzbek: 'Rahmat' },
    w4: { target: 'Хайр', pron: 'xayr', uzbek: 'Xayr' }
  },
  kyrgyz: {
    w1: { target: 'Саламатсызбы', pron: 'sa-la-mat-sız-bı', uzbek: 'Assalomu alaykum' },
    w2: { target: 'Кутман таң', pron: 'kut-man tañ', uzbek: 'Xayrli tong' },
    w3: { target: 'Рахмат', pron: 'rax-mat', uzbek: 'Rahmat' },
    w4: { target: 'Кош болуңуз', pron: 'kosh bo-lu-ñuz', uzbek: 'Xush qoling / Xayr' }
  },
  turkmen: {
    w1: { target: 'Salam', pron: 'sa-lam', uzbek: 'Salom' },
    w2: { target: 'Ertiriňiz haýyrly bolsun', pron: 'er-ti-ri-ñiz hayr-lı bol-sun', uzbek: 'Xayrli tong' },
    w3: { target: 'Sag boluň', pron: 'sag bo-luñ', uzbek: 'Rahmat / Sog\' bo\'ling' },
    w4: { target: 'Hoş galyň', pron: 'hosh ga-lıñ', uzbek: 'Xush qoling' }
  },
  portuguese: {
    w1: { target: 'Olá', pron: 'o-la', uzbek: 'Salom' },
    w2: { target: 'Bom dia', pron: 'bon ji-a', uzbek: 'Xayrli tong' },
    w3: { target: 'Obrigado', pron: 'o-bri-ga-du', uzbek: 'Rahmat' },
    w4: { target: 'Adeus', pron: 'a-de-us', uzbek: 'Xayr' }
  },
  dutch: {
    w1: { target: 'Hallo', pron: 'hal-lo', uzbek: 'Salom' },
    w2: { target: 'Goedemorgen', pron: 'gu-de-mor-xen', uzbek: 'Xayrli tong' },
    w3: { target: 'Dank je', pron: 'dank ye', uzbek: 'Rahmat' },
    w4: { target: 'Tot ziens', pron: 'tot zins', uzbek: 'Ko\'rishguncha' }
  },
  swedish: {
    w1: { target: 'Hej', pron: 'hey', uzbek: 'Salom' },
    w2: { target: 'God morgon', pron: 'gud mor-ron', uzbek: 'Xayrli tong' },
    w3: { target: 'Tack', pron: 'tak', uzbek: 'Rahmat' },
    w4: { target: 'Hej då', pron: 'hey do', uzbek: 'Xayr' }
  },
  norwegian: {
    w1: { target: 'Hei', pron: 'hey', uzbek: 'Salom' },
    w2: { target: 'God morgen', pron: 'gu mor-en', uzbek: 'Xayrli tong' },
    w3: { target: 'Takk', pron: 'tak', uzbek: 'Rahmat' },
    w4: { target: 'Ha det', pron: 'ha de', uzbek: 'Xayr' }
  },
  danish: {
    w1: { target: 'Hej', pron: 'hay', uzbek: 'Salom' },
    w2: { target: 'Godmorgen', pron: 'go-mor-n', uzbek: 'Xayrli tong' },
    w3: { target: 'Tak', pron: 'tak', uzbek: 'Rahmat' },
    w4: { target: 'Farvel', pron: 'fa-vel', uzbek: 'Xayr' }
  },
  finnish: {
    w1: { target: 'Hei', pron: 'hey', uzbek: 'Salom' },
    w2: { target: 'Hyvää huomenta', pron: 'hyu-va huo-men-ta', uzbek: 'Xayrli tong' },
    w3: { target: 'Kiitos', pron: 'kii-tos', uzbek: 'Rahmat' },
    w4: { target: 'Näkemiin', pron: 'na-ke-miin', uzbek: 'Ko\'rishguncha' }
  },
  hungarian: {
    w1: { target: 'Szia', pron: 'si-ya', uzbek: 'Salom' },
    w2: { target: 'Jó reggelt', pron: 'yo reg-gelt', uzbek: 'Xayrli tong' },
    w3: { target: 'Köszönöm', pron: 'ko-so-nom', uzbek: 'Rahmat' },
    w4: { target: 'Viszlát', pron: 'vis-lat', uzbek: 'Ko\'rishguncha' }
  },
  romanian: {
    w1: { target: 'Bună', pron: 'bu-na', uzbek: 'Salom' },
    w2: { target: 'Bună dimineața', pron: 'bu-na di-mi-nea-tsa', uzbek: 'Xayrli tong' },
    w3: { target: 'Mulțumesc', pron: 'mul-tsu-mesk', uzbek: 'Rahmat' },
    w4: { target: 'La revedere', pron: 'la re-ve-de-re', uzbek: 'Ko\'rishguncha' }
  },
  ukrainian: {
    w1: { target: 'Привіт', pron: 'pri-vit', uzbek: 'Salom' },
    w2: { target: 'Доброго ранку', pron: 'dob-ro-ho ran-ku', uzbek: 'Xayrli tong' },
    w3: { target: 'Дякую', pron: 'dya-ku-yu', uzbek: 'Rahmat' },
    w4: { target: 'До побачення', pron: 'do po-ba-chen-nya', uzbek: 'Ko\'rishguncha' }
  },
  czech: {
    w1: { target: 'Ahoj', pron: 'a-hoy', uzbek: 'Salom' },
    w2: { target: 'Dobré ráno', pron: 'dob-re ra-no', uzbek: 'Xayrli tong' },
    w3: { target: 'Děkuji', pron: 'dye-ku-yi', uzbek: 'Rahmat' },
    w4: { target: 'Na shledanou', pron: 'na sxle-da-now', uzbek: 'Ko\'rishguncha' }
  },
  bulgarian: {
    w1: { target: 'Здравейте', pron: 'zdra-vey-te', uzbek: 'Assalomu alaykum' },
    w2: { target: 'Добро утро', pron: 'dob-ro ut-ro', uzbek: 'Xayrli tong' },
    w3: { target: 'Благодаря', pron: 'bla-go-da-rya', uzbek: 'Rahmat' },
    w4: { target: 'Довиждане', pron: 'do-vij-da-ne', uzbek: 'Ko\'rishguncha' }
  },
  serbian: {
    w1: { target: 'Здраво', pron: 'zdra-vo', uzbek: 'Salom' },
    w2: { target: 'Добро јутро', pron: 'dob-ro yu-tro', uzbek: 'Xayrli tong' },
    w3: { target: 'Хвала', pron: 'hva-la', uzbek: 'Rahmat' },
    w4: { target: 'Довиђења', pron: 'do-vi-jen-ya', uzbek: 'Ko\'rishguncha' }
  },
  croatian: {
    w1: { target: 'Bok', pron: 'bok', uzbek: 'Salom' },
    w2: { target: 'Dobro jutro', pron: 'dob-ro yu-tro', uzbek: 'Xayrli tong' },
    w3: { target: 'Hvala', pron: 'hva-la', uzbek: 'Rahmat' },
    w4: { target: 'Doviđenja', pron: 'do-vi-jen-ya', uzbek: 'Ko\'rishguncha' }
  },
  slovak: {
    w1: { target: 'Ahoj', pron: 'a-hoy', uzbek: 'Salom' },
    w2: { target: 'Dobré ráno', pron: 'dob-re ra-no', uzbek: 'Xayrli tong' },
    w3: { target: 'Ďakujem', pron: 'dya-ku-yem', uzbek: 'Rahmat' },
    w4: { target: 'Do videnia', pron: 'do vi-den-ya', uzbek: 'Ko\'rishguncha' }
  },
  slovenian: {
    w1: { target: 'Živjo', pron: 'jiv-yo', uzbek: 'Salom' },
    w2: { target: 'Dobro jutro', pron: 'dob-ro yu-tro', uzbek: 'Xayrli tong' },
    w3: { target: 'Hvala', pron: 'hva-la', uzbek: 'Rahmat' },
    w4: { target: 'Nasvidenje', pron: 'nas-vi-den-ye', uzbek: 'Ko\'rishguncha' }
  },
  lithuanian: {
    w1: { target: 'Labas', pron: 'la-bas', uzbek: 'Salom' },
    w2: { target: 'Labas rytas', pron: 'la-bas rı-tas', uzbek: 'Xayrli tong' },
    w3: { target: 'Ačiū', pron: 'a-chu', uzbek: 'Rahmat' },
    w4: { target: 'Viso gero', pron: 'vi-so ge-ro', uzbek: 'Xayr' }
  },
  latvian: {
    w1: { target: 'Sveiki', pron: 'svey-ki', uzbek: 'Salom' },
    w2: { target: 'Labrīt', pron: 'lab-riit', uzbek: 'Xayrli tong' },
    w3: { target: 'Paldies', pron: 'pal-dyes', uzbek: 'Rahmat' },
    w4: { target: 'Uz redzēšanos', pron: 'uz red-zee-sha-nos', uzbek: 'Ko\'rishguncha' }
  },
  estonian: {
    w1: { target: 'Tere', pron: 'te-re', uzbek: 'Salom' },
    w2: { target: 'Tere hommikust', pron: 'te-re hom-mi-kust', uzbek: 'Xayrli tong' },
    w3: { target: 'Tänan', pron: 'ta-nan', uzbek: 'Rahmat' },
    w4: { target: 'Head aega', pron: 'head ay-ga', uzbek: 'Xayr' }
  },
  indonesian: {
    w1: { target: 'Halo', pron: 'ha-lo', uzbek: 'Salom' },
    w2: { target: 'Selamat pagi', pron: 'se-la-mat pa-gi', uzbek: 'Xayrli tong' },
    w3: { target: 'Terima kasih', pron: 'te-ri-ma ka-sih', uzbek: 'Rahmat' },
    w4: { target: 'Sampai jumpa', pron: 'sam-pay jum-pa', uzbek: 'Ko\'rishguncha' }
  },
  malay: {
    w1: { target: 'Helo', pron: 'he-lo', uzbek: 'Salom' },
    w2: { target: 'Selamat pagi', pron: 'se-la-mat pa-gi', uzbek: 'Xayrli tong' },
    w3: { target: 'Terima kasih', pron: 'te-ri-ma ka-sih', uzbek: 'Rahmat' },
    w4: { target: 'Selamat tinggal', pron: 'se-la-mat ting-gal', uzbek: 'Xayr' }
  },
  thai: {
    w1: { target: 'สวัสดี', pron: 'sa-wat-dee', uzbek: 'Salom' },
    w2: { target: 'อรุณสวัสดิ์', pron: 'a-run sa-wat', uzbek: 'Xayrli tong' },
    w3: { target: 'ขอบคุณ', pron: 'khop khun', uzbek: 'Rahmat' },
    w4: { target: 'ลาก่อน', pron: 'laa gon', uzbek: 'Xayr' }
  },
  filipino: {
    w1: { target: 'Kamusta', pron: 'ka-mus-ta', uzbek: 'Salom / Qandaysiz' },
    w2: { target: 'Magandang umaga', pron: 'ma-gan-dang u-ma-ga', uzbek: 'Xayrli tong' },
    w3: { target: 'Salamat', pron: 'sa-la-mat', uzbek: 'Rahmat' },
    w4: { target: 'Paalam', pron: 'pa-a-lam', uzbek: 'Xayr' }
  },
  burmese: {
    w1: { target: 'မင်္ဂလာပါ', pron: 'min-ga-la-ba', uzbek: 'Salom' },
    w2: { target: 'မင်္ဂလာနံနက်ခင်းပါ', pron: 'min-ga-la nan-net-khin-ba', uzbek: 'Xayrli tong' },
    w3: { target: 'ကျေးဇူးတင်ပါတယ်', pron: 'kye-zu tin-ba-de', uzbek: 'Rahmat' },
    w4: { target: 'နှုတ်ဆက်ပါတယ်', pron: 'hnout-set-ba-de', uzbek: 'Xayr' }
  },
  khmer: {
    w1: { target: 'សួស្តី', pron: 'suos-dey', uzbek: 'Salom' },
    w2: { target: 'អរុណសួស្តី', pron: 'a-run suos-dey', uzbek: 'Xayrli tong' },
    w3: { target: 'អរគុណ', pron: 'or-kun', uzbek: 'Rahmat' },
    w4: { target: 'លាហើយ', pron: 'lea-hey', uzbek: 'Xayr' }
  },
  mongolian: {
    w1: { target: 'Сайн байна уу', pron: 'sain bai-na oo', uzbek: 'Salom' },
    w2: { target: 'Өглөөний мэнд', pron: 'og-loo-ni mend', uzbek: 'Xayrli tong' },
    w3: { target: 'Баярлалаа', pron: 'ba-yar-la-laa', uzbek: 'Rahmat' },
    w4: { target: 'Баяртай', pron: 'ba-yar-tay', uzbek: 'Xayr' }
  },
  irish: {
    w1: { target: 'Dia duit', pron: 'di-a gvich', uzbek: 'Salom' },
    w2: { target: 'Maidin mhaith', pron: 'maj-in vah', uzbek: 'Xayrli tong' },
    w3: { target: 'Go raibh maith agat', pron: 'go rev mah a-gut', uzbek: 'Rahmat' },
    w4: { target: 'Slán', pron: 'slawn', uzbek: 'Xayr' }
  },
  icelandic: {
    w1: { target: 'Halló', pron: 'hal-lo', uzbek: 'Salom' },
    w2: { target: 'Góðan daginn', pron: 'go-than dai-in', uzbek: 'Xayrli tong' },
    w3: { target: 'Takk', pron: 'tahk', uzbek: 'Rahmat' },
    w4: { target: 'Bless', pron: 'bles', uzbek: 'Xayr' }
  },
  albanian: {
    w1: { target: 'Përshëndetje', pron: 'per-shen-det-ye', uzbek: 'Salom' },
    w2: { target: 'Mirëmëngjes', pron: 'mi-re-meng-yes', uzbek: 'Xayrli tong' },
    w3: { target: 'Faleminderit', pron: 'fa-le-min-de-rit', uzbek: 'Rahmat' },
    w4: { target: 'Mirupafshim', pron: 'mi-ru-paf-shim', uzbek: 'Ko\'rishguncha' }
  },
  georgian: {
    w1: { target: 'გამარჯობა', pron: 'ga-mar-jo-ba', uzbek: 'Salom' },
    w2: { target: 'დილა მშვიდობისა', pron: 'di-la mshvi-do-bi-sa', uzbek: 'Xayrli tong' },
    w3: { target: 'გმადლობთ', pron: 'gmad-lobt', uzbek: 'Rahmat' },
    w4: { target: 'ნახვამდის', pron: 'nax-vam-dis', uzbek: 'Ko\'rishguncha' }
  },
  armenian: {
    w1: { target: 'Բարև', pron: 'ba-rev', uzbek: 'Salom' },
    w2: { target: 'Բարի լույս', pron: 'ba-ri luys', uzbek: 'Xayrli tong' },
    w3: { target: 'Շնորհակալություն', pron: 'shnor-ha-ka-lut-yun', uzbek: 'Rahmat' },
    w4: { target: 'Ցտեսություն', pron: 'ts-te-sut-yun', uzbek: 'Ko\'rishguncha' }
  },
  swahili: {
    w1: { target: 'Hujambo', pron: 'hu-jam-bo', uzbek: 'Salom' },
    w2: { target: 'Habari za asubuhi', pron: 'ha-ba-ri za a-su-bu-hi', uzbek: 'Xayrli tong' },
    w3: { target: 'Asante', pron: 'a-san-te', uzbek: 'Rahmat' },
    w4: { target: 'Kwaheri', pron: 'kwa-he-ri', uzbek: 'Xayr' }
  },
  afrikaans: {
    w1: { target: 'Hallo', pron: 'hal-lo', uzbek: 'Salom' },
    w2: { target: 'Goeiemôre', pron: 'xuy-e-mo-re', uzbek: 'Xayrli tong' },
    w3: { target: 'Dankie', pron: 'dang-ki', uzbek: 'Rahmat' },
    w4: { target: 'Totsiens', pron: 'tot-sins', uzbek: 'Ko\'rishguncha' }
  },
  amharic: {
    w1: { target: 'ሰላም', pron: 'se-lam', uzbek: 'Salom' },
    w2: { target: 'እንደምን አደሩ', pron: 'en-de-min a-de-ru', uzbek: 'Xayrli tong' },
    w3: { target: 'አመሰግናለሁ', pron: 'a-me-seg-na-le-hu', uzbek: 'Rahmat' },
    w4: { target: 'ደህና ሁኑ', pron: 'deh-na hu-nu', uzbek: 'Xayr' }
  },
  yoruba: {
    w1: { target: 'Bawo', pron: 'ba-wo', uzbek: 'Salom' },
    w2: { target: 'E kaaro', pron: 'e kaa-ro', uzbek: 'Xayrli tong' },
    w3: { target: 'E se', pron: 'e shay', uzbek: 'Rahmat' },
    w4: { target: 'O dabo', pron: 'o da-bo', uzbek: 'Xayr' }
  },
  zulu: {
    w1: { target: 'Sawubona', pron: 'sa-wu-bo-na', uzbek: 'Salom' },
    w2: { target: 'Sawubona ekuseni', pron: 'sa-wu-bo-na e-ku-se-ni', uzbek: 'Xayrli tong' },
    w3: { target: 'Ngiyabonga', pron: 'ngi-ya-bon-ga', uzbek: 'Rahmat' },
    w4: { target: 'Sala kahle', pron: 'sa-la kah-le', uzbek: 'Yaxshi qoling' }
  },
  hebrew: {
    w1: { target: 'שלום', pron: 'sha-lom', uzbek: 'Salom' },
    w2: { target: 'בוקר טוב', pron: 'bo-ker tov', uzbek: 'Xayrli tong' },
    w3: { target: 'תודה', pron: 'to-da', uzbek: 'Rahmat' },
    w4: { target: 'להתראות', pron: 'le-hit-ra-ot', uzbek: 'Ko\'rishguncha' }
  },
  tamil: {
    w1: { target: 'வணக்கம்', pron: 'va-nak-kam', uzbek: 'Salom' },
    w2: { target: 'காலை வணக்கம்', pron: 'kaa-lay va-nak-kam', uzbek: 'Xayrli tong' },
    w3: { target: 'நன்றி', pron: 'nan-dri', uzbek: 'Rahmat' },
    w4: { target: 'விடைபெறுகிறேன்', pron: 'vi-day-pe-ru-gi-ren', uzbek: 'Xayr' }
  },
  telugu: {
    w1: { target: 'నమస్కారం', pron: 'na-mas-kaa-ram', uzbek: 'Salom' },
    w2: { target: 'శుభోదయం', pron: 'shu-bho-da-yam', uzbek: 'Xayrli tong' },
    w3: { target: 'ధన్యవాదాలు', pron: 'dhan-ya-vaa-daa-lu', uzbek: 'Rahmat' },
    w4: { target: 'వీడ్కోలు', pron: 'veed-ko-lu', uzbek: 'Xayr' }
  },
  marathi: {
    w1: { target: 'नमस्कार', pron: 'na-mas-kaar', uzbek: 'Salom' },
    w2: { target: 'शुभ प्रभात', pron: 'shubh pra-bhaat', uzbek: 'Xayrli tong' },
    w3: { target: 'धन्यवाद', pron: 'dhan-ya-vaad', uzbek: 'Rahmat' },
    w4: { target: 'निरोप', pron: 'ni-rop', uzbek: 'Xayr' }
  },
  gujarati: {
    w1: { target: 'નમસ્તે', pron: 'na-mas-te', uzbek: 'Salom' },
    w2: { target: 'સુપ્રભાત', pron: 'su-pra-bhaat', uzbek: 'Xayrli tong' },
    w3: { target: 'આભાર', pron: 'aa-bhaar', uzbek: 'Rahmat' },
    w4: { target: 'આવજો', pron: 'aav-jo', uzbek: 'Xayr' }
  },
  nepali: {
    w1: { target: 'नमस्ते', pron: 'na-mas-te', uzbek: 'Salom' },
    w2: { target: 'शुभ प्रभात', pron: 'shubh pra-bhaat', uzbek: 'Xayrli tong' },
    w3: { target: 'धन्यवाद', pron: 'dhan-ya-baad', uzbek: 'Rahmat' },
    w4: { target: 'बिदा', pron: 'bi-daa', uzbek: 'Xayr' }
  },
  sinhala: {
    w1: { target: 'ආයුබෝවන්', pron: 'aa-yu-bo-van', uzbek: 'Assalomu alaykum' },
    w2: { target: 'සුභ උදෑසනක්', pron: 'su-bha u-dae-sa-nak', uzbek: 'Xayrli tong' },
    w3: { target: 'ස්තූතියි', pron: 'sthu-thi-yi', uzbek: 'Rahmat' },
    w4: { target: 'සමුගනිමු', pron: 'sa-mu-ga-ni-mu', uzbek: 'Xayr' }
  },
  catalan: {
    w1: { target: 'Hola', pron: 'o-la', uzbek: 'Salom' },
    w2: { target: 'Bon dia', pron: 'bon di-a', uzbek: 'Xayrli tong' },
    w3: { target: 'Gràcies', pron: 'gra-si-es', uzbek: 'Rahmat' },
    w4: { target: 'Adéu', pron: 'a-deu', uzbek: 'Xayr' }
  },
  kurdish: {
    w1: { target: 'Silav', pron: 'si-lav', uzbek: 'Salom' },
    w2: { target: 'Beyanî baş', pron: 'be-ya-ni bash', uzbek: 'Xayrli tong' },
    w3: { target: 'Spas', pron: 'spas', uzbek: 'Rahmat' },
    w4: { target: 'Bi xatirê te', pron: 'bi xa-ti-re te', uzbek: 'Xayr' }
  },
  pashto: {
    w1: { target: 'سلام', pron: 'sa-lom', uzbek: 'Salom' },
    w2: { target: 'سهار په خیر', pron: 'sa-har pa xayr', uzbek: 'Xayrli tong' },
    w3: { target: 'مننه', pron: 'ma-na-na', uzbek: 'Rahmat' },
    w4: { target: 'خدای پامان', pron: 'xu-day pa-mon', uzbek: 'Xayr' }
  },
  bengali: {
    w1: { target: 'হ্যালো', pron: 'hya-lo', uzbek: 'Salom' },
    w2: { target: 'সুপ্রভাত', pron: 'su-pro-bhat', uzbek: 'Xayrli tong' },
    w3: { target: 'ধন্যবাদ', pron: 'dhon-no-bad', uzbek: 'Rahmat' },
    w4: { target: 'বিদায়', pron: 'bi-day', uzbek: 'Xayr' }
  },
  punjabi: {
    w1: { target: 'ਸਤਿ ਸ਼੍ਰੀ ਅਕਾਲ', pron: 'sat shri a-kal', uzbek: 'Salom' },
    w2: { target: 'ਸ਼ੁਭ ਸਵੇਰ', pron: 'shubh sa-ver', uzbek: 'Xayrli tong' },
    w3: { target: 'ਧੰਨਵਾਦ', pron: 'dhan-vaad', uzbek: 'Rahmat' },
    w4: { target: 'ਅਲਵਿਦਾ', pron: 'al-vi-daa', uzbek: 'Xayr' }
  },
  tatar: {
    w1: { target: 'Сәлам', pron: 'sa-lam', uzbek: 'Salom' },
    w2: { target: 'Хәерле иртә', pron: 'xa-yer-le ir-te', uzbek: 'Xayrli tong' },
    w3: { target: 'Рәхмәт', pron: 'rax-mat', uzbek: 'Rahmat' },
    w4: { target: 'Сау булыгыз', pron: 'saw bu-lı-gız', uzbek: 'Sog\' bo\'ling / Xayr' }
  },
  bashkir: {
    w1: { target: 'Сәләм', pron: 'sa-lam', uzbek: 'Salom' },
    w2: { target: 'Хәйерле иртә', pron: 'xa-yer-le ir-te', uzbek: 'Xayrli tong' },
    w3: { target: 'Рәхмәт', pron: 'rax-mat', uzbek: 'Rahmat' },
    w4: { target: 'Һау булығыҙ', pron: 'haw bu-lı-gız', uzbek: 'Xayr' }
  },
  uyghur: {
    w1: { target: 'ئەسسالامۇ ئەلەيكۇم', pron: 'as-sa-la-mu a-lay-kum', uzbek: 'Assalomu alaykum' },
    w2: { target: 'خەيرلىك ئەتىگەن', pron: 'xayr-lik a-ti-gan', uzbek: 'Xayrli tong' },
    w3: { target: 'رەھمەت', pron: 'rax-mat', uzbek: 'Rahmat' },
    w4: { target: 'خەير-خوش', pron: 'xayr-xosh', uzbek: 'Xayr' }
  },
  macedonian: {
    w1: { target: 'Здраво', pron: 'zdra-vo', uzbek: 'Salom' },
    w2: { target: 'Добро утро', pron: 'dob-ro ut-ro', uzbek: 'Xayrli tong' },
    w3: { target: 'Благодарам', pron: 'bla-go-da-ram', uzbek: 'Rahmat' },
    w4: { target: 'Довидување', pron: 'do-vi-du-van-ye', uzbek: 'Ko\'rishguncha' }
  },
  belarusian: {
    w1: { target: 'Прывітанне', pron: 'prı-vi-tan-nye', uzbek: 'Salom' },
    w2: { target: 'Добрай раніцы', pron: 'dob-ray ra-ni-tsı', uzbek: 'Xayrli tong' },
    w3: { target: 'Дзякуй', pron: 'dzya-kuy', uzbek: 'Rahmat' },
    w4: { target: 'Да пабачэння', pron: 'da pa-ba-chen-nya', uzbek: 'Ko\'rishguncha' }
  }
};

module.exports = { AUTHENTIC_GREETINGS };
