/* Efectos de la escena del cofre (05):
   - Resplandor: luz cálida detrás del cofre, con bruma y rayos que se mueven apenas.
   - Humo: el cofre larga humo rojizo al abrirse y sigue soltando hilos un rato.
   - Bolas de Navidad de Imperium sobre el piso: se arrastran, ruedan, chocan y giran. */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ------------------------------------------------------------------------ resplandor */
const NOISE = /* glsl */`
  float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
  }
  float fbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

export function makeGlow() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 }, uBoost: { value: 0 } },
    // Se dibuja primero, en la pasada opaca y sin profundidad: queda siempre DETRÁS de todo
    // (sin la línea de horizonte del piso) y la figura que flota delante no se lava.
    transparent: false, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uTime, uOpacity, uBoost;
      varying vec2 vUv;
      ${NOISE}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float d = length(p * vec2(1.0, 0.9));
        float core = exp(-d * d * 4.5);
        float wide = exp(-d * d * 1.6);
        // bruma que se desplaza lenta
        float haze = fbm(p * 1.7 + vec2(uTime * 0.015, -uTime * 0.035));
        haze = mix(0.55, 1.35, haze);
        // rayos de luz que bajan desde arriba a la izquierda, como por una ventana alta
        vec2 q = p - vec2(-0.25, 1.25);
        float ang = atan(q.x, -q.y);
        float rays = fbm(vec2(ang * 9.0, uTime * 0.04)) - 0.35;
        rays = max(rays, 0.0) * smoothstep(2.3, 0.4, length(q)) * smoothstep(-0.9, 0.2, p.y + 0.4);
        vec3 warm = vec3(1.0, 0.74, 0.46);
        vec3 red = vec3(0.62, 0.03, 0.09);
        vec3 col = warm * core * 0.4 * haze + red * wide * 0.15 * haze + warm * rays * 0.1;
        col *= 1.0 + uBoost;
        float edge = (1.0 - smoothstep(0.55, 1.0, abs(p.x))) * (1.0 - smoothstep(0.55, 1.0, abs(p.y)));
        col *= edge * uOpacity;
        // el lienzo es transparente: el alfa acompaña al brillo para sumarse al fondo de la página
        gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), mat);
  mesh.renderOrder = -1;
  return mesh;
}

/* ------------------------------------------------------------------------ humo */
export function smokeTexture(seed = 7) {
  // Una voluta: ruido fractal recortado por un degradé radial, con contraste para que tenga hebras.
  const S = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const ctx = cv.getContext('2d');
  const img = ctx.createImageData(S, S);
  let st = seed;
  const rnd = () => ((st = (st * 16807) % 2147483647) / 2147483647);
  const G = 16, grid = [];
  for (let i = 0; i < (G + 1) * (G + 1); i++) grid.push(rnd());
  const val = (x, y, f) => {
    const gx = (x * f) % G, gy = (y * f) % G;
    const x0 = Math.floor(gx), y0 = Math.floor(gy), tx = gx - x0, ty = gy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const g = (a, b) => grid[(b % G) * (G + 1) + (a % G)];
    return (g(x0, y0) * (1 - sx) + g(x0 + 1, y0) * sx) * (1 - sy) + (g(x0, y0 + 1) * (1 - sx) + g(x0 + 1, y0 + 1) * sx) * sy;
  };
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      let n = 0, a = 0.5, f = 4;
      for (let o = 0; o < 4; o++) { n += a * val(u, v, f); a *= 0.5; f *= 2; }
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const fall = Math.max(0, 1 - d * d);
      const al = Math.max(0, Math.min(1, (n - 0.38) * 2.6)) * fall;
      const k = (y * S + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(al * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Smoke {
  constructor(scene, { reduced = false } = {}) {
    this.scene = scene;
    this.reduced = reduced;
    this.texs = [smokeTexture(7), smokeTexture(19), smokeTexture(43)];
    this.parts = [];
    this.emit = 0;      // bocanadas por segundo que sigue soltando
    this.emitLeft = 0;  // segundos que le quedan
    this._acc = 0;
    this.source = null; // función que devuelve un punto de salida (mundo)
  }

  _spawn(burst) {
    const from = this.source?.() ?? new THREE.Vector3(0, 1.4, 0);
    const dark = Math.random() < 0.72;
    const mat = new THREE.SpriteMaterial({
      map: this.texs[Math.floor(Math.random() * this.texs.length)], transparent: true, depthWrite: false, opacity: 0,
      color: dark ? new THREE.Color().setHSL(0.985, 0.7, 0.09 + Math.random() * 0.08) : new THREE.Color('#ff2a48'),
      blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
      rotation: Math.random() * Math.PI * 2,
    });
    const sp = new THREE.Sprite(mat);
    sp.position.copy(from);
    const s0 = burst ? 0.35 + Math.random() * 0.35 : 0.25 + Math.random() * 0.2;
    sp.scale.setScalar(s0);
    this.scene.add(sp);
    const out = new THREE.Vector3(from.x, 0, from.z).normalize().multiplyScalar(burst ? 0.5 + Math.random() * 0.7 : 0.08);
    this.parts.push({
      sp, s0, age: 0,
      life: burst ? 2.6 + Math.random() * 1.8 : 3.4 + Math.random() * 1.6,
      grow: burst ? 0.9 + Math.random() * 1.0 : 0.45 + Math.random() * 0.35,
      peak: dark ? (burst ? 0.62 : 0.34) : (burst ? 0.12 : 0.05),
      spin: (Math.random() - 0.5) * 0.6,
      vel: new THREE.Vector3(out.x + (Math.random() - 0.5) * 0.3, burst ? 0.55 + Math.random() * 0.8 : 0.28 + Math.random() * 0.2, out.z + (Math.random() - 0.5) * 0.3),
    });
  }

  /** La bocanada del cofre al abrirse y después unos hilos de humo que siguen saliendo. */
  burst() {
    const n = this.reduced ? 8 : 34;
    for (let i = 0; i < n; i++) setTimeout(() => this._spawn(true), this.reduced ? 0 : Math.random() * 900);
    if (!this.reduced) { this.emit = 2.2; this.emitLeft = 12; }
  }

  update(dt) {
    if (this.emitLeft > 0) {
      this.emitLeft -= dt;
      this._acc += dt * this.emit * clamp(this.emitLeft / 6, 0.25, 1);
      while (this._acc > 1) { this._acc -= 1; this._spawn(false); }
    }
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        this.scene.remove(p.sp);
        p.sp.material.dispose();
        this.parts.splice(i, 1);
        continue;
      }
      p.vel.x *= Math.exp(-dt * 0.9);
      p.vel.z *= Math.exp(-dt * 0.9);
      p.vel.y = p.vel.y * Math.exp(-dt * 0.5) + dt * 0.05; // sube despacio, como humo tibio
      p.sp.position.addScaledVector(p.vel, dt);
      p.sp.scale.setScalar(p.s0 + p.grow * Math.sqrt(u) * 1.6);
      p.sp.material.rotation += p.spin * dt;
      p.sp.material.opacity = p.peak * clamp(u / 0.12, 0, 1) * Math.pow(1 - u, 1.6);
    }
  }

  dispose() {
    this.parts.forEach((p) => { this.scene.remove(p.sp); p.sp.material.dispose(); });
    this.parts = [];
    this.texs.forEach((t) => t.dispose());
  }
}

/* ------------------------------------------------------------------------ bolas de Navidad */
const ISO_URL = new URL('assets/brand/isotipo-carmesi.svg', document.baseURI).href;

async function loadIso() {
  try {
    const txt = await (await fetch(ISO_URL)).text();
    const gold = txt.replace(/#FF133A/gi, '#e2c27f');
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(gold)}`;
    await img.decode();
    return img;
  } catch (e) {
    return null;
  }
}

