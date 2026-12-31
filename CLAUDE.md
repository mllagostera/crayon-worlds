# Crayon Worlds: contexto para Claude Code

Juego infantil para Android (6-8 años, niños que empiezan a leer), distribuido por Google Play. El repositorio es público: no escribas en él datos personales. Comunicación con el mantenedor: español de España.

## Reglas del producto

- Textos del juego en inglés, muy cortos (unas 4 palabras) y en mayúsculas (lo hace el CSS).
- 100 % offline: sin permiso de internet, sin anuncios, sin analítica, sin recursos externos en Android.
- Se resuelve dibujando. No se puede empujar al dino con el dedo: se probó y se descartó.
- El nombre del jugador se pide la primera vez que se juega (`#hola`), es opcional y solo se guarda en `localStorage` (`dino-nombre`). Se cambia desde la portada. Muéstralo siempre con `textContent`.
- Google exige que la política de privacidad se lea dentro del juego: botón «Privacy» de la portada. El texto se edita solo en `docs/PRIVACY.md`; es el único que no va en mayúsculas.
- Estética de cera infantil con trazos gruesos. Nada debe tapar la zona de juego.
- Personajes y gráficos propios: no copiar nombre, niveles ni arte de Crayon Physics Deluxe.

## Estado

- Universo 1: 50 niveles, 5 mundos (`MUNDOS`): Dinos, Robots, Space, Ninjas, Jungle; 10 por mundo.
- Universo 2, más difícil y cerrado hasta superar los 50: Ice (51-60), Candy (61-70), Ocean (71-80), Volcano (81-90) y Magic (91-100). Los 100 niveles previstos están hechos.
- La compilación de Gradle (APK y AAB firmado) está comprobada.
- Pendiente: crear la clave de subida y dar de alta la app en Play. Pasos en docs/DEVELOPMENT.md.

## Comandos

- `npm install && npx playwright install chromium`
- `npm run preparar`: genera los assets de Android desde `web/index.html`.
- `npm run probar`: obligatorio tras tocar niveles, física, el nombre, animaciones, colores o sonido (ejecuta antes `preparar`).
- `node pruebas/salud.mjs [epilepsia|mareo|oido|presion|vista]`: riesgos para la salud según WCAG 2.2, BT.1702 y EBU R 128. Si salta, corrige el juego; no subas el umbral. Si cambias un medidor, comprueba que sigue detectando los controles.
- `node herramientas/play.mjs [publicar]`: lleva la ficha a Google Play; sin `publicar`, solo ensaya. Se lanza desde el flujo «Ficha de Google Play». Lee los textos de `docs/PLAY_STORE.md`: no cambies el formato «Campo (máximo N):» y bloque.
- `node herramientas/ficha.mjs readme`: rehace las capturas del README (`docs/readme`). El README va entero en inglés y sin parte técnica: esa va en `docs/DEVELOPMENT.md`.
- `cd android && ./gradlew assembleDebug`

## Cómo funciona `web/index.html`

