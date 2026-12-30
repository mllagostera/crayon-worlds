// Comprueba que el nombre se pide solo la primera vez, se guarda, se muestra como texto y se puede cambiar o dejar vacío.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url = pathToFileURL(resolve('android/app/src/main/assets/index.html')).href;
const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const abre = async () => {
  const pag = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true, reducedMotion: 'reduce'})).newPage();
  pag.on('pageerror', e => { throw e; });
  await pag.goto(url);
  await pag.waitForFunction(() => window.juego);
  return pag;
};
try {
  const pag = await abre();
  assert(await pag.isHidden('#hola'), 'La portada se ve antes que la pregunta');
  await pag.click('#jugar');
  assert(await pag.isVisible('#hola'), 'La primera vez que se juega se pide el nombre');
  await pag.fill('#nombre', '  <b>Leo</b>');
  await pag.press('#nombre', 'Enter');
  assert(await pag.isHidden('#hola'), 'Al aceptar se cierra');
  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  await pag.click('#jugar');
  assert(await pag.isHidden('#hola'), 'No se vuelve a pedir');
  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  assert.equal(await pag.textContent('#quien'), '<b>Leo</b>', 'El nombre se muestra como texto, no como HTML');
  await pag.click('#quien');
  await pag.fill('#nombre', 'Ana');
  await pag.click('#listo');
  assert.equal(await pag.textContent('#quien'), 'Ana', 'Se cambia desde la portada');
  assert((await pag.evaluate(() => juego.probar(0))).gana);
  await pag.waitForSelector('#fin:not([hidden])');
  assert.equal(await pag.textContent('#ft'), 'You win, Ana!');

  const otra = await abre();
  await otra.click('#jugar');
  await otra.click('#listo');
  await otra.reload();
  await otra.waitForFunction(() => window.juego);
  await otra.click('#jugar');
  assert(await otra.isHidden('#hola'), 'Dejarlo vacío también cuenta como contestado');

  // El teclado no debe taparlo: en móvil cabe en 100 px (también si la ventana encoge), y en tablet, en el tercio superior
  for (const [width, height, max] of [[640, 360, 100], [859, 395, 100], [859, 140, 100], [1280, 800, 266]]) {
    await otra.setViewportSize({width, height});
    if (await otra.isHidden('#hola')) await otra.evaluate(() => document.getElementById('quien').click());
    for (const id of ['#hola h2', '#nombre', '#listo']) {
      const c = await otra.locator(id).boundingBox();
      assert(c.y >= 0 && c.y + c.height <= max && c.x >= 0 && c.x + c.width <= width, `${id} a la vista con el teclado en ${width}x${height}`);
    }
    assert((await otra.locator('#nombre').boundingBox()).width > 150, 'Queda sitio para escribir');
  }
  console.log('Nombre correcto');
} finally {
  await nav.close();
}
