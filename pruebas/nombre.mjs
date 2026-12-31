// Checks that the name is asked for only the first time, is saved, is shown as text and can be changed or left empty.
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
  assert(await pag.isHidden('#hola'), 'The title screen appears before the question');
  await pag.click('#jugar');
  assert(await pag.isVisible('#hola'), 'The name is asked for the first time they play');
  await pag.fill('#nombre', '  <b>Leo</b>');
  await pag.press('#nombre', 'Enter');
  assert(await pag.isHidden('#hola'), 'It closes when accepted');
  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  await pag.click('#jugar');
  assert(await pag.isHidden('#hola'), 'It is not asked for again');
  await pag.reload();
  await pag.waitForFunction(() => window.juego);
  assert.equal(await pag.textContent('#quien'), '<b>Leo</b>', 'The name is shown as text, not as HTML');
  await pag.click('#quien');
  await pag.fill('#nombre', 'Ana');
  await pag.click('#listo');
  assert.equal(await pag.textContent('#quien'), 'Ana', 'It can be changed from the title screen');
  assert((await pag.evaluate(() => juego.probar(0))).gana);
  await pag.waitForSelector('#fin:not([hidden])');
  assert.equal(await pag.textContent('#ft'), 'You win, Ana!');

  const otra = await abre();
  await otra.click('#jugar');
  await otra.click('#listo');
  await otra.reload();
  await otra.waitForFunction(() => window.juego);
  await otra.click('#jugar');
  assert(await otra.isHidden('#hola'), 'Leaving it empty also counts as answered');

  // The keyboard must not cover it: on a phone it fits in 100 px (also if the window shrinks), and on a tablet, in the top third
  for (const [width, height, max] of [[640, 360, 100], [859, 395, 100], [859, 140, 100], [1280, 800, 266]]) {
    await otra.setViewportSize({width, height});
    if (await otra.isHidden('#hola')) await otra.evaluate(() => document.getElementById('quien').click());
    for (const id of ['#hola h2', '#nombre', '#listo']) {
      const c = await otra.locator(id).boundingBox();
      assert(c.y >= 0 && c.y + c.height <= max && c.x >= 0 && c.x + c.width <= width, `${id} visible with the keyboard at ${width}x${height}`);
    }
    assert((await otra.locator('#nombre').boundingBox()).width > 150, 'There is room to type');
  }
  console.log('Name OK');
} finally {
  await nav.close();
}
