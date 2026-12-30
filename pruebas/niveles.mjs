// Resuelve cada nivel con su propia pista, sin conexión, y comprueba que ninguno se gana sin dibujar.
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const pag = await (await nav.newContext({viewport: {width: 1280, height: 800}, offline: true})).newPage();
const fallos = [];
pag.on('pageerror', e => fallos.push('Error de JavaScript: ' + e.message));
await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
await pag.waitForFunction(() => window.juego);
const n = await pag.evaluate(() => juego.n);
for (let i = 0; i < n; i++) {
  const r = await pag.evaluate(i => juego.probar(i), i);
  const solo = await pag.evaluate(i => juego.nada(i), i);
  if (!r.gana) fallos.push(`Nivel ${i + 1}: la pista no lo resuelve`);
  // En el universo 2, más difícil, cada trazo de la solución tiene que hacer falta
  const sobra = await pag.evaluate(i => i < juego.universo2 ? '' : juego.sobra(i), i);
  if (sobra) fallos.push(`Nivel ${i + 1}: ${sobra} trazos`);
  if (!solo.startsWith('ok')) fallos.push(`Nivel ${i + 1}: se gana sin dibujar`);
}
await nav.close();
console.log(fallos.length ? fallos.join('\n') : `${n} niveles correctos`);
process.exit(fallos.length ? 1 : 0);
