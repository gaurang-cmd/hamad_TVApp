/* Room 501 demo data, from the MediaCare library. Updates values only, in the fields the whiteboard
   already uses, with the same item shape ({ image, title, url }); no field is added or removed.
     node kuzzle-backup/update-room501-demo.js          show what would change (nothing is written)
     node kuzzle-backup/update-room501-demo.js --write  back up both records, then write
   Undo: kuzzle-backup/restore-room501.js puts the backed-up records back. */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const KZ = { host: '192.168.1.20', port: 7512 };
const DEVICE = 'AZ_Wq8aipxWaxfBk0jJL';          // whiteboard/devices, locationId 5East5011 (room 501 bed 1)
const DISCHARGE = 'AZVk-dg1bk2yjOh_J6Bu';      // whiteboard/dischargerecords, locationId 5East5011
const MC = 'http://192.168.1.20:8080/MediaCareContent/Edu/';
const WRITE = process.argv.includes('--write');

function req(method, p, body) {
  return new Promise((ok, no) => {
    const d = body ? JSON.stringify(body) : null;
    const r = http.request({ host: KZ.host, port: KZ.port, path: p, method, headers: d ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } : {} }, res => {
      let s = ''; res.on('data', c => s += c); res.on('end', () => { try { const j = JSON.parse(s); j.error ? no(new Error(j.error.message)) : ok(j.result); } catch (e) { no(e); } });
    });
    r.on('error', no); if (d) r.write(d); r.end();
  });
}

// the Edu/ videos in MediaCare, titled after what they show (prescribedMedia keeps the bare file names it uses today)
const EDU = [
  { image: '', title: 'Meet your care team', url: 'test1.mp4' },
  { image: '', title: 'Staying active', url: 'test2.mp4' },
  { image: '', title: 'Avengers: Doomsday', url: 'Avengers_ Doomsday.mp4' },
  { image: '', title: 'SJ Suryah', url: 'SJ-Suryah.mp4' },
  { image: '', title: 'Suraj Venjaramoodu', url: 'Suraj-Venjaramoodu.mp4' }
];

(async () => {
  const dev = await req('GET', '/whiteboard/devices/' + DEVICE), dis = await req('GET', '/whiteboard/dischargerecords/' + DISCHARGE);
  if (dev._source.locationId !== '5East5011' || dis._source.locationId !== '5East5011') throw new Error('these records are not room 501');
  const now = Date.now(), r0 = dev._source.rounding || [];
  // the next round in 45 minutes and the radiology transport in 2.5 hours, same entries as today with new times
  const rounding = [
    Object.assign({}, r0[0] || {}, { timeStamp: now, executionTime: now + 45 * 60000, eventID: 'lbaih' + now, eventSubType: '', eventType: 'ROUND' }),
    Object.assign({}, r0[1] || {}, { timeStamp: now, executionTime: now + 150 * 60000, eventID: 'lbaih' + (now + 1), eventSubType: 'Radiology', eventType: 'TRANSPORT' })
  ];
  const devUpdate = {
    prescribedMedia: EDU,
    playNowMedia: [EDU[0]],                       // the TV offers this one once, as "sent by your care team"
    rounding: rounding
  };
  const disUpdate = { messages: {
    educationalLinks: [EDU[1], EDU[0]].map(x => ({ image: '', title: x.title, url: MC + encodeURIComponent(x.url) })),
    dischargeConsultation: []                     // the Google sample films; MediaCare has no consultation recording
  } };
  console.log('devices/' + DEVICE + ' (room 501):\n' + JSON.stringify(devUpdate, null, 1));
  console.log('dischargerecords/' + DISCHARGE + ':\n' + JSON.stringify(disUpdate, null, 1));
  if (!WRITE) { console.log('\nNothing written. Run with --write to apply.'); return; }
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  fs.writeFileSync(path.join(__dirname, 'room501-devices-before-demo-' + ts + '.json'), JSON.stringify(dev, null, 1));
  fs.writeFileSync(path.join(__dirname, 'room501-discharge-before-demo-' + ts + '.json'), JSON.stringify(dis, null, 1));
  await req('PUT', '/whiteboard/devices/' + DEVICE + '/_update', devUpdate);
  await req('PUT', '/whiteboard/dischargerecords/' + DISCHARGE + '/_update', disUpdate);
  console.log('\nWritten. Backups: room501-*-before-demo-' + ts + '.json');
})().catch(e => { console.error('Failed: ' + e.message); process.exit(1); });
