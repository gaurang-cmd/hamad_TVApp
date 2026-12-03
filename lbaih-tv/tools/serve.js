/* Preview / demo server for the Lbaih TV app (read-only static files).
   Run: node tools/serve.js     Address and port come from .env (PREVIEW_HOST, PREVIEW_PORT):
   PREVIEW_HOST=0.0.0.0 shares it on the local network, 127.0.0.1 keeps it to this PC.  */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
// settings from .env (PREVIEW_HOST, PREVIEW_PORT, MEDIACARE_URL); the command line (HOST, PORT) wins.
// js/env.js is rebuilt from .env each time the server starts, so the preview always shows the current settings.
const envTool = require('./build-env.js'), ENV = envTool.parseEnv(path.join(__dirname, '..', '.env'));
try { envTool.build(); } catch (e) { console.warn('js/env.js not rebuilt: ' + e.message); }
const PORT = +process.env.PORT || +ENV.PREVIEW_PORT || 8765;
// 0.0.0.0 shares the app with other devices on the local network (for demos); 127.0.0.1: this PC only
const HOST = process.env.HOST || ENV.PREVIEW_HOST || '127.0.0.1';
const TYPES = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.mp4': 'video/mp4' };
// MediaCare folder lists, forwarded for browsers (the MediaCare server does not allow cross-site reading).
// Read-only: GET requests under /MediaCareContent/ only, to the configured MediaCare server.
const MEDIACARE = process.env.MEDIACARE || (function (u) { try { return new URL(u).origin; } catch (e) { return ''; } })(ENV.MEDIACARE_URL) || 'http://192.168.1.20:8080';
// the hospital settings may name another MediaCare server: /mcproxy/<server[:port]>/MediaCareContent/...
// Only servers on the hospital's local network (private addresses), and only the media folders.
const PRIVATE = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|127\.0\.0\.1|localhost)(:\d{1,5})?$/;
function forward(target, req, res) {
  const up = http.get(target, { timeout: 6000 }, r => { res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'text/html', 'Cache-Control': 'no-store' }); r.pipe(res); });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('MediaCare not reachable'); });
}
http.createServer((req, res) => {
  const mp = /^\/mcproxy\/([^\/]+)(\/(MediaCareContent|Thumbs|images)\/.*)$/.exec(req.url);
  if (req.method === 'GET' && mp) {
    if (!PRIVATE.test(mp[1]) || /\.\.|%2e%2e|%2f|%5c|\\/i.test(mp[2])) { res.writeHead(400); res.end('not allowed'); return; }
    forward('http://' + mp[1] + mp[2], req, res); return;
  }
  // MediaCare media folders only (thumbnails and posters too); never anything else on that server, such as staff photos
  if (req.method === 'GET' && /^\/(MediaCareContent|Thumbs|images)\//.test(req.url)) {
    if (/\.\.|%2e%2e|%2f|%5c|\\/i.test(req.url)) { res.writeHead(400); res.end('bad path'); return; }   // stay inside MediaCareContent
    const up = http.get(MEDIACARE + req.url, { timeout: 6000 }, r => { res.writeHead(r.statusCode, { 'Content-Type': r.headers['content-type'] || 'text/html', 'Cache-Control': 'no-store' }); r.pipe(res); });
    up.on('timeout', () => up.destroy(new Error('timeout')));
    up.on('error', () => { if (!res.headersSent) res.writeHead(502); res.end('MediaCare not reachable'); });
    return;
  }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(path.normalize(ROOT)) || p.split(/[\\/]/).indexOf('.claude') >= 0 || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, HOST, () => {
  console.log('Lbaih preview on http://localhost:' + PORT + '/');
  if (HOST !== '127.0.0.1') {   // shared on the local network: print this PC's addresses
    const nets = require('os').networkInterfaces();
    Object.keys(nets).forEach(n => nets[n].forEach(a => { if (a.family === 'IPv4' && !a.internal) console.log('  on the network (' + n + '): http://' + a.address + ':' + PORT + '/'); }));
  }
});