- Física: Planck 1.0.0. Mundo de 16 x 10 unidades con **y hacia abajo**. La cabecera tapa y < 0,65.
- Nivel en `NIV`: `id` (único y permanente; las estrellas se guardan por `id`), `m` mundo, `n` nombre, `di` instrucción, `pi` pista, `rueda:1` si el dino empieza en cuesta y lo reintenta solo, `tito` posición inicial del dino, `meta` base del cohete, `g` gravedad (10 por defecto, 4 en Space), `lava` [x1,x2,y] (en hielo se pinta como agua), `hielo:1` el dino resbala, `fino` [x1,x2,y] hielo que se rompe, `goma` gelatina que rebota ([x1,x2,y,fuerza] o, en pared, [x,y1,y2,fuerza,1]), `agua` [x1,x2,y,corriente] donde flota, `burbujas` [x1,x2,arriba,abajo,sentido] que lo suben, `barca` [x1,y1,x2,y2,ancho,salida(,bx,by)] piedra que espera al dino, lo lleva y vuelve (con botón, solo mientras un dibujo lo pisa), `portal` [x1,y1,x2,y2,vx,vy] puerta mágica: entra por la 1 y sale por la 2 siempre a la misma velocidad (máximo dos por nivel: estrella y luna), `bolt` tornillos fijos, `s` personajes, `suelo` polígonos, `sol` solución de referencia (también es la pista visual).
- Personajes en `s`: `['ninja'|'rana',x,y,vx,vy]` lanzan; `['elefante',x,y,largo,fuerza]` sopla; `['tigre',x,y]` y `['pez',x,y]` devuelven al inicio.
- `G(...)` crea suelo hasta abajo, `I(x1,x2,y)` una isla y `circ(x,y,r)` una roca. Largo máximo de un trazo: `MAXL` (7,7).
- Pantallas: `#portada` > `#mundos` > `#lista` (niveles de un mundo) > juego. `ver(id)` cambia de una a otra y `window.atras()` atiende el botón Atrás de Android. Dentro de un universo abierto, todos los niveles lo están; la clase `aqui` marca el siguiente.
- `viaja(i)` carga el nivel `i` con la transición del cohete (1 s como mucho, sin contar la carga); con movimiento reducido llama a `carga(i)` sin más. Úsala al entrar en un nivel, no al reintentarlo.
- Universos: `uniDe(m)`, `abierto()` y `cruzaUniverso(u)` (remolino de ceras; gira poco, sin saltos, y tapa la pantalla menos de 1 s para no marear). La puerta es `#puerta`, en los mundos. El APK de prueba (depurable) carga `index.html#prueba`, que la abre siempre.
- `celebra()` muestra `#fiesta` al ganar el último nivel que faltaba en un mundo (o en el universo), en cualquier orden. Sale una vez: cuando el mundo pasa a estar completo.
- Música: `web/musica.ogg` (CC0; el bucle va de `loopStart` a `loopEnd`). `preparar` la convierte en `musica.js`; abriendo `web/index.html` directamente no suena. Arranca con el primer toque, se silencia en la portada o en la partida (botones `.sonido`, `dino-musica`) y Android la para con `window.pausa(true)`.
- Pista: si hay dibujos en medio (`estorba`) y el dino no avanza (`atasco`), el robot dice «Erase first!» y marca Deshacer hasta que el camino queda libre. También si, con todas las líneas de puntos hechas, el dino cae dos veces o pasa 25 s sin llegar. Si borrar lo que estorba no basta, la siguiente vez pide borrar todo. Solo a quien ha pedido ayuda.
- Con los puntos a la vista, en los niveles `rueda` el dino espera en la salida hasta que haya un trazo por cada línea de puntos (`aguarda`, `faltan`): si rueda mientras se dibuja, corta el trazo. En los demás solo vuelve a la salida al borrar.
- `reinicia()` guarda la partida entera en `guardado`; Deshacer la recupera mientras no haya un trazo nuevo. Si un nivel nuevo añade estado propio (como `finos`, `gomas` o `barcas`), guárdalo ahí también.
- Hay niños que leen al pie de la letra: una palabra, un solo significado. «Dots» son los puntos de la pista; los tornillos son «bolts»; «rock» es la que se dibuja y «stone», la piedra que lleva al dino (`barca`). El texto del oro (`oro()`) nombra líneas y rocas.
- `encera()` aplica la textura de cera a fondos y sprites.
- `window.juego` es la API de pruebas: `probar(i, ruido, sol)`, `nada(i)`, `forma(puntos)`, `carga(i)`. `i` es la posición, no el `id`.

## Lecciones de física (no deshacer)

- El trazo se dibuja grueso (`GR`), pero es físicamente fino (`GF`). Con grosor real, la bola no sube las rampas.
- El dino rueda sobre una `Chain` continua del trazo; el resto del mundo choca con los segmentos. Sin eso tropieza en las juntas.
- `asienta()` pega las puntas de la línea al suelo; las líneas con dos apoyos pesan mucho más.
- `impulso()` conserva la energía al cambiar de pendiente, solo si ya iba rodando.
- Valles redondeados al pie de las colinas: un ángulo brusco frena a la bola.

## Al crear niveles

1. Comprueba `probar(i)`, que `nada(i)` empiece por `ok` y `node pruebas/torcidos.mjs <nivel>` (posición desde 1; 100 intentos con trazos torcidos, mínimo 90 %).
2. En el universo 2, `juego.sobra(i)` debe devolver `''`: cada trazo hace falta. Si hay varios pisos, no pongas un hueco encima de otro: la línea de abajo recoge al dino que cae.
3. Haz una captura a 859x395 (móvil) y a 1280x800 (tablet).
4. No subas claves, `.jks` ni cuentas de servicio al repositorio.
