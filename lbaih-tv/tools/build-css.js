/* Build css/lbaih.css from the client's v22 design file.
   The design CSS is kept as-is; this script only makes it work on every LG browser:
   - container units, clamp(), aspect-ratio  -> fixed 1920x1080 equivalents
   - inset / logical properties              -> physical properties + Arabic (RTL) variants
   - place-items                              -> also written as align-items / justify-items
   - animations / filters                     -> also -webkit- prefixed (old Chromium)
   - flex "gap"     -> margin fallback, active only on TVs without flex gap      (.tv.nofg)
   - CSS grid       -> flexbox fallback, active only on TVs without grid         (.tv.nogrid)
   - conic gradients-> layer dropped, only on TVs without conic gradients       (.tv.noconic)
   CSS variables are kept; js/compat.js resolves them on TVs that lack them.
   Run: node tools/build-css.js */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(__dirname, 'design-v22.html'), 'utf8');
let css = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>'));
css = css.replace(/\/\*[\s\S]*?\*\//g, '');
// the Silk background photo ships as a file instead of inline base64
css = css.replace(/url\(data:image\/jpeg;base64,[^)]+\)/, 'url(../img/silk.jpg)');

/* ---------- parse into rules (handles @media / @keyframes nesting) ---------- */
function parse(t) {
  const out = []; let i = 0;
  while (i < t.length) {
    const b = t.indexOf('{', i); if (b < 0) break;
    const head = t.slice(i, b).trim();
    let d = 1, j = b + 1;
    while (d && j < t.length) { if (t[j] === '{') d++; else if (t[j] === '}') d--; j++; }
    const body = t.slice(b + 1, j - 1);
    if (/^@(media|supports)/.test(head)) out.push({ at: head, rules: parse(body) });
    else if (/^@(-webkit-)?keyframes/.test(head)) out.push({ kf: head, body: body });
    else if (/^@container/.test(head)) { /* page shell only */ }
    else out.push({ sel: head, decls: splitDecls(body) });
    i = j;
  }
  return out;
}
function splitDecls(body) {
  const out = []; let cur = '', depth = 0;
  for (const ch of body) {
    if (ch === '(') depth++; if (ch === ')') depth--;
    if (ch === ';' && depth === 0) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map(d => { const k = d.indexOf(':'); return { p: d.slice(0, k).trim(), v: d.slice(k + 1).trim() }; });
}
const SHELL = /^(\.hcid|html|body|\.bez|\.skins|\.accs|\.tgl|\.lfhide)\b/;
function keepSel(sel) { return sel.split(',').map(s => s.trim()).filter(s => s && !SHELL.test(s)).join(',\n'); }

/* ---------- selectors ---------- */
const RTL = '.tv[data-lang="ar"]';
function rtlSel(sel) {
  // logical properties only flip inside .scr, where the design sets direction:rtl
  return sel.split(',').map(s => s.trim()).map(s => {
    if (s.indexOf(RTL) === 0) return s;
    let rest = s.replace(/^\.tv(?=[\s.\[:]|$)/, '').trim();
    if (s.indexOf('.tv') === 0 && /^[.\[:]/.test(rest)) rest = rest; // attribute/class on .tv itself
    if (/^\.scr\b/.test(rest)) return RTL + ' ' + rest;
    return RTL + ' .scr ' + rest;
  }).join(',');
}
// one extra class only, so the design's own more specific rules (e.g. margin-left:auto) still win
function gated(cls, sel) {
  return sel.split(',').map(s => s.trim()).map(s => {
    const m = s.match(/^\.tv((?:\[[^\]]+\]|\.[\w-]+)*)(.*)$/);
    if (m) return '.tv' + m[1] + '.' + cls + m[2];
    return '.' + cls + ' ' + s;
  }).join(',');
}

/* ---------- declaration transforms ---------- */
function px(v) { return Math.round(v * 100) / 100 + 'px'; }
function cqw(v) {   // 1cqw = 19.2px on the 1920 canvas
  return v.replace(/clamp\(\s*([\d.]+)px\s*,\s*([\d.]+)cqw\s*,\s*([\d.]+)px\s*\)/g, (m, a, b, c) => px(Math.min(+c, Math.max(+a, +b * 19.2))))
          .replace(/([\d.]+)cqw/g, (m, a) => px(+a * 19.2));
}
function four(v) { const p = v.split(/\s+/); return [p[0], p[1] || p[0], p[2] || p[0], p[3] || p[1] || p[0]]; }
function transformDecls(decls) {
  const out = [], rtl = [];
  for (const { p, v: v0 } of decls) {
    const v = cqw(v0);
    switch (p) {
      case 'container-type': case 'aspect-ratio': case 'scrollbar-width': break;
      case 'inset': { const [t, r, b, l] = four(v); out.push(['top', t], ['right', r], ['bottom', b], ['left', l]); break; }
      case 'inset-inline': { const q = v.split(/\s+/); out.push(['left', q[0]], ['right', q[1] || q[0]]); break; }
      case 'inset-inline-start': out.push(['left', v]); rtl.push(['left', 'auto'], ['right', v]); break;
      case 'inset-inline-end': out.push(['right', v]); rtl.push(['right', 'auto'], ['left', v]); break;
      case 'margin-inline-start': out.push(['margin-left', v]); rtl.push(['margin-left', '0'], ['margin-right', v]); break;
      case 'margin-inline-end': out.push(['margin-right', v]); rtl.push(['margin-right', '0'], ['margin-left', v]); break;
      case 'margin-inline': { const q = v.split(/\s+/); out.push(['margin-left', q[0]], ['margin-right', q[1] || q[0]]); if (q[1]) rtl.push(['margin-left', q[1]], ['margin-right', q[0]]); break; }
      case 'padding-inline-start': out.push(['padding-left', v]); rtl.push(['padding-left', '0'], ['padding-right', v]); break;
      case 'padding-inline-end': out.push(['padding-right', v]); rtl.push(['padding-right', '0'], ['padding-left', v]); break;
      case 'padding-inline': { const q = v.split(/\s+/); out.push(['padding-left', q[0]], ['padding-right', q[1] || q[0]]); if (q[1]) rtl.push(['padding-left', q[1]], ['padding-right', q[0]]); break; }
      case 'padding-block': { const q = v.split(/\s+/); out.push(['padding-top', q[0]], ['padding-bottom', q[1] || q[0]]); break; }
      case 'border-inline-end': out.push(['border-right', v]); rtl.push(['border-right', '0'], ['border-left', v]); break;
      case 'border-inline': out.push(['border-left', v], ['border-right', v]); break;
      case 'text-align':
        if (/^start/.test(v)) { out.push(['text-align', v.replace('start', 'left')]); rtl.push(['text-align', 'right']); }
        else if (/^end/.test(v)) { out.push(['text-align', v.replace('end', 'right')]); rtl.push(['text-align', 'left']); }
        else out.push([p, v]);
        break;
      case 'place-items': { const q = v.replace('!important', '').trim().split(/\s+/); const imp = /!important/.test(v) ? ' !important' : '';
        out.push(['align-items', q[0] + imp], ['justify-items', (q[1] || q[0]) + imp], [p, v]); break; }
      case 'animation': case 'animation-delay': case 'animation-duration': case 'animation-name':
        out.push(['-webkit-' + p, v], [p, v]); break;
      case 'filter': out.push(['-webkit-filter', v], [p, v]); break;
      case 'transform': out.push(['-webkit-transform', v], [p, v]); break;
      case 'transform-origin': out.push(['-webkit-transform-origin', v], [p, v]); break;
      case 'backdrop-filter': out.push(['-webkit-backdrop-filter', v], [p, v]); break;
      case 'gap': out.push(['grid-gap', v], [p, v]); break;
      default: out.push([p, v]);
    }
  }
  return { out, rtl };
}
function emit(sel, list) { return sel + '{' + list.map(d => d[0] + ':' + d[1]).join(';') + '}\n'; }

/* ---------- flex-gap fallback ---------- */
const all = parse(css);
const flat = [];
(function walk(list, at) { for (const r of list) { if (r.at) walk(r.rules, r.at); else if (r.sel) flat.push(Object.assign({ at: at || '' }, r)); } })(all);
function lastCompound(s) { const parts = s.trim().split(/\s+|>/).filter(Boolean); return parts[parts.length - 1] || ''; }
function classesOf(c) { return (c.match(/\.[\w-]+/g) || []).map(x => x.slice(1)); }
function declOf(r, p) { const d = r.decls.filter(x => x.p === p); return d.length ? d[d.length - 1].v : null; }
// display and direction known for each class combination
const layout = [];
for (const r of flat) {
  if (!keepSel(r.sel)) continue;
  const disp = declOf(r, 'display'), dir = declOf(r, 'flex-direction'), wrap = declOf(r, 'flex-wrap'), gap = declOf(r, 'gap');
  for (const s of r.sel.split(',')) layout.push({ cls: classesOf(lastCompound(s)), disp, dir, wrap, gap });
}
function lookup(sel, prop) {
  const want = classesOf(lastCompound(sel)); let val = null;
  for (const L of layout) {
    if (!L.cls.length || !L.cls.every(c => want.indexOf(c) >= 0)) continue;
    if (L[prop]) val = L[prop];
  }
  return val;
}
// Flex "gap" is measured in the CONTAINER's font size; a CSS margin on the children would use each
// child's own font size. So the gaps are written to js/gaps.js and js/compat.js applies them at run
// time on TVs without flex gap, reading each container's real font size.
const GAPS = [];
function parseLen(v) { v = cqw(String(v).replace(/var\(\s*--[\w-]+\s*,\s*([^)]+)\)/, '$1')); const m = v.match(/^(-?[\d.]+)(em|px)?$/); return m ? [+m[1], m[2] || 'px'] : null; }
function gapFallback(r) {
  const g = declOf(r, 'gap'); if (!g) return '';
  for (const s0 of keepSel(r.sel).split(',\n')) {
    const s = s0.trim(); if (!s) continue;
    const disp = declOf(r, 'display') || lookup(s, 'disp') || '';
    if (/grid/.test(disp)) continue;                      // grids: handled by the grid fallback
    const q = g.replace('!important', '').trim().split(/\s+/), rg = parseLen(q[0]), cg = parseLen(q[1] || q[0]);
    if (rg && cg) GAPS.push([s, rg[0], rg[1], cg[0], cg[1]]);
  }
  return '';
}
// inside calc() a bare 0 is invalid, so zero gaps are written as 0px
function remify(v) { v = String(v).replace(/([\d.]+)em\b/g, '$1rem'); return /^0+(\.0+)?$/.test(v) ? '0px' : v; }

/* ---------- grid fallback (automatic part; complex layouts are hand-written in css/nogrid.css) ---------- */
function tracks(v) {
  if (!v) return null;
  v = v.replace('!important', '').trim();
  const out = [];
  const re = /repeat\(\s*(\d+)\s*,\s*((?:minmax\([^)]*\)|[^)])+)\)|minmax\([^)]*\)|[^\s]+/g; let m;
  while ((m = re.exec(v))) {
    if (m[1]) { const inner = m[2].trim(); for (let i = 0; i < +m[1]; i++) out.push(inner); }
    else out.push(m[0]);
  }
  return out.map(t => {
    const mm = t.match(/minmax\(\s*0\s*,\s*([\d.]+)fr\s*\)/); if (mm) return { fr: +mm[1] };
    const f = t.match(/^([\d.]+)fr$/); if (f) return { fr: +f[1] };
    if (t === 'auto' || t === 'min-content' || t === 'max-content') return { auto: 1 };
    return { fixed: cqw(t) };
  });
}
const MANUAL_GRID = /^(\.tiles|\.tiles4|\.tiles5|\.scr\.wel|\.hlt|\.setg|\.hinfo|\.rlx|\.libg)$/;
function gridFallback(r) {
  const disp = declOf(r, 'display');
  const cols = tracks(declOf(r, 'grid-template-columns')), rows = tracks(declOf(r, 'grid-template-rows'));
  const g = declOf(r, 'gap') || lookup(r.sel.split(',')[0], 'gap'); const q = g ? g.replace('!important', '').trim().split(/\s+/) : ['0'];
  // gaps in rem: <html> font size follows the TV's base text size (js/ui.js), so children with their
  // own font size still get the container's gap
  const rowG = remify(cqw(q[0].replace(/var\(\s*--[\w-]+\s*,\s*([^)]+)\)/, '$1'))), colG = remify(cqw((q[1] || q[0]).replace(/var\(\s*--[\w-]+\s*,\s*([^)]+)\)/, '$1')));
  let out = '';
  for (const s0 of keepSel(r.sel).split(',\n')) {
    const s = s0.trim(); if (!s) continue;
    if (MANUAL_GRID.test(s)) continue;
    const S = gated('nogrid', s);
    if (disp === 'grid' && !cols && !rows) {
      const pi = declOf(r, 'place-items');
      out += S + '{display:-webkit-flex;display:flex;' + (pi && /center/.test(pi) ? '-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center' : '-webkit-flex-direction:column;flex-direction:column') + '}\n';
      continue;
    }
    if (cols && cols.length) {
      const allFr = cols.every(t => t.fr === cols[0].fr && t.fr);
      out += S + '{display:-webkit-flex;display:flex;' + (allFr && cols.length > 1 ? 'flex-wrap:wrap;align-content:flex-start;' : '') + '}\n';
      if (allFr) {
        const n = cols.length;
        out += S + '>*{width:calc((100% - ' + (n - 1) + ' * ' + colG + ') / ' + n + ');margin-right:' + colG + ';margin-bottom:' + rowG + ';min-width:0;flex:none}\n';
        out += S + '>*:nth-child(' + n + 'n){margin-right:0}\n';
        out += rtlSel(S) + '>*{margin-right:0;margin-left:' + colG + '}\n' + rtlSel(S) + '>*:nth-child(' + n + 'n){margin-left:0}\n';
        const auto = declOf(r, 'grid-auto-rows'); if (auto && !/minmax/.test(auto)) out += S + '>*{height:' + cqw(auto) + '}\n';
        if (rows && rows.length && rows.every(t => t.fr)) out += S + '>*{height:calc((100% - ' + (rows.length - 1) + ' * ' + rowG + ') / ' + rows.length + ');margin-bottom:0}\n';
      } else {
        cols.forEach((t, i) => {
          const f = t.fr ? 'flex:' + t.fr + ' 1 0px;min-width:0' : t.fixed ? 'flex:0 0 ' + t.fixed + ';width:' + t.fixed : 'flex:0 0 auto';
          out += S + '>*:nth-child(' + (i + 1) + '){' + f + '}\n';
        });
        out += S + '>*+*{margin-left:' + colG + '}\n' + rtlSel(S) + '>*+*{margin-left:0;margin-right:' + colG + '}\n';
      }
    } else if (rows && rows.length) {
      out += S + '{display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column}\n';
      rows.forEach((t, i) => { out += S + '>*:nth-child(' + (i + 1) + '){' + (t.fr ? 'flex:' + t.fr + ' 1 0px;min-height:0' : 'flex:0 0 auto') + '}\n'; });
      out += S + '>*+*{margin-top:' + rowG + '}\n';
    }
  }
  return out;
}

