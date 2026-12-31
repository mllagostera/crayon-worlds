# Google Play listing

Everything Play Console asks for, ready to copy and paste. `herramientas/play.mjs` reads the "Texts" section: keep its format.

## Create the app

| Field | Value |
|---|---|
| Name | `Crayon Worlds` |
| Default language | English (United States), en-US; English (United Kingdom), en-GB; Spanish (Spain), es-ES; and Catalan, ca, are added |
| App or game | Game |
| Free or paid | Free (it cannot become paid later) |
| Application ID | `com.vansid.crayonworlds` (set by the first AAB; it never changes) |

## Texts

The same in both listing languages, en-US and en-GB: no word is spelled differently. If you add one (color/colour, favorite/favourite), find another that works for both. `herramientas/play.mjs` sends both.

The translations are in [`PLAY_STORE.es.md`](PLAY_STORE.es.md) (es-ES) and [`PLAY_STORE.ca.md`](PLAY_STORE.ca.md) (ca). If you change a text here, change it there too.

Name (maximum 30):

```
Crayon Worlds
```

Short description (maximum 80):

```
Draw with crayons! Your lines become real and help a dino reach its rocket.
```

Full description (maximum 4000):

```
Draw a line. Watch it become real. Help a little dino roll to its rocket!

In Crayon Worlds, everything you draw turns into a real object. A line can be a bridge, a ramp or a slide. A circle is a rock that rolls. A stick can swing and give the dino a push. There is more than one way to solve each puzzle, so try your own idea!

TEN WORLDS, 100 LEVELS
• Dinos: hills, gaps and hot lava
• Robots: hang your drawings from bolts
• Space: low gravity and floating islands
• Ninjas: get a big kick through the air
• Jungle: hop with frogs, and do not wake the tiger!

Win the first 50 levels to open a second universe, with trickier puzzles:
• Ice: slippery hills and thin ice
• Candy: bounce on wobbly jelly
• Ocean: swim, ride the bubbles and keep away from the pufferfish
• Volcano: friendly stones carry you over the lava
• Magic: go in one door and come out of another

MADE FOR YOUNG CHILDREN
• Very short texts, for children who are starting to read
• A friendly robot gives hints and shows where to draw
• No timer and no lives: try as many times as you like
• The first 50 levels are open from the start
• Calm music, with a button to turn it off
• Win a gold star by using just a few lines
• In English, Spanish and Catalan

SAFE AND CALM
• Plays without an internet connection
• No ads and no purchases
• No accounts, no chat and no links to other websites
• The player's name is optional and we never receive it

Pick a crayon and start drawing!
```

## Images

They are generated with `npm run preparar && node herramientas/ficha.mjs` (needs Playwright's Chromium). The store screenshots are not kept in the repository because they are very large.

| Field | File |
|---|---|
| Icon, 512 x 512 | `docs/ficha/icono-512.png` |
| Feature graphic, 1024 x 500 | `docs/ficha/destacada-1024x500.png` |
| Phone screenshots, English | `docs/ficha/movil/`, in order |
| 7" tablet screenshots, English | `docs/ficha/tablet-7/`, in order |
| 10" tablet screenshots, English | `docs/ficha/tablet-10/`, in order |
| Screenshots in Spanish and Catalan | The same three folders inside `docs/ficha/es/` and `docs/ficha/ca/` |
| Video | Empty |

## Store settings

| Field | Value |
|---|---|
| Category | Puzzle |
| Tags | Whichever Play offers about puzzles, physics, drawing and single player |
| Email | `vansidgg@gmail.com` (the same as in the privacy policy) |
| Phone | Empty |
| Website | `https://github.com/mllagostera/crayon-worlds` |

## App content

| Declaration | Answer |
|---|---|
| Privacy policy | `https://github.com/mllagostera/crayon-worlds/blob/main/docs/PRIVACY.md` |
| App access | All functionality is available without special access |
| Ads | Contains no ads |
| Target audience | Ages 6-8 only. It is a children's game: the Families policy applies |
| Data safety | No data is collected or shared |
| Advertising ID | Not used |
| News, government, financial or health app | No |

The name and the stars stay on the device, and data processed only on the device does not have to be declared. Android backup goes to the user's own account.

### Content rating

Category: game. Email: `vansidgg@gmail.com`.

| Topic | Answer |
|---|---|
| Violence | Only mild cartoon violence: a ninja kicks the dino through the air, and touching the lava, the sea urchins, the puffer fish or the tiger sends it back to the start. Nobody gets hurt |
| Blood, fear, sex, bad language, drugs or gambling | No |
| User interaction or shared content | No |
| Location sharing | No |
| Digital purchases | No |

## Release

| Field | Value |
|---|---|
| Countries | All |
| Track | Internal testing first |
| File | `aab-para-play`, built by GitHub when a `v*` tag is published |
| Signing | Play App Signing |

Release notes (maximum 500):

```
<en-US>
First version! 100 puzzles in ten crayon worlds.
</en-US>
<en-GB>
First version! 100 puzzles in ten crayon worlds.
</en-GB>
<es-ES>
¡Primera versión! 100 puzles en diez mundos de cera.
</es-ES>
<ca>
Primera versió! 100 trencaclosques en deu mons de cera.
</ca>
```
