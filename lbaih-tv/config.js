/* Lbaih bedside TV — configuration. Plain ES5 on purpose: older LG Pro:Centric TVs run old browsers.
   Site settings come from .env (built into js/env.js by tools/build-env.js); the values written here are only
   the defaults used when .env leaves a setting empty. Order, highest first:
     1. this TV's server settings (staff setup > Server settings), kept on the TV
     2. .env
     3. the defaults below */
(function (W) {
  'use strict';
  var ENV = W.LBAIH_ENV || {};
  function env(k, d) { var v = ENV[k]; return v === undefined || v === null || v === '' ? d : String(v); }
  function num(k, d) { var v = env(k, null); return v === null || isNaN(+v) ? d : +v; }
  function bool(k, d) { var v = env(k, null); return v === null ? d : /^(1|true|yes|on)$/i.test(v); }

W.LBAIH_CONFIG = {
  version: '2.1.0',

  /* ---- PRODUCTION: true on hospital TVs. Demo data (?mock=1) and test hooks (?debug=1) are switched off,
     and only real data is shown: anything without a real source is hidden. ---- */
  production: bool('PRODUCTION', true),

  /* ---- DESIGN CONTENT: true = every option exactly as in the client's demo (all tiles, channels and guide,
     menus, education library, sounds, ward day, hospital info, appointment card, link code, phone-remote
     QR, Quran translation, "how it works" notes), from js/design-content.js. Patient data stays live
     from Kuzzle. false = only real data; parts without it are hidden (see README). ---- */
  designContent: bool('DESIGN_CONTENT', false),

  /* ---- MediaCare library: education videos (Edu/), movies (Movies/), relaxation media (Relax/, Audio/),
     read live from the MediaCare server's folders. New files appear on the TVs within refreshMinutes.
     The MediaCare address, like the other hospital settings, is managed on the settings page (admin.html)
     and kept in Kuzzle (js/site-settings.js); this value is only the starting one. ---- */
  mediacare: { url: env('MEDIACARE_URL', 'http://192.168.1.20:8080/MediaCareContent/'), refreshMinutes: num('MEDIACARE_REFRESH_MINUTES', 10),
    // the MediaCare relay (tools/media-relay.js) that passes MediaCare's folder lists on to the TVs; null = none
    relay: env('MEDIACARE_RELAY', null) },

  /* ---- Kuzzle ---- */
  kuzzle: {
    host: env('KUZZLE_HOST', '192.168.1.20'), port: num('KUZZLE_PORT', 7512), ssl: bool('KUZZLE_SSL', false),   // 192.168.1.20 = HCI ONE TEST server
    jwt: env('KUZZLE_TOKEN', null),           // Kuzzle token, once anonymous access is switched off
    index: 'whiteboard',
    collections: { devices: 'devices', careteam: 'careteam', role: 'role', survey: 'surveydata', boardEvents: 'board_events', discharge: 'dischargerecords' },
    historyIndex: 'unit_history', historyCollection: 'events',   // admissions and answered calls
    // the hospital settings document every TV reads (saved from the settings page, admin.html)
    settings: { collection: env('KUZZLE_SETTINGS_COLLECTION', 'lbaihSettings'), id: env('KUZZLE_SETTINGS_DOC', 'constantLbaih') },
    pollSeconds: num('KUZZLE_POLL_SECONDS', 20), siteCheckSeconds: num('KUZZLE_SETTINGS_CHECK_SECONDS', 10), offlineBannerSeconds: num('OFFLINE_BANNER_SECONDS', 20), requestTimeoutMs: 10000
  },

  /* ---- Which room is this TV in? Checked in this order:
     1. ?loc=<locationId> in the app address (set per TV on the Pro:Centric server)
     2. the TV's own "room_number" (LG installer menu / Pro:Centric), matched to the whiteboard:
        a whiteboard locationId, or "<room>" / "<room>-<bed>" / "<room>/<bed>"
     3. the room saved on this TV from the staff setup screen
     4. otherwise the staff setup screen opens ---- */
  room: {
    urlParam: 'loc',
    useLgRoomNumber: true,
    setupPin: env('SETUP_PIN', '2580'),       // CHANGE THIS before installing (.env SETUP_PIN)
    setupKeys: ['up', 'up', 'down', 'down', 'left', 'right', 'left', 'right']
  },

  /* ---- Hospital ---- */
  hospital: {
    name: { en: 'Hamad Medical Corporation', ar: 'مؤسسة حمد الطبية', fr: 'Hamad Medical Corporation' },
    city: { en: 'Doha', ar: 'الدوحة', fr: 'Doha' },
    utcOffsetMinutes: num('TIMEZONE_OFFSET_MINUTES', 180),   // Qatar = +180
    lat: num('HOSPITAL_LAT', 25.2854), lng: num('HOSPITAL_LNG', 51.5310), prayerMethod: env('PRAYER_METHOD', 'qatar'),
    prayerAdjustMinutes: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    qiblaRoomText: {}                         // per room: { '5East5011': { en:'Towards the window...', ar:'...', fr:'...' } }
  },

  /* ---- Nursing shifts: "Here until 19:00" on Home. Empty = not shown. e.g. [{ start: '07:00', end: '19:00' }, { start: '19:00', end: '07:00' }] ---- */
  shifts: [],
  morningRound: null,                       // e.g. '09:15' for "Morning round at 09:15"; null = not shown

  privacy: {
    hideNameFlags: ['hideNameWB', 'hideNameWM', 'hideNameCB'],   // any true -> the patient's name is not shown
    staffShortName: true                      // "S. Al Kuwari" in short labels, as in the design
  },

  /* ---- Alerts shown to the PATIENT. Anything not listed here is never shown on the TV
     (bed exit, staff duress, smart bed and other staff alerts stay on the staff whiteboard). ---- */
  alerts: {
    callSenders: ['NURSE CALL'],             // patient calls: "Answered" screen when the call is answered
    emergencySenders: ['FIRE', 'FIRE ALARM', 'EVACUATION', 'EMERGENCY'],   // full-screen red override
    messageSenders: ['WARD MESSAGE', 'MESSAGE'],                          // "A message from the ward"
    answeredScreenMinutes: 15,                // show the answered screen only for calls raised in the last 15 min
    wardMessages: true,                       // whiteboard broadcasts to rooms (board_events, targetType "rooms")
    wardMessageMaxAgeHours: 12
  },

  behaviour: {
    idleMinutes: num('IDLE_MINUTES', 5),
    writeFeedback: bool('WRITE_FEEDBACK', true),   // feedback survey and mood -> Kuzzle surveydata
    nightStart: env('NIGHT_START', '21:00'), nightEnd: env('NIGHT_END', '06:00'),
    prayerReminderMinutes: num('PRAYER_REMINDER_MINUTES', 5),
    showHowItWorks: false                     // the design's grey "how it works" notes, for demos only
  },

  defaults: { lang: 'en', skin: 'silk', accent: '#8cc63f', pack: 'general', ishape: 'leaf', istyle: 'outline', text: 'std' },

  /* ---- The ward day, repeating daily (meals, visiting hours...). Real ward times only; empty = only
     the whiteboard's rounds and transport, and prayer times, appear in "My day".
     Format: { time: '12:00', en: 'Lunch', ar: 'الغداء', d: ['Served on the ward', 'يُقدَّم في الجناح'], c: '#d3a054' } ---- */
  schedule: [],
  visitingHours: env('VISITING_HOURS', null),                      // e.g. '16:00 – 20:00'; null = not shown

  /* ---- Care team notes under each person on My Health ---- */
  roleNotes: {
    doctor: ['Morning round at {round}', 'جولة الصباح الساعة {round}', 'Visite du matin à {round}'],
    nurse: ['Here until {shiftEnd}', 'موجود حتى {shiftEnd}', 'Présente jusqu’à {shiftEnd}'],
    charge: ['Ask at the nurses station', 'اسأل عند محطة التمريض', 'Demandez au poste de soins'],
    other: ['Part of your care team today', 'ضمن فريق رعايتك اليوم', 'Fait partie de votre équipe aujourd’hui']
  },

  /* ---- "Upcoming" on My Health shows the next real event of the day (round, transport, prayer).
     The whiteboard has no appointments; if an appointment feed is added later it goes here. ---- */
  upcoming: null,

  /* ---- Services > Hospital information. Real, hospital-approved text only. null = the tab is not shown.
     Format: { visiting: [[en, ar, hours], ...], goodToKnow: [[en, ar, fr, [textEn, textAr, textFr]], ...],
               rights: [[en, ar], ...] }   (example in js/design-content.js) ---- */
  info: null,

  /* ---- Lbaih app linking and the phone remote (design: Welcome button, Home QR tile) ----
     linkCode: the code shown in "Link your Lbaih account" (from your Lbaih backend; static here).
     remoteQrImage: an image file of the real QR code for your phone-remote web page. Without it the
     design's placeholder pattern is drawn, which a phone cannot scan. */
  lbaih: { linkCode: null, remoteQrImage: null },   // both null = "Link my Lbaih account" and the Phone remote tile are not shown

  /* ---- Quran: show the English / French lines only once the hospital has approved the translation ---- */
  quran: { translations: false },

  /* ---- Live TV on LG Pro:Centric (IDCAP). Each channel in js/content.js can carry its exact "tune"
     parameters; channels without them use this default class. Staff setup shows the current
     channel's parameters so installers can copy them. ---- */
  tv: {
    defaultTune: { channelType: 'rf', rfBroadcastType: 'terrestrial', by: 'logicalNumber' },   // logicalNumber = channel n
    takeOverChannelKeys: true,                // CH+/- and number keys go to Lbaih while it is showing TV
    subtitlesFollowLanguage: true
  }
};

  /* This TV's own server settings (staff setup > Server settings). They win over .env, so a TV that cannot
     reach the servers can be pointed at the right addresses on the spot. "Reset" in the same screen removes them. */
  var o = null;
  try { o = JSON.parse(W.localStorage.getItem('lbaih.server') || 'null'); } catch (e) { o = null; }
  var C = W.LBAIH_CONFIG;
  C.serverDefaults = { kuzzleHost: C.kuzzle.host, kuzzlePort: C.kuzzle.port, kuzzleSsl: C.kuzzle.ssl, mediacareUrl: C.mediacare.url };
  C.serverOverride = null;
  if (o && typeof o === 'object') {
    if (o.kuzzleHost) C.kuzzle.host = String(o.kuzzleHost);
    if (o.kuzzlePort && !isNaN(+o.kuzzlePort)) C.kuzzle.port = +o.kuzzlePort;
    if (typeof o.kuzzleSsl === 'boolean') C.kuzzle.ssl = o.kuzzleSsl;
    if (o.mediacareUrl) C.mediacare.url = String(o.mediacareUrl);
    C.serverOverride = o;
  }
  /* The address of a Kuzzle server. On the TVs (and any page not opened from the preview server) it is the
     server itself. When the page comes from tools/serve.js, that server sets LBAIH_KUZZLE_RELAY and forwards
     Kuzzle for the page (/kzrelay/<http|https>/<host:port>), so a browser that may not reach the hospital
     network directly (such as Claude's browser pane) still gets live data. */
  C.kuzzleUrl = function (scheme, host, port, ssl) {
    var loc = W.location, relay = W.LBAIH_KUZZLE_RELAY;
    if (relay && /^https?:$/.test(loc.protocol))
      return (scheme === 'ws' ? (loc.protocol === 'https:' ? 'wss' : 'ws') : loc.protocol.replace(':', '')) + '://' + loc.host + relay + (ssl ? 'https' : 'http') + '/' + host + ':' + port;
    return scheme + (ssl ? 's' : '') + '://' + host + ':' + port;
  };
  // the address used when Kuzzle gives none (this TV's own setting, else .env); Kuzzle's address replaces url once the room loads
  C.mediacare.fallbackUrl = C.mediacare.url;
  C.mediacare.source = o && o.mediacareUrl ? 'tv' : 'env';
})(window);
