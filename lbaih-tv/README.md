# Lbaih bedside TV — LG hospital TV app

This is the client's approved v22 design (`tools/design-v22.html`), running as an app on LG Pro:Centric TVs. It is fed live by the Kuzzle whiteboard and uses LG's IDCAP API for live TV.

## Hospital settings page (for staff, no code)

Staff change the hospital's settings on one web page, from any computer on the hospital network. Nobody needs to open a file or the code. The page is its own app, in **`../adminapp`** (see its README); it is never installed on the TVs.

- **Open it:** in `adminapp`, `npm start`, then `http://localhost:8782/`. For a hospital web server, `npm run build` there and copy `adminapp\dist` onto it. The page has its own `.env` (`adminapp/.env`) and shares `config.js` and `js/site-settings.js` with this app, so keep the two folders side by side. Saved changes reach every TV at once (the TVs subscribe to the settings record in Kuzzle).
- **Sign in:** the staff PIN (the same one that opens TV setup).
- **Settings, in plain words:**
  - **Media library:** MediaCare server address (the server address alone is enough, for example `192.168.1.20`; **Check** tests it), and how often to look for new media.
  - **Hospital server (Kuzzle):** address, port and secure connection, to move every TV to another Kuzzle server (see below).
  - **Hospital:** name in English and Arabic, and visiting hours.
  - **Patient screens:** night mode start and end, when to go back to the home screen, and whether patients can send feedback.
  - **Prayer times:** reminder, calculation method, time zone, and the hospital's latitude and longitude.
  - **Staff access:** the staff PIN.
- **Save for all TVs** stores them in Kuzzle (`whiteboard / lbaihSettings / constantLbaih`), all inside one object `lbaihTv`. Every collection in the whiteboard index shares one list of field names in the database (Elasticsearch 5), so plain names like `feedback` or `updatedAt` would clash with other collections. Every TV checks every minute, applies a change without restarting, and keeps the last copy for when the network is down.
- **The first save** creates the `lbaihSettings` collection in Kuzzle. Until then the TVs use the starting values from `.env`.
- **Removing a setting** in Kuzzle makes the TVs go back to the `.env` value.

**Moving every TV to another Kuzzle server.** Change the address on the settings page and save.
- The page first checks that the new server answers and has the whiteboard rooms, and refuses to save otherwise.
- It then saves the settings on the new server first and the current one second, so both name the new server.
- Each TV checks the new server itself (if it doesn't answer from that TV, the TV stays where it is), keeps it as that TV's server setting and restarts on it.
- A TV that can't connect within 3 minutes goes back to the old server by itself, and doesn't try that address again for 30 minutes.
- A TV that was off during the move moves when it starts, using its last copy of the settings.
- When the old server is retired, also update `KUZZLE_HOST` in `.env` before building the next package.

Order, highest first: the settings page (Kuzzle), then that TV's own Server settings, then `.env`, then `config.js`.

The PIN keeps patients and visitors out of the page. It is not strong security: anyone who can reach Kuzzle can change the settings. Once Kuzzle has user accounts, give only staff the right to write to `lbaihSettings`.

## Site settings (.env)

The starting values, and the settings needed before Kuzzle can be reached, live in **`.env`** (template: `.env.example`). Day-to-day changes are made on the settings page above. `.env` has: Kuzzle address, port, secure connection and token, MediaCare address and refresh, setup PIN, production and design-content modes, time zone and location, prayer and night times, visiting hours, idle and connection timings, and the preview server's address. After editing it, run `node tools/build-env.js`, which writes `js/env.js` for the TV app (`tools/serve.js` does this each time it starts). `config.js` holds only the defaults used when `.env` leaves a setting empty, and `.env` itself is never packaged.

**Changing the servers on one TV.** When a TV can't reach Kuzzle (whose address can't come from Kuzzle itself) or MediaCare, hospital staff can fix it on the spot: on Standby (or the "no connection" screen) press **Up Up Down Down Left Right Left Right**, enter the PIN, then **Server settings**.
- **Fields:** Kuzzle address and port, secure connection, MediaCare address, each with its `.env` value shown beside it. OK on a field opens the TV keyboard; Up or Down leaves the field.
- **Test connection:** checks both servers.
- **Save and restart:** keeps the new addresses on that TV only.
- **Use site settings (.env):** removes them again.

