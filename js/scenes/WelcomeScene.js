/* ESCENA DE BIENVENIDA — EL CABALLERO NEGRO
   Lo primero al escanear el código: el Caballero Negro (Agus) en primer plano,
   con humo que sale del casco y ojos de humo rojo brillante. Al inclinar el
   teléfono (o con el dedo, o el mouse) te sigue con la mirada. Habla de a una
   frase: cada toque de Juan revela la siguiente, y la cámara gira alrededor del
   caballero (se aleja y vuelve a entrar) para dejar la frase arriba, al costado
   o abajo. Al final Juan acepta el enigma: ese toque también habilita el sonido
   y el permiso de movimiento. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission, emberButton } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.welcome;
const POSTER = 'assets/welcome/caballero-negro-arte.webp';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* Los planos: uno de entrada y uno por frase. yaw/pitch = desde dónde lo ves, zoom = qué tan
   cerca (menos = más cerca), sx/sy = hacia dónde se corre el caballero en la pantalla.
   «at» = dónde aparece la frase (arriba, al costado, abajo). */
const SHOTS = [
  // de entrada: casi sólo los ojos, todo lo demás negro
  { yaw: 0, pitch: 0, zoom: 0.56, sx: 0, sy: -0.16 },
  // al primer toque se aleja despacio y pregunta
  { yaw: 0, pitch: 0.03, zoom: 1.2, sx: 0, sy: 0.14, at: 'say', dur: 6 },
  // siempre de frente (de costado el render se ve raro): sólo cambian la distancia y el encuadre
  { yaw: -0.06, pitch: -0.1, zoom: 0.95, sx: 0, sy: -0.3, at: 'top' },
  // «Lo sé… esto puede ser tétrico»: se acerca de golpe a los ojos, el texto abajo
  { yaw: 0, pitch: 0.02, zoom: 0.7, sx: 0, sy: 0.26, at: 'bottom', dur: 4.2 },
  // «Y puedo dar algo de miedo… espero que te animes»: se aleja un poco, el texto arriba
  { yaw: 0.04, pitch: -0.08, zoom: 1.05, sx: 0, sy: -0.32, at: 'top' },
  { yaw: 0.08, pitch: 0.04, zoom: 1.2, sx: 0.46, sy: 0.04, at: 'side' },
  { yaw: 0, pitch: 0.02, zoom: 0.78, sx: 0, sy: 0.3, at: 'bottom' },
];

/** Lluvia: rayas finas que caen en diagonal (canvas 2D, liviano). Devuelve la función que la para. */
function startRain(cv, reduced) {
  const g = cv.getContext('2d');
  let W = 0, H = 0, raf = 0, dead = false;
  const N = reduced ? 50 : 130;
  const drops = [];
  const size = () => { W = cv.width = Math.round(cv.clientWidth) || 2; H = cv.height = Math.round(cv.clientHeight) || 2; };
  size(); addEventListener('resize', size);
  const spawn = (d, top) => {
    const z = Math.random();             // cerca = más larga, más rápida y más visible
    d.x = Math.random() * (W + 120) - 60; d.y = top ? -30 - Math.random() * 60 : Math.random() * H;
    d.l = 10 + z * 26; d.v = (reduced ? 0.5 : 1) * (700 + z * 900); d.a = 0.1 + z * 0.24; d.w = 0.6 + z * 0.9;
  };
  for (let i = 0; i < N; i++) { const d = {}; spawn(d, false); drops.push(d); }
  const slope = 0.18;
  let last = performance.now();
  const draw = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    g.clearRect(0, 0, W, H);
    g.lineCap = 'round';
    for (const d of drops) {
      d.y += d.v * dt; d.x -= d.v * dt * slope;
      if (d.y - d.l > H) spawn(d, true);
      g.strokeStyle = `rgba(196,206,224,${d.a})`; g.lineWidth = d.w;
      g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * slope, d.y - d.l); g.stroke();
    }
  };
  raf = requestAnimationFrame(draw);
  return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); };
}

/** Una línea con cada palabra en su span (aparecen de a una). **x** = rojo, __x__ = dorado.
    « | » parte la frase en niveles de lectura: ^antetítulo, _bajada, y la principal sin marca. */
