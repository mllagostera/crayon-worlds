// Resuelve cada nivel con trazos torcidos, como los de un niño: hay que ganar el 90 % de las veces.
// El azar lleva semilla, así que el resultado se repite. Un nivel: node pruebas/torcidos.mjs 29
import {chromium} from 'playwright';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const RUIDO = .3, POCOS = 20, MUCHOS = 100, MINIMO = .9;
const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const errores = [], res = [];
try {
  const abre = async () => {
    const pag = await (await nav.newContext({viewport: {width: 1280, height: 800}, offline: true})).newPage();
    pag.on('pageerror', e => errores.push('Error de JavaScript: ' + e.message));
    await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
    await pag.waitForFunction(() => window.juego);
    return pag;
  };
  // Gana cuántas de n; cada nivel empieza siempre con la misma semilla
  const mide = (pag, i, n) => pag.evaluate(([i, n, ruido]) => {
    const azar = Math.random;
    let s = i + 1;
    Math.random = () => { // mulberry32
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    try {
      let g = 0;
      for (let k = 0; k < n; k++) if (juego.probar(i, ruido).gana) g++;
      return g;
    } finally { Math.random = azar; }
  }, [i, n, RUIDO]);

  const pags = await Promise.all(Array.from({length: 4}, abre));
  const solo = process.argv.slice(2).map(n => n - 1);
  const cola = solo.length ? solo : Array.from({length: await pags[0].evaluate(() => juego.n)}, (_, i) => i);
  await Promise.all(pags.map(async pag => {
    for (let i; (i = cola.shift()) !== undefined;) {
      let n = POCOS, g = await mide(pag, i, n);
      if (g < POCOS - 1 || solo.length) g = await mide(pag, i, n = MUCHOS);
      res.push({i, g, n});
    }
  }));
} finally {
  await nav.close();
}
res.sort((a, b) => a.i - b.i);
for (const {i, g, n} of res) if (n === MUCHOS) console.log(`Nivel ${i + 1}: ${g} de ${n} con trazos torcidos`);
const fallos = [...errores, ...res.filter(r => r.g < r.n * MINIMO).map(r => `Nivel ${r.i + 1}: no llega al ${MINIMO * 100} %`)];
console.log(fallos.length ? fallos.join('\n') : `${res.length} niveles resistentes a trazos torcidos`);
process.exitCode = fallos.length ? 1 : 0;
