// Recorre portada > mundos > niveles > juego, y el botón Atrás de Android (window.atras).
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
    assert(await cabe('portada'), 'La portada cabe sin desplazarse');
    await pag.click('#aMundos');
    assert.equal(await donde(), 'mundos');
    assert.equal(await pag.locator('#planetas button').count(), 5);
    assert(await cabe('mundos'), 'Los mundos caben sin desplazarse');
    assert.equal(await pag.textContent('#puerta'), '0/50');
    await pag.click('#puerta');
    assert.equal(await pag.textContent('#mundos h2'), 'Worlds', 'El universo 2 está cerrado');
    await pag.locator('#planetas button').nth(2).click();
    assert.equal(await donde(), 'lista');
    assert.equal(await pag.locator('#lista [data-i]').count(), 10);
    assert(await cabe('lista'), 'Los niveles caben sin desplazarse');
    assert.equal(await pag.locator('#lista .aqui').getAttribute('data-i'), '20', 'Marca el siguiente nivel');
    await pag.click('#lista [data-i="22"]');
    assert.equal(await donde(), 'juego');
    assert.equal(await pag.textContent('#titulo'), '23');

    // Dibuja, sale al menú y vuelve: el dibujo sigue ahí
    const {width: w, height: h} = viewport;
    await pag.evaluate(() => juego.carga(1));
    const antes = await pag.evaluate(() => juego.trazos());
    await pag.mouse.move(w * .45, h * .3); await pag.mouse.down(); await pag.mouse.move(w * .6, h * .3, {steps: 8}); await pag.mouse.up();
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1);
    await pag.click('#mapa');
    assert.equal(await pag.locator('#lista .aqui').getAttribute('data-i'), '1', 'Marca el nivel a medias');
    await pag.click('#lista .aqui');
    assert.equal(await donde(), 'juego');
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1, 'La partida a medias se conserva');

    // Atrás: juego > niveles > mundos > portada > salir
    const ruta = [];
    for (let i = 0; i < 4; i++) ruta.push([await pag.evaluate(() => atras()), await donde()].join(' '));
    assert.deepEqual(ruta, ['1 lista', '1 mundos', '1 portada', '0 portada']);
    await pag.click('#jugar');
    assert.equal(await pag.evaluate(() => juego.trazos()), antes + 1, 'Play sigue la partida a medias');

    // Al ganar cuenta en su mundo, y Play lleva al siguiente pendiente
    await pag.evaluate(() => juego.probar(0));
    await pag.waitForSelector('#fin:not([hidden])');
    await pag.evaluate(() => { atras(); atras(); });
    assert.equal(await pag.locator('#planetas .n').first().textContent(), '1/10');
    await pag.click('#aPortada');
    await pag.click('#jugar');
    assert.equal(await pag.textContent('#titulo'), '2');

    // Tras el último nivel se va a los mundos
    await pag.evaluate(() => juego.probar(49));
    await pag.waitForSelector('#fin:not([hidden])');
    await pag.click('#sigue');
    assert.equal(await donde(), 'mundos');

    // Fin de un mundo: al ganar el último que faltaba, aunque no sea el 10
    const gana = l => pag.evaluate(l => l.every(i => juego.probar(i).gana), l);
    assert(await gana([1, 2, 3, 5, 6, 7, 8, 9, 4]));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'Dinos done!');
    assert(await cabe('fiesta'), 'La fiesta cabe sin desplazarse');
    assert((await pag.locator('.vuelo i canvas').boundingBox()).height > 30, 'Se ve el cohete');
    const colores = await pag.locator('#fiesta .f button').first().evaluate(b => [getComputedStyle(b).color, getComputedStyle(b).backgroundColor]);
    assert.notEqual(...colores, 'El texto del botón se lee');
    await pag.click('#fiesta .si');
    assert.equal(await pag.textContent('#titulo'), '11', 'Next lleva al mundo siguiente');
    await gana([4]);
    await pag.waitForSelector('#fin:not([hidden])');
    assert.equal(await donde(), 'juego', 'No se celebra dos veces');

    // Si se sale durante el despegue, la fiesta no se pierde
    await gana(Array.from({length: 10}, (_, i) => 10 + i));
    await pag.evaluate(() => atras());
    assert.equal(await pag.textContent('#fiT'), 'Robots done!');
    await pag.evaluate(() => atras());
    assert.equal(await donde(), 'mundos');

    // Fin del juego
    await gana(Array.from({length: 29}, (_, i) => 20 + i));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'You did it!');
    assert(await cabe('fiesta'), 'La fiesta final cabe sin desplazarse');
    await pag.click('#fiesta .si');
    assert.equal(await donde(), 'mundos');

    // Universo 2: se abre, se puede ir y volver, y Play lleva a su primer nivel
    assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
    assert(await cabe('mundos'), 'El universo 2 cabe sin desplazarse');
    await pag.click('#puerta');
    assert.equal(await pag.locator('#planetas button').count(), 5);
    await pag.click('#puerta');
    await pag.click('#aPortada');
    await pag.click('#jugar');
    assert.equal(await pag.textContent('#titulo'), '51');
    await pag.evaluate(() => { atras(); atras(); });
    assert.equal(await pag.textContent('#mundos h2'), 'Universe 2', 'Atrás no cambia de universo');
    await gana(Array.from({length: await pag.evaluate(() => juego.n) - 50}, (_, i) => 50 + i));
    await pag.waitForSelector('#fiesta:not([hidden])');
    assert.equal(await pag.textContent('#fiT'), 'You did it!');
    assert(await cabe('fiesta'));
  }
  // El APK de prueba entra con #prueba y encuentra abierto el universo 2
  const atajo = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true, reducedMotion: 'reduce'})).newPage();
  atajo.on('pageerror', e => fallos.push(e.message));
  await atajo.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href + '#prueba');
  await atajo.waitForFunction(() => window.juego);
  await atajo.click('#aMundos');
  await atajo.click('#listo');
  await atajo.click('#puerta');
  assert.equal(await atajo.textContent('#mundos h2'), 'Universe 2');

  // Transición del cohete: tapa la carga, la física espera y un segundo toque no hace nada
  const pag = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true, reducedMotion: 'no-preference'})).newPage();
  pag.on('pageerror', e => fallos.push(e.message));
  await pag.addInitScript(() => localStorage.setItem('dino-nombre', ''));
  await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
  await pag.waitForFunction(() => window.juego);
  await pag.evaluate(() => { const b = document.getElementById('jugar'); b.click(); b.click(); });
  assert(await pag.isVisible('#viaje'), 'Sale el cohete');
  assert.equal(await pag.evaluate(() => atras()), 1, 'Atrás espera a que termine');
  await pag.waitForSelector('#viaje', {state: 'hidden', timeout: 5000});
  assert(await pag.isHidden('#portada'));
  assert.equal(await pag.textContent('#titulo'), '1');

  // Paso al otro universo
  await pag.evaluate(() => { for (let i = 0; i < 50; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])');
  await pag.click('#fiesta .si');
  assert(await pag.isVisible('#agujero'), 'Sale el remolino');
  assert.equal(await pag.evaluate(() => atras()), 1);
  await pag.waitForSelector('#agujero', {state: 'hidden', timeout: 8000});
  assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
  assert.deepEqual(fallos, []);
  console.log('Pantallas correctas');
} finally {
  await nav.close();
}
