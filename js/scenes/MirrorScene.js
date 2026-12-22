/* ESCENA 05 — EL ESPEJO
   Después de la carta, Juan camina por la nave (la imagen del salón, con las
   antorchas vivas) hasta un espejo dorado. El vidrio está sucio: apoya el dedo y no lo suelta, la mugre se abre
   desde el dedo y aparece su nombre como un fantasma. Después, en el mercurio
   del espejo, aparece el Caballero Negro: «Ya casi llegás, Juan…». Sigue el cofre. */
import { TEXT } from '../content.js';
import { audio } from '../core/AudioController.js';
import { el, wait, haptic, reducedMotion, escapeHTML as e, emberButton } from '../core/utils.js';
import { LiquidMirror } from '../fx/LiquidMirror.js';

const T = TEXT.mirror;
const FRAME_URL = 'assets/espejo/marco-bronce.webp';
const FRAME = { ar: 2304 / 1728, cx: 0.4995, cy: 0.5117, gw: 0.567 };   // vidrio dentro del marco
const HALL_URL = 'assets/espejo/salon-antorchas.webp';
const HALL = { w: 1449, h: 2576, mx: 726.5 / 1449, my: 1633.5 / 2576, gw: 233 };   // vidrio del espejo dentro del salón
// antorchas del salón: [x, y] del fuego (fracción de la imagen) y tamaño relativo
const TORCHES = [
  [0.1467, 0.5925, 1], [0.2462, 0.6225, 0.62], [0.3049, 0.645, 0.42], [0.3387, 0.655, 0.32],
  [0.8533, 0.590, 1], [0.7511, 0.620, 0.62], [0.6960, 0.645, 0.42], [0.6596, 0.655, 0.32],
];
const ROOM = [HALL_URL, 0.45, { crop: { cx: 0.5, cy: 0.5, h: 0.42, mirror: true } }];
const KNIGHT = ['assets/welcome/caballero-negro-arte.webp', 0.92, { crop: { cx: 0.5, cy: 0.36, h: 0.6, mirror: true }, fade: true, gain: 0.5, feather: 0.3 }];   // el Caballero de la primera parte
const CALM = { intensity: 0.7, amplitude: 0.55, speed: 0.6, accentAmount: 0.5, idleDrops: true };
const HOLD_S = 5, FADE_S = 7, WALK_S = 4.2;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lineHTML = (s) => {
  if (s.startsWith('~')) return `<span class="laugh">${e(s.slice(1))}</span>`;
  return e(s).replace(/\*(.+?)\*/g, '<b>$1</b>');
};

/* La mugre del vidrio: metal oscuro, manchas, barridos de trapo, puntos donde se
   fue el plateado y polvo. Se pinta una vez en un canvas. */
