/* KnightStage — la vitrina 3D de la reliquia.
   Renderer, luces de presentación, revelado de pintura, rotación táctil con inercia.
   Funciona igual con la figura procedural o con un GLB real (ver js/config.js). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildKnight } from './KnightFigure.js';
import { KNIGHT_MODEL_URL, KNIGHT_HEIGHT, CHEST_MODEL_URL } from '../config.js';
import { makeGlow, Smoke, Ornaments } from './ChestFX.js';

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------------------------------------------------------------------------
   Revelado: la figura nace como prototipo de vinilo blanco sin pintar
   y la pintura sube desde la base. Se inyecta en cualquier material estándar. */
function makeRevealUniforms() {
  return {
    uReveal: { value: -1 },
    uPrimer: { value: new THREE.Color('#e9e4da') },
    uGlow: { value: new THREE.Color('#d9b46a') },
  };
}

function patchMaterial(mat, U) {
  if (!mat || mat.userData.wkPatched || !(mat.isMeshStandardMaterial)) return;
  mat.userData.wkPatched = true;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, U);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWkWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWkWorld;\nuniform float uReveal;\nuniform vec3 uPrimer;\nuniform vec3 uGlow;\nfloat wkPrimer = 0.0;\nfloat wkBand = 0.0;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wkEdge = uReveal + sin(vWkWorld.x * 9.0 + vWkWorld.z * 7.0) * 0.035;
        wkPrimer = smoothstep(wkEdge - 0.015, wkEdge + 0.015, vWkWorld.y);
        wkBand = (1.0 - smoothstep(0.0, 0.07, abs(vWkWorld.y - wkEdge))) * step(-0.5, uReveal);
        diffuseColor.rgb = mix(diffuseColor.rgb, uPrimer, wkPrimer);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, wkPrimer);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, wkPrimer);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uGlow * wkBand * 1.6;');
  };
  mat.customProgramCacheKey = () => 'wk-reveal';
  mat.needsUpdate = true;
}

/* ---------------------------------------------------------------------------
   Texturas de ambientación generadas (sin archivos externos). */
function dotTexture() {
  const s = 64;
  const cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,240,210,1)');
  g.addColorStop(0.4, 'rgba(255,220,160,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  return new THREE.CanvasTexture(cv);
}

/* ---------------------------------------------------------------------------
   Carga de modelos. Los GLB vienen comprimidos con meshopt. */
let _loader;
async function gltfLoader() {
  if (_loader) return _loader;
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  _loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return _loader;
}

/** Vinilo blanco del Funko (el STL no trae color: es el Caballero Blanco). */
function knightVinyl() {
  return new THREE.MeshPhysicalMaterial({
    color: '#d8d1c3', roughness: 0.48, metalness: 0, clearcoat: 0.4, clearcoatRoughness: 0.35, envMapIntensity: 0.7,
  });
}

/** Funko del GLB: viene con Z hacia arriba y el frente hacia -Y (convención del STL). */
async function loadFunko(loader) {
  const gltf = await loader.loadAsync(KNIGHT_MODEL_URL);
  const model = gltf.scene;
  const mat = knightVinyl();
  model.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = true; o.receiveShadow = true; } });
  return model;
}

/* Bisagra de la tapa en coordenadas del cofre (ver assets/models/README.md). */
const HINGE = new THREE.Vector3(0, 0.5, -0.3);
const LID_CLOSED = 1.05;   // rad: tapa apoyada
const LID_OPEN = -0.5;     // rad: abierta, un poco más allá de la vertical
const CHEST_SCALE = 3;     // 0.9 de ancho -> 2.7 en escena

