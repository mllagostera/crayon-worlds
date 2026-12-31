// Health risks that can be measured: flashes and patterns (photosensitive epilepsy), dizziness, volume, eyesight and hands.
// It is not a medical certificate: it compares the game with published thresholds. It cannot see the screen brightness, the phone's volume or the child.
// Thresholds: WCAG 2.2 (2.3.1 flashes, 2.3.3 animation, 1.4.3 contrast, 2.5.5 buttons), ITU-R BT.1702-3 (patterns) and EBU R 128 (volume).
// Those marked "our own criterion" do not come from any standard. A single area: node pruebas/salud.mjs epilepsia | mareo | oido | presion | vista
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reloj} from './reloj.mjs';

const URL_JUEGO = pathToFileURL(resolve('android/app/src/main/assets/index.html')).href + '#prueba'; // with the levels in progress too
const MOVIL = {width: 640, height: 360}, TABLET = {width: 1280, height: 800}, FPS = 60;

// ---------- Runs in the browser: meters ----------
function medidores() {
  const lin = Float32Array.from({length: 256}, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
  const luz = (d, k) => .2126 * lin[d[k]] + .7152 * lin[d[k + 1]] + .0722 * lin[d[k + 2]];

  // Counts flashes on a 160 x 90 grid. A flash is two opposite changes of light: 3 are allowed, that is, 6 changes per second.
  // A change counts if 25% of a 10-degree area gets lighter (or darker) at once, within 50 ms. Cells that change the other way are subtracted:
  // an object crossing the screen lightens in front and darkens behind, and BT.1702 does not consider that a flash.
  // The area is that of a 10" tablet at 30 cm (39 x 35 cells), stricter than that of a phone.
  class Destellos {
    constructor() {
      const n = this.n = 160 * 90;
      this.min = new Float32Array(n).fill(9); this.max = new Float32Array(n).fill(-9); this.dir = new Int8Array(n);
      this.ref = new Float32Array(n * 2); this.refRojo = new Uint8Array(n); this.antes = null;
      const zonas = 41 * 19; // one every 3 cells
      this.tipos = [0, 1].map(() => ({sube: new Float64Array(n).fill(-1e9), baja: new Float64Array(n).fill(-1e9), dir: new Int8Array(zonas), cambios: Array.from({length: zonas}, () => []), peor: 0}));
      this.mueve = 0;
    }
    mete(d, ms) { // d: RGBA pixels, 160 x 90
      const L = new Float32Array(this.n), [luces, rojos] = this.tipos;
      for (let i = 0; i < this.n; i++) {
        const l = L[i] = luz(d, i * 4), r = lin[d[i * 4]], g = lin[d[i * 4 + 1]], b = lin[d[i * 4 + 2]];
        if (this.dir[i] >= 0) this.max[i] = Math.max(this.max[i], l);
        if (this.dir[i] <= 0) this.min[i] = Math.min(this.min[i], l);
        if (this.dir[i] >= 0 && this.max[i] - l >= .1 && l < .8) { luces.baja[i] = ms; this.dir[i] = -1; this.min[i] = l; }
        else if (this.dir[i] <= 0 && l - this.min[i] >= .1 && this.min[i] < .8) { luces.sube[i] = ms; this.dir[i] = 1; this.max[i] = l; }
        // Saturated red: colour distance in CIE 1976 u'v'. Black has no colour: it counts as white.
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
    get nota() { return {general: this.tipos[0].peor, rojo: this.tipos[1].peor, mueve: this.mueve}; } // opposite changes in the worst second
  }

  // Share of the image covered by regular stripes: more than 5 light-dark pairs that differ by 10% of light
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
      for (let i = 0; i + 11 < cambios.length; i++) { // 11 bands in a row, of similar width
        const f = Array.from({length: 11}, (_, j) => cambios[i + j + 1] - cambios[i + j]), m = f.reduce((p, q) => p + q) / 11;
        if (m >= 2 && Math.sqrt(f.reduce((p, q) => p + (q - m) ** 2, 0) / 11) / m < .35) for (let j = cambios[i]; j <= cambios[i + 11]; j++) marca[ks[j]] = 1;
      }
    };
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      // Average along the stripe: removes the crayon grain, which would otherwise hide the stripes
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

// Records what is really played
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
  pag.on('pageerror', e => errores.push('JavaScript error: ' + e.message));
  for (const f of [medidores, ...antes]) await pag.addInitScript(f);
  await pag.goto(URL_JUEGO);
  await pag.waitForFunction(() => window.juego);
  await pag.waitForTimeout(500); // the transition rocket is drawn at 0.4 s
  return pag;
};
const pc = x => (x * 100).toFixed(1) + '%';
const fallos = [], informe = [];

// ---------- 0. The meters detect what is harmful and ignore what is harmless ----------
async function controles() {
  const pag = await abre();
  const r = await pag.evaluate(() => {
    const graba = pinta => { // 2 s; pinta(cell x, y, seconds) returns a colour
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
    const nivelConRayas = () => { // on a real level: the crayon grain must not hide them
      document.getElementById('portada').hidden = true; juego.carga(0); tic(33);
      const d = medidor.pixeles(document.getElementById('lienzo'), 640, 360);
      for (let i = 0; i < 640 * 360; i++) if (i % 640 / 12 & 1) d.set([0, 0, 0], i * 4);
      return medidor.patron(d, 640, 360);
    };
    const N = [0, 0, 0, 255], B = [255, 255, 255, 255], R = [255, 0, 0, 255], G = [60, 60, 60, 255], G2 = [75, 75, 75, 255], V = [0, 128, 0, 255];
    return {cinco: parpadea(5, N, B), quince: parpadea(15, N, B), rojo: parpadea(5, R, V), dos: parpadea(2, N, B), small: parpadea(10, N, B, .02), tenue: parpadea(10, G, G2),
      zona: parpadea(5, N, B, .1), // only a band of 10% of the screen, but 41% of a 10-degree area
      suave: graba((x, y, s) => gris(120 + (60 + x / 3) * Math.sin(s * 5 * 2 * Math.PI))), // without jumps, and stronger on one side
      cruza: graba((x, y, s) => { const u = s * 370 - x; return u < 0 || u > 100 ? N : (u / 12 | 0) % 2 ? B : G; }), // a striped object that passes once, at the speed of the rocket
      rayas: rayas(12, N, B), oblicuas: rayas(12, N, B, true), tablero: rayas(24, N, B, false, true), cera: nivelConRayas(), anchas: rayas(80, N, B), suaves: rayas(12, G, G2)};
  });
  for (const k of ['cinco', 'quince', 'zona', 'suave']) assert(r[k].general > 6, `The meter detects flashes: ${k} (${r[k].general})`);
  assert(r.rojo.rojo > 6, 'The meter detects red flashes');
  for (const k of ['dos', 'small', 'tenue', 'cruza']) assert(r[k].general <= 6, `False alarm for flashes: ${k} (${r[k].general})`);
  for (const k of ['rayas', 'oblicuas', 'cera']) assert(r[k] > .8, `The meter detects ${k} (${r[k]})`);
  assert(r.tablero > .25, 'The meter detects a chequerboard');
  for (const k of ['anchas', 'suaves']) assert(r[k] < .05, `False alarm for stripes: ${k}`);
  await pag.close();
}

// ---------- 1. Epilepsy: every level, idle and winning ----------
const peor = {general: 0, rojo: 0, mueve: 0, patron: 0};
const suma = (que, r) => {
  for (const [k, n] of [['general', 'flashes'], ['rojo', 'red flashes']]) if (r[k] > 6) fallos.push(`${que}: ${n}, ${r[k]} changes in 1 s (maximum 6)`);
  if (r.patron > .25) fallos.push(`${que}: stripes on ${pc(r.patron)} of the screen (maximum 25%)`); // 25%: the limit for moving stripes, the strictest one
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
      graba(5); // touching nothing: the dino rolls, falls and comes back; the animals move
      const {mueve} = m;
      juego.probar(i); graba(3); // countdown and lift-off
      document.getElementById('fiesta').hidden = true;
      return {...m.nota, mueve, patron};
    }, i);
    suma(`Level ${i + 1}`, r);
    if (r.mueve > .25) fallos.push(`Level ${i + 1}: ${pc(r.mueve)} of the screen moves with nothing touched (our own criterion: 25%)`);
  }
  await pag.close();
}