function paintGrime(cv) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = cv.width = Math.max(2, Math.round(cv.clientWidth * dpr)), H = cv.height = Math.max(2, Math.round(cv.clientHeight * dpr));
  const g = cv.getContext('2d');
  const R = Math.random;
  g.globalCompositeOperation = 'source-over';
  const base = g.createLinearGradient(0, 0, W * 0.4, H);
  base.addColorStop(0, 'rgba(62,61,62,0.95)'); base.addColorStop(0.5, 'rgba(44,43,45,0.95)'); base.addColorStop(1, 'rgba(30,29,31,0.96)');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  // manchones claros y oscuros
  for (let i = 0; i < 46; i++) {
    const x = R() * W, y = R() * H, r = (30 + R() * 110) * dpr, light = R() < 0.5;
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, light ? `rgba(120,118,116,${0.05 + R() * 0.08})` : `rgba(8,8,9,${0.08 + R() * 0.14})`); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // barridos de trapo: arcos finos y largos, en tandas
  g.lineCap = 'round';
  for (let k = 0; k < 7; k++) {
    const cx = R() * W, cy = R() * H, rad = (60 + R() * 160) * dpr, a0 = R() * Math.PI * 2, span = 0.6 + R() * 1.4;
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(${R() < 0.6 ? '150,148,145' : '15,15,16'},${0.02 + R() * 0.05})`;
      g.lineWidth = (0.5 + R() * 2.2) * dpr;
      g.beginPath(); g.arc(cx, cy, rad + (R() - 0.5) * 40 * dpr, a0 + R() * 0.2, a0 + span + R() * 0.3); g.stroke();
    }
  }
  // rayones rectos
  for (let i = 0; i < 70; i++) {
    const x = R() * W, y = R() * H, l = (10 + R() * 60) * dpr, a = -0.5 + (R() - 0.5) * 0.5;
    g.strokeStyle = `rgba(170,168,165,${0.04 + R() * 0.1})`; g.lineWidth = 0.6 * dpr;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // donde se fue el plateado: racimos de puntitos claros con borde oscuro (más hacia los bordes)
  for (let c = 0; c < 26; c++) {
    let x = R() * W, y = R() * H;
    const n = 30 + R() * 90, spread = (6 + R() * 10) * dpr;
    for (let i = 0; i < n; i++) {
      x += (R() - 0.5) * spread; y += (R() - 0.5) * spread * 0.8;
      const r = (0.35 + R() * R() * 2.2) * dpr;
      g.fillStyle = `rgba(6,6,6,${0.18 + R() * 0.25})`; g.beginPath(); g.ellipse(x + dpr * 0.5, y + dpr * 0.5, r * 1.4, r, R() * 3, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(160,158,154,${0.1 + R() * 0.22})`; g.beginPath(); g.ellipse(x, y, r * 1.2, r * (0.5 + R() * 0.6), R() * 3, 0, Math.PI * 2); g.fill();
      // hilos finos, como escarcha
      if (R() < 0.15) { g.strokeStyle = `rgba(150,148,144,${0.08 + R() * 0.12})`; g.lineWidth = 0.5 * dpr; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 14 * dpr, y + (R() - 0.5) * 10 * dpr); g.stroke(); }
    }
  }
  // polvo
  for (let i = 0; i < 520; i++) {
    g.fillStyle = `rgba(${R() < 0.7 ? '190,186,180' : '0,0,0'},${0.08 + R() * 0.25})`;
    g.beginPath(); g.arc(R() * W, R() * H, (0.3 + R() * 1.1) * dpr, 0, Math.PI * 2); g.fill();
  }
  // corrosión negra en el borde del óvalo
  const edge = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.6);
  edge.addColorStop(0, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = edge; g.fillRect(0, 0, W, H);
}

