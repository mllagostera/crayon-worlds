// Riesgos para la salud que se pueden medir: destellos y patrones (epilepsia fotosensible), mareo, volumen, vista y manos.
// No es un certificado médico: compara el juego con umbrales publicados. No ve el brillo de la pantalla, ni el volumen del móvil, ni al niño.
// Umbrales: WCAG 2.2 (2.3.1 destellos, 2.3.3 animación, 1.4.3 contraste, 2.5.5 botones), ITU-R BT.1702-3 (patrones) y EBU R 128 (volumen).
// Los marcados como «criterio propio» no salen de ninguna norma. Un área suelta: node pruebas/salud.mjs epilepsia | mareo | oido | presion | vista
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reloj} from './reloj.mjs';

const URL_JUEGO = pathToFileURL(resolve('android/app/src/main/assets/index.html')).href;
const MOVIL = {width: 640, height: 360}, TABLET = {width: 1280, height: 800}, FPS = 60;

// ---------- Se ejecuta en el navegador: medidores ----------
function medidores() {
  const lin = Float32Array.from({length: 256}, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
  const luz = (d, k) => .2126 * lin[d[k]] + .7152 * lin[d[k + 1]] + .0722 * lin[d[k + 2]];

  // Cuenta destellos en una rejilla de 160 x 90. Un destello son dos cambios de luz opuestos: se permiten 3, o sea, 6 cambios por segundo.
  // Un cambio cuenta si el 25 % de una zona de 10 grados se aclara (u oscurece) a la vez, en 50 ms. Se restan las casillas que cambian al revés:
  // un objeto que cruza la pantalla aclara por delante y oscurece por detrás, y BT.1702 no lo considera destello.
  // La zona es la de una tablet de 10" a 30 cm (39 x 35 casillas), más estricta que la de un móvil.
  class Destellos {
    constructor() {
      const n = this.n = 160 * 90;
      this.min = new Float32Array(n).fill(9); this.max = new Float32Array(n).fill(-9); this.dir = new Int8Array(n);
      this.ref = new Float32Array(n * 2); this.refRojo = new Uint8Array(n); this.antes = null;
      const zonas = 41 * 19; // una cada 3 casillas
      this.tipos = [0, 1].map(() => ({sube: new Float64Array(n).fill(-1e9), baja: new Float64Array(n).fill(-1e9), dir: new Int8Array(zonas), cambios: Array.from({length: zonas}, () => []), peor: 0}));
      this.mueve = 0;
    }
    mete(d, ms) { // d: píxeles RGBA de 160 x 90
      const L = new Float32Array(this.n), [luces, rojos] = this.tipos;
      for (let i = 0; i < this.n; i++) {
        const l = L[i] = luz(d, i * 4), r = lin[d[i * 4]], g = lin[d[i * 4 + 1]], b = lin[d[i * 4 + 2]];
        if (this.dir[i] >= 0) this.max[i] = Math.max(this.max[i], l);
        if (this.dir[i] <= 0) this.min[i] = Math.min(this.min[i], l);
        if (this.dir[i] >= 0 && this.max[i] - l >= .1 && l < .8) { luces.baja[i] = ms; this.dir[i] = -1; this.min[i] = l; }
        else if (this.dir[i] <= 0 && l - this.min[i] >= .1 && this.min[i] < .8) { luces.sube[i] = ms; this.dir[i] = 1; this.max[i] = l; }
        // Rojo saturado: distancia de color en CIE 1976 u'v'. El negro no tiene color: cuenta como blanco.
        const x = .4124 * r + .3576 * g + .1805 * b, y = l, z = .0193 * r + .1192 * g + .9505 * b, s = x + 15 * y + 3 * z;
        const u = s > .01 ? 4 * x / s : .1978, v = s > .01 ? 9 * y / s : .4683, rojo = s > .01 && r / (r + g + b) >= .8;
        if (!this.antes) { this.ref[i * 2] = u; this.ref[i * 2 + 1] = v; this.refRojo[i] = rojo; }
        else if (Math.hypot(u - this.ref[i * 2], v - this.ref[i * 2 + 1]) > .2) {
          if (rojo) rojos.sube[i] = ms; else if (this.refRojo[i]) rojos.baja[i] = ms;
          this.ref[i * 2] = u; this.ref[i * 2 + 1] = v; this.refRojo[i] = rojo;
        }
      }
      if (this.antes) { let m = 0; for (let i = 0; i < this.n; i++) if (Math.abs(L[i] - this.antes[i]) > .02) m++; this.mueve = Math.max(this.mueve, m / this.n); }
      this.antes = L;
      const acumula = q => { const s = new Uint32Array(161 * 91); for (let y = 0; y < 90; y++) for (let x = 0, f = 0; x < 160; x++) { f += ms - q[y * 160 + x] < 50; s[(y + 1) * 161 + x + 1] = s[y * 161 + x + 1] + f; } return s; };
      for (const q of this.tipos) {
        const S = [acumula(q.baja), acumula(q.sube)];
        for (let y = 0, z = 0; y <= 54; y += 3) for (let x = 0; x <= 120; x += 3, z++) {
          const c = q.cambios[z], suma = s => s[(y + 35) * 161 + x + 39] - s[y * 161 + x + 39] - s[(y + 35) * 161 + x] + s[y * 161 + x], neto = suma(S[1]) - suma(S[0]);
          while (c.length && ms - c[0] >= 1000) c.shift();
          if (c.length && ms - c.at(-1) < 50) continue;
          for (const dir of q.dir[z] === 1 ? [-1] : q.dir[z] ? [1] : [1, -1]) if (neto * dir >= 39 * 35 * .25) { q.dir[z] = dir; c.push(ms); q.peor = Math.max(q.peor, c.length); break; }
        }
      }
    }
    get nota() { return {general: this.tipos[0].peor, rojo: this.tipos[1].peor, mueve: this.mueve}; } // cambios opuestos en el peor segundo
  }

  // Parte de la imagen cubierta por rayas regulares: más de 5 pares claro-oscuro que se diferencien en un 10 % de luz
  const patron = (d, w, h) => {
    const L = new Float32Array(w * h), M = new Float32Array(w * h), marca = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) L[i] = luz(d, i * 4);
    const recorre = (x, y, dx, dy) => {
      const ks = [], cambios = []; let dir = 0, a = 9, b = -9;
      for (; x >= 0 && y >= 0 && x < w && y < h; x += dx, y += dy) {
        const k = y * w + x, l = M[k], j = ks.push(k) - 1;
        if (dir >= 0) b = Math.max(b, l);
        if (dir <= 0) a = Math.min(a, l);
        if (dir >= 0 && b - l >= .1 && l < .8) { cambios.push(j); dir = -1; a = l; }
        else if (dir <= 0 && l - a >= .1 && a < .8) { cambios.push(j); dir = 1; b = l; }
      }
      for (let i = 0; i + 11 < cambios.length; i++) { // 11 franjas seguidas y de anchura parecida
        const f = Array.from({length: 11}, (_, j) => cambios[i + j + 1] - cambios[i + j]), m = f.reduce((p, q) => p + q) / 11;
        if (m >= 2 && Math.sqrt(f.reduce((p, q) => p + (q - m) ** 2, 0) / 11) / m < .35) for (let j = cambios[i]; j <= cambios[i + 11]; j++) marca[ks[j]] = 1;
      }
    };
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      // Media a lo largo de la raya: borra el grano de la cera, que si no esconde las rayas
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0, n = 0;
        for (let t = -10; t <= 10; t++) { const X = x - dy * t, Y = y + dx * t; if (X >= 0 && Y >= 0 && X < w && Y < h) { s += L[Y * w + X]; n++; } }
        M[y * w + x] = s / n;
      }
      if (dy) for (let x = 0; x < w; x++) recorre(x, 0, dx, dy);
      if (dx) for (let y = dy; y < h; y++) recorre(dx > 0 ? 0 : w - 1, y, dx, dy);
    }
    return marca.reduce((a, b) => a + b, 0) / marca.length;
  };

  const lienzo = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}).getContext('2d', {willReadFrequently: true});
  const pixeles = (img, w, h) => { const c = lienzo(w, h); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, w, h); return c.getImageData(0, 0, w, h).data; };
  const foto = async b64 => createImageBitmap(await (await fetch('data:image/png;base64,' + b64)).blob());
  window.medidor = {Destellos, patron, luz, pixeles, foto};
}