/** Cofre con el Funko acostado sobre el terciopelo. */
async function loadChest() {
  const loader = await gltfLoader();
  const [chestG, funko] = await Promise.all([loader.loadAsync(CHEST_MODEL_URL), loadFunko(loader)]);
  const chest = chestG.scene;
  chest.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  // La tapa cuelga de un pivote en la bisagra.
  const lid = chest.getObjectByName('Lid');
  if (!lid) throw new Error('El cofre no tiene la tapa separada (nodo "Lid").');
  const hinge = new THREE.Group();
  hinge.name = 'Hinge';
  hinge.position.copy(HINGE);
  chest.add(hinge);
  chest.updateMatrixWorld(true);
  hinge.attach(lid);
  hinge.rotation.x = LID_CLOSED;

  // Funko acostado boca arriba, con la cabeza hacia la izquierda, hundido en el almohadón.
  const knight = new THREE.Group();
  knight.name = 'Funko';
  const basis = new THREE.Matrix4().makeBasis(
    new THREE.Vector3(0, 0, -1),  // X del STL
    new THREE.Vector3(0, -1, 0),  // Y del STL (el frente, -Y, mira hacia arriba)
    new THREE.Vector3(-1, 0, 0),  // Z del STL (de pie -> acostado)
  );
  funko.quaternion.setFromRotationMatrix(basis);
  // Recostado hacia el frente, como en un inserto de presentación: se le ve el visor.
  const tilt = new THREE.Group();
  tilt.rotation.x = 0.6;
  tilt.add(funko);
  knight.add(tilt);
  const b0 = new THREE.Box3().setFromObject(knight);
  const len = b0.max.x - b0.min.x;
  const s = 0.56 / (len || 1);       // largo dentro del cofre (unidades del cofre); oculto mientras está cerrado
  knight.scale.setScalar(s);
  const b = new THREE.Box3().setFromObject(knight);
  knight.position.set(-(b.min.x + b.max.x) / 2, 0.335 - b.min.y, 0.06 - (b.min.z + b.max.z) / 2);
  chest.add(knight);

  const root = new THREE.Group();
  root.add(chest);
  root.scale.setScalar(CHEST_SCALE);
  const bb = new THREE.Box3().setFromObject(chest);
  root.position.set(-(bb.min.x + bb.max.x) / 2 * CHEST_SCALE, -bb.min.y * CHEST_SCALE, -(bb.min.z + bb.max.z) / 2 * CHEST_SCALE);
  const wrap = new THREE.Group();
  wrap.add(root);
  wrap.userData = { source: 'chest', hinge, knight, mats: [] };
  knight.traverse((o) => { if (o.isMesh) wrap.userData.mats.push(o.material); });
  return wrap;
}

/** Figura de pie (GLB del Funko o, si falla, la procedural). */
async function loadStanding() {
  if (KNIGHT_MODEL_URL) {
    try {
      const funko = await loadFunko(await gltfLoader());
      funko.rotation.x = -Math.PI / 2; // Z arriba -> Y arriba
      const model = new THREE.Group();
      model.add(funko);
      const box = new THREE.Box3().setFromObject(model);
      const s = KNIGHT_HEIGHT / ((box.max.y - box.min.y) || 1);
      model.scale.setScalar(s);
      box.setFromObject(model);
      const c = box.getCenter(new THREE.Vector3());
      model.position.set(-c.x, -box.min.y, -c.z);
      const wrap = new THREE.Group();
      wrap.add(model);
      wrap.userData.source = 'glb';
      return wrap;
    } catch (e) {
      loadErrors.push(`funko: ${errText(e)}`);
      console.warn('[imperium] No se pudo cargar el Funko; se usa la figura procedural.', e);
    }
  }
  const knight = buildKnight();
  knight.userData.source = 'procedural';
  return knight;
}

/* Errores de carga (para el diagnóstico de ?dev). */
export const loadErrors = [];
const errText = (e) => `${e?.name || 'Error'}: ${e?.message || e}`.slice(0, 220);

