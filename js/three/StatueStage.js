/* StatueStage — escena 01: el panteón de los tres guardianes.
   Tres bustos de Imperium sobre sus pedestales. Los de los costados están
   enteros (bronce y acero); el del centro, de mármol, está roto y sus
   fragmentos quedaron en el piso. Juan los arrastra a su lugar.

   El GLB (assets/models/statue.glb) trae la estatua ya partida en nodos:
   base · maskL · maskR · crownL · crownR. Ensamblados forman el busto entero. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { STATUE_MODEL_URL, STATUE_FAR_URL } from '../config.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PLINTH_H = 0.34;
const PIECES = ['maskL', 'maskR', 'crownL', 'crownR'];

/* Dónde quedó cada fragmento (marco del busto central: y = 0 es la tapa del pedestal). */
const SCATTER = {
  // en el piso, a los costados del pedestal (nunca delante de la piedra)
  maskL: { pos: [-0.64, -PLINTH_H, 0.5], rot: [-1.35, 0.5, 0.25] },
  maskR: { pos: [0.66, -PLINTH_H, 0.56], rot: [-1.45, -0.7, -0.2] },
  crownL: { pos: [-0.6, -PLINTH_H, 0.96], rot: [0.25, 0.9, 1.25] },
  crownR: { pos: [0.62, -PLINTH_H, 0.98], rot: [-0.3, -1.8, -1.2] },
};

/* Pedazos trampa: parecen del guardián (mismo mármol, otra escala y otro ángulo) pero no encajan en
   ningún hueco. Si se los lleva al busto, vuelven al piso. Sólo están para que cueste un poco más. */
const DECOYS = [
  { name: 'fakeA', from: 'maskR', scale: 1.0, part: [0.0, 0.18, 0.25], keep: 0.36, seed: 3, pos: [-0.36, -PLINTH_H, 1.16], rot: [-1.2, -0.5, 0.7], twist: [0.6, 1.4, 0.3] },
  { name: 'fakeB', from: 'maskL', scale: 1.0, part: [0.1, -0.25, 0.2], keep: 0.34, seed: 7, pos: [0.4, -PLINTH_H, 1.2], rot: [0.5, 1.2, -1.0], twist: [-0.9, 0.4, 1.1] },
  { name: 'fakeC', from: 'maskL', scale: 1.0, part: [-0.1, 0.2, 0.25], keep: 0.3, seed: 11, pos: [-0.02, -PLINTH_H, 1.42], rot: [-1.5, 1.1, 0.4], twist: [1.2, -0.7, 0.5] },
];

/** Un pedazo trampa: un trozo suelto de la cara (alrededor de un ojo o de la mejilla), recortado de una de
    las mitades de la máscara. Mismo mármol; los bordes del recorte quedan irregulares, como una fractura. */
function shard(geo, { part, keep, seed }) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  const src = g.getAttribute('position');
  g.computeBoundingBox();
  const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
  const ctr = c.clone().add(new THREE.Vector3(part[0] * size.x, part[1] * size.y, part[2] * size.z));
  const R = keep * size.length();
  const hash = (x, y, z) => { const h = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 4.1) * 43758.5453; return h - Math.floor(h); };
  const q = 9 / size.length();
  const out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), m = new THREE.Vector3();
  for (let t = 0; t < src.count; t += 3) {
    a.fromBufferAttribute(src, t); b.fromBufferAttribute(src, t + 1); d.fromBufferAttribute(src, t + 2);
    m.copy(a).add(b).add(d).divideScalar(3);
    // borde irregular: el radio varía por celdas
    const rr = R * (0.8 + 0.4 * hash(Math.round(m.x * q), Math.round(m.y * q), Math.round(m.z * q)));
    if (m.distanceTo(ctr) < rr) out.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
  }
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  // (las coordenadas de textura y normales se recalculan: el mármol es procedural en el material)
  const uvSrc = g.getAttribute('uv');
  if (uvSrc) {
    const uv = [];
    for (let t = 0; t < src.count; t += 3) {
      a.fromBufferAttribute(src, t); b.fromBufferAttribute(src, t + 1); d.fromBufferAttribute(src, t + 2);
      m.copy(a).add(b).add(d).divideScalar(3);
      const rr = R * (0.8 + 0.4 * hash(Math.round(m.x * q), Math.round(m.y * q), Math.round(m.z * q)));
      if (m.distanceTo(ctr) < rr) for (let k = 0; k < 3; k++) uv.push(uvSrc.getX(t + k), uvSrc.getY(t + k));
    }
    ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  }
  ng.computeVertexNormals();
  ng.computeBoundingBox(); ng.computeBoundingSphere();
  return ng;
}

/* Los otros dos guardianes (el color sale de la paleta). */
const FLANKS = [
  { x: -0.9, z: -0.78, yaw: 0.38 },
  { x: 0.9, z: -0.78, yaw: -0.38 },
];

/* Acabados: color, metal, rugosidad, reflejo. */
const F = {
  bronce:   { tint: '#b58d5e', metal: 0.9, rough: 0.5, env: 1.3 },
  acero:    { tint: '#4a5058', metal: 0.75, rough: 0.42, env: 1.2 },
  oro:      { tint: '#c9a25a', metal: 0.95, rough: 0.3, env: 1.4 },
  plata:    { tint: '#b9bec6', metal: 0.95, rough: 0.28, env: 1.3 },
  obsidiana:{ tint: '#151417', metal: 0.35, rough: 0.16, env: 1.6, rim: 0.9 },
  jade:     { tint: '#2f7a5d', metal: 0.15, rough: 0.22, env: 1.5 },
  lapis:    { tint: '#2a4596', metal: 0.15, rough: 0.24, env: 1.5 },
  amatista: { tint: '#62408f', metal: 0.15, rough: 0.22, env: 1.5 },
  rubi:     { tint: '#8e1027', metal: 0.2, rough: 0.2, env: 1.5 },
  patina:   { tint: '#5a9a88', metal: 0.55, rough: 0.62, env: 1.1 },
  cobre:    { tint: '#a0603c', metal: 0.88, rough: 0.48, env: 1.3 },
  hueso:    { tint: '#ddd2bd', metal: 0, rough: 0.52, env: 1 },
  carmesi:  { tint: '#a10a22', metal: 0.3, rough: 0.22, env: 1.4, rim: 0.6 },
  granate:  { tint: '#5c0714', metal: 0.55, rough: 0.3, env: 1.4, rim: 1.0 },
  sangre:   { tint: '#c4122e', metal: 0.85, rough: 0.34, env: 1.3 },
  cobrizo:  { tint: '#b4553a', metal: 0.9, rough: 0.4, env: 1.3 },
  // tonos de la marca Imperium (imperium-web · /estilos)
  negro:    { tint: '#0A0A0A', metal: 0.45, rough: 0.2, env: 1.5, rim: 0.8 },             // Negro + brillo carmesí
  elevado:  { tint: '#121212', metal: 0.9, rough: 0.32, env: 1.4 },                        // Negro elevado
  hueso2:   { tint: '#F4F1EC', metal: 0, rough: 0.5, env: 1 },                             // Hueso
  gris:     { tint: '#8D8A86', metal: 0.85, rough: 0.4, env: 1.3 },                        // Gris
  rojo:     { tint: '#FF133A', metal: 0.3, rough: 0.26, env: 1.4 },                        // Carmesí
  profundo: { tint: '#1C0408', metal: 0.5, rough: 0.28, env: 1.4, rim: 0.75 },              // Carmesí profundo + brillo
  unico:    { tint: '#e0a84a', metal: 0.95, rough: 0.3, env: 1.4, rim: 0.55, rimColor: [0.9, 0.57, 0.18] }, // la pieza única: brillo dorado
  cromo:    { tint: '#1c1c20', metal: 1, rough: 0.16, env: 1.6, rim: 0.9 },
};