// ---------- 1b. Epilepsy: transition, rewards and a child who taps everything very fast ----------
async function graba(que, prepara, segundos, acaba, cada) {
  const pag = await abre(), ojo = await abre();
  await ojo.evaluate(() => { window.m = new medidor.Destellos(); });
  await prepara(pag);
  let ultima;
  for (let f = 0; f < segundos * FPS; f++) {
    if (cada) await cada(pag, f);
    await pag.evaluate(ms => avanza(ms), 1000 / FPS);
    const b64 = (await pag.screenshot({type: 'jpeg', quality: 90})).toString('base64');
    await ultima; // the previous picture is analysed while the next one is taken
    ultima = ojo.evaluate(async ([b, t, con]) => {
      const img = await medidor.foto(b);
      m.mete(medidor.pixeles(img, 160, 90), t);
      if (con) window.rayado = Math.max(window.rayado || 0, medidor.patron(medidor.pixeles(img, 640, 360), 640, 360));
    }, [b64, f * 1000 / FPS, f % 10 === 0]);
  }
  await ultima;
  assert(await pag.isVisible(acaba), `${que}: recorded to the end`);
  const r = await ojo.evaluate(() => ({...m.nota, patron: window.rayado}));
  suma(que, {...r, mueve: 0});
  await Promise.all([pag.close(), ojo.close()]);
}
const gana = l => pag => pag.evaluate(l => { document.getElementById('portada').hidden = true; for (const i of l) juego.probar(i); }, l);
const rango = (a, n) => Array.from({length: n}, (_, i) => a + i);
const azar = s => () => (s = s * 16807 % 2147483647) / 2147483647;
// The swirl uses timers: they must follow the fake clock too
async function cruza(pag) {
  await pag.evaluate(() => {
    const lista = []; window.setTimeout = (f, ms) => lista.push([performance.now() + ms, f]);
    window.citas = {mira() { for (const c of lista.splice(0)) c[0] <= performance.now() ? c[1]() : lista.push(c); }};
    document.getElementById('puerta').click();
  });
  assert(await pag.isVisible('#agujero'), 'The swirl appears');
}
const escenas = () => {
  const r = azar(7);
  return [
    ['Transition', pag => pag.evaluate(() => document.getElementById('jugar').click()), 1.5, '#mapa'],
    ['Win', gana([0]), 3.5, '#fin'],
    ['World party', gana(rango(0, 10)), 6.5, '#fiesta'],
    ['Final party', pag => pag.evaluate(() => juego.n).then(n => gana(rango(0, n))(pag)), 6.5, '#fiesta'],
    ['Going to the other universe', async pag => {
      await gana(rango(0, await pag.evaluate(() => juego.universo2)))(pag);
      await pag.evaluate(() => { document.getElementById('fiesta').hidden = true; document.getElementById('aMundos').click(); });
      await cruza(pag);
    }, 2.5, '#mundos', pag => pag.evaluate(() => citas.mira())],
    ['Ten taps per second', pag => pag.evaluate(() => { document.getElementById('portada').hidden = true; juego.carga(0); }), 6, 'body', async (pag, f) => { // without leaving the game or opening the policy
      if (f % 6 === 0) await pag.evaluate(k => { const b = [...document.querySelectorAll('header button,#ceras button,#fin button,#lista button,#planetas button')].filter(b => b.offsetParent); b[Math.floor(k * b.length)]?.click(); }, r());
    }],
  ];
};

