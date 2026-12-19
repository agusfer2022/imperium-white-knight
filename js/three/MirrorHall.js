/* MirrorHall — escena 05: el pasillo del espejo, en 3D.
   Una nave gótica muy oscura: columnas a los dos lados, arcos que cruzan el techo,
   piso de piedra, antorchas que apenas tiemblan, bruma baja y polvo en el aire.
   Al fondo, sobre el muro, el espejo de hierro bajo un haz de luz. Entre las
   columnas, casi invisible, la sombra del Caballero Negro con dos ojos rojos que
   se apagan a medida que Juan se acerca.

   El avance (0..1) lo maneja la escena: `setProgress(p)`. Al final la cámara queda
   frente al espejo y la escena pasa al primer plano en HTML. */
import * as THREE from 'three';

const LEN = 23;          // largo de la nave
const W = 6.4;           // ancho entre columnas
const BAY = 3.4;         // distancia entre columnas
const MIRROR_Z = -LEN;
const MIRROR_Y = 2.05;
const FRAME_H = 2.2;     // alto del marco en metros

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch (e) { return false; }
}

/* Texturas hechas a mano en un canvas (no hay que bajar nada). */
function stoneTexture({ w = 512, h = 512, rows = 8, cols = 4, base = 22, jitter = 10, mortar = 8, rough = 26 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = `rgb(${mortar},${mortar},${mortar})`; g.fillRect(0, 0, w, h);
  const bh = h / rows;
  for (let r = 0; r < rows; r++) {
    const bw = w / cols, off = (r % 2) * bw / 2;
    for (let k = -1; k <= cols; k++) {
      const v = base + (Math.random() - 0.5) * jitter * 2;
      g.fillStyle = `rgb(${v},${v - 1},${v - 2})`;
      g.fillRect(k * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }
  // grano y manchas de humedad
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * rough; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * w, y = Math.random() * h, rr = 20 + Math.random() * 70;
    const s = g.createRadialGradient(x, y, 0, x, y, rr);
    s.addColorStop(0, `rgba(0,0,0,${0.15 + Math.random() * 0.25})`); s.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = s; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function softTexture(size = 128, stops = [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), s = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => s.addColorStop(o, col));
  g.fillStyle = s; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* Bruma: una mancha irregular hecha con varios círculos blandos. */
function mistTexture(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const x = size * (0.2 + Math.random() * 0.6), y = size * (0.3 + Math.random() * 0.4), r = size * (0.08 + Math.random() * 0.22);
    const s = g.createRadialGradient(x, y, 0, x, y, r);
    s.addColorStop(0, `rgba(255,255,255,${0.05 + Math.random() * 0.08})`); s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s; g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class MirrorHall {
  constructor(host, { reduced = false, frameUrl, label = '' } = {}) {
    this.host = host;
    this.reduced = reduced;
    this.p = 0;
    this.t0 = performance.now();
    const renderer = this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.domElement.className = 'mirror__gl';
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', label);
    host.append(renderer.domElement);

    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030303);
    scene.fog = new THREE.FogExp2(0x040303, 0.032);
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.05, 80);

    scene.add(new THREE.HemisphereLight(0x3a3434, 0x050404, 0.6));

    this._buildHall();
    this._buildMirror(frameUrl);
    this._buildTorches();
    this._buildShadowKnight();
    this._buildMist();

    this._resize = this._resize.bind(this);
    this._frame = this._frame.bind(this);
    this.ro = new ResizeObserver(this._resize); this.ro.observe(host);
    this._resize();
    this.raf = requestAnimationFrame(this._frame);
  }

  _buildHall() {
    const { scene } = this;
    // piso
    const floorTex = stoneTexture({ rows: 6, cols: 3, base: 26, jitter: 9, rough: 22 });
    floorTex.repeat.set(3, LEN / 2.2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, LEN + 12),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.15, color: 0x7a7470 }));
    floor.rotation.x = -Math.PI / 2; floor.position.z = -LEN / 2 + 2;
    scene.add(floor);
    // muros laterales (detrás de las columnas) y muro del fondo
    const wallTex = stoneTexture({ rows: 10, cols: 4, base: 20, jitter: 7 });
    wallTex.repeat.set(LEN / 4, 2.4);
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.95, color: 0x5e5a58 });
    for (const s of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(LEN + 12, 11), wallMat);
      wall.position.set(s * (W / 2 + 2.2), 5.5, -LEN / 2 + 2); wall.rotation.y = -s * Math.PI / 2;
      scene.add(wall);
    }
    const backTex = stoneTexture({ rows: 12, cols: 5, base: 30, jitter: 9 });
    backTex.repeat.set(2, 2);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W + 4.4, 11), new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.92, color: 0x8a8480 }));
    back.position.set(0, 5.5, MIRROR_Z - 0.02);
    scene.add(back);

    // columnas y arcos (una sola geometría por tipo, instanciada)
    const colMat = new THREE.MeshStandardMaterial({ color: 0x2c2927, roughness: 0.85, metalness: 0.05 });
    const shaft = new THREE.CylinderGeometry(0.26, 0.3, 7, 14);
    const base = new THREE.BoxGeometry(0.85, 0.42, 0.85);
    const cap = new THREE.CylinderGeometry(0.42, 0.28, 0.4, 14);
    const arch = new THREE.TorusGeometry(W / 2, 0.16, 8, 32, Math.PI);
    const rib = new THREE.TorusGeometry(BAY / 2, 0.1, 6, 20, Math.PI);
    const n = Math.floor(LEN / BAY) + 1;
    const mk = (geo, count) => { const m = new THREE.InstancedMesh(geo, colMat, count); scene.add(m); return m; };
    const shafts = mk(shaft, n * 2), bases = mk(base, n * 2), caps = mk(cap, n * 2), arches = mk(arch, n), ribs = mk(rib, n * 2);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const z = 1 - i * BAY;
      for (const s of [-1, 1]) {
        const x = s * W / 2;
        shafts.setMatrixAt(k, M.compose(P.set(x, 3.7, z), Q.identity(), S));
        bases.setMatrixAt(k, M.compose(P.set(x, 0.21, z), Q.identity(), S));
        caps.setMatrixAt(k, M.compose(P.set(x, 7.2, z), Q.identity(), S));
        // nervio que une cada columna con la siguiente (a lo largo de la nave)
        ribs.setMatrixAt(k, M.compose(P.set(x, 7.4, z - BAY / 2), Q.setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), S));
        k++;
      }
      arches.setMatrixAt(i, M.compose(P.set(0, 7.4, z), Q.identity(), S));
    }
    // bóveda: un techo negro que cierra arriba
    const vault = new THREE.Mesh(new THREE.PlaneGeometry(W + 6, LEN + 12), new THREE.MeshBasicMaterial({ color: 0x020202 }));
    vault.rotation.x = Math.PI / 2; vault.position.set(0, 10.8, -LEN / 2 + 2);
    scene.add(vault);
  }

  _buildMirror(frameUrl) {
    const { scene } = this;
    // haz de luz desde arriba sobre el espejo (el único lugar iluminado del salón)
    const spot = new THREE.SpotLight(0xffe2c0, 90, 16, 0.45, 0.6, 1.4);
    spot.position.set(0, 9.5, MIRROR_Z + 3.2);
    spot.target.position.set(0, MIRROR_Y - 0.4, MIRROR_Z);
    scene.add(spot, spot.target);
    this.spot = spot;
    // cono de luz visible (polvo en el haz)
    // la mancha de luz en el muro, detrás del espejo (se ve desde la entrada)
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 6.2), new THREE.MeshBasicMaterial({ map: softTexture(128, [[0, 'rgba(255,226,190,0.34)'], [0.5, 'rgba(255,210,170,0.10)'], [1, 'rgba(255,210,170,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    pool.position.set(0, MIRROR_Y + 0.2, MIRROR_Z + 0.03);
    scene.add(pool);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.1, 8.5, 32, 1, true),
      new THREE.MeshBasicMaterial({ map: softTexture(64, [[0, 'rgba(255,236,210,0.10)'], [1, 'rgba(255,236,210,0)']]), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, opacity: 0.55 }));
    cone.position.set(0, 5.6, MIRROR_Z + 1.4); cone.rotation.x = -0.32;
    scene.add(cone);

    const g = new THREE.Group();
    g.position.set(0, MIRROR_Y, MIRROR_Z + 0.06);
    // vidrio: negro, apenas brillante
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.5, 48),
      new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.12, metalness: 0.9 }));
    const fw = FRAME_H * 1728 / 2304;
    glass.scale.set(fw * 0.567, FRAME_H * 0.544, 1);
    glass.position.set((0.4995 - 0.5) * fw, -(0.5117 - 0.5) * FRAME_H, -0.01);
    g.add(glass);
    // marco de hierro (la misma imagen recortada del primer plano)
    const frameMat = new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.08, roughness: 0.45, metalness: 0.55, color: 0x6e6c6a });
    new THREE.TextureLoader().load(frameUrl, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; frameMat.map = t; frameMat.needsUpdate = true; });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(fw, FRAME_H), frameMat);
    g.add(frame);
    // la gema, apagada
    const gem = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(64, [[0, 'rgba(255,90,110,0.9)'], [0.3, 'rgba(184,12,42,0.5)'], [1, 'rgba(184,12,42,0)']]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    gem.scale.set(0.12, 0.12, 1); gem.position.set(0, FRAME_H * (0.5 - 0.16), 0.02);
    g.add(gem);
    this.gem = gem;
    scene.add(g);
    this.mirror = g;
    this.frameW = fw;
  }

  _buildTorches() {
    const { scene } = this;
    this.torches = [];
    const flameTex = softTexture(64, [[0, 'rgba(255,230,180,1)'], [0.25, 'rgba(255,140,60,0.8)'], [0.6, 'rgba(200,40,20,0.25)'], [1, 'rgba(120,0,0,0)']]);
    const bracketMat = new THREE.MeshStandardMaterial({ color: 0x1a1817, roughness: 0.6, metalness: 0.6 });
    // pocas antorchas y tenues: el salón tiene que seguir siendo oscuro
    const zs = [-3 * BAY + 1, -6 * BAY + 1, -8 * BAY + 1];
    zs.forEach((z, i) => {
      const s = i % 2 ? 1 : -1;
      const x = s * (W / 2 - 0.34);
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.5, 8), bracketMat);
      holder.position.set(x, 2.6, z + 0.36); holder.rotation.z = s * 0.35;
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      flame.position.set(x - s * 0.08, 2.95, z + 0.36); flame.scale.set(0.34, 0.5, 1);
      const light = new THREE.PointLight(0xff8a4a, 3.2, 7.5, 1.8);
      light.position.set(x - s * 0.3, 3.0, z + 0.5);
      scene.add(holder, flame, light);
      this.torches.push({ flame, light, seed: Math.random() * 10 });
    });
  }

  _buildShadowKnight() {
    const { scene } = this;
    // una silueta negra entre las columnas, al costado del espejo
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.92, fog: true });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.0, 6, 12), mat);
    body.position.y = 0.95; body.scale.set(1, 1, 0.6);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), mat);
    head.position.y = 1.86;
    const cape = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.7, 16, 1, true), mat);
    cape.position.y = 0.85;
    g.add(body, head, cape);
    const eyeTex = softTexture(64, [[0, 'rgba(255,150,160,1)'], [0.25, 'rgba(200,16,46,0.7)'], [1, 'rgba(200,16,46,0)']]);
    this.eyes = [-0.065, 0.065].map((x) => {
      const e = new THREE.Sprite(new THREE.SpriteMaterial({ map: eyeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0.5 }));
      e.position.set(x * 1.2, 1.88, 0.18); e.scale.set(0.16, 0.08, 1);
      g.add(e); return e;
    });
    g.position.set(-W / 2 + 0.9, 0, MIRROR_Z + 2.6);
    g.rotation.y = 0.5;
    scene.add(g);
    this.knight = g; this.knightMat = mat;
  }

  _buildMist() {
    const { scene } = this;
    const tex = mistTexture();
    this.mist = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.16, color: 0x6a6662 }));
      const sz = 3 + Math.random() * 3;
      m.scale.set(sz, sz * 0.3, 1);
      m.position.set((Math.random() - 0.5) * (W + 1), 0.15 + Math.random() * 0.35, 1 - Math.random() * (LEN - 3));
      scene.add(m);
      this.mist.push({ m, speed: (Math.random() - 0.5) * 0.12, base: m.position.x });
    }
    // polvo suspendido
    const N = 500, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * W; pos[i * 3 + 1] = Math.random() * 7; pos[i * 3 + 2] = 2 - Math.random() * (LEN + 2); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xbfb6aa, size: 0.025, transparent: true, opacity: 0.5, depthWrite: false, map: softTexture(32), blending: THREE.AdditiveBlending }));
    scene.add(this.dust);
  }

  /** Avance de 0 (entrada de la nave) a 1 (frente al espejo). */
  setProgress(p) { this.p = Math.min(1, Math.max(0, p)); }

  /** Dónde termina la cámara: a la distancia en que el marco ocupa `fill` del ancho de pantalla. */
  _endDist() {
    const cam = this.camera;
    const vfov = THREE.MathUtils.degToRad(cam.fov), hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    const fillW = Math.min(0.94, (0.6 * innerHeight / (2304 / 1728)) / innerWidth); // igual que el primer plano en HTML
    return (this.frameW / fillW) / 2 / Math.tan(hfov / 2);
  }

  _resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // en vertical se abre un poco el ángulo para ver las columnas
    this.camera.fov = this.camera.aspect < 0.8 ? 66 : 54;
    this.camera.updateProjectionMatrix();
  }

  _frame(now) {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this._frame);
    const t = (now - this.t0) / 1000;
    const e = this.p < 0.5 ? 2 * this.p * this.p : 1 - Math.pow(-2 * this.p + 2, 2) / 2;
    const zStart = 3.2, zEnd = MIRROR_Z + this._endDist();
    const z = zStart + (zEnd - zStart) * e;
    // paso: un balanceo apenas perceptible mientras se avanza
    const walking = this.walking && !this.reduced;
    this._bob = (this._bob || 0) + (walking ? 1 : 0) * 0.016;
    const bob = walking ? Math.sin(this._bob * 9) * 0.025 : 0;
    const sway = walking ? Math.sin(this._bob * 4.5) * 0.012 : 0;
    const camY = 1.7 + (MIRROR_Y - 1.7) * e + bob;
    this.camera.position.set(sway + Math.sin(t * 0.3) * 0.03 * (1 - e), camY, z);
    // al final el espejo queda un poco arriba del centro (donde está el primer plano en HTML)
    const vfov = THREE.MathUtils.degToRad(this.camera.fov);
    const shift = (z - MIRROR_Z) * Math.tan(vfov / 2) * 2 * 0.07;
    this.camera.lookAt(0, MIRROR_Y + 0.1 * (1 - e) - shift * e, MIRROR_Z);

    // antorchas: parpadeo
    for (const tc of this.torches) {
      const f = 0.82 + Math.sin(t * 13 + tc.seed) * 0.08 + Math.sin(t * 7.3 + tc.seed * 2) * 0.07 + (Math.random() - 0.5) * 0.06;
      tc.light.intensity = 3.2 * f;
      tc.flame.scale.set(0.34 * (0.9 + f * 0.1), 0.5 * f, 1);
    }
    // la sombra del Caballero: los ojos laten tenues y se apagan al acercarse
    const fade = 1 - Math.min(1, Math.max(0, (this.p - 0.04) / 0.28));
    const pulse = 0.55 + Math.sin(t * 1.8) * 0.2 - (Math.sin(t * 0.9) > 0.97 ? 0.5 : 0);
    this.eyes.forEach((ey) => { ey.material.opacity = 0.55 * pulse * fade; });
    this.knightMat.opacity = 0.92 * (0.25 + 0.75 * fade);
    this.knight.position.x = -W / 2 + 0.9 - (1 - fade) * 0.6;
    this.gem.material.opacity = 0.45 + Math.sin(t * 2) * 0.12;
    // bruma que se arrastra y polvo que flota
    for (const ms of this.mist) {
      ms.m.position.x = ms.base + Math.sin(t * 0.1 + ms.base) * 0.6 + t * ms.speed % 2;
      ms.m.quaternion.copy(this.camera.quaternion);
    }
    this.dust.rotation.y = Math.sin(t * 0.05) * 0.02;
    this.dust.position.y = Math.sin(t * 0.2) * 0.1;
    this.renderer.render(this.scene, this.camera);
  }

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.scene.traverse((o) => {
      o.geometry?.dispose?.();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      ms.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.renderer.domElement.remove();
  }
}
