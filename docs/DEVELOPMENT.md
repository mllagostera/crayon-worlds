# Development

The whole game is a single HTML file that uses [Planck.js](https://github.com/piqnt/planck.js) for physics. The Android app shows it in a WebView. Everything is written in English, except the translations of the game and the identifiers, file names and commands that date from when the project was in Spanish. See [`AGENTS.md`](../AGENTS.md).

You need Node.js, plus the Android SDK to build the app.

```bash
npm install
npx playwright install chromium
npm run preparar   # build the offline assets for Android
npm run probar     # run every test
cd android && ./gradlew assembleDebug
```

When you add a level, give it a new `id` and never change an existing one: stars are saved by `id`.

To refresh the README screenshots:

```bash
npm run preparar && node herramientas/ficha.mjs readme
```

### Project layout

| Path | Contents |
|---|---|
| `web/index.html` | The complete game. Levels are in `NIV` |
| `android/` | Android app: a WebView with no internet permission |
| `herramientas/preparar.mjs` | Builds the offline version for Android |
| `herramientas/ficha.mjs` | Generates the store images and the README screenshots |
| `herramientas/play.mjs` | Sends the store listing to Google Play through its official API |
| `docs/PLAY_STORE.md` | Google Play listing texts and answers |
| `docs/PLAY_STORE.es.md`, `docs/PLAY_STORE.ca.md` | Google Play listing texts in Spanish and Catalan |
| `docs/PRIVACY.md`, `docs/PRIVACY.es.md`, `docs/PRIVACY.ca.md` | Privacy policy in English, Spanish and Catalan |
| `docs/ficha/`, `docs/readme/` | Store images and README screenshots |

### Tests

| File in `pruebas/` | What it checks |
|---|---|
| `niveles.mjs` | Every level can be solved with its hint, and none is won without drawing |
| `torcidos.mjs` | Levels can still be solved with wobbly, childlike lines |
| `ayudas.mjs` | The dino waits while the child traces the dots, the robot warns about drawings in the way, a restart can be undone, and texts are not confusing |
| `pantallas.mjs` | Title, worlds, levels, transitions, celebrations and the Back button |
| `nombre.mjs` | The name is asked for only once, is saved and can be changed |
| `languages.mjs` | Everything is translated into Spanish and Catalan, it fits, and the choice is saved |
| `privacidad.mjs` | The privacy policy can be read inside the game, in every language |
| `musica.mjs` | Music playback |
| `salud.mjs` | Health risks: flashes and stripes, motion, volume, eyesight and hands |
| `play.mjs` | The store listing upload, against a simulated API, and text length limits |

## Releasing

### Publish a version

```bash
git tag v1.6 && git push origin v1.6
```

GitHub tests the levels, builds the signed AAB and, if `PLAY_ACTIVO` is `si`, uploads it to internal testing.

### First-time setup

1. **Upload key:** run `./herramientas/crear-clave.sh` on your computer and keep the `.jks` file and its password safe.
2. **Google Play Console:** sign in with the same developer account as Throwing Bambu and create the app "Crayon Worlds" (game, free).
3. **First upload, by hand:** push the `v1.5` tag, download `aab-para-play` from Actions and upload it in Testing > Internal testing.
4. **Testers:** add their Google email addresses and send them the opt-in link.
5. **Automatic uploads:** connect to Google Play (next section) and create the variable `PLAY_ACTIVO` with the value `si`. If Play answers that the app is still a draft, set the variable `PLAY_ESTADO` to `draft`.

The application ID is `com.vansid.crayonworlds`, with the same prefix as Throwing Bambu (`com.vansid.panda`). It cannot be changed after the first upload.

### Connect to Google Play

Do this once, after creating the app in Play Console:

1. In [Google Cloud](https://console.cloud.google.com/), create a project and enable the **Google Play Android Developer API**.
2. In IAM & Admin > Service Accounts, create an account **with no Google Cloud role**. In its Keys tab, create a JSON key.
3. In Play Console > Users and permissions, invite that account's email address. Give it permissions **on Crayon Worlds only**: view app information, release to testing tracks and manage store presence.
4. In GitHub > Settings > Secrets and variables > Actions, paste the whole JSON into the secret `PLAY_SERVICE_ACCOUNT` and delete the downloaded file. Never paste it into a chat or commit it: this repository is public.

To update the store listing, edit `docs/PLAY_STORE.md` and its translations and, from `main`, run Actions > **Google Play listing**. With the box unticked it is a dry run: Google validates the changes and they are discarded. With the box ticked, they are sent. If changes are already under review, it fails rather than cancel that review.

The API does not cover everything: creating the app, the content rating and the target audience are filled in by hand in Play Console.

## Privacy policy

`npm run preparar` copies `docs/PRIVACY.md` and its translations into the app. If what the game saves ever changes, update the three files and their date.

## Music

`web/musica.ogg` is mono and quieter than the original, with 0.2 s added at the start and 0.3 s at the end. The loop lasts 3,023,981 samples at 44.1 kHz; if you change the music, change `loopStart` and `loopEnd` too.
