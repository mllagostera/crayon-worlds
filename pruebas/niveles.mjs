// Solves every level with its own hint, offline, and checks that none is won without drawing.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const pag = await (await nav.newContext({viewport: {width: 1280, height: 800}, offline: true})).newPage();
const fallos = [];
pag.on('pageerror', e => fallos.push('JavaScript error: ' + e.message));
await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href + '#prueba');
await pag.waitForFunction(() => window.juego);
const n = await pag.evaluate(() => juego.n);
for (let i = 0; i < n; i++) {
  const r = await pag.evaluate(i => juego.probar(i), i);
  const solo = await pag.evaluate(i => juego.nada(i), i);
  if (!r.gana) fallos.push(`Level ${i + 1}: the hint does not solve it`);
  // In universe 2, which is harder, every stroke of the solution must be needed
  const sobra = await pag.evaluate(i => i < juego.universo2 ? '' : juego.sobra(i), i);
  if (sobra) fallos.push(`Level ${i + 1}: strokes: ${sobra}`);
  if (!solo.startsWith('ok')) fallos.push(`Level ${i + 1}: it is won without drawing`);
}
await nav.close();
console.log(fallos.length ? fallos.join('\n') : `${n} levels OK`);
process.exit(fallos.length ? 1 : 0);