// Apunta lo que suena de verdad
function escucha() {
  window.oido = {rampas: [], fuentes: 0, notas: 0, audio: null};
  const cambia = (o, m, f) => { const viejo = o[m]; o[m] = function (...a) { f(...a); return viejo.apply(this, a); }; };
  cambia(AudioParam.prototype, 'linearRampToValueAtTime', (v, t) => oido.rampas.push([v, t]));
  cambia(AudioContext.prototype, 'createBufferSource', () => oido.fuentes++);
  cambia(AudioContext.prototype, 'createOscillator', () => oido.notas++);
  cambia(HTMLMediaElement.prototype, 'play', () => oido.notas++);
  const viejo = AudioContext.prototype.decodeAudioData;
  AudioContext.prototype.decodeAudioData = function (b, ok, no) { return viejo.call(this, b, a => { oido.audio = a; ok(a); }, no); };
}

const nav = await chromium.launch({...(process.env.CHROME ? {executablePath: process.env.CHROME} : {}), ignoreDefaultArgs: ['--mute-audio']});
const errores = [];
const abre = async ({viewport = MOVIL, quieto = false, tactil = false, antes = [reloj]} = {}) => {
  const pag = await (await nav.newContext({viewport, offline: true, hasTouch: tactil, reducedMotion: quieto ? 'reduce' : 'no-preference'})).newPage();
  pag.on('pageerror', e => errores.push('Error de JavaScript: ' + e.message));
  for (const f of [medidores, ...antes]) await pag.addInitScript(f);
  await pag.goto(URL_JUEGO);
  await pag.waitForFunction(() => window.juego);
  await pag.waitForTimeout(500); // el cohete de la transición se dibuja a los 0,4 s
  return pag;
};
const pc = x => (x * 100).toFixed(1) + ' %';
const fallos = [], informe = [];

