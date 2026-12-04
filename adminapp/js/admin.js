/* Lbaih — the hospital settings page (adminapp/index.html).
   Reads and saves whiteboard / lbaihSettings / constantLbaih in Kuzzle over its web API. The fields, their
   wording and their checks come from js/site-settings.js, the same list the TVs use. */
(function (W, D) {
  'use strict';
  var CFG = W.LBAIH_CONFIG, SS = W.LbaihSiteSettings, KC = CFG.kuzzle, ST = KC.settings;
  var $ = function (id) { return D.getElementById(id); };
  var saved = null, values = {}, initial = {}, docExists = false, savedAt = null;

  /* ---------- Kuzzle web API ---------- */
  var kz = (W.localStorage && W.localStorage.getItem('lbaih.admin.kuzzle')) || ((KC.ssl ? 'https://' : 'http://') + KC.host + ':' + KC.port);
  // "http://host:port" -> the address the page uses (through the preview server's relay when there is one)
  function via(u) { var m = /^(https?):\/\/([^:\/]+):(\d+)\/?$/i.exec(u); return m && CFG.kuzzleUrl ? CFG.kuzzleUrl('http', m[2], +m[3], m[1].toLowerCase() === 'https') : u; }
  function call(method, path, body, cb, base) {
    var x = new W.XMLHttpRequest();
    x.open(method, via(base || kz) + path, true); x.timeout = 10000;
    x.setRequestHeader('Content-Type', 'application/json');
    if (KC.jwt) x.setRequestHeader('Authorization', 'Bearer ' + KC.jwt);
    x.onload = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* */ } cb(j && j.error ? j.error : (j ? null : { message: 'no answer' }), j && j.result, x.status); };
    x.onerror = x.ontimeout = function () { cb({ message: 'not reachable' }, null, 0); };
    x.send(body ? JSON.stringify(body) : null);
  }
  function kzUrl(host, port, ssl) { return (ssl ? 'https://' : 'http://') + host + ':' + port; }
  function bare(u) { return u.replace(/^https?:\/\//, ''); }
  function current() { var m = /^(https?):\/\/([^:\/]+):(\d+)/i.exec(kz) || []; return { host: m[2] || KC.host, port: +(m[3] || KC.port), ssl: m[1] === 'https' }; }
  // does a Kuzzle server answer, and does it hold the whiteboard rooms? cb(ok, text)
  function checkKuzzle(base, cb) {
    call('GET', '/_serverInfo', null, function (err) {
      if (err) { cb(false, 'No answer from ' + bare(base) + '. Check the address and port, or whether the server is on.'); return; }
      call('GET', '/' + KC.index + '/' + KC.collections.devices + '/_exists', null, function (err2, ex) {
        if (err2 || ex !== true) { cb(false, 'Kuzzle answers at ' + bare(base) + ', but it has no whiteboard rooms. Set the rooms up on that server first.'); return; }
        cb(true, 'Kuzzle answers at ' + bare(base) + ' and has the whiteboard rooms.');
      }, base);
    }, base);
  }
  // write the settings document on one server, making the collection the first time; cb(err)
  function writeDoc(base, doc, cb) {
    call('GET', '/' + KC.index + '/' + encodeURIComponent(ST.collection) + '/_exists', null, function (err, exists) {
      function put() { call('PUT', docPath(), SS.wrap(doc), function (e3) { cb(e3); }, base); }
      if (exists === true) { put(); return; }
      call('PUT', '/' + KC.index + '/' + encodeURIComponent(ST.collection), null, function (e2) {
        if (e2 && !/already exist/i.test(e2.message || '')) { cb(e2); return; }
        put();
      }, base);
    }, base);
  }
  function docPath() { return '/' + KC.index + '/' + encodeURIComponent(ST.collection) + '/' + encodeURIComponent(ST.id); }
  function setConn(ok, text) { $('conn').className = 'conn ' + (ok ? 'ok' : 'bad'); $('connText').textContent = text; }

  // read the saved settings (none yet is fine: the starting values are shown)
  function load(cb) {
    setConn(false, 'Connecting…'); $('conn').className = 'conn';
    call('GET', docPath(), null, function (err, res, status) {
      if (err && status !== 404) { setConn(false, 'Hospital server not reachable'); cb(false); return; }
      setConn(true, 'Connected to ' + kz.replace(/^https?:\/\//, ''));
      docExists = !err && !!res;
      saved = docExists ? SS.unwrap(res._source) : {};
      savedAt = saved.updatedAt || null;
      cb(true);
    });
  }

  /* ---------- PIN ---------- */
  function currentPin() { return String(saved && saved.setupPin ? saved.setupPin : CFG.room.setupPin); }
  $('gateForm').onsubmit = function (ev) {
    ev.preventDefault();
    if (!saved) { $('pinErr').textContent = 'Connect to the hospital server first.'; return; }
    if ($('pin').value !== currentPin()) { $('pinErr').textContent = 'That PIN is not right.'; $('pin').value = ''; $('pin').focus(); return; }
    $('gate').classList.add('hide'); open(); $('tabs').classList.remove('hide');
  };
  /* ---------- tabs: Hospital settings / Assign media (js/media.js) ---------- */
  function tab(name) {
    [].forEach.call(D.querySelectorAll('#tabs .tab'), function (b) { var on = b.getAttribute('data-tab') === name; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $('app').classList.toggle('hide', name !== 'settings'); $('bar').classList.toggle('hide', name !== 'settings');
    $('media').classList.toggle('hide', name !== 'media');
    if (W.LbaihMedia) { if (name === 'media') W.LbaihMedia.show(); else W.LbaihMedia.hide(); }
  }
  [].forEach.call(D.querySelectorAll('#tabs .tab'), function (b) { b.onclick = function () { tab(b.getAttribute('data-tab')); }; });
  // what the Assign media tab needs from this page
  W.LbaihAdmin = {
    call: function (method, path, body, cb) { call(method, path, body, cb); },
    index: KC.index, devices: KC.collections.devices,
    // the MediaCare address as saved in the hospital settings (or the starting value), e.g. http://192.168.1.20:8080/MediaCareContent/
    mediacareUrl: function () { var f = SS.FIELDS.filter(function (x) { return x.type === 'mediacare'; })[0], r = f ? SS.check(f, initial[f.k]) : null; return r && r.ok ? r.value : (CFG.mediacare && CFG.mediacare.url) || ''; }
  };
  $('kzGo').onclick = function () {
    var a = $('kzAddr').value.replace(/^\s+|\s+$/g, ''); if (!a) return;
    if (!/^https?:\/\//i.test(a)) a = 'http://' + a;
    if (!/:\d+$/.test(a)) a += ':7512';
    kz = a; try { W.localStorage.setItem('lbaih.admin.kuzzle', a); } catch (e) { /* */ }
    start();
  };
  function start() {
    load(function (ok) {
      $('srvBox').classList.toggle('hide', ok);
      $('kzAddr').value = kz.replace(/^https?:\/\//, '');
      if (ok) $('pin').focus();
    });
  }

  /* ---------- the form ---------- */
  var LEADS = {
    media: 'The hospital’s MediaCare server, which holds the education videos, movies, relaxing scenes and audio.',
    server: 'Every TV gets its rooms and patients from here. When you save a new address, each TV checks it first, then restarts on it, and goes back to the old one by itself if it cannot connect within 3 minutes.',
    hospital: 'What patients see about the hospital.',
    screen: 'How the TV behaves in the patient’s room.',
    prayer: 'Prayer times are worked out on each TV from the hospital’s place and time zone.',
    staff: 'Change the PIN when staff who knew it leave. Write the new PIN down before saving.'
  };
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function shown(f, v) { return f.type === 'bool' ? (v === true || v === 'true') : (v == null ? '' : String(v)); }

  /* MediaCare: shown as two boxes, address and port. What is saved stays one value, "address:port" (plus any
     unusual folder), which the TVs already understand (js/site-settings.js mediacareAddress). */
  var MC_PORT = 8080, mc = { host: '', port: '', path: '' };
  function splitMc(v) {
    var m = /^(?:https?:\/\/)?([^\/:]*)(?::(\d*))?(\/.*)?$/i.exec(String(v == null ? '' : v).replace(/^\s+|\s+$/g, '')) || [];
    var path = m[3] && !/^\/(MediaCareContent\/?)?$/i.test(m[3]) ? m[3] : '';
    return { host: m[1] || '', port: m[2] || (m[1] ? String(MC_PORT) : ''), path: path };
  }
  function joinMc(o) { var h = String(o.host).replace(/^\s+|\s+$/g, ''), p = String(o.port).replace(/^\s+|\s+$/g, ''); return h ? h + (p ? ':' + p : '') + (o.path || '') : ''; }
  function mcPortError() { var p = String(mc.port).replace(/^\s+|\s+$/g, ''); return !p ? 'Fill in the port (MediaCare normally uses 8080).' : (!/^\d+$/.test(p) || +p < 1 || +p > 65535) ? 'The port is a number from 1 to 65535.' : ''; }

  function open() {
    // what the page starts from: the saved value, else what the TVs use now (.env)
    var now = SS.read(CFG);
    SS.FIELDS.forEach(function (f) {
      var v = saved.hasOwnProperty(f.k) ? saved[f.k] : now[f.k];
      if (f.move && !saved.hasOwnProperty(f.k)) { var cu = current(); v = f.k === 'kuzzleHost' ? cu.host : f.k === 'kuzzlePort' ? cu.port : cu.ssl; }
      if (f.type === 'mediacare') { mc = splitMc(v); v = joinMc(mc); }
      values[f.k] = initial[f.k] = shown(f, v);
    });
    $('firstNote').classList.toggle('hide', docExists);
    var html = '', nav = '';
    SS.GROUPS.forEach(function (g) {
      var fs = SS.FIELDS.filter(function (f) { return f.g === g[0]; });
      nav += '<a href="#s-' + g[0] + '">' + esc(g[1]) + '</a>';
      html += '<section id="s-' + g[0] + '"><h2>' + esc(g[1]) + '</h2><p class="lead">' + esc(LEADS[g[0]] || '') + '</p><div class="rows">' + fs.map(row).join('') + '</div></section>';
    });
    nav += '<div class="meta" id="meta"></div>';
    $('form').innerHTML = html; $('nav').innerHTML = nav;
    $('app').classList.remove('hide'); $('bar').classList.remove('hide');
    wire(); meta(); status();
  }
  function row(f) {
    var id = 'f-' + f.k, v = values[f.k], ctl;
    if (f.type === 'bool') ctl = '<div class="line"><button type="button" class="sw" role="switch" id="' + id + '" aria-checked="' + (v ? 'true' : 'false') + '" aria-labelledby="l-' + f.k + '"></button><span class="unit" id="t-' + f.k + '">' + (v ? 'On' : 'Off') + '</span></div>';
    else if (f.type === 'select') ctl = '<select id="' + id + '">' + f.options.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>';
    else if (f.type === 'int' || f.type === 'number') ctl = '<div class="line"><input type="number" id="' + id + '" value="' + esc(v) + '" min="' + f.min + '" max="' + f.max + '" step="' + (f.type === 'int' ? 1 : 'any') + '">' + (f.unit ? '<span class="unit">' + esc(f.unit) + '</span>' : '') + '</div>';
    else if (f.type === 'mediacare') ctl = '<input type="text" id="' + id + '" value="' + esc(mc.host) + '" placeholder="192.168.1.20" aria-label="MediaCare server address" spellcheck="false" autocomplete="off">' +
      '<div class="line"><label class="unit" for="f-mediacarePort">Port</label><input type="number" class="mcport" id="f-mediacarePort" value="' + esc(mc.port) + '" min="1" max="65535" step="1" placeholder="' + MC_PORT + '">' +
      '<button type="button" class="btn" id="probe">Check</button></div><span class="probe" id="probeOut"></span>';
    else ctl = (f.type === 'host' ? '<div class="line">' : '') + '<input type="' + (f.type === 'pin' ? 'password' : 'text') + '" id="' + id + '" value="' + esc(v) + '"' + (f.dir ? ' dir="' + f.dir + '"' : '') +
      (f.type === 'pin' ? ' inputmode="numeric" maxlength="4"' : '') + (f.type === 'time' ? ' placeholder="21:00" maxlength="5"' : '') + ' spellcheck="false" autocomplete="off">' +
      (f.type === 'host' ? '<button type="button" class="btn" id="probeKz">Check</button></div><span class="probe" id="probeKzOut"></span>' : '');
    return '<div class="row" id="r-' + f.k + '"><div><label for="' + id + '" id="l-' + f.k + '">' + esc(f.label) + '</label><div class="help">' + esc(f.help || '') + '</div></div>' +
      '<div class="ctl">' + ctl + '<span class="err" id="e-' + f.k + '"></span></div></div>';
  }
  function wire() {
    SS.FIELDS.forEach(function (f) {
      var el = $('f-' + f.k);
      if (f.type === 'bool') el.onclick = function () { values[f.k] = !values[f.k]; el.setAttribute('aria-checked', values[f.k] ? 'true' : 'false'); $('t-' + f.k).textContent = values[f.k] ? 'On' : 'Off'; changed(f); };
      else if (f.type === 'mediacare') {
        var pe = $('f-mediacarePort');
        el.oninput = el.onchange = pe.oninput = pe.onchange = function () { mc.host = el.value; mc.port = pe.value; values[f.k] = joinMc(mc); changed(f); };
      }
      else el.oninput = el.onchange = function () { values[f.k] = el.value; changed(f); };
    });
    if ($('probe')) $('probe').onclick = probe;
    if ($('probeKz')) $('probeKz').onclick = probeKz;
  }
  function changed(f) {
    var r = SS.check(f, values[f.k]);
    if (f.type === 'mediacare' && r.ok && mcPortError()) r = { ok: false, error: mcPortError() };
    if (f.type === 'mediacare' && !String(mc.host).replace(/\s/g, '')) r = { ok: false, error: 'Fill in the server address, for example 192.168.1.20.' };
    $('r-' + f.k).classList.toggle('bad', !r.ok); $('e-' + f.k).textContent = r.ok ? '' : r.error;
    if (f.type === 'mediacare') { $('probeOut').textContent = ''; $('probeOut').className = 'probe'; }
    if (f.move && $('probeKzOut')) { $('probeKzOut').textContent = ''; $('probeKzOut').className = 'probe'; }
    status();
  }
  function dirty() { return SS.FIELDS.some(function (f) { return String(values[f.k]) !== String(initial[f.k]); }); }
  function status(text, cls) {
    var d = dirty(); $('save').disabled = !d && docExists; $('undo').disabled = !d;
    $('status').className = 'st ' + (cls || (d ? 'dirty' : ''));
    $('status').textContent = text || (d ? 'You have changes that are not saved yet.' : docExists ? 'No changes.' : 'Not saved yet. Save to use these settings on every TV.');
  }
  function meta() {
    $('meta').innerHTML = (savedAt ? 'Last saved ' + esc(new Date(savedAt).toLocaleString()) + '.' : 'Not saved yet.') + '<br>Server: ' + esc(kz.replace(/^https?:\/\//, ''));
  }
  $('undo').onclick = function () { SS.FIELDS.forEach(function (f) { values[f.k] = initial[f.k]; }); $('form').innerHTML = ''; open(); };

  // can the MediaCare address be reached from this computer?
  function probe() {
    var f = SS.FIELDS.filter(function (x) { return x.type === 'mediacare'; })[0], r = SS.check(f, values[f.k]), out = $('probeOut');
    if (!r.ok || mcPortError()) { changed(f); return; }
    out.className = 'probe'; out.textContent = 'Checking ' + r.value + ' …';
    var done = false, t = setTimeout(function () { end(false); }, 7000);
    function end(ok) { if (done) return; done = true; clearTimeout(t); out.className = 'probe ' + (ok ? 'ok' : 'bad'); out.textContent = ok ? 'MediaCare answers at ' + r.value : 'No answer from ' + r.value + '. Check the address, or whether the server is on.'; }
    if (W.fetch) W.fetch(r.value, { mode: 'no-cors', cache: 'no-store' }).then(function () { end(true); }, function () { end(false); });
    else end(false);
  }

  // the Kuzzle server the page's fields name, or null while they are not valid
  function wantedKuzzle() {
    var f = {}; SS.FIELDS.forEach(function (x) { f[x.k] = x; });
    var h = SS.check(f.kuzzleHost, values.kuzzleHost), p = SS.check(f.kuzzlePort, values.kuzzlePort);
    return h.ok && p.ok ? { host: h.value, port: p.value, ssl: values.kuzzleSsl === true } : null;
  }
  function probeKz() {
    var w = wantedKuzzle(), out = $('probeKzOut');
    if (!w) { SS.FIELDS.forEach(function (f) { if (f.move) changed(f); }); return; }
    out.className = 'probe'; out.textContent = 'Checking ' + w.host + ':' + w.port + ' …';
    checkKuzzle(kzUrl(w.host, w.port, w.ssl), function (ok, text) { out.className = 'probe ' + (ok ? 'ok' : 'bad'); out.textContent = text; });
  }

  // save: the collection is made the first time, then the one settings document is written
  $('save').onclick = function () {
    var b = SS.build(values);
    var mcf = SS.FIELDS.filter(function (x) { return x.type === 'mediacare'; })[0];
    if (mcf && !b.errors[mcf.k] && mcPortError()) b.errors[mcf.k] = mcPortError();
    var bad = Object.keys(b.errors);
    SS.FIELDS.forEach(function (f) { $('r-' + f.k).classList.toggle('bad', !!b.errors[f.k]); $('e-' + f.k).textContent = b.errors[f.k] || ''; });
    if (bad.length) { status('Some settings need fixing first (marked in red).', 'bad'); $('f-' + bad[0]).focus(); return; }
    var pinChanged = saved.setupPin ? b.doc.setupPin !== String(saved.setupPin) : b.doc.setupPin !== String(CFG.room.setupPin);
    if (pinChanged && !W.confirm('The staff PIN changes to ' + b.doc.setupPin + ' on every TV and on this page. Save?')) return;
    var w = wantedKuzzle(), cu = current(), newBase = kzUrl(w.host, w.port, w.ssl), moving = newBase !== kzUrl(cu.host, cu.port, cu.ssl);
    if (moving && !W.confirm('Every TV will move to the Kuzzle server ' + bare(newBase) + '.\n\nEach TV checks it first, and goes back to ' + bare(kz) + ' by itself if it cannot connect. Make sure the new server has the same whiteboard rooms.\n\nMove all TVs?')) return;
    b.doc.updatedAt = Date.now();
    $('save').disabled = true; status(moving ? 'Checking the new Kuzzle server…' : 'Saving…');
    function fail(text) { $('save').disabled = false; status(text, 'bad'); }
    function done() {
      saved = b.doc; docExists = true; savedAt = b.doc.updatedAt;
      SS.FIELDS.forEach(function (f) { initial[f.k] = values[f.k]; });
      $('firstNote').classList.add('hide');
      if (moving) { kz = newBase; try { W.localStorage.setItem('lbaih.admin.kuzzle', kz); } catch (e) { /* */ } setConn(true, 'Connected to ' + bare(kz)); }
      meta();
      status(moving ? 'Saved on both servers. The TVs move to ' + bare(newBase) + ' within a few minutes.' : 'Saved. The TVs are using these settings now (a TV that is switched off or offline picks them up when it is back).', 'ok');
    }
    function saveHere() { writeDoc(kz, b.doc, function (err) { if (err) { fail('Not saved: ' + (err.message || 'the hospital server did not accept it') + '. Try again.'); return; } done(); }); }
    if (!moving) { saveHere(); return; }
    // the new server first: the TVs must find the same settings there, or they would be sent back
    checkKuzzle(newBase, function (ok, text) {
      if (!ok) { fail('Not saved. ' + text); return; }
      status('Saving on the new server…');
      writeDoc(newBase, b.doc, function (err) {
        if (err) { fail('Not saved: the new server did not accept the settings (' + (err.message || 'error') + ').'); return; }
        status('Saving on the current server…'); saveHere();
      });
    });
  };
  W.addEventListener('beforeunload', function (ev) { if (saved && dirty()) { ev.preventDefault(); ev.returnValue = ''; } });

  start();
})(window, document);
