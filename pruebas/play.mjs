// Checks the listing upload against a simulated Google Play API. It does not use the network.
import assert from 'node:assert/strict';
import {createHash, createVerify, generateKeyPairSync} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {IDIOMAS, sincroniza, textos} from '../herramientas/play.mjs';

const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
const cuenta = {client_email: 'test@example.com', private_key: privateKey.export({type: 'pkcs8', format: 'pem'})};
const TODOS = Object.keys(IDIOMAS), fichas = Object.fromEntries(TODOS.map(i => [i, textos(IDIOMAS[i])])), fotos = {icon: ['docs/ficha/icono-512.png'], phoneScreenshots: ['docs/ficha/destacada-1024x500.png', 'docs/ficha/icono-512.png']};
const listings = Object.fromEntries(TODOS.map(i => [i, {ficha: fichas[i], fotos}]));
const sha = f => createHash('sha256').update(readFileSync(f)).digest('hex');

async function envia({publica, remoto = {}, falla} = {}) {
  const visto = [], subidas = [];
  const pide = async (url, {method, body}) => {
    const u = new URL(url), r = (o, status = 200) => new Response(o === undefined ? null : JSON.stringify(o), {status});
    if (u.host === 'oauth2.googleapis.com') {
      const [a, b, c] = body.get('assertion').split('.');
      assert(createVerify('RSA-SHA256').update(`${a}.${b}`).verify(publicKey, c, 'base64url'), 'signature');
      return r({access_token: 'x'});
    }
    const p = u.pathname.replace(/^(\/upload)?\/androidpublisher\/v3\/applications\/com\.vansid\.crayonworlds\/edits/, '$1');
    visto.push(`${method} ${p}`);
    if (falla && p.includes(falla)) return r({error: 'no'}, 403);
    if (p === '') return r({id: '7'});
    if (p.endsWith(':commit')) assert.equal(u.searchParams.get('changesInReviewBehavior'), 'ERROR_IF_IN_REVIEW');
    if (p.startsWith('/upload')) subidas.push(createHash('sha256').update(body).digest('hex'));
    if (method === 'GET') { const t = p.split('/').pop(), o = TODOS.includes(t) ? remoto.fichas?.[t] : remoto[t] && {images: remoto[t]}; return o ? r(o) : r({}, 404); }
    if (method === 'DELETE') return new Response(null, {status: 204});
    return r({});
  };
  let error; const cambios = await sincroniza({cuenta, listings, publica, pide, di() {}}).catch(e => { error = e; });
  return {visto, subidas, cambios, error, fin: visto.at(-1), publicado: visto.some(v => v.endsWith(':commit'))};
}

let r = await envia();
assert.equal(r.cambios, 12, 'texts, icon and screenshots in the four listings');
assert.deepEqual(TODOS, ['en-US', 'en-GB', 'es-ES', 'ca']); assert.equal(new Set(TODOS.map(i => fichas[i].fullDescription)).size, 3, 'each language has its own text');
for (const i of TODOS) assert(r.visto.includes(`PUT /7/listings/${i}`), i);
assert(!r.publicado, 'the dry run does not publish'); assert(r.visto.includes('POST /7:validate')); assert.equal(r.fin, 'DELETE /7');
r = await envia({publica: true});
assert.equal(r.fin, 'POST /7:commit'); assert.deepEqual(r.subidas, TODOS.flatMap(() => [...fotos.icon, ...fotos.phoneScreenshots]).map(sha), 'image order');
const igual = {fichas, icon: fotos.icon.map(f => ({sha256: sha(f)})), phoneScreenshots: fotos.phoneScreenshots.map(f => ({sha256: sha(f)}))};
r = await envia({publica: true, remoto: igual});
assert.equal(r.cambios, 0); assert(!r.publicado, 'without changes it does not publish'); assert.equal(r.fin, 'DELETE /7');
r = await envia({publica: true, remoto: {...igual, icon: [{sha256: 'old'}]}});
assert.equal(r.cambios, 4); for (const i of TODOS) assert(r.visto.includes(`DELETE /7/listings/${i}/icon`), i); assert(r.publicado);
r = await envia({publica: true, falla: ':validate'});
assert.match(r.error.message, /403/); assert(!r.publicado); assert.equal(r.fin, 'DELETE /7');
assert.throws(() => textos('en', 'docs/PLAY_STORE.md', readFileSync('docs/PLAY_STORE.md', 'utf8').replace(fichas['en-US'].shortDescription, 'x'.repeat(81))), /81 characters/);
console.log('Google Play listing: texts within limits and upload correct (simulated API)');
