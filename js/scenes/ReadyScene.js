/* ESCENA 00 — ¿ESTÁS LISTO?
   Lo primero que ve Juan al escanear el código: oscuridad, humo, y el
   isologotipo de Imperium que se dibuja trazo a trazo. Después, la pregunta.
   El botón es también el primer gesto: habilita el sonido y el permiso de
   movimiento que usa la cerradura. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.ready;
const ISO = 'assets/brand/isotipo-carmesi.svg';
const WORD = 'assets/brand/imperium-logotipo-nuevo.svg';

export class ReadyScene {
  announce = `${T.name} ${T.question}`;

  mount() {
    const root = el(`
      <section aria-labelledby="ready-q">
        <canvas class="ready__smoke" aria-hidden="true"></canvas>
        <div class="ready">
          <div class="ready__logo" role="img" aria-label="${e(T.logo)}"></div>
          <div class="ready__ask">
            <p class="ready__name" aria-hidden="true">${[...T.name].map((c, i) => `<span style="--i:${i}">${e(c)}</span>`).join('')}</p>
            <h1 class="ready__q" id="ready-q"><span class="sr-only">${e(T.name)} </span>${e(T.question)}</h1>
            <button class="ready__cta" type="button" disabled>
              <span>${e(T.cta)}</span>
            </button>
            ${hint('sound', e(T.sound), 'ready__sound')}
          </div>
        </div>
      </section>`);
    this.logo = root.querySelector('.ready__logo');
    this.btn = root.querySelector('.ready__cta');
    this.btn.addEventListener('click', () => this._go());
    // Un toque en cualquier lado adelanta la animación hasta la pregunta.
    root.addEventListener('click', (ev) => {
      audio.unlock();
      if (!ev.target.closest('.ready__cta') && !this._asked) { audio.play('tap'); this._ask(true); }
    });
    return root;
  }

  async _svg(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
    svg.removeAttribute('width'); svg.removeAttribute('height');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    return svg;
  }

  /** Isotipo (el yelmo) arriba y el logotipo nuevo abajo: cada uno se dibuja a su turno. */
  async _loadLogo() {
    try {
      const [iso, word] = await Promise.all([this._svg(ISO), this._svg(WORD)]);
      iso.classList.add('lg-iso');
      word.classList.add('lg-word');
      iso.querySelectorAll('path').forEach((p) => p.classList.add('iso'));
      const paths = [...word.querySelectorAll('path')];
      paths.forEach((p, i) => {
        // la última es «DESIGN STUDIO»: letra chica, aparece con un fundido
        p.classList.add(i === paths.length - 1 ? 'tag' : 'word');
        p.style.setProperty('--i', i);
      });
      [...iso.querySelectorAll('path'), ...paths].forEach((p) => {
        p.setAttribute('pathLength', '1');
        p.setAttribute('vector-effect', 'non-scaling-stroke');
      });
      this.logo.replaceChildren(document.importNode(iso, true), document.importNode(word, true));
    } catch (err) {
      console.warn('[imperium] logo', err);
      this.logo.replaceChildren(el(`<p class="ready__wordmark">IMPERIUM</p>`));
    }
  }

  async enter() {
    const root = this.root;
    const reduced = reducedMotion();
    this.smoke = new Smoke2D(root.querySelector('.ready__smoke'), {
      reduced,
      rate: 3.2,
      source: (w, h) => (Math.random() < 0.7
        ? { x: w * (0.05 + Math.random() * 0.9), y: h * (1.0 + Math.random() * 0.1) }
        : { x: w * (0.3 + Math.random() * 0.4), y: h * (0.55 + Math.random() * 0.2) }),
    });
    this.smoke.prime(10);
    this.smoke.start();
    await this._loadLogo();
    if (!this.root) return;
    await wait(60);
    root.classList.add('is-in');
    if (reduced) { root.classList.add('is-drawn'); return this._ask(true); }
    // 1) el yelmo se dibuja, 2) se llena de carmesí, 3) aparece la palabra
    await wait(3400);
    if (!this.root || this._asked) return;
    root.classList.add('is-drawn');
    this.smoke.burst(14, (w, h) => ({ x: w * (0.4 + Math.random() * 0.2), y: h * 0.42 }));
    await wait(2200);
    if (this.root && !this._asked) this._ask();
  }

  async _ask(fast = false) {
    if (this._asked || !this.root) return;
    this._asked = true;
    const root = this.root;
    root.classList.add('is-drawn', 'is-asking');
    audio.play('whisper');
    if (fast) root.classList.add('is-fast');
    await wait(fast ? 500 : 2400);
    if (!this.root) return;
    this.btn.disabled = false;
    root.classList.add('is-ready');
    audio.play('tick');
  }

  async _go() {
    if (this._went) return;
    this._went = true;
    audio.unlock();
    askMotionPermission();
    audio.play('ready');
    haptic([18, 50, 30]);
    this.btn.disabled = true;
    this.root.classList.add('is-go');
    this.smoke?.burst(34, (w, h) => ({ x: w * (0.15 + Math.random() * 0.7), y: h * (0.35 + Math.random() * 0.5) }));
    await wait(reducedMotion() ? 300 : 1500);
    this.manager.next();
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(reducedMotion() ? 200 : 900);
  }

  destroy() {
    this.smoke?.dispose();
    this.smoke = null;
  }
}
