/* ESCENA 02 — THE SECRET CODE
   Letras de metal sueltas sobre la mesa. Juan las arrastra, sin soltar, a la cerradura
   hasta formar la palabra (SECRET_CODES[0]: TRECE).
   - Las lejanas son más chicas y están desenfocadas: al tomarlas se enfocan y quedan nítidas.
   - Si inclina el teléfono, se deslizan y se amontonan; si lo agita, saltan de acá para allá.
   - Con teclado: Enter o Espacio sobre una letra la coloca en el primer hueco libre
     (o la saca, si ya estaba puesta). */
import { TEXT, SECRET_CODES } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, askMotionPermission, escapeHTML as e } from '../core/utils.js';
import { hint } from '../core/icons.js';

const WORD = SECRET_CODES[0].toUpperCase();
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const asset = (p) => new URL(p, document.baseURI).href;

/* Materiales: mapas de degradado con la paleta de Imperium. El bronce es la foto tal cual. */
const MATERIALS = {
  bronce: null,
  carmesi: ['#1c0408', '#4d0510', '#a30b27', '#ff133a', '#ffc4cc'],
  hueso: ['#1a1816', '#625e59', '#b5aea3', '#f4f1ec', '#ffffff'],
  acero: ['#040506', '#16191c', '#2b2f33', '#6a727a', '#dce1e6'],
  niebla: ['#121110', '#47443f', '#8d8a86', '#cdc9c2', '#f8f6f2'],
};
/* Las letras de la palabra (con su material) y los señuelos. Hay imagen para T R E C I M. */
const WORD_MATS = ['bronce', 'carmesi', 'hueso', 'bronce', 'acero'];
const DECOYS = [
  { ch: 'I', mat: 'niebla' }, { ch: 'M', mat: 'carmesi' },
  // cuatro más, de otros tamaños: más letras para buscar entre el metal
  { ch: 'T', mat: 'hueso', size: 1.3 }, { ch: 'R', mat: 'acero', size: 0.74 },
  { ch: 'C', mat: 'carmesi', size: 1.16 }, { ch: 'E', mat: 'niebla', size: 0.82 },
  // y seis más: repetidas de la palabra en otros metales, para que cueste encontrar las buenas
  { ch: 'E', mat: 'carmesi', size: 1.08 }, { ch: 'R', mat: 'bronce', size: 0.9 },
  { ch: 'T', mat: 'acero', size: 0.86 }, { ch: 'C', mat: 'hueso', size: 0.94 },
  { ch: 'I', mat: 'bronce', size: 1.12 }, { ch: 'M', mat: 'acero', size: 0.8 },
];
/* Color del destello que recorre cada material. */
const GLINT = { bronce: '#ffcf8a', carmesi: '#ff4d6a', hueso: '#fff6e6', acero: '#cfe3ff', niebla: '#f2eee8' };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Pinta la letra con un material: la luminancia de la foto se lleva a un degradado de la marca. */
function paintLetter(img, stops) {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext('2d', { willReadFrequently: !!stops });
  ctx.drawImage(img, 0, 0);
  if (!stops) return c;
  const data = ctx.getImageData(0, 0, c.width, c.height);
  const p = data.data;
  const lum = (i) => (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0;
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) { hist[lum(i)]++; n++; }
  const pct = (q) => { let acc = 0; for (let l = 0; l < 256; l++) { acc += hist[l]; if (acc >= n * q) return l; } return 255; };
  const lo = pct(0.02), hi = pct(0.985);
  const cols = stops.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
  const lut = new Uint8ClampedArray(768);
  for (let l = 0; l < 256; l++) {
    const t = clamp((l - lo) / (hi - lo || 1), 0, 1) * (cols.length - 1);
    const k = Math.min(cols.length - 2, Math.floor(t));
    const f = t - k;
    for (let j = 0; j < 3; j++) lut[l * 3 + j] = cols[k][j] + (cols[k + 1][j] - cols[k][j]) * f;
  }
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue;
    const l = lum(i) * 3;
    p[i] = lut[l]; p[i + 1] = lut[l + 1]; p[i + 2] = lut[l + 2];
  }
  ctx.putImageData(data, 0, 0);
  return c;
}

export class SecretCodeScene {
  announce = `${TEXT.code.line1} ${TEXT.code.line2}`;
  attempts = 0;

