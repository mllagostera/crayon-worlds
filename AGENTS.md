# Crayon Worlds: context for coding agents

## Rule number one: always write everything in English

Everything written in this repository must be in English: code, identifiers, comments, file names, test output, error messages, docs, in-game texts, commit messages, branch names, issues and pull requests.

- Many existing identifiers, file names, commands and CI names are still in Spanish. Do not add more.
- Do not rename existing identifiers, files, saved keys (`localStorage`), workflow names or variables in passing: other code, saved progress or GitHub settings depend on them. Rename them only as a task of its own, updating every use.
- There are two exceptions: the chat with the maintainer, which is in Spanish from Spain, and the translations of the game (the `NAMES` and `TEXTS` tables in `web/index.html`, `docs/PRIVACY.*.md` and `docs/PLAY_STORE.*.md`).

## About the project

Children's game for Android (ages 6 to 8, children who are starting to read), distributed through Google Play. The repository is public: do not write personal data in it.

## Product rules

- In-game texts in English, Spanish (Spain) and Catalan, very short (about 4 words) and in capitals (the CSS does it).
- 100% offline: no internet permission, no ads, no analytics, no external resources on Android.
- Puzzles are solved by drawing. The dino cannot be pushed with a finger: it was tried and rejected.
- The player's name is asked for the first time they play (`#hola`), is optional and is only saved in `localStorage` (`dino-nombre`). It is changed from the title screen. Always show it with `textContent`.
- Google requires the privacy policy to be readable inside the game: the "Privacy" button on the title screen. Edit the text only in `docs/PRIVACY.md` and its translations (`PRIVACY.es.md`, `PRIVACY.ca.md`), all three at once; it is the only one not in capitals.
- The language is chosen only on the title screen (`#languages`) and saved in `localStorage` (`dino-language`). Until then, the language of the device is used, or English.
- Childlike crayon look with thick strokes. Nothing may cover the play area.
- Original characters and artwork: do not copy the name, levels or art of Crayon Physics Deluxe.

## Status

- Universe 1: 50 levels, 5 worlds (`MUNDOS`): Dinos, Robots, Space, Ninjas, Jungle; 10 per world.
- Universe 2, harder and locked until the first 50 are won: Ice (51-60), Candy (61-70), Ocean (71-80), Volcano (81-90) and Magic (91-100). All 100 planned levels are done.
- The Gradle build (APK and signed AAB) has been verified.
- Pending: create the upload key and register the app in Play. Steps in docs/DEVELOPMENT.md.

## Commands

- `npm install && npx playwright install chromium`
- `npm run preparar`: generates the Android assets from `web/index.html`.
- `npm run probar`: mandatory after touching levels, physics, the name, animations, colours or sound (run `preparar` first).
- `node pruebas/salud.mjs [epilepsia|mareo|oido|presion|vista]`: health risks according to WCAG 2.2, BT.1702 and EBU R 128. If it fails, fix the game; do not raise the threshold. If you change a meter, check that it still detects the controls.
- `node herramientas/play.mjs [publicar]`: sends the listing to Google Play; without `publicar` it is only a dry run. It is launched from the "Google Play listing" workflow. It reads the texts from `docs/PLAY_STORE.md` (en-US and en-GB), `docs/PLAY_STORE.es.md` (es-ES) and `docs/PLAY_STORE.ca.md` (ca); change the three at once and do not change the "Field (maximum N):" plus code block format.
- `node herramientas/ficha.mjs readme`: regenerates the README screenshots (`docs/readme`). The README has no technical part: that goes in `docs/DEVELOPMENT.md`.
- `cd android && ./gradlew assembleDebug`

## How `web/index.html` works