/* Paletas del panteón: los dos guardianes de adelante, las filas que se pierden atrás
   (se repiten en ese orden), el filete de los pedestales y las luces de color del pasillo. */
export const PALETTES = {
  imperio:   { front: ['bronce', 'acero'], rows: ['negro', 'jade', 'hueso2', 'acero', 'profundo', 'bronce', 'gris', 'rojo', 'jade', 'negro', 'unico', 'elevado', 'bronce', 'profundo'], trim: '#a8835a', lights: ['#FF133A', '#f3c776'], fog: '#0A0A0A' },
  joyas:     { front: ['jade', 'lapis'], rows: ['amatista', 'jade', 'rubi', 'lapis', 'oro'], trim: '#d4ad62', lights: ['#7a5cff', '#2ad6a0'], fog: '#07080c' },
  reliquias: { front: ['patina', 'cobre'], rows: ['plata', 'patina', 'obsidiana', 'cobre', 'hueso'], trim: '#7f9a8f', lights: ['#46c9a8', '#ff9a52'], fog: '#070a09' },
  carmesi:   { front: ['carmesi', 'cromo'], rows: ['hueso', 'carmesi', 'oro', 'cromo', 'carmesi'], trim: '#c9a25a', lights: ['#ff133a', '#ff5a3c'], fog: '#0d0606' },
};
const ROWS = 8;
const ROW_DIM = 0.5; // las filas, más apagadas que los guardianes principales