// ---------- 0. Los medidores detectan lo dañino y no se asustan con lo inofensivo ----------
async function controles() {
  const pag = await abre();
  const r = await pag.evaluate(() => {
    const graba = pinta => { // 2 s; pinta(casilla x, y, segundos) devuelve un color
      const m = new medidor.Destellos(), d = new Uint8ClampedArray(160 * 90 * 4);
      for (let f = 0; f < 120; f++) { for (let i = 0; i < 160 * 90; i++) d.set(pinta(i % 160, i / 160 | 0, f / 60), i * 4); m.mete(d, f * 1000 / 60); }
      return m.nota;
    };
    const parpadea = (hz, a, b, parte = 1) => graba((x, y, s) => x < 160 * parte && Math.floor(s * hz * 2 + 1e-6) % 2 ? b : a);
    const gris = l => [l, l, l, 255];
    const rayas = (ancho, a, b, giro, cuadros) => {
      const d = new Uint8ClampedArray(640 * 360 * 4);
      for (let y = 0; y < 360; y++) for (let x = 0; x < 640; x++) d.set(((giro ? x + y : x) / ancho ^ (cuadros ? y / ancho : 0)) & 1 ? a : b, (y * 640 + x) * 4);
      return medidor.patron(d, 640, 360);
    };
    const nivelConRayas = () => { // sobre un nivel de verdad: el grano de la cera no debe esconderlas
      document.getElementById('portada').hidden = true; juego.carga(0); tic(33);
      const d = medidor.pixeles(document.getElementById('lienzo'), 640, 360);
      for (let i = 0; i < 640 * 360; i++) if (i % 640 / 12 & 1) d.set([0, 0, 0], i * 4);
      return medidor.patron(d, 640, 360);
    };
    const N = [0, 0, 0, 255], B = [255, 255, 255, 255], R = [255, 0, 0, 255], G = [60, 60, 60, 255], G2 = [75, 75, 75, 255], V = [0, 128, 0, 255];
    return {cinco: parpadea(5, N, B), quince: parpadea(15, N, B), rojo: parpadea(5, R, V), dos: parpadea(2, N, B), pequeño: parpadea(10, N, B, .02), tenue: parpadea(10, G, G2),
      zona: parpadea(5, N, B, .1), // solo una franja del 10 % de la pantalla, pero el 41 % de una zona de 10 grados
      suave: graba((x, y, s) => gris(120 + (60 + x / 3) * Math.sin(s * 5 * 2 * Math.PI))), // sin saltos, y más fuerte en un lado
      cruza: graba((x, y, s) => { const u = s * 370 - x; return u < 0 || u > 100 ? N : (u / 12 | 0) % 2 ? B : G; }), // un objeto a rayas que pasa una vez, a la velocidad del cohete
      rayas: rayas(12, N, B), oblicuas: rayas(12, N, B, true), tablero: rayas(24, N, B, false, true), cera: nivelConRayas(), anchas: rayas(80, N, B), suaves: rayas(12, G, G2)};
  });
  for (const k of ['cinco', 'quince', 'zona', 'suave']) assert(r[k].general > 6, `El medidor detecta destellos: ${k} (${r[k].general})`);
  assert(r.rojo.rojo > 6, 'El medidor detecta destellos rojos');
  for (const k of ['dos', 'pequeño', 'tenue', 'cruza']) assert(r[k].general <= 6, `Falsa alarma de destellos: ${k} (${r[k].general})`);
  for (const k of ['rayas', 'oblicuas', 'cera']) assert(r[k] > .8, `El medidor detecta ${k} (${r[k]})`);
  assert(r.tablero > .25, 'El medidor detecta un tablero');
  for (const k of ['anchas', 'suaves']) assert(r[k] < .05, `Falsa alarma de rayas: ${k}`);
  await pag.close();
}

