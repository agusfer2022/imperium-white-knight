/* Escena 06 · THE FINAL MESSAGE
   Silencio. Llega un telegrama del Imperio para Maru (se escribe letra por letra),
   lo sella URGENTE, y el archivo se cierra con tres líneas y la firma del Caballero Negro. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, escapeHTML as e, haptic, reducedMotion, emberButton } from '../core/utils.js';
import { iso } from '../core/icons.js';

const T = TEXT.final;
const CPS = 62; // ms por letra en el teletipo

export class FinalScene {
  constructor() {
    this.announce = [...T.call, ...T.close, T.signature].join(' ');
  }

  mount() {
    const rows = T.call.map((s, i) => `
      <p class="tg__row" data-row="${i}">
        <span class="tg__txt">${[...s].map((c) => `<span class="tg__ch">${c === ' ' ? '&nbsp;' : e(c)}</span>`).join('')}</span><span class="tg__stop">STOP</span>
      </p>`).join('');
    const lines = T.close.map((s, i) => `<span class="final__line final__line--${i}" style="--i:${i}">${e(s)}</span>`).join('');

    const root = el(`
      <section class="final" aria-label="Mensaje final">
        <div class="final__pause" aria-hidden="true"><span class="ember"></span></div>
        <figure class="final__art" aria-hidden="true"><img src="assets/final/caballero-negro.webp" alt="" decoding="async"></figure>
        <div class="final__col">
          <div class="final__tgwrap">
          <p class="final__incoming" aria-hidden="true"><span class="ember"></span>${e(T.incoming)}<span class="ember"></span></p>
          <article class="tg parchment" aria-hidden="true">
            <header class="tg__head">
              <span class="tg__brand">${iso('tg__iso')}${e(T.tgTitle)}</span>
              <span class="tg__num">${e(T.tgNum)}</span>
            </header>
            <p class="tg__to"><b>${e(T.tgToLabel)}</b> ${e(T.tgTo)}</p>
            <div class="tg__body">${rows}</div>
            <footer class="tg__foot"><span>${e(T.tgFrom)}</span><span>25 · XII</span></footer>
            <span class="stamp tg__stamp">${e(T.tgStamp)}</span>
          </article>
          </div>

          <div class="final__close">
            <span class="statues__rule final__orn" aria-hidden="true"><i></i></span>
            <p class="final__lines">${lines}</p>
            <div class="final__signoff">
              <span class="final__by">${e(T.by)}</span>
              <p class="final__sig"><span>${e(T.signature)}</span></p>
              <div class="wax wax--sm final__seal" aria-hidden="true">${iso('', '#a8071f')}</div>
            </div>
            <a class="ember-btn final__wa" href="https://wa.me/${T.waPhone}?text=${encodeURIComponent(T.waText)}" target="_blank" rel="noopener" tabindex="-1">
              <span class="ember-btn__shine" aria-hidden="true"></span>
              <span class="ember-btn__tx"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.6c0 4.4-3.8 8-8.4 8-1.4 0-2.8-.3-4-1L3.5 20l1.3-3.8A7.7 7.7 0 0 1 3.2 11.6C3.2 7.2 7 3.6 11.6 3.6S20 7.2 20 11.6z"/><path d="M8.6 10.2h6M8.6 13.2h4"/></svg>${e(T.wa)}</span>
            </a>
            <p class="final__end">${e(T.end)}</p>
          </div>
        </div>
      </section>`);
    this.tg = root.querySelector('.final__tgwrap');
    this.close = root.querySelector('.final__close');
    return root;
  }

  async enter() {
    const root = this.root;
    const rm = reducedMotion();
    // Pausa: sólo la brasa en la oscuridad.
    root.classList.add('is-in');
    await wait(rm ? 400 : 2400);
    if (!this.root) return;

    // El telegrama entra centrado en la pantalla…
    this._centerCard();
    root.classList.add('is-call');
    audio.play('unfold');
    haptic(10);
    await wait(rm ? 100 : 1100);

    // …y el teletipo escribe cada renglón.
    for (const row of root.querySelectorAll('.tg__row')) {
      if (!this.root) return;
      await this._typeRow(row, rm);
      await wait(rm ? 50 : 420);
    }
    if (!this.root) return;
    root.classList.add('is-stamped');
    audio.play('stamp');
    haptic([16, 30, 10]);
    await wait(rm ? 100 : 1800);
    if (!this.root) return;

    // El telegrama se va; aparece el Caballero Negro, arrodillado, y el cierre del archivo.
    root.classList.add('is-tg-out');
    await wait(rm ? 100 : 900);
    if (!this.root) return;
    this.tg.hidden = true;
    root.classList.add('is-close');
    audio.play('close');
    await wait(rm ? 200 : 3400);
    if (!this.root) return;
    root.classList.add('is-signed');
    audio.play('quill');
    await wait(rm ? 50 : 1500);
    if (!this.root) return;
    audio.play('stamp');
    haptic(12);
    const wa = root.querySelector('.final__wa');
    wa.tabIndex = 0;
    emberButton(wa); // el golpe de metal al tocarlo
  }

  /** Escribe un renglón letra por letra, con una tecla de teletipo por letra. */
  async _typeRow(row, rm) {
    row.classList.add('is-on');
    const chars = row.querySelectorAll('.tg__ch');
    if (rm) {
      chars.forEach((c) => c.classList.add('is-on'));
    } else {
      for (const c of chars) {
        if (!this.root) return;
        c.classList.add('is-on');
        audio.play('type');
        await wait(CPS + (c.textContent === '.' ? 90 : 0));
      }
    }
    row.classList.add('is-done');
    audio.play('tap');
  }

  _centerCard() {
    const gap = parseFloat(getComputedStyle(this.close).marginTop) || 0;
    const shift = (this.close.offsetHeight + gap) / 2;
    this.tg.style.transform = `translateY(${shift}px)`;
  }

  async leave() {}

  destroy() { this.root = null; }
}
