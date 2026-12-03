/* Room 501 in whiteboard/hmcdevices: the media from the MediaCare library, in the record's own item shapes.
   Values only: no field is added or removed.
     node kuzzle-backup/update-room501-hmc.js          show what would change (nothing is written)
     node kuzzle-backup/update-room501-hmc.js --write  back up the record, then write
   Undo: node kuzzle-backup/restore-room501-hmc.js <backup file> */
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ID = 'AaI19wfWDBDnUZhsjTfS';             // whiteboard/hmcdevices, locationId 5East5011 (room 501 bed 1)
const WRITE = process.argv.includes('--write');
function req(method, p, body) {
  return new Promise((ok, no) => {
    const d = body ? JSON.stringify(body) : null;
    const r = http.request({ host: '192.168.1.20', port: 7512, path: p, method, headers: d ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) } : {} }, res => {
      let s = ''; res.on('data', c => s += c); res.on('end', () => { try { const j = JSON.parse(s); j.error ? no(new Error(j.error.message)) : ok(j.result); } catch (e) { no(e); } });
    });
    r.on('error', no); if (d) r.write(d); r.end();
  });
}
// MediaCare Edu/ videos (paths on the media server, like the record's /media/... paths). All are about a minute long.
const V = [
  { id: 'care', title: 'Meet your care team', file: 'test1.mp4', categoryId: 'safe', assignedBy: 'S. Al Kuwari, RN', due: 'Before you go home', progressPct: 100 },
  { id: 'active', title: 'Staying active', file: 'test2.mp4', categoryId: 'mind', assignedBy: 'S. Al Kuwari, RN', due: 'Today', progressPct: 45 },
  { id: 'avengers', title: 'Avengers: Doomsday', file: 'Avengers_ Doomsday.mp4', categoryId: 'mind', assignedBy: 'Dr. Al Thani', due: 'Today', progressPct: 0 },
  { id: 'sjs', title: 'SJ Suryah', file: 'SJ-Suryah.mp4', categoryId: 'mind', assignedBy: 'S. Al Kuwari, RN', due: 'Tomorrow', progressPct: 0 },
  { id: 'suraj', title: 'Suraj Venjaramoodu', file: 'Suraj-Venjaramoodu.mp4', categoryId: 'mind', assignedBy: 'Dr. Al Thani', due: 'Before you go home', progressPct: 0 }
];
const url = f => '/MediaCareContent/Edu/' + f;
// Quran recitation: the files the TV app plays (Mishary Alafasy, mp3quran.net); the record's /media/quran/ files do not exist
const QURAN = n => 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/' + String(n).padStart(3, '0') + '.mp3';

(async () => {
  const cur = await req('GET', '/whiteboard/hmcdevices/' + ID), s = cur._source;
  if (s.locationId !== '5East5011') throw new Error('this record is not room 501');
  const update = {
    prescribedMedia: V.map(v => ({ assignedBy: v.assignedBy, mediaUrl: url(v.file), due: v.due, progressPct: v.progressPct, id: v.id, title: v.title, durationMin: 1 })),
    playNowMedia: [Object.assign({}, (s.playNowMedia || [])[0] || {}, { isPlaying: false, kind: 'edu', positionPct: 45, id: 'active' })],
    educationLibrary: { videos: V.map(v => ({ isPrescribed: true, mediaUrl: url(v.file), id: v.id, title: v.title, categoryId: v.categoryId, durationMin: 1 })) },
    prayerAndQuran: { surahs: (s.prayerAndQuran.surahs || []).map(x => Object.assign({}, x, { audioUrl: QURAN(x.number) })) }
  };
  const show = JSON.parse(JSON.stringify(update)); show.prayerAndQuran.surahs = show.prayerAndQuran.surahs.map(x => x.number + ' ' + x.name + ' -> ' + x.audioUrl);
  console.log(JSON.stringify(show, null, 1));
  if (!WRITE) { console.log('\nNothing written. Run with --write to apply.'); return; }
  const file = path.join(__dirname, 'room501-hmcdevices-before-demo-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json');
  fs.writeFileSync(file, JSON.stringify(cur, null, 1));
  await req('PUT', '/whiteboard/hmcdevices/' + ID + '/_update', update);
  console.log('\nWritten. Backup: ' + path.basename(file));
})().catch(e => { console.error('Failed: ' + e.message); process.exit(1); });
