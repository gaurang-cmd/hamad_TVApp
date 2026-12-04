/* Lbaih TV — controller: start-up, room, live data, live TV, alerts, remote keys, popups, timers.
   Safety rules enforced here:
   - Only allow-listed alerts reach the patient (config.alerts); staff alerts never do.
   - Emergency screens beat everything; Back only shrinks them to a banner while they are active.
   - "Your nurse is coming" is shown only when the call system reports the call as answered.
   - Without the hospital system the patient is told, and told to use the red call button.
   - Patient choices stay on this TV only and are wiped on discharge or a new admission. */
(function (W) {
  'use strict';
  var U = W.U, CFG = W.LBAIH_CONFIG, C = W.LBAIH_CONTENT, Data = W.Data, Nav = W.Nav, LG = W.LG, Compat = W.Compat, UI = W.UI;
  var S = UI.S, SC = UI.SC, OV = UI.OV, L = UI.L, tr = UI.tr;
  var tv, host, ans, ov, ovbx, tst, bgl, banners;
  var App = { S: S }; W.App = App;

  /* ---------- rendering ---------- */
  var lookKey = '', lastHtml = '', lastKey = '', chosenFx = null, chosenT = null;
  function look() {
    var k = [S.lang, S.skin, S.accent, S.pack, S.ishape, S.istyle, S.set.text, S.set.hc, S.set.night && UI.inNight(), S.how].join('|');
    if (k !== lookKey) { lookKey = k; UI.applyLook(tv); Nav.rtl = S.lang === 'ar'; }
  }
  /* ---------- a page reload returns to the same screen ----------
     The current screen, its section and the focused item are kept for this browser tab (sessionStorage) and
     restored when the same room and patient come back. A new admission, another room or a staff screen
     starts fresh, as before. */
  var VIEW_KEYS = ['scr', 'esec', 'tsec', 'ssec', 'rcat', 'lcat', 'slot', 'cat', 'qview', 'qread', 'tvfull'];
  var restoreFx = null;
  function saveView() {
    if (!W.sessionStorage || S.scr === 'boot' || S.scr === 'setup') return;
    var v = { loc: S.loc, pkey: Data.model && Data.model.patient ? Data.model.patient.key : '', fx: Nav.fx(), t: U.now() };
    VIEW_KEYS.forEach(function (k) { v[k] = S[k]; });
    try { W.sessionStorage.setItem('lbaih.view', JSON.stringify(v)); } catch (e) { /* storage full or blocked */ }
  }
  function restoreView(m) {
    var v = null;
    try { v = JSON.parse(W.sessionStorage.getItem('lbaih.view') || 'null'); } catch (e) { v = null; }
    if (!v || v.loc !== S.loc || !m.patient.present || v.pkey !== m.patient.key || U.now() - v.t > 12 * 3600000 || !UI.avail(v.scr)) return false;
    VIEW_KEYS.forEach(function (k) { if (v[k] !== undefined) S[k] = v[k]; });
    restoreFx = v.fx || null;
    return true;
  }
  function memoKey() { return [S.scr, S.esec, S.tsec, S.lcat, S.ssec, S.rcat, S.qview, S.slot, S.cat, S.setup && S.setup.step].join(':'); }
  function render(preferFx) {
    look();
    var html;
    try { html = S.scr === 'setup' ? setupScreen() : S.scr === 'boot' ? (S.problem = S.problem || 'connecting', SC.problem()) : (SC[S.scr] || SC.home)(); }
    catch (err) { U.log('render failed', S.scr, err && err.message); if (S.scr !== 'standby' && Data.model) { S.scr = 'standby'; return render(); } S.problem = 'offline'; html = SC.problem(); }
    // Updates (a PIN digit, new whiteboard data, the minute changing) must not blink the screen:
    // identical output is not redrawn at all, and a redraw of the same screen skips the design's fade-in,
    // which plays only when the patient moves to another screen.
    var key = memoKey();
    if (html === lastHtml && host.firstChild) {
      if (!layer.kind && Nav.scope !== host) Nav.setScope(host, key, preferFx || chosenFx || null);
      chosenFx = null;
      tickClock(); liveTv(); updateBanners(); return;
    }
    var same = key === lastKey;
    lastHtml = html; lastKey = key;
    host.innerHTML = html; Compat.applyGaps(host);
    if (same && host.firstElementChild) host.firstElementChild.className += ' still';
    if (!layer.kind) Nav.setScope(host, key, preferFx || chosenFx || null);
    chosenFx = null;
    saveView();
    tickClock(); liveTv(); updateBanners();
  }
  function refresh() { render(layer.kind ? null : Nav.fx()); }
  App.render = render; App.refresh = refresh;
  function go(scr) {
    if (!UI.avail(scr)) scr = 'home';
    if (S.scr === 'relax' && scr !== 'relax') brStop();
    if (scr === 'requests') S.ssec = 'info';
    if (scr === 'faith') S.qview = false;
    if (scr === 'education') S.esec = 'rx';
    if (scr === 'livetv') S.tsec = 'live';
    S.tvfull = false; S.scene = null; S.scr = scr;
    render();
    processPlayNow(Data.model);   // media sent while the welcome or idle screen was up opens now
  }

  /* ---------- one popup layer; the most important one wins ---------- */
  var layer = { kind: null, prio: 0, id: null };
  var PRIO = { modal: 10, msg: 40, answer: 60, emerg: 90 };
  function openOv(d, kind, id) {
    if (!d) return false;
    var prio = PRIO[kind || 'modal'];
    if (layer.kind && layer.prio > prio) return false;
    closeLayer(true);
    layer = { kind: kind || 'modal', prio: prio, id: id || null };
    ov.className = 'ov on ' + d.c; ovbx.innerHTML = d.h; Compat.applyGaps(ovbx); Nav.setScope(ovbx, null, null);
    return true;
  }
  function openAnswer(a) {
    if (layer.kind && layer.prio > PRIO.answer) return false;
    closeLayer(true);
    layer = { kind: 'answer', prio: PRIO.answer, id: a.alertId };
    ans.innerHTML = UI.answerHtml(a); ans.className = 'answer on'; Compat.applyGaps(ans); Nav.setScope(ans, null, null);
    clearTimeout(App.ansT); App.ansT = setTimeout(function () { if (layer.kind === 'answer') closeLayer(); }, 60000);
    return true;
  }
  function closeLayer(silent) {
    if (!layer.kind) return;
    if (layer.kind === 'emerg' && layer.id) dismissed[layer.id] = 1;
    if (eduVideo) { try { eduVideo.pause(); } catch (e) { /* */ } eduVideo = null; }
    if (S.play && S.play.kind === 'edu') { clearInterval(S.plt); S.plt = null; S.play = null; }
    layer = { kind: null, prio: 0, id: null };
    ov.className = 'ov'; ovbx.innerHTML = ''; ans.className = 'answer'; ans.innerHTML = '';
    if (!silent) { Nav.setScope(host, memoKey(), null); updateBanners(); liveTv(); }
  }
  App.closeLayer = closeLayer;

  /* ---------- alerts ---------- */
  var seen = U.store.get('seen', {}), dismissed = {}, pendingCalls = {};
  function remember(id) { seen[id] = U.now(); U.each(seen, function (t, k) { if (U.now() - t > 3 * 86400000) delete seen[k]; }); U.store.set('seen', seen); }
  function processAlerts(m) {
    var i, a, ids = {};
    // emergencies: always shown (even after a TV restart) until dismissed; banner while still active
    for (i = 0; i < m.emergencies.length; i++) {
      a = m.emergencies[i]; ids[a.id] = 1;
      if (!dismissed[a.id] && layer.id !== a.id) openOv(OV.emerg(a.title || L('Alert', 'تنبيه'), a.message), 'emerg', a.id);
    }
    if (layer.kind === 'emerg' && layer.id && layer.id.indexOf('wm:') !== 0 && !ids[layer.id]) closeLayer();
    // ward messages from the room record: once each
    for (i = 0; i < m.messages.length; i++) { a = m.messages[i]; if (!seen['m:' + a.id]) { remember('m:' + a.id); openOv(OV.msg(a.message || a.title), 'msg', 'm:' + a.id); } }
    // calls: remember when each one disappears, in case the answered event does not arrive
    var now = {};
    for (i = 0; i < m.calls.length; i++) { now[m.calls[i].id] = m.calls[i]; if (!pendingCalls[m.calls[i].id]) pendingCalls[m.calls[i].id] = m.calls[i]; }
    U.each(pendingCalls, function (c, id) {
      if (!now[id]) {
        delete pendingCalls[id];
        setTimeout(function () { if (!answeredIds[id]) toast(L('Your call has been answered or cleared.', 'تمت الاستجابة لندائك أو إلغاؤه.', 'Votre appel a été pris en charge ou annulé.')); }, 4000);
      }
    });
    updateBanners();
  }
  var answeredIds = {};
  function onAnswered(a) {
    answeredIds[a.alertId] = 1;
    var ageMin = a.raisedAt ? (U.now() - a.raisedAt) / 60000 : 0;
    if (ageMin > CFG.alerts.answeredScreenMinutes || seen['a:' + a.alertId]) return;
    remember('a:' + a.alertId);
    if (S.scr === 'setup') return;
    openAnswer(a);
  }
  function onWardMessage(wm) {
    var key = 'wm:' + wm.id;
    if (seen[key] || S.scr === 'setup' || !(Data.model && Data.model.patient.present)) return;
    remember(key);
    if (/critical/i.test(wm.level)) openOv(OV.emerg(L('Urgent message from the ward', 'رسالة عاجلة من الجناح', tr('Urgent message from the ward')), wm.text), 'emerg', key);
    else openOv(OV.msg(wm.text), 'msg', key);
  }
  function updateBanners() {
    if (!banners) return;
    var h = '', m = Data.model, hl = Data.health();
    if (S.scr !== 'setup' && S.loc && !hl.ok) h += '<div class="lbn off">' + UI.ic('alert') + '<span>' + L('No connection to the hospital system. Information may be out of date. For help, press the red call button.', 'لا يوجد اتصال بنظام المستشفى. قد تكون المعلومات قديمة. للمساعدة اضغط زر النداء الأحمر.') + '</span></div>';
    // the MediaCare video library (education videos, relaxation media) cannot be reached
    if (S.scr !== 'setup' && S.loc && W.MediaCare && W.MediaCare.state === 'error')
      h += '<div class="lbn off">' + UI.ic('alert') + '<span>' + L('The video library is offline, so videos cannot play right now. Everything else works as normal.', 'مكتبة الفيديو غير متصلة، لذا لا يمكن تشغيل الفيديوهات الآن. كل ما عدا ذلك يعمل كالمعتاد.', 'La vidéothèque est hors ligne : les vidéos ne peuvent pas être lues pour le moment. Tout le reste fonctionne normalement.') + '</span></div>';
    if (m && m.calls.length && layer.kind !== 'answer') h += '<div class="lbn call">' + UI.ic('bell') + '<span>' + L('Your call is open', 'ندائك مفتوح', tr('Your call is open')) + ': ' + U.esc(m.calls[0].message || m.calls[0].title) + '</span></div>';
    if (m) for (var i = 0; i < m.emergencies.length; i++) if (layer.id !== m.emergencies[i].id) h += '<div class="lbn emg">' + UI.ic('alert') + '<span>' + U.esc(m.emergencies[i].title) + '</span></div>';
    if (banners.innerHTML !== h) banners.innerHTML = h;
  }

  /* ---------- admission / discharge ---------- */
  function onRoom(m, reason) {
    if (!S.loc) return;
    if (!m) { if (S.scr !== 'setup') { S.problem = reason === 'missing' ? 'missing' : 'offline'; S.scr = 'boot'; render(); } return; }
    var adm = U.store.get('admKey', '');
    if (!m.patient.present) {
      if (adm) { U.store.set('admKey', ''); clearPatient(); if (S.scr !== 'setup') { closeLayer(); S.scr = 'standby'; toast(L('Discharged · the television is empty for the next patient', 'تم الخروج · التلفزيون فارغ للمريض التالي')); } }
      else if (S.scr !== 'setup' && S.scr !== 'standby') S.scr = 'standby';
    } else if (m.patient.key !== adm) {
      U.store.set('admKey', m.patient.key); clearPatient();
      if (S.scr !== 'setup') { closeLayer(); S.scr = 'welcome'; }
    } else if (S.scr === 'boot') { if (!restoreView(m)) S.scr = 'standby'; }
    processPlayNow(m);
    if (S.scr !== 'setup') { if (restoreFx) { var rf = restoreFx; restoreFx = null; render(rf); } else refresh(); }
    processAlerts(m);
  }
  function clearPatient() {
    U.store.set('playSeen', []);
    brStop(); stopSound(); stopQuran(); UI.resetPatient(); seen = {}; dismissed = {}; U.store.set('seen', seen); Nav.memory = {}; lookKey = '';
  }

  /* ---------- "play now": media the care team sends to this TV (devices.playNowMedia) ----------
     Each item is offered once per admission, in a popup that never covers an alert, an emergency or the
     answered-call screen; if one of those is open, it waits for the next update. Watching it plays it like
     any prescribed video.
     It never opens on the beginning screens (welcome, idle, connecting): it waits there, and opens once the
     patient reaches the home screen (go() checks again on every screen change). */
  var PLAYNOW_WAIT = ['welcome', 'standby', 'boot', 'setup'];
  function processPlayNow(m) {
    if (!m || !m.patient.present || !m.playNow || !m.playNow.length || PLAYNOW_WAIT.indexOf(S.scr) >= 0) return;
    if (layer.kind && layer.prio >= PRIO.modal) return;
    var seenList = U.store.get('playSeen', []), seenMap = {}, i;
    for (i = 0; i < seenList.length; i++) seenMap[seenList[i]] = 1;
    for (i = 0; i < m.playNow.length; i++) {
      var it = UI.mediaItem(m.playNow[i]); if (!it || seenMap[it.id]) continue;
      seenList.push(it.id); U.store.set('playSeen', seenList.slice(-50));
      render(); openOv(OV.playnow(it)); return;   // one at a time; the next one comes with the next update
    }
  }

  /* ---------- live TV: the TV's own picture shows through the design's video frame ---------- */
  var lastTvRect = '';
  function holey(on) {
    var de = document.documentElement;
    tv.className = tv.className.replace(/\s*\bholey\b/g, '') + (on ? ' holey' : '');
    de.className = de.className.replace(/\s*\bholey\b/g, '') + (on ? ' holey' : '');
  }
  // Two sources of live TV, both shown through a hole in the page at the design's picture frame:
  //   'stream' - the channel's internet stream (HLS) in the #strm video layer: any LG TV, any browser
  //   'tuner'  - the LG Pro:Centric tuner (IDCAP), drawn by the TV's own video plane
  var tvMode = null;
  function liveMode(c) { return c && c.stream && S.strmFail !== c.n ? 'stream' : (LG.hasTuner() && !(c && c.stream) ? 'tuner' : null); }
  // Each redraw slides the screen in (css .scr.on: 5px over .3s), so the picture is placed again once that ends:
  // on the animation's end event, and after a short wait for TVs that do not send it.
  var tvSettleT = null;
  function tvSettle() { clearTimeout(tvSettleT); tvSettleT = null; lastTvRect = ''; liveTv(true); }
  function liveTv(settled) {
    var onTv = S.scr === 'livetv' && S.tsec !== 'movies' && !layer.kind, c = UI.chByN(S.ch), mode = liveMode(c);
    if (!settled && onTv && mode) { clearTimeout(tvSettleT); tvSettleT = setTimeout(tvSettle, 380); }
    S.live = !!mode;
    if (!onTv || !mode) {
      // leaving TV (or nothing to show): stop the picture so its sound does not play under other screens.
      // An internet channel is only paused for a while, so coming back (or closing a popup) is instant.
      if (/\bholey\b/.test(tv.className)) holey(false);
      if (tvMode === 'tuner') LG.stopChannel();
      if (tvMode === 'stream') parkStream();
      tvMode = null; lastTvRect = '';
      return;
    }
    var pic = host.querySelector('.tvv .pic'); if (!pic) return;
    if (tvMode !== mode) {
      if (tvMode === 'tuner') LG.stopChannel();
      if (tvMode === 'stream') stopStream();
      if (mode === 'tuner') LG.replayChannel();
      tvMode = mode; lastTvRect = '';
    }
    if (!/\bholey\b/.test(tv.className)) holey(true);
    // the picture fills the whole frame, its edge included (the frame's border is hidden while a channel shows)
    var tr0 = tv.getBoundingClientRect(), r = pic.parentNode.getBoundingClientRect(), sc = tr0.width / 1920;
    // positions inside #tv's border (its green top bar), where the page layer (#tvbg) and the video are placed
    var ox = tr0.left + (tv.clientLeft || 0) * sc, oy = tr0.top + (tv.clientTop || 0) * sc;
    var x1 = Math.round((r.left - ox) / sc), y1 = Math.round((r.top - oy) / sc), x2 = Math.round((r.right - ox) / sc), y2 = Math.round((r.bottom - oy) / sc);
    // the page background, minus a hole where the picture goes (works in old Chromium via -webkit-clip-path).
    // The hole has the frame's rounded corners, so the picture's square corners never show outside the frame
    // or its focus ring. polygon() only takes points, so each corner is drawn as a short run of points on the arc.
    var frame = pic.parentNode, cs = W.getComputedStyle ? W.getComputedStyle(frame) : null;
    var ratio = frame.offsetWidth ? r.width / frame.offsetWidth : 1;   // on-screen pixels per layout pixel (the page may be scaled to the TV)
    var rad = cs ? (parseFloat(cs.borderTopLeftRadius) || 0) * ratio / sc : 0;
    rad = Math.min(rad, (x2 - x1) / 2, (y2 - y1) / 2);
    var pts = [], N = 8;
    function arc(cx, cy, a0, a1) { for (var k = 0; k <= N; k++) { var t = (a0 + (a1 - a0) * k / N) * Math.PI / 180; pts.push(Math.round((cx + rad * Math.cos(t)) * 10) / 10 + 'px ' + Math.round((cy + rad * Math.sin(t)) * 10) / 10 + 'px'); } }
    if (rad >= 1) {   // round the hole the same way round as the square one below: down the left side, along the bottom, up the right, back along the top
      pts.push(x1 + 'px ' + (Math.round((y1 + rad) * 10) / 10) + 'px');
      arc(x1 + rad, y2 - rad, 180, 90); arc(x2 - rad, y2 - rad, 90, 0); arc(x2 - rad, y1 + rad, 360, 270); arc(x1 + rad, y1 + rad, 270, 180);
    } else pts = [x1 + 'px ' + y1 + 'px', x1 + 'px ' + y2 + 'px', x2 + 'px ' + y2 + 'px', x2 + 'px ' + y1 + 'px', x1 + 'px ' + y1 + 'px'];
    var yIn = rad >= 1 ? Math.round((y1 + rad) * 10) / 10 : y1;
    var poly = 'polygon(0 0,1920px 0,1920px 1080px,0 1080px,0 ' + yIn + 'px,' + pts.join(',') + ',0 ' + yIn + 'px)';
    bgl.style.webkitClipPath = poly; bgl.style.clipPath = poly;
    if (mode === 'stream') {
      var v = strmEl(); v.style.left = x1 + 'px'; v.style.top = y1 + 'px'; v.style.width = (x2 - x1) + 'px'; v.style.height = (y2 - y1) + 'px'; v.style.display = 'block';
      if (strmSrc !== c.stream) startStream(c); else if (parked) resumeStream();
      return;
    }
    var key = [r.left, r.top, r.width, r.height].join(',');
    if (key !== lastTvRect) { lastTvRect = key; if (S.tvfull) LG.videoFull(); else LG.videoRect(r); }
  }

  /* ---------- internet live channels (HLS) ----------
     Fast start:
     - hls.js is used wherever the TV or browser supports it (LG webOS TVs do): it starts on a light version of
       the channel and moves up to full quality as the picture plays, instead of waiting for a heavy one first.
       The TV's own player is used when hls.js is not ready yet or cannot play the channel.
     - hls.js is loaded in the background soon after start-up, so the first channel does not wait for it.
     - leaving Live TV (or a popup over it) only pauses the channel for PARK_MS; coming back resumes at the live
       point without starting over. After that it is stopped, so idle TVs do not use the hospital's internet. */
  var strm = null, strmSrc = '', hlsObj = null, hlsLoading = false, hlsWaiters = [], parked = false, parkT = null, strmNative = {};
  var PARK_MS = 90000;
  var HLS_FAST = { capLevelToPlayerSize: true, startLevel: 0, testBandwidth: false, startFragPrefetch: true,
    maxBufferLength: 12, backBufferLength: 10, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2, fragLoadingMaxRetry: 3 };
  function strmEl() { if (!strm) strm = document.getElementById('strm'); return strm; }
  function loadHls(cb) {
    if (W.Hls) { if (cb) cb(); return; }
    if (cb) hlsWaiters.push(cb);
    if (hlsLoading) return;
    hlsLoading = true;
    var s = document.createElement('script'); s.src = 'lib/hls.min.js';
    function done() { hlsLoading = false; var w = hlsWaiters; hlsWaiters = []; for (var i = 0; i < w.length; i++) w[i](); }
    s.onload = done; s.onerror = done;
    document.body.appendChild(s);
  }
  App.preloadHls = function () { loadHls(null); };
  function stopStream() {
    var v = strmEl(); strmSrc = ''; parked = false; clearTimeout(parkT);
    if (hlsObj) { try { hlsObj.destroy(); } catch (e) { /* */ } hlsObj = null; }
    v.style.display = 'none';
    try { v.pause(); } catch (e) { /* */ }
    v.removeAttribute('src'); try { v.load(); } catch (e) { /* */ }
  }
  function parkStream() {
    var v = strmEl();
    if (!strmSrc) { v.style.display = 'none'; return; }
    if (parked) return;
    parked = true; v.style.display = 'none';
    try { v.pause(); } catch (e) { /* */ }
    if (hlsObj) { try { hlsObj.stopLoad(); } catch (e) { /* */ } }
    clearTimeout(parkT); parkT = setTimeout(stopStream, PARK_MS);
  }
  function resumeStream() {
    var v = strmEl(); parked = false; clearTimeout(parkT);
    if (hlsObj) { try { hlsObj.startLoad(-1); } catch (e) { /* */ } }   // -1: from the live point, not where it paused
    else { try { if (v.seekable && v.seekable.length) v.currentTime = Math.max(0, v.seekable.end(v.seekable.length - 1) - 4); } catch (e) { /* */ } }
    playIt(v);
  }
  function streamFailed(c) {
    if (!c || strmSrc !== c.stream) return;
    // hls.js could not play it: try the TV's own player once before giving up on the channel
    var v = strmEl();
    if (hlsObj && !strmNative[c.n] && v.canPlayType && v.canPlayType('application/vnd.apple.mpegurl')) { strmNative[c.n] = 1; U.log('stream: hls.js failed, trying the TV player', c.n); startStream(c); return; }
    stopStream(); S.strmFail = c.n; S.strmBad = S.strmBad || {}; S.strmBad[c.n] = 1;
    toast(L('This channel cannot be shown right now. Please try another channel.', 'لا يمكن عرض هذه القناة الآن. جرّب قناة أخرى.', 'Cette chaîne ne peut pas être affichée pour le moment. Essayez-en une autre.'), 'warn', 5000);
    refresh();
  }
  function playIt(v) {
    try {
      var p = v.play();
      // browsers may block sound until the viewer interacts: play muted rather than not at all
      if (p && p.then) p.then(null, function () { v.muted = true; try { v.play(); } catch (e) { /* */ } });
    } catch (e) { /* */ }
  }
  // HD off: no higher than 480p (hls.js only; the TV's own player and the tuner choose for themselves)
  function applyQuality() {
    if (!hlsObj || !hlsObj.levels || !hlsObj.levels.length) return false;
    var cap = -1;
    if (S.set.hd === false) { cap = 0; for (var i = 0; i < hlsObj.levels.length; i++) if ((hlsObj.levels[i].height || 0) <= 480) cap = i; }
    try { hlsObj.autoLevelCapping = cap; } catch (e) { return false; }
    return true;
  }
  // subtitles on an internet channel, in the patient's language when the channel has it
  function streamSubs() {
    var on = !!S.set.subs, want = { en: ['en', 'eng'], ar: ['ar', 'ara'], fr: ['fr', 'fra', 'fre'] }[S.lang] || ['en'], i, pick = -1;
    function lang(t) { return String(t.lang || t.language || '').toLowerCase().slice(0, 3); }
    if (hlsObj) {
      var tr = hlsObj.subtitleTracks || []; if (!tr.length) return false;
      for (i = 0; i < tr.length && pick < 0; i++) if (want.indexOf(lang(tr[i])) >= 0 || want.indexOf(lang(tr[i]).slice(0, 2)) >= 0) pick = i;
      try { hlsObj.subtitleDisplay = on; hlsObj.subtitleTrack = on ? (pick < 0 ? 0 : pick) : -1; } catch (e) { return false; }
      return true;
    }
    var tt = strmEl().textTracks; if (!tt || !tt.length) return false;
    for (i = 0; i < tt.length; i++) if (pick < 0 && (want.indexOf(lang(tt[i])) >= 0 || want.indexOf(lang(tt[i]).slice(0, 2)) >= 0)) pick = i;
    if (pick < 0) pick = 0;
    for (i = 0; i < tt.length; i++) tt[i].mode = on && i === pick ? 'showing' : 'disabled';
    return true;
  }
  function startStream(c) {
    var v = strmEl(), url = c.stream, native = !!(v.canPlayType && v.canPlayType('application/vnd.apple.mpegurl'));
    if (hlsObj) { try { hlsObj.destroy(); } catch (e) { /* */ } hlsObj = null; }
    parked = false; clearTimeout(parkT);
    strmSrc = url; v.muted = false;
    v.onerror = function () { if (!hlsObj) streamFailed(c); };   // hls.js reports its own errors
    function withNative() { v.removeAttribute('src'); v.src = url; playIt(v); }
    function withHls() {
      if (strmSrc !== url) return;
      v.removeAttribute('src');
      hlsObj = new W.Hls(HLS_FAST);
      hlsObj.on(W.Hls.Events.ERROR, function (ev, d) { if (d && d.fatal) streamFailed(c); });
      hlsObj.on(W.Hls.Events.MANIFEST_PARSED, function () { applyQuality(); if (!parked) playIt(v); });
      hlsObj.on(W.Hls.Events.SUBTITLE_TRACKS_UPDATED, function () { if (S.set.subs) streamSubs(); });
      hlsObj.attachMedia(v); hlsObj.loadSource(url);
    }
    var hlsOk = W.Hls && W.Hls.isSupported() && !strmNative[c.n];
    if (hlsOk) { withHls(); return; }
    if (native) { withNative(); return; }             // the TV's own player: hls.js not loaded yet, or it could not play this channel
    loadHls(function () { if (strmSrc !== url) return; if (W.Hls && W.Hls.isSupported()) withHls(); else streamFailed(c); });
  }
  function syncChannel() {
    LG.refreshCurrent(function (cur) {
      var c = LG.matchChannel(C.CH, cur);
      if (c && c.n !== S.ch) { S.ch = c.n; UI.savePatient(); }
      LG.programInfo(function (pi) {
        S.prog = null;
        if (pi && pi.currentProgram && pi.currentProgram.title) {
          function mins(p) { var st = p.startTime || {}; return (+st.hour || 0) * 60 + (+st.minute || 0); }
          var cs = mins(pi.currentProgram), ns = pi.nextProgram ? mins(pi.nextProgram) : cs + 30;
          S.prog = { ch: S.ch, cur: { title: pi.currentProgram.title, s: cs, e: cs + Math.round((+pi.currentProgram.lengthInSeconds || 1800) / 60) },
            next: pi.nextProgram ? { title: pi.nextProgram.title, s: ns } : null };
        }
        if (S.scr === 'livetv' || S.scr === 'home') refresh();
      });
    });
  }
  function tune(n, quiet) {
    var c = UI.chByN(n); if (!c) return;
    S.ch = n; UI.savePatient();
    if (c.stream) {   // internet channel: liveTv() (after the redraw) switches the stream
      if (S.strmFail === c.n) S.strmFail = null;
      if (S.strmBad) delete S.strmBad[c.n];   // choosing it again retries
      if (S.scr !== 'livetv') go('livetv'); else refresh();
      toast(L('Now watching ' + c.name + ' · channel ' + c.n, 'تشاهد الآن ' + c.name + ' · قناة ' + c.n, 'Vous regardez ' + c.name + ' · chaîne ' + c.n));
      return;
    }
    if (!LG.hasTuner()) {
      if (!quiet) openOv(OV.tvinfo(c));
      refresh(); return;
    }
    LG.tune(c, function (ok) {
      if (ok) { toast(L('Now watching ' + c.name + ' · channel ' + c.n, 'تشاهد الآن ' + c.name + ' · قناة ' + c.n, 'Vous regardez ' + c.name + ' · chaîne ' + c.n)); setTimeout(syncChannel, 1500); }
      else toast(L('That channel could not be tuned. Please try another, or ask a member of staff.', 'تعذّر ضبط هذه القناة. جرّب قناة أخرى أو اسأل أحد الموظفين.', 'Impossible d’afficher cette chaîne. Essayez-en une autre ou demandez au personnel.'), 'warn');
      refresh();
    });
  }
  App.tune = tune;
  var digits = '', digitT, prevCh = null;
  function numberKey(d) {
    digits += d; clearTimeout(digitT);
    toast(L('Channel ', 'قناة ', 'Chaîne ') + digits);
    digitT = setTimeout(function () { var n = +digits; digits = ''; if (UI.chByN(n) && UI.chByN(n).n === n) { prevCh = S.ch; tune(n); } else toast(L('No channel ', 'لا توجد قناة ', 'Aucune chaîne ') + n, 'warn'); }, 1500);
  }
  function stepChannel(dir) { var ls = UI.tvList(), ix = 0; if (!ls.length) return; for (var i = 0; i < ls.length; i++) if (ls[i].n === S.ch) ix = i; prevCh = S.ch; tune(ls[(ix + dir + ls.length) % ls.length].n, true); }

  /* ---------- toast (design) and prayer reminders ---------- */
  var tstT;
  function toast(msg, kind, ms) {
    tst.className = 'toast on' + (kind ? ' ' + kind : '');
    tst.innerHTML = '<span class="td"></span><span>' + msg + '</span>';
    clearTimeout(tstT); tstT = setTimeout(function () { tst.className = 'toast'; }, ms || 3600);
  }
  App.toast = toast;
  var reminded = {};
  function checkReminders() {
    if (!Data.model || !Data.model.patient.present) return;
    var list = W.Prayer.today().list, now = U.now(), before = CFG.behaviour.prayerReminderMinutes * 60000;
    for (var i = 0; i < list.length; i++) if (S.notify[i] && now >= list[i].ms - before && now < list[i].ms && !reminded[list[i].ms]) {
      reminded[list[i].ms] = 1;
      toast(L(UI.PNAME[i][0] + ' at ', UI.PNAME[i][1] + ' الساعة ', UI.PNAME[i][0] + ' à ') + '<span class="ltr">' + list[i].hm + '</span>', '', Math.min(5 * 60000, list[i].ms - now));
    }
  }

  /* ---------- relax: breathing and sounds ---------- */
  var brT = null;
  function brPaint(change) {
    var c = host.querySelector('.brc'); if (!c) return;
    var ph = UI.brSeq()[S.br.i];
    if (change) {
      if (ph[0] !== 'hold') S.br.sc = ph[0] === 'in' ? 1 : 0.55;
      c.style.webkitTransitionDuration = ph[1] + 's'; c.style.transitionDuration = ph[1] + 's';
      c.style.webkitTransform = 'scale(' + S.br.sc + ')'; c.style.transform = 'scale(' + S.br.sc + ')';
      var p = c.querySelector('.brp'), inv = 'scale(' + (1 / S.br.sc).toFixed(3) + ')';
      if (p) { p.style.webkitTransform = inv; p.style.transform = inv; }
    }
    c.querySelector('.brp').textContent = UI.brLabel(ph[0]); c.querySelector('.brn').textContent = S.br.t;
    var n = host.querySelector('.brcount'); if (n) n.textContent = S.br.n;
  }
  function brStop() { if (brT) { clearInterval(brT); brT = null; } S.br.on = false; S.br.sc = 0.55; }
  function brStart() {
    brStop(); S.br.on = true; S.br.i = 0; S.br.n = 0; S.br.t = UI.brSeq()[0][1]; refresh(); setTimeout(function () { brPaint(true); }, 30);
    brT = setInterval(function () {
      if (!host.querySelector('.brc')) { brStop(); return; }
      S.br.t--;
      if (S.br.t <= 0) { var q = UI.brSeq(); S.br.i = (S.br.i + 1) % q.length; if (S.br.i === 0) S.br.n++; S.br.t = q[S.br.i][1]; brPaint(true); } else brPaint(false);
    }, 1000);
  }
  var audio = null;
  function stopSound() { if (audio) { try { audio.pause(); } catch (e) { /* */ } audio = null; } S.snd = null; }
  var qAudio = null, qT = null;
  function stopQuran() { if (qAudio) { try { qAudio.pause(); } catch (e) { /* */ } qAudio = null; } clearInterval(qT); qT = null; S.play = S.play && S.play.kind === 'sur' ? null : S.play; }
  function startSur(n) {
    stopQuran(); S.qread = n; S.qview = true; S.qdone = null; S.qverse = null;
    var url = C.QAUDIO[n];
    if (!url) { render('vv-0'); return; }
    try { qAudio = new W.Audio(url); qAudio.play(); } catch (e) { toast(L('Recitation audio is not set up on this TV.', 'صوت التلاوة غير مُعدّ على هذا التلفاز.'), 'warn'); return; }
    S.play = { kind: 'sur', id: n, pct: 0, on: true };
    qT = setInterval(function () {
      if (!qAudio || !S.play) return;
      if (qAudio.ended) { S.qdone = S.play.id; stopQuran(); if (S.scr === 'faith') render(); return; }
      if (!qAudio.duration) return;
      S.play.pct = Math.min(100, qAudio.currentTime / qAudio.duration * 100);
      var b = host.querySelector('.fpbar i'); if (b) b.style.width = S.play.pct + '%';
      // the verse highlight follows the recitation only where the whole surah is shown (opening verses only: no highlight)
      var q = C.QV[S.play.id], cur = q.part ? -1 : Math.min(q.v.length - 1, Math.floor(S.play.pct / 100 * q.v.length)), rows = host.querySelectorAll('.fqv .qv');
      for (var i = 0; i < rows.length; i++) { rows[i].className = rows[i].className.replace(/\s*\b(on|past)\b/g, '') + (i === cur ? ' on' : i < cur ? ' past' : ''); }
      var box = host.querySelector('.fqv'), on = box && box.querySelector('.qv.on'); if (box && on) box.scrollTop = Math.max(0, on.offsetTop - box.clientHeight / 3);
    }, 400);
    render('qr-play');
  }

  /* ---------- education player ---------- */
  var eduVideo = null;
  function startEdu(id) {
    S.play = { kind: 'edu', id: id, pct: S.edu[id] >= 100 ? 0 : (S.edu[id] || 0), on: false, cur: 0, dur: 0, state: 'loading', why: '' };
    if (!openOv(OV.player())) { S.play = null; return; }   // the video is no longer in the library
    eduVideo = ovbx.querySelector('#eduvid');
    if (!eduVideo) { S.play.state = 'nofile'; paintPlayer(); return; }
    var v = eduVideo, it = UI.eduItem ? null : null;
    v.addEventListener('loadedmetadata', function () {
      if (!S.play) return;
      S.play.dur = v.duration || 0;
      // remember the length, so the video's card can show it ("3 min")
      if (v.duration && isFinite(v.duration)) { var d = U.store.get('durations', {}) || {}; d[UI.hashStr(UI.fileOf(UI.eduItem(id)) || id)] = Math.round(v.duration); U.store.set('durations', d); }
      if (S.play.pct > 0 && S.play.pct < 100) v.currentTime = v.duration * S.play.pct / 100;
      paintPlayer();
    });
    v.addEventListener('timeupdate', function () {
      if (!v.duration || !S.play) return;
      var p = Math.round(v.currentTime / v.duration * 100); S.play.pct = p; S.play.cur = v.currentTime;
      if (p > (S.edu[id] || 0)) { S.edu[id] = p; UI.savePatient(); }
      paintPlayer();
    });
    v.addEventListener('waiting', function () { if (S.play && S.play.state !== 'error') { S.play.state = 'loading'; paintPlayer(); } });
    v.addEventListener('playing', function () { if (S.play) { S.play.state = 'playing'; S.play.on = true; paintPlayer(); } });
    v.addEventListener('pause', function () { if (S.play && S.play.state !== 'error') { S.play.on = false; S.play.state = v.ended ? 'ended' : 'paused'; paintPlayer(); } });
    v.addEventListener('ended', function () {
      S.edu[id] = 100; UI.savePatient(); if (S.play) { S.play.on = false; S.play.pct = 100; S.play.state = 'ended'; } paintPlayer();
      var fin = UI.eduItem(id);
      toast(fin && fin.movie ? L('Finished', 'انتهى', 'Terminé') : L('Finished · your nurse can see it', 'اكتمل · يمكن لممرضك رؤيته', 'Terminée · votre infirmière peut le voir'));
    });
    // with several sources the device tries each in turn; it has failed only when none of them can play
    v.addEventListener('error', function () { setTimeout(function () { if (S.play && (v.error || v.networkState === 3)) { S.play.state = 'error'; S.play.on = false; paintPlayer(); } }, 50); }, true);
    playEdu();
    paintPlayer();
  }
  // A server that is switched off never answers, so the video would wait for ever: give up after 12 seconds.
  // When the library is already known to be offline, say so at once.
  var eduWatch = null;
  function playEdu() {
    var v = eduVideo; if (!v || !S.play) return;
    S.play.state = 'loading';
    clearTimeout(eduWatch);
    var it = UI.eduItem(S.play.id), src = it ? (typeof it.url === 'string' ? it.url : (it.url[0] || [])[0]) || '' : '';
    var mcHost = CFG.mediacare && CFG.mediacare.url ? CFG.mediacare.url.replace(/^(https?:\/\/[^\/]+).*$/i, '$1') : '';
    if (W.MediaCare && W.MediaCare.state === 'error' && mcHost && src.indexOf(mcHost) === 0) { S.play.state = 'error'; S.play.on = false; paintPlayer(); return; }
    var playId = S.play.id;
    eduWatch = setTimeout(function () { if (S.play && S.play.id === playId && S.play.state === 'loading' && v.readyState < 2) { try { v.pause(); } catch (e) { /* */ } S.play.state = 'error'; S.play.on = false; paintPlayer(); } }, 12000);
    try { var pp = v.play(); S.play.on = true; if (pp && pp.then) pp.then(null, function () { if (S.play && S.play.state !== 'error') { S.play.on = false; S.play.state = 'paused'; paintPlayer(); } }); } catch (e) { /* */ }
  }
  function mmss(s) { s = Math.max(0, Math.floor(s || 0)); var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  // why a video cannot play, in plain words
  function whyNot() {
    var it = S.play && UI.eduItem(S.play.id), u = it ? (typeof it.url === 'string' ? it.url : (it.url[0] || [])[0]) || '' : '';
    var mc = CFG.mediacare && CFG.mediacare.url ? CFG.mediacare.url.replace(/^(https?:\/\/[^\/]+).*$/i, '$1') : '';
    if (W.MediaCare && W.MediaCare.state === 'error' && mc && u.indexOf(mc) === 0)
      return L('The video library is offline. This video will play when it is back.', 'مكتبة الفيديو غير متصلة. سيعمل هذا الفيديو عند عودتها.', 'La vidéothèque est hors ligne. Cette vidéo sera lisible à son retour.');
    return L('This video file could not be opened on this TV. Your care team can check it.', 'تعذّر فتح ملف الفيديو على هذا التلفاز. يمكن لفريق رعايتك التحقق منه.', 'Ce fichier vidéo n’a pas pu être ouvert sur cette télé. Votre équipe soignante peut le vérifier.');
  }
  function paintPlayer() {
    var p = S.play; if (!p) return;
    var bar = ovbx.querySelector('#eduprog'), tm = ovbx.querySelector('#edutime'), st = ovbx.querySelector('#edust'), btnP = ovbx.querySelector('[data-act="toggleplay"],[data-act="retryplay"]');
    var load = ovbx.querySelector('#eduload'), msg = ovbx.querySelector('#edumsg'), po = ovbx.querySelector('#edupo'), frame = ovbx.querySelector('.thv');
    if (bar) bar.style.width = p.pct + '%';
    if (tm) tm.textContent = p.dur ? mmss(p.cur) + ' / ' + mmss(p.dur) : mmss(p.cur);
    var err = p.state === 'error' || p.state === 'nofile';
    if (frame) frame.className = 'thv' + (err ? ' err' : '') + (p.state === 'playing' ? ' on' : '');
    if (load) load.style.display = p.state === 'loading' ? 'block' : 'none';
    if (po) po.style.display = p.state === 'playing' || (p.cur > 0 && !err) ? 'none' : '';
    if (msg) {
      var text = err ? (p.state === 'nofile' ? L('This video has no file to play yet.', 'لا يوجد ملف لهذا الفيديو بعد.', 'Cette vidéo n’a pas encore de fichier.') : whyNot()) : '';
      if (msg.getAttribute('data-t') !== text) { msg.setAttribute('data-t', text); msg.innerHTML = text ? UI.ic('alert') + '<span>' + U.esc(text) + '</span>' : ''; }
    }
    if (st) st.textContent = err ? L('Not playing', 'لا يعمل', 'Pas en lecture') : p.state === 'loading' ? L('Loading…', 'جارٍ التحميل…', 'Chargement…') : p.state === 'ended' || p.pct >= 100 ? L('Finished', 'مكتمل', 'Terminée') : p.on ? L('Playing', 'قيد التشغيل', 'En lecture') : L('Paused', 'متوقف مؤقتاً', 'En pause');
    if (btnP) {
      var want = err ? 'retryplay' : 'toggleplay', label = err ? L('Try again', 'حاول مرة أخرى', 'Réessayer') : (p.state === 'ended' || p.pct >= 100) ? L('Watch again', 'أعد المشاهدة', 'Revoir') : p.on ? L('Pause', 'إيقاف مؤقت', 'Pause') : L('Play', 'تشغيل', 'Lecture');
      if (btnP.getAttribute('data-act') !== want) btnP.setAttribute('data-act', want);
      if (btnP.textContent !== label) btnP.textContent = label;
    }
  }

  /* ---------- actions (design: act) ---------- */
  function act(el) {
    if (el.hasAttribute && el.hasAttribute('data-close')) { closeLayer(); return; }
    var a = el.getAttribute('data-act'); if (!a) return;
    var p = a.split(':'), cmd = p[0], arg = p[1], arg2 = p[2], fx = el.getAttribute('data-fx');
    chosenFx = fx;   // after the redraw, focus stays on what was chosen if it is still there
    clearTimeout(chosenT); chosenT = setTimeout(function () { chosenFx = null; }, 1000);
    switch (cmd) {
      case 'noop': return;
      case 'go': go(arg); return;
      case 'tvfull': S.tvfull = !S.tvfull; render(S.tvfull ? null : 'tv-pic'); return;
      case 'ch': prevCh = S.ch; tune(+arg); return;
      case 'setlang': S.lang = arg; UI.savePatient(); render(fx); if (S.set.subs) LG.subtitles(true, S.lang);
        toast(L('Screen language: English', 'لغة الشاشة: العربية', 'Langue de l’écran : français')); return;
      case 'ov':
        if (arg === 'team') openOv(OV.team(+arg2)); else if (arg === 'day') openOv(OV.day(+arg2)); else if (arg === 'appt') openOv(OV.appt());
        else if (arg === 'mood') openOv(OV.mood()); else if (arg === 'link') openOv(OV.link()); else if (arg === 'pair') openOv(OV.pair());
        return;
      case 'mood': sendMood(+arg); return;
      case 'slot': S.slot = arg; S.cat = 0; render(fx); return;
      case 'cat': S.cat = +arg; render(fx); return;
      case 'item':
        var sl = UI.slotById(S.slot), it = UI.findItem(sl.m, arg); if (!it) return;
        var c = UI.cart(sl.id); if (c[arg]) delete c[arg]; else c[arg] = { en: it.en, ar: it.ar };
        UI.savePatient(); refresh(); return;
      case 'clearpicks': S.carts[S.slot] = {}; UI.savePatient(); render(); return;
      case 'ssec': S.ssec = arg; render(); return;
      case 'fb': var f = arg.split('.'); S.fb[f[0]] = +f[1]; UI.savePatient(); refresh(); return;
      case 'fbc': S.fbc[arg] = !S.fbc[arg]; UI.savePatient(); refresh(); return;
      case 'fbsend': sendFeedback(); return;
      case 'fbagain': S.fb = {}; S.fbc = {}; S.fbSent = false; UI.savePatient(); render(); return;
      case 'esec': S.esec = arg; render(); return;
      case 'tsec': S.tsec = arg; S.tvfull = false; render(arg === 'live' ? 'tv-mov' : null); return;
      case 'lcat': S.lcat = arg; render(fx); return;
      case 'play': startEdu(arg); return;
      case 'seek':
        if (!S.play || !eduVideo || !eduVideo.duration) return;
        eduVideo.currentTime = Math.max(0, Math.min(eduVideo.duration - 0.5, eduVideo.currentTime + (+arg || 0))); paintPlayer(); return;
      case 'retryplay':
        if (!S.play || !eduVideo) return;
        S.play.state = 'loading'; paintPlayer();
        if (W.MediaCare && W.MediaCare.state === 'error') W.MediaCare.load();   // check the library again too
        try { eduVideo.load(); } catch (e) { /* */ } playEdu(); return;
      case 'toggleplay':
        if (!S.play || !eduVideo) return;
        if (eduVideo.paused || eduVideo.ended) { if (eduVideo.ended || S.play.pct >= 100) eduVideo.currentTime = 0; eduVideo.play(); S.play.on = true; } else { eduVideo.pause(); S.play.on = false; }
        paintPlayer(); return;
      case 'markwatched': if (!S.play) return; S.edu[S.play.id] = 100; S.play.pct = 100; S.play.on = false; if (eduVideo) eduVideo.pause(); UI.savePatient(); paintPlayer();
        toast(L('Marked as watched', 'تم التعليم كمشاهد')); return;
      case 'rcat': if (arg !== 'breathe') brStop(); S.rcat = arg; render(); return;
      case 'brp': S.br.pat = arg; brStop(); refresh(); return;
      case 'brgo': if (S.br.on) { brStop(); refresh(); } else brStart(); return;
      case 'snd':
        var snd = UI.sndById(arg);
        if (S.snd === arg) { stopSound(); refresh(); return; }
        if (!snd || !snd[5]) { toast(L('This sound is not available on this TV yet.', 'هذا الصوت غير متوفر على هذا التلفاز بعد.'), 'warn'); return; }
        stopSound(); try { audio = new W.Audio(snd[5]); audio.loop = !snd[7]; audio.onended = function () { if (S.snd === arg) { stopSound(); refresh(); } }; audio.play(); S.snd = arg; } catch (e) { audio = null; }
        if (S.snd) toast(L('Playing ', 'يعمل الآن ', 'Lecture : ') + UI.sndName(S.snd) + (snd[6] ? '<br><small style="opacity:.75">' + U.esc(snd[6]) + '</small>' : ''), '', 5000); refresh(); return;
      case 'scene': if (arg === 'off') { var last = S.scene; S.scene = null; render('sc-' + last); } else { brStop(); S.scene = arg; render(); } return;
      case 'cf':
        if (arg === 'skin') S.skin = arg2; else if (arg === 'ishape') S.ishape = arg2; else if (arg === 'istyle') S.istyle = arg2; else if (arg === 'text') S.set.text = arg2;
        UI.savePatient(); render(fx); return;
      case 'accent': S.accent = arg === 'def' ? '' : arg; UI.savePatient(); render(fx); return;
      case 'profile': var pf = UI.setProfile(arg); UI.savePatient(); render(fx); if (pf) toast(L('Profile: ' + pf[1], 'الملف: ' + pf[2], 'Profil : ' + tr(pf[1]))); return;
      case 'tgl':
        if (arg === 'hd') {   // picture quality on Live TV: HD (on unless turned off) or standard
          S.set.hd = S.set.hd === false; UI.savePatient(); render(fx);
          var qok = applyQuality();
          toast(!qok ? L('Picture quality cannot be changed on this channel.', 'لا يمكن تغيير جودة الصورة في هذه القناة.', 'La qualité d’image ne peut pas être modifiée sur cette chaîne.')
            : S.set.hd ? L('HD picture', 'صورة عالية الدقة', 'Image HD') : L('Standard picture · uses less of the hospital internet', 'صورة عادية · استهلاك أقل للإنترنت', 'Image standard · utilise moins Internet'), qok ? null : 'warn');
          return;
        }
        S.set[arg] = !S.set[arg]; UI.savePatient(); render(fx);
        // switches whose effect is not visible at once say what they did
        if (arg === 'night') {
          var ns = CFG.behaviour.nightStart, ne = CFG.behaviour.nightEnd;
          toast(!S.set.night ? L('Night dimming off', 'تم إيقاف تخفيف الإضاءة ليلاً', 'Atténuation de nuit désactivée')
            : UI.inNight() ? L('Screen dimmed for the night, until ' + ne, 'تم تخفيف إضاءة الشاشة حتى ' + ne, 'Écran atténué pour la nuit, jusqu’à ' + ne)
            : L('Night dimming on · the screen dims at ' + ns, 'تخفيف الإضاءة مفعّل · تبدأ الساعة ' + ns, 'Atténuation activée · l’écran s’atténue à ' + ns));
        }
        if (arg === 'subs' && S.scr === 'settings') toast(S.set.subs ? L('Subtitles on · shown on TV channels that have them', 'الترجمة مفعّلة · تظهر في القنوات التي توفرها', 'Sous-titres activés · sur les chaînes qui en ont')
          : L('Subtitles off', 'تم إيقاف الترجمة النصية', 'Sous-titres désactivés'));
        if (arg === 'subs' && tvMode === 'stream') { if (!streamSubs() && S.set.subs) toast(L('This channel has no subtitles.', 'لا توجد ترجمة نصية لهذه القناة.', 'Cette chaîne n’a pas de sous-titres.'), 'warn'); return; }
        if (arg === 'subs') LG.subtitles(S.set.subs, S.lang, function (ok) { if (!ok && S.set.subs && LG.hasTuner()) toast(L('This channel has no subtitles.', 'لا توجد ترجمة نصية لهذه القناة.', 'Cette chaîne n’a pas de sous-titres.'), 'warn'); });
        return;
      case 'notify': S.notify[arg] = !S.notify[arg]; UI.savePatient();
        toast(S.notify[arg] ? L(UI.PNAME[+arg][0] + ' reminder on', UI.PNAME[+arg][1] + ' — التذكير مفعّل', 'Rappel ' + UI.PNAME[+arg][0] + ' activé') : L(UI.PNAME[+arg][0] + ' reminder off', UI.PNAME[+arg][1] + ' — التذكير متوقف', 'Rappel ' + UI.PNAME[+arg][0] + ' désactivé'));
        refresh(); return;
      case 'sur':
        var sid = +arg, same = !!(S.play && S.play.kind === 'sur' && S.play.id === sid);
        if (same && S.qview) { stopQuran(); render('qr-play'); } else if (same) { S.qview = true; S.qread = sid; render('qr-play'); } else startSur(sid);
        return;
      case 'verse': S.qverse = +arg; refresh(); return;
      case 'qread': if (S.play && S.play.kind === 'sur') S.qread = S.play.id; if (!S.qread) return; S.qview = true; render('qr-play'); return;
      case 'qclose': S.qview = false; render('su-' + (S.qread || 1)); return;
      case 'qsz': S.qsz = +arg; UI.savePatient(); refresh(); return;
      case 'qtr': S.qtr = arg; UI.savePatient(); refresh(); return;
      case 'stop': stopQuran(); render(); return;
      /* staff setup */
      case 'kp': setupKey(arg); return;
      case 'setupcancel': closeSetup(); return;
      case 'resettv': openReset(); return;
      case 'resetdo': resetTv(); return;
      case 'setupload': loadUnits(); return;
      case 'unit': S.setup.unit = +arg; S.setup.step = 'room'; render(); return;
      case 'setupunits': S.setup.step = 'unit'; render(); return;
      case 'pickroom': pickRoom(S.setup.units[S.setup.unit].rooms[+arg].loc); return;
      case 'setupclear': U.store.del('room'); S.loc = null; S.locSource = ''; U.store.set('admKey', ''); clearPatient(); toast('Room cleared from this TV'); render(); return;
      case 'setupserver':
        S.setup.srv = { kuzzleHost: CFG.kuzzle.host, kuzzlePort: CFG.kuzzle.port, kuzzleSsl: !!CFG.kuzzle.ssl, mediacareUrl: CFG.mediacare.fallbackUrl || CFG.mediacare.url };
        S.setup.test = null; S.setup.step = 'server'; render('sv-kuzzleHost'); return;
      case 'input':   // OK on a text field: give it the keyboard (the TV shows its on-screen keyboard)
        var inp = host.querySelector('[data-field="' + arg + '"]'); if (inp) { inp.focus(); try { inp.select(); } catch (e) { /* */ } } return;
      case 'srvssl': S.setup.srv.kuzzleSsl = !S.setup.srv.kuzzleSsl; render('sv-ssl'); return;
      case 'srvtest': testServers(); return;
      case 'srvsave': saveServers(); return;
      case 'srvreset': U.store.del('server'); toast('Back to the site settings. Restarting…'); setTimeout(function () { W.location.reload(); }, 900); return;
      case 'readch': LG.refreshCurrent(function (cur) { S.setup.chInfo = cur ? JSON.stringify(cur) : 'No channel information (not an LG Pro:Centric TV, or no channel tuned)'; render(); }); return;
    }
  }
  App.act = act;

  function sendFeedback() {
    var n = 0; U.each(S.fb, function () { n++; });
    if (!n) { toast(L('Choose a face for at least one question', 'اختر وجهاً لسؤال واحد على الأقل', 'Choisissez un visage pour au moins une question')); return; }
    if (S.fbSending) return;
    var m = Data.model || {}, chips = []; U.each(S.fbc, function (v, k) { if (v) chips.push(k); });
    S.fbSending = true; refresh();
    Data.sendFeedback({ type: 'feedback', source: 'lbaih-tv', appVersion: CFG.version, locationId: m.locationId || S.loc, unit: m.unit || '', room: m.room || '', bed: m.bed || '',
      lang: S.lang, answers: S.fb, comments: chips, callMe: !!S.fbc.call, submittedAt: U.now() }, function (err) {
      S.fbSending = false;
      if (err) { toast(L('Could not send. Please try again.', 'تعذّر الإرسال. حاول مرة أخرى.', tr('Could not send. Please try again.')), 'warn'); refresh(); return; }
      S.fbSent = true; UI.savePatient(); render('fb-again'); toast(L('Feedback sent to Patient Relations', 'أُرسلت الملاحظات إلى علاقات المرضى', 'Avis envoyé aux Relations patients'));
    });
  }

  var MOOD_KEYS = ['good', 'okay', 'not_great', 'tired'];
  function sendMood(i) {
    if (moodSending) return;
    var m = Data.model || {}; moodSending = true;
    Data.sendFeedback({ type: 'mood', source: 'lbaih-tv', appVersion: CFG.version, locationId: m.locationId || S.loc, unit: m.unit || '', room: m.room || '', bed: m.bed || '',
      lang: S.lang, mood: MOOD_KEYS[i] || String(i), submittedAt: U.now() }, function (err) {
      moodSending = false;
      if (err) { toast(L('Could not send. Please try again.', 'تعذّر الإرسال. حاول مرة أخرى.', tr('Could not send. Please try again.')), 'warn'); return; }
      closeLayer(); toast(L('Thank you for telling us.', 'شكراً لإخبارنا.', 'Merci de nous l’avoir dit.'));
    });
  }
  var moodSending = false;

  /* ---------- staff setup (not part of the patient design) ---------- */
  function setupScreen() {
    var su = S.setup, info = [];
    U.each(LG.info, function (v, k) { info.push(k + ': ' + v); });
    var diag = '<div class="sdiag">Lbaih TV ' + U.esc(CFG.version) + ' &middot; ' + U.esc(LG.kind) + (info.length ? ' &middot; ' + U.esc(info.join(' · ')) : '') +
      '<br>Browser: ' + U.esc((Compat.nogrid ? 'no grid · ' : '') + (Compat.nofg ? 'no flex gap · ' : '') + (Compat.novars ? 'no CSS variables · ' : '') + (Compat.noemoji ? 'no colour emoji' : 'full support')) +
      '<br>Kuzzle ' + U.esc(CFG.kuzzle.host + ':' + CFG.kuzzle.port) + ' &middot; ' + U.esc(Data.mock ? 'demo data' : Data.conn) +
      '<br>MediaCare ' + U.esc(CFG.mediacare.url || 'not set') + ' (' + ({ kuzzle: 'hospital settings', tv: 'this TV', env: 'site file' }[CFG.mediacare.source] || '') + ') &middot; ' + (W.MediaCare ? (W.MediaCare.state === 'error' ? '<b style="color:var(--red)">not reachable</b> (Server settings)' : W.MediaCare.state === 'ready' ? (C.LIB.length + ' videos' + (W.MediaCare.via === 'snapshot' ? ' (list saved at build ' + U.esc(String(W.MediaCare.snapshotAt || '').slice(0, 10)) + ')' : '')) : U.esc(W.MediaCare.state)) : '') +
      '<br>' + (S.loc ? 'Room on this TV: <b>' + U.esc(S.loc) + '</b> (' + U.esc(S.locSource) + ')' : 'No room set on this TV yet') + '</div>';
    var h = '<section class="scr on"><div class="cont" style="padding:2.4em 3em"><div class="chead"><h2>TV setup</h2><span class="sub2">For hospital staff</span></div>';
    if (su.step === 'pin') {
      var dots = ''; for (var i = 0; i < 4; i++) dots += '<i class="' + (i < su.pin.length ? 'on' : '') + '"></i>';
      h += '<div class="lockwrap"><div class="lockL"><span class="lockic">' + UI.ic('set') + '</span>' +
        (su.purpose === 'reset' ? '<h3>Enter the setup PIN to reset this TV</h3><p>Use the number keys or the keypad. Nothing is reset until you confirm on the next screen.</p>'
          : '<h3>Enter the setup PIN</h3><p>Use the number keys or the keypad, then choose the ward and bed this TV is in.</p>') +
        (su.bad ? '<p style="color:var(--red);font-weight:700">That PIN is not right. Try again.</p>' : '') + diag + '</div>' +
        '<div class="pinbox"><div class="pindots' + (su.bad ? ' bad' : '') + '">' + dots + '</div><div class="keypad">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '←'].map(function (k) {
          return '<button class="kb2' + (k === 'C' ? ' wide' : '') + '" data-nav data-fx="kp-' + k + '" data-act="kp:' + k + '">' + k + '</button>'; }).join('') + '</div>' +
        btn('setupcancel', 'Cancel', 'ghost', 'su-cancel') + '</div></div>';
    } else if (su.step === 'reset') {
      // reset this TV: what it clears, and a clear way out (focus starts on Cancel)
      h += '<div class="lockwrap"><div class="lockL"><span class="lockic" style="background:var(--red-w);color:var(--red)">' + UI.ic('set') + '</span><h3>Reset this TV?</h3>' +
        '<p>The TV starts again from the very beginning, as when it was first switched on. These are cleared from this TV:</p>' +
        '<ul class="rstlist"><li>Its room and bed' + (S.loc ? ' (now <b class="ltr">' + U.esc(S.loc) + '</b>)' : '') + '</li><li>The patient’s choices: language, text size, look, reminders and the rest</li>' +
        '<li>Its own server settings, if it has any' + (CFG.serverOverride ? ' (<b>it has</b>)' : '') + '</li></ul>' +
        '<p>Nothing in the hospital whiteboard is changed.' + (LG.roomNumber() ? ' <b>This TV gets its room from the TV’s own settings (room ' + U.esc(LG.roomNumber()) + '), so it will pick that room again.</b> Change it in the TV’s installer menu first.' : '') + '</p>' + diag + '</div>' +
        '<div class="pinbox" style="justify-content:center"><div class="srow" style="display:flex;flex-direction:column;gap:.7em;min-width:14em">' +
        btn('resetdo', 'Reset and start again', 'danger', 'su-resetgo') + btn('setupcancel', 'Cancel', 'ghost', 'su-cancel') + '</div></div></div>';
    } else if (su.step === 'unit') {
      h += (su.err ? '<p style="color:var(--red);font-weight:700">Could not load the room list from the whiteboard (Kuzzle ' + U.esc(CFG.kuzzle.host + ':' + CFG.kuzzle.port) + ').</p>' +
          '<div style="display:flex;gap:.6em" class="srow">' + btn('setupserver', 'Server settings', '', 'su-srv-err') + btn('setupload', 'Try again', 'ghost', 'su-retry') + '</div>'
        : !su.units ? '<p>Loading…</p>' : '<div class="sgrid" data-scroll>' + su.units.map(function (u, i) {
          return '<button class="card" data-nav data-fx="su-u' + i + '" data-act="unit:' + i + '"><div class="t">' + U.esc(u.unit) + '</div><div class="d">' + u.rooms.length + ' beds</div></button>'; }).join('') + '</div>') +
        '<div style="margin-top:1em">' + diag + (su.chInfo ? '<div class="sdiag">Current channel: <span class="ltr">' + U.esc(su.chInfo) + '</span></div>' : '') +
        '<div style="display:flex;gap:.6em;margin-top:.8em" class="srow">' + btn('setupcancel', 'Cancel', 'ghost', 'su-cancel') + (S.loc ? btn('setupclear', 'Clear this TV’s room', 'ghost', 'su-clear') : '') + btn('readch', 'Read current TV channel', 'ghost', 'su-ch') + btn('setupserver', 'Server settings', 'ghost', 'su-srv') + '</div></div>';
    } else if (su.step === 'server') {
      var v = su.srv, def = CFG.serverDefaults || {}, res = su.test || {};
      function field(key, label, val, hint, type) {
        return '<label class="sfld"><span class="sfl">' + label + '</span><input class="sinp" type="' + (type || 'text') + '" data-nav data-fx="sv-' + key + '" data-act="input:' + key + '" data-field="' + key + '" value="' + U.esc(val) + '" spellcheck="false" autocomplete="off">' +
          '<span class="sfh">' + hint + '</span></label>';
      }
      function line(r) { return r ? '<span style="font-weight:700;color:' + (r.ok ? 'var(--leaf)' : 'var(--red)') + '">' + U.esc(r.text) + '</span>' : ''; }
      h += '<div class="sform"><p style="margin:0 0 .8em;max-width:46em">Use these when this TV cannot reach the hospital servers. They are saved on this TV only and win over the site settings (.env). ' +
        (CFG.serverOverride ? '<b>This TV is using its own settings now.</b>' : 'This TV is using the site settings.') + '</p>' +
        field('kuzzleHost', 'Kuzzle address', v.kuzzleHost, 'Site setting: ' + U.esc(def.kuzzleHost)) +
        field('kuzzlePort', 'Kuzzle port', String(v.kuzzlePort), 'Site setting: ' + U.esc(String(def.kuzzlePort)), 'number') +
        '<button class="trow" data-nav data-fx="sv-ssl" data-act="srvssl"><span style="min-width:0"><span class="tk" style="display:block;color:var(--ink0)">Secure connection (wss / https)</span>' +
          '<span class="note2" style="display:block">Site setting: ' + (def.kuzzleSsl ? 'on' : 'off') + '</span></span><span class="sw' + (v.kuzzleSsl ? ' on' : '') + '" style="margin-inline-start:auto"><i></i></span></button>' +
        field('mediacareUrl', 'MediaCare address', v.mediacareUrl, CFG.mediacare.source === 'kuzzle' ? 'The hospital settings page sets this for every TV: ' + U.esc(CFG.mediacare.url) + '. It wins over this field.' : 'Site setting: ' + U.esc(def.mediacareUrl)) +
        '<div class="sdiag" style="margin-top:.6em">Kuzzle: ' + (line(res.kuzzle) || 'not tested') + '<br>MediaCare: ' + (line(res.mediacare) || 'not tested') + '</div>' +
        '<div style="display:flex;gap:.6em;margin-top:.9em;flex-wrap:wrap" class="srow">' + btn('srvtest', su.testing ? 'Testing…' : 'Test connection', '', 'sv-test') + btn('srvsave', 'Save and restart', '', 'sv-save') +
        (CFG.serverOverride ? btn('srvreset', 'Use site settings (.env)', 'ghost', 'sv-reset') : '') + btn('setupunits', 'Back', 'ghost', 'sv-back') + '</div></div>';
    } else {
      var u = su.units[su.unit];
      h += '<div class="k" style="margin-bottom:.6em;font-weight:800">' + U.esc(u.unit) + '</div><div class="sgrid" data-scroll>' + u.rooms.map(function (r, i) {
        return '<button class="card' + (r.loc === S.loc ? ' tuned' : '') + '" data-nav data-fx="su-r' + i + '" data-act="pickroom:' + i + '"><div class="t">' + U.esc(r.label) + '</div><div class="d ltr">' + U.esc(r.loc) + '</div></button>'; }).join('') + '</div>' +
        '<div style="margin-top:1em">' + btn('setupunits', 'Back', 'ghost', 'su-units') + '</div>';
    }
    return h + '</div></section>';
  }
  // Server settings: test both servers with the values on screen, save them on this TV and restart.
  function srvValues() {
    var v = S.setup.srv;
    return { kuzzleHost: String(v.kuzzleHost || '').trim().replace(/^[a-z]+:\/\//i, '').replace(/[\/:].*$/, ''), kuzzlePort: +v.kuzzlePort || 7512, kuzzleSsl: !!v.kuzzleSsl,
      mediacareUrl: (function (u) { u = String(u || '').trim(); if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u; return u && !/\/$/.test(u) ? u + '/' : u; })(v.mediacareUrl) };
  }
  function probe(url, cb) {
    var x = new W.XMLHttpRequest(), done = false;
    function end(ok, info) { if (!done) { done = true; cb(ok, info); } }
    x.onreadystatechange = function () { if (x.readyState === 4) end(x.status >= 200 && x.status < 400, x.status ? 'HTTP ' + x.status : 'no answer'); };
    try { x.open('GET', url, true); x.timeout = 8000; x.ontimeout = function () { end(false, 'no answer in 8 s'); }; x.send(null); } catch (e) { end(false, 'blocked'); }
  }
  function testServers() {
    var v = srvValues(), su = S.setup; if (su.testing) return;
    if (!v.kuzzleHost) { toast('Enter the Kuzzle address', 'warn'); return; }
    su.testing = true; su.test = {}; render('sv-test');
    var left = 2;
    function one() { if (--left === 0) { su.testing = false; if (S.scr === 'setup' && su.step === 'server') render('sv-test'); } }
    probe(CFG.kuzzleUrl('http', v.kuzzleHost, v.kuzzlePort, v.kuzzleSsl) + '/_now', function (ok, info) {
      su.test.kuzzle = { ok: ok, text: ok ? 'reachable (' + v.kuzzleHost + ':' + v.kuzzlePort + ')' : 'not reachable: ' + info }; one();
    });
    if (!v.mediacareUrl) { su.test.mediacare = { ok: false, text: 'no address' }; one(); return; }
    probe(v.mediacareUrl, function (ok, info) {
      if (ok) { su.test.mediacare = { ok: true, text: 'reachable' }; one(); return; }
      // a browser opened from another address is refused the folder list (CORS); the app's own server forwards it
      var path = v.mediacareUrl.replace(/^https?:\/\/[^\/]+/i, '');
      if (!/^https?:/i.test(W.location.href) || path.indexOf('/MediaCareContent/') !== 0) { su.test.mediacare = { ok: false, text: 'cannot read the folder list: ' + info }; one(); return; }
      probe(path, function (ok2) { su.test.mediacare = { ok: ok2, text: ok2 ? 'reachable (through this app server)' : 'cannot read the folder list: ' + info }; one(); });
    });
  }
  function saveServers() {
    var v = srvValues();
    if (!v.kuzzleHost) { toast('Enter the Kuzzle address', 'warn'); return; }
    U.store.set('server', v);
    toast('Saved on this TV. Restarting…'); setTimeout(function () { W.location.reload(); }, 900);
  }

  function btn(act, label, cls, fx) { return '<button class="btn ' + (cls || '') + '" data-nav data-act="' + act + '" data-fx="' + fx + '">' + label + '</button>'; }
  function openSetup() { S.setup = { step: 'pin', pin: '', bad: false, units: null, unit: 0, err: false, from: S.scr }; closeLayer(); S.scr = 'setup'; render(); }
  App.openSetup = openSetup;
  // Settings > This TV > Reset this TV: the staff PIN, then a confirm screen, then a fresh start
  function openReset() { openSetup(); S.setup.purpose = 'reset'; render('kp-1'); }
  function resetTv() {
    // everything this app saved on the TV (room, patient choices, own server settings, copies of hospital data)
    try { var ls = W.localStorage, keys = []; for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf('lbaih.') === 0) keys.push(k); } for (i = 0; i < keys.length; i++) ls.removeItem(keys[i]); } catch (e) { /* */ }
    try { if (W.sessionStorage) W.sessionStorage.clear(); } catch (e) { /* */ }
    LG.stopChannel(); stopStream();
    S.scr = 'boot'; S.problem = 'connecting'; closeLayer(); render();
    // start again without a room in the address (?loc=), so the TV really begins at the start; a demo stays a demo
    var keep = U.param('mock') ? '?mock=1' : '';
    setTimeout(function () { try { W.location.replace(W.location.pathname + keep); } catch (e) { W.location.reload(); } }, 300);
  }
  function closeSetup() { var back = S.setup.from; if (!S.loc) { S.problem = 'noroom'; S.scr = 'boot'; render(); return; } S.scr = back && back !== 'setup' && back !== 'boot' ? back : 'standby'; render(); }
  function setupKey(k) {
    var su = S.setup;
    if (k === 'C') su.pin = ''; else if (k === '←') su.pin = su.pin.slice(0, -1); else if (su.pin.length < 4) su.pin += k;
    su.bad = false;
    if (su.pin.length === 4) {
      if (su.pin === String(CFG.room.setupPin)) { su.pin = ''; if (su.purpose === 'reset') { su.step = 'reset'; render('su-cancel'); return; } su.step = 'unit'; render(); loadUnits(); return; }
      su.bad = true; su.pin = '';
    }
    refresh();
  }
  function loadUnits() {
    S.setup.err = false; S.setup.units = null; render();
    var tries = 0;
    (function attempt() {
      Data.listRooms(function (err, units) {
        if (S.scr !== 'setup') return;
        if (err && ++tries < 4) { setTimeout(attempt, 2500); return; }
        if (err) { S.setup.err = true; render(); return; }
        S.setup.units = units; render();
      });
    })();
  }
  function pickRoom(loc) {
    if (S.locSource !== 'address') U.store.set('room', loc); else toast('This TV’s room comes from its address (URL). Change it on the Pro:Centric server too.', 'warn', 6000);
    if (loc !== S.loc) { U.store.set('admKey', ''); clearPatient(); }
    S.loc = loc; if (S.locSource !== 'address') S.locSource = 'this TV';
    S.scr = 'boot'; S.problem = 'connecting'; Data.model = null; Data.raw = null; render(); Data.start(loc);
    toast('Room set: ' + U.esc(loc));
  }

  /* ---------- remote keys ---------- */
  var lastInput = U.now(), seq = [];
  function onKey(ev) {
    var ae = document.activeElement;
    if (ae && ae.tagName === 'INPUT' && ae.getAttribute('data-field')) {
      var kc = ev.keyCode || ev.which;
      if (kc === 38 || kc === 40 || kc === 13 || kc === 461 || kc === 27 || kc === 10009) {
        ev.preventDefault(); ae.blur(); lastInput = U.now();
        if (kc === 38 || kc === 40) Nav.move(kc === 38 ? 'up' : 'down');
      }
      return;
    }
    var k = U.keyName(ev); if (!k) return;
    ev.preventDefault(); if (ev.stopPropagation) ev.stopPropagation();
    lastInput = U.now();
    if (!layer.kind && (S.scr === 'standby' || S.scr === 'boot')) {
      seq.push(k); if (seq.length > CFG.room.setupKeys.length) seq.shift();
      if (seq.join(',') === CFG.room.setupKeys.join(',')) { seq = []; openSetup(); return; }
    }
    if (S.scr === 'setup' && S.setup.step === 'pin' && /^d\d$/.test(k)) { setupKey(k.substr(1)); return; }
    var watching = S.scr === 'livetv' && !layer.kind;
    if (watching && S.tvfull && (k === 'up' || k === 'down')) { stepChannel(k === 'down' ? 1 : -1); return; }
    if (watching && S.tvfull && (k === 'ok' || k === 'back')) { S.tvfull = false; render('tv-pic'); return; }
    if (watching && (k === 'chup' || k === 'chdown')) { stepChannel(k === 'chup' ? 1 : -1); return; }
    if (watching && /^d\d$/.test(k)) { numberKey(k.substr(1)); return; }
    if (watching && k === 'lastch' && prevCh) { var pc = prevCh; prevCh = S.ch; tune(pc); return; }
    if (!layer.kind && Data.model && Data.model.patient.present && S.scr !== 'setup') {
      if ((k === 'guide' || ((k === 'chup' || k === 'chdown') && S.scr !== 'livetv')) && UI.avail('livetv')) { go('livetv'); return; }
      if (k === 'portal') { go('home'); return; }
    }
    if (k === 'left' || k === 'right' || k === 'up' || k === 'down') {
      if (S.scr === 'standby' && !layer.kind && Data.model && Data.model.patient.present && seq.length < 2) { /* arrows may start the staff sequence */ }
      Nav.move(k); return;
    }
    if (k === 'ok') {
      if (S.scr === 'standby' && !layer.kind && Data.model && Data.model.patient.present) { go('home'); return; }
      if (Nav.cur) act(Nav.cur); return;
    }
    if (k === 'back') { onBack(); return; }
    if ((k === 'rew' || k === 'ff') && eduVideo && S.play) { act({ getAttribute: function (n) { return n === 'data-act' ? 'seek:' + (k === 'ff' ? 10 : -10) : null; } }); return; }
    if ((k === 'play' || k === 'pause') && eduVideo) { act({ getAttribute: function (n) { return n === 'data-act' ? 'toggleplay' : null; } }); }
  }
  function onBack() {
    if (layer.kind) { closeLayer(); return; }
    if (S.scr === 'relax' && S.scene) { act({ getAttribute: function (n) { return n === 'data-act' ? 'scene:off' : null; } }); return; }
    if (S.scr === 'livetv' && S.tsec === 'movies') { S.tsec = 'live'; render('tv-mov'); return; }
    if (S.scr === 'faith' && S.qview) { S.qview = false; render('su-' + (S.qread || 1)); return; }
    if (S.scr === 'setup') { if (S.setup.step === 'room') { S.setup.step = 'unit'; render(); } else closeSetup(); return; }
    if (S.scr === 'home' || S.scr === 'standby' || S.scr === 'welcome' || S.scr === 'boot') return;   // never leave the app
    go('home');
  }

  /* ---------- pointer (LG Magic Remote) ---------- */
  function scopeHas(el) { var s = Nav.scope; while (el) { if (el === s) return true; el = el.parentNode; } return false; }
  function onOver(ev) { var el = U.closest(ev.target, '[data-nav]'); if (el && scopeHas(el) && el !== Nav.cur) Nav.set(el); }
  function onClick(ev) {
    lastInput = U.now();
    var el = U.closest(ev.target, '[data-nav]'); if (!el || !scopeHas(el)) return;
    ev.preventDefault(); Nav.set(el);
    if (S.scr === 'standby' && !layer.kind && Data.model && Data.model.patient.present) { go('home'); return; }
    act(el);
  }

  /* ---------- timers ---------- */
  var lastMinute = -1;
  function tickClock() { var t = U.hm(), els = tv.querySelectorAll('[data-clk]'); for (var i = 0; i < els.length; i++) if (els[i].textContent !== t) els[i].textContent = t; }
  function tick() {
    tickClock(); updateBanners(); checkReminders();
    var mn = U.minOfDay();
    if (mn !== lastMinute) {
      lastMinute = mn; look();
      if (!layer.kind && ['home', 'standby', 'health', 'faith', 'livetv', 'meals'].indexOf(S.scr) >= 0 && !(S.play && S.play.kind === 'sur')) refresh();
      if (S.scr === 'livetv' && LG.hasTuner() && mn % 5 === 0) syncChannel();
    }
    var idle = U.now() - lastInput > CFG.behaviour.idleMinutes * 60000;
    if (idle && !layer.kind && !eduVideo && !(S.play && S.play.kind === 'sur') && !S.br.on && S.scr !== 'livetv' && !(S.scr === 'relax' && S.scene) &&
        ['home', 'relax', 'health', 'education', 'meals', 'requests', 'faith', 'settings', 'welcome'].indexOf(S.scr) >= 0 && Data.model && Data.model.patient.present) {
      S.scr = 'standby'; render();
    }
  }

  /* ---------- test hooks (?debug=1 or ?mock=1) ---------- */
  function debugHooks() {
    var n = new Date().getTime();
    function inject(a) {
      if (Data.mock) Data.mockUpdate(function (d) { d.alert = (d.alert || []).concat([a]); });
      else { Data.raw.alert = (U.isArr(Data.raw.alert) ? Data.raw.alert : []).concat([a]); Data.model = Data.build(Data.raw); onRoom(Data.model, 'debug'); }
    }
    W.LBAIH_DEBUG = {
      call: function (msg) { var id = 'dbg' + (n++); inject({ alertSender: 'NURSE CALL', alertTitle: (msg || 'Nurse').toUpperCase(), alertMessage: msg || 'Nurse', alertPriority: 1, alertTime: U.now(), id: id }); return id; },
      answer: function (id, waitMs) { onAnswered({ alertId: id || 'dbg', title: 'Nurse', waitMs: waitMs || 4000, raisedAt: U.now() - (waitMs || 4000), by: null });
        if (Data.mock) Data.mockUpdate(function (d) { d.alert = (d.alert || []).filter(function (x) { return x.id !== id; }); }); },
      staffAlert: function () { inject({ alertSender: 'SMART BED', alertTitle: 'Staff Duress', alertMessage: 'Staff Duress', alertPriority: 0, alertTime: U.now(), id: 'dbg' + (n++), alertIsOverlay: 'true' }); },
      emergency: function (title, msg) { inject({ alertSender: 'FIRE ALARM', alertTitle: title || 'Fire alarm', alertMessage: msg || 'Please stay in your room. Staff are coming to you. Do not use the lifts.', alertPriority: 0, alertTime: U.now(), id: 'dbg' + (n++) }); },
      wardMessage: function (text, level) { onWardMessage({ id: 'dbg' + (n++), text: text || 'Your physiotherapy has moved to 16:30 today. Someone will come and collect you — there is nothing you need to arrange.', level: level || 'Standard', ms: U.now() }); },
      clearAlerts: function () { if (Data.mock) Data.mockUpdate(function (d) { d.alert = []; }); else { Data.raw.alert = []; Data.model = Data.build(Data.raw); onRoom(Data.model, 'debug'); } },
      discharge: function () { Data.mockUpdate(function (d) { d.patient = ''; d.alert = []; }); },
      admit: function (name) { Data.mockUpdate(function (d) { d.patient = name || 'Test Patient'; }); },
      offline: function () { Data.mock = false; Data.lastOk = 0; Data.conn = 'offline'; updateBanners(); },
      idle: function () { lastInput = 0; tick(); },
      key: function (name) { var codes = { left: 37, up: 38, right: 39, down: 40, ok: 13, back: 461, chup: 427, chdown: 428, guide: 458, exit: 1001 }; var c = codes[name] || (/^d\d$/.test(name) ? 48 + (+name.substr(1)) : 0); onKey({ keyCode: c, preventDefault: function () { } }); },
      state: function () { return { scr: S.scr, layer: layer.kind, focus: Nav.fx(), loc: S.loc, conn: Data.conn, lang: S.lang, compat: Compat.classes(), lg: LG.kind }; }
    };
  }

  /* ---------- start ---------- */
  function boot() {
    tv = document.getElementById('tv'); host = document.getElementById('screens'); ans = document.getElementById('answer'); ov = document.getElementById('ov'); ovbx = document.getElementById('ovbx');
    tst = document.getElementById('toast'); bgl = document.getElementById('tvbg'); banners = document.getElementById('lbanners');
    // the live picture is placed again when a screen has finished sliding in (see liveTv)
    host.addEventListener('animationend', function (e) { if (e.target && e.target.parentNode === host) tvSettle(); }, false);
    host.addEventListener('webkitAnimationEnd', function (e) { if (e.target && e.target.parentNode === host) tvSettle(); }, false);
    Compat.detect();
    tv.className = 'tv' + Compat.classes();
    UI.loadPatient();
    function fit() {
      var w = W.innerWidth || 1920, h = W.innerHeight || 1080, s = Math.min(w / 1920, h / 1080), x = Math.round((w - 1920 * s) / 2), y = Math.round((h - 1080 * s) / 2);
      var t = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; tv.style.webkitTransform = t; tv.style.transform = t; lastTvRect = ''; liveTv();
    }
    fit(); W.addEventListener('resize', fit);
    document.addEventListener('keydown', onKey, true);
    tv.addEventListener('mouseover', onOver); tv.addEventListener('click', onClick);
    tv.addEventListener('input', function (ev) { var f = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-field'); if (f && S.setup && S.setup.srv) S.setup.srv[f] = ev.target.value; }, true);
    Compat.loadCss('css/lbaih.css', function () {
      render();
      var mock = !CFG.production && U.param('mock') === '1';
      if (!CFG.production && (U.param('debug') === '1' || mock)) debugHooks();
      if (W.LBAIH_DEMO && (CFG.designContent || mock)) applyDesign();
      start0(mock);
    });
  }
  // the client's design content (js/design-content.js): every option exactly as in the demo
  function applyDesign() {
    var D = W.LBAIH_DEMO; U.each(D.content, function (v, k) { C[k] = v; });
    U.each(D.config, function (v, k) { if (v && typeof v === 'object' && !U.isArr(v) && CFG[k] && typeof CFG[k] === 'object') U.each(v, function (v2, k2) { CFG[k][k2] = v2; }); else CFG[k] = v; });
    S.how = CFG.behaviour.showHowItWorks;
  }
  /* ---------- hospital settings from Kuzzle (js/site-settings.js), saved by staff on the settings page ----------
     The last copy is kept on the TV, so it starts with the hospital's settings even before Kuzzle answers. */
  function applySite(doc, quiet) {
    var SS = W.LbaihSiteSettings; if (!SS) return;
    var changed = SS.apply(CFG, doc);
    CFG.mediacare.source = doc && doc.mediacareUrl ? 'kuzzle' : (CFG.serverOverride && CFG.serverOverride.mediacareUrl ? 'tv' : 'env');
    if (!changed.length || quiet) return;
    U.log('Hospital settings changed: ' + changed.join(', '));
    if (changed.indexOf('mediacareUrl') >= 0 && W.MediaCare) W.MediaCare.reload();
    if (S.scr !== 'boot') refresh();
  }
  /* ---------- moving to another Kuzzle server (hospital settings: kuzzleHost / kuzzlePort / kuzzleSsl) ----------
     A wrong address must never cut every TV off, so each TV:
       1. checks the new server itself (it answers and has the whiteboard rooms), else stays where it is;
       2. keeps it as this TV's server setting and restarts on it;
       3. goes back to the old server by itself if it cannot connect within 3 minutes, and does not try
          that address again for 30 minutes. */
  var KZ_MOVE_WAIT = 3 * 60000, KZ_RETRY_AFTER = 30 * 60000, kzMoving = false;
  function sameKz(a, b) { return !!a && !!b && a.host === b.host && +a.port === +b.port && !!a.ssl === !!b.ssl; }
  function kzBase(k) { return (k.ssl ? 'https://' : 'http://') + k.host + ':' + k.port; }
  function probeKz(k, cb) {
    var steps = ['/_serverInfo', '/' + CFG.kuzzle.index + '/' + CFG.kuzzle.collections.devices + '/_exists'], i = 0;
    (function next() {
      var x = new W.XMLHttpRequest(), done = false;
      function end(ok) { if (done) return; done = true; if (!ok) { cb(false); return; } if (++i < steps.length) next(); else cb(true); }
      try {
        x.open('GET', CFG.kuzzleUrl('http', k.host, k.port, k.ssl) + steps[i], true); x.timeout = 8000;
        x.onload = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* */ } end(!!j && !j.error && (i === 0 || j.result === true)); };
        x.onerror = x.ontimeout = function () { end(false); };
        x.send(null);
      } catch (e) { end(false); }
    })();
  }
  function moveKuzzle(doc) {
    var to = W.LbaihSiteSettings && W.LbaihSiteSettings.kuzzleTarget(doc), cur = { host: CFG.kuzzle.host, port: CFG.kuzzle.port, ssl: !!CFG.kuzzle.ssl };
    if (!to || sameKz(to, cur) || kzMoving) return;
    var bad = U.store.get('kzBad', null);
    if (bad && sameKz(bad.to, to) && U.now() - bad.at < KZ_RETRY_AFTER) return;   // it failed here a short while ago
    kzMoving = true;
    probeKz(to, function (ok) {
      kzMoving = false;
      if (!ok) { U.log('Kuzzle ' + kzBase(to) + ' does not answer from this TV; staying on ' + kzBase(cur)); return; }
      var o = {}; U.each(CFG.serverOverride || {}, function (v, k) { o[k] = v; });
      o.kuzzleHost = to.host; o.kuzzlePort = to.port; o.kuzzleSsl = to.ssl;
      U.store.set('kzMove', { at: U.now(), from: cur, to: to, before: CFG.serverOverride || null });
      U.store.set('server', o);
      U.log('Moving to Kuzzle ' + kzBase(to)); saveView();
      W.location.reload();
    });
  }
  // after a move: connected means done; not connected within 3 minutes means go back
  function watchKzMove() {
    var mv = U.store.get('kzMove', null); if (!mv) return;
    setTimeout(function () {
      var m = U.store.get('kzMove', null); if (!m || Data.conn === 'online') { U.store.set('kzMove', null); return; }
      U.log('Kuzzle ' + kzBase(m.to) + ' did not connect; going back to ' + kzBase(m.from));
      U.store.set('kzBad', { to: m.to, at: U.now() });
      U.store.set('kzMove', null);
      if (m.before) U.store.set('server', m.before); else { try { W.localStorage.removeItem('lbaih.server'); } catch (e) { /* */ } }
      saveView(); W.location.reload();
    }, Math.max(5000, KZ_MOVE_WAIT - (U.now() - mv.at)));
  }
  function start0(mock) {
      if (W.LbaihSiteSettings && !mock) {
        W.LbaihSiteSettings.remember(CFG);
        applySite(U.store.get('site', null), true);
        Data.onSite = function (doc) { U.store.set('site', doc); applySite(doc); moveKuzzle(doc); };
        watchKzMove();
        // a TV still pointed at an old Kuzzle server moves using its last copy of the settings
        if (!U.store.get('kzMove', null)) moveKuzzle(U.store.get('site', null));
      }
      // the hospital's MediaCare library: education videos and relaxation media, read live (js/mediacare.js)
      if (W.MediaCare) W.MediaCare.start(function () { if (!layer.kind && ['education', 'relax', 'home', 'livetv'].indexOf(S.scr) >= 0) refresh(); });
      if (S.ch === null || !UI.chByN(S.ch) || UI.chByN(S.ch).n !== S.ch) S.ch = C.CH.length ? C.CH[0].n : null;
      // the live-channel player, loaded in the background once the first screen is up, so Live TV starts at once
      if (C.CH.some(function (c) { return c.stream; })) setTimeout(App.preloadHls, 3000);
      Data.onRoom = onRoom; Data.onConn = function () { if (Data.conn === 'online' && U.store.get('kzMove', null)) U.store.set('kzMove', null); updateBanners(); }; Data.onAnswered = onAnswered; Data.onWardMessage = onWardMessage;
      LG.on(function (kind) { if (kind === 'channel' || kind === 'current') { var c = LG.matchChannel(C.CH, LG.current); if (c && c.n !== S.ch) { S.ch = c.n; UI.savePatient(); if (S.scr === 'livetv' || S.scr === 'home') refresh(); } } });
      LG.detect(function () {
        Data.init(mock);
        function start(loc, src) {
          if (!loc) { S.scr = 'setup'; S.setup = { step: 'pin', pin: '', bad: false, units: null, unit: 0, err: false, from: null }; render(); return; }
          S.loc = loc; S.locSource = src; Data.start(loc);
          if (LG.hasTuner()) syncChannel();
          setTimeout(function () { if (S.scr === 'boot' && S.problem === 'connecting') { S.problem = 'offline'; render(); } }, CFG.kuzzle.offlineBannerSeconds * 1000);
        }
        var urlLoc = U.trim(U.param(CFG.room.urlParam) || '');
        if (urlLoc) { start(urlLoc, 'address'); return; }
        if (mock) { start(Data.raw.locationId, 'demo'); return; }
        var rn = LG.roomNumber(), saved = U.store.get('room', '');
        if (rn) Data.resolveRoomNumber(rn, function (loc) { if (loc) start(loc, 'LG room number ' + rn); else start(saved, 'this TV'); });
        else start(saved, 'this TV');
      });
      setInterval(tick, 2000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
