// El robot avisa si un dibujo estorba, reiniciar se puede deshacer y la música se quita sin salir de la partida.
// Aquí se dibuja con el dedo sobre los puntos de la pista, como un niño, en todos los niveles.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reloj} from './reloj.mjs';

// En el navegador: un dedo que dibuja en coordenadas del nivel, y el tiempo de mentira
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
    gana: () => $('voz').textContent === '3, 2, 1!',
  };
}

const nav = await chromium.launch(process.env.CHROME ? {executablePath: process.env.CHROME} : {});
const errores = [], fallos = [];
try {
  const abre = async (viewport = {width: 859, height: 395}) => {
    const pag = await (await nav.newContext({viewport, offline: true, reducedMotion: 'reduce'})).newPage();
    pag.on('pageerror', e => errores.push('Error de JavaScript: ' + e.message));
    await pag.addInitScript(reloj); await pag.addInitScript(mano);
    await pag.goto(pathToFileURL(resolve('android/app/src/main/assets/index.html')).href);
    await pag.waitForFunction(() => window.juego);
    return pag;
  };
  const pags = await Promise.all([1, 2, 3, 4].map(() => abre()));
  const n = await pags[0].evaluate(() => juego.n);
  let atascos = 0;
  await Promise.all(pags.map(async (pag, k) => {
    for (let i = k; i < n; i += pags.length) { // reparto fijo: el resultado se repite
      const r = await pag.evaluate(i => {
        const {sol, rueda} = juego.nivel(i), robot = document.getElementById('robot');
        // Con la pista puesta, seguir los puntos nunca debe provocar el aviso
        dedo.entra(i); for (let k = 0; k <= sol.length; k++) robot.click();
        let falso = false; const mira = () => (falso ||= dedo.voz() === 'Erase first!') || dedo.gana();
        for (const s of sol) { dedo.pinta(s); dedo.pasa(rueda ? .5 : 1.2, mira); }
        dedo.pasa(25, mira);
        const gana = dedo.gana();
        // Un dibujo que estorba y después los puntos, bien seguidos: o se gana, o el robot avisa. Se espera siempre hasta el final
        const [a, b] = [sol[0][0], sol[0].at(-1)], x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - 1.2, mudos = [], tercos = [];
        let atascos = 0;
        for (const [nombre, forma] of [['un bulto', [[-1.1, 0], [-1, -1.4], [1, -1.3], [1.1, .2], [-1.1, 0]]], ['una raya corta', [[-1.3, -.6], [0, .2], [1.3, -.9]]]]) {
          dedo.entra(i); robot.click();
          dedo.pinta(forma.map(([u, v]) => [x + u, y + v])); dedo.pasa(.5); robot.click(); robot.click();
          let avisa = false; const oye = () => { avisa ||= dedo.voz() === 'Erase first!'; return dedo.gana(); };
          for (const s of sol) { dedo.pinta(s); dedo.pasa(rueda ? .5 : 1.2, oye); }
          dedo.pasa(25, oye);
          if (!dedo.gana()) { atascos++; if (!avisa) mudos.push(nombre); }
          // Si obedece (borra mientras se lo diga y rellena los puntos vacíos), tiene que ganar sin dar muchas vueltas
          for (let v = 0; v < 3 && !dedo.gana(); v++) {
            for (let q = 0; q < 9 && dedo.voz() === 'Erase first!'; q++) { document.getElementById('deshacer').click(); dedo.pasa(.6); }
            for (const s of juego.vacias()) { dedo.pinta(s); dedo.pasa(rueda ? .5 : 1.2, dedo.gana); }
            dedo.pasa(25, () => dedo.gana() || dedo.voz() === 'Erase first!');
          }
          if (!dedo.gana()) tercos.push(nombre);
        }
        return {falso, gana, atascos, mudos, tercos};
      }, i);
      if (r.falso) fallos.push(`Nivel ${i + 1}: dice «Erase first!» a quien sigue bien la pista`);
      if (!r.gana) fallos.push(`Nivel ${i + 1}: dibujar sobre los puntos no lo resuelve`);
      atascos += r.atascos;
      for (const m of r.mudos) fallos.push(`Nivel ${i + 1}: ${m} impide ganar y el robot no avisa`);
      for (const m of r.tercos) fallos.push(`Nivel ${i + 1}: con ${m}, obedecer al robot no lleva a ganar`);
    }
  }));
  // Donde el dino rueda solo, espera en la salida mientras falten líneas de puntos por dibujar. Si no, corta la línea al pasar.
  // El niño pide la pista en cualquier momento de la caída y dibuja sin prisa
  const cortes = (await Promise.all(pags.map((pag, k) => pag.evaluate(([k, paso]) => {
    const mal = [], robot = document.getElementById('robot');
    for (let i = k; i < juego.n; i += paso) {
      const {sol, rueda} = juego.nivel(i);
      if (!rueda) continue;
      let pierde = 0;
      for (let d = 0; d < 12; d++) {
        dedo.entra(i); dedo.pasa(d * .3); for (let q = 0; q <= sol.length; q++) robot.click();
        for (const s of sol) { dedo.pasa(d % 4 * .9); dedo.pinta(s); }
        dedo.pasa(25, dedo.gana);
        if (!dedo.gana()) pierde++;
      }
      if (pierde) mal.push([i + 1, pierde]);
    }
    return mal;
  }, [k, pags.length])))).flat().sort((a, b) => a[0] - b[0]);
  for (const [i, pierde] of cortes) fallos.push(`Nivel ${i}: dibujar sobre los puntos falla ${pierde} de 12 veces, según por dónde vaya el dino`);
  assert(atascos > 40, `Solo ${atascos} atascos: el aviso casi no se ha probado`);

  // El caso que lo destapó: nivel 1, un dibujo delante del dino, y el niño aguanta el dedo sobre los puntos
  const pag = await abre();
  const pulsa = id => pag.evaluate(id => { document.getElementById(id).click(); }, id);
  const voz = () => pag.textContent('#voz'), trazos = () => pag.evaluate(() => juego.trazos()), marcado = () => pag.evaluate(() => document.getElementById('deshacer').classList.contains('mira'));
  const garabatea = () => pag.evaluate(() => { dedo.pinta([[7, 4.5], [9, 4.5], [12, 5.5]]); dedo.pasa(1); dedo.pinta([[8, 3], [9, 2.2], [10, 3], [9.5, 4], [8.2, 3.8], [7.4, 3.1]]); dedo.pasa(5); });
  const roca = () => pag.evaluate(() => { dedo.pinta([[1.7, 1.6], [1.7, 1.6]], 1.2); dedo.pasa(9, dedo.gana); return dedo.gana(); });
  await pag.evaluate(() => dedo.entra(0));
  await garabatea();
  assert.equal(await voz(), 'Make a rock!', 'Sin pedir ayuda, el robot no se mete');
  await pulsa('robot');
  assert.equal(await voz(), 'Erase first!'); assert(await marcado(), 'Se marca el botón de borrar');
  await pulsa('deshacer');
  assert.equal(await voz(), 'Erase first!', 'Queda otro dibujo en medio');
  await pulsa('deshacer');
  assert.equal(await voz(), 'Hold on the hill!', 'Al despejar el camino vuelve la pista'); assert(!await marcado());
  assert(await roca(), 'Y siguiendo la pista se gana');
  // Quien insiste ve la pista igualmente
  await pag.evaluate(() => dedo.entra(0)); await garabatea();
  await pulsa('robot'); await pulsa('robot');
  assert.equal(await voz(), 'Draw on the dots!');

  // Media rampa sobre los puntos: está en su sitio, pero no llega
  await pag.evaluate(() => { dedo.entra(3); const [[a, b]] = juego.nivel(3).sol; for (let k = 0; k < 2; k++) document.getElementById('robot').click(); dedo.pinta([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]); dedo.pasa(12); });
  assert.equal(await voz(), 'Erase first!', 'Avisa si la línea se queda corta');

  // La espera: sin prisa, sin caídas, y siempre arranca
  const dino = () => pag.evaluate(() => juego.dino().map(x => +x.toFixed(2))), salida = i => pag.evaluate(i => juego.nivel(i).tito, i);
  const pasa = s => pag.evaluate(s => dedo.pasa(s), s), linea = (i, k) => pag.evaluate(([i, k]) => dedo.pinta(juego.nivel(i).sol[k]), [i, k]);
  await pag.evaluate(() => dedo.entra(4)); await pasa(1);
  assert.notDeepEqual(await dino(), await salida(4), 'Sin pista, el dino rueda como siempre');
  await pulsa('robot'); await pasa(.4);
  assert.notDeepEqual(await dino(), await salida(4), 'Con la pista en palabras, también');
  await pulsa('robot'); await pulsa('robot'); await pasa(60);
  assert.deepEqual(await dino(), await salida(4), 'Con los puntos a la vista espera un minuto, o lo que haga falta');
  assert.equal(await voz(), 'Draw on the dots!');
  await linea(4, 0); await pasa(20);
  assert.deepEqual(await dino(), await salida(4), 'Hay dos líneas de puntos y solo una dibujada'); assert.equal(await voz(), 'Draw on the dots!', 'Tardar no es equivocarse');
  await pulsa('otra'); await pulsa('deshacer'); await pasa(5);
  assert.deepEqual(await dino(), await salida(4), 'Tras deshacer un reinicio sigue esperando');
  await linea(4, 1); await pasa(1);
  assert.notDeepEqual(await dino(), await salida(4), 'Con las dos, sale');
  await pulsa('deshacer'); await pasa(3);
  assert.deepEqual(await dino(), await salida(4), 'Si borra una, vuelve a esperar');
  await linea(4, 1); await pag.evaluate(() => dedo.pasa(25, dedo.gana));
  assert(await pag.evaluate(() => dedo.gana()));
  // Pulsar el robot otra vez no estropea una carrera buena, aunque la línea esté torcida
  await pag.evaluate(() => { dedo.entra(1); const robot = document.getElementById('robot'); robot.click(); robot.click(); dedo.pinta([[4.2, 6.2], [10.8, 7.1]]); dedo.pasa(1); });
  const lejos = await dino(); await pulsa('robot'); await pasa(.1);
  assert((await dino())[0] >= lejos[0], 'No retrocede');
  // Líneas torcidas que parecen buenas: tras dos caídas o 25 s, el robot lo dice. A medio hacer, no
  const torcida = (i, [dx, dy], s) => pag.evaluate(([i, dx, dy, s]) => {
    dedo.entra(i); const {sol} = juego.nivel(i); for (let k = 0; k <= sol.length; k++) document.getElementById('robot').click();
    for (const s of sol) { dedo.pinta(s.map(([x, y]) => [x + dx, y + dy])); dedo.pasa(.5); }
    dedo.pasa(s, () => dedo.gana() || dedo.voz() === 'Erase first!'); return dedo.voz();
  }, [i, dx, dy, s]);
  assert.equal(await torcida(39, [.4, 0], 18), 'Erase first!', 'Cae una y otra vez');
  assert.equal(await torcida(27, [0, -.4], 35), 'Erase first!', 'Se queda meciéndose');
  await pag.evaluate(() => { dedo.entra(4); document.getElementById('robot').click(); dedo.pinta(juego.nivel(4).sol[0]); dedo.pasa(40); });
  assert.notEqual(await voz(), 'Erase first!', 'Con una línea buena de dos, falta dibujar, no borrar');
  // Un garabato que pasa por buena línea: si borrar lo que estorba no basta, la segunda vez hay que borrarlo todo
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
  assert.deepEqual(quedan, [1, 0], 'El segundo aviso pide borrar todo');
  // Hielo que se rompe, gelatina, agua y burbujas: reiniciar y deshacer no los estropea
  const perdidos = await pag.evaluate(() => {
    const mal = [];
    for (let i = juego.universo2; i < juego.n; i++) {
      const {sol, rueda} = juego.nivel(i); if (!rueda) continue;
      dedo.entra(i); for (let k = 0; k <= sol.length; k++) document.getElementById('robot').click();
      for (const s of sol) { dedo.pinta(s); dedo.pasa(.5); }
      document.getElementById('otra').click(); dedo.pasa(1.5); document.getElementById('deshacer').click(); dedo.pasa(25, dedo.gana);
      if (!dedo.gana()) mal.push(i + 1);
    }
    return mal;
  });
  assert.deepEqual(perdidos, [], 'Tras deshacer un reinicio se puede ganar');
  // Donde el dino no rueda solo, al borrar vuelve a la salida: si no, corta la línea siguiente
  await pag.evaluate(() => { dedo.entra(13); for (let k = 0; k < 3; k++) document.getElementById('robot').click(); dedo.pinta(juego.nivel(13).sol[1]); dedo.pasa(1.2); });
  assert.notDeepEqual(await dino(), await salida(13), 'El palo lo empuja');
  await pulsa('deshacer'); assert.deepEqual(await dino(), await salida(13), 'Al borrar vuelve');
  // Un solo trazo largo sobre dos líneas de puntos basta
  await pag.evaluate(() => { dedo.entra(8); for (let k = 0; k < 3; k++) document.getElementById('robot').click(); const [a, b] = juego.nivel(8).sol; dedo.pinta([...a, ...b]); dedo.pasa(1); });
  assert.notDeepEqual(await dino(), await salida(8), 'Sale con un trazo que pasa por las dos');

  // Reiniciar sin querer: Deshacer devuelve la partida tal como estaba
  const foto = () => pag.evaluate(() => { dedo.pasa(.05); return document.getElementById('lienzo').toDataURL(); });
  await pag.evaluate(() => dedo.entra(0)); await garabatea(); await pag.evaluate(() => dedo.pasa(4));
  const antes = await foto();
  await pulsa('otra'); await pulsa('otra'); // dos toques seguidos
  assert.equal(await trazos(), 0); assert.notEqual(await foto(), antes);
  await pulsa('deshacer');
  assert.equal(await trazos(), 2); assert.equal(await foto(), antes, 'Vuelve el mismo dibujo, en el mismo sitio');
  await pulsa('deshacer');
  assert.equal(await trazos(), 1, 'Y se sigue borrando de uno en uno');
  await pulsa('otra'); await pag.evaluate(() => { dedo.pinta([[8, 3], [10, 3]]); });
  await pulsa('deshacer'); await pulsa('deshacer');
  assert.equal(await trazos(), 0, 'Tras un trazo nuevo ya no vuelve lo anterior');
  await garabatea(); await pulsa('otra'); await pag.evaluate(() => dedo.entra(1)); await pulsa('deshacer');
  assert.equal(await trazos(), 0, 'Ni pasa a otro nivel');

  // Lo que se pide para el oro es lo que se dibuja
  for (const [i, texto] of [[0, '1 rock for gold!'], [1, '1 line for gold!'], [7, '1 line, 1 rock for gold!'], [4, '2 lines for gold!']]) {
    await pag.evaluate(i => { dedo.entra(i); juego.probar(i, 0, [[[15.2, 2.2], [15.9, 2.2]], ...juego.nivel(i).sol]); dedo.pasa(3); }, i);
    assert.equal(await pag.textContent('#fp'), texto);
  }
  // Ningún texto usa una palabra con dos sentidos, y la cabecera cabe en una fila
  for (const viewport of [{width: 640, height: 360}, {width: 859, height: 395}, {width: 1280, height: 800}]) {
    await pag.setViewportSize(viewport);
    const mal = await pag.evaluate(() => {
      const filas = [], alto = () => document.querySelector('header').getBoundingClientRect().height, v = document.getElementById('voz'); v.textContent = 'Hi';
      const una = alto();
      for (let i = 0; i < juego.n; i++) for (const t of [juego.nivel(i).di, juego.nivel(i).pi, 'Erase first!', 'Draw on the dots!']) { v.textContent = t; if (alto() > una || /dots/i.test(t) && t !== 'Draw on the dots!' || /shh/i.test(t)) filas.push(t); }
      return filas;
    });
    assert.deepEqual(mal, [], `Textos en ${viewport.width}x${viewport.height}`);
  }
  console.log(`Atascos provocados: ${atascos}. Sin aviso: ${fallos.filter(f => f.endsWith('no avisa')).length}`);
} finally {
  await nav.close();
}
fallos.push(...errores);
console.log(fallos.length ? fallos.join('\n') : 'Ayudas correctas');
process.exitCode = fallos.length ? 1 : 0;
