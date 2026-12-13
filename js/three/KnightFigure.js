/* KnightFigure — figura procedural TEMPORAL del Caballero Blanco.
   Proporciones de Funko Pop (cabeza grande, cuerpo chico), vinilo pintado,
   detalles Imperium (isotipo en el pecho y el escudo, penacho rojo, oro antiguo).
   Se reemplaza por el modelo real configurando KNIGHT_MODEL_URL en js/config.js:
   el resto de la escena (luces, revelado, rotación) funciona igual con el GLB. */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { ISO_PATH } from '../core/icons.js';

const C = {
  vinyl: '#ece5d6',     // blanco hueso del caballero
  vinylShade: '#d9d0bd',
  gold: '#A88A50',
  charcoal: '#1b1a19',
  black: '#060606',
  red: '#FF133A',
  redPaint: '#c80a26', // el rojo Imperium, compensado para la luz del foco
  wine: '#3d0811',
  steel: '#c9c6bf',
};

function materials() {
  const vinyl = (color, extra = {}) => new THREE.MeshPhysicalMaterial({
    color, roughness: 0.42, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.2, sheenRoughness: 0.6, ...extra,
  });
  return {
    armor: vinyl(C.vinyl),
    armorShade: vinyl(C.vinylShade),
    gold: vinyl(C.gold, { metalness: 0.65, roughness: 0.34, clearcoat: 0.4 }),
    charcoal: vinyl(C.charcoal, { roughness: 0.55, clearcoat: 0.25 }),
    black: new THREE.MeshStandardMaterial({ color: C.black, roughness: 0.85 }),
    red: vinyl(C.redPaint, { roughness: 0.4, clearcoat: 0.5, sheen: 0 }),
    wine: vinyl(C.wine, { roughness: 0.6, side: THREE.BackSide }),
    capeOut: vinyl(C.charcoal, { roughness: 0.62, side: THREE.FrontSide, clearcoat: 0.15 }),
    steel: vinyl(C.steel, { metalness: 0.55, roughness: 0.28 }),
  };
}

/** Geometría del isotipo Imperium extruido, centrado, con alto `h`. */
function isoGeometry(h, depth = 0.04) {
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${ISO_PATH}"/></svg>`);
  const shapes = data.paths.flatMap((p) => p.toShapes(true));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: true, bevelThickness: 0.25, bevelSize: 0.12, bevelSegments: 2, curveSegments: 10 });
  g.computeBoundingBox();
  const b = g.boundingBox;
  const s = h / (b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, 0);
  g.scale(s, -s, depth / 1.5); // SVG tiene Y hacia abajo
  flipWinding(g); // el espejo en Y invierte las caras: se reordenan
  g.computeVertexNormals();
  return g;
}

/** Invierte el orden de los triángulos de una geometría no indexada. */
function flipWinding(g) {
  for (const name of ['position', 'uv']) {
    const a = g.attributes[name];
    if (!a) continue;
    const n = a.itemSize;
    const arr = a.array;
    for (let t = 0; t < a.count; t += 3) {
      for (let k = 0; k < n; k++) {
        const i1 = (t + 1) * n + k;
        const i2 = (t + 2) * n + k;
        const tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp;
      }
    }
    a.needsUpdate = true;
  }
}

