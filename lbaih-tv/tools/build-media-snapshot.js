/* Save MediaCare's folder lists into the app: js/mediacare-snapshot.js (part of npm run build).
   Why: the MediaCare server does not let the TVs read its folder lists (no CORS header), and the app needs
   them to build the video library. Node.js has no such limit, so the build reads them here and ships them
   with the app. On the TV the videos and pictures still play live from MediaCare; only the list of what is
   there comes from the build. The TV still tries the live list first (and the relay, if one is set), so a
   MediaCare server that allows it later is used live without a rebuild.

   Build on a PC that can reach MediaCare (MEDIACARE_URL in .env). If MediaCare cannot be reached, the build
   keeps the lists saved last time and says so. New videos on MediaCare reach the TVs with the next build.
   MEDIACARE_SNAPSHOT=off in .env turns this step off.  Run alone: npm run build:media */
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const APP = path.join(__dirname, '..');
const OUT = path.join(APP, 'js', 'mediacare-snapshot.js');
const ENV = require('./build-env.js').parseEnv(path.join(APP, '.env'));
const MAX_DEPTH = 4, MAX_FOLDERS = 3000, PARALLEL = 6, TIMEOUT = 15000;

function write(snapshot, note) {
  fs.writeFileSync(OUT, '/* MediaCare folder lists saved at build time by tools/build-media-snapshot.js. Do not edit. */\n' +
    'window.LBAIH_MC_SNAPSHOT = ' + JSON.stringify(snapshot) + ';\n');
  console.log(note);
}
function keep(why) {   // keep last time's lists; make sure the file exists so the app always loads it
  const had = fs.existsSync(OUT) && /"lists"/.test(fs.readFileSync(OUT, 'utf8'));
  if (had) { console.warn('WARNING: MediaCare lists NOT updated (' + why + '); the app keeps the lists saved last time.'); return; }
  write(null, 'WARNING: no MediaCare lists saved (' + why + '). Without them the TVs can show the library only if they can read MediaCare live or through the relay. Build on a PC that can reach MediaCare.');
}

const off = /^(off|false|0|no)$/i.test(ENV.MEDIACARE_SNAPSHOT || '');
let base = ENV.MEDIACARE_URL || '';
if (off) { keep('MEDIACARE_SNAPSHOT=off'); process.exit(0); }
if (!/^https?:\/\//i.test(base)) { keep('no MEDIACARE_URL in .env'); process.exit(0); }
if (!/\/$/.test(base)) base += '/';
const origin = /^(https?:\/\/[^\/]+)/i.exec(base)[1];
const lib = /^https:/i.test(base) ? https : http;

function decode(s) { return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
// Tomcat's listing: <a href="/MediaCareContent/Edu/Heart/"><tt>Heart/</tt></a>   (same reading as js/mediacare.js)
function entries(html) {
  const re = /<a href="([^"]+)"><tt>([^<]+)<\/tt><\/a>/g, out = []; let m;
  while ((m = re.exec(html))) { const name = decode(m[2]); if (!/^\.\.?\/?$/.test(name)) out.push([decode(m[1]), name]); }
  return out;
}
function fetch(p) {
  return new Promise((resolve, reject) => {
    const req = lib.get(origin + p, { timeout: TIMEOUT }, r => {
      let body = ''; r.setEncoding('utf8'); r.on('data', c => body += c);
      r.on('end', () => r.statusCode >= 200 && r.statusCode < 300 ? resolve(body) : reject(new Error('HTTP ' + r.statusCode + ' for ' + p)));
    });
    req.on('timeout', () => req.destroy(new Error('no answer within ' + TIMEOUT / 1000 + 's')));
    req.on('error', reject);
  });
}

(async function () {
  const rootPath = base.replace(/^https?:\/\/[^\/]+/i, ''), lists = {};
  let queue = [[rootPath, 0]], folders = 0, files = 0, failed = 0;
  try { lists[rootPath] = entries(await fetch(rootPath)); } catch (e) { keep('MediaCare not reachable at ' + base + ': ' + e.message); return; }
  queue = lists[rootPath].filter(e => /\/$/.test(e[1])).map(e => [e[0], 1]);
  files += lists[rootPath].filter(e => !/\/$/.test(e[1])).length; folders = 1;
  while (queue.length && folders < MAX_FOLDERS) {
    const batch = queue.splice(0, PARALLEL);
    await Promise.all(batch.map(async ([p, depth]) => {
      if (lists[p] || p.indexOf(rootPath) !== 0) return;   // stay inside MediaCareContent
      try {
        const L = entries(await fetch(p)); lists[p] = L; folders++;
        L.forEach(e => { if (/\/$/.test(e[1])) { if (depth < MAX_DEPTH) queue.push([e[0], depth + 1]); } else files++; });
      } catch (e) { failed++; console.warn('  skipped ' + p + ': ' + e.message); }
    }));
  }
  const at = new Date().toISOString();
  write({ origin: origin, base: base, at: at, lists: lists },
    'saved MediaCare lists: ' + folders + ' folders, ' + files + ' files from ' + base + (failed ? ' (' + failed + ' folders could not be read)' : '') + (queue.length ? ' (stopped at ' + MAX_FOLDERS + ' folders)' : ''));
})();
