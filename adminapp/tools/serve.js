/* Preview server for the hospital settings page (adminapp).
   Run: npm start  (or: node tools/serve.js)  ->  http://<this PC's IP>:8782/  (the address is printed at start)
   Its settings come from adminapp/.env (its own, separate from the TV app's): ADMIN_PORT (8782) and ADMIN_HOST
   (0.0.0.0, the default = open by this PC's IP from any computer on the hospital network; one of this PC's IPs =
   only that address; 127.0.0.1 = this PC only, by localhost), and the Kuzzle server. The command line (PORT, HOST) wins.

   The page shares two files with the TV app, so the list of settings can never differ between them; they are
   read from ../lbaih-tv and never copied here: config.js and js/site-settings.js.
   Kuzzle is reached through this server (/kzrelay/...), so any browser on this PC can use the page, and so are
   MediaCare's folder lists for the Assign media tab (/mcproxy/...).
   Node.js only, nothing to install. */
'use strict';
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TV = path.join(ROOT, '..', 'lbaih-tv');
const ENV = require('./env.js').build();   // adminapp/.env -> adminapp/js/env.js
const PORT = +process.env.PORT || +ENV.ADMIN_PORT || 8782;
const HOST = process.env.HOST || ENV.ADMIN_HOST || '0.0.0.0';
const SHARED = { '/config.js': path.join(TV, 'config.js'), '/js/site-settings.js': path.join(TV, 'js', 'site-settings.js') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
const PRIVATE = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|127\.0\.0\.1|localhost)(:\d{1,5})?$/i;

// Kuzzle relay: /kzrelay/<http|https>/<host:port>/<Kuzzle path> (only servers on the local network, or the one in .env)
const KZ_RELAY = /^\/kzrelay\/(https?)\/([^\/?#]+)(\/[^#]*)?$/;
function relay(req, res) {
  const m = KZ_RELAY.exec(req.url); if (!m) return false;
  const hp = /^([^:]+):(\d{1,5})$/.exec(m[2]);
  if (!hp || (!PRIVATE.test(m[2]) && hp[1] !== ENV.KUZZLE_HOST)) { res.writeHead(400); res.end('not allowed'); return true; }
  const headers = Object.assign({}, req.headers, { host: m[2] }); delete headers.origin; delete headers.referer; delete headers.cookie;
  const up = (m[1] === 'https' ? https : http).request({ host: hp[1], port: +hp[2], path: m[3] || '/', method: req.method, headers: headers, timeout: 15000 }, r => {
    res.writeHead(r.statusCode, Object.assign({}, r.headers, { 'cache-control': 'no-store' })); r.pipe(res);
  });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }); res.end('{"error":{"message":"Kuzzle not reachable from the preview server"}}'); });
  req.pipe(up);
  return true;
}

// MediaCare folder lists for the Assign media tab: /mcproxy/<server[:port]>/<MediaCareContent|Thumbs|images>/...
// (MediaCare does not let other web pages read them). Read only, media folders only, hospital network only.
function mediacare(req, res) {
  const m = /^\/mcproxy\/(https:)?([^\/]+)(\/(MediaCareContent|Thumbs|images)\/[^#]*)$/.exec(req.url); if (!m) return false;
  if (req.method !== 'GET' || !PRIVATE.test(m[2]) || /\.\.|%2e%2e|%2f|%5c|\\/i.test(m[3])) { res.writeHead(400); res.end('not allowed'); return true; }
  const up = (m[1] ? https : http).get((m[1] ? 'https://' : 'http://') + m[2] + m[3], { timeout: 9000 }, r => {
    res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'text/html', 'Cache-Control': 'no-store' }); r.pipe(res);
  });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('MediaCare not reachable'); });
  return true;
}

http.createServer((req, res) => {
  if (relay(req, res) || mediacare(req, res)) return;
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); res.end('bad address'); return; }
  if (p === '/' || p === '/admin.html') p = '/index.html';
  let f = SHARED[p] || path.normalize(path.join(ROOT, p));
  // only the page's own files and the two shared ones; never hidden files, tools or the build output
  const own = f.startsWith(ROOT + path.sep) && !/^[\\/](tools|dist|node_modules)([\\/]|$)/.test(p) && !p.split(/[\\/]/).some(s => s.charAt(0) === '.');
  if (!(SHARED[p] || own) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  if (p === '/js/env.js') { res.end(fs.readFileSync(f, 'utf8') + "\nwindow.LBAIH_KUZZLE_RELAY = '/kzrelay/';   /* added by adminapp/tools/serve.js, preview only */\n"); return; }
  fs.createReadStream(f).pipe(res);
}).on('clientError', (e, sock) => { try { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch (x) { /* */ } })
  .listen(PORT, HOST, () => {
    const local = /^(127\.\d+\.\d+\.\d+|localhost|::1)$/i.test(HOST);
    if (local) {
      console.log('Lbaih hospital settings on http://localhost:' + PORT + '/  (this PC only)');
      console.log('  To open it by IP, set ADMIN_HOST=0.0.0.0 in adminapp/.env and start again.');
      return;
    }
    const ips = [];
    if (HOST === '0.0.0.0' || HOST === '::') {
      const nets = require('os').networkInterfaces();
      Object.keys(nets).forEach(n => nets[n].forEach(a => { if (a.family === 'IPv4' && !a.internal) ips.push(a.address); }));
    } else ips.push(HOST);
    // hospital (private) addresses first
    ips.sort((a, b) => (PRIVATE.test(b) ? 1 : 0) - (PRIVATE.test(a) ? 1 : 0));
    console.log('Lbaih hospital settings:');
    ips.forEach(ip => console.log('  open  http://' + ip + ':' + PORT + '/'));
    if (!ips.length) console.log('  open  http://localhost:' + PORT + '/  (no network address found on this PC)');
  });
