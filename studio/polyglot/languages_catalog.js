// main/polyglot/languages_catalog.js
// 77 ta jahon tillari to'liq katalogi, YouTube jadvali va TTS ovoz konfiguratsiyasi

const LANGUAGES_77 = [
  // --- 1. MAVJUD VA TO'LIQ TAYYOR TILLAR (HECH QACHON O'CHIRILMAYDI) ---
  {
    id: 'russian',
    name: 'Rus tili',
    flag: '🇷🇺',
    native: 'Русский',
    cat: 'mega',
    t1: '09:00',
    t2: '15:30',
    total: 200,
    status: 'ready',
    voice: 'ru-RU-SvetlanaNeural',
    isExisting: true
  },
  {
    id: 'turkish',
    name: 'Turk tili',
    flag: '🇹🇷',
    native: 'Türkçe',
    cat: 'turkic',
    t1: '09:22',
    t2: '15:18',
    total: 100,
    status: 'ready',
    voice: 'tr-TR-EmelNeural',
    isExisting: true
  },

  // --- 2. YANGI 75 TA JAHON TILLARI (ROUND-ROBIN TARTIBIDA HAR BIRIDAN 200 TA DARS) ---
  { id: 'english', name: 'Ingliz tili', flag: '🇬🇧', native: 'English', cat: 'mega', t1: '06:17', t2: '18:21', total: 200, voice: 'en-US-JennyNeural' },
  { id: 'german', name: 'Nemis tili', flag: '🇩🇪', native: 'Deutsch', cat: 'mega', t1: '09:11', t2: '12:55', total: 200, voice: 'de-DE-TanjaNeural', fallbackVoice: 'de-DE-ChristophNeural' },
  { id: 'spanish', name: 'Ispan tili', flag: '🇪🇸', native: 'Español', cat: 'mega', t1: '07:43', t2: '19:14', total: 200, voice: 'es-ES-ElviraNeural', fallbackVoice: 'es-ES-XimenaNeural' },
  { id: 'kazakh', name: 'Qozoq tili', flag: '🇰🇿', native: 'Қазақ тілі', cat: 'turkic', t1: '08:24', t2: '16:38', total: 200, voice: 'kk-KZ-AigulNeural' },
  { id: 'korean', name: 'Koreys tili', flag: '🇰🇷', native: '한국어', cat: 'mega', t1: '07:08', t2: '21:19', total: 200, voice: 'ko-KR-SunHiNeural' },
  { id: 'karakalpak', name: 'Qoraqalpoq tili', flag: '🏴', native: 'Qaraqalpaq tili', cat: 'turkic', t1: '09:36', t2: '15:42', total: 200, voice: 'uz-UZ-MadinaNeural' },
  { id: 'arabic', name: 'Arab tili', flag: '🇸🇦', native: 'العربية', cat: 'mega', t1: '05:44', t2: '17:16', total: 200, voice: 'ar-SA-ZariyahNeural' },
  { id: 'french', name: 'Fransuz tili', flag: '🇫🇷', native: 'Français', cat: 'mega', t1: '10:23', t2: '16:51', total: 200, voice: 'fr-FR-YvetteNeural', fallbackVoice: 'fr-FR-YvesNeural' },
  { id: 'chinese', name: 'Xitoy tili', flag: '🇨🇳', native: '中文', cat: 'mega', t1: '08:35', t2: '20:07', total: 200, voice: 'zh-CN-XiaoxiaoNeural' },
  { id: 'hindi', name: 'Hind tili', flag: '🇮🇳', native: 'हिन्दी', cat: 'mideast', t1: '11:09', t2: '17:41', total: 200, voice: 'hi-IN-SwaraNeural' },
  { id: 'italian', name: 'Italyan tili', flag: '🇮🇹', native: 'Italiano', cat: 'europe', t1: '10:48', t2: '22:15', total: 200, voice: 'it-IT-ElsaNeural' },
  { id: 'persian', name: 'Fors tili', flag: '🇮🇷', native: 'فارسی', cat: 'mideast', t1: '06:52', t2: '18:37', total: 200, voice: 'fa-IR-DilaraNeural' },
  { id: 'vietnamese', name: 'Vyetnam tili', flag: '🇻🇳', native: 'Tiếng Việt', cat: 'asia', t1: '07:29', t2: '14:53', total: 200, voice: 'vi-VN-HoaiMyNeural' },
  { id: 'urdu', name: 'Urdu tili', flag: '🇵🇰', native: 'اردو', cat: 'mideast', t1: '11:34', t2: '19:48', total: 200, voice: 'ur-PK-UzmaNeural' },
  { id: 'azerbaijani', name: 'Ozarbayjon tili', flag: '🇦🇿', native: 'Azərbaycan', cat: 'turkic', t1: '09:54', t2: '18:06', total: 200, voice: 'az-AZ-BanuNeural' },
  { id: 'dari', name: 'Dariy tili', flag: '🇦🇫', native: 'دری', cat: 'mideast', t1: '06:33', t2: '16:19', total: 200, voice: 'fa-IR-FaridNeural' },
  { id: 'polish', name: 'Polyak tili', flag: '🇵🇱', native: 'Polski', cat: 'europe', t1: '10:04', t2: '17:28', total: 200, voice: 'pl-PL-ZofiaNeural' },
  { id: 'greek', name: 'Grek tili', flag: '🇬🇷', native: 'Ελληνικά', cat: 'europe', t1: '08:16', t2: '20:42', total: 200, voice: 'el-GR-AthinaNeural' },
  { id: 'japanese', name: 'Yapon tili', flag: '🇯🇵', native: '日本語', cat: 'mega', t1: '07:51', t2: '21:33', total: 200, voice: 'ja-JP-NanamiNeural' },
  { id: 'bosnian', name: 'Bosniya tili', flag: '🇧🇦', native: 'Bosanski', cat: 'europe', t1: '09:22', t2: '15:18', total: 200, voice: 'bs-BA-VesnaNeural' },
  { id: 'tajik', name: 'Tojik tili', flag: '🇹🇯', native: 'Тоҷикӣ', cat: 'mideast', t1: '06:05', t2: '19:27', total: 200, voice: 'ru-RU-SvetlanaNeural' },
  { id: 'kyrgyz', name: 'Qirg\'iz tili', flag: '🇰🇬', native: 'Кыргызча', cat: 'turkic', t1: '08:41', t2: '16:02', total: 200, voice: 'kk-KZ-AigulNeural' },
  { id: 'turkmen', name: 'Turkman tili', flag: '🇹🇲', native: 'Türkmençe', cat: 'turkic', t1: '09:47', t2: '17:35', total: 200, voice: 'tr-TR-EmelNeural' },
  { id: 'portuguese', name: 'Portugal tili', flag: '🇵🇹', native: 'Português', cat: 'europe', t1: '07:38', t2: '20:25', total: 200, voice: 'pt-PT-RaquelNeural' },
  { id: 'dutch', name: 'Niderland (Golland)', flag: '🇳🇱', native: 'Nederlands', cat: 'europe', t1: '10:15', t2: '18:52', total: 200, voice: 'nl-NL-ColetteNeural' },
  { id: 'swedish', name: 'Shved tili', flag: '🇸🇪', native: 'Svenska', cat: 'europe', t1: '11:42', t2: '19:08', total: 200, voice: 'sv-SE-SofieNeural' },
  { id: 'norwegian', name: 'Norveg tili', flag: '🇳🇴', native: 'Norsk', cat: 'europe', t1: '10:37', t2: '18:13', total: 200, voice: 'nb-NO-PernilleNeural' },
  { id: 'danish', name: 'Daniya tili', flag: '🇩🇰', native: 'Dansk', cat: 'europe', t1: '09:18', t2: '17:09', total: 200, voice: 'da-DK-ChristelNeural' },
  { id: 'finnish', name: 'Fin tili', flag: '🇫🇮', native: 'Suomi', cat: 'europe', t1: '11:21', t2: '20:54', total: 200, voice: 'fi-FI-NooraNeural' },
  { id: 'hungarian', name: 'Venger tili', flag: '🇭🇺', native: 'Magyar', cat: 'europe', t1: '08:56', t2: '16:44', total: 200, voice: 'hu-HU-NoemiNeural' },
  { id: 'romanian', name: 'Rumin tili', flag: '🇷🇴', native: 'Română', cat: 'europe', t1: '09:07', t2: '17:58', total: 200, voice: 'ro-RO-AlinaNeural' },
  { id: 'ukrainian', name: 'Ukrain tili', flag: '🇺🇦', native: 'Українська', cat: 'europe', t1: '08:11', t2: '19:39', total: 200, voice: 'uk-UA-PolinaNeural' },
  { id: 'czech', name: 'Chex tili', flag: '🇨🇿', native: 'Čeština', cat: 'europe', t1: '10:52', t2: '18:31', total: 200, voice: 'cs-CZ-VlastaNeural' },
  { id: 'bulgarian', name: 'Bolgar tili', flag: '🇧🇬', native: 'Български', cat: 'europe', t1: '09:43', t2: '16:26', total: 200, voice: 'bg-BG-KalinaNeural' },
  { id: 'serbian', name: 'Serb tili', flag: '🇷🇸', native: 'Српски', cat: 'europe', t1: '11:15', t2: '19:57', total: 200, voice: 'sr-RS-SophieNeural' },
  { id: 'croatian', name: 'Xorvat tili', flag: '🇭🇷', native: 'Hrvatski', cat: 'europe', t1: '10:31', t2: '17:49', total: 200, voice: 'hr-HR-GabrijelaNeural' },
  { id: 'slovak', name: 'Slovak tili', flag: '🇸🇰', native: 'Slovenčina', cat: 'europe', t1: '11:03', t2: '18:41', total: 200, voice: 'sk-SK-ViktoriaNeural' },
  { id: 'slovenian', name: 'Sloven tili', flag: '🇸🇮', native: 'Slovenščina', cat: 'europe', t1: '10:19', t2: '17:12', total: 200, voice: 'sl-SI-PetraNeural' },
  { id: 'lithuanian', name: 'Litva tili', flag: '🇱🇹', native: 'Lietuvių', cat: 'europe', t1: '11:39', t2: '20:18', total: 200, voice: 'lt-LT-OnaNeural' },
  { id: 'latvian', name: 'Latish tili', flag: '🇱🇻', native: 'Latviešu', cat: 'europe', t1: '10:44', t2: '19:22', total: 200, voice: 'lv-LV-EveritaNeural' },
  { id: 'estonian', name: 'Eston tili', flag: '🇪🇪', native: 'Eesti', cat: 'europe', t1: '11:28', t2: '20:47', total: 200, voice: 'et-EE-AnuNeural' },
  { id: 'indonesian', name: 'Indonez tili', flag: '🇮🇩', native: 'Bahasa Indonesia', cat: 'asia', t1: '06:46', t2: '15:33', total: 200, voice: 'id-ID-GadisNeural' },
  { id: 'malay', name: 'Malay tili', flag: '🇲🇾', native: 'Bahasa Melayu', cat: 'asia', t1: '07:18', t2: '16:15', total: 200, voice: 'ms-MY-YasminNeural' },
  { id: 'thai', name: 'Tailand tili', flag: '🇹🇭', native: 'ไทย', cat: 'asia', t1: '08:29', t2: '17:22', total: 200, voice: 'th-TH-PremwadeeNeural' },
  { id: 'filipino', name: 'Filippin tili', flag: '🇵🇭', native: 'Tagalog', cat: 'asia', t1: '07:57', t2: '18:47', total: 200, voice: 'fil-PH-BlessicaNeural' },
  { id: 'burmese', name: 'Birma tili', flag: '🇲🇲', native: 'မြန်မာဘာသာ', cat: 'asia', t1: '08:52', t2: '19:11', total: 200, voice: 'my-MM-NilarNeural' },
  { id: 'khmer', name: 'Khmer tili', flag: '🇰🇭', native: 'ភាសាខ្មែរ', cat: 'asia', t1: '09:28', t2: '16:58', total: 200, voice: 'km-KH-SreymomNeural' },
  { id: 'mongolian', name: 'Mo\'g\'ul tili', flag: '🇲🇳', native: 'Монгол', cat: 'asia', t1: '08:02', t2: '18:19', total: 200, voice: 'mn-MN-YesuiNeural' },
  { id: 'irish', name: 'Irland tili', flag: '🇮🇪', native: 'Gaeilge', cat: 'europe', t1: '11:47', t2: '21:04', total: 200, voice: 'ga-IE-OrlaNeural' },
  { id: 'icelandic', name: 'Island tili', flag: '🇮🇸', native: 'Íslenska', cat: 'europe', t1: '11:58', t2: '21:46', total: 200, voice: 'is-IS-GudrunNeural' },
  { id: 'albanian', name: 'Alban tili', flag: '🇦🇱', native: 'Shqip', cat: 'europe', t1: '10:12', t2: '19:02', total: 200, voice: 'sq-AL-AnilaNeural' },
  { id: 'georgian', name: 'Gruzin tili', flag: '🇬🇪', native: 'ქართული', cat: 'europe', t1: '09:31', t2: '18:16', total: 200, voice: 'ka-GE-EkaNeural' },
  { id: 'armenian', name: 'Arman tili', flag: '🇦🇲', native: 'Հայերեն', cat: 'mideast', t1: '09:49', t2: '17:39', total: 200, voice: 'ru-RU-SvetlanaNeural' },
  { id: 'swahili', name: 'Suaxili tili', flag: '🇰🇪', native: 'Kiswahili', cat: 'africa', t1: '07:22', t2: '15:47', total: 200, voice: 'sw-KE-ZuriNeural' },
  { id: 'afrikaans', name: 'Afrikaans tili', flag: '🇿🇦', native: 'Afrikaans', cat: 'africa', t1: '08:38', t2: '16:29', total: 200, voice: 'af-ZA-AdriNeural' },
  { id: 'amharic', name: 'Amxar tili', flag: '🇪🇹', native: 'አማርኛ', cat: 'africa', t1: '06:58', t2: '17:04', total: 200, voice: 'am-ET-MekdesNeural' },
  { id: 'yoruba', name: 'Yoruba tili', flag: '🇳🇬', native: 'Èdè Yorùbá', cat: 'africa', t1: '07:34', t2: '16:41', total: 200, voice: 'sw-KE-ZuriNeural' },
  { id: 'zulu', name: 'Zulu tili', flag: '🇿🇦', native: 'isiZulu', cat: 'africa', t1: '08:44', t2: '18:26', total: 200, voice: 'zu-ZA-ThandoNeural' },
  { id: 'hebrew', name: 'Ibroniy (Ivrit)', flag: '🇮🇱', native: 'עברית', cat: 'mideast', t1: '07:47', t2: '20:38', total: 200, voice: 'he-IL-HilaNeural' },
  { id: 'tamil', name: 'Tamil tili', flag: '🇮🇳', native: 'தமிழ்', cat: 'asia', t1: '11:06', t2: '21:12', total: 200, voice: 'ta-IN-PallaviNeural' },
  { id: 'telugu', name: 'Telugu tili', flag: '🇮🇳', native: 'తెలుగు', cat: 'asia', t1: '11:18', t2: '21:26', total: 200, voice: 'te-IN-ShrutiNeural' },
  { id: 'marathi', name: 'Marati tili', flag: '🇮🇳', native: 'मराठी', cat: 'asia', t1: '11:31', t2: '21:41', total: 200, voice: 'mr-IN-AarohiNeural' },
  { id: 'gujarati', name: 'Gujarat tili', flag: '🇮🇳', native: 'ગુજરાતી', cat: 'asia', t1: '11:44', t2: '21:53', total: 200, voice: 'gu-IN-DhwaniNeural' },
  { id: 'nepali', name: 'Nepal tili', flag: '🇳🇵', native: 'नेपाली', cat: 'asia', t1: '08:19', t2: '17:44', total: 200, voice: 'ne-NP-HemkalaNeural' },
  { id: 'sinhala', name: 'Singal tili', flag: '🇱🇰', native: 'සිංහල', cat: 'asia', t1: '09:14', t2: '18:34', total: 200, voice: 'si-LK-ThiliniNeural' },
  { id: 'catalan', name: 'Katalan tili', flag: '🇪🇸', native: 'Català', cat: 'europe', t1: '10:26', t2: '19:43', total: 200, voice: 'ca-ES-JoanaNeural' },
  { id: 'kurdish', name: 'Kurd tili', flag: '🇵🇸', native: 'Kurdî', cat: 'mideast', t1: '06:39', t2: '17:51', total: 200, voice: 'tr-TR-AhmetNeural' },
  { id: 'pashto', name: 'Pushtu tili', flag: '🇦🇫', native: 'پښتو', cat: 'mideast', t1: '06:21', t2: '16:34', total: 200, voice: 'ps-AF-GulNawazNeural' },
  { id: 'bengali', name: 'Bengal tili', flag: '🇧🇩', native: 'বাংলা', cat: 'asia', t1: '08:07', t2: '19:17', total: 200, voice: 'bn-BD-NabanitaNeural' },
  { id: 'punjabi', name: 'Panjob tili', flag: '🇮🇳', native: 'ਪੰਜਾਬੀ', cat: 'asia', t1: '09:03', t2: '20:12', total: 200, voice: 'ur-PK-AsadNeural' },
  { id: 'tatar', name: 'Tatar tili', flag: '🇷🇺', native: 'Татар теле', cat: 'turkic', t1: '08:27', t2: '15:56', total: 200, voice: 'kk-KZ-AigulNeural' },
  { id: 'bashkir', name: 'Boshqird tili', flag: '🇷🇺', native: 'Башҡорт теле', cat: 'turkic', t1: '08:46', t2: '16:18', total: 200, voice: 'kk-KZ-DauletNeural' },
  { id: 'uyghur', name: 'Uyg\'ur tili', flag: '🇨🇳', native: 'ئۇيغۇرچە', cat: 'turkic', t1: '07:14', t2: '17:46', total: 200, voice: 'kk-KZ-AigulNeural' },
  { id: 'macedonian', name: 'Makedon tili', flag: '🇲🇰', native: 'Македонски', cat: 'europe', t1: '10:39', t2: '18:09', total: 200, voice: 'mk-MK-MarijaNeural' },
  { id: 'belarusian', name: 'Belarus tili', flag: '🇧🇾', native: 'Беларуская', cat: 'europe', t1: '08:14', t2: '19:24', total: 200, voice: 'uk-UA-PolinaNeural' }
];