  mount() {
    const t = TEXT.code;
    const slots = [...WORD].map((_, i) =>
      `<div class="lock__slot" data-i="${i}"><i aria-hidden="true">${ROMAN[i] ?? i + 1}</i></div>`).join('');
    const root = el(`
      <section aria-labelledby="code-title" aria-describedby="code-kbd">
        <div class="lock" style="--slate:url(${asset('assets/letters/slate.webp')})">
          <header class="lock__head">
            <p class="kicker lock__kicker">${e(t.label)}</p>
            <h2 class="lock__title" id="code-title">${e(t.line1)}</h2>
            <span class="statues__rule lock__rule" aria-hidden="true"><i></i></span>
            <p class="lock__instr">${e(t.line2)}</p>
          </header>
          <div class="lock__plate" role="group" aria-label="${e(t.lockLabel)}">
            <span class="lock__plate-tag" aria-hidden="true">${e(t.key)}</span>
            <div class="lock__slots">${slots}</div>
            <span class="lock__granted" aria-hidden="true"><i class="lock__granted-k">${e(t.grantedKick)}</i><b class="lock__granted-w">${e(t.granted)}</b><span class="statues__rule lock__granted-r"><i></i></span></span>
          </div>
          <p class="annot annot--red lock__msg" role="status" aria-live="polite"></p>
          ${hint('drag', e(t.hint), 'lock__hint')}
          ${hint('tilt', e(t.motion), 'lock__motion')}
        </div>
        <div class="lock__field"></div>
        <div class="lock__clue" role="dialog" aria-modal="false" aria-labelledby="code-clue" hidden>
          <div class="lock__cluecard parchment">
            <p class="lock__cluetag">${e(t.clueTag)}</p>
            <p class="lock__cluetx" id="code-clue">${e(t.clue)}</p>
            <span class="lock__clueblank" aria-hidden="true"></span>
            <button class="lock__clueok" type="button">${e(t.clueClose)}</button>
          </div>
        </div>
        <p class="sr-only" id="code-kbd">${e(t.kbd)}</p>
        <p class="sr-only lock__status" aria-live="polite"></p>
      </section>`);

    this.lock = root.querySelector('.lock');
    this.plate = root.querySelector('.lock__plate');
    this.field = root.querySelector('.lock__field');
    this.msg = root.querySelector('.lock__msg');
    this.status = root.querySelector('.lock__status');
    this.clue = root.querySelector('.lock__clue');
    this.clue.addEventListener('click', () => this._hideClue());
    this.slotEls = [...root.querySelectorAll('.lock__slot')];
    this.slots = this.slotEls.map(() => null);

    // En iPhone el permiso de movimiento se pide dentro de un toque.
    const ask = () => askMotionPermission();
    root.addEventListener('touchend', ask, { passive: true });
    root.addEventListener('click', ask);

    this.pieces = [
      ...[...WORD].map((ch, i) => ({ ch, mat: WORD_MATS[i % WORD_MATS.length] })),
      ...DECOYS,
    ].map((p, i) => this._makePiece(p, i));
    this.pieces.forEach((p) => this.field.append(p.el));
    this._ready = Promise.all(this.pieces.map((p) => p.loaded));

    this.tilt = { x: 0, y: 0 };
    this._base = null;
    this._lin = { x: 0, y: 0, z: 0 };
    this._lp = null;
    this._lastShake = 0;
    this._lastKnock = 0;
    return root;
  }

