/* Lbaih TV — run-time compatibility for old and new LG browsers.
   Detects what this TV's browser can do and turns on only the fallbacks it needs:
     .nogrid   no CSS grid            -> flexbox versions of the design's grids (css/lbaih.css)
     .nofg     no flex "gap"          -> margin versions of the gaps
     .noconic  no conic gradients     -> the patterned background layer is dropped
     noemoji   no colour emoji font   -> emoji are drawn as icons instead (js/ui.js)
     novars    no CSS variables       -> the stylesheet is re-written with the colours filled in
   ?compat=nogrid,nofg,noconic,noemoji,novars forces modes for testing on a desktop browser. */
(function (W) {
  'use strict';
  var U = W.U, doc = document;
  var C = { nogrid: false, nofg: false, noconic: false, noemoji: false, novars: false, cssText: null, overrides: {} };
  function supports(p, v) { try { return !!(W.CSS && W.CSS.supports && W.CSS.supports(p, v)); } catch (e) { return false; } }

  function flexGap() {
    try {
      var d = doc.createElement('div');
      d.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
      d.appendChild(doc.createElement('div')); d.appendChild(doc.createElement('div'));
      doc.body.appendChild(d); var ok = d.scrollHeight === 1; doc.body.removeChild(d); return ok;
    } catch (e) { return false; }
  }
  function colourEmoji() {
    try {
      var c = doc.createElement('canvas'); c.width = c.height = 32;
      var x = c.getContext('2d'); if (!x) return false;
      x.textBaseline = 'top'; x.font = '28px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.fillStyle = '#000';
      x.fillText('😀', 0, 0);
      var d = x.getImageData(0, 0, 32, 32).data;
      for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 0 && (Math.abs(d[i] - d[i + 1]) > 30 || Math.abs(d[i + 1] - d[i + 2]) > 30)) return true;
      return false;
    } catch (e) { return false; }
  }

  C.detect = function () {
    var force = (U.param('compat') || '').split(',');
    function f(k) { return force.indexOf(k) >= 0; }
    C.nogrid = f('nogrid') || !supports('display', 'grid');
    C.nofg = f('nofg') || C.nogrid || !flexGap();
    C.noconic = f('noconic') || !supports('background-image', 'repeating-conic-gradient(red 0 1deg, blue 0 2deg)');
    C.noemoji = f('noemoji') || !colourEmoji();
    C.novars = f('novars') || !supports('--lb', '0');
    C.nocontents = f('nocontents') || !supports('display', 'contents');
    C.forced = f('nogrid') || f('nofg');   // desktop test: remove real gaps so the fallback is what you see
    return C;
  };
  C.classes = function () {
    return (C.nogrid ? ' nogrid' : '') + (C.nofg ? ' nofg' : '') + (C.noconic ? ' noconic' : '') + (C.nocontents ? ' nocontents' : '') + (C.forced ? ' compat-test' : '');
  };

  /* ---------- flex gap on browsers without it ----------
     The design's gaps (js/gaps.js, from the build) become margins between the children, measured in
     the container's own font size exactly as gap is. Children that set their own margin (for example
     margin-top:auto to sit at the bottom) are left alone. Runs after every render on those TVs only. */
  C.applyGaps = function (root) {
    if (!C.nofg || !W.LBAIH_GAPS || !root) return;
    var G = W.LBAIH_GAPS, hits = [], i, j;
    // like the cascade: the last rule (in stylesheet order) that matches a container wins
    for (i = 0; i < G.length; i++) {
      var list; try { list = root.querySelectorAll(G[i][0]); } catch (e) { continue; }
      for (j = 0; j < list.length; j++) { if (list[j].__lbgap === undefined) hits.push(list[j]); list[j].__lbgap = i; }
    }
    for (j = 0; j < hits.length; j++) {
      var el = hits[j], gi = G[el.__lbgap], cs = W.getComputedStyle(el);
      el.__lbgap = undefined;
      if (!/flex/.test(cs.display)) continue;
      {
        var fs = parseFloat(cs.fontSize) || 24, rg = gi[2] === 'em' ? gi[1] * fs : gi[1], cg = gi[4] === 'em' ? gi[3] * fs : gi[3];
        var col = /column/.test(cs.flexDirection || cs.webkitFlexDirection), wrap = /^wrap/.test(cs.flexWrap || cs.webkitFlexWrap || ''), rtl = cs.direction === 'rtl';
        // gap also separates bare text inside a flex row; wrap such text so it can carry a margin
        for (var tn = el.firstChild; tn; tn = tn.nextSibling) {
          if (tn.nodeType === 3 && U.trim(tn.nodeValue)) { var sp = doc.createElement('span'); el.insertBefore(sp, tn); sp.appendChild(tn); tn = sp; }
        }
        var first = true;
        for (var c = el.firstElementChild; c; c = c.nextElementSibling) {
          var ccs = W.getComputedStyle(c);
          if (ccs.display === 'none' || ccs.position === 'absolute' || ccs.position === 'fixed') continue;
          if (col) { if (!first && parseFloat(ccs.marginTop) === 0) c.style.marginTop = rg + 'px'; }
          else if (wrap) {
            if (parseFloat(rtl ? ccs.marginLeft : ccs.marginRight) === 0) c.style[rtl ? 'marginLeft' : 'marginRight'] = cg + 'px';
            if (parseFloat(ccs.marginBottom) === 0) c.style.marginBottom = rg + 'px';
          } else if (!first && parseFloat(rtl ? ccs.marginRight : ccs.marginLeft) === 0) c.style[rtl ? 'marginRight' : 'marginLeft'] = cg + 'px';
          first = false;
        }
      }
    }
  };

  /* ---------- CSS variables on browsers without them ---------- */
  // custom properties defined on .tv (and .tv[data-...]) are resolved for the TV's current
  // attributes, then every var() in the stylesheet is replaced with its value
  function matches(el, sel) {
    var fn = el.matches || el.webkitMatchesSelector || el.msMatchesSelector;
    try { return !!(fn && fn.call(el, sel)); } catch (e) { return false; }
  }
  function rules(text) {
    var out = [], re = /([^{}]+)\{([^{}]*)\}/g, m;
    while ((m = re.exec(text))) out.push({ sel: m[1].trim(), body: m[2] });
    return out;
  }
  function resolve(v, vars, depth) {
    if (depth > 8) return v;
    return v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, function (m, name, fb) {
      var val = vars[name] !== undefined ? vars[name] : (fb !== undefined ? fb : '');
      return resolve(val, vars, depth + 1);
    });
  }
  C.flatten = function (tvEl) {
    if (!C.novars || !C.cssText) return;
    var list = rules(C.cssText.replace(/@-webkit-keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}|@keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')), vars = {}, i, j;
    for (i = 0; i < list.length; i++) {
      if (list[i].body.indexOf('--') < 0) continue;
      var parts = list[i].sel.split(','), hit = false;
      for (j = 0; j < parts.length; j++) if (/^\s*\.tv[\[.]?[^ >+~]*\s*$/.test(parts[j]) && matches(tvEl, parts[j].trim())) hit = true;
      if (!hit) continue;
      var decl = list[i].body.split(';');
      for (j = 0; j < decl.length; j++) { var k = decl[j].indexOf(':'); if (k < 0) continue; var p = U.trim(decl[j].slice(0, k)); if (p.indexOf('--') === 0) vars[p] = U.trim(decl[j].slice(k + 1)); }
    }
    U.each(C.overrides, function (v, k) { vars[k] = v; });
    // the rewritten CSS lives in the page, so paths relative to css/ move up one level
    var out = C.cssText.replace(/url\(\.\.\//g, 'url(').replace(/(--[\w-]+)\s*:[^;{}]*;?/g, '').replace(/var\([^;{}]*\)/g, function (m) { return resolve(m, vars, 0); });
    if (!C.styleEl) { C.styleEl = doc.createElement('style'); doc.getElementsByTagName('head')[0].appendChild(C.styleEl); }
    C.styleEl.textContent = out;
  };
  // load the stylesheet text once (works from file:// inside a packaged webOS app too)
  C.loadCss = function (href, done) {
    if (!C.novars) { done(); return; }
    var x = new W.XMLHttpRequest();
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      if (x.responseText) {
        C.cssText = x.responseText;
        var link = doc.getElementById('main-css'); if (link) link.disabled = true;
      }
      done();
    };
    try { x.open('GET', href, true); x.send(null); } catch (e) { done(); }
  };

  W.Compat = C;
})(window);