// 1 oydan so'ng maxsus o'zimizning TTS modeli ishlab chiqiladigan Zaxira Tillari (fors va dariy tillari rasmiy fa-IR ovozlariga ega bo'lgani uchun faol tillarga o'tkazilgan)
const RESERVE_LANGUAGES_13 = [
  { id: 'karakalpak', name: 'Qoraqalpoq tili', flag: '🏴', native: 'Qaraqalpaq tili', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'kaa', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'tajik', name: 'Tojik tili', flag: '🇹🇯', native: 'Тоҷикӣ', cat: 'mideast', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'tg-TJ', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'kyrgyz', name: 'Qirg\'iz tili', flag: '🇰🇬', native: 'Кыргызча', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'ky-KG', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'turkmen', name: 'Turkman tili', flag: '🇹🇲', native: 'Türkmençe', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'tk-TM', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'armenian', name: 'Arman tili', flag: '🇦🇲', native: 'Հայերեն', cat: 'mideast', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'hy-AM', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'yoruba', name: 'Yoruba tili', flag: '🇳🇬', native: 'Èdè Yorùbá', cat: 'africa', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'yo-NG', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'kurdish', name: 'Kurd tili', flag: '🇵🇸', native: 'Kurdî', cat: 'mideast', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'ku-TR', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'tatar', name: 'Tatar tili', flag: '🇷🇺', native: 'Татар теле', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'tt-RU', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'bashkir', name: 'Boshqird tili', flag: '🇷🇺', native: 'Башҡорт теле', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'ba-RU', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'uyghur', name: 'Uyg\'ur tili', flag: '🇨🇳', native: 'ئۇيغۇرچە', cat: 'turkic', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'ug-CN', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'belarusian', name: 'Belarus tili', flag: '🇧🇾', native: 'Беларуская', cat: 'europe', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'be-BY', note: '1 oydan so\'ng maxsus neyron TTS modeli ishlab chiqiladi' },
  { id: 'punjabi', name: 'Panjob tili', flag: '🇮🇳', native: 'ਪੰਜਾਬੀ', cat: 'asia', total: 200, status: 'stage_2_custom_tts', targetVoiceLang: 'pa-IN', note: 'Urdu ovozi Gurmuhi alifbosini o\'qiy olmagani uchun maxsus TTS kutilmoqda' }
];

