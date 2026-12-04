/* Lbaih TV — remote-control focus.
   Every focusable element carries data-nav and a stable data-fx id. Arrow keys move to the
   nearest element in that direction on screen, focus is remembered per screen,
   the active layer (screen, popup, alert) traps focus, and scrolled lists follow the focus.
   The LG Magic Remote pointer works too: hovering focuses, clicking selects. */
(function (W) {
  'use strict';
  var U = W.U;
  var Nav = { scope: null, cur: null, memory: {}, rtl: false };

  Nav.items = function () {
    if (!Nav.scope) return [];
    return U.qsa('[data-nav]', Nav.scope).filter(function (el) {
      return el.offsetWidth > 0 && el.offsetHeight > 0 && !el.hasAttribute('data-disabled');
    });
  };
  Nav.setScope = function (el, memoKey, preferFx) {
    Nav.scope = el; Nav.memoKey = memoKey || null;
    var mem = memoKey ? Nav.memory[memoKey] : null;
    if (preferFx && Nav.find(preferFx)) { Nav.restore(preferFx); return; }
    Nav.restore(mem);
  };
  Nav.find = function (fx) { return U.find(Nav.items(), function (e) { return e.getAttribute('data-fx') === fx; }) || null; };
  Nav.restore = function (fx) {
    var it = Nav.items(), m = null;
    if (fx) m = U.find(it, function (e) { return e.getAttribute('data-fx') === fx; });
    if (!m) m = U.find(it, function (e) { return e.hasAttribute('data-default'); });
    if (!m) m = U.find(it, function (e) { return !!U.closest(e, '.cont'); });
    Nav.set(m || it[0] || null);
  };
  Nav.set = function (el) {
    if (Nav.cur && Nav.cur !== el) Nav.cur.className = Nav.cur.className.replace(/\s*\bfx\b/g, '');
    Nav.cur = el;
    if (!el) return;
    if (!/\bfx\b/.test(el.className)) el.className += ' fx';
    var fx = el.getAttribute('data-fx');
    if (fx && Nav.memoKey) Nav.memory[Nav.memoKey] = fx;
    Nav.reveal(el);
  };
  // keep the focused element visible inside any scrolling container
  Nav.reveal = function (el) {
    var box = U.closest(el.parentNode, '[data-scroll]');
    if (!box) return;
    var er = el.getBoundingClientRect(), br = box.getBoundingClientRect(), pad = 12;
    var scale = br.height / (box.clientHeight || br.height) || 1;
    if (er.top < br.top + pad) box.scrollTop -= (br.top + pad - er.top) / scale;
    else if (er.bottom > br.bottom - pad) box.scrollTop += (er.bottom - br.bottom + pad) / scale;
  };
  Nav.move = function (dir) {
    var it = Nav.items(); if (!it.length) return false;
    if (!Nav.cur || it.indexOf(Nav.cur) < 0) { Nav.restore(null); return true; }
    // an explicit link wins (data-nav-up / -down / -left / -right = the data-fx of the next element), for places
    // the on-screen search cannot work out, such as buttons that sit on top of a larger button (Live TV's HD/CC)
    var link = Nav.cur.getAttribute('data-nav-' + dir);
    if (link) { if (link === 'none') return false; var to = Nav.find(link); if (to) { Nav.set(to); return true; } }
    // a row of controls (data-nav-row="name"): Left/Right stay within the row, and stop at its ends
    var row = (dir === 'left' || dir === 'right') ? Nav.cur.getAttribute('data-nav-row') : null;
    // directions are physical: the layout is already mirrored in Arabic, so Right always moves right on screen
    var a = Nav.cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2, best = null, bs = 1e9;
    for (var i = 0; i < it.length; i++) {
      var el = it[i]; if (el === Nav.cur) continue;
      if (row && el.getAttribute('data-nav-row') !== row) continue;
      var b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, dx = bx - ax, dy = by - ay, main, cross;
      // a button on top of a larger button (or the larger one) is never "next to" it: only explicit links reach it
      if ((b.left <= a.left && b.right >= a.right && b.top <= a.top && b.bottom >= a.bottom) ||
          (a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom)) continue;
      // overlap-aware: prefer elements that share a row/column with the current one
      if (dir === 'left') { if (b.right > a.left + 4 && dx > -6) continue; main = Math.max(0, a.left - b.right); cross = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) > 0 ? Math.abs(dy) : 0; }
      else if (dir === 'right') { if (b.left < a.right - 4 && dx < 6) continue; main = Math.max(0, b.left - a.right); cross = Math.max(0, Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom)) > 0 ? Math.abs(dy) : 0; }
      else if (dir === 'up') { if (b.bottom > a.top + 4 && dy > -6) continue; main = Math.max(0, a.top - b.bottom); cross = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)) > 0 ? Math.abs(dx) : 0; }
      else { if (b.top < a.bottom - 4 && dy < 6) continue; main = Math.max(0, b.top - a.bottom); cross = Math.max(0, Math.max(a.left, b.left) - Math.min(a.right, b.right)) > 0 ? Math.abs(dx) : 0; }
      var score = main + cross * 2.2 + (dir === 'left' || dir === 'right' ? Math.abs(dy) * 0.3 : Math.abs(dx) * 0.3);
      if (score < bs) { bs = score; best = el; }
    }
    if (best) { Nav.set(best); return true; }
    return false;
  };
  Nav.fx = function () { return Nav.cur ? Nav.cur.getAttribute('data-fx') : null; };

  W.Nav = Nav;
})(window);