Order, highest first: the hospital settings page (for the MediaCare address), that TV's own server settings, then `.env`, then the defaults in `config.js`.

## Production settings

`.env` has two switches (`PRODUCTION`, `DESIGN_CONTENT`):

- **`production: true`.** Demo data and test hooks are off: `?mock=1` and `?debug=1` do nothing. The patient always comes live from Kuzzle.
- **`designContent: false` (today).** Only real data: the room from Kuzzle, media from MediaCare, the live channels and the Quran recitation (`js/content.js`). Anything without a real source is hidden: the Home tile, the side-rail button and any line that mentions it, and the remaining tiles fill two full rows. `true` shows the design's sample content from `js/design-content.js` (menus, hospital information, appointment card and more) for demos.

### Where each piece of data comes from

| Data | Source |
|---|---|
| Patient, room, bed, alerts, rounds, education %, hide-name flags | Kuzzle `whiteboard/devices`, the room's record, updated live |
| Nurse, aide, provider, care team | The ids in that record (`nurse`, `aide`, `provider`, `careTeam1`–`5`) looked up in `whiteboard/careteam` |
| Prescribed videos | `prescribedMedia` in the room's record, plus the room's discharge record (below) |
| Videos sent to the TV now | `playNowMedia` in the room's record: offered at once in a popup |
| Discharge education and consultation recordings | `whiteboard/dischargerecords` for the room (`messages.educationalLinks`, `messages.dischargeConsultation`) |
| Education library, relaxation sounds and scenes | MediaCare (see *MediaCare library*) |
| Live TV, Quran recitation | `js/content.js` |

All of these update live: a change in Kuzzle shows on the TV within seconds.

**Media entries.** `prescribedMedia` and `playNowMedia` are lists in the format the nurse portal writes:

```json
"prescribedMedia": [
  { "title": "Getting Out of Bed Safely", "url": "test1.mp4", "image": "" }
]
```

- **`url`:** usually a bare MediaCare file name. The app finds that file anywhere in the MediaCare library (Edu, Relax, Movies, Audio and their sub-folders). A MediaCare path (`Edu/Cardiovascular/x.mp4`) or a full URL also works.
- **`image`:** the thumbnail, optional. `due`, `id`, `mediaUrl`, `thumbnail` and `name` are accepted too.
- **Matching:** an entry that matches a library video is marked "Prescribed" in the library as well.

**"Prescribed for you"** lists, without duplicates:
1. the `prescribedMedia` videos
2. the `playNowMedia` videos
3. the discharge record's education links ("Before you go home")
4. its consultation recordings that are video or audio ("Your discharge consultation"); images are skipped

**Play now.** Each `playNowMedia` video pops up once per admission: "Your care team sent you a video", with **Watch now** and **Later**. It waits behind alerts, emergencies and the answered-call screen, and stays in Prescribed for you.

**Test room.** Room 501 (`5East5011`) has test data: care team ids, two rounds, education 30%. The client's system has since written its own five `prescribedMedia` test entries there, and the room has a discharge record. Its record from before my change is saved in `kuzzle-backup/`.

**Page reload.** Reloading returns to the same screen, section and focused item (kept for that browser tab while the room and patient stay the same).

| Part (with `designContent: false`) | Shown when | Until then |
|---|---|---|
| Patient, room, care team, rounds, alerts, calls, ward messages | Always, from Kuzzle | — |
| Prayer times, qibla, Quran (Arabic) | Always, calculated / built in | — |
| Breathing, calm scenes, feedback, mood | Always (answers are saved to Kuzzle `surveydata`) | — |
| Television | `CH` in `js/content.js` has the hospital's channels | Tile and rail button hidden. Programme names come only from the broadcast itself. |
| Meals | `SLOTS`, `MEAL_TIMES` and `MENU` have the kitchen's menu | Tile, rail button and "Dinner" row hidden |
| Patient education | `LIB` has the licensed videos | Tile and rail button hidden |
| Calming sounds | A sound in `SND` has an audio file | Category hidden |
| Quran recitation | `QAUDIO` has a file for the surah | The surah opens for reading only |
| Quran English / French | `quran.translations: true` (approved translation) | Arabic only |
| Hospital information | `info` in `config.js` | Services shows Feedback only |
| Visiting hours, ward day, shift end, round time | `visitingHours`, `schedule`, `shifts`, `morningRound` | Those lines are left out. "Coming up" uses the next real event. |
| Link my Lbaih account / Phone remote | `lbaih.linkCode` / `lbaih.remoteQrImage` | Button / tile hidden |