const VERIFIED_FALLBACK_VOICES = {
  russian: 'ru-RU-DmitryNeural',
  turkish: 'tr-TR-AhmetNeural',
  english: 'en-US-AvaNeural',
  german: 'de-DE-ChristophNeural',
  spanish: 'es-ES-XimenaNeural',
  kazakh: 'kk-KZ-DauletNeural',
  korean: 'ko-KR-HyunsuMultilingualNeural',
  karakalpak: 'uz-UZ-SardorNeural',
  arabic: 'ar-SA-HamedNeural',
  french: 'fr-FR-YvesNeural',
  chinese: 'zh-CN-XiaoyiNeural',
  hindi: 'hi-IN-MadhurNeural',
  italian: 'it-IT-GiuseppeMultilingualNeural',
  persian: 'fa-IR-FaridNeural',
  vietnamese: 'vi-VN-NamMinhNeural',
  urdu: 'ur-PK-AsadNeural',
  azerbaijani: 'az-AZ-BabekNeural',
  dari: 'fa-IR-DilaraNeural',
  polish: 'pl-PL-MarekNeural',
  greek: 'el-GR-NestorasNeural',
  japanese: 'ja-JP-KeitaNeural',
  bosnian: 'bs-BA-GoranNeural',
  tajik: 'ru-RU-DmitryNeural',
  kyrgyz: 'kk-KZ-DauletNeural',
  turkmen: 'tr-TR-AhmetNeural',
  portuguese: 'pt-PT-DuarteNeural',
  dutch: 'nl-NL-FennaNeural',
  swedish: 'sv-SE-MattiasNeural',
  norwegian: 'nb-NO-FinnNeural',
  danish: 'da-DK-JeppeNeural',
  finnish: 'fi-FI-HarriNeural',
  hungarian: 'hu-HU-TamasNeural',
  romanian: 'ro-RO-EmilNeural',
  ukrainian: 'uk-UA-OstapNeural',
  czech: 'cs-CZ-AntoninNeural',
  bulgarian: 'bg-BG-BorislavNeural',
  serbian: 'sr-RS-NicholasNeural',
  croatian: 'hr-HR-SreckoNeural',
  slovak: 'sk-SK-LukasNeural',
  slovenian: 'sl-SI-RokNeural',
  lithuanian: 'lt-LT-LeonasNeural',
  latvian: 'lv-LV-NilsNeural',
  estonian: 'et-EE-KertNeural',
  indonesian: 'id-ID-ArdiNeural',
  malay: 'ms-MY-OsmanNeural',
  thai: 'th-TH-NiwatNeural',
  filipino: 'fil-PH-AngeloNeural',
  burmese: 'my-MM-ThihaNeural',
  khmer: 'km-KH-PisethNeural',
  mongolian: 'mn-MN-BataaNeural',
  irish: 'ga-IE-ColmNeural',
  icelandic: 'is-IS-GunnarNeural',
  albanian: 'sq-AL-IlirNeural',
  georgian: 'ka-GE-GiorgiNeural',
  armenian: 'ru-RU-DmitryNeural',
  swahili: 'sw-KE-RafikiNeural',
  afrikaans: 'af-ZA-WillemNeural',
  amharic: 'am-ET-AmehaNeural',
  yoruba: 'sw-KE-RafikiNeural',
  zulu: 'zu-ZA-ThembaNeural',
  hebrew: 'he-IL-AvriNeural',
  tamil: 'ta-IN-ValluvarNeural',
  telugu: 'te-IN-MohanNeural',
  marathi: 'mr-IN-ManoharNeural',
  gujarati: 'gu-IN-NiranjanNeural',
  nepali: 'ne-NP-SagarNeural',
  sinhala: 'si-LK-SameeraNeural',
  catalan: 'ca-ES-EnricNeural',
  kurdish: 'tr-TR-EmelNeural',
  pashto: 'ps-AF-LatifaNeural',
  bengali: 'bn-BD-PradeepNeural',
  punjabi: 'ur-PK-UzmaNeural',
  tatar: 'kk-KZ-DauletNeural',
  bashkir: 'kk-KZ-AigulNeural',
  uyghur: 'kk-KZ-DauletNeural',
  macedonian: 'mk-MK-AleksandarNeural',
  belarusian: 'uk-UA-OstapNeural'
};

