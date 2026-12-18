import { audio } from './AudioController.js';
/* Utilidades compartidas: tiempos, movimiento reducido, háptica, DOM. */

export const reducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export const wait = (ms) => new Promise((r) => setTimeout(r, reducedMotion() ? Math.min(ms, 250) : ms));

/** Vibración opcional: nunca es la única señal de nada. */
export function haptic(pattern = 12) {
  try {
    // Sin un gesto previo el navegador la bloquea (y lo reporta en consola).
    if (navigator.vibrate && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate(pattern);
  } catch (e) { /* sin háptica, sin problema */ }
}

/** iPhone pide permiso para leer la inclinación y los sacudones, y sólo dentro de un toque.
    En Android y en escritorio no hace falta: se resuelve sola. Si el pedido falla (por
    ejemplo, porque no venía de un toque), se vuelve a intentar en el próximo toque. */
let motionAsked = null;
export function askMotionPermission() {
  if (motionAsked) return motionAsked;
  const reqs = [globalThis.DeviceOrientationEvent, globalThis.DeviceMotionEvent]
    .filter((E) => typeof E?.requestPermission === 'function');
  if (!reqs.length) return (motionAsked = Promise.resolve(['granted']));
  // fuera de un toque iPhone lo rechaza sin preguntar: no gastar el pedido
  if (navigator.userActivation && !navigator.userActivation.isActive) return Promise.resolve(['pending']);
  const p = Promise.all(reqs.map((E) => E.requestPermission().catch(() => 'error')));
  motionAsked = p;
  p.then((r) => { if (r.some((x) => x !== 'granted')) motionAsked = null; });
  return p;
}

/** Crear un elemento a partir de HTML. */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const escapeHTML = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Espera a que termine una animación/transición CSS (con tope de seguridad). */
export function settle(node, ms) {
  return new Promise((resolve) => {
    let done = false;
    const end = () => { if (!done) { done = true; resolve(); } };
    node.addEventListener('animationend', end, { once: true });
    node.addEventListener('transitionend', end, { once: true });
    setTimeout(end, reducedMotion() ? 50 : ms);
  });
}

/** Generador pseudoaleatorio con semilla: los bordes del papel son siempre los mismos. */
export function rng(seed = 13) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** clip-path de borde irregular (papel cortado/rasgado a mano) para un elemento. */
export function deckleEdge(width, height, { seed = 7, step = 18, amp = 2.6, corner = 3 } = {}) {
  const r = rng(seed);
  const j = () => (r() - 0.5) * 2 * amp;
  const pts = [];
  const pushEdge = (x0, y0, x1, y1, inX, inY) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(2, Math.round(len / step));
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const d = Math.abs(j()) + (r() < 0.06 ? amp * 1.6 : 0);
      pts.push([x0 + (x1 - x0) * k + inX * d, y0 + (y1 - y0) * k + inY * d]);
    }
  };
  pushEdge(corner, 0, width - corner, 0, 0, 1);
  pushEdge(width, corner, width, height - corner, -1, 0);
  pushEdge(width - corner, height, corner, height, 0, -1);
  pushEdge(0, height - corner, 0, corner, 1, 0);
  return `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
}

/** Botón de brasa: la luz sigue al dedo / al mouse y el toque lo hace destellar. */
export function emberButton(btn, { sfx = 'button' } = {}) {
  if (!btn || btn._ember) return btn;
  btn._ember = true;
  const at = (ev) => {
    const r = btn.getBoundingClientRect();
    btn.style.setProperty('--mx', `${(((ev.clientX - r.left) / r.width) * 100).toFixed(1)}%`);
    btn.style.setProperty('--my', `${(((ev.clientY - r.top) / r.height) * 100).toFixed(1)}%`);
  };
  btn.addEventListener('pointermove', at);
  btn.addEventListener('pointerleave', () => { btn.style.removeProperty('--mx'); btn.style.removeProperty('--my'); });
  btn.addEventListener('pointerdown', (ev) => {
    if (btn.disabled) return;
    at(ev);
    btn.classList.remove('is-pressed');
    void btn.offsetWidth;
    btn.classList.add('is-pressed');
  });
  // el golpe de metal (después de los demás manejadores: así el sonido ya está habilitado)
  if (sfx) btn.addEventListener('click', () => { if (!btn.disabled) setTimeout(() => audio.play(sfx), 0); });
  btn.addEventListener('animationend', (ev) => { if (ev.animationName === 'emberPress') btn.classList.remove('is-pressed'); });
  return btn;
}
