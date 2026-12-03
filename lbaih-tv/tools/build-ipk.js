/* Build the webOS app package (.ipk) for LG TVs, with no extra tools to install.
   An .ipk is an "ar" archive holding: debian-binary, control.tar.gz and data.tar.gz.
   The app goes in usr/palm/applications/<id>/ inside data.tar.gz, the same layout LG's
   "ares-package" produces. Run: node tools/build-ipk.js  ->  ../dist/<id>_<version>_all.ipk */
'use strict';
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const APP = path.join(__dirname, '..');
const info = JSON.parse(fs.readFileSync(path.join(APP, 'appinfo.json'), 'utf8'));
const OUT = path.join(APP, '..', 'dist');
// only what runs on the TV (no build tools, design source or docs)
const INCLUDE = ['appinfo.json', 'index.html', 'config.js', 'css', 'img', 'js', 'lib'];
const SKIP = /(^|\/)(nogrid\.css|app-extra\.css|idcap-release_notes\.txt)$/;   // built into lbaih.css / not needed

function walk(rel, out) {
  const abs = path.join(APP, rel), st = fs.statSync(abs);
  if (st.isDirectory()) fs.readdirSync(abs).sort().forEach(n => walk(rel + '/' + n, out));
  else if (!SKIP.test(rel)) out.push(rel);
  return out;
}
let files = []; INCLUDE.forEach(r => walk(r, files));
for (const need of [info.main, info.icon, info.largeIcon]) if (files.indexOf(need) < 0) throw new Error('missing ' + need);

/* ---- tar (ustar) ---- */
function header(name, size, type, mode) {
  const h = Buffer.alloc(512);
  let prefix = '';
  if (Buffer.byteLength(name) > 100) { const i = name.lastIndexOf('/', name.length - 1 - 1); prefix = name.slice(0, i); name = name.slice(i + 1); }
  h.write(name, 0, 100); h.write(mode, 100, 8); h.write('0000000\0', 108); h.write('0000000\0', 116);
  h.write(size.toString(8).padStart(11, '0') + '\0', 124); h.write(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136);
  h.write('        ', 148); h.write(type, 156); h.write('ustar\0', 257); h.write('00', 263); h.write('root', 265); h.write('root', 297); h.write(prefix, 345, 155);
  let sum = 0; for (let i = 0; i < 512; i++) sum += h[i];
  h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
  return h;
}
function tar(entries) {   // entries: [{name, data?}] ; data undefined = directory
  const parts = [];
  for (const e of entries) {
    if (e.data === undefined) { parts.push(header(e.name.replace(/\/?$/, '/'), 0, '5', '0000755\0')); continue; }
    parts.push(header(e.name, e.data.length, '0', '0000644\0'), e.data, Buffer.alloc((512 - e.data.length % 512) % 512));
  }
  parts.push(Buffer.alloc(1024));
  return zlib.gzipSync(Buffer.concat(parts), { level: 9 });
}

/* ---- data.tar.gz ---- */
const base = './usr/palm/applications/' + info.id + '/';
const dirs = new Set(['./', './usr/', './usr/palm/', './usr/palm/applications/', base, './usr/palm/packages/', './usr/palm/packages/' + info.id + '/']);
files.forEach(f => { const p = f.split('/'); for (let i = 1; i < p.length; i++) dirs.add(base + p.slice(0, i).join('/') + '/'); });
const entries = [...dirs].sort().map(d => ({ name: d }));
let size = 0;
files.forEach(f => { const d = fs.readFileSync(path.join(APP, f)); size += d.length; entries.push({ name: base + f, data: d }); });
const pkgInfo = Buffer.from(JSON.stringify({ app: info.id, id: info.id, loc_name: info.title, package_format_version: 2, vendor: info.vendor, version: info.version }, null, 2));
entries.push({ name: './usr/palm/packages/' + info.id + '/packageinfo.json', data: pkgInfo });
const dataTgz = tar(entries);

/* ---- control.tar.gz ---- */
const control = ['Package: ' + info.id, 'Version: ' + info.version, 'Section: misc', 'Priority: optional', 'Architecture: all',
  'Installed-Size: ' + Math.ceil(size / 1024), 'Maintainer: ' + info.vendor, 'Description: ' + info.title + ' bedside TV',
  'webOS-Package-Format-Version: 2', 'webOS-Packager-Version: x.y.x', ''].join('\n');
const controlTgz = tar([{ name: './' }, { name: './control', data: Buffer.from(control) }]);

/* ---- ar archive ---- */
function arEntry(name, data) {
  const h = Buffer.alloc(60, ' ');
  h.write(name + '/', 0); h.write(String(Math.floor(Date.now() / 1000)), 16); h.write('0', 28); h.write('0', 34); h.write('100644', 40);
  h.write(String(data.length), 48); h.write('`\n', 58);
  return Buffer.concat([h, data, data.length % 2 ? Buffer.from('\n') : Buffer.alloc(0)]);
}
const ipk = Buffer.concat([Buffer.from('!<arch>\n'), arEntry('debian-binary', Buffer.from('2.0\n')), arEntry('control.tar.gz', controlTgz), arEntry('data.tar.gz', dataTgz)]);
fs.mkdirSync(OUT, { recursive: true });
const name = info.id + '_' + info.version + '_all.ipk';
fs.writeFileSync(path.join(OUT, name), ipk);
console.log('built dist/' + name + ' — ' + files.length + ' files, ' + Math.round(ipk.length / 1024) + ' KB');
