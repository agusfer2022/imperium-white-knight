// LiquidMirror — superficie de espejo líquido (mercurio cromado) en WebGL 1.
// Componente independiente, sin dependencias.
//
//   import { LiquidMirror } from './js/fx/LiquidMirror.js';
//   const lm = new LiquidMirror(canvas, { intensity: 1, speed: 1, amplitude: 1 });
//   lm.set({ intensity: 1.4 });        // cambiar parámetros en vivo
//   lm.ripple(0.5, 0.5, 1);            // ripple a mano (coordenadas 0..1 del canvas)
//   lm.setImage('foto.webp', 0.6);     // opcional: algo reflejado dentro del metal
//   lm.setImage('casco.webp', 0.7, { crop: { cx: .5, cy: .5, h: .5, mirror: true }, fade: true });
//   lm.destroy();
//
// La altura del líquido es la suma de: una ondulación orgánica (ruido con
// dominio deformado), un hundimiento bajo el dedo/cursor y hasta 16 ripples
// que viajan como anillos amortiguados. De esa altura salen las normales, que
// reflejan un estudio oscuro (franjas de luz que dan el aspecto cromado),
// más dos luces especulares: una blanca que sigue al cursor y una carmesí.

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const MAX_RIPPLES = 16;

const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
#define MAXR ${MAX_RIPPLES}
uniform vec2  uRes;
uniform float uFlow;        // tiempo de la ondulación (ya multiplicado por la velocidad)
uniform float uClock;       // reloj real, para los ripples
uniform vec2  uMouse;       // 0..1
uniform float uHover;       // 0..1, cuánto pesa el dedo/cursor
uniform float uIntensity;   // fuerza visual de la distorsión
uniform float uAmp;         // amplitud de las ondas
uniform float uAccentAmt;   // cuánto carmesí
uniform vec3  uAccent;
uniform vec4  uRip[MAXR];   // x, y (0..1), t0, fuerza
uniform sampler2D uImg;
uniform float uImgMix;
uniform float uImgGain;
uniform float uImgFeather;
uniform vec4  uImgRect;     // escala xy, offset zw (cover)

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
const mat2 ROT = mat2(1.6, 1.2, -1.2, 1.6);
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p = ROT * p; a *= 0.5; } return v; }
float fbm2(vec2 p) { return 0.5 * noise(p) + 0.25 * noise(ROT * p); }

float aspect() { return uRes.x / uRes.y; }

// altura del líquido en p (coordenadas con aspecto corregido); w = deformación del dominio
float height(vec2 p, vec2 w) {
  vec2 q = p * 1.8 + w;
  float h = (fbm(q + vec2(0.0, uFlow * 0.06)) - 0.5) * 0.1;       // mercurio: calmo, ondas grandes
  vec2 m = vec2(uMouse.x * aspect(), uMouse.y);
  vec2 dm = p - m;
  h -= 0.035 * exp(-dot(dm, dm) * 40.0) * uHover;            // el dedo hunde la superficie
  for (int i = 0; i < MAXR; i++) {
    vec4 r = uRip[i];
    float age = uClock - r.z;
    if (r.w <= 0.0 || age < 0.0 || age > 5.0) continue;
    float d = length(p - vec2(r.x * aspect(), r.y));
    float x = d - age * 0.42;                                // frente de onda que avanza
    float env = exp(-x * x * 26.0) * exp(-age * 0.9) * r.w;
    h += sin(x * 30.0) * env * 0.06 / (1.0 + d * 2.0);
  }
  return h * uAmp;
}