/** Borde rojo encendido (como la luz carmesí de Imperium): brilla donde la superficie se da vuelta. */
function redRim(mat, k = 1, color = [1, 0.012, 0.045]) { // #FF133A en lineal
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rimK = { value: k };
    sh.uniforms.rimC = { value: new THREE.Vector3(...color) };
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform float rimK;\nuniform vec3 rimC;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimF = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
      totalEmissiveRadiance += rimC * rimF * rimK * 1.25;`);
  };
  mat.customProgramCacheKey = () => 'rim';
} // guardianes por fila (el resto lo hace la niebla)
const paletteName = () => {
  const q = new URLSearchParams(location.search).get('paleta');
  return q && PALETTES[q] ? q : 'imperio';
};

const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function radial(stops, size = 256) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) {
    return false;
  }
}

let _gltf;
async function loadStatue() {
  if (_gltf) return _gltf;
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/addons/loaders/GLTFLoader.js'),
    import('three/addons/libs/meshopt_decoder.module.js'),
  ]);
  _gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(STATUE_MODEL_URL);
  return _gltf;
}

export class StatueStage {
  /**
   * @param {HTMLElement} host
   * @param {{reduced?: boolean, label?: string, onGrab?: Function, onDrop?: Function,
   *          onNear?: Function, onPlace?: Function}} opts
   */
  constructor(host, opts = {}) {
    this.host = host;
    this.opts = opts;
    this.reduced = !!opts.reduced;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setClearColor(0x000000, 0);
    this.renderer = renderer;

    const canvas = renderer.domElement;
    canvas.className = 'statues__canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', opts.label || 'Tres estatuas de Imperium; la del centro está rota.');
    host.append(canvas);
    this.canvas = canvas;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    const pmrem = new THREE.PMREMGenerator(renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    pmrem.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.45;

    this.palette = PALETTES[opts.palette] || PALETTES[paletteName()];
    this._buildLights();
    this._buildSet();

    this.pieces = [];
    this.raycaster = new THREE.Raycaster();
    this.drag = null;
    this.tweens = new Set();
    this.glow = 0;
    this.zoom = 1;      // < 1 acerca la cámara (al final, cuando el guardián está entero)
    this.lookUp = 0;    // sube la mirada hacia la cara del busto
    this.kick = 0;      // sacudón breve al encajar un pedazo
    this.orbit = 0;     // giro de la cámara alrededor del guardián (radianes; 360° = 2π)
    this.orbitV = 0;    // inercia del giro al soltar
    this.spin = null;   // arrastre sobre el vacío: gira la vista
    this.t0 = performance.now();
    this._buildSparks();

    this._bindInput(canvas);
    this._ro = new ResizeObserver(() => this.resize());
    this._ro.observe(host);
  }

  /* ---------------------------------------------------------------- set */
  _buildLights() {
    const s = this.scene;
    const key = new THREE.SpotLight('#ffe1b5', 26, 12, 0.46, 0.7, 1.3);
    key.position.set(-1.3, 3.4, 2.8);
    key.target.position.set(0, 0.95, 0.1);
    s.add(key, key.target);

    const fill = new THREE.DirectionalLight('#c9d2e0', 0.35);
    fill.position.set(2.4, 1.6, 3);
    s.add(fill);

    // contraluz carmesí, la marca de la casa
    this.red = new THREE.SpotLight('#FF133A', 16, 10, 0.55, 0.85, 1.2);
    this.red.position.set(0, 2.2, -2.8);
    this.red.target.position.set(0, 1.25, 0);
    s.add(this.red, this.red.target);

    s.add(new THREE.HemisphereLight('#3b3228', '#050505', 0.5));

    // Luz que se enciende cuando el guardián queda entero.
    this.restoreLight = new THREE.PointLight('#ffd9a0', 0, 3, 1.6);
    this.restoreLight.position.set(0, PLINTH_H + 0.7, 0.7);
    s.add(this.restoreLight);
  }

  _buildSet() {
    const s = this.scene;
    // Piso de piedra que se pierde en la oscuridad.
    // alphaMap lee el canal verde: el degradé va de blanco a negro, opaco.
    const floorTex = radial([[0, '#ffffff'], [0.4, '#b0b0b0'], [0.75, '#303030'], [1, '#000000']]);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 6),
      new THREE.MeshStandardMaterial({ color: '#0d0c0b', roughness: 0.95, metalness: 0, alphaMap: floorTex, transparent: true, depthWrite: false }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0.2);
    floor.renderOrder = -2;
    s.add(floor);

    this.blobTex = radial([[0, 'rgba(0,0,0,0.85)'], [0.55, 'rgba(0,0,0,0.35)'], [1, 'rgba(0,0,0,0)']], 128);
    this.blobMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, depthWrite: false, toneMapped: false });

    const stone = new THREE.MeshStandardMaterial({ color: '#100f0e', roughness: 0.9, metalness: 0.05 });
    const trim = new THREE.MeshStandardMaterial({ color: this.palette.trim, roughness: 0.38, metalness: 0.9 });
    this.plinthMats = [stone, trim];
    this.flankFade = FLANKS.map(() => ({ mats: [], k: 0 }));
    const plinth = (x, z, yaw, sc, fi) => {
      // los pedestales de los costados llevan materiales propios: se desvanecen si tapan al caído
      const [stone, trim] = fi === undefined ? this.plinthMats : this.plinthMats.map((m) => m.clone());
      if (fi !== undefined) this.flankFade[fi].mats.push(stone, trim);
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.74, PLINTH_H - 0.04, 0.62), stone);
      body.position.y = (PLINTH_H - 0.04) / 2;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.05, 0.72), stone);
      foot.position.y = 0.025;
      // filete de bronce bajo una tapa de piedra
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.03, 0.66), trim);
      band.position.y = PLINTH_H - 0.035;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.02, 0.64), stone);
      cap.position.y = PLINTH_H - 0.01;
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), this.blobMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.002;
      g.add(shadow, body, foot, band, cap);
      g.position.set(x, 0, z);
      g.rotation.y = yaw;
      g.scale.setScalar(sc);
      s.add(g);
      return g;
    };
    plinth(0, 0, 0, 1);
    FLANKS.forEach((f, i) => plinth(f.x, f.z, f.yaw, 0.96, i));
  }

  /* ---------------------------------------------------------------- modelo */
  async load() {
    const gltf = await loadStatue();
    const src = gltf.scene;
    // Mármol: las caras interiores de los cortes también se ven.
    src.traverse((o) => { if (o.isMesh) o.material.side = THREE.DoubleSide; });
    const marble = (() => { let m; src.traverse((o) => { if (o.isMesh && !m) m = o.material; }); return m; })();
    this.marble = marble;
    marble.emissive = new THREE.Color('#c99a4e');
    marble.emissiveIntensity = 0;

    // Los dos guardianes enteros, cada uno de su metal.
    this.flankMats = [];
    FLANKS.forEach((fl, i) => {
      const f = { ...fl, ...F[this.palette.front[i]] };
      const mat = marble.clone();
      mat.color.set(f.tint);
      mat.metalness = f.metal;
      mat.metalnessMap = null; // el mapa del mármol trae metal = 0
      mat.roughness = f.rough;
      mat.envMapIntensity = f.env;
      mat.emissive = new THREE.Color('#000000');
      this.flankMats.push(mat);
      this.flankFade[this.flankMats.length - 1].mats.push(mat);
      const g = src.clone(true);
      g.traverse((o) => { if (o.isMesh) o.material = mat; });
      g.position.set(f.x, PLINTH_H * 0.96, f.z);
      g.rotation.y = f.yaw;
      g.scale.setScalar(0.96);
      this.scene.add(g);
    });

    // Detrás, dos filas de guardianes que se pierden en la niebla (no frena la carga).
    this._rowsReady = this._buildRows().catch((e) => console.warn('[imperium] filas de guardianes', e));

    // El guardián caído.
    const bust = new THREE.Group();
    bust.position.set(0, PLINTH_H, 0);
    this.scene.add(bust);
    this.bust = bust;
    const center = src.clone(true);
    bust.add(center);
    bust.updateMatrixWorld(true);

    this.ghostMat = new THREE.MeshBasicMaterial({
      color: '#FF133A', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    });

    for (const name of PIECES) {
      const node = center.getObjectByName(name);
      if (!node) throw new Error(`La estatua no trae el fragmento "${name}".`);
      const mesh = node.isMesh ? node : node.getObjectByProperty('isMesh', true);
      // material propio: el pedazo puede brillar solo cuando se lo toma o encaja
      mesh.material = marble.clone();
      // Pivote en el centro del fragmento (el nodo viene cuantizado: su origen no sirve).
      const box = new THREE.Box3().setFromObject(node);
      const c = box.getCenter(new THREE.Vector3());
      bust.worldToLocal(c);
      const pivot = new THREE.Group();
      pivot.name = `piece-${name}`;
      pivot.position.copy(c);
      bust.add(pivot);
      bust.updateMatrixWorld(true);
      pivot.attach(node);

      // Fantasma: el hueco que deja el fragmento, en carmesí, mientras se lo arrastra.
      const ghost = new THREE.Mesh(mesh.geometry, this.ghostMat.clone());
      ghost.matrixAutoUpdate = false;
      bust.updateMatrixWorld(true);
      ghost.matrix.copy(bust.matrixWorld).invert().multiply(mesh.matrixWorld);
      ghost.renderOrder = 5;
      bust.add(ghost);

      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), this.blobMat.clone());
      shadow.rotation.x = -Math.PI / 2;
      this.scene.add(shadow);

      const piece = {
        name, pivot, ghost, shadow, mesh, mat: mesh.material,
        baseQ: new THREE.Quaternion(), vel: new THREE.Vector3(), glowK: 0, flash: 0,
        target: c.clone(),
        targetQ: new THREE.Quaternion(),
        size: box.getSize(new THREE.Vector3()),
        placed: false, vy: 0, state: 'rest',
      };
      const sc = SCATTER[name];
      pivot.quaternion.setFromEuler(new THREE.Euler(...sc.rot));
      pivot.position.set(sc.pos[0], 0, sc.pos[2]);
      pivot.position.y = sc.pos[1] + this._restLift(piece);
      piece.home = pivot.position.clone();
      piece.homeQ = pivot.quaternion.clone();
      this.pieces.push(piece);
    }
    // Los pedazos trampa: copias del mármol con otra escala, que no encajan en ningún lado.
    for (const d of DECOYS) {
      const srcP = this.pieces.find((q) => q.name === d.from);
      const pivot = new THREE.Group();
      pivot.name = `piece-${d.name}`;
      const node = srcP.pivot.children[0].clone(true);
      node.position.multiplyScalar(d.scale);
      node.scale.multiplyScalar(d.scale);
      pivot.add(node);
      bust.add(pivot);
      const mesh = node.isMesh ? node : node.getObjectByProperty('isMesh', true);
      mesh.geometry = shard(mesh.geometry, d);
      mesh.material = marble.clone();
      mesh.material.side = THREE.DoubleSide;   // (el trozo recortado se ve también por dentro)
      const ghost = new THREE.Mesh(srcP.mesh.geometry, this.ghostMat.clone());   // (nunca se muestra)
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), this.blobMat.clone());
      shadow.rotation.x = -Math.PI / 2;
      this.scene.add(shadow);
      const piece = {
        name: d.name, decoy: true, pivot, ghost, shadow, mesh, mat: mesh.material,
        baseQ: new THREE.Quaternion(), vel: new THREE.Vector3(), glowK: 0, flash: 0,
        target: srcP.target.clone(),
        // al levantarlo gira hacia un ángulo que nunca es el bueno
        targetQ: srcP.targetQ.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...d.twist))),
        size: srcP.size.clone().multiplyScalar(d.scale),
        placed: false, vy: 0, state: 'rest',
      };
      pivot.quaternion.setFromEuler(new THREE.Euler(...d.rot));
      pivot.position.set(d.pos[0], 0, d.pos[2]);
      pivot.position.y = d.pos[1] + this._restLift(piece);
      piece.home = pivot.position.clone();
      piece.homeQ = pivot.quaternion.clone();
      this.pieces.push(piece);
    }
    this.real = this.pieces.filter((p) => !p.decoy);
    // La base rota del centro (lo que quedó en pie).
    this.resize();
    try { await this.renderer.compileAsync(this.scene, this.camera); } catch (e) { /* opcional */ }
    return this;
  }

  /** Cuánto hay que subir el pivote para que el fragmento apoye en el piso con su orientación actual. */
  _restLift(p) {
    const keep = p.pivot.position.clone();
    p.pivot.position.set(0, 0, 0);
    p.pivot.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(p.mesh);
    p.pivot.position.copy(keep);
    p.pivot.updateMatrixWorld(true);
    return -(b.min.y - this.bust.position.y);
  }

  /* ---------------------------------------------------------------- encuadre */
  resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this._frame();
    this.render();
  }

  _frame() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const cam = this.camera;
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
    // Lo que tiene que entrar: el busto con su corona, los fragmentos del piso y algo de los costados.
    const portrait = w / h < 0.9;
    const pts = [];
    const xs = portrait ? [-0.7, 0.7] : [-1.2, 1.2];
    for (const x of xs) for (const y of [0.04, PLINTH_H + 1.0]) for (const z of [-0.2, 1.0]) pts.push(new THREE.Vector3(x, y, z));
    const look = new THREE.Vector3(0, PLINTH_H + 0.36, 0.3);
    const dir = new THREE.Vector3(0, 0.36, 1).normalize();
    this.base = { look, dir };
    let lo = 1, hi = 30;
    const v = new THREE.Vector3();
    for (let i = 0; i < 24; i++) {
      const d = (lo + hi) / 2;
      cam.position.copy(look).addScaledVector(dir, d);
      cam.lookAt(look);
      cam.updateMatrixWorld(true);
      const fits = pts.every((p) => { v.copy(p).project(cam); return Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.94; });
      if (fits) hi = d; else lo = d;
    }
    this.dist = hi;
    this._fogFrame();
    this._placeCamera(0);
    // Si sobra alto (pantalla angosta), centrar lo encuadrado en vertical.
    let y0 = 1, y1 = -1;
    pts.forEach((p) => { v.copy(p).project(cam); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); });
    this.viewOff = -((y0 + y1) / 2) * h / 2;
    cam.setViewOffset(w, h, 0, this.viewOff, w, h);
    cam.updateProjectionMatrix();
  }

  /* ---------------------------------------------------------------- recorrido por los otros guardianes */
  /** Encuadre que muestra entero a uno de los bustos de los costados. */
  _flankView(f) {
    const cam = this.camera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const half = Math.max(0.62, 0.5 / cam.aspect);
    return { look: new THREE.Vector3(f.x, PLINTH_H * 0.96 + 0.5, f.z), dist: half / tan, yaw: f.yaw * 0.7, off: 0 };
  }

  _defaultView() {
    const look = this.base.look.clone();
    look.y += this.lookUp * 0.3;
    return { look, dist: this.dist * this.zoom, yaw: 0, off: this.viewOff || 0 };
  }

  /** Mueve la cámara hacia una vista (null = el encuadre de siempre). */
  _flyTo(view, ms, arcK = 1.1) {
    const from = this.view ? { ...this.view, look: this.view.look.clone() } : this._defaultView();
    return new Promise((resolve) => {
      // de un costado al otro, la cámara se aleja en el medio (no pasa pegada al busto central)
      const arc = view && this.view ? view.dist * arcK : 0;
      this.fly = { from, to: view, t0: performance.now(), ms, resolve, arc };
    });
  }

  /** Zoom rápido por el pasillo central hasta el fondo de las filas… y de vuelta (no se corta con un toque). */
  async dive() {
    if (this.reduced || !this.base) return;
    await this._rowsReady;
    if (!this.rows || this.diving) return;
    this.diving = true;
    this.opts.onDive?.(true);
    const zEnd = -0.78 - ROWS * 1.22;
    // por encima del guardián del centro, mirando hacia abajo al final del pasillo
    // con gran angular, para que las dos filas pasen por los costados aunque la pantalla sea angosta
    const fov = this.camera.aspect < 0.9 ? 78 : 58;
    await this._flyTo({ look: new THREE.Vector3(0, PLINTH_H + 0.55, zEnd + 2.6), dist: 3.3, yaw: 0, off: 0, fov }, 1300, 0);
    await new Promise((r) => setTimeout(r, 320));
    await this._flyTo(null, 1200, 0);
    this.diving = false;
    this.opts.onDive?.(false);
  }

  /** Al llegar: el zoom al fondo, después la cámara presenta al guardián de bronce y al de acero, y vuelve al caído. */
  async tour() {
    if (this.reduced || !this.base) return;
    this.touring = true;
    this.opts.onTour?.(true);
    await this.dive();
    if (!this.touring) return;
    await new Promise((r) => setTimeout(r, 300));
    for (const f of FLANKS) {
      await this._flyTo(this._flankView(f), this.view ? 2000 : 1500);
      if (!this.touring) return;
      await new Promise((r) => setTimeout(r, 900));
      if (!this.touring) return;
    }
    await this._flyTo(null, 1500);
    this.touring = false;
    this.opts.onTour?.(false);
  }

  /** Se corta el recorrido (Juan ya quiere jugar): vuelve rápido al encuadre. */
  endTour() {
    if (!this.touring) return;
    this.touring = false;
    if (this.diving) { this.opts.onTour?.(false); return; } // el zoom termina solo y vuelve
    this._flyTo(null, 380).then(() => this.opts.onTour?.(false));
  }

  _placeCamera(sway) {
    const { look, dir } = this.base;
    const cam = this.camera;
    if (this.fly) {
      const f = this.fly;
      const t = clamp((performance.now() - f.t0) / f.ms, 0, 1);
      const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const to = f.to || this._defaultView();
      this.view = {
        look: f.from.look.clone().lerp(to.look, k),
        dist: f.from.dist + (to.dist - f.from.dist) * k + Math.sin(Math.PI * k) * f.arc,
        yaw: f.from.yaw + (to.yaw - f.from.yaw) * k,
        off: f.from.off + (to.off - f.from.off) * k,
        fov: (f.from.fov || 30) + ((to.fov || 30) - (f.from.fov || 30)) * k,
      };
      cam.fov = this.view.fov;
      if (t >= 1) {
        this.fly = null;
        if (!f.to) { this.view = null; cam.fov = 30; }
        f.resolve();
      }
      cam.setViewOffset(cam.view?.fullWidth || 1, cam.view?.fullHeight || 1, 0, this.view ? this.view.off : (this.viewOff || 0), cam.view?.fullWidth || 1, cam.view?.fullHeight || 1);
      cam.updateProjectionMatrix();
    }
    const orbit = this.orbit;
    if (this.view) {
      const v = this.view;
      const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw + sway + orbit);
      cam.position.copy(v.look).addScaledVector(d, v.dist);
      cam.lookAt(v.look);
      cam.updateMatrixWorld(true);
      return;
    }
    const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), sway + orbit);
    const at = look.clone();
    at.y += this.lookUp * 0.3;
    // de frente se mira un poco por delante (los pedazos del piso); al girar, el eje pasa por el busto
    at.z *= (1 + Math.cos(orbit)) / 2;
    cam.position.copy(at).addScaledVector(d, this.dist * this.zoom);
    if (this.kick > 0.001) {
      const k = this.kick * 0.012;
      cam.position.x += (Math.random() - 0.5) * k;
      cam.position.y += (Math.random() - 0.5) * k;
    }
    cam.lookAt(at);
    cam.updateMatrixWorld(true);
  }

  /* ---------------------------------------------------------------- arrastre */
  _bindInput(canvas) {
    canvas.style.touchAction = 'none';
    this._down = (e) => this._pointerDown(e);
    this._move = (e) => this._pointerMove(e);
    this._up = (e) => this._pointerUp(e);
    canvas.addEventListener('pointerdown', this._down);
    canvas.addEventListener('pointermove', this._move);
    canvas.addEventListener('pointerup', this._up);
    canvas.addEventListener('pointercancel', this._up);
    canvas.addEventListener('lostpointercapture', this._up);
    // con teclado: las flechas giran la vista
    canvas.tabIndex = 0;
    this._key = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      this.showcase = false;
      this.orbitV = (e.key === 'ArrowLeft' ? 1 : -1) * 2.6;
    };
    canvas.addEventListener('keydown', this._key);
  }

  _ndc(e) {
    const r = this.canvas.getBoundingClientRect();
    return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }

  _screen(vLocal) {
    const r = this.canvas.getBoundingClientRect();
    const v = this.bust.localToWorld(vLocal.clone()).project(this.camera);
    return { x: (v.x + 1) / 2 * r.width, y: (1 - v.y) / 2 * r.height };
  }

  /** El fragmento bajo el dedo (con tolerancia: los dedos son gordos). */
  _pick(e) {
    const loose = this.pieces.filter((p) => !p.placed && p.state !== 'snap');
    if (!loose.length) return null;
    this.raycaster.setFromCamera(this._ndc(e), this.camera);
    const hit = this.raycaster.intersectObjects(loose.map((p) => p.pivot), true)[0];
    if (hit) return loose.find((p) => hit.object.parent === p.pivot || p.pivot.getObjectById(hit.object.id));
    const r = this.canvas.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    let best = null, bd = Math.max(38, r.width * 0.1);
    for (const p of loose) {
      const s = this._screen(p.pivot.position);
      const d = Math.hypot(s.x - px, s.y - py);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  _pointerDown(e) {
    // durante el recorrido, el primer toque sólo trae la cámara de vuelta
    if (this.diving) return;
    if (this.touring || this.fly) { this.endTour(); return; }
    if (this.drag || this.spin) return;
    const p = this.locked ? null : this._pick(e);
    if (!p) {
      // sobre el vacío: girar al guardián (360°)
      e.preventDefault();
      this.canvas.setPointerCapture?.(e.pointerId);
      this.showcase = false;
      this.spin = { id: e.pointerId, x: e.clientX, t: performance.now(), o0: this.orbit, moved: 0 };
      this.orbitV = 0;
      this.canvas.classList.add('is-grabbing');
      return;
    }
    e.preventDefault();
    this.canvas.setPointerCapture?.(e.pointerId);
    // El fragmento se arrastra en un plano frente a la cámara a la profundidad de su lugar:
    // así, al llevarlo hacia el busto, termina exactamente donde va.
    const n = new THREE.Vector3();
    this.camera.getWorldDirection(n);
    const tw = this.bust.localToWorld(p.target.clone());
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, tw);
    this.raycaster.setFromCamera(this._ndc(e), this.camera);
    const at = new THREE.Vector3();
    const pw = this.bust.localToWorld(p.pivot.position.clone());
    // desfasaje entre el dedo y el centro del fragmento, en pantalla
    const sp = pw.clone().project(this.camera);
    const nd = this._ndc(e);
    this.drag = { p, id: e.pointerId, plane, at, off: new THREE.Vector2(sp.x - nd.x, sp.y - nd.y), want: p.pivot.position.clone(), near: false };
    p.state = 'drag';
    p.baseQ.copy(p.pivot.quaternion);
    p.vel.set(0, 0, 0);
    p.flash = 0.5; // destello al levantarlo
    this.canvas.classList.add('is-grabbing');
    this._aim(e);
    p.ghost.material.opacity = 0.1;
    this.opts.onGrab?.(p.name);
  }

  _aim(e) {
    const d = this.drag;
    const nd = this._ndc(e).add(d.off.clone().multiplyScalar(0.6));
    this.raycaster.setFromCamera(nd, this.camera);
    const hit = this.raycaster.ray.intersectPlane(d.plane, d.at);
    if (!hit) return;
    const local = this.bust.worldToLocal(hit.clone());
    // Si baja por debajo de la tapa del pedestal, que pase por delante (no dentro de la piedra).
    if (local.y < 0.02 + d.p.size.y * 0.3) {
      // plano vertical a 0,45 del eje del busto, del lado de la cámara (el busto sólo está desplazado, no rotado)
      const rayL = this.raycaster.ray.clone();
      rayL.origin.copy(this.bust.worldToLocal(rayL.origin.clone()));
      const toCam = new THREE.Vector3(Math.sin(this.orbit), 0, Math.cos(this.orbit));
      const h2 = rayL.intersectPlane(new THREE.Plane(toCam, -0.45), new THREE.Vector3());
      if (h2) local.copy(h2);
    }
    local.y = Math.max(local.y, -PLINTH_H + d.p.size.y * 0.32);
    d.want.copy(local);
  }

  _pointerMove(e) {
    const sp = this.spin;
    if (sp && e.pointerId === sp.id) {
      const w = this.canvas.getBoundingClientRect().width || 1;
      const now = performance.now();
      const dx = e.clientX - sp.x;
      // arrastrar el ancho de la pantalla = una vuelta entera
      const da = -(dx / w) * Math.PI * 2;
      this.orbit += da;
      const dt = Math.max(1, now - sp.t) / 1000;
      this.orbitV = this.orbitV * 0.4 + (da / dt) * 0.6;
      sp.x = e.clientX; sp.t = now; sp.moved += Math.abs(dx);
      this.opts.onSpin?.(this.orbit);
      return;
    }
    if (!this.drag) {
      if (e.pointerType === 'mouse' && !this.locked) {
        const now = performance.now();
        if (now - (this._hoverT || 0) > 60) {
          this._hoverT = now;
          this.canvas.classList.toggle('is-grab', !!this._pick(e));
        }
      }
      return;
    }
    if (e.pointerId !== this.drag.id) return;
    this._aim(e);
  }

  _pointerUp(e) {
    const sp = this.spin;
    if (sp && (e.pointerId === undefined || e.pointerId === sp.id)) {
      this.spin = null;
      this.canvas.classList.remove('is-grabbing');
      // soltado quieto: sin inercia
      if (performance.now() - sp.t > 90) this.orbitV = 0;
      this.orbitV = clamp(this.orbitV, -9, 9);
      return;
    }
    const d = this.drag;
    if (!d || (e.pointerId !== undefined && e.pointerId !== d.id)) return;
    this.drag = null;
    this.canvas.classList.remove('is-grabbing');
    const p = d.p;
    // un pedazo trampa llevado hasta el busto: no encaja
    if (p.decoy && this._nearBust(p)) this.opts.onReject?.(p.name);
    if (this._isNear(p)) {
      this.place(p.name);
    } else {
      // lejos de su lugar: vuelve en un arco a donde estaba, al costado del pedestal
      p.state = 'home';
      p.ret = { t: 0, from: p.pivot.position.clone(), fromQ: p.pivot.quaternion.clone() };
      p.ghost.material.opacity = 0;
      this.opts.onDrop?.(p.name);
    }
  }

  _nearBust(p) {
    const a = this._screen(p.pivot.position);
    const b = this._screen(p.target);
    const r = this.canvas.getBoundingClientRect();
    return Math.hypot(a.x - b.x, a.y - b.y) < Math.max(70, Math.min(r.width, r.height) * 0.2);
  }

  _isNear(p) {
    if (p.decoy) return false;   // los pedazos trampa nunca encajan
    const a = this._screen(p.pivot.position);
    const b = this._screen(p.target);
    const r = this.canvas.getBoundingClientRect();
    return Math.hypot(a.x - b.x, a.y - b.y) < Math.max(34, Math.min(r.width, r.height) * 0.085);
  }

  /** Llevar un fragmento a su lugar (también desde el teclado). */
  place(name) {
    const p = this.pieces.find((q) => q.name === name);
    if (!p || p.placed || p.state === 'snap') return false;
    if (this.touring) this.endTour();
    if (p.decoy) {
      // (desde el teclado) sube hasta el busto, no encaja y vuelve al piso
      if (p.state === 'drag' || p.state === 'home') return false;
      p.state = 'snap';
      const fromP = p.pivot.position.clone();
      const mid = fromP.clone().lerp(p.target, 0.82);
      this.tween(this.reduced ? 120 : 520, (k) => {
        p.pivot.position.lerpVectors(fromP, mid, easeOut(k));
        p.pivot.position.y += Math.sin(Math.PI * k) * 0.12;
      }).then(() => {
        this.opts.onReject?.(p.name);
        p.state = 'home';
        p.ret = { t: 0, from: p.pivot.position.clone(), fromQ: p.pivot.quaternion.clone() };
      });
      return true;
    }
    if (this.drag?.p === p) { this.drag = null; this.canvas.classList.remove('is-grabbing'); }
    p.state = 'snap';
    const fromP = p.pivot.position.clone();
    const fromQ = p.pivot.quaternion.clone();
    const dur = this.reduced ? 120 : fromP.distanceTo(p.target) > 0.3 ? 620 : 260;
    const lift = fromP.distanceTo(p.target) > 0.3 ? 0.18 : 0;
    this.tween(dur, (k) => {
      const e = easeOut(k);
      p.pivot.position.lerpVectors(fromP, p.target, e);
      p.pivot.position.y += Math.sin(Math.PI * k) * lift;
      p.pivot.quaternion.slerpQuaternions(fromQ, p.targetQ, e);
    }).then(() => {
      p.pivot.position.copy(p.target);
      p.pivot.quaternion.copy(p.targetQ);
      p.placed = true;
      p.state = 'placed';
      p.shadow.visible = false;
      p.ghost.material.opacity = 1;
      p.flash = 1.4;
      this.kick = 1;
      this._burst(this.bust.localToWorld(p.target.clone()), this.reduced ? 8 : 34);
      if (this.placeLight) {
        this.placeLight.position.copy(this.bust.localToWorld(p.target.clone())).add(new THREE.Vector3(0, 0.05, 0.35));
        this.placeLight.intensity = 3.2;
      }
      this.opts.onPlace?.(p.name, this.real.filter((q) => q.placed).length, this.real.length);
    });
    return true;
  }

  /* ---------------------------------------------------------------- chispas */
  _buildSparks() {
    const N = 160;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const tex = radial([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,226,180,0.85)'], [0.6, 'rgba(255,170,90,0.25)'], [1, 'rgba(255,150,80,0)']], 64);
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({
      size: 0.05, map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffd7a0', toneMapped: false,
    }));
    this.sparks.frustumCulled = false;
    this.sparkData = Array.from({ length: N }, () => ({ life: 0, v: new THREE.Vector3() }));
    this.sparkNext = 0;
    this.scene.add(this.sparks);
    this.placeLight = new THREE.PointLight('#ffd9a0', 0, 1.6, 1.8);
    this.scene.add(this.placeLight);
  }

  _burst(at, n = 30, power = 1) {
    const pos = this.sparks.geometry.attributes.position;
    for (let i = 0; i < n; i++) {
      const k = this.sparkNext++ % this.sparkData.length;
      const sp = this.sparkData[k];
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      const speed = (0.35 + Math.random() * 0.9) * power;
      sp.v.set(Math.cos(a) * r * speed, Math.abs(u) * speed * 0.9 + 0.25, Math.sin(a) * r * speed * 0.6 + 0.2);
      sp.life = 0.5 + Math.random() * 0.7;
      sp.max = sp.life;
      pos.setXYZ(k, at.x + (Math.random() - 0.5) * 0.08, at.y + (Math.random() - 0.5) * 0.08, at.z + (Math.random() - 0.5) * 0.08);
    }
    pos.needsUpdate = true;
  }

  _stepSparks(dt) {
    const pos = this.sparks.geometry.attributes.position;
    let alive = 0;
    this.sparkData.forEach((sp, i) => {
      if (sp.life <= 0) { pos.setXYZ(i, 0, -50, 0); return; }
      alive++;
      sp.life -= dt;
      sp.v.y -= 1.6 * dt;
      sp.v.multiplyScalar(Math.exp(-dt * 1.8));
      pos.setXYZ(i, pos.getX(i) + sp.v.x * dt, pos.getY(i) + sp.v.y * dt, pos.getZ(i) + sp.v.z * dt);
    });
    pos.needsUpdate = true;
    this.sparks.material.opacity = alive ? 1 : 0;
  }

  get done() { return !!this.real?.length && this.real.every((p) => p.placed); }

  /** El guardián vuelve a estar entero: un resplandor de bronce y la luz carmesí que crece. */
  async restore() {
    this.locked = true;
    this.canvas.classList.remove('is-grab');
    const red0 = this.red.intensity;
    await this.tween(this.reduced ? 300 : 2200, (k) => {
      const up = Math.sin(Math.PI * Math.min(1, k * 1.15));
      this.marble.emissiveIntensity = up * 0.42;
      this.pieces.forEach((p) => { p.mat.emissiveIntensity = Math.max(p.mat.emissiveIntensity, up * 0.42); });
      this.restoreLight.intensity = up * 2.6;
      this.red.intensity = red0 * (1 + k * 1.4);
      // la cámara se acerca apenas al guardián
      const z = this.reduced ? 0 : 1 - Math.pow(1 - k, 3);
      this.zoom = 1 - 0.2 * z;
      this.lookUp = z;
    });
    if (!this.reduced) this._burst(this.bust.localToWorld(new THREE.Vector3(0, 0.55, 0.1)), 50, 1.6);
  }

  /** Las filas infinitas: cada guardián es una instancia (una llamada de dibujo por acabado). */
  async _buildRows() {
    const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/libs/meshopt_decoder.module.js'),
    ]);
    const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(STATUE_FAR_URL);
    if (!this.renderer) return;
    // un solo cuerpo: los cinco pedazos unidos, en coordenadas de la estatua
    gltf.scene.updateMatrixWorld(true);
    const parts = [];
    // los atributos vienen cuantizados: se pasan a float (y las UV con su transformación ya aplicada)
    const toFloat = (a, n) => {
      const out = new Float32Array(a.count * n);
      for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = a.getComponent(i, c);
      return new THREE.BufferAttribute(out, n);
    };
    const v2 = new THREE.Vector2();
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.geometry;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', toFloat(src.attributes.position, 3));
      g.setAttribute('normal', toFloat(src.attributes.normal, 3));
      const uv = toFloat(src.attributes.uv, 2);
      const map = o.material.map;
      if (map) {
        map.updateMatrix();
        for (let i = 0; i < uv.count; i++) { v2.set(uv.getX(i), uv.getY(i)).applyMatrix3(map.matrix); uv.setXY(i, v2.x, v2.y); }
      }
      g.setAttribute('uv', uv);
      if (src.index) g.setIndex(Array.from(src.index.array));
      g.applyMatrix4(o.matrixWorld);
      parts.push(g);
    });
    const geo = mergeGeometries(parts, false);
    parts.forEach((g) => g.dispose());
    const pal = this.palette;
    // dónde va cada uno: dos filas rectas y paralelas, apenas giradas hacia el pasillo
    const spots = [];
    for (const side of [-1, 1]) {
      for (let k = 1; k <= ROWS; k++) {
        spots.push({ x: side * 1.3, z: -0.78 - k * 1.22, yaw: -side * 0.2, fin: pal.rows[(k - 1 + (side > 0 ? 1 : 0)) % pal.rows.length] });
      }
    }
    // pedestales (cuerpo y filete) instanciados
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(0.96, 0.96, 0.96), up = new THREE.Vector3(0, 1, 0);
    const plinthBody = new THREE.InstancedMesh(new THREE.BoxGeometry(0.74, PLINTH_H, 0.62).translate(0, PLINTH_H / 2, 0), this.plinthMats[0], spots.length);
    const plinthBand = new THREE.InstancedMesh(new THREE.BoxGeometry(0.78, 0.03, 0.66).translate(0, PLINTH_H - 0.055, 0), this.plinthMats[1], spots.length);
    spots.forEach((p, i) => {
      m4.compose(new THREE.Vector3(p.x, 0, p.z), q.setFromAxisAngle(up, p.yaw), sc);
      plinthBody.setMatrixAt(i, m4);
      plinthBand.setMatrixAt(i, m4);
    });
    this.rows = new THREE.Group();
    this.rows.add(plinthBody, plinthBand);
    // los bustos, agrupados por acabado
    const byFin = {};
    spots.forEach((p) => (byFin[p.fin] ||= []).push(p));
    for (const [fin, list] of Object.entries(byFin)) {
      const f = F[fin];
      // más oscuros que los de adelante: acompañan sin robar el foco
      // el mismo material que los guardianes de adelante (texturas y relieve del original), más apagado
      const mat = this.marble.clone();
      mat.color.set(f.tint).multiplyScalar(ROW_DIM);
      mat.metalness = f.metal;
      mat.metalnessMap = null;
      mat.roughness = Math.min(1, f.rough + 0.08);
      mat.envMapIntensity = f.env * 0.7;
      mat.emissive = new THREE.Color('#000000');
      mat.emissiveIntensity = 0;
      if (f.rim) redRim(mat, f.rim, f.rimColor);
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((p, i) => {
        m4.compose(new THREE.Vector3(p.x, PLINTH_H * 0.96, p.z), q.setFromAxisAngle(up, p.yaw), sc);
        im.setMatrixAt(i, m4);
      });
      this.rows.add(im);
    }
    // luces de color a lo largo del pasillo
    pal.lights.forEach((c, i) => {
      const l = new THREE.PointLight(c, 3.2, 5.5, 1.6);
      l.position.set(i ? 0.6 : -0.6, 1.6, -3.2 - i * 3.4);
      this.rows.add(l);
    });
    this.scene.add(this.rows);
    // la niebla hace la fila infinita
    this.scene.fog = new THREE.Fog(pal.fog, 4, 12);
    this._fogFrame();
  }

  /** La niebla empieza detrás de los guardianes de adelante, según dónde esté la cámara. */
  _fogFrame() {
    if (!this.scene.fog || !this.dist) return;
    const d = this.dist * (this.zoom || 1);
    this.scene.fog.near = d + 0.7;
    this.scene.fog.far = d + 8.5;
  }

  /** Primer plano del guardián entero: la cámara se acerca hasta que el busto llena la pantalla. */
  closeUp(ms = 2600) {
    if (!this.bust) return Promise.resolve();
    this.bust.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(this.bust);
    const size = box.getSize(new THREE.Vector3());
    const look = box.getCenter(new THREE.Vector3());
    look.y += size.y * 0.04; // un poco hacia la cara
    const cam = this.camera;
    const tan = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const half = Math.max((size.y * 0.5) / 0.86, (size.x * 0.5) / 0.97 / cam.aspect);
    const view = { look, dist: half / tan + size.z * 0.5, yaw: 0, off: 0 };
    if (this.reduced) { this.view = view; return Promise.resolve(); }
    return this._flyTo(view, ms);
  }

  /** Una vuelta entera alrededor del guardián ya entero (termina de frente). */
  async showcaseTurn(ms = 4200) {
    if (this.reduced) return;
    const TAU = Math.PI * 2;
    const o0 = this.orbit;
    // sigue para el lado que venía girando; termina de frente después de al menos una vuelta
    const dirn = this.orbitV < -0.2 ? -1 : 1;
    const o1 = dirn > 0 ? Math.ceil(o0 / TAU + 1 - 1e-3) * TAU : Math.floor(o0 / TAU - 1 + 1e-3) * TAU;
    this.orbitV = 0;
    this.showcase = true;
    await this.tween(ms, (k) => {
      if (!this.showcase) return;
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      this.orbit = o0 + (o1 - o0) * e;
    });
    this.showcase = false;
  }

  tween(ms, fn) {
    return new Promise((resolve) => {
      const t = { start: performance.now(), ms: Math.max(1, ms), fn, resolve };
      this.tweens.add(t);
    });
  }

  /* ---------------------------------------------------------------- ciclo */
  start() {
    if (this._raf) return;
    let last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this._step(dt, now);
      this.render();
    };
    this._raf = requestAnimationFrame(loop);
  }

  _step(dt, now) {
    for (const t of [...this.tweens]) {
      const k = clamp((now - t.start) / t.ms, 0, 1);
      t.fn(k);
      if (k >= 1) { this.tweens.delete(t); t.resolve(); }
    }
    const time = (now - this.t0) / 1000;
    this.kick = Math.max(0, this.kick - dt * 3.2);
    if (this.placeLight) this.placeLight.intensity = Math.max(0, this.placeLight.intensity - dt * 4.5);
    this._stepSparks(dt);
    if (!this.spin && Math.abs(this.orbitV) > 1e-3) {
      this.orbit += this.orbitV * dt;
      this.orbitV *= Math.exp(-dt * (this.reduced ? 9 : 2.6));
    }
    this._placeCamera(this.reduced ? 0 : Math.sin(time * 0.35) * 0.05);
    this._fadeFlanks(dt);

    for (const p of this.pieces) {
      const pos = p.pivot.position;
      if (p.state === 'drag') {
        const near = this._isNear(p);
        // imán: cerca de su lugar, el pedazo se deja llevar hacia el hueco
        const want = near ? this.drag.want.clone().lerp(p.target, 0.55) : this.drag.want;
        const prev = pos.clone();
        pos.lerp(want, 1 - Math.exp(-dt * (near ? 12 : 18)));
        p.vel.lerp(pos.clone().sub(prev).divideScalar(Math.max(dt, 1e-3)), 1 - Math.exp(-dt * 10));
        p.baseQ.slerp(p.targetQ, 1 - Math.exp(-dt * (near ? 12 : 7)));
        // se inclina según hacia dónde se lo lleva, como algo que pesa
        const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(
          clamp(p.vel.y * 0.18 - p.vel.z * 0.1, -0.35, 0.35), 0, clamp(-p.vel.x * 0.28, -0.4, 0.4)));
        p.pivot.quaternion.copy(p.baseQ).premultiply(tilt);
        if (near !== this.drag.near) { this.drag.near = near; this.opts.onNear?.(p.name, near); }
        this.opts.onMove?.(p.name, p.vel.length());
        const goal = near ? 0.55 + Math.sin(time * 11) * 0.18 : 0.12;
        p.ghost.material.opacity += (goal - p.ghost.material.opacity) * Math.min(1, dt * 12);
        p.glowK += ((near ? 0.32 + Math.sin(time * 11) * 0.1 : 0.08) - p.glowK) * Math.min(1, dt * 10);
        p.pivot.scale.setScalar(1 + (near ? 0.04 : 0.02));
      } else if (p.state === 'home') {
        const r = p.ret;
        r.t = Math.min(1, r.t + dt / (this.reduced ? 0.2 : 0.62));
        const k = 1 - Math.pow(1 - r.t, 3);
        pos.lerpVectors(r.from, p.home, k);
        pos.y += Math.sin(Math.PI * r.t) * Math.min(0.32, 0.12 + r.from.distanceTo(p.home) * 0.25);
        p.pivot.quaternion.slerpQuaternions(r.fromQ, p.homeQ, k);
        if (r.t >= 1) {
          pos.copy(p.home);
          p.state = 'rest';
          this.opts.onLand?.(p.name, 1.2);
        }
      } else if (p.state === 'fall') {
        const floor = -PLINTH_H + this._restLift(p);
        p.vy -= 7.5 * dt;
        pos.y += p.vy * dt;
        if (pos.y <= floor) {
          pos.y = floor;
          const impact = -p.vy;
          p.vy = impact > 0.6 ? impact * 0.22 : 0;
          if (impact > 0.35) this.opts.onLand?.(p.name, impact);
          if (!p.vy) p.state = 'rest';
        }
      } else if (p.placed && p.ghost.material.opacity > 0) {
        p.ghost.material.opacity = Math.max(0, p.ghost.material.opacity - dt * 1.1);
      }
      if (p.state !== 'drag') {
        p.glowK += (0 - p.glowK) * Math.min(1, dt * 6);
        p.pivot.scale.setScalar(1);
      }
      p.flash = Math.max(0, p.flash - dt * 1.6);
      if (!this.locked) p.mat.emissiveIntensity = p.glowK + p.flash * 0.6;
      // sombra de contacto en el piso
      if (!p.placed) {
        const w = this.bust.localToWorld(pos.clone());
        const hgt = Math.max(0, w.y - p.size.y * 0.4);
        p.shadow.position.set(w.x, 0.003, w.z);
        p.shadow.scale.setScalar(0.7 + hgt * 0.9);
        p.shadow.material.opacity = clamp(0.95 - hgt * 1.3, 0.1, 0.95);
      }
    }
  }

  /** Al girar, el guardián de un costado que queda entre la cámara y el caído se vuelve casi transparente. */
  _fadeFlanks(dt) {
    const cx = Math.sin(this.orbit), cz = Math.cos(this.orbit);
    FLANKS.forEach((f, i) => {
      const fd = this.flankFade[i];
      const n = Math.hypot(f.x, f.z);
      const dot = (f.x / n) * cx + (f.z / n) * cz;
      const goal = clamp((dot - 0.2) / 0.4, 0, 1);
      fd.k += (goal - fd.k) * Math.min(1, dt * 8);
      const op = 1 - 0.92 * fd.k;
      for (const m of fd.mats) {
        const t = op < 0.995;
        if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
        m.opacity = op;
        m.depthWrite = !t;
      }
    });
  }

  render() {
    if (this.renderer && this.base) this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
    const c = this.canvas;
    c.removeEventListener('pointerdown', this._down);
    c.removeEventListener('pointermove', this._move);
    c.removeEventListener('pointerup', this._up);
    c.removeEventListener('pointercancel', this._up);
    c.removeEventListener('lostpointercapture', this._up);
    c.removeEventListener('keydown', this._key);
    this.scene.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); });
      }
    });
    this.envRT?.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    c.remove();
    this.renderer = null;
    _gltf = null; // las geometrías se liberaron: una nueva visita vuelve a cargar
  }
}
