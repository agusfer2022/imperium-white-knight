/* El reloj de Navidad: antes de la hora, Juan sólo ve un contador antiguo.
   Agus entra igual con su llave (?llave=…): queda recordada en ese teléfono.
   ?dev también pasa (para revisar escenas). ?reloj muestra el reloj aunque tengas la llave. */
import { TEXT } from '../content.js';
import { audio } from './AudioController.js';

export const UNLOCK_AT = new Date('2026-12-25T00:00:00-03:00');   // Navidad, 00:00 de Argentina
const KEY = 'caballeronegro';
const STORE = 'imperium-llave';

export function gateOpen(params) {
  if (params.get('llave') === KEY) {
    try { localStorage.setItem(STORE, '1'); } catch (e) { /* modo privado */ }
    // la llave no queda a la vista en la dirección
    const u = new URL(location.href); u.searchParams.delete('llave'); history.replaceState(null, '', u.href);
    return true;
  }
  if (params.has('reloj')) return false;
  if (Date.now() >= UNLOCK_AT.getTime()) return true;
  if (params.has('dev')) return true;
  try { return localStorage.getItem(STORE) === '1'; } catch (e) { return false; }
}

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/* el cuadrante antiguo detrás del casco: números romanos, marcas de minutos y una aguja que salta cada segundo */
function dial() {
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const a = i * 6, long = i % 5 === 0;
    return `<line x1="0" y1="${long ? -186 : -190}" x2="0" y2="-198" transform="rotate(${a})" stroke-width="${long ? 2.2 : 1}"/>`;
  }).join('');
  const nums = ROMAN.map((r, i) => {
    const a = (i * 30 - 90) * Math.PI / 180;
    return `<text x="${(Math.cos(a) * 166).toFixed(1)}" y="${(Math.sin(a) * 166).toFixed(1)}">${r}</text>`;
  }).join('');
  return `<svg class="gate__dial" viewBox="-210 -210 420 420" aria-hidden="true">
    <circle r="204" class="gate__ring"/><circle r="182" class="gate__ring gate__ring--in"/>
    <g class="gate__ticks">${ticks}</g><g class="gate__nums">${nums}</g>
    <g class="gate__hand"><line x1="0" y1="24" x2="0" y2="-178"/><path d="M0 -190 l-5 14 h10z"/></g>
  </svg>`;
}

/* el Caballero Negro en 3D (el mismo de la bienvenida): mira hacia el dedo, parpadea y cada tanto ladea la cabeza */
async function knight(el) {
  const host = el.querySelector('.gate__knight');
  try {
    const mod = await import('../three/BlackKnightStage.js');
    if (!mod.webglAvailable()) throw new Error('sin WebGL');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const st = new mod.BlackKnightStage(host, { reduced, label: 'El Caballero Negro te mira desde el reloj.', fogRate: 2.4, fogFront: 0.45, fogMax: 140, fogPeak: 1.6, shade: 0.32 });
    await st.load();
    if (!el.isConnected) { st.dispose(); return null; }
    st.setShot({ yaw: 0, pitch: 0.02, zoom: 0.66, sx: 0, sy: -0.04 }, { instant: true });
    // en el reloj, la luz que lo ilumina es roja y más baja: todo más oscuro y en rojos (los ojos siguen brillando)
    st.renderer.toneMappingExposure = 0.62;
    st.scene.environmentIntensity = 0.12;
    st.scene.traverse((o) => {
      if (o.isSpotLight && o.color.g > 0.8) { o.color.set('#ff4636'); o.intensity *= 0.45; }
      if (o.isHemisphereLight) o.intensity *= 0.5;
    });
    // ráfagas de humo que cruzan cada tanto
    const gusts = setInterval(() => { if (!el.isConnected) return clearInterval(gusts); st.gust(undefined, 0.9); }, 7000);
    setTimeout(() => st.gust(undefined, 0.9), 1200);
    st.idle = 1;
    st.onGesture = (n) => audio.play(n === 'laugh' ? 'laugh' : 'armor');
    st.start();
    el.classList.add('is-loaded');
    const look = (ev) => {
      const r = host.getBoundingClientRect();
      st.setLook(((ev.clientX - r.left) / r.width) * 2 - 1, 1 - ((ev.clientY - r.top) / r.height) * 2);
    };
    el.addEventListener('pointermove', look);
    el.addEventListener('pointerdown', look);
    return st;
  } catch (err) {
    // sin 3D: el casco pintado
    host.innerHTML = '<img src="assets/welcome/caballero-negro-casco.webp" alt="" draggable="false">';
    host.classList.add('is-flat');
    return null;
  }
}