/* Humo del primer plano (shader de ruido, media resolución, gris oscuro). */
function startSmoke(c, getState) {
  const gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return () => {};
  const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, `precision mediump float;
    uniform vec2 uRes; uniform float uT, uDens; uniform vec2 uHole;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y); }
    float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return v; }
    void main(){
      vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
      float t = uT;
      vec2 w = vec2(fbm(p * 1.4 + vec2(t * 0.035, 0.)), fbm(p * 1.4 + vec2(4.1, -t * 0.03)));
      float d = fbm(p * 2.2 + w * 1.8 + vec2(t * 0.02, t * 0.045));
      float dens = smoothstep(0.38, 0.72, d) * mix(0.25, 1.0, smoothstep(0.2, -0.6, p.y));
      dens *= 1. - 0.6 * (1. - smoothstep(0.1, 0.32, length((p - uHole) * vec2(1.25, 0.8))));
      vec3 col = vec3(0.3, 0.29, 0.29) * (0.8 + 0.3 * fbm(p * 3. + w - t * 0.02));
      float a = dens * uDens;
      gl_FragColor = vec4(col * a, a);
    }`));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  const uRes = U('uRes'), uT = U('uT'), uDens = U('uDens'), uHole = U('uHole');
  const size = () => { const k = Math.min(devicePixelRatio || 1, 2) * 0.5; c.width = Math.round(c.clientWidth * k) || 2; c.height = Math.round(c.clientHeight * k) || 2; gl.viewport(0, 0, c.width, c.height); };
  size(); addEventListener('resize', size);
  const t0 = performance.now(); let raf = 0, dead = false;
  const draw = (now) => {
    if (dead) return;
    raf = requestAnimationFrame(draw);
    if (!getState().visible) return;
    gl.uniform2f(uRes, c.width, c.height); gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform1f(uDens, getState().dens); gl.uniform2f(uHole, 0, 0.07);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  raf = requestAnimationFrame(draw);
  return () => { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', size); gl.getExtension('WEBGL_lose_context')?.loseContext(); };
}

export class MirrorScene {
  announce = `${T.title} ${T.titleEm}. ${T.sub}`;

  preload() {
    // el salón y el primer plano, de antemano
    this._pre ||= Promise.all([HALL_URL, FRAME_URL, KNIGHT[0]].map((u) => new Promise((res) => {
      const i = new Image(); i.onload = i.onerror = res; i.src = u;
    })));
    return this._pre;
  }

  mount() {
    const word = [...T.word].map((c) => `<span data-c="${e(c)}">${e(c)}</span>`).join('');
    const root = el(`
      <section aria-labelledby="mirror-title">
        <div class="mirror">
          <div class="mirror__hall">
            <img src="${HALL_URL}" alt="${e(T.hallLabel)}" draggable="false">
            ${TORCHES.map(([x, y, s], i) => `<span class="mirror__torch" style="--x:${x * 100}%;--y:${y * 100}%;--s:${s};--d:${(-i * 0.37 - Math.random()).toFixed(2)}s;--r:${(0.9 + Math.random() * 0.5).toFixed(2)}"><i></i></span>`).join('')}
            <span class="mirror__heyes" aria-hidden="true"><i></i><i></i></span>
          </div>
          <div class="mirror__close">
            <img class="mirror__frame" src="${FRAME_URL}" alt="" draggable="false">
            <div class="mirror__gleam" aria-hidden="true"></div>
            <div class="mirror__light" aria-hidden="true"></div>
            <span class="mirror__gem" aria-hidden="true"></span>
            <div class="mirror__glass">
              <canvas class="mirror__liquid" aria-hidden="true"></canvas>
              <div class="mirror__eyes" aria-hidden="true"><i></i><i></i></div>
              <div class="mirror__word" aria-hidden="true">
                <span class="mirror__wk">${e(T.wordKicker)}</span>
                <div class="mirror__ghost">${word}</div>
                <span class="mirror__wr"></span>
              </div>
              <canvas class="mirror__grime" aria-label="${e(T.glassLabel)}"></canvas>
              <span class="mirror__press" aria-hidden="true"></span>
              <div class="mirror__streak"></div><div class="mirror__sheen"></div><div class="mirror__rim"></div>
            </div>
          </div>
          <canvas class="mirror__smoke" aria-hidden="true"></canvas>
          <div class="mirror__hint" aria-hidden="true"><i></i><b>${e(T.press)}</b></div>
          <div class="mirror__ui">
            <header class="mirror__head">
              <span class="mirror__kick">${e(T.kicker)}</span>
              <h1 id="mirror-title">${e(T.title)} <em>${e(T.titleEm)}</em></h1>
              <span class="mirror__rule" aria-hidden="true"></span>
              <p class="mirror__sub">${e(T.sub)} <u>${e(T.subEm)}</u></p>
            </header>
            <span></span>
            <div class="mirror__hold" aria-hidden="true"><span class="mirror__ring"><i></i></span><b>${e(T.hold)}</b></div>
          </div>
          <section class="mirror__talk">
            <span class="mirror__who">${e(T.who)}</span>
            <p class="mirror__line" aria-live="polite"></p>
            <p class="mirror__tip">${e(T.tip)}</p>
            <button class="ember-btn mirror__next" type="button"><span class="ember-btn__shine" aria-hidden="true"></span><span class="ember-btn__tx">${e(T.cta)}</span></button>
            <button class="mirror__again" type="button">${e(T.again)}</button>
          </section>
        </div>
      </section>`);
    const $ = (s) => root.querySelector(s);
    Object.assign(this, {
      box: $('.mirror'), hall: $('.mirror__hall'), hallEyes: $('.mirror__heyes'), close: $('.mirror__close'), glass: $('.mirror__glass'), grime: $('.mirror__grime'),
      line: $('.mirror__line'), tip: $('.mirror__tip'), ring: $('.mirror__hold'), hintEl: $('.mirror__hint'),
      letters: [...root.querySelectorAll('.mirror__ghost span')],
    });
    this.nextBtn = emberButton($('.mirror__next'));
    this.nextBtn.addEventListener('click', () => {
      if (this._leaving || !this.box.classList.contains('is-done')) return;
      this._leaving = true; haptic(12); this.manager.next();
    });
    $('.mirror__again').addEventListener('click', () => { audio.play('tap'); this._again(); });
    return root;
  }

  async enter(payload) {
    this.revisit = !!payload?.revisit;
    this.state = 'approach'; this.p = 0; this.g = 0; this.holding = false; this.pressing = false;
    this.reduced = reducedMotion();
    const root = this.root;
    this._layout = this._layout.bind(this);
    addEventListener('resize', this._layout);
    this._layout();
    paintGrime(this.grime);

    // vidrio de mercurio
    this.lm = new LiquidMirror(root.querySelector('.mirror__liquid'), { ...CALM, target: this.glass, scale: 0.8 });
    this.lm.setImage(...ROOM);
    // humo del primer plano
    this._smokeState = { visible: true, dens: 0.55 };
    this._stopSmoke = startSmoke(root.querySelector('.mirror__smoke'), () => this._smokeState);

    this._bindInput();
    audio.loop('fire', true, { fade: 2 });   // las antorchas crepitan en el salón
    await wait(30);
    root.classList.add('is-in');
    this._loop = this._loop.bind(this);
    this.raf = requestAnimationFrame(this._loop);

    this._apply();
    if (this.revisit) { this._arrive(true); this.box.classList.add('is-done'); }
  }

  _layout() {
    const W = innerWidth, H = innerHeight;
    const fw = Math.min(W * 0.94, H * 0.6 / FRAME.ar), fh = fw * FRAME.ar;
    const T0 = [W / 2, H * 0.43];
    Object.assign(this.close.style, { width: fw + 'px', height: fh + 'px', left: T0[0] - FRAME.cx * fw + 'px', top: T0[1] - FRAME.cy * fh + 'px' });
    // el salón cubre la pantalla; desde ahí se hace zoom hasta que su espejo coincide con el primer plano
    const s0 = Math.max(W / HALL.w, H / HALL.h);
    const dw = HALL.w * s0, dh = HALL.h * s0;
    this.L = { T: T0, ox: (W - dw) / 2, oy: (H - dh) / 2, ml: [HALL.mx * dw, HALL.my * dh], k1: (FRAME.gw * fw) / (HALL.gw * s0) };
    this.hall.style.width = dw + 'px'; this.hall.style.height = dh + 'px';
    this.hall.style.setProperty('--hw', dw + 'px');
    if (this.state) this._apply();
    this.box.style.setProperty('--gw', FRAME.gw * fw + 'px');
    this.box.style.setProperty('--fs', Math.min(FRAME.gw * fw * 0.3, FRAME.gw * fw * 0.82 / (T.word.length * 0.72)) + 'px');
    this.hintEl.style.left = T0[0] + 'px'; this.hintEl.style.top = T0[1] + 'px';
    if (this.state === 'fog' || this.state === 'approach') paintGrime(this.grime);
  }

  /* zoom del salón al espejo según el avance p (0..1) */
  _apply() {
    const L = this.L, p = this.state === 'approach' ? this.p : 1;
    const e2 = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    const k = Math.pow(L.k1, e2);
    const m = [L.ox + L.ml[0], L.oy + L.ml[1]];
    const tg = [m[0] + (L.T[0] - m[0]) * e2, m[1] + (L.T[1] - m[1]) * e2];
    this.hall.style.transform = `translate(${tg[0] - L.ml[0] * k}px, ${tg[1] - L.ml[1] * k}px) scale(${k})`;
    this.hall.style.filter = `brightness(${1 - 0.55 * smooth(0.55, 1, e2)})`;
    this.hall.style.opacity = this.state === 'approach' ? 1 : 0.55;
    const c = this.state === 'approach' ? smooth(0.84, 0.99, e2) : 1;   // el marco de cerca entra recién al final: sin «fantasma»
    this.close.style.opacity = c;
    this.close.style.transform = `translate(${tg[0] - L.T[0]}px, ${tg[1] - L.T[1]}px) scale(${k / L.k1})`;
    this.hallEyes.style.opacity = 1 - smooth(0.04, 0.32, p);   // a medida que te acercás, los ojos se apagan
  }

  _bindInput() {
    const root = this.root, box = this.box;
    // caminar: mantener apretado en cualquier lado
    root.addEventListener('pointerdown', (ev) => {
      if (this.state !== 'approach' || ev.target.closest('button')) return;
      audio.unlock(); audio.loop('fire', true, { fade: 2 }); this.holding = true; box.classList.add('is-holding');
    });
    this._release = () => { this.holding = false; box.classList.remove('is-holding'); };
    addEventListener('pointerup', this._release); addEventListener('pointercancel', this._release);
    // que mantener apretado en el iPhone no abra el menú de «guardar imagen»
    root.addEventListener('contextmenu', (ev) => ev.preventDefault());
    root.addEventListener('selectstart', (ev) => ev.preventDefault());
    root.addEventListener('wheel', (ev) => { if (this.state !== 'approach') return; this.p = clamp(this.p - ev.deltaY / 1600, this.p, 1); }, { passive: true });

    // apretar el espejo
    const setPress = (ev) => {
      const r = this.glass.getBoundingClientRect();
      this.fx = clamp((ev.clientX - r.left) / r.width, 0.1, 0.9); this.fy = clamp((ev.clientY - r.top) / r.height, 0.1, 0.9);
      this.glass.style.setProperty('--fx', this.fx * 100 + '%'); this.glass.style.setProperty('--fy', this.fy * 100 + '%');
    };
    const g = this.grime;
    const press = (ev) => {
      if (this.state !== 'fog' || this.pressing) return;
      audio.unlock(); audio.water(true);
      this.pressing = true; setPress(ev); box.classList.add('is-pressing');
      this._rp = [this.fx, this.fy];
      this.lm.ripple(this.fx, 1 - this.fy, 0.8); haptic(10);
      audio.loop('mwater', true, { fade: 0.5 });   // el agua suena mientras el dedo está apoyado
    };
    g.addEventListener('pointerdown', (ev) => {
      if (this.state !== 'fog') return;
      try { g.setPointerCapture(ev.pointerId); } catch (err) { /* sin captura */ }
      press(ev);
    });
    // pasar el dedo por encima del vidrio (aunque se haya apoyado afuera) también despierta el agua,
    // y las ondas siguen al dedo
    const inGlass = (ev) => {
      const r = this.glass.getBoundingClientRect();
      const x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
      return x * x + y * y < 0.25;
    };
    root.addEventListener('pointermove', (ev) => {
      if (this.state !== 'fog') return;
      const down = ev.pointerType === 'touch' || ev.buttons > 0;
      if (!this.pressing) { if (down && inGlass(ev)) press(ev); return; }
      setPress(ev);
      const d = Math.hypot(this.fx - this._rp[0], this.fy - this._rp[1]);
      if (d > 0.07) { this._rp = [this.fx, this.fy]; this.lm.ripple(this.fx, 1 - this.fy, 0.45); }
    });
    const unpress = () => { if (!this.pressing) return; this.pressing = false; box.classList.remove('is-pressing'); audio.loop('mwater', false, { fade: 1.2 }); };
    this._unpress = unpress;
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => g.addEventListener(t, unpress));
    this._unpressAll = unpress;
    addEventListener('pointerup', unpress); addEventListener('pointercancel', unpress);
    // la luz sobre el hierro sigue al dedo (como en /about)
    root.addEventListener('pointermove', (ev) => {
      const r = this.close.getBoundingClientRect(); if (!r.width) return;
      this.close.style.setProperty('--lx', clamp((ev.clientX - r.left) / r.width * 100, 10, 90) + '%');
      this.close.style.setProperty('--ly', clamp((ev.clientY - r.top) / r.height * 100, 8, 60) + '%');
    });
  }

  _loop(t) {
    if (!this.root) return;
    this.raf = requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, (t - (this._lt || t)) / 1000); this._lt = t;
    const box = this.box;
    if (this.state === 'approach') {
      if (this.holding) {
        this.p = Math.min(1, this.p + dt / WALK_S);
        if (t - (this._stepT || 0) > 560) { this._stepT = t; audio.play('mstep'); haptic(8); }
      }
      this._apply();
      box.classList.toggle('is-moving', this.p > 0.02);
      box.classList.toggle('is-near', this.p > 0.45);
      this.ring.style.setProperty('--p', this.p.toFixed(3));
      if (this.p >= 1) this._arrive();
    } else if (this.state === 'fog') {
      this.g = clamp(this.g + (this.pressing ? dt / HOLD_S : -dt / FADE_S), 0, 1);
      this.glass.style.setProperty('--g', this.g.toFixed(3));
      const n = this.letters.length;
      this.letters.forEach((s, i) => {   // cada letra aparece un poco después que la anterior, y tiembla al formarse
        const a = n > 1 ? i / (n - 1) * 0.42 : 0;
        const l = smooth(a + 0.08, a + 0.58, this.g);
        const flick = l > 0 && l < 1 ? (Math.sin(t * 0.017 + i * 2.1) * 0.5 + 0.5) * 0.12 : 0;
        s.style.setProperty('--l', Math.max(0, l - flick).toFixed(3));
      });
      if (this.pressing) {
        if (t - (this._ripT || 0) > 520) { this._ripT = t; this.lm.ripple(this.fx, 1 - this.fy, 0.35 + this.g * 0.5); }
        if (t - (this._beatT || 0) > 900 - this.g * 450) { this._beatT = t; haptic(this.g > 0.6 ? [14, 70, 10] : 10); }
        if (this.g > 0.25 && !this._whisper) { this._whisper = true; audio.play('mwhisper'); }
      }
      if (this.g >= 1) { this._unpress(); this._reveal(); }
    }
  }

  _arrive(instant = false) {
    if (this.state !== 'approach') return;
    this.state = 'fog'; this._release?.();
    const box = this.box;
    box.classList.add('is-moving', 'is-near', 'is-close', 'is-fog');
    this.glass.classList.add('is-on');
    this._smokeState.visible = true;
    this._apply();
    // frente al espejo el fuego queda atrás y aparece el rumor del agua
    audio.loop('fire', true, { gain: 0.045, fade: 2.5 });
    audio.water(true);
    if (!instant) { audio.play('marrive'); haptic([12, 40, 12]); }
  }

  async _reveal() {
    if (this.state !== 'fog') return;
    this.state = 'read';
    const box = this.box;
    box.classList.add('is-read');
    audio.play('mbell'); haptic([10, 40, 10]);
    this.tip.textContent = T.named;
    await wait(3400);
    if (this.state !== 'read' || !this.root) return;
    this.state = 'knight';
    box.classList.add('is-knight');
    this.lm.setImage(...KNIGHT);
    this.lm.set({ intensity: 0.85, amplitude: 0.75, speed: 0.7, accentAmount: 0.8, idleDrops: false });
    this.lm.ripple(0.5, 0.5, 1.3);
    this._smokeState.dens = 0.7;
    audio.play('mboom'); haptic([30, 60, 30]);
    this.close.classList.remove('is-shake'); void this.close.offsetWidth; this.close.classList.add('is-shake');
    await wait(1700);
    for (const l of T.lines) {
      if (this.state !== 'knight' || !this.root) return;
      const laugh = l.startsWith('~');
      if (laugh) {
        box.classList.add('is-laugh'); audio.play('laugh'); haptic([20, 50, 20, 50, 20]);
        // la risa hace temblar el mercurio
        for (let i = 0; i < 6; i++) setTimeout(() => this.lm?.ripple(0.5 + (Math.random() - 0.5) * 0.3, 0.45 + (Math.random() - 0.5) * 0.2, 0.9), i * 230);
      }
      await this._type(lineHTML(l));
      await wait(laugh ? 1100 : 1000);
      box.classList.remove('is-laugh');
    }
    this.state = 'done';
    box.classList.add('is-done');
  }

  async _type(html) {
    const line = this.line;
    line.innerHTML = '';
    const tmp = document.createElement('div'); tmp.innerHTML = html;
    for (const node of [...tmp.childNodes]) {
      const target = node.nodeType === 3 ? line : line.appendChild(node.cloneNode(false));
      for (const ch of node.textContent) {
        if (!this.root || this.state !== 'knight') return;
        target.append(ch); await wait(ch === '…' ? 260 : ch === ' ' ? 30 : 42);
      }
    }
  }

  _again() {
    const box = this.box;
    ['is-read', 'is-knight', 'is-pressing', 'is-laugh'].forEach((c) => box.classList.remove(c));
    if (!this.revisit) box.classList.remove('is-done');
    this.state = 'fog'; this.g = 0; this._whisper = false;
    this.glass.style.setProperty('--g', 0);
    this.letters.forEach((s) => s.style.setProperty('--l', 0));
    this.line.innerHTML = ''; this.tip.textContent = T.tip;
    this._smokeState.dens = 0.55;
    paintGrime(this.grime);
    this.lm.setImage(...ROOM); this.lm.set(CALM);
  }

  async leave() {
    this.state = 'gone';
    audio.water(false);
    audio.loop('mwater', false);
    audio.loop('fire', false, { fade: 1.5 });
    this.root.classList.add('is-leaving');
    await wait(700);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    audio.water(false);
    audio.loop('mwater', false);
    audio.loop('fire', false, { fade: 1.5 });
    removeEventListener('resize', this._layout);
    removeEventListener('pointerup', this._release); removeEventListener('pointercancel', this._release);
    if (this._unpressAll) { removeEventListener('pointerup', this._unpressAll); removeEventListener('pointercancel', this._unpressAll); }
    this.lm?.destroy(); this.lm = null;
    this._stopSmoke?.();
    this.root = null;
  }
}
