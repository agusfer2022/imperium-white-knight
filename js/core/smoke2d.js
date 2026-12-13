/* Humo 2D sobre <canvas>: volutas de ruido que suben despacio.
   Se dibuja a media resolución (el humo es borroso de todos modos) y con
   tres tintes: ceniza, carmesí profundo y un brillo carmesí aditivo. */

function puff(seed, size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  // ruido de valor con interpolación suave
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const N = 32;
  const grid = Array.from({ length: N * N }, rnd);
  const at = (x, y) => grid[((y % N) + N) % N * N + ((x % N) + N) % N];
  const noise = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c2 = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = x / size, ny = y / size;
      let f = 0, amp = 0.5, fr = 3;
      for (let o = 0; o < 4; o++) { f += amp * noise(nx * fr + seed, ny * fr - seed); amp *= 0.5; fr *= 2; }
      const dx = nx - 0.5, dy = ny - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 2;
      const fall = Math.max(0, 1 - r);
      const a = Math.min(1, Math.max(0, f * 2.3 - 0.8)) * fall * fall * 1.3;
      const i = (y * size + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
      img.data[i + 3] = Math.min(255, a * 255);
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

function tint(src, color) {
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  const g = c.getContext('2d');
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

const TINTS = {
  ash: '#615958',
  deep: '#5c0714',
  glow: '#ff133a',
};

export class Smoke2D {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{ reduced?: boolean, rate?: number, sources?: (w:number,h:number)=>{x:number,y:number,spread:number}, scale?: number }} opts
   */
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reduced = !!opts.reduced;
    this.rate = opts.rate ?? 5;          // volutas por segundo
    this.source = opts.source ?? ((w, h) => ({ x: w * (0.1 + Math.random() * 0.8), y: h * 1.05 }));
    this.res = opts.res ?? 0.5;
    this.intensity = opts.intensity ?? 1;
    this.glowRatio = opts.glow ?? 0.22;     // proporción de volutas con brillo carmesí
    this.parts = [];
    this.acc = 0;
    const base = [puff(1.3), puff(4.7), puff(8.1)];
    const tints = { ...TINTS, ...(opts.tints || {}) };
    this.tex = Object.fromEntries(Object.entries(tints).map(([k, c]) => [k, base.map((b) => tint(b, c))]));
    this._resize = () => this.resize();
    window.addEventListener('resize', this._resize);
    this.resize();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.w = Math.max(1, r.width);
    this.h = Math.max(1, r.height);
    this.canvas.width = Math.round(this.w * this.res);
    this.canvas.height = Math.round(this.h * this.res);
  }

  spawn(n = 1, { burst = false, at } = {}) {
    for (let i = 0; i < n; i++) {
      const p = at ? at(this.w, this.h) : this.source(this.w, this.h);
      const kind = Math.random() < (burst ? this.glowRatio * 1.6 : this.glowRatio) ? 'glow' : Math.random() < 0.55 ? 'deep' : 'ash';
      const min = Math.min(this.w, this.h);
      this.parts.push({
        x: p.x, y: p.y,
        vx: (Math.random() - 0.5) * (burst ? 60 : 14),
        vy: -(burst ? 30 + Math.random() * 60 : 10 + Math.random() * 22),
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.25,
        size: min * (burst ? 0.35 + Math.random() * 0.4 : 0.4 + Math.random() * 0.45),
        grow: min * (0.08 + Math.random() * 0.16),
        age: 0,
        life: burst ? 3 + Math.random() * 2.5 : 7 + Math.random() * 6,
        peak: kind === 'glow' ? (burst ? 0.22 : 0.1) : kind === 'deep' ? (burst ? 0.55 : 0.36) : (burst ? 0.4 : 0.28),
        kind,
        tex: Math.floor(Math.random() * 3),
      });
    }
  }

  /** Prellena la pantalla para no arrancar vacía. */
  prime(n = 14) {
    for (let i = 0; i < n; i++) {
      this.spawn(1);
      const p = this.parts[this.parts.length - 1];
      p.age = Math.random() * p.life * 0.7;
      p.y -= p.age * -p.vy;
      p.size += p.grow * p.age;
    }
  }

  burst(n = 26, at) {
    this.spawn(this.reduced ? Math.ceil(n / 3) : n, { burst: true, at });
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.acc += dt * this.rate * (this.reduced ? 0.35 : 1);
    while (this.acc >= 1) { this.acc -= 1; this.spawn(1); }
    const { ctx, res } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(res, 0, 0, res, 0, 0);
    const keep = [];
    // primero las capas normales, después el brillo aditivo
    for (const pass of ['normal', 'glow']) {
      ctx.globalCompositeOperation = pass === 'glow' ? 'lighter' : 'source-over';
      for (const p of this.parts) {
        if ((p.kind === 'glow') !== (pass === 'glow')) continue;
        if (pass === 'normal' || p.kind === 'glow') {
          p.age += dt;
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.vx *= 1 - 0.4 * dt; p.vy *= 1 - 0.12 * dt;
          p.rot += p.vr * dt;
          p.size += p.grow * dt;
        }
        const k = p.age / p.life;
        if (k >= 1) continue;
        keep.push(p);
        const a = Math.sin(Math.PI * Math.min(1, k)) ** 1.4 * p.peak * this.intensity;
        if (a < 0.004) continue;
        ctx.globalAlpha = Math.min(1, a);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(this.tex[p.kind][p.tex], -p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      }
    }
    this.parts = keep;
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  start() {
    if (this._raf) return;
    let last = performance.now();
    const loop = (t) => {
      this._raf = requestAnimationFrame(loop);
      this.update((t - last) / 1000);
      last = t;
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() { cancelAnimationFrame(this._raf); this._raf = 0; }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._resize);
    this.parts = [];
  }
}