// ---------- 1. Epilepsia: todos los niveles, en reposo y ganando ----------
const peor = {general: 0, rojo: 0, mueve: 0, patron: 0};
const suma = (que, r) => {
  for (const [k, n] of [['general', 'destellos'], ['rojo', 'destellos rojos']]) if (r[k] > 6) fallos.push(`${que}: ${n}, ${r[k]} cambios en 1 s (máximo 6)`);
  if (r.patron > .25) fallos.push(`${que}: rayas en el ${pc(r.patron)} de la pantalla (máximo 25 %)`); // 25 %: el límite de las que se mueven, el más estricto
  for (const k in peor) peor[k] = Math.max(peor[k], r[k] ?? 0);
};
let cola;
async function niveles() {
  const pag = await abre();
  cola ??= rango(0, await pag.evaluate(() => juego.n));
  for (let i; (i = cola.shift()) !== undefined;) {
    const r = await pag.evaluate(i => {
      for (const id of ['portada', 'fin']) document.getElementById(id).hidden = true;
      const cv = document.getElementById('lienzo'), m = new medidor.Destellos(), graba = s => { for (let k = 0; k < s * 30; k++) { const t = tic(1000 / 30); m.mete(medidor.pixeles(cv, 160, 90), t); } };
      juego.carga(i); tic(1000 / 30);
      const patron = medidor.patron(medidor.pixeles(cv, 640, 360), 640, 360);
      graba(5); // sin tocar nada: el dino rueda, cae y vuelve; los animales se mueven
      const {mueve} = m;
      juego.probar(i); graba(3); // cuenta atrás y despegue
      document.getElementById('fiesta').hidden = true;
      return {...m.nota, mueve, patron};
    }, i);
    suma(`Nivel ${i + 1}`, r);
    if (r.mueve > .25) fallos.push(`Nivel ${i + 1}: se mueve el ${pc(r.mueve)} de la pantalla sin tocar nada (criterio propio: 25 %)`);
  }
  await pag.close();
}

