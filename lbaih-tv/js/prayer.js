/* Lbaih TV — prayer times and qibla, calculated on the TV (no internet needed).
   Standard astronomical method (as used by PrayTimes.org). Methods give the Fajr/Isha rules;
   "qatar": Fajr 18°, Isha 90 minutes after Maghrib. Asr: standard (shadow = 1). */
(function (W) {
  'use strict';
  var U = W.U;
  var METHODS = {
    qatar:   { fajr: 18,   isha: { min: 90 } },
    makkah:  { fajr: 18.5, isha: { min: 90 } },
    mwl:     { fajr: 18,   isha: { deg: 17 } },
    isna:    { fajr: 15,   isha: { deg: 15 } },
    egypt:   { fajr: 19.5, isha: { deg: 17.5 } },
    karachi: { fajr: 18,   isha: { deg: 18 } }
  };
  var rad = Math.PI / 180;
  function dsin(d) { return Math.sin(d * rad); } function dcos(d) { return Math.cos(d * rad); } function dtan(d) { return Math.tan(d * rad); }
  function darcsin(x) { return Math.asin(x) / rad; } function darccos(x) { return Math.acos(x) / rad; }
  function darctan2(y, x) { return Math.atan2(y, x) / rad; } function darccot(x) { return Math.atan(1 / x) / rad; }
  function fix(a, b) { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; }

  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  function sunPos(jd) {
    var D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    var L = fix(q + 1.915 * dsin(g) + 0.020 * dsin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    var RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
    return { decl: darcsin(dsin(e) * dsin(L)), eqt: q / 15 - fix(RA, 24) };
  }

  // returns { fajr, sunrise, dhuhr, asr, maghrib, isha } as hospital-local minutes from midnight, for the given local date
  function times(y, m, d, lat, lng, tz, methodKey) {
    var M = METHODS[methodKey] || METHODS.qatar, jd = julian(y, m, d) - lng / (15 * 24);
    function midDay(t) { var eqt = sunPos(jd + t).eqt; return fix(12 - eqt, 24); }
    function angleTime(angle, t, ccw) {
      var decl = sunPos(jd + t).decl, noon = midDay(t);
      var c = (-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat));
      if (c > 1 || c < -1) return NaN;
      var T = darccos(c) / 15;
      return noon + (ccw ? -T : T);
    }
    function asrTime(factor, t) { var decl = sunPos(jd + t).decl; return angleTime(-darccot(factor + dtan(Math.abs(lat - decl))), t); }
    // two passes refine each time using the previous estimate
    var h = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, isha: 18 };
    for (var pass = 0; pass < 2; pass++) {
      h = {
        fajr: angleTime(M.fajr, h.fajr / 24, true),
        sunrise: angleTime(0.833, h.sunrise / 24, true),
        dhuhr: midDay(h.dhuhr / 24),
        asr: asrTime(1, h.asr / 24),
        sunset: angleTime(0.833, h.sunset / 24),
        isha: M.isha.deg ? angleTime(M.isha.deg, h.isha / 24) : h.isha
      };
    }
    var adj = tz - lng / 15, out = {};
    out.fajr = h.fajr + adj; out.sunrise = h.sunrise + adj; out.dhuhr = h.dhuhr + adj; out.asr = h.asr + adj;
    out.maghrib = h.sunset + adj;
    out.isha = M.isha.min ? out.maghrib + M.isha.min / 60 : h.isha + adj;
    U.each(out, function (v, k) { out[k] = Math.round(v * 60); });
    return out;
  }

  var NAMES = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var cache = { key: '', val: null };
  // today's five prayers with epoch ms, plus tomorrow's Fajr
  function today() {
    var C = W.LBAIH_CONFIG.hospital, d = U.local(), key = d.getUTCFullYear() + '-' + d.getUTCMonth() + '-' + d.getUTCDate() + '|' + C.lat + '|' + C.lng + '|' + C.prayerMethod + '|' + C.utcOffsetMinutes;
    if (cache.key === key) return cache.val;
    function forDay(off) {
      var dd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + off));
      var t = times(dd.getUTCFullYear(), dd.getUTCMonth() + 1, dd.getUTCDate(), C.lat, C.lng, U.offsetHours(), C.prayerMethod);
      var adj = C.prayerAdjustMinutes || {};
      return NAMES.map(function (n) {
        var mins = t[n] + (adj[n] || 0);
        return { key: n, ms: U.atLocal(Math.floor(mins / 60) + ':' + (mins % 60), off), hm: U.pad(Math.floor(mins / 60)) + ':' + U.pad(mins % 60) };
      });
    }
    var list = forDay(0), tomorrowFajr = forDay(1)[0];
    cache = { key: key, val: { list: list, tomorrowFajr: tomorrowFajr } };
    return cache.val;
  }
  function next() {
    var t = today(), now = U.now();
    for (var i = 0; i < t.list.length; i++) if (t.list[i].ms > now) return { i: i, p: t.list[i], prevMs: i ? t.list[i - 1].ms : t.list[4].ms - 86400000 };
    return { i: 0, p: t.tomorrowFajr, prevMs: t.list[4].ms, tomorrow: true };
  }
  // initial great-circle bearing from the hospital to the Kaaba, degrees from true north
  function qibla() {
    var C = W.LBAIH_CONFIG.hospital, la = C.lat * rad, lo = C.lng * rad, kla = 21.4225 * rad, klo = 39.8262 * rad;
    var b = Math.atan2(Math.sin(klo - lo), Math.cos(la) * Math.tan(kla) - Math.sin(la) * Math.cos(klo - lo)) / rad;
    return Math.round(fix(b, 360));
  }

  W.Prayer = { times: times, today: today, next: next, qibla: qibla, NAMES: NAMES };
})(window);
