// Monster bodies for the world and the arena: the cartoon 3D model when the gallery has one (toon3d.js build(id))
// and does not prefer the painting for it (prefers2d), otherwise the cut-out painting on an upright standee card that faces the camera. And the tamer, built in code.
import * as THREE from 'three';
import { build as buildToon, prefers2d } from '../gallery/toon3d.js';
import { toon, outline, part, G, eye, arc } from '../gallery/toonkit.js';
import { MON, FAM } from './data.js';

const texLoader = new THREE.TextureLoader();
const texCache = new Map();
export const IMG_V = 1;
export const monImg = (id) => `img/mon/${id}.webp?v=${IMG_V}`;
function paintingTex(id, onReady) {
  let e = texCache.get(id);
  if (!e) {
    e = { tex: null, ready: false, waiting: [] };
    texCache.set(id, e);
    e.tex = texLoader.load(monImg(id), (t) => { e.ready = true; for (const f of e.waiting) f(t); e.waiting = []; });
    e.tex.colorSpace = THREE.SRGBColorSpace; e.tex.anisotropy = 4;
  }
  if (e.ready) onReady(e.tex); else e.waiting.push(onReady);
  return e.tex;
}

// how tall a monster stands, in world units
export function heightOf(id) {
  const m = MON[id];
  if (m.myth) return 2.7;
  if (m.lord) return 2.6;
  return FAM[m.family].h * (1 + 0.09 * (m.rank || 0));
}
const toonBox = new Map();   // measured once per kind: height and centre of the built model

// returns { root, update(t, moving, cam), toon, height, radius, setFacing(dx) }
// root: place and turn it (faces +z); for standees the card turns itself to the camera
export function monsterBody(id, { scale = 1 } = {}) {
  const m = MON[id], H = heightOf(id) * scale;
  const root = new THREE.Group();
  const holder = new THREE.Group(); root.add(holder);       // hops and flashes
  let toonM = null;
  // detailed designs (the gallery's prefers2d) stand as their painting; the rest use their 3D model
  if (!prefers2d(id)) try { toonM = buildToon(id); } catch (err) { console.warn('3D model failed', id, err); toonM = null; }
  const body = { root, holder, toon: !!toonM, height: H, radius: Math.max(0.55, H * 0.42), id, faceDir: 1 };
  if (toonM) {
    let box = toonBox.get(id);
    if (!box) {
      const b = new THREE.Box3().setFromObject(toonM.root);
      box = { h: Math.max(0.3, b.max.y), w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) };
      toonBox.set(id, box);
    }
    const k = H / box.h;
    toonM.root.scale.setScalar(k);
    holder.add(toonM.root);
    body.radius = Math.max(0.5, box.w * k * 0.45);
    body.update = (t, moving) => toonM.update(t, moving);
    body.setFacing = () => {};
    return body;
  }
  // a standee: the painting on a card; pivot turns to the camera, card flips to look the way it goes
  const pivot = new THREE.Group(); holder.add(pivot);
  const mat = new THREE.MeshBasicMaterial({ transparent: false, alphaTest: 0.5, side: THREE.DoubleSide, color: 0xffffff });
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  card.visible = false;
  card.castShadow = true;
  pivot.add(card);
  const tex = paintingTex(id, (t) => {
    const w = t.image.width, h = t.image.height, k = H / h;
    card.scale.set(w * k, h * k, 1); card.position.y = h * k / 2; card.visible = true;
    body.radius = Math.max(0.55, Math.min(w * k, H) * 0.42);
  });
  mat.map = tex;
  card.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });
  const looksRight = m.face === 'r', front = m.face === 'f';
  const camRight = new THREE.Vector3(), wp = new THREE.Vector3();
  body.card = card; body.mat = mat;
  body.setFacing = (dx) => { body.faceDir = dx >= 0 ? 1 : -1; };
  body.update = (t, moving, cam) => {
    if (cam) {
      root.getWorldPosition(wp);
      pivot.rotation.y = Math.atan2(cam.position.x - wp.x, cam.position.z - wp.z) - root.rotation.y;
      if (body.lockFacing == null) {
        camRight.setFromMatrixColumn(cam.matrixWorld, 0);
        const yaw = root.rotation.y;
        body.faceDir = Math.sin(yaw) * camRight.x + Math.cos(yaw) * camRight.z >= 0 ? 1 : -1;
      } else body.faceDir = body.lockFacing;
    }
    const wantRight = body.faceDir > 0;
    const flip = front ? 1 : (wantRight !== looksRight ? -1 : 1);
    card.scale.x = Math.abs(card.scale.x) * flip;
    // the painted ones sway as they stride; the cartoon ones hop
    if (m.style === 'hero') {
      const h = moving ? Math.abs(Math.sin(t * Math.PI * 2.2)) : 0, br = moving ? 0 : Math.sin(t * 2.5) * 0.025;
      card.position.y = Math.abs(card.scale.y) / 2 + h * 0.3;
      pivot.scale.set(1 - 0.08 * h - br, 1 + 0.1 * h + br, 1);
    } else {
      card.rotation.z = moving ? Math.sin(t * Math.PI * 1.6) * 0.06 : Math.sin(t * 1.3) * 0.015;
      pivot.scale.set(1, 1 + Math.sin(t * 1.8) * 0.012, 1);
    }
  };
  return body;
}

