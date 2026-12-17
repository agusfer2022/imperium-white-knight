/* BlackKnightStage — el Caballero Negro de la bienvenida.
   Busto en primer plano, ojos de humo rojo brillante, humo que sale del casco,
   y la mirada que sigue al que mira: al inclinar el teléfono (o con el dedo / el mouse)
   la cámara se corre apenas y el caballero gira para seguir mirándote. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { smokeTexture } from './ChestFX.js';
import { BLACK_KNIGHT_MODEL_URL } from '../config.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// Centro de cada ojo, en coordenadas del modelo (alto 1, de frente hacia +z).
const EYES = [[-0.031, 0.858, 0.057], [0.030, 0.859, 0.057]];
// Casco: centro y radio aproximados, para soltar humo desde su superficie.
const HELM = { c: new THREE.Vector3(0, 0.885, -0.005), r: 0.085 };
// Pivote del giro (el pecho): así gira el torso y la cabeza acompaña.
const PIVOT_Y = 0.55;

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

function glowTexture() {
  const s = 128;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,200,200,0.85)');
  g.addColorStop(0.45, 'rgba(255,60,80,0.28)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Bocanadas de humo (sprites) en coordenadas de mundo. */
class Puffs {
  constructor(scene, { texs, blending, max = 160 }) {
    this.scene = scene;
    this.texs = texs;
    this.blending = blending;
    this.max = max;
    this.parts = [];
    this.pool = [];
  }

  spawn({ at, vel, s0, s1, life, peak, color, spin = 0.5 }) {
    if (this.parts.length >= this.max) return;
    const sp = this.pool.pop() || new THREE.Sprite(new THREE.SpriteMaterial({
      transparent: true, depthWrite: false, blending: this.blending, toneMapped: false,
    }));
    const m = sp.material;
    m.map = this.texs[Math.floor(Math.random() * this.texs.length)];
    m.color.set(color);
    m.opacity = 0;
    m.rotation = Math.random() * Math.PI * 2;
    sp.position.copy(at);
    sp.scale.setScalar(s0);
    this.scene.add(sp);
    this.parts.push({ sp, vel: vel.clone(), s0, s1, life, peak, age: 0, spin: (Math.random() - 0.5) * spin * 2 });
  }

  update(dt, time) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      const u = p.age / p.life;
      if (u >= 1) {
        this.scene.remove(p.sp);
        this.pool.push(p.sp);
        this.parts.splice(i, 1);
        continue;
      }
      // sube y se arremolina
      p.vel.x += Math.sin(time * 1.7 + p.s0 * 97 + p.age * 2.3) * dt * 0.012;
      p.vel.multiplyScalar(Math.exp(-dt * 0.6));
      p.vel.y += dt * 0.018;
      p.sp.position.addScaledVector(p.vel, dt);
      p.sp.scale.setScalar(p.s0 + (p.s1 - p.s0) * Math.sqrt(u));
      p.sp.material.rotation += p.spin * dt;
      p.sp.material.opacity = p.peak * clamp(u / 0.15, 0, 1) * Math.pow(1 - u, 1.5);
    }
  }

  dispose() {
    [...this.parts.map((p) => p.sp), ...this.pool].forEach((sp) => { this.scene.remove(sp); sp.material.dispose(); });
    this.parts = [];
    this.pool = [];
  }
}

export class BlackKnightStage {
  /**
   * @param {HTMLElement} host
   * @param {{reduced?: boolean, label?: string}} opts
   */
  constructor(host, opts = {}) {
    this.host = host;
    this.reduced = !!opts.reduced;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;
    const canvas = renderer.domElement;
    canvas.className = 'welcome__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label || 'El Caballero Negro, con ojos de humo rojo.');
    host.append(canvas);
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.02, 20);
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.45;

    // Luces: una llave tibia y baja, contraluces carmesí, casi nada de relleno.
    const key = new THREE.SpotLight('#ffe6cc', 13, 6, 0.5, 0.8, 1.2);
    key.position.set(-0.9, 1.6, 1.3);
    key.target.position.set(0, 0.8, 0);
    const rimL = new THREE.SpotLight('#ff133a', 7, 5, 0.6, 0.9, 1.2);
    rimL.position.set(-1.1, 1.2, -1.0);
    rimL.target.position.set(0, 0.8, 0);
    const rimR = rimL.clone();
    rimR.position.set(1.1, 1.25, -0.9);
    rimR.target = rimL.target;
    this.scene.add(key, key.target, rimL, rimR, rimL.target, new THREE.HemisphereLight('#3a3436', '#050304', 0.7));