// ---------- 1b. Epilepsia: transición, premios y un niño que lo toca todo muy deprisa ----------
async function graba(que, prepara, segundos, acaba, cada) {
  const pag = await abre(), ojo = await abre();
  await ojo.evaluate(() => { window.m = new medidor.Destellos(); });
  await prepara(pag);
  let ultima;
  for (let f = 0; f < segundos * FPS; f++) {
    if (cada) await cada(pag, f);
    await pag.evaluate(ms => avanza(ms), 1000 / FPS);
    const b64 = (await pag.screenshot({type: 'jpeg', quality: 90})).toString('base64');
    await ultima; // la foto anterior se analiza mientras se hace la siguiente
    ultima = ojo.evaluate(async ([b, t, con]) => {
      const img = await medidor.foto(b);
      m.mete(medidor.pixeles(img, 160, 90), t);
      if (con) window.rayado = Math.max(window.rayado || 0, medidor.patron(medidor.pixeles(img, 640, 360), 640, 360));
    }, [b64, f * 1000 / FPS, f % 10 === 0]);
  }
  await ultima;
  assert(await pag.isVisible(acaba), `${que}: se ha grabado hasta el final`);
  const r = await ojo.evaluate(() => ({...m.nota, patron: window.rayado}));
  suma(que, {...r, mueve: 0});
  await Promise.all([pag.close(), ojo.close()]);
}
const gana = l => pag => pag.evaluate(l => { document.getElementById('portada').hidden = true; for (const i of l) juego.probar(i); }, l);
const rango = (a, n) => Array.from({length: n}, (_, i) => a + i);
const azar = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// El remolino usa temporizadores: también tienen que ir con el reloj de mentira
async function cruza(pag) {
  await pag.evaluate(() => {
    const lista = []; window.setTimeout = (f, ms) => lista.push([performance.now() + ms, f]);
    window.citas = {mira() { for (const c of lista.splice(0)) c[0] <= performance.now() ? c[1]() : lista.push(c); }};
    document.getElementById('puerta').click();
  });
  assert(await pag.isVisible('#agujero'), 'Sale el remolino');
}
const escenas = () => {
  const r = azar(7);
  return [
    ['Transición', pag => pag.evaluate(() => document.getElementById('jugar').click()), 1.5, '#mapa'],
    ['Victoria', gana([0]), 3.5, '#fin'],
    ['Fiesta de un mundo', gana(rango(0, 10)), 6.5, '#fiesta'],
    ['Fiesta final', pag => pag.evaluate(() => juego.n).then(n => gana(rango(0, n))(pag)), 6.5, '#fiesta'],
    ['Paso al otro universo', async pag => {
      await gana(rango(0, await pag.evaluate(() => juego.universo2)))(pag);
      await pag.evaluate(() => { document.getElementById('fiesta').hidden = true; document.getElementById('aMundos').click(); });
      await cruza(pag);
    }, 2.5, '#mundos', pag => pag.evaluate(() => citas.mira())],
    ['Diez toques por segundo', pag => pag.evaluate(() => { document.getElementById('portada').hidden = true; juego.carga(0); }), 6, 'body', async (pag, f) => { // sin salir de la partida ni entrar en la política
      if (f % 6 === 0) await pag.evaluate(k => { const b = [...document.querySelectorAll('header button,#ceras button,#fin button,#lista button,#planetas button')].filter(b => b.offsetParent); b[Math.floor(k * b.length)]?.click(); }, r());
    }],
  ];
};

async function epilepsia() {
  const lista = escenas(), obrero = async () => { for (let e; (e = lista.shift());) await graba(...e); };
  await Promise.all([niveles(), niveles(), obrero(), obrero()]);
  informe.push(`Epilepsia: en el peor segundo, ${peor.general} cambios de luz y ${peor.rojo} de rojo (máximo 6). Rayas en el ${pc(peor.patron)} de la pantalla (máximo 25 %)`,
    `Quieto, se mueve como mucho el ${pc(peor.mueve)} de la pantalla`);
}

