/* Build dist/: the hospital settings page, ready to copy onto any hospital web server (a plain folder of files).
   Run: npm run build  ->  adminapp/dist/
     index.html, js/admin.js, js/media.js, img/   the page (this folder)
     js/env.js                       made from this folder's own .env (Kuzzle server, starting PIN)
     config.js, js/site-settings.js  from the TV app (../lbaih-tv), so the page and the TVs always share the
                                     same list of settings
   dist/ is wiped and rebuilt each time. */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TV = path.join(ROOT, '..', 'lbaih-tv');
const DIST = path.join(ROOT, 'dist');
if (!fs.existsSync(path.join(TV, 'config.js'))) throw new Error('the TV app is not next to this folder (' + TV + ')');
require('./env.js').build();   // adminapp/.env -> adminapp/js/env.js

fs.rmSync(DIST, { recursive: true, force: true });
let files = 0;
function put(from, rel) {
  const to = path.join(DIST, rel);
  if (fs.statSync(from).isDirectory()) { fs.readdirSync(from).forEach(n => { if (n.charAt(0) !== '.') put(path.join(from, n), path.join(rel, n)); }); return; }
  fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); files++;
}
put(path.join(ROOT, 'index.html'), 'index.html');
put(path.join(ROOT, 'js', 'admin.js'), path.join('js', 'admin.js'));
put(path.join(ROOT, 'js', 'media.js'), path.join('js', 'media.js'));
put(path.join(ROOT, 'img'), 'img');
put(path.join(TV, 'config.js'), 'config.js');
put(path.join(TV, 'js', 'site-settings.js'), path.join('js', 'site-settings.js'));
put(path.join(ROOT, 'js', 'env.js'), path.join('js', 'env.js'));
console.log('built adminapp' + path.sep + 'dist' + path.sep + ' — hospital settings page, ' + files + ' files');
