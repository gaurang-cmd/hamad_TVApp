/* Lbaih TV — hospital settings, managed in Kuzzle (whiteboard / lbaihSettings / constantLbaih).
   Staff change them on the settings page (admin.html), in plain words, without touching any file.
   Every TV reads them from Kuzzle, keeps the last copy for when the network is down, and applies a
   change within a minute, without a restart.
   .env holds only what must be known before Kuzzle can be reached (the Kuzzle address) and the
   starting values used until the hospital saves its own. ES5 only: the TV app and the page share this. */
(function (W) {
  'use strict';
  var TIME = /^([01]?\d|2[0-3]):[0-5]\d$/;

  // g: section on the settings page; k: field in the Kuzzle document; path: where it goes in the app's config
  var FIELDS = [
    { g: 'media', k: 'mediacareUrl', type: 'mediacare', path: 'mediacare.url',
      label: 'MediaCare server address', help: 'Where the hospital keeps its videos, movies and audio: the server address, for example 192.168.1.20, and its port (MediaCare normally uses 8080).' },
    { g: 'media', k: 'mediacareRefreshMinutes', type: 'int', min: 1, max: 240, unit: 'minutes', path: 'mediacare.refreshMinutes',
      label: 'Look for new media every', help: 'New files added to MediaCare appear on the TVs after this time.' },

    // move: not applied directly; every TV first checks the new server, then restarts on it (js/app.js moveKuzzle)
    { g: 'server', k: 'kuzzleHost', type: 'host', path: 'kuzzle.host', move: true,
      label: 'Kuzzle server address', help: 'The server that holds the whiteboard, for example 192.168.1.20. Change it only when the hospital moves Kuzzle to another server.' },
    { g: 'server', k: 'kuzzlePort', type: 'int', min: 1, max: 65535, path: 'kuzzle.port', move: true,
      label: 'Kuzzle port', help: 'Usually 7512.' },
    { g: 'server', k: 'kuzzleSsl', type: 'bool', path: 'kuzzle.ssl', move: true,
      label: 'Secure connection (https / wss)', help: 'Only when the Kuzzle server has a certificate.' },

    { g: 'hospital', k: 'hospitalNameEn', type: 'text', path: 'hospital.name.en', also: 'hospital.name.fr',
      label: 'Hospital name in English', help: 'Shown on the TV screens.' },
    { g: 'hospital', k: 'hospitalNameAr', type: 'text', dir: 'rtl', path: 'hospital.name.ar',
      label: 'Hospital name in Arabic', help: 'Shown when the patient chooses Arabic.' },
    { g: 'hospital', k: 'visitingHours', type: 'text', path: 'visitingHours', empty: true,
      label: 'Visiting hours', help: 'For example 16:00 – 20:00. Leave it empty to hide visiting hours.' },

    { g: 'screen', k: 'nightStart', type: 'time', path: 'behaviour.nightStart',
      label: 'Night mode starts at', help: 'The screen dims and alerts stay quiet. 24-hour time, for example 21:00.' },
    { g: 'screen', k: 'nightEnd', type: 'time', path: 'behaviour.nightEnd',
      label: 'Night mode ends at', help: '24-hour time, for example 06:00.' },
    { g: 'screen', k: 'idleMinutes', type: 'int', min: 1, max: 120, unit: 'minutes', path: 'behaviour.idleMinutes',
      label: 'Go back to the home screen after', help: 'When nobody has used the remote for this long.' },
    { g: 'screen', k: 'feedback', type: 'bool', path: 'behaviour.writeFeedback',
      label: 'Patients can send feedback', help: 'The feedback survey in Services. Answers are saved for the hospital.' },

    { g: 'prayer', k: 'prayerReminderMinutes', type: 'int', min: 0, max: 60, unit: 'minutes before', path: 'behaviour.prayerReminderMinutes',
      label: 'Prayer reminder', help: '0 turns the reminder off.' },
    { g: 'prayer', k: 'prayerMethod', type: 'select', path: 'hospital.prayerMethod',
      options: [['qatar', 'Qatar (Awqaf)'], ['makkah', 'Umm al-Qura, Makkah'], ['mwl', 'Muslim World League'], ['egypt', 'Egyptian General Authority'], ['karachi', 'University of Islamic Sciences, Karachi'], ['isna', 'Islamic Society of North America']],
      label: 'Prayer time calculation', help: 'Use the method of the hospital’s country.' },
    { g: 'prayer', k: 'utcOffsetHours', type: 'number', min: -12, max: 14, scale: 60, path: 'hospital.utcOffsetMinutes', unit: 'hours',
      label: 'Time zone (hours ahead of UTC)', help: 'Qatar is 3.' },
    { g: 'prayer', k: 'hospitalLat', type: 'number', min: -90, max: 90, path: 'hospital.lat',
      label: 'Hospital latitude', help: 'For prayer times. From any map, for example 25.2854.' },
    { g: 'prayer', k: 'hospitalLng', type: 'number', min: -180, max: 180, path: 'hospital.lng',
      label: 'Hospital longitude', help: 'For prayer times, for example 51.5310.' },

    { g: 'staff', k: 'setupPin', type: 'pin', path: 'room.setupPin',
      label: 'Staff PIN', help: '4 digits. Opens TV setup on every TV, and this page.' }
  ];
  var GROUPS = [['media', 'Media library'], ['server', 'Hospital server (Kuzzle)'], ['hospital', 'Hospital'], ['screen', 'Patient screens'], ['prayer', 'Prayer times'], ['staff', 'Staff access']];

  function getPath(o, p) { var a = p.split('.'); for (var i = 0; i < a.length; i++) { if (o == null) return undefined; o = o[a[i]]; } return o; }
  function setPath(o, p, v) { var a = p.split('.'); for (var i = 0; i < a.length - 1; i++) { if (o[a[i]] == null || typeof o[a[i]] !== 'object') o[a[i]] = {}; o = o[a[i]]; } o[a[a.length - 1]] = v; }
  function trim(s) { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }

  // "192.168.1.20", "192.168.1.20:8080", "http://host:8080" or a full address -> http://host:8080/MediaCareContent/
  function mediacareAddress(v) {
    v = trim(v); if (!v) return '';
    if (!/^https?:\/\//i.test(v)) v = 'http://' + v;
    var m = /^(https?:\/\/)([^\/:]+)(:\d+)?(\/.*)?$/i.exec(v); if (!m) return '';
    var path = m[4] && m[4] !== '/' ? m[4] : '/MediaCareContent/';
    if (!/\/$/.test(path)) path += '/';
    return m[1] + m[2] + (m[3] || (/^https/i.test(m[1]) ? '' : ':8080')) + path;
  }

  // one value checked and turned into what the app uses; { ok, value, error }
  function check(f, raw) {
    var s = trim(raw), n;
    if (f.type === 'bool') return { ok: true, value: raw === true || raw === 'true' || raw === 1 || raw === '1' || raw === 'on' };
    if (s === '') return f.empty ? { ok: true, value: null } : { ok: false, error: 'Fill this in.' };
    if (f.type === 'mediacare') { var u = mediacareAddress(s); return u ? { ok: true, value: u } : { ok: false, error: 'This is not a server address. Example: 192.168.1.20' }; }
    if (f.type === 'time') return TIME.test(s) ? { ok: true, value: (s.length === 4 ? '0' : '') + s } : { ok: false, error: 'Use 24-hour time, like 21:00.' };
    if (f.type === 'host') { var h = s.replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, ''); return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(h) ? { ok: true, value: h } : { ok: false, error: 'This is not a server address. Example: 192.168.1.20' }; }
    if (f.type === 'pin') return /^\d{4}$/.test(s) ? { ok: true, value: s } : { ok: false, error: 'The PIN is 4 digits.' };
    if (f.type === 'select') { for (var i = 0; i < f.options.length; i++) if (f.options[i][0] === s) return { ok: true, value: s }; return { ok: false, error: 'Choose one of the list.' }; }
    if (f.type === 'int' || f.type === 'number') {
      n = Number(s.replace(',', '.'));
      if (isNaN(n) || (f.type === 'int' && Math.round(n) !== n)) return { ok: false, error: f.type === 'int' ? 'Use a whole number.' : 'Use a number.' };
      if (n < f.min || n > f.max) return { ok: false, error: 'Use a number from ' + f.min + ' to ' + f.max + '.' };
      return { ok: true, value: f.scale ? Math.round(n * f.scale) : n };
    }
    return { ok: true, value: s };
  }

  var SS = { FIELDS: FIELDS, GROUPS: GROUPS, mediacareAddress: mediacareAddress, check: check, base: null };

  // the values in a config, as the settings page shows them
  /* In Kuzzle the settings sit inside one object, lbaihTv: { lbaihTv: { mediacareUrl: ..., updatedAt: ... } }.
     Every collection of the whiteboard index shares one list of field names in the database (Elasticsearch 5),
     so a plain "feedback" or "updatedAt" would clash with other collections (hmcdevices.feedback is an object). */
  SS.KEY = 'lbaihTv';
  SS.wrap = function (doc) { var o = {}; o[SS.KEY] = doc; return o; };
  SS.unwrap = function (src) { return src && typeof src[SS.KEY] === 'object' && src[SS.KEY] ? src[SS.KEY] : (src || {}); };

  // the Kuzzle server a settings document asks for, or null when it names none (or a wrong one)
  SS.kuzzleTarget = function (doc) {
    if (!doc || !doc.kuzzleHost) return null;
    var f = {}; FIELDS.forEach(function (x) { f[x.k] = x; });
    var h = check(f.kuzzleHost, doc.kuzzleHost), p = check(f.kuzzlePort, doc.kuzzlePort == null || doc.kuzzlePort === '' ? '7512' : String(doc.kuzzlePort));
    if (!h.ok || !p.ok) return null;
    return { host: h.value, port: p.value, ssl: doc.kuzzleSsl === true || doc.kuzzleSsl === 'true' };
  };
  SS.read = function (cfg) {
    var o = {};
    FIELDS.forEach(function (f) { var v = getPath(cfg, f.path); o[f.k] = f.scale && typeof v === 'number' ? v / f.scale : (v == null ? '' : v); });
    return o;
  };
  // the starting values (.env and this TV), kept so that a setting removed in Kuzzle goes back to them
  SS.remember = function (cfg) { if (!SS.base) { SS.base = {}; FIELDS.forEach(function (f) { SS.base[f.k] = getPath(cfg, f.path); }); } };
  // apply the Kuzzle document to the config; returns the keys whose value changed
  SS.apply = function (cfg, doc) {
    SS.remember(cfg);
    var changed = [];
    doc = doc && typeof doc === 'object' ? doc : {};
    FIELDS.forEach(function (f) {
      if (f.move) return;
      var has = doc.hasOwnProperty(f.k) && doc[f.k] !== '' && doc[f.k] !== null && doc[f.k] !== undefined, v = SS.base[f.k];
      if (has) { var r = check(f, f.scale && typeof doc[f.k] === 'number' ? String(doc[f.k]) : doc[f.k]); if (r.ok) v = r.value; }
      if (f.empty && doc.hasOwnProperty(f.k) && (doc[f.k] === '' || doc[f.k] === null)) v = null;
      if (getPath(cfg, f.path) !== v) { setPath(cfg, f.path, v); if (f.also) setPath(cfg, f.also, v); changed.push(f.k); }
    });
    return changed;
  };
  // the document to save from the page's values; { doc, errors }.
  // Saved as text (yes/no as true/false): the database fixes a field's type the first time it is saved,
  // and a number first saved as 25 would later cut 25.28 to 25. The TVs check every value when they read it.
  SS.build = function (values) {
    var doc = {}, errors = {};
    FIELDS.forEach(function (f) {
      var r = check(f, values[f.k]);
      if (!r.ok) { errors[f.k] = r.error; return; }
      doc[f.k] = f.type === 'bool' || f.type === 'host' ? r.value : trim(values[f.k]).replace(',', f.type === 'number' ? '.' : ',');
    });
    return { doc: doc, errors: errors };
  };
  W.LbaihSiteSettings = SS;
})(window);