- Physics: Planck 1.0.0. World of 16 x 10 units with **y pointing down**. The header covers y < 0.65.
- A level in `NIV`: `id` (unique and permanent; stars are saved by `id`), `m` world, `n` name, `di` instruction, `pi` hint, `rueda:1` if the dino starts on a slope and retries by itself, `tito` starting position of the dino, `meta` base of the rocket, `g` gravity (10 by default, 4 in Space), `lava` [x1,x2,y] (painted as water on ice), `hielo:1` the dino slides, `fino` [x1,x2,y] ice that breaks, `goma` jelly that bounces ([x1,x2,y,force] or, on a wall, [x,y1,y2,force,1]), `agua` [x1,x2,y,current] where it floats, `burbujas` [x1,x2,top,bottom,direction] that lift it, `barca` [x1,y1,x2,y2,width,exit(,bx,by)] stone that waits for the dino, carries it and comes back (with a button, only while a drawing presses it), `portal` [x1,y1,x2,y2,vx,vy] magic door: goes in at 1 and out at 2, always at the same speed (two per level at most: star and moon), `bolt` fixed bolts, `s` characters, `suelo` polygons, `sol` reference solution (also the visual hint).
- Characters in `s`: `['ninja'|'rana',x,y,vx,vy]` launch; `['elefante',x,y,length,force]` blows; `['tigre',x,y]` and `['pez',x,y]` send the dino back to the start.
- `G(...)` creates ground down to the bottom, `I(x1,x2,y)` an island and `circ(x,y,r)` a rock. Maximum length of a stroke: `MAXL` (7.7).
- Screens: `#portada` > `#mundos` > `#lista` (levels of a world) > game. `ver(id)` switches between them and `window.atras()` handles the Android Back button. Inside an open universe, all levels are open; the `aqui` class marks the next one.
- `viaja(i)` loads level `i` with the rocket transition (1 s at most, not counting the load); with reduced motion it just calls `carga(i)`. Use it when entering a level, not when retrying it.
- Universes: `uniDe(m)`, `abierto()` and `cruzaUniverso(u)` (crayon swirl; it turns little, without jumps, and covers the screen for less than 1 s to avoid dizziness). The door is `#puerta`, on the worlds screen. The test APK (debuggable) loads `index.html#prueba`, which always opens it.
- `celebra()` shows `#fiesta` when the last missing level of a world (or of the universe) is won, in any order. It appears once: when the world becomes complete.
- Music: `web/musica.ogg` (CC0; the loop runs from `loopStart` to `loopEnd`). `preparar` turns it into `musica.js`; opening `web/index.html` directly plays no music. It starts with the first touch, is muted on the title screen or during play (`.sonido` buttons, `dino-musica`), and Android stops it with `window.pausa(true)`.
- Hint: if drawings are in the way (`estorba`) and the dino is not advancing (`atasco`), the robot says "Erase first!" and highlights Undo until the path is clear. Also if, with every dotted line drawn, the dino falls twice or goes 25 s without arriving. If erasing what is in the way is not enough, next time it asks to erase everything. Only for players who have asked for help.
- With the dots in view, on `rueda` levels the dino waits at the start until there is a stroke for each dotted line (`aguarda`, `faltan`): if it rolls while the child draws, it cuts the stroke. On the others it only returns to the start when erasing.
- `reinicia()` saves the whole game in `guardado`; Undo restores it as long as there is no new stroke. If a new level adds state of its own (like `finos`, `gomas` or `barcas`), save it there too.
- Some children read literally: one word, one single meaning. "Dots" are the hint dots; the screws are "bolts"; "rock" is the one you draw and "stone" the one that carries the dino (`barca`). The gold text (`oro()`) names lines and rocks.
- Languages: write every text in English and show it with `tr(text, values)`, or `trName(name)` for worlds and levels. Add its row to `TEXTS` or `NAMES`: the English text is the key. Fixed HTML texts carry `data-t`; `aria-label` is translated by itself. The tests that compare texts run in English.
- `encera()` applies the wax texture to backgrounds and sprites.
- `window.juego` is the test API: `probar(i, ruido, sol)`, `nada(i)`, `forma(puntos)`, `carga(i)`. `i` is the position, not the `id`.

## Physics lessons (do not undo)

- The stroke is drawn thick (`GR`) but is physically thin (`GF`). With its real thickness, the ball cannot climb ramps.
- The dino rolls on a continuous `Chain` of the stroke; the rest of the world collides with the segments. Without that it trips on the joints.
- `asienta()` sticks the ends of a line to the ground; lines with two supports weigh much more.
- `impulso()` conserves energy when the slope changes, only if it was already rolling.
- Rounded valleys at the foot of hills: a sharp angle stops the ball.

## When creating levels

1. Check `probar(i)`, that `nada(i)` starts with `ok`, and `node pruebas/torcidos.mjs <level>` (position from 1; 100 attempts with wobbly strokes, 90% minimum).
2. In universe 2, `juego.sobra(i)` must return `''`: every stroke is needed. With several floors, do not put one gap above another: the line below catches the falling dino.
3. Translate its `n`, `di` and `pi` and run `node pruebas/languages.mjs`: it fails if a translation is missing or does not fit.
4. Take a screenshot at 859x395 (phone) and at 1280x800 (tablet).
5. Do not commit keys, `.jks` files or service accounts to the repository.