/** Muestra el reloj y resuelve cuando llega a cero. */
export function showGate() {
  const T = TEXT.gate;
  document.body.classList.add('is-gated');
  const el = document.createElement('section');
  el.className = 'gate';
  el.innerHTML = `
    <div class="gate__top">
      ${dial()}
      <div class="gate__knight"></div>
    </div>
    <div class="gate__body">
      <h1 class="gate__title">${T.title}</h1>
      <p class="gate__lead">${T.lead}</p>
      <div class="gate__clock" role="timer" aria-live="off">
        ${['d', 'h', 'm', 's'].map((u) => `<span class="gate__unit"><span class="gate__val" data-u="${u}"></span><small>${T.units[u]}</small></span>`).join('<i class="gate__sep" aria-hidden="true">◆</i>')}
      </div>
      <p class="gate__foot">${T.foot}</p>
      <button class="gate__sound" type="button">${T.sound}</button>
    </div>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  const stage = knight(el);
  const cells = Object.fromEntries([...el.querySelectorAll('[data-u]')].map((b) => [b.dataset.u, b]));
  const hand = el.querySelector('.gate__hand');
  const soundBtn = el.querySelector('.gate__sound');
  const pad = (n) => String(n).padStart(2, '0');
  // cada número que cambia se desvanece (sube y se borra) y el nuevo aparece desde la niebla
  const set = (u, txt, first) => {
    const box = cells[u];
    const cur = box.lastElementChild;
    if (cur && cur.textContent === txt) return;
    const b = document.createElement('b');
    b.textContent = txt;
    if (!first) b.className = 'is-in';
    box.append(b);
    if (cur) { cur.classList.remove('is-in'); cur.classList.add('is-out'); setTimeout(() => cur.remove(), 900); }
  };
  // el sonido sólo puede arrancar con un toque (regla de los navegadores)
  const paintSound = () => { soundBtn.hidden = audio.ready && audio.ctx?.state === 'running'; };
  // tocar sólo habilita el sonido: el tic-tac sigue solo, al ritmo del reloj (sin un tic extra)
  const wake = () => { audio.unlock(); setTimeout(paintSound, 300); };
  el.addEventListener('click', wake);
  let n = 0, lastMin = null, ang = null, lastS = null;
  return new Promise((resolve) => {
    const tick = (first) => {
      const ms = Math.max(0, UNLOCK_AT.getTime() - Date.now());
      const s = Math.floor(ms / 1000);
      const v = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
      for (const u in v) set(u, pad(v[u]), first);
      if (ang === null) ang = (60 - v.s) % 60 * 6;
      else if (v.s !== lastS) ang += 6;   // siempre hacia adelante, también al dar la vuelta
      lastS = v.s;
      hand.style.transform = `rotate(${ang}deg)`;
      if (!first) {
        audio.play('clock', { tock: (n++ & 1) === 1 });
        if (lastMin !== null && lastMin !== v.m) audio.play('clockbell');
      }
      lastMin = v.m;
      paintSound();
      if (ms > 0) return;
      clearInterval(iv);
      stage.then((st) => st?.dispose?.());
      audio.play('clockbell'); audio.play('sector');
      el.classList.add('is-opening');
      setTimeout(() => { el.remove(); document.body.classList.remove('is-gated'); resolve(); }, 1800);
    };
    // alineado al cambio de segundo del reloj real
    let iv = 0;
    tick(true);
    setTimeout(() => { tick(); iv = setInterval(tick, 1000); }, 1000 - (Date.now() % 1000));
  });
}
