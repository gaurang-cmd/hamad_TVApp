/* Checks every live internet channel in js/design-content.js and js/content.js.
   For each channel with a "stream": fetches the playlist, follows it to a media playlist and fetches one
   video segment, so a channel passes only if real video is being served right now.
   Run: node tools/check-channels.js        (exit code 1 if any channel fails)
   Broadcasters change or switch off free streams without notice: run this before each release
   and from time to time, and fix or remove channels that fail. */
'use strict';
const https = require('https'), http = require('http'), path = require('path'), vm = require('vm'), fs = require('fs');
const ROOT = path.join(__dirname, '..');

function load(file, key) {
  const ctx = { window: {} }; vm.createContext(ctx);
  try { vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), ctx); } catch (e) { return []; }
  const v = key.split('.').reduce((o, k) => o && o[k], ctx.window);
  return Array.isArray(v) ? v : [];
}
const channels = load('js/design-content.js', 'LBAIH_DEMO.content.CH').concat(load('js/content.js', 'LBAIH_CONTENT.CH')).filter(c => c.stream);

function get(url, max, redirects) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https:') ? https : http;
    const req = lib.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Web0S; Linux) Lbaih-TV channel check' }, timeout: 12000 }, res => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && (redirects || 0) < 5) {
        res.resume(); resolve(get(new URL(res.headers.location, url).href, max, (redirects || 0) + 1)); return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
      const chunks = []; let n = 0;
      res.on('data', d => { chunks.push(d); n += d.length; if (max && n >= max) { req.destroy(); resolve({ url, body: Buffer.concat(chunks) }); } });
      res.on('end', () => resolve({ url, body: Buffer.concat(chunks) }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}
function firstUri(text, base) {
  const line = text.split(/\r?\n/).find(l => l && !l.startsWith('#'));
  return line ? new URL(line.trim(), base).href : null;
}
async function check(c) {
  const t0 = Date.now();
  let r = await get(c.stream), text = r.body.toString('utf8');
  if (!/^#EXTM3U/.test(text)) throw new Error('not a playlist');
  if (/#EXT-X-STREAM-INF/.test(text)) {                       // master playlist: open the first variant
    const v = firstUri(text, r.url); if (!v) throw new Error('no variant');
    r = await get(v); text = r.body.toString('utf8');
  }
  const seg = firstUri(text, r.url); if (!seg) throw new Error('no segment');
  const s = await get(seg, 65536);
  if (!s.body.length) throw new Error('empty segment');
  return Date.now() - t0;
}
(async () => {
  if (!channels.length) { console.log('No channels with a stream found.'); return; }
  let bad = 0;
  for (const c of channels) {
    try { const ms = await check(c); console.log('OK    ' + String(c.n).padEnd(4) + c.name.padEnd(26) + ms + ' ms'); }
    catch (e) { bad++; console.log('FAIL  ' + String(c.n).padEnd(4) + c.name.padEnd(26) + e.message + '   ' + c.stream); }
  }
  console.log('\n' + (channels.length - bad) + ' of ' + channels.length + ' channels working');
  process.exitCode = bad ? 1 : 0;
})();