// ---------- 2. Mareo ----------
async function mareo() {
  const pag = await abre({quieto: true, antes: [() => localStorage.setItem('dino-nombre', '')]});
  const animadas = () => pag.evaluate(() => document.getAnimations().length);
  await pag.click('#jugar');
  assert(await pag.isHidden('#viaje'), 'Con movimiento reducido no hay cohete entre niveles');
  assert.equal(await animadas(), 0);
  await pag.evaluate(() => { for (let i = 0; i < 10; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])');
  assert.equal(await animadas(), 0, 'Con movimiento reducido no hay confeti ni vuelo');
  await pag.evaluate(() => { for (let i = 0; i < juego.universo2; i++) juego.probar(i); document.getElementById('fiesta').hidden = true; document.getElementById('aMundos').click(); document.getElementById('puerta').click(); });
  assert(await pag.isHidden('#agujero'), 'Con movimiento reducido no hay remolino');
  assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
  await pag.close();
  // Sin movimiento reducido, lo que ocupa toda la pantalla dura como mucho 1 s (criterio propio)
  const otra = await abre();
  await otra.evaluate(() => document.getElementById('jugar').click());
  let ms = 0;
  while (ms < 3000 && await otra.isVisible('#viaje')) { await otra.evaluate(() => avanza(20)); ms += 20; }
  assert(ms <= 1000, `La transición dura ${ms} ms`);
  // El remolino crece desde el centro: cuenta el tiempo en que tapa la pantalla entera, y no puede dar saltos de giro
  await otra.evaluate(() => { for (let i = 0; i < juego.universo2; i++) juego.probar(i); document.getElementById('fiesta').hidden = true; atras(); atras(); document.getElementById('aMundos').click(); });
  await cruza(otra);
  let tapa = 0, salto = 0, antes = null, fuera = 0;
  for (; fuera < 5000 && await otra.isVisible('#agujero'); fuera += 20) {
    const [escala, giro, opaco] = await otra.evaluate(async () => {
      citas.mira(); await avanza(20); const c = document.querySelector('#agujero canvas'), e = getComputedStyle(c), m = new DOMMatrix(e.transform);
      return [Math.hypot(m.a, m.b) * c.offsetWidth / 2 / Math.hypot(innerWidth / 2, innerHeight / 2), Math.atan2(m.b, m.a) * 180 / Math.PI, +e.opacity];
    });
    if (escala >= 1 && opaco > .5) tapa += 20;
    if (antes !== null && escala > .05 && opaco > .05) salto = Math.max(salto, Math.abs((giro - antes + 540) % 360 - 180));
    antes = giro;
  }
  assert(fuera < 5000, 'El remolino se quita');
  assert(tapa > 0 && tapa <= 1000, `El remolino tapa la pantalla ${tapa} ms`);
  assert(salto <= 12, `El remolino da un salto de ${salto.toFixed(0)} grados en 20 ms (criterio propio: 12)`);
  informe.push(`Mareo: la transición dura ${ms} ms, el remolino tapa la pantalla ${tapa} ms, y los dos desaparecen con movimiento reducido`);
  await otra.close();
}

// ---------- 3. Oído ----------
async function oido() {
  const pag = await abre({antes: [() => localStorage.setItem('dino-nombre', ''), escucha]});
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'Nada suena antes de tocar');
  await pag.click('#musica'); await pag.click('#musica');
  await pag.waitForFunction(() => oido.audio, null, {timeout: 15000});
  const r = await pag.evaluate(async () => {
    const [vol, dura] = oido.rampas.at(-1), a = oido.audio, c = new OfflineAudioContext(1, Math.ceil(a.duration * 48000), 48000), s = c.createBufferSource();
    s.buffer = a;
    // Filtro K de ITU-R BS.1770: el oído no nota igual los graves que los agudos
    const k1 = c.createIIRFilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585]);
    const k2 = c.createIIRFilter([1, -2, 1], [1, -1.99004745483398, .99007225036621]);
    s.connect(k1).connect(k2).connect(c.destination); s.start();
    const x = (await c.startRendering()).getChannelData(0), n = 19200, bloques = [];
    for (let i = 0; i + n <= x.length; i += n / 4) { let e = 0; for (let j = i; j < i + n; j++) e += x[j] * x[j]; bloques.push(e / n); }
    const lufs = e => -.691 + 10 * Math.log10(e), media = l => l.reduce((p, q) => p + q, 0) / l.length;
    let v = bloques.filter(e => lufs(e) > -70); v = v.filter(e => lufs(e) > lufs(media(v)) - 10);
    let pico = 0; for (const y of a.getChannelData(0)) pico = Math.max(pico, Math.abs(y));
    const db = 20 * Math.log10(vol);
    return {vol, dura, lufs: lufs(media(v)) + db, maximo: lufs(Math.max(...bloques)) + db, pico: 20 * Math.log10(pico) + db};
  });
  assert(r.lufs <= -23, `Volumen medio ${r.lufs.toFixed(1)} LUFS (máximo -23, el de la televisión)`);
  assert(r.maximo - r.lufs <= 9, `Subidas de volumen: ${(r.maximo - r.lufs).toFixed(1)} dB sobre la media (criterio propio: 9)`);
  assert(r.pico <= -6, `Pico de ${r.pico.toFixed(1)} dBFS (criterio propio: -6)`);
  assert(r.dura >= 1, 'La música entra poco a poco (criterio propio: 1 s)');
  // Una partida entera, con caídas, tigre y victoria, no añade ningún sonido
  await pag.evaluate(() => { juego.nada(41); juego.probar(0); });
  await pag.waitForSelector('#fin:not([hidden])');
  assert.deepEqual(await pag.evaluate(() => [oido.fuentes, oido.notas]), [1, 0], 'Solo suena la música: sin efectos repentinos');
  informe.push(`Oído: ${r.lufs.toFixed(1)} LUFS de media, ${r.maximo.toFixed(1)} como mucho, y entra en ${r.dura.toFixed(0)} s. Sin efectos de sonido`);
  await pag.close();
}

