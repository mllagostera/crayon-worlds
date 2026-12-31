// Sends the listing (texts from docs/PLAY_STORE*.md and images from docs/ficha) to Google Play through its official API.
// Usage: PLAY_SERVICE_ACCOUNT='<json>' node herramientas/play.mjs [publicar]
// Without "publicar" it is a dry run: Google validates the changes and then they are discarded.
import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {createHash, createSign} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const APP = 'com.vansid.crayonworlds';
export const IDIOMAS = {'en-US': 'en', 'en-GB': 'en', 'es-ES': 'es', ca: 'ca'}; // Play language: language of the texts and screenshots
const API = 'https://androidpublisher.googleapis.com', RUTA = `/androidpublisher/v3/applications/${APP}/edits`;
const TOKEN = 'https://oauth2.googleapis.com/token';

export function textos(lang = 'en', file = `docs/PLAY_STORE${lang === 'en' ? '' : '.' + lang}.md`, md = readFileSync(file, 'utf8')) {
  const lee = (nombre, max) => {
    const t = md.match(new RegExp(`^${nombre} \\(maximum ${max}\\):\\s*\`\`\`\\n([\\s\\S]*?)\\n\`\`\``, 'm'))?.[1];
    if (!t) throw new Error(`Cannot find "${nombre}" in ${file}`);
    if ([...t].length > max) throw new Error(`${file}: "${nombre}" has ${[...t].length} characters and the maximum is ${max}`);
    return t;
  };
  return {title: lee('Name', 30), shortDescription: lee('Short description', 80), fullDescription: lee('Full description', 4000)};
}

export function imagenes(lang = 'en', d = 'docs/ficha') {
  const s = lang === 'en' ? d : `${d}/${lang}`; // the icon and the feature graphic have no text to translate
  const capturas = c => {
    const f = existsSync(`${s}/${c}`) ? readdirSync(`${s}/${c}`).filter(f => f.endsWith('.png')).sort() : [];
    if (f.length < 2 || f.length > 8) throw new Error(`${s}/${c} has ${f.length} screenshots and Play asks for 2 to 8. Run herramientas/ficha.mjs`);
    return f.map(f => `${s}/${c}/${f}`);
  };
  return {icon: [`${d}/icono-512.png`], featureGraphic: [`${d}/destacada-1024x500.png`],
    phoneScreenshots: capturas('movil'), sevenInchScreenshots: capturas('tablet-7'), tenInchScreenshots: capturas('tablet-10')};
}

async function entra(cuenta, pide) {
  const b = o => Buffer.from(JSON.stringify(o)).toString('base64url'), ya = Math.floor(Date.now() / 1000);
  const cuerpo = `${b({alg: 'RS256', typ: 'JWT'})}.${b({iss: cuenta.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud: TOKEN, iat: ya, exp: ya + 3600})}`;
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(cuenta.private_key, 'base64url');
  const r = await pide(TOKEN, {method: 'POST', body: new URLSearchParams({grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cuerpo}.${firma}`})});
  if (!r.ok) throw new Error(`Google does not accept the service account (${r.status}): ${await r.text()}`);
  return (await r.json()).access_token;
}

// listings: {Play language: {ficha: texts, fotos: images}}
export const listings = () => Object.fromEntries(Object.entries(IDIOMAS).map(([play, lang]) => [play, {ficha: textos(lang), fotos: imagenes(lang)}]));

export async function sincroniza({cuenta, listings, publica = false, pide = fetch, di = console.log}) {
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
    for (const [idioma, {ficha, fotos}] of Object.entries(listings)) {
      const lista = `${edicion}/listings/${idioma}`, antes = await llama('GET', lista, {vacio: true});
      const distintos = Object.keys(ficha).filter(k => (antes[k] ?? '').trim() !== ficha[k]);
      if (distintos.length) {
        await llama('PUT', lista, {json: {...antes, ...ficha, language: idioma}});
        cambios++; di(`${idioma}, texts: ${distintos.join(', ')}`);
      }
      for (const [tipo, archivos] of Object.entries(fotos)) {
        const png = archivos.map(f => readFileSync(f)), hay = (await llama('GET', `${lista}/${tipo}`, {vacio: true})).images ?? [];
        if (hay.map(i => i.sha256).join() === png.map(p => createHash('sha256').update(p).digest('hex')).join()) continue;
        if (hay.length) await llama('DELETE', `${lista}/${tipo}`);
        for (const p of png) await llama('POST', `/upload${lista}/${tipo}?uploadType=media`, {png: p}); // one at a time, to keep their order
        cambios++; di(`${idioma}, images: ${tipo} (${hay.length} before, ${png.length} now)`);
      }
    }
    if (!cambios) return di('The listing is already up to date.'), 0;
    await llama('POST', `${edicion}:validate`);
    if (publica) {
      // If something is already under review, fail instead of cancelling it (which is what Google would do by default)
      await llama('POST', `${edicion}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW`);
      hecho = true;
    }
    di(publica ? 'Sent to Google Play.' : 'Dry run passed: Google accepts the changes. Nothing has been published.');
    return cambios;
  } finally {
    if (!hecho) await llama('DELETE', edicion).catch(e => di(`Could not discard the edit: ${e.message}`));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const modo = process.argv[2];
    if (modo && modo !== 'publicar') throw new Error(`Unknown mode "${modo}". Use "publicar" or nothing`);
    if (!process.env.PLAY_SERVICE_ACCOUNT) throw new Error('PLAY_SERVICE_ACCOUNT is missing: see "Connect to Google Play" in docs/DEVELOPMENT.md');
    let cuenta;
    try { cuenta = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT); } catch { throw new Error('PLAY_SERVICE_ACCOUNT is not valid JSON'); }
    await sincroniza({cuenta, listings: listings(), publica: modo === 'publicar'});
  } catch (e) { console.error(e.message); process.exit(1); }
}