async function loadModel() {
  if (CHEST_MODEL_URL && KNIGHT_MODEL_URL) {
    // En el teléfono la carga a veces falla una vez (memoria o red): se reintenta antes de rendirse.
    for (let i = 0; i < 3; i++) {
      try {
        return await loadChest();
      } catch (e) {
        loadErrors.push(`cofre ${i + 1}: ${errText(e)}`);
        console.warn('[imperium] No se pudo cargar el cofre (intento ' + (i + 1) + ').', e);
        _loader = null;
        await new Promise((r) => setTimeout(r, 600 * (i + 1)));
      }
    }
  }
  return loadStanding();
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

export class KnightStage {
  /**
   * @param {HTMLElement} host  contenedor donde se monta el canvas
   * @param {{reduced?: boolean, onInteract?: () => void, label?: string}} opts
   */
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts;
    this.reduced = !!opts.reduced;
    this.U = makeRevealUniforms();

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;

    const canvas = renderer.domElement;
    canvas.className = 'knight__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label || 'Figura 3D del Caballero Blanco');
    canvas.tabIndex = 0;
    host.append(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);

    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0;

    this._buildLights();
    this._buildSet();

    this.pivot = new THREE.Group(); // rotación del usuario
    this.scene.add(this.pivot);

    this.state = {
      yaw: -0.5, // arranca levemente girado: la entrada lo trae de frente
      pitch: 0,
      vel: 0,
      dragging: false,
      lastX: 0,
      lastY: 0,
      lastT: 0,
      lastInput: performance.now(),
      autoSpeed: 0,
      introYaw: true,
    };

    this._bindInput(canvas);
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(host);
    this.resize();
  }

  _buildLights() {
    const s = this.scene;
    this.lights = [];
    const add = (light, target) => { s.add(light); this.lights.push({ light, target }); light.intensity = 0; return light; };

    // Luz principal cálida desde arriba a la izquierda, como un foco de vitrina.
    const key = add(new THREE.SpotLight('#ffe2b8', 0, 14, 0.42, 0.6, 1.2), 70);
    key.position.set(-1.5, 6.2, 3.4);
    key.target.position.set(0, 1.2, 0);
    s.add(key.target);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3;

    // Relleno frontal suave.
    const fill = add(new THREE.DirectionalLight('#e8e0cf', 0), 0.55);
    fill.position.set(2.5, 2, 4);

    // Contraluz blanca y contraluz roja Imperium.
    const rim = add(new THREE.SpotLight('#fff4e0', 0, 12, 0.5, 0.7, 1.2), 55);
    rim.position.set(2.8, 3.8, -3.2);
    rim.target.position.set(0, 1.4, 0);
    s.add(rim.target);
    const red = add(new THREE.SpotLight('#FF133A', 0, 12, 0.6, 0.8, 1.2), 32);
    red.position.set(-3.2, 2.2, -2.6);
    red.target.position.set(0, 1.2, 0);
    s.add(red.target);

    const amb = add(new THREE.HemisphereLight('#3a3226', '#050505', 0), 0.5);
    amb.position.set(0, 4, 0);
  }

  _buildSet() {
    const s = this.scene;
    // Piso que sólo recibe sombra (el fondo es la escena HTML).
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), new THREE.ShadowMaterial({ opacity: 0.42 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);
    this.floor = floor;

    // Resplandor detrás de la reliquia: luz cálida con bruma y rayos (ver ChestFX.js).
    const halo = makeGlow();
    halo.position.set(0, 1.55, -1.6);
    s.add(halo);
    this.halo = halo;

    // Polvo suspendido en el haz de luz (pocas partículas, lentas).
    const n = this.reduced ? 0 : 90;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 3.2;
      pos[i * 3 + 1] = Math.random() * 3.4;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 2.4;
      seed[i] = Math.random() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustSeed = seed;
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.028, map: dotTexture(), transparent: true, opacity: 0, depthWrite: false,
      blending: THREE.AdditiveBlending, color: '#e6cf9a', sizeAttenuation: true,
    }));
    s.add(this.dust);
  }

  async load() {
    const model = await loadModel();
    this.model = model;
    this.source = model.userData.source;
    this.mode = this.source === 'chest' ? 'chest' : 'figure';
    if (this.mode === 'figure') {
      // El revelado de pintura sólo tiene sentido en la figura de pie.
      model.traverse((o) => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => patchMaterial(m, this.U));
      });
    } else {
      this._setupChest(model);
    }
    this.pivot.add(model);
    this.resize();
    // Compilar shaders antes de mostrar evita un tirón en el primer cuadro.
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch (e) { /* opcional */ }
    return this;
  }

  /* --------------------------------------------------------------- encuadre */
  resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this._frameCamera();
    this.render();
  }

  /** Encuadre: la reliquia ocupa el espacio libre sobre la placa de texto (que reserva la escena). */
  _frameCamera() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const cam = this.camera;
    const aspect = w / h;
    cam.aspect = aspect;

    let F;
    if (this.mode === 'chest') {
      // Cofre visto desde arriba para ver adentro; al abrirse la cámara se aleja para que entre la tapa.
      const a = { H: 2.75, W: 3.05, cy: 1.3, elev: 0.62 };
      const b = { H: 3.45, W: 3.1, cy: 1.62, elev: 0.5 };
      // Fuera de la caja: el Funko flota sobre el cofre y la cámara sube a buscarlo.
      const c = { H: 4.4, W: 3.1, cy: 2.18, elev: 0.24 };
      const t = this.frameT || 0;
      const u = this.liftT || 0;
      F = {};
      for (const k in a) F[k] = a[k] + (b[k] - a[k]) * t + (c[k] - b[k]) * u;
    } else {
      F = { H: KNIGHT_HEIGHT + 0.25, W: 2.3, cy: (KNIGHT_HEIGHT + 0.25) * 0.47, elev: 0.12 };
    }
    const H = F.H;
    const top = 46;
    const reserve = this.opts.reserveBottom?.() || h * 0.32;
    const avail = Math.max(h * 0.42, h - reserve - top);
    const fill = clamp((avail * 0.9) / h, 0.38, 0.8);
    const vFov = THREE.MathUtils.degToRad(cam.fov);
    let dist = H / fill / (2 * Math.tan(vFov / 2));
    // que entre a lo ancho (base + escudo)
    const W = F.W;
    const visW = 2 * dist * Math.tan(vFov / 2) * aspect;
    if (visW < W / 0.92) dist *= W / 0.92 / visW;
    const cy = F.cy;
    cam.position.set(0, cy + dist * F.elev, dist);
    cam.lookAt(0, cy, 0);
    cam.setViewOffset(w, h, 0, h / 2 - (top + avail / 2), w, h);
    cam.updateProjectionMatrix();
  }

  /* --------------------------------------------------------------- interacción */
  _bindInput(canvas) {
    const st = this.state;
    const down = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      // ¿una bola de Navidad bajo el dedo? Entonces se mueve la bola, no la escena.
      const ball = this.ornaments?.pick(e);
      if (ball) {
        st.ball = true;
        this.ornaments.grab(ball, e);
        canvas.setPointerCapture?.(e.pointerId);
        canvas.classList.add('is-grabbing');
        this.opts.onInteract?.();
        return;
      }
      st.downX = e.clientX;
      st.downY = e.clientY;
      st.downT = performance.now();
      st.dragging = true;
      st.vel = 0;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastT = performance.now();
      st.introYaw = false;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.classList.add('is-grabbing');
    };
    const move = (e) => {
      if (st.ball) { this.ornaments?.move(e); return; }
      if (!st.dragging) return;
      const now = performance.now();
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      const dt = Math.max(8, now - st.lastT);
      const k = 6.2 / Math.max(320, this.host.clientWidth); // una pantalla ≈ una vuelta
      st.yaw += dx * k;
      st.pitch = clamp(st.pitch + dy * k * 0.35, -0.22, 0.26);
      st.vel = st.vel * 0.4 + ((dx * k) / dt) * 1000 * 0.6; // rad/s
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.lastT = now;
      st.lastInput = now;
      st.autoSpeed = 0;
      if (Math.abs(dx) > 2) this.opts.onInteract?.();
    };
    const up = (e) => {
      if (st.ball) {
        st.ball = false;
        this.ornaments?.release();
        canvas.releasePointerCapture?.(e.pointerId);
        canvas.classList.remove('is-grabbing');
        return;
      }
      if (!st.dragging) return;
      st.dragging = false;
      st.lastInput = performance.now();
      if (performance.now() - st.lastT > 90) st.vel = 0; // se soltó quieto
      // Un toque (sin arrastre) también es una acción: abrir el cofre.
      if (Math.hypot(e.clientX - st.downX, e.clientY - st.downY) < 8 && performance.now() - st.downT < 450) {
        st.vel = 0;
        this.opts.onTap?.(e);
      }
      canvas.releasePointerCapture?.(e.pointerId);
      canvas.classList.remove('is-grabbing');
    };
    const key = (e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        st.introYaw = false;
        st.vel = (e.key === 'ArrowLeft' ? -1 : 1) * 2.4;
        st.lastInput = performance.now();
        st.autoSpeed = 0;
        this.opts.onInteract?.();
      }
    };
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('lostpointercapture', up);
    canvas.addEventListener('keydown', key);
    this._unbind = () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      canvas.removeEventListener('lostpointercapture', up);
      canvas.removeEventListener('keydown', key);
    };
  }

  /* --------------------------------------------------------------- tiempo */
  start() {
    if (this._raf) return;
    this._t0 = performance.now();
    this._prev = this._t0;
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this._prev) / 1000);
      this._prev = now;
      this._tick(now, dt);
    };
    this._raf = requestAnimationFrame(loop);
  }

  _tick(now, dt) {
    const st = this.state;
    const t = (now - this._t0) / 1000;

    if (this._tweens) {
      this._tweens = this._tweens.filter((tw) => {
        const k = clamp((now - tw.start) / tw.dur, 0, 1);
        tw.fn(tw.ease ? tw.ease(k) : k);
        if (k >= 1) { tw.done?.(); return false; }
        return true;
      });
    }

    if (!st.dragging) {
      // Inercia
      st.yaw += st.vel * dt;
      st.vel *= Math.pow(0.06, dt);
      if (Math.abs(st.vel) < 0.01) st.vel = 0;
      // El cabeceo vuelve suave a cero
      st.pitch += (0 - st.pitch) * (1 - Math.pow(0.02, dt));
      // Giro automático tras unos segundos sin tocar
      if (st.introYaw) {
        st.yaw += ((this.restYaw || 0) - st.yaw) * (1 - Math.pow(0.35, dt));
      } else if (!this.reduced && this.autoRotate !== false && now - st.lastInput > 3500 && st.vel === 0) {
        const target = this.mode === 'chest' ? 0.16 : 0.32;
        st.autoSpeed += (target - st.autoSpeed) * (1 - Math.pow(0.3, dt));
        st.yaw += st.autoSpeed * dt;
      }
    }

    this.halo.material.uniforms.uTime.value = t;
    if (this.hold) {
      // flota y gira despacio sobre el cofre
      this.spinSpeed += ((this.reduced ? 0 : 0.42) * (this.lifted === 'done' ? 1 : 0) - this.spinSpeed) * (1 - Math.pow(0.2, dt));
      this.spin.rotation.y += this.spinSpeed * dt;
      if (!this.reduced) this.hold.position.y = this.holdY + Math.sin(t * 1.3) * 0.045 * (this.lifted === 'done' ? 1 : 0);
    }
    this.smoke?.update(dt);
    this.ornaments?.update(dt);

    this.pivot.rotation.y = st.yaw;
    this.pivot.rotation.x = st.pitch;
    if (!this.reduced) this.pivot.position.y = Math.sin(t * 0.9) * 0.012;

    // Polvo
    if (this.dust && this.dust.geometry.attributes.position.count) {
      const p = this.dust.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) {
        let y = p.getY(i) + dt * 0.05;
        if (y > 3.5) y = 0;
        const s = this.dustSeed[i];
        p.setXYZ(i, p.getX(i) + Math.sin(t * 0.4 + s) * dt * 0.03, y, p.getZ(i) + Math.cos(t * 0.3 + s) * dt * 0.02);
      }
      p.needsUpdate = true;
    }

    this.render();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  tween(dur, fn, ease = easeInOut) {
    return new Promise((done) => {
      (this._tweens ||= []).push({ start: performance.now(), dur: this.reduced ? Math.min(dur, 200) : dur, fn, ease, done });
    });
  }

  /** Las luces se encienden y la pintura sube por la figura. */
  async lightUp() {
    const L = this.lights;
    await this.tween(1500, (k) => {
      L.forEach(({ light, target }) => { light.intensity = target * k; });
      this.scene.environmentIntensity = 0.38 * k;
      this.halo.material.uniforms.uOpacity.value = k;
      this.dust.material.opacity = 0.75 * k;
    });
  }

  async revealPaint(dur = 2600) {
    const top = KNIGHT_HEIGHT + 0.25;
    await this.tween(dur, (k) => { this.U.uReveal.value = -0.05 + k * (top + 0.15); });
    this.U.uReveal.value = 99;
  }

  showPrimer() { this.U.uReveal.value = -0.6; }

  /* --------------------------------------------------------------- cofre */
  _setupChest(model) {
    const { knight, mats } = model.userData;
    this.restYaw = -0.32;          // de tres cuartos: se lee como objeto
    this.autoRotate = false;        // quieto hasta que se abra
    this.chestOpen = false;
    // El Funko aparece cuando la tapa ya se levantó (cerrada, lo atravesaría).
    mats.forEach((m) => { m.transparent = true; m.opacity = 0; });
    knight.visible = false;
    // Brillo cálido que sale de adentro al abrir.
    const glow = new THREE.PointLight('#ffb98a', 0, 3.4, 1.6);
    glow.position.set(0, 2.3, 0.6);
    this.scene.add(glow);
    this.glow = glow;
    this.floor.geometry.dispose();
    this.floor.geometry = new THREE.CircleGeometry(2.8, 48);
    this.halo.position.set(0, 2.25, -2.4);
    this.halo.scale.setScalar(1.5);

    // Humo al abrir y bolas de Navidad en el piso.
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    this.chestBox = box;
    this.smoke = new Smoke(this.scene, { reduced: this.reduced });
    this.smoke.source = () => this.pivot.localToWorld(new THREE.Vector3(
      (Math.random() - 0.5) * (box.max.x - box.min.x) * 0.7,
      box.max.y - 0.25,
      (box.min.z + box.max.z) / 2 + (Math.random() - 0.5) * (box.max.z - box.min.z) * 0.5,
    ));
    this.ornaments = new Ornaments(this.pivot, {
      box, camera: this.camera, canvas: this.renderer.domElement, reduced: this.reduced,
      onBump: (k, kind) => this.opts.onBump?.(k, kind),
    });
    this._ornReady = this.ornaments.build().catch((e) => { console.warn('[imperium] bolas de Navidad', e); this.ornaments = null; });
    // Los focos apuntan al cofre.
    this.lights.forEach(({ light }) => { if (light.target) light.target.position.set(0, 0.9, 0); });
  }

  /** Pequeño temblor del cofre, como si algo adentro llamara. */
  async knock() {
    if (this.mode !== 'chest' || this.chestOpen) return;
    const hinge = this.model.userData.hinge;
    await this.tween(520, (k) => {
      hinge.rotation.x = LID_CLOSED - Math.sin(k * Math.PI * 3) * (1 - k) * 0.05;
    }, (k) => k);
    hinge.rotation.x = LID_CLOSED;
  }

  /** El Funko quiere salir: la tapa salta, el cofre se sacude, se escapa luz y un poco de humo.
      onJolt(k) se llama en cada golpe (para el sonido). */
  async struggle(onJolt) {
    if (this.mode !== 'chest' || this.chestOpen || this._struggling) return;
    this._struggling = true;
    const { hinge } = this.model.userData;
    const m = this.model;
    const p0 = m.position.clone(), r0 = m.rotation.clone();
    // tres empujones desde adentro: el segundo, el más fuerte
    const hits = this.reduced ? [[0, 0.5]] : [[0, 0.55], [0.32, 1], [0.66, 0.7]];
    const fired = new Set();
    const ms = this.reduced ? 500 : 1300;
    await this.tween(ms, (k) => {
      let lift = 0;
      hits.forEach(([t, a], i) => {
        const u = (k - t) / 0.26;
        if (u >= 0 && u <= 1) lift = Math.max(lift, a * Math.sin(Math.PI * u) * (1 - u * 0.35));
        if (k >= t && !fired.has(i)) {
          fired.add(i);
          onJolt?.(a);
          if (!this.reduced) {
            this.ornaments?.shake(0.25 * a);
            for (let n = 0; n < Math.round(3 * a); n++) this.smoke?._spawn(true);
          }
        }
      });
      if (this.chestOpen) return;
      hinge.rotation.x = LID_CLOSED - lift * 0.28;
      this.glow.intensity = lift * 1.3;
      // el cofre entero salta y se ladea un poco
      m.position.y = p0.y + lift * 0.05;
      m.rotation.z = r0.z + Math.sin(k * Math.PI * 9) * lift * 0.025;
      m.rotation.x = r0.x + Math.sin(k * Math.PI * 7 + 1) * lift * 0.012;
    }, (k) => k);
    if (!this.chestOpen) {
      hinge.rotation.x = LID_CLOSED;
      this.glow.intensity = 0;
    }
    m.position.copy(p0);
    m.rotation.copy(r0);
    this._struggling = false;
  }

  /** La tapa se abre y el Funko aparece acostado sobre el terciopelo. */
  async openChest() {
    if (this.mode !== 'chest' || this.chestOpen) return;
    this.chestOpen = true;
    const { hinge, knight, mats } = this.model.userData;
    let shown = false;
    setTimeout(() => this.smoke?.burst(), this.reduced ? 0 : 520);
    const g0 = this.halo.material.uniforms.uBoost;
    await this.tween(2700, (k) => {
      g0.value = Math.sin(Math.PI * Math.min(1, k * 1.3)) * 0.9;
      // Arranque lento (la tapa pesa) y apertura que se asienta.
      const e = k < 0.15 ? (k / 0.15) ** 2 * 0.05 : 0.05 + 0.95 * (1 - Math.pow(1 - (k - 0.15) / 0.85, 3));
      hinge.rotation.x = LID_CLOSED + (LID_OPEN - LID_CLOSED) * e;
      if (!shown && e > 0.3) { shown = true; knight.visible = true; }
      const f = clamp((e - 0.3) / 0.35, 0, 1);
      mats.forEach((m) => { m.opacity = f; });
      this.glow.intensity = 1.4 * clamp(e * 1.4, 0, 1);
      this.frameT = k * k * (3 - 2 * k);
      this._frameCamera();
    }, (k) => k);
    mats.forEach((m) => { m.transparent = false; m.opacity = 1; m.needsUpdate = true; });
    this.autoRotate = true;
    this.state.lastInput = performance.now();
  }

  /** ¿El toque cayó sobre el Funko? (rayo contra la malla, con un margen generoso para el dedo) */
  /** El teléfono se sacudió: sólo las bolas de Navidad saltan (el cofre queda quieto). */
  shakeBalls(power = 1) {
    this.ornaments?.shake(power);
  }

  hitKnight(e) {
    if (this.mode !== 'chest' || !this.chestOpen || !this.model) return false;
    const knight = this.model.userData.knight;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    if (ray.intersectObject(knight, true).length) return true;
    const box = new THREE.Box3().setFromObject(knight).expandByScalar(0.14);
    return ray.ray.intersectsBox(box);
  }

  /** El Funko sale de la caja: se eleva acostado, se endereza y queda flotando de frente. */
  async liftKnight() {
    if (this.mode !== 'chest' || !this.chestOpen || this.lifted) return;
    this.lifted = 'lifting';
    const { knight } = this.model.userData;
    const tilt = knight.children[0];
    const funko = tilt.children[0];
    this.scene.updateMatrixWorld(true);

    const rimY = this.chestBox ? this.chestBox.max.y : 2;
    const HF = 1.85; // alto del Funko de pie (mundo)
    this.holdY = rimY + 0.12 + HF / 2;
    const hold = new THREE.Group();
    const spin = new THREE.Group();
    hold.position.set(0, this.holdY, 0);
    hold.add(spin);
    this.pivot.add(hold);
    this.hold = hold;
    this.spin = spin;
    this.spinSpeed = 0;
    hold.updateMatrixWorld(true);
    spin.attach(knight);

    // Pose final: el STL queda con Y arriba y el frente hacia la cámara (+Z).
    const X = new THREE.Vector3(1, 0, 0);
    const qT = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2)
      .multiply(funko.quaternion.clone().invert())
      .multiply(tilt.quaternion.clone().invert());
    const p0 = knight.position.clone();
    const q0 = knight.quaternion.clone();
    const s0 = knight.scale.x;
    // ensayo en seco para medir la figura de pie
    knight.position.set(0, 0, 0);
    knight.quaternion.copy(qT);
    spin.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(spin.matrixWorld).invert();
    const bb = new THREE.Box3().setFromObject(knight).applyMatrix4(inv);
    const f = HF / ((bb.max.y - bb.min.y) || 1);
    const c = bb.getCenter(new THREE.Vector3()).multiplyScalar(f);
    const pT = c.negate();
    const sT = s0 * f;
    knight.position.copy(p0);
    knight.quaternion.copy(q0);

    // bocanada de humo y resplandor
    for (let i = 0; i < (this.reduced ? 4 : 14); i++) setTimeout(() => this.smoke?._spawn(true), Math.random() * 600);
    const boost = this.halo.material.uniforms.uBoost;
    this.autoRotate = false;
    const yaw0 = this.state.yaw;
    const easeOut = (k) => 1 - Math.pow(1 - k, 3);
    await this.tween(2400, (k) => {
      const e = easeInOut(k);
      const r = easeInOut(clamp((k - 0.18) / 0.72, 0, 1));
      knight.position.set(
        p0.x + (pT.x - p0.x) * e,
        p0.y + (pT.y - p0.y) * easeOut(k) + Math.sin(Math.PI * k) * 0.25,
        p0.z + (pT.z - p0.z) * e,
      );
      knight.quaternion.copy(q0).slerp(qT, r);
      knight.scale.setScalar(s0 + (sT - s0) * e);
      boost.value = Math.sin(Math.PI * k) * 0.8;
      this.glow.intensity = 1.4 + Math.sin(Math.PI * k) * 1.6;
      // el cofre vuelve a quedar casi de frente
      if (!this.state.dragging) this.state.yaw = yaw0 + (Math.round(yaw0 / (Math.PI * 2)) * Math.PI * 2 - 0.18 - yaw0) * e;
      this.liftT = e;
      this._frameCamera();
    }, (k) => k);
    this.lifted = 'done';
    this.state.lastInput = performance.now();
  }

  /** Pinta la figura con un balde: la pintura nueva sube desde los pies con un borde húmedo que brilla. */
  async paint({ color, metal = 0, rough = 0.45 }) {
    if (this.mode !== 'chest' || !this.model) return;
    const mat = this.model.userData.mats[0];
    if (!mat) return;
    if (!this.P) {
      const P = this.P = {
        uEdge: { value: 99 },
        uOld: { value: mat.color.clone() },
        uOldMR: { value: new THREE.Vector2(mat.metalness, mat.roughness) },
        uWet: { value: new THREE.Color() },
      };
      mat.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, P);
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWkWorld;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvWkWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWkWorld;\nuniform float uEdge;\nuniform vec3 uOld;\nuniform vec2 uOldMR;\nuniform vec3 uWet;\nfloat wkOld = 0.0;\nfloat wkBand = 0.0;')
          .replace('#include <color_fragment>', `#include <color_fragment>
            float wkE = uEdge + sin(vWkWorld.x * 11.0 + vWkWorld.z * 9.0) * 0.03 + sin(vWkWorld.x * 31.0) * 0.008;
            wkOld = smoothstep(wkE - 0.012, wkE + 0.012, vWkWorld.y);
            wkBand = (1.0 - smoothstep(0.0, 0.07, abs(vWkWorld.y - wkE))) * step(uEdge, 50.0);
            diffuseColor.rgb = mix(diffuseColor.rgb, uOld, wkOld);`)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, uOldMR.y, wkOld);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, uOldMR.x, wkOld);')
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += uWet * wkBand;');
      };
      mat.customProgramCacheKey = () => 'wk-paint';
      mat.needsUpdate = true;
    }
    const P = this.P;
    P.uOld.value.copy(mat.color);
    P.uOldMR.value.set(mat.metalness, mat.roughness);
    mat.color.set(color);
    mat.metalness = metal;
    mat.roughness = rough;
    mat.envMapIntensity = metal > 0.5 ? 1.8 : 0.7;
    P.uWet.value.set(color).lerp(new THREE.Color('#ffd9a0'), 0.45).multiplyScalar(0.9);
    const id = (this._paintId = (this._paintId || 0) + 1);
    const box = new THREE.Box3().setFromObject(this.model.userData.knight);
    const y0 = box.min.y - 0.08;
    const y1 = box.max.y + 0.08;
    await this.tween(1500, (k) => {
      if (id === this._paintId) P.uEdge.value = y0 + (y1 - y0) * k;
    }, (k) => 1 - Math.pow(1 - k, 2));
    if (id === this._paintId) P.uEdge.value = 99;
  }

  releaseIntroYaw() { this.state.introYaw = false; this.state.lastInput = performance.now(); }

  dispose() {
    cancelAnimationFrame(this._raf);
    this._raf = null;
    this.smoke?.dispose();
    this._ro?.disconnect();
    this._unbind?.();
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
    this.renderer.domElement.remove();
  }
}