LANGUAGES_77.forEach((lang) => {
  if (!lang.fallbackVoice && VERIFIED_FALLBACK_VOICES[lang.id]) {
    lang.fallbackVoice = VERIFIED_FALLBACK_VOICES[lang.id];
  }
});

const RESERVE_IDS = new Set(RESERVE_LANGUAGES_13.map(l => l.id));

// O'zbek tili tushuntiruvchi diktori
const NARRATOR_VOICE = 'uz-UZ-MadinaNeural';

// Hozirgi 100% rasmiy ona tili ovoziga ega faol 62 ta til
const ACTIVE_LANGUAGES_62 = LANGUAGES_77.filter(l => !l.isExisting && !RESERVE_IDS.has(l.id));

// Orqaga muvofiqlik uchun (Orchestrator va Cluster bevosita faol sifatli tillarni oladi)
const NEW_LANGUAGES_75 = ACTIVE_LANGUAGES_62;

// Ko'p auditoriyali kurslar (Rus, Ingliz, Turk ona tilidagi auditoriya uchun)
let MULTI_AUDIENCE_COURSES = [];
try {
  ({ MULTI_AUDIENCE_COURSES } = require('./multi_audience_catalog'));
} catch (e) {
  MULTI_AUDIENCE_COURSES = [];
}
const ALL_LANGUAGES_WITH_MULTI = [...LANGUAGES_77, ...MULTI_AUDIENCE_COURSES];