### Going live checklist

1. Set `kuzzle.host` to the hospital's Kuzzle. `192.168.1.20` is the HCI ONE **test** server.
2. Change `room.setupPin`.
3. Add the channel line-up with LG tuning (see *Setting up channels*).
4. Replace the design content in `js/design-content.js` with the hospital-approved content, or set `designContent: false`.
5. Have the hospital's religious affairs team check the Quran text in `js/content.js`.
6. Check the build in a desktop browser with `?loc=<a real room>`, then build the package.

## How it stays identical to the design

The client's CSS and screen code are used directly:

- **Styling.** `tools/build-css.js` copies the design's stylesheet and writes `css/lbaih.css`.
- **Screens.** `js/ui.js` is the design's own screen code, with the sample patient replaced by live data.
- **Checked by measurement.** Every element on all 13 screens was compared with the design file at the same size. The only differences left are real data: names, today's prayer times, progress and the clock.

## Installing on an LG TV as an app

**Build the app** in the `lbaih-tv` folder (Node.js only, nothing to install):

```
npm run build
```

It turns `.env` into `js/env.js`, rebuilds the CSS from the design, and writes the finished app to **`dist\`**: `index.html`, `appinfo.json`, `config.js`, `css\lbaih.css`, `img\`, `js\`, `lib\`. Only what runs on the TV; no tools, docs or `.env`. `dist\` is wiped and rebuilt each time. Copy it as it is to a Pro:Centric server, a USB stick or a web server.

**Build the webOS package (.ipk):**

```
npm run package
```

It builds `dist\` and packages it as `release\com.hcione.lbaih.bedside_<version>_all.ipk`. With LG's own packager instead: `ares-package dist -o release` (`ares-package --check dist` validates it first).

Other commands: `npm run build:env`, `npm run build:css`, and `npm start` for the preview server.

**On an ordinary LG webOS TV** (for testing, such as the 32LM563BPTC at 192.168.1.13), use LG Developer Mode:

1. On the TV, install **Developer Mode** from the LG Content Store.
2. Sign in with a free LG developer account (webostv.developer.lge.com).
3. Switch **Dev Mode Status** on. The TV restarts.
4. In Developer Mode, switch **Key Server** on.
5. On the PC, install LG's webOS CLI: `npm install -g @webos-tools/cli`.
6. Register the TV: `ares-setup-device -a tv -i "host=192.168.1.13" -i "port=9922" -i "username=prisoner"`.
7. Get the TV's key: `ares-novacom --device tv --getkey`. Type the passphrase shown in the TV's Developer Mode app.
8. Install the app: `ares-install --device tv release\com.hcione.lbaih.bedside_2.1.0_all.ipk` (from the `lbaih-tv` folder).
9. Start it: `ares-launch --device tv com.hcione.lbaih.bedside`.

Developer Mode expires after about 50 hours unless you extend it in the Developer Mode app.

**On the hospital's Pro:Centric TVs,** apps are pushed from the Pro:Centric server (or USB) by the system integrator. Developer Mode isn't used there.

**First start:** with no room set, the staff setup screen opens. Enter the PIN, then pick the ward and bed. On Pro:Centric TVs whose installer menu has a room number, the room is found automatically.

## Works on old and new LG TVs

When the app starts, `js/compat.js` checks what the TV's browser can do. It turns on only the fallbacks that TV needs:

| The TV's browser lacks | Fallback |
|---|---|
| CSS grid | Flexbox versions of the design's grids |
| Flex `gap` | Margins measured in the container's own font size, exactly like `gap` |
| CSS variables | The stylesheet is rewritten with the colours filled in |
| Colour emoji | Line icons and drawn faces instead |
| `display: contents` / conic gradients | Equivalents |

The JavaScript is ES5 throughout. To try the old-TV look on a desktop browser, add `?compat=novars,nogrid,nofg,noemoji,nocontents,noconic` to the address.

After changing the design CSS, run `node tools/build-css.js`.

## Files

| File | What it is |
|---|---|
| `config.js` | **Edit per site.** Kuzzle, setup PIN, time zone and location, shifts, ward day, alert allow-list, hospital info, upcoming card, Lbaih link code, phone-remote QR image, TV tuning default. |
| `js/content.js` | **The hospital's real content:** channels, menus, education videos, sounds, Quran. Empty parts are hidden on the TV. |
| `js/design-content.js` | The client design content, shown when `designContent` is true. Also the sample patient for `?mock=1` (never in production). |
| `js/lg.js` | LG Pro:Centric connector (IDCAP). |
| `lib/idcap.js` | LG's own IDCAP library 1.1.1, from LG's IDCAP documentation package. |
| `js/data.js`, `js/kuzzle.js` | Live whiteboard data. |
| `js/ui.js`, `js/app.js` | Screens and controller. |
| `js/compat.js`, `js/gaps.js` | Old-TV support. |
| `css/nogrid.css`, `css/app-extra.css` | Hand-written fallbacks and TV-only additions. |
| `appinfo.json` | For packaging as a webOS app (IPK). |
| `img/emoji/` | The design's 67 emoji as Noto Color Emoji pictures (Google, open licence, see `img/emoji/README.txt`). LG TVs have no colour emoji font, so the app shows these instead, on every TV. |

## MediaCare library (education, movies, relaxation, audio)

All media comes from the hospital's **MediaCare** server. Its address is set on the hospital settings page (today `http://192.168.1.20:8080/MediaCareContent/`). The app reads its folders live, so files added there appear on the TVs within `refreshMinutes` (10), with no app update.