  _makePiece({ ch, mat, size = 1 }, i) {
    const t = TEXT.code;
    const node = el(`<button class="glyph" type="button" aria-label="${e(`${t.letter} ${ch}, ${t.materials[mat] ?? mat}`)}"></button>`);
    const piece = {
      i, ch, mat, size, el: node, aspect: 0.8,
      x: 0, y: 0, vx: 0, vy: 0, rot: 0, vrot: 0, rest: 0,
      z: 0.5, s: 0.8, mode: 'free', slot: null, appear: 0, phase: Math.random() * 6.28,
      _blur: -1, _lift: -1,
    };
    piece.loaded = loadImage(asset(`assets/letters/${ch}.webp`))
      .then((img) => {
        piece.aspect = img.naturalWidth / img.naturalHeight;
        const c = paintLetter(img, MATERIALS[mat]);
        node.append(c);
        // destello: una franja de luz que recorre la letra (recortada con su silueta)
        const m = document.createElement('canvas');
        m.width = Math.round(c.width / 2); m.height = Math.round(c.height / 2);
        m.getContext('2d').drawImage(c, 0, 0, m.width, m.height);
        node.style.setProperty('--mask', `url(${m.toDataURL('image/png')})`);
        node.style.setProperty('--gc', GLINT[mat] ?? '#fff');
        node.style.setProperty('--d', `${(Math.random() * 6).toFixed(2)}s`);
        node.style.setProperty('--dur', `${(5 + Math.random() * 3).toFixed(2)}s`);
        node.append(el('<i class="glyph__shine" aria-hidden="true"></i>'));
      })
      .catch(() => { node.textContent = ch; node.classList.add('is-text'); });
    node.addEventListener('pointerdown', (ev) => this._grab(piece, ev));
    node.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      ev.preventDefault();
      if (this.unlocked) return;
      if (piece.mode === 'slot' || piece.mode === 'snap') this._eject(piece, true);
      else {
        const free = this.slots.indexOf(null);
        if (free >= 0) this._place(piece, free);
      }
    });
    return piece;
  }

  async enter(payload) {
    this.revisit = !!payload?.revisit;
    await this._ready;
    this._layout();
    this._scatter();
    this._ro = new ResizeObserver(() => this._layout());
    this._ro.observe(this.root);
    this._bindMotion();
    await wait(30);
    this.root.classList.add('is-in');
    audio.play('unfold');
    this._t0 = performance.now() + 450;
    this._last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.033, (now - this._last) / 1000);
      this._last = now;
      this._step(dt, now);
    };
    this._raf = requestAnimationFrame(loop);
    this._paintStatus();
    // ya resuelta (se volvió con las flechas): la palabra aparece puesta y la cerradura abierta
    if (this.revisit) {
      await wait(500);
      if (!this.root) return;
      this._quiet = true;
      const used = new Set();
      [...WORD].forEach((ch, i) => {
        const p = this.pieces.find((q, j) => q.ch === ch && !used.has(j) && (used.add(j), true));
        if (p) this._place(p, i);
      });
      this._quiet = false;
    }
  }

  /* ------------------------------------------------------------ medidas */
  _layout() {
    const r = this.root.getBoundingClientRect();
    this.W = r.width;
    this.H = r.height;
    this.top = 50; // debajo del cromo
    const rel = (n) => {
      const b = n.getBoundingClientRect();
      return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
    };
    this.slotRects = this.slotEls.map(rel);
    const s0 = this.slotRects[0];
    this.B = s0.h * 1.02; // alto base de una letra suelta
    this.slotScale = (s0.h * 0.84) / this.B;
    this.avoid = [rel(this.root.querySelector('.lock__head')), rel(this.plate), rel(this.msg), rel(this.root.querySelector('.lock__hint')), rel(this.root.querySelector('.lock__motion'))]
      .filter((a) => a.w > 0 && a.h > 0);
    this.pieces.forEach((p) => {
      p.w = this.B * p.aspect;
      p.h = this.B;
      p.el.style.width = `${p.w}px`;
      p.el.style.height = `${p.h}px`;
      if (p.mode === 'free') this._contain(p);
    });
  }

  _radius(p, s = p.s) { return this.B * s * 0.4; }

  _contain(p) {
    const r = this._radius(p);
    p.x = clamp(p.x, r, this.W - r);
    p.y = clamp(p.y, this.top + r, this.H - r);
  }

  /**
   * Reparte las letras sobre la «mesa» (el espacio libre debajo de la cerradura y los avisos):
   * en una grilla suelta, cada una en su celda, con un corrimiento al azar, sin pisarse entre ellas
   * ni tapar los botones de navegación.
   */
  _scatter() {
    const blocks = this.avoid;
    const motion = this.root.querySelector('.lock__motion');
    const mr = motion && motion.getBoundingClientRect().height ? motion.getBoundingClientRect() : null;
    const rr = this.root.getBoundingClientRect();
    const upper = blocks.filter((a) => !mr || a.y < mr.top - rr.top - 4);
    const y0 = Math.max(...upper.map((a) => a.y + a.h)) + 10;
    const y1 = (mr ? mr.top - rr.top : this.H - 64) - 8;
    if (!(y1 - y0 > this.B * 1.4)) return this._scatterFree();
    const n = this.pieces.length, x0 = 8, x1 = this.W - 8;
    const aspect = (x1 - x0) / (y1 - y0);
    const rows = clamp(Math.round(Math.sqrt(n / aspect)), 2, 5);
    const cols = Math.ceil(n / rows);
    const cw = (x1 - x0) / cols, ch = (y1 - y0) / rows;
    // las celdas, en orden al azar (las filas incompletas, centradas)
    const cells = [];
    for (let r = 0; r < rows; r++) {
      const inRow = Math.min(cols, n - r * cols);
      const pad = (cols - inRow) * cw / 2;
      for (let c = 0; c < inRow; c++) cells.push({ x: x0 + pad + (c + 0.5) * cw, y: y0 + (r + 0.5) * ch });
    }
    cells.sort(() => Math.random() - 0.5);
    const depths = this.pieces.map((_, i) => [0.12, 0.95, 0.4, 0.7, 0.25, 0.85, 0.55][i % 7]).sort(() => Math.random() - 0.5);
    const maxR = Math.min(cw, ch) * 0.5;
    this.pieces.forEach((p, i) => {
      p.z = depths[i];
      p.fit = 1;
      p.s = (0.66 + 0.62 * p.z) * p.size;
      // que entre en su celda (y que no vuelva a crecer después)
      if (this._radius(p) > maxR) { p.fit = maxR / this._radius(p); p.s *= p.fit; }
      const r = this._radius(p), cell = cells[i];
      const jx = (cw / 2 - r) * 0.7, jy = (ch / 2 - r) * 0.7;
      p.x = clamp(cell.x + (Math.random() * 2 - 1) * Math.max(0, jx), r, this.W - r);
      p.y = clamp(cell.y + (Math.random() * 2 - 1) * Math.max(0, jy), this.top + r, this.H - r);
      p.rest = (Math.random() - 0.5) * 0.5;
      p.rot = p.rest;
    });
  }

  /** (si no hay lugar para la mesa: repartidas por toda la pantalla, como antes) */
  _scatterFree() {
    const placed = [];
    const hits = (x, y, r) => this.avoid.some((a) =>
      x + r * 1.05 > a.x && x - r * 1.05 < a.x + a.w && y + r * 1.2 > a.y - 6 && y - r * 1.2 < a.y + a.h + 6);
    // Profundidades variadas: algunas lejos (chicas y desenfocadas), otras cerca.
    const depths = this.pieces.map((_, i) => [0.12, 0.95, 0.4, 0.7, 0.25, 0.85, 0.55][i % 7]).sort(() => Math.random() - 0.5);
    this.pieces.forEach((p, i) => {
      p.z = depths[i];
      p.s = (0.66 + 0.62 * p.z) * p.size;
      const r = this._radius(p);
      let best = null;
      let fallback = null;
      for (let k = 0; k < 600; k++) {
        const x = lerp(r + 4, this.W - r - 4, Math.random());
        const y = lerp(this.top + r + 4, this.H - r - 4, Math.random());
        if (hits(x, y, r)) { fallback ||= { x, y }; continue; }
        const gap = Math.min(...placed.map((q) => Math.hypot(q.x - x, q.y - y) - q.r - r), 1e9);
        if (gap > 8) { best = { x, y }; break; }
        if (!best || gap > best.gap) best = { x, y, gap };
      }
      best ||= fallback;
      p.x = best.x;
      p.y = best.y;
      p.rest = (Math.random() - 0.5) * 0.5;
      p.rot = p.rest;
      placed.push({ x: p.x, y: p.y, r });
    });
  }

  /* ------------------------------------------------------------ sensores */
  _bindMotion() {
    const onOrient = (ev) => {
      if (ev.beta == null || ev.gamma == null) return;
      const b = clamp(ev.beta, -90, 90), g = clamp(ev.gamma, -90, 90);
      if (!this._base) this._base = { b, g };
      this._orient = { b, g };
      this.hasMotion = true;
    };
    const onMotion = (ev) => {
      const a = ev.accelerationIncludingGravity;
      if (!a || a.x == null) return;
      // Filtro pasa-altos: lo que queda es el sacudón, sin la gravedad.
      if (!this._lp) this._lp = { x: a.x, y: a.y, z: a.z };
      const lp = this._lp;
      lp.x = lerp(lp.x, a.x, 0.12); lp.y = lerp(lp.y, a.y, 0.12); lp.z = lerp(lp.z, a.z, 0.12);
      const lin = { x: a.x - lp.x, y: a.y - lp.y, z: a.z - lp.z };
      const mag = Math.hypot(lin.x, lin.y, lin.z);
      const now = performance.now();
      if (mag > 11 && now - this._lastShake > 150) {
        this._lastShake = now;
        this.shake(Math.min(mag / 25, 1.4), lin);
      }
    };
    addEventListener('deviceorientation', onOrient);
    addEventListener('devicemotion', onMotion);
    this._unbindMotion = () => {
      removeEventListener('deviceorientation', onOrient);
      removeEventListener('devicemotion', onMotion);
    };
  }

  /** Sacudón: las letras sueltas saltan de acá para allá. */
  shake(power = 1, dir = { x: 0, y: 0 }) {
    if (this.unlocked) return;
    this.pieces.forEach((p) => {
      if (p.mode !== 'free') return;
      const a = Math.random() * Math.PI * 2;
      const k = (700 + Math.random() * 900) * power;
      p.vx += Math.cos(a) * k - dir.x * 40 * power;
      p.vy += Math.sin(a) * k + dir.y * 40 * power;
      p.vrot += (Math.random() - 0.5) * 9 * power;
    });
    haptic(14);
    audio.play('knock');
  }

  /* ------------------------------------------------------------ arrastre */
  _grab(p, ev) {
    if (this.unlocked || ev.button > 0 || this.drag) return;
    ev.preventDefault();
    if (p.mode === 'slot' || p.mode === 'snap') this._unslot(p);
    p.mode = 'drag';
    p.z = Math.max(p.z, 0.92); // al tomarla se enfoca y queda nítida
    this.drag = { p, id: ev.pointerId, ox: ev.clientX - this._rx(p.x), oy: ev.clientY - this._ry(p.y), vx: 0, vy: 0, t: performance.now() };
    p.el.setPointerCapture?.(ev.pointerId);
    p.el.classList.add('is-held');
    this.root.classList.add('is-dragging');
    this.msg.textContent = '';
    audio.play('lift');
    haptic(6);

    const move = (e2) => {
      if (e2.pointerId !== this.drag?.id) return;
      const d = this.drag;
      const now = performance.now();
      const nx = this._lx(e2.clientX - d.ox), ny = this._ly(e2.clientY - d.oy);
      const dtm = Math.max(1, now - d.t) / 1000;
      d.vx = lerp(d.vx, (nx - p.x) / dtm, 0.35);
      d.vy = lerp(d.vy, (ny - p.y) / dtm, 0.35);
      d.t = now;
      p.x = clamp(nx, 0, this.W);
      p.y = clamp(ny, this.top, this.H);
      this._hover(this._slotAt(p.x, p.y));
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 350 && now - (this._metalT || 0) > Math.max(70, 200 - sp / 20)) { this._metalT = now; audio.play('metal'); }
    };
    const up = (e2) => {
      if (e2.pointerId !== this.drag?.id) return;
      const d = this.drag;
      this.drag = null;
      p.el.removeEventListener('pointermove', move);
      p.el.removeEventListener('pointerup', up);
      p.el.removeEventListener('pointercancel', up);
      p.el.classList.remove('is-held');
      this.root.classList.remove('is-dragging');
      this._hover(-1);
      const target = e2.type === 'pointercancel' ? -1 : this._slotAt(p.x, p.y);
      if (target >= 0) { this._place(p, target); return; }
      p.mode = 'free';
      const sp = Math.hypot(d.vx, d.vy), cap = 2400;
      const k = sp > cap ? cap / sp : 1;
      p.vx = d.vx * k;
      p.vy = d.vy * k;
      p.vrot = clamp(d.vx / 400, -6, 6);
      if (performance.now() - d.t > 120) { p.vx = 0; p.vy = 0; } // la soltó quieta
    };
    p.el.addEventListener('pointermove', move);
    p.el.addEventListener('pointerup', up);
    p.el.addEventListener('pointercancel', up);
  }

  // coordenadas: escena <-> viewport
  _rx(x) { return x + this.root.getBoundingClientRect().left; }
  _ry(y) { return y + this.root.getBoundingClientRect().top; }
  _lx(x) { return x - this.root.getBoundingClientRect().left; }
  _ly(y) { return y - this.root.getBoundingClientRect().top; }

  /** Hueco más cercano al centro de la letra, con un margen generoso para el dedo. */
  _slotAt(x, y) {
    let best = -1, bd = Infinity;
    this.slotRects.forEach((r, i) => {
      const mx = r.w * 0.45, my = r.h * 0.5;
      if (x < r.x - mx || x > r.x + r.w + mx || y < r.y - my || y > r.y + r.h + my) return;
      const d = Math.hypot(x - (r.x + r.w / 2), y - (r.y + r.h / 2));
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  _hover(i) {
    if (i === this._hovered) return;
    this._hovered = i;
    this.slotEls.forEach((s, k) => s.classList.toggle('is-hover', k === i));
    if (i >= 0) { audio.play('hover'); haptic(4); }
  }

  _unslot(p) {
    if (p.slot != null && this.slots[p.slot] === p) {
      this.slotEls[p.slot].classList.remove('is-full');
      this.slots[p.slot] = null;
    }
    p.slot = null;
  }

  _place(p, i) {
    const other = this.slots[i];
    if (other && other !== p) this._eject(other);
    this._unslot(p);
    this.slots[i] = p;
    p.slot = i;
    p.mode = 'snap';
    p.vx = p.vy = 0;
    p.z = 1;
    this.slotEls[i].classList.add('is-full');
    this.slotEls[i].classList.remove('is-flash');
    void this.slotEls[i].offsetWidth;
    this.slotEls[i].classList.add('is-flash');
    if (!this._quiet) { audio.play('clink'); haptic(12); }
    this._paintStatus();
    this._check();
  }

  /** Saca una letra de la cerradura y la tira hacia arriba. */
  _eject(p, quiet = false) {
    this._unslot(p);
    p.mode = 'free';
    p.vx = (Math.random() - 0.5) * 700;
    p.vy = -700 - Math.random() * 400;
    p.vrot = (Math.random() - 0.5) * 10;
    if (!quiet) audio.play('knock');
    this._paintStatus();
  }

  _paintStatus() {
    const t = TEXT.code;
    this.status.textContent = `${t.status} ${this.slots.map((p) => p?.ch ?? t.empty).join(' · ')}`;
  }

  async _check() {
    if (this.slots.includes(null) || this.unlocked) return;
    const word = this.slots.map((p) => p.ch).join('');
    if (word === WORD) return this._unlock();

    const lines = TEXT.code.wrong;
    this.msg.textContent = lines[this.attempts % lines.length];
    this.attempts++;
    this.plate.classList.remove('is-wrong');
    void this.plate.offsetWidth;
    this.plate.classList.add('is-wrong');
    audio.play('error');
    haptic([30, 50, 30]);
    await wait(520);
    // Saltan sólo las que no van ahí.
    this.slots.forEach((p, i) => { if (p && p.ch !== WORD[i]) this._eject(p, true); });
    audio.play('knock');
    if (this.attempts >= (TEXT.code.clueAfter ?? 3)) { await wait(500); this._showClue(); }
  }

  /** Tres intentos fallidos: el Imperio le tira una pista a Juan. */
  _showClue() {
    if (!this.root || this.unlocked || !this.clue.hidden) return;
    this.clue.hidden = false;
    void this.clue.offsetWidth;
    this.clue.classList.add('is-on');
    audio.play('unfold');
    haptic(10);
    this.clue.querySelector('.lock__clueok').focus({ preventScroll: true });
  }

  _hideClue() {
    if (this.clue.hidden || !this.clue.classList.contains('is-on')) return;
    this.clue.classList.remove('is-on');
    audio.play('tap');
    setTimeout(() => { if (!this.clue.classList.contains('is-on')) this.clue.hidden = true; }, 450);
  }

  async _unlock() {
    this.unlocked = true;
    this.msg.textContent = '';
    this.root.classList.add('is-granted');
    this.plate.classList.add('is-granted');
    const quiet = this.revisit;
    if (!quiet) { audio.play('unlock'); haptic([10, 60, 24]); }
    // Lo que sobra se cae de la mesa.
    this.pieces.forEach((p) => {
      if (p.mode === 'slot' || p.mode === 'snap') return;
      p.mode = 'fall';
      p.el.classList.add('is-gone');
    });
    await wait(420);
    if (quiet) return; // las flechas llevan a donde quiera
    audio.play('stamp');
    await wait(1600);
    if (this.root) this.manager.next();
  }

  /* ------------------------------------------------------------ simulación */
  _step(dt, now) {
    const rm = reducedMotion();
    // Inclinación relativa a cómo la sostiene: la referencia se acomoda despacio,
    // así las letras se deslizan cuando la inclina y se quedan amontonadas después.
    let gx = 0, gy = 0;
    if (this._orient && this._base) {
      const o = this._orient, b = this._base;
      const k = Math.min(1, dt / 3.2);
      b.b = lerp(b.b, o.b, k);
      b.g = lerp(b.g, o.g, k);
      gx = Math.sin(((o.g - b.g) * Math.PI) / 180);
      gy = Math.sin(((o.b - b.b) * Math.PI) / 180);
      const m = Math.hypot(gx, gy);
      if (m < 0.035) { gx = 0; gy = 0; }
    }
    this.tilt.x = lerp(this.tilt.x, gx, Math.min(1, dt * 10));
    this.tilt.y = lerp(this.tilt.y, gy, Math.min(1, dt * 10));
    const G = 2600;

    const free = this.pieces.filter((p) => p.mode === 'free');
    for (const p of free) {
      p.vx += this.tilt.x * G * dt;
      p.vy += this.tilt.y * G * dt;
      const tilted = Math.hypot(this.tilt.x, this.tilt.y) > 0.05;
      const damp = Math.exp(-dt * (tilted ? 1.4 : 2.6)); // rozamiento con la mesa
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      this._walls(p, now);
    }
    // Choques entre letras (la que se arrastra empuja sin ceder).
    const bodies = this.pieces.filter((p) => p.mode === 'free' || p.mode === 'drag');
    for (let a = 0; a < bodies.length; a++) {
      for (let b = a + 1; b < bodies.length; b++) {
        const p = bodies[a], q = bodies[b];
        const dx = q.x - p.x, dy = q.y - p.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const min = this._radius(p) + this._radius(q);
        if (d >= min) continue;
        const nx = dx / d, ny = dy / d, over = min - d;
        const wp = p.mode === 'drag' ? 0 : q.mode === 'drag' ? 1 : 0.5;
        const wq = 1 - wp;
        p.x -= nx * over * wp; p.y -= ny * over * wp;
        q.x += nx * over * wq; q.y += ny * over * wq;
        const rel = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
        if (rel < 0) {
          const j = -1.3 * rel;
          if (p.mode === 'free') { p.vx -= nx * j * wp * 2 * 0.5; p.vy -= ny * j * wp * 2 * 0.5; p.vrot -= j / 600; }
          if (q.mode === 'free') { q.vx += nx * j * wq * 2 * 0.5; q.vy += ny * j * wq * 2 * 0.5; q.vrot += j / 600; }
        }
      }
    }

    const t = (now - (this._t0 ?? now)) / 1000;
    // Las ranuras se miden en vivo: la cerradura entra con animación (y tiembla al abrirse),
    // así cada letra queda centrada en su ranura y no corrida.
    if (this.pieces.some((p) => p.mode === 'slot' || p.mode === 'snap')) {
      const r0 = this.root.getBoundingClientRect();
      this.slotRects = this.slotEls.map((n) => {
        const b = n.getBoundingClientRect();
        return { x: b.left - r0.left, y: b.top - r0.top, w: b.width, h: b.height };
      });
    }
    this.pieces.forEach((p, i) => {
      // Aparición escalonada.
      p.appear = rm ? 1 : clamp((t - i * 0.09) / 0.7, 0, 1);
      const ap = 1 - Math.pow(1 - p.appear, 3);

      let target;
      if (p.mode === 'drag') target = Math.max(0.66 + 0.62 * p.z, 1.02) * 1.14 * (1 + (p.size - 1) * 0.4);
      else if (p.mode === 'slot' || p.mode === 'snap') {
        // que entre en la ranura por alto y por ancho (las letras anchas, como la E, se achican un poco)
        const r = this.slotRects[p.slot];
        target = Math.min((r.h * 0.8) / this.B, (r.w * 0.86) / p.w);
      }
      else target = (0.66 + 0.62 * p.z) * p.size * (p.fit || 1);
      p.s = rm ? target : lerp(p.s, target, Math.min(1, dt * 12));

      if (p.mode === 'snap' || p.mode === 'slot') {
        const r = this.slotRects[p.slot];
        const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
        const k = rm ? 1 : Math.min(1, dt * 16);
        p.x = lerp(p.x, cx, k);
        p.y = lerp(p.y, cy, k);
        p.rot = lerp(p.rot, 0, k);
        if (p.mode === 'snap' && Math.hypot(p.x - cx, p.y - cy) < 0.5) p.mode = 'slot';
      } else if (p.mode === 'drag') {
        p.rot = lerp(p.rot, clamp((this.drag?.vx ?? 0) / 3000, -0.25, 0.25), Math.min(1, dt * 10));
      } else if (p.mode === 'fall') {
        p.vy += 2400 * dt;
        p.y += p.vy * dt;
        p.x += p.vx * dt;
        p.rot += p.vrot * dt;
      } else {
        p.vrot *= Math.exp(-dt * 3);
        p.rot += p.vrot * dt;
        p.rot = lerp(p.rot, p.rest, Math.min(1, dt * 0.8));
      }

      // Flotan apenas mientras nadie las toca (sin sensores ni movimiento reducido).
      let fx = 0, fy = 0;
      if (p.mode === 'free' && !rm && !this.hasMotion) {
        fx = Math.sin(now / 1700 + p.phase) * 3;
        fy = Math.cos(now / 1300 + p.phase * 1.3) * 4;
      }
      const s = p.s * (0.82 + 0.18 * ap);
      const x = p.x + fx - p.w / 2, y = p.y + fy - p.h / 2 - (1 - ap) * 26;
      p.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${p.rot.toFixed(3)}rad) scale(${s.toFixed(3)})`;
      p.el.style.opacity = p.mode === 'fall' ? '' : ap.toFixed(3);

      // Foco y sombra según la distancia (sólo cuando cambia).
      const free2 = p.mode === 'free' || p.mode === 'fall';
      const blur = rm || !free2 ? 0 : Math.round(Math.max(0, 0.78 - p.z) * 5 * 10) / 10;
      if (blur !== p._blur) { p._blur = blur; p.el.style.setProperty('--blur', `${blur}px`); }
      const lift = p.mode === 'drag' ? 3 : p.mode === 'slot' || p.mode === 'snap' ? 0 : p.z > 0.6 ? 2 : 1;
      if (lift !== p._lift) { p._lift = lift; p.el.dataset.lift = lift; }
      p.el.style.zIndex = p.mode === 'drag' ? 1000 : p.mode === 'slot' || p.mode === 'snap' ? 300 + i : Math.round(p.z * 100);
    });
  }

  _walls(p, now) {
    const r = this._radius(p);
    const minX = r, maxX = this.W - r, minY = this.top + r, maxY = this.H - r;
    let hit = 0;
    if (p.x < minX) { p.x = minX; hit = Math.max(hit, -p.vx); p.vx = Math.abs(p.vx) * 0.38; }
    if (p.x > maxX) { p.x = maxX; hit = Math.max(hit, p.vx); p.vx = -Math.abs(p.vx) * 0.38; }
    if (p.y < minY) { p.y = minY; hit = Math.max(hit, -p.vy); p.vy = Math.abs(p.vy) * 0.38; }
    if (p.y > maxY) { p.y = maxY; hit = Math.max(hit, p.vy); p.vy = -Math.abs(p.vy) * 0.38; }
    if (hit > 0) {
      p.vrot += (Math.random() - 0.5) * hit / 300;
      if (hit > 260 && now - this._lastKnock > 90) { this._lastKnock = now; audio.play('knock'); }
    }
  }

  async leave() {
    this.root.classList.add('is-out');
    await wait(800);
  }

  destroy() {
    cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
    this._unbindMotion?.();
  }
}
