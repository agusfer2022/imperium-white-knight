/* ESCENA 00 — ¿ESTÁS LISTO?
   Lo primero que ve Juan al escanear el código: oscuridad, humo, y el
   isologotipo de Imperium que se dibuja trazo a trazo. Después, la pregunta.
   El botón no se aprieta: Juan toma la espada que brilla en el piso y lo
   corta. Cada pasada de la hoja lo raja por donde pasó; a la tercera se parte
   en pedazos. Ese gesto es también el primero: habilita el sonido y el
   permiso de movimiento que usa la cerradura. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, askMotionPermission, emberButton } from '../core/utils.js';
import { hint } from '../core/icons.js';
import { Smoke2D } from '../core/smoke2d.js';

const T = TEXT.ready;
const ISO = 'assets/brand/isotipo-carmesi.svg';
const WORD = 'assets/brand/imperium-logotipo-nuevo.svg';
const SWORD = 'assets/ready/espada.webp';
// Medidas de la espada en fracción de su ancho (la imagen va con la punta a la izquierda).
const GRIP = 0.8;   // donde la toma la mano
const GUARD = 0.64; // la cruz: de acá a la punta es hoja
const CUTS = 3;     // pasadas para partir el botón

export class ReadyScene {
  announce = `${T.name} ${T.question}`;

  mount() {
    const root = el(`
      <section aria-labelledby="ready-q">
        <canvas class="ready__smoke" aria-hidden="true"></canvas>
        <canvas class="ready__fx" aria-hidden="true"></canvas>
        <div class="ready">
          <div class="ready__logo" role="img" aria-label="${e(T.logo)}"></div>
          <div class="ready__ask">
            <p class="ready__name" aria-hidden="true">${[...T.name].map((c, i) => `<span style="--i:${i}">${e(c)}</span>`).join('')}</p>
            <h1 class="ready__q" id="ready-q"><span class="sr-only">${e(T.name)} </span>${e(T.question)}</h1>
            <button class="ready__cta ember-btn" type="button" disabled aria-describedby="ready-sword-tx">
              <span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(T.cta)}</span>
            </button>
            ${hint('sound', e(T.sound), 'ready__sound', { tag: 'button', attrs: 'type="button"' })}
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
    this.btn = emberButton(root.querySelector('.ready__cta'));
    this.sword = root.querySelector('.ready__sword');
    this.swordHint = root.querySelector('.ready__swordhint .hint__tx');
    // Tocar «Activá el sonido» lo enciende y suena una campana para confirmar.
    const snd = root.querySelector('.ready__sound');
    snd.addEventListener('click', () => {
      audio.unlock();
      audio.play('chime');
      snd.querySelector('.hint__tx').textContent = T.soundOn;
      snd.classList.add('is-on');
    });
    this.fx = root.querySelector('.ready__fx');
    // El botón no se aprieta: tocarlo sólo hace sonar la madera y señala la espada.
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
    // cuando el nombre terminó de aparecer, empieza a hacer glitch con los apodos
    this._glitchT = setTimeout(() => this._glitchLoop(), fast ? 1600 : 3200);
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

  /** El botón no se aprieta: hay que cortarlo. */
  _nudge() {
    if (this._went) return;
    audio.unlock();
    audio.play('knock');
    haptic(12);
    const r = this.root;
    r.classList.remove('is-nudge'); void r.offsetWidth; r.classList.add('is-nudge');
  }

  /* ---------------------------------------------------------------- la espada */

  /** Pone la espada con la empuñadura en (x, y) de pantalla, girada `deg`. */
  _pose(x, y, deg) {
    const h = this._home;
    this.sword.style.transform = `translate(${x - h.gx}px, ${y - h.gy}px) rotate(${deg}deg)`;
    this._grip = { x, y, deg };
  }

  /** La hoja en pantalla: de la cruz a la punta. */
  _blade() {
    const { x, y, deg } = this._grip, W = this._home.w;
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const at = (u) => ({ x: x + (u - GRIP) * W * c, y: y + (u - GRIP) * W * s });
    return [at(GUARD), at(0.02)];
  }

  /** Lo que corta: toda la espada, desde la mano hasta la punta (así también cuenta
      pasar el dedo por encima del botón). */
  _reach() {
    const { x, y, deg } = this._grip, W = this._home.w;
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    const at = (u) => ({ x: x + (u - GRIP) * W * c, y: y + (u - GRIP) * W * s });
    return [at(Math.min(1, GRIP + 0.08)), at(0.02)];
  }

  /** El SVG de rajaduras dentro del botón. */
  _cracks() {
    let svg = this.btn.querySelector('.ready__cracks');
    if (!svg) {
      const r = this.btn.getBoundingClientRect();
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('class', 'ready__cracks');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      this.btn.append(svg);
    }
    return svg;
  }

  _bindSword() {
    const sw = this.sword;
    let drag = null;
    sw.addEventListener('pointerdown', (ev) => {
      if (sw.disabled || this._went || this._auto) return;
      ev.preventDefault();
      audio.unlock();
      sw.setPointerCapture?.(ev.pointerId);
      // medir dónde está la empuñadura en reposo (sin transformación)
      sw.style.transform = '';
      this.root.classList.add('is-holding');
      const r = sw.getBoundingClientRect();
      this._home = { gx: r.left + r.width * GRIP, gy: r.top + r.height / 2, w: r.width };
      drag = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, lean: 0, t: performance.now() };
      this._stroke = null;
      // se levanta: la mano toma la empuñadura y la hoja apunta para arriba
      sw.style.transition = 'transform 0.18s cubic-bezier(.3,1.3,.5,1)';
      this._pose(ev.clientX, ev.clientY, 90);
      setTimeout(() => { if (drag) sw.style.transition = 'none'; }, 190);
      audio.play('unsheathe');
      haptic(8);
      this._fxStart();
    });
    sw.addEventListener('pointermove', (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      const now = performance.now(), dt = Math.max(8, now - drag.t);
      const vx = (ev.clientX - drag.x) / dt; // px por ms
      drag.lean += (Math.max(-38, Math.min(38, -vx * 22)) - drag.lean) * 0.35;
      drag.x = ev.clientX; drag.y = ev.clientY; drag.t = now;
      this._pose(ev.clientX, ev.clientY, 90 + drag.lean);
      this._track();
    });
    const end = (ev) => {
      if (!drag || ev.pointerId !== drag.id) return;
      drag = null;
      // en iPhone el sonido y el permiso de movimiento sólo se habilitan al levantar el dedo
      if (ev.type === 'pointerup') { audio.unlock(); askMotionPermission(); }
      if (this._went) return;
      this._endStroke();
      if (this._went) return;
      this.root.classList.remove('is-holding');
      // soltada: vuelve al piso
      sw.style.transition = 'transform 0.6s cubic-bezier(.3,1.25,.5,1)';
      sw.style.transform = '';
      audio.play('knock');
      setTimeout(() => { if (!this.root?.classList.contains('is-holding')) sw.style.transition = ''; }, 620);
    };
    sw.addEventListener('pointerup', end);
    sw.addEventListener('pointercancel', end);
    // con teclado: la espada corta sola
    sw.addEventListener('click', (ev) => { if (ev.detail === 0) this._autoCut(); });
  }

  /** Sigue la hoja sobre el botón: cuando lo atraviesa de lado a lado, es un corte. */
  _track() {
    const b = this.btn.getBoundingClientRect();
    const [p, q] = this._blade();
    this._trail(q, p);
    const [h0, h1] = this._reach();
    const hit = clipSeg(h0, h1, b);
    if (hit) {
      const m = { x: (hit[0].x + hit[1].x) / 2, y: (hit[0].y + hit[1].y) / 2 };
      const local = `${(m.x - b.left).toFixed(1)},${(m.y - b.top).toFixed(1)}`;
      if (!this._stroke) {
        // la hoja entra: empieza a abrir un tajo que la sigue
        const slit = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        slit.setAttribute('class', 'ready__slit');
        slit.setAttribute('points', local);
        this._cracks().append(slit);
        this._stroke = { a: m, b: m, len: 0, slit, pts: [local] };
        audio.play('scrape');
        haptic(6);
      } else {
        const st = this._stroke;
        const step = Math.hypot(m.x - st.b.x, m.y - st.b.y);
        st.len += step;
        st.b = m;
        if (step > 2) { st.pts.push(local); st.slit.setAttribute('points', st.pts.join(' ')); }
        if (step > 6 && Math.random() < 0.5) haptic(4);
      }
      this._sparks(m, 3);
      return;
    }
    this._endStroke();
  }

  /** La hoja dejó el botón (o se soltó): si lo cruzó, fue un corte. */
  _endStroke() {
    const b = this.btn.getBoundingClientRect();
    const st = this._stroke;
    this._stroke = null;
    if (!st) return;
    const dx = st.b.x - st.a.x, dy = st.b.y - st.a.y, d = Math.hypot(dx, dy);
    const span = d ? (Math.abs(dx) / d) * b.width + (Math.abs(dy) / d) * b.height : 1;
    // ¿lo cruzó? alcanza con recorrer buena parte del botón en esa dirección
    if (d >= 8 && d >= span * 0.4) { st.slit.classList.add('is-cut'); this._cut(st.a, st.b); return; }
    // un rasguño: queda marcado, más tenue
    st.slit.classList.add('is-scratch');
  }

  /** Un corte: el botón se raja por donde pasó la hoja. */
  _cut(a, z) {
    if (this._went) return;
    const b = this.btn.getBoundingClientRect();
    // la línea del corte en coordenadas del botón
    const A = { x: a.x - b.left, y: a.y - b.top }, Z = { x: z.x - b.left, y: z.y - b.top };
    let dx = Z.x - A.x, dy = Z.y - A.y;
    const L = Math.hypot(dx, dy); dx /= L; dy /= L;
    const line = { p: A, d: { x: dx, y: dy } };
    this._cuts ||= [];
    // un corte calcado a otro abre la rajadura un poco más abajo, para que se vea nuevo
    if (this._cuts.some((c) => Math.abs(c.d.x * dy - c.d.y * dx) < 0.08 && Math.abs((A.x - c.p.x) * c.d.y - (A.y - c.p.y) * c.d.x) < 5)) {
      line.p = { x: A.x - dy * 9, y: A.y + dx * 9 };
    }
    this._cuts.push(line);
    const n = this._cuts.length;
    this._crack(line, b.width, b.height);
    for (let i = 0; i < 14; i++) this._sparks({ x: a.x + (z.x - a.x) * Math.random(), y: a.y + (z.y - a.y) * Math.random() }, 1, 2.2);
    this._slash(a, z);
    audio.play('slash');
    haptic([20, 30, 14]);
    const r = this.root;
    this.btn.classList.remove('is-hit'); void this.btn.offsetWidth; this.btn.classList.add('is-hit');
    this.btn.dataset.cuts = String(n);
    if (n >= CUTS) { this._break(); return; }
    this.swordHint.textContent = T.swordMore[n - 1] ?? T.sword;
    r.classList.add('is-cutting');
  }

  /** Dibuja la rajadura (y unas astillas) dentro del botón. */
  _crack(line, w, h) {
    const svg = this._cracks();
    const seg = clipLine(line, { left: 0, top: 0, width: w, height: h });
    if (!seg) return;
    const [p, q] = seg;
    const nx = -line.d.y, ny = line.d.x;
    const N = 9, pts = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N, j = i === 0 || i === N ? 0 : (Math.random() - 0.5) * 4.5;
      pts.push(`${(p.x + (q.x - p.x) * t + nx * j).toFixed(1)},${(p.y + (q.y - p.y) * t + ny * j).toFixed(1)}`);
    }
    const mk = (d, cls) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      el.setAttribute('points', d); el.setAttribute('class', cls); el.setAttribute('pathLength', '1');
      svg.append(el);
    };
    mk(pts.join(' '), 'ready__crack-glow');
    mk(pts.join(' '), 'ready__crack');
    // astillas que salen de la rajadura
    for (let k = 0; k < 3; k++) {
      const t = 0.2 + Math.random() * 0.6, s = Math.random() < 0.5 ? -1 : 1;
      const ox = p.x + (q.x - p.x) * t, oy = p.y + (q.y - p.y) * t;
      const len = 6 + Math.random() * 12, ang = Math.atan2(line.d.y, line.d.x) + s * (0.6 + Math.random() * 0.7);
      mk(`${ox.toFixed(1)},${oy.toFixed(1)} ${(ox + Math.cos(ang) * len).toFixed(1)},${(oy + Math.sin(ang) * len).toFixed(1)}`, 'ready__crack ready__crack--twig');
    }
  }

  /** Tercer corte: el botón se parte por las rajaduras y los pedazos caen. */
  async _break() {
    this._went = true;
    const root = this.root, b = this.btn, sw = this.sword;
    sw.disabled = true;
    const r = b.getBoundingClientRect(), host = root.getBoundingClientRect();
    audio.play('shatter');
    haptic([30, 30, 60]);
    root.classList.remove('is-holding', 'is-cutting');
    root.classList.add('is-broken');
    const rm = reducedMotion();
    if (!rm) {
      root.animate([
        { transform: 'translate(0,0)' }, { transform: 'translate(-7px,4px)' }, { transform: 'translate(6px,-3px)' },
        { transform: 'translate(-3px,2px)' }, { transform: 'translate(0,0)' },
      ], { duration: 360, easing: 'ease-out' });
      // los pedazos: el rectángulo del botón partido por cada línea de corte
      let polys = [[{ x: 0, y: 0 }, { x: r.width, y: 0 }, { x: r.width, y: r.height }, { x: 0, y: r.height }]];
      for (const c of this._cuts) polys = polys.flatMap((pg) => splitPoly(pg, c)).filter((pg) => area(pg) > 40);
      const wrap = document.createElement('div');
      wrap.className = 'ready__shards';
      wrap.setAttribute('aria-hidden', 'true');
      Object.assign(wrap.style, { left: `${r.left - host.left}px`, top: `${r.top - host.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      const cx = r.width / 2, cy = r.height / 2;
      polys.forEach((pg) => {
        const shard = b.cloneNode(true);
        shard.removeAttribute('aria-describedby');
        shard.className = 'ready__cta ember-btn ready__shard';
        shard.disabled = true;
        shard.tabIndex = -1;
        shard.style.clipPath = `polygon(${pg.map((v) => `${v.x.toFixed(1)}px ${v.y.toFixed(1)}px`).join(', ')})`;
        const m = pg.reduce((o, v) => ({ x: o.x + v.x / pg.length, y: o.y + v.y / pg.length }), { x: 0, y: 0 });
        let ux = m.x - cx, uy = m.y - cy; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        const pw = 30 + Math.random() * 50, rot = (Math.random() - 0.5) * 70;
        wrap.append(shard);
        shard.animate([
          { transform: 'translate(0,0) rotate(0)', opacity: 1 },
          { transform: `translate(${ux * pw * 0.35}px, ${uy * pw * 0.35}px) rotate(${rot * 0.15}deg)`, opacity: 1, offset: 0.22 },
          { transform: `translate(${ux * pw}px, ${uy * pw + 380 + Math.random() * 160}px) rotate(${rot}deg)`, opacity: 0 },
        ], { duration: 1500 + Math.random() * 500, easing: 'cubic-bezier(.45,0,.8,.6)', fill: 'forwards', transformOrigin: `${m.x}px ${m.y}px` });
        shard.style.transformOrigin = `${m.x}px ${m.y}px`;
      });
      root.append(wrap);
    }
    b.style.visibility = 'hidden';
    this.smoke?.burst(30, () => ({ x: r.left - host.left + r.width * Math.random(), y: r.top - host.top + r.height / 2 }));
    // la espada se clava donde estaba el botón
    if (!rm && this._home) {
      sw.style.transition = 'transform 0.5s cubic-bezier(.5,0,.3,1.4)';
      this._pose(r.left + r.width / 2 + this._home.w * 0.02, r.top + r.height / 2 + this._home.w * (GRIP - 0.25), 90);
    }
    await wait(rm ? 300 : 1500);
    if (this.root) this._go();
  }

  /** Con teclado (o para probar): la espada corta sola tres veces. */
  async _autoCut() {
    if (this._went || this._auto) return;
    this._auto = true;
    audio.unlock();
    askMotionPermission();
    const sw = this.sword;
    sw.style.transform = '';
    const r0 = sw.getBoundingClientRect();
    this._home = { gx: r0.left + r0.width * GRIP, gy: r0.top + r0.height / 2, w: r0.width };
    this.root.classList.add('is-holding');
    sw.style.transition = 'none';
    this._fxStart();
    const W = r0.width;
    for (let k = 0; k < CUTS && !this._went && this.root; k++) {
      const b = this.btn.getBoundingClientRect();
      const y0 = b.top + b.height / 2 + W * 0.42, slope = [-0.18, 0.22, -0.05][k] * b.height;
      const dir = k % 2 ? -1 : 1, m = 40 + W * 0.45;
      const x0 = dir > 0 ? b.left - m : b.right + m, x1 = dir > 0 ? b.right + m : b.left - m;
      const T0 = performance.now(), D = 360;
      await new Promise((res) => {
        const step = () => {
          const u = Math.min(1, (performance.now() - T0) / D), e2 = u * u * (3 - 2 * u);
          this._pose(x0 + (x1 - x0) * e2, y0 - slope + 2 * slope * e2, 90 - dir * 24);
          this._track();
          if (u < 1 && this.root) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
      this._endStroke();
      await wait(260);
    }
  }

  /* ---- efectos: estela de la hoja y chispas, en un lienzo encima de todo */
  _fxStart() {
    if (this._fxOn) return;
    this._fxOn = true;
    const cv = this.fx, ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => { cv.width = cv.clientWidth * dpr; cv.height = cv.clientHeight * dpr; };
    resize();
    this._trailPts = [];
    this._parts = [];
    this._slashes = [];
    const host = () => this.root?.getBoundingClientRect();
    let last = performance.now();
    const tick = (now) => {
      if (!this.root) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const h = host();
      ctx.setTransform(dpr, 0, 0, dpr, -h.left * dpr, -h.top * dpr);
      ctx.clearRect(h.left, h.top, h.width, h.height);
      ctx.globalCompositeOperation = 'lighter';
      // estela
      const tr = this._trailPts.filter((p) => now - p.t < 160);
      this._trailPts = tr;
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1], b = tr[i], k = 1 - (now - b.t) / 160;
        ctx.fillStyle = `rgba(255, 236, 210, ${0.22 * k})`;
        ctx.beginPath();
        ctx.moveTo(a.tip.x, a.tip.y); ctx.lineTo(b.tip.x, b.tip.y); ctx.lineTo(b.base.x, b.base.y); ctx.lineTo(a.base.x, a.base.y);
        ctx.fill();
      }
      // cortes: un tajo de luz que se apaga
      this._slashes = this._slashes.filter((s) => now - s.t < 420);
      for (const s of this._slashes) {
        const k = 1 - (now - s.t) / 420;
        ctx.strokeStyle = `rgba(255, 245, 230, ${k})`; ctx.lineWidth = 3 * k + 0.5; ctx.lineCap = 'round';
        ctx.shadowColor = '#ff133a'; ctx.shadowBlur = 18;
        ctx.beginPath(); ctx.moveTo(s.a.x, s.a.y); ctx.lineTo(s.b.x, s.b.y); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // chispas
      this._parts = this._parts.filter((p) => (p.life -= dt) > 0);
      for (const p of this._parts) {
        p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const k = p.life / p.max;
        ctx.strokeStyle = `rgba(255, ${170 + 80 * k | 0}, ${90 + 120 * k | 0}, ${k})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'source-over';
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  _trail(tip, base) {
    if (!this._trailPts) return;
    this._trailPts.push({ tip, base, t: performance.now() });
  }

  _sparks(at, n = 3, power = 1) {
    if (!this._parts || reducedMotion()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (80 + Math.random() * 220) * power;
      const life = 0.25 + Math.random() * 0.35;
      this._parts.push({ x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life, max: life });
    }
  }

  _slash(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    this._slashes?.push({ a: { x: a.x - dx * 0.35, y: a.y - dy * 0.35 }, b: { x: b.x + dx * 0.35, y: b.y + dy * 0.35 }, t: performance.now() });
  }

  async _go() {
    this._went = true;
    audio.play('ready');
    haptic([18, 50, 30]);
    this.btn.disabled = true;
    this.root.classList.add('is-go');
    this.smoke?.burst(34, (w, h) => ({ x: w * (0.15 + Math.random() * 0.7), y: h * (0.35 + Math.random() * 0.5) }));
    await wait(reducedMotion() ? 300 : 1500);
    this.manager.next();
  }

  /**
   * El nombre hace «glitch»: se desarma en caracteres al azar, con el color corrido,
   * y se rearma como uno de los apodos; después vuelve a «Juan…». Y así, en bucle.
   */
  async _glitchLoop() {
    const nameEl = this.root?.querySelector('.ready__name');
    if (!nameEl) return;
    const reduced = reducedMotion();
    const names = T.nicknames || [];
    if (!names.length) return;
    const span = document.createElement('span');
    span.className = 'gl';
    span.textContent = T.name;
    span.dataset.text = T.name;
    nameEl.replaceChildren(span);
    this._fitName(nameEl, span);
    let k = 0;
    this._glitching = true;
    while (this._glitching && this.root) {
      await wait(2300);
      if (!this._glitching || !this.root) return;
      await this._glitchTo(nameEl, span, names[k % names.length], reduced);
      k++;
      await wait(1500);
      if (!this._glitching || !this.root) return;
      await this._glitchTo(nameEl, span, T.name, reduced);
    }
  }

  async _glitchTo(nameEl, span, target, reduced) {
    if (reduced) {
      span.textContent = target; span.dataset.text = target;
      this._fitName(nameEl, span);
      return;
    }
    const GLYPHS = 'ABCDEFGHJKLMNOPQRSTUVXYZ#%&@$*+=?!/<>0123456789';
    const from = span.textContent;
    const len = Math.max(from.length, target.length);
    nameEl.classList.add('is-glitch');
    audio.play('glitch');
    const steps = 9;
    for (let i = 0; i <= steps; i++) {
      if (!this.root) return;
      const p = i / steps;
      // los caracteres se van «resolviendo» de izquierda a derecha, con ruido en el medio
      let txt = '';
      const n = Math.round(from.length + (target.length - from.length) * p);
      for (let c = 0; c < Math.min(n, len); c++) {
        const solved = c / len < p * 1.15 - 0.15;
        txt += solved ? (target[c] ?? '') : (Math.random() < 0.25 && from[c] ? from[c] : GLYPHS[(Math.random() * GLYPHS.length) | 0]);
      }
      span.textContent = i === steps ? target : txt;
      span.dataset.text = span.textContent;
      this._fitName(nameEl, span);
      await wait(42);
    }
    await wait(120);
    nameEl.classList.remove('is-glitch');
  }

  /** Los apodos largos se achican para que entren en una línea. */
  _fitName(nameEl, span) {
    span.style.fontSize = '';
    // (el párrafo se ajusta a su contenido: el límite es el ancho de la pantalla)
    const max = Math.min(innerWidth - 36, nameEl.parentElement?.clientWidth || innerWidth);
    const w = span.scrollWidth;
    if (w > max && max > 0) span.style.fontSize = `${(max / w).toFixed(3)}em`;
  }

  async leave() {
    this._glitching = false;
    this.root.classList.add('is-out');
    await wait(reducedMotion() ? 200 : 900);
  }

  destroy() {
    this._glitching = false;
    clearTimeout(this._glitchT);
    this.smoke?.dispose();
    this.smoke = null;
  }
}

/* ---------------------------------------------------------------- geometría */

/** Recorta el segmento p→q al rectángulo (Liang–Barsky). */
function clipSeg(p, q, r) {
  let t0 = 0, t1 = 1;
  const dx = q.x - p.x, dy = q.y - p.y;
  const P = [-dx, dx, -dy, dy], Q = [p.x - r.left, r.left + r.width - p.x, p.y - r.top, r.top + r.height - p.y];
  for (let i = 0; i < 4; i++) {
    if (P[i] === 0) { if (Q[i] < 0) return null; continue; }
    const t = Q[i] / P[i];
    if (P[i] < 0) { if (t > t1) return null; if (t > t0) t0 = t; } else { if (t < t0) return null; if (t < t1) t1 = t; }
  }
  return [{ x: p.x + dx * t0, y: p.y + dy * t0 }, { x: p.x + dx * t1, y: p.y + dy * t1 }];
}

/** La recta (punto + dirección) recortada al rectángulo. */
function clipLine(l, r) {
  const F = 1e4;
  return clipSeg({ x: l.p.x - l.d.x * F, y: l.p.y - l.d.y * F }, { x: l.p.x + l.d.x * F, y: l.p.y + l.d.y * F }, r);
}

/** Parte un polígono convexo en dos por una recta. */
function splitPoly(pg, l) {
  const side = (v) => (v.x - l.p.x) * l.d.y - (v.y - l.p.y) * l.d.x;
  const A = [], B = [];
  for (let i = 0; i < pg.length; i++) {
    const v = pg[i], w = pg[(i + 1) % pg.length];
    const sv = side(v), sw = side(w);
    (sv >= 0 ? A : B).push(v);
    if ((sv >= 0) !== (sw >= 0)) {
      const t = sv / (sv - sw);
      const x = { x: v.x + (w.x - v.x) * t, y: v.y + (w.y - v.y) * t };
      A.push(x); B.push(x);
    }
  }
  return [A, B].filter((p) => p.length >= 3);
}

function area(pg) {
  let s = 0;
  for (let i = 0; i < pg.length; i++) { const a = pg[i], b = pg[(i + 1) % pg.length]; s += a.x * b.y - b.x * a.y; }
  return Math.abs(s / 2);
}
