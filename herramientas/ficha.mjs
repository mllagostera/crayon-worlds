// Generates the Google Play listing images in docs/ficha: icon, feature graphic and screenshots in every language.
// Usage: npm run preparar && node herramientas/ficha.mjs
// With "readme" it only generates the README screenshots, in docs/readme (small JPEGs; these are kept in the repository).
import {chromium} from 'playwright';
import {readFileSync, writeFileSync, mkdirSync, mkdtempSync, copyFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';

const A = 'android/app/src/main/assets', D = 'docs/ficha';
// Temporary copy of the game that exposes the drawing functions
const tmp = mkdtempSync(join(tmpdir(), 'ficha-'));
const html = readFileSync(`${A}/index.html`, 'utf8');
const marca = 'window.juego = {';
if (html.split(marca).length !== 2) throw new Error('Cannot find window.juego');
writeFileSync(join(tmp, 'index.html'), html.replace(marca, () => `window.arte = {
  sol, ov, loma, cohete, encera, trz, flor, cera, TINTA,
  // Leaves level i with the first n strokes of its solution and s seconds of play
  escena(i, n, s) {
    carga(i);
    const corre = t => { for (let k = 0; k < t * 60 && estado === 'juega'; k++) paso(); };
    const col = [0, 3, 1, 2, 4];
    NIV[i].sol.slice(0, n).forEach((q, j) => {
      trazo = {p: [], l: 0};
      for (let k = 1; k < q.length; k++) for (let h = k > 1 ? 1 : 0; h <= 12; h++)
        anade([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * h / 12, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * h / 12]);
      const t = trazo; trazo = null; crea(t.p, CERAS[col[(i + j) % 5]]); corre(.3);
    });
    corre(s); polvo = []; quieto = -99;
    const v = tito.getPosition(); window.arte.fin = [estado, +v.x.toFixed(1), +v.y.toFixed(1)];
    acum = -1e9; // freezes physics for the screenshot
    return window.arte.fin;
  },
};
${marca}`));
copyFileSync(`${A}/planck.min.js`, join(tmp, 'planck.min.js'));
const letra = html.match(/<style>(@font-face.*?)<\/style>/s)[1];
mkdirSync(D, {recursive: true});
const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const abre = async (width, height, deviceScaleFactor, lang = 'en') => {
  const p = await (await nav.newContext({viewport: {width, height}, deviceScaleFactor, offline: true})).newPage();
  await p.addInitScript(lang => { try { localStorage.setItem('dino-nombre', ''); localStorage.setItem('dino-language', lang); } catch {} }, lang);
  await p.goto(pathToFileURL(join(tmp, 'index.html')).href);
  await p.waitForFunction(() => window.juego);
  await p.evaluate(() => document.fonts.ready);
  return p;
};

// Icon: the same drawing as the app's, in vectors
const icono = async () => {
  const p = await (await nav.newContext({viewport: {width: 512, height: 512}})).newPage();
  await p.setContent(`<body style="margin:0"><svg width="512" height="512" viewBox="56 62 312 312" style="display:block">
<rect x="0" y="0" width="432" height="432" fill="#3d2063"/>
<circle cx="96" cy="320" r="64" fill="#ff7f7a"/><g fill="#fff"><circle cx="112" cy="136" r="7"/><circle cx="328" cy="112" r="8"/><circle cx="336" cy="280" r="6"/></g>
<g transform="translate(218 212) rotate(23)" stroke="#3a1d3f" stroke-width="10" stroke-linejoin="round">
<path d="M-46 12Q-86 34-88 82L-48 62ZM46 12Q86 34 88 82L48 62Z" fill="#ff5a4e"/>
<path d="M-37 78Q-30 128 0 128Q30 128 37 78Z" fill="#ffd23f"/>
<path d="M0-116Q-62-54-42 78H42Q62-54 0-116Z" fill="#fff6ea"/><path d="M0-116Q-30-86-42-50H42Q30-86 0-116Z" fill="#ff5a4e"/></g>
<circle cx="218" cy="212" r="34" fill="#d5f5ff" stroke="#3a1d3f" stroke-width="10"/><clipPath id="v"><circle cx="218" cy="212" r="29"/></clipPath>
<g clip-path="url(#v)"><ellipse cx="210" cy="214" rx="19" ry="20" fill="#3cc46d"/><ellipse cx="228" cy="224" rx="16" ry="13" fill="#3cc46d"/></g>
<circle cx="220" cy="207" r="8" fill="#fff"/><circle cx="222" cy="208" r="4.500" fill="#3a1d3f"/></svg>`);
  await p.screenshot({path: `${D}/icono-512.png`});
};

const destacada = async () => {
  const p = await abre(1024, 500, 1);
  await p.evaluate(async letra => {
    document.body.innerHTML = `<style>${letra}</style>`;
    const {sol, ov, loma, cohete, encera, cera, trz, TINTA} = window.arte, c0 = document.createElement('canvas');
    c0.width = 1024; c0.height = 500; c0.style.cssText = 'position:fixed;top:0;left:0;width:1024px;height:500px';
    const c = c0.getContext('2d', {willReadFrequently: true}), k = 50;
    c.setTransform(k, 0, 0, k, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, 10); g.addColorStop(0, '#2a1446'); g.addColorStop(1, '#7a3f98');
    c.fillStyle = g; c.fillRect(0, 0, 21, 10);
    let s = 7; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) { const r = .02 + az() * .04; ov(c, az() * 20.5, az() * 8, r, r, '#fff'); }
    ov(c, 18.9, 1.5, .95, .95, '#58c7c2'); ov(c, 19.1, 1.7, .7, .7, '#3aa3a8');
    ov(c, 1.4, 1.3, .7, .7, '#ff7f7a'); ov(c, 1.6, 1.5, .45, .45, '#d9566f');
    loma(c, 8.7, .3, .5, '#35b56a', -1, 22); loma(c, 9.1, .2, .7, '#2a9a58', -1, 22);
    const col = ['#ff4b3e', '#ffd23f', '#35c26a', '#3d8bff', '#ff7ad1'];
    col.forEach((q, i) => cera(c, Array.from({length: 40}, (_, j) => { const t = j / 39; return [-.3 + t * 13.6, 8.8 + i * .3 - 3.6 * t * t]; }), q, .3));
    c.save(); c.translate(15.6, 7.3); c.rotate(.5); c.scale(1.75, 1.75);
    for (const [w, h, q] of [[.42, 1.7, '#ff5a4e'], [.26, 1.1, '#ffd23f']]) { c.fillStyle = q; c.beginPath(); c.moveTo(-w, -.25); c.quadraticCurveTo(0, h * 2 - .2, w, -.25); c.fill(); }
    cohete(c, 0, 0, false, true); c.restore();
    encera(c0, k, {papel: [120, 84, 170], f: .7, borde: .66, temblor: .8});
    document.body.append(c0);
    const t = document.createElement('div');
    t.innerHTML = '<span>CRAYON</span><br><span>WORLDS</span>';
    t.style.cssText = 'position:fixed;left:70px;top:60px;font:800 132px/1 Grandstander;color:#fff6ea;-webkit-text-stroke:18px #3a1d3f;paint-order:stroke fill;letter-spacing:2px';
    document.body.append(t); await document.fonts.ready;
  }, letra);
  await p.screenshot({path: `${D}/destacada-1024x500.png`});
};

