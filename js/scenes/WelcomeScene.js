/* ESCENA DE BIENVENIDA — EL CABALLERO NEGRO
   Lo primero al escanear el código: el Caballero Negro (Agus) en primer plano,
   con humo que sale del casco y ojos de humo rojo brillante. Al inclinar el
   teléfono (o con el dedo, o el mouse) te sigue con la mirada. Habla, y Juan
   acepta el enigma: ese toque también habilita el sonido y el permiso de movimiento. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.welcome;
const POSTER = 'assets/welcome/caballero-negro.webp';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Una línea con cada palabra en su span (aparecen de a una); **x** queda destacada. */
const words = (line, i0) => {
  let i = i0;
  const html = line.split(/(\*\*[^*]+\*\*)/).map((chunk) => {
    const hot = chunk.startsWith('**');
    const txt = hot ? chunk.slice(2, -2) : chunk;
    return txt.split(/(\s+)/).map((w) => (/^\s+$/.test(w) || !w ? w
      : `<span class="w${hot ? ' w--hot' : ''}" style="--i:${i++}">${e(w)}</span>`)).join('');
  }).join('');
  return { html, next: i };
};

export class WelcomeScene {
  announce = `${T.from}. ${T.lines.join(' ').replace(/\*\*/g, '')}`;

  preload() {
    this._mod ||= import('../three/BlackKnightStage.js').catch((err) => {
      console.warn('[imperium] no se pudo cargar el módulo 3D', err);
      return null;
    });
    return this._mod;
  }

  mount() {
    let n = 0;
    const lines = T.lines.map((l, k) => {
      const w = words(l, n);
      n = w.next + 2; // una pausa entre frases
      return `<p class="welcome__line welcome__line--${k}">${w.html}</p>`;
    }).join('');
    this._words = n;
    // iPhone/iPad: la inclinación recién funciona después de un toque (permiso de movimiento)
    const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const touch = matchMedia('(pointer: coarse)').matches;
    const tilt = ios ? T.tiltTouch : touch ? T.tilt : T.tiltDesk;
    const root = el(`
      <section aria-labelledby="welcome-from">
        <canvas class="welcome__smoke" aria-hidden="true"></canvas>
        <div class="welcome">
          <div class="welcome__gl">
            <img class="welcome__poster" src="${POSTER}" alt="" decoding="async">
          </div>
          <div class="welcome__talk">
            <p class="welcome__from" id="welcome-from"><i class="ember" aria-hidden="true"></i>${e(T.from)}</p>
            <div class="welcome__lines">${lines}</div>
            <button class="stamp-btn welcome__cta" type="button" disabled><span class="stamp-btn__ink">${e(T.cta)}</span></button>
            ${hint('tilt', e(tilt), 'welcome__tilt')}
          </div>
        </div>
      </section>`);
    this.gl = root.querySelector('.welcome__gl');
    this.cta = root.querySelector('.welcome__cta');
    this.cta.addEventListener('click', () => this._accept());
    // En iPhone el permiso de movimiento sólo se pide dentro de un toque: el primero sirve.
    const ask = () => { audio.unlock(); askMotionPermission(); };
    root.addEventListener('touchend', ask, { passive: true });
    root.addEventListener('click', (ev) => {
      ask();
      // un toque fuera del botón adelanta el texto
      if (!ev.target.closest('.welcome__cta') && !this.root?.classList.contains('is-said')) this._sayAll();
    });
    return root;
  }

  async enter() {
    const root = this.root;
    const reduced = reducedMotion();
    this.reduced = reduced;
    this.smoke = new Smoke2D(root.querySelector('.welcome__smoke'), {
      reduced,
      rate: 2.6,
      intensity: 1.2,
      source: (w, h) => ({ x: w * (0.1 + Math.random() * 0.8), y: h * (0.28 + Math.random() * 0.4) }),
    });
    this.smoke.prime(10);
    this.smoke.start();
    this._bindLook();
    await wait(40);
    root.classList.add('is-in');
    this._say();
    try {
      const mod = await this.preload();
      if (!mod || !mod.webglAvailable()) throw new Error('WebGL no disponible');
      const stage = new mod.BlackKnightStage(this.gl, { reduced, label: T.label });
      this.stage = stage;
      await stage.load();
      if (!this.root) { stage.dispose(); return; }
      stage.start();
      root.classList.add('is-loaded');
    } catch (err) {
      console.warn('[imperium] el Caballero Negro 3D no está disponible:', err);
      this.stage?.dispose?.();
      this.stage = null;
      root.classList.add('is-fallback');
    }
  }

  /** El texto aparece palabra por palabra; después, el botón. */
  async _say() {
    const ms = this.reduced ? 0 : 95 * this._words + 900;
    this._sayT = setTimeout(() => this._sayAll(), ms);
  }

  _sayAll() {
    clearTimeout(this._sayT);
    const r = this.root;
    if (!r || r.classList.contains('is-said')) return;
    r.classList.add('is-said');
    this.cta.disabled = false;
  }

  /** La mirada: inclinación del teléfono, y si no hay sensores, el dedo o el mouse. */
  _bindLook() {
    let base = null, hasTilt = false;
    const onOrient = (ev) => {
      if (ev.beta == null || ev.gamma == null) return;
      if (!hasTilt) {
        hasTilt = true;
        const tx = this.root?.querySelector('.welcome__tilt .hint__tx');
        if (tx) tx.textContent = T.tilt;
      }
      const b = clamp(ev.beta, -90, 90), g = clamp(ev.gamma, -90, 90);
      if (!base) base = { b, g };
      // el centro se acomoda despacio a cómo sostiene el teléfono
      base.b += (b - base.b) * 0.004;
      base.g += (g - base.g) * 0.004;
      // inclinar el teléfono a la derecha = el que mira queda a la izquierda
      this.stage?.setLook(-(g - base.g) / 25, (b - base.b) / 30);
    };
    const onPointer = (ev) => {
      if (hasTilt && ev.pointerType !== 'mouse') return;
      const x = ev.clientX / innerWidth * 2 - 1, y = 1 - ev.clientY / innerHeight * 2;
      this.stage?.setLook(x * 0.9, y * 0.6);
    };
    addEventListener('deviceorientation', onOrient);
    addEventListener('pointermove', onPointer);
    addEventListener('pointerdown', onPointer);
    this._unbindLook = () => {
      removeEventListener('deviceorientation', onOrient);
      removeEventListener('pointermove', onPointer);
      removeEventListener('pointerdown', onPointer);
    };
  }

  async _accept() {
    if (this._went) return;
    this._went = true;
    audio.unlock();
    askMotionPermission();
    audio.play('enter');
    haptic([20, 40, 30]);
    this.cta.disabled = true;
    this.stage?.ignite();
    this.root?.classList.add('is-go');
    this.smoke?.burst(18, (w, h) => ({ x: w * (0.3 + Math.random() * 0.4), y: h * (0.25 + Math.random() * 0.2) }));
    await wait(this.reduced ? 200 : 1300);
    if (this.root) this.manager.next();
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(this.reduced ? 200 : 900);
  }

  destroy() {
    clearTimeout(this._sayT);
    this._unbindLook?.();
    this.smoke?.dispose();
    this.smoke = null;
    this.stage?.dispose();
    this.stage = null;
  }
}