/* ---------- conic gradient fallback ---------- */
function stripConic(v) {
  const layers = []; let cur = '', d = 0;
  for (const ch of v) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && d === 0) { layers.push(cur); cur = ''; } else cur += ch; }
  layers.push(cur);
  return layers.filter(l => !/conic-gradient/.test(l)).join(',').trim();
}

/* ---------- write ---------- */
let main = '', fallbacks = '', keyframes = '';
// The remote's focus ring must always show. In the design, theme rules such as
// `.tv[data-skin="silk"] .tile{box-shadow:…}` are more specific than `.tile.fx{box-shadow:…}`, so on the
// light themes a focused tile or card showed no ring at all. Every focus selector is raised by the
// #tv id, which keeps the focus rules' order among themselves and puts them above every theme rule.
function focusFirst(sel) {
  return sel.split(',').map(s => s.trim()).map(s => {
    if (!/\.fx\b/.test(s)) return s;
    return /^\.tv(?=[\s.\[:]|$)/.test(s) ? s.replace(/^\.tv/, '#tv.tv') : '#tv ' + s;
  }).join(',\n');
}
function rule(r, at) {
  const sel = keepSel(r.sel); if (!sel) return '';
  const { out, rtl } = transformDecls(r.decls);
  let s = '';
  if (out.length) s += emit(focusFirst(sel), out);
  if (rtl.length) s += emit(focusFirst(rtlSel(sel)), rtl);
  // fallbacks are written first in the file (lower priority on ties); see below
  let fb = gapFallback(r);
  if (/grid/.test(declOf(r, 'display') || '') || declOf(r, 'grid-template-columns') || declOf(r, 'grid-template-rows')) fb += gridFallback(r);
  const conic = r.decls.filter(d => /conic-gradient/.test(d.v));
  if (conic.length) fallbacks += emit(focusFirst(gated('noconic', sel)), conic.map(d => [d.p, stripConic(cqw(d.v))]));
  if (fb) fallbacks += at ? at + '{' + fb + '}\n' : fb;
  return s;
}
for (const r of all) {
  if (r.kf) {
    const name = r.kf.replace(/^@(-webkit-)?keyframes\s*/, '');
    const body = r.body.replace(/(^|[;{\s])transform:/g, '$1-webkit-transform:');
    keyframes += '@-webkit-keyframes ' + name + '{' + body + '}\n@keyframes ' + name + '{' + r.body + '}\n';
  } else if (r.at) {
    let inner = ''; for (const x of r.rules) inner += rule(x, r.at);
    if (inner) main += r.at + '{\n' + inner + '}\n';
  } else main += rule(r, '');
}
const manual = fs.readFileSync(path.join(ROOT, 'css', 'nogrid.css'), 'utf8');
const extra = fs.readFileSync(path.join(ROOT, 'css', 'app-extra.css'), 'utf8');
const header = '/* GENERATED by tools/build-css.js from the client design (design-v22.html). Do not edit by hand:\n   change css/app-extra.css or css/nogrid.css and run the build again. */\n';
fs.writeFileSync(path.join(ROOT, 'js', 'gaps.js'), '/* GENERATED by tools/build-css.js: the design\'s flex gaps [selector, rowGap, unit, columnGap, unit].\n   Applied by js/compat.js only on TVs without flex gap. */\nwindow.LBAIH_GAPS = ' + JSON.stringify(GAPS) + ';\n');
console.log('js/gaps.js written:', GAPS.length, 'gap rules');
fs.writeFileSync(path.join(ROOT, 'css', 'lbaih.css'), header + '/* --- fallbacks (only active on TVs that need them) --- */\n' + fallbacks + '/* --- design --- */\n' + keyframes + main + '/* --- hand-written grid fallbacks --- */\n' + manual + '/* --- TV app additions --- */\n' + extra);
console.log('css/lbaih.css written:', (header + fallbacks + keyframes + main + manual + extra).length, 'bytes');
