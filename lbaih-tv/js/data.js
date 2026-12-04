/* Lbaih TV — live room data from the Kuzzle whiteboard.
   - whiteboard/devices      the room record (patient, care team, rounds, alerts), live + polled
   - whiteboard/careteam     staff names and roles
   - whiteboard/board_events ward broadcasts to rooms ("A message from the ward", emergency override)
   - unit_history/events     admission date, and calls answered (for "Answered in 4s")
   - whiteboard/lbaihSettings the hospital settings every TV uses (MediaCare address, PIN, night mode...), see js/site-settings.js
   Every field is optional and checked: the real data has blanks and odd types. */
(function (W) {
  'use strict';
  var U = W.U, CFG = W.LBAIH_CONFIG, KC = CFG.kuzzle;

  var ROLE = {
    rn: 'nurse', nurse: 'nurse', 'registered nurse': 'nurse',
    provider: 'doctor', attending: 'doctor', hospitalist: 'doctor', physician: 'doctor', doctor: 'doctor',
    cna: 'aide', aide: 'aide', tech: 'aide', pct: 'aide',
    chargenurse: 'charge', 'charge nurse': 'charge', spvr: 'charge',
    rt: 'rt', crna: 'anaes', obgyn: 'obgyn', pediatric: 'paeds', pediatrician: 'paeds', cnm: 'midwife',
    surgical: 'surgeon', 'social worker': 'sw', 'dc planner': 'dcp', pt: 'physio', physio: 'physio', dietitian: 'diet', chaplain: 'chaplain'
  };
  function roleKey(raw) { return ROLE[U.trim(String(raw || '')).toLowerCase()] || null; }
  function str(v) { return typeof v === 'string' ? U.trim(v) : (typeof v === 'number' ? String(v) : ''); }
  function truthy(v) { return v === true || v === 'true' || v === 1 || v === '1'; }
  function inList(list, v) { v = String(v || '').toUpperCase(); for (var i = 0; i < list.length; i++) if (String(list[i]).toUpperCase() === v) return true; return false; }

  var Data = {
    kz: null, mock: false, loc: null, docId: null, raw: null, model: null,
    staff: {}, roleMap: {}, sub: null, histSub: null, boardSub: null,
    conn: 'offline', lastOk: 0, admittedAt: null,
    onRoom: null, onConn: null, onAnswered: null, onWardMessage: null,
    pollTimer: null, refTimer: null, fetching: false, refetchQueued: false
  };

  /* ---------- names ---------- */
  function fullName(e) { return U.trim([str(e.employeeTitle), str(e.employeeFirstName), str(e.employeeLastName)].join(' ').replace(/\s+/g, ' ')); }
  function shortName(e) {
    var f = str(e.employeeFirstName), l = str(e.employeeLastName), t = str(e.employeeTitle);
    if (/^dr/i.test(t)) return U.trim('Dr. ' + l || f);
    return (f ? f.charAt(0) + '. ' : '') + (l || f);
  }
  function initials(e) { return ((str(e.employeeFirstName).charAt(0) + str(e.employeeLastName).charAt(0)).toUpperCase()) || '·'; }

  /* ---------- hospital settings for every TV (whiteboard/lbaihSettings) ----------
     Live: a save on the hospital settings page (adminapp) reaches every TV at once through a Kuzzle subscription;
     the TV also checks every few seconds (KUZZLE_SETTINGS_CHECK_SECONDS, 10), and at once when it reconnects.
     Not saved yet: the TVs keep the starting values. Not reachable: the last copy stays in use. */
  Data.onSite = null;
  Data.loadSite = function () {
    var st = KC.settings; if (Data.mock || !st || !st.collection || !st.id) return;
    Data.kz.get(KC.index, st.collection, st.id, function (err, d) {
      if (err && err.status !== 404 && !/not found|does not exist|cannot find/i.test(String(err.message || ''))) return;   // offline: keep what we have
      var doc = !err && d && d._source ? W.LbaihSiteSettings.unwrap(d._source) : {};
      if (Data.onSite) Data.onSite(doc);
    });
  };

  function subscribeSite() {
    var st = KC.settings; if (Data.mock || !st || !st.collection || !st.id) return;
    if (Data.siteSub) Data.kz.unsubscribe(Data.siteSub);
    // the whole settings collection (it only holds this one record): the broadest filter, which every Kuzzle
    // version handles the same way; any change there makes the TV read the settings again at once
    Data.siteSub = Data.kz.subscribe(KC.index, st.collection, {}, function () { Data.loadSite(); });
  }

  /* ---------- the room model the screens use ---------- */
  Data.build = function (d) {
    if (!d) return null;
    var loc = str(d.locationId), parts = str(d.location).split('^');
    var m = {
      id: Data.docId, locationId: loc, unit: parts[0] || '', room: str(d.room) || parts[1] || '', bed: str(d.bed) || parts[2] || '',
      roomName: str(d.roomDisplayName), patient: { present: false, name: '', hidden: false, key: '' },
      team: [], nurse: null, doctor: null, rounds: [], calls: [], emergencies: [], messages: [], education: null,
      prescribed: U.isArr(d.prescribedMedia) ? d.prescribedMedia : [], admittedAt: Data.admittedAt,
      playNow: U.isArr(d.playNowMedia) ? d.playNowMedia : [], discharge: Data.discharge
    };
    var name = str(d.patient), hide = false;
    for (var i = 0; i < CFG.privacy.hideNameFlags.length; i++) if (truthy(d[CFG.privacy.hideNameFlags[i]])) hide = true;
    m.patient = { present: !!name, hidden: hide, name: hide ? '' : name, key: name ? (loc + '|' + str(d.bed) + '|' + name) : '' };

    var seen = {}, slots = ['careTeam1', 'careTeam2', 'careTeam3', 'careTeam4', 'careTeam5', 'provider', 'nurse', 'aide'];
    var slotRole = { provider: 'doctor', nurse: 'nurse', aide: 'aide' };
    for (var s = 0; s < slots.length; s++) {
      var id = str(d[slots[s]]); if (!id || seen[id]) continue; seen[id] = 1;
      var e = Data.staff[id]; if (!e) continue;          // unknown ids are never shown as numbers
      m.team.push({ empId: id, name: fullName(e), short: shortName(e), initials: initials(e),
        role: roleKey(e.employeeRole) || slotRole[slots[s]] || roleKey(Data.roleMap[slots[s]]), roleText: str(e.employeeRole) });
    }
    m.nurse = U.find(m.team, function (t) { return t.role === 'nurse'; });
    m.doctor = U.find(m.team, function (t) { return t.role === 'doctor'; });

    var r = U.isArr(d.rounding) ? d.rounding : [];
    for (var j = 0; j < r.length; j++) { var ms = +r[j].executionTime; if (ms > 0) m.rounds.push({ ms: ms, type: str(r[j].eventType).toUpperCase(), sub: str(r[j].eventSubType) }); }
    m.rounds.sort(function (a, b) { return a.ms - b.ms; });
    // the patient's day plan for My day: devices.schedule = [{ timeStamp, scheduledActivity }]
    // (also read: time / dateTime for the time, activity / title for the text, and an Arabic text in scheduledActivityAr / titleAr)
    m.schedule = [];
    var sc = U.isArr(d.schedule) ? d.schedule : [];
    for (var q = 0; q < sc.length; q++) {
      var it = sc[q]; if (!it || typeof it !== 'object') continue;
      var t = it.timeStamp !== undefined ? +it.timeStamp : (it.time !== undefined ? +it.time : Date.parse(str(it.dateTime)));
      if (t > 0 && t < 1e12) t *= 1000;   // seconds instead of milliseconds
      var en = str(it.scheduledActivity || it.activity || it.title);
      if (!(t > 0) || !en) continue;
      m.schedule.push({ ms: t, en: en, ar: str(it.scheduledActivityAr || it.titleAr) || en, fr: str(it.scheduledActivityFr || it.titleFr) || en });
    }
    m.schedule.sort(function (a, b) { return a.ms - b.ms; });
    var ed = parseInt(str(d.education), 10); m.education = isNaN(ed) ? null : Math.max(0, Math.min(100, ed));

    // alerts: only senders on the patient allow-list ever reach the screen
    var al = (U.isArr(d.alert) ? d.alert : []).concat(U.isArr(d.raulandAlert) ? d.raulandAlert : []);
    for (var k = 0; k < al.length; k++) {
      var a = al[k]; if (!a || typeof a !== 'object') continue;
      var o = { id: str(a.id) || (str(a.alertTitle) + '|' + str(a.alertTime)), title: str(a.alertTitle), message: str(a.alertMessage),
        sender: str(a.alertSender), priority: +a.alertPriority || 9, ms: +a.alertTime || 0 };
      if (inList(CFG.alerts.callSenders, o.sender)) m.calls.push(o);
      else if (inList(CFG.alerts.emergencySenders, o.sender)) m.emergencies.push(o);
      else if (inList(CFG.alerts.messageSenders, o.sender)) m.messages.push(o);
    }
    return m;
  };

  /* ---------- connection health ---------- */
  function setConn(s) { if (s === 'online') Data.lastOk = U.now(); if (Data.conn !== s) { Data.conn = s; if (Data.onConn) Data.onConn(s); } }
  Data.health = function () {
    if (Data.mock) return { ok: true };
    var age = (U.now() - Data.lastOk) / 1000;
    return { ok: Data.conn === 'online' || age < KC.offlineBannerSeconds, age: age };
  };

  /* ---------- reference data ---------- */
  Data.loadRefs = function (done) {
    if (Data.mock) { done && done(); return; }
    var left = 2;
    function one() { if (--left === 0 && done) done(); }
    Data.kz.search(KC.index, KC.collections.careteam, {}, 1000, function (err, res) {
      if (!err && res && res.hits) { var map = {}; for (var i = 0; i < res.hits.length; i++) { var s = res.hits[i]._source || {}, id = str(s.employeeId); if (id) map[id] = s; } Data.staff = map; }
      one();
    });
    Data.kz.search(KC.index, KC.collections.role, {}, 10, function (err, res) {
      if (!err && res && res.hits && res.hits[0]) { var mp = res.hits[0]._source.map || [], rm = {}; for (var i = 0; i < mp.length; i++) rm[mp[i].moduleType] = mp[i].moduleValue; Data.roleMap = rm; }
      one();
    });
  };
  // admission time from the unit history (newest "admitted" event for this bed)
  Data.loadAdmission = function () {
    if (Data.mock || !Data.loc) return;
    Data.kz.search(KC.historyIndex, KC.historyCollection, { query: { bool: { must: [{ match_phrase: { locationId: Data.loc } }, { match_phrase: { type: 'admitted' } }] } }, sort: [{ at: 'desc' }] }, 5, function (err, res) {
      if (err || !res || !res.hits) return;
      for (var i = 0; i < res.hits.length; i++) { var s = res.hits[i]._source || {}; if (str(s.locationId) === Data.loc && s.type === 'admitted') { Data.admittedAt = +s.at || null; if (Data.model) Data.model.admittedAt = Data.admittedAt; break; } }
    });
  };

  /* ---------- the room record ---------- */
  Data.fetch = function () {
    if (Data.mock) { Data.apply(Data.raw, 'mock'); return; }
    if (!Data.loc) return;
    if (Data.fetching) { Data.refetchQueued = true; return; }
    Data.fetching = true;
    // locationId is analysed text in this Kuzzle: match_phrase narrows, an exact check picks the record
    Data.kz.search(KC.index, KC.collections.devices, { query: { match_phrase: { locationId: Data.loc } } }, 10, function (err, res) {
      Data.fetching = false;
      if (err) { if (Data.kz.state !== 'online') setConn('offline'); U.log('fetch failed', err.message); }
      else {
        setConn('online');
        var hit = U.find((res && res.hits) || [], function (h) { return str(h._source && h._source.locationId) === Data.loc; });
        if (!hit) Data.apply(null, 'missing'); else { Data.docId = hit._id; Data.apply(hit._source, 'fetch'); }
      }
      if (Data.refetchQueued) { Data.refetchQueued = false; Data.fetch(); }
    });
  };
  function stripMeta(o) { var c = {}; U.each(o, function (v, k) { if (k !== '_kuzzle_info') c[k] = v; }); return c; }
  Data.apply = function (raw, reason) {
    var same = JSON.stringify(Data.raw && stripMeta(Data.raw)) === JSON.stringify(raw && stripMeta(raw));
    Data.raw = raw;
    if (same && Data.model && reason !== 'refs') return;
    if (raw && !Data.mock && reason !== 'refs') {
      var ids = ['careTeam1', 'careTeam2', 'careTeam3', 'nurse', 'aide', 'provider'];
      for (var i = 0; i < ids.length; i++) { var v = str(raw[ids[i]]); if (v && !Data.staff[v]) { Data.loadRefs(function () { Data.apply(Data.raw, 'refs'); }); break; } }
    }
    var before = Data.model;
    Data.model = raw ? Data.build(raw) : null;
    if (Data.model && before && Data.model.patient.key !== before.patient.key) { Data.admittedAt = null; Data.loadAdmission(); }
    if (Data.onRoom) Data.onRoom(Data.model, reason);
  };

  /* ---------- live history: answered calls ---------- */
  function subscribeHistory() {
    if (Data.histSub) Data.kz.unsubscribe(Data.histSub);
    Data.histSub = Data.kz.subscribe(KC.historyIndex, KC.historyCollection, { equals: { locationId: Data.loc } }, function (n) {
      var s = n && n.result && n.result._source;
      if (!s && n && n.result && n.result._id) {   // notification without the document: read it
        Data.kz.get(KC.historyIndex, KC.historyCollection, n.result._id, function (err, r) { if (!err && r) handleHistory(r._source || {}); });
        return;
      }
      if (s) handleHistory(s);
    });
  }
  function handleHistory(s) {
    if (str(s.locationId) !== Data.loc) return;
    if (s.type === 'request_answered' && inList(CFG.alerts.callSenders, s.alertSender) && Data.onAnswered) {
      var who = s.nurseId ? Data.staff[str(s.nurseId)] : null;
      Data.onAnswered({ alertId: str(s.alertId), title: str(s.alertMessage || s.alertTitle), waitMs: +s.waitMs || 0, raisedAt: +s.raisedAt || 0,
        by: who ? { name: fullName(who), short: shortName(who) } : null });
    }
    if (s.type === 'admitted') { Data.admittedAt = +s.at || Data.admittedAt; if (Data.model) Data.model.admittedAt = Data.admittedAt; }
  }
  /* ---------- ward broadcasts to rooms ---------- */
  function subscribeBoard() {
    if (!CFG.alerts.wardMessages) return;
    if (Data.boardSub) Data.kz.unsubscribe(Data.boardSub);
    Data.boardSub = Data.kz.subscribe(KC.index, KC.collections.boardEvents, { equals: { targetType: 'rooms' } }, function (n) {
      var r = n && n.result; if (!r) return;
      if (r._source) handleBoard(r._id, r._source);
      else if (r._id) Data.kz.get(KC.index, KC.collections.boardEvents, r._id, function (err, d) { if (!err && d) handleBoard(d._id, d._source || {}); });
    });
  }
  function handleBoard(id, s) {
    if (!Data.model || s.targetType !== 'rooms') return;
    var ids = U.isArr(s.targetIds) ? s.targetIds : [], m = Data.model, mine = false;
    for (var i = 0; i < ids.length; i++) { var t = str(ids[i]); if (t === '*' || t === m.locationId || t === m.room || t === m.unit) mine = true; }
    var dead = U.isArr(s.deletedFor) && (s.deletedFor.indexOf('*') >= 0 || s.deletedFor.indexOf(m.locationId) >= 0);
    var age = (U.now() - (+s.createdAt || 0)) / 3600000;
    if (!mine || dead || age > CFG.alerts.wardMessageMaxAgeHours || !str(s.text)) return;
    if (Data.onWardMessage) Data.onWardMessage({ id: id, text: str(s.text), level: str(s.alertLevel) || 'Standard', ms: +s.createdAt || 0 });
  }
  Data.loadWardMessages = function () {
    if (Data.mock || !CFG.alerts.wardMessages) return;
    Data.kz.search(KC.index, KC.collections.boardEvents, { query: { match_phrase: { targetType: 'rooms' } } }, 50, function (err, res) {
      if (err || !res || !res.hits) return;
      for (var i = 0; i < res.hits.length; i++) handleBoard(res.hits[i]._id, res.hits[i]._source || {});
    });
  };

  /* ---------- discharge record: education links and consultation recordings for this room ----------
     whiteboard/dischargerecords, one record per room (locationId): messages.educationalLinks [{title,url,image}]
     and messages.dischargeConsultation [url]. The newest open record is used; it updates live. */
  Data.discharge = null;
  function setDischarge(rec) {
    var key = JSON.stringify(rec || null);
    if (key === Data.dischargeKey) return;
    Data.dischargeKey = key; Data.discharge = rec;
    if (Data.raw) Data.apply(Data.raw, 'refs');
  }
  Data.loadDischarge = function () {
    if (Data.mock || !KC.collections.discharge) return;
    Data.kz.search(KC.index, KC.collections.discharge, { query: { match_phrase: { locationId: Data.loc } } }, 20, function (err, res) {
      if (err || !res || !res.hits) return;
      var best = null;
      for (var i = 0; i < res.hits.length; i++) {
        var s = res.hits[i]._source || {};
        if (str(s.locationId) !== Data.loc || /^(closed|archived|done|deleted)$/i.test(str(s.status))) continue;
        var t = Date.parse(s.timestamp) || (s._kuzzle_info && s._kuzzle_info.updatedAt) || 0;
        if (!best || t > best.t) best = { t: t, s: s };
      }
      if (!best) { setDischarge(null); return; }
      var msg = best.s.messages || {};
      setDischarge({ status: str(best.s.status), links: U.isArr(msg.educationalLinks) ? msg.educationalLinks : [], consult: U.isArr(msg.dischargeConsultation) ? msg.dischargeConsultation : [] });
    });
  };
  function subscribeDischarge() {
    if (Data.mock || !KC.collections.discharge) return;
    if (Data.dischargeSub) Data.kz.unsubscribe(Data.dischargeSub);
    Data.dischargeSub = Data.kz.subscribe(KC.index, KC.collections.discharge, { equals: { locationId: Data.loc } }, function () { Data.loadDischarge(); });
  }

  /* ---------- start ---------- */
  Data.start = function (loc) {
    Data.loc = loc;
    if (Data.mock) { setConn('online'); Data.fetch(); return; }
    Data.admittedAt = null;
    if (Data.sub) Data.kz.unsubscribe(Data.sub);
    Data.sub = Data.kz.subscribe(KC.index, KC.collections.devices, { equals: { locationId: loc } }, function () { Data.fetch(); });
    Data.discharge = null; Data.dischargeKey = null;
    subscribeHistory(); subscribeBoard(); subscribeDischarge();
    // live through the subscription; also checked every few seconds (KC.siteCheckSeconds), so no TV is ever more
    // than that behind, even if a notification is missed. One small read per TV.
    Data.loadSite(); subscribeSite(); clearInterval(Data.siteTimer); Data.siteTimer = setInterval(function () { Data.loadSite(); }, (KC.siteCheckSeconds || 10) * 1000);
    Data.loadRefs(function () { Data.fetch(); Data.loadAdmission(); Data.loadWardMessages(); Data.loadDischarge(); });
    clearInterval(Data.pollTimer); Data.pollTimer = setInterval(function () { Data.fetch(); }, KC.pollSeconds * 1000);
    clearInterval(Data.refTimer); Data.refTimer = setInterval(function () { Data.loadRefs(function () { Data.apply(Data.raw, 'refs'); }); Data.loadDischarge(); }, 10 * 60000);
  };
  Data.init = function (mock) {
    Data.mock = !!mock && !CFG.production && !!W.LBAIH_DEMO;
    if (Data.mock) { Data.raw = Data.mockDoc(); setConn('online'); return; }
    Data.kz = new W.Kuzzle(KC);
    Data.kz.on('state', function (s) {
      if (s === 'online') { Data.kz.serverNow(function (err, r) { if (!err && r) U.setServerTime(+r.now); }); Data.fetch(); if (Data.loc) Data.loadSite(); }   // back online: catch up on settings saved meanwhile
      setConn(s === 'online' ? 'online' : 'offline');
    });
    Data.kz.connect();
  };

  /* ---------- staff setup: rooms grouped by unit; and a lookup from the TV's LG room_number ---------- */
  Data.listRooms = function (cb) {
    if (Data.mock) { cb(null, [{ unit: '3N', rooms: [{ loc: Data.raw.locationId, label: 'Room 312 · bed 1', room: '312', bed: '1' }] }]); return; }
    Data.kz.search(KC.index, KC.collections.devices, {}, 1000, function (err, res) {
      if (err || !res) { cb(err || { message: 'no data' }); return; }
      var units = {}, order = [];
      for (var i = 0; i < res.hits.length; i++) {
        var s = res.hits[i]._source || {}, loc = str(s.locationId); if (!loc) continue;
        var p = str(s.location).split('^'), u = p[0] || '—';
        if (!units[u]) { units[u] = []; order.push(u); }
        units[u].push({ loc: loc, room: str(s.room) || p[1] || '', bed: str(s.bed) || p[2] || '', label: (str(s.roomDisplayName) || ('Room ' + (str(s.room) || p[1] || ''))) + ' · bed ' + (str(s.bed) || p[2] || '') });
      }
      order.sort();
      cb(null, order.map(function (u) { units[u].sort(function (a, b) { return a.label < b.label ? -1 : 1; }); return { unit: u, rooms: units[u] }; }));
    });
  };
  // "504", "504-1", "504/1", or a locationId: returns the matching locationId (only if exactly one)
  Data.resolveRoomNumber = function (rn, cb) {
    rn = U.trim(rn).replace(/^\[TV\]/i, '');
    if (!rn) { cb(null); return; }
    Data.listRooms(function (err, units) {
      if (err) { cb(null); return; }
      var m = rn.match(/^(.+?)(?:[-\/ ](\w+))?$/), room = m ? m[1] : rn, bed = m && m[2] ? m[2] : null, hits = [];
      for (var i = 0; i < units.length; i++) for (var j = 0; j < units[i].rooms.length; j++) {
        var r = units[i].rooms[j];
        if (r.loc === rn) { cb(r.loc); return; }
        if (r.room === room && (!bed || r.bed === bed)) hits.push(r.loc);
      }
      cb(hits.length === 1 ? hits[0] : null);
    });
  };

  Data.sendFeedback = function (doc, cb) {
    if (Data.mock || !CFG.behaviour.writeFeedback) { setTimeout(function () { cb(null); }, 300); return; }
    Data.kz.create(KC.index, KC.collections.survey, doc, function (err) { cb(err); });
  };

  /* ---------- demo room (?mock=1, never in production): the design's sample patient is in js/design-content.js ---------- */
  Data.mockDoc = function () { return W.LBAIH_DEMO.mockDoc(Data, U); };
  Data.mockUpdate = function (fn) { if (!Data.raw) Data.raw = Data.mockDoc(); var c = JSON.parse(JSON.stringify(Data.raw)); fn(c); Data.apply(c, 'mock'); };

  W.Data = Data;
})(window);