const words = (line, i0) => {
  let i = i0;
  const run = (txt) => txt.split(/(\*\*[^*]+\*\*|__[^_]+__)/).map((chunk) => {
    const kind = chunk.startsWith('**') ? ' w--hot' : chunk.startsWith('__') ? ' w--gold' : '';
    const t = kind ? chunk.slice(2, -2) : chunk;
    return t.split(/(\s+)/).map((w) => (/^\s+$/.test(w) || !w ? w
      : `<span class="w${kind}" style="--i:${i++}">${e(w)}</span>`)).join('');
  }).join('');
  const parts = line.split(/\s*\|\s*/);
  const html = parts.length === 1 ? run(line) : parts.map((p) => {
    const lv = p[0] === '^' ? 'kick' : p[0] === '_' ? 'sub' : 'main';
    return `<span class="lv lv--${lv}">${run(lv === 'main' ? p : p.slice(1))}</span>`;
  }).join('');
  return { html, next: i };
};
/** Texto corto con **rojo** y __dorado__ en bold (sin animación). */
const marks = (s) => e(s).replace(/\*\*(.+?)\*\*/g, '<b class="mk mk--hot">$1</b>').replace(/__(.+?)__/g, '<b class="mk mk--gold">$1</b>');

export class WelcomeScene {
  announce = `${T.from}. ${T.lines.flatMap((l) => l.split(/\s*\|\s*/).map((p) => p.replace(/^[\^_]/, ''))).join(' ').replace(/\*\*|__/g, '')}`;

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
      n = 0;
      const at = SHOTS[k + 1]?.at || 'bottom';
      return `<p class="welcome__line welcome__line--${k} welcome__line--${at}">${w.html}</p>`;
    }).join('');
    this.beat = 0;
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
          <div class="welcome__vig" aria-hidden="true"></div>
          <canvas class="welcome__rain" aria-hidden="true"></canvas>
          <div class="welcome__flash" aria-hidden="true"></div>
          <div class="welcome__eyesonly" aria-hidden="true"></div>
          <p class="welcome__from" id="welcome-from"><i class="ember" aria-hidden="true"></i>${e(T.from)}</p>
          <div class="welcome__lines" aria-live="polite">${lines}</div>
          <div class="welcome__gate" role="dialog" aria-modal="true" aria-labelledby="welcome-gate-t">
            <svg class="welcome__phones" viewBox="-6 0 76 64" aria-hidden="true">
              <path d="M12 38v-6a20 20 0 0 1 40 0v6"/>
              <rect x="8" y="36" width="11" height="18" rx="4"/>
              <rect x="45" y="36" width="11" height="18" rx="4"/>
              <path class="welcome__wave welcome__wave--1" d="M3 41c-1.8 3-1.8 6 0 9M61 41c1.8 3 1.8 6 0 9"/>
              <path class="welcome__wave welcome__wave--2" d="M-2 38c-3 5-3 10 0 15M66 38c3 5 3 10 0 15"/>
            </svg>
            <h2 class="welcome__gate-t" id="welcome-gate-t"><span class="welcome__kick">${e(T.gate.kicker)}</span>${e(T.gate.title)}</h2>
            <span class="statues__rule welcome__rule" aria-hidden="true"><i></i></span>
            <p class="welcome__gate-p">${marks(T.gate.text)}</p>
            <button class="ember-btn welcome__enter" type="button"><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(T.gate.cta)}</span></button>
          </div>
          <div class="welcome__talk">
            <button class="ember-btn welcome__cta" type="button" disabled><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(T.cta)}</span></button>
            ${hint('tap', e(touch ? T.tap : T.tapDesk), 'welcome__next')}
            ${hint('tilt', e(tilt), 'welcome__tilt')}
          </div>
        </div>
      </section>`);
    this.gl = root.querySelector('.welcome__gl');
    this.vig = root.querySelector('.welcome__vig');
    this.rainCv = root.querySelector('.welcome__rain');
    this.flashEl = root.querySelector('.welcome__flash');
    this.lineEls = [...root.querySelectorAll('.welcome__line')];
    this.cta = root.querySelector('.welcome__cta');
    emberButton(this.cta);
    // el aviso de auriculares: su botón también habilita el sonido y el permiso de movimiento
    this._gated = true;
    const enter = emberButton(root.querySelector('.welcome__enter'), { sfx: null }); // suena «gate» al abrir
    root.querySelector('.welcome__gate').addEventListener('click', (ev) => {
      ev.stopPropagation();
      audio.unlock();
      askMotionPermission();
      if (ev.target.closest('.welcome__enter')) this._openGate();
    });
    this._enterBtn = enter;
    this.cta.addEventListener('click', () => this._accept());
    // En iPhone el permiso de movimiento sólo se pide dentro de un toque: el primero sirve.
    const ask = () => { audio.unlock(); askMotionPermission(); };
    root.addEventListener('touchend', ask, { passive: true });
    root.addEventListener('click', (ev) => {
      ask();
      // cada toque fuera del botón revela la frase siguiente
      if (!ev.target.closest('.welcome__cta')) this._advance();
    });
    root.addEventListener('keydown', (ev) => {
      if ((ev.key === 'Enter' || ev.key === ' ' || ev.key === 'ArrowRight') && !ev.target.closest('button')) { ev.preventDefault(); this._advance(); }
    });
    root.tabIndex = -1;
    return root;
  }

  async enter() {
    const root = this.root;
    const reduced = reducedMotion();
    this.reduced = reduced;
    this._stopRain = startRain(this.rainCv, reduced);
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
    this._frame(SHOTS[0]);
    setTimeout(() => this._enterBtn?.focus({ preventScroll: true }), 600);
    try {
      const mod = await this.preload();
      if (!mod || !mod.webglAvailable()) throw new Error('WebGL no disponible');
      const stage = new mod.BlackKnightStage(this.gl, { reduced, label: T.label });
      this.stage = stage;
      await stage.load();
      stage.setShot(SHOTS[Math.min(this.beat, SHOTS.length - 1)], { instant: true });
      stage.idle = this.beat ? 1 : 0.12;
      // cada gesto suelto (ladear la cabeza, girar el torso) hace crujir la armadura
      stage.onGesture = (n) => {
        if (n === 'laugh') { audio.play('laugh'); audio.play('rattle'); } else audio.play('armor');
      };
      // gestos: hasta que Juan entra, los ojos están cerrados
      if (this._gated) stage.gesture('sleep');
      else if (!this.beat) this._wakeUp();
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

  /** El viñeteado sigue al caballero cuando se corre a un costado de la pantalla. */
  _frame(shot) {
    if (!this.vig) return;
    // la oscuridad se corre con el caballero
    this.vig.style.transitionDuration = `${shot.dur || 1.6}s`;
    this.vig.style.transform = `translate(${(shot.sx * 25).toFixed(1)}%, ${(-shot.sy * 25).toFixed(1)}%)`;
  }

  /** Juan entra: el aviso se apaga y quedan los ojos en la oscuridad. */
  _openGate() {
    const r = this.root;
    if (!r || !this._gated) return;
    this._gated = false;
    audio.unlock();
    audio.loop('rain', true, { fade: 2.5 });
    this._storm();
    audio.playSoon('gate');   // en el primer toque los sonidos todavía se están bajando
    haptic([14, 30, 14]);
    r.classList.add('is-entered');
    this._wakeUp();
    // entra una primera ráfaga de viento con humo
    this._windT = setTimeout(() => this._gust(0.8), this.reduced ? 0 : 500);
    this._lastTap = performance.now();
    // si no toca, a los pocos segundos aparece «tocá la pantalla»
    this._nudgeT = setTimeout(() => this.root?.classList.add('is-nudge'), this.reduced ? 0 : 3200);
  }

  /** Abre los ojos despacio y, al rato, sonríe (entrecierra los ojos y ladea la cabeza). */
  _wakeUp() {
    const st = this.stage;
    if (!st || this._woke) return;
    this._woke = true;
    clearTimeout(this._gestT);
    this._gestT = setTimeout(() => {
      this.stage?.gesture('wake');
      audio.play('armor');
      this._gestT = setTimeout(() => { if (!this.beat) { this.stage?.gesture('smirk'); audio.play('armor'); } }, 2600);
    }, this.reduced ? 0 : 900);
  }

  /** Un toque: la frase anterior se va, la cámara gira a otro plano y aparece la siguiente. */
  _advance() {
    const r = this.root;
    if (!r || this._gated || this._went || this.beat >= this.lineEls.length) return;
    const now = performance.now();
    if (now - (this._lastTap || 0) < 900) return; // dos toques seguidos no se saltean una frase
    this._lastTap = now;
    clearTimeout(this._nudgeT);
    r.classList.remove('is-nudge');
    const prev = this.lineEls[this.beat - 1];
    if (prev) { prev.classList.remove('is-on'); prev.classList.add('is-gone'); }
    this.beat++;
    const shot = SHOTS[this.beat];
    this.stage?.setShot(shot, { duration: shot.dur || 3.4 });
    if (this.stage) this.stage.idle = 1;
    this.stage?.pulse(0.35);
    // «¿Sorprendido?»: se ríe mientras se aleja
    if (this.beat === 1) {
      clearTimeout(this._gestT);
      this._gestT = setTimeout(() => { this.stage?.gesture('laugh'); audio.play('laugh'); audio.play('rattle'); }, this.reduced ? 0 : 1500);
    }
    // al moverse: cruje la armadura y pasa una ráfaga de viento con humo
    audio.play('armor');
    this._gust(1);
    this._frame(shot);
    audio.play('tap');
    haptic(12);
    r.dataset.beat = this.beat;
    // la frase aparece cuando la cámara ya está llegando
    clearTimeout(this._lineT);
    const line = this.lineEls[this.beat - 1];
    this._lineT = setTimeout(() => line.classList.add('is-on'), this.reduced ? 0 : 1300);
    if (this.beat >= this.lineEls.length) {
      this._saidT = setTimeout(() => this._sayAll(), this.reduced ? 0 : 2600);
    } else {
      this._nudgeT = setTimeout(() => this.root?.classList.add('is-nudge'), this.reduced ? 1500 : 4200);
    }
  }

  /** Una ráfaga: el humo cruza (adelante y atrás del caballero) y el viento suena del mismo lado. */
  _gust(strength = 1) {
    clearTimeout(this._windT);
    if (!this.root || this._went) return;
    const dir = this.stage?.gust(undefined, strength);
    if (dir) audio.play('wind', { dir, gain: 0.085 * strength });
    // y cada tanto, otra
    this._windT = setTimeout(() => this._gust(0.7), this.reduced ? 1e9 : 11000 + Math.random() * 7000);
  }

  _sayAll() {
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
    clearTimeout(this._windT);
    audio.unlock();
    askMotionPermission();
    audio.play('enter');
    haptic([20, 40, 30]);
    this.cta.disabled = true;
    if (this.stage) this.stage.idleGestures = false;
    this.stage?.ignite();
    this.root?.classList.add('is-go');
    this.stage?.setShot({ yaw: 0, pitch: 0, zoom: 0.42, sx: 0, sy: 0 }, { duration: 1.6 });
    this.smoke?.burst(18, (w, h) => ({ x: w * (0.3 + Math.random() * 0.4), y: h * (0.25 + Math.random() * 0.2) }));
    await wait(this.reduced ? 200 : 1300);
    if (this.root) this.manager.next();
  }

  /** Tormenta: cada tanto un rayo prende y apaga la pantalla y, después, retumba un trueno. */
  _storm(first = true) {
    clearTimeout(this._stormT);
    this._stormT = setTimeout(() => {
      if (!this.root || this._went) return;
      this._lightning();
      this._storm(false);
    }, first ? 2600 : 9000 + Math.random() * 9000);
  }

  _lightning() {
    const near = Math.random();
    // con «reducir movimiento» no hay destellos: sólo el trueno
    if (!this.reduced) {
      const pk = 0.32 + near * 0.18;   // destellos suaves (nunca pantalla blanca)
      const keys = [
        { opacity: 0, offset: 0 }, { opacity: pk, offset: 0.06 }, { opacity: 0.04, offset: 0.16 },
        { opacity: pk * 0.8, offset: 0.24 }, { opacity: 0, offset: 0.42 }, { opacity: pk * 0.45, offset: 0.55 }, { opacity: 0, offset: 1 },
      ];
      this.flashEl.animate(keys, { duration: 900, easing: 'linear' });
      // el caballero se ilumina con el rayo y después queda más oscuro un instante
      this.gl.animate([
        { filter: 'brightness(1)' }, { filter: 'brightness(1.7) contrast(1.1)', offset: 0.06 }, { filter: 'brightness(0.55)', offset: 0.18 },
        { filter: 'brightness(1.45)', offset: 0.26 }, { filter: 'brightness(0.6)', offset: 0.5 }, { filter: 'brightness(1)' },
      ], { duration: 1300, easing: 'ease-out' });
      this.stage?.pulse?.(0.25);
    }
    clearTimeout(this._thunderT);
    this._thunderT = setTimeout(() => audio.play('thunder', { near }), 350 + (1 - near) * 1400);
  }

  async leave() {
    audio.loop('rain', false, { fade: 1.6 });
    clearTimeout(this._stormT);
    this.root.classList.add('is-out');
    await wait(this.reduced ? 200 : 900);
  }

  destroy() {
    clearTimeout(this._stormT);
    clearTimeout(this._thunderT);
    audio.loop('rain', false);
    this._stopRain?.();
    clearTimeout(this._windT);
    clearTimeout(this._nudgeT);
    clearTimeout(this._gestT);
    clearTimeout(this._lineT);
    clearTimeout(this._saidT);
    this._unbindLook?.();
    this.smoke?.dispose();
    this.smoke = null;
    this.stage?.dispose();
    this.stage = null;
  }
}