// ---------- 4 y 5. Vista y manos: contraste, letra y botones en todas las pantallas ----------
async function vistaYManos(viewport) {
  const pag = await abre({viewport, quieto: true, antes: [() => localStorage.setItem('dino-nombre', 'Leo')]});
  const donde = `${viewport.width}x${viewport.height}`;
  const revisa = async (pantalla, id) => {
    const cosas = await pag.evaluate(id => {
      const textos = [], botones = [], arriba = document.getElementById(id);
      const suelto = id === 'lienzo' ? [...document.querySelectorAll('header,#ceras')] : [arriba];
      for (const raiz of suelto) {
        const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          if (!n.data.trim() || !n.parentElement.offsetParent && getComputedStyle(n.parentElement).position !== 'fixed') continue;
          const g = document.createRange(), e = getComputedStyle(n.parentElement); g.selectNodeContents(n);
          for (const c of g.getClientRects()) if (c.width > 1 && c.top >= 0 && c.bottom <= innerHeight) textos.push({t: n.data.trim().slice(0, 20), x: c.x, y: c.y, w: c.width, h: c.height, px: parseFloat(e.fontSize), peso: +e.fontWeight, color: e.color.match(/[\d.]+/g).slice(0, 3).map(Number)});
        }
        for (const b of raiz.querySelectorAll('button')) if (b.getClientRects().length) { const c = b.getBoundingClientRect(); botones.push({t: b.getAttribute('aria-label') || b.textContent, w: Math.min(c.right, innerWidth) - Math.max(c.x, 0), h: c.height}); }
      }
      return {textos, botones};
    }, id);
    assert(cosas.textos.length && cosas.botones.length, `${pantalla}: hay algo que medir`);
    // El fondo se mide en una foto sin letras: así valen también los fondos dibujados
    const tapa = await pag.addStyleTag({content: '*{color:transparent!important;-webkit-text-stroke-color:transparent!important}'});
    const b64 = (await pag.screenshot({type: 'png'})).toString('base64');
    await tapa.evaluate(e => e.remove());
    const contrastes = await pag.evaluate(async ([b, textos]) => {
      const img = await medidor.foto(b), d = medidor.pixeles(img, img.width, img.height);
      return textos.map(({x, y, w, h, color}) => {
        const l = medidor.luz(color, 0), v = [];
        for (let j = Math.ceil(y); j < y + h - 1; j++) for (let i = Math.max(0, Math.ceil(x)); i < Math.min(img.width, x + w - 1); i++) { const f = medidor.luz(d, (j * img.width + i) * 4); v.push((Math.max(l, f) + .05) / (Math.min(l, f) + .05)); }
        return v.sort((a, b) => a - b)[Math.floor(v.length * .1)]; // el 10 % peor: el grano de la cera
      });
    }, [b64, cosas.textos]);
    cosas.textos.forEach((c, i) => {
      const min = c.px >= 24 || c.px >= 18.66 && c.peso >= 700 ? 3 : 4.5;
      if (contrastes[i] < min) fallos.push(`${pantalla} (${donde}): «${c.t}» tiene contraste ${contrastes[i].toFixed(1)} (mínimo ${min})`);
      if (c.px < 18) fallos.push(`${pantalla} (${donde}): «${c.t}» mide ${c.px} px (criterio propio: 18)`);
      vista.contraste = Math.min(vista.contraste, contrastes[i]); vista.letra = Math.min(vista.letra, c.px);
    });
    for (const c of cosas.botones) {
      if (Math.min(c.w, c.h) < 44) fallos.push(`${pantalla} (${donde}): el botón «${c.t}» mide ${c.w.toFixed(0)}x${c.h.toFixed(0)} (mínimo 44x44)`);
      vista.boton = Math.min(vista.boton, c.w, c.h);
    }
  };
  await revisa('Portada', 'portada');
  await pag.click('#quien'); await revisa('Nombre', 'hola'); await pag.click('#listo');
  await pag.click('#priv'); await revisa('Privacidad', 'privacidad'); await pag.click('#cierraP');
  await pag.click('#aMundos'); await revisa('Mundos', 'mundos');
  for (let m = 0; m < 5; m++) {
    await pag.locator('#planetas button').nth(m).click(); await revisa(`Lista ${m + 1}`, 'lista');
    await pag.locator('#lista [data-i]').first().click(); await revisa(`Mundo ${m + 1}`, 'lienzo');
    await pag.evaluate(() => { atras(); atras(); });
  }
  await pag.evaluate(() => { document.getElementById('mundos').hidden = true; juego.probar(0); });
  await pag.waitForSelector('#fin:not([hidden])'); await revisa('Victoria', 'fin');
  await pag.evaluate(() => { for (let i = 1; i < 10; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])'); await revisa('Fiesta', 'fiesta');
  await pag.close();
}
const vista = {contraste: 99, letra: 99, boton: 999};

