/* ESCENA 00 — ¿ESTÁS LISTO?
   Lo primero que ve Juan al escanear el código: oscuridad, humo, y el
   isologotipo de Imperium que se dibuja trazo a trazo. Después, la pregunta.
   El botón está sellado: Juan tiene que tomar la espada que brilla en el piso
   y partirlo. Ese golpe es también el primer gesto: habilita el sonido y el
   permiso de movimiento que usa la cerradura. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.ready;
const ISO = 'assets/brand/isotipo-carmesi.svg';
const WORD = 'assets/brand/imperium-logotipo-nuevo.svg';
const SWORD = 'assets/ready/espada.webp';
const PIVOT = 0.74; // dónde está la empuñadura, en fracción del ancho de la espada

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
            <button class="ready__cta is-sealed" type="button" disabled aria-describedby="ready-sword-tx">
              <span>${e(T.cta)}</span>
            </button>
            ${hint('sound', e(T.sound), 'ready__sound')}
            <div class="ready__floor">
              <button class="ready__sword" type="button" disabled aria-label="${e(T.swordLabel)}">
                <img src="${SWORD}" alt="" draggable="false" decoding="async">
              </button>
            </div>
            ${hint('drag', e(T.sword), 'ready__swordhint', { attrs: 'id="ready-sword-tx"' })}
          </div>
        </div>
      </section>`);
    this.logo = root.querySelector('.ready__logo');
    this.btn = root.querySelector('.ready__cta');
    this.sword = root.querySelector('.ready__sword');
    // El botón está sellado: tocarlo sólo hace sonar la madera y señala la espada.
    this.btn.addEventListener('click', () => this._nudge());
    this._bindSword();
    // Un toque en cualquier lado adelanta la animación hasta la pregunta.
    root.addEventListener('click', (ev) => {
      audio.unlock();
      if (!ev.target.closest('.ready__cta, .ready__sword') && !this._asked) { audio.play('tap'); this._ask(true); }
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
      source: (w, h) => {
        const sw = this._swordAt;
        if (sw && Math.random() < 0.5) return { x: w * (sw.x + (Math.random() - 0.5) * sw.w), y: h * (sw.y + Math.random() * 0.04) };
        return Math.random() < 0.7
          ? { x: w * (0.05 + Math.random() * 0.9), y: h * (1.0 + Math.random() * 0.1) }
          : { x: w * (0.3 + Math.random() * 0.4), y: h * (0.55 + Math.random() * 0.2) };
      },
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
    this.sword.disabled = false;
    root.classList.add('is-ready');
    audio.play('tick');
    // La espada aparece en el piso, con humo detrás.
    await wait(fast ? 200 : 700);
    if (!this.root || this._went) return;
    root.classList.add('is-sword');
    const host = root.getBoundingClientRect();
    const r = this.sword.getBoundingClientRect();
    this._swordAt = { x: (r.left + r.width / 2 - host.left) / host.width, y: (r.top + r.height * 0.6 - host.top) / host.height, w: r.width / host.width * 0.9 };
    this.smoke?.burst(16, (w, h) => ({ x: w * (this._swordAt.x + (Math.random() - 0.5) * this._swordAt.w), y: h * this._swordAt.y }));
    audio.play('unsheathe');
  }

  /** El botón sellado no se aprieta: hay que romperlo. */
  _nudge() {
    if (this._went) return;
    audio.unlock();
    audio.play('knock');
    haptic(12);
    const r = this.root;
    r.classList.remove('is-nudge'); void r.offsetWidth; r.classList.add('is-nudge');
  }

  /* ---- la espada: se arrastra hasta el botón (o se toca y vuela sola) */
  _bindSword() {
    const sw = this.sword;
    let drag = null;
    const pose = (dx, dy, rot, sc = 1) => { sw.style.transform = `translate(${dx}px, ${dy}px) rotate(${rot}deg) scale(${sc})`; };
    sw.addEventListener('pointerdown', (ev) => {
      if (sw.disabled || this._went) return;
      ev.preventDefault();
      audio.unlock();
      askMotionPermission();
      sw.setPointerCapture?.(ev.pointerId);
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: 0 };
      this.root.classList.add('is-holding');
      audio.play('lift');
      haptic(8);
      pose(0, -10, 14, 1.06);
    });
    sw.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      // cuanto más sube, más se levanta la hoja
      const up = Math.max(0, Math.min(1, -dy / 160));
      pose(dx, dy - 10, 14 + up * 26, 1.06);
      drag.dx = dx; drag.dy = dy;
      if (drag.moved > 20 && this._overButton()) { drag = null; this._strike(); }
    });
    const end = (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const d = drag; drag = null;
      this.root.classList.remove('is-holding');
      if (d.moved < 10 || this._overButton(60)) return this._strike();
      // soltada lejos: vuelve al piso
      sw.style.transition = 'transform 0.55s cubic-bezier(.3,1.4,.5,1)';
      sw.style.transform = '';
      audio.play('knock');
      setTimeout(() => { sw.style.transition = ''; }, 560);
    };
    sw.addEventListener('pointerup', end);
    sw.addEventListener('pointercancel', end);
    sw.addEventListener('click', (ev) => { if (ev.detail === 0) this._strike(); }); // teclado
  }

  /** ¿La hoja ya está sobre el botón? */
  _overButton(pad = 0) {
    const b = this.btn.getBoundingClientRect();
    const s = this.sword.getBoundingClientRect();
    const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    return s.left - pad < cx && s.right + pad > cx && s.top - pad < cy && s.bottom + pad > cy;
  }

  /** La espada se planta sobre el botón y baja de un golpe. */
  async _strike() {
    if (this._went || !this.root) return;
    this._went = true;
    const sw = this.sword, root = this.root;
    sw.disabled = true;
    root.classList.remove('is-holding');
    root.classList.add('is-striking');
    audio.unlock();
    askMotionPermission();
    const rm = reducedMotion();
    if (!rm) {
      const now = getComputedStyle(sw).transform;
      sw.style.transform = '';
      const home = sw.getBoundingClientRect();
      const b = this.btn.getBoundingClientRect();
      // la empuñadura queda a la derecha del botón; la hoja lo cruza
      const px = home.left + home.width * PIVOT, py = home.top + home.height / 2;
      const tx = b.left + b.width / 2 + home.width * (PIVOT - 0.42) - px;
      const ty = b.top + b.height / 2 - 6 - py;
      audio.play('whoosh');
      const dur = 640;
      const anim = sw.animate([
        { transform: now === 'none' ? 'none' : now },
        { transform: `translate(${tx}px, ${ty - 30}px) rotate(68deg) scale(1.08)`, offset: 0.55, easing: 'cubic-bezier(.6,0,.9,.4)' },
        { transform: `translate(${tx}px, ${ty}px) rotate(-5deg) scale(1.04)`, offset: 0.82 },
        { transform: `translate(${tx}px, ${ty + 3}px) rotate(-2deg) scale(1.03)` },
      ], { duration: dur, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'forwards' });
      await wait(dur * 0.82);
      if (!this.root) return;
      anim.commitStyles?.();
    }
    this._shatter(rm);
    await wait(rm ? 300 : 900);
    if (this.root) this._go();
  }

  /** El botón se parte en pedazos que salen volando. */
  _shatter(rm) {
    const root = this.root, b = this.btn;
    audio.play('shatter');
    haptic([30, 30, 60]);
    root.classList.add('is-broken');
    const host = root.getBoundingClientRect();
    const r = b.getBoundingClientRect();
    if (!rm) {
      root.animate([
        { transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-3px)' },
        { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' },
      ], { duration: 360, easing: 'ease-out' });
      const wrap = document.createElement('div');
      wrap.className = 'ready__shards';
      wrap.setAttribute('aria-hidden', 'true');
      Object.assign(wrap.style, { left: `${r.left - host.left}px`, top: `${r.top - host.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      // pedazos: triángulos desde el punto del golpe hasta el borde
      const ix = 42 + Math.random() * 16, iy = 46;
      const per = [];
      const N = 11;
      for (let i = 0; i < N; i++) per.push((i + 0.2 + Math.random() * 0.6) / N * 4);
      [0, 1, 2, 3].forEach((c) => per.push(c));
      per.sort((a, z) => a - z);
      const at = (t) => {
        const k = Math.floor(t) % 4, f = t - Math.floor(t);
        return [[f * 100, 0], [100, f * 100], [100 - f * 100, 100], [0, 100 - f * 100]][k];
      };
      per.forEach((t, i) => {
        const a = at(t), z = at(per[(i + 1) % per.length] + (i === per.length - 1 ? 4 : 0));
        const shard = b.cloneNode(true);
        shard.removeAttribute('aria-describedby');
        shard.className = 'ready__cta is-sealed ready__shard';
        shard.disabled = true;
        shard.tabIndex = -1;
        shard.style.clipPath = `polygon(${ix}% ${iy}%, ${a[0]}% ${a[1]}%, ${z[0]}% ${z[1]}%)`;
        const mx = (ix + a[0] + z[0]) / 3 - ix, my = (iy + a[1] + z[1]) / 3 - iy;
        const px = mx * r.width / 100, py = my * r.height / 100;
        const len = Math.hypot(px, py) || 1;
        const pw = 70 + Math.random() * 130;
        const dx = (px / len) * pw, dy = (py / len) * pw;
        const rot = (Math.random() - 0.5) * 220;
        wrap.append(shard);
        shard.animate([
          { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${dy * 0.6 - 30}px) rotate(${rot * 0.5}deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px, ${dy + 260 + Math.random() * 140}px) rotate(${rot}deg)`, opacity: 0 },
        ], { duration: 1100 + Math.random() * 500, easing: 'cubic-bezier(.2,.6,.5,1)', fill: 'forwards' });
      });
      root.append(wrap);
    }
    b.style.visibility = 'hidden';
    this.smoke?.burst(30, (w, h) => ({ x: (r.left - host.left + r.width * Math.random()), y: (r.top - host.top + r.height / 2) }));
  }

  async _go() {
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
