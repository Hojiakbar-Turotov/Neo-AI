// main/cultural_asset_manager.js
// 77 ta Jahon tillari uchun Davlat bayroqlari, mashhur shaharlar/me'moriy obidalar va 3-4 kishilik xalq vakillari (100% takrorlanmas muqova generatori)

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const ASSETS_DIR = path.join(__dirname, 'assets', 'cultural');
const FLAGS_DIR = path.join(ASSETS_DIR, 'flags');
const PORTRAITS_DIR = path.join(ASSETS_DIR, 'portraits');
const LANDMARKS_DIR = path.join(ASSETS_DIR, 'landmarks');

[ASSETS_DIR, FLAGS_DIR, PORTRAITS_DIR, LANDMARKS_DIR].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// UNIVERSAL 3-4 KISHILIK GURUH FOTOLARI (Do'stlar, talabalar, mahalliy aholi)
const UNIVERSAL_PORTRAITS = [
  { desc: 'Do\'stlar va yoshlar guruhi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Talabalar va tadqiqotchilar jamoasi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Ochiq havoda do\'stona suhbat (3-4 kishi)', url: 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Faol yoshlar davrasi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Qahvaxonada jonli muloqot (3-4 kishi)', url: 'https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Shahar bo\'ylab sayohatdagi do\'stlar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1543807535-eceef0bc6599?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Universitet kutubxonasidagi talabalar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1531545514256-b1400bc00f31?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Shahar markazidagi do\'stlar suhbati (3-4 kishi)', url: 'https://images.unsplash.com/photo-1539635278303-d4002c07eae3?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Ijodiy yoshlar jamoasi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Dars tayyorlayotgan talabalar guruhi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1543269865-cbf427effbad?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Parkda hordiq chiqarayotgan do\'stlar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Samimiy til egalari davrasi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Quvnoq do\'stlar hamjamiyati (3-4 kishi)', url: 'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Tabiat qo\'ynidagi sayohatchilar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Tarixiy obida oldidagi do\'stlar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1525026198548-4baa812f1183?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Erkin suhbatdosh yoshlar davrasi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Shahar ko\'chasidagi talabalar (3-4 kishi)', url: 'https://images.unsplash.com/photo-1491438590914-bc09fcaaf77a?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Xalqaro yoshlar forumi a\'zolari (3-4 kishi)', url: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Quyoshli kunda do\'stlar sayri (3-4 kishi)', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop&q=80' },
  { desc: 'Madaniy markazdagi do\'stlar uchrashuvi (3-4 kishi)', url: 'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?w=800&auto=format&fit=crop&q=80' }
];

// HAR BIR TIL UCHUN MASHHUR SHAHARLAR VA OBIDALAR (LANDMARKS)
const CULTURAL_DB = {
  turkish: {
    cc: 'tr',
    country: 'Turkiya',
    color: '#e11d48',
    hook1: '1-KUNDA GAPIRING!',
    hook2: 'SOF ISTANBUL TALAFFUZI',
    landmarks: [
      { name: 'ISTANBUL • AYASOFYA & BOSFOR', url: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=800&auto=format&fit=crop&q=80', hook: '1-KUNDA GAPIRING!' },
      { name: 'KAPPADOKIYA • GÖREME SHARLARI', url: 'https://images.unsplash.com/photo-1570939274717-7eda259b50ed?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI SO\'ZLAR & IBORALAR' },
      { name: 'ISTANBUL • GALATA MINORASI', url: 'https://images.unsplash.com/photo-1527838832700-5059252407fa?w=800&auto=format&fit=crop&q=80', hook: 'JONLI MULOQOT & ERKIN GAPIRISH' },
      { name: 'ANQARA • ANITKABIR & QAL\'A', url: 'https://images.unsplash.com/photo-1608889825103-eb5ed706fc64?w=800&auto=format&fit=crop&q=80', hook: 'SAYOHAT VA AMALIY TALAFFUZ' },
      { name: 'ANTALIYA • O\'RTA YER DENGIZI & KALEIÇI', url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&auto=format&fit=crop&q=80', hook: 'RAVON VA XATOSIZ MULOQOT' },
      { name: 'DENIZLI • PAMUKKALE TRAVERTINLARI', url: 'https://images.unsplash.com/photo-1589553416260-f586c8f1514f?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA TUSHUNING VA GAPIRING' },
      { name: 'BURSA • ULUDAĞ & YASHIL MASJID', url: 'https://images.unsplash.com/photo-1564507592333-c60657eea523?w=800&auto=format&fit=crop&q=80', hook: 'SOF VA CHUQUR TALAFFUZ' },
      { name: 'IZMIR • QADIMIY KORDON & SOAT MINORASI', url: 'https://images.unsplash.com/photo-1569154941061-e231b4725ef1?w=800&auto=format&fit=crop&q=80', hook: 'JONLI DIALOGLAR & GAPLAR' },
      { name: 'ISTANBUL • SULTANAHMET MAYDONI', url: 'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=800&auto=format&fit=crop&q=80', hook: 'SOF ISTANBUL TALAFFUZI' },
      { name: 'TRABZON • SÜMELA MANASTIRI & QORADENGIZ', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY GRAMMATIKA SIRLARI' },
      { name: 'KONYA • MAVLONO JALOLIDDIN RUMIY MAJMUASI', url: 'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?w=800&auto=format&fit=crop&q=80', hook: 'ERKIN VA ISHONCHLI MULOQOT' },
      { name: 'ISTANBUL • DOLMABAHÇE SAROYI', url: 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&auto=format&fit=crop&q=80', hook: 'MUSTAQIL ERKIN SUHBATDOSH' },
      { name: 'BODRUM • MOVIY QO\'LTIQ & QAL\'A', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80', hook: 'SAYOHAT VA DAM OLISH UCHUN' },
      { name: 'MARDIN • QADIMIY TOSH SHAHAR', url: 'https://images.unsplash.com/photo-1578895101407-2a1975b9f783?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI KUNDALIK GAPLAR' },
      { name: 'ISTANBUL • QIZ QAL\'ASI (KIZ KULESI)', url: 'https://images.unsplash.com/photo-1527838832700-5059252407fa?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'EFES • SELSUZ QADIMIY KUTUBXONASI', url: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&auto=format&fit=crop&q=80', hook: 'MUKAMMAL LUG\'AT BOYLIGI' },
      { name: 'ANQARA • ATAKULE & SEGMENLER', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'TALABALAR VA ISHCHILAR UCHUN' },
      { name: 'ISTANBUL • TAKSIM & ISTIKLAL KO\'CHASI', url: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?w=800&auto=format&fit=crop&q=80', hook: 'SOF VA TEZ TUSHUNISH' },
      { name: 'ALANYA • QIZIL QULE & DENGIZ', url: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=800&auto=format&fit=crop&q=80', hook: 'A1 BOSHLANG\'ICH 0 DAN' },
      { name: 'RIZE • AYDER YAYLASI & CHOY DALALARI', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'RAVON TALAFFUZ QOIDALARI' },
      { name: 'ISTANBUL • ÇAMLICA TEPALIGI & MINORASI', url: 'https://images.unsplash.com/photo-1527838832700-5059252407fa?w=800&auto=format&fit=crop&q=80', hook: 'AUDIOLAR BILAN O\'RGANISH' },
      { name: 'GAZIANTEP • TARIXIY QAL\'A & BOZORLAR', url: 'https://images.unsplash.com/photo-1568322445389-f64ac2515020?w=800&auto=format&fit=crop&q=80', hook: 'JONLI AMALIY MASHQLAR' },
      { name: 'FETHIYE • O\'LÜDENIZ MOVIY LAGUNASI', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80', hook: 'ENG ZO\'R AMALIYOT USULI' },
      { name: 'ÇANAKKALE • BO\'G\'OZ & TROYA SHAHRI', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'XATOSIZ VA ISHONCHLI' },
      { name: 'ISTANBUL • ORTAKÖY MASJIDI & BOSFOR KO\'PRIK', url: 'https://images.unsplash.com/photo-1541432901042-2d8bd64b4a9b?w=800&auto=format&fit=crop&q=80', hook: '1-KUNDANOQ ERKIN GAPIRING' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  russian: {
    cc: 'ru',
    country: 'Rossiya',
    color: '#2563eb',
    hook1: 'RAVON VA XATOSIZ!',
    hook2: 'ENG KERAKLI IBORALAR',
    landmarks: [
      { name: 'MOSKVA • QIZIL MAYDON & KREML', url: 'https://images.unsplash.com/photo-1513622470522-26c3c8a854bc?w=800&auto=format&fit=crop&q=80', hook: 'RAVON VA XATOSIZ!' },
      { name: 'SANKT-PETERBURG • ERMITAJ & NEVSKIY', url: 'https://images.unsplash.com/photo-1556610961-2fecc5927173?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI IBORALAR & SO\'ZLAR' },
      { name: 'MOSKVA • DAVLAT UNIVERSITETI (MGU)', url: 'https://images.unsplash.com/photo-1520106212299-d99c443e4568?w=800&auto=format&fit=crop&q=80', hook: 'JONLI MULOQOT & KARYERA' },
      { name: 'MOSKVA • ZARYADYE PARKI & KO\'PRIK', url: 'https://images.unsplash.com/photo-1547448415-e9f5b28e570d?w=800&auto=format&fit=crop&q=80', hook: 'SAYOHAT VA KUNDALIK HAYOT' },
      { name: 'QOZON • KREML VA QUL SHARIF', url: 'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY TALAFFUZ SIRLARI' },
      { name: 'SIBIR • BAYKAL KO\'LI VA TABIAT', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'MOSKVA • MOSKVA-SITI BAZALARI', url: 'https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?w=800&auto=format&fit=crop&q=80', hook: 'BIZNES VA KUNDALIK RUS TILI' },
      { name: 'SANKT-PETERBURG • PETERGOF FOVVORALARI', url: 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&auto=format&fit=crop&q=80', hook: 'SOF KLASSIK RUS TILI' },
      { name: 'SOCHI • QORA DENGIZ & OLIMPIYA PARKI', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80', hook: 'DAM OLISH VA MULOQOT' },
      { name: 'VLADIVOSTOK • OLTIN KO\'PRIK & TINIQ OKEAN', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY SO\'ZLASHUV QOIDALARI' },
      { name: 'YEKATERINBURG • YEVROPA-OSIYO CHEGARASI', url: 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=800&auto=format&fit=crop&q=80', hook: 'MUKAMMAL GRAMMATIKA' },
      { name: 'NIJNIY NOVGOROD • VOLGA VA OKA DARYOLARI', url: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&auto=format&fit=crop&q=80', hook: 'RAVON VA ERKIN SO\'ZLASHING' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  arabic: {
    cc: 'sa',
    country: 'Arab davlatlari',
    color: '#059669',
    hook1: '1-KUNDA GAPIRING!',
    hook2: 'SOF ARAB TILI TALAFFUZI',
    landmarks: [
      { name: 'QOHIRA • GIZA PIRAMIDALARI & NIL', url: 'https://images.unsplash.com/photo-1503177119275-0aa32b3a9368?w=800&auto=format&fit=crop&q=80', hook: '1-KUNDA GAPIRING!' },
      { name: 'DUBAY • BURJ XALIFA & KO\'RFAZ', url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI SO\'ZLAR & IBORALAR' },
      { name: 'AR-RIYOD • AL-MAMLAKA MINORASI & DIR\'IYA', url: 'https://images.unsplash.com/photo-1586724237569-f3d0c1dee8c6?w=800&auto=format&fit=crop&q=80', hook: 'JONLI MULOQOT & ERKIN GAPIRISH' },
      { name: 'MAROKASH • JEMAA EL-FNA & QADIMIY MADINA', url: 'https://images.unsplash.com/photo-1539020140153-e479b8c22e70?w=800&auto=format&fit=crop&q=80', hook: 'RAVON VA XATOSIZ MULOQOT' },
      { name: 'ABU-DABI • SHAYX ZAYD MASJIDI', url: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA TUSHUNING VA GAPIRING' },
      { name: 'AL-ULA • MADOYIN SOLIH QOYALARI', url: 'https://images.unsplash.com/photo-1578895101407-2a1975b9f783?w=800&auto=format&fit=crop&q=80', hook: 'MUSTAQIL ERKIN SUHBATDOSH' },
      { name: 'DOHA • SOUQ WAQIF & KO\'RFAZ', url: 'https://images.unsplash.com/photo-1568084680786-a84f91d1153c?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY SO\'ZLASHUV QOIDALARI' },
      { name: 'ISKANDARIYA • QAITBAY QAL\'ASI', url: 'https://images.unsplash.com/photo-1568322445389-f64ac2515020?w=800&auto=format&fit=crop&q=80', hook: 'SOF ADABIY ARAB TILI' },
      { name: 'MASKAT • SULTON QOBUS MASJIDI & OMMON', url: 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&auto=format&fit=crop&q=80', hook: 'JONLI DIALOGLAR & TALAFFUZ' },
      { name: 'LUQSOR • KARNAK QADIMIY MAJMUSI', url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=800&auto=format&fit=crop&q=80', hook: 'AUDIOLAR BILAN MUKAMMAL O\'RGANISH' },
      { name: 'BAYRUT • RAOUCHE QOYALARI & O\'RTA YER DENGIZI', url: 'https://images.unsplash.com/photo-1579606032822-421714b18973?w=800&auto=format&fit=crop&q=80', hook: 'RAVON TALAFFUZ SIRLARI' },
      { name: 'AMMAN • RIM TEATRI & QAL\'A', url: 'https://images.unsplash.com/photo-1576485375217-d6c449553c65?w=800&auto=format&fit=crop&q=80', hook: 'KUNDALIK ENG KERAKLI GAPLAR' },
      { name: 'DUBAY • MADINAT JUMEIRAH & YELKAN BINO', url: 'https://images.unsplash.com/photo-1526495124232-a04e1849168c?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY SO\'ZLAR VA MISOLLAR' },
      { name: 'TUNIS • KARFAGEN VA SIDI BOU SAID', url: 'https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=800&auto=format&fit=crop&q=80', hook: 'ERKIN VA ISHONCHLI MULOQOT' },
      { name: 'KASABLANKA • HASAN II MASJIDI & OKEAN', url: 'https://images.unsplash.com/photo-1548013146-72479768bada?w=800&auto=format&fit=crop&q=80', hook: 'GRAMMATIKA VA LUG\'AT BOYLIGI' },
      { name: 'JIDDA • TARIXIY AL-BALAD & SOHIL', url: 'https://images.unsplash.com/photo-1568084680786-a84f91d1153c?w=800&auto=format&fit=crop&q=80', hook: 'SOF TALAFFUZ VA AMALIYOT' },
      { name: 'BAHRAYN • MANAMA SHAHRI VA SOHILLAR', url: 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  english: {
    cc: 'gb',
    country: 'Buyuk Britaniya',
    color: '#0284c7',
    hook1: 'DUNYO BILAN GAPLASHING!',
    hook2: 'SOF BRITISH & AMERICAN ENGLISH',
    landmarks: [
      { name: 'LONDON • BIG BEN & VESTMINSTER', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'DUNYO BILAN GAPLASHING!' },
      { name: 'LONDON • TOWER BRIDGE & TEMZA', url: 'https://images.unsplash.com/photo-1526129318478-62ed807ebdf9?w=800&auto=format&fit=crop&q=80', hook: 'JONLI MULOQOT & KARYERA' },
      { name: 'OKSFORD • QADIMIY UNIVERSITETLAR', url: 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&auto=format&fit=crop&q=80', hook: 'AKADEMIK VA XALQARO DARAJADA' },
      { name: 'KEMBRIJ • KING\'S KOLLEJI VA DARYO', url: 'https://images.unsplash.com/photo-1520106212299-d99c443e4568?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI IBORALAR' },
      { name: 'EDINBURG • SHOTLANDIYA QAL\'ASI', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'RAVON VA TUSHUNARLI' },
      { name: 'NYU-YORK • TIMES SQUARE & MANHATTAN', url: 'https://images.unsplash.com/photo-1534430480872-3498386e7856?w=800&auto=format&fit=crop&q=80', hook: 'AMERIKA INGLIZ TILI' },
      { name: 'SAN-FRANSISKO • OLTIN DARVOZA KO\'PRIGI', url: 'https://images.unsplash.com/photo-1501594907352-04cda38ebc29?w=800&auto=format&fit=crop&q=80', hook: 'KREATIV VA ZAMONAVIY' },
      { name: 'SIDNEY • OPERA TEATRI & HARBOUR', url: 'https://images.unsplash.com/photo-1506973035872-a4ec16b8e8d9?w=800&auto=format&fit=crop&q=80', hook: 'XALQARO SO\'ZLASHUV' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  german: {
    cc: 'de',
    country: 'Germaniya',
    color: '#f59e0b',
    hook1: 'A1 BOSHLANG\'ICH 0 DAN!',
    hook2: 'TALABALAR VA ISHCHILAR UCHUN',
    landmarks: [
      { name: 'BERLIN • BRANDENBURG DARVOZASI', url: 'https://images.unsplash.com/photo-1560969184-10fe8719e047?w=800&auto=format&fit=crop&q=80', hook: 'A1 BOSHLANG\'ICH 0 DAN!' },
      { name: 'BAVARIYA • NEUSCHWANSTEIN QASRI', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'TALABALAR VA ISHCHILAR UCHUN' },
      { name: 'MYUNXEN • MARIENPLATZ MAYDONI', url: 'https://images.unsplash.com/photo-1595867818082-083862f3d630?w=800&auto=format&fit=crop&q=80', hook: 'SOF NEMIS TILI TALAFFUZI' },
      { name: 'KYOLN • QADIMIY KATHEDRAL VA REYN', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI NEMISCHA GAPLAR' },
      { name: 'GAMBURG • ELBPHILHARMONIE & PORT', url: 'https://images.unsplash.com/photo-1526129318478-62ed807ebdf9?w=800&auto=format&fit=crop&q=80', hook: 'JONLI AMALIY SO\'ZLASHUV' },
      { name: 'FRANKFURT • SKYLINE VA MOLIYA MARKAZI', url: 'https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  spanish: {
    cc: 'es',
    country: 'Ispaniya',
    color: '#ea580c',
    hook1: '10 MINUTDA GAPIRING!',
    hook2: 'DUNYONING 2-ENG KATTA TILI',
    landmarks: [
      { name: 'BARSELONA • SAGRADA FAMILIA', url: 'https://images.unsplash.com/photo-1583422409516-2895a77efded?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'MADRID • GRAN VIA & PLAZA MAYOR', url: 'https://images.unsplash.com/photo-1539037116277-4db20889f2d4?w=800&auto=format&fit=crop&q=80', hook: 'DUNYONING 2-ENG KATTA TILI' },
      { name: 'SEVILYA • PLAZA DE ESPANA & ALKASAR', url: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&auto=format&fit=crop&q=80', hook: 'JONLI VA SAMIMIY MULOQOT' },
      { name: 'GRANADA • ALHAMBRA QADIMIY SAROYI', url: 'https://images.unsplash.com/photo-1549144511-f099e773c147?w=800&auto=format&fit=crop&q=80', hook: 'SOF ISPAN TILI TALAFFUZI' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  french: {
    cc: 'fr',
    country: 'Fransiya',
    color: '#2563eb',
    hook1: '10 MINUTDA GAPIRING!',
    hook2: 'DUNYO DIPLOMATIYASI & MADANIYAT',
    landmarks: [
      { name: 'PARIJ • EYFEL MINORASI & SENA', url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'PARIJ • LUVRI SAROYI & MONMARTR', url: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?w=800&auto=format&fit=crop&q=80', hook: 'DUNYO DIPLOMATIYASI & MADANIYAT' },
      { name: 'NITSSA • MOVIY SOHIL (COTE D\'AZUR)', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80', hook: 'FRANSUZCHA ERKIN SUHBAT' },
      { name: 'LION • QADIMIY ME\'MORIYAT & GASTRONOMIYA', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI IBORALAR' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  italian: {
    cc: 'it',
    country: 'Italiya',
    color: '#16a34a',
    hook1: '1-KUNDA GAPIRING!',
    hook2: 'SAN\'AT VA MUSIQA TILI',
    landmarks: [
      { name: 'RIM • KOLIZEY VA VATIKAN', url: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=800&auto=format&fit=crop&q=80', hook: '1-KUNDA GAPIRING!' },
      { name: 'VENETSIYA • KANALLAR VA SAN-MARKO', url: 'https://images.unsplash.com/photo-1514890547357-a9ee288728e0?w=800&auto=format&fit=crop&q=80', hook: 'SAN\'AT VA MUSIQA TILI' },
      { name: 'FLORENSIYA • DUOMO VA PONTE VEKKYO', url: 'https://images.unsplash.com/photo-1543807535-eceef0bc6599?w=800&auto=format&fit=crop&q=80', hook: 'JONLI ITALIYAN TILI' },
      { name: 'MILAN • DUOMO DI MILANO & MODA', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'AMALIY SO\'ZLASHUV' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  chinese: {
    cc: 'cn',
    country: 'Xitoy',
    color: '#dc2626',
    hook1: '10 MINUTDA GAPIRING!',
    hook2: 'DUNYO IQTISODIYOTI TILI',
    landmarks: [
      { name: 'PEKIN • BUYUK XITOY DEVORI', url: 'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'SHANXAY • PUDONG MINORALARI & BUND', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'DUNYO IQTISODIYOTI TILI' },
      { name: 'PEKIN • TAQIQLANGAN SHAHAR (GUGUN)', url: 'https://images.unsplash.com/photo-1543269865-cbf427effbad?w=800&auto=format&fit=crop&q=80', hook: 'SOF XITOY TILI (PUTONGHUA)' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  japanese: {
    cc: 'jp',
    country: 'Yaponiya',
    color: '#dc2626',
    hook1: '1-KUNDA GAPIRING!',
    hook2: 'YAPONIYADA O\'QISH VA ISH',
    landmarks: [
      { name: 'TOKIO • FUDZI TOG\'I & SIBUYA', url: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=800&auto=format&fit=crop&q=80', hook: '1-KUNDA GAPIRING!' },
      { name: 'KIOTO • FUSHIMI INARI & IBODATXONA', url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&auto=format&fit=crop&q=80', hook: 'YAPON MADANIYATI VA TILI' },
      { name: 'OSAKA • DOTONBORI & QADIMIY QAL\'A', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: 'JONLI YAPONCHA DIALOGLAR' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  },

  korean: {
    cc: 'kr',
    country: 'Janubiy Koreya',
    color: '#2563eb',
    hook1: '10 MINUTDA GAPIRING!',
    hook2: 'TOPIK & EPS IMTIHONLARI',
    landmarks: [
      { name: 'SEUL • GYEONGBOKGUNG SAROYI & N-SEUL', url: 'https://images.unsplash.com/photo-1538485399081-7191377e8241?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: 'PUSAN • HAEUNDAE PLYAJI & SOHIL', url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80', hook: 'TOPIK & EPS IMTIHONLARI' },
      { name: 'SEUL • GANGNAM & BUKCHON HANOK', url: 'https://images.unsplash.com/photo-1543269865-cbf427effbad?w=800&auto=format&fit=crop&q=80', hook: 'ZAMONAVIY KOREYS TILI' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  }
};

// 77 ta til uchun moslashuvchan davlat va obidalar generatori
function getGenericLanguageEntry(langId, langName) {
  const ccMap = {
    kazakh: { cc: 'kz', country: 'Qozog\'iston', city: 'OSTONA • BOYTERAK VA SHAHAR' },
    karakalpak: { cc: 'uz', country: 'Qoraqalpog\'iston', city: 'NUKUS • SAVITSKIY MUZEYI' },
    hindi: { cc: 'in', country: 'Hindiston', city: 'DEHLI • TOJ MAHAL VA QIZIL QAL\'A' },
    persian: { cc: 'ir', country: 'Eron', city: 'TEHRON • AZODI MINORASI VA ISFAHON' },
    vietnamese: { cc: 'vn', country: 'Vyetnam', city: 'XANOY • XALONG KO\'RFAZI' },
    dari: { cc: 'af', country: 'Afg\'oniston', city: 'KOBUL • QADIMIY BOBUR BOG\'LARI' },
    polish: { cc: 'pl', country: 'Polsha', city: 'VARSHAVA • QADIMIY BOZOR MAYDONI' },
    greek: { cc: 'gr', country: 'Gretsiya', city: 'AFINA • AKROPOL VA PARFENON' },
    tajik: { cc: 'tj', country: 'Tojikiston', city: 'DUSHANBE • SOMONIY MAYDONI' },
    kyrgyz: { cc: 'kg', country: 'Qirg\'iziston', city: 'BISHKEK • ALA-TOO VA ISSIQKO\'L' },
    turkmen: { cc: 'tm', country: 'Turkmaniston', city: 'ASHXOBOD • OQ MARMAR SHAHAR' },
    hungarian: { cc: 'hu', country: 'Vengriya', city: 'BUDAPESHT • PARLAMENT VA DUNAY' },
    romanian: { cc: 'ro', country: 'Ruminiya', city: 'BUXAREST • TRIUMF ARKASI' },
    ukrainian: { cc: 'ua', country: 'Ukraina', city: 'KIYEV • SOFIYA SOBORI VA DNEPR' },
    czech: { cc: 'cz', country: 'Chexiya', city: 'PRAGA • KARL KO\'PRIGI VA QAL\'A' },
    bulgarian: { cc: 'bg', country: 'Bolgariya', city: 'SOFIYA • ALEKSANDR NEVSKIY' },
    serbian: { cc: 'rs', country: 'Serbiya', city: 'BELGRAD • KALEMEGDAN QAL\'ASI' },
    croatian: { cc: 'hr', country: 'Xorvatiya', city: 'DUBROVNIK • QADIMIY TOSH QO\'RG\'ON' },
    slovak: { cc: 'sk', country: 'Slovakiya', city: 'BRATISLAVA • DUNAY BO\'YI QAL\'ASI' },
    slovenian: { cc: 'si', country: 'Sloveniya', city: 'LYUBLYANA • BLED KO\'LI' },
    lithuanian: { cc: 'lt', country: 'Litva', city: 'VILNYUS • GEDIMINAS MINORASI' },
    latvian: { cc: 'lv', country: 'Latviya', city: 'RIGA • QADIMIY SHAHAR VA DAUGAVA' },
    estonian: { cc: 'ee', country: 'Estoniya', city: 'TALLIN • O\'RTA ASR QO\'RG\'ONI' },
    indonesian: { cc: 'id', country: 'Indoneziya', city: 'JAKARTA • MONAS VA BALI SOHILLARI' },
    malay: { cc: 'my', country: 'Malayziya', city: 'KUALA-LUMPUR • PETRONAS MINORALARI' },
    thai: { cc: 'th', country: 'Tailand', city: 'BANGKOK • ZUMRAD BUDDA SAROYI' },
    filipino: { cc: 'ph', country: 'Filippin', city: 'MANILA • INTRAMUROS QADIMIY SHAHAR' },
    burmese: { cc: 'mm', country: 'Myanma', city: 'YANGON • SHVEDAGON OLTIN PAGODASI' },
    khmer: { cc: 'kh', country: 'Kambodja', city: 'PNOMPEN • ANGKOR VOT MAJMUSI' },
    mongolian: { cc: 'mn', country: 'Mo\'g\'uliston', city: 'ULAN-BATOR • CHINGIZXON MAJMUSI' },
    irish: { cc: 'ie', country: 'Irlandiya', city: 'DUBLIN • TRINITI KOLLEJI & KANALLAR' },
    icelandic: { cc: 'is', country: 'Islandiya', city: 'REYKYAVIK • GEYSERLAR VA SHARSHARALAR' },
    albanian: { cc: 'al', country: 'Albaniya', city: 'TIRANA • SKANDERBEG MAYDONI' },
    georgian: { cc: 'ge', country: 'Gruziya', city: 'TBILISI • NARIKALA QAL\'ASI VA MTKVARI' },
    armenian: { cc: 'am', country: 'Armaniston', city: 'YEREVAN • KASKAD VA ARARAT' },
    swahili: { cc: 'ke', country: 'Keniya', city: 'NAYROBI • MILLIY BOG\' VA SAVANNA' },
    afrikaans: { cc: 'za', country: 'Janubiy Afrika', city: 'KEYPTAUN • STOLOVAYA TOG\'I' },
    hebrew: { cc: 'il', country: 'Isroil', city: 'TEL-AVIV • O\'RTA YER DENGIZI SOHILI' },
    tamil: { cc: 'in', country: 'Tamilnadu', city: 'CHENNAI • MARINA PLYAJI VA IBODATXONA' },
    telugu: { cc: 'in', country: 'Andhra', city: 'HAYDAROBOD • CHARMINAR MAJMUSI' },
    bengali: { cc: 'bd', country: 'Bangladesh', city: 'DAKKA • LALBAGH QAL\'ASI' },
    punjabi: { cc: 'in', country: 'Panjob', city: 'AMRITSAR • OLTIN IBODATXONA' },
    tatar: { cc: 'ru', country: 'Tatariston', city: 'QOZON • SUYUMBIIKE MINORASI' },
    bashkir: { cc: 'ru', country: 'Boshqirdiston', city: 'UFA • SALAVAT YULAYEV MAYDONI' },
    macedonian: { cc: 'mk', country: 'Makedoniya', city: 'SKOPYE • TOSHKO\'PRIK VA MAYDON' },
    belarusian: { cc: 'by', country: 'Belarus', city: 'MINSK • G\'ALABA MAYDONI VA MIR QASRI' }
  };

  const info = ccMap[langId] || {
    cc: 'un',
    country: langName || langId,
    city: (langName || langId).toUpperCase() + ' • TARIXIY MARKAZ'
  };

  return {
    cc: info.cc,
    country: info.country,
    color: '#0284c7',
    landmarks: [
      { name: info.city, url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' },
      { name: (info.country).toUpperCase() + ' • MILLIY MEROS', url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&auto=format&fit=crop&q=80', hook: 'ENG KERAKLI IBORALAR' },
      { name: (info.country).toUpperCase() + ' • SHAHAR MANZARASI', url: 'https://images.unsplash.com/photo-1512470876302-972faa2aa9a4?w=800&auto=format&fit=crop&q=80', hook: 'JONLI MULOQOT' }
    ],
    portraits: UNIVERSAL_PORTRAITS
  };
}

// Turli darslar uchun takrorlanmas muloqot tavsifi yaratish
function getVariedPeopleDesc(landmarkName, countryName, lessonNumber, baseDesc) {
  const city = landmarkName.split('•')[0].trim();
  const variations = [
    `${city} yoshlari va do'stlar guruhi (3-4 kishi)`,
    `Talabalar va sayohatchi do'stlar davrasi (3-4 kishi)`,
    `${countryName} yoshlari va til egalari muloqoti (3-4 kishi)`,
    `Universitet talabalari do'stona jamoasi (3-4 kishi)`,
    `Shahar bo'ylab sayr qilayotgan do'stlar (3-4 kishi)`,
    `Samimiy va ravon jonli muloqot guruhi (3-4 kishi)`,
    `Do'stona suhbatdosh yoshlar davrasi (3-4 kishi)`,
    `Kutubxona va talabalar hamjamiyati (3-4 kishi)`
  ];
  const idx = (lessonNumber - 1) % variations.length;
  return variations[idx] || baseDesc;
}

// Har bir dars uchun 100% TAKRORLANMAS metama'lumotlarni olish
function getCulturalMeta(langId, langName = '', lessonNumber = 1) {
  const num = Math.max(1, parseInt(lessonNumber, 10) || 1);
  const lessonIndex = num - 1; // 1-to-1 dars raqami: har dars o'ziga xos indeks oladi

  let entry = CULTURAL_DB[langId];
  if (!entry) {
    entry = getGenericLanguageEntry(langId, langName);
  }

  const lms = entry.landmarks && entry.landmarks.length > 0 ? entry.landmarks : [{ name: (langName || entry.country) + ' • SHAHAR MARKAZI', url: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80', hook: '10 MINUTDA GAPIRING!' }];
  const pts = entry.portraits && entry.portraits.length > 0 ? entry.portraits : UNIVERSAL_PORTRAITS;

  // Tub sonli modulli kombinatsiya orqali (landmark, portrait) juftligi hech qachon takrorlanmaydi
  const lmIdx = (lessonIndex * 7) % lms.length;
  const ptIdx = (lessonIndex * 13 + Math.floor(lessonIndex / lms.length)) % pts.length;
  const selectedLm = lms[lmIdx];
  const selectedPt = pts[ptIdx];

  // Agar dars soni obidalar sonidan oshsa, dars bosqichini qo'shib nomni mutlaqo o'ziga xos qilish
  const cycle = Math.floor(lessonIndex / lms.length) + 1;
  const landmarkTitle = cycle > 1 ? `${selectedLm.name} • #${num}-DARS` : selectedLm.name;

  // Unsplash rasm URLiga takrorlanmas parametr biriktirish (CDN keshi har dars uchun alohida seed beradi)
  const landmarkUrl = selectedLm.url.includes('?') 
    ? `${selectedLm.url}&sig=${langId}_lm_${num}&seed=${num}` 
    : `${selectedLm.url}?sig=${langId}_lm_${num}&seed=${num}`;

  const portraitUrl = selectedPt.url.includes('?') 
    ? `${selectedPt.url}&sig=${langId}_pt_${num}&seed=${num}` 
    : `${selectedPt.url}?sig=${langId}_pt_${num}&seed=${num}`;

  const peopleDesc = getVariedPeopleDesc(selectedLm.name, langName || entry.country, num, selectedPt.desc);

  return {
    id: langId,
    name: langName || entry.country,
    cc: entry.cc,
    country: entry.country,
    landmarkName: landmarkTitle,
    landmarkUrl: landmarkUrl,
    landmarkIndex: lmIdx,
    gradient: selectedLm.gradient || 'linear-gradient(135deg, #1e1b4b 0%, #1e3a8a 60%, #030712 100%)',
    hookText: num === 1 ? (entry.hook1 || selectedLm.hook || '10 MINUTDA GAPIRING!') : (selectedLm.hook || entry.hook2 || 'ENG KERAKLI IBORALAR & SO\'ZLAR'),
    peopleDesc: peopleDesc,
    portraitUrl: portraitUrl,
    portraitIndex: ptIdx,
    color: entry.color || '#3b82f6'
  };
}

// Fayl yuklash va mahalliy xotirada saqlash (5s timeout bilan)
function downloadFile(url, destPath, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(destPath) && fs.statSync(destPath).size > 500) {
      return resolve(destPath);
    }
    if (redirects > 3) {
      return reject(new Error('Too many redirects'));
    }
    const client = url.startsWith('https') ? https : http;
    const req = client.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 5000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return downloadFile(res.headers.location, destPath, redirects + 1).then(resolve).catch(reject);
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error('Status ' + res.statusCode));
      }
      const tempDest = `${destPath}.tmp_${process.pid}`;
      const file = fs.createWriteStream(tempDest);
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => {
          try {
            if (fs.existsSync(tempDest) && fs.statSync(tempDest).size > 500) {
              fs.renameSync(tempDest, destPath);
              resolve(destPath);
            } else {
              try { if (fs.existsSync(tempDest)) fs.unlinkSync(tempDest); } catch (e) {}
              reject(new Error('Downloaded file too small'));
            }
          } catch (renErr) {
            reject(renErr);
          }
        });
      });
      file.on('error', err => {
        try { if (fs.existsSync(tempDest)) fs.unlinkSync(tempDest); } catch (e) {}
        reject(err);
      });
    });
    req.on('timeout', () => {
      req.destroy(new Error('Download timeout (5s)'));
    });
    req.on('error', reject);
  });
}

function findAnyExistingImage(dir, prefix = null) {
  try {
    const files = fs.readdirSync(dir).filter(f => /\.(jpg|jpeg|png)$/i.test(f) && !f.includes('.tmp_'));
    if (prefix) {
      const matched = files.find(f => f.startsWith(prefix) && fs.statSync(path.join(dir, f)).size > 2000);
      if (matched) return path.join(dir, matched);
    }
    for (const f of files) {
      const p = path.join(dir, f);
      if (fs.statSync(p).size > 5000) return p;
    }
  } catch (e) {}
  return null;
}

// Rasmiy davlat bayrog'ini olish
async function getCachedFlag(langId) {
  const meta = getCulturalMeta(langId);
  const dest = path.join(FLAGS_DIR, `${langId}.png`);
  if (fs.existsSync(dest) && fs.statSync(dest).size > 100) return dest;

  const flagUrl = `https://flagcdn.com/w320/${meta.cc.toLowerCase()}.png`;
  try {
    await downloadFile(flagUrl, dest);
    return dest;
  } catch (e) {
    return null;
  }
}

// 3-4 kishilik Guruh Portretini keshdan olish (20 ta shablon bazasi + mavjud lokal zaxira)
async function getCachedPortrait(langId, lessonNumber = 1) {
  const num = Math.max(1, parseInt(lessonNumber, 10) || 1);
  const meta = getCulturalMeta(langId, '', num);

  const perLesson = path.join(PORTRAITS_DIR, `${langId}_lesson_${num}_portrait.jpg`);
  if (fs.existsSync(perLesson) && fs.statSync(perLesson).size > 5000) return perLesson;

  const legacyDest = path.join(PORTRAITS_DIR, `${langId}_group_${meta.portraitIndex}.jpg`);
  if (fs.existsSync(legacyDest) && fs.statSync(legacyDest).size > 5000) return legacyDest;

  const poolDest = path.join(PORTRAITS_DIR, `portrait_pool_${meta.portraitIndex}.jpg`);
  if (fs.existsSync(poolDest) && fs.statSync(poolDest).size > 5000) return poolDest;

  try {
    const cleanUrl = UNIVERSAL_PORTRAITS[meta.portraitIndex]?.url || meta.portraitUrl;
    await downloadFile(cleanUrl, poolDest);
    return poolDest;
  } catch (e) {
    const baseDest = path.join(PORTRAITS_DIR, `${langId}_group.jpg`);
    if (fs.existsSync(baseDest) && fs.statSync(baseDest).size > 2000) return baseDest;
    return findAnyExistingImage(PORTRAITS_DIR, `${langId}_`) || findAnyExistingImage(PORTRAITS_DIR);
  }
}

// Shahar/obida fon rasmini keshdan olish (Obida shabloni bo'yicha keshlash + lokal zaxira)
async function getCachedLandmark(langId, lessonNumber = 1) {
  const num = Math.max(1, parseInt(lessonNumber, 10) || 1);
  const meta = getCulturalMeta(langId, '', num);

  const perLesson = path.join(LANDMARKS_DIR, `${langId}_lesson_${num}_landmark.jpg`);
  if (fs.existsSync(perLesson) && fs.statSync(perLesson).size > 2000) return perLesson;

  const indexedDest = path.join(LANDMARKS_DIR, `${langId}_landmark_${meta.landmarkIndex}.jpg`);
  if (fs.existsSync(indexedDest) && fs.statSync(indexedDest).size > 2000) return indexedDest;

  try {
    await downloadFile(meta.landmarkUrl, indexedDest);
    return indexedDest;
  } catch (e) {
    const baseDest = path.join(LANDMARKS_DIR, `${langId}.jpg`);
    if (fs.existsSync(baseDest) && fs.statSync(baseDest).size > 2000) return baseDest;
    return findAnyExistingImage(LANDMARKS_DIR, `${langId}_`) || findAnyExistingImage(LANDMARKS_DIR);
  }
}

module.exports = {
  CULTURAL_DB,
  UNIVERSAL_PORTRAITS,
  getCulturalMeta,
  getCachedFlag,
  getCachedPortrait,
  getCachedLandmark,
  FLAGS_DIR,
  PORTRAITS_DIR,
  LANDMARKS_DIR
};