// [level, strokes drawn, seconds of play]. Google allows 8 screenshots at most per device type
const ESCENAS = JSON.parse(process.env.ESCENAS || 'null') || [[2, 1, 1.5], [12, 1, 1.5], [28, 2, 5], [30, 1, 2], [47, 1, 2], [60, 1, 1.5], [80, 1, 1.5], [90, 1, .6]];
const capturas = async (carpeta, w, h, dpr, lang) => {
  mkdirSync(`${D}/${carpeta}`, {recursive: true});
  const p = await abre(w, h, dpr, lang);
  for (const [n, [i, t, s]] of ESCENAS.entries()) {
    const r = await p.evaluate(([i, t, s]) => arte.escena(i, t, s), [i, t, s]);
    if (r[0] !== 'juega') throw new Error(`Level ${i + 1}: ${r}`);
    await p.waitForTimeout(150);
    await p.screenshot({path: `${D}/${carpeta}/${n + 1}-nivel-${i + 1}.png`});
    console.log(carpeta, i + 1, r.join(' '));
  }
};

// README screenshots: title screen, world map, the three steps of a game and one level from each world
const readme = async () => {
  const R = 'docs/readme';
  mkdirSync(R, {recursive: true});
  const p = await abre(960, 540, 1);
  const foto = async nombre => { await p.waitForTimeout(400); await p.screenshot({path: `${R}/${nombre}.jpg`, type: 'jpeg', quality: 82}); };
  await foto('cover');
  await p.evaluate(() => verMundos());
  await foto('worlds');
  const escena = async (nombre, i, t, s, fin = 'juega') => {
    const r = await p.evaluate(([i, t, s]) => arte.escena(i, t, s), [i, t, s]);
    if (r[0] !== fin) throw new Error(`Level ${i + 1}: ${r}`);
    await foto(nombre);
    console.log(nombre, i + 1, r.join(' '));
  };
  await p.evaluate(() => ver('juego'));
  await escena('step-1', 1, 0, .1);
  await escena('step-2', 1, 1, 1);
  await escena('step-3', 1, 1, 20, 'gana');
  for (const [nombre, i, t, s] of [['dinos', 2, 1, 1.5], ['robots', 12, 1, 1.5], ['space', 28, 2, 5], ['ninjas', 30, 1, 2], ['jungle', 47, 1, 2],
    ['ice', 53, 2, 1.5], ['candy', 60, 1, 1.5], ['ocean', 72, 1, 2], ['volcano', 80, 1, 1.5], ['magic', 90, 1, .6]]) await escena(nombre, i, t, s);
};
try {
  if (process.argv[2] === 'readme') await readme();
  else {
    await Promise.all([icono(), destacada()]);
    for (const [lang, folder] of [['en', ''], ['es', 'es/'], ['ca', 'ca/']]) // English at the root of docs/ficha
      await Promise.all([capturas(`${folder}movil`, 960, 540, 2, lang), capturas(`${folder}tablet-7`, 1280, 720, 1.5, lang), capturas(`${folder}tablet-10`, 1422, 800, 1.8, lang)]);
  }
} finally {
  await nav.close();
}
