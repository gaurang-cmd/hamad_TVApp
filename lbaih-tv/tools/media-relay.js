/* MediaCare relay for the Lbaih TVs.
   The MediaCare server (Tomcat) does not let other pages read its folder lists (no CORS header), and the
   app needs those lists to build the video library. This small server fetches them from MediaCare and
   passes them on to the TVs with that header added. The videos and pictures themselves still play straight
   from MediaCare: only the folder lists go through here.

   Run it on any always-on machine on the hospital network that the TVs and MediaCare can both reach:
     npm run relay            (or: node tools/media-relay.js)
   then put its address in .env:  MEDIACARE_RELAY=http://<that machine>:8781   and rebuild the app.

   Settings (environment or .env): RELAY_PORT (8781), RELAY_HOST (0.0.0.0 = reachable from the TVs).
   Safe by design: read only (GET/HEAD), only MediaCare's media folders (MediaCareContent, Thumbs, images),
   only servers on the hospital's local network or the MediaCare server named in .env. Node.js only, nothing to install. */
'use strict';
const http = require('http'), https = require('https'), path = require('path');
const ENV = require('./build-env.js').parseEnv(path.join(__dirname, '..', '.env'));
const PORT = +process.env.RELAY_PORT || +ENV.RELAY_PORT || 8781;
const HOST = process.env.RELAY_HOST || ENV.RELAY_HOST || '0.0.0.0';
const NAMED = (function (u) { try { return new URL(u).host.toLowerCase(); } catch (e) { return ''; } })(ENV.MEDIACARE_URL);
const PRIVATE = /^(10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|127\.0\.0\.1|localhost)(:\d{1,5})?$/i;
// /mcproxy/<server[:port]>/<MediaCareContent|Thumbs|images>/...   (the same address form as tools/serve.js)
const ROUTE = /^\/mcproxy\/(https:)?([^\/]+)(\/(MediaCareContent|Thumbs|images)\/[^#]*)$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': '*' };

function send(res, code, text) { res.writeHead(code, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, CORS)); res.end(text); }
function log(req, code, ms) { console.log(new Date().toISOString() + ' ' + code + ' ' + req.method + ' ' + req.url + ' ' + ms + 'ms'); }

http.createServer((req, res) => {
  const t0 = Date.now();
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); res.end(); return; }
  if (req.url === '/' || req.url === '/health') { send(res, 200, 'Lbaih MediaCare relay is running. MediaCare: ' + (ENV.MEDIACARE_URL || 'not set in .env')); return; }
  if (req.method !== 'GET' && req.method !== 'HEAD') { send(res, 405, 'read only'); log(req, 405, 0); return; }
  const m = ROUTE.exec(req.url);
  if (!m) { send(res, 404, 'not found'); log(req, 404, 0); return; }
  const server = m[2].toLowerCase(), rest = m[3];
  if (!PRIVATE.test(server) && server !== NAMED) { send(res, 403, 'only MediaCare servers on the hospital network'); log(req, 403, 0); return; }
  if (/\.\.|%2e%2e|%2f|%5c|\\/i.test(rest)) { send(res, 400, 'bad path'); log(req, 400, 0); return; }   // stay inside the media folders
  const up = (m[1] ? https : http).request((m[1] ? 'https://' : 'http://') + server + rest, { method: req.method, timeout: 10000 }, r => {
    res.writeHead(r.statusCode, Object.assign({ 'Content-Type': r.headers['content-type'] || 'text/html', 'Cache-Control': 'no-store' }, CORS));
    r.pipe(res); r.on('end', () => log(req, r.statusCode, Date.now() - t0));
  });
  up.on('timeout', () => up.destroy(new Error('timeout')));
  up.on('error', () => { if (!res.headersSent) send(res, 502, 'MediaCare not reachable from the relay'); else res.end(); log(req, 502, Date.now() - t0); });
  up.end();
}).on('clientError', (e, sock) => { try { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch (x) { /* */ } })
  .listen(PORT, HOST, () => {
    console.log('Lbaih MediaCare relay on port ' + PORT + ' (MediaCare: ' + (ENV.MEDIACARE_URL || 'not set') + ')');
    const nets = require('os').networkInterfaces();
    Object.keys(nets).forEach(n => nets[n].forEach(a => { if (a.family === 'IPv4' && !a.internal) console.log('  TVs use: MEDIACARE_RELAY=http://' + a.address + ':' + PORT); }));
  });
