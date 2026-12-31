// Lleva la ficha (textos de docs/PLAY_STORE.md e imágenes de docs/ficha) a Google Play con su API oficial.
// Uso: PLAY_SERVICE_ACCOUNT='<json>' node herramientas/play.mjs [publicar]
// Sin «publicar» es un ensayo: Google valida los cambios y después se descartan.
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {createHash, createSign} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const APP = 'com.vansid.crayonworlds', IDIOMAS = ['en-US', 'en-GB']; // los dos llevan los mismos textos e imágenes
const API = 'https://androidpublisher.googleapis.com', RUTA = `/androidpublisher/v3/applications/${APP}/edits`;
const TOKEN = 'https://oauth2.googleapis.com/token';

export function textos(md = readFileSync('docs/PLAY_STORE.md', 'utf8')) {
  const lee = (nombre, max) => {
    const t = md.match(new RegExp(`^${nombre} \\(máximo ${max}\\):\\s*\`\`\`\\n([\\s\\S]*?)\\n\`\`\``, 'm'))?.[1];
    if (!t) throw new Error(`No encuentro «${nombre}» en docs/PLAY_STORE.md`);
    if ([...t].length > max) throw new Error(`«${nombre}» tiene ${[...t].length} caracteres y el máximo es ${max}`);
    return t;
  };
  return {title: lee('Nombre', 30), shortDescription: lee('Descripción breve', 80), fullDescription: lee('Descripción completa', 4000)};
}

export function imagenes(d = 'docs/ficha') {
  const capturas = c => {
    const f = existsSync(`${d}/${c}`) ? readdirSync(`${d}/${c}`).filter(f => f.endsWith('.png')).sort() : [];
    if (f.length < 2 || f.length > 8) throw new Error(`${d}/${c} tiene ${f.length} capturas y Play pide de 2 a 8. Ejecuta herramientas/ficha.mjs`);
    return f.map(f => `${d}/${c}/${f}`);
  };
  return {icon: [`${d}/icono-512.png`], featureGraphic: [`${d}/destacada-1024x500.png`],
    phoneScreenshots: capturas('movil'), sevenInchScreenshots: capturas('tablet-7'), tenInchScreenshots: capturas('tablet-10')};
}

async function entra(cuenta, pide) {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), ya = Math.floor(Date.now() / 1000);
  const cuerpo = `${b({alg: 'RS256', typ: 'JWT'})}.${b({iss: cuenta.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: TOKEN, iat: ya, exp: ya + 3600})}`;
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(cuenta.private_key, 'base64url');
  const r = await pide(TOKEN, {method: 'POST', body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cuerpo}.${firma}`})});
  if (!r.ok) throw new Error(`Google no acepta la cuenta de servicio (${r.status}): ${await r.text()}`);
  return (await r.json()).access_token;
}

export async function sincroniza({cuenta, ficha, fotos, publica = false, pide = fetch, di = console.log}) {
  const token = await entra(cuenta, pide);
  const llama = async (method, ruta, {json, png, vacio} = {}) => {
    const r = await pide(API + ruta, {method, body: png ?? (json && JSON.stringify(json)),
      headers: {authorization: `Bearer ${token}`, ...((png || json) && {'content-type': png ? 'image/png' : 'application/json'})}});
    if (vacio && r.status === 404) return {};
    const t = await r.text();
    if (!r.ok) throw new Error(`${method} ${ruta.split('?')[0]} (${r.status}): ${t}`);
    return t ? JSON.parse(t) : {};
  };
  const {id} = await llama('POST', RUTA, {json: {}}), edicion = `${RUTA}/${id}`;
  let cambios = 0, hecho = false;
  try {
    for (const idioma of IDIOMAS) {
      const lista = `${edicion}/listings/${idioma}`, antes = await llama('GET', lista, {vacio: true});
      const distintos = Object.keys(ficha).filter(k => (antes[k] ?? '').trim() !== ficha[k]);
      if (distintos.length) {
        await llama('PUT', lista, {json: {...antes, ...ficha, language: idioma}});
        cambios++; di(`${idioma}, textos: ${distintos.join(', ')}`);
      }
      for (const [tipo, archivos] of Object.entries(fotos)) {
        const png = archivos.map(f => readFileSync(f)), hay = (await llama('GET', `${lista}/${tipo}`, {vacio: true})).images ?? [];
        if (hay.map(i => i.sha256).join() === png.map(p => createHash('sha256').update(p).digest('hex')).join()) continue;
        if (hay.length) await llama('DELETE', `${lista}/${tipo}`);
        for (const p of png) await llama('POST', `/upload${lista}/${tipo}?uploadType=media`, {png: p}); // de una en una: así conservan el orden
        cambios++; di(`${idioma}, imágenes: ${tipo} (${hay.length} antes, ${png.length} ahora)`);
      }
    }
    if (!cambios) return di('La ficha ya está al día.'), 0;
    await llama('POST', `${edicion}:validate`);
    if (publica) {
      // Si ya hay algo en revisión, falla en vez de cancelarlo (que es lo que haría Google por defecto)
      await llama('POST', `${edicion}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW`);
      hecho = true;
    }
    di(publica ? 'Enviado a Google Play.' : 'Ensayo correcto: Google acepta los cambios. No se ha publicado nada.');
    return cambios;
  } finally {
    if (!hecho) await llama('DELETE', edicion).catch(e => di(`No se pudo descartar la edición: ${e.message}`));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const modo = process.argv[2];
    if (modo && modo !== 'publicar') throw new Error(`No conozco «${modo}». Usa «publicar» o nada`);
    if (!process.env.PLAY_SERVICE_ACCOUNT) throw new Error('Falta PLAY_SERVICE_ACCOUNT: mira «Conexión con Google Play» en README.md');
    let cuenta;
    try { cuenta = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT); } catch { throw new Error('PLAY_SERVICE_ACCOUNT no es un JSON válido'); }
    await sincroniza({cuenta, ficha: textos(), fotos: imagenes(), publica: modo === 'publicar'});
  } catch (e) { console.error(e.message); process.exit(1); }
}
