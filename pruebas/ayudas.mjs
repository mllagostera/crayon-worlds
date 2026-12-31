// The robot warns if a drawing is in the way, a restart can be undone and the music can be turned off without leaving the game.
// Here a finger draws on the hint dots, like a child, on every level.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reloj} from './reloj.mjs';

// In the browser: a finger that draws in level coordinates, and fake time
function mano() {
  const $ = id => document.getElementById(id);
  window.dedo = {
    voz: () => $('voz').textContent,
    pasa(s, para = () => false) { for (let k = 0; k < s * 20 && !para(); k++) tic(50); },
    entra(i) { for (const id of ['portada', 'mundos', 'lista', 'fiesta', 'fin']) $(id).hidden = true; juego.carga(i); this.pasa(.3); },
    pinta(puntos, espera = 0) {
      const alto = document.querySelector('header').getBoundingClientRect().bottom, iz = $('ceras').getBoundingClientRect().left + 52, w = innerWidth - iz - 6, h = innerHeight - alto;
      const E = Math.min(w / 16, h / 9.1), ox = iz + (w - 16 * E) / 2, oy = alto + (h - 9.1 * E) / 2 - .65 * E;
      const manda = (tipo, [x, y]) => $('lienzo').dispatchEvent(new PointerEvent(tipo, {pointerId: 1, clientX: ox + x * E, clientY: oy + y * E, bubbles: true}));
      manda('pointerdown', puntos[0]); this.pasa(espera);
      for (let i = 1; i < puntos.length; i++) for (let k = 1; k <= 6; k++) { manda('pointermove', [0, 1].map(c => puntos[i - 1][c] + (puntos[i][c] - puntos[i - 1][c]) * k / 6)); if (k % 3 === 0) tic(16); }
      manda('pointerup', puntos.at(-1));
    },
    pausa: i => juego.nivel(i).tronco ? 2.2 : juego.nivel(i).rueda ? .5 : 1.2, // with a log, the next dots only show once the gifts have landed
    gana: () => $('voz').textContent === '3, 2, 1!',
  };
}

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const errores = [], fallos = [];
try {
  const abre = async (viewport = {width: 859, height: 395}) => {
    const pag = await (await nav.newContext({viewport, offline: true, reducedMotion: 'reduce'})).newPage();
    pag.on('pageerror', e => errores.push('JavaScript error: ' + e.message));
    await pag.addInitScript(reloj); await pag.addInitScript(mano);
    await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href + '#prueba');
    await pag.waitForFunction(() => window.juego);
    return pag;
  };
  const pags = await Promise.all([1, 2, 3, 4].map(() => abre()));
  const n = await pags[0].evaluate(() => juego.n);
  let atascos = 0;
  await Promise.all(pags.map(async (pag, k) => {
    for (let i = k; i < n; i += pags.length) { // fixed split: the result is repeatable
      const r = await pag.evaluate(i => {
        const {sol, rueda} = juego.nivel(i), robot = document.getElementById('robot');
        // With the hint on, following the dots must never trigger the warning
        dedo.entra(i); for (let k = 0; k <= sol.length; k++) robot.click();
        let falso = false; const mira = () => (falso ||= dedo.voz() === 'Erase first!') || dedo.gana();
        for (const s of sol) { dedo.pinta(s); dedo.pasa(dedo.pausa(i), mira); }
        dedo.pasa(25, mira);
        const gana = dedo.gana();
        // A drawing in the way and then the dots, well followed: either it is won or the robot warns. Always wait until the end
        const [a, b] = [sol[0][0], sol[0].at(-1)], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - 1.2, mudos = [], tercos = [];
        let atascos = 0;
        for (const [nombre, forma] of [['a lump', [[-1.1, 0], [-1, -1.4], [1, -1.3], [1.1, .2], [-1.1, 0]]], ['a short line', [[-1.3, -.6], [0, .2], [1.3, -.9]]]]) {
          dedo.entra(i); robot.click();
          dedo.pinta(forma.map(([u, v]) => [x + u, y + v])); dedo.pasa(.5); robot.click(); robot.click();
          let avisa = false; const oye = () => { avisa ||= dedo.voz() === 'Erase first!'; return dedo.gana(); };
          for (const s of sol) { dedo.pinta(s); dedo.pasa(dedo.pausa(i), oye); }
          dedo.pasa(25, oye);
          if (!dedo.gana()) { atascos++; if (!avisa && !juego.limpio()) mudos.push(nombre); } // with nothing left on the path there is nothing to erase
          // A player who obeys (erases while told to and fills in the empty dots) must win without going round in circles
          for (let v = 0; v < 3 && !dedo.gana(); v++) {
            for (let q = 0; q < 9 && dedo.voz() === 'Erase first!'; q++) { document.getElementById('deshacer').click(); dedo.pasa(.6); }
            for (const s of juego.vacias()) { dedo.pinta(s); dedo.pasa(dedo.pausa(i), dedo.gana); }
            dedo.pasa(25, () => dedo.gana() || dedo.voz() === 'Erase first!');
          }
          if (!dedo.gana()) tercos.push(nombre);
        }
        return {falso, gana, atascos, mudos, tercos};
      }, i);
      if (r.falso) fallos.push(`Level ${i + 1}: says "Erase first!" to a player who follows the hint well`);
      if (!r.gana) fallos.push(`Level ${i + 1}: drawing on the dots does not solve it`);
      atascos += r.atascos;
      for (const m of r.mudos) fallos.push(`Level ${i + 1}: ${m} prevents winning and the robot does not warn`);
      for (const m of r.tercos) fallos.push(`Level ${i + 1}: with ${m}, obeying the robot does not lead to a win`);
    }
  }));
  // Where the dino rolls by itself, it waits at the start while dotted lines are still to be drawn. Otherwise it cuts the line as it passes.
  // The child asks for the hint at any point of the fall and draws without hurrying
  const cortes = (await Promise.all(pags.map((pag, k) => pag.evaluate(([k, paso]) => {
    const mal = [], robot = document.getElementById('robot');
    for (let i = k; i < juego.n; i += paso) {
      const {sol, rueda} = juego.nivel(i);
      if (!rueda) continue;
      let pierde = 0;
      for (let d = 0; d < 12; d++) {
        dedo.entra(i); dedo.pasa(d * .3); for (let q = 0; q <= sol.length; q++) robot.click();
        for (const s of sol) { dedo.pasa(Math.max(d % 4 * .9, juego.nivel(i).tronco && s !== sol[0] ? dedo.pausa(i) : 0)); dedo.pinta(s); }
        dedo.pasa(25, dedo.gana);
        if (!dedo.gana()) pierde++;
      }
      if (pierde) mal.push([i + 1, pierde]);
    }
    return mal;
  }, [k, pags.length])))).flat().sort((a, b) => a[0] - b[0]);
  for (const [i, pierde] of cortes) fallos.push(`Level ${i}: drawing on the dots fails ${pierde} of 12 times, depending on where the dino is`);
  assert(atascos > 40, `Only ${atascos} stuck games: the warning has hardly been tested`);

  // The case that revealed it: level 1, a drawing in front of the dino, and the child holds a finger on the dots
  const pag = await abre();
  const pulsa = id => pag.evaluate(id => { document.getElementById(id).click(); }, id);
  const voz = () => pag.textContent('#voz'), trazos = () => pag.evaluate(() => juego.trazos()), marcado = () => pag.evaluate(() => document.getElementById('deshacer').classList.contains('mira'));
  const garabatea = () => pag.evaluate(() => { dedo.pinta([[7, 4.5], [9, 4.5], [12, 5.5]]); dedo.pasa(1); dedo.pinta([[8, 3], [9, 2.2], [10, 3], [9.5, 4], [8.2, 3.8], [7.4, 3.1]]); dedo.pasa(5); });
  const roca = () => pag.evaluate(() => { dedo.pinta([[1.7, 1.6], [1.7, 1.6]], 1.2); dedo.pasa(9, dedo.gana); return dedo.gana(); });
  await pag.evaluate(() => dedo.entra(0));
  await garabatea();
  assert.equal(await voz(), 'Make a rock!', 'Unless asked for help, the robot does not step in');
  await pulsa('robot');
  assert.equal(await voz(), 'Erase first!'); assert(await marcado(), 'The erase button is highlighted');
  await pulsa('deshacer');
  assert.equal(await voz(), 'Erase first!', 'There is another drawing in the way');
  await pulsa('deshacer');
  assert.equal(await voz(), 'Hold on the hill!', 'Clearing the path brings the hint back'); assert(!await marcado());
  assert(await roca(), 'And following the hint wins');
  // A player who insists sees the hint anyway
  await pag.evaluate(() => dedo.entra(0)); await garabatea();
  await pulsa('robot'); await pulsa('robot');
  assert.equal(await voz(), 'Draw on the dots!');

  // Half a ramp on the dots: it is in the right place, but too short
  await pag.evaluate(() => { dedo.entra(3); const [[a, b]] = juego.nivel(3).sol; for (let k = 0; k < 2; k++) document.getElementById('robot').click(); dedo.pinta([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]); dedo.pasa(12); });
  assert.equal(await voz(), 'Erase first!', 'It warns if the line is too short');

  // The wait: no hurry, no falls, and it always starts
  const dino = () => pag.evaluate(() => juego.dino().map(x => +x.toFixed(2))), salida = i => pag.evaluate(i => juego.nivel(i).tito, i);
  const pasa = s => pag.evaluate(s => dedo.pasa(s), s), linea = (i, k) => pag.evaluate(([i, k]) => dedo.pinta(juego.nivel(i).sol[k]), [i, k]);
  await pag.evaluate(() => dedo.entra(4)); await pasa(1);
  assert.notDeepEqual(await dino(), await salida(4), 'Without a hint, the dino rolls as usual');
  await pulsa('robot'); await pasa(.4);
  assert.notDeepEqual(await dino(), await salida(4), 'With the hint in words, too');
  await pulsa('robot'); await pulsa('robot'); await pasa(60);
  assert.deepEqual(await dino(), await salida(4), 'With the dots in view it waits a minute, or as long as it takes');
  assert.equal(await voz(), 'Draw on the dots!');
  await linea(4, 0); await pasa(20);
  assert.deepEqual(await dino(), await salida(4), 'There are two dotted lines and only one is drawn'); assert.equal(await voz(), 'Draw on the dots!', 'Taking time is not a mistake');
  await pulsa('otra'); await pulsa('deshacer'); await pasa(5);
  assert.deepEqual(await dino(), await salida(4), 'After undoing a restart it keeps waiting');
  await linea(4, 1); await pasa(1);
  assert.notDeepEqual(await dino(), await salida(4), 'With both, it sets off');
  await pulsa('deshacer'); await pasa(3);
  assert.deepEqual(await dino(), await salida(4), 'If one is erased, it waits again');
  await linea(4, 1); await pag.evaluate(() => dedo.pasa(25, dedo.gana));
  assert(await pag.evaluate(() => dedo.gana()));
  // Pressing the robot again does not spoil a good run, even if the line is wobbly
  await pag.evaluate(() => { dedo.entra(1); const robot = document.getElementById('robot'); robot.click(); robot.click(); dedo.pinta([[4.2, 6.2], [10.8, 7.1]]); dedo.pasa(1); });
  const lejos = await dino(); await pulsa('robot'); await pasa(.1);
  assert((await dino())[0] >= lejos[0], 'It does not go back');
  // Wobbly lines that look right: after two falls or 25 s, the robot says so. Not while half done
  const torcida = (i, [dx, dy], s) => pag.evaluate(([i, dx, dy, s]) => {
    dedo.entra(i); const {sol} = juego.nivel(i); for (let k = 0; k <= sol.length; k++) document.getElementById('robot').click();
    for (const s of sol) { dedo.pinta(s.map(([x, y]) => [x + dx, y + dy])); dedo.pasa(.5); }
    dedo.pasa(s, () => dedo.gana() || dedo.voz() === 'Erase first!'); return dedo.voz();
  }, [i, dx, dy, s]);
  assert.equal(await torcida(39, [.4, 0], 18), 'Erase first!', 'It falls again and again');
  assert.equal(await torcida(27, [0, -.4], 35), 'Erase first!', 'It keeps rocking');
  await pag.evaluate(() => { dedo.entra(4); document.getElementById('robot').click(); dedo.pinta(juego.nivel(4).sol[0]); dedo.pasa(40); });
  assert.notEqual(await voz(), 'Erase first!', 'With one good line out of two, the player must draw, not erase');
  // A scribble that passes for a good line: if erasing what is in the way is not enough, the second time everything must go
  const quedan = await pag.evaluate(() => {
    const robot = document.getElementById('robot'), {sol} = juego.nivel(13), quedan = [];
    dedo.entra(13); robot.click(); dedo.pinta([[7.2, 4.725], [8.5, 5.525], [9.8, 4.425]]); dedo.pasa(.5); robot.click(); robot.click();
    for (let v = 0; v < 2; v++) {
      for (const s of v ? juego.vacias() : sol) { dedo.pinta(s); dedo.pasa(1.2); }
      dedo.pasa(1); dedo.pasa(30, () => dedo.voz() === 'Erase first!');
      for (let q = 0; q < 9 && dedo.voz() === 'Erase first!'; q++) { document.getElementById('deshacer').click(); dedo.pasa(.6); }
      quedan.push(juego.trazos());
    }
    return quedan;
  });
  assert.deepEqual(quedan, [1, 0], 'The second warning asks to erase everything');
  // Breaking ice, jelly, water and bubbles: restarting and undoing does not spoil them
  const perdidos = await pag.evaluate(() => {
    const mal = [];
    for (let i = juego.universo2; i < juego.n; i++) {
      const {sol, rueda} = juego.nivel(i); if (!rueda) continue;
      dedo.entra(i); for (let k = 0; k <= sol.length; k++) document.getElementById('robot').click();
      for (const s of sol) { dedo.pinta(s); dedo.pasa(dedo.pausa(i)); }
      document.getElementById('otra').click(); dedo.pasa(1.5); document.getElementById('deshacer').click(); dedo.pasa(25, dedo.gana);
      if (!dedo.gana()) mal.push(i + 1);
    }
    return mal;
  });
  assert.deepEqual(perdidos, [], 'After undoing a restart it can be won');
  await pulsa('mapa'); // that may complete a world: show its party now, so that it does not replace the end of the next level
  // Christmas log: lines alone do not cross the lake, and erasing what bumped the log takes the gifts back
  const tronco = await pag.evaluate(() => {
    const i = Array.from({length: juego.n}, (_, i) => i).find(i => juego.nivel(i).tronco), [roca] = juego.nivel(i).sol;
    const lineas = juego.probar(i, 0, [[[2.6, 5.6], [10.2, 5.7]], [[12.6, 6.1], [5, 5.9]]]).gana;
    dedo.entra(i); dedo.pinta(roca); dedo.pasa(1.6); document.getElementById('deshacer').click(); dedo.pasa(12);
    return {lineas, borrado: dedo.gana()};
  });
  assert.deepEqual(tronco, {lineas: false, borrado: false}, 'The lake is only crossed with the gifts');
  // Where the dino does not roll by itself, erasing sends it back to the start: otherwise it cuts the next line
  await pag.evaluate(() => { dedo.entra(13); for (let k = 0; k < 3; k++) document.getElementById('robot').click(); dedo.pinta(juego.nivel(13).sol[1]); dedo.pasa(1.2); });
  assert.notDeepEqual(await dino(), await salida(13), 'The stick pushes it');
  await pulsa('deshacer'); assert.deepEqual(await dino(), await salida(13), 'Erasing sends it back');
  // One long stroke over two dotted lines is enough
  await pag.evaluate(() => { dedo.entra(8); for (let k = 0; k < 3; k++) document.getElementById('robot').click(); const [a, b] = juego.nivel(8).sol; dedo.pinta([...a, ...b]); dedo.pasa(1); });
  assert.notDeepEqual(await dino(), await salida(8), 'It sets off with one stroke that covers both');

  // Accidental restart: Undo brings the game back just as it was
  const foto = () => pag.evaluate(() => { dedo.pasa(.05); return document.getElementById('lienzo').toDataURL(); });
  await pag.evaluate(() => dedo.entra(0)); await garabatea(); await pag.evaluate(() => dedo.pasa(4));
  const antes = await foto();
  await pulsa('otra'); await pulsa('otra'); // two taps in a row
  assert.equal(await trazos(), 0); assert.notEqual(await foto(), antes);
  await pulsa('deshacer');
  assert.equal(await trazos(), 2); assert.equal(await foto(), antes, 'The same drawing comes back, in the same place');
  await pulsa('deshacer');
  assert.equal(await trazos(), 1, 'And erasing still goes one by one');
  await pulsa('otra'); await pag.evaluate(() => { dedo.pinta([[8, 3], [10, 3]]); });
  await pulsa('deshacer'); await pulsa('deshacer');
  assert.equal(await trazos(), 0, 'After a new stroke the old game does not come back');
  await garabatea(); await pulsa('otra'); await pag.evaluate(() => dedo.entra(1)); await pulsa('deshacer');
  assert.equal(await trazos(), 0, 'Nor does it carry over to another level');

  // What gold asks for is what is drawn
  for (const [i, texto] of [[0, '1 rock for gold!'], [1, '1 line for gold!'], [7, '1 line, 1 rock for gold!'], [4, '2 lines for gold!']]) {
    await pag.evaluate(i => { dedo.entra(i); juego.probar(i, 0, [[[15.2, 2.2], [15.9, 2.2]], ...juego.nivel(i).sol]); dedo.pasa(3); }, i);
    assert.equal(await pag.textContent('#fp'), texto);
  }
  // No text uses a word with two meanings, and the header fits on one row
  for (const viewport of [{width: 640, height: 360}, {width: 859, height: 395}, {width: 1280, height: 800}]) {
    await pag.setViewportSize(viewport);
    const mal = await pag.evaluate(() => {
      const filas = [], alto = () => document.querySelector('header').getBoundingClientRect().height, v = document.getElementById('voz'); v.textContent = 'Hi';
      const una = alto();
      for (let i = 0; i < juego.n; i++) for (const t of [juego.nivel(i).di, juego.nivel(i).pi, 'Erase first!', 'Draw on the dots!']) { v.textContent = t; if (alto() > una || /dots/i.test(t) && t !== 'Draw on the dots!' || /shh/i.test(t)) filas.push(t); }
      return filas;
    });
    assert.deepEqual(mal, [], `Texts at ${viewport.width}x${viewport.height}`);
  }
  console.log(`Stuck games provoked: ${atascos}. Without a warning: ${fallos.filter(f => f.endsWith('does not warn')).length}`);
} finally {
  await nav.close();
}
fallos.push(...errores);
console.log(fallos.length ? fallos.join('\n') : 'Help OK');
process.exitCode = fallos.length ? 1 : 0;
