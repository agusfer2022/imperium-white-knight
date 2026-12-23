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
// (el modelo es el caballero de cuerpo entero, recortado del pecho para arriba)
const EYES = [[-0.040, 0.903, 0.166], [0.011, 0.902, 0.162]];
// Casco: centro y radio aproximados, para soltar humo desde su superficie.
const HELM = { c: new THREE.Vector3(-0.015, 0.93, 0.09), r: 0.08 };
// Pivote del giro (el cuello): la cabeza y los hombros giran para seguirte.
const PIVOT = new THREE.Vector3(-0.015, 0.8, 0.08);
// La ilustración del caballero (la imagen de la que salió el render 3D), alineada con el modelo:
// mirándolo de frente, el punto (x, y) del modelo cae en (u, v) = PROJ · (x, y, 1) de la imagen.
// Así el 3D tiene la forma del render y la piel de la imagen. (Ajuste hecho contra una vista
// ortográfica frontal del modelo, con OpenCV.)
const ART_URL = 'assets/welcome/caballero-negro-arte.webp';
// El casco, en el doble de resolución (escalado con una red neuronal, EDSR ×2, y enfocado):
// el recorte x 560–1460, y 0–900 de la imagen, que es lo que se ve de cerca.
const HEAD_URL = 'assets/welcome/caballero-negro-casco.webp';
const PROJ_U = new THREE.Vector3(1.8182, 0.0100, 0.5288);
const PROJ_V = new THREE.Vector3(-0.0029, 1.8643, -0.9101);

