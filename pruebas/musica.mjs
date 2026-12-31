// Music starts with the first touch, can be muted, is remembered and stops when leaving the app.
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
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'It does not play before a touch');
  await pag.click('#aMundos');
  await pag.click('#listo'); // no name. Do not save it with addInitScript: Chromium sometimes loses what is written afterwards
  await espera(pag, 'running');
  await pag.waitForFunction(() => juego.musica().dura > 0, null, {timeout: 10000});
  const dura = await pag.evaluate(() => juego.musica().dura);
  assert(dura > .15 + 3023981 / 44100, `The audio covers the whole loop (lasts ${dura} s)`);

  await pag.evaluate(() => pausa(true));
  await espera(pag, 'suspended');
  await pag.click('#planetas button');
  assert.equal(await pag.evaluate(() => juego.musica().estado), 'suspended', 'Outside the app it does not play again');
  await pag.evaluate(() => { pausa(false); atras(); atras(); });
  await espera(pag, 'running');

  await pag.click('#musica');
  await espera(pag, 'suspended');
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false');
  await pag.evaluate(() => { pausa(true); pausa(false); });
  await pag.click('#aMundos');
  assert.equal(await pag.evaluate(() => juego.musica().estado), 'suspended', 'Once muted it stays muted');

  // There is another button in the game, and both say the same
  await pag.locator('#planetas button').first().click(); await pag.locator('#lista [data-i]').first().click();
  assert.equal(await pag.getAttribute('#sonido', 'aria-pressed'), 'false');
  await pag.click('#sonido');
  await espera(pag, 'running');
  await pag.click('#sonido');
  await espera(pag, 'suspended');
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false', 'The title screen knows it too');

  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  assert.equal(await pag.getAttribute('#musica', 'aria-pressed'), 'false', 'It is remembered');
  await pag.click('#aMundos');
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'When muted, it is not even loaded');
  await pag.evaluate(() => atras());
  await pag.click('#musica');
  await espera(pag, 'running');
  assert.deepEqual(fallos, []);
  console.log('Music OK');
} finally {
  await nav.close();
}