// ---------- 5b. Sin prisa ni castigo: se puede parar, repetir, equivocarse y apoyar la mano ----------
async function sinPresion() {
  const pag = await abre({tactil: true}), dedos = await pag.context().newCDPSession(pag);
  const toca = (type, ...p) => dedos.send('Input.dispatchTouchEvent', {type, touchPoints: p.map(([x, y], id) => ({x, y, id}))});
  const pasa = s => pag.evaluate(s => { for (let k = 0; k < s * 20; k++) tic(50); }, s);
  const {width: w, height: h} = MOVIL, trazos = () => pag.evaluate(() => juego.trazos());
  await pag.evaluate(() => { document.getElementById('portada').hidden = true; juego.carga(0); });

  // Mantener pulsado hace una roca en menos de 1 s: no hay que aguantar
  await toca('touchStart', [w * .5, h * .4]); await pasa(.9); await toca('touchEnd');
  assert.equal(await trazos(), 1, 'Una pulsación de 0,9 s ya hace una roca');
  // Apoyar la palma mientras se dibuja no rompe el trazo ni crea otros
  await pag.evaluate(() => juego.carga(0));
  await toca('touchStart', [w * .4, h * .35]);
  for (let k = 1; k <= 8; k++) await toca('touchMove', [w * (.4 + k * .02), h * .35], [w * .8, h * .9], [w * .85, h * .85]);
  await toca('touchEnd');
  assert.equal(await trazos(), 1, 'Con la palma apoyada sale un solo trazo');
  // Cinco minutos sin tocar: ni se pierde ni se borra lo dibujado
  await pasa(300);
  assert.equal(await trazos(), 1, 'El dibujo sigue ahí tras 5 minutos');
  assert(await pag.evaluate(() => ['fin', 'fiesta', 'portada', 'mundos', 'lista'].every(i => document.getElementById(i).hidden)), 'Esperar no cambia de pantalla');
  // Repetir el mismo nivel no quita estrellas
  const estrellas = () => pag.evaluate(() => localStorage.getItem('dino-despegue-2'));
  await pag.evaluate(() => juego.probar(0));
  const antes = await estrellas();
  assert.equal(JSON.parse(antes)[0], 2, 'Estrella de oro');
  const peores = await pag.evaluate(() => { // un trazo de más: se gana, pero sin oro
    const roca = Array.from({length: 25}, (_, i) => [1.7 + .62 * Math.cos(i / 12 * Math.PI), 1.75 + .62 * Math.sin(i / 12 * Math.PI)]);
    return Array.from({length: 20}, () => juego.probar(0, 0, [[[14.6, 3], [15.4, 3]], roca]).gana && juego.trazos());
  });
  assert(peores.every(n => n > 1), 'Las repeticiones se ganan con trazos de más');
  assert.equal(await estrellas(), antes, 'Repetir 20 veces, aunque salga peor, conserva la estrella de oro');
  // Un minuto de toques y garabatos al azar
  const r = azar(11);
  for (let k = 0; k < 150; k++) {
    await toca('touchStart', [r() * w, r() * h]);
    if (r() < .5) for (let j = 0; j < 4; j++) await toca('touchMove', [r() * w, r() * h]);
    await toca('touchEnd'); await pasa(.4);
  }
  assert(JSON.parse(await estrellas())[0] === JSON.parse(antes)[0], 'Tocar al azar no borra lo ganado');
  informe.push('Sin presión: esperar 5 min, repetir 20 veces, apoyar la palma o tocar al azar no quita nada');
  await pag.close();
}

try {
  await controles();
  const areas = {
    epilepsia, mareo, oido, presion: sinPresion,
    vista: async () => { await vistaYManos(MOVIL); await vistaYManos(TABLET); informe.push(`Vista y manos: contraste mínimo ${vista.contraste.toFixed(1)}, letra de ${vista.letra.toFixed(0)} px o más y botones de ${vista.boton.toFixed(0)} px o más`); },
  };
  const solo = process.argv[2];
  assert(!solo || areas[solo], `Áreas: ${Object.keys(areas).join(', ')}`);
  if (solo) await areas[solo]();
  else await Promise.all([epilepsia(), sinPresion(), (async () => { await mareo(); await oido(); await areas.vista(); })()]);
} finally {
  await nav.close();
}
fallos.push(...errores);
console.log(informe.join('\n'));
console.log(fallos.length ? fallos.join('\n') : 'Salud correcta');
process.exitCode = fallos.length ? 1 : 0;