    this.pivot = new THREE.Group();
    this.pivot.position.y = PIVOT_Y;
    this.scene.add(this.pivot);

    this.glowTex = glowTexture();
    this.smokeTexs = [smokeTexture(11), smokeTexture(23), smokeTexture(57)];
    this.eyeSmoke = new Puffs(this.scene, { texs: this.smokeTexs, blending: THREE.AdditiveBlending, max: this.reduced ? 40 : 150 });
    this.helmSmoke = new Puffs(this.scene, { texs: this.smokeTexs, blending: THREE.NormalBlending, max: this.reduced ? 20 : 90 });

    // la mirada: hacia dónde está el que mira (−1..1), suavizada
    this.look = { x: 0, y: 0, tx: 0, ty: 0, lastInput: 0 };
    this.flare = 0;      // los ojos se encienden (al aceptar el desafío)
    this.t0 = performance.now();
    this._acc = { eye: 0, helm: 0 };

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(host);
  }

  async load() {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js'),
    ]);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BLACK_KNIGHT_MODEL_URL);
    const model = gltf.scene;
    model.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      // el relieve de las grietas rojas brilla un poco por sí mismo
      m.emissive = new THREE.Color('#ff1530');
      m.emissiveMap = m.map;
      m.emissiveIntensity = 0.0;
      m.envMapIntensity = 1;
      this.mat = m;
    });
    model.position.y = -PIVOT_Y;
    this.pivot.add(model);
    this.model = model;

    // Ojos: un núcleo que brilla y una luz roja adentro del yelmo.
    this.eyes = EYES.map(([x, y, z]) => {
      const a = new THREE.Object3D();
      a.position.set(x, y, z);
      model.add(a);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ff1a36', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.scale.setScalar(0.07);
      halo.renderOrder = 10;
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffb3b8', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      core.scale.set(0.03, 0.016, 1);
      core.renderOrder = 11;
      a.add(halo, core);
      return { a, halo, core, seed: Math.random() * 10 };
    });
    this.eyeLight = new THREE.PointLight('#ff1a36', 0.35, 0.5, 2);
    this.eyeLight.position.set(0, 0.86, 0.09);
    model.add(this.eyeLight);

    this.resize();
    // humo ya en el aire al aparecer
    if (!this.reduced) for (let i = 0; i < 160; i++) this._step(1 / 30, true);
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch (e) { /* opcional */ }
    return this;
  }

  resize() {
    const w = Math.max(1, this.host.clientWidth), h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    // Encuadre: cabeza y hombros (con lugar arriba para el humo), y que entren los hombros a lo ancho.
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const halfH = 0.3, halfW = 0.27;
    this.dist = Math.max(halfH / tan, halfW / (tan * cam.aspect));
    this.lookAt = new THREE.Vector3(0, 0.84, 0);
    this.render();
  }

  /** Hacia dónde está el que mira: x, y en −1..1 (derecha, arriba). */
  setLook(x, y) {
    this.look.tx = clamp(x, -1, 1);
    this.look.ty = clamp(y, -1, 1);
    this.look.lastInput = performance.now();
  }

  /** Los ojos se encienden y sale una bocanada de humo. */
  ignite() {
    this.flare = 1;
    if (this.reduced || !this.model) return;
    for (let i = 0; i < 26; i++) this._puffHelm(true);
    for (let i = 0; i < 30; i++) this._puffEye(this.eyes[i % 2], true);
  }

  _puffEye(eye, burst = false) {
    const at = eye.a.getWorldPosition(new THREE.Vector3());
    at.x += (Math.random() - 0.5) * 0.012;
    at.y += (Math.random() - 0.5) * 0.006;
    // hacia adelante (adonde mira) y hacia arriba, abriéndose hacia afuera
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.pivot.quaternion);
    const side = Math.sign(eye.a.position.x);
    const vel = fwd.multiplyScalar(0.012 + Math.random() * 0.02)
      .add(new THREE.Vector3(side * (0.01 + Math.random() * 0.025), 0.03 + Math.random() * 0.04, 0));
    if (burst) vel.multiplyScalar(2.2);
    const hot = Math.random() < 0.35;
    this.eyeSmoke.spawn({
      at, vel,
      s0: 0.01 + Math.random() * 0.01,
      s1: (burst ? 0.16 : 0.08) + Math.random() * 0.07,
      life: 1.5 + Math.random() * 1.4,
      peak: (hot ? 0.75 : 0.42) * (1 + this.flare * 0.6),
      color: hot ? '#ff3a4c' : '#e0001e',
      spin: 1.4,
    });
  }

  _puffHelm(burst = false) {
    // un punto de la mitad de arriba del casco, un poco por fuera de la superficie
    const d = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 + 0.1, Math.random() * 2 - 1.2).normalize();
    const at = HELM.c.clone().addScaledVector(d, HELM.r * (0.85 + Math.random() * 0.2));
    this.model.localToWorld(at);
    const vel = new THREE.Vector3(d.x * 0.02, 0.035 + Math.random() * 0.04, d.z * 0.02);
    if (burst) vel.multiplyScalar(2.5);
    const red = Math.random() < 0.22;
    this.helmSmoke.spawn({
      at, vel,
      s0: 0.04 + Math.random() * 0.03,
      s1: 0.2 + Math.random() * 0.16,
      life: 2.6 + Math.random() * 2,
      peak: red ? 0.3 : 0.42,
      color: red ? '#5a1820' : new THREE.Color().setHSL(0.98, 0.08, 0.2 + Math.random() * 0.1),
      spin: 0.4,
    });
  }

  _step(dt, warm = false) {
    const now = performance.now();
    const time = (now - this.t0) / 1000;
    const L = this.look;
    // sin que nadie lo mueva, mira apenas alrededor, como vigilando
    if (now - L.lastInput > 3500 && !this.reduced) {
      L.tx = Math.sin(time * 0.31) * 0.45 + Math.sin(time * 0.83) * 0.12;
      L.ty = Math.sin(time * 0.23 + 1) * 0.25;
    }
    const k = 1 - Math.exp(-dt * (this.reduced ? 20 : 5));
    L.x += (L.tx - L.x) * k;
    L.y += (L.ty - L.y) * k;
    // la cabeza llega después que la cámara: primero lo ves de costado y enseguida te busca con la mirada
    const kh = 1 - Math.exp(-dt * (this.reduced ? 20 : 1.7));
    this.head = this.head || { x: 0, y: 0 };
    this.head.x += (L.x - this.head.x) * kh;
    this.head.y += (L.y - this.head.y) * kh;

    if (this.model) {
      // el caballero gira hacia el que mira; la cámara se corre un poco hacia ese lado
      const yaw = L.x * 0.55, pitch = L.y * 0.16;
      this.pivot.rotation.y = this.head.x * 0.55 * 0.92;
      this.pivot.rotation.x = -this.head.y * 0.16 * 0.8;
      const cam = this.camera;
      cam.position.set(Math.sin(yaw) * this.dist, this.lookAt.y + Math.sin(pitch) * this.dist + 0.02, Math.cos(yaw) * this.dist);
      cam.lookAt(this.lookAt);

      this.flare = Math.max(0, this.flare - dt * 0.35);
      const breath = 0.5 + 0.5 * Math.sin(time * 1.6);
      for (const e of this.eyes) {
        const flick = 0.85 + 0.15 * Math.sin(time * 13 + e.seed) * Math.sin(time * 7.3 + e.seed * 2);
        e.halo.material.opacity = (0.55 + 0.3 * breath) * flick + this.flare * 0.5;
        e.halo.scale.setScalar(0.055 + 0.015 * breath + this.flare * 0.035);
        e.core.material.opacity = 0.9 * flick;
      }
      this.eyeLight.intensity = 0.3 + 0.2 * breath + this.flare * 1.2;
      if (this.mat) this.mat.emissiveIntensity = this.flare * 0.35;

      if (!this.reduced || warm) {
        this._acc.eye += dt * (30 + this.flare * 40);
        while (this._acc.eye > 1) { this._acc.eye -= 1; this._puffEye(this.eyes[Math.random() < 0.5 ? 0 : 1]); }
        this._acc.helm += dt * 7;
        while (this._acc.helm > 1) { this._acc.helm -= 1; this._puffHelm(); }
      }
      this.model.updateMatrixWorld(true);
    }
    this.eyeSmoke.update(dt, time);
    this.helmSmoke.update(dt, time);
  }

  start() {
    if (this._raf) return;
    let last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this._step(dt);
      this.render();
    };
    this._raf = requestAnimationFrame(loop);
  }

  render() {
    if (this.renderer && this.lookAt) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this._raf = null;
    this._ro?.disconnect();
    this.eyeSmoke.dispose();
    this.helmSmoke.dispose();
    this.smokeTexs.forEach((t) => t.dispose());
    this.glowTex.dispose();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach((m) => {
        for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
        m.dispose();
      });
    });
    this.envRT?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.canvas.remove();
  }
}
