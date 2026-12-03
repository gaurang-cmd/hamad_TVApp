/* Lbaih TV — LG Pro:Centric connector (IDCAP).
   LG's idcap.js (IDCAP JS extension 1.1.1, in LG's IDCAP documentation package) talks to the TV's
   middleware over a local WebSocket: ws://127.0.0.1:8153/hcap_command. It sends one JSON command at a
   time, {command_id, command:"idcap://...", parameters}, gets back {command_id, result:true|false, ...},
   and receives events as {command_id:"event", command:"idcap::<name>", ...}.
   LG's file uses modern JavaScript that older TVs cannot run, so this is the same protocol in ES5.
   If LG's own idcap.js is loaded (newer TVs), it is used instead.
   Every call used here is from LG's IDCAP API reference (Commercial TV, IDPN 100+). */
(function (W) {
  'use strict';
  var U = W.U, CFG = W.LBAIH_CONFIG;

  /* ---------- minimal ES5 IDCAP client (same wire protocol as LG idcap.js 1.1.1) ---------- */
  var Client = { ws: null, open: false, connecting: false, queue: [], busy: false, seq: 0, tries: 0, maxTries: 4 };
  Client.connect = function () {
    if (Client.open || Client.connecting) return;
    Client.connecting = true;
    var ws;
    try { ws = new W.WebSocket('ws://127.0.0.1:8153/hcap_command'); } catch (e) { Client.connecting = false; return; }
    Client.ws = ws;
    ws.onopen = function () { Client.connecting = false; Client.open = true; Client.tries = 0; Client.pump(); };
    ws.onmessage = function (ev) {
      var a; try { a = JSON.parse(ev.data); } catch (e) { return; }
      if (a.command_id === 'event') {
        // the middleware's events become DOM events, exactly as LG's library does
        try {
          var evt = document.createEvent('HTMLEvents'); evt.initEvent(a.command, true, false);
          for (var k in a) if (a.hasOwnProperty(k)) evt[k] = a[k];
          document.dispatchEvent(evt);
        } catch (e2) { /* */ }
        return;
      }
      var head = Client.queue[0];
      if (head && head.id === a.command_id) {
        Client.queue.shift(); clearTimeout(head.timer);
        try { if (a.result) head.ok(a); else head.fail(a); } catch (e3) { U.log('idcap callback', e3 && e3.message); }
      }
      Client.busy = false; Client.pump();
    };
    ws.onclose = function () {
      Client.open = false; Client.connecting = false; Client.busy = false; Client.tries++;
      if (Client.tries < Client.maxTries) setTimeout(Client.connect, 50 * Client.tries);
      else { var q = Client.queue; Client.queue = []; for (var i = 0; i < q.length; i++) { clearTimeout(q[i].timer); q[i].fail({ errorMessage: 'IDCAP unavailable' }); } }
    };
    ws.onerror = function () { /* onclose follows */ };
  };
  Client.pump = function () {
    if (Client.busy || !Client.queue.length) return;
    if (!Client.open) { Client.connect(); return; }
    Client.busy = true;
    try { Client.ws.send(Client.queue[0].text); } catch (e) { Client.busy = false; }
  };
  Client.request = function (uri, opt) {
    opt = opt || {};
    Client.seq = Client.seq > 1024 ? 1 : Client.seq + 1;
    var id = String(Client.seq), body = { parameters: opt.parameters || {}, command_id: id, command: String(uri).toLowerCase() };
    var item = { id: id, text: JSON.stringify(body),
      ok: function (r) { if (opt.onSuccess) opt.onSuccess(r); },
      fail: function (r) { if (opt.onFailure) opt.onFailure(r || {}); } };
    // never let a stuck middleware hang the queue
    item.timer = setTimeout(function () {
      var i = Client.queue.indexOf(item); if (i < 0) return;
      Client.queue.splice(i, 1); if (i === 0) Client.busy = false;
      item.fail({ errorMessage: 'timeout' }); Client.pump();
    }, 6000);
    // LG's library first announces its version; the middleware expects it
    if (!Client.announced) { Client.announced = true; Client.queue.push({ id: '0', text: '{"command_id":"0","command":"notify_sdk_version","parameters":{"idcap_js_extension_version":"1.1.1"}}', ok: function () { }, fail: function () { }, timer: null }); }
    Client.queue.push(item);
    Client.pump();
  };

  /* ---------- connector ---------- */
  var LG = { kind: 'browser', ready: false, info: {}, displayW: 1280, displayH: 720, current: null, listeners: [] };
  function onTv() { return !!(W.PalmSystem || /Web0S|webOS|SmartTV|WebAppManager/i.test(navigator.userAgent)); }
  function req(uri, params, cb) {
    var api = LG.kind !== 'idcap' ? null : ((W.idcap && typeof W.idcap.request === 'function' && !W.idcap.isRemote) ? W.idcap : Client);
    if (!api) { cb && cb({ errorMessage: 'not an LG Pro:Centric TV' }); return; }
    try {
      api.request(uri, { parameters: params || {},
        onSuccess: function (r) { cb && cb(null, r || {}); },
        onFailure: function (e) { cb && cb(e || { errorMessage: 'failed' }); } });
    } catch (e) { cb && cb({ errorMessage: e && e.message }); }
  }
  LG.request = req;

  // find out what this TV can do; done(LG) is always called, within ~4 s
  LG.detect = function (done) {
    var finished = false;
    function finish() { if (!finished) { finished = true; done(LG); } }
    // only an LG TV has the middleware; on a desktop browser LG's library would just retry and fail
    if (!onTv() && U.param('lgtest') !== '1') { finish(); return; }
    LG.kind = 'idcap';
    var keys = ['model_name', 'serial_number', 'webos_version', 'platform_version', 'idpn', 'display_resolution', 'room_number', 'number_of_tuner'];
    var left = keys.length;
    setTimeout(finish, 4000);
    for (var i = 0; i < keys.length; i++) (function (k) {
      req('idcap://configuration/property/get', { key: k }, function (err, r) {
        if (!err && r.value !== undefined) { LG.info[k] = r.value; LG.ready = true; }
        if (--left === 0) {
          var m = /^(\d+)x(\d+)$/.exec(LG.info.display_resolution || ''); if (m) { LG.displayW = +m[1]; LG.displayH = +m[2]; }
          if (!LG.ready) LG.kind = W.hcap ? 'hcap' : 'browser';
          finish();
        }
      });
    })(keys[i]);
    // channel changes made by the TV itself (channel keys, start channel) keep the guide in step
    document.addEventListener('idcap::channel_changed', function (e) { LG.refreshCurrent(); LG.emit('channel', e); }, false);
    document.addEventListener('idcap::channel_status_changed', function () { LG.refreshCurrent(); }, false);
  };
  LG.on = function (fn) { LG.listeners.push(fn); };
  LG.emit = function (kind, data) { for (var i = 0; i < LG.listeners.length; i++) try { LG.listeners[i](kind, data); } catch (e) { /* */ } };
  LG.hasTuner = function () { return LG.ready || LG.kind === 'hcap'; };
  LG.roomNumber = function () { return CFG.room.useLgRoomNumber ? U.trim(String(LG.info.room_number || '')) : ''; };

  /* ---- channels ---- */
  // the IDCAP channel parameters for a configured channel
  LG.tuneParams = function (ch) {
    if (ch.tune) return ch.tune;
    var d = CFG.tv.defaultTune, p = { channelType: d.channelType };
    if (d.channelType === 'rf') p.rfBroadcastType = d.rfBroadcastType;
    if (d.channelType === 'ip') p.ipBroadcastType = d.ipBroadcastType || 'udp';
    if (d.by === 'majorMinor') { p.majorNumber = ch.n; p.minorNumber = ch.minor || 1; } else p.logicalNumber = ch.n;
    return p;
  };
  LG.tune = function (ch, cb) {
    var p = LG.tuneParams(ch);
    if (LG.ready) { req('idcap://tv/channel/change/request', p, function (err) { if (!err) LG.current = p; cb(!err, err); }); return; }
    if (LG.kind === 'hcap' && W.hcap && W.hcap.channel) {
      // older TVs with LG's hcap.js loaded: same call under its HCAP name (hcap.channel.requestChangeCurrentChannel)
      var C2 = W.hcap.channel, hp = {};
      for (var k in p) if (p.hasOwnProperty(k)) hp[k] = p[k];
      if (C2.ChannelType) hp.channelType = p.channelType === 'ip' ? C2.ChannelType.IP : C2.ChannelType.RF;
      if (C2.RfBroadcastType && p.rfBroadcastType) hp.rfBroadcastType = C2.RfBroadcastType[String(p.rfBroadcastType).toUpperCase()];
      if (C2.IpBroadcastType && p.ipBroadcastType) hp.ipBroadcastType = C2.IpBroadcastType[String(p.ipBroadcastType).toUpperCase()];
      hp.onSuccess = function () { cb(true); }; hp.onFailure = function (e) { cb(false, e); };
      try { C2.requestChangeCurrentChannel(hp); } catch (e) { cb(false, { errorMessage: e && e.message }); }
      return;
    }
    cb(false, { errorMessage: 'no tuner' });
  };
  // which configured channel is on now (matched on the parameters the TV reports)
  LG.refreshCurrent = function (cb) {
    if (!LG.ready) { cb && cb(null); return; }
    req('idcap://tv/channel/get', {}, function (err, r) {
      if (!err) { LG.current = r; LG.emit('current', r); }
      cb && cb(err ? null : r);
    });
  };
  LG.matchChannel = function (list, cur) {
    if (!cur) return null;
    for (var i = 0; i < list.length; i++) {
      var p = LG.tuneParams(list[i]), hit = true, any = false;
      for (var k in p) if (p.hasOwnProperty(k) && k !== 'channelType' && /Number|ip|port|frequency/.test(k)) { any = true; if (String(p[k]) !== String(cur[k])) hit = false; }
      if (any && hit) return list[i];
    }
    return null;
  };
  LG.programInfo = function (cb) {
    if (!LG.ready) { cb(null); return; }
    req('idcap://tv/channel/programinfo/get', {}, function (err, r) { cb(err ? null : r); });
  };
  LG.stopChannel = function () { if (LG.ready) req('idcap://tv/channel/stop', {}); };
  LG.replayChannel = function () { if (LG.ready) req('idcap://tv/channel/replay', {}); };

  /* ---- subtitles: pick the patient's language if the channel carries it ---- */
  LG.subtitles = function (on, lang, cb) {
    if (!LG.ready) { cb && cb(false); return; }
    req('idcap://tv/channel/subtitlelist/get', {}, function (err, r) {
      if (err || !r.list) { cb && cb(false); return; }
      var list = String(r.list).split(','), want = -1;
      for (var i = 0; i < list.length; i++) list[i] = U.trim(list[i]).toLowerCase();
      if (!on) want = list.indexOf('off');
      else {
        var codes = { en: ['en', 'eng'], ar: ['ar', 'ara'], fr: ['fr', 'fre', 'fra'] }[lang] || ['en'];
        for (var j = 0; j < list.length && want < 0; j++) if (codes.indexOf(list[j].replace('_hoh', '')) >= 0) want = j;
        if (want < 0) for (var k = 0; k < list.length && want < 0; k++) if (list[k] !== 'off' && list[k] !== 'xx') want = k;
      }
      if (want < 0) { cb && cb(false); return; }
      req('idcap://tv/channel/subtitleindex/set', { index: want }, function (e2) { cb && cb(!e2); });
    });
  };

  /* ---- the broadcast picture sits under the web page; place it where the page leaves a hole ---- */
  LG.videoRect = function (r) {
    if (!LG.ready) return;
    var sx = LG.displayW / (W.innerWidth || LG.displayW), sy = LG.displayH / (W.innerHeight || LG.displayH);
    req('idcap://video/size/set', { x: Math.round(r.left * sx), y: Math.round(r.top * sy), width: Math.round(r.width * sx), height: Math.round(r.height * sy) });
  };
  LG.videoFull = function () { if (LG.ready) req('idcap://video/size/set', { x: 0, y: 0, width: LG.displayW, height: LG.displayH }); };

  W.LG = LG;
})(window);
