/* Escena 06 · THE FINAL MESSAGE
   Silencio. Un telegrama para Maru. Y el cierre del archivo. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, escapeHTML, haptic, reducedMotion } from '../core/utils.js';
import { iso } from '../core/icons.js';

const T = TEXT.final;

export class FinalScene {
  constructor() {
    this.announce = [...T.call, ...T.close, T.signature].join(' ');
  }

  mount() {
    const strips = T.call.map((s, i) => `
      <p class="final__strip final__strip--${i}" style="--n:${[...s].length}">
        <span class="final__typed">${escapeHTML(s)}</span>
      </p>`).join('');
    const lines = T.close.map((s, i) => `<span class="final__line" style="--i:${i}">${escapeHTML(s)}</span>`).join('');

    const root = el(`
      <section class="final" aria-label="Mensaje final">
        <div class="final__pause" aria-hidden="true"><span class="ember"></span></div>
        <div class="final__col">
          <div class="final__call">
            <span class="final__calltag">TELEGRAMA · URGENTE</span>
            ${strips}
          </div>
          <div class="final__close">
            <div class="orn" aria-hidden="true">${iso()}</div>
            <p class="final__lines">${lines}</p>
            <p class="final__sig">
              <span>${escapeHTML(T.signature)}</span>
              <svg class="final__underline" viewBox="0 0 220 18" aria-hidden="true"><path d="M3 12c40-6 92-9 140-7 26 1 50 3 74 6"/></svg>
            </p>
            <div class="wax wax--sm final__seal" aria-hidden="true">${iso('', '#a8071f')}</div>
          </div>
        </div>
      </section>`);
    this.call = root.querySelector('.final__call');
    this.close = root.querySelector('.final__close');
    return root;
  }

  async enter() {
    const root = this.root;
    // Pausa: sólo la brasa en la oscuridad.
    root.classList.add('is-in');
    await wait(2600);
    if (!this.root) return;

    // El telegrama queda centrado; luego sube para dejar lugar al cierre.
    this._centerCall();
    root.classList.add('is-call');
    audio.play('tap');
    haptic(10);
    const strips = root.querySelectorAll('.final__strip');
    strips[0]?.classList.add('is-on');
    this._typeSound(strips[0]);
    await wait(1700);
    if (!this.root) return;
    strips[1]?.classList.add('is-on');
    this._typeSound(strips[1]);
    audio.play('tap');
    haptic(10);
    await wait(4200);
    if (!this.root) return;

    root.classList.add('is-close');
    this.call.style.transform = '';
    audio.play('close');
    await wait(3600);
    root.classList.add('is-signed');
  }

  /** Una tecla de telegrama por cada letra que se escribe (mismo ritmo que la animación). */
  _typeSound(strip) {
    if (!strip || reducedMotion()) return;
    const n = parseInt(getComputedStyle(strip).getPropertyValue('--n'), 10) || 0;
    for (let i = 0; i < n; i++) {
      setTimeout(() => { if (this.root) audio.play('type'); }, 250 + i * 75);
    }
  }

  _centerCall() {
    const gap = parseFloat(getComputedStyle(this.close).marginTop) || 0;
    const shift = (this.close.offsetHeight + gap) / 2;
    this.call.style.transform = `translateY(${shift}px)`;
  }

  async leave() {}

  destroy() { this.root = null; }
}
