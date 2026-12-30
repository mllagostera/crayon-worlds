// Reloj de mentira: cada fotograma dura lo mismo en cualquier ordenador, también en las animaciones de CSS
export function reloj() {
  localStorage.setItem('dino-nombre', '');
  let t = 0, cola = [];
  const real = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => cola.push(f);
  performance.now = () => t;
  window.tic = ms => { t += ms; const c = cola; cola = []; for (const f of c) f(t); return t; };
  window.avanza = async ms => {
    for (const a of document.getAnimations()) {
      if (a.playState === 'running') a.pause();
      const c = (+a.currentTime || 0) + ms;
      if (c >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = c;
    }
    tic(ms); await new Promise(real);
  };
}