/** Texto circular grabado en la base. */
function baseLabelTexture() {
  const size = 1024;
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d');
  ctx.fillStyle = '#141313';
  ctx.fillRect(0, 0, size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, '#1d1c1b');
  g.addColorStop(1, '#0e0d0d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#A88A50';
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.47, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, size * 0.385, 0, Math.PI * 2); ctx.stroke();
  const text = 'IMPERIUM · EL CABALLERO BLANCO · Nº 13 · DOS CABALLEROS · UN IMPERIO · ';
  ctx.font = `500 ${size * 0.034}px "DM Mono", monospace`;
  ctx.fillStyle = '#A88A50';
  ctx.globalAlpha = 0.9;
  const r = size * 0.425;
  const step = (Math.PI * 2) / text.length;
  [...text].forEach((ch, i) => {
    ctx.save();
    ctx.rotate(i * step - Math.PI / 2 + Math.PI); // arranca al frente
    ctx.translate(0, -r);
    ctx.fillText(ch, -ctx.measureText(ch).width / 2, 0);
    ctx.restore();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function buildKnight() {
  const M = materials();
  const root = new THREE.Group();
  root.name = 'WhiteKnight';

  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], parent = root) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.scale.set(...scale);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  /* ---------------- base */
  const baseTop = new THREE.MeshPhysicalMaterial({ map: baseLabelTexture(), roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  add(new THREE.CylinderGeometry(0.95, 0.98, 0.14, 72), [M.charcoal, baseTop, M.charcoal], [0, 0.07, 0]);
  add(new THREE.TorusGeometry(0.95, 0.012, 8, 96), M.gold, [0, 0.14, 0], [Math.PI / 2, 0, 0]);

  /* ---------------- piernas y botas */
  [-1, 1].forEach((s) => {
    add(new THREE.SphereGeometry(1, 28, 18), M.armorShade, [s * 0.19, 0.21, 0.06], [0, 0, 0], [0.17, 0.1, 0.25]);
    add(new THREE.TorusGeometry(0.155, 0.018, 8, 28), M.gold, [s * 0.19, 0.27, 0.02], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(0.14, 0.16, 0.34, 28), M.armor, [s * 0.19, 0.42, 0]);
    add(new THREE.SphereGeometry(0.075, 18, 12), M.gold, [s * 0.19, 0.46, 0.13], [0, 0, 0], [1, 0.8, 0.6]);
  });

  /* ---------------- faldar */
  add(new THREE.CylinderGeometry(0.39, 0.49, 0.26, 48), M.armor, [0, 0.66, 0], [0, 0, 0], [1, 1, 0.86]);
  add(new THREE.TorusGeometry(0.49, 0.022, 8, 64), M.gold, [0, 0.535, 0], [Math.PI / 2, 0, 0], [1, 0.86, 1]);

  /* ---------------- torso (peto) */
  const torsoPts = [[0.39, 0], [0.43, 0.12], [0.46, 0.3], [0.455, 0.44], [0.4, 0.57], [0.27, 0.66], [0.16, 0.7]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  add(new THREE.LatheGeometry(torsoPts, 48), M.armor, [0, 0.76, 0], [0, 0, 0], [1, 1, 0.82]);
  // cinturón y hebilla
  add(new THREE.TorusGeometry(0.405, 0.042, 10, 64), M.charcoal, [0, 0.79, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]);
  add(new THREE.BoxGeometry(0.12, 0.09, 0.04), M.gold, [0, 0.79, 0.345]);
  // emblema Imperium en el pecho
  const chest = add(isoGeometry(0.3, 0.05), M.red, [0, 1.1, 0.372], [-0.12, 0, 0]);
  chest.castShadow = false;

  /* ---------------- gola */
  add(new THREE.CylinderGeometry(0.19, 0.25, 0.13, 36), M.armorShade, [0, 1.47, 0], [0, 0, 0], [1, 1, 0.9]);
  add(new THREE.TorusGeometry(0.245, 0.016, 8, 40), M.gold, [0, 1.41, 0], [Math.PI / 2, 0, 0], [1, 0.9, 1]);

  /* ---------------- capa */
  const capeGeo = new THREE.CylinderGeometry(0.4, 0.66, 1.2, 40, 12, true, Math.PI - 1.4, 2.8);
  const pos = capeGeo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = (0.6 - v.y) / 1.2; // 0 arriba, 1 abajo
    const th = Math.atan2(v.x, v.z);
    const wave = Math.sin(th * 6) * 0.035 * k;
    const len = Math.hypot(v.x, v.z);
    v.x *= (len + wave) / len;
    v.z *= (len + wave) / len;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  capeGeo.computeVertexNormals();
  add(capeGeo, M.capeOut, [0, 0.84, -0.03], [0, 0, 0], [1, 1, 0.9]);
  add(capeGeo, M.wine, [0, 0.84, -0.03], [0, 0, 0], [0.995, 1, 0.895]);

  /* ---------------- hombreras */
  [-1, 1].forEach((s) => {
    add(new THREE.SphereGeometry(0.25, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.58), M.armor, [s * 0.47, 1.33, 0], [0, 0, s * -0.42], [1.1, 0.9, 1]);
    add(new THREE.TorusGeometry(0.215, 0.02, 8, 40), M.gold, [s * 0.51, 1.28, 0], [Math.PI / 2, s * 0.42, 0], [1.1, 1, 1]);
    add(new THREE.SphereGeometry(0.2, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), M.armorShade, [s * 0.53, 1.2, 0], [0, 0, s * -0.55], [1.05, 0.8, 0.95]);
  });

  /* ---------------- brazos y guanteletes */
  [-1, 1].forEach((s) => {
    add(new THREE.CylinderGeometry(0.105, 0.12, 0.42, 24), M.armor, [s * 0.585, 1.04, 0.01], [0, 0, s * 0.2]);
    add(new THREE.TorusGeometry(0.115, 0.016, 8, 24), M.gold, [s * 0.62, 0.88, 0.02], [Math.PI / 2, 0, s * 0.2]);
    add(new THREE.SphereGeometry(0.13, 24, 16), M.armorShade, [s * 0.64, 0.8, 0.04], [0, 0, 0], [1, 1.05, 1.1]);
  });

  /* ---------------- espada (mano derecha, punta hacia abajo) */
  const sx = -0.64;
  add(new THREE.CylinderGeometry(0.032, 0.032, 0.26, 12), M.charcoal, [sx, 0.82, 0.05]);
  add(new THREE.SphereGeometry(0.055, 16, 12), M.red, [sx, 0.97, 0.05]);
  add(new THREE.BoxGeometry(0.36, 0.05, 0.07), M.gold, [sx, 0.67, 0.05]);
  add(new THREE.BoxGeometry(0.075, 0.4, 0.022), M.steel, [sx, 0.45, 0.05]);
  add(new THREE.ConeGeometry(0.053, 0.11, 4), M.steel, [sx, 0.2, 0.05], [Math.PI, Math.PI / 4, 0], [1, 1, 0.3]);
  add(new THREE.BoxGeometry(0.012, 0.34, 0.025), M.armorShade, [sx, 0.47, 0.05]);

  /* ---------------- escudo (brazo izquierdo) */
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.3, 0.34);
  shieldShape.lineTo(0.3, 0.34);
  shieldShape.lineTo(0.3, 0.02);
  shieldShape.quadraticCurveTo(0.28, -0.26, 0, -0.4);
  shieldShape.quadraticCurveTo(-0.28, -0.26, -0.3, 0.02);
  shieldShape.closePath();
  const shield = new THREE.Group();
  shield.position.set(0.74, 0.92, 0.16);
  shield.rotation.set(0, 0.62, 0.04);
  root.add(shield);
  add(new THREE.ExtrudeGeometry(shieldShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 3, curveSegments: 20 }), M.gold, [0, 0, -0.03], [0, 0, 0], [1, 1, 1], shield);
  add(new THREE.ExtrudeGeometry(shieldShape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 20 }), M.armor, [0, 0.005, 0.02], [0, 0, 0], [0.86, 0.86, 1], shield);
  const shieldIso = add(isoGeometry(0.3, 0.05), M.red, [0, 0.0, 0.075], [0, 0, 0], [1, 1, 1], shield);
  shieldIso.castShadow = false;

  /* ---------------- yelmo (cabeza grande) */
  const head = new THREE.Group();
  head.position.set(0, 1.5, 0);
  head.name = 'Head';
  root.add(head);
  // Perfil suave del yelmo (spline) para que no se vean facetas.
  const helmCurve = new THREE.CatmullRomCurve3(
    [[0.47, 0], [0.565, 0.06], [0.6, 0.24], [0.605, 0.5], [0.58, 0.72], [0.51, 0.87], [0.38, 0.97], [0.2, 1.025], [0.0, 1.04]]
      .map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  const helmPts = helmCurve.getPoints(48).map((p) => new THREE.Vector2(Math.max(0.0005, p.x), p.y));
  add(new THREE.LatheGeometry(helmPts, 96), M.armor, [0, 0, 0], [0, 0, 0], [1, 1, 0.94], head);
  // ranura de visión (pintada, al ras) en T, como el isotipo
  const slit = add(new THREE.CylinderGeometry(0.612, 0.612, 0.075, 40, 1, true, -0.62, 1.24), M.black, [0, 0.62, 0], [0, 0, 0], [1, 1, 0.94], head);
  slit.castShadow = false;
  const slitV = add(new THREE.CylinderGeometry(0.611, 0.608, 0.36, 6, 1, true, -0.045, 0.09), M.black, [0, 0.42, 0], [0, 0, 0], [1, 1, 0.94], head);
  slitV.castShadow = false;
  // respiraderos
  [-1, 1].forEach((s) => {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const a = s * (0.62 + j * 0.12);
        const y = 0.26 + i * 0.075;
        const r = 0.604;
        const d = add(new THREE.CircleGeometry(0.018, 10), M.black, [Math.sin(a) * r, y, Math.cos(a) * r * 0.94], [0, a, 0], [1, 1, 1], head);
        d.castShadow = false;
      }
    }
  });
  // borde inferior dorado
  add(new THREE.TorusGeometry(0.5, 0.03, 10, 72), M.gold, [0, 0.03, 0], [Math.PI / 2, 0, 0], [1, 0.94, 1], head);
  // cresta dorada de adelante hacia atrás
  add(new THREE.TorusGeometry(0.585, 0.03, 10, 64, Math.PI * 0.92), M.gold, [0, 0.55, 0], [0, Math.PI / 2, Math.PI * 0.04], [1, 1, 0.94], head);
  // penacho rojo
  const plumeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.98, 0.2), new THREE.Vector3(0, 1.12, -0.02), new THREE.Vector3(0, 1.1, -0.3),
    new THREE.Vector3(0, 0.92, -0.5), new THREE.Vector3(0, 0.66, -0.6),
  ]);
  const plumeGeo = new THREE.TubeGeometry(plumeCurve, 48, 0.115, 16, false);
  // el penacho se afina hacia la punta
  const pp = plumeGeo.attributes.position;
  const tmp = new THREE.Vector3();
  const samples = plumeCurve.getSpacedPoints(48);
  for (let i = 0; i < pp.count; i++) {
    const seg = Math.floor(i / 17);
    const c = samples[Math.min(seg, samples.length - 1)];
    tmp.fromBufferAttribute(pp, i).sub(c);
    const u = seg / 48;
    const k = Math.min(1, 0.55 + Math.sin(u * Math.PI) * 0.7) * (1 - u * 0.45);
    tmp.multiplyScalar(k).add(c);
    pp.setXYZ(i, tmp.x, tmp.y, tmp.z);
  }
  plumeGeo.computeVertexNormals();
  add(plumeGeo, M.red, [0, 0, 0], [0, 0, 0], [0.75, 1, 1], head);

  root.userData.materials = M;
  return root;
}
