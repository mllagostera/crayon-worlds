# Crayon Worlds

Juego de puzles con física para niños: se dibuja con ceras y los trazos se vuelven objetos reales. 100 niveles en 10 mundos (los 50 últimos, en un segundo universo que se abre al superar los 50 primeros), sin conexión y sin anuncios.

## Estructura

| Carpeta | Contenido |
|---|---|
| `web/index.html` | El juego completo. Los niveles están en `NIV` |
| `herramientas/preparar.mjs` | Genera la versión offline para Android |
| `pruebas/nombre.mjs` | Comprueba que el nombre se pide una sola vez, se guarda y se puede cambiar |
| `pruebas/privacidad.mjs` | Comprueba que la política de privacidad se lee dentro del juego |
| `pruebas/pantallas.mjs` | Recorre portada, mundos, niveles, transición, celebraciones y el botón Atrás |
| `pruebas/niveles.mjs` | Resuelve cada nivel con su pista y comprueba que no se gane sin dibujar |
| `pruebas/ayudas.mjs` | Comprueba que el dino espera mientras se dibuja sobre los puntos, que el robot avisa si un dibujo estorba, que reiniciar se puede deshacer y que los textos no confunden |
| `pruebas/salud.mjs` | Mide riesgos para la salud: destellos y rayas (epilepsia), mareo, volumen, vista y manos. No sustituye a un médico |
| `docs/PLAY_STORE.md` | Textos y respuestas para la ficha de Google Play |
| `docs/ficha/` | Imágenes de la ficha, generadas con `herramientas/ficha.mjs` |
| `docs/PRIVACY.md` | Política de privacidad |
| `android/` | App Android (un WebView sin permiso de internet) |

## Desarrollo

```bash
npm install
npx playwright install chromium
npm run preparar && npm run probar
cd android && ./gradlew assembleDebug   # necesita el SDK de Android
```

Al añadir un nivel, dale un `id` nuevo y no cambies los existentes: las estrellas se guardan por `id`.

## Publicar una versión

```bash
git tag v1.6 && git push origin v1.6
```

GitHub prueba los niveles, compila el AAB firmado y, si `PLAY_ACTIVO` es `si`, lo sube a la prueba interna.

## Puesta en marcha (una sola vez)

1. **Clave de subida:** ejecuta `./herramientas/crear-clave.sh` en tu ordenador y guarda bien el archivo `.jks` y la contraseña.
2. **Google Play Console:** entra con la misma cuenta de desarrollador que Throwing Bambu y crea la app «Crayon Worlds» (juego, gratis).
3. **Primera subida, a mano:** publica la etiqueta `v1.5`, descarga `aab-para-play` desde Actions y súbelo en Pruebas > Prueba interna.
4. **Testers:** añade sus correos de Google y envíales el enlace de participación.
5. **Subidas automáticas:** crea una cuenta de servicio con permiso para publicar en canales de prueba, guarda su JSON en el secreto `PLAY_SERVICE_ACCOUNT` y crea la variable `PLAY_ACTIVO` con el valor `si`. Si Play responde que la app aún es un borrador, pon la variable `PLAY_ESTADO` en `draft`.

El identificador es `com.vansid.crayonworlds`, con el mismo prefijo que Throwing Bambu (`com.vansid.panda`). No se puede cambiar después de la primera subida.

## Privacidad

La primera vez, el juego pide un nombre (opcional). Se guarda en el dispositivo junto a las estrellas y la opción de música, y el juego no lo envía a ningún servidor. La copia de seguridad de Android, si está activada, puede incluirlo en la cuenta de Google del usuario.

Política completa, en inglés, para la ficha de Google Play: [`docs/PRIVACY.md`](docs/PRIVACY.md). El botón «Privacy» de la portada muestra ese mismo texto: `npm run preparar` lo copia. Si cambia lo que guarda el juego, actualízala junto con su fecha.

## Licencias de terceros

Planck.js (MIT) y la tipografía Grandstander (SIL OFL 1.1).

Música: «Cute Tune», de Aureolus_Omicron ([4 Music Box Tracks](https://opengameart.org/content/4-music-box-tracks), CC0). `web/musica.ogg` está en mono, con menos volumen y con 0,2 s de más al principio y 0,3 s al final. El bucle dura 3 023 981 muestras a 44,1 kHz; si cambias la música, cambia también `loopStart` y `loopEnd`.