/** Ramas doradas con hojas y bayas, como las bolas pintadas a mano; el casco de Imperium a cada lado. */
function paintBall({ glass, iso, seed }) {
  const W = 1024, H = 512;
  const col = document.createElement('canvas');
  col.width = W; col.height = H;
  const mr = document.createElement('canvas'); // G = rugosidad, B = metal
  mr.width = W; mr.height = H;
  const c = col.getContext('2d');
  const m = mr.getContext('2d');

  const base = new THREE.Color(glass);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `#${base.clone().multiplyScalar(0.55).getHexString()}`);
  g.addColorStop(0.5, `#${base.getHexString()}`);
  g.addColorStop(1, `#${base.clone().multiplyScalar(0.45).getHexString()}`);
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  m.fillStyle = 'rgb(0, 22, 0)';
  m.fillRect(0, 0, W, H);

  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const gold = c.createLinearGradient(0, 0, 0, H);
  gold.addColorStop(0, '#b8925a');
  gold.addColorStop(0.5, '#f0d391');
  gold.addColorStop(1, '#a8835a');
  const both = (fn) => {
    c.save(); fn(c, gold); c.restore();
    m.save(); fn(m, 'rgb(0, 95, 255)'); m.restore();
  };

  // tallos que envuelven la bola (se dibujan dos veces para que el borde empalme)
  const stems = [];
  for (let k = 0; k < 4; k++) {
    const y0 = H * (0.25 + rnd() * 0.5);
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push([i * (W / 8) + (rnd() - 0.5) * 40, y0 + Math.sin(i * 0.9 + k * 2.1) * H * 0.16 + (rnd() - 0.5) * 30]);
    stems.push(pts);
  }
  const drawStems = (ctx, fill) => {
    ctx.strokeStyle = fill;
    ctx.fillStyle = fill;
    ctx.lineCap = 'round';
    for (const off of [0, -W]) {
      for (const pts of stems) {
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(pts[0][0] + off, pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
          ctx.quadraticCurveTo(x0 + off, y0, (x0 + x1) / 2 + off, (y0 + y1) / 2);
        }
        ctx.stroke();
        // hojas y bayas a lo largo del tallo
        for (let i = 1; i < pts.length; i++) {
          const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
          const ang = Math.atan2(y1 - y0, x1 - x0);
          for (const side of [-1, 1]) {
            const t = 0.3 + 0.4 * ((i * 7 + side) % 5) / 5;
            const x = x0 + (x1 - x0) * t + off, y = y0 + (y1 - y0) * t;
            const a = ang + side * (0.7 + ((i + side * 3) % 4) * 0.12);
            const L = 34 + ((i * 13) % 17);
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(a);
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(L * 0.5, -L * 0.28, L, 0);
            ctx.quadraticCurveTo(L * 0.5, L * 0.28, 0, 0);
            ctx.fill();
            ctx.restore();
          }
          if (i % 2) {
            const bx = x1 + off + 14, by = y1 - 18;
            for (let b = 0; b < 4; b++) {
              ctx.beginPath();
              ctx.arc(bx + Math.cos(b * 1.7) * 13, by + Math.sin(b * 1.7) * 11, 5.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(x1 + off, y1); ctx.lineTo(bx, by); ctx.stroke();
          }
        }
      }
    }
  };
  both(drawStems);

  // el casco de Imperium, uno de cada lado, sobre un medallón liso
  if (iso) {
    for (const u of [0.25, 0.75]) {
      const cx = W * u, cy = H * 0.5, ih = H * 0.3, iw = ih * (iso.width / iso.height || 0.6);
      c.save();
      c.fillStyle = `#${base.clone().multiplyScalar(0.8).getHexString()}`;
      c.beginPath(); c.ellipse(cx, cy, iw * 1.15, ih * 0.68, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = gold; c.lineWidth = 3;
      c.beginPath(); c.ellipse(cx, cy, iw * 1.15, ih * 0.68, 0, 0, Math.PI * 2); c.stroke();
      c.drawImage(iso, cx - iw / 2, cy - ih / 2, iw, ih);
      c.restore();
      m.save();
      m.fillStyle = 'rgb(0, 22, 0)';
      m.beginPath(); m.ellipse(cx, cy, iw * 1.15, ih * 0.68, 0, 0, Math.PI * 2); m.fill();
      m.strokeStyle = 'rgb(0, 95, 255)'; m.lineWidth = 3;
      m.beginPath(); m.ellipse(cx, cy, iw * 1.15, ih * 0.68, 0, 0, Math.PI * 2); m.stroke();
      m.fillStyle = 'rgb(0, 95, 255)';
      m.globalCompositeOperation = 'source-over';
      // la silueta del casco también es metal: se usa la imagen como máscara
      const tmp = document.createElement('canvas');
      tmp.width = Math.ceil(iw); tmp.height = Math.ceil(ih);
      const t = tmp.getContext('2d');
      t.drawImage(iso, 0, 0, iw, ih);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = 'rgb(0, 95, 255)';
      t.fillRect(0, 0, iw, ih);
      m.drawImage(tmp, cx - iw / 2, cy - ih / 2);
      m.restore();
    }
  }

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const mrT = new THREE.CanvasTexture(mr);
  return { map, mr: mrT };
}

const BALLS = [
  { glass: '#8c0b1c', r: 0.27, pos: [-1.22, 1.3] },
  { glass: '#131315', r: 0.24, pos: [1.25, 1.2] },
  { glass: '#e9e1d0', r: 0.21, pos: [-0.35, 1.75] },
  { glass: '#a3101f', r: 0.22, pos: [0.6, 1.8] },
];

export class Ornaments {
  /**
   * @param {THREE.Object3D} parent  el pivote de la escena (las bolas giran con el cofre)
   * @param {{box: THREE.Box3, camera: THREE.Camera, canvas: HTMLCanvasElement, onBump?: Function, reduced?: boolean}} o
   */
  constructor(parent, o) {
    this.parent = parent;
    this.o = o;
    this.balls = [];
    this.ray = new THREE.Raycaster();
    this.drag = null;
    // el piso es una elipse: más ancho hacia adelante (donde Juan las ve rodar)
    this.R = 1.68; // a lo ancho: que no se escapen por los costados de la pantalla
    this.RZ = 3.5;
  }

  async build() {
    const iso = await loadIso();
    const gold = new THREE.MeshStandardMaterial({ color: '#d4ad62', metalness: 1, roughness: 0.32, envMapIntensity: 1.3 });
    BALLS.forEach((b, i) => {
      const { map, mr } = paintBall({ glass: b.glass, iso, seed: 31 + i * 17 });
      const mat = new THREE.MeshPhysicalMaterial({
        map, roughnessMap: mr, metalnessMap: mr, roughness: 1, metalness: 1,
        clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.5,
      });
      const g = new THREE.Group();
      const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
      sphere.castShadow = true;
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 20), gold);
      cap.position.y = 1.0;
      cap.castShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 24), gold);
      ring.position.y = 1.18;
      g.add(sphere, cap, ring);
      g.scale.setScalar(b.r);
      g.position.set(b.pos[0], b.r, b.pos[1]);
      // apoyadas de costado, como quedan en el piso
      g.quaternion.setFromEuler(new THREE.Euler(Math.PI / 2 * (0.6 + 0.3 * i), i * 1.3, 0.3 * i));
      this.parent.add(g);
      this.balls.push({ g, sphere, r: b.r, vel: new THREE.Vector2(), spin: 0, held: false, y: 0, vy: 0 });
    });
    return this;
  }

  /* ---- coordenadas: el arrastre se hace sobre el piso, en el marco del pivote */
  _floorHit(e, y) {
    const r = this.o.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.o.camera);
    const inv = this.parent.matrixWorld.clone().invert();
    const ray = this.ray.ray.clone().applyMatrix4(inv);
    return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), new THREE.Vector3());
  }

  pick(e) {
    if (!this.balls.length) return null;
    const r = this.o.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(ndc, this.o.camera);
    const hit = this.ray.intersectObjects(this.balls.map((b) => b.g), true)[0];
    if (hit) return this.balls.find((b) => b.g === hit.object.parent);
    // tolerancia para el dedo
    let best = null, bd = 34;
    const v = new THREE.Vector3();
    for (const b of this.balls) {
      b.g.getWorldPosition(v).project(this.o.camera);
      const d = Math.hypot((v.x + 1) / 2 * r.width - (e.clientX - r.left), (1 - v.y) / 2 * r.height - (e.clientY - r.top));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  grab(b, e) {
    const at = this._floorHit(e, b.r);
    this.drag = { b, x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, last: at ? new THREE.Vector2(at.x, at.z) : null, off: at ? new THREE.Vector2(b.g.position.x - at.x, b.g.position.z - at.z) : new THREE.Vector2() };
    b.held = true;
    b.vel.set(0, 0);
  }

  move(e) {
    const d = this.drag;
    if (!d) return;
    d.moved = Math.max(d.moved, Math.hypot(e.clientX - d.x, e.clientY - d.y));
    const at = this._floorHit(e, d.b.r);
    if (!at) return;
    d.want = new THREE.Vector2(at.x + d.off.x * 0.6, at.z + d.off.y * 0.6);
  }

  release() {
    const d = this.drag;
    if (!d) return false;
    this.drag = null;
    d.b.held = false;
    if (d.moved < 8) this.kick(d.b);
    return true;
  }

  /** Un toque: la bola sale rodando por el piso, lejos del cofre y hacia un costado. */
  kick(b, power = 1) {
    const p = b.g.position;
    const out = new THREE.Vector2(p.x, p.z);
    if (out.lengthSq() < 1e-4) out.set(1, 0);
    out.normalize();
    // de costado (tangente) más un poco hacia afuera: recorre el piso alrededor del cofre
    const side = Math.random() < 0.5 ? -1 : 1;
    const dir = new THREE.Vector2(-out.y * side, out.x * side).multiplyScalar(0.85).add(out.clone().multiplyScalar(0.45)).normalize();
    b.vel.copy(dir.multiplyScalar((2.4 + Math.random() * 0.9) * power));
    b.spin += (Math.random() - 0.5) * 6;
    b.vy = Math.max(b.vy, 0.9 * power);
    this.o.onBump?.(0.5);
  }

  /** El teléfono se sacude: todas las bolas saltan y salen rodando (el cofre no se mueve). */
  shake(power = 1) {
    if (this.o.reduced) power *= 0.5;
    for (const b of this.balls) {
      if (b.held) continue;
      const a = Math.random() * Math.PI * 2;
      const k = (1.4 + Math.random() * 1.6) * power;
      b.vel.x += Math.cos(a) * k; b.vel.y += Math.sin(a) * k;
      if (b.vel.length() > 6) b.vel.setLength(6);
      b.vy = Math.max(b.vy, (1.3 + Math.random() * 1.1) * power);
      b.spin += (Math.random() - 0.5) * 14 * power;
    }
    this.o.onBump?.(Math.min(1, 0.6 * power), 'glass');
  }

  update(dt) {
    const up = new THREE.Vector3(0, 1, 0);
    const box = this.o.box;
    for (const b of this.balls) {
      const p = b.g.position;
      if (b.held && this.drag?.want) {
        const w = this.drag.want;
        const nx = p.x + (w.x - p.x) * (1 - Math.exp(-dt * 16));
        const nz = p.z + (w.y - p.z) * (1 - Math.exp(-dt * 16));
        b.vel.set((nx - p.x) / Math.max(dt, 1e-3), (nz - p.z) / Math.max(dt, 1e-3));
        if (b.vel.length() > 7) b.vel.setLength(7);
        p.x = nx; p.z = nz;
      } else {
        p.x += b.vel.x * dt;
        p.z += b.vel.y * dt;
        b.vel.multiplyScalar(Math.exp(-dt * (b.y > 0.001 ? 0.15 : 0.5)));
        if (b.vel.length() < 0.01) b.vel.set(0, 0);
      }
      // rodar: gira alrededor del eje perpendicular al movimiento
      const sp = b.vel.length();
      if (sp > 0.001) {
        const axis = new THREE.Vector3(b.vel.y, 0, -b.vel.x).normalize();
        b.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, (sp * dt) / b.r));
      }
      // girar como un trompo
      if (Math.abs(b.spin) > 0.01) {
        b.g.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(up, b.spin * dt));
        b.spin *= Math.exp(-dt * 0.7);
      }
      // saltitos (cuando se sacude el teléfono): gravedad y rebote contra el piso
      if (b.vy !== 0 || b.y > 0) {
        b.vy -= 9.8 * dt;
        b.y += b.vy * dt;
        if (b.y <= 0) {
          b.y = 0;
          if (b.vy < -0.9) { this.o.onBump?.(Math.min(1, -b.vy / 4), 'glass'); b.vy = -b.vy * 0.38; }
          else b.vy = 0;
        }
      }
      p.y = b.r + b.y + (Math.abs(b.spin) > 1 && !this.o.reduced ? Math.abs(Math.sin(performance.now() / 70)) * 0.006 * Math.min(1, Math.abs(b.spin) / 8) : 0);

      // el cofre es una caja: la bola rebota contra sus lados
      if (box) {
        const minX = box.min.x - b.r, maxX = box.max.x + b.r, minZ = box.min.z - b.r, maxZ = box.max.z + b.r;
        if (p.x > minX && p.x < maxX && p.z > minZ && p.z < maxZ && b.y < box.max.y) {
          const pen = [p.x - minX, maxX - p.x, p.z - minZ, maxZ - p.z];
          const k = pen.indexOf(Math.min(...pen));
          const hit = k < 2 ? Math.abs(b.vel.x) : Math.abs(b.vel.y);
          if (k === 0) { p.x = minX; b.vel.x = -Math.abs(b.vel.x) * 0.45; }
          if (k === 1) { p.x = maxX; b.vel.x = Math.abs(b.vel.x) * 0.45; }
          if (k === 2) { p.z = minZ; b.vel.y = -Math.abs(b.vel.y) * 0.45; }
          if (k === 3) { p.z = maxZ; b.vel.y = Math.abs(b.vel.y) * 0.45; }
          if (hit > 0.4) this.o.onBump?.(Math.min(1, hit / 3), 'wood');
        }
      }
      // borde del piso (elipse)
      const ax = this.R - b.r, az = (p.z > 0 ? this.RZ : this.R) - b.r;
      const q = Math.hypot(p.x / ax, p.z / az);
      if (q > 1) {
        p.x /= q; p.z /= q;
        let nx = p.x / (ax * ax), nz = p.z / (az * az);
        const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        const vn = b.vel.x * nx + b.vel.y * nz;
        if (vn > 0) { b.vel.x -= 1.6 * vn * nx; b.vel.y -= 1.6 * vn * nz; }
      }
    }
    // choques entre bolas
    for (let i = 0; i < this.balls.length; i++) {
      for (let j = i + 1; j < this.balls.length; j++) {
        const a = this.balls[i], c = this.balls[j];
        const dx = c.g.position.x - a.g.position.x, dz = c.g.position.z - a.g.position.z;
        const d = Math.hypot(dx, dz), min = a.r + c.r;
        if (d > 0 && d < min) {
          const nx = dx / d, nz = dz / d, push = (min - d) / 2;
          a.g.position.x -= nx * push; a.g.position.z -= nz * push;
          c.g.position.x += nx * push; c.g.position.z += nz * push;
          const rel = (c.vel.x - a.vel.x) * nx + (c.vel.y - a.vel.y) * nz;
          if (rel < 0) {
            const imp = -rel * 0.9;
            a.vel.x -= imp * nx; a.vel.y -= imp * nz;
            c.vel.x += imp * nx; c.vel.y += imp * nz;
            a.spin += (Math.random() - 0.5) * imp * 3; c.spin -= (Math.random() - 0.5) * imp * 3;
            if (imp > 0.25) this.o.onBump?.(Math.min(1, imp / 2.5), 'glass');
          }
        }
      }
    }
  }

  dispose() {
    this.balls.forEach((b) => b.g.traverse((o) => {
      if (o.isMesh) { o.geometry.dispose(); for (const k in o.material) if (o.material[k]?.isTexture) o.material[k].dispose(); o.material.dispose(); }
    }));
  }
}
