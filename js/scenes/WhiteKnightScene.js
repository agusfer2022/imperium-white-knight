/* Escena 05 · THE WHITE KNIGHT
   La reliquia aparece en la oscuridad: se encienden los focos, la figura
   (todavía vinilo blanco sin pintar) recibe su pintura de abajo hacia arriba
   y queda para girarla con el dedo. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, reducedMotion, haptic } from '../core/utils.js';
import { iso } from '../core/icons.js';

const T = TEXT.knight;

const dragIcon = `<svg class="knight__dragicon" viewBox="0 0 64 20" aria-hidden="true">
  <path d="M6 10h52" stroke-dasharray="2 4"/><path d="M12 5l-6 5 6 5M52 5l6 5-6 5"/>
  <circle cx="32" cy="10" r="4.2"/></svg>`;

export class WhiteKnightScene {
  constructor() {
    this.announce = `${T.title}. ${T.line1}`;
  }

  /** Empieza a bajar Three.js y la figura mientras Juan lee la carta. */
  preload() {
    this._mod ||= import('../three/KnightStage.js').catch((e) => {
      console.warn('[imperium] no se pudo cargar el módulo 3D', e);
      return null;
    });
    return this._mod;
  }

  mount() {
    const root = el(`
      <section class="knight" aria-labelledby="knight-title">
        <div class="knight__vitrine">
          <div class="knight__beam" aria-hidden="true"></div>
          <div class="knight__gl"></div>
          <p class="knight__loading annot" aria-live="polite">${T.loading}</p>
        </div>

        <div class="knight__hint" aria-hidden="true">${dragIcon}<span>${T.hint}</span></div>

        <div class="knight__plaque">
          <div class="knight__tag"><span class="knight__tagnum">${T.tag}</span>${iso('knight__iso')}</div>
          <h2 class="knight__title" id="knight-title">${T.title}</h2>
          <p class="knight__l1">${T.line1}</p>
          <p class="knight__l2">${T.line2}</p>
          <div class="knight__actions">
            <button class="stamp-btn stamp-btn--bone knight__cta" type="button" tabindex="-1">
              <span class="stamp-btn__ink">${T.cta}</span>
            </button>
            <button class="stamp-btn knight__open" type="button" tabindex="-1">
              <span class="stamp-btn__ink">${T.open}</span>
            </button>
          </div>
        </div>
        <p class="annot knight__tapnote" aria-hidden="true">${T.openNote}</p>
      </section>`);
    this.root = root;
    this.gl = root.querySelector('.knight__gl');
    this.cta = root.querySelector('.knight__cta');
    this.cta.addEventListener('click', () => this.close());
    this.openBtn = root.querySelector('.knight__open');
    this.openBtn.addEventListener('click', () => this._open());
    return root;
  }

  async enter() {
    const reduced = reducedMotion();
    const root = this.root;
    await wait(60);
    root.classList.add('is-in');

    let stage = null;
    try {
      const mod = await this.preload();
      if (!mod || !mod.webglAvailable()) throw new Error('WebGL no disponible');
      stage = new mod.KnightStage(this.gl, {
        reduced,
        label: `${T.title}: figura 3D. Arrastrá para girarla.`,
        onInteract: () => this._interacted(),
        onTap: () => this._open(),
        // bolas de Navidad que chocan: vidrio entre ellas, golpe seco contra el cofre
        onBump: (k, kind) => {
          const now = performance.now();
          if (now - (this._lastBump || 0) < 70) return;
          this._lastBump = now;
          audio.play(kind === 'wood' ? 'woodtap' : 'glass');
          if (k > 0.4) haptic(6);
        },
        // Alto que ocupan la indicación y la placa: la figura se encuadra por encima.
        reserveBottom: () => {
          const hint = this.root?.querySelector('.knight__hint');
          if (!hint) return 0;
          return this.root.getBoundingClientRect().bottom - hint.getBoundingClientRect().top + 6;
        },
      });
      this.stage = stage;
      stage.showPrimer();
      await stage.load();
      if (!this.root) { stage.dispose(); return; } // la escena ya se fue
      stage.start();
    } catch (e) {
      console.warn('[imperium] la reliquia 3D no está disponible:', e);
      stage?.dispose?.();
      this.stage = null;
      this._fallback();
    }

    root.classList.add('is-loaded');
    // Las frases de la desintegración todavía flotan: un respiro en la oscuridad.
    await wait(1300);
    if (!this.root) return;

    if (this.stage?.mode === 'chest') {
      // El cofre aparece cerrado; Juan lo abre.
      root.classList.add('is-lighting', 'is-chest');
      await this.stage.lightUp();
      if (!this.root) return;
      root.classList.add('is-lit', 'is-closed');
      this.openBtn.tabIndex = 0;
      this.stage.releaseIntroYaw();
      // Si no se anima, el cofre golpea un par de veces para llamarlo.
      this._knock = setInterval(() => { if (!this._opening) { this.stage?.knock(); audio.play('tap'); } }, 5200);
      await new Promise((r) => { this._opened = r; });
      if (!this.root) return;
    } else if (this.stage) {
      root.classList.add('is-lighting');
      await this.stage.lightUp();
      root.classList.add('is-lit');
      audio.play('reveal');
      haptic([10, 40, 18]);
      await this.stage.revealPaint(reduced ? 200 : 2800);
      this.stage.releaseIntroYaw();
    } else {
      audio.play('reveal');
    }

    root.classList.add('is-revealed');
    await wait(1400);
    root.classList.add('is-ready');
    this.cta.tabIndex = 0;
  }

  /** Abrir el cofre (toque sobre el cofre o el botón). */
  async _open() {
    if (!this.root?.classList.contains('is-closed') || this._opening) return;
    this._opening = true;
    clearInterval(this._knock);
    this.openBtn.tabIndex = -1;
    this.root.classList.remove('is-closed');
    this.root.classList.add('is-opening');
    audio.play('unlock');
    setTimeout(() => audio.play('creak'), 120);
    setTimeout(() => audio.play('smoke'), 520);
    haptic([12, 50, 20]);
    setTimeout(() => audio.play('reveal'), 600);
    await this.stage.openChest();
    this._opened?.();
  }

  _interacted() {
    if (this._dragged) return;
    this._dragged = true;
    this.root?.classList.add('has-dragged');
  }

  _fallback() {
    this.root.classList.add('is-fallback');
    this.gl.replaceChildren(el(`
      <div class="knight__fallback paper">
        ${iso('knight__fallbackiso', '#FF133A')}
        <p class="knight__fallbacktitle">${T.fallbackTitle}</p>
        <p class="annot">${T.fallbackBody}</p>
      </div>`));
  }

  async close() {
    if (!this.root?.classList.contains('is-ready') || this._closing) return;
    this._closing = true;
    this.cta.classList.add('is-pressed');
    audio.play('stamp');
    haptic(14);
    await wait(420);
    this.manager.next();
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(1100);
  }

  destroy() {
    clearInterval(this._knock);
    this._opened?.();
    this.stage?.dispose();
    this.stage = null;
    this.root = null;
  }
}
