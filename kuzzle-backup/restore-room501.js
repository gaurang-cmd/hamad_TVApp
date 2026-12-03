/* Put room 501's records back exactly as they were before the demo update.
     node kuzzle-backup/restore-room501.js            lists the backups
     node kuzzle-backup/restore-room501.js <stamp>    restores the pair saved with that stamp
   (the stamp is the part after "before-demo-" in the backup file names) */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
function req(method, p, body) {
  return new Promise((ok, no) => {
    const d = JSON.stringify(body);
    const r = http.request({ host: '192.168.1.20', port: 7512, path: p, method, headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } }, res => {
      let s = ''; res.on('data', c => s += c); res.on('end', () => { const j = JSON.parse(s); j.error ? no(new Error(j.error.message)) : ok(j.result); });
    });
    r.on('error', no); r.write(d); r.end();
  });
}
const stamp = process.argv[2], dir = __dirname;
if (!stamp) { fs.readdirSync(dir).filter(f => /before-demo-/.test(f)).forEach(f => console.log(f)); process.exit(0); }
(async () => {
  for (const [file, coll] of [['room501-devices-before-demo-' + stamp + '.json', 'devices'], ['room501-discharge-before-demo-' + stamp + '.json', 'dischargerecords']]) {
    const b = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')), src = Object.assign({}, b._source); delete src._kuzzle_info;
    if (src.locationId !== '5East5011') throw new Error(file + ' is not room 501');
    await req('PUT', '/whiteboard/' + coll + '/' + encodeURIComponent(b._id), src);
    console.log('restored ' + coll + '/' + b._id);
  }
})().catch(e => { console.error('Failed: ' + e.message); process.exit(1); });
