/* Lbaih TV — core helpers: utilities, storage, hospital clock, remote keys.
   ES5 only (no arrow functions, let/const, template strings, classes). */
(function (W) {
  'use strict';
  var CFG = W.LBAIH_CONFIG;
  var U = {};

  U.esc = function (s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  U.each = function (o, fn) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) fn(o[k], k); };
  U.extend = function (a) {
    for (var i = 1; i < arguments.length; i++) { var b = arguments[i]; if (b) for (var k in b) if (Object.prototype.hasOwnProperty.call(b, k)) a[k] = b[k]; }
    return a;
  };
  U.find = function (arr, fn) { for (var i = 0; i < (arr || []).length; i++) if (fn(arr[i], i)) return arr[i]; return null; };
  U.isArr = function (a) { return Object.prototype.toString.call(a) === '[object Array]'; };
  U.trim = function (s) { return typeof s === 'string' ? s.replace(/^\s+|\s+$/g, '') : ''; };
  U.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  U.matches = function (el, sel) { var f = el.matches || el.webkitMatchesSelector || el.msMatchesSelector; return !!(f && f.call(el, sel)); };
  U.closest = function (el, sel) { while (el && el.nodeType === 1) { if (U.matches(el, sel)) return el; el = el.parentNode; } return null; };
  U.qs = function (sel, root) { return (root || document).querySelector(sel); };
  U.qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  U.param = function (name) {
    var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(W.location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : null;
  };
  U.log = function () {
    if (!W.console) return;
    var a = Array.prototype.slice.call(arguments); a.unshift('[lbaih]');
    try { W.console.log.apply(W.console, a); } catch (e) { /* */ }
  };
  U.store = {
    get: function (k, d) { try { var v = W.localStorage.getItem('lbaih.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: function (k, v) { try { W.localStorage.setItem('lbaih.' + k, JSON.stringify(v)); } catch (e) { /* */ } },
    del: function (k) { try { W.localStorage.removeItem('lbaih.' + k); } catch (e) { /* */ } }
  };

  /* ---- hospital clock, corrected against the Kuzzle server's time ---- */
  var skew = 0;
  U.setServerTime = function (ms) { if (ms > 1e12) skew = ms - new Date().getTime(); };
  U.now = function () { return new Date().getTime() + skew; };
  function offsetMin() { var o = CFG.hospital.utcOffsetMinutes; return (o === null || o === undefined) ? -new Date().getTimezoneOffset() : o; }
  U.local = function (ms) { return new Date((ms === undefined ? U.now() : ms) + offsetMin() * 60000); };
  U.hm = function (ms) { var d = U.local(ms); return U.pad(d.getUTCHours()) + ':' + U.pad(d.getUTCMinutes()); };
  U.minOfDay = function (ms) { var d = U.local(ms); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  U.atLocal = function (hhmm, dayOffset) {
    var p = String(hhmm).split(':'), d = U.local();
    var midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - offsetMin() * 60000;
    return midnight + ((dayOffset || 0) * 1440 + (+p[0]) * 60 + (+p[1] || 0)) * 60000;
  };
  U.offsetHours = function () { return offsetMin() / 60; };
  U.toMin = function (hhmm) { var p = String(hhmm).split(':'); return (+p[0]) * 60 + (+p[1] || 0); };

  /* ---- remote keys (LG Commercial TV key code list, IDCAP reference) ---- */
  U.KEY = {
    37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'ok', 32: 'ok',
    461: 'back', 8: 'back', 27: 'back', 1001: 'back', 10009: 'back',     // BACK 0x01CD, EXIT 0x03E9
    427: 'chup', 428: 'chdown', 33: 'chup', 34: 'chdown',               // CH_UP 0x01AB, CH_DOWN 0x01AC, PAGE keys
    458: 'guide', 457: 'info', 711: 'lastch', 602: 'portal', 1006: 'list',
    403: 'red', 404: 'green', 405: 'yellow', 406: 'blue',
    415: 'play', 19: 'pause', 413: 'stop', 412: 'rew', 417: 'ff'
  };
  U.keyName = function (e) {
    var c = e.keyCode || e.which;
    if (c >= 48 && c <= 57) return 'd' + (c - 48);
    if (c >= 96 && c <= 105) return 'd' + (c - 96);
    return U.KEY[c] || null;
  };

  /* ---- a drawn face, used where a TV has no colour emoji (1 = very unhappy ... 5 = very happy) ---- */
  U.face = function (level, color) {
    var mouth = { 1: 'M8 17c2-2.4 6-2.4 8 0', 2: 'M8.5 16.5c2-1.3 5-1.3 7 0', 3: 'M8.5 16h7', 4: 'M8.5 15c2 1.6 5 1.6 7 0', 5: 'M7.5 14.5c2.4 3 6.6 3 9 0' }[level] || 'M8.5 16h7';
    var c = color || 'currentColor';
    return '<svg viewBox="0 0 24 24" style="width:1em;height:1em;vertical-align:middle" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#ffd25a" stroke="#c99a1e" stroke-width="1"/>' +
      '<circle cx="9" cy="10" r="1.2" fill="#3a2a10"/><circle cx="15" cy="10" r="1.2" fill="#3a2a10"/><path d="' + mouth + '" fill="none" stroke="#3a2a10" stroke-width="1.6" stroke-linecap="round"/></svg>';
  };

  W.U = U;
})(window);
