// Walks through title > worlds > levels > game, and the Android Back button (window.atras).
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const fallos = [];
try {
  for (const viewport of [{width: 859, height: 395}, {width: 1280, height: 800}]) {
    const pag = await (await nav.newContext({viewport, offline: true, reducedMotion: 'reduce'})).newPage();
    pag.on('pageerror', e => fallos.push(e.message));
    await pag.addInitScript(() => localStorage.setItem('dino-nombre', ''));
    await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
    await pag.waitForFunction(() => window.juego);
    const donde = () => pag.evaluate(() => ['portada', 'mundos', 'lista', 'fiesta'].filter(i => !document.getElementById(i).hidden).join() || 'juego');
    const cabe = id => pag.evaluate(id => { const e = document.getElementById(id); return e.scrollHeight <= e.clientHeight + 1 && e.scrollWidth <= e.clientWidth + 1; }, id);

    assert.equal(await donde(), 'portada');
    assert(await cabe('portada'), 'The title screen fits without scrolling');
    await pag.click('#aMundos');
    assert.equal(await donde(), 'mundos');
    assert.equal(await pag.locator('#planetas button').count(), 5);
    assert(await cabe('mundos'), 'The worlds fit without scrolling');
    assert.equal(await pag.textContent('#puerta'), '0/50');
    assert.equal(await pag.evaluate(() => juego.n), 100, 'Levels in progress are not in the published game');
    await pag.click('#puerta');
    assert.equal(await pag.textContent('#mundos h2'), 'Worlds', 'Universe 2 is locked');
    await pag.locator('#planetas button').nth(2).click();
    assert.equal(await donde(), 'lista');
    assert.equal(await pag.locator('#lista [data-i]').count(), 10);
    assert(await cabe('lista'), 'The levels fit without scrolling');
    assert.equal(await pag.locator('#lista .aqui').getAttribute('data-i'), '20', 'It marks the next level');
    await pag.click('#lista [data-i="22"]');
    assert.equal(await donde(), 'juego');
    assert.equal(await pag.textContent('#titulo'), '23');

    // Draw, go to the menu and come back: the drawing is still there
    const {width: w, height: h} = viewport;
    await pag.evaluate(() => juego.carga(1));
    const antes = await pag.evaluate(() => juego.trazos());
    await pag.mouse.move(w * .45, h * .3); await pag.mouse.down(); await pag.mouse.move(w * .6, h * .3, {steps: 8}); await pag.mouse.up();
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1);
    await pag.click('#mapa');
    assert.equal(await pag.locator('#lista .aqui').getAttribute('data-i'), '1', 'It marks the unfinished level');
    await pag.click('#lista .aqui');
    assert.equal(await donde(), 'juego');
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1, 'The unfinished game is kept');

    // Back: game > levels > worlds > title > exit
    const ruta = [];
    for (let i = 0; i < 4; i++) ruta.push([await pag.evaluate(() => atras()), await donde()].join(' '));
    assert.deepEqual(ruta, ['1 lista', '1 mundos', '1 portada', '0 portada']);
    await pag.click('#jugar');
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1, 'Play continues the unfinished game');

    // A win counts in its world, and Play goes to the next pending level
    await pag.evaluate(() => juego.probar(0));
    await pag.waitForSelector('#fin:not([hidden])');
    await pag.evaluate(() => { atras(); atras(); });
    assert.equal(await pag.locator('#planetas .n').first().textContent(), '1/10');
    await pag.click('#aPortada');
    await pag.click('#jugar');
    assert.equal(await pag.textContent('#titulo'), '2');

    // After the last level it goes to the worlds
    await pag.evaluate(() => juego.probar(49));
    await pag.waitForSelector('#fin:not([hidden])');
    await pag.click('#sigue');
    assert.equal(await donde(), 'mundos');

    // End of a world: when the last missing level is won, even if it is not number 10
    const gana = l => pag.evaluate(l => l.every(i => juego.probar(i).gana), l);
    assert(await gana([1, 2, 3, 5, 6, 7, 8, 9, 4]));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'Dinos done!');
    assert(await cabe('fiesta'), 'The party fits without scrolling');
    assert((await pag.locator('.vuelo i canvas').boundingBox()).height > 30, 'The rocket is visible');
    const colores = await pag.locator('#fiesta .f button').first().evaluate(b => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
    assert.notEqual(...colores, 'The button text is readable');
    await pag.click('#fiesta .si');
    assert.equal(await pag.textContent('#titulo'), '11', 'Next goes to the next world');
    await gana([4]);
    await pag.waitForSelector('#fin:not([hidden])');
    assert.equal(await donde(), 'juego', 'It is not celebrated twice');

    // Leaving during lift-off does not lose the party
    await gana(Array.from({length: 10}, (_, i) => 10 + i));
    await pag.evaluate(() => atras());
    assert.equal(await pag.textContent('#fiT'), 'Robots done!');
    await pag.evaluate(() => atras());
    assert.equal(await donde(), 'mundos');

    // End of the game
    await gana(Array.from({length: 29}, (_, i) => 20 + i));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'You did it!');
    assert(await cabe('fiesta'), 'The final party fits without scrolling');
    await pag.click('#fiesta .si');
    assert.equal(await donde(), 'mundos');

    // Universe 2: it opens, you can go and come back, and Play goes to its first level
    assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
    assert(await cabe('mundos'), 'Universe 2 fits without scrolling');
    await pag.click('#puerta');
    assert.equal(await pag.locator('#planetas button').count(), 5);
    await pag.click('#puerta');
    await pag.click('#aPortada');
    await pag.click('#jugar');
    assert.equal(await pag.textContent('#titulo'), '51');
    await pag.evaluate(() => { atras(); atras(); });
    assert.equal(await pag.textContent('#mundos h2'), 'Universe 2', 'Back does not change universe');
    await gana(Array.from({length: await pag.evaluate(() => juego.n) - 50}, (_, i) => 50 + i));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'You did it!');
    assert(await cabe('fiesta'));
  }
  // The test APK opens with #prueba and finds universe 2 unlocked
  const atajo = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true, reducedMotion: 'reduce'})).newPage();
  atajo.on('pageerror', e => fallos.push(e.message));
  await atajo.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href + '#prueba');
  await atajo.waitForFunction(() => window.juego);
  await atajo.click('#aMundos');
  await atajo.click('#listo');
  await atajo.click('#puerta');
  assert.equal(await atajo.textContent('#mundos h2'), 'Universe 2');
  // Universe 3 is in progress: only the test APK shows it
  await atajo.click('#puerta');
  assert.equal(await atajo.textContent('#mundos h2'), 'Universe 3');
  await atajo.click('#puerta');
  assert.equal(await atajo.locator('#planetas button').count(), 5, 'After the last universe comes the first');

  // Rocket transition: it hides the loading, physics waits and a second tap does nothing
  const pag = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true, reducedMotion: 'no-preference'})).newPage();
  pag.on('pageerror', e => fallos.push(e.message));
  await pag.addInitScript(() => localStorage.setItem('dino-nombre', ''));
  await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
  await pag.waitForFunction(() => window.juego);
  await pag.evaluate(() => { const b = document.getElementById('jugar'); b.click(); b.click(); });
  assert(await pag.isVisible('#viaje'), 'The rocket appears');
  assert.equal(await pag.evaluate(() => atras()), 1, 'Back waits for it to finish');
  await pag.waitForSelector('#viaje', {state: 'hidden', timeout: 5000});
  assert(await pag.isHidden('#portada'));
  assert.equal(await pag.textContent('#titulo'), '1');

  // Going to the other universe
  await pag.evaluate(() => { for (let i = 0; i < 50; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])');
  await pag.click('#fiesta .si');
  assert(await pag.isVisible('#agujero'), 'The swirl appears');
  assert.equal(await pag.evaluate(() => atras()), 1);
  await pag.waitForSelector('#agujero', {state: 'hidden', timeout: 8000});
  assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
  assert.deepEqual(fallos, []);
  console.log('Screens OK');
} finally {
  await nav.close();
}