async function epilepsia() {
  const lista = escenas(), obrero = async () => { for (let e; (e = lista.shift());) await graba(...e); };
  await Promise.all([niveles(), niveles(), obrero(), obrero()]);
  informe.push(`Epilepsy: in the worst second, ${peor.general} changes of light and ${peor.rojo} of red (maximum 6). Stripes on ${pc(peor.patron)} of the screen (maximum 25%)`,
    `When idle, at most ${pc(peor.mueve)} of the screen moves`);
}

// ---------- 2. Dizziness ----------
async function mareo() {
  const pag = await abre({quieto: true, antes: [() => localStorage.setItem('dino-nombre', '')]});
  const animadas = () => pag.evaluate(() => document.getAnimations().length);
  await pag.click('#jugar');
  assert(await pag.isHidden('#viaje'), 'With reduced motion there is no rocket between levels');
  assert.equal(await animadas(), 0);
  await pag.evaluate(() => { for (let i = 0; i < 10; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])');
  assert.equal(await animadas(), 0, 'With reduced motion there is no confetti or flight');
  await pag.evaluate(() => { for (let i = 0; i < juego.universo2; i++) juego.probar(i); document.getElementById('fiesta').hidden = true; document.getElementById('aMundos').click(); document.getElementById('puerta').click(); });
  assert(await pag.isHidden('#agujero'), 'With reduced motion there is no swirl');
  assert.equal(await pag.textContent('#mundos h2'), 'Universe 2');
  await pag.close();
  // Without reduced motion, anything that fills the screen lasts 1 s at most (our own criterion)
  const otra = await abre();
  await otra.evaluate(() => document.getElementById('jugar').click());
  let ms = 0;
  while (ms < 3000 && await otra.isVisible('#viaje')) { await otra.evaluate(() => avanza(20)); ms += 20; }
  assert(ms <= 1000, `The transition lasts ${ms} ms`);
  // The swirl grows from the centre: what counts is the time it covers the whole screen, and its rotation must not jump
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
  assert(fuera < 5000, 'The swirl goes away');
  assert(tapa > 0 && tapa <= 1000, `The swirl covers the screen for ${tapa} ms`);
  assert(salto <= 12, `The swirl jumps ${salto.toFixed(0)} degrees in 20 ms (our own criterion: 12)`);
  informe.push(`Dizziness: the transition lasts ${ms} ms, the swirl covers the screen for ${tapa} ms, and both disappear with reduced motion`);
  await otra.close();
}

// ---------- 3. Hearing ----------
async function oido() {
  const pag = await abre({antes: [() => localStorage.setItem('dino-nombre', ''), escucha]});
  assert.equal(await pag.evaluate(() => juego.musica()), null, 'Nothing plays before a touch');
  await pag.click('#musica'); await pag.click('#musica');
  await pag.waitForFunction(() => oido.audio, null, {timeout: 15000});
  const r = await pag.evaluate(async () => {
    const [vol, dura] = oido.rampas.at(-1), a = oido.audio, c = new OfflineAudioContext(1, Math.ceil(a.duration * 48000), 48000), s = c.createBufferSource();
    s.buffer = a;
    // K filter from ITU-R BS.1770: the ear does not notice low and high pitches equally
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
  assert(r.lufs <= -23, `Average volume ${r.lufs.toFixed(1)} LUFS (maximum -23, the level used on television)`);
  assert(r.maximo - r.lufs <= 9, `Volume rises: ${(r.maximo - r.lufs).toFixed(1)} dB over the average (our own criterion: 9)`);
  assert(r.pico <= -6, `Peak of ${r.pico.toFixed(1)} dBFS (our own criterion: -6)`);
  assert(r.dura >= 1, 'The music fades in (our own criterion: 1 s)');
  // A whole game, with falls, tiger and win, adds no sound
  await pag.evaluate(() => { juego.nada(41); juego.probar(0); });
  await pag.waitForSelector('#fin:not([hidden])');
  assert.deepEqual(await pag.evaluate(() => [oido.fuentes, oido.notas]), [1, 0], 'Only the music plays: no sudden effects');
  informe.push(`Hearing: ${r.lufs.toFixed(1)} LUFS on average, ${r.maximo.toFixed(1)} at most, fading in over ${r.dura.toFixed(0)} s. No sound effects`);
  await pag.close();
}

// ---------- 4 and 5. Eyesight and hands: contrast, text size and buttons on every screen ----------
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
    assert(cosas.textos.length && cosas.botones.length, `${pantalla}: there is something to measure`);
    // The background is measured on a picture without text, so drawn backgrounds work too
    const tapa = await pag.addStyleTag({content: '*{color:transparent!important;-webkit-text-stroke-color:transparent!important}'});
    const b64 = (await pag.screenshot({type: 'png'})).toString('base64');
    await tapa.evaluate(e => e.remove());
    const contrastes = await pag.evaluate(async ([b, textos]) => {
      const img = await medidor.foto(b), d = medidor.pixeles(img, img.width, img.height);
      return textos.map(({x, y, w, h, color}) => {
        const l = medidor.luz(color, 0), v = [];
        for (let j = Math.ceil(y); j < y + h - 1; j++) for (let i = Math.max(0, Math.ceil(x)); i < Math.min(img.width, x + w - 1); i++) { const f = medidor.luz(d, (j * img.width + i) * 4); v.push((Math.max(l, f) + .05) / (Math.min(l, f) + .05)); }
        return v.sort((a, b) => a - b)[Math.floor(v.length * .1)]; // the worst 10%: the crayon grain
      });
    }, [b64, cosas.textos]);
    cosas.textos.forEach((c, i) => {
      const min = c.px >= 24 || c.px >= 18.66 && c.peso >= 700 ? 3 : 4.5;
      if (contrastes[i] < min) fallos.push(`${pantalla} (${donde}): "${c.t}" has contrast ${contrastes[i].toFixed(1)} (minimum ${min})`);
      if (c.px < 18) fallos.push(`${pantalla} (${donde}): "${c.t}" is ${c.px} px (our own criterion: 18)`);
      vista.contraste = Math.min(vista.contraste, contrastes[i]); vista.letra = Math.min(vista.letra, c.px);
    });
    for (const c of cosas.botones) {
      if (Math.min(c.w, c.h) < 44) fallos.push(`${pantalla} (${donde}): the button "${c.t}" is ${c.w.toFixed(0)}x${c.h.toFixed(0)} (minimum 44x44)`);
      vista.boton = Math.min(vista.boton, c.w, c.h);
    }
  };
  await revisa('Title', 'portada');
  await pag.click('#quien'); await revisa('Name', 'hola'); await pag.click('#listo');
  await pag.click('#priv'); await revisa('Privacy', 'privacidad'); await pag.click('#cierraP');
  await pag.click('#aMundos'); await revisa('Worlds', 'mundos');
  for (let m = 0; m < 5; m++) {
    await pag.locator('#planetas button').nth(m).click(); await revisa(`List ${m + 1}`, 'lista');
    await pag.locator('#lista [data-i]').first().click(); await revisa(`World ${m + 1}`, 'lienzo');
    await pag.evaluate(() => { atras(); atras(); });
  }
  await pag.evaluate(() => { document.getElementById('mundos').hidden = true; juego.probar(0); });
  await pag.waitForSelector('#fin:not([hidden])'); await revisa('Win', 'fin');
  await pag.evaluate(() => { for (let i = 1; i < 10; i++) juego.probar(i); });
  await pag.waitForSelector('#fiesta:not([hidden])'); await revisa('Party', 'fiesta');
  await pag.close();
}
const vista = {contraste: 99, letra: 99, boton: 999};

// ---------- 5b. No rush and no punishment: players can stop, repeat, make mistakes and rest their hand ----------
async function sinPresion() {
  const pag = await abre({tactil: true}), dedos = await pag.context().newCDPSession(pag);
  const toca = (type, ...p) => dedos.send('Input.dispatchTouchEvent', {type, touchPoints: p.map(([x, y], id) => ({x, y, id}))});
  const pasa = s => pag.evaluate(s => { for (let k = 0; k < s * 20; k++) tic(50); }, s);
  const {width: w, height: h} = MOVIL, trazos = () => pag.evaluate(() => juego.trazos());
  await pag.evaluate(() => { document.getElementById('portada').hidden = true; juego.carga(0); });

  // Pressing makes a rock in less than 1 s: no need to hold for long
  await toca('touchStart', [w * .5, h * .4]); await pasa(.9); await toca('touchEnd');
  assert.equal(await trazos(), 1, 'A 0.9 s press already makes a rock');
  // Resting the palm while drawing does not break the stroke or create others
  await pag.evaluate(() => juego.carga(0));
  await toca('touchStart', [w * .4, h * .35]);
  for (let k = 1; k <= 8; k++) await toca('touchMove', [w * (.4 + k * .02), h * .35], [w * .8, h * .9], [w * .85, h * .85]);
  await toca('touchEnd');
  assert.equal(await trazos(), 1, 'With the palm resting there is a single stroke');
  // Five minutes without touching: nothing is lost and the drawing is not erased
  await pasa(300);
  assert.equal(await trazos(), 1, 'The drawing is still there after 5 minutes');
  assert(await pag.evaluate(() => ['fin', 'fiesta', 'portada', 'mundos', 'lista'].every(i => document.getElementById(i).hidden)), 'Waiting does not change the screen');
  // Repeating the same level does not take stars away
  const estrellas = () => pag.evaluate(() => localStorage.getItem('dino-despegue-2'));
  await pag.evaluate(() => juego.probar(0));
  const antes = await estrellas();
  assert.equal(JSON.parse(antes)[0], 2, 'Gold star');
  const peores = await pag.evaluate(() => { // one stroke too many: it is won, but without gold
    const roca = Array.from({length: 25}, (_, i) => [1.7 + .62 * Math.cos(i / 12 * Math.PI), 1.75 + .62 * Math.sin(i / 12 * Math.PI)]);
    return Array.from({length: 20}, () => juego.probar(0, 0, [[[14.6, 3], [15.4, 3]], roca]).gana && juego.trazos());
  });
  assert(peores.every(n => n > 1), 'The repeats are won with extra strokes');
  assert.equal(await estrellas(), antes, 'Repeating 20 times, even with a worse result, keeps the gold star');
  // One minute of random taps and scribbles
  const r = azar(11);
  for (let k = 0; k < 150; k++) {
    await toca('touchStart', [r() * w, r() * h]);
    if (r() < .5) for (let j = 0; j < 4; j++) await toca('touchMove', [r() * w, r() * h]);
    await toca('touchEnd'); await pasa(.4);
  }
  assert(JSON.parse(await estrellas())[0] === JSON.parse(antes)[0], 'Random taps do not erase what was won');
  informe.push('No pressure: waiting 5 min, repeating 20 times, resting the palm or tapping at random takes nothing away');
  await pag.close();
}

try {
  await controles();
  const areas = {
    epilepsia, mareo, oido, presion: sinPresion,
    vista: async () => { await vistaYManos(MOVIL); await vistaYManos(TABLET); informe.push(`Eyesight and hands: minimum contrast ${vista.contraste.toFixed(1)}, text of ${vista.letra.toFixed(0)} px or more and buttons of ${vista.boton.toFixed(0)} px or more`); },
  };
  const solo = process.argv[2];
  assert(!solo || areas[solo], `Areas: ${Object.keys(areas).join(', ')}`);
  if (solo) await areas[solo]();
  else await Promise.all([epilepsia(), sinPresion(), (async () => { await mareo(); await oido(); await areas.vista(); })()]);
} finally {
  await nav.close();
}
fallos.push(...errores);
console.log(informe.join('\n'));
console.log(fallos.length ? fallos.join('\n') : 'Health OK');
process.exitCode = fallos.length ? 1 : 0;
