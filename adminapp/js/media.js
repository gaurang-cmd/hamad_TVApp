/* Lbaih hospital settings page: the "Assign media" tab.
   1. Choose a room.  2. Its media: what is assigned is ticked, both in "Assigned now" and in the MediaCare folders
   (MediaCareContent). Ticking a file assigns it to the room, unticking unassigns it, at once.
   Each change writes only the room's prescribedMedia list (and playNowMedia: "Also show it on the TV now" adds a
   popup asking the patient to watch; unassigning removes it there too), always starting from what is saved now,
   never twice. Nothing else on the room is touched. The TVs follow their room record live, so the patient sees the
   change at once, under Education > "Prescribed for you".
   An item is saved as { title, url, image }, with url the file's path inside MediaCareContent
   (e.g. "Edu/Heart/Heart_failure_at_home.mp4"), which the TVs play straight from MediaCare. Items saved with the
   file name alone ("test1.mp4") are recognised too.
   Reading MediaCare's folder lists needs the page's own server (npm start: /mcproxy/...), because MediaCare does
   not let other web pages read them; on another web server the page tries MediaCare directly. */
(function (W, D) {
  'use strict';
  var $ = function (id) { return D.getElementById(id); };
  var MEDIA = /\.(mp4|m4v|mov|webm|mkv|mp3|m4a|aac|ogg|oga|wav)$/i, AUDIO = /\.(mp3|m4a|aac|ogg|oga|wav)$/i;
  var st = { built: false, path: '', lists: {}, rooms: null, roomErr: null, room: null, filter: '', ffilter: '', saving: {} };

  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function A() { return W.LbaihAdmin; }
  function title(file) { var f; try { f = decodeURIComponent(String(file)); } catch (e) { f = String(file); } return f.split('/').pop().replace(/\.[a-z0-9]{2,4}$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''); }
  function low(s) { return String(s || '').toLowerCase(); }
  function base(u) { return low(u).split('?')[0].split('/').pop(); }

  /* ---------- MediaCare folders ---------- */
  function mc() {
    var u = A().mediacareUrl(), m = /^(https?:\/\/[^\/]+)(\/.*)?$/i.exec(u || '');
    return m ? { origin: m[1], root: (m[2] || '/MediaCareContent/').replace(/\/?$/, '/') } : null;
  }
  function get(url, cb) {
    var x = new W.XMLHttpRequest(), done = false;
    function end(err, text) { if (done) return; done = true; cb(err, text); }
    try { x.open('GET', url, true); } catch (e) { end(e); return; }
    x.timeout = 9000;
    x.onload = function () { if (x.status >= 200 && x.status < 300) end(null, x.responseText); else end({ status: x.status }); };
    x.onerror = x.ontimeout = function () { end({ status: 0 }); };
    x.send(null);
  }
  // Tomcat's folder list: <a href="/MediaCareContent/Edu/Heart/"><tt>Heart/</tt></a>
  function entries(html) {
    var re = /<a href="([^"]+)"><tt>([^<]+)<\/tt><\/a>/g, out = [], m;
    function dec(s) { return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
    while ((m = re.exec(html))) { var name = dec(m[2]); if (/^\.\.?\/?$/.test(name)) continue; out.push({ href: dec(m[1]), name: name.replace(/\/$/, ''), dir: /\/$/.test(name) }); }
    return out;
  }
  function listFolder(path, cb) {
    if (st.lists[path]) { cb(null, st.lists[path]); return; }
    var s = mc(); if (!s) { cb({ message: 'The MediaCare address is not set. Set it on the Hospital settings tab.' }); return; }
    var rel = s.root + path.split('/').map(encodeURIComponent).join('/');
    var tries = [], served = /^https?:$/.test(W.location.protocol);
    if (served) tries.push(W.location.protocol + '//' + W.location.host + '/mcproxy/' + s.origin.replace(/^http:\/\//i, '').replace(/^https:\/\//i, 'https:') + rel);
    tries.push(s.origin + rel);
    (function next(i) {
      if (i >= tries.length) { cb({ message: 'MediaCare (' + s.origin + s.root + ') could not be read.' + (served ? '' : ' Open this page with npm start to browse MediaCare.') }); return; }
      get(tries[i], function (err, html) { if (err) { next(i + 1); return; } var L = entries(html); st.lists[path] = L; cb(null, L); });
    })(0);
  }
  function relOf(href) {   // "/MediaCareContent/Edu/x.mp4" -> "Edu/x.mp4"
    var s = mc(), h; try { h = decodeURIComponent(href.replace(/^https?:\/\/[^\/]+/i, '')); } catch (e) { h = href; }
    return s && h.indexOf(s.root) === 0 ? h.slice(s.root.length) : h.replace(/^\/+/, '').replace(/^MediaCareContent\//i, '');
  }

  /* ---------- rooms (whiteboard/devices) ---------- */
  function shape(id, s) {
    var p = String(s.location || '').split('^');
    return { id: id, loc: String(s.locationId || ''), unit: p[0] || '—',
      label: (s.roomDisplayName || ('Room ' + (s.room || p[1] || ''))) + ' · bed ' + (s.bed || p[2] || ''),
      occupied: !!String(s.patient || '').replace(/\s/g, ''),
      prescribed: Array.isArray(s.prescribedMedia) ? s.prescribedMedia : [], playNow: Array.isArray(s.playNowMedia) ? s.playNowMedia : [] };
  }
  function loadRooms(cb) {
    A().call('POST', '/' + A().index + '/' + A().devices + '/_search?size=1000', {}, function (err, res) {
      if (err || !res) { st.roomErr = 'The room list could not be read from the hospital server.'; st.rooms = []; cb(); return; }
      st.rooms = (res.hits || []).map(function (h) { return shape(h._id, h._source || {}); }).filter(function (r) { return r.loc; });
      st.rooms.sort(function (a, b) { return a.unit !== b.unit ? (a.unit < b.unit ? -1 : 1) : (a.label < b.label ? -1 : a.label > b.label ? 1 : 0); });
      st.roomErr = null; cb();
    });
  }
  function roomById(id) { for (var i = 0; i < (st.rooms || []).length; i++) if (st.rooms[i].id === id) return st.rooms[i]; return null; }
  function docPath(id) { return '/' + A().index + '/' + A().devices + '/' + encodeURIComponent(id); }
  function refreshRoom(id, cb) {   // the room as saved now
    A().call('GET', docPath(id), null, function (err, res) {
      var r = roomById(id);
      if (!err && res && r) { var n = shape(id, res._source || {}); r.prescribed = n.prescribed; r.playNow = n.playNow; r.occupied = n.occupied; }
      cb(err);
    });
  }
  // change one room's two lists, starting from what is saved now; cb(err)
  function changeRoom(id, edit, cb) {
    A().call('GET', docPath(id), null, function (err, res) {
      if (err || !res) { cb(err || { message: 'room not found' }); return; }
      var s = res._source || {}, pres = Array.isArray(s.prescribedMedia) ? s.prescribedMedia.slice() : [], pn = Array.isArray(s.playNowMedia) ? s.playNowMedia.slice() : [];
      var out = edit(pres, pn);
      A().call('PUT', docPath(id) + '/_update', { prescribedMedia: out.pres, playNowMedia: out.pn }, function (e2) {
        if (!e2) { var r = roomById(id); if (r) { r.prescribed = out.pres; r.playNow = out.pn; } }
        cb(e2);
      });
    });
  }
  // is this saved item the file "rel"? The same path, or the same file name when the item was saved by name alone
  function isItem(x, rel) {
    if (!x || !x.url) return false;
    var u = low(x.url).replace(/^\/+/, '').replace(/^mediacarecontent\//, '');
    return u === low(rel) || (u.indexOf('/') < 0 && u === base(rel));
  }
  function assigned(r, rel) { for (var i = 0; i < r.prescribed.length; i++) if (isItem(r.prescribed[i], rel)) return r.prescribed[i]; return null; }

  /* ---------- the tab ---------- */
  function build() {
    $('media').innerHTML =
      '<div class="mhead"><h2>Assign media to a room</h2><p>Choose a room, then tick the videos or audio it should have. What the room has is ticked already: ' +
        'untick it to take it away. Each change is saved at once, and the patient sees it on the TV straight away, under Education, “Prescribed for you”.</p></div>' +
      '<div class="mcols">' +
        '<section class="mcol"><h3><span class="num">1</span>Choose a room</h3>' +
          '<input type="text" id="mRFilter" placeholder="Find a room, bed or ward" aria-label="Find a room">' +
          '<div class="mlist" id="mRooms" role="radiogroup" aria-label="Rooms"></div>' +
        '</section>' +
        '<section class="mcol" id="mMediaCol"><h3><span class="num">2</span><span id="mMediaTitle">Its media</span></h3>' +
          '<div id="mMediaBody"></div>' +
        '</section>' +
      '</div>';
    $('mRFilter').oninput = function () { st.filter = this.value; rooms(); };
    var bar = D.createElement('div'); bar.className = 'bar hide'; bar.id = 'mBar';
    bar.innerHTML = '<div class="in"><label class="chk"><input type="checkbox" id="mPlayNow"> When I tick a file, also show it on the TV now <span>(a popup asks the patient to watch)</span></label>' +
      '<span class="st" id="mStatus" role="status" aria-live="polite"></span></div>';
    D.body.appendChild(bar);
    st.built = true;
  }
  function status(t, cls) { var s = $('mStatus'); s.textContent = t; s.className = 'st ' + (cls || ''); }

  function rooms() {
    if (!st.rooms) { $('mRooms').innerHTML = '<div class="mnote">Loading the rooms…</div>'; return; }
    if (st.roomErr) { $('mRooms').innerHTML = '<div class="mnote bad">' + esc(st.roomErr) + '</div>'; return; }
    var f = low(st.filter), unit = null, h = '';
    st.rooms.forEach(function (r) {
      if (f && (low(r.label) + ' ' + low(r.loc) + ' ' + low(r.unit)).indexOf(f) < 0) return;
      if (r.unit !== unit) { unit = r.unit; h += '<div class="mgrp">' + esc(unit) + '</div>'; }
      var on = st.room === r.id, n = r.prescribed.length;
      h += '<button type="button" class="mrow room' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-room="' + esc(r.id) + '">' +
        '<span class="radio"></span><span class="nm">' + esc(r.label) + '<small>' + esc(r.loc) + '</small></span>' +
        '<span class="chip' + (r.occupied ? ' in' : '') + '">' + (r.occupied ? 'Patient' : 'Empty') + '</span><span class="cnt">' + n + '</span></button>';
    });
    $('mRooms').innerHTML = h || '<div class="mnote">No room matches “' + esc(st.filter) + '”.</div>';
    [].forEach.call($('mRooms').querySelectorAll('[data-room]'), function (b) { b.onclick = function () { pick(b.getAttribute('data-room')); }; });
  }
  function pick(id) {
    st.room = id; rooms();
    var r = roomById(id);
    $('mMediaTitle').innerHTML = 'Media for ' + esc(r.label);
    $('mMediaBody').innerHTML = '<div class="mnote">Loading what this room has…</div>';
    status('', '');
    refreshRoom(id, function (err) {
      if (st.room !== id) return;
      if (err) status('Could not read this room now; showing the last copy.', 'bad');
      rooms(); media();
    });
  }
  // step 2: "Assigned now" and the folder browser, ticked from the room's list
  function media() {
    var r = roomById(st.room);
    if (!r) { $('mMediaTitle').textContent = 'Its media'; $('mMediaBody').innerHTML = '<div class="mnote">Choose a room first.</div>'; return; }
    $('mMediaBody').innerHTML =
      '<div class="msub">Assigned now <span id="mHaveN"></span></div><div class="mlist short" id="mHave"></div>' +
      '<div class="msub">Add from MediaCare</div><div class="crumbs" id="mCrumbs"></div>' +
      '<input type="text" id="mFFilter" placeholder="Find in this folder" aria-label="Find in this folder" value="' + esc(st.ffilter) + '">' +
      '<div class="mlist" id="mFiles"></div>';
    $('mFFilter').oninput = function () { st.ffilter = this.value; files(); };
    have(); open(st.path, true);
  }
  function have() {
    var r = roomById(st.room); if (!r || !$('mHave')) return;
    $('mHaveN').textContent = '(' + r.prescribed.length + ')';
    $('mHave').innerHTML = r.prescribed.length ? r.prescribed.map(function (x) {
      var rel = String(x.url || '').replace(/^\/+/, '').replace(/^MediaCareContent\//i, ''), pn = r.playNow.some(function (y) { return isItem(y, rel); });
      return row(rel, x.title || title(rel), rel + (pn ? ' · also sent as “play now”' : ''), true);
    }).join('') : '<div class="mnote">Nothing yet. Tick files below to assign them.</div>';
    wireTicks($('mHave'));
  }
  function row(rel, name, sub, on) {
    var sv = st.saving[low(rel)], busy = sv && sv.text;
    if (sv) on = sv.on;   // while saving, show what was chosen
    return '<label class="mrow' + (on ? ' on' : '') + (busy ? ' busy' : '') + '"><input type="checkbox" data-rel="' + esc(rel) + '"' + (on ? ' checked' : '') + (busy ? ' disabled' : '') + '>' +
      '<span class="ico">' + (AUDIO.test(rel) ? '🎵' : '🎬') + '</span><span class="nm">' + esc(name) + '<small>' + esc(sub) + '</small></span>' +
      (busy ? '<span class="sv">' + esc(busy) + '</span>' : '') + '</label>';
  }
  function crumbs() {
    var parts = st.path ? st.path.replace(/\/$/, '').split('/') : [], h = '<button type="button" data-go="">MediaCareContent</button>', acc = '';
    parts.forEach(function (p) { acc += p + '/'; h += '<span>›</span><button type="button" data-go="' + esc(acc) + '">' + esc(p) + '</button>'; });
    $('mCrumbs').innerHTML = h;
    [].forEach.call($('mCrumbs').querySelectorAll('button'), function (b) { b.onclick = function () { open(b.getAttribute('data-go')); }; });
  }
  function open(path, keepFilter) {
    st.path = path; if (!keepFilter) { st.ffilter = ''; if ($('mFFilter')) $('mFFilter').value = ''; }
    crumbs(); $('mFiles').innerHTML = '<div class="mnote">Loading…</div>';
    listFolder(path, function (err) { if (st.path !== path || !$('mFiles')) return; if (err) { $('mFiles').innerHTML = '<div class="mnote bad">' + esc(err.message) + '</div>'; return; } files(); });
  }
  function files() {
    var L = st.lists[st.path], r = roomById(st.room); if (!L || !r || !$('mFiles')) return;
    var f = low(st.ffilter), dirs = L.filter(function (e) { return e.dir && low(e.name).indexOf(f) >= 0; }), med = L.filter(function (e) { return !e.dir && MEDIA.test(e.name) && low(e.name).indexOf(f) >= 0; });
    var h = dirs.map(function (e) { return '<button type="button" class="mrow dir" data-dir="' + esc(e.name) + '"><span class="ico">📁</span><span class="nm">' + esc(e.name) + '</span><span class="go">Open ›</span></button>'; }).join('') +
      med.map(function (e) { var rel = relOf(e.href); return row(rel, title(e.name), e.name, !!assigned(r, rel)); }).join('');
    $('mFiles').innerHTML = h || '<div class="mnote">' + (f ? 'Nothing here matches “' + esc(st.ffilter) + '”.' : 'No videos or audio in this folder.') + '</div>';
    [].forEach.call($('mFiles').querySelectorAll('[data-dir]'), function (b) { b.onclick = function () { open(st.path + b.getAttribute('data-dir') + '/'); }; });
    wireTicks($('mFiles'));
  }
  function wireTicks(box) {
    [].forEach.call(box.querySelectorAll('input[data-rel]'), function (c) { c.onchange = function () { toggle(c.getAttribute('data-rel'), c.checked); }; });
  }
  // tick = assign, untick = unassign; saved at once
  function toggle(rel, on) {
    var id = st.room, r = roomById(id), key = low(rel), name = title(rel), playNow = $('mPlayNow').checked;
    if (!r || st.saving[key]) return;
    st.saving[key] = { text: on ? 'Assigning…' : 'Removing…', on: on }; have(); files();
    status((on ? 'Assigning “' : 'Unassigning “') + name + '”…', '');
    changeRoom(id, function (pres, pn) {
      if (on) {
        if (!pres.some(function (x) { return isItem(x, rel); })) pres.push({ title: name, url: rel, image: '' });
        if (playNow && !pn.some(function (x) { return isItem(x, rel); })) pn.push({ title: name, url: rel, image: '' });
      } else {
        pres = pres.filter(function (x) { return !isItem(x, rel); });
        pn = pn.filter(function (x) { return !isItem(x, rel); });
      }
      return { pres: pres, pn: pn };
    }, function (err) {
      delete st.saving[key];
      if (st.room === id) { have(); files(); }
      rooms();
      if (err) status('Not saved: ' + (err.message || 'no answer from the hospital server') + '. Try again.', 'bad');
      else status((on ? '“' + name + '” assigned to ' : '“' + name + '” taken away from ') + r.label + '. The TV shows it now.', 'ok');
    });
  }

  W.LbaihMedia = {
    show: function () {
      if (!st.built) build();
      $('mBar').classList.remove('hide');
      if (!st.rooms) { rooms(); loadRooms(function () { rooms(); }); } else rooms();
      if (st.room) pick(st.room); else media();
    },
    hide: function () { if ($('mBar')) $('mBar').classList.add('hide'); }
  };
})(window, document);