// el estudio que se refleja: negro, grafito, franjas cromadas y una luz carmesí
vec3 env(vec3 r) {
  float y = r.y, x = r.x;
  vec3 c = mix(vec3(0.008, 0.008, 0.01), vec3(0.075, 0.078, 0.085), smoothstep(-1.0, 1.0, y));
  c += vec3(0.95, 0.96, 1.0) * (1.0 - smoothstep(0.012, 0.03, abs(y - 0.40))) * 1.2;   // softbox alto: borde nítido = cromo
  c += vec3(0.5, 0.52, 0.55) * (1.0 - smoothstep(0.02, 0.05, abs(y - 0.16))) * 0.4;   // franja media
  c += vec3(0.7, 0.72, 0.76) * (1.0 - smoothstep(0.008, 0.02, abs(y - 0.64))) * 0.7;  // franjas finas extra
  c += vec3(0.4, 0.41, 0.44) * (1.0 - smoothstep(0.006, 0.018, abs(y + 0.06))) * 0.6;
  c += vec3(0.3, 0.31, 0.33) * (1.0 - smoothstep(0.004, 0.016, abs(y + 0.30))) * 0.8; // línea de horizonte
  c += vec3(0.8, 0.82, 0.86) * (1.0 - smoothstep(0.015, 0.035, abs(x + 0.55))) * smoothstep(-0.4, 0.5, y) * 0.5; // ventana vertical
  c += uAccent * smoothstep(0.55, 1.1, x) * smoothstep(0.5, -0.5, y) * 0.45 * uAccentAmt;           // carmesí de costado
  c += uAccent * (1.0 - smoothstep(0.006, 0.02, abs(y + 0.55))) * 0.6 * uAccentAmt;                 // hilo carmesí abajo
  return c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = vec2(uv.x * aspect(), uv.y);
  vec2 w = vec2(fbm2(p * 1.3 + uFlow * 0.05), fbm2(p * 1.3 + vec2(5.2, 1.3) - uFlow * 0.04)) * 1.6;
  float e = 1.5 / uRes.y;
  float h  = height(p, w);
  float hx = height(p + vec2(e, 0.0), w) - height(p - vec2(e, 0.0), w);
  float hy = height(p + vec2(0.0, e), w) - height(p - vec2(0.0, e), w);
  vec2 g = vec2(hx, hy) / (2.0 * e);
  vec3 n = normalize(vec3(-g * (0.4 + uIntensity * 0.8), 1.0));
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 r = reflect(-v, n);

  vec3 col = env(r * 1.15 + vec3((uv.x - 0.5) * 0.9, (uv.y - 0.5) * 1.5, 0.0));   // el estudio se extiende por toda la superficie

  // algo real reflejado dentro del metal (opcional)
  if (uImgMix > 0.0) {
    vec2 iu = (uv - 0.5) * uImgRect.xy + 0.5 + uImgRect.zw + n.xy * 0.12 * (0.6 + uIntensity * 0.5);
    vec3 im = texture2D(uImg, vec2(iu.x, 1.0 - iu.y)).rgb;
    // feather: el reflejo se funde hacia el borde del vidrio (0 = sin fundido)
    float fe = uImgFeather > 0.0 ? 1.0 - smoothstep(0.5 - uImgFeather, 0.5, length(uv - 0.5)) : 1.0;
    col = mix(col, col * 0.35 + im * uImgGain * fe, uImgMix);
  }

  // fresnel: las laderas de las ondas brillan más
  float fres = pow(1.0 - n.z, 1.4);
  col *= 0.72 + fres * 2.2;

  // especulares: blanca bajo el cursor, carmesí arriba a la derecha
  vec3 lp = vec3(uMouse.x * aspect(), uMouse.y, 0.55);
  vec3 L = normalize(lp - vec3(p, 0.0));
  float sW = pow(max(dot(n, normalize(L + v)), 0.0), 700.0);
  col += vec3(1.0, 0.97, 0.92) * sW * (0.8 + uIntensity * 0.9) * (0.35 + uHover * 0.65);
  vec3 L2 = normalize(vec3(aspect() * 1.1, 1.15, 0.6) - vec3(p, 0.0));
  float sR = pow(max(dot(n, normalize(L2 + v)), 0.0), 90.0);
  col += uAccent * sR * 0.9 * uAccentAmt;

  // viñeta, tonemapping suave y grano para que no haya bandas
  vec2 vc = uv - 0.5;
  col *= 1.0 - dot(vc, vc) * 1.1;
  col = col / (1.0 + col * 0.55);
  col = pow(col, vec3(0.95));
  col += (hash(gl_FragCoord.xy + fract(uClock) * 61.0) - 0.5) / 255.0 * 2.0;
  gl_FragColor = vec4(col, 1.0);
}
`;

const DEFAULTS = {
  intensity: 1,       // 0..2  fuerza visual de la distorsión y los brillos
  speed: 1,           // 0..3  velocidad de la ondulación
  amplitude: 1,       // 0..2  altura de las ondas y los ripples
  accent: '#FF133A',
  accentAmount: 1,    // 0..2
  maxDpr: 1.5,
  scale: 0.75,        // resolución interna relativa (rendimiento)
  interactive: true,  // escuchar puntero/touch sobre el canvas
  target: null,       // elemento que recibe el puntero (por defecto, el canvas)
  idleDrops: true,    // gotas sueltas cuando nadie toca
};

const hexToRgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };

export class LiquidMirror {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.o = { ...DEFAULTS, ...options };
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl');
    if (!gl) { this.supported = false; canvas.classList.add('is-nogl'); return; }
    this.supported = true;
    this.gl = gl;
    this.rip = new Float32Array(MAX_RIPPLES * 4);
    this.ri = 0;
    this.mouse = [0.5, 0.5]; this.target = [0.5, 0.5];
    this.hover = 0; this.hoverTarget = 0;
    this.flow = 0; this.t0 = performance.now(); this.last = 0;
    this.lastDrop = 0; this.lastTouch = -10; this.lastTrail = [0.5, 0.5]; this.lastTrailT = 0;
    this.visible = true;
    this.imgMix = 0; this.imgRect = [1, 1, 0, 0];
    this._build();
    this._resize = this._resize.bind(this);
    this._frame = this._frame.bind(this);
    this.ro = new ResizeObserver(this._resize); this.ro.observe(canvas);
    this.io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this._kick(); });
    this.io.observe(canvas);
    this._onVis = () => { if (!document.hidden) this._kick(); };
    document.addEventListener('visibilitychange', this._onVis);
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(this.raf); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this._build(); if (this.imgSrc) this.setImage(this.imgSrc, this.imgMixTarget); this._kick(); });
    if (this.o.interactive) this._bindPointer();
    this._resize();
    this._kick();
  }

  set(params) { Object.assign(this.o, params); if (params.accent) this.accentRgb = hexToRgb(params.accent); }

  ripple(x, y, strength = 1) {
    if (!this.supported) return;
    const i = this.ri++ % MAX_RIPPLES * 4;
    this.rip[i] = x; this.rip[i + 1] = y; this.rip[i + 2] = this._clock(); this.rip[i + 3] = strength;
  }

  // gain: brillo de la imagen reflejada (0.9 por defecto)
  // crop: { cx, cy (centro, 0..1 de la imagen, y hacia abajo), w o h (fracción visible), mirror }
  // fade: entra desde 0 en vez de aparecer de golpe
  setImage(src, mix = 0.5, { crop = null, fade = false, gain = 0.9, feather = 0 } = {}) {
    this.imgGain = gain; this.imgFeather = feather; this.imgSrc = src; this.imgMixTarget = mix; this.imgCrop = crop; this.imgFadeIn = fade;
    if (!this.gl) return;
    const img = new Image();
    img.onload = () => {
      const { gl } = this; if (!gl || this.lost || this.imgSrc !== src) return;
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.imgAr = img.width / img.height; this.imgMix = fade ? 0 : mix; this._cover(); this._kick();
    };
    img.src = src;
  }

  // cambia cuánto se ve la imagen reflejada, con transición
  setImageMix(mix) { this.imgMixTarget = mix; this.imgFadeIn = true; }

  destroy() {
    cancelAnimationFrame(this.raf); this.dead = true;
    this.ro?.disconnect(); this.io?.disconnect();
    document.removeEventListener('visibilitychange', this._onVis);
    this._unbind?.();
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  // ── interno ──
  _clock() { return (performance.now() - this.t0) / 1000; }

  _build() {
    const { gl } = this;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error('[LiquidMirror]', gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(pr); gl.useProgram(pr);
    this.pr = pr;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'aPos');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const k of ['uRes', 'uFlow', 'uClock', 'uMouse', 'uHover', 'uIntensity', 'uAmp', 'uAccentAmt', 'uAccent', 'uRip', 'uImg', 'uImgMix', 'uImgRect', 'uImgGain', 'uImgFeather'])
      this.u[k] = gl.getUniformLocation(pr, k);
    this.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    for (const [p, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]])
      gl.texParameteri(gl.TEXTURE_2D, p, v);
    gl.uniform1i(this.u.uImg, 0);
    this.accentRgb = hexToRgb(this.o.accent);
  }

  _resize() {
    const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, this.o.maxDpr) * this.o.scale;
    const w = Math.max(2, Math.round(c.clientWidth * dpr)), h = Math.max(2, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    this.gl.viewport(0, 0, w, h);
    this._cover();
    this._kick();
  }

  _cover() {
    if (!this.imgAr) return;
    const car = this.canvas.width / this.canvas.height, iar = this.imgAr, c = this.imgCrop;
    if (c) {
      let sx = c.w, sy;
      if (sx == null) { sy = c.h ?? 1; sx = sy * car / iar; } else sy = sx * iar / car;
      this.imgRect = [c.mirror ? -sx : sx, sy, (c.cx ?? 0.5) - 0.5, 0.5 - (c.cy ?? 0.5)];
    } else this.imgRect = car > iar ? [1, iar / car, 0, 0] : [car / iar, 1, 0, 0];
  }

  _bindPointer() {
    const el = this.o.target || this.canvas;
    const pos = (e) => { const r = this.canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height]; };
    const move = (e) => {
      const p = pos(e); this.target = p; this.hoverTarget = 1; this.lastTouch = this._clock();
      const t = this._clock(), dx = p[0] - this.lastTrail[0], dy = p[1] - this.lastTrail[1], d = Math.hypot(dx, dy);
      if (d > 0.035 && t - this.lastTrailT > 0.06) {        // estela: gotas chicas según la velocidad
        this.ripple(p[0], p[1], Math.min(0.55, 0.12 + d * 4)); this.lastTrail = p; this.lastTrailT = t;
      }
      this._kick();
    };
    const down = (e) => { const p = pos(e); this.target = p; this.mouse = p.slice(); this.lastTrail = p; this.hoverTarget = 1; this.ripple(p[0], p[1], 1); this.lastTouch = this._clock(); this._kick(); };
    const leave = () => { this.hoverTarget = 0; };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', down, { passive: true });
    el.addEventListener('pointerleave', leave, { passive: true });
    el.addEventListener('pointerup', leave, { passive: true });
    this._unbind = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerdown', down); el.removeEventListener('pointerleave', leave); el.removeEventListener('pointerup', leave); };
  }

  _kick() { if (!this.raf && !this.dead && !this.lost) this.raf = requestAnimationFrame(this._frame); }

  _frame(now) {
    this.raf = 0;
    if (!this.visible || document.hidden || this.lost) return;
    const { gl, u, o } = this;
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000); this.last = now;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.flow += dt * o.speed * (reduce ? 0.3 : 1);
    const k = 1 - Math.pow(0.0015, dt);                       // suavizado del cursor
    this.mouse[0] += (this.target[0] - this.mouse[0]) * k;
    this.mouse[1] += (this.target[1] - this.mouse[1]) * k;
    this.hover += (this.hoverTarget - this.hover) * (1 - Math.pow(0.02, dt));
    const t = this._clock();
    if (o.idleDrops && t - this.lastTouch > 2.5 && t - this.lastDrop > 2.2 + Math.random() * 2) {
      this.lastDrop = t; this.ripple(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6, 0.45 + Math.random() * 0.3);
    }
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uFlow, this.flow);
    gl.uniform1f(u.uClock, t);
    gl.uniform2f(u.uMouse, this.mouse[0], this.mouse[1]);
    gl.uniform1f(u.uHover, this.hover);
    gl.uniform1f(u.uIntensity, o.intensity);
    gl.uniform1f(u.uAmp, o.amplitude);
    gl.uniform1f(u.uAccentAmt, o.accentAmount);
    gl.uniform3fv(u.uAccent, this.accentRgb);
    gl.uniform4fv(u.uRip, this.rip);
    if (this.imgFadeIn && this.imgAr) this.imgMix += (this.imgMixTarget - this.imgMix) * (1 - Math.pow(0.25, dt));
    gl.uniform1f(u.uImgMix, this.imgMix);
    gl.uniform1f(u.uImgGain, this.imgGain ?? 0.9);
    gl.uniform1f(u.uImgFeather, this.imgFeather ?? 0);
    gl.uniform4fv(u.uImgRect, this.imgRect);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    this._kick();
  }
}
