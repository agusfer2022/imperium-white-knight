/* El reloj de Navidad: antes de la hora, Juan sólo ve una cuenta regresiva misteriosa.
   Agus entra igual con su llave (?llave=…): queda recordada en ese teléfono.
   ?dev también pasa (para revisar escenas). ?reloj muestra el reloj aunque tengas la llave. */
import { TEXT } from '../content.js';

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

/** Muestra el reloj y resuelve cuando llega a cero. */
export function showGate() {
  const T = TEXT.gate;
  document.body.classList.add('is-gated');
  const el = document.createElement('section');
  el.className = 'gate';
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `
    <div class="gate__helm" aria-hidden="true"><img src="assets/welcome/caballero-negro-casco.webp" alt="" draggable="false"><i></i><i></i></div>
    <div class="gate__body">
      <p class="gate__kicker">${T.kicker}</p>
      <h1 class="gate__title">${T.title}</h1>
      <p class="gate__lead">${T.lead}</p>
      <div class="gate__clock" role="timer">
        ${['d', 'h', 'm', 's'].map((u) => `<span class="gate__unit"><b data-u="${u}">00</b><small>${T.units[u]}</small></span>`).join('<i class="gate__sep">:</i>')}
      </div>
      <p class="gate__foot">${T.foot}</p>
    </div>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('is-on'));
  const cells = Object.fromEntries([...el.querySelectorAll('[data-u]')].map((b) => [b.dataset.u, b]));
  const pad = (n) => String(n).padStart(2, '0');
  return new Promise((resolve) => {
    const tick = () => {
      const ms = Math.max(0, UNLOCK_AT.getTime() - Date.now());
      const s = Math.floor(ms / 1000);
      const v = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
      for (const u in v) if (cells[u].textContent !== pad(v[u])) cells[u].textContent = pad(v[u]);
      if (ms > 0) return;
      clearInterval(iv);
      el.classList.add('is-opening');
      setTimeout(() => { el.remove(); document.body.classList.remove('is-gated'); resolve(); }, 1800);
    };
    const iv = setInterval(tick, 1000);
    tick();
  });
}
