// Comprueba que la política de privacidad se lee entera dentro del juego, sin conexión y sin enlaces.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const md = readFileSync('docs/PRIVACY.md', 'utf8');
const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
try {
  const pag = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true})).newPage();
  await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
  await pag.waitForFunction(() => window.juego);
  await pag.click('#listo');
  await pag.click('#mapa');
  await pag.click('#priv');
  assert(await pag.isVisible('#politica'), 'Se abre desde el menú');
  const texto = await pag.innerText('#politica');
  const palabras = t => t.replace(/https?:\/\//g, '').match(/[\p{L}\d]+/gu).join(' ');
  const cuerpo = md.slice(md.indexOf('\n'));
  assert.equal(palabras(texto), palabras(cuerpo), 'El texto es el mismo que en docs/PRIVACY.md');
  assert.doesNotMatch(texto, /\*\*|`|\]\(|##/, 'No quedan marcas de Markdown');
  assert.equal(await pag.locator('#politica a').count(), 0, 'No hay enlaces');
  await pag.click('#cierraP');
  assert(await pag.isHidden('#privacidad') && await pag.isVisible('#lista'), 'Al cerrar se vuelve al menú');
  console.log('Privacidad correcta');
} finally {
  await nav.close();
}
