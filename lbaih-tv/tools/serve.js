/* Preview / demo server for the Lbaih TV app (read-only static files).
   Run: node tools/serve.js     Address and port come from .env (PREVIEW_HOST, PREVIEW_PORT):
   PREVIEW_HOST=0.0.0.0 shares it on the local network, 127.0.0.1 keeps it to this PC.  */
'use strict';
const http = require('http'), https = require('https'), net = require('net'), tls = require('tls'), fs = require('fs'), path = require('path');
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

/* Kuzzle relay: /kzrelay/<http|https>/<host:port>/<Kuzzle path>, for web requests and the live WebSocket.
   Pages from this server reach Kuzzle through it (config.js kuzzleUrl), so a browser that is not allowed to
   reach the hospital network directly (such as Claude's browser pane) still gets live data.
   Only Kuzzle servers on the local network, or the one named in .env. Not used on the TVs. */
const KZ_RELAY = /^\/kzrelay\/(https?)\/([^\/?#]+)(\/[^#]*)?$/;
function kzTarget(url) {
  const m = KZ_RELAY.exec(url); if (!m) return null;
  const hp = /^([^:]+):(\d{1,5})$/.exec(m[2]); if (!hp) return { bad: true };
  if (!PRIVATE.test(m[2]) && hp[1] !== ENV.KUZZLE_HOST) return { bad: true };
  return { ssl: m[1] === 'https', host: hp[1], port: +hp[2], path: m[3] || '/' };
}
function relayHttp(t, req, res) {
  const headers = Object.assign({}, req.headers, { host: t.host + ':' + t.port });
  delete headers.origin; delete headers.referer; delete headers.cookie;
  const up = (t.ssl ? https : http).request({ host: t.host, port: t.port, path: t.path, method: req.method, headers: headers, timeout: 15000 }, r => {
    res.writeHead(r.statusCode, Object.assign({}, r.headers, { 'cache-control': 'no-store' })); r.pipe(res);
  });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', () => { if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' }); res.end('{"error":{"message":"Kuzzle not reachable from the preview server"}}'); });
  req.pipe(up);
}
function relayWs(t, req, sock, head) {
  const up = t.ssl ? tls.connect({ host: t.host, port: t.port, servername: t.host }) : net.connect({ host: t.host, port: t.port });
  const done = () => { sock.destroy(); up.destroy(); };
  up.on(t.ssl ? 'secureConnect' : 'connect', () => {
    let h = 'GET ' + t.path + ' HTTP/1.1\r\n';
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const k = req.rawHeaders[i], lk = k.toLowerCase();
      if (lk === 'host' || lk === 'origin' || lk === 'cookie') continue;
      h += k + ': ' + req.rawHeaders[i + 1] + '\r\n';
    }
    up.write(h + 'Host: ' + t.host + ':' + t.port + '\r\n\r\n');
    if (head && head.length) up.write(head);
    up.pipe(sock); sock.pipe(up);
  });
  up.on('error', done); sock.on('error', done); up.on('close', () => sock.destroy()); sock.on('close', () => up.destroy());
}

const server = http.createServer((req, res) => {
  const kt = kzTarget(req.url);
  if (kt) { if (kt.bad) { res.writeHead(400); res.end('not allowed'); return; } relayHttp(kt, req, res); return; }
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
  let p;
  try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); res.end('bad address'); return; }   // a malformed address must not stop the server
  if (p === '/') p = '/index.html';
  const f = path.normalize(path.join(ROOT, p));
  // never serve hidden files or folders (.env with the staff PIN, .claude, .git)
  if (!f.startsWith(path.normalize(ROOT) + path.sep) || p.split(/[\\/]/).some(s => s.charAt(0) === '.') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  // pages from this server reach Kuzzle through the relay above
  if (p === '/js/env.js') { res.end(fs.readFileSync(f, 'utf8') + "\nwindow.LBAIH_KUZZLE_RELAY = '/kzrelay/';   /* added by tools/serve.js, preview only */\n"); return; }
  fs.createReadStream(f).pipe(res);
});
server.on('upgrade', (req, sock, head) => {
  const kt = kzTarget(req.url);
  if (!kt || kt.bad) { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  relayWs(kt, req, sock, head);
});
server.on('clientError', (err, sock) => { try { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch (e) { /* */ } });
server.listen(PORT, HOST, () => {
  console.log('Lbaih preview on http://localhost:' + PORT + '/  (Kuzzle relayed at /kzrelay/)');
  if (HOST !== '127.0.0.1') {   // shared on the local network: print this PC's addresses
    const nets = require('os').networkInterfaces();
    Object.keys(nets).forEach(n => nets[n].forEach(a => { if (a.family === 'IPv4' && !a.internal) console.log('  on the network (' + n + '): http://' + a.address + ':' + PORT + '/'); }));
  }
});
