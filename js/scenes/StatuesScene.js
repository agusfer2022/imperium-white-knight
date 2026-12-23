/* ESCENA 01 — LOS GUARDIANES
   Al escanear el código, Juan llega a un panteón: tres bustos de Imperium.
   Dos están enteros (bronce y acero). El del centro, de mármol, está roto
   y sus pedazos quedaron en el piso: hay que levantarlos y devolverlos a su
   lugar. Cuando el guardián vuelve a estar entero, se abre la cerradura (02). */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission, emberButton } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.statues;
const ORDER = ['maskL', 'maskR', 'crownL', 'crownR'];
// los botones mezclan los 4 pedazos buenos con 3 trampa (que no encajan): así no se resuelve de memoria
const CHIPS = ['fakeB', 'maskR', 'crownL', 'fakeA', 'maskL', 'fakeC', 'crownR'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export class StatuesScene {
  announce = `${T.title}. ${T.subtitle}`;

  preload() {
    this._mod ||= import('../three/StatueStage.js').catch((err) => {
      console.warn('[imperium] no se pudo cargar el módulo 3D', err);
      return null;
    });
    return this._mod;
  }

  mount() {
    const chips = CHIPS.map((n, i) => `
      <li><button class="frag" type="button" disabled data-piece="${n}" aria-label="${e(`${T.place} ${T.piece} ${ROMAN[i]}`)}">
        <span class="frag__num" aria-hidden="true">${ROMAN[i]}</span>
      </button></li>`).join('');
    const root = el(`
      <section aria-labelledby="statues-title" aria-describedby="statues-kbd">
        <canvas class="statues__smoke" aria-hidden="true"></canvas>
        <div class="statues">
          <header class="statues__head">
            <p class="statues__tx"><i class="ember" aria-hidden="true"></i>${e(T.transmission)} <span>· 25 · XII</span></p>
            <h1 class="statues__title" id="statues-title">${e(T.title)}</h1>
            <span class="statues__rule" aria-hidden="true"><i></i></span>
            <p class="statues__sub">${e(T.subtitle)}</p>
          </header>
          <div class="statues__gl">
            <p class="statues__loading annot" aria-live="polite">${e(T.loading)}</p>
          </div>
          <footer class="statues__foot">
            ${hint('drag', e(T.hint), 'statues__hint')}
            <p class="annot annot--red statues__done" aria-hidden="true">${e(T.done)}</p>
            <p class="annot annot--red statues__reject" aria-hidden="true">${e(T.reject)}</p>
            <div class="statues__pieces">
              <p class="statues__count" aria-hidden="true">${e(T.count(0, ORDER.length))}</p>
              <ol class="statues__frags" aria-label="${e(T.fragments)}">${chips}</ol>
            </div>
            <button class="ember-btn statues__next" type="button" tabindex="-1"><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(T.next)}</span></button>
          </footer>
        </div>
        <p class="sr-only" id="statues-kbd">${e(T.kbd)}</p>
        <p class="sr-only statues__status" aria-live="polite"></p>
      </section>`);
    this.gl = root.querySelector('.statues__gl');
    this.nextBtn = emberButton(root.querySelector('.statues__next'));
    this.nextBtn.addEventListener('click', () => {
      if (!this.root?.classList.contains('is-closeup') || this._leaving) return;
      this._leaving = true;
      haptic(12);
      this.manager.next();
    });
    this.status = root.querySelector('.statues__status');
    this.count = root.querySelector('.statues__count');
    this.chips = new Map([...root.querySelectorAll('.frag')].map((b) => [b.dataset.piece, b]));
    this.chips.forEach((b, name) => b.addEventListener('click', () => {
      audio.unlock();
      askMotionPermission();
      if (this.stage?.place(name)) audio.play('grab');
    }));
    // En iPhone el permiso de movimiento (lo usa la cerradura) se pide dentro de un toque.
    const ask = () => { audio.unlock(); askMotionPermission(); };
    root.addEventListener('touchend', ask, { passive: true });
    root.addEventListener('click', ask);
    return root;
  }

  async enter(payload) {
    const root = this.root;
    // ya resuelta (se volvió con las flechas): el guardián aparece entero y no se avanza solo
    this.revisit = !!payload?.revisit;
    // humo detrás de los bustos: el lienzo 3D es transparente y queda por delante
    this.smoke = new Smoke2D(root.querySelector('.statues__smoke'), {
      reduced: reducedMotion(),
      rate: 3.4,
      intensity: 1.15,
      glow: 0.06,
      // humo de ceniza con apenas un tinte cálido (antes era muy rojo)
      tints: { ash: '#7a7470', deep: '#3a2c2d', glow: '#ff7a86' },
      source: (w, h) => ({ x: w * (0.04 + Math.random() * 0.92), y: h * (0.4 + Math.random() * 0.3) }),
    });
    this.smoke.prime(12);
    this.smoke.start();
    await wait(30);
    root.classList.add('is-in');
    try {
      const mod = await this.preload();
      if (!mod || !mod.webglAvailable()) throw new Error('WebGL no disponible');
      const stage = new mod.StatueStage(this.gl, {
        reduced: reducedMotion(),
        label: T.canvasLabel,
        onGrab: () => {
          audio.play('grab');
          haptic(8);
          this.root?.classList.add('has-grabbed');
        },
        onNear: (_, near) => { if (near) { audio.play('near'); haptic([6, 30, 6]); } else audio.play('away'); },
        // piedra que roza el aire mientras se la lleva (más rápido, más sonido)
        onMove: (_, speed) => {
          const now = performance.now();
          if (speed > 0.35 && now - (this._gritT || 0) > Math.max(70, 220 - speed * 60)) {
            this._gritT = now;
            audio.play('grit');
          }
        },
        onDrop: () => {},
        onLand: (_, impact) => audio.play(impact > 1.4 ? 'thud' : 'scrape'),
        onPlace: (name, n, total) => this._placed(name, n, total),
        onReject: (name) => this._rejected(name),
        onTour: (on) => this.root?.classList.toggle('is-touring', on),
        onDive: (on) => { this.root?.classList.toggle('is-diving', on); if (on) audio.play('whoosh'); },
      });
      this.stage = stage;
      await stage.load();
      if (!this.root) { stage.dispose(); return; }
      stage.start();
      root.classList.add('is-loaded');
      this.chips.forEach((b) => { b.disabled = false; });
      if (this.revisit) {
        ['maskL', 'maskR', 'crownL', 'crownR'].forEach((n) => stage.place(n));
      } else {
        // la cámara presenta a los otros dos guardianes antes de volver al caído; después se gira deslizando el fondo
        setTimeout(() => { if (this.stage && !this._done) { audio.play('whisper'); this.stage.tour(); } }, 700);
      }
    } catch (err) {
      console.warn('[imperium] el panteón 3D no está disponible:', err);
      this.stage?.dispose?.();
      this.stage = null;
      this._fallback();
    }
  }

  _placed(name, n, total) {
    const chip = this.chips.get(name);
    chip?.classList.add('is-placed');
    if (chip) { chip.disabled = true; chip.setAttribute('aria-label', `${T.pieces[name]}: ${T.inPlace}`); }
    if (!this.revisit) {
      audio.play('stone');
      setTimeout(() => audio.play('chime'), 60);
      haptic([20, 30, 12]);
    }
    this.status.textContent = n < total ? T.progress(n, total) : T.done;
    if (this.count) {
      this.count.textContent = T.count(n, total);
      this.count.classList.remove('is-tick'); void this.count.offsetWidth; this.count.classList.add('is-tick');
    }
    if (n === total) this._complete();
    else {
      // devolver el foco a un fragmento pendiente si se venía usando el teclado
      const next = [...this.chips.values()].find((b) => !b.disabled);
      if (document.activeElement === chip || document.activeElement?.closest?.('.frag')) next?.focus({ focusVisible: true });
    }
  }

  /** Un pedazo trampa llevado al busto: no encaja (y vuelve al piso). */
  _rejected(name) {
    audio.play('error');
    haptic([30, 40, 30]);
    this.status.textContent = T.reject;
    const chip = this.chips.get(name);
    chip?.classList.remove('is-wrong'); void chip?.offsetWidth; chip?.classList.add('is-wrong');
    const r = this.root;
    if (!r) return;
    r.classList.add('is-rejected');
    clearTimeout(this._rejT);
    this._rejT = setTimeout(() => this.root?.classList.remove('is-rejected'), 2400);
  }

  async _complete() {
    if (this._done) return;
    this._done = true;
    this.root?.classList.add('is-restored');
    audio.play('restore');
    if (!this.revisit) { audio.play('whoosh'); haptic([20, 60, 30, 60, 40]); }
    this.smoke?.burst(22, (w, h) => ({ x: w * (0.3 + Math.random() * 0.4), y: h * (0.45 + Math.random() * 0.2) }));
    await this.stage?.restore();
    if (this.revisit) { setTimeout(() => this.stage?.dive(), 500); return; } // las flechas llevan a donde quiera
    // una vuelta de 360° para verlo entero…
    await this.stage?.showcaseTurn();
    if (!this.root) return;
    // …y la cámara se acerca hasta tenerlo en primer plano. Recién ahí se sigue (con el botón).
    this.root.classList.add('is-zooming');
    audio.play('whoosh');
    await this.stage?.closeUp();
    if (!this.root) return;
    this.root.classList.add('is-closeup');
    this.nextBtn.tabIndex = 0;
    this.nextBtn.focus({ preventScroll: true, focusVisible: false });
  }

  _fallback() {
    this.root.classList.add('is-fallback', 'is-loaded');
    const b = el(`<button class="stamp-btn statues__skip" type="button"><span class="stamp-btn__ink">${e(T.skip)}</span></button>`);
    this.gl.replaceChildren(el(`<p class="statues__fallback annot">${e(T.fallback)}</p>`), b);
    b.addEventListener('click', () => { audio.play('stamp'); this.manager.next(); });
    this.chips.forEach((c) => { c.disabled = true; });
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(900);
  }

  destroy() {
    this.smoke?.dispose();
    this.smoke = null;
    this.stage?.dispose();
    this.stage = null;
  }
}
