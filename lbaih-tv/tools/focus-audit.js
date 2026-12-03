/* Remote-focus QA check. Open the app with ?mock=1&debug=1 in a desktop browser, then in the console:
     var s = document.createElement('script'); s.src = 'tools/focus-audit.js'; document.body.appendChild(s);
     await LBAIH_FOCUS_AUDIT()
   For every screen, sub-section and popup it focuses each element and reports any that:
   show no visible focus, end up off screen or hidden in a scrolling list, are covered by something
   else, or cannot be reached with the arrow keys from where focus starts. Not packaged into the TV app. */
window.LBAIH_FOCUS_AUDIT = async function (only) {
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function act(a) { App.act({ getAttribute: function (n) { return n === 'data-act' ? a : null; } }); }
  var PROPS = ['boxShadow', 'backgroundColor', 'backgroundImage', 'outlineStyle', 'transform', 'color', 'borderColor', 'filter', 'opacity'];
  function snap(el) { var cs = getComputedStyle(el), o = {}; PROPS.forEach(function (p) { o[p] = cs[p]; }); return JSON.stringify(o); }
  var tv = document.getElementById('tv'), tr = tv.getBoundingClientRect(), report = [], seen = {};
  function name(el) { return (el.getAttribute('data-fx') || el.className) + ' "' + (el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30) + '"'; }
  // The focus ring is an outer box-shadow. Any ancestor that clips its overflow must leave room for it.
  function ringWidth(el) {
    var bs = getComputedStyle(el).boxShadow, max = 0;
    if (!bs || bs === 'none') return 0;
    bs.split(/,(?![^(]*\))/).forEach(function (s) {
      if (/inset/.test(s)) return;
      var n = (s.replace(/rgba?\([^)]*\)|#[0-9a-f]+/gi, '').match(/-?[\d.]+px/g) || []).map(parseFloat);
      if (n.length >= 4 && n[2] === 0) max = Math.max(max, n[3] + Math.max(Math.abs(n[0]), Math.abs(n[1])));   // solid rings only (no blur)
    });
    return max * (el.getBoundingClientRect().width / (el.offsetWidth || 1));   // CSS px -> screen px (the TV is scaled)
  }
  function ringClip(el, r) {
    var w = ringWidth(el); if (!w) return '';
    var need = { l: r.left - w, t: r.top - w, rr: r.right + w, b: r.bottom + w };
    for (var a = el.parentNode; a && a !== tv; a = a.parentNode) {
      var cs = getComputedStyle(a); if (cs.overflowX === 'visible' && cs.overflowY === 'visible') continue;
      var ar = a.getBoundingClientRect(), k = ar.width / (a.offsetWidth || 1);
      var cl = { l: ar.left + a.clientLeft * k, t: ar.top + a.clientTop * k }; cl.rr = cl.l + a.clientWidth * k; cl.b = cl.t + a.clientHeight * k;
      var sides = [];
      if (need.l < cl.l - 0.5) sides.push('left'); if (need.rr > cl.rr + 0.5) sides.push('right');
      if (need.t < cl.t - 0.5) sides.push('top'); if (need.b > cl.b + 0.5) sides.push('bottom');
      if (sides.length) return (a.className || a.tagName) + ' [' + sides.join(' ') + ']';
    }
    return '';
  }
  function unreachable() {
    var items = Nav.items(), start = Nav.cur, got = new Set([start]), queue = [start];
    while (queue.length) { var e = queue.shift(); ['up', 'down', 'left', 'right'].forEach(function (d) { Nav.set(e); if (Nav.move(d) && !got.has(Nav.cur)) { got.add(Nav.cur); queue.push(Nav.cur); } }); }
    Nav.set(start); return items.filter(function (x) { return !got.has(x); });
  }
  function audit(label) {
    var items = Nav.items(), start = Nav.cur, problems = [];
    if (!items.length) { report.push(label + ': NO FOCUSABLE ITEMS'); return; }
    if (!start || items.indexOf(start) < 0) problems.push('no starting focus');
    items.forEach(function (el) {
      Nav.set(null); var before = snap(el); Nav.set(el); var after = snap(el);
      if (before === after) problems.push('NO VISIBLE FOCUS: ' + name(el));
      var r = el.getBoundingClientRect();
      if (r.bottom < tr.top || r.top > tr.bottom || r.right < tr.left || r.left > tr.right) { problems.push('OFF SCREEN: ' + name(el)); return; }
      var box = el.parentNode && el.parentNode.closest && el.parentNode.closest('[data-scroll]');
      if (box) { var b = box.getBoundingClientRect(); if (r.top < b.top - 1 || r.bottom > b.bottom + 1) problems.push('HIDDEN IN SCROLLER: ' + name(el)); }
      var x = Math.min(Math.max(r.left + r.width / 2, tr.left + 1), tr.right - 1), y = Math.min(Math.max(r.top + r.height / 2, tr.top + 1), tr.bottom - 1);
      var hit = document.elementFromPoint(x, y);
      if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) problems.push('COVERED by ' + (hit.id || hit.className) + ': ' + name(el));
      var cut = ringClip(el, r);
      if (cut) problems.push('RING CUT by ' + cut + ': ' + name(el));
    });
    if (start) Nav.set(start);
    unreachable().forEach(function (el) { problems.push('UNREACHABLE: ' + name(el)); });
    report.push(label + ' (' + items.length + ')' + (problems.length ? '\n   - ' + problems.join('\n   - ') : ' OK'));
  }
  window.LBAIH_FOCUS_AUDIT.one = audit;
  function acts(re) { var out = []; Nav.items().forEach(function (el) { var a = el.getAttribute('data-act') || ''; if (re.test(a) && out.indexOf(a) < 0) out.push(a); }); return out; }
  var SCREENS = only || ['home', 'settings', 'meals', 'requests', 'health', 'livetv', 'education', 'relax', 'faith'];
  for (var i = 0; i < SCREENS.length; i++) {
    var s = SCREENS[i];
    App.closeLayer(); act('go:' + s); await sleep(250); audit(s);
    var subs = acts(/^(ssec|esec|tsec|lcat|rcat|slot|cat|qread):?/);
    for (var j = 0; j < subs.length; j++) { act('go:' + s); await sleep(150); act(subs[j]); await sleep(200); audit(s + ' > ' + subs[j]); }
    act('go:' + s); await sleep(150);
    var ovs = acts(/^ov:/);
    for (var k = 0; k < ovs.length; k++) { if (seen[ovs[k]]) continue; seen[ovs[k]] = 1; act('go:' + s); await sleep(150); act(ovs[k]); await sleep(250); audit(s + ' > popup ' + ovs[k]); App.closeLayer(); await sleep(100); }
  }
  // Quran reading view (one surah opened from Prayer & Quran)
  if (!only || only.indexOf('faith') >= 0) {
    App.closeLayer(); act('go:faith'); await sleep(200); act('sur:' + (window.LBAIH_CONTENT.SUR[0] || [1])[0]); await sleep(300);
    if (window.UI_S && window.UI_S.qview) audit('faith > reading'); else { act('qread'); await sleep(200); audit('faith > reading'); }
    act('stop'); act('qclose');
  }
  // the video player, opened from the first video in Education
  if (!only || only.indexOf('education') >= 0) {
    App.closeLayer(); act('go:education'); await sleep(200);
    var vid = acts(/^play:/)[0];
    if (vid) { act(vid); await sleep(600); audit('education > player'); act('close'); App.closeLayer(); await sleep(150); }
  }
  App.closeLayer(); act('go:home');
  return report.join('\n');
};