// ---- the tamer: two looks ----
export const LOOKS = [
  { robe: '#3f6fb5', trim: '#e9dcc0', hat: '#d8b46a', skin: '#f3d2b3', hair: '#3b2a22', sash: '#d24f3c' },
  { robe: '#c8463c', trim: '#f4e3b8', hat: null, skin: '#f1cfae', hair: '#2a1f1c', sash: '#e8b93c' },
];
export function tamerBody(look = 0, colors = null) {
  const c = { ...LOOKS[look % 2], ...(colors || {}) };
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // legs
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.13, 0.42, 0); body.add(g);
    part(g, G.cap, '#3a3340', { p: [0, -0.2, 0], s: [0.17, 0.3, 0.17], ol: 0.2 });
    part(g, G.ball, '#5a3d2a', { p: [0, -0.4, 0.05], s: [0.11, 0.07, 0.15], ol: 0.3 });
    return g;
  });
  // the robe: a flared cone with a trim, a sash
  part(body, G.cone, c.robe, { p: [0, 0.68, 0], s: [0.36, 0.62, 0.3], ol: 0.06 });
  part(body, G.ball, c.robe, { p: [0, 0.92, 0], s: [0.25, 0.22, 0.2], ol: 0.08 });
  part(body, G.cyl, c.trim, { p: [0, 0.4, 0], s: [0.36, 0.05, 0.3], ol: 0.06 });
  part(body, G.cyl, c.sash, { p: [0, 0.8, 0], s: [0.24, 0.06, 0.19], ol: 0.08 });
  // arms
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.26, 0.98, 0); body.add(g);
    part(g, G.cap, c.robe, { p: [s * 0.04, -0.16, 0], r: [0, 0, s * 0.2], s: [0.13, 0.22, 0.13], ol: 0.2 });
    part(g, G.ball, c.skin, { p: [s * 0.08, -0.34, 0], s: [0.07, 0.07, 0.07], ol: 0.3 });
    return g;
  });
  // the head
  const head = new THREE.Group(); head.position.set(0, 1.28, 0); body.add(head);
  part(head, G.ball, c.skin, { s: [0.27, 0.26, 0.25], ol: 0.07 });
  const eyes = [eye(head, -0.095, 0.0, 0.225, 0.045), eye(head, 0.095, 0.0, 0.225, 0.045)];
  arc(head, 0.04, 0.012, Math.PI, { p: [0, -0.09, 0.24], rz: Math.PI, rx: -0.2 });
  for (const s of [-1, 1]) part(head, G.ballLo, '#f2a7a0', { p: [s * 0.16, -0.06, 0.2], s: [0.04, 0.025, 0.015], ol: 0, unlit: true });
  part(head, G.ball, c.hair, { p: [0, 0.08, -0.04], s: [0.28, 0.22, 0.25], ol: 0.07 });
  part(head, G.ball, c.hair, { p: [0, 0.1, 0.12], s: [0.24, 0.1, 0.14], r: [0.3, 0, 0], ol: 0.1 });
  if (c.hat) {
    // a wide straw hat with a red band
    part(head, G.cone, c.hat, { p: [0, 0.3, 0], s: [0.55, 0.22, 0.55], ol: 0.05 });
    part(head, G.cyl, '#b8402f', { p: [0, 0.22, 0], s: [0.25, 0.04, 0.25], ol: 0 });
    // a satchel on the back
    part(body, new THREE.BoxGeometry(1, 1, 1), '#8a5a2b', { p: [0.08, 0.85, -0.25], s: [0.3, 0.3, 0.14], ol: 0.12 });
  } else {
    // two hair buns with ribbons, and a scarf
    for (const s of [-1, 1]) {
      part(head, G.ball, c.hair, { p: [s * 0.2, 0.25, -0.03], s: [0.11, 0.11, 0.11], ol: 0.2 });
      part(head, G.cone, c.sash, { p: [s * 0.27, 0.19, -0.03], r: [0, 0, s * -2.2], s: [0.05, 0.12, 0.03], ol: 0.3 });
    }
    part(body, G.cyl, '#f3d46a', { p: [0, 1.08, 0], s: [0.2, 0.07, 0.18], ol: 0.1 });
    const tail = part(body, G.cap, '#f3d46a', { p: [0.1, 0.94, -0.18], r: [0.5, 0, 0.3], s: [0.07, 0.18, 0.04], ol: 0.2 });
    body.userData.scarf = tail;
  }
  let walkT = 0;
  return {
    root, height: 1.6,
    update(t, speed, dt = 0.016) {
      const moving = speed > 0.1;
      walkT += dt * (moving ? 6 + speed * 0.9 : 0);
      const s = Math.sin(walkT), k = moving ? Math.min(1, speed / 5) : 0;
      legs[0].rotation.x = s * 0.7 * k; legs[1].rotation.x = -s * 0.7 * k;
      arms[0].rotation.x = -s * 0.6 * k; arms[1].rotation.x = s * 0.6 * k;
      body.position.y = moving ? Math.abs(Math.cos(walkT)) * 0.06 : Math.sin(t * 2) * 0.01;
      body.rotation.x = moving ? 0.08 * k : 0;
      head.rotation.y = moving ? 0 : Math.sin(t * 0.7) * 0.15;
      for (const e of eyes) e.scale.y = (t % 3.7) < 0.12 ? 0.15 : 1;
      if (body.userData.scarf) body.userData.scarf.rotation.x = 0.5 + (moving ? 0.6 + Math.sin(t * 12) * 0.15 : Math.sin(t * 2) * 0.05);
    },
  };
}
// village folk: the tamer's build in other colours
export function folkBody(kind) {
  const C = {
    elder: { robe: '#7b6f8c', trim: '#e6e0d0', hat: null, hair: '#e8e6e0', sash: '#8b5a3c', skin: '#eac7a4' },
    shop: { robe: '#4b8a52', trim: '#f2e6c8', hat: '#c79a4a', hair: '#4a3020', sash: '#e0a43a', skin: '#f0cba8' },
    fusion: { robe: '#5b3f8a', trim: '#e3c76a', hat: null, hair: '#1f1a2a', sash: '#c94f8a', skin: '#f2d0b0' },
    ranch: { robe: '#c9782e', trim: '#f4e4c4', hat: '#d8b46a', hair: '#6a3a1a', sash: '#3f6fb5', skin: '#efc9a2' },
    spring: { robe: '#3f9aa8', trim: '#eaf4f0', hat: null, hair: '#2b2b3a', sash: '#f0f0f0', skin: '#f3d6ba' },
  }[kind];
  return tamerBody(C.hat ? 0 : 1, C);
}
export { toon, outline, part, G };
