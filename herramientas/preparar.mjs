// Turns web/index.html into a 100% offline version inside the Android assets.
import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs';
import {transformSync} from 'esbuild';

const DEST = 'android/app/src/main/assets';
mkdirSync(DEST, {recursive: true});
let s = readFileSync('web/index.html', 'utf8');
const cambia = (a, b) => {
  if (s.split(a).length !== 2) throw new Error(`Expected exactly once: ${a}`);
  s = s.replace(a, () => b);
};

// The policy shown in the game comes from docs/PRIVACY.md and its translations. No links: the game does not open web pages.
const politica = md => md.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\[([^\]]+)\]\(https?:\/\/([^)]+)\)/g, '$1 ($2)').replace(/&lt;https?:\/\/(.+?)&gt;/g, '$1')
  .replace(/\*\*(.+?)\*\*/gs, '<b>$1</b>').replace(/`(.+?)`/g, '$1')
  .trim().split(/\n\s*\n/).slice(1).map(p => // without the title: the header already shows it
    p.startsWith('## ') ? `<h3>${p.slice(3)}</h3>`
    : p.startsWith('- ') ? `<ul>${p.slice(2).split('\n- ').map(x => `<li>${x}</li>`).join('')}</ul>`
    : `<p>${p.replace(/\n(?=<b>)/g, '<br>')}</p>`).join('\n');

const letra = [600, 800].map(p => {
  const f = readFileSync(`node_modules/@fontsource/grandstander/files/grandstander-latin-${p}-normal.woff2`).toString('base64');
  return `@font-face{font-family:Grandstander;font-weight:${p};src:url(data:font/woff2;base64,${f}) format('woff2')}`;
}).join('');
s = s.replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]*>/, () => `<style>${letra}</style>`);
s = s.replace(/<meta name="claude:search"[^>]*>\n/, '');
cambia('https://cdn.jsdelivr.net/npm/planck@1.0.0/dist/planck.min.js', 'planck.min.js');
cambia('No internet. Ask a grown-up.', 'Oops! Ask a grown-up.');
cambia('See docs/PRIVACY.md', [['en', ''], ['es', '.es'], ['ca', '.ca']].map(([l, x]) => // the game shows the one in its language
  `<div lang="${l}"${l === 'en' ? '' : ' hidden'}>${politica(readFileSync(`docs/PRIVACY${x}.md`, 'utf8'))}</div>`).join('\n'));
s = s.replaceAll('inset:0;', 'top:0;right:0;bottom:0;left:0;');

// Compatibility with old WebViews
const relleno = `if(!Array.prototype.at)Array.prototype.at=function(i){return this[i<0?this.length+i:i]};
if(!Array.prototype.findLast)Array.prototype.findLast=function(f){for(var i=this.length-1;i>=0;i--)if(f(this[i]))return this[i]};
if(!CanvasRenderingContext2D.prototype.roundRect)CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){this.moveTo(x+r,y);this.arcTo(x+w,y,x+w,y+h,r);this.arcTo(x+w,y+h,x,y+h,r);this.arcTo(x,y+h,x,y,r);this.arcTo(x,y,x+w,y,r);this.closePath()};
`;
const i = s.lastIndexOf('<script>') + 8, j = s.lastIndexOf('</script>');
s = s.slice(0, i) + relleno + transformSync(s.slice(i, j), {target: 'chrome64', charset: 'utf8'}).code + s.slice(j);

const fuera = s.match(/https?:\/\/[^"' )]+/g);
if (fuera) throw new Error('External addresses left: ' + fuera.join(', '));
writeFileSync(`${DEST}/index.html`, s);
// On file:// JavaScript cannot read an .ogg: it goes in base64 inside a script
writeFileSync(`${DEST}/musica.js`, `window.MUSICA='${readFileSync('web/musica.ogg').toString('base64')}'`);
copyFileSync('node_modules/planck/dist/planck.min.js', `${DEST}/planck.min.js`);
copyFileSync('node_modules/planck/LICENSE.txt', `${DEST}/planck-LICENSE.txt`);
copyFileSync('node_modules/@fontsource/grandstander/LICENSE', `${DEST}/font-LICENSE.txt`);
console.log('Assets ready in', DEST);
