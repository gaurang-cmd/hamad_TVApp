/* Build dist/: the finished TV app, ready to hand over, copy to a TV or a web server, or package.
   dist/ is wiped and rebuilt every time, and holds only what runs on the TV:
     index.html, appinfo.json, config.js, css/lbaih.css, img/, js/, lib/
   No build tools, design source, docs, .env or preview server.
   Run: npm run build   (it also rebuilds js/env.js from .env and the CSS from the design first)
   Then: npm run package  ->  release/<id>_<version>_all.ipk, made from dist/ */
'use strict';
const fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..');
const DIST = process.env.BUILD_OUT ? path.resolve(process.env.BUILD_OUT) : path.join(APP, 'dist');
// what runs on the TV
const INCLUDE = ['index.html', 'appinfo.json', 'config.js', 'css', 'img', 'js', 'lib'];
// built into css/lbaih.css, or not needed on the TV
// the hospital settings page now lives in ../adminapp; an old copy left here never goes onto the TVs
const SKIP = /(^|[\\/])(nogrid\.css|app-extra\.css|idcap-release_notes\.txt|admin\.js|admin\.html)$/;

const info = JSON.parse(fs.readFileSync(path.join(APP, 'appinfo.json'), 'utf8'));
for (const need of [info.main, info.icon, info.largeIcon]) if (!fs.existsSync(path.join(APP, need))) throw new Error('missing ' + need);
if (!fs.existsSync(path.join(APP, 'js', 'env.js'))) throw new Error('js/env.js is missing: run npm run build:env');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
let files = 0, bytes = 0;
function copy(rel) {
  const from = path.join(APP, rel), to = path.join(DIST, rel), st = fs.statSync(from);
  if (st.isDirectory()) { fs.mkdirSync(to, { recursive: true }); fs.readdirSync(from).sort().forEach(n => copy(path.join(rel, n))); return; }
  if (SKIP.test(rel) || path.basename(rel).charAt(0) === '.') return;
  fs.copyFileSync(from, to); files++; bytes += st.size;
}
INCLUDE.forEach(copy);
console.log('built ' + path.relative(APP, DIST) + path.sep + ' — ' + info.title + ' ' + info.version + ', ' + files + ' files, ' + Math.round(bytes / 1024) + ' KB');
