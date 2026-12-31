// Checks that the whole privacy policy can be read inside the game, offline and without links.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
try {
  const pag = await (await nav.newContext({viewport: {width: 859, height: 395}, offline: true})).newPage();
  await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
  await pag.waitForFunction(() => window.juego);
  for (const [lang, file] of [['en', 'PRIVACY.md'], ['es', 'PRIVACY.es.md'], ['ca', 'PRIVACY.ca.md']]) {
    const md = readFileSync(`docs/${file}`, 'utf8');
    await pag.click(`#languages [lang=${lang}]`);
    await pag.click('#priv');
    assert(await pag.isVisible('#politica'), 'It opens from the title screen');
    const texto = await pag.innerText('#politica');
    const palabras = t => t.replace(/https?:\/\//g, '').match(/[\p{L}\d]+/gu).join(' ');
    const cuerpo = md.slice(md.indexOf('\n'));
    assert.equal(palabras(texto), palabras(cuerpo), `The text is the same as in docs/${file}`);
    assert.doesNotMatch(texto, /\*\*|`|\]\(|##/, 'No Markdown marks are left');
    assert.equal(await pag.locator('#politica a').count(), 0, 'There are no links');
    await pag.click('#cierraP');
    assert(await pag.isHidden('#privacidad') && await pag.isVisible('#portada'), 'Closing it goes back to the title screen');
  }
  console.log('Privacy OK');
} finally {
  await nav.close();
}
