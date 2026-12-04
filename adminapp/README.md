# Lbaih hospital settings page (adminapp)

The web page where staff change the settings every Lbaih TV uses: the media library address, Kuzzle servers, the staff PIN and the rest. It saves them in Kuzzle (`whiteboard / lbaihSettings / constantLbaih`), and **every TV picks up a change at once**: the TVs subscribe to that record in Kuzzle. A TV that is switched off or offline gets it when it is back (it also checks every minute). Nobody needs to open a file or the code.

It is separate from the TV app (`../lbaih-tv`) and is never installed on the TVs.

## Its settings: `adminapp/.env`

The page has its own `.env`, separate from the TV app's. Copy `.env.example` to `.env` and set:

| Setting | |
|---|---|
| `KUZZLE_HOST`, `KUZZLE_PORT`, `KUZZLE_SSL` | the Kuzzle server the TVs use (where the settings are kept) |
| `KUZZLE_TOKEN` | a Kuzzle token, once anonymous access is switched off |
| `SETUP_PIN` | the staff PIN until one is saved on the page (empty = the app's starting PIN) |
| `ADMIN_HOST`, `ADMIN_PORT` | the preview server: `127.0.0.1` = this PC only, `0.0.0.0` = the hospital network; port 8782 |

Until there is a `.env`, the page uses `.env.example` (and says so when it starts). After a change, restart `npm start`, or `npm run build` again for a web server copy.

## Use it on this PC

```
cd adminapp
npm start
```

Open `http://localhost:8782/` and sign in with the staff PIN (the same one that opens TV setup).

To let other computers on the hospital network open it, set `ADMIN_HOST=0.0.0.0` in `adminapp/.env`; the server then prints the address to use. `ADMIN_PORT` changes the port.

## Put it on a hospital web server

```
npm run build
```

It writes `adminapp\dist\`, a plain folder of files: copy it as it is onto any hospital web server (IIS, Apache, nginx, Tomcat). No server code is needed.

## Shared with the TV app

The page and the TVs must always agree on the list of settings, so two files are taken from `../lbaih-tv` and never copied into this folder by hand:

| File | What it is |
|---|---|
| `config.js` | the app's settings and their defaults |
| `js/site-settings.js` | the list of settings on this page: fields, wording and checks |

`npm start` serves them straight from `../lbaih-tv`, and `npm run build` copies them into `dist`. So keep the two folders side by side, and rebuild this page after changing the list of settings. The page's own `js/env.js` is made from `adminapp/.env`.

## Files

| Path | |
|---|---|
| `index.html` | the page |
| `js/admin.js` | reads and saves the settings in Kuzzle |
| `img/` | icon and leaf |
| `tools/serve.js` | preview server (`npm start`), with a relay to Kuzzle so any browser on this PC can use the page |
| `tools/build.js` | builds `dist` (`npm run build`) |
| `tools/env.js` | `.env` → `js/env.js` (`npm run build:env`; start and build do it first) |
| `.env.example` | the settings, with notes; copy to `.env` |

## Security

The PIN check runs in the browser, and Kuzzle accepts writes without signing in, so this page protects nothing by itself. Keep it on the hospital network only, and turn on Kuzzle user accounts with roles (so only staff can write `lbaihSettings`) before go-live.
