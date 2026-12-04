/* Lbaih TV — the client's v22 screens, ported onto live data.
   Markup, class names, icons, texts and options follow tools/design-v22.html; only the sample data
   is replaced (patient, room, care team, schedule, prayer times, channel and programme).
   ES5 only. */
(function (W) {
  'use strict';
  var U = W.U, CFG = W.LBAIH_CONFIG, C = W.LBAIH_CONTENT, FR = W.LBAIH_FR, Compat = W.Compat;
  function D() { return W.Data; }
  function M() { return W.Data.model; }

  /* ---------- state (design: S) ---------- */
  var dflt = CFG.defaults;
  var S = W.UI_S = {
    ssec: 'info', fb: {}, fbc: {}, fbSent: false, fbSending: false, lang: dflt.lang, scr: 'boot', esec: 'rx', tsec: 'live', lcat: null, scene: null, snd: null,
    fx: null, hsec: 'now', msec: 'kitchen', slot: 'd0', cat: 0, carts: {}, ch: null, edu: {}, play: null, plt: null,
    set: { text: dflt.text, subs: false, hc: false, night: false }, notify: { 0: true, 1: true, 2: true, 3: true, 4: true },
    pack: dflt.pack, skin: dflt.skin, accent: dflt.accent, ishape: dflt.ishape, istyle: dflt.istyle, how: CFG.behaviour.showHowItWorks,
    tvfull: false, br: { pat: 'calm', on: false, i: 0, t: 0, n: 0, sc: 0.55 }, rcat: 'breathe', qtr: null, qread: null, qdone: null, qview: false, qsz: 1,
    problem: null, live: false, prog: null
  };
  // what belongs to the patient (kept across a TV restart, wiped on discharge)
  var PATIENT_KEYS = ['lang', 'fb', 'fbc', 'fbSent', 'carts', 'edu', 'set', 'notify', 'pack', 'skin', 'accent', 'ishape', 'istyle', 'qtr', 'qsz', 'ch', 'lcat', 'rcat'];
  function savePatient() { var o = {}; for (var i = 0; i < PATIENT_KEYS.length; i++) o[PATIENT_KEYS[i]] = S[PATIENT_KEYS[i]]; U.store.set('patient', o); }
  function loadPatient() { var o = U.store.get('patient', null); if (o) for (var i = 0; i < PATIENT_KEYS.length; i++) if (o[PATIENT_KEYS[i]] !== undefined) S[PATIENT_KEYS[i]] = o[PATIENT_KEYS[i]]; }
  function resetPatient() {
    S.fb = {}; S.fbc = {}; S.fbSent = false; S.carts = {}; S.edu = {}; S.lang = dflt.lang; S.set = { text: dflt.text, subs: false, hc: false, night: false };
    S.notify = { 0: true, 1: true, 2: true, 3: true, 4: true }; S.pack = dflt.pack; S.skin = dflt.skin; S.accent = dflt.accent; S.ishape = dflt.ishape; S.istyle = dflt.istyle;
    S.qtr = null; S.qsz = 1; S.ch = C.CH.length ? C.CH[0].n : null; S.lcat = null; S.rcat = 'breathe'; S.slot = 'd0'; S.cat = 0; S.esec = 'rx'; S.ssec = 'info'; S.qview = false; S.scene = null; S.snd = null;
    savePatient();
  }

  /* ---------- only real content is shown: a part without real data behind it is hidden ---------- */
  function hasMenu() { var k; for (k in C.MENU) if (C.MENU.hasOwnProperty(k) && C.MENU[k] && C.MENU[k].length) return C.SLOTS.length > 0; return false; }
  function sounds() { return C.SND.concat(C.MC_SND || []).filter(function (x) { return !!x[5]; }); }
  function scenes() { return C.SCN.concat(C.MC_SCN || []); }
  function listen() { return (C.MC_AUD || []).filter(function (x) { return !!x[5]; }); }   // MediaCare Audio/ (audio books, music)
  function movies() { return C.MOV || []; }                                               // MediaCare Movies/
  function avail(k) {
    if (k === 'livetv') return C.CH.length > 0;
    if (k === 'meals') return hasMenu();
    if (k === 'education') return C.LIB.length > 0 || !!(CFG.mediacare && CFG.mediacare.url);
    if (k === 'remote') return !!(CFG.lbaih.remoteQrImage || CFG.lbaih.placeholderQr);
    return true;
  }

  /* ---------- icons (design: P, EMO, ic) ---------- */
  var P = {
    heart: '<path d="M20.4 5.6a5 5 0 0 0-7.1 0L12 6.9l-1.3-1.3a5 5 0 1 0-7.1 7.1L12 21l8.4-8.3a5 5 0 0 0 0-7.1z"/>',
    cal: '<rect x="3" y="5" width="18" height="16" rx="2.4"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    tv: '<rect x="2" y="4" width="20" height="14" rx="2.2"/><path d="M8 21h8M12 18v3"/>',
    food: '<path d="M4 3v7a2.5 2.5 0 0 0 5 0V3M6.5 10v11"/><path d="M17.5 3c-1.4 1.4-2 3.2-2 5s.6 3 2 3.5V21"/>',
    book: '<path d="M4 5.5C4 4.1 5.1 3 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5"/>',
    grad: '<path d="M22 9L12 4 2 9l10 5 10-5z"/><path d="M6 11.5V17c0 1.4 2.7 3 6 3s6-1.6 6-3v-5.5"/>',
    user: '<circle cx="12" cy="8" r="3.6"/><path d="M4.5 21c0-3.8 3.4-6.2 7.5-6.2s7.5 2.4 7.5 6.2"/>',
    bell: '<path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6z"/><path d="M10.5 20a2 2 0 0 0 3 0"/>',
    pin: '<path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.5l3.5 2"/>',
    alert: '<path d="M12 3l9.5 16.5H2.5z"/><path d="M12 9.5v4.5M12 17h.01"/>',
    check: '<path d="M4 12.5l5.5 5.5L20 7"/>',
    pulse: '<path d="M2 12h4l3-8 5 16 3-8h5"/>',
    arrows: '<path d="M9 5l-6 7 6 7M15 5l6 7-6 7"/>',
    back: '<path d="M9 4L3 10l6 6M3 10h11a6 6 0 0 1 0 12h-3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    pause: '<rect x="7" y="5" width="3.4" height="14" rx="1"/><rect x="13.6" y="5" width="3.4" height="14" rx="1"/>',
    playf: '<path d="M8 5.5l11 6.5-11 6.5z"/>',
    home: '<path d="M3.5 10.6L12 3.8l8.5 6.8V20a1 1 0 0 1-1 1h-4.6v-6.2H9.1V21H4.5a1 1 0 0 1-1-1z"/>',
    cloche: '<path d="M3.5 17a8.5 8.5 0 0 1 17 0z"/><path d="M12 8.5V6.5M10 6.5h4M2.5 20h19"/>',
    lotus: '<path d="M12 20c-4.2 0-7.5-2.6-7.5-6.2 2.6 0 5.4 1.1 7.5 3.3 2.1-2.2 4.9-3.3 7.5-3.3 0 3.6-3.3 6.2-7.5 6.2z"/><path d="M12 17.1c-1.7-1.9-2.5-4.1-2.5-6.3 0-2.6 1-5 2.5-6.8 1.5 1.8 2.5 4.2 2.5 6.8 0 2.2-.8 4.4-2.5 6.3z"/>',
    set: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>',
    sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
    image: '<rect x="3" y="4.5" width="18" height="15" rx="2.4"/><circle cx="8.5" cy="9.5" r="1.8"/><path d="M21 16l-5-5-8 8.5"/>',
    wave: '<path d="M2 12c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/><path d="M2 17c2.5-3 5-3 7.5 0s5 3 7.5 0 3.5-2 5-1"/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    text: '<path d="M4 7V5h16v2M12 5v14M9 19h6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.4 2.7-5.6 6-5.6s6 2.2 6 5.6"/><path d="M16 5.2a3 3 0 0 1 0 5.6M18 14.6c1.8.7 3 2.5 3 5.4"/>',
    palette: '<path d="M12 3a9 9 0 0 0 0 18c1.2 0 1.8-.9 1.4-1.9-.6-1.4.3-2.6 1.7-2.6H18a3 3 0 0 0 3-3c0-5.8-4-10.5-9-10.5z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7.2" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
    shield: '<path d="M12 3l8 3v6c0 4.6-3.4 8-8 9-4.6-1-8-4.4-8-9V6z"/>',
    drop: '<path d="M12 3.5c3.5 4 5.5 6.6 5.5 9.3A5.5 5.5 0 0 1 6.5 12.8C6.5 10.1 8.5 7.5 12 3.5z"/>',
    pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.2 7.9l5.6 8.2"/>',
    leafi: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19l8-8"/>',
    moon: '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z"/>'
  };
  var EMO = {
    kids: { tv: '📺', pulse: '🩺', food: '🍎', bell: '🔔', book: '🕌', home: '🏠', clock: '🕒', pin: '📍', user: '🙂', phone: '📞', heart: '❤️', grad: '🎓', cal: '📅', set: '⚙️', cloche: '🍽️', lotus: '🧘' },
    mum: { tv: '📺', pulse: '💓', food: '🥣', bell: '🔔', book: '🌙', home: '🏡', clock: '🕒', pin: '📍', user: '👩', phone: '📞', heart: '💗', grad: '🎓', cal: '📅', set: '⚙️', cloche: '🍽️', lotus: '🧘' }
  };
  var KEEPSVG = { arrows: 1, back: 1, check: 1, alert: 1, play: 1, playf: 1, pause: 1 };
  function ic(n, st) {
    if (S.pack !== 'general' && EMO[S.pack] && EMO[S.pack][n] && !KEEPSVG[n]) {
      var pe = pic(EMO[S.pack][n]);
      if (pe || !Compat.noemoji) return '<span class="ie" aria-hidden="true">' + (pe || EMO[S.pack][n]) + '</span>';
    }
    if (!P[n]) n = 'plus';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"' + (st ? ' style="' + st + '"' : '') + '>' + P[n] + '</svg>';
  }
  // the design's inline emoji; on TVs without a colour emoji font they become a line icon (or a drawn face)
  var EM_FALLBACK = { '❤️': 'heart', '🩸': 'drop', '💊': 'pill', '🥗': 'leafi', '🛡️': 'shield', '🏡': 'home', '👶': 'user', '🧘': 'lotus', '🌧️': 'drop', '🌊': 'wave', '🌙': 'moon',
    '🐦': 'sound', '🎵': 'sound', '☁️': 'wave', '🌐': 'globe', '👥': 'users', '🔠': 'text', '👀': 'eye', '🎨': 'palette', '🧑': 'user', '🧒': 'star', '🤱': 'heart', '💚': 'heart',
    '🌃': 'wave', '🎧': 'sound', '🌅': 'image', '🕑': 'clock', '&#127811;': 'wave', '&#127911;': 'sound', '&#127749;': 'image', '&#128337;': 'clock', '&#128154;': 'heart' };
  var FACE_LEVEL = { '😞': 1, '🙁': 2, '😐': 3, '🙂': 4, '😀': 5, '&#128522;': 5, '&#128578;': 4, '&#128528;': 3, '&#128543;': 2, '&#128547;': 1, '&#128557;': 1, '&#128564;': 2 };
  // The design draws emoji with the device's emoji font (Apple / Segoe / Noto Color Emoji). LG TVs have none,
  // so the design's emoji ship with the app as Noto Color Emoji pictures (img/emoji) and look the same on every TV.
  var EMOJI_FILES = {};
  '1f303 1f305 1f30a 1f310 1f319 1f327 1f343 1f34a 1f34e 1f357 1f35a 1f360 1f36e 1f372 1f373 1f37d 1f393 1f3a7 1f3a8 1f3b5 1f3e0 1f3e1 1f41f 1f426 1f440 1f465 1f469 1f476 1f48a 1f493 1f497 1f49a 1f4a7 1f4c5 1f4cd 1f4de 1f4fa 1f514 1f520 1f54c 1f551 1f552 1f600 1f60a 1f610 1f61e 1f61f 1f623 1f62d 1f634 1f641 1f642 1f6e1 1f931 1f957 1f95b 1f963 1f9d1 1f9d2 1f9d8 1fa78 1fa7a 1fad6 2601 2615 2699 2764'.split(' ').forEach(function (k) { EMOJI_FILES[k] = 1; });
  function emojiKey(e) {
    var m = /^&#(\d+);$/.exec(e), cps = [], i, c, d;
    if (m) cps.push(+m[1]);
    else for (i = 0; i < e.length; i++) {
      c = e.charCodeAt(i);
      if (c >= 0xD800 && c <= 0xDBFF && i + 1 < e.length) { d = e.charCodeAt(i + 1); cps.push((c - 0xD800) * 0x400 + (d - 0xDC00) + 0x10000); i++; } else cps.push(c);
    }
    return cps.filter(function (x) { return x !== 0xFE0F; }).map(function (x) { return x.toString(16); }).join('_');
  }
  function pic(e) {
    var k = emojiKey(e);
    return EMOJI_FILES[k] ? '<img class="emj" src="img/emoji/emoji_u' + k + '.png" alt="" aria-hidden="true">' : '';
  }
  function em(e) {
    var p = pic(e); if (p) return p;
    if (!Compat.noemoji) return e;
    if (FACE_LEVEL[e]) return U.face(FACE_LEVEL[e]);
    var n = EM_FALLBACK[e];
    return n ? '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:1em;height:1em;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle">' + P[n] + '</svg>' : '';
  }
  function leaf() { return '<img class="lfm" src="img/leaf.png" alt="">'; }
  function logo(cls) { return '<img class="' + (cls || 'lgm') + '" src="img/logo.png" alt="Hamad Medical Corporation">'; }

  /* ---------- language (design: FR, tr, L) ---------- */
  var FR_EXTRA = {
    'Admitted': 'Admis le', 'Your stay': 'Votre séjour', 'Attending doctor': 'Médecin référent', 'Your care team': 'Votre équipe de soins',
    'Not assigned yet': 'Pas encore attribuée', 'Rest. Nothing scheduled until ': 'Repos. Rien de prévu avant ', 'Rest. Nothing else scheduled today.': 'Repos. Rien d’autre de prévu aujourd’hui.',
    'Care team round': 'Visite de l’équipe de soins', 'From the ward whiteboard': 'Selon le tableau du service', 'Someone will collect you from the room': 'On viendra vous chercher dans la chambre',
    'Maghrib prayer': 'Prière du Maghrib', 'Reminder on this screen five minutes before': 'Rappel sur cet écran cinq minutes avant', 'The care team': 'L’équipe de soins',
    'Served on the ward': 'Servi dans le service', 'Quiet time on the ward': 'Temps calme dans le service', 'Doctor’s round': 'Visite du médecin',
    'Live TV is not connected on this screen yet. Use the TV button on your remote, or ask a member of staff.': 'La télé en direct n’est pas encore reliée à cet écran. Utilisez la touche TV de votre télécommande ou demandez au personnel.',
    'This video is not available on this TV yet.': 'Cette vidéo n’est pas encore disponible sur cette télé.', 'This sound is not available on this TV yet.': 'Ce son n’est pas encore disponible sur cette télé.',
    'No connection to the hospital system. Information may be out of date. For help, press the red call button.': 'Pas de connexion au système de l’hôpital. Les informations peuvent être anciennes. Pour de l’aide, appuyez sur le bouton rouge.',
    'Your call is open': 'Votre appel est en cours', 'Lbaih cannot reach the hospital system right now.': 'Lbaih ne peut pas joindre le système de l’hôpital pour le moment.',
    'It keeps trying on its own. Your nurse call button works as normal.': 'Il réessaie tout seul. Votre bouton d’appel fonctionne normalement.',
    'This room is not on the ward whiteboard.': 'Cette chambre n’est pas sur le tableau du service.', 'Ask a member of staff to check this TV’s room setting.': 'Demandez au personnel de vérifier le réglage de chambre de cette télé.',
    'This TV is not set up for a room yet.': 'Cette télé n’est pas encore associée à une chambre.', 'Hospital staff can set it up from the setup screen.': 'Le personnel peut la configurer depuis l’écran de configuration.',
    'Connecting…': 'Connexion…', 'Getting your room information from the hospital.': 'Récupération des informations de votre chambre.',
    'Urgent message from the ward': 'Message urgent du service', 'Recitation audio is not set up on this TV.': 'L’audio de récitation n’est pas configuré sur cette télé.',
    'Discharged · the television is empty for the next patient': 'Sortie · la télévision est vide pour le prochain patient', 'Feedback sent to Patient Relations': 'Avis envoyé aux Relations patients',
    'Could not send. Please try again.': 'Envoi impossible. Réessayez.', 'Your care team has your call and is on the way to room ': 'Votre équipe de soins a reçu votre appel et se rend en chambre ',
    ' has your call and is on the way to room ': ' a reçu votre appel et se rend en chambre ', '. You do not need to do anything else — stay where you are.': '. Vous n’avez rien d’autre à faire — restez où vous êtes.'
  };
  function tr(e) { return FR_EXTRA[e] !== undefined ? FR_EXTRA[e] : (FR[e] !== undefined ? FR[e] : e); }
  function L(e, a, f) { return S.lang === 'ar' ? a : S.lang === 'fr' ? (f !== undefined ? f : tr(e)) : e; }
  var LANGS = [['en', 'English', 'Anglais', 'الإنجليزية'], ['fr', 'Français', 'French', 'الفرنسية'], ['ar', 'العربية', 'Arabe', 'العربية']];
  function langName(c) { for (var i = 0; i < LANGS.length; i++) if (LANGS[i][0] === c) return LANGS[i][1]; return c; }
  function langPick(pre) {
    return '<div class="lpk" role="group">' + LANGS.map(function (g) {
      return '<button class="lpb' + (S.lang === g[0] ? ' on' : '') + '" lang="' + g[0] + '" data-nav data-fx="' + pre + g[0] + '" data-act="setlang:' + g[0] + '">' + g[1] + '</button>';
    }).join('') + '</div>';
  }
  function grad(a, b) { return 'background:linear-gradient(140deg,' + a + ',' + b + ')'; }
  var e = U.esc;
  function arDigits(s) { return S.lang === 'ar' ? String(s).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }) : s; }

  /* ---------- time (design: nowQ, greet, dateQ, clk) ---------- */
  function nowQ() { return U.hm(); }
  function greet() { var h = U.local().getUTCHours(); return h < 12 ? L('Good morning', 'صباح الخير') : h < 17 ? L('Good afternoon', 'مساء الخير') : L('Good evening', 'مساء الخير'); }
  var DAYS = { en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], fr: ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] };
  var DSH = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], fr: ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'], ar: DAYS.ar };
  var MON = { en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'] };
  var MSH = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], ar: MON.ar };
  function dateOf(ms, long) {
    var d = U.local(ms), l = S.lang, day = d.getUTCDate();
    if (l === 'ar') return DAYS.ar[d.getUTCDay()] + '، ' + arDigits(day) + ' ' + MON.ar[d.getUTCMonth()];
    if (l === 'fr') return (long ? DAYS : DSH).fr[d.getUTCDay()] + ' ' + day + ' ' + (long ? MON : MSH).fr[d.getUTCMonth()];
    return (long ? DAYS : DSH).en[d.getUTCDay()] + ' ' + day + ' ' + (long ? MON : MSH).en[d.getUTCMonth()];
  }
  function dateQ(long) { return dateOf(undefined, long); }
  function clk() { return '<span data-clk class="ltr">' + nowQ() + '</span>'; }
  function inTxt(ms) {
    var d = Math.round((ms - U.now()) / 60000);
    if (ms - U.now() > 20 * 3600000 || U.local(ms).getUTCDate() !== U.local().getUTCDate()) return L('tomorrow', 'غداً');
    if (d < 60) return L('in ' + d + ' min', 'بعد ' + d + ' دقيقة', 'dans ' + d + ' min');
    return L('in ' + Math.floor(d / 60) + ' h ' + (d % 60) + ' min', 'بعد ' + Math.floor(d / 60) + ' س ' + (d % 60) + ' د', 'dans ' + Math.floor(d / 60) + ' h ' + (d % 60) + ' min');
  }

  /* ---------- people ---------- */
  function patientName() { var m = M(); return m && m.patient.name ? m.patient.name : ''; }
  function nurse() { var m = M(); return m && m.nurse; }
  function nurseShort() { var n = nurse(); return n ? (CFG.privacy.staffShortName ? n.short : n.name) : L('Not assigned yet', 'لم يُحدَّد بعد'); }
  function shiftEnd() {
    if (!CFG.shifts || !CFG.shifts.length) return null;
    var n = U.minOfDay();
    for (var i = 0; i < CFG.shifts.length; i++) {
      var s = U.toMin(CFG.shifts[i].start), en = U.toMin(CFG.shifts[i].end);
      if (s < en ? (n >= s && n < en) : (n >= s || n < en)) return CFG.shifts[i].end;
    }
    return CFG.shifts[0].end;
  }
  function roomLine() { var m = M(); if (!m) return ''; return L('Room ' + m.room + ', bed ' + m.bed + ' &middot; Ward ' + m.unit, 'غرفة ' + arDigits(m.room) + '، سرير ' + arDigits(m.bed) + ' &middot; جناح ' + m.unit, 'Chambre ' + m.room + ', lit ' + m.bed + ' &middot; Service ' + m.unit); }

  /* ---------- the day (design: DAY, UPNEXT) = the room's schedule from Kuzzle + ward schedule + whiteboard rounds + Maghrib ---------- */
  // the colour of a schedule item, from what it is about
  var SCHED_LOOK = [
    [/breakfast|lunch|dinner|snack|meal|tea|refreshment|food/i, '#d9a23a', ['Your meal is brought to your bed', 'تُحضر وجبتك إلى سريرك', 'Votre repas est apporté au lit']],
    [/medic|drug|vital/i, '#7a72cc', ['Your nurse brings your medicines', 'تُحضر الممرضة أدويتك', 'L’infirmière apporte vos médicaments']],
    [/doctor|nurs|check|assess|review|round/i, '#4aa3d6', ['Your care team will come to you', 'سيأتي إليك فريق الرعاية', 'Votre équipe de soins viendra vous voir']],
    [/therap|physio|exercis|walk/i, '#5f8f3c', ['Someone will come to help you', 'سيأتي من يساعدك', 'Quelqu’un viendra vous aider']],
    [/visit|family/i, '#c4678f', ['Visitors are welcome', 'الزوار مرحب بهم', 'Les visiteurs sont les bienvenus']],
    [/rest|relax|sleep|bed|wake|fresh/i, '#2e8b84', ['Time for you', 'وقت لك', 'Un moment pour vous']]
  ];
  function schedLook(text) { for (var i = 0; i < SCHED_LOOK.length; i++) if (SCHED_LOOK[i][0].test(text)) return SCHED_LOOK[i]; return [null, '#4aa3d6', null]; }
  // the room's schedule for today. Items dated today are shown as they are; a list with nothing dated today is
  // the patient's daily routine, so each item is shown today at its time of day.
  function roomSchedule(m) {
    var list = m && m.schedule ? m.schedule : [], today = U.local().toISOString().slice(0, 10), mine = [], i;
    for (i = 0; i < list.length; i++) if (U.local(list[i].ms).toISOString().slice(0, 10) === today) mine.push({ ms: list[i].ms, it: list[i] });
    if (!mine.length) for (i = 0; i < list.length; i++) mine.push({ ms: U.atLocal(U.hm(list[i].ms), 0), it: list[i] });
    return mine.map(function (x) {
      var lk = schedLook(x.it.en);
      return { ms: x.ms, en: x.it.en, ar: x.it.ar, fr: x.it.fr, c: lk[1], src: 'room', d: lk[2] || ['From your care plan', 'من خطة رعايتك', 'D’après votre plan de soins'] };
    });
  }
  function day() {
    var out = roomSchedule(M()), now = U.now(), m = M(), i;
    for (i = 0; i < CFG.schedule.length; i++) { var s = CFG.schedule[i]; out.push({ ms: U.atLocal(s.time, 0), en: s.en, ar: s.ar, d: s.d, c: s.c }); }
    if (m) for (i = 0; i < m.rounds.length; i++) {
      var r = m.rounds[i]; if (r.ms < now - 12 * 3600000 || r.ms > now + 20 * 3600000) continue;
      if (r.type === 'TRANSPORT') out.push({ ms: r.ms, en: r.sub || 'Transport', ar: r.sub || 'نقل', d: ['Someone will collect you from the room', 'سيأتي من يصطحبك من الغرفة'], c: '#7a72cc' });
      else out.push({ ms: r.ms, en: 'Care team round', ar: 'جولة فريق الرعاية', d: ['From the ward whiteboard', 'من لوحة الجناح'], c: '#4aa3d6' });
    }
    // all five prayers; each says whether its reminder is on (the bells on the Prayer screen)
    var pl = W.Prayer.today().list, PFR = ['Prière du Fajr', 'Prière du Dhuhr', 'Prière de l’Asr', 'Prière du Maghrib', 'Prière de l’Isha'];
    for (i = 0; i < pl.length; i++) {
      out.push({ ms: pl[i].ms, en: PNAME[i][0] + ' prayer', ar: 'صلاة ' + PNAME[i][1], fr: PFR[i], c: '#7a4f78', prayer: i,
        d: S.notify[i] ? ['Reminder on this screen five minutes before', 'تذكير على هذه الشاشة قبل خمس دقائق', 'Rappel sur cet écran cinq minutes avant']
          : ['No reminder · turn it on in Prayer', 'بدون تذكير · فعّله من شاشة الصلاة', 'Pas de rappel · activez-le dans Prière'] });
    }
    out.sort(function (a, b) { return a.ms - b.ms; });
    var next = null; for (i = 0; i < out.length; i++) if (out[i].ms > now && !next) next = out[i];
    var nowRow = { ms: now, now: 1, en: 'Now', ar: 'الآن', c: '#4aa3d6',
      d: next ? ['Rest. Nothing scheduled until ' + U.hm(next.ms) + '.', 'استرح. لا شيء حتى ' + U.hm(next.ms) + '.', tr('Rest. Nothing scheduled until ') + U.hm(next.ms) + '.'] : ['Rest. Nothing else scheduled today.', 'استرح. لا شيء آخر اليوم.'] };
    var res = [];
    for (i = 0; i < out.length; i++) { if (out[i] === next) res.push(nowRow); out[i].st = out[i].ms <= now ? 'done' : ''; res.push(out[i]); }
    if (!next) res.push(nowRow);
    return res;
  }
  function nextUp() {
    var d = day(), now = U.now();
    for (var i = 0; i < d.length; i++) if (!d[i].now && d[i].ms > now) return { en: d[i].en, ar: d[i].ar, t: U.hm(d[i].ms), inn: inTxt(d[i].ms), ms: d[i].ms, d: d[i].d, ix: i };
    var f = W.Prayer.today().tomorrowFajr;
    return { en: 'Fajr prayer', ar: 'صلاة الفجر', t: f.hm, inn: L('tomorrow', 'غداً'), ms: f.ms };
  }
  function maghrib() { return W.Prayer.today().list[3].hm; }

  /* ---------- look (design: SKINS, setPack, setSkin, applyAccent, syncIcon) ---------- */
  var SKINS = [['silk', 'Silk', '#dcebfa'], ['daylight', 'Daylight', '#e9f2fa'], ['classic', 'Original', '#123157'], ['harbor', 'Harbor', '#0f3d44'], ['meadow', 'Meadow', '#f1efdc'],
    ['qatar', 'Qatar', '#8a1538'], ['khor', 'Inland Sea', '#0e4a58'], ['dusk', 'Dusk', '#3b2658'], ['little', 'Little Ones', '#ffefd9'], ['night', 'Night Light', '#1c130d'], ['oasis', 'Oasis', '#10353f'], ['contrast', 'High Contrast', '#000']];
  var SKIN_NM = { silk: ['Silk', 'حرير'], classic: ['Original', 'الأصلي'], harbor: ['Harbor', 'الميناء'], qatar: ['Qatar', 'قطر'], khor: ['Inland Sea', 'خور العديد'], daylight: ['Daylight', 'النهار'], meadow: ['Meadow', 'المرج'], dusk: ['Dusk', 'الغروب'], little: ['Little Ones', 'الصغار'], night: ['Night Light', 'ضوء الليل'], oasis: ['Oasis', 'الواحة'], contrast: ['High contrast', 'تباين عالٍ'] };
  var LIGHT_SK = { daylight: 1, silk: 1, meadow: 1, little: 1, qatar: 1 };
  var ACCS = [['#8cc63f', '#8cc63f'], ['', '#78c4ee'], ['#1f74b7', '#1f74b7'], ['#0f8b8d', '#0f8b8d'], ['#6b4fbb', '#6b4fbb'], ['#c0392b', '#c0392b'], ['#d98a0f', '#d98a0f'], ['#2e7d32', '#2e7d32']];
  var PACKS = [['general', 'General', 'عام', 'Clear line icons'], ['kids', 'Kids', 'أطفال', 'Big and playful'], ['mum', 'Mother and Baby', 'أم وطفل', 'Soft and calm']];
  var ISHAPES = [['leaf', 'Leaf', 'ورقة'], ['circle', 'Circle', 'دائرة'], ['round', 'Rounded', 'مستدير'], ['square', 'Square', 'مربع']];
  var ISTYLES = [['outline', 'Outline', 'إطار'], ['filled', 'Filled', 'ممتلئ'], ['soft', 'Soft', 'ناعم'], ['plain', 'Plain', 'بسيط'], ['multi', 'Multicolor', 'متعدد الألوان']];
  var PROFILES = [['general', 'Adult', 'بالغ', 'Clear icons, the hospital look', 'أيقونات واضحة بمظهر المستشفى', 'silk', '🧑'],
    ['kids', 'Child', 'طفل', 'Big friendly icons and bright colours', 'أيقونات كبيرة وألوان زاهية', 'little', '🧒'],
    ['mum', 'Mother and baby', 'أم وطفل', 'Soft icons and calm colours', 'أيقونات ناعمة وألوان هادئة', 'dusk', '🤱']];
  function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.charAt(0) + h.charAt(0) + h.charAt(1) + h.charAt(1) + h.charAt(2) + h.charAt(2); return [parseInt(h.substr(0, 2), 16), parseInt(h.substr(2, 2), 16), parseInt(h.substr(4, 2), 16)]; }
  function mixc(a, b, t) { return '#' + a.map(function (v, i) { return ('0' + Math.round(v + (b[i] - v) * t).toString(16)).slice(-2); }).join(''); }
  function setPack(k) { S.pack = k; if (k === 'general') { S.istyle = 'outline'; S.ishape = 'leaf'; } else if (k === 'kids') { S.istyle = 'soft'; S.ishape = 'circle'; } else { S.istyle = 'soft'; S.ishape = 'leaf'; } }
  function setProfile(k) { for (var i = 0; i < PROFILES.length; i++) if (PROFILES[i][0] === k) { setPack(k); S.skin = PROFILES[i][5]; return PROFILES[i]; } return null; }
  // writes the design's data attributes and accent variables onto .tv
  function applyLook(tv) {
    // <html> font size = the TV's base text size, so the old-TV grid fallbacks can use rem
    document.documentElement.style.fontSize = { sm: '21.12px', lg: '25.92px' }[S.set.text] || '24px';
    tv.setAttribute('data-lang', S.lang); tv.setAttribute('lang', S.lang);
    tv.setAttribute('data-text', S.set.text); tv.setAttribute('data-hc', S.set.hc ? '1' : '0'); tv.setAttribute('data-night', S.set.night && inNight() ? '1' : '0');
    tv.setAttribute('data-wm', '0'); tv.setAttribute('data-skin', S.skin); tv.setAttribute('data-icons', S.pack);
    tv.setAttribute('data-ishape', S.ishape); tv.setAttribute('data-istyle', S.istyle); tv.setAttribute('data-how', S.how ? '1' : '0');
    var st = tv.style, names = ['--acc-rgb', '--blue', '--blue-d', '--blue-l', '--hb', '--on-acc'], ov = {};
    names.forEach(function (n) { st.removeProperty(n); });
    if (S.accent && S.skin !== 'contrast') {
      var c = hexRgb(S.accent), lum = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255, light = !!LIGHT_SK[S.skin];
      ov['--acc-rgb'] = c.join(','); ov['--blue'] = S.accent; ov['--hb'] = S.accent; ov['--blue-d'] = mixc(c, [0, 0, 0], 0.2);
      ov['--blue-l'] = light ? mixc(c, [0, 0, 0], 0.38) : mixc(c, [255, 255, 255], 0.45); ov['--on-acc'] = lum > 0.6 ? '#0b1e38' : '#ffffff';
      U.each(ov, function (v, k) { st.setProperty(k, v); });
    }
    Compat.overrides = ov; Compat.flatten(tv);
  }
  function inNight() {
    var n = U.minOfDay(), s = U.toMin(CFG.behaviour.nightStart), en = U.toMin(CFG.behaviour.nightEnd);
    return s > en ? (n >= s || n < en) : (n >= s && n < en);
  }

  /* ---------- shell (design: RAIL, presence, chead, hint, shell, btn) ---------- */
  var RAIL = [['home', 'p-home', 'home', 'Home', 'الرئيسية', 'Accueil'], ['livetv', 'p-tv', 'tv', 'TV', 'التلفاز', 'Télé'],
    ['relax', 'p-relax', 'lotus', 'Relax', 'الاسترخاء', 'Détente'], ['health', 'p-health', 'heart', 'Health', 'صحتي', 'Santé'],
    ['education', 'p-edu', 'grad', 'Education', 'التثقيف', 'Éducation'], ['meals', 'p-meal', 'cloche', 'Meals', 'الطعام', 'Repas'],
    ['requests', 'p-req', 'bell', 'Services', 'الخدمات', 'Services'], ['faith', 'p-faith', 'book', 'Prayer', 'الصلاة', 'Prière'],
    ['settings', 'p-set', 'set', 'Settings', 'الإعدادات', 'Réglages']];
  function presence(cl) {
    var m = M();
    if (cl) {
      return '<aside class="pres cl"><span class="bmark">' + leaf() + '</span><div class="prm ltr">' + e(m ? m.room : '') + '</div><div class="prsep"></div>' +
        RAIL.filter(function (r) { return avail(r[0]); }).map(function (r) { return '<button class="prb' + (S.scr === r[0] ? ' on' : '') + '" data-nav data-fx="' + r[1] + '" data-act="go:' + r[0] + '">' + ic(r[2]) + '<span class="plb">' + L(r[3], r[4], r[5]) + '</span></button>'; }).join('') +
        '<span class="prcall">' + ic('bell') + '</span></aside>';
    }
    var nu = nextUp(), dinner = hasMenu() ? C.MEAL_TIMES.dinner : null;
    return '<aside class="pres">' +
      '<div class="brand"><span class="bmark">' + leaf() + '</span><div><div class="bname">Lbaih <span class="ar2">لبيه</span></div>' +
      '<div class="bsub">' + L('Hamad Medical Corporation', 'مؤسسة حمد الطبية') + '</div></div></div>' +
      '<div class="pwho"><div class="hi">' + greet() + '</div><div class="nm">' + e(patientName() || L('Welcome', 'أهلاً بك', 'Bienvenue')) + '</div><div class="rm">' + roomLine() + '</div></div>' +
      '<div class="pnext"><div class="k">' + L('Next for you', 'التالي لك') + '</div><div class="v">' + L(nu.en, nu.ar) + '</div><div class="s"><span class="ltr">' + nu.t + '</span> &middot; ' + nu.inn + '</div></div>' +
      '<div class="pmini">' +
      (CFG.visitingHours ? '<div class="pmrow"><span class="ic" style="background:var(--leaf-w)">' + ic('clock', 'width:1.05em;height:1.05em;stroke:var(--leaf)') + '</span><span class="lbl">' + L('Visiting hours', 'أوقات الزيارة') + '</span><span class="val ltr">' + e(CFG.visitingHours) + '</span></div>' : '') +
      '<div class="pmrow"><span class="ic" style="background:var(--maroon-w)">' + ic('pin', 'width:1.05em;height:1.05em;stroke:var(--maroon)') + '</span><span class="lbl">' + L('Maghrib', 'المغرب') + '</span><span class="val ltr">' + maghrib() + '</span></div>' +
      (dinner ? '<button class="pmrow" data-nav data-fx="p-meal" data-act="go:meals" style="background:none;border:0;padding:0;color:inherit;font-family:inherit;width:100%"><span class="ic" style="background:var(--blue-w)">' + ic('cloche', 'width:1.05em;height:1.05em;stroke:var(--blue)') + '</span><span class="lbl">' + L('Dinner', 'العشاء') + '</span><span class="val ltr">' + dinner + '</span></button>' : '') +
      '<button class="pmrow" data-nav data-fx="p-req" data-act="go:requests" style="background:none;border:0;padding:0;color:inherit;font-family:inherit;width:100%"><span class="ic" style="background:var(--amber-w)">' + ic('bell', 'width:1.05em;height:1.05em;stroke:var(--amber)') + '</span><span class="lbl">' + L('Services', 'الخدمات', 'Services') + '</span><span class="val" style="color:var(--ink2b);font-size:.9em">' + (CFG.info ? L('Info', 'معلومات', 'Infos') : L('Feedback', 'رأيك', 'Avis')) + '</span></button>' +
      '</div>' +
      '<div class="pcall"><span class="dot">' + ic('bell') + '</span><span class="tx"><b>' + L('Need us?', 'تحتاجنا؟') + '</b>' + L('Press the red button on your handset.', 'اضغط الزر الأحمر في جهاز التحكم.') + '</span></div></aside>';
  }
  function chead(t, sub, rt) {
    return '<div class="chead"><h2>' + t + '</h2>' + (sub ? '<span class="sub2">' + sub + '</span>' : '') +
      '<div class="rt">' + (rt || '') + '<div style="text-align:end"><div class="clock">' + clk() + '</div><div class="cdate">' + dateQ(false) + '</div></div></div></div>';
  }
  function hint(extra, onblue) {
    return '<div class="hint' + (onblue ? ' onblue' : '') + '"><span class="kb">' + ic('arrows', 'width:1.5em;height:.95em;stroke:currentColor;stroke-width:1.9') + '</span>' + L('Move', 'تنقل') +
      '<span class="kb ok">OK</span>' + L('Select', 'اختيار') +
      (S.scr !== 'home' && S.scr !== 'standby' && S.scr !== 'welcome' ? '<span class="kb">' + ic('back', 'width:1.1em;height:.95em;stroke:currentColor;stroke-width:1.9') + '</span>' + L('Back', 'رجوع') : '') +
      (extra ? '<span class="hx" style="margin-inline-start:1em;opacity:.85">' + extra + '</span>' : '') + '</div>';
  }
  function shell(inner, extraHint) {
    var cl = S.scr !== 'home';
    return '<section class="scr on"><div class="lb' + (cl ? ' cl' : '') + '">' + presence(cl) + '<div class="cont">' + inner + hint(extraHint) + '</div></div></section>';
  }
  function btn(act, label, cls, fx) { return '<button class="btn ' + (cls || '') + '" data-nav data-act="' + act + '"' + (fx ? ' data-fx="' + fx + '"' : '') + '>' + label + '</button>'; }

  var SC = {};

  /* ---------- standby ---------- */
  SC.standby = function () {
    var m = M(), adm = m && m.patient.present, nu = nextUp();
    var strip = adm
      ? '<div class="strip"><div><div class="k">' + L('Room', 'الغرفة') + '</div><div class="v ltr">' + e(m.room) + ' · ' + e(m.bed) + '</div></div>' +
        '<div><div class="k">' + L('Your nurse', 'ممرضك') + '</div><div class="v">' + e(nurseShort()) + '</div></div>' +
        '<div><div class="k">' + L('Next', 'التالي', 'Ensuite') + '</div><div class="v">' + L(nu.en, nu.ar) + ' <span class="ltr">' + nu.t + '</span></div></div>' +
        '<div><div class="k">' + L('Maghrib', 'المغرب') + '</div><div class="v ltr">' + maghrib() + '</div></div></div>'
      : '<div class="strip"><div><div class="k">' + L('Room', 'الغرفة') + '</div><div class="v ltr">' + e(m ? m.room + ' · ' + m.bed : '—') + '</div></div>' +
        '<div><div class="k">' + L('Ward', 'الجناح') + '</div><div class="v">' + e(m ? m.unit : '—') + '</div></div>' +
        '<div><div class="k">' + L('Status', 'الحالة', 'Statut') + '</div><div class="v">' + L('Ready', 'جاهزة', 'Prête') + '</div></div></div>';
    var room = m ? m.room : '';
    return '<section class="scr on wel sby' + (adm ? '' : ' vac') + '"><div class="welL">' +
      '<div class="eb">' + L('Hamad Medical Corporation', 'مؤسسة حمد الطبية') + ' &middot; Lbaih</div>' +
      '<div class="sbt">' + clk() + '</div><div class="sbd">' + dateQ(true) + ' &middot; ' + L('Doha', 'الدوحة') + '</div>' +
      (adm ? '<h2>' + greet() + (patientName() ? L(', ' + e(patientName()) + '.', '، ' + e(patientName()) + '.', ', ' + e(patientName()) + '.') : '.') + '</h2>'
        : '<h2>' + L('Room ' + room + ' is ready for the next patient.', 'الغرفة ' + arDigits(room) + ' جاهزة للمريض التالي.', 'La chambre ' + room + ' est prête pour le prochain patient.') + '</h2>') +
      strip +
      '<div class="sbw"><span class="kbd">OK</span>' + (adm ? L('Press any key to open Lbaih', 'اضغط أي زر لفتح لبيه', 'Appuyez sur une touche pour ouvrir Lbaih')
        : L('Patient details appear here on admission', 'تظهر بيانات المريض هنا عند الدخول', 'Les informations du patient s’affichent ici à l’admission')) + '</div></div>' +
      '<div class="welR">' + logo('lgm wlm sm') + '</div>' +
      '<button data-nav data-fx="sb-open" data-act="' + (adm ? 'go:home' : 'noop') + '" style="position:absolute;inset:0;left:0;top:0;right:0;bottom:0;opacity:0;border:0;background:none;z-index:3"></button></section>';
  };

  /* ---------- welcome on admission ---------- */
  SC.welcome = function () {
    var m = M(), n = patientName();
    return '<section class="scr on wel"><div class="welL">' +
      '<div class="eb">' + L('Hamad Medical Corporation', 'مؤسسة حمد الطبية') + '</div>' +
      '<h2>' + (n ? L('Welcome, ' + e(n) + '.', 'مرحباً بك، ' + e(n) + '.', 'Bienvenue, ' + e(n) + '.') : L('Welcome.', 'مرحباً بك.', 'Bienvenue.')) +
      '<br><span class="acl">' + L('Lbaih is here for you.', 'لبيه في خدمتك.', 'Lbaih est là pour vous.') + '</span></h2>' +
      '<div class="arl">' + (S.lang === 'ar' ? 'Welcome' + (n ? ', ' + e(n) : '') : 'مرحباً بك' + (n ? '، ' + e(n) : '')) + '</div>' +
      '<div class="strip"><div><div class="k">' + L('Room', 'الغرفة') + '</div><div class="v ltr">' + e(m.room) + ' · ' + e(m.bed) + '</div></div>' +
      '<div><div class="k">' + L('Ward', 'الجناح') + '</div><div class="v">' + e(m.unit) + '</div></div>' +
      '<div><div class="k">' + L('Your nurse', 'ممرضك') + '</div><div class="v">' + e(nurseShort()) + '</div></div>' +
      '<div><div class="k">' + L('Language', 'اللغة') + '</div><div class="v">' + langName(S.lang) + '</div></div></div>' +
      '<div style="display:flex;gap:.7em;align-items:center">' + btn('go:home', L('Begin', 'ابدأ'), '', 'w-begin') + (CFG.lbaih.linkCode ? btn('ov:link', L('Link my Lbaih account', 'اربط حسابي في لبيه'), 'ghost', 'w-link') : '') + langPick('wl-') + '</div>' +
      '<p style="margin:.3em 0 0;font-size:.8em;color:var(--ink2b);font-weight:600;max-width:44em;line-height:1.5">' +
      L('Your name, room and nurse come from your hospital admission. The language is yours to choose, here or in Settings.', 'اسمك وغرفتك وممرضك من بيانات دخولك إلى المستشفى. اللغة اختيارك، هنا أو في الإعدادات.', 'Votre nom, votre chambre et votre infirmière viennent de votre admission. La langue est votre choix, ici ou dans les Réglages.') + '</p></div>' +
      '<div class="welR">' + logo('lgm wlm') + '</div>' + hint() + '</section>';
  };

  /* ---------- home ---------- */
  /* Prescribed videos: the room's whiteboard record, prescribedMedia. Each entry points at a MediaCare video, as
     { title, url, image } (the same shape MediaCare links have in the whiteboard's discharge records); a plain URL
     or MediaCare path ("Edu/Heart/x.mp4"), and id / mediaUrl / path / thumbnail / name, are accepted too.
     An entry is matched to the MediaCare library (same id or same file); otherwise it plays from its own URL. */
  var RX = {};   // prescribed items that are not in the library listing, by id
  function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function mediaPath(u) { u = String(u || ''); try { u = decodeURIComponent(u); } catch (er) { /* keep */ } u = u.replace(/^https?:\/\/[^\/]+/i, '').toLowerCase(); var i = u.indexOf('mediacarecontent/'); return i >= 0 ? u.slice(i + 17) : u.replace(/^\/+/, ''); }
  // a MediaCare reference to a playable address: full URL as it is; a bare file name ("test1.mp4", as the nurse
  // portal writes it) is looked up anywhere in the MediaCare library; a path is read against the MediaCare address
  function absMedia(u) {
    if (!u) return ''; u = String(u).trim(); if (/^https?:/i.test(u)) return u;
    var idx = (W.MediaCare && W.MediaCare.index) || {}, k = u.toLowerCase();
    if (u.indexOf('/') < 0 && idx[k]) return idx[k];
    var b = (CFG.mediacare && CFG.mediacare.url) || ''; return b.replace(/\/?$/, '/') + encodeURI(u.replace(/^\/+/, '').replace(/^MediaCareContent\//i, ''));
  }
  var MEDIA_FILE = /\.(mp4|m4v|mov|webm|mkv|mp3|m4a|aac|ogg|oga|wav)(\?|$)/i;
  function eduList() {
    var m = M(), out = [], seen = {}, src = [];
    if (m) {
      (m.prescribed || []).forEach(function (r) { src.push(r); });
      (m.playNow || []).forEach(function (r) { src.push(r); });   // sent to the TV by the care team ("play now")
      var dc = m.discharge;   // the room's discharge record (whiteboard/dischargerecords)
      if (dc) {
        (dc.links || []).forEach(function (r) { if (r) src.push({ title: r.title, url: r.url, image: r.image, due: 'Before you go home' }); });
        var nC = 0;
        (dc.consult || []).forEach(function (u) { if (typeof u === 'string' && MEDIA_FILE.test(u)) { nC++; src.push({ title: 'Your discharge consultation' + (nC > 1 ? ' (' + nC + ')' : ''), url: u, due: 'From your care team' }); } });
      }
    }
    if (!src.length) return C.EDU;
    for (var i = 0; i < src.length; i++) {
      var r = src[i]; if (!r) continue;
      var o = typeof r === 'string' ? { url: r } : r;
      var url = absMedia(o.url || o.mediaUrl || o.source || o.path || o.src || ''), id = String(o.id || o.mediaId || '');
      var lib = U.find(C.LIB, function (x) { return (id && x.id === id) || (url && typeof x.url === 'string' && mediaPath(x.url) === mediaPath(url)); });
      var due = o.due ? [o.due, o.due, o.due] : ['Before you go home', 'قبل خروجك', 'Avant votre sortie'];
      // the care team's title (Kuzzle) names the video, over the MediaCare file name, in every list
      if (lib) { if (seen[lib.id]) continue; seen[lib.id] = 1; if (o.image || o.thumbnail) lib.img = o.image || o.thumbnail;
        if (typeof o.title === 'string' && o.title.replace(/\s+/g, '')) lib.en = lib.ar = lib.fr = o.title.replace(/^\s+|\s+$/g, ''); out.push({ id: lib.id, min: lib.min, due: due }); continue; }
      if (!url) continue;
      var key = 'rx' + hashStr(url); if (seen[key]) continue; seen[key] = 1;
      var name = o.title || o.name || o.label || decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ');
      RX[key] = { id: key, cat: '', en: name, ar: name, fr: name, min: o.minutes || null, url: url, img: absMedia(o.image || o.thumbnail || o.thumb || '') || null, credit: null, langs: [] };
      out.push({ id: key, min: RX[key].min, due: due });
    }
    return out;
  }
  function eduItem(id) { return U.find(C.LIB, function (x) { return x.id === id; }) || RX[id] || U.find(movies(), function (x) { return x.id === id; }) || null; }
  // one media entry (prescribed / play-now / discharge) as a playable item
  function mediaItem(r) {
    var o = typeof r === 'string' ? { url: r } : (r || {}), url = absMedia(o.url || o.mediaUrl || o.source || o.path || o.src || '');
    if (!url) return null;
    var key = 'rx' + hashStr(url), name = o.title || o.name || decodeURIComponent(url.split('/').pop().split('?')[0]).replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ');
    // no picture given (e.g. media assigned on the hospital settings page): MediaCare's own thumbnail for that file
    var img = absMedia(o.image || o.thumbnail || '') || (W.MediaCare && W.MediaCare.thumbFor(decodeURIComponent(url.split('/').pop().split('?')[0]))) || null;
    if (!RX[key]) RX[key] = { id: key, cat: '', en: name, ar: name, fr: name, min: null, url: url, img: img, credit: null, langs: [] };
    else if (!RX[key].img && img) RX[key].img = img;
    return RX[key];
  }
  function tbd(k) { if (k !== 'education') return ''; var n = 0; eduList().forEach(function (x) { if (!(S.edu[x.id] >= 100)) n++; }); return n ? '<span class="tbd ltr">' + n + '</span>' : ''; }
  function chByN(n) { return U.find(C.CH, function (c) { return c.n === n; }) || C.CH[0] || null; }
  function chIdx(num) { for (var i = 0; i < C.CH.length; i++) if (C.CH[i].n === num) return i; return 0; }
  // the programme on now: the broadcast's own guide when the TV can read it, otherwise the configured schedule
  function nowProg(c) {
    var nowM = U.minOfDay();
    if (S.prog && S.prog.ch === c.n && S.prog.cur && S.prog.cur.title) {
      var p = S.prog.cur; return { s: p.s, e: p.e, en: p.title, ar: p.title, live: 1 };
    }
    // otherwise the channel's schedule from the content file (PRG), as in the design; none = no title
    return C.PRG[c.n] ? progAt(c.n, nowM, chIdx(c.n) * 60) : null;
  }
  // a channel's repeating schedule from PRG (design: progAt)
  function progAt(num, t, shift) {
    var L2 = C.PRG[num] || [[60, '', '']], cyc = 0, i; for (i = 0; i < L2.length; i++) cyc += L2[i][0];
    var mm = ((t + shift) % cyc + cyc) % cyc, acc = 0;
    for (i = 0; i < L2.length; i++) { if (mm < acc + L2[i][0]) { var s0 = t - (mm - acc); return { s: s0, e: s0 + L2[i][0], en: L2[i][1], ar: L2[i][2] }; } acc += L2[i][0]; }
    return { s: t, e: t + 30, en: L2[0][1], ar: L2[0][2] };
  }
  SC.home = function () {
    var h = chead(L('What would you like?', 'ماذا تحب أن تفعل؟'), '', langPick('hl-') +
      '<div class="lpk"><button class="lpb lpg" data-nav data-fx="h-set" data-act="go:settings">' + ic('set') + '<span>' + L('Settings', 'الإعدادات') + '</span></button></div>');
    var nu = nextUp(), n = nurse();
    h += '<div class="hstrip">' +
      '<div class="hc"><span class="av">' + e(n ? n.initials : '·') + '</span><span><div class="k">' + L('Your nurse today', 'ممرضك اليوم') + '</div>' +
      '<div class="v">' + e(n ? n.name : L('Not assigned yet', 'لم يُحدَّد بعد')) + '</div><div class="s">' + (n && shiftEnd() ? L('Here until ', 'حتى ') + '<span class="ltr">' + shiftEnd() + '</span>' : '') + '</div></span></div>' +
      '<button class="hc" data-nav data-fx="h-mood" data-act="ov:mood"><span class="em">' + em('&#128578;') + '</span><span><div class="k">' + L('How are you feeling?', 'كيف تشعر؟') + '</div><div class="v">' + L('Tell us in one tap', 'أخبرنا بلمسة') + '</div></span></button>' +
      '<div class="hc"><span class="em">' + em('&#128337;') + '</span><span><div class="k">' + L('Coming up', 'القادم') + '</div><div class="v">' + L(nu.en, nu.ar) + ' &middot; <span class="ltr">' + nu.t + '</span></div><div class="s">' + nu.inn + '</div></span></div></div>';
    var eduL = eduList();
    var SV = C.SVC.filter(function (s2) { return avail(s2.k); }), full = SV.length === C.SVC.length;
    h += '<div class="tiles tiles5' + (full ? '' : ' adapt') + '">' + SV.map(function (s2, ti) {
      var art = '', now = '';
      if (s2.k === 'livetv') {
        var c = chByN(S.ch), pg = nowProg(c);
        art = '<span class="art" style="' + grad(c.c[0], c.c[1]) + '"></span>';
        now = '<span class="nowline">' + L('On now: ', 'الآن: ') + '<b>' + e(c.name) + '</b>' + (pg ? ' &middot; ' + e(L(pg.en, pg.ar)) : '') + ' &middot; ' + L('channel ', 'قناة ') + '<span class="ltr">' + c.n + '</span></span>';
      }
      if (s2.k === 'meals') { var nsl = C.SLOTS[0]; now = '<span class="nowline">' + L(nsl.en + ' around ', nsl.ar + ' حوالي ', tr(nsl.en) + ' vers ') + '<span class="ltr">' + C.MEAL_TIMES[nsl.m] + '</span></span>'; }
      if (s2.k === 'faith') now = '<span class="nowline">' + L('Maghrib at ', 'المغرب ') + '<span class="ltr">' + maghrib() + '</span></span>';
      if (s2.k === 'health') now = '<span class="nowline">' + L('Next: ' + nu.en.toLowerCase() + ' at ', 'التالي: ' + nu.ar + ' ', 'Ensuite : ' + tr(nu.en).toLowerCase() + ' à ') + '<span class="ltr">' + nu.t + '</span></span>';
      if (s2.k === 'education') { var dn = 0; eduL.forEach(function (x) { if (S.edu[x.id] >= 100) dn++; }); now = '<span class="nowline"><b class="ltr">' + dn + ' / ' + eduL.length + '</b> ' + L('prescribed videos finished', 'من الفيديوهات الموصوفة مكتملة', 'vidéos prescrites terminées') + '</span>'; }
      if (s2.k === 'relax') now = '<span class="nowline">' + (S.snd ? L('Playing: ', 'يعمل الآن: ', 'En cours : ') + '<b>' + sndName(S.snd) + '</b>' : L('Try two minutes of calm breathing', 'جرّب دقيقتين من التنفس الهادئ', 'Essayez deux minutes de respiration calme')) + '</span>';
      if (s2.k === 'remote') {
        return '<button class="tile qrt" data-nav data-fx="t-remote" data-act="ov:pair"' + tileBox(SV, ti) + '><span class="tqr">' + qr() + '</span>' +
          '<span><span class="tn">' + L(s2.en, s2.ar, s2.fr) + '</span><span class="ta">' + (S.lang === 'ar' ? s2.en : s2.ar) + '</span>' +
          '<span class="tb">' + L(s2.note[0], s2.note[1], s2.note[2]) + '</span><span class="nowline">' + L('No app, no login', 'بلا تطبيق وبلا تسجيل دخول', 'Sans application, sans connexion') + '</span></span></button>';
      }
      return '<button class="tile' + (s2.wide ? ' wide' : '') + '" data-nav data-fx="t-' + s2.k + '" data-act="go:' + s2.k + '"' + (s2.wide || (!full && ti === 0) ? ' data-default' : '') + tileBox(SV, ti) + '>' + art +
        '<span class="tic" style="' + grad(s2.c, s2.c2) + '">' + ic(s2.ic) + tbd(s2.k) + '</span>' +
        '<span><span class="tn">' + L(s2.en, s2.ar, s2.fr) + '</span><span class="ta">' + (S.lang === 'ar' ? s2.en : s2.ar) + '</span>' +
        '<span class="tb">' + (s2.k === 'requests' && !CFG.info ? L('Tell us how your stay is going', 'أخبرنا كيف تسير إقامتك', 'Dites-nous comment se passe votre séjour') : L(s2.note[0], s2.note[1], s2.note[2])) + '</span>' + now + '</span></button>';
    }).join('') + '</div>';
    return shell(h);
  };
  // When some tiles are hidden the design's 5-column grid would leave holes, so the tiles that remain are
  // laid out in two full rows (Television keeps its wide share). Inline sizes work on old and new TVs alike.
  function tileBox(SV, i) {
    if (SV.length === C.SVC.length) return '';
    var n = SV.length, wide = SV[0] && SV[0].wide, r1 = n <= 2 ? n : wide ? Math.min(3, n) : Math.ceil(n / 2), row = i < r1 ? 0 : 1;
    var a = row ? r1 : 0, b = row ? n : r1, units = 0, mine = (wide && i === 0) ? 3 : 1, k;
    for (k = a; k < b; k++) units += (wide && k === 0) ? 3 : 1;
    var cnt = b - a, gaps = (cnt - 1) * 0.9, two = n > r1;
    var w = 'calc((100% - ' + gaps + 'em) * ' + (mine / units).toFixed(5) + ')';
    var h = two ? 'calc((100% - .9em) * ' + (row ? '1' : '1.2') + ' / 2.2)' : '100%';
    var last = i === b - 1, rtl = S.lang === 'ar';
    return ' style="flex:none;width:' + w + ';height:' + h + ';margin:0;' + (last ? '' : (rtl ? 'margin-left:.9em;' : 'margin-right:.9em;')) + (two && !row ? 'margin-bottom:.9em;' : '') + '"';
  }
  // phone remote QR: the hospital's real QR image. The design's placeholder pattern only in the demo.
  var QRHTML = '';
  function qr() {
    if (CFG.lbaih.remoteQrImage) return '<img src="' + e(CFG.lbaih.remoteQrImage) + '" alt="" style="width:100%;height:100%;grid-column:1/-1;grid-row:1/-1;display:block">';
    if (!CFG.lbaih.placeholderQr) return '';
    if (QRHTML) return QRHTML;
    var sd = 7, out = [];
    function rnd() { sd = (sd * 1103515245 + 12345) % 2147483648; return sd / 2147483648; }
    function fnd(x, y, r, c) { return (r >= y && r < y + 7 && c >= x && c < x + 7) && !((r > y && r < y + 6 && c > x && c < x + 6) && !(r > y + 1 && r < y + 5 && c > x + 1 && c < x + 5)); }
    for (var r = 0; r < 21; r++) for (var c = 0; c < 21; c++) {
      var on = fnd(0, 0, r, c) || fnd(14, 0, r, c) || fnd(0, 14, r, c);
      if (!on && !((r < 8 && c < 8) || (r < 8 && c > 13) || (r > 13 && c < 8))) on = rnd() > 0.52;
      out.push(on ? '<i></i>' : '<i style="background:transparent"></i>');
    }
    QRHTML = out.join(''); return QRHTML;
  }

  /* ---------- settings ---------- */
  function swRow(key, fx, t, ta, d, da, on) {
    return '<button class="trow" data-nav data-fx="' + fx + '" data-act="tgl:' + key + '"><span style="min-width:0"><span class="tk" style="display:block;color:var(--ink0)">' + L(t, ta) + '</span>' +
      '<span class="note2" style="display:block">' + L(d, da) + '</span></span><span class="sw' + (on ? ' on' : '') + '" style="margin-inline-start:auto"><i></i></span></button>';
  }
  SC.settings = function () {
    var h = chead(L('Settings', 'الإعدادات'), L('Language, profile and accessibility', 'اللغة والملف الشخصي وسهولة الوصول'), '');
    h += '<div class="setg" data-scroll>' +
      '<div class="cd"><h3><span class="em">' + em('&#127760;'.replace('&#127760;', '🌐')) + '</span>' + L('Your language', 'لغتك') + '</h3><div class="lbig">' + LANGS.map(function (g) {
        var sub = S.lang === 'ar' ? g[3] : S.lang === 'fr' ? (g[0] === 'en' ? 'Anglais' : g[0] === 'ar' ? 'Arabe' : 'Français') : (g[0] === 'fr' ? 'French' : g[0] === 'ar' ? 'Arabic' : 'English');
        return '<button class="' + (S.lang === g[0] ? 'on' : '') + '" data-nav data-fx="sl-' + g[0] + '" data-act="setlang:' + g[0] + '"><b lang="' + g[0] + '">' + g[1] + '</b><small>' + sub + '</small></button>';
      }).join('') + '</div><div class="note2">' + L('Changes apply straight away and are cleared when you are discharged', 'تُطبَّق التغييرات فوراً وتُمسح عند خروجك') + '</div></div>' +
      '<div class="cd"><h3><span class="em">' + em('👥') + '</span>' + L('Profile', 'الملف الشخصي') + '<small>' + L('Who is using this screen', 'من يستخدم هذه الشاشة') + '</small></h3><div class="lbig">' + PROFILES.map(function (p) {
        return '<button class="' + (S.pack === p[0] ? 'on' : '') + '" data-nav data-fx="pf-' + p[0] + '" data-act="profile:' + p[0] + '"><b style="font-size:1.9em;line-height:1.1">' + em(p[6]) + '</b><small style="font-size:.8em">' + L(p[1], p[2]) + '</small></button>';
      }).join('') + '</div><div class="note2">' + L('Changes the icons and colours', 'يغيّر الأيقونات والألوان', 'Change les icônes et les couleurs') + '</div></div>' +
      '<div class="cd"><h3><span class="em">' + em('🔠') + '</span>' + L('Text size', 'حجم النص', 'Taille du texte') + '<small>' + L('Everywhere, including the Quran', 'في كل مكان، ومنه القرآن', 'Partout, y compris le Coran') + '</small></h3><div class="lbig">' +
      [['sm', 'Smaller', 'أصغر', 'Plus petit', '.8em'], ['std', 'Standard', 'عادي', 'Standard', '1.05em'], ['lg', 'Larger', 'أكبر', 'Plus grand', '1.4em']].map(function (t) {
        return '<button class="' + (S.set.text === t[0] ? 'on' : '') + '" data-nav data-fx="stx-' + t[0] + '" data-act="cf:text:' + t[0] + '"><b style="font-size:' + t[4] + '">Aa</b><small>' + L(t[1], t[2], t[3]) + '</small></button>';
      }).join('') + '</div><div class="note2">' + L('Applies to the whole screen', 'ينطبق على الشاشة كلها', 'S’applique à tout l’écran') + '</div></div>' +
      '<div class="cd"><h3><span class="em">' + em('👀') + '</span>' + L('Seeing and hearing', 'الرؤية والسمع') + '</h3>' +
      swRow('subs', 'st-subs', 'Subtitles', 'الترجمة النصية', 'On TV channels', 'على القنوات', S.set.subs) +
      swRow('hc', 'st-hc', 'High contrast', 'تباين عالٍ', 'Brighter outlines and text', 'حدود ونص أوضح', S.set.hc) +
      swRow('night', 'st-night', 'Night dimming', 'تخفيف الإضاءة ليلاً', 'Softer screen from ' + CFG.behaviour.nightStart + ' to ' + CFG.behaviour.nightEnd,
        'شاشة أهدأ من ' + CFG.behaviour.nightStart + ' إلى ' + CFG.behaviour.nightEnd, S.set.night) + '</div>' +
      '<div class="cd lk"><h3><span class="em">' + em('🎨') + '</span>' + L('How your screen looks', 'مظهر الشاشة') + '</h3><div class="segb">' +
      SKINS.map(function (k) { return '<button class="sk' + (S.skin === k[0] ? ' on' : '') + '" data-nav data-fx="sk-' + k[0] + '" data-act="cf:skin:' + k[0] + '"><span class="sw" style="background:' + k[2] + '"></span>' + L(SKIN_NM[k[0]][0], SKIN_NM[k[0]][1]) + '</button>'; }).join('') + '</div>' +
      '<div class="segb"><span style="font-size:.78em;color:var(--ink2b);font-weight:700;align-self:center">' + L('Shape', 'الشكل') + '</span>' +
      ISHAPES.map(function (k) { return '<button class="sk' + (S.ishape === k[0] ? ' on' : '') + '" data-nav data-fx="ish-' + k[0] + '" data-act="cf:ishape:' + k[0] + '">' + L(k[1], k[2]) + '</button>'; }).join('') +
      '<span style="font-size:.78em;color:var(--ink2b);font-weight:700;align-self:center;margin-inline-start:.8em">' + L('Style', 'النمط') + '</span>' +
      ISTYLES.map(function (k) { return '<button class="sk' + (S.istyle === k[0] ? ' on' : '') + '" data-nav data-fx="ist-' + k[0] + '" data-act="cf:istyle:' + k[0] + '">' + L(k[1], k[2]) + '</button>'; }).join('') + '</div>' +
      '<div class="accrow"><span class="lb2">' + L('Colour', 'اللون', 'Couleur') + '</span>' + ACCS.map(function (k) {
        return '<button class="' + ((S.accent || '') === k[0] ? 'on' : '') + '" data-nav data-fx="ac-' + (k[0] || 'def').replace('#', '') + '" data-act="accent:' + (k[0] || 'def') + '" style="background:' + k[1] + '" aria-label="' + (k[0] || 'Lbaih') + '"></button>';
      }).join('') + '</div></div>' +
      // for hospital staff: start this TV again from the very beginning (PIN, then confirm; js/app.js openReset)
      '<div class="cd rstcd"><h3><span class="em">' + em('⚙️') + '</span>' + L('This TV', 'هذا التلفاز', 'Ce téléviseur') + '<small>' + L('For hospital staff', 'لطاقم المستشفى', 'Pour le personnel') + '</small></h3>' +
      '<button class="trow" data-nav data-fx="st-reset" data-act="resettv"><span style="min-width:0"><span class="tk" style="display:block;color:var(--ink0)">' + L('Reset this TV', 'إعادة ضبط هذا التلفاز', 'Réinitialiser ce téléviseur') + '</span>' +
      '<span class="note2" style="display:block">' + L('Wrong room? Starts the TV again from the beginning · needs the setup PIN', 'غرفة خاطئة؟ يبدأ التلفاز من جديد · يتطلب رمز الإعداد', 'Mauvaise chambre ? Recommence depuis le début · code requis') + '</span></span>' +
      '<span class="rstgo">' + L('Reset', 'إعادة ضبط', 'Réinitialiser') + '</span></button></div>' +
      '</div>';
    return shell(h, L('Changes apply straight away and are cleared when you are discharged', 'تُطبَّق التغييرات فوراً وتُمسح عند خروجك'));
  };

  /* ---------- meals ---------- */
  var DISH = [[/hammour|fish|salmon|prawn/i, '&#128031;'], [/chicken|machboos|sausage|beef/i, '&#127831;'], [/omelette|shakshuka|egg/i, '&#127859;'], [/foul|lentil|stew|tagine|soup/i, '&#127858;'],
    [/salad|fattoush|tabbouleh|vegetable|pickle/i, '&#129367;'], [/rice|biryani|couscous/i, '&#127834;'], [/bread|manakish/i, '&#129750;'], [/fruit|orange|berries/i, '&#127818;'],
    [/yoghurt|labneh|laban|halloumi|cheese/i, '&#129371;'], [/karak|tea|coffee/i, '&#9749;'], [/water/i, '&#128167;'], [/jelly|umm ali|dessert/i, '&#127854;'], [/potato/i, '&#127840;']];
  function dishArt(x) {
    if (x.img) return '<span class="dsh"><img src="' + e(x.img) + '" alt=""></span>';
    var d = '&#127869;';
    for (var i = 0; i < DISH.length; i++) if (DISH[i][0].test(x.en)) { d = DISH[i][1]; break; }
    var p = pic(d); if (p) return '<span class="dsh">' + p + '</span>';
    if (Compat.noemoji) return '<span class="dsh">' + ic('cloche', 'width:1em;height:1em;stroke:var(--blue);fill:none;stroke-width:1.6') + '</span>';
    return '<span class="dsh">' + d + '</span>';
  }
  function slotById(id) { for (var i = 0; i < C.SLOTS.length; i++) if (C.SLOTS[i].id === id) return C.SLOTS[i]; return C.SLOTS[0]; }
  function cart(id) { if (!S.carts[id]) S.carts[id] = {}; return S.carts[id]; }
  SC.meals = function () {
    var sl = slotById(S.slot), g = C.MENU[sl.m], ci = Math.min(S.cat, g.length - 1), c = g[ci], ct = cart(sl.id), n = 0, dev = C.MEAL_TIMES[sl.m];
    U.each(ct, function () { n++; });
    var h = chead(L('Meals', 'الطعام', 'Repas'), L(sl.en + ' · ' + sl.dEn.toLowerCase(), sl.ar + ' · ' + sl.dAr, tr(sl.en) + ' · ' + tr(sl.dEn).toLowerCase()), '');
    h += '<div class="slots">' + C.SLOTS.map(function (s) {
      return '<button class="slot' + (s.id === S.slot ? ' sel' : '') + '" data-nav data-fx="s-' + s.id + '" data-act="slot:' + s.id + '"><span style="min-width:0"><span class="sm" style="display:block">' + L(s.en, s.ar) + '</span>' +
        '<span class="sd" style="display:block">' + L(s.dEn, s.dAr) + '</span></span><span class="ss">' + L('Around ', 'حوالي ', 'Vers ') + '<span class="ltr">' + C.MEAL_TIMES[s.m] + '</span></span></button>';
    }).join('') + '</div>';
    h += '<div class="mbody"><div class="cats" data-scroll>' + g.map(function (x, i) {
      return '<button class="cat' + (i === ci ? ' sel' : '') + '" data-nav data-fx="c-' + i + '" data-act="cat:' + i + '"><span>' + L(x.en, x.ar) + '</span><span class="cc2">' + x.it.length + '</span></button>';
    }).join('') + '</div><div class="mid"><div class="diet"><b>' + L('Everything on this menu is halal.', 'كل ما في هذه القائمة حلال.', 'Tout ce menu est halal.') + '</b> ' +
      L('Press OK on a dish to add it to your picks, and again to take it off.', 'اضغط OK على طبق لإضافته إلى اختياراتك، ومرة أخرى لإزالته.', 'Appuyez sur OK sur un plat pour l’ajouter à vos choix, et à nouveau pour le retirer.') + '</div>' +
      '<div class="items" data-scroll>' + c.it.map(function (x) {
        return '<button class="item' + (ct[x.id] ? ' in' : '') + '" data-nav data-fx="i-' + x.id + '" data-act="item:' + x.id + '"><span class="inm">' + dishArt(x) + '<span>' + L(x.en, x.ar) + '</span></span>' +
          '<span class="ide">' + L(x.de, x.da) + '</span><span class="itg"><span class="tg">' + L('Halal', 'حلال', 'Halal') + '</span></span><span class="qy">&#10003;</span></button>';
      }).join('') + '</div></div>' +
      '<div class="order"><h3>' + L('My picks · ' + sl.en, 'اختياراتي · ' + sl.ar, 'Mes choix · ' + tr(sl.en)) + '</h3><div class="ow">' + L('Served around ', 'يُقدَّم حوالي ', 'Servi vers ') + '<span class="ltr">' + dev + '</span></div>' +
      '<div class="olines">' + (n ? Object.keys(ct).map(function (k) { return '<div class="oln"><span class="on2">' + L(ct[k].en, ct[k].ar) + '</span><span class="ov2">&#10003;</span></div>'; }).join('')
        : '<div class="oempty">' + L('Nothing picked yet. Press OK on a dish to add it.', 'لم تختر شيئاً بعد. اضغط OK على طبق لإضافته.', 'Rien de choisi pour l’instant. Appuyez sur OK sur un plat.') + '</div>') + '</div>' +
      (n ? btn('clearpicks', L('Clear my picks', 'مسح اختياراتي', 'Effacer mes choix'), 'ghost', 'o-clear') : '') +
      '<div class="callnote">' + L('Your picks stay on this screen. Tell the person serving your meal, or show them this list.', 'تبقى اختياراتك على هذه الشاشة. أخبر من يقدّم وجبتك أو أره هذه القائمة.', 'Vos choix restent sur cet écran. Dites-les à la personne qui vous sert, ou montrez-lui cette liste.') + '</div></div></div>';
    return shell(h, L('A menu to browse and choose from. Nothing is sent from this screen', 'قائمة للتصفح والاختيار. لا يُرسل شيء من هذه الشاشة', 'Un menu à parcourir. Rien n’est envoyé depuis cet écran'));
  };
  function findItem(meal, id) { var g = C.MENU[meal]; for (var i = 0; i < g.length; i++) for (var j = 0; j < g[i].it.length; j++) if (g[i].it[j].id === id) return g[i].it[j]; return null; }

  /* ---------- services ---------- */
  function bodyInfo() {
    var I = CFG.info || {}, vis = I.visiting || [], gtk = I.goodToKnow || [], rights = I.rights || [];
    return '<div class="hinfo">' + (vis.length ? '<div class="card"><h3>' + L('Visiting hours', 'أوقات الزيارة') + '</h3>' + vis.map(function (r) {
      return '<div class="row"><span class="k">' + L(r[0], r[1]) + '</span><span class="v ltr">' + r[2] + '</span></div>'; }).join('') + '</div>' : '') +
      (gtk.length ? '<div class="card span2"><h3>' + L('Good to know', 'معلومات مفيدة', 'Bon à savoir') + '</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 1.6em" class="g2c">' + gtk.map(function (r) {
        return '<div class="row"><span class="k">' + L(r[0], r[1], r[2]) + '</span><span class="v">' + L(r[3][0], r[3][1], r[3][2]) + '</span></div>'; }).join('') + '</div></div>' : '') +
      (rights.length ? '<div class="card" style="grid-column:1/-1"><h3>' + L('What you are owed here', 'حقوقك هنا') + '</h3><div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:.15em 1.6em" class="g3c">' + rights.map(function (r) {
        return '<div class="row" style="border-bottom:0"><span class="k">' + L(r[0], r[1]) + '</span></div>'; }).join('') + '</div></div>' : '') + '</div>';
  }
  function bodyFb() {
    if (S.fbSent) return '<div class="fbdone"><span class="big">' + em('&#128154;') + '</span><h2>' + L('Thank you for your feedback', 'شكراً لملاحظاتك', 'Merci pour votre avis') + '</h2>' +
      '<p>' + L('It goes to Patient Relations and the ward manager today. If you asked us to call you, someone will be in touch before you go home.', 'تصل إلى علاقات المرضى ومدير الجناح اليوم. إذا طلبت الاتصال بك فسيتواصل معك أحد قبل خروجك.', 'Il est transmis aujourd’hui aux Relations patients et au cadre du service. Si vous avez demandé à être rappelé, quelqu’un vous contactera avant votre sortie.') + '</p>' +
      btn('fbagain', L('Answer again', 'أجب مرة أخرى', 'Répondre à nouveau'), 'ghost', 'fb-again') + '</div>';
    var n = Object.keys(S.fb).length, FC = ['#e0574f', '#ee8a3c', '#e8b931', '#8cc152', '#3aa45b'], FW = ['rgba(224,87,79,.14)', 'rgba(238,138,60,.14)', 'rgba(232,185,49,.16)', 'rgba(140,193,82,.16)', 'rgba(58,164,91,.16)'];
    return '<div class="fbw"><div class="fbq">' + C.FBQ.map(function (q) {
      return '<div class="fbr"><span class="fq">' + L(q[1], q[2], q[3]) + '</span><span class="fbs">' + C.FBF.map(function (f, i) {
        var on = S.fb[q[0]] === i + 1;
        // colours set inline as well, so TVs without CSS variables keep them
        return '<button class="' + (on ? 'on' : '') + '" style="border-color:' + FC[i] + ';background:' + (on ? FC[i] : FW[i]) + '" data-nav data-fx="fb-' + q[0] + '-' + i + '" data-act="fb:' + q[0] + '.' + (i + 1) + '">' + em(f) + '</button>';
      }).join('') + '</span></div>';
    }).join('') + '</div><div class="fbside"><h3>' + L('Anything to add?', 'هل تود إضافة شيء؟', 'Autre chose à ajouter ?') + '</h3>' +
      '<div class="chips">' + C.FBC.map(function (c) { return '<button class="sk' + (S.fbc[c[0]] ? ' on' : '') + '" data-nav data-fx="fc-' + c[0] + '" data-act="fbc:' + c[0] + '">' + L(c[1], c[2], c[3]) + '</button>'; }).join('') + '</div>' +
      '<div class="fbn">' + L('Your answers are anonymous unless you ask us to call you. They do not change your care.', 'إجاباتك مجهولة الهوية ما لم تطلب الاتصال بك، ولا تؤثر على رعايتك.', 'Vos réponses sont anonymes, sauf si vous demandez à être rappelé. Elles ne changent rien à vos soins.') + '</div>' +
      '<div style="margin-top:auto;display:flex;flex-direction:column;gap:.5em"><span class="fbn"><b class="ltr">' + n + ' / ' + C.FBQ.length + '</b> ' + L('answered', 'تمت الإجابة', 'répondues') + '</span>' +
      '<div class="bar"><i style="width:' + Math.round(n / C.FBQ.length * 100) + '%"></i></div>' +
      btn('fbsend', S.fbSending ? L('Sending…', 'جارٍ الإرسال…', 'Envoi…') : L('Send feedback', 'أرسل الملاحظات', 'Envoyer mon avis'), n ? '' : 'ghost', 'fb-send') + '</div></div></div>';
  }
  SC.requests = function () {
    var hasInfo = !!CFG.info, sec = S.ssec === 'fb' || !hasInfo ? 'fb' : 'info';
    var T = (hasInfo ? [['info', L('Hospital information', 'معلومات المستشفى', 'Informations sur l’hôpital')]] : []).concat([['fb', L('Feedback', 'رأيك', 'Votre avis')]]);
    var sub = { info: L('Visiting hours, places in the hospital and your rights', 'أوقات الزيارة ومرافق المستشفى وحقوقك', 'Heures de visite, lieux de l’hôpital et vos droits'), fb: L('Tell us how your stay is going', 'أخبرنا كيف تسير إقامتك', 'Dites-nous comment se passe votre séjour') }[sec];
    var h = chead(L('Services', 'الخدمات', 'Services'), sub, '');
    h += '<div class="hsub">' + T.map(function (t) { return '<button class="hs' + (sec === t[0] ? ' sel' : '') + '" data-nav data-fx="ss-' + t[0] + '" data-act="ssec:' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    h += '<div class="svb">' + (sec === 'fb' ? bodyFb() : bodyInfo()) + '</div>';
    return shell(h, { info: L('Need something? Press the red button on your handset to call your nurse', 'تحتاج شيئاً؟ اضغط الزر الأحمر لاستدعاء ممرضك', 'Besoin de quelque chose ? Appuyez sur le bouton rouge pour appeler votre infirmière'),
      fb: L('Pick a face for each question, then send', 'اختر وجهاً لكل سؤال ثم أرسل', 'Choisissez un visage pour chaque question, puis envoyez') }[sec]);
  };

  /* ---------- my health ---------- */
  var TEAM_COL = ['#4aa3d6', '#92c34d', '#7a72cc', '#d3a054', '#3f9fb0', '#c4678f'];
  var ROLE_TXT = { doctor: ['Attending physician', 'الطبيب المعالج', 'Médecin référent'], nurse: ['Your nurse today', 'ممرضك اليوم', 'Votre infirmière aujourd’hui'],
    aide: ['Nursing assistant', 'مساعد تمريض', 'Aide-soignant(e)'], charge: ['Charge nurse, ward ', 'ممرض المناوبة، جناح ', 'Infirmier responsable, service '],
    rt: ['Respiratory therapist', 'أخصائي علاج تنفسي', 'Kinésithérapeute respiratoire'], anaes: ['Nurse anaesthetist', 'ممرض تخدير', 'Infirmier(ère) anesthésiste'],
    obgyn: ['Obstetrician', 'طبيب نساء وولادة', 'Obstétricien(ne)'], paeds: ['Paediatrician', 'طبيب أطفال', 'Pédiatre'], midwife: ['Midwife', 'قابلة', 'Sage-femme'],
    surgeon: ['Surgeon', 'جرّاح', 'Chirurgien(ne)'], sw: ['Social worker', 'أخصائي اجتماعي', 'Assistant(e) social(e)'], dcp: ['Discharge planner', 'منسّق الخروج', 'Coordinateur(trice) de sortie'],
    physio: ['Physiotherapist', 'أخصائية العلاج الطبيعي', 'Kinésithérapeute'], diet: ['Dietitian', 'أخصائي تغذية', 'Diététicien(ne)'], chaplain: ['Chaplain', 'مرشد ديني', 'Aumônier'] };
  function team() {
    var m = M(); if (!m) return [];
    return m.team.slice(0, 4).map(function (t, i) {
      var rt = ROLE_TXT[t.role] || [t.roleText || 'Care team', t.roleText || 'فريق الرعاية', t.roleText || 'Équipe de soins'];
      var unit = t.role === 'charge' ? m.unit : '';
      var noteKey = t.role === 'doctor' ? 'doctor' : t.role === 'nurse' ? 'nurse' : t.role === 'charge' ? 'charge' : 'other';
      var se = shiftEnd(), note = CFG.roleNotes[noteKey].map(function (x) {
        x = String(x);
        if ((x.indexOf('{round}') >= 0 && !CFG.morningRound) || (x.indexOf('{shiftEnd}') >= 0 && !se)) return '';
        return x.replace('{round}', CFG.morningRound).replace('{shiftEnd}', se);
      });
      return [t.initials, t.name, t.name, rt[0] + unit, rt[1] + unit, rt[2] + unit, note[0], note[1], note[2], TEAM_COL[i % TEAM_COL.length]];
    });
  }
  SC.health = function () {
    var h = chead(L('My Health', 'صحتي', 'Ma santé'), L(dateQ(true) + ' &middot; your care team and your day', dateQ(true) + ' &middot; فريق رعايتك ويومك', dateQ(true) + ' &middot; votre équipe de soins et votre journée'), '');
    return shell(h + bodyNow(), L('Times are a guide. Your team may need to change them', 'الأوقات إرشادية وقد يغيرها فريقك', 'Les horaires sont indicatifs et peuvent changer'));
  };
  function bodyNow() {
    var m = M(), TEAM = team(), up = CFG.upcoming;
    var rows = [[L('Room', 'الغرفة', 'Chambre'), '<span class="ltr">' + e(m.room) + '</span> &middot; ' + L('bed ' + e(m.bed), 'سرير ' + arDigits(e(m.bed)), 'lit ' + e(m.bed))], [L('Ward', 'الجناح', 'Service'), e(m.unit)]];
    if (m.admittedAt) rows.push([L('Admitted', 'تاريخ الدخول', 'Admis le'), dateOf(m.admittedAt, true)]);
    if (m.doctor) rows.push([L('Attending doctor', 'الطبيب المعالج', 'Médecin référent'), e(m.doctor.name)]);
    return '<div class="hlt"><div class="card hst"><h3>' + L('Your stay', 'إقامتك', 'Votre séjour') + '</h3>' + rows.map(function (r) { return '<div class="row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>'; }).join('') + '</div>' +
      (up ? '<button class="card hap" data-nav data-fx="v-appt" data-act="ov:appt"><h3>' + L('Upcoming', 'القادم', 'À venir') + '</h3><div class="t">' + L(up.title[0], up.title[1], up.title[2]) + '</div>' +
      '<div class="d">' + L(up.when[0], up.when[1], up.when[2]) + '</div><div class="d" style="margin-top:auto;color:var(--blue);font-weight:700">' + L('Also in your Lbaih app', 'متوفر أيضاً في تطبيق لبيه', 'Aussi dans votre application Lbaih') + '</div></button>'
      : (function () { var nx = nextUp(); return '<button class="card hap" data-nav data-fx="v-appt" data-act="' + (nx.ix !== undefined ? 'ov:day:' + nx.ix : 'noop') + '"><h3>' + L('Coming up', 'القادم', 'À venir') + '</h3><div class="t">' + L(nx.en, nx.ar) + '</div>' +
        '<div class="d"><span class="ltr">' + nx.t + '</span> &middot; ' + nx.inn + '</div>' + (nx.d ? '<div class="d" style="margin-top:auto">' + L(nx.d[0], nx.d[1], nx.d[2]) + '</div>' : '') + '</button>'; })()) +
      '<div class="card htm"><h3>' + L('Your care team', 'فريق رعايتك', 'Votre équipe de soins') + '</h3>' + (TEAM.length ? TEAM.map(function (t, i) {
        return '<button class="hmem" data-nav data-fx="tm-' + i + '" data-act="ov:team:' + i + '"><span class="hav" style="background:' + t[9] + '">' + e(t[0]) + '</span>' +
          '<span class="hmt"><span class="hmn">' + e(L(t[1], t[2])) + '</span><span class="hmr">' + L(t[3], t[4], t[5]) + '</span><span class="hmw">' + L(t[6], t[7], t[8]) + '</span></span></button>'; }).join('')
        : '<div class="d">' + L('Your care team will appear here once it is assigned.', 'سيظهر فريق رعايتك هنا عند تحديده.', 'Votre équipe s’affichera ici une fois attribuée.') + '</div>') + '</div>' +
      '<div class="card hdaycol hdy"><h3>' + L('My day', 'يومي', 'Ma journée') + '</h3>' + bodyDay() + '</div></div>';
  }
  function bodyDay() {
    var DAY = day();
    return '<div class="tl" data-scroll>' + DAY.map(function (x, i) {
      return '<button class="tlrow ' + (x.now ? 'now' : x.st) + '" data-nav data-fx="d-' + i + '" data-act="ov:day:' + i + '" style="width:100%;border:0;background:none;font:inherit;color:inherit;text-align:start">' +
        '<span class="tlt ltr">' + U.hm(x.ms) + '</span><span class="tld" style="background:' + x.c + '"></span>' +
        '<span class="tlb"><span class="tt2">' + L(x.en, x.ar, x.fr) + '</span><span class="td2">' + L(x.d[0], x.d[1], x.d[2]) + '</span></span></button>';
    }).join('') + '</div>';
  }

  /* ---------- television ---------- */
  function hm(t) { t = ((t % 1440) + 1440) % 1440; return ('0' + Math.floor(t / 60)).slice(-2) + ':' + ('0' + (t % 60)).slice(-2); }
  function tvList() { var l = C.CH.slice(); if (S.pack === 'kids') l.sort(function (a, b) { return (b.kids ? 1 : 0) - (a.kids ? 1 : 0); }); return l; }
  SC.livetv = function () {
    if (S.tsec === 'movies' && movies().length) return moviesView();
    var nowM = U.minOfDay(), ci = chIdx(S.ch), c = C.CH[ci], pg = nowProg(c);
    var pct = pg ? Math.max(2, Math.min(100, Math.round((nowM - pg.s) / Math.max(1, pg.e - pg.s) * 100))) : 0;
    var nx = S.prog && S.prog.ch === c.n && S.prog.next && S.prog.next.title ? { en: S.prog.next.title, ar: S.prog.next.title } : (pg && C.PRG[c.n] ? progAt(c.n, pg.e, ci * 60) : null);
    // the live picture (internet stream or the TV's tuner) shows through the hole in the page
    var live = c.stream ? S.strmFail !== c.n : !!(W.LG && W.LG.hasTuner());
    // HD (picture quality) and CC (subtitles) are buttons of their own on the picture. Focus: Up from the picture
    // goes to HD; Left/Right moves between HD and CC; Down goes back to the picture (Nav: data-nav-<direction>).
    var hd = S.set.hd !== false;
    var vid = '<button class="tvv' + (live ? ' live' : '') + '" data-nav data-fx="tv-pic" data-act="tvfull" data-default data-nav-up="tv-hd">' +
      '<span class="pic" style="' + (live ? 'background:transparent' : grad(c.c[0], c.c[1])) + '">' + (live ? '' : '<i></i>') + '</span>' +
      '<span class="tvb"><span class="n">' + c.n + '</span><b>' + e(c.name) + '</b></span>' +
      '<span class="tvt">' +
        '<span class="tvk' + (hd ? ' on' : '') + '" data-nav data-fx="tv-hd" data-act="tgl:hd" data-nav-row="tvt" data-nav-down="tv-pic" data-nav-up="none" title="' + L('Picture quality', 'جودة الصورة') + '">' + (hd ? 'HD' : 'SD') + '</span>' +
        '<span class="tvk' + (S.set.subs ? ' on' : '') + '" data-nav data-fx="tv-cc" data-act="tgl:subs" data-nav-row="tvt" data-nav-down="tv-pic" data-nav-up="none" title="' + L('Subtitles', 'الترجمة النصية') + '">CC</span>' +
        '<span class="ltr">' + nowQ() + '</span></span>' +
      '<span class="tvi"><span class="lv">' + L('LIVE', 'مباشر') + '</span><h3>' + e(pg ? L(pg.en, pg.ar) : c.name) + '</h3>' +
      '<div class="tvs2">' + (pg ? '<span class="ltr">' + hm(pg.s) + ' – ' + hm(pg.e) + '</span> &middot; ' : '') + e(c.name) + (nx ? ' &middot; ' + L('Next: ', 'التالي: ') + e(L(nx.en, nx.ar)) : '') + '</div>' +
      (pg ? '<div class="prg"><i style="width:' + pct + '%"></i></div>' : '') + '</span><span class="okh">' + L('OK for full screen', 'OK لملء الشاشة') + '</span></button>';
    if (S.tvfull) return '<section class="scr on tvs"><div class="tvfs">' + vid.replace('<span class="okh">' + L('OK for full screen', 'OK لملء الشاشة') + '</span>', '<span class="okh">' + L('Up and Down change channel · OK or Back for the guide', 'الأعلى والأسفل لتغيير القناة · OK أو رجوع للدليل') + '</span>') + '</div></section>';
    var Wn = Math.floor(nowM / 30) * 30, list = tvList();
    var head = (movies().length ? '<button class="gmov" data-nav data-fx="tv-mov" data-act="tsec:movies">' + ic('playf') + '<span>' + L('Movies', 'أفلام', 'Films') + '</span><span class="cc2">' + movies().length + '</span></button>' : '') +
      '<div class="gh">' + [0, 1, 2, 3].map(function (k) { return '<span>' + hm(Wn + 30 * k) + '</span>'; }).join('') + '</div>';
    var rows = list.map(function (x) {
      var bl = '';
      if (C.PRG[x.n]) {
        // the channel's schedule from the content file, as in the design (the broadcast's own title wins for the channel on screen)
        var idx = chIdx(x.n), t = Wn, guard = 0;
        while (t < Wn + 120 && guard++ < 12) {
          var q = (x.n === S.ch && S.prog && S.prog.cur && S.prog.cur.title && t === Wn) ? nowProg(x) : progAt(x.n, t, idx * 60);
          var qe = Math.min(q.e, Wn + 120), qs = Math.max(q.s, Wn); if (qe <= qs) break;
          bl += '<button class="gb' + (q.s <= nowM && nowM < q.e ? ' now' : '') + '" style="flex:' + (qe - qs) + ' 1 0px" data-nav data-fx="gb-' + x.n + '-' + qs + '" data-act="ch:' + x.n + '"><b>' + e(L(q.en, q.ar)) + '</b><small>' + hm(q.s) + ' – ' + hm(q.e) + '</small></button>';
          t = q.e;
        }
        return '<div class="gr' + (x.n === S.ch ? ' tuned' : '') + '"><button class="gc" data-nav data-fx="gc-' + x.n + '" data-act="ch:' + x.n + '"><span class="cn2" style="' + grad(x.c[0], x.c[1]) + '">' + x.n + '</span><span class="nm2">' + e(x.name) + '</span></button><div class="gbs">' + bl + '</div></div>';
      }
      // no schedule for this channel: only the broadcast's own now/next, for the channel on screen
      var p = x.n === S.ch ? nowProg(x) : null, nxt = p && S.prog && S.prog.next && S.prog.next.title ? S.prog.next : null;
      if (p) {
        var en2 = Math.min(p.e, Wn + 120), s0 = Math.max(p.s, Wn);
        bl += '<button class="gb now" style="flex:' + Math.max(1, en2 - s0) + ' 1 0px" data-nav data-fx="gb-' + x.n + '-' + s0 + '" data-act="ch:' + x.n + '"><b>' + e(p.en) + '</b><small>' + hm(p.s) + ' – ' + hm(p.e) + '</small></button>';
        if (nxt && en2 < Wn + 120) bl += '<button class="gb" style="flex:' + (Wn + 120 - en2) + ' 1 0px" data-nav data-fx="gb-' + x.n + '-' + en2 + '" data-act="ch:' + x.n + '"><b>' + e(nxt.title) + '</b><small>' + hm(nxt.s) + '</small></button>';
      } else bl = '<button class="gb" style="flex:1 1 0px;opacity:.75" data-nav data-fx="gb-' + x.n + '-x" data-act="ch:' + x.n + '"><b>' + e(x.name) + '</b><small>' + (x.stream ? (S.strmBad && S.strmBad[x.n] ? L('Not available right now', 'غير متاحة الآن', 'Indisponible pour le moment') : L('Live channel', 'قناة مباشرة', 'Chaîne en direct')) : L('Programme details show when you watch this channel', 'تظهر تفاصيل البرنامج عند مشاهدة هذه القناة', 'Le programme s’affiche quand vous regardez cette chaîne')) + '</small></button>';
      return '<div class="gr' + (x.n === S.ch ? ' tuned' : '') + '"><button class="gc" data-nav data-fx="gc-' + x.n + '" data-act="ch:' + x.n + '"><span class="cn2" style="' + grad(x.c[0], x.c[1]) + '">' + x.n + '</span><span class="nm2">' + e(x.name) + '</span></button><div class="gbs">' + bl + '</div></div>';
    }).join('');
    return '<section class="scr on tvs"><div class="lb cl">' + presence(true) + '<div class="tvw">' + vid + '<div class="gd">' + head + '<div class="gdr" data-scroll>' + rows + '</div></div></div></div></section>';
  };

  // on-demand movies from MediaCare Movies/, played in the same player as education videos
  function moviesView() {
    var MV = movies(), groups = [];
    MV.forEach(function (x) { if (groups.indexOf(x.cat) < 0) groups.push(x.cat); });
    var h = chead(L('Television', 'التلفاز', 'Télévision'), L('Movies from the hospital library, any time', 'أفلام من مكتبة المستشفى في أي وقت', 'Des films de la médiathèque de l’hôpital, à tout moment'), '');
    h += '<div class="hsub"><button class="hs" data-nav data-fx="ts-live" data-act="tsec:live">' + L('Live TV', 'البث المباشر', 'Télé en direct') + '</button>' +
      '<button class="hs sel" data-nav data-fx="ts-mov" data-act="tsec:movies">' + L('Movies', 'أفلام', 'Films') + '<span class="rbadge" style="margin-inline-start:.5em">' + MV.length + '</span></button></div>';
    h += '<div class="grid vgrid" data-g3 data-scroll>' + MV.map(function (x) { return videoCard(x, { fx: 'mv-' + x.id, group: groups.length > 1 ? x.cat : null }); }).join('') + '</div>';
    return shell(h, L('Movies play in the player; Back returns to live TV', 'تُعرض الأفلام في المشغّل، والرجوع يعيدك إلى البث المباشر', 'Les films passent dans le lecteur ; Retour revient à la télé en direct'));
  }

  /* ---------- patient education ---------- */
  /* ---------- video cards and posters ----------
     A video's poster is its MediaCare thumbnail (the entry's image, or the Thumbs/ file named after the video).
     Without one, a title poster is drawn: the title in white on one of the design's tile gradients, with the
     Lbaih leaf, so a list of videos never shows empty grey boxes. */
  var POSTER_COLS = [['#1f74b7', '#124a77'], ['#3d8f86', '#235c56'], ['#2b8fc4', '#17587f'], ['#3f7fb0', '#244f73'], ['#5f8f3c', '#3c6127'], ['#8c4a58', '#5e2f39'], ['#7a4f78', '#513350'], ['#4b6378', '#2c3e4e']];
  function fileOf(it) { var u = typeof it.url === 'string' ? it.url : (it.url && it.url[0] && it.url[0][0]) || ''; try { u = decodeURIComponent(u); } catch (er) { /* keep */ } return u.split('?')[0].split('/').pop(); }
  function posterOf(it) { return it.img || (W.MediaCare && W.MediaCare.thumbFor ? W.MediaCare.thumbFor(fileOf(it)) : null) || null; }
  function posterCols(it) { return POSTER_COLS[parseInt(hashStr(it.en || it.id || ''), 36) % POSTER_COLS.length]; }
  var AUDIO_FILE = /\.(mp3|m4a|aac|ogg|oga|wav)$/i;
  // a video's length once known (read when it first plays), in whole minutes
  function lengthMin(it) { var d = (U.store.get('durations', {}) || {})[hashStr(fileOf(it) || it.id)]; return it.min || (d ? Math.max(1, Math.round(d / 60)) : null); }
  function videoCard(it, o) {
    var img = posterOf(it), col = posterCols(it), p2 = S.edu[it.id] || 0, st = eduSt(it.id), mins = lengthMin(it), audio = AUDIO_FILE.test(fileOf(it));
    var th = '<span class="lth vth" style="' + (img ? picBg(img, col[1]) : grad(col[0], col[1])) + '">' +
      (img ? '' : '<span class="tpo"><img class="tpl" src="img/leaf.png" alt=""><span class="tpt">' + e(L(it.en, it.ar, it.fr)) + '</span></span>') +
      '<span class="pl">' + ic('playf') + '</span>' +
      (mins ? '<span class="lm ltr">' + mins + ' ' + L('min', 'دقيقة') + '</span>' : '') +
      (o.rx ? '<span class="lrx">' + L('Prescribed', 'موصوف', 'Prescrit') + '</span>' : '') + '</span>';
    return '<button class="lv2 vcard" data-nav data-fx="' + o.fx + '" data-act="play:' + it.id + '">' + th +
      '<span class="lbd"><span class="lt">' + e(L(it.en, it.ar, it.fr)) + '</span>' +
      '<span class="vst"><span class="pill ' + st[0] + '">' + st[1] + '</span>' + (o.due ? '<span class="vdue">' + L(o.due[0], o.due[1], o.due[2]) + '</span>' : '') +
      (audio ? '<span class="vdue">' + L('Audio', 'صوت', 'Audio') + '</span>' : '') + (o.group ? '<span class="vdue">' + e(o.group) + '</span>' : '') + '</span>' +
      '<span class="bar"><i style="width:' + p2 + '%"></i></span></span></button>';
  }
  function eduSt(id) { var p2 = S.edu[id] || 0; return p2 >= 100 ? ['p-ok', L('Finished', 'مكتمل')] : (p2 > 0 ? ['p-am', L('Continue', 'تابع')] : ['p-bl', L('Not started', 'لم يبدأ')]); }
  function isRx(id) { return !!U.find(eduList(), function (x) { return x.id === id; }); }
  // a MediaCare thumbnail or poster as a card background, over the design's colour while it loads
  function picBg(url, fallback) { return url ? 'background:' + (fallback || '#0b1e38') + ' url(&quot;' + e(url) + '&quot;) center/cover no-repeat' : ''; }
  function catOf(k) { for (var i = 0; i < C.LCAT.length; i++) if (C.LCAT[i][0] === k) return C.LCAT[i]; return C.LCAT[0]; }
  SC.education = function () {
    var EDU = eduList(), sec = S.esec || 'rx', done = 0; EDU.forEach(function (x) { if (S.edu[x.id] >= 100) done++; });
    // only categories that have videos are listed
    var CATS = C.LCAT.filter(function (k) { return C.LIB.some(function (x) { return x.cat === k[0]; }); });
    if (!S.lcat || !CATS.some(function (k) { return k[0] === S.lcat; })) S.lcat = (S.pack === 'mum' && CATS.some(function (k) { return k[0] === 'mum'; })) ? 'mum' : (CATS[0] ? CATS[0][0] : 'heart');
    var m = M(), nn = nurse(), dr = m && m.doctor, by = [nn ? nn.short + ', RN' : '', dr ? dr.short : ''].filter(function (x) { return x; });
    var h = chead(L('Patient education', 'التثقيف الصحي', 'Éducation du patient'), sec === 'rx' ? L('Chosen for you by your care team', 'اختارها لك فريق الرعاية', 'Choisies pour vous par votre équipe soignante')
      : L('Watch anything, in English, French or Arabic', 'شاهد ما تشاء بالعربية أو الإنجليزية أو الفرنسية', 'Regardez ce que vous voulez, en français, anglais ou arabe'), '');
    h += '<div class="hsub"><button class="hs' + (sec === 'rx' ? ' sel' : '') + '" data-nav data-fx="es-rx" data-act="esec:rx">' + L('Prescribed for you', 'موصوفة لك', 'Prescrites pour vous') +
      (EDU.length - done ? '<span class="rbadge" style="margin-inline-start:.5em">' + (EDU.length - done) + '</span>' : '') + '</button>' +
      '<button class="hs' + (sec === 'lib' ? ' sel' : '') + '" data-nav data-fx="es-lib" data-act="esec:lib">' + L('Library', 'المكتبة', 'Bibliothèque') + '</button></div>';
    if (sec === 'rx') {
      h += '<div class="rxbar"><span class="ric2">' + ic('grad') + '</span><span class="rxt"><b>' + L('Your care team prescribed these before you go home', 'وصفها فريق الرعاية قبل خروجك', 'Votre équipe soignante vous les a prescrites avant votre sortie') + '</b>' +
        '<span>' + (by.length ? L('Prescribed by ' + e(by.join(' and ')) + ' &middot; your nurse sees what you finish', 'وصفها ' + e(by.join(' و ')) + ' &middot; يرى ممرضك ما تكمله', 'Prescrites par ' + e(by.join(' et ')) + ' &middot; votre infirmière voit ce que vous terminez')
          : L('Prescribed by your care team &middot; your nurse sees what you finish', 'وصفها فريق رعايتك &middot; يرى ممرضك ما تكمله', 'Prescrites par votre équipe &middot; votre infirmière voit ce que vous terminez')) + '</span></span>' +
        '<span class="rp"><span><span class="ltr">' + done + ' / ' + EDU.length + '</span> ' + L('finished', 'مكتملة', 'terminées') + '</span><span class="bar"><i style="width:' + Math.round(done / Math.max(1, EDU.length) * 100) + '%"></i></span></span></div>';
      h += '<div class="grid vgrid" style="grid-template-columns:repeat(3,1fr)" data-g3 data-scroll>' + EDU.map(function (x) {
        var it = eduItem(x.id); if (!it) return '';
        return videoCard(it, { fx: 'e-' + x.id, due: x.due });
      }).join('') + '</div>' + (EDU.length ? '' : '<div style="padding:2.2em .2em;font-size:1.05em;line-height:1.5;color:var(--ink2b);font-weight:600;max-width:40em">' + L('Nothing has been prescribed for you yet. You can watch any video in the Library.', 'لم يُوصف لك شيء بعد. يمكنك مشاهدة أي فيديو في المكتبة.', 'Rien ne vous a encore été prescrit. Vous pouvez regarder toutes les vidéos de la Bibliothèque.') + '</div>');
      return shell(h, L('Prescribed videos come from your care plan, and what you finish goes back to your record', 'الفيديوهات الموصوفة من خطة رعايتك وما تكمله يُضاف إلى سجلك', 'Les vidéos prescrites viennent de votre plan de soins, et ce que vous terminez est ajouté à votre dossier'));
    }
    if (!CATS.length) {   // the hospital's media library has no videos yet: say so, never show sample ones
      var mcDown = W.MediaCare && W.MediaCare.state === 'error';
      h += '<div style="padding:2.2em .2em;font-size:1.05em;line-height:1.5;color:var(--ink2b);font-weight:600;max-width:40em">' + (mcDown
        ? L('The video library cannot be reached right now. It will come back on its own; your care team can help in the meantime.', 'لا يمكن الوصول إلى مكتبة الفيديو الآن. ستعود تلقائياً، ويمكن لفريق رعايتك المساعدة في الأثناء.', 'La vidéothèque est momentanément inaccessible. Elle reviendra d’elle-même ; votre équipe soignante peut vous aider en attendant.')
        : L('Videos appear here when they are added to the hospital’s media library.', 'تظهر الفيديوهات هنا عند إضافتها إلى مكتبة الوسائط في المستشفى.', 'Les vidéos apparaîtront ici dès qu’elles seront ajoutées à la médiathèque de l’hôpital.')) + '</div>';
      return shell(h, L('The library is free to watch, any time', 'المكتبة متاحة مجاناً في أي وقت', 'La bibliothèque est en libre accès, à tout moment'));
    }
    var c = catOf(S.lcat), items = C.LIB.filter(function (x) { return x.cat === S.lcat; });
    h += '<div class="libw"><div class="cats" data-scroll>' + CATS.map(function (k) {
      var n = C.LIB.filter(function (x) { return x.cat === k[0]; }).length;
      return '<button class="cat' + (k[0] === S.lcat ? ' sel' : '') + '" data-nav data-fx="lc-' + k[0] + '" data-act="lcat:' + k[0] + '"><span class="ce">' + (k[7] ? '<img class="emj" src="' + e(k[7]) + '" alt="" style="border-radius:.25em;object-fit:cover">' : em(k[1])) + '</span><span>' + L(k[2], k[3], k[4]) + '</span><span class="cc2">' + n + '</span></button>';
    }).join('') + '</div><div class="libg vgrid" data-scroll>' + items.map(function (x) {
      return videoCard(x, { fx: 'lb-' + x.id, rx: isRx(x.id) });
    }).join('') + '</div></div>';
    return shell(h, L('The library is free to watch, any time; your nurse can add anything here to your prescribed list', 'المكتبة متاحة مجاناً في أي وقت، ويمكن لممرضك إضافة أي منها إلى قائمتك', 'La bibliothèque est en libre accès, à tout moment ; votre infirmière peut ajouter n’importe quelle vidéo à votre liste'));
  };

  /* ---------- relax ---------- */
  function brSeq() { for (var i = 0; i < C.BRP.length; i++) if (C.BRP[i][0] === S.br.pat) return C.BRP[i][4]; return C.BRP[0][4]; }
  function brLabel(k) { return k === 'in' ? L('Breathe in', 'شهيق', 'Inspirez') : k === 'out' ? L('Breathe out', 'زفير', 'Expirez') : L('Hold', 'احبس النفس', 'Retenez'); }
  function sndById(k) { return U.find(sounds().concat(listen()), function (x) { return x[0] === k; }) || null; }
  function sndName(k) { var x = sndById(k); return x ? L(x[2], x[3], x[4]) : ''; }
  SC.relax = function () {
    if (S.scene) {
      var SCS = scenes(), sc = null; for (var q = 0; q < SCS.length; q++) if (SCS[q][0] === S.scene) sc = SCS[q];
      if (!sc) sc = SCS[0];
      return '<section class="scr on scene" style="background:linear-gradient(165deg,' + sc[4][0] + ' 0%,' + sc[4][1] + ' 50%,' + sc[4][2] + ' 100%)">' +
        (sc[5] ? '<video src="' + e(sc[5]) + '" autoplay loop playsinline style="position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;z-index:0"></video>' : '') +
        '<span class="scg"><i></i><i></i></span>' + (S.scene === 'stars' ? '<span class="stz"></span>' : '') + '<div class="sclk">' + clk() + '</div>' +
        '<div class="scin"><div class="eb">' + L('Calm scenes', 'مشاهد هادئة', 'Paysages calmes') + '</div><h2>' + L(sc[1], sc[2], sc[3]) + '</h2>' +
        '<div class="scs">' + (S.snd ? '&#9835; ' + sndName(S.snd) : L('Add a calming sound from Relax', 'أضف صوتاً هادئاً من قسم الاسترخاء', 'Ajoutez un son apaisant depuis Détente')) + '</div></div>' +
        '<div class="sch">' + L('Press Back or OK to return', 'اضغط رجوع أو OK للعودة', 'Appuyez sur Retour ou OK pour revenir') + '</div>' +
        '<button data-nav data-fx="scene-x" data-act="scene:off" style="position:absolute;inset:0;left:0;top:0;right:0;bottom:0;opacity:0;border:0;background:none;z-index:3"></button></section>';
    }
    var ph = brSeq()[S.br.i] || brSeq()[0];
    var RC = [['breathe', '&#127811;', L('Breathe with me', 'تنفّس معي', 'Respirez avec moi'), C.BRP.length], ['sounds', '&#127911;', L('Calming sounds', 'أصوات هادئة', 'Sons apaisants'), sounds().length], ['scenes', '&#127749;', L('Calm scenes', 'مشاهد هادئة', 'Paysages calmes'), scenes().length],
      ['listen', '&#127911;', L('Listen', 'استمع', 'Écouter'), listen().length]].filter(function (k) { return k[3] > 0; });
    if (!RC.some(function (k) { return k[0] === S.rcat; })) S.rcat = 'breathe';
    var sub = { breathe: L('Follow the circle. Two minutes is enough to feel calmer', 'اتبع الدائرة. دقيقتان كافيتان لتشعر بالهدوء', 'Suivez le cercle. Deux minutes suffisent pour vous apaiser'), sounds: L('Through the pillow speaker', 'عبر سماعة الوسادة', 'Par le haut-parleur de l’oreiller'), scenes: L('A calming video that fills the screen', 'فيديو هادئ يملأ الشاشة', 'Une vidéo apaisante en plein écran'), listen: L('Audio books and more from the hospital library', 'كتب صوتية والمزيد من مكتبة المستشفى', 'Livres audio et plus, de la médiathèque de l’hôpital') };
    var h = chead(L('Relax', 'الاسترخاء', 'Détente'), sub[S.rcat], '');
    h += '<div class="libw"><div class="cats" data-scroll>' + RC.map(function (k) { return '<button class="cat' + (k[0] === S.rcat ? ' sel' : '') + '" data-nav data-fx="rc-' + k[0] + '" data-act="rcat:' + k[0] + '"><span class="ce">' + (k[7] ? '<img class="emj" src="' + e(k[7]) + '" alt="" style="border-radius:.25em;object-fit:cover">' : em(k[1])) + '</span><span>' + k[2] + '</span><span class="cc2">' + k[3] + '</span></button>'; }).join('') + '</div>';
    if (S.rcat === 'breathe') {
      h += '<div class="rlx1"><div class="cd"><div class="segb">' + C.BRP.map(function (b) {
        return '<button class="sk' + (S.br.pat === b[0] ? ' on' : '') + '" data-nav data-fx="bp-' + b[0] + '" data-act="brp:' + b[0] + '">' + L(b[1], b[2], b[3]) + ' <span class="ltr" style="opacity:.7;font-weight:600">' + b[4].map(function (x) { return x[1]; }).join('·') + '</span></button>';
      }).join('') + '</div><div class="brw"><div class="brc" style="-webkit-transform:scale(' + S.br.sc + ');transform:scale(' + S.br.sc + ');transition-duration:0s">' +
        '<span class="brp" style="-webkit-transform:scale(' + (1 / S.br.sc).toFixed(3) + ');transform:scale(' + (1 / S.br.sc).toFixed(3) + ')">' + (S.br.on ? brLabel(ph[0]) : L('Ready', 'جاهز', 'Prêt')) + '</span><span class="brn ltr">' + (S.br.on ? S.br.t : '') + '</span></div></div>' +
        '<div class="brf">' + btn('brgo', S.br.on ? L('Stop', 'إيقاف') : L('Start', 'ابدأ', 'Commencer'), '', 'br-go') + '<span class="note2">' + (S.br.on ? L('Breaths: ', 'الأنفاس: ', 'Respirations : ') + '<b class="brcount ltr">' + S.br.n + '</b>'
          : L('Follow the circle. Two minutes is enough to feel calmer.', 'اتبع الدائرة. دقيقتان كافيتان لتشعر بالهدوء.', 'Suivez le cercle. Deux minutes suffisent pour vous apaiser.')) + '</span></div></div></div>';
    } else if (S.rcat === 'sounds') {
      h += '<div class="libg">' + sounds().map(function (x, i) {
        var on = S.snd === x[0];
        return '<button class="lv2" data-nav data-fx="sn-' + x[0] + '" data-act="snd:' + x[0] + '"><span class="lth" style="' + grad(['#3e6d8f', '#7a5aa6', '#2f8f83', '#4b8f4a', '#b0793a', '#6b7b8a'][i % 6], ['#1d3550', '#3b2a63', '#16443f', '#244d27', '#5e3a14', '#364350'][i % 6]) + '"><span class="rem ie">' + em(x[1]) + '</span>' +
          (on ? '<span class="lrx">' + L('Playing', 'يعمل', 'En lecture') + '</span>' : '') + '</span><span class="lbd"><span class="lt">' + L(x[2], x[3], x[4]) + '</span>' +
          '<span class="lmeta">' + (on ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : '<span>' + L('Tap to play', 'اضغط للتشغيل', 'Appuyez pour écouter') + '</span>') + '</span></span></button>';
      }).join('') + '</div>';
    } else if (S.rcat === 'listen') {
      h += '<div class="libg">' + listen().map(function (x) {
        var on = S.snd === x[0], col = POSTER_COLS[parseInt(hashStr(x[7] || ''), 36) % POSTER_COLS.length];
        return '<button class="lv2" data-nav data-fx="ls-' + x[0] + '" data-act="snd:' + x[0] + '"><span class="lth" style="' + (x[8] ? picBg(x[8], col[1]) : grad(col[0], col[1])) + '">' + (x[8] ? '' : '<span class="rem ie">' + em(x[1]) + '</span>') +
          (on ? '<span class="lrx">' + L('Playing', 'يعمل', 'En lecture') + '</span>' : '') + '</span><span class="lbd"><span class="lt">' + e(L(x[2], x[3], x[4])) + '</span>' +
          '<span class="lmeta">' + (on ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : '<span>' + e(x[7] || '') + '</span>') + '</span></span></button>';
      }).join('') + '</div>';
    } else {
      h += '<div class="libg">' + scenes().map(function (x) {
        return '<button class="lv2" data-nav data-fx="sc-' + x[0] + '" data-act="scene:' + x[0] + '"><span class="lth" style="' + (x[6] ? picBg(x[6], x[4][1]) : 'background:linear-gradient(160deg,' + x[4][0] + ',' + x[4][1] + ' 60%,' + x[4][2] + ')') + '"><span class="pl">' + ic('playf') + '</span></span>' +
          '<span class="lbd"><span class="lt">' + L(x[1], x[2], x[3]) + '</span><span class="lmeta"><span>' + L('Fills the screen', 'يملأ الشاشة', 'Plein écran') + '</span></span></span></button>';
      }).join('') + '</div>';
    }
    return shell(h + '</div>', L('Sounds play through the pillow speaker, so the room stays quiet for others', 'تُشغَّل الأصوات عبر سماعة الوسادة ليبقى الهدوء لغيرك', 'Les sons passent par le haut-parleur de l’oreiller, la chambre reste calme pour les autres'));
  };

  /* ---------- prayer & Quran ---------- */
  var PNAME = [['Fajr', 'الفجر'], ['Dhuhr', 'الظهر'], ['Asr', 'العصر'], ['Maghrib', 'المغرب'], ['Isha', 'العشاء']];
  function prayNext() {
    var t = W.Prayer.today(), now = U.now(), ix = -1, i;
    for (i = 0; i < t.list.length; i++) if (t.list[i].ms > now) { ix = i; break; }
    var tom = ix < 0; if (tom) ix = 0;
    var tgt = tom ? t.tomorrowFajr.ms : t.list[ix].ms, prev = tom ? t.list[4].ms : (ix === 0 ? t.list[4].ms - 86400000 : t.list[ix - 1].ms);
    return { i: ix, list: t.list, now: now, left: Math.max(0, Math.round((tgt - now) / 60000)), hm: tom ? t.tomorrowFajr.hm : t.list[ix].hm, pct: Math.max(0, Math.min(100, Math.round((now - prev) / (tgt - prev) * 100))), tom: tom };
  }
  function leftTxt(mm) { var h = Math.floor(mm / 60), r = mm % 60; return mm < 60 ? L('in ' + mm + ' min', 'بعد ' + mm + ' دقيقة', 'dans ' + mm + ' min') : L('in ' + h + ' h ' + r + ' min', 'بعد ' + h + ' س ' + r + ' د', 'dans ' + h + ' h ' + r + ' min'); }
  function surById(n) { for (var i = 0; i < C.SUR.length; i++) if (C.SUR[i][0] === n) return C.SUR[i]; return C.SUR[0]; }
  function qtrNow() { if (!CFG.quran || !CFG.quran.translations) return 'ar'; return S.qtr || (S.lang === 'ar' ? 'ar' : S.lang); }
  function qtrSeg(pre) {
    var cur = qtrNow();
    return '<div class="segb">' + [['ar', L('Arabic only', 'العربية فقط')], ['en', 'English'], ['fr', 'Français']].map(function (o) {
      return '<button class="sk' + (cur === o[0] ? ' on' : '') + '" data-nav data-fx="' + pre + o[0] + '" data-act="qtr:' + o[0] + '">' + o[1] + '</button>'; }).join('') + '</div>';
  }
  SC.faith = function () { return S.qview ? faithRead() : faithHub(); };
  function faithHub() {
    var pn = prayNext(), nx = PNAME[pn.i], playing = !!(S.play && S.play.kind === 'sur'), ps = playing ? surById(S.play.id) : null, q = W.Prayer.qibla();
    var qt = (CFG.hospital.qiblaRoomText || {})[(M() || {}).locationId];
    var h = chead(L('Prayer & Quran', 'الصلاة والقرآن', 'Prière et Coran'), L('Doha', 'الدوحة', 'Doha'), '') +
      '<div class="fth"><div class="fbody"><div class="fpl">' +
      '<div class="fnext"><div class="fnl"><div class="fk">' + L('Next prayer', 'الصلاة التالية', 'Prochaine prière') + '</div><div class="fnm"><span class="far" lang="ar">' + nx[1] + '</span>' + (S.lang === 'ar' ? '' : '<span class="fen">' + nx[0] + '</span>') + '</div></div>' +
      '<div class="fnr"><div class="ftm ltr">' + pn.hm + '</div><div class="fin">' + leftTxt(pn.left) + '</div><div class="fpbar"><i style="width:' + pn.pct + '%"></i></div></div></div>' +
      '<div class="fday">' + pn.list.map(function (p, i) {
        var st = (!pn.tom && i === pn.i) ? ' nx' : (p.ms < pn.now ? ' ps' : '');
        return '<button class="fp' + st + '" data-nav data-fx="pr-' + i + '" data-act="notify:' + i + '"' + (st === ' nx' ? ' data-default' : '') + '><span class="fpa" lang="ar">' + PNAME[i][1] + '</span>' + (S.lang === 'ar' ? '' : '<span class="fpe">' + PNAME[i][0] + '</span>') +
          '<span class="fpt ltr">' + p.hm + '</span><span class="fpb' + (S.notify[i] ? ' on' : '') + '">' + ic('bell', 'width:1.5em;height:1.5em;stroke:currentColor;stroke-width:1.8;fill:none') +
          '<em>' + (S.notify[i] ? L('Reminder on', 'التذكير مفعّل', 'Rappel activé') : L('Reminder off', 'التذكير متوقف', 'Rappel désactivé')) + '</em></span></button>';
      }).join('') + '</div>' +
      '<div class="fqb"><div class="comp fcomp"><span class="nd">N</span><span class="ndl">S</span><span class="ndw">W</span><span class="nde">E</span><span class="nee" style="-webkit-transform:rotate(' + q + 'deg);transform:rotate(' + q + 'deg)"></span><span class="hub"></span></div>' +
      '<div class="fqt"><div class="fk">' + L('Qibla from your bed', 'القبلة من سريرك', 'La qibla depuis votre lit') + '</div><div class="fqd"><span class="ltr">' + q + '°</span> ' +
      (qt ? L(qt.en, qt.ar, qt.fr) : L('from north.', 'من الشمال.', 'depuis le nord.')) + '</div>' +
      '<div class="fqs">' + L('Fixed for this room from the building plan. Switch a reminder on and this screen shows it quietly, five minutes before.', 'ثابتة لهذه الغرفة من مخطط المبنى. فعّل التذكير لتُظهره الشاشة بهدوء قبل خمس دقائق.', 'Fixe pour cette chambre, d’après le plan. Activez un rappel : l’écran l’affiche discrètement cinq minutes avant.') + '</div></div></div></div>' +
      '<div class="fqr"><div class="fkh"><h3>' + L('The Quran', 'القرآن الكريم', 'Le Coran') + '</h3><span>' + L('Listen and read along', 'استمع واقرأ معاً', 'Écoutez et lisez') + '</span></div><div class="fsrl">' + C.SUR.map(function (r) {
        var on = playing && S.play.id === r[0];
        return '<button class="fsr' + (on ? ' on' : '') + '" data-nav data-fx="su-' + r[0] + '" data-act="sur:' + r[0] + '"><span class="fsn ltr">' + r[0] + '</span><span class="fsa" lang="ar">' + r[2] + '</span>' +
          '<span class="fst"><b>' + (S.lang === 'ar' ? L(C.QV[r[0]].m[0], C.QV[r[0]].m[1]) : r[1]) + '</b>' + (S.lang === 'ar' ? '' : '<small>' + L(C.QV[r[0]].m[0], C.QV[r[0]].m[1]) + '</small>') + '</span>' +
          (on ? '<span class="eq"><i></i><i></i><i></i><i></i></span>' : '<span class="fgo">&#9654;</span>') + '</button>';
      }).join('') + '</div>' +
      (playing ? '<div class="fnow"><span class="eq"><i></i><i></i><i></i><i></i></span><span class="fnb"><b>' + ps[2] + ' &middot; ' + ps[1] + '</b><span class="fpbar"><i style="width:' + S.play.pct + '%"></i></span></span>' +
        '<button class="fbt" data-nav data-fx="sur-read" data-act="qread">' + L('Read along', 'اقرأ مع التلاوة', 'Lire en suivant') + '</button><button class="fbt gh" data-nav data-fx="sur-stop" data-act="stop">' + L('Stop', 'إيقاف', 'Arrêter') + '</button></div>'
        : (CFG.quran && CFG.quran.translations ? '<div class="ftr"><span class="fsl">' + L('Translation', 'الترجمة', 'Traduction') + '</span>' + qtrSeg('fq-') + '</div>' : '')) + '</div></div></div>';
    return shell(h, L('Press OK on a prayer to switch its reminder, or on a surah to read and listen', 'اضغط OK على صلاة لتبديل تذكيرها أو على سورة للقراءة والاستماع', 'OK sur une prière pour son rappel, ou sur une sourate pour lire et écouter'));
  }
  function faithRead() {
    var id = S.qread || 1, sr = surById(id), q = C.QV[id], n = q.v.length, tl = qtrNow(), ix = 0;
    for (var k = 0; k < C.SUR.length; k++) if (C.SUR[k][0] === id) ix = k;
    var playing = !!(S.play && S.play.kind === 'sur' && S.play.id === id), pct = playing ? S.play.pct : (S.qdone === id ? 100 : 0);
    var cur = playing ? (q.part ? -1 : Math.min(n - 1, Math.floor(pct / 100 * n))) : (S.qverse !== undefined && S.qverse !== null ? S.qverse : -1);
    var hasAudio = !!C.QAUDIO[id];
    var st = playing ? L('Now reciting', 'تُتلى الآن', 'En récitation') : (pct >= 100 ? L('Recitation finished', 'انتهت التلاوة', 'Récitation terminée') : (hasAudio ? L('Ready when you are', 'جاهز متى شئت', 'Prêt quand vous voulez') : ''));
    var pv = C.SUR[(ix + C.SUR.length - 1) % C.SUR.length], nx = C.SUR[(ix + 1) % C.SUR.length];
    var sub = [S.lang !== 'ar' ? L(q.m[0], q.m[1]) : '', q.part ? L('Opening verses', 'الآيات الأولى', 'Premiers versets') : ''].filter(Boolean).join(' &middot; ');
    var h = chead('<span class="far" lang="ar">' + sr[2] + '</span>' + (S.lang === 'ar' ? '' : ' <small>' + sr[1] + '</small>'), sub, '') +
      '<div class="fth rd qsz' + S.qsz + '"><div class="fbody rdb"><div class="fqv" data-scroll>' + q.v.map(function (v, i) {
        return '<div class="qv fv' + (i === cur ? ' on' : '') + (i < cur ? ' past' : '') + '" data-nav data-fx="vv-' + i + '" data-act="verse:' + i + '"><span class="fvn ltr">' + (i + 1) + '</span><div class="fvx"><div class="fva" lang="ar">' + v[0] + '</div>' +
          (tl !== 'ar' ? '<div class="fvt" lang="' + tl + '">' + (tl === 'fr' ? v[2] : v[1]) + '</div>' : '') + '</div></div>';
      }).join('') + '</div><div class="fside">' + btn('qclose', L('All surahs', 'السور', 'Sourates'), 'ghost', 'f-back') +
      (hasAudio ? '<button class="fplay" data-nav data-fx="qr-play" data-act="sur:' + id + '">' + (playing ? '&#9632; ' + L('Stop', 'إيقاف', 'Arrêter') : '&#9654; ' + (pct >= 100 ? L('Play again', 'أعد التشغيل', 'Rejouer') : L('Play', 'تشغيل', 'Lecture'))) + '</button>' +
      '<div class="fpbar big"><i style="width:' + pct + '%"></i></div><div class="fst2">' + st + '</div>' : '') +
      (CFG.quran && CFG.quran.translations ? '<div class="fsl">' + L('Translation', 'الترجمة', 'Traduction') + '</div>' + qtrSeg('qt-') : '') +
      '<div class="fsl">' + L('Text size', 'حجم النص', 'Taille du texte') + '</div><div class="segb">' + [[0, 'Smaller', 'أصغر', 'Plus petit'], [1, 'Standard', 'عادي', 'Standard'], [2, 'Larger', 'أكبر', 'Plus grand']].map(function (t) {
        return '<button class="sk' + (S.qsz === t[0] ? ' on' : '') + '" data-nav data-fx="qz-' + t[0] + '" data-act="qsz:' + t[0] + '">' + L(t[1], t[2], t[3]) + '</button>'; }).join('') + '</div>' +
      '<div class="fpn"><button class="sk" data-nav data-fx="q-prev" data-act="sur:' + pv[0] + '">&#8249; ' + pv[1] + '</button><button class="sk" data-nav data-fx="q-next" data-act="sur:' + nx[0] + '">' + nx[1] + ' &#8250;</button></div>' +
      (CFG.production ? '' : '<div class="fprov">' + L('Translation shown is a demo rendering. The live build uses the hospital’s approved translation.', 'الترجمة المعروضة نموذج تجريبي. تستخدم النسخة الفعلية الترجمة المعتمدة من المستشفى.', 'La traduction affichée est une démonstration. La version réelle utilise la traduction validée par l’hôpital.') + '</div>') + '</div></div></div>';
    return shell(h, L('Back returns to the list of surahs', 'رجوع يعيدك إلى قائمة السور', 'Retour ramène à la liste des sourates'));
  }

  /* ---------- the answer: a call was answered (design: showAnswer) ---------- */
  function answerHtml(a) {
    var m = M(), who = a && a.by ? a.by.short : (nurse() ? nurse().short : ''), room = m ? m.room : '', secs = a && a.waitMs ? Math.max(1, Math.round(a.waitMs / 1000)) : null;
    var wait = secs === null ? '' : (secs < 120 ? secs + 's' : Math.round(secs / 60) + ' min');
    return logo('lgm anl') + '<div class="ans-ring"><i></i><i></i><i></i><span class="ans-core">' + ic('bell') + '</span></div>' +
      '<div class="ans-word">لبيه</div><div class="ans-say">' + L('Lbaih. Your nurse is coming.', 'لبيه. ممرضك في الطريق.') + '</div>' +
      '<div class="ans-sub">' + (who ? L(e(who) + ' has your call and is on the way to room ' + e(room) + '. You do not need to do anything else — stay where you are.',
        'تلقّى ' + e(who) + ' نداءك وهو في طريقه إلى الغرفة ' + arDigits(e(room)) + '. لا حاجة لفعل أي شيء آخر — ابقَ مكانك.', e(who) + tr(' has your call and is on the way to room ') + e(room) + tr('. You do not need to do anything else — stay where you are.'))
        : L('Your care team has your call and is on the way to room ' + e(room) + '. You do not need to do anything else — stay where you are.', 'تلقّى فريق رعايتك نداءك وهو في طريقه إلى الغرفة ' + arDigits(e(room)) + '. لا حاجة لفعل أي شيء آخر — ابقَ مكانك.',
          tr('Your care team has your call and is on the way to room ') + e(room) + tr('. You do not need to do anything else — stay where you are.'))) + '</div>' +
      '<div class="ans-meta">' + (wait ? '<span>' + L('Answered in', 'استُجيب خلال') + ' <b class="ltr">' + wait + '</b></span>' : '') +
      '<span>' + L('Room', 'الغرفة') + ' <b class="ltr">' + e(room) + '</b></span><span>' + L('Ward', 'الجناح') + ' <b>' + e(m ? m.unit : '') + '</b></span></div>' +
      '<button class="btn" data-nav data-close data-fx="ans-hide" style="background:rgba(255,255,255,.16);margin-top:.4em">' + L('Hide this', 'إخفاء') + '</button>' +
      '<div class="ans-prov">' + L('Rauland Responder → bed head unit → Lbaih alert layer &middot; acknowledgement returned to the call system', 'راولاند ← وحدة رأس السرير ← طبقة تنبيهات لبيه &middot; يُعاد الإقرار إلى نظام الاستدعاء') + '</div>';
  }

  /* ---------- popups (design: OV, ovHead, ovTeam, ovDay, ovAppt, ovPlayer) ---------- */
  function ovHead(icn, title, tone) {
    return '<div style="display:flex;gap:.9em;align-items:flex-start"><span class="ovic" style="background:var(--' + tone + '-w);border:1px solid var(--ln)">' + ic(icn, 'stroke:var(--' + tone + ')') + '</span><div><h3>' + title + '</h3></div></div>';
  }
  // a video's sources, in order: the device plays the first one it can (see js/design-content.js LIB)
  function vidSources(list) {
    return list.map(function (s) { return '<source src="' + e(s[0]) + '"' + (s[1] ? ' type="' + e(s[1]) + '"' : '') + '>'; }).join('');
  }
  var OV = {
    msg: function (text) { return { c: '', h: ovHead('bell', L('A message from the ward', 'رسالة من القسم'), 'blue') + '<p>' + e(text) + '</p>' +
      '<div class="prov">' + L('Staff portal → room-targeted message &middot; clears automatically', 'بوابة الموظفين ← رسالة موجهة للغرفة &middot; تُمسح تلقائياً') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Understood', 'حسناً') + '</button>' }; },
    emerg: function (title, text) { return { c: 'emg', h: '<span class="ovic" style="background:rgba(255,255,255,.18);width:3.4em;height:3.4em">' + ic('alert', 'stroke:#fff') + '</span>' +
      '<h3>' + e(title) + '</h3><p>' + e(text) + '</p><div class="prov">' + L('Priority override &middot; interrupts every screen in the targeted zone', 'تجاوز أولوية &middot; يقاطع كل الشاشات في المنطقة المستهدفة') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Dismiss', 'إغلاق') + '</button>' }; },
    link: function () { return { c: '', h: ovHead('user', L('Link your Lbaih account', 'اربط حسابك في لبيه'), 'blue') +
      '<p>' + L('Open Lbaih on your phone, choose Bedside, and enter this code. Your appointments and care team then appear on this screen as well as in the app.', 'افتح تطبيق لبيه في هاتفك، اختر «بجانب السرير»، وأدخل هذا الرمز. عندها تظهر مواعيدك وفريق رعايتك على هذه الشاشة وفي التطبيق.') + '</p>' +
      '<div style="font-size:2.6em;font-weight:300;letter-spacing:.22em;color:var(--blue);margin:.1em 0" class="ltr">' + e(CFG.lbaih.linkCode) + '</div>' +
      '<div class="prov">' + L('Lbaih patient app → HMC identity → this bed &middot; the code expires in 10 minutes', 'تطبيق لبيه ← هوية مؤسسة حمد ← هذا السرير &middot; ينتهي الرمز خلال ١٠ دقائق') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق') + '</button>' }; },
    pair: function () { return { c: '', h: ovHead('phone', L('Use your phone as the remote', 'استخدم هاتفك كجهاز تحكم'), 'blue') +
      '<p>' + L('Point your camera at the screen. The remote opens in your browser — there is no app to install and nothing to log into.', 'وجّه كاميرا هاتفك إلى الشاشة. يفتح جهاز التحكم في المتصفح — بلا تطبيق وبلا تسجيل دخول.') + '</p>' +
      '<div class="qrbox" style="width:11em;height:11em;margin:.4em 0">' + qr() + '</div>' +
      '<div class="prov">' + L('Room-scoped web remote &middot; the link dies with the admission', 'جهاز تحكم ويب مرتبط بالغرفة &middot; ينتهي الرابط بانتهاء الإقامة') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق') + '</button>' }; },
    mood: function () { var MOODS = [['&#128522;', 'Good', 'بخير'], ['&#128528;', 'Okay', 'عادي'], ['&#128543;', 'Not great', 'لست بخير'], ['&#128564;', 'Tired', 'متعب']];
      return { c: 'wide', h: ovHead('pulse', L('How are you feeling today?', 'كيف تشعر اليوم؟'), 'blue') +
      '<div class="faces">' + MOODS.map(function (f, i) { return '<button class="fc" data-nav data-fx="mf-' + i + '" data-act="mood:' + i + '"><span class="em">' + em(f[0]) + '</span><b>' + L(f[1], f[2]) + '</b></button>'; }).join('') + '</div>' +
      '<div class="prov">' + L('Shared with your care team so they can check in. It is not a clinical record.', 'تُشارك مع فريق الرعاية للاطمئنان عليك. وليست سجلاً طبياً.') + '</div>' +
      '<button class="btn ghost" data-nav data-close data-fx="ov-skip">' + L('Skip', 'تخطي') + '</button>' }; },
    team: function (i) { var t = team()[i]; if (!t) return null;
      return { c: '', h: ovHead('user', e(L(t[1], t[2])), 'blue') + '<p style="margin-top:.2em"><b>' + L(t[3], t[4], t[5]) + '</b></p><p>' + L(t[6], t[7], t[8]) + '</p>' +
      '<div class="prov">' + L('From the ward care team list &middot; changes at shift handover', 'من قائمة فريق الرعاية في القسم &middot; تتغير عند تبديل المناوبة', 'D’après la liste de l’équipe &middot; change à la relève') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق', 'Fermer') + '</button>' }; },
    day: function (i) { var d = day()[i]; if (!d) return null;
      return { c: '', h: ovHead('cal', L(d.en, d.ar), 'blue') + '<div class="big ltr" style="font-size:2em;font-weight:300">' + U.hm(d.ms) + '</div><p>' + L(d.d[0], d.d[1], d.d[2]) + '</p>' +
      '<div class="prov">' + (d.prayer !== undefined ? L('Prayer times for the hospital &middot; reminders are set on the Prayer screen', 'أوقات الصلاة للمستشفى &middot; التذكيرات من شاشة الصلاة', 'Horaires de prière de l’hôpital &middot; rappels dans l’écran Prière') : d.src === 'room' ? L('From your care plan &middot; times can change', 'من خطة رعايتك &middot; قد تتغير الأوقات', 'D’après votre plan de soins &middot; les horaires peuvent changer')
        : L('From the ward schedule &middot; times can change without warning', 'من جدول القسم &middot; قد تتغير الأوقات دون إشعار')) + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق') + '</button>' }; },
    appt: function () { var up = CFG.upcoming; if (!up) return null;
      return { c: '', h: ovHead('cal', L(up.title[0], up.title[1], up.title[2]), 'blue') + '<p>' + L(up.detail[0], up.detail[1], up.detail[2]) + '</p>' +
      '<div class="prov">' + L('From your appointment schedule &middot; also shown in the Lbaih patient app', 'من جدول مواعيدك &middot; يظهر أيضاً في تطبيق لبيه') + '</div>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق') + '</button>' }; },
    /* The player: a large 16:9 frame with the poster until the video starts, a progress line with the time,
       then the title and the controls. Problems are explained inside the frame, with a way to try again. */
    player: function () {
      var it = eduItem(S.play.id); if (!it) return null;
      var hasUrl = !!it.url, img = posterOf(it), col = posterCols(it);
      return { c: 'theatre', h:
        '<div class="thv" style="' + grad(col[0], col[1]) + '">' +
          (hasUrl ? '<video id="eduvid" preload="auto"' + (img ? ' poster="' + e(img) + '"' : '') + (typeof it.url === 'string' ? ' src="' + e(it.url) + '">' : '>' + vidSources(it.url)) + '</video>' : '') +
          (img ? '' : '<span class="tpo thpo" id="edupo"><img class="tpl" src="img/leaf.png" alt=""><span class="tpt">' + e(L(it.en, it.ar, it.fr)) + '</span></span>') +
          '<span class="thload" id="eduload"><i></i></span>' +
          '<div class="thmsg" id="edumsg"></div>' +
        '</div>' +
        '<div class="thbar"><div class="pb"><i id="eduprog" style="width:' + S.play.pct + '%"></i></div><span class="ltr thtime" id="edutime">0:00</span></div>' +
        '<div class="thhead"><h3>' + e(L(it.en, it.ar, it.fr)) + '</h3><span class="thsub" id="edust"></span></div>' +
        '<div class="thctl">' + (hasUrl ? btn('toggleplay', L('Play', 'تشغيل', 'Lecture'), '', 'pl-tog') +
          btn('seek:-10', L('Back 10 s', 'رجوع ١٠ ث', 'Reculer 10 s'), 'ghost', 'pl-rew') + btn('seek:10', L('Forward 10 s', 'تقديم ١٠ ث', 'Avancer 10 s'), 'ghost', 'pl-ff') : '') +
          (it.movie ? '' : btn('markwatched', L('Mark as watched', 'علّم كمشاهد', 'Marquer comme vue'), 'ghost', 'pl-mark')) +
          '<button class="btn ghost" data-nav data-close data-fx="ov-close">' + L('Close', 'إغلاق', 'Fermer') + '</button></div>' +
        '<div class="prov">' + (it.movie ? L('From the hospital’s movie library', 'من مكتبة أفلام المستشفى', 'De la vidéothèque de l’hôpital') : isRx(it.id) ? L('Prescribed by your care team &middot; what you finish is returned to your record', 'وصفها فريق رعايتك &middot; يُعاد ما تكمله إلى سجلك', 'Prescrite par votre équipe &middot; ce que vous terminez est ajouté à votre dossier')
          : L('From the patient education library', 'من مكتبة التثقيف الصحي', 'De la bibliothèque d’éducation du patient')) + (it.credit ? ' &middot; ' + e(it.credit) : '') + '</div>' };
    },
    playnow: function (it) { return { c: '', h: ovHead('grad', L('Your care team sent you a video', 'أرسل لك فريق الرعاية فيديو', 'Votre équipe soignante vous a envoyé une vidéo'), 'blue') +
      '<p style="font-weight:700;color:var(--ink0)">' + e(L(it.en, it.ar, it.fr)) + '</p>' +
      '<div style="display:flex;gap:.6em">' + btn('play:' + it.id, L('Watch now', 'شاهد الآن', 'Regarder'), '', 'pn-play') +
      '<button class="btn ghost" data-nav data-close data-fx="pn-later">' + L('Later', 'لاحقاً', 'Plus tard') + '</button></div>' +
      '<div class="prov">' + L('It stays in Patient education, Prescribed for you', 'يبقى في التثقيف الصحي، موصوفة لك', 'Elle reste dans Éducation du patient, Prescrites pour vous') + '</div>' }; },
    tvinfo: function (c) { return { c: '', h: ovHead('tv', c.n + ' &middot; ' + e(c.name), 'blue') +
      '<p>' + L('Live TV is not connected on this screen yet. Use the TV button on your remote, or ask a member of staff.', 'التلفزيون المباشر غير متصل بهذه الشاشة بعد. استخدم زر التلفاز في جهاز التحكم أو اسأل أحد الموظفين.') + '</p>' +
      '<button class="btn" data-nav data-close data-fx="ov-ok">' + L('Close', 'إغلاق') + '</button>' }; }
  };

  /* ---------- problem screens (not in the design: nothing to show yet, or no connection) ---------- */
  SC.problem = function () {
    var k = S.problem || 'connecting';
    var T = { connecting: ['Connecting…', 'جارٍ الاتصال…', 'Getting your room information from the hospital.', 'جارٍ جلب معلومات غرفتك من المستشفى.'],
      offline: ['Lbaih cannot reach the hospital system right now.', 'لا يستطيع لبيه الاتصال بنظام المستشفى الآن.', 'It keeps trying on its own. Your nurse call button works as normal.', 'يواصل المحاولة تلقائياً. زر نداء الممرض يعمل كالمعتاد.'],
      missing: ['This room is not on the ward whiteboard.', 'هذه الغرفة غير موجودة في لوحة الجناح.', 'Ask a member of staff to check this TV’s room setting.', 'اطلب من أحد الموظفين التحقق من إعداد غرفة هذا التلفاز.'],
      noroom: ['This TV is not set up for a room yet.', 'لم يُحدَّد هذا التلفاز لغرفة بعد.', 'Hospital staff can set it up from the setup screen.', 'يمكن لموظفي المستشفى إعداده من شاشة الإعداد.'] }[k];
    return '<section class="scr on wel sby vac"><div class="welL"><div class="eb">' + L('Hamad Medical Corporation', 'مؤسسة حمد الطبية') + ' &middot; Lbaih</div>' +
      '<div class="sbt">' + clk() + '</div><div class="sbd">' + dateQ(true) + ' &middot; ' + L('Doha', 'الدوحة') + '</div><h2>' + L(T[0], T[1]) + '</h2>' +
      '<div class="sbd" style="max-width:34em;line-height:1.5">' + L(T[2], T[3]) + '</div>' +
      '<div class="sbw"><span class="kbd">' + ic('bell', 'width:1em;height:1em;stroke:currentColor;fill:none;stroke-width:1.6') + '</span>' + L('Press the red button on your handset.', 'اضغط الزر الأحمر في جهاز التحكم.') + '</div></div>' +
      '<div class="welR">' + logo('lgm wlm sm') + '</div><button data-nav data-fx="pb-x" data-act="noop" style="position:absolute;left:0;top:0;width:1px;height:1px;opacity:0;border:0"></button></section>';
  };

  W.UI = { S: S, SC: SC, OV: OV, L: L, tr: tr, ic: ic, em: em, applyLook: applyLook, answerHtml: answerHtml, setPack: setPack, setProfile: setProfile, savePatient: savePatient, loadPatient: loadPatient,
    resetPatient: resetPatient, slotById: slotById, cart: cart, findItem: findItem, chByN: chByN, tvList: tvList, eduItem: eduItem, brSeq: brSeq, brLabel: brLabel, sndName: sndName,
    surById: surById, prayNext: prayNext, avail: avail, sounds: sounds, listen: listen, movies: movies, sndById: sndById, mediaItem: mediaItem, eduList: eduList, fileOf: fileOf, hashStr: hashStr, PNAME: PNAME, day: day, nurse: nurse, inNight: inNight, nowProg: nowProg, PROFILES: PROFILES, hm: hm, dateQ: dateQ };
})(window);