// ETA va Metrikalarni hisoblovchi yordamchi
function calculateEtaMetrics(completedPolyglotCount = 0, avgSecondsPerLesson = 50) {
  const totalPolyglotLessons = ACTIVE_LANGUAGES_62.length * 200; // 62 * 200 = 12,400
  const totalAllLessons = totalPolyglotLessons + 300; // 12,700 (Rus 200 + Turk 100)
  const allCompleted = completedPolyglotCount + 300;

  const currentRound = Math.floor(completedPolyglotCount / ACTIVE_LANGUAGES_62.length) + 1;
  const currentRoundIndex = completedPolyglotCount % ACTIVE_LANGUAGES_62.length;
  const remainingInRound = ACTIVE_LANGUAGES_62.length - currentRoundIndex;
  const remainingTotal = totalPolyglotLessons - completedPolyglotCount;

  const roundSeconds = remainingInRound * avgSecondsPerLesson;
  const totalSeconds = remainingTotal * avgSecondsPerLesson;

  function formatDuration(sec, capOneWeek = false) {
    if (sec <= 0) return 'Tugatildi';
    if (capOneWeek && sec > 7 * 86400) return "1 haftadan ko'p";
    const days = Math.floor(sec / 86400);
    const hours = Math.floor((sec % 86400) / 3600);
    const minutes = Math.floor((sec % 3600) / 60);
    if (days > 0) return `${days} kun ${hours} soat`;
    if (hours > 0) return `${hours} soat ${minutes} daq`;
    return `${minutes} daqiqa`;
  }

  return {
    totalLanguages: 64, // 62 yangi + 2 mavjud
    newLanguagesCount: ACTIVE_LANGUAGES_62.length,
    reserveLanguagesCount: RESERVE_LANGUAGES_13.length,
    existingLanguagesCount: 2,
    totalAllLessons,
    allCompleted,
    completedPolyglotCount,
    totalPolyglotLessons,
    percentComplete: Number(((allCompleted / totalAllLessons) * 100).toFixed(1)),
    currentRound: Math.min(currentRound, 200),
    currentRoundIndex,
    remainingInRound,
    roundEtaText: formatDuration(roundSeconds),
    totalEtaText: formatDuration(totalSeconds, true),
    avgSecondsPerLesson,
    dailyRenderCapacity: Math.round(86400 / avgSecondsPerLesson),
    dailyYoutubeUploadCount: 10, // YouTube xavfsiz 60% anti-spam kvotasi (kuniga 10 ta video)
    roundPublishDays: Number((ACTIVE_LANGUAGES_62.length / 10).toFixed(1)), // Har bir Round 62 til = ~6.2 kun
    totalPublishDays: Math.ceil(totalPolyglotLessons / 10), // 12,400 dars / 10 = 1,240 kun (~3.4 yil)
    youtubePacingRule: "Round-Robin tartibida: barcha tillardan 1-dars chiqmaguncha 2-dars chiqmaydi"
  };
}

module.exports = {
  LANGUAGES_77,
  NEW_LANGUAGES_75,
  ACTIVE_LANGUAGES_62,
  RESERVE_LANGUAGES_13,
  MULTI_AUDIENCE_COURSES,
  ALL_LANGUAGES_WITH_MULTI,
  VERIFIED_FALLBACK_VOICES,
  NARRATOR_VOICE,
  calculateEtaMetrics
};
