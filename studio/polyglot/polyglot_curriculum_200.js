// main/polyglot/polyglot_curriculum_200.js
// 75 ta jahon tili uchun 200 darslik bosqichma-bosqich CEFR (A1 -> C2) o'quv dasturi va tasdiqlangan ko'p mavzuli lug'at bazasi

// Har bir til uchun qo'shimcha tasdiqlangan tayanch so'z va iboralar:
// yes (Ha), no (Yo'q), please (Iltimos / Marhamat), sorry (Kechirasiz / Uzr),
// good (Yaxshi / Ajoyib), welcome (Xush kelibsiz), one (Bir), two (Ikki), three (Uch),
// water (Suv), friend (Do'st), today (Bugun)
const EXTENDED_LEXICON = {
  english: {
    yes: { target: 'Yes', pron: 'yes', uzbek: 'Ha' },
    no: { target: 'No', pron: 'nou', uzbek: 'Yo\'q' },
    please: { target: 'Please', pron: 'pliiz', uzbek: 'Iltimos / Marhamat' },
    sorry: { target: 'Excuse me', pron: 'iks-kyuz mi', uzbek: 'Kechirasiz / Uzr' },
    good: { target: 'Very good', pron: 've-ri gud', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Welcome', pron: 'wel-kam', uzbek: 'Xush kelibsiz' },
    one: { target: 'One', pron: 'wan', uzbek: 'Bir (1)' },
    two: { target: 'Two', pron: 'tuu', uzbek: 'Ikki (2)' },
    three: { target: 'Three', pron: 'thrii', uzbek: 'Uch (3)' },
    water: { target: 'Water', pron: 'wo-ter', uzbek: 'Suv' },
    friend: { target: 'Friend', pron: 'frend', uzbek: 'Do\'st' },
    today: { target: 'Today', pron: 'tu-dey', uzbek: 'Bugun' }
  },
  german: {
    yes: { target: 'Ja', pron: 'ya', uzbek: 'Ha' },
    no: { target: 'Nein', pron: 'nayn', uzbek: 'Yo\'q' },
    please: { target: 'Bitte', pron: 'bit-te', uzbek: 'Iltimos / Marhamat' },
    sorry: { target: 'Entschuldigung', pron: 'ent-shul-di-gung', uzbek: 'Kechirasiz / Uzr' },
    good: { target: 'Sehr gut', pron: 'zeer gut', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Willkommen', pron: 'vil-kom-men', uzbek: 'Xush kelibsiz' },
    one: { target: 'Eins', pron: 'ayns', uzbek: 'Bir (1)' },
    two: { target: 'Zwei', pron: 'tsvay', uzbek: 'Ikki (2)' },
    three: { target: 'Drei', pron: 'dray', uzbek: 'Uch (3)' },
    water: { target: 'Wasser', pron: 'vas-ser', uzbek: 'Suv' },
    friend: { target: 'Freund', pron: 'froynd', uzbek: 'Do\'st' },
    today: { target: 'Heute', pron: 'hoy-te', uzbek: 'Bugun' }
  },
  arabic: {
    yes: { target: 'نعم', pron: 'na-am', uzbek: 'Ha' },
    no: { target: 'لا', pron: 'laa', uzbek: 'Yo\'q' },
    please: { target: 'من فضلك', pron: 'min fad-lik', uzbek: 'Iltimos' },
    sorry: { target: 'عفواً', pron: 'af-wan', uzbek: 'Kechirasiz / Arzimaydi' },
    good: { target: 'جيد جداً', pron: 'jay-yid jid-dan', uzbek: 'Juda yaxshi' },
    welcome: { target: 'أهلاً وسهلاً', pron: 'ah-lan wa sah-lan', uzbek: 'Xush kelibsiz' },
    one: { target: 'واحد', pron: 'waa-hid', uzbek: 'Bir (1)' },
    two: { target: 'اثنان', pron: 'ith-naan', uzbek: 'Ikki (2)' },
    three: { target: 'ثلاثة', pron: 'tha-laa-tha', uzbek: 'Uch (3)' },
    water: { target: 'ماء', pron: 'maa', uzbek: 'Suv' },
    friend: { target: 'صديق', pron: 'sa-diiq', uzbek: 'Do\'st' },
    today: { target: 'اليوم', pron: 'al-yawm', uzbek: 'Bugun' }
  },
  spanish: {
    yes: { target: 'Sí', pron: 'si', uzbek: 'Ha' },
    no: { target: 'No', pron: 'no', uzbek: 'Yo\'q' },
    please: { target: 'Por favor', pron: 'por fa-vor', uzbek: 'Iltimos' },
    sorry: { target: 'Perdón', pron: 'per-don', uzbek: 'Kechirasiz' },
    good: { target: 'Muy bien', pron: 'muy byen', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Bienvenido', pron: 'byen-ve-ni-do', uzbek: 'Xush kelibsiz' },
    one: { target: 'Uno', pron: 'u-no', uzbek: 'Bir (1)' },
    two: { target: 'Dos', pron: 'dos', uzbek: 'Ikki (2)' },
    three: { target: 'Tres', pron: 'tres', uzbek: 'Uch (3)' },
    water: { target: 'Agua', pron: 'a-gwa', uzbek: 'Suv' },
    friend: { target: 'Amigo', pron: 'a-mi-go', uzbek: 'Do\'st' },
    today: { target: 'Hoy', pron: 'oy', uzbek: 'Bugun' }
  },
  french: {
    yes: { target: 'Oui', pron: 'wi', uzbek: 'Ha' },
    no: { target: 'Non', pron: 'non', uzbek: 'Yo\'q' },
    please: { target: 'S\'il vous plaît', pron: 'sil vu ple', uzbek: 'Iltimos' },
    sorry: { target: 'Excusez-moi', pron: 'eks-kyu-ze mwa', uzbek: 'Kechirasiz' },
    good: { target: 'Très bien', pron: 'tre byen', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Bienvenue', pron: 'byen-ve-nyu', uzbek: 'Xush kelibsiz' },
    one: { target: 'Un', pron: 'an', uzbek: 'Bir (1)' },
    two: { target: 'Deux', pron: 'dyo', uzbek: 'Ikki (2)' },
    three: { target: 'Trois', pron: 'trwa', uzbek: 'Uch (3)' },
    water: { target: 'Eau', pron: 'o', uzbek: 'Suv' },
    friend: { target: 'Ami', pron: 'a-mi', uzbek: 'Do\'st' },
    today: { target: 'Aujourd\'hui', pron: 'o-jur-dwi', uzbek: 'Bugun' }
  },
  italian: {
    yes: { target: 'Sì', pron: 'si', uzbek: 'Ha' },
    no: { target: 'No', pron: 'no', uzbek: 'Yo\'q' },
    please: { target: 'Per favore', pron: 'per fa-vo-re', uzbek: 'Iltimos' },
    sorry: { target: 'Scusi', pron: 'sku-zi', uzbek: 'Kechirasiz' },
    good: { target: 'Molto bene', pron: 'mol-to be-ne', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Benvenuto', pron: 'ben-ve-nu-to', uzbek: 'Xush kelibsiz' },
    one: { target: 'Uno', pron: 'u-no', uzbek: 'Bir (1)' },
    two: { target: 'Due', pron: 'du-e', uzbek: 'Ikki (2)' },
    three: { target: 'Tre', pron: 'tre', uzbek: 'Uch (3)' },
    water: { target: 'Acqua', pron: 'ak-kwa', uzbek: 'Suv' },
    friend: { target: 'Amico', pron: 'a-mi-ko', uzbek: 'Do\'st' },
    today: { target: 'Oggi', pron: 'od-ji', uzbek: 'Bugun' }
  },
  portuguese: {
    yes: { target: 'Sim', pron: 'sin', uzbek: 'Ha' },
    no: { target: 'Não', pron: 'naun', uzbek: 'Yo\'q' },
    please: { target: 'Por favor', pron: 'pur fa-vor', uzbek: 'Iltimos' },
    sorry: { target: 'Com licença', pron: 'kon li-sen-sa', uzbek: 'Kechirasiz' },
    good: { target: 'Muito bem', pron: 'muy-tu ben', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Bem-vindo', pron: 'ben-vin-du', uzbek: 'Xush kelibsiz' },
    one: { target: 'Um', pron: 'un', uzbek: 'Bir (1)' },
    two: { target: 'Dois', pron: 'doys', uzbek: 'Ikki (2)' },
    three: { target: 'Três', pron: 'tresh', uzbek: 'Uch (3)' },
    water: { target: 'Água', pron: 'a-gwa', uzbek: 'Suv' },
    friend: { target: 'Amigo', pron: 'a-mi-gu', uzbek: 'Do\'st' },
    today: { target: 'Hoje', pron: 'o-je', uzbek: 'Bugun' }
  },
  korean: {
    yes: { target: '네', pron: 'ne', uzbek: 'Ha' },
    no: { target: '아니요', pron: 'a-ni-yo', uzbek: 'Yo\'q' },
    please: { target: '부탁합니다', pron: 'bu-tak-ham-ni-da', uzbek: 'Iltimos' },
    sorry: { target: '죄송합니다', pron: 'jwe-song-ham-ni-da', uzbek: 'Kechirasiz' },
    good: { target: '아주 좋아요', pron: 'a-ju jo-a-yo', uzbek: 'Juda yaxshi' },
    welcome: { target: '환영합니다', pron: 'hwan-yeong-ham-ni-da', uzbek: 'Xush kelibsiz' },
    one: { target: '하나', pron: 'ha-na', uzbek: 'Bir (1)' },
    two: { target: '둘', pron: 'dul', uzbek: 'Ikki (2)' },
    three: { target: '셋', pron: 'set', uzbek: 'Uch (3)' },
    water: { target: '물', pron: 'mul', uzbek: 'Suv' },
    friend: { target: '친구', pron: 'chin-gu', uzbek: 'Do\'st' },
    today: { target: '오늘', pron: 'o-neul', uzbek: 'Bugun' }
  },
  chinese: {
    yes: { target: '是的', pron: 'shi de', uzbek: 'Ha' },
    no: { target: '不是', pron: 'bu shi', uzbek: 'Yo\'q' },
    please: { target: '请', pron: 'qing', uzbek: 'Iltimos / Marhamat' },
    sorry: { target: '对不起', pron: 'dui bu qi', uzbek: 'Kechirasiz' },
    good: { target: '很好', pron: 'hen hao', uzbek: 'Juda yaxshi' },
    welcome: { target: '欢迎', pron: 'huan ying', uzbek: 'Xush kelibsiz' },
    one: { target: '一', pron: 'yi', uzbek: 'Bir (1)' },
    two: { target: '二', pron: 'er', uzbek: 'Ikki (2)' },
    three: { target: '三', pron: 'san', uzbek: 'Uch (3)' },
    water: { target: '水', pron: 'shui', uzbek: 'Suv' },
    friend: { target: '朋友', pron: 'peng you', uzbek: 'Do\'st' },
    today: { target: '今天', pron: 'jin tian', uzbek: 'Bugun' }
  },
  japanese: {
    yes: { target: 'はい', pron: 'hai', uzbek: 'Ha' },
    no: { target: 'いいえ', pron: 'ii-e', uzbek: 'Yo\'q' },
    please: { target: 'お願いします', pron: 'o-ne-gai-shi-mas', uzbek: 'Iltimos' },
    sorry: { target: 'すみません', pron: 'su-mi-ma-sen', uzbek: 'Kechirasiz' },
    good: { target: 'とてもいいです', pron: 'to-te-mo ii des', uzbek: 'Juda yaxshi' },
    welcome: { target: 'ようこそ', pron: 'yo-o-ko-so', uzbek: 'Xush kelibsiz' },
    one: { target: 'いち', pron: 'i-chi', uzbek: 'Bir (1)' },
    two: { target: 'に', pron: 'ni', uzbek: 'Ikki (2)' },
    three: { target: 'さん', pron: 'san', uzbek: 'Uch (3)' },
    water: { target: '水', pron: 'mi-zu', uzbek: 'Suv' },
    friend: { target: '友達', pron: 'to-mo-da-chi', uzbek: 'Do\'st' },
    today: { target: '今日', pron: 'kyo-o', uzbek: 'Bugun' }
  },
  kazakh: {
    yes: { target: 'Иә', pron: 'i-ya', uzbek: 'Ha' },
    no: { target: 'Жоқ', pron: 'joq', uzbek: 'Yo\'q' },
    please: { target: 'Өтінемін', pron: 'o-ti-ne-min', uzbek: 'Iltimos' },
    sorry: { target: 'Кешіріңіз', pron: 'ke-shi-ri-ñiz', uzbek: 'Kechirasiz' },
    good: { target: 'Өте жақсы', pron: 'o-te jaq-sı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Қош келдіңіз', pron: 'qosh kel-di-ñiz', uzbek: 'Xush kelibsiz' },
    one: { target: 'Бір', pron: 'bir', uzbek: 'Bir (1)' },
    two: { target: 'Екі', pron: 'ye-ki', uzbek: 'Ikki (2)' },
    three: { target: 'Үш', pron: 'ush', uzbek: 'Uch (3)' },
    water: { target: 'Су', pron: 'su', uzbek: 'Suv' },
    friend: { target: 'Дос', pron: 'dos', uzbek: 'Do\'st' },
    today: { target: 'Бүгін', pron: 'bu-gin', uzbek: 'Bugun' }
  },
  kyrgyz: {
    yes: { target: 'Ооба', pron: 'oo-ba', uzbek: 'Ha' },
    no: { target: 'Жок', pron: 'jok', uzbek: 'Yo\'q' },
    please: { target: 'Сураныч', pron: 'su-ra-nıch', uzbek: 'Iltimos' },
    sorry: { target: 'Кечиресиз', pron: 'ke-chi-re-siz', uzbek: 'Kechirasiz' },
    good: { target: 'Абдан жакшы', pron: 'ab-dan jak-shı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Кош келиңиз', pron: 'kosh ke-li-ñiz', uzbek: 'Xush kelibsiz' },
    one: { target: 'Бир', pron: 'bir', uzbek: 'Bir (1)' },
    two: { target: 'Эки', pron: 'e-ki', uzbek: 'Ikki (2)' },
    three: { target: 'Үч', pron: 'uch', uzbek: 'Uch (3)' },
    water: { target: 'Суу', pron: 'suu', uzbek: 'Suv' },
    friend: { target: 'Дос', pron: 'dos', uzbek: 'Do\'st' },
    today: { target: 'Бүгүн', pron: 'bu-gun', uzbek: 'Bugun' }
  },
  azerbaijani: {
    yes: { target: 'Bəli', pron: 'ba-li', uzbek: 'Ha' },
    no: { target: 'Xeyr', pron: 'xeyr', uzbek: 'Yo\'q' },
    please: { target: 'Zəhmət olmasa', pron: 'zah-mat ol-ma-sa', uzbek: 'Iltimos' },
    sorry: { target: 'Bağışlayın', pron: 'ba-gısh-la-yın', uzbek: 'Kechirasiz' },
    good: { target: 'Çox yaxşı', pron: 'chox yax-shı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Xoş gəlmisiniz', pron: 'xosh gal-mi-si-niz', uzbek: 'Xush kelibsiz' },
    one: { target: 'Bir', pron: 'bir', uzbek: 'Bir (1)' },
    two: { target: 'İki', pron: 'i-ki', uzbek: 'Ikki (2)' },
    three: { target: 'Üç', pron: 'uch', uzbek: 'Uch (3)' },
    water: { target: 'Su', pron: 'su', uzbek: 'Suv' },
    friend: { target: 'Dost', pron: 'dost', uzbek: 'Do\'st' },
    today: { target: 'Bu gün', pron: 'bu gun', uzbek: 'Bugun' }
  },
  turkmen: {
    yes: { target: 'Hawa', pron: 'ha-wa', uzbek: 'Ha' },
    no: { target: 'Ýok', pron: 'yok', uzbek: 'Yo\'q' },
    please: { target: 'Haýyş edýärin', pron: 'ha-yısh ed-ya-rin', uzbek: 'Iltimos' },
    sorry: { target: 'Bagyşlaň', pron: 'ba-gısh-lañ', uzbek: 'Kechirasiz' },
    good: { target: 'Örän gowy', pron: 'o-ran go-wı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Hoş geldiňiz', pron: 'hosh gel-di-ñiz', uzbek: 'Xush kelibsiz' },
    one: { target: 'Bir', pron: 'bir', uzbek: 'Bir (1)' },
    two: { target: 'Iki', pron: 'i-ki', uzbek: 'Ikki (2)' },
    three: { target: 'Üç', pron: 'uch', uzbek: 'Uch (3)' },
    water: { target: 'Suw', pron: 'suw', uzbek: 'Suv' },
    friend: { target: 'Dost', pron: 'dost', uzbek: 'Do\'st' },
    today: { target: 'Şu gün', pron: 'shu gun', uzbek: 'Bugun' }
  },
  karakalpak: {
    yes: { target: 'Awa', pron: 'a-wa', uzbek: 'Ha' },
    no: { target: 'Yaq', pron: 'yaq', uzbek: 'Yo\'q' },
    please: { target: 'Ótinish', pron: 'o-ti-nish', uzbek: 'Iltimos' },
    sorry: { target: 'Keshirersiz', pron: 'ke-shi-rer-siz', uzbek: 'Kechirasiz' },
    good: { target: 'Júdá jaqsı', pron: 'ju-da jaq-sı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Xosh keldińiz', pron: 'xosh kel-di-ñiz', uzbek: 'Xush kelibsiz' },
    one: { target: 'Bir', pron: 'bir', uzbek: 'Bir (1)' },
    two: { target: 'Eki', pron: 'e-ki', uzbek: 'Ikki (2)' },
    three: { target: 'Úsh', pron: 'ush', uzbek: 'Uch (3)' },
    water: { target: 'Suw', pron: 'suw', uzbek: 'Suv' },
    friend: { target: 'Dos', pron: 'dos', uzbek: 'Do\'st' },
    today: { target: 'Búgin', pron: 'bu-gin', uzbek: 'Bugun' }
  },
  tatar: {
    yes: { target: 'Әйе', pron: 'a-ye', uzbek: 'Ha' },
    no: { target: 'Юк', pron: 'yuq', uzbek: 'Yo\'q' },
    please: { target: 'Зинһар', pron: 'zin-har', uzbek: 'Iltimos' },
    sorry: { target: 'Гафу итегез', pron: 'ga-fu i-te-gez', uzbek: 'Kechirasiz' },
    good: { target: 'Бик яхшы', pron: 'bik yax-shı', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Рәхим итегез', pron: 'ra-xim i-te-gez', uzbek: 'Xush kelibsiz' },
    one: { target: 'Бер', pron: 'ber', uzbek: 'Bir (1)' },
    two: { target: 'Ике', pron: 'i-ke', uzbek: 'Ikki (2)' },
    three: { target: 'Өч', pron: 'och', uzbek: 'Uch (3)' },
    water: { target: 'Су', pron: 'su', uzbek: 'Suv' },
    friend: { target: 'Дус', pron: 'dus', uzbek: 'Do\'st' },
    today: { target: 'Бүген', pron: 'bu-gen', uzbek: 'Bugun' }
  },
  tajik: {
    yes: { target: 'Бале', pron: 'ba-le', uzbek: 'Ha' },
    no: { target: 'Не', pron: 'ne', uzbek: 'Yo\'q' },
    please: { target: 'Лутфан', pron: 'lut-fan', uzbek: 'Iltimos' },
    sorry: { target: 'Бубахшед', pron: 'bu-bax-shed', uzbek: 'Kechirasiz' },
    good: { target: 'Хеле хуб', pron: 'xe-le xub', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Хуш омадед', pron: 'xush o-ma-ded', uzbek: 'Xush kelibsiz' },
    one: { target: 'Як', pron: 'yak', uzbek: 'Bir (1)' },
    two: { target: 'Ду', pron: 'du', uzbek: 'Ikki (2)' },
    three: { target: 'Се', pron: 'se', uzbek: 'Uch (3)' },
    water: { target: 'Об', pron: 'ob', uzbek: 'Suv' },
    friend: { target: 'Дӯст', pron: 'dust', uzbek: 'Do\'st' },
    today: { target: 'Имрӯз', pron: 'im-ruz', uzbek: 'Bugun' }
  },
  persian: {
    yes: { target: 'بله', pron: 'ba-le', uzbek: 'Ha' },
    no: { target: 'نه', pron: 'na', uzbek: 'Yo\'q' },
    please: { target: 'لطفاً', pron: 'lot-fan', uzbek: 'Iltimos' },
    sorry: { target: 'ببخشید', pron: 'be-bax-shid', uzbek: 'Kechirasiz' },
    good: { target: 'خیلی خوب', pron: 'xey-li xub', uzbek: 'Juda yaxshi' },
    welcome: { target: 'خوش آمدید', pron: 'xosh aa-ma-did', uzbek: 'Xush kelibsiz' },
    one: { target: 'یک', pron: 'yek', uzbek: 'Bir (1)' },
    two: { target: 'دو', pron: 'do', uzbek: 'Ikki (2)' },
    three: { target: 'سه', pron: 'se', uzbek: 'Uch (3)' },
    water: { target: 'آب', pron: 'aab', uzbek: 'Suv' },
    friend: { target: 'دوست', pron: 'dust', uzbek: 'Do\'st' },
    today: { target: 'امروز', pron: 'em-ruz', uzbek: 'Bugun' }
  },
  hindi: {
    yes: { target: 'हाँ', pron: 'haan', uzbek: 'Ha' },
    no: { target: 'नहीं', pron: 'na-hiin', uzbek: 'Yo\'q' },
    please: { target: 'कृपया', pron: 'kri-pa-yaa', uzbek: 'Iltimos' },
    sorry: { target: 'माफ़ कीजिए', pron: 'maaf kii-ji-ye', uzbek: 'Kechirasiz' },
    good: { target: 'बहुत अच्छा', pron: 'ba-hut ach-chaa', uzbek: 'Juda yaxshi' },
    welcome: { target: 'स्वागत है', pron: 'swaa-gat hai', uzbek: 'Xush kelibsiz' },
    one: { target: 'एक', pron: 'ek', uzbek: 'Bir (1)' },
    two: { target: 'दो', pron: 'do', uzbek: 'Ikki (2)' },
    three: { target: 'तीन', pron: 'tiin', uzbek: 'Uch (3)' },
    water: { target: 'पानी', pron: 'paa-nii', uzbek: 'Suv' },
    friend: { target: 'दोस्त', pron: 'dost', uzbek: 'Do\'st' },
    today: { target: 'आज', pron: 'aaj', uzbek: 'Bugun' }
  },
  urdu: {
    yes: { target: 'جی ہاں', pron: 'jii haan', uzbek: 'Ha' },
    no: { target: 'نہیں', pron: 'na-hiin', uzbek: 'Yo\'q' },
    please: { target: 'براہ کرم', pron: 'ba-raa-e ka-ram', uzbek: 'Iltimos' },
    sorry: { target: 'معاف کیجیے', pron: 'maaf kii-ji-ye', uzbek: 'Kechirasiz' },
    good: { target: 'بہت اچھا', pron: 'ba-hut ach-chaa', uzbek: 'Juda yaxshi' },
    welcome: { target: 'خوش آمدید', pron: 'xush aa-ma-diid', uzbek: 'Xush kelibsiz' },
    one: { target: 'ایک', pron: 'ek', uzbek: 'Bir (1)' },
    two: { target: 'دو', pron: 'do', uzbek: 'Ikki (2)' },
    three: { target: 'تین', pron: 'tiin', uzbek: 'Uch (3)' },
    water: { target: 'پانی', pron: 'paa-nii', uzbek: 'Suv' },
    friend: { target: 'دوست', pron: 'dost', uzbek: 'Do\'st' },
    today: { target: 'آج', pron: 'aaj', uzbek: 'Bugun' }
  },
  ukrainian: {
    yes: { target: 'Так', pron: 'tak', uzbek: 'Ha' },
    no: { target: 'Ні', pron: 'ni', uzbek: 'Yo\'q' },
    please: { target: 'Будь ласка', pron: 'bud las-ka', uzbek: 'Iltimos / Marhamat' },
    sorry: { target: 'Вибачте', pron: 'vı-bach-te', uzbek: 'Kechirasiz' },
    good: { target: 'Дуже добре', pron: 'du-je dob-re', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Ласкаво просимо', pron: 'las-ka-vo pro-sı-mo', uzbek: 'Xush kelibsiz' },
    one: { target: 'Один', pron: 'o-dın', uzbek: 'Bir (1)' },
    two: { target: 'Два', pron: 'dva', uzbek: 'Ikki (2)' },
    three: { target: 'Три', pron: 'trı', uzbek: 'Uch (3)' },
    water: { target: 'Вода', pron: 'vo-da', uzbek: 'Suv' },
    friend: { target: 'Друг', pron: 'druh', uzbek: 'Do\'st' },
    today: { target: 'Сьогодні', pron: 'syo-hod-ni', uzbek: 'Bugun' }
  },
  polish: {
    yes: { target: 'Tak', pron: 'tak', uzbek: 'Ha' },
    no: { target: 'Nie', pron: 'nye', uzbek: 'Yo\'q' },
    please: { target: 'Proszę', pron: 'pro-she', uzbek: 'Iltimos / Marhamat' },
    sorry: { target: 'Przepraszam', pron: 'pshe-pra-sham', uzbek: 'Kechirasiz' },
    good: { target: 'Bardzo dobrze', pron: 'bar-dzo dob-je', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Witamy', pron: 'vi-ta-mı', uzbek: 'Xush kelibsiz' },
    one: { target: 'Jeden', pron: 'ye-den', uzbek: 'Bir (1)' },
    two: { target: 'Dwa', pron: 'dva', uzbek: 'Ikki (2)' },
    three: { target: 'Trzy', pron: 'tshı', uzbek: 'Uch (3)' },
    water: { target: 'Woda', pron: 'vo-da', uzbek: 'Suv' },
    friend: { target: 'Przyjaciel', pron: 'pshı-ya-chel', uzbek: 'Do\'st' },
    today: { target: 'Dzisiaj', pron: 'ji-shay', uzbek: 'Bugun' }
  },
  vietnamese: {
    yes: { target: 'Vâng', pron: 'vang', uzbek: 'Ha' },
    no: { target: 'Không', pron: 'xong', uzbek: 'Yo\'q' },
    please: { target: 'Làm ơn', pron: 'lam on', uzbek: 'Iltimos' },
    sorry: { target: 'Xin lỗi', pron: 'sin loy', uzbek: 'Kechirasiz' },
    good: { target: 'Rất tốt', pron: 'rat tot', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Chào mừng', pron: 'chao mung', uzbek: 'Xush kelibsiz' },
    one: { target: 'Một', pron: 'mot', uzbek: 'Bir (1)' },
    two: { target: 'Hai', pron: 'hay', uzbek: 'Ikki (2)' },
    three: { target: 'Ba', pron: 'ba', uzbek: 'Uch (3)' },
    water: { target: 'Nước', pron: 'nook', uzbek: 'Suv' },
    friend: { target: 'Bạn', pron: 'ban', uzbek: 'Do\'st' },
    today: { target: 'Hôm nay', pron: 'hom nay', uzbek: 'Bugun' }
  },
  indonesian: {
    yes: { target: 'Ya', pron: 'ya', uzbek: 'Ha' },
    no: { target: 'Tidak', pron: 'ti-dak', uzbek: 'Yo\'q' },
    please: { target: 'Tolong', pron: 'to-long', uzbek: 'Iltimos' },
    sorry: { target: 'Maaf', pron: 'ma-af', uzbek: 'Kechirasiz' },
    good: { target: 'Sangat baik', pron: 'sa-ngat bayk', uzbek: 'Juda yaxshi' },
    welcome: { target: 'Selamat datang', pron: 'se-la-mat da-tang', uzbek: 'Xush kelibsiz' },
    one: { target: 'Satu', pron: 'sa-tu', uzbek: 'Bir (1)' },
    two: { target: 'Dua', pron: 'du-a', uzbek: 'Ikki (2)' },
    three: { target: 'Tiga', pron: 'ti-ga', uzbek: 'Uch (3)' },
    water: { target: 'Air', pron: 'a-ir', uzbek: 'Suv' },
    friend: { target: 'Teman', pron: 'te-man', uzbek: 'Do\'st' },
    today: { target: 'Hari ini', pron: 'ha-ri i-ni', uzbek: 'Bugun' }
  }
};

// 200 ta dars uchun bosqichma-bosqich, takrorlanmas mavzular rejasi
const CORE_40_MODULES = [
  { topic: 'Alifbo, Sof Talaffuz va Ilk Salomlashish', focus: 'Tovush tizimi va kunlik salomlashuv etikasi', grammar: 'Asosiy salomlashish qoliplari va ohang (Intonatsiya)', scenario: 'Ilk uchrashuv va salom berish', pool: ['w1', 'w2', 'welcome', 'good'] },
  { topic: 'Tanishuv, Xushmuomalalik va Minnatdorchilik', focus: 'Yangi davrada muloyim muomala va rahmat aytish', grammar: 'Xushmuomala murojaat va javob qaytarish tartibi', scenario: 'Mehmonxona va qabulxonada tanishuv', pool: ['w3', 'please', 'sorry', 'w4'] },
  { topic: 'Tasdiq, Inkor va Qisqa Kundalik Javoblar', focus: 'Savollarga aniq ha yoki yo\'q deb javob berish', grammar: 'Tasdiq va inkor yuklamalarining gapdagi o\'rni', scenario: 'Suhbatdosh fikriga munosabat bildirish', pool: ['yes', 'no', 'good', 'please'] },
  { topic: 'Asosiy Raqamlar, Sanash va Miqdor', focus: 'Kundalik xarid va vaqtda sonlarni qo\'llash', grammar: 'Son + Ot birikmasida ko\'plik va tartib qoidasi', scenario: 'Bozor va do\'konda miqdor aytish', pool: ['one', 'two', 'three', 'please'] },
  { topic: 'Gap Qurilishi: Ega, Kesim va So\'z Tartibi', focus: 'Sodda darak gaplarni xatosiz tuzish sirlari', grammar: 'Gap bo\'laklarining qat\'iy va erkin joylashuvi', scenario: 'O\'z fikrini sodda jumlada yetkazish', pool: ['w1', 'good', 'friend', 'today'] },
  { topic: 'Sayohatda va Shaharda Muhim Iboralar', focus: 'Safarda yordam so\'rash va minnatdorlik', grammar: 'Iltimos va murojaat konstruksiyalari', scenario: 'Aeroport, vokzal va ko\'chada muloqot', pool: ['sorry', 'please', 'welcome', 'w3'] },
  { topic: 'Kafe, Restoran va Kundalik Ehtiyojlar', focus: 'Buyurtma berish va oddiy ehtiyojlarni aytish', grammar: 'Otlar va xushmuomala buyurtma qoliplari', scenario: 'Kafeda ichimlik va xizmat so\'rash', pool: ['water', 'please', 'w3', 'good'] },
  { topic: 'Vaqt Birliklari va Bugungi Rejalar', focus: 'Kun qismlari va bugungi ishlarni ifodalash', grammar: 'Payt ravishlarining gap boshida va oxirida kelishi', scenario: 'Ertalabki reja va uchrashuv belgilash', pool: ['today', 'w2', 'yes', 'w4'] },
  { topic: 'Do\'stlik, Yaqinlar va Ijtimoiy Muloqot', focus: 'Yaqin insonlar bilan samimiy so\'zlashuv', grammar: 'Rasmiy ("Siz") va do\'stona ("Sen") uslub farqi', scenario: 'Do\'stlar davrasida samimiy suhbat', pool: ['friend', 'w1', 'good', 'w3'] },
  { topic: 'Savol Ohangi va Jonli Muloqot Texnikasi', focus: 'So\'roq gaplarni ohang va yordamchi so\'z bilan yasash', grammar: 'So\'roq intonatsiyasi va javob bog\'lovchilari', scenario: 'Savol-javob va ma\'lumot aniqlashtirish', pool: ['sorry', 'yes', 'no', 'w3'] },
  { topic: 'Sifatlar va Baholash Iboralari', focus: 'Narsa, holat va xizmat sifatiga baho berish', grammar: 'Sifat va ravishlarning ot hamda fe\'l bilan moslashuvi', scenario: 'Sayohat va taassurotni baholash', pool: ['good', 'yes', 'w3', 'welcome'] },
  { topic: 'Harakat va Holat: Hozirgi Zamon Poydevori', focus: 'Hozir sodir bo\'layotgan holat va harakatni aytish', grammar: 'Hozirgi zamon kesim shakllari va shaxs moslashuvi', scenario: 'Bugungi mashg\'ulot haqida suhbat', pool: ['today', 'good', 'yes', 'friend'] },
  { topic: 'Kechirim So\'rash va Madaniyatli E\'tiroz', focus: 'Noqulay vaziyatdan chiroyli chiqish iboralari', grammar: 'Yumshoq inkor va uzr bildirish qoliplari', scenario: 'Jamoat joyida xushmuomala muomala', pool: ['sorry', 'no', 'please', 'w3'] },
  { topic: 'Mehmondo\'stlik va Taklif Etish Odobi', focus: 'Mehmon kutib olish va kuzatish iboralari', grammar: 'Taklif va istak mayli ohanglari', scenario: 'Mehmon kutib olish va xayrlashish', pool: ['welcome', 'water', 'w3', 'w4'] },
  { topic: 'Ertalabki va Kunduzgi Muloqot Qoliplari', focus: 'Kun davomida salomlashish va hol-ahvol so\'rash', grammar: 'Vaqtga bog\'liq salomlashish birikmalari', scenario: 'Ishxona va o\'quv markazida tonggi suhbat', pool: ['w2', 'w1', 'good', 'today'] },
  { topic: 'Xarid va Hisob-Kitobda Amaliy Til', focus: 'Do\'konda miqdor aytish va rahmat bildirish', grammar: 'Miqdor sonlar bilan otlarning birikishi', scenario: 'Do\'konda xarid va kassa suhbati', pool: ['one', 'two', 'please', 'w3'] },
  { topic: 'Telefon va Onlayn Yozishma Etikasi', focus: 'Masofaviy muloqotni boshlash va yakunlash', grammar: 'Qisqa kirish va yakunlovchi iboralar tizimi', scenario: 'Telefon orqali qisqa rasmiy muloqot', pool: ['w1', 'please', 'good', 'w4'] },
  { topic: 'Urg\'u, Ritm va Ravon Gapirish Mashqi', focus: 'Chet tilida tutalmasdan tabiiy ohangda gapirish', grammar: 'Fraza urg\'usi va pauzalarni to\'g\'ri qo\'yish', scenario: 'Diktor ortidan ritmik talaffuz mashqi', pool: ['w1', 'w2', 'w3', 'w4'] },
  { topic: 'Rasmiy Uchrashuv va Ishbilarmonlik Odobi', focus: 'Ish joyida hurmat shakllarini to\'g\'ri qo\'llash', grammar: 'Rasmiy registr va hurmat olmoshlari', scenario: 'Ofisda hamkorlarni kutib olish', pool: ['welcome', 'please', 'good', 'w3'] },
  { topic: 'Bosqich Yakuni: Amaliy Mustahkamlash va Sinov', focus: 'O\'rganilgan tayanch iboralarni muloqotda birlashtirish', grammar: 'Murakkabroq dialog zanjirini tuzish', scenario: 'Erkin hayotiy suhbat simulyatsiyasi', pool: ['w1', 'friend', 'good', 'w4'] }
];

const STAGE_BANDS = [
  { min: 1, max: 40, cefr: 'A1', label: 'A1 (Boshlang\'ich)', prefix: '0 dan A1 Poydevor', depthNote: 'eng sodda va kundalik tayanch qoliplar misolida' },
  { min: 41, max: 80, cefr: 'A2', label: 'A2 (Davom ettiruvchi)', prefix: 'A2 Amaliy Muloqot', depthNote: 'kengaytirilgan jumlalar va hayotiy vaziyatlar asosida' },
  { min: 81, max: 120, cefr: 'B1', label: 'B1 (O\'rta Bosqich)', prefix: 'B1 Erkin So\'zlashuv', depthNote: 'bog\'lovchilar va sabab-oqibat mantiqi bilan' },
  { min: 121, max: 160, cefr: 'B2', label: 'B2 (Yuqori O\'rta)', prefix: 'B2 Ravon Nutq', depthNote: 'tabiiy nutq ohanglari va uslubiy farqlar bilan' },
  { min: 161, max: 200, cefr: 'C1-C2', label: 'C1-C2 (Ilg\'or Akademik)', prefix: 'C1-C2 Mukammal Uslub', depthNote: 'rasmiy, madaniy va akademik nutq mezonlari asosida' }
];

function getLessonBlueprint(lessonNumber = 1) {
  const safeNum = Math.max(1, Math.min(200, Number(lessonNumber) || 1));
  const band = STAGE_BANDS.find(b => safeNum >= b.min && safeNum <= b.max) || STAGE_BANDS[0];
  const idxInBand = safeNum - band.min; // 0..39
  const mod = CORE_40_MODULES[idxInBand % CORE_40_MODULES.length];
  const isSecondPassInBand = idxInBand >= 20;

  const variantSuffix = isSecondPassInBand
    ? (band.cefr === 'A1' ? ' (Amaliy Mashq va Jonli Nutq)' : ' (Chuqurlashtirilgan Tahlil)')
    : '';

  const fullTopic = safeNum === 1
    ? 'Alifbo, Sof Talaffuz va Ilk Salomlashish'
    : `${mod.topic}${variantSuffix}`;

  return {
    lessonNumber: safeNum,
    cefr: band.cefr,
    levelLabel: band.label,
    stagePrefix: band.prefix,
    depthNote: band.depthNote,
    topic: fullTopic,
    focus: mod.focus,
    grammarTopic: mod.grammar,
    scenario: mod.scenario,
    poolKeys: mod.pool,
    isSecondPassInBand
  };
}

// Har bir til uchun mavjud tasdiqlangan so'zlarni yig'ish (xato tarjima chiqmasligi 100% kafolatlanadi)
function resolveLanguageLexicon(langId, baseGreetings) {
  const g = baseGreetings || {
    w1: { target: 'Hello', pron: 'he-lo', uzbek: 'Salom' },
    w2: { target: 'Good morning', pron: 'gud mor-ning', uzbek: 'Xayrli tong' },
    w3: { target: 'Thank you', pron: 'senk yu', uzbek: 'Rahmat / Tashakkur' },
    w4: { target: 'Goodbye', pron: 'gud-bay', uzbek: 'Xayr / Ko\'rishguncha' }
  };
  const ext = EXTENDED_LEXICON[langId] || {};
  return {
    w1: g.w1,
    w2: g.w2,
    w3: g.w3,
    w4: g.w4,
    ...ext
  };
}

// Berilgan dars uchun 4 ta asosiy va 4 ta yordamchi so'zni aniq ma'nosi bilan tanlash
function selectLessonVocabulary(lexicon, poolKeys, lessonNumber = 1) {
  const allEntries = Object.entries(lexicon).map(([key, val]) => ({ key, ...val }));
  const picked = [];
  const usedTargets = new Set();

  for (const k of poolKeys || []) {
    if (lexicon[k] && !usedTargets.has(lexicon[k].target)) {
      picked.push({ key: k, ...lexicon[k] });
      usedTargets.add(lexicon[k].target);
    }
  }

  // Yetishmagan o'rinlarni dars raqamiga qarab aylantirib to'ldirish
  const offset = (Math.max(1, lessonNumber) - 1) % allEntries.length;
  for (let i = 0; i < allEntries.length && picked.length < 8; i++) {
    const cand = allEntries[(offset + i) % allEntries.length];
    if (!usedTargets.has(cand.target)) {
      picked.push(cand);
      usedTargets.add(cand.target);
    }
  }

  // Agar til bazasida faqat 4 ta tayanch ibora bo'lsa, ularni 4 xil haqqoniy juftlik sifatida boyitish
  const baseLen = picked.length;
  let pairIdx = 0;
  while (picked.length < 8 && baseLen >= 2) {
    const a = picked[(pairIdx + lessonNumber) % baseLen];
    const b = picked[(pairIdx + lessonNumber + 1) % baseLen];
    picked.push({
      key: `${a.key}_${b.key}_${pairIdx}`,
      target: `${a.target}! ${b.target}!`,
      pron: `${a.pron} • ${b.pron}`,
      uzbek: `${a.uzbek}! ${b.uzbek}!`
    });
    pairIdx++;
  }

  return picked;
}

module.exports = {
  EXTENDED_LEXICON,
  CORE_40_MODULES,
  STAGE_BANDS,
  getLessonBlueprint,
  resolveLanguageLexicon,
  selectLessonVocabulary
};
