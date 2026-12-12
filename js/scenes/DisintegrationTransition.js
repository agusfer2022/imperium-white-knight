/* ESCENA 04 — THE DISINTEGRATION
   La tinta se desprende del papel, el papel se erosiona en fragmentos
   que se vuelven polvo y el viento se los lleva. Las palabras desaparecen;
   lo que construimos permanece.

   Técnica:
   - Un campo de ruido (fbm) define en qué orden se erosiona cada zona.
   - Ese campo, con un umbral que avanza, se convierte en una máscara
     (mask-image) aplicada a la superficie visible de la carta.
   - Un canvas superpuesto dibuja el borde quemado del frente de erosión
     y las partículas que se desprenden de él. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, rng, escapeHTML as e } from '../core/utils.js';

/* ---------------------------------------------------------------- ruido */
function makeNoise(seed = 13) {
  const r = rng(seed);
  const N = 256;
  const perm = new Uint8Array(N * 2);
  const vals = new Float32Array(N);
  for (let i = 0; i < N; i++) { perm[i] = i; vals[i] = r(); }
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < N; i++) perm[N + i] = perm[i];
  const lattice = (x, y) => vals[perm[(perm[x & 255] + y) & 511]];
  const smooth = (t) => t * t * (3 - 2 * t);
  const value = (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const a = lattice(xi, yi), b = lattice(xi + 1, yi), c = lattice(xi, yi + 1), d = lattice(xi + 1, yi + 1);
    const u = smooth(xf), v = smooth(yf);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => {
    let s = 0, amp = 0.55, f = 1, norm = 0;
    for (let o = 0; o < 4; o++) { s += value(x * f, y * f) * amp; norm += amp; amp *= 0.5; f *= 2.03; }
    return s / norm;
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const PAPER_TONES = ['#E8E0CF', '#ddd2bb', '#C9B995', '#b8a57e', '#d8cdb6'];
const INK_TONES = ['#17120c', '#2b241a', '#3d3427'];
const EMBER_TONES = ['#A88A50', '#c9a25a', '#FF133A'];

export class DisintegrationTransition {
  constructor({ surface, paper, inks = [] }) {
    this.surface = surface;   // elemento del tamaño de la pantalla que se enmascara
    this.paper = paper;       // para emitir partículas sólo donde hay papel
    this.inks = inks;
  }

  async play() {
    const t = TEXT.disintegration;
    this.layer = el(`
      <div class="dust" aria-hidden="false">
        <canvas class="dust__canvas" aria-hidden="true"></canvas>
        <div class="dust__words" role="status" aria-live="polite">
          ${t.lines.map((l, i) => `<p class="dust__line dust__line--${i}">${e(l)}</p>`).join('')}
        </div>
      </div>`);
    document.body.append(this.layer);
    const lines = [...this.layer.querySelectorAll('.dust__line')];

    audio.play('disintegrate');
    haptic([8, 30, 8, 30, 8]);

    if (reducedMotion()) {
      this.surface.style.transition = 'opacity 0.6s';
      this.surface.style.opacity = '0';
      lines.forEach((l) => l.classList.add('is-on'));
      await wait(2600);
      this.fadeOutLater();
      return;
    }

    // 1) La tinta se desprende: el color se va, queda un humo de tinta que sube.
    const visible = this.inks.filter((p) => {
      const r = p.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    visible.forEach((p, i) => {
      p.style.animationDelay = `${(i * 0.12 + Math.random() * 0.2).toFixed(2)}s`;
      p.classList.add('is-lifting');
    });

    // 2) El papel se erosiona.
    const run = this.erode(3600, 450);

    await wait(2300);
    lines[0].classList.add('is-on');
    await wait(1400);
    lines[1].classList.add('is-on');
    await run;
    await wait(1400);
    this.fadeOutLater();
  }

  /** Las frases quedan un instante sobre la escena siguiente y se apagan solas. */
  fadeOutLater() {
    setTimeout(() => {
      this.layer?.classList.add('is-gone');
      setTimeout(() => this.layer?.remove(), 1800);
    }, 700);
  }

  erode(duration, delay) {
    return new Promise((resolve) => {
      const W = innerWidth, H = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const canvas = this.layer.querySelector('canvas');
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);

      // Rejilla del campo de erosión (≈ 7 px por celda).
      const gw = Math.max(40, Math.round(W / 7));
      const gh = Math.max(60, Math.round(H / 7));
      const cw = W / gw, ch = H / gh;
      const noise = makeNoise(13);
      const field = new Float32Array(gw * gh);
      for (let y = 0; y < gh; y++) {
        for (let x = 0; x < gw; x++) {
          const nx = x / gw, ny = y / gh;
          // El viento entra desde abajo a la izquierda y se lleva el papel hacia arriba a la derecha.
          const dir = (1 - ny) * 0.55 + nx * 0.45;
          const grain = noise(nx * 7, ny * 7 * (H / W) * 0.7);
          const fine = noise(nx * 16 + 11, ny * 16 * (H / W) * 0.7 + 7);
          field[y * gw + x] = clamp01(dir * 0.5 + grain * 0.38 + fine * 0.12);
        }
      }
      // Normalizar a 0..1 para que la erosión ocupe todo el tiempo.
      let mn = 1, mx = 0;
      for (const v of field) { if (v < mn) mn = v; if (v > mx) mx = v; }
      for (let i = 0; i < field.length; i++) field[i] = (field[i] - mn) / (mx - mn || 1);

      // Máscara: un canvas chico que se escala con suavizado.
      const mask = document.createElement('canvas');
      mask.width = gw; mask.height = gh;
      const mctx = mask.getContext('2d');
      const img = mctx.createImageData(gw, gh);
      for (let i = 0; i < gw * gh; i++) { img.data[i * 4] = 255; img.data[i * 4 + 1] = 255; img.data[i * 4 + 2] = 255; img.data[i * 4 + 3] = 255; }
      // Borde quemado: otra rejilla chica, escalada con suavizado sobre la capa.
      const burn = document.createElement('canvas');
      burn.width = gw; burn.height = gh;
      const bctx = burn.getContext('2d');
      const bimg = bctx.createImageData(gw, gh);
      for (let i = 0; i < gw * gh; i++) { bimg.data[i * 4] = 42; bimg.data[i * 4 + 1] = 29; bimg.data[i * 4 + 2] = 16; }
      // La máscara final se escala x3 con suavizado: bordes orgánicos, no en escalones.
      const big = document.createElement('canvas');
      big.width = gw * 3; big.height = gh * 3;
      const gctx = big.getContext('2d');
      gctx.imageSmoothingEnabled = true;
      gctx.imageSmoothingQuality = 'high';
      const s = this.surface.style;
      s.webkitMaskSize = s.maskSize = '100% 100%';
      s.webkitMaskRepeat = s.maskRepeat = 'no-repeat';

      const pr = this.paper.getBoundingClientRect();
      const onPaper = (x, y) => x > pr.left && x < pr.right && y > pr.top && y < pr.bottom;

      const parts = [];
      const MAX = W * H > 500000 ? 2600 : 1900;
      const spawn = (x, y) => {
        if (parts.length >= MAX) return;
        const roll = Math.random();
        const tone = roll < 0.8 ? PAPER_TONES[(Math.random() * PAPER_TONES.length) | 0]
          : roll < 0.95 ? INK_TONES[(Math.random() * INK_TONES.length) | 0]
          : EMBER_TONES[(Math.random() * EMBER_TONES.length) | 0];
        const size = 0.8 + Math.random() * (roll < 0.8 ? 2.6 : 1.6);
        parts.push({
          x: x + (Math.random() - 0.5) * cw, y: y + (Math.random() - 0.5) * ch,
          vx: 8 + Math.random() * 30, vy: -10 - Math.random() * 34,
          life: 0, max: 1.3 + Math.random() * 1.6,
          size, tone, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 6,
          flake: size > 2.2 && Math.random() < 0.5,
          seed: Math.random() * 100,
        });
      };

      const t0 = performance.now() + delay;
      let last = performance.now();
      let prevT = -0.06;
      let lastMask = 0;
      const sparks = [];

      const frame = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        const p = clamp01((now - t0) / duration);
        // Curva: empieza despacio, se acelera, termina suave.
        const T = p < 1 ? -0.06 + 1.14 * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2) : 1.2;

        ctx.clearRect(0, 0, W, H);

        // Máscara + borde quemado + emisión de partículas.
        const band = 0.05;
        const data = img.data;
        const bdata = bimg.data;
        for (let gy = 0; gy < gh; gy++) {
          for (let gx = 0; gx < gw; gx++) {
            const i = gy * gw + gx;
            const v = field[i];
            data[i * 4 + 3] = 255 * smoothstep(T - 0.012, T + 0.03, v);
            const x = (gx + 0.5) * cw, y = (gy + 0.5) * ch;
            let b = 0;
            if (v >= T - 0.01 && v < T + band && onPaper(x, y)) {
              const k = 1 - Math.abs(v - T) / band;
              b = 235 * k * k;
              if (k > 0.8 && Math.random() < 0.035) sparks.push(x, y, k);
            }
            bdata[i * 4 + 3] = b;
            if (v >= prevT && v < T && onPaper(x, y) && Math.random() < 0.8) {
              spawn(x, y);
              if (Math.random() < 0.15) spawn(x, y);
            }
          }
        }
        bctx.putImageData(bimg, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.globalAlpha = 0.85;
        ctx.drawImage(burn, 0, 0, W, H);
        ctx.fillStyle = '#d9a95a';
        for (let j = 0; j < sparks.length; j += 3) {
          ctx.globalAlpha = 0.6 * sparks[j + 2];
          ctx.fillRect(sparks[j] - 1, sparks[j + 1] - 1, 2, 2);
        }
        sparks.length = 0;
        ctx.globalAlpha = 1;
        prevT = T;

        if (now - lastMask > 33 || p >= 1) {
          lastMask = now;
          mctx.putImageData(img, 0, 0);
          gctx.clearRect(0, 0, big.width, big.height);
          gctx.drawImage(mask, 0, 0, big.width, big.height);
          const url = `url(${big.toDataURL()})`;
          s.webkitMaskImage = s.maskImage = url;
        }

        // Partículas: suben y derivan con turbulencia; se achican hasta ser polvo.
        for (let i = parts.length - 1; i >= 0; i--) {
          const q = parts[i];
          q.life += dt;
          if (q.life >= q.max) { parts.splice(i, 1); continue; }
          const a = q.life / q.max;
          const curl = Math.sin(q.y * 0.02 + q.seed + now * 0.0012) * 22 + Math.cos(q.x * 0.015 + q.seed) * 10;
          q.vx += (curl + 14) * dt;
          q.vy += (-16 + Math.cos(q.x * 0.02 + q.seed + now * 0.001) * 12) * dt;
          q.vx *= 0.985; q.vy *= 0.985;
          q.x += q.vx * dt; q.y += q.vy * dt;
          q.rot += q.vr * dt;
          const sz = q.size * (1 - a * 0.75);
          ctx.globalAlpha = (a < 0.1 ? a / 0.1 : 1) * (1 - a) * 0.95;
          ctx.fillStyle = q.tone;
          if (q.flake) {
            ctx.save();
            ctx.translate(q.x, q.y);
            ctx.rotate(q.rot);
            ctx.fillRect(-sz, -sz * 0.45, sz * 2, sz * 0.9);
            ctx.restore();
          } else {
            ctx.fillRect(q.x - sz / 2, q.y - sz / 2, sz, sz);
          }
        }
        ctx.globalAlpha = 1;

        if (p < 1 || parts.length) {
          requestAnimationFrame(frame);
        } else {
          this.surface.style.visibility = 'hidden';
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }
}