const ART_VERT = /* glsl */`
  uniform mat4 toRoot;
  varying vec3 vRoot; varying vec3 vNRoot; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main() {
    vRoot = (toRoot * vec4(position, 1.0)).xyz;
    vNRoot = normalize(mat3(toRoot) * normal);
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const ART_FRAG = /* glsl */`
  uniform sampler2D art; uniform sampler2D head; uniform sampler2D base;
  uniform vec3 pu; uniform vec3 pv; uniform vec3 keyDir; uniform float glow;
  uniform vec2 eyeL; uniform vec2 eyeR; uniform float eyeOpen; uniform float shade;
  varying vec3 vRoot; varying vec3 vNRoot; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main() {
    vec2 auv = vec2(dot(pu, vec3(vRoot.xy, 1.0)), dot(pv, vec3(vRoot.xy, 1.0)));
    // las volutas de humo pintadas a los costados del casco (en el render son de «chapa»): fuera
    vec2 P = vec2(auv.x, 1.0 - auv.y) * 2000.0;
    if (P.y < 560.0) {
      float k = clamp((330.0 - P.y) / 330.0, 0.0, 1.0);
      if (abs(P.x - 1005.0) > 250.0 * sqrt(1.0 - k * k) + 6.0) discard;
    }
    vec3 a = texture2D(art, auv).rgb;
    // de cerca, el casco en alta resolución (con el borde fundido)
    vec2 huv = vec2((P.x - 560.0) / 900.0, 1.0 - P.y / 900.0);
    float hw = smoothstep(0.0, 0.04, huv.x) * smoothstep(1.0, 0.96, huv.x) * smoothstep(0.0, 0.05, huv.y) * step(huv.y, 1.0);
    if (hw > 0.0) a = mix(a, texture2D(head, huv).rgb, hw);
    vec3 b = texture2D(base, vUv).rgb * 0.6;
    // de frente: la imagen; en los costados (donde la imagen se estiraría): la textura del render
    float inside = step(0.0, auv.x) * step(auv.x, 1.0) * step(0.0, auv.y) * step(auv.y, 1.0);
    float facing = smoothstep(0.18, 0.55, normalize(vNRoot).z) * inside;
    vec3 col = mix(b, a, facing);
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    vec3 v = normalize(vV);
    // un poco de luz de verdad encima, para que al girar se sienta el volumen
    col *= 0.8 + 0.26 * max(dot(n, keyDir), 0.0);
    col += vec3(0.85, 0.03, 0.09) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.2;
    // las grietas rojas laten
    float red = smoothstep(0.08, 0.35, a.r - max(a.g, a.b) * 1.2) * facing;
    col += a * vec3(1.0, 0.25, 0.3) * red * glow;
    // los párpados: el brillo rojo de cada ojo se cierra hacia una línea (eyeOpen 1 = abierto, 0 = cerrado)
    float lids = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 d = (vRoot.xy - (i == 0 ? eyeL : eyeR) - vec2(0.0, 0.004)) / vec2(0.032, 0.02);
      // (todo difuminado: sin bordes; con los ojos abiertos no hay párpado)
      float region = 1.0 - smoothstep(0.45, 1.35, length(d));
      float slit = (1.0 - smoothstep(eyeOpen * 1.2 - 0.1, eyeOpen * 1.2 + 0.45, abs(d.y))) * smoothstep(0.0, 0.3, eyeOpen);
      lids = max(lids, region * (1.0 - slit));
    }
    lids *= 1.0 - smoothstep(0.82, 0.97, eyeOpen);
    // (también donde se usa la textura del render: el hueco del visor mira para otro lado)
    vec3 src = mix(b, a, facing);
    float hot = smoothstep(0.0, 0.2, src.r - max(src.g, src.b) * 0.8) + smoothstep(0.55, 0.9, dot(src, vec3(0.33)));
    col *= 1.0 - lids * mix(0.7, 0.95, clamp(hot, 0.0, 1.0));
    // shade < 1: la armadura más negra (lo rojo, ojos y grietas, conserva su brillo)
    float keepRed = clamp(smoothstep(0.06, 0.3, src.r - max(src.g, src.b) * 1.3) + red, 0.0, 1.0);
    col *= mix(shade, 1.0, keepRed);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }`;

// Adónde mira la cámara: apenas debajo de los ojos (quedan en el tercio de arriba).
const LOOK = new THREE.Vector3(-0.021, 0.885, 0.1);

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

  spawn({ at, vel, s0, s1, life, peak, color, spin = 0.5, curl = 0, drag = 0.6, rise = 0.018, wobble = 0.012 }) {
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
    this.parts.push({ sp, vel: vel.clone(), s0, s1, life, peak, age: 0, spin: (Math.random() - 0.5) * spin * 2, curl, drag, rise, wobble, ph: Math.random() * 6.28 });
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
      p.vel.x += Math.sin(time * 1.7 + p.ph + p.age * 2.3) * dt * p.wobble;
      if (p.curl) {
        // se enrosca: gira alrededor de su trayectoria mientras sube
        const q = p.age * 3.2 + p.ph;
        p.vel.x += Math.cos(q) * dt * 0.03 * p.curl;
        p.vel.z += Math.sin(q) * dt * 0.02 * p.curl;
        p.vel.y += dt * 0.012 * p.curl;
      }
      p.vel.multiplyScalar(Math.exp(-dt * p.drag));
      p.vel.y += dt * p.rise;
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
    // cuánta bruma pasa (por segundo) y qué parte va por delante del caballero
    this.fogRate = opts.fogRate ?? 0.55;
    this.fogPeak = opts.fogPeak ?? 1;
    this.shade = opts.shade ?? 1;   // 1 = como es; menos = armadura más negra
    this.fogFront = opts.fogFront ?? 0.25;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    // (hasta 2,5: en iPhone, con pantalla ×3, se ve bastante más nítido sin pesar demasiado)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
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
    this.scene.environmentIntensity = 0.3;

    // Luces: una llave tibia y baja, contraluces carmesí, casi nada de relleno.
    const key = new THREE.SpotLight('#ffe8d6', 6, 3, 0.2, 0.9, 1.4);
    key.position.set(-0.45, 1.35, 0.9);
    this._keyPos = key.position.clone();
    key.target.position.copy(LOOK);
    const rimL = new THREE.SpotLight('#ff1a3a', 2.2, 3, 0.35, 0.9, 1.3);
    rimL.position.set(-0.7, 1.1, -0.5);
    rimL.target.position.copy(LOOK);
    const rimR = rimL.clone();
    rimR.position.set(0.7, 1.15, -0.45);
    rimR.target = rimL.target;
    this.scene.add(key, key.target, rimL, rimR, rimL.target, new THREE.HemisphereLight('#2a2426', '#030203', 0.35));

    this.pivot = new THREE.Group();
    this.pivot.position.copy(PIVOT);
    this.scene.add(this.pivot);

    this.glowTex = glowTexture();
    this.smokeTexs = [smokeTexture(11), smokeTexture(23), smokeTexture(57)];
    this.eyeSmoke = new Puffs(this.scene, { texs: this.smokeTexs, blending: THREE.AdditiveBlending, max: this.reduced ? 60 : 320 });
    this.embers = new Puffs(this.scene, { texs: [glowTexture()], blending: THREE.AdditiveBlending, max: this.reduced ? 0 : 60 });
    this.helmSmoke = new Puffs(this.scene, { texs: this.smokeTexs, blending: THREE.NormalBlending, max: this.reduced ? 20 : 90 });
    // humo que trae el viento: cruza la escena, por delante y por detrás del caballero
    this.fog = new Puffs(this.scene, { texs: this.smokeTexs, blending: THREE.NormalBlending, max: this.reduced ? 0 : (opts.fogMax ?? 70) });
    this._gust = null;

    // la mirada: hacia dónde está el que mira (−1..1), suavizada
    this.look = { x: 0, y: 0, tx: 0, ty: 0, lastInput: 0 };
    // el plano: de qué lado lo ves, qué tan cerca y dónde queda en la pantalla (para dejar lugar al texto)
    this.shot = { yaw: 0, pitch: 0, zoom: 1, sx: 0, sy: 0 };
    this.shotFrom = { ...this.shot };
    this.shotT = { ...this.shot };
    this.shotDur = 1;
    this._shotAt = -1e9;
    this.flare = 0;      // los ojos se encienden (al aceptar el desafío)
    // gestos: los ojos (abiertos 1 … cerrados 0), parpadeos, despertar, sonrisa y risa
    this.eyeBase = 1;
    this.eyeOpen = 1;
    this._g = { wake: -1, smirk: -1, laugh: -1, blink: -1, nextBlink: 0, side: 1, tilt: -1, turn: -1, nod: -1, nextIdle: 0, idleSide: 1, nextLaugh: 0 };
    // la mirada adentro del yelmo: las brasas de los ojos se mueven (miradas cortas, como vigilando)
    this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 0 };
    this.onGesture = null; // (nombre) => …: para que la escena le ponga sonido
    this.t0 = performance.now();
    this._acc = { eye: 0, helm: 0, fog: 0, gust: 0 };

    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(host);
  }

  async load() {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js'),
    ]);
    const [gltf, art, head] = await Promise.all([
      new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(BLACK_KNIGHT_MODEL_URL),
      new THREE.TextureLoader().loadAsync(ART_URL),
      new THREE.TextureLoader().loadAsync(HEAD_URL).catch(() => null),
    ]);
    for (const t of [art, head]) {
      if (!t) continue;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    }
    this.art = art;
    this.headTex = head;
    const model = gltf.scene;
    model.updateMatrixWorld(true);
    const rootInv = model.matrixWorld.clone().invert();
    model.traverse((o) => {
      if (!o.isMesh) return;
      const old = o.material;
      this.mat = new THREE.ShaderMaterial({
        vertexShader: ART_VERT,
        fragmentShader: ART_FRAG,
        uniforms: {
          art: { value: art }, head: { value: head || art }, base: { value: old.map },
          pu: { value: PROJ_U }, pv: { value: PROJ_V },
          toRoot: { value: rootInv.clone().multiply(o.matrixWorld) },
          keyDir: { value: new THREE.Vector3(0, 0, 1) }, glow: { value: 0 },
          eyeL: { value: new THREE.Vector2(EYES[0][0], EYES[0][1]) }, eyeR: { value: new THREE.Vector2(EYES[1][0], EYES[1][1]) },
          eyeOpen: { value: 1 }, shade: { value: this.shade },
        },
        toneMapped: false,
      });
      this._oldMats = [...(this._oldMats || []), old];
      o.material = this.mat;
    });
    model.position.copy(PIVOT).negate();
    this.pivot.add(model);
    this.model = model;

    // Ojos: un núcleo que brilla y una luz roja adentro del yelmo.
    this.eyes = EYES.map(([x, y, z]) => {
      const a = new THREE.Object3D();
      a.position.set(x, y, z);
      model.add(a);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ff1a36', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      halo.scale.setScalar(0.03);
      halo.renderOrder = 10;
      const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color: '#ffb3b8', transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      core.scale.set(0.026, 0.007, 1);
      core.renderOrder = 11;
      a.add(halo, core);
      return { a, halo, core, seed: Math.random() * 10 };
    });
    this.eyeLight = new THREE.PointLight('#ff1a36', 0.35, 0.18, 2);
    this.eyeLight.position.set(-0.015, 0.905, 0.2);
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
    // de cerca: el casco y el arranque de los hombros, como si te mirara a la cara
    // (en pantallas apaisadas, un poco más lejos: si no, el casco tapa los textos)
    // (en vertical el alto mínimo es fijo: en pantallas menos altas, como Chrome en iPhone con sus
    // barras, el caballero no se agranda y no tapa los textos)
    const halfH = cam.aspect > 1 ? 0.19 : 0.23, halfW = 0.105;
    this.dist = Math.max(halfH / tan, halfW / (tan * cam.aspect));
    this.lookAt = LOOK.clone();
    this.render();
  }

  /** Hacia dónde está el que mira: x, y en −1..1 (derecha, arriba). */
  setLook(x, y) {
    this.look.tx = clamp(x, -1, 1);
    this.look.ty = clamp(y, -1, 1);
    this.look.lastInput = performance.now();
  }

  /**
   * Cambia de plano: yaw/pitch (radianes, alrededor del caballero), zoom (1 = cabeza y hombros;
   * menos = más cerca) y sx/sy (corre la imagen en la pantalla, −1..1). Llega despacio y suave
   * (arranca y frena de a poco), en ~3,4 s.
   * Entre medio el plano «respira»: se aleja un poco y vuelve a entrar.
   */
  setShot(shot, { duration = 3.4, instant = false } = {}) {
    this.shotFrom = { ...this.shot };
    Object.assign(this.shotT, shot);
    this.shotDur = duration;
    this._shotAt = performance.now();
    if (instant || this.reduced) { Object.assign(this.shot, this.shotT); this._shotAt = -1e9; }
  }

  /**
   * Gestos del caballero:
   *  - 'sleep': los ojos quedan cerrados (antes de que Juan entre)
   *  - 'wake': los abre de a poco, con un parpadeo
   *  - 'smirk': entrecierra los ojos y ladea la cabeza, con una risita contenida
   *  - 'laugh': se ríe: la cabeza va para atrás, los hombros se sacuden y los ojos se achinan
   */
  gesture(name) {
    const now = performance.now() / 1000;
    const g = this._g;
    if (name === 'sleep') { this.eyeBase = 0; this.eyeOpen = 0; return; }
    if (name === 'wake') { g.wake = now; g.nextBlink = now + 3.5; return; }
    g.side = Math.random() < 0.5 ? -1 : 1;
    g[name] = now;
    if (name === 'laugh') g.nextLaugh = now + 34 + Math.random() * 22;
  }

  /** Cuánto abre los ojos y cuánto se mueve, según los gestos en curso. */
  _gestures(now, dt) {
    const g = this._g, out = { open: this.eyeBase, rx: 0, rz: 0, ry: 0 };
    const env = (t0, dur) => (t0 < 0 || now < t0 || now > t0 + dur ? 0 : Math.sin(Math.PI * (now - t0) / dur));
    // despertar: abre de a poco (con un temblor), y a mitad parpadea
    if (g.wake >= 0) {
      const u = (now - g.wake) / 2.8;
      if (u >= 1) { this.eyeBase = 1; g.wake = -1; } else {
        let o = u < 0.45 ? (u / 0.45) * 0.55 : u < 0.55 ? 0.08 : 0.55 + ((u - 0.55) / 0.45) * 0.45;
        o *= 0.94 + 0.06 * Math.sin(now * 22);
        out.open = Math.max(0, o);
      }
    }
    // sonrisa: entrecierra los ojos y ladea la cabeza, con una risita contenida
    const sm = env(g.smirk, 2.6);
    if (sm > 0) {
      out.open = Math.min(out.open, 1 - 0.6 * Math.min(1, sm * 1.6));
      out.rz += 0.05 * g.side * sm;
      out.ry += 0.04 * g.side * sm;
      out.rx += -0.012 * sm + Math.sin((now - g.smirk) * 2 * Math.PI * 4.5) * 0.006 * sm;
    }
    // risa: la cabeza va para atrás, se sacude y los ojos se achinan
    const la = env(g.laugh, 3.8);
    if (la > 0) {
      const t = now - g.laugh;
      const shake = Math.sin(t * 2 * Math.PI * 6.2) * Math.min(1, la * 1.8);
      out.open = Math.min(out.open, 1 - 0.72 * Math.min(1, la * 2));
      out.rx += -0.07 * la + shake * 0.016;
      out.rz += (0.045 * g.side + shake * 0.006) * la;
      out.ry += shake * 0.006;
    }
    // gestos sueltos, cada tanto: ladea la cabeza, gira el torso hacia un costado y vuelve,
    // o baja la cabeza despacio, amenazante (sólo con los ojos abiertos y sin otro gesto en curso)
    const busy = sm > 0 || la > 0 || g.wake >= 0 || [g.tilt, g.turn, g.nod].some((t0) => t0 >= 0 && now < t0 + 4.6);
    if (this.eyeBase > 0.5 && !this.reduced && this.idleGestures !== false) {
      if (!g.nextIdle) g.nextIdle = now + 4 + Math.random() * 3;
      if (now > g.nextIdle && !busy) {
        const pick = ['tilt', 'turn', 'nod', 'turn', 'tilt'][(Math.random() * 5) | 0];
        g.idleSide = Math.random() < 0.5 ? -1 : 1;
        g[pick] = now;
        g.nextIdle = now + 6 + Math.random() * 6;
        this.onGesture?.(pick);
      } else if (busy && now > g.nextIdle) g.nextIdle = now + 2;
    }
    const sd = g.idleSide;
    // ladear la cabeza (curioso, burlón): se inclina y vuelve
    const ti = env(g.tilt, 2.8);
    if (ti > 0) {
      const e2 = ti * ti * (3 - 2 * ti);
      out.rz += 0.085 * sd * e2;
      out.ry += 0.05 * sd * e2;
      out.rx += -0.015 * e2;
      out.open = Math.min(out.open, 1 - 0.18 * e2);
    }
    // girar el torso: mira hacia un costado, se queda un momento y vuelve a buscarte
    if (g.turn >= 0) {
      const u = (now - g.turn) / 4.4;
      if (u >= 1) g.turn = -1;
      else {
        const k = u < 0.35 ? u / 0.35 : u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4;
        const e3 = k * k * (3 - 2 * k);
        out.ry += 0.2 * sd * e3;
        out.rz += -0.02 * sd * e3;
      }
    }
    // bajar la cabeza despacio y volver a levantarla, mirándote
    const no = env(g.nod, 2.6);
    if (no > 0) {
      const e4 = no * no * (3 - 2 * no);
      out.rx += 0.07 * e4;
      out.open = Math.min(out.open, 1 - 0.25 * e4);
    }
    // parpadeo cada tanto, lento y pesado: se cierra (~0,2 s), queda un instante y se abre (~0,3 s)
    if (this.eyeBase > 0.5 && g.wake < 0 && !this.reduced) {
      if (now > g.nextBlink && g.blink < 0) { g.blink = now; g.nextBlink = now + 4.5 + Math.random() * 5; }
      if (g.blink >= 0) {
        const u = (now - g.blink) / 0.6;
        const ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
        if (u >= 1) g.blink = -1;
        else out.open *= u < 0.35 ? 1 - ss(u / 0.35) : u < 0.47 ? 0 : ss((u - 0.47) / 0.53);
      }
    }
    // risa suelta, cada tanto (no muy seguido): echa la cabeza atrás y se ríe
    if (this.eyeBase > 0.5 && !this.reduced && this.idleGestures !== false) {
      if (!g.nextLaugh) g.nextLaugh = now + 26 + Math.random() * 12;
      if (now > g.nextLaugh) {
        const free = sm <= 0 && la <= 0 && g.wake < 0 && [g.tilt, g.turn, g.nod].every((t0) => t0 < 0 || now > t0 + 4.6);
        if (free) {
          g.side = Math.random() < 0.5 ? -1 : 1;
          g.laugh = now;
          g.nextLaugh = now + 34 + Math.random() * 22;
          g.nextIdle = Math.max(g.nextIdle, now + 6);
          this.onGesture?.('laugh');
        } else g.nextLaugh = now + 2;
      }
    }
    // los ojos se mueven suave (también el parpadeo)
    this.eyeOpen += (out.open - this.eyeOpen) * (1 - Math.exp(-dt * (g.blink >= 0 ? 30 : 10)));
    return out;
  }

  /** Un golpe de brillo en los ojos (más chico que ignite). */
  pulse(v = 0.5) {
    this.flare = Math.max(this.flare, v);
    if (this.reduced || !this.model) return;
    for (let i = 0; i < 10; i++) this._puffEye(this.eyes[i % 2], true);
  }

  /** Los ojos se encienden y sale una bocanada de humo. */
  ignite() {
    this.flare = 1;
    if (this.reduced || !this.model) return;
    for (let i = 0; i < 26; i++) this._puffHelm(true);
    for (let i = 0; i < 30; i++) this._puffEye(this.eyes[i % 2], true);
  }

  /**
   * Una ráfaga de viento: una nube de humo cruza de un costado al otro, una parte por delante
   * del caballero y otra por detrás. dir: 1 = hacia la derecha, −1 = hacia la izquierda.
   */
  gust(dir = Math.random() < 0.5 ? -1 : 1, strength = 1) {
    if (this.reduced) return dir;
    this._gust = { dir, t: 0, dur: 1.6, n: Math.round(22 * strength) };
    this._acc.gust = 0;
    return dir;
  }

  _puffFog(dir, { front = Math.random() < 0.45, gust = false } = {}) {
    const c = this.lookAt || LOOK;
    const x0 = c.x - dir * (gust ? 0.42 + Math.random() * 0.16 : 0.3 + Math.random() * 0.25);
    const y = c.y + (Math.random() - 0.42) * (gust ? 0.32 : 0.4);
    // por delante: entre la cámara y el casco (finito, para no tapar los ojos); por detrás: más denso
    const z = front ? 0.27 + Math.random() * 0.08 : -0.04 - Math.random() * 0.16;
    const speed = gust ? 0.3 + Math.random() * 0.16 : 0.035 + Math.random() * 0.03;
    const l = 0.13 + Math.random() * 0.1;
    this.fog.spawn({
      at: new THREE.Vector3(x0, y, z),
      vel: new THREE.Vector3(dir * speed, (Math.random() - 0.3) * 0.02, (Math.random() - 0.5) * 0.02),
      s0: front ? 0.08 + Math.random() * 0.06 : 0.12 + Math.random() * 0.08,
      s1: front ? 0.2 + Math.random() * 0.1 : 0.3 + Math.random() * 0.16,
      life: gust ? 3.4 + Math.random() * 1.2 : 7 + Math.random() * 4,
      peak: (front ? 0.22 : 0.4) * (gust ? 1 : 0.55) * this.fogPeak,
      color: new THREE.Color().setHSL(0.98, 0.08, front ? l + 0.1 : l),
      spin: 0.25, drag: gust ? 0.14 : 0.02, rise: 0.003, wobble: 0.02,
    });
  }

  _puffEye(eye, burst = false) {
    const at = eye.a.getWorldPosition(new THREE.Vector3());
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(this.pivot.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.pivot.quaternion);
    // sale de la ranura (un poco por delante del visor), más hacia el lado de afuera de cada ojo
    const side = eye.a.position.x < EYES[0][0] / 2 + EYES[1][0] / 2 ? -1 : 1;
    at.addScaledVector(right, side * Math.random() * 0.008 + (Math.random() - 0.5) * 0.008);
    at.y += (Math.random() - 0.5) * 0.004;
    at.addScaledVector(fwd, 0.012);
    const vel = fwd.clone().multiplyScalar(0.004 + Math.random() * 0.01)
      .addScaledVector(right, side * (0.003 + Math.random() * 0.008))
      .add(new THREE.Vector3(0, 0.014 + Math.random() * 0.02, 0));
    if (burst) vel.multiplyScalar(2.4);
    const hot = Math.random() < 0.4;
    this.eyeSmoke.spawn({
      at, vel,
      s0: 0.006 + Math.random() * 0.006,
      s1: (burst ? 0.09 : 0.045) + Math.random() * 0.035,
      life: 1.1 + Math.random() * 1.1,
      peak: (hot ? 0.8 : 0.55) * (1 + this.flare * 0.6),
      color: hot ? '#ff4636' : '#e3001c',
      spin: 1.8,
      curl: 0.45,
      wobble: 0.004,
    });
    // chispas: puntitos que se escapan del humo
    if (Math.random() < 0.08 && this.embers.max) {
      this.embers.spawn({
        at: at.clone(), vel: vel.clone().multiplyScalar(1.6).add(new THREE.Vector3(0, 0.015, 0)),
        s0: 0.004, s1: 0.002, life: 1 + Math.random(), peak: 0.9, color: '#ff6a4a', spin: 0,
      });
    }
  }

  _puffHelm(burst = false) {
    // un punto de la mitad de arriba del casco, un poco por fuera de la superficie
    const d = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 0.9 + 0.1, Math.random() * 2 - 1.2).normalize();
    const at = HELM.c.clone().addScaledVector(d, HELM.r * (0.85 + Math.random() * 0.2));
    this.model.localToWorld(at);
    const vel = new THREE.Vector3(d.x * 0.012, 0.02 + Math.random() * 0.025, d.z * 0.012);
    if (burst) vel.multiplyScalar(2.5);
    const red = Math.random() < 0.22;
    this.helmSmoke.spawn({
      at, vel,
      s0: 0.025 + Math.random() * 0.02,
      s1: 0.11 + Math.random() * 0.09,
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
      const amp = this.idle ?? 1; // (en el primer plano de los ojos casi no se mueve: te mira fijo)
      L.tx = (Math.sin(time * 0.31) * 0.45 + Math.sin(time * 0.83) * 0.12) * amp;
      L.ty = Math.sin(time * 0.23 + 1) * 0.25 * amp;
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
      // el plano va llegando (con una «respiración»: se aleja y vuelve a entrar mientras gira)
      const S = this.shot, ST = this.shotT, SF = this.shotFrom;
      const u = clamp((now - this._shotAt) / 1000 / this.shotDur, 0, 1);
      const e = u * u * u * (u * (u * 6 - 15) + 10); // arranca y frena de a poco
      for (const key of ['yaw', 'pitch', 'zoom', 'sx', 'sy']) S[key] = SF[key] + (ST[key] - SF[key]) * e;
      // a mitad del giro se aleja un poco y vuelve a entrar
      const swell = this.reduced ? 0 : Math.sin(u * Math.PI) * 0.14 * Math.min(1, Math.abs(ST.yaw - SF.yaw) * 1.5 + 0.3);
      const drift = this.reduced ? 0 : Math.sin(time * 0.29) * 0.02;
      // el caballero gira hacia el que mira; la cámara se corre un poco hacia ese lado
      const yaw = S.yaw + L.x * 0.24 + drift, pitch = S.pitch + L.y * 0.12;
      // y la cabeza busca a la cámara: aunque lo veas de costado, te termina mirando
      this.head.s = (this.head.s ?? 0) + (S.yaw * 0.7 - (this.head.s ?? 0)) * (1 - Math.exp(-dt * (this.reduced ? 20 : 1.1)));
      const G = this._gestures(now / 1000, dt);
      this.pivot.rotation.y = this.head.x * 0.24 * 0.95 + this.head.s + G.ry;
      this.pivot.rotation.x = -this.head.y * 0.14 * 0.85 - S.pitch * 0.4 + G.rx;
      this.pivot.rotation.z = G.rz;
      const cam = this.camera;
      const dist = this.dist * S.zoom * (1 + swell);
      cam.position.set(this.lookAt.x + Math.sin(yaw) * Math.cos(pitch) * dist, this.lookAt.y + Math.sin(pitch) * dist + 0.01, this.lookAt.z + Math.cos(yaw) * Math.cos(pitch) * dist);
      cam.lookAt(this.lookAt);
      // corrimiento de lente: el caballero se va a un costado de la pantalla y deja lugar al texto
      const pe = cam.projectionMatrix.elements;
      pe[8] = -S.sx; pe[9] = -S.sy;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();

      this.flare = Math.max(0, this.flare - dt * 0.35);
      const breath = 0.5 + 0.5 * Math.sin(time * 1.6);
      // la mirada: cada tanto salta a otro punto (rápido, como un ojo) y sigue un poco al que mira
      const Z = this.gaze, tnow = now / 1000;
      if (!this.reduced && tnow > Z.next) {
        const r0 = Math.random();
        Z.tx = r0 < 0.35 ? 0 : (Math.random() * 2 - 1);
        Z.ty = (Math.random() * 2 - 1) * 0.6;
        Z.next = tnow + 1.1 + Math.random() * 2.6;
      }
      const kz = 1 - Math.exp(-dt * 16);
      Z.x += (clamp(Z.tx + L.x * 0.6, -1, 1) - Z.x) * kz;
      Z.y += (clamp(Z.ty + L.y * 0.4, -1, 1) - Z.y) * kz;
      for (const e of this.eyes) {
        const gx = Z.x * 0.0055, gy = Z.y * 0.0016 * this.eyeOpen;
        e.halo.position.set(gx * 0.6, gy * 0.6, 0);
        e.core.position.set(gx, gy, 0.001);
        const flick = 0.85 + 0.15 * Math.sin(time * 13 + e.seed) * Math.sin(time * 7.3 + e.seed * 2);
        const eo = this.eyeOpen;
        e.halo.material.opacity = ((0.45 + 0.25 * breath) * flick + this.flare * 0.5) * (0.12 + 0.88 * eo);
        e.halo.scale.setScalar(0.026 + 0.006 * breath + this.flare * 0.03);
        e.core.material.opacity = 0.9 * flick * Math.min(1, eo * 1.6);
        e.core.scale.y = 0.007 * Math.max(0.15, eo);
      }
      this.eyeLight.intensity = (0.12 + 0.08 * breath + this.flare * 0.8) * (0.2 + 0.8 * this.eyeOpen);
      if (this.mat) {
        const u = this.mat.uniforms;
        u.glow.value = 0.25 + 0.35 * breath + this.flare * 1.4;
        u.eyeOpen.value = this.eyeOpen;
        // la luz llave, en el espacio de la cámara
        u.keyDir.value.copy(this._keyPos).sub(this.lookAt).normalize().transformDirection(cam.matrixWorldInverse);
      }

      if (!this.reduced || warm) {
        this._acc.eye += dt * (60 + this.flare * 60) * (0.15 + 0.85 * this.eyeOpen);
        while (this._acc.eye > 1) { this._acc.eye -= 1; this._puffEye(this.eyes[Math.random() < 0.5 ? 0 : 1]); }
        this._acc.helm += dt * 7;
        while (this._acc.helm > 1) { this._acc.helm -= 1; this._puffHelm(); }
        // una bruma lenta que siempre va pasando, y las ráfagas
        if (this.fog.max) {
          this._acc.fog += dt * this.fogRate;
          while (this._acc.fog > 1) { this._acc.fog -= 1; this._puffFog(this._windDir ?? 1, { front: Math.random() < this.fogFront }); }
          const G2 = this._gust;
          if (G2) {
            G2.t += dt;
            this._acc.gust += dt * G2.n / G2.dur;
            while (this._acc.gust > 1) { this._acc.gust -= 1; this._puffFog(G2.dir, { gust: true }); }
            if (G2.t > G2.dur) { this._windDir = G2.dir; this._gust = null; }
          }
        }
      }
      this.model.updateMatrixWorld(true);
    }
    this.eyeSmoke.update(dt, time);
    this.embers.update(dt, time);
    this.helmSmoke.update(dt, time);
    this.fog.update(dt, time);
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
    this.embers.dispose();
    this.helmSmoke.dispose();
    this.fog.dispose();
    this.smokeTexs.forEach((t) => t.dispose());
    this.glowTex.dispose();
    this.art?.dispose();
    this.headTex?.dispose();
    (this._oldMats || []).forEach((m) => { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); });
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
