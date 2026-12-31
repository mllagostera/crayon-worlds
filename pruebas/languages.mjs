// Checks the language selector (only on the title screen), that nothing is left untranslated and that every text fits.
// Usage: node pruebas/languages.mjs [folder for screenshots]
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const url = pathToFileURL(resolve('android/app/src/main/assets/index.html')).href, folder = process.argv[2];
const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const errors = [], problems = [];
const open = async (locale, viewport = {width: 859, height: 395}, stars = {}) => {
  const page = await (await nav.newContext({viewport, locale, offline: true, reducedMotion: 'reduce'})).newPage();
  page.on('pageerror', e => errors.push(e.message));
  if (Object.keys(stars).length) await page.addInitScript(s => localStorage.setItem('dino-despegue-2', JSON.stringify(s)), stars);
  await page.goto(url);
  await page.waitForFunction(() => window.juego);
  return page;
};
// Saved progress in which only the last level of each world from the Jungle on is missing, to reach the parties quickly
const MISSING = [49, 59, 69, 79, 89, 99], ALMOST = Object.fromEntries(Array.from({length: 100}, (_, id) => [id, 2]).filter(([id]) => !MISSING.includes(id)));
const PLAY = {en: 'Play', es: 'Jugar', ca: 'Juga'};
try {
  // The first time, the language of the device; if the game does not have it, English
  for (const [locale, lang] of [['en-GB', 'en'], ['es-ES', 'es'], ['es-MX', 'es'], ['ca-ES', 'ca'], ['fr-FR', 'en']]) {
    const page = await open(locale);
    assert.equal(await page.textContent('#jugar'), PLAY[lang], `Device in ${locale}`);
    assert.equal(await page.getAttribute('html', 'lang'), lang);
    assert.equal(await page.locator('#languages [aria-pressed=true]').getAttribute('lang'), lang);
    await page.context().close();
  }
  // The choice wins over the device and is remembered
  const page = await open('es-ES');
  await page.click('#languages [lang=ca]');
  assert.equal(await page.textContent('#jugar'), 'Juga');
  await page.reload();
  await page.waitForFunction(() => window.juego);
  assert.equal(await page.textContent('#jugar'), 'Juga', 'It is remembered');
  // Changing it with a game half done keeps the drawing and translates the hint. A name is never treated as a pattern
  await page.click('#jugar');
  await page.fill('#nombre', '{}$&');
  await page.click('#listo');
  assert.equal(await page.textContent('#voz'), 'Fes una roca!');
  assert(await page.isHidden('#languages'), 'The selector is only on the title screen');
  await page.mouse.move(450, 120); await page.mouse.down(); await page.mouse.move(560, 120, {steps: 8}); await page.mouse.up();
  const strokes = await page.evaluate(() => juego.trazos());
  assert(strokes > 0);
  await page.evaluate(() => { atras(); atras(); atras(); });
  await page.click('#languages [lang=es]');
  await page.click('#jugar');
  assert.equal(await page.textContent('#voz'), '¡Haz una roca!');
  assert.equal(await page.evaluate(() => juego.trazos()), strokes, 'The drawing is still there');
  await page.evaluate(() => juego.probar(0));
  await page.waitForSelector('#fin:not([hidden])');
  assert.equal(await page.textContent('#ft'), '¡Has ganado, {}$&!');
  await page.evaluate(() => juego.probar(7, 0, [[[15.2, 2.2], [15.9, 2.2]], ...juego.nivel(7).sol]));
  await page.waitForSelector('#fin:not([hidden])');
  assert.equal(await page.textContent('#fp'), '¡Oro con 1 línea y 1 roca!');
  await page.context().close();

  // Every screen, in every language and size
  const review = async (lang, viewport) => {
    const page = await open('en-US', viewport, ALMOST), where = `${lang} ${viewport.width}x${viewport.height}`;
    // Nothing may stick out of its button, its screen or run into a neighbour
    const check = async (id, name = id) => {
      const bad = await page.evaluate(id => {
        const root = document.getElementById(id), out = [];
        if (id !== 'hola' && (root.scrollHeight > root.clientHeight + 1 || root.scrollWidth > root.clientWidth + 1)) out.push('it needs scrolling');
        const box = e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        for (const e of root.querySelectorAll('button,h1,h2,p')) if (e.getClientRects().length && e.textContent) {
          const c = box(e), b = e.tagName === 'BUTTON' ? e.getBoundingClientRect() : {left: 0, right: innerWidth, top: 0, bottom: innerHeight};
          if (c.left < b.left - 1 || c.right > b.right + 1 || c.top < b.top - 1 || c.bottom > b.bottom + 1) out.push(`"${e.textContent}" sticks out`);
        }
        const all = [...root.querySelectorAll('button,h1,h2')].filter(e => e.getClientRects().length).map(e => [e.textContent, e.tagName === 'BUTTON' ? e.getBoundingClientRect() : box(e)]);
        all.forEach(([a, p], i) => all.slice(i + 1).forEach(([b, q]) => { if (p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) out.push(`"${a}" overlaps "${b}"`); }));
        return out;
      }, id);
      problems.push(...bad.map(b => `${where}, ${name}: ${b}`));
      if (folder) await page.screenshot({path: `${folder}/${lang}-${viewport.width}-${name}.png`});
    };
    await page.click(`#languages [lang=${lang}]`);
    await check('portada');
    await page.click('#quien'); await check('hola');
    await page.fill('#nombre', 'Maximiliana'); await page.click('#listo');
    // The instruction and the hint fit in the header, on one row
    problems.push(...(await page.evaluate(() => {
      for (const id of ['portada', 'hola']) document.getElementById(id).hidden = true;
      const v = document.getElementById('voz'), row = () => { const b = v.getBoundingClientRect(); return [document.querySelector('header').offsetHeight, b.height]; }, out = [];
      v.textContent = 'Hi'; const one = row();
      const say = t => { v.textContent = t; const [h, b] = row(); if (h > one[0] || b > one[1] + 1) out.push(`"${t}" takes two rows`); };
      const robot = document.getElementById('robot');
      for (let i = 0; i < juego.n; i++) { const {di, pi} = juego.texts(i); say(di); say(pi); }
      juego.carga(0); robot.click(); robot.click(); say(v.textContent);
      return out;
    })).map(t => `${where}: ${t}`));
    // Worlds, levels and parties of both universes
    await page.evaluate(() => { juego.probar(juego.universo2 - 1); atras(); }); // leaving during lift-off goes straight to the party
    await check('fiesta', 'party-1');
    await page.evaluate(() => atras()); await check('mundos', 'worlds-2');
    await page.click('#puerta'); await check('mundos', 'worlds-1');
    for (const u of [0, 1]) {
      for (let m = 0; m < 5; m++) { await page.locator('#planetas button').nth(m).click(); await check('lista', `levels-${u * 5 + m + 1}`); await page.click('#cierra'); }
      await page.click('#puerta');
    }
    for (let m = 5; m < 9; m++) {
      await page.evaluate(i => { juego.probar(i); atras(); }, m * 10 + 9);
      await check('fiesta', `party-world-${m + 1}`);
      await page.evaluate(() => atras());
    }
    await page.evaluate(() => { document.getElementById('mundos').hidden = true; juego.probar(0); });
    await page.waitForSelector('#fin:not([hidden])'); await check('fin', 'win');
    assert.deepEqual(await page.evaluate(() => juego.untranslated()), [], `Texts without a translation: ${lang}`);
    await page.context().close();
  };
  for (const viewport of [{width: 640, height: 360}, {width: 859, height: 395}, {width: 1280, height: 800}]) await Promise.all(['en', 'es', 'ca'].map(lang => review(lang, viewport)));
  assert.deepEqual(errors, []);
  assert.deepEqual(problems, []);
  console.log('Languages OK');
} finally {
  await nav.close();
}
