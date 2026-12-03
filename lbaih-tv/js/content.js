/* Lbaih TV — screen content for the hospital. Only real content belongs here: anything left empty
   is not shown on the TV. The client design content is in js/design-content.js (used when config.designContent is true). */
(function (W) {
  'use strict';
  function IT(id, en, ar, de, da, kc, na, ok, we, wa) { return { id: id, en: en, ar: ar, de: de, da: da, kc: kc, na: na, ok: ok, we: we, wa: wa }; }
  function LI(id, cat, en, ar, fr, min, url, credit, langs) { return { id: id, cat: cat, en: en, ar: ar, fr: fr, min: min, url: url || null, credit: credit || null, langs: langs || null }; }

  W.LBAIH_CONTENT = {
    /* ---- Home tiles (design: SVC) ---- */
    SVC: [
      { k: 'livetv', ic: 'tv', c: '#1f74b7', c2: '#124a77', en: 'Television', ar: 'التلفزيون', wide: 1, note: ['Live channels and on demand', 'القنوات المباشرة وحسب الطلب'] },
      { k: 'relax', ic: 'lotus', c: '#3d8f86', c2: '#235c56', en: 'Relax', ar: 'الاسترخاء', fr: 'Détente', note: ['Breathing, calming sounds and quiet scenes', 'تنفس وأصوات هادئة ومشاهد مريحة', 'Respiration, sons apaisants et paysages calmes'] },
      { k: 'health', ic: 'heart', c: '#2b8fc4', c2: '#17587f', en: 'My Health', ar: 'صحتي', note: ['Your care team, your stay and your day', 'فريق رعايتك وإقامتك ويومك', 'Votre équipe de soins, votre séjour et votre journée'] },
      { k: 'education', ic: 'grad', c: '#3f7fb0', c2: '#244f73', en: 'Patient education', ar: 'التثقيف الصحي', fr: 'Éducation du patient', note: ['Prescribed videos and a library', 'فيديوهات موصوفة ومكتبة', 'Vidéos prescrites et bibliothèque'] },
      { k: 'meals', ic: 'cloche', c: '#5f8f3c', c2: '#3c6127', en: 'Meals', ar: 'الطعام', note: ['Browse the menu for today and tomorrow', 'تصفّح قائمة اليوم وغداً', 'Parcourez le menu d’aujourd’hui et de demain'] },
      { k: 'requests', ic: 'bell', c: '#8c4a58', c2: '#5e2f39', en: 'Services', ar: 'الخدمات', fr: 'Services', note: ['Hospital information and your feedback', 'معلومات المستشفى ورأيك', 'Informations pratiques et votre avis'] },
      { k: 'faith', ic: 'book', c: '#7a4f78', c2: '#513350', en: 'Prayer & Quran', ar: 'الصلاة والقرآن', note: ['Times, qibla and the Quran', 'المواقيت والقبلة والقرآن', 'Horaires, qibla et Coran'] },
      { k: 'remote', ic: 'phone', c: '#4b6378', c2: '#2c3e4e', en: 'Phone remote', ar: 'التحكم بالهاتف', fr: 'Télécommande', note: ['Scan to use your phone as the TV remote', 'امسح الرمز لاستخدام هاتفك كجهاز تحكم', 'Scannez pour piloter la télé avec votre téléphone'] }
    ],

    /* ---- Television (design: CH). The hospital's real channel line-up, entered by the installer.
       LG TVs cannot list their channels to an app, so each channel is listed here with its exact LG
       tuning ("tune", see README; staff setup > "Read current TV channel" shows the values).
       Format: { n: 101, name: 'Al Jazeera', cat: ['News', 'أخبار'], c: ['#42283a', '#84506c'], tune: {...}, kids: 0 }
       Empty = the Television tile is not shown. Programme names come only from the broadcast itself. ---- */
    CH: [
      /* Broadcasters' official free live streams (HLS), numbered by genre: 1xx news, 2xx sport. Checked 3 Dec 2026;
         re-check with "node tools/check-channels.js". A hospital channel can carry "tune" (LG tuner) instead. */
      { n: 101, name: 'Al Jazeera', cat: ['News', 'أخبار'], c: ['#42283a', '#84506c'], stream: 'https://live-hls-web-aja.getaj.net/AJA/index.m3u8' },
      { n: 102, name: 'Al Jazeera Mubasher', cat: ['News', 'أخبار'], c: ['#432c2c', '#8c5450'], stream: 'https://live-hls-web-ajm.getaj.net/AJM/index.m3u8' },
      { n: 103, name: 'Al Arabiya', cat: ['News', 'أخبار'], c: ['#2a3350', '#556396'], stream: 'https://live.alarabiya.net/alarabiapublish/alarabiya.smil/playlist.m3u8' },
      { n: 104, name: 'Al Hadath', cat: ['News', 'أخبار'], c: ['#1f2b45', '#465a86'], stream: 'https://av.alarabiya.net/alarabiapublish/alhadath.smil/playlist.m3u8' },
      { n: 105, name: 'Sky News Arabia', cat: ['News', 'أخبار'], c: ['#2f2c4d', '#605a92'], stream: 'https://stream.skynewsarabia.com/hls/sna.m3u8' },
      { n: 106, name: 'France 24 Arabic', cat: ['News', 'أخبار'], c: ['#1c4440', '#3f8177'], stream: 'https://live.france24.com/hls/live/2037222/F24_AR_HI_HLS/master_5000.m3u8' },
      { n: 107, name: 'DW Arabic', cat: ['News', 'أخبار'], c: ['#3a3f26', '#7e8149'], stream: 'https://dwamdstream103.akamaized.net/hls/live/2015526/dwstream103/index.m3u8' },
      { n: 108, name: 'TRT Arabi', cat: ['News', 'أخبار'], c: ['#234352', '#4d8296'], stream: 'https://tv-trtarabi.medya.trt.com.tr/master.m3u8' },
      { n: 111, name: 'France 24 English', cat: ['News', 'أخبار'], c: ['#42283a', '#84506c'], stream: 'https://live.france24.com/hls/live/2037218/F24_EN_HI_HLS/master_5000.m3u8' },
      { n: 112, name: 'DW English', cat: ['News', 'أخبار'], c: ['#432c2c', '#8c5450'], stream: 'https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8' },
      { n: 113, name: 'TRT World', cat: ['News', 'أخبار'], c: ['#2a3350', '#556396'], stream: 'https://tv-trtworld.medya.trt.com.tr/master.m3u8' },
      { n: 121, name: 'France 24 Français', cat: ['News', 'أخبار'], c: ['#1f2b45', '#465a86'], stream: 'https://live.france24.com/hls/live/2037179/F24_FR_HI_HLS/master_5000.m3u8' },
      { n: 122, name: 'France 24 Español', cat: ['News', 'أخبار'], c: ['#2f2c4d', '#605a92'], stream: 'https://live.france24.com/hls/live/2037220/F24_ES_HI_HLS/master_5000.m3u8' },
      { n: 201, name: 'Red Bull TV', cat: ['Sport', 'رياضة'], c: ['#1c4440', '#3f8177'], stream: 'https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8' }
    ],
    PRG: {},

    /* ---- Meals (design: SLOTS, MENU). The kitchen's real menu. Empty = the Meals tile is not shown.
       Format: see js/design-content.js. ---- */
    SLOTS: [],
    MEAL_TIMES: {},
    MENU: {},

    /* ---- Patient education (design: EDU prescribed list, LCAT, LIB). url = the hospital's licensed video ---- */
    /* Prescribed list comes from the whiteboard (prescribedMedia); EDU stays empty. */
    EDU: [],
    /* Education topics come from the MediaCare folders (Edu/<topic>/) */
    LCAT: [],
    /* The hospital's licensed education videos: LI(id, category, en, ar, fr, minutes, videoUrl).
       Empty = the Education tile is not shown. */
    LIB: [],

    /* ---- Relax (design: BRP, SND, SCN). Sounds need an audio file (url) to actually play. ---- */
    BRP: [['calm', 'Calm', 'هدوء', 'Calme', [['in', 4], ['out', 6]]], ['box', 'Box', 'مربع', 'Carré', [['in', 4], ['hold', 4], ['out', 4], ['hold', 4]]], ['sleep', 'Sleep', 'نوم', 'Sommeil', [['in', 4], ['hold', 7], ['out', 8]]]],
    /* Calming sounds: [id, emoji, en, ar, fr, audioUrl]. Only sounds with an audio file are shown. */
    SND: [],
    /* Calm scenes: the videos in MediaCare Relax/ (full-screen). Nothing fixed here. */
    SCN: [],

    /* ---- Services: feedback (design: FBQ, FBF, FBC) ---- */
    FBQ: [['staff', 'How well did staff explain things to you?', 'هل شرح لك الطاقم الأمور بوضوح؟', 'Le personnel vous a-t-il bien expliqué les choses ?'],
      ['resp', 'How quickly did we respond when you asked for help?', 'ما مدى سرعة استجابتنا عند طلبك المساعدة؟', 'Avec quelle rapidité avons-nous répondu à vos demandes ?'],
      ['clean', 'How clean is your room?', 'ما مدى نظافة غرفتك؟', 'Votre chambre est-elle propre ?'],
      ['food', 'How do you rate the food?', 'كيف تقيّم الطعام؟', 'Comment évaluez-vous les repas ?'],
      ['rest', 'How well are you able to rest?', 'هل تستطيع الراحة جيداً؟', 'Arrivez-vous à bien vous reposer ?'],
      ['rec', 'Would you recommend Hamad to family and friends?', 'هل توصي بمؤسسة حمد لعائلتك وأصدقائك؟', 'Recommanderiez-vous Hamad à vos proches ?']],
    FBF: ['😞', '🙁', '😐', '🙂', '😀'],
    FBC: [['kind', 'Staff were kind', 'كان الطاقم لطيفاً', 'Personnel bienveillant'], ['noise', 'Too noisy at night', 'ضوضاء كثيرة ليلاً', 'Trop de bruit la nuit'],
      ['wait', 'Waited too long', 'انتظرت طويلاً', 'Attente trop longue'], ['clear', 'Clear explanations', 'شرح واضح', 'Explications claires'],
      ['food2', 'Food was good', 'الطعام جيد', 'Repas réussis'], ['call', 'Please call me', 'أرجو الاتصال بي', 'Merci de me rappeler']],

    /* ---- Quran (design: QV, SUR). The Arabic text is shown always. The English and French lines are
       shown only when config quran.translations is true (the hospital's approved translation).
       QAUDIO: recitation audio file per surah; without one the surah opens for reading only. ---- */
    SUR: [[1, 'Al-Fatihah', 'الفاتحة'], [36, 'Ya-Sin', 'يس'], [55, 'Ar-Rahman', 'الرحمن'], [67, 'Al-Mulk', 'الملك'], [112, 'Al-Ikhlas', 'الإخلاص'], [114, 'An-Nas', 'الناس']],
    // Sheikh Mishary Rashid Alafasy, full surahs, from mp3quran.net (free Quran audio library). Checked 3 Dec 2026.
    QAUDIO: { 1: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/001.mp3', 36: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/036.mp3', 55: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/055.mp3', 67: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/067.mp3', 112: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/112.mp3', 114: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/114.mp3' },
    QV: {
      1: { m: ['The Opening', 'الفاتحة'], v: [
        ['بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', 'In the name of Allah, the Most Gracious, the Most Merciful.', 'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.'],
        ['الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', 'All praise belongs to Allah, Lord of all the worlds,', 'Louange à Allah, Seigneur de l’univers,'],
        ['الرَّحْمَٰنِ الرَّحِيمِ', 'the Most Gracious, the Most Merciful,', 'le Tout Miséricordieux, le Très Miséricordieux,'],
        ['مَالِكِ يَوْمِ الدِّينِ', 'Master of the Day of Judgement.', 'Maître du Jour du Jugement.'],
        ['إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ', 'You alone we worship, and You alone we ask for help.', 'C’est Toi seul que nous adorons, et Toi seul dont nous implorons l’aide.'],
        ['اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ', 'Guide us along the straight path,', 'Guide-nous sur le droit chemin,'],
        ['صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ', 'the path of those You have blessed, not of those who have earned Your anger, nor of those who have gone astray.', 'le chemin de ceux que Tu as comblés de Tes bienfaits, non de ceux qui ont encouru Ta colère, ni des égarés.']] },
      36: { m: ['Ya Sin', 'يس'], part: 1, v: [
        ['يس', 'Ya Sin.', 'Ya Sin.'], ['وَالْقُرْآنِ الْحَكِيمِ', 'By the Quran, full of wisdom,', 'Par le Coran plein de sagesse,'],
        ['إِنَّكَ لَمِنَ الْمُرْسَلِينَ', 'you are truly one of the messengers,', 'tu es certes du nombre des messagers,'],
        ['عَلَىٰ صِرَاطٍ مُّسْتَقِيمٍ', 'on a straight path,', 'sur un chemin droit,'],
        ['تَنزِيلَ الْعَزِيزِ الرَّحِيمِ', 'a revelation from the Almighty, the Most Merciful,', 'une révélation du Tout-Puissant, du Très Miséricordieux,']] },
      55: { m: ['The Most Merciful', 'الرحمن'], part: 1, v: [
        ['الرَّحْمَٰنُ', 'The Most Merciful', 'Le Tout Miséricordieux'], ['عَلَّمَ الْقُرْآنَ', 'taught the Quran,', 'a enseigné le Coran,'],
        ['خَلَقَ الْإِنسَانَ', 'created the human being,', 'a créé l’homme,'], ['عَلَّمَهُ الْبَيَانَ', 'and taught him to speak clearly.', 'et lui a appris à s’exprimer clairement.']] },
      67: { m: ['The Sovereignty', 'الملك'], part: 1, v: [
        ['تَبَارَكَ الَّذِي بِيَدِهِ الْمُلْكُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', 'Blessed is He in whose hand is all sovereignty, and He has power over all things,', 'Béni soit Celui en la main de qui est la royauté, et Il est capable de toute chose,'],
        ['الَّذِي خَلَقَ الْمَوْتَ وَالْحَيَاةَ لِيَبْلُوَكُمْ أَيُّكُمْ أَحْسَنُ عَمَلًا وَهُوَ الْعَزِيزُ الْغَفُورُ', 'who created death and life to test which of you is best in deeds. He is the Almighty, the Forgiving.', 'Celui qui a créé la mort et la vie pour vous éprouver et voir lequel d’entre vous agit le mieux. Il est le Tout-Puissant, le Pardonneur.']] },
      112: { m: ['Sincerity', 'الإخلاص'], v: [
        ['قُلْ هُوَ اللَّهُ أَحَدٌ', 'Say: He is Allah, the One.', 'Dis : Il est Allah, l’Unique.'], ['اللَّهُ الصَّمَدُ', 'Allah, the Eternal, on whom all depend.', 'Allah, l’Éternel, dont tout dépend.'],
        ['لَمْ يَلِدْ وَلَمْ يُولَدْ', 'He has no child, and He was not born,', 'Il n’a pas engendré et n’a pas été engendré,'], ['وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ', 'and there is none comparable to Him.', 'et nul ne Lui est égal.']] },
      114: { m: ['Mankind', 'الناس'], v: [
        ['قُلْ أَعُوذُ بِرَبِّ النَّاسِ', 'Say: I seek refuge with the Lord of mankind,', 'Dis : Je cherche refuge auprès du Seigneur des hommes,'],
        ['مَلِكِ النَّاسِ', 'the King of mankind,', 'le Roi des hommes,'], ['إِلَٰهِ النَّاسِ', 'the God of mankind,', 'le Dieu des hommes,'],
        ['مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ', 'from the harm of the whisperer who withdraws,', 'contre le mal du tentateur furtif,'],
        ['الَّذِي يُوَسْوِسُ فِي صُدُورِ النَّاسِ', 'who whispers into the hearts of mankind,', 'qui souffle le mal dans le cœur des hommes,'],
        ['مِنَ الْجِنَّةِ وَالنَّاسِ', 'whether from among the jinn or mankind.', 'qu’il soit des djinns ou des hommes.']] }
    }
  };
})(window);
