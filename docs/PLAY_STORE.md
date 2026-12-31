# Ficha de Google Play

Todo lo que pide Play Console, para copiar y pegar. Los textos de la ficha van en inglés, como el juego.

## Crear la aplicación

| Campo | Valor |
|---|---|
| Nombre | `Crayon Worlds` |
| Idioma predeterminado | Inglés (Estados Unidos), en-US; se añade inglés (Reino Unido), en-GB |
| Aplicación o juego | Juego |
| Gratis o de pago | Gratis (después no se puede pasar a de pago) |
| Identificador | `com.vansid.crayonworlds` (lo fija el primer AAB y ya no cambia) |

## Textos

Los mismos en los dos idiomas de la ficha, en-US y en-GB: no hay ninguna palabra que se escriba distinto. Si añades una (color/colour, favorite/favourite), busca otra que valga para ambos. `herramientas/play.mjs` envía los dos.

Nombre (máximo 30):

```
Crayon Worlds
```

Descripción breve (máximo 80):

```
Draw with crayons! Your lines become real and help a dino reach its rocket.
```

Descripción completa (máximo 4000):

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

SAFE AND CALM
• Plays without an internet connection
• No ads and no purchases
• No accounts, no chat and no links to other websites
• The player's name is optional and we never receive it

Pick a crayon and start drawing!
```

## Imágenes

Se generan con `npm run preparar && node herramientas/ficha.mjs` (necesita Chromium de Playwright). Las capturas no se guardan en el repositorio porque pesan mucho.

| Campo | Archivo |
|---|---|
| Icono, 512 x 512 | `docs/ficha/icono-512.png` |
| Gráfico de funciones, 1024 x 500 | `docs/ficha/destacada-1024x500.png` |
| Capturas de teléfono | `docs/ficha/movil/`, en orden |
| Capturas de tablet de 7" | `docs/ficha/tablet-7/`, en orden |
| Capturas de tablet de 10" | `docs/ficha/tablet-10/`, en orden |
| Vídeo | Vacío |

## Configuración de la tienda

| Campo | Valor |
|---|---|
| Categoría | Puzles |
| Etiquetas | Las que ofrezca Play sobre puzles, física, dibujo y un jugador |
| Correo | `vansidgg@gmail.com` (el mismo que en la política de privacidad) |
| Teléfono | Vacío |
| Sitio web | `https://github.com/mllagostera/crayon-worlds` |

## Contenido de la aplicación

| Declaración | Respuesta |
|---|---|
| Política de privacidad | `https://github.com/mllagostera/crayon-worlds/blob/main/docs/PRIVACY.md` |
| Acceso a la aplicación | Todas las funciones están disponibles sin acceso especial |
| Anuncios | No contiene anuncios |
| Público objetivo | Solo 6-8 años. Es un juego para niños: se aplica la política para familias |
| Seguridad de los datos | No se recopilan ni se comparten datos |
| ID de publicidad | No se usa |
| Aplicación de noticias, gubernamental, financiera o de salud | No |

El nombre y las estrellas se quedan en el dispositivo, y lo que solo se trata en el dispositivo no hay que declararlo. La copia de seguridad de Android va a la cuenta del propio usuario.

### Clasificación de contenido

Categoría: juego. Correo: `vansidgg@gmail.com`.

| Tema | Respuesta |
|---|---|
| Violencia | Solo leve y de dibujos animados: un ninja lanza al dino por el aire de una patada, y con la lava, los erizos, el pez globo o el tigre se vuelve al inicio. Nadie sufre daños |
| Sangre, miedo, sexo, lenguaje malsonante, drogas o juego de azar | No |
| Interacción entre usuarios o contenido compartido | No |
| Ubicación compartida | No |
| Compras digitales | No |

## Lanzamiento

| Campo | Valor |
|---|---|
| Países | Todos |
| Canal | Primero, prueba interna |
| Archivo | `aab-para-play`, que genera GitHub al publicar una etiqueta `v*` |
| Firma | Firma de aplicaciones de Play |

Notas de la versión (máximo 500):

```
<en-US>
First version! 100 puzzles in ten crayon worlds.
</en-US>
<en-GB>
First version! 100 puzzles in ten crayon worlds.
</en-GB>
```