| Put files in | Shown in the app |
|---|---|
| `Edu/<Topic>/` (e.g. `Edu/Cardiovascular/`) | Patient education library: one category per folder, named after it. Known topics get the design's icon (heart, diabetes, medicines, nutrition, safety, going home, mother and baby, wellbeing). |
| `Edu/` itself | Patient education, category "General" |
| `Relax/` audio (mp3, m4a, ogg, wav) | Relax › Calming sounds |
| `Relax/` video | Relax › Calm scenes (full-screen video) |
| `Movies/` and `Movies/<Genre>/` | Television › Movies (the button in the guide's top corner): poster cards, played in the same player |
| `Audio/` and `Audio/<Group>/` (e.g. `Audio/Audio Books/`) | Relax › Listen, labelled with the folder's name; plays once (calming sounds loop) |

- **Thumbnails and posters.** A video's thumbnail is taken from MediaCare's `Thumbs/` folder (the file whose name starts with the video's file name, as MediaCare names them: `Aquarium.mp42019-12-10.08.00.18.png`), or from an image with the video's name next to it. A folder's poster is an image named `poster`, `folder`, `cover` or after the folder inside it, or `images/<Folder name>.jpg/png`, otherwise its first image. Posters show next to each category and on videos without their own thumbnail. Without any image, the design's colours and icons are used.
- **Titles** come from the file names: `Heart_failure_at_home.mp4` shows as "Heart failure at home". Name files the way patients should read them.
- **Video format:** MP4 with H.264 video and AAC audio plays on every LG TV and browser.
- **Empty library:** until a folder has videos, Education says "Videos appear here when they are added to the hospital's media library". Nothing sample is shown.
- **MediaCare not reachable:** Education says the video library can't be reached right now, and the app tries again every minute until it can. The staff setup screen shows the MediaCare address marked "not reachable". The address is `MEDIACARE_URL` in `.env`, or per TV in staff setup › Server settings (see *Site settings*).
- **Nothing fixed:** Relax shows only "Breathe with me" (a built-in exercise, not media) until MediaCare's `Relax/` or `Audio/` have files. The design's sample calm scenes and education topics are only in `js/design-content.js`, for demos.
- **A file in both `Edu/` and another folder:** prescribed media is matched to the `Edu/` copy.

**Reading the folder lists (CORS).** The MediaCare server doesn't send a CORS header, so a browser opened from another address can't read its lists directly. For browser demos, `tools/serve.js` forwards the lists (read-only, media folders only, and only to servers on the local network: `/mcproxy/<server>/MediaCareContent/...`). If the TVs can't read the lists either, ask the server admin to allow it. In Tomcat that's the standard CorsFilter in `conf/web.xml`:

```xml
<filter>
  <filter-name>CorsFilter</filter-name>
  <filter-class>org.apache.catalina.filters.CorsFilter</filter-class>
  <init-param><param-name>cors.allowed.origins</param-name><param-value>*</param-value></init-param>
  <init-param><param-name>cors.allowed.methods</param-name><param-value>GET,HEAD</param-value></init-param>
</filter>
<filter-mapping><filter-name>CorsFilter</filter-name><url-pattern>/MediaCareContent/*</url-pattern></filter-mapping>
```

The video and audio files play straight from MediaCare; playing media never needs CORS.

**MediaCare lists saved at build time (no server needed).** `npm run build` reads MediaCare's folder lists from the build PC (Node.js is not limited by CORS) and saves them into the app as `js/mediacare-snapshot.js`, so `dist` carries them. On the TV the app tries the live list first, then the relay if one is set, and otherwise uses the saved lists. The videos and pictures always play live from MediaCare. So:

- Build on a PC that can reach MediaCare (`MEDIACARE_URL` in `.env`). The build prints `saved MediaCare lists: N folders, N files`. If MediaCare cannot be reached it prints a WARNING and keeps the lists saved last time.
- Videos **added to or renamed on** MediaCare reach the TVs with the next build. A video that was **removed** stays listed until then, and will not play.
- `npm run build:media` refreshes only the lists. `MEDIACARE_SNAPSHOT=off` in `.env` turns this step off.
- The TV's Server settings screen shows "list saved at build <date>" when the saved lists are in use.

**MediaCare relay (optional: for live lists without rebuilding).** `tools/media-relay.js` is a small server that reads MediaCare's folder lists and passes them on to the TVs with the CORS header added. Only the lists go through it; videos and pictures still play from MediaCare. It needs only Node.js.

1. On an always-on PC or server on the hospital network, which the TVs and MediaCare can both reach, copy the `lbaih-tv` folder (or just `tools/` and `.env`) and run `npm run relay`. It listens on port 8781 (`RELAY_PORT` in `.env`) and prints the address to use.
2. In `.env`, set `MEDIACARE_RELAY=http://<that machine's address>:8781`.
3. `npm run build` again and hand over the new `dist`.

The app reads MediaCare directly first and uses the relay only when MediaCare refuses, so it keeps working if the server is ever opened up. The relay is read-only, serves only MediaCare's media folders (`MediaCareContent`, `Thumbs`, `images`), and only for servers on the hospital network. Opening `http://<relay>:8781/` shows whether it is running. To keep it running after a restart, install it as a Windows service (for example with NSSM) or run it with a process manager such as pm2.

## Sounds and Quran recitation

| Where | What | Source |
|---|---|---|
| Relax › Calming sounds | Rain, ocean waves, night by the water, dawn birdsong, oud, white noise (plus any audio in MediaCare `Relax/`) | Wikimedia Commons, public domain / Creative Commons, credit shown when a sound starts |
| Prayer & Quran | Al-Fatiha, Ya-Sin, Ar-Rahman, Al-Mulk, Al-Ikhlas, An-Nas | Sheikh Mishary Alafasy, full surahs, mp3quran.net |

Ya-Sin, Ar-Rahman and Al-Mulk show only their opening verses in the design, so the moving verse highlight is used only for the surahs shown in full.

## Live internet channels (any TV, any browser)

A channel in `CH` can have a `stream`: a broadcaster's official free live stream (HLS, `.m3u8`). It plays inside the TV screen's picture frame on any LG TV (webOS plays HLS itself) and in any browser. `lib/hls.min.js` (hls.js 1.5.20, Apache 2.0) is loaded only where the browser can't play HLS itself.

Channels in `js/design-content.js` today (14), numbered by genre as in the design (1xx news, 2xx sport, 3xx entertainment, 4xx factual, 5xx children). Each one was seen playing on 3 Dec 2026:

| No. | Channel | Stream from |
|---|---|---|
| 101 | Al Jazeera | Al Jazeera (`getaj.net`) |
| 102 | Al Jazeera Mubasher | Al Jazeera (`getaj.net`) |
| 103 | Al Arabiya | Al Arabiya (`alarabiya.net`) |
| 104 | Al Hadath | Al Arabiya (`alarabiya.net`) |
| 105 | Sky News Arabia | Sky News Arabia (`skynewsarabia.com`) |
| 106 | France 24 Arabic | France 24 (`france24.com`) |
| 107 | DW Arabic | Deutsche Welle (Akamai) |
| 108 | TRT Arabi | TRT (`trt.com.tr`) |
| 111 | France 24 English | France 24 |
| 112 | DW English | Deutsche Welle (Akamai) |
| 113 | TRT World | TRT |
| 121 | France 24 Français | France 24 |
| 122 | France 24 Español | France 24 |
| 201 | Red Bull TV | Red Bull (Akamai) |

Tried and left out because they did not play outside the broadcaster's own site, or could not be identified: Al Jazeera English and Documentary, CGTN, NHK World, NASA TV, Bloomberg, Dubai and Abu Dhabi channels, Majid, some DW streams.

**Keeping channels working.** Broadcasters can change or switch off free streams without notice. Run `node tools/check-channels.js` before each release and from time to time: it fetches real video from every channel and lists any that fail. On the TV, a failed channel tells the patient, shows "Not available right now" in the guide, and is retried when chosen again.

**The hospital must confirm it may show these channels to patients.** For many TVs, a local relay or the hospital's licensed IPTV is the proper long-term setup: put its HLS addresses in `stream`.

## Live TV (LG IDCAP)

The calls come from LG's IDCAP API reference (Commercial TV, IDPN 100+):

| Call | Used for |
|---|---|
| `idcap://tv/channel/change/request` | Changing channel |
| `idcap://tv/channel/get` | Reading the current channel |
| `idcap://tv/channel/programinfo/get` | The broadcast's own now/next |
| `idcap://video/size/set` | Putting the TV picture inside the design's video frame |
| `idcap://tv/channel/stop` / `replay` | Stopping the channel when leaving TV, starting it again on return |
| `idcap://tv/channel/subtitlelist/get` / `subtitleindex/set` | Subtitles in the patient's language |
| `idcap::channel_changed` event | Keeping the guide in step with the TV |

**Remote keys** follow LG's key code table: CH+/CH− 427/428, number keys, GUIDE 458, LAST CH 711, PORTAL 602, BACK 461 and EXIT 1001.

**How the app talks to the TV.** LG's `idcap.js` talks to the TV over `ws://127.0.0.1:8153/hcap_command`. That file uses modern JavaScript, so `js/lg.js` speaks the same protocol in ES5 for older TVs. Newer TVs use LG's file.

**Older HCAP-only TVs.** If LG's `hcap.js` is loaded, the same channel change is sent as `hcap.channel.requestChangeCurrentChannel`. The HCAP parameter constants are not in the public documentation, so check this on a real TV.

### Setting up channels

Each channel in `js/content.js` can carry its exact LG tuning in `tune`. The format depends on the TV's region and network:

| Network | Example `tune` |
|---|---|
| IP / multicast (most hospital IPTV) | `{channelType:'ip', ip:'239.1.1.1', port:5000, ipBroadcastType:'udp'}` |
| DVB (EU / Middle East) | `{channelType:'rf', frequency:474000000, programNumber:1, rfBroadcastType:'terrestrial'}` |
| US | `{channelType:'rf', logicalNumber:7, rfBroadcastType:'terrestrial'}` |

Channels without `tune` use `config.tv.defaultTune`.

To find the right values, tune a channel on the TV, then open staff setup and choose **Read current TV channel**. It shows the exact parameters to copy.

## Which room is this TV? (checked in this order)

1. `?loc=<locationId>` in the app address, set per TV on the Pro:Centric server.
2. The TV's own **room number** (LG property `room_number`, set in the installer menu or Pro:Centric). It is matched to the whiteboard as a locationId, `701`, `701-1` or `701/1`.
3. The room saved from the staff setup screen.
4. If none of these is set, the setup screen opens.

**Opening staff setup:** on Standby press **Up Up Down Down Left Right Left Right**, then the PIN. **Change `room.setupPin` before installing.**

## Data used from Kuzzle

| Source | Used for |
|---|---|
| `whiteboard/devices` | Patient name (hidden if a `hideName*` flag is set), room, bed, unit, care team, rounds/transport, education %, `prescribedMedia`, alerts |
| `whiteboard/careteam`, `whiteboard/role` | Staff names and roles. Shown as "Sara Al Kuwari" / "S. Al Kuwari", as in the design. |
| `whiteboard/board_events` | Ward broadcasts with `targetType: "rooms"`. Critical ones use the emergency design; others use "A message from the ward". |
| `unit_history/events` | `admitted` gives the admission date. `request_answered` for a NURSE CALL shows "Lbaih. Your nurse is coming" with the real wait time. |
| `whiteboard/surveydata` | The only writes: the feedback survey (`type: "feedback"`) and the "How are you feeling?" answer (`type: "mood"`), without the patient's name. |

## Patient safety

- **Alert allow-list.** Only alerts on `config.alerts` reach the screen. Today that means `NURSE CALL`, plus emergency and message senders you list. Bed exit, Smart Bed, Staff Duress and other staff alerts never appear on a patient's TV.
- **No promises before an answer.** "Your nurse is coming" appears only when the call system logs the call as answered. While a call is open, the patient sees a small "Your call is open" banner.
- **Emergencies win.** An emergency screen is shown above everything else. Back only shrinks it to a banner, which stays while the alert is active.
- **No connection.** After 20 seconds without Kuzzle, a banner says the information may be out of date and to use the red call button. The app reconnects by itself and also polls every 20 seconds.
- **Admission and discharge.** A discharge wipes everything the patient chose on the TV. A new admission shows Welcome.
- **Back never exits the app.** Idle returns to Standby, but never during an alert, a video or a recitation.

## Other things to set before going live

Content is covered in *Production: real data only* above. Also:

| Item | Where it goes |
|---|---|
| Fonts for offline networks | Copy Manrope, Cairo and Amiri into the app and change the font link in `index.html` |
| Kuzzle token | `kuzzle.jwt`, once anonymous access is switched off |

## Testing without a TV

Run `node tools/serve.js` and open `http://localhost:8765/` (or set `PORT`).

| Address | What it does |
|---|---|
| `index.html?loc=5East7011` | A real room, exactly as a hospital TV shows it. |
| `index.html?mock=1` | The design with all its sample content and a sample patient. **Only when `production` is false.** |
| `index.html?loc=5East7011&debug=1` | A real room, plus test hooks. **Only when `production` is false.** |

**Remote focus check.** In the browser console, on any of these addresses:

```
var s = document.createElement('script'); s.src = 'tools/focus-audit.js'; document.body.appendChild(s);
await LBAIH_FOCUS_AUDIT()
```

It visits every screen, section and popup. It reports any element that shows no focus, ends up off screen, is covered, or can't be reached with the arrow keys.
| `?lgtest=1` | Talks to an IDCAP middleware on `127.0.0.1:8153` from a desktop browser, for example a test stub. |

Test hooks (with `debug=1`), run in the browser console:

```
LBAIH_DEBUG.call('Bathroom')
LBAIH_DEBUG.answer(callId, 4000)
LBAIH_DEBUG.staffAlert()          // must be ignored
LBAIH_DEBUG.emergency()
LBAIH_DEBUG.wardMessage(text, 'Critical')
LBAIH_DEBUG.offline()
LBAIH_DEBUG.idle()
LBAIH_DEBUG.discharge()           // demo room only
LBAIH_DEBUG.admit('Name')         // demo room only
LBAIH_DEBUG.key('chup')           // simulate a remote key
```

## Deliberate differences from the design

| Difference | Why |
|---|---|
| Arabic arrow keys | Arrows move in the direction pressed. The design reversed left and right in Arabic. |
| TV screen focus | Starts on the picture. The design started on the rail's Home button. |
| Small status banners | Shown for "no connection", "your call is open" and a dismissed emergency. These are not in the design. |
| Staff setup screen | Only reachable with the key sequence and PIN. Not in the design. |
