/* Lbaih TV — the hospital's MediaCare library (config.mediacare.url), read live from its folders.
   The MediaCare server (Apache Tomcat) lists each folder as a web page; this reads those lists:
     Edu/<Topic>/<video>   -> Patient education library, one category per topic folder
     Edu/<video>           -> Patient education, category "General"
     Relax/<audio>         -> Relax > Calming sounds
     Relax/<video>         -> Relax > Calm scenes (full-screen video)
     Audio/<audio>, Audio/<Group>/<audio>   -> Relax > Listen (audio books, music...), grouped by folder
     Movies/<video>, Movies/<Genre>/<video> -> Television > Movies (on demand)
   New files appear on the TVs at the next refresh (config.mediacare.refreshMinutes); no app update needed.
   The folder lists are read from the server directly. A browser opened from another address can only
   read them if the server allows it (CORS); otherwise the same lists are read through the app's own
   server at /MediaCareContent/ (tools/serve.js forwards it). The video and audio files play from the
   MediaCare server directly. ES5 only. */
(function (W) {
  'use strict';
  var U = W.U, CFG = W.LBAIH_CONFIG, C = W.LBAIH_CONTENT;
  var MC = { state: 'idle', error: null, at: 0, via: null, onChange: null, index: {}, thumbFor: function () { return null; } };
  var VIDEO = /\.(mp4|m4v|mov|webm|mkv)$/i, AUDIO = /\.(mp3|m4a|aac|ogg|oga|wav)$/i, IMAGE = /\.(png|jpe?g|webp|gif)$/i;

  function conf() { return CFG.mediacare || {}; }
  function origin(u) { var m = /^(https?:\/\/[^\/]+)/i.exec(u || ''); return m ? m[1] : ''; }
  // the saved copy of MediaCare's folder lists, made at build time (tools/build-media-snapshot.js -> js/mediacare-snapshot.js)
  function fromSnapshot(path, cb) {
    var S = W.LBAIH_MC_SNAPSHOT, L = S && S.lists && S.lists[path], esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
    W.setTimeout(function () {
      if (!L) { cb(404, ''); return; }
      cb(null, L.map(function (e) { return '<a href="' + esc(e[0]) + '"><tt>' + esc(e[1]) + '</tt></a>'; }).join('\n'));   // Tomcat's listing form (entries below)
    }, 0);
  }
  function get(url, cb) {
    if (url.indexOf('snapshot:') === 0) { fromSnapshot(url.slice(9), cb); return; }
    var x = new W.XMLHttpRequest(), done = false;
    function end(err, body) { if (done) return; done = true; cb(err, body); }
    x.onreadystatechange = function () { if (x.readyState === 4) end(x.status >= 200 && x.status < 300 ? null : (x.status || 'blocked'), x.responseText || ''); };
    try { x.open('GET', url, true); x.timeout = 6000; x.ontimeout = function () { end('timeout', ''); }; x.send(null); } catch (e) { end('blocked', ''); }
  }
  function decode(s) { return String(s).replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"); }
  // Tomcat's listing: <a href="/MediaCareContent/Edu/Heart/"><tt>Heart/</tt></a>
  function entries(html) {
    var re = /<a href="([^"]+)"><tt>([^<]+)<\/tt><\/a>/g, m, out = [];
    while ((m = re.exec(html))) {
      var name = decode(m[2]); if (/^\.\.?\/?$/.test(name)) continue;
      out.push({ href: decode(m[1]), name: name, dir: /\/$/.test(name) });
    }
    return out;
  }
  // a readable title from a file or folder name: "Heart_failure-at home.mp4" -> "Heart failure at home"
  function title(name) {
    var t = name.replace(/\/$/, '').replace(/\.[a-z0-9]{2,4}$/i, '');
    try { t = decodeURIComponent(t); } catch (e) { /* keep as is */ }
    t = t.replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36); }

  // category look: a known topic gets the design's icon and colours, anything else a general one
  var KNOWN = [
    [/cardio|heart|blood ?pressure|stroke/i, '❤️', '#a8474f', '#5e2430'], [/diab/i, '🩸', '#3f7fb0', '#22476a'],
    [/medic|drug|pharm/i, '💊', '#6b4fbb', '#3a2a6e'], [/nutri|diet|food|eat/i, '🥗', '#5f8f3c', '#33521f'],
    [/safe|infect|fall|hygien/i, '🛡️', '#c07a2a', '#6e4212'], [/discharge|home/i, '🏡', '#2e8b84', '#164e4a'],
    [/matern|mother|baby|pediat|paediat|child|obst/i, '👶', '#c4678f', '#6e2f4c'], [/mental|mind|well|sleep|stress/i, '🧘', '#4a6fa8', '#24395e']
  ];
  function catLook(name) {
    for (var i = 0; i < KNOWN.length; i++) if (KNOWN[i][0].test(name)) return KNOWN[i];
    return [null, '🎓', '#3f7fb0', '#244f73'];
  }

  MC.load = function (done) {
    var base = conf().url; if (!base) { MC.state = 'off'; if (done) done(); return; }
    if (!/\/$/.test(base)) base += '/';
    // proxy: when MediaCare refuses the page its folder lists (no CORS), they are read through
    //   - the MediaCare relay (config mediacare.relay, .env MEDIACARE_RELAY; tools/media-relay.js), on the TVs too, or
    //   - the app's own preview server (tools/serve.js), when the page comes from it
    var direct = origin(base), relay = String(conf().relay || '').replace(/\/+$/, '');
    var proxy = relay + '/mcproxy/' + direct.replace(/^http:\/\//i, '').replace(/^https:\/\//i, 'https:');
    var canProxy = !!relay || /^https?:/i.test(W.location.href);
    // last resort: the folder lists saved at build time, when they belong to this MediaCare server.
    // The videos themselves still play live from MediaCare; only the list of what is there comes from the build.
    var snap = W.LBAIH_MC_SNAPSHOT, hasSnap = !!(snap && snap.lists && String(snap.origin).toLowerCase() === direct.toLowerCase());
    var path = base.replace(/^https?:\/\/[^\/]+/i, '');
    MC.state = 'loading';
    function listUrl(href, via) { return (via === 'proxy' ? proxy : via === 'snapshot' ? 'snapshot:' : direct) + href; }
    function root(via) {
      get(via === 'proxy' ? proxy + path : via === 'snapshot' ? 'snapshot:' + path : base, function (err, html) {
        if (err) {
          if (via === 'direct' && canProxy) { root('proxy'); return; }
          if (via !== 'snapshot' && hasSnap) { U.log('MediaCare: live folder list not readable (' + err + '); using the list saved at build time (' + snap.at + ')'); root('snapshot'); return; }
          var was = MC.state;
          MC.state = 'error'; MC.error = 'Cannot read the MediaCare library (' + err + ')'; U.log(MC.error);
          if (done) done(); if (was !== 'error' && MC.onChange) MC.onChange(); return;
        }
        MC.via = via; MC.snapshotAt = via === 'snapshot' ? snap.at : null;
        var top = entries(html), want = {}, i;
        for (i = 0; i < top.length; i++) if (top[i].dir) want[top[i].name.replace(/\/$/, '').toLowerCase()] = top[i].href;
        var lib = [], cats = [], snd = [], scn = [], aud = [], mov = [], pending = 0, thumbs = [], posters = [], catInfo = {}, index = {};
        function finish() {
          if (--pending > 0) return;
          // topics in alphabetical order, videos straight in Edu/ ("General") last; videos by title
          cats.sort(function (a, b) { return a[0] === 'mc-general' ? 1 : b[0] === 'mc-general' ? -1 : a[2].localeCompare(b[2]); });
          lib.sort(function (a, b) { return a.en.localeCompare(b.en); });
          cats.forEach(function (c) { var ci = catInfo[c[0]] || {}; c[7] = posterFor(ci.name || '', ci.imgs || []); });
          lib.forEach(function (x) { var c = catInfo[x.cat] || {}; x.img = thumbFor(x.file, x.folderImgs) || posterOf(x.cat); delete x.folderImgs; });
          scn.forEach(function (s) { s[6] = thumbFor(s.file, s.folderImgs); delete s.folderImgs; });
          aud.sort(function (a, b) { return a[7] === b[7] ? a[2].localeCompare(b[2]) : a[7].localeCompare(b[7]); });
          aud.forEach(function (s) { s[8] = thumbFor(s.file, s.folderImgs); delete s.folderImgs; });
          mov.sort(function (a, b) { return a.en.localeCompare(b.en); });
          mov.forEach(function (x) { x.img = thumbFor(x.file, x.folderImgs); delete x.folderImgs; });
          C.LIB = lib; C.LCAT = cats; C.MC_SND = snd; C.MC_SCN = scn; C.MC_AUD = aud; C.MOV = mov; MC.index = index;
          MC.thumbFor = function (file) { return file ? thumbFor(file, []) : null; };   // a video file name -> its Thumbs/ picture
          MC.state = 'ready'; MC.at = U.now(); MC.error = null;
          U.log('MediaCare: ' + lib.length + ' videos in ' + cats.length + ' topics, ' + mov.length + ' movies, ' + snd.length + ' sounds, ' + scn.length + ' scenes, ' + aud.length + ' audio');
          if (done) done(); if (MC.onChange) MC.onChange();
        }
        function fileUrl(href) { return direct + href; }   // media always plays from the MediaCare server itself
        // Thumbnails and posters. MediaCare names a video's thumbnail after the video file:
        // Thumbs/<video file name><date>.png (e.g. "Aquarium.mp42019-12-10.08.00.18.png"). Also accepted: an image
        // with the video's name next to it. A folder's poster: poster/folder/cover/<folder name> image inside it,
        // images/<folder name>.*, a Thumbs/ image starting with the folder name, or else its first image.
        function low(s) { try { return decodeURIComponent(s).toLowerCase(); } catch (e) { return String(s).toLowerCase(); } }
        function stem(s) { return low(s).replace(/\.[a-z0-9]{2,4}$/, ''); }
        function thumbFor(file, folderImgs) {
          if (!file) return null;
          var fl = low(file), st = stem(file), i;
          for (i = 0; i < (folderImgs || []).length; i++) if (stem(folderImgs[i].name) === st) return fileUrl(folderImgs[i].href);
          for (i = 0; i < thumbs.length; i++) if (low(thumbs[i].name).indexOf(fl) === 0 || stem(thumbs[i].name) === st) return fileUrl(thumbs[i].href);
          return null;
        }
        function posterFor(folder, imgs) {
          var fs2 = stem(folder.replace(/\/$/, '')), i, nm;
          for (i = 0; i < imgs.length; i++) { nm = stem(imgs[i].name); if (nm === 'poster' || nm === 'folder' || nm === 'cover' || nm === fs2) return fileUrl(imgs[i].href); }
          for (i = 0; i < posters.length; i++) if (stem(posters[i].name) === fs2) return fileUrl(posters[i].href);
          for (i = 0; i < thumbs.length; i++) if (fs2 && low(thumbs[i].name).indexOf(fs2) === 0) return fileUrl(thumbs[i].href);
          return imgs.length ? fileUrl(imgs[0].href) : null;
        }
        function posterOf(key) { for (var k = 0; k < cats.length; k++) if (cats[k][0] === key) return cats[k][7] || null; return null; }
        // every media file in the library by its file name (lower case), wherever it is
        // (a name found in Edu/ and in another folder means the Edu/ copy: prescribed media is education)
        function remember(f) { if (!f.dir && (VIDEO.test(f.name) || AUDIO.test(f.name))) { var k = low(f.name); if (!index[k] || /\/Edu\//i.test(f.href)) index[k] = fileUrl(f.href); } }
        function indexFolder(href, depth) {
          pending++;
          get(listUrl(href, via), function (e2, h2) {
            if (!e2) entries(h2).forEach(function (x) { if (x.dir) { if (depth < 2) indexFolder(x.href, depth + 1); } else remember(x); });
            finish();
          });
        }
        function listImages(href, into) {
          pending++;
          get(listUrl(href, via), function (e2, h2) { if (!e2) entries(h2).forEach(function (x) { if (!x.dir && IMAGE.test(x.name)) into.push(x); }); finish(); });
        }
        function addVideo(catKey, f, folderImgs) {
          lib.push({ id: 'mc' + hash(f.href), cat: catKey, en: title(f.name), ar: title(f.name), fr: title(f.name), min: null, url: fileUrl(f.href), credit: null, langs: [], file: f.name, folderImgs: folderImgs || [] });
        }
        function addCat(key, name, imgs) {
          if (!catInfo[key]) catInfo[key] = { name: name, imgs: imgs || [] };
          for (var k = 0; k < cats.length; k++) if (cats[k][0] === key) return;
          var lk = catLook(name), t = title(name);
          cats.push([key, lk[1], t, t, t, lk[2], lk[3]]);
        }
        function listEdu(href) {
          pending++;
          get(listUrl(href, via), function (e2, h2) {
            if (!e2) {
              var L = entries(h2), eduImgs = L.filter(function (f) { return !f.dir && IMAGE.test(f.name); });
              L.forEach(function (x) {
                if (x.dir) {
                  pending++;
                  get(listUrl(x.href, via), function (e3, h3) {
                    if (!e3) {
                      var E3 = entries(h3), key = 'mc-' + hash(x.href), imgs = E3.filter(function (f) { return !f.dir && IMAGE.test(f.name); });
                      var files = E3.filter(function (f) { return !f.dir && VIDEO.test(f.name); });
                      if (files.length) { addCat(key, x.name, imgs); files.forEach(function (f) { addVideo(key, f, imgs); }); }
                    }
                    finish();
                  });
                } else if (VIDEO.test(x.name)) { addCat('mc-general', 'General', eduImgs); addVideo('mc-general', x, eduImgs); }
              });
            }
            finish();
          });
        }
        function listRelax(href) {
          pending++;
          get(listUrl(href, via), function (e2, h2) {
            var RL = e2 ? [] : entries(h2), rimgs = RL.filter(function (f) { return !f.dir && IMAGE.test(f.name); });
            RL.forEach(function (f) {
              if (f.dir) return;
              if (AUDIO.test(f.name)) snd.push(['mc' + hash(f.href), '🎵', title(f.name), title(f.name), title(f.name), fileUrl(f.href), null]);
              else if (VIDEO.test(f.name)) { var s = ['mc' + hash(f.href), title(f.name), title(f.name), title(f.name), ['#2b3a67', '#141c3a', '#05070f'], fileUrl(f.href), null]; s.file = f.name; s.folderImgs = rimgs; scn.push(s); }
            });
            finish();
          });
        }
        // a folder and its sub-folders (one level): files straight in it get the folder's own group, the rest their sub-folder's
        function listTree(href, group, each) {
          pending++;
          get(listUrl(href, via), function (e2, h2) {
            var E = e2 ? [] : entries(h2), imgs = E.filter(function (f) { return !f.dir && IMAGE.test(f.name); });
            E.forEach(function (x) {
              if (!x.dir) { each(x, group, imgs); return; }
              pending++;
              get(listUrl(x.href, via), function (e3, h3) {
                var E3 = e3 ? [] : entries(h3), imgs3 = E3.filter(function (f) { return !f.dir && IMAGE.test(f.name); });
                E3.forEach(function (f) { if (!f.dir) each(f, title(x.name), imgs3); });
                finish();
              });
            });
            finish();
          });
        }
        function addAudio(f, group, imgs) {
          if (!AUDIO.test(f.name)) return;
          var s = ['mca' + hash(f.href), '🎧', title(f.name), title(f.name), title(f.name), fileUrl(f.href), null, group, null];
          s.file = f.name; s.folderImgs = imgs; aud.push(s);
        }
        function addMovie(f, group, imgs) {
          if (!VIDEO.test(f.name)) return;
          mov.push({ id: 'mv' + hash(f.href), cat: group, en: title(f.name), ar: title(f.name), fr: title(f.name), min: null, url: fileUrl(f.href), credit: null, langs: [], file: f.name, folderImgs: imgs, movie: true });
        }
        pending++;
        // thumbnail and poster folders: MediaCareContent/Thumbs/, and Thumbs/ and images/ at the server root
        if (want.thumbs) listImages(want.thumbs, thumbs);
        listImages('/Thumbs/', thumbs); listImages('/images/', posters);
        top.forEach(remember);
        for (var w in want) if (want.hasOwnProperty(w) && w !== 'thumbs') indexFolder(want[w], 1);
        if (want.edu) listEdu(want.edu);
        if (want.relax) listRelax(want.relax);
        if (want.audio) listTree(want.audio, 'Audio', addAudio);
        if (want.movies) listTree(want.movies, 'Movies', addMovie);
        finish();
      });
    }
    root('direct');
  };
  // Re-read the library every refreshMinutes; while MediaCare cannot be reached, try again every minute.
  var started = false;
  MC.start = function (onChange) {
    MC.onChange = onChange; started = true;
    var last = 0;
    MC.load(function () { last = U.now(); });
    setInterval(function () {
      var due = MC.state === 'error' ? 60000 : (conf().refreshMinutes || 10) * 60000;
      if (MC.state !== 'loading' && U.now() - last >= due - 1000) MC.load(function () { last = U.now(); });
    }, 60000);
  };
  // the address changed (hospital settings in Kuzzle): read the library from the new server now
  MC.reload = function () { U.log('MediaCare address: ' + conf().url); if (started && MC.state !== 'loading') MC.load(); };
  W.MediaCare = MC;
})(window);
