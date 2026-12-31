# Crayon Worlds

**Draw a line. Watch it become real. Help a little dino roll to its rocket.**

![Title screen: a dino in a crayon-drawn rocket, flying over a rainbow](docs/readme/cover.jpg)

Crayon Worlds is a physics puzzle game for Android, made for children aged 6 to 8. Everything the player draws turns into a real object: a line can be a bridge or a ramp, a circle is a rock that rolls, and a stick hung from a bolt swings and gives the dino a push.

It has 100 levels in 10 worlds, plays fully offline, and has no ads or purchases.

## Why we are making it

We want a game that a young child can pick up alone and that a parent does not have to worry about.

- **Drawing is the whole game.** The dino cannot be pushed with a finger. To move it, the child has to have an idea, draw it and see what happens.
- **Children this age are only starting to read.** Instructions are about four words long, each word keeps a single meaning, and hints are drawn on the screen as well as written.
- **A children's game should not want anything from the child.** There are no ads, purchases, accounts, chat or analytics. The app does not even ask Android for internet permission.

## What it is for

The goal is playful problem solving: look at the puzzle, try something, see why it failed and try again.

- **Room for ideas.** Each level has a reference solution, but any drawing that gets the dino to the rocket wins.
- **Safe to fail.** There is no timer and there are no lives. If the dino falls, it goes back to the start.
- **Help when asked.** A friendly robot gives a hint, then shows where to draw with dotted lines.
- **A reason to come back.** Solving a level with just a few drawings earns a gold star.

It is a game, not a course: we make no claims about measured learning results.

## How it plays

| 1. Look | 2. Draw | 3. Lift off! |
|:---:|:---:|:---:|
| ![The dino waits on a hill, with a gap before the rocket](docs/readme/step-1.jpg) | ![A blue crayon line now covers the gap](docs/readme/step-2.jpg) | ![The dino is in the rocket, which is taking off](docs/readme/step-3.jpg) |
| There is a gap in the way. | A crayon line becomes a bridge. | The dino rolls to its rocket. |

## The worlds

![World map with five planets: Dinos, Robots, Space, Ninjas and Jungle](docs/readme/worlds.jpg)

### Universe 1: levels 1 to 50

All 50 levels are open from the start.

| | |
|:---:|:---:|
| ![Dinos level: a yellow slide over a lava pit](docs/readme/dinos.jpg)<br>**Dinos**: hills, gaps and hot lava | ![Robots level: a stick swinging from a bolt](docs/readme/robots.jpg)<br>**Robots**: hang drawings from bolts |
| ![Space level: lines joining floating islands](docs/readme/space.jpg)<br>**Space**: low gravity and floating islands | ![Ninjas level: a ninja next to the dino](docs/readme/ninjas.jpg)<br>**Ninjas**: get a big kick through the air |
| ![Jungle level: a frog and a line over a sleeping tiger](docs/readme/jungle.jpg)<br>**Jungle**: hop with frogs, do not wake the tiger | |

### Universe 2: levels 51 to 100

Trickier puzzles, unlocked by winning the first 50.

| | |
|:---:|:---:|
| ![Ice level: lines over thin ice and up a step](docs/readme/ice.jpg)<br>**Ice**: slippery hills and thin ice | ![Candy level: a line leading to a pink jelly](docs/readme/candy.jpg)<br>**Candy**: bounce on wobbly jelly |
| ![Ocean level: bubbles lifting the dino](docs/readme/ocean.jpg)<br>**Ocean**: swim and ride the bubbles | ![Volcano level: a smiling stone over lava](docs/readme/volcano.jpg)<br>**Volcano**: friendly stones cross the lava |
| ![Magic level: two purple doors with stars](docs/readme/magic.jpg)<br>**Magic**: go in one door, come out of another | |

## Privacy and safety

The game saves three things, all on the device: an optional player name, the stars, and whether the music is on. It sends nothing to any server. If Android backup is turned on, that data may be included in the user's own Google account backup.

The full [privacy policy](docs/PRIVACY.md) can also be read inside the game, from the "Privacy" button on the title screen. `npm run preparar` copies the text into the app. If what the game saves ever changes, update the policy and its date.

Automated checks also look for flashing and striped patterns, motion, loud sound, poor legibility and awkward touch controls, based on WCAG 2.2, ITU-R BT.1702 and EBU R 128. They reduce risk, but they are not medical advice.

## Development

The whole game is a single HTML file that uses [Planck.js](https://github.com/piqnt/planck.js) for physics. The Android app shows it in a WebView. Code, scripts and internal docs are written in Spanish; the game itself is in English.

You need Node.js, plus the Android SDK to build the app.

```bash
npm install
npx playwright install chromium
npm run preparar   # build the offline assets for Android
npm run probar     # run every test
cd android && ./gradlew assembleDebug
```

When you add a level, give it a new `id` and never change an existing one: stars are saved by `id`.

To refresh the screenshots on this page:

```bash
npm run preparar && node herramientas/ficha.mjs readme
```

### Project layout

| Path | Contents |
|---|---|
| `web/index.html` | The complete game. Levels are in `NIV` |
| `android/` | Android app: a WebView with no internet permission |
| `herramientas/preparar.mjs` | Builds the offline version for Android |
| `herramientas/ficha.mjs` | Generates the store images and the screenshots on this page |
| `herramientas/play.mjs` | Sends the store listing to Google Play through its official API |
| `docs/PLAY_STORE.md` | Google Play listing texts and answers |
| `docs/PRIVACY.md` | Privacy policy |
| `docs/ficha/`, `docs/readme/` | Store images and README screenshots |

### Tests

| File in `pruebas/` | What it checks |
|---|---|
| `niveles.mjs` | Every level can be solved with its hint, and none is won without drawing |
| `torcidos.mjs` | Levels can still be solved with wobbly, childlike lines |
| `ayudas.mjs` | The dino waits while the child traces the dots, the robot warns about drawings in the way, a restart can be undone, and texts are not confusing |
| `pantallas.mjs` | Title, worlds, levels, transitions, celebrations and the Back button |
| `nombre.mjs` | The name is asked for only once, is saved and can be changed |
| `privacidad.mjs` | The privacy policy can be read inside the game |
| `musica.mjs` | Music playback |
| `salud.mjs` | Health risks: flashes and stripes, motion, volume, eyesight and hands |
| `play.mjs` | The store listing upload, against a simulated API, and text length limits |

## Releasing

<details>
<summary>Maintainer notes: publishing a version and connecting to Google Play</summary>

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

To update the store listing, edit `docs/PLAY_STORE.md` and, from `main`, run Actions > **Ficha de Google Play**. With the box unticked it is a dry run: Google validates the changes and they are discarded. With the box ticked, they are sent. If changes are already under review, it fails rather than cancel that review.

The API does not cover everything: creating the app, the content rating and the target audience are filled in by hand in Play Console.

</details>

## Credits

- **Physics:** Planck.js (MIT).
- **Typeface:** Grandstander (SIL OFL 1.1).
- **Music:** "Cute Tune" by Aureolus_Omicron, from [4 Music Box Tracks](https://opengameart.org/content/4-music-box-tracks) (CC0). `web/musica.ogg` is mono and quieter, with 0.2 s added at the start and 0.3 s at the end. The loop lasts 3,023,981 samples at 44.1 kHz; if you change the music, change `loopStart` and `loopEnd` too.
- **Characters and artwork:** original to this game.
