// La música empieza con el primer toque, se silencia, se recuerda y para al salir de la app.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const nav = await chromium.launch({...(process.env.CHROME ? {executablePath: process.env.CHROME} : {}), ignoreDefaultArgs: ['--mute-audio']});
const fallos = [];
try {
  const ctx = await nav.newContext({viewport: {width: 640, height: 360}, offline: true, reducedMotion: 'reduce'});
  const abre = async () => {
    const pag = await ctx.newPage();
    pag.on('pageerror', e => fallos.push(e.message));
    await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
    await pag.waitForFunction(() => window.juego);
    return pag;
  };
  const espera = (pag, estado) => pag.waitForFunction(e => juego.musica()?.estado === e, estado, {timeout: 5000});
  const pag = await abre();
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'No suena antes de tocar');
  await pag.click('#aMundos');
  await pag.click('#listo'); // sin nombre. No lo guardes con addInitScript: Chromium pierde a veces lo escrito después
  await espera(pag, 'running');
  await pag.waitForFunction(() => juego.musica().dura > 0, null, {timeout: 10000});
  const dura = await pag.evaluate(() => juego.musica().dura);
  assert(dura > .15 + 3023981 / 44100, `El audio cubre el bucle entero (dura ${dura} s)`);

  await pag.evaluate(() => pausa(true));
  await espera(pag, 'suspended');
  await pag.click('#planetas button');
  assert.equal(await pag.evaluate(() => juego.musica().estado), 'suspended', 'Fuera de la app no vuelve a sonar');
  await pag.evaluate(() => { pausa(false); atras(); atras(); });
  await espera(pag, 'running');

  await pag.click('#musica');
  await espera(pag, 'suspended');
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false');
  await pag.evaluate(() => { pausa(true); pausa(false); });
  await pag.click('#aMundos');
  assert.equal(await pag.evaluate(() => juego.musica().estado), 'suspended', 'Silenciada sigue en silencio');

  // En la partida hay otro botón, y los dos dicen lo mismo
  await pag.locator('#planetas button').first().click(); await pag.locator('#lista [data-i]').first().click();
  assert.equal(await pag.getAttribute('#sonido', 'aria-pressed'), 'false');
  await pag.click('#sonido');
  await espera(pag, 'running');
  await pag.click('#sonido');
  await espera(pag, 'suspended');
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false', 'La portada también lo sabe');

  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false', 'Se recuerda');
  await pag.click('#aMundos');
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'Silenciada, ni se carga');
  await pag.evaluate(() => atras());
  await pag.click('#musica');
  await espera(pag, 'running');
  assert.deepEqual(fallos, []);
  console.log('Música correcta');
} finally {
  await nav.close();
}
