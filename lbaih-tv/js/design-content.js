/* Lbaih TV — the client's v22 design content (tools/design-v22.html): channels and programme schedule,
   menus, education library, sounds, ward day, hospital information, appointment card, Lbaih link code.
   Shown on the TV when config.designContent is true (the client's request: every option exactly as in
   the demo). Patient data always comes live from Kuzzle. mockDoc (a sample patient) is used only by
   ?mock=1, which is switched off in production. To use the hospital's own content, edit it here. */
(function (W) {
  'use strict';
  function IT(id, en, ar, de, da, kc, na, ok, we, wa) { return { id: id, en: en, ar: ar, de: de, da: da, kc: kc, na: na, ok: ok, we: we, wa: wa }; }
  // credit: who made the video and its licence, shown in the player (required for Creative Commons videos)
  function LI(id, cat, en, ar, fr, min, url, credit, langs) { return { id: id, cat: cat, en: en, ar: ar, fr: fr, min: min, url: url || null, credit: credit || null, langs: langs || null }; }
  W.LBAIH_DEMO = {
    mockDoc: function (Data, U) {
      var now = U.now();
      Data.staff = {
        '1': { employeeId: '1', employeeRole: 'provider', employeeTitle: 'Dr.', employeeFirstName: 'Khalid', employeeLastName: 'Al Thani' },
        '2': { employeeId: '2', employeeRole: 'rn', employeeTitle: '', employeeFirstName: 'Sara', employeeLastName: 'Al Kuwari' },
        '3': { employeeId: '3', employeeRole: 'pt', employeeTitle: '', employeeFirstName: 'Noura', employeeLastName: 'Al Marri' },
        '4': { employeeId: '4', employeeRole: 'chargenurse', employeeTitle: '', employeeFirstName: 'Yousef', employeeLastName: 'Haddad' }
      };
      Data.roleMap = { careTeam1: 'Provider', careTeam2: 'Nurse', careTeam3: 'Tech' };
      Data.admittedAt = now - 2 * 86400000;
      return {
        locationId: 'DEMO3N3121', location: '3N^312^1', room: '312', bed: '1', roomDisplayName: 'Room 312',
        patient: 'Ahmed Al Mansouri', hideNameWB: false, hideNameWM: false, hideNameCB: false,
        careTeam1: '1', careTeam2: '2', careTeam3: '3', careTeam4: '4', nurse: '2', provider: '1',
        rounding: [{ executionTime: now + 36 * 60000, eventType: 'TRANSPORT', eventSubType: 'Physiotherapy', eventID: 'm1' }],
        education: '30%', alert: [], raulandAlert: []
      };
      },
    content: {
      /* ---- Television: channels, colours and programme schedules (design: CH, PRG).
         "tune" = the LG IDCAP channel parameters for this channel at this hospital (see README). ---- */
      /* Live channels: broadcasters' official free internet streams (HLS). They play in the TV's picture frame
         on any LG TV and in any browser. stream = the broadcaster's own public live address.
         A channel can carry "tune" (LG tuner) instead of, or as well as, "stream". */
      /* Numbering by genre, as in the design: 1xx news (101-108 Arabic, 111-113 English, 121+ French/Spanish),
         2xx sport, 3xx entertainment, 4xx factual, 5xx children. Every stream was seen playing on 3 Dec 2026.
         Run "node tools/check-channels.js" to re-check them all. */
      CH: [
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
      // programme names come only from the broadcast; internet streams carry none, so no schedule is invented
      PRG: {},

      /* ---- Meals (design: SLOTS, MENU) ---- */
      SLOTS: [
        { id: 'd0', m: 'dinner', en: 'Dinner', ar: 'العشاء', dEn: 'Today', dAr: 'اليوم', day: 0 },
        { id: 'b1', m: 'breakfast', en: 'Breakfast', ar: 'الفطور', dEn: 'Tomorrow', dAr: 'غداً', day: 1 },
        { id: 'l1', m: 'lunch', en: 'Lunch', ar: 'الغداء', dEn: 'Tomorrow', dAr: 'غداً', day: 1 },
        { id: 'd1', m: 'dinner', en: 'Dinner', ar: 'العشاء', dEn: 'Tomorrow', dAr: 'غداً', day: 1 }
      ],
      MEAL_TIMES: { breakfast: '07:30', lunch: '12:00', dinner: '18:00' },
      MENU: {
        breakfast: [
          { en: 'Main dishes', ar: 'الأطباق الرئيسية', it: [
            IT('b1', 'Foul medames', 'فول مدمس', 'Fava beans, olive oil, lemon', 'فول وزيت زيتون وليمون', 260, 190, 1),
            IT('b2', 'Vegetable omelette', 'عجة خضار', 'Egg white, spinach, tomato', 'بياض بيض وسبانخ وطماطم', 180, 210, 1),
            IT('b3', 'Labneh with za’atar', 'لبنة بالزعتر', 'Strained yoghurt, olive oil', 'لبنة وزيت زيتون', 210, 320, 1),
            IT('b4', 'Shakshuka', 'شكشوكة', 'Eggs poached in tomato', 'بيض بالطماطم', 290, 470, 1),
            IT('b5', 'Halloumi and beef sausage', 'حلومي ومقانق', '', '', 520, 1420, 0)] },
          { en: 'Sides', ar: 'الأطباق الجانبية', it: [
            IT('b6', 'Fresh fruit', 'فواكه طازجة', 'Melon, dates, berries', 'شمام وتمر وتوت', 110, 5, 1),
            IT('b7', 'Arabic bread', 'خبز عربي', 'Whole wheat, warm', 'قمح كامل، دافئ', 150, 240, 1),
            IT('b8', 'Plain yoghurt', 'لبن سادة', 'No added sugar', 'بدون سكر مضاف', 90, 80, 1),
            IT('b9', 'Cheese manakish', 'مناقيش جبنة', '', '', 430, 980, 0)] },
          { en: 'Drinks', ar: 'المشروبات', it: [
            IT('b10', 'Karak tea, no sugar', 'كرك بدون سكر', 'Cardamom, evaporated milk', 'هيل وحليب مبخّر', 45, 60, 1),
            IT('b11', 'Arabic coffee', 'قهوة عربية', 'Lightly spiced', 'بنكهة خفيفة', 10, 5, 1),
            IT('b12', 'Fresh orange juice', 'عصير برتقال طازج', 'Small glass', 'كوب صغير', 80, 2, 1),
            IT('b13', 'Laban', 'لبن', 'Salted buttermilk', 'لبن مملح', 120, 640, 0)] }],
        lunch: [
          { en: 'Main dishes', ar: 'الأطباق الرئيسية', it: [
            IT('l1', 'Grilled hammour', 'هامور مشوي', 'Local fish, lemon rice', 'سمك محلي مع أرز بالليمون', 420, 320, 1),
            IT('l2', 'Chicken machboos, light', 'مجبوس دجاج خفيف', 'Kitchen’s low salt recipe', 'وصفة المطبخ قليلة الملح', 480, 540, 1),
            IT('l3', 'Grilled chicken breast', 'صدر دجاج مشوي', 'Herbs, steamed vegetables', 'أعشاب وخضار مطهوة', 380, 280, 1),
            IT('l4', 'Lentil and vegetable stew', 'يخنة عدس وخضار', 'Cumin, coriander', 'كمون وكزبرة', 300, 220, 1),
            IT('l5', 'Prawn biryani', 'برياني روبيان', '', '', 560, 890, 0)] },
          { en: 'Soups and salads', ar: 'الشوربات والسلطات', it: [
            IT('l6', 'Lentil soup', 'شوربة عدس', 'Low salt, with lemon', 'قليلة الملح مع ليمون', 180, 240, 1),
            IT('l7', 'Fattoush', 'فتوش', 'No sumac salt', 'بدون ملح السماق', 140, 180, 1),
            IT('l8', 'Tabbouleh', 'تبولة', 'Parsley, bulgur, lemon', 'بقدونس وبرغل وليمون', 150, 120, 1)] },
          { en: 'Sides', ar: 'الأطباق الجانبية', it: [
            IT('l9', 'Steamed vegetables', 'خضار مطهوة', 'Broccoli, carrot, courgette', 'بروكلي وجزر وكوسا', 60, 40, 1),
            IT('l10', 'Saffron rice', 'أرز بالزعفران', 'Unsalted', 'بدون ملح', 210, 15, 1),
            IT('l11', 'Mixed pickles', 'مخللات', '', '', 30, 1180, 0)] },
          { en: 'Desserts and drinks', ar: 'الحلويات والمشروبات', it: [
            IT('l12', 'Fresh fruit', 'فواكه طازجة', 'Seasonal', 'حسب الموسم', 110, 5, 1),
            IT('l13', 'Sugar-free jelly', 'جيلي بدون سكر', 'Strawberry', 'فراولة', 40, 45, 1),
            IT('l14', 'Water', 'ماء', 'Still or sparkling', 'عادي أو فوار', 0, 0, 1),
            IT('l15', 'Umm Ali', 'أم علي', '', '', 540, 320, 0)] }],
        dinner: [
          { en: 'Main dishes', ar: 'الأطباق الرئيسية', it: [
            IT('d1', 'Grilled hammour with rice', 'هامور مشوي مع أرز', 'Local fish, lemon, herbs', 'سمك محلي مع ليمون وأعشاب', 420, 320, 1),
            IT('d2', 'Herb-roasted chicken', 'دجاج مشوي بالأعشاب', 'Thyme, lemon, green beans', 'زعتر وليمون وفاصولياء', 380, 290, 1),
            IT('d3', 'Baked salmon', 'سلمون بالفرن', 'Dill, brown rice', 'شبت وأرز بني', 410, 300, 1),
            IT('d4', 'Vegetable tagine', 'طاجن خضار', 'Chickpeas, apricot, couscous', 'حمص ومشمش وكسكس', 340, 260, 1),
            IT('d5', 'Chicken machboos', 'مجبوس دجاج', '', '', 610, 1180, 0)] },
          { en: 'Soups and salads', ar: 'الشوربات والسلطات', it: [
            IT('d6', 'Lentil soup', 'شوربة عدس', 'Low salt, with lemon', 'قليلة الملح مع ليمون', 180, 240, 1),
            IT('d7', 'Garden salad', 'سلطة خضراء', 'Oil and vinegar', 'زيت وخل', 70, 60, 1),
            IT('d8', 'Fattoush', 'فتوش', 'No sumac salt', 'بدون ملح السماق', 140, 180, 1)] },
          { en: 'Sides', ar: 'الأطباق الجانبية', it: [
            IT('d9', 'Steamed vegetables', 'خضار مطهوة', 'Broccoli and carrot', 'بروكلي وجزر', 60, 40, 1),
            IT('d10', 'Saffron rice', 'أرز بالزعفران', 'Unsalted', 'بدون ملح', 210, 15, 1),
            IT('d11', 'Baked sweet potato', 'بطاطا حلوة بالفرن', 'Cinnamon', 'قرفة', 130, 25, 1),
            IT('d12', 'Arabic bread', 'خبز عربي', 'Whole wheat', 'قمح كامل', 150, 240, 1)] },
          { en: 'Desserts and drinks', ar: 'الحلويات والمشروبات', it: [
            IT('d13', 'Fresh fruit', 'فواكه طازجة', 'Melon, dates, berries', 'شمام وتمر وتوت', 110, 5, 1),
            IT('d14', 'Sugar-free jelly', 'جيلي بدون سكر', 'Strawberry', 'فراولة', 40, 45, 1),
            IT('d15', 'Karak tea, no sugar', 'كرك بدون سكر', 'Cardamom', 'هيل', 45, 60, 1),
            IT('d16', 'Water', 'ماء', 'Still or sparkling', 'عادي أو فوار', 0, 0, 1),
            IT('d17', 'Umm Ali', 'أم علي', '', '', 540, 320, 0)] }]
      },
      /* Patient education comes from the hospital's MediaCare library (config.mediacare, js/mediacare.js).
         The prescribed list comes from the whiteboard (prescribedMedia). */
      EDU: [],
      LIB: [],
      /* Quran recitation: Sheikh Mishary Rashid Alafasy, full surahs, from mp3quran.net (free Quran audio
         library, files served to any site). Checked 3 Dec 2026. */
      QAUDIO: {
        1: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/001.mp3', 36: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/036.mp3',
        55: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/055.mp3', 67: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/067.mp3',
        112: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/112.mp3', 114: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/114.mp3'
      },
      /* the design's education topics and calm scenes (demo only) */
  LCAT: [['heart', '❤️', 'Heart health', 'صحة القلب', 'Santé du cœur', '#a8474f', '#5e2430'],
      ['diab', '🩸', 'Diabetes', 'السكري', 'Diabète', '#3f7fb0', '#22476a'],
      ['meds', '💊', 'Medicines', 'الأدوية', 'Médicaments', '#6b4fbb', '#3a2a6e'],
      ['food', '🥗', 'Eating well', 'التغذية السليمة', 'Bien manger', '#5f8f3c', '#33521f'],
      ['safe', '🛡️', 'Staying safe in hospital', 'سلامتك في المستشفى', 'Votre sécurité à l’hôpital', '#c07a2a', '#6e4212'],
      ['home', '🏡', 'Going home', 'العودة إلى المنزل', 'Retour à la maison', '#2e8b84', '#164e4a'],
      ['mum', '👶', 'Mother and baby', 'الأم والطفل', 'Mère et bébé', '#c4678f', '#6e2f4c'],
      ['mind', '🧘', 'Mind and wellbeing', 'الصحة النفسية والعافية', 'Bien-être', '#4a6fa8', '#24395e']],
  SCN: [['corniche', 'Corniche at dusk', 'الكورنيش عند الغروب', 'La Corniche au crépuscule', ['#f4a261', '#8a4f7d', '#1d2b53']],
      ['dunes', 'Desert dunes', 'الكثبان الرملية', 'Les dunes du désert', ['#f2cc8f', '#c97b4a', '#5a3a2b']],
      ['mangroves', 'Al Thakira mangroves', 'أشجار القرم في الذخيرة', 'Les mangroves d’Al Thakira', ['#8fd3b6', '#2f6f62', '#123333']],
      ['stars', 'Starry sky', 'سماء مرصعة بالنجوم', 'Ciel étoilé', ['#2b3a67', '#141c3a', '#05070f']]],
      /* Calming sounds (loop): open-licence recordings from Wikimedia Commons, MP3. [id, emoji, en, ar, fr, url, credit] */
      SND: [
        ['rain', '🌧️', 'Rain on the window', 'مطر على النافذة', 'Pluie sur la vitre', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/4/41/Rain_against_the_window.ogg/Rain_against_the_window.ogg.mp3', 'cori · public domain'],
        ['waves', '🌊', 'Ocean waves', 'أمواج البحر', 'Vagues de l’océan', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/f/f1/Oceanwavescrushing.ogg/Oceanwavescrushing.ogg.mp3', 'Luftrum · CC BY 3.0 · Wikimedia Commons'],
        ['night', '🌙', 'Night by the water', 'ليلة بجانب الماء', 'Nuit au bord de l’eau', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/f/fe/Nature_sounds_ambience_in_a_Dordogne_pond.ogg/Nature_sounds_ambience_in_a_Dordogne_pond.ogg.mp3', 'Glaneur de sons. · CC BY 3.0 · Wikimedia Commons'],
        ['birds', '🐦', 'Dawn birdsong', 'تغريد الطيور عند الفجر', 'Chants d’oiseaux à l’aube', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/d/d7/Royal_Natal_National_Park_dawn_chorus_%28W1CDR0001146_BD3%29.ogg/Royal_Natal_National_Park_dawn_chorus_%28W1CDR0001146_BD3%29.ogg.mp3', ' · CC BY 4.0 · Wikimedia Commons'],
        ['oud', '🎵', 'Soft oud', 'عود هادئ', 'Oud apaisant', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/2/2f/Oud_music_by_Andy_R._Jordan_1V2_long.wav/Oud_music_by_Andy_R._Jordan_1V2_long.wav.mp3', 'Andy R. Jordan · CC BY-SA 3.0 · Wikimedia Commons'],
        ['white', '☁️', 'Gentle white noise', 'ضوضاء بيضاء هادئة', 'Bruit blanc doux', 'https://upload.wikimedia.org/wikipedia/commons/transcoded/a/aa/White_noise.ogg/White_noise.ogg.mp3', 'Omegatron · public domain']
      ],
    },
    config: {
      quran: { translations: true },
      behaviour: { showHowItWorks: true },
      shifts: [{ start: '07:00', end: '19:00' }, { start: '19:00', end: '07:00' }],
      morningRound: '09:15',
      schedule: [
        { time: '09:15', en: 'Doctor’s round', ar: 'جولة الطبيب', d: ['The care team', 'فريق الرعاية'], c: '#4aa3d6' },
        { time: '12:00', en: 'Lunch', ar: 'الغداء', d: ['Served on the ward', 'قُدِّم في الجناح'], c: '#d3a054' },
        { time: '16:00', en: 'Visiting hours begin', ar: 'بدء أوقات الزيارة', d: ['Until 20:00 &middot; two visitors at a time', 'حتى ٢٠:٠٠ &middot; زائران في كل مرة'], c: '#3f9fb0' },
        { time: '18:00', en: 'Dinner', ar: 'العشاء', d: ['Served on the ward', 'يُقدَّم في الجناح'], c: '#d3a054' },
        { time: '20:00', en: 'Visiting hours end', ar: 'انتهاء أوقات الزيارة', d: ['Quiet time on the ward', 'وقت الهدوء في الجناح'], c: '#3f9fb0' }
      ],
      visitingHours: '16:00 – 20:00',
      upcoming: {
        title: ['Cardiology clinic', 'عيادة القلب', 'Consultation de cardiologie'],
        when: ['Tue 22 Sep, <span class="ltr">09:30</span><br>Heart Hospital, level 2', 'الثلاثاء ٢٢ سبتمبر، <span class="ltr">٠٩:٣٠</span><br>مستشفى القلب، الطابق ٢', 'Mar. 22 sept., <span class="ltr">09:30</span><br>Hôpital du cœur, niveau 2'],
        detail: ['Tuesday 22 September, 09:30. Heart Hospital, level 2. Bring your questions for the team.', 'الثلاثاء ٢٢ سبتمبر، ٩:٣٠. مستشفى القلب، الطابق ٢. أحضر أسئلتك للفريق.', 'Mardi 22 septembre, 09:30. Hôpital du cœur, niveau 2. Apportez vos questions pour l’équipe.']
      },
      info: {
        visiting: [['General wards', 'الأقسام العامة', '16:00 – 20:00'], ['Intensive care', 'العناية المركزة', '11:00 – 12:00'], ['', '', '17:00 – 18:00'], ['Maternity', 'الولادة', '14:00 – 20:00'], ['Visitors at a time', 'عدد الزوار', '2']],
        goodToKnow: [
          ['Guest Wi-Fi', 'شبكة الزوار', 'Réseau Wi‑Fi invités', ['HMC-Guest &middot; no password', 'HMC-Guest &middot; بدون كلمة مرور', 'HMC-Guest &middot; sans mot de passe']],
          ['Pharmacy', 'الصيدلية', 'Pharmacie', ['Level 1, main lobby', 'الطابق ١، البهو الرئيسي', 'Niveau 1, hall principal']],
          ['Prayer rooms', 'المصليات', 'Salles de prière', ['Level 2, east and west', 'الطابق ٢، شرق وغرب', 'Niveau 2, est et ouest']],
          ['Cafe and shops', 'المقهى والمتاجر', 'Café et boutiques', ['Level 1 &middot; 06:00 to 23:00', 'الطابق ١ &middot; ٠٦:٠٠ إلى ٢٣:٠٠', 'Niveau 1 &middot; 06:00 à 23:00']],
          ['Parking', 'المواقف', 'Parking', ['Visitor car park B, free for 3 hours', 'موقف الزوار ب، مجاني ٣ ساعات', 'Parking visiteurs B, gratuit 3 heures']],
          ['Patient relations', 'علاقات المرضى', 'Relations patients', ['<span class="ltr">16060</span>', '<span class="ltr">16060</span>', '<span class="ltr">16060</span>']]],
        rights: [['Care that respects your beliefs, culture and privacy', 'رعاية تحترم معتقداتك وثقافتك وخصوصيتك'], ['An explanation you understand, in your own language', 'شرح تفهمه بلغتك'],
          ['An interpreter, at any hour and at no cost', 'مترجم فوري في أي وقت ومجاناً'], ['To ask, to seek another opinion, or to decline', 'السؤال أو طلب رأي آخر أو الرفض'], ['To raise a concern without it affecting your care', 'تقديم شكوى دون التأثير على رعايتك']]
      },
      lbaih: { linkCode: '4 7 2 9 1 3', remoteQrImage: null, placeholderQr: true }
    }
  };
})(window);
