/* Lbaih TV — minimal Kuzzle v1 client for TVs (ES5, no SDK).
   WebSocket for live updates, plain HTTP as the fallback. Reconnects forever with back-off,
   re-subscribes after every reconnect, and times out every request so nothing hangs. */
(function (W) {
  'use strict';
  var U = W.U;

  function Kuzzle(opt) {
    this.opt = opt;
    this.ws = null;
    this.state = 'offline';        // offline | connecting | online
    this.pending = {};             // requestId -> {cb, timer}
    this.subs = [];                // {index, collection, filters, handler, channel, roomId}
    this.listeners = {};
    this.seq = 0;
    this.backoff = 1000;
    this.reconnectTimer = null;
    this.stopped = false;
  }
  var K = Kuzzle.prototype;

  K.on = function (ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); };
  K.emit = function (ev, a) { var l = this.listeners[ev] || []; for (var i = 0; i < l.length; i++) { try { l[i](a); } catch (e) { U.log('listener error', ev, e && e.message); } } };
  K.base = function (scheme) {
    var C = W.LBAIH_CONFIG;   // through the preview server's relay when there is one (config.js kuzzleUrl)
    return C && C.kuzzleUrl ? C.kuzzleUrl(scheme, this.opt.host, this.opt.port, this.opt.ssl) : scheme + (this.opt.ssl ? 's' : '') + '://' + this.opt.host + ':' + this.opt.port;
  };

  K.connect = function () {
    var self = this;
    if (self.stopped || self.state !== 'offline') return;
    if (!W.WebSocket) { self.emit('state', 'http-only'); return; }
    self.state = 'connecting';
    var ws;
    try { ws = new W.WebSocket(self.base('ws')); } catch (e) { self.state = 'offline'; self.retry(); return; }
    self.ws = ws;
    var openTimer = setTimeout(function () { if (self.state === 'connecting') { try { ws.close(); } catch (e) { /* */ } } }, 8000);
    ws.onopen = function () {
      clearTimeout(openTimer);
      self.state = 'online'; self.backoff = 1000;
      self.emit('state', 'online');
      self.resubscribe();
    };
    ws.onmessage = function (e) { self.receive(e.data); };
    ws.onerror = function () { /* onclose follows */ };
    ws.onclose = function () {
      clearTimeout(openTimer);
      if (self.ws !== ws) return;
      self.ws = null; self.state = 'offline';
      for (var i = 0; i < self.subs.length; i++) { self.subs[i].channel = null; self.subs[i].roomId = null; }
      U.each(self.pending, function (p, id) { clearTimeout(p.timer); delete self.pending[id]; try { p.cb({ message: 'connection lost' }); } catch (e) { /* */ } });
      self.emit('state', 'offline');
      self.retry();
    };
  };
  K.retry = function () {
    var self = this;
    if (self.stopped || self.reconnectTimer) return;
    var wait = self.backoff + Math.floor(Math.random() * 500);
    self.backoff = Math.min(self.backoff * 2, 30000);
    self.reconnectTimer = setTimeout(function () { self.reconnectTimer = null; self.connect(); }, wait);
  };

  K.receive = function (raw) {
    var m;
    try { m = JSON.parse(raw); } catch (e) { return; }
    if (m.requestId && this.pending[m.requestId]) {
      var p = this.pending[m.requestId]; delete this.pending[m.requestId]; clearTimeout(p.timer);
      if (m.error || (m.status && m.status >= 400)) p.cb(m.error || { message: 'status ' + m.status });
      else p.cb(null, m.result);
      return;
    }
    // realtime notification: Kuzzle puts the subscription channel in "room"
    if (m.room) {
      for (var i = 0; i < this.subs.length; i++) {
        var s = this.subs[i];
        if (s.channel === m.room || (s.roomId && String(m.room).indexOf(s.roomId) === 0)) { try { s.handler(m); } catch (e) { U.log('notification handler', e && e.message); } }
      }
    }
  };

  // one request over the WebSocket; cb(err, result)
  K.wsQuery = function (req, cb) {
    var self = this, id = 'tv' + (++self.seq) + '-' + new Date().getTime();
    req.requestId = id;
    if (self.opt.jwt) req.jwt = self.opt.jwt;
    self.pending[id] = { cb: cb, timer: setTimeout(function () { if (self.pending[id]) { delete self.pending[id]; cb({ message: 'timeout' }); } }, self.opt.requestTimeoutMs) };
    try { self.ws.send(JSON.stringify(req)); } catch (e) { clearTimeout(self.pending[id].timer); delete self.pending[id]; cb({ message: 'send failed' }); }
  };

  // HTTP fallback for the few calls the TV needs
  K.http = function (method, path, body, cb) {
    var self = this, x = new W.XMLHttpRequest(), done = false;
    function finish(err, res) { if (done) return; done = true; cb(err, res); }
    try {
      x.open(method, self.base('http') + path, true);
      x.timeout = self.opt.requestTimeoutMs;
      x.setRequestHeader('Content-Type', 'application/json');
      if (self.opt.jwt) x.setRequestHeader('Authorization', 'Bearer ' + self.opt.jwt);
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        var j = null; try { j = JSON.parse(x.responseText); } catch (e) { /* */ }
        if (!j) { finish({ message: 'http ' + x.status }); return; }
        if (j.error) finish(j.error); else finish(null, j.result);
      };
      x.ontimeout = function () { finish({ message: 'timeout' }); };
      x.onerror = function () { finish({ message: 'network' }); };
      x.send(body ? JSON.stringify(body) : null);
    } catch (e) { finish({ message: 'http failed' }); }
  };

  /* ---- the calls the app uses ---- */
  K.get = function (index, collection, id, cb) {
    if (this.state === 'online') this.wsQuery({ controller: 'document', action: 'get', index: index, collection: collection, _id: id }, cb);
    else this.http('GET', '/' + index + '/' + collection + '/' + encodeURIComponent(id), null, cb);
  };
  K.search = function (index, collection, query, size, cb) {
    var body = query || {};
    if (this.state === 'online') this.wsQuery({ controller: 'document', action: 'search', index: index, collection: collection, body: body, size: size || 500 }, cb);
    else this.http('POST', '/' + index + '/' + collection + '/_search?size=' + (size || 500), body, cb);
  };
  K.create = function (index, collection, doc, cb) {
    if (this.state === 'online') this.wsQuery({ controller: 'document', action: 'create', index: index, collection: collection, body: doc }, cb);
    else this.http('POST', '/' + index + '/' + collection + '/_create', doc, cb);
  };
  K.serverNow = function (cb) {
    if (this.state === 'online') this.wsQuery({ controller: 'server', action: 'now' }, cb);
    else this.http('GET', '/_now', null, cb);
  };

  K.subscribe = function (index, collection, filters, handler) {
    var s = { index: index, collection: collection, filters: filters || {}, handler: handler, channel: null, roomId: null };
    this.subs.push(s);
    if (this.state === 'online') this.sendSub(s);
    return s;
  };
  K.unsubscribe = function (s) {
    var i = this.subs.indexOf(s); if (i >= 0) this.subs.splice(i, 1);
    if (s.roomId && this.state === 'online') this.wsQuery({ controller: 'realtime', action: 'unsubscribe', body: { roomId: s.roomId } }, function () { });
  };
  K.sendSub = function (s) {
    var self = this;
    self.wsQuery({ controller: 'realtime', action: 'subscribe', index: s.index, collection: s.collection, body: s.filters, scope: 'all', users: 'none', state: 'done' },
      function (err, res) {
        if (err || !res) { U.log('subscribe failed', err && err.message); self.emit('subfail', s); return; }
        s.channel = res.channel; s.roomId = res.roomId;
        self.emit('subscribed', s);
      });
  };
  K.resubscribe = function () { for (var i = 0; i < this.subs.length; i++) this.sendSub(this.subs[i]); };

  W.Kuzzle = Kuzzle;
})(window);
