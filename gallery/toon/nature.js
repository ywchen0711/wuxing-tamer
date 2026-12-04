// The nature family in cartoon 3D (filled in from the paintings).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- small helpers ----
const V = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a tube along points, optionally tapering toward its end
function tube(parent, pts, r, color, { seg = 24, rad = 8, taper = 0, ol = 0.018 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, r, rad, false);
  if (taper) {
    const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const f = 1 - taper * i / seg;
      for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pa, k).sub(c).multiplyScalar(f).add(c); pa.setXYZ(k, v.x, v.y, v.z); }
    }
    g.computeVertexNormals();
  }
  const m = new THREE.Mesh(g, toon(color)); m.castShadow = true;
  if (ol) outline(m, ol);
  parent.add(m);
  return m;
}
// bend a flat (xy) geometry back along z, so it hugs a round surface
function bend(g, k) { const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) - k * pa.getX(i) ** 2); g.computeVertexNormals(); return g; }
// a point on an ellipsoid of radii s (direction d), with its outward normal
function onEllipsoid(d, s) {
  const n = new THREE.Vector3(d.x / s[0], d.y / s[1], d.z / s[2]).normalize();
  return { p: new THREE.Vector3(d.x * s[0], d.y * s[1], d.z * s[2]), n };
}
const aim = (m, n) => { m.quaternion.setFromUnitVectors(UP, n); return m; };
// soft deformed sphere
function blob(fn, w = 40, h = 28) {
  const g = new THREE.SphereGeometry(1, w, h), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); fn(v); pa.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  return g;
}
const darkSide = new Map();
const mouthMat = (c) => { if (!darkSide.has(c)) darkSide.set(c, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); return darkSide.get(c); };

// shapes
const LEAF = smoothShape([[0, 0], [0.14, 0.15], [0.13, 0.38], [0.05, 0.56], [0, 0.64], [-0.05, 0.56], [-0.13, 0.38], [-0.14, 0.15]], 6);
const LOTUS = smoothShape([[0, 0], [0.22, 0.08], [0.27, 0.3], [0.14, 0.47], [0, 0.42], [-0.14, 0.47], [-0.27, 0.3], [-0.22, 0.08]], 6);
const PETAL = smoothShape([[0, 0], [0.15, 0.12], [0.17, 0.4], [0.1, 0.7], [0.03, 1.0], [-0.04, 0.75], [-0.12, 0.45], [-0.15, 0.15]], 6);
const FIRE = smoothShape([[0, 0], [0.18, 0.1], [0.22, 0.35], [0.12, 0.6], [0.2, 0.85], [0.05, 1.05], [-0.02, 0.75], [-0.15, 0.55], [-0.2, 0.3], [-0.15, 0.08]], 6);
const WISP = smoothShape([[0, 0], [0.2, 0.05], [0.28, 0.3], [0.2, 0.6], [0.3, 0.9], [0.05, 0.7], [-0.12, 0.45], [-0.18, 0.15]], 6);

const N = {};

N.snapjaw = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the clay pot
  part(body, new THREE.CylinderGeometry(0.5, 0.36, 0.55, 28), '#b77a52', { p: [0, 0.3, 0], ol: 0.05 });
  part(body, new THREE.CylinderGeometry(0.6, 0.57, 0.18, 28), '#c58a5e', { p: [0, 0.62, 0], ol: 0.05 });
  part(body, new THREE.CylinderGeometry(0.53, 0.53, 0.02, 28), '#4a3020', { p: [0, 0.715, 0], ol: 0 });
  const plant = new THREE.Group(); plant.position.y = 0.66; body.add(plant);
  root.scale.setScalar(0.9);
  // spiky leaves fanned out around the sides and back
  const leafG = slab(LEAF, 0.03), leaves = [];
  const LC = ['#6f9f4c', '#8db75a', '#5f8c42', '#a9c062'];
  for (let i = 0; i < 11; i++) {
    const th = -1.5 + i * 0.3, back = i % 2;
    const g = new THREE.Group(); g.position.set(Math.sin(th) * 0.3, 0.3 + Math.cos(th) * 0.1, -0.2 - back * 0.15 + Math.abs(Math.sin(th)) * 0.25); g.rotation.set(0, Math.sin(th) * 0.5, -th); plant.add(g);
    const tilt = -0.25 - back * 0.25;
    part(g, leafG, LC[i % 4], { r: [tilt, 0, 0], s: [1.5, 1.35 + rnd(i + 5) * 0.4, 1], ol: 0.03 });
    leaves.push([g, tilt]);
  }
  for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.position.set(-0.25 + i * 0.17, 0.25, -0.45); g.rotation.set(-0.7, 0, 0.6 - i * 0.4); plant.add(g); part(g, leafG, LC[(i + 1) % 4], { s: [1.4, 1.3, 1], ol: 0.03 }); leaves.push([g, 0]); }
  // two leaves in front, one drooping over the rim
  for (const [x, rz, rx] of [[-0.42, 0.9, 0.5], [0.45, -0.95, 0.5]]) part(plant, leafG, '#7aa84f', { p: [x, 0.08, 0.3], r: [rx, 0, rz], s: [0.9, 0.9, 1], ol: 0.03 });
  part(body, leafG, '#7aa84f', { p: [0.22, 0.78, 0.58], r: [2.7, 0, 0.15], s: [0.75, 0.6, 1], ol: 0.03 });
  // the head: an upper jaw and a lower jaw, hinged at the back
  const hinge = [0, 0.4, -0.3];
  const upper = new THREE.Group(); upper.position.set(...hinge); plant.add(upper);
  const lower = new THREE.Group(); lower.position.set(...hinge); plant.add(lower);
  const HEAD = '#b9cf6a';
  part(upper, new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), HEAD, { p: [0, 0, 0.3], s: [0.66, 0.58, 0.56], ol: 0.05 });
  const um = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mouthMat('#3a1414')); um.position.set(0, -0.002, 0.3); um.rotation.x = Math.PI / 2; um.scale.set(0.65, 0.55, 1); upper.add(um);
  part(upper, G.ball, '#d8df86', { p: [-0.15, 0.48, 0.35], s: [0.14, 0.06, 0.1], ol: 0 });
  part(lower, new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#a9c160', { p: [0, 0, 0.3], s: [0.6, 0.36, 0.52], ol: 0.05 });
  const lm = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mouthMat('#3a1414')); lm.position.set(0, 0.002, 0.3); lm.rotation.x = -Math.PI / 2; lm.scale.set(0.59, 0.51, 1); lower.add(lm);
  part(lower, G.ball, '#e89a94', { p: [0, 0.01, 0.42], s: [0.36, 0.06, 0.3], ol: 0.12 });
  for (let i = 0; i < 9; i++) { const a = 0.3 + i * (Math.PI - 0.6) / 8; part(upper, G.cone, '#ffffff', { p: [Math.cos(a) * 0.6, -0.07, 0.3 + Math.sin(a) * 0.5], r: [Math.PI, 0, 0], s: [0.05, 0.14, 0.04], ol: 0.15 }); }
  for (let i = 0; i < 6; i++) { const a = 0.45 + i * (Math.PI - 0.9) / 5; part(lower, G.cone, '#ffffff', { p: [Math.cos(a) * 0.53, 0.06, 0.3 + Math.sin(a) * 0.45], s: [0.04, 0.11, 0.035], ol: 0.15 }); }
  const eyes = [eye(upper, -0.22, 0.32, 0.73, 0.055), eye(upper, 0.22, 0.32, 0.73, 0.055)];
  for (const e of eyes) e.rotation.x = -0.45;
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.2, squash: 0.1 });
    const ph = t % (moving ? 1.1 : 2.8);
    const c = ph < 0.1 ? ph / 0.1 : ph < 0.35 ? 1 - (ph - 0.1) / 0.25 : 0;
    const open = 0.5 * (1 - c) + 0.03 + Math.sin(t * 2) * 0.03 * (1 - c);
    upper.rotation.x = -open; lower.rotation.x = open * 0.3;
    leaves.forEach(([g, tilt], i) => { g.children[0].rotation.x = tilt + Math.sin(t * (moving ? 7 : 2.2) + i * 1.3) * 0.08; });
    blink(t, eyes, 3.4, 0.6);
  } };
};

N.glowcap = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the pale body under the cap, spreading at the bottom
  const bg = blob((v) => { const y0 = v.y, d = Math.max(0, -y0); v.x *= 1 + 0.3 * d + 0.06 * Math.sin(Math.atan2(v.z, v.x) * 7) * d; v.z *= 1 + 0.25 * d; if (y0 < 0) v.y *= 0.55; });
  part(body, bg, '#e9dcd2', { p: [0, 0.27, 0.04], s: [0.58, 0.45, 0.56], ol: 0.05 });
  // golden eyes peeking out under the brim
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.21, 0.33, 0.52); e.rotation.y = s * 0.3; body.add(e); eyes.push(e);
    part(e, G.ballLo, '#9a5f2c', { s: [0.1, 0.1, 0.04], ol: 0.4 });
    part(e, G.ballLo, '#f3cf38', { p: [0, 0, 0.02], s: [0.075, 0.075, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.03, 0.035, 0.045], s: [0.03, 0.03, 0.01], ol: 0, unlit: true });
    part(body, G.ballLo, '#f2b5b3', { p: [s * 0.36, 0.22, 0.45], r: [0, s * 0.6, 0], s: [0.06, 0.035, 0.02], ol: 0, unlit: true });
  }
  arc(body, 0.04, 0.012, Math.PI, { p: [0, 0.2, 0.585], rz: Math.PI, rx: -0.2 });
  // the big spotted cap
  const cap = new THREE.Group(); cap.position.set(0, 0.66, 0); cap.rotation.x = 0.08; body.add(cap);
  const CS = [0.94, 0.58, 0.74];
  const cg = blob((v) => { const k = 1 + 0.035 * Math.sin(v.x * 6 + 1) * Math.cos(v.z * 5 + 0.5); v.multiplyScalar(k); if (v.y < 0) v.y *= 0.3; });
  part(cap, cg, '#8e5e88', { s: CS, ol: 0.05 });
  const SC = ['#f4d43a', '#62d9e3', '#f4d43a', '#62d9e3', '#e886c2', '#ffffff'];
  const spots = [];
  for (let i = 0; i < 22; i++) {
    const y = 0.08 + 0.9 * (i + 0.5) / 22, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + 0.4;
    const { p, n } = onEllipsoid(new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr), CS);
    const r = 0.06 + rnd(i) * 0.09;
    const m = part(cap, G.cyl, SC[i % 6], { p: [p.x + n.x * 0.035, p.y + n.y * 0.035, p.z + n.z * 0.035], s: [r, 0.02, r * 0.9], ol: 0, unlit: true });
    aim(m, n); spots.push(m);
  }
  // spores drifting up around it
  const spores = [], SP = [];
  for (let i = 0; i < 12; i++) {
    const m = part(root, G.ballLo, SC[i % 6], { s: [0.03, 0.03, 0.03], ol: 0, unlit: true });
    spores.push(m); SP.push([i * 0.52, 0.75 + rnd(i) * 0.4, rnd(i + 4), 0.25 + rnd(i + 7) * 0.2]);
  }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.2, height: 0.22, squash: 0.14 });
    cap.rotation.z = Math.sin(t * 1.7) * 0.05;
    const glow = 1 + 0.15 * Math.sin(t * 3);
    for (const m of spots) m.scale.y = 0.02 * glow;
    spores.forEach((m, i) => {
      const [a, r, ph, sp] = SP[i], f = (t * sp + ph) % 1;
      m.position.set(Math.cos(a + t * 0.4) * r, 0.4 + f * 1.4, Math.sin(a + t * 0.4) * r);
      m.scale.setScalar(0.035 * Math.sin(f * Math.PI) + 0.001);
    });
    blink(t, eyes, 3.6, 0.2);
  } };
};

N.reed_sprite = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#a9d9ef', DEEP = '#6fb6d6';
  const fig = new THREE.Group(); fig.position.y = 0.05; body.add(fig);
  // belly and head, one soft pear
  part(fig, G.ball, BLUE, { p: [0, 0.52, 0], s: [0.3, 0.3, 0.27], ol: 0.06 });
  part(fig, G.ball, BLUE, { p: [0, 0.92, 0.02], s: [0.36, 0.32, 0.32], ol: 0.06 });
  part(fig, G.ball, '#c9e9f6', { p: [0, 0.5, 0.15], s: [0.2, 0.2, 0.14], ol: 0 });
  // the curling tail it bounces on
  tube(fig, [[0, 0.3, -0.02], [0.03, 0.12, 0.05], [0.12, 0.02, 0.12], [0.22, 0.03, 0.08], [0.26, 0.1, 0.02]], 0.1, BLUE, { taper: 0.75 });
  part(fig, G.ball, DEEP, { p: [0.27, 0.14, 0.01], r: [0, 0, -0.6], s: [0.05, 0.1, 0.04], ol: 0.2 });
  part(fig, G.ball, '#56646e', { p: [-0.14, 0.2, 0.1], r: [0.4, 0, 0.5], s: [0.08, 0.12, 0.07], ol: 0.2 });
  // face: big shiny eyes and an open smile
  const eyes = [eye(fig, -0.14, 0.96, 0.31, 0.1), eye(fig, 0.14, 0.96, 0.31, 0.1)];
  for (const e of eyes) part(e, G.ballLo, '#5aa6d0', { p: [0.01, -0.05, 0.03], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
  const mg = slab(smoothShape([[-0.08, 0], [0, 0.01], [0.08, 0], [0.05, -0.06], [0, -0.075], [-0.05, -0.06]], 4), 0.01);
  const mouth = new THREE.Mesh(mg, flat('#2b3b4a')); mouth.position.set(0, 0.84, 0.335); mouth.rotation.x = -0.25; fig.add(mouth);
  part(fig, G.ballLo, '#ffffff', { p: [0, 0.835, 0.345], r: [-0.25, 0, 0], s: [0.05, 0.015, 0.01], ol: 0, unlit: true });
  // the lotus-leaf hat
  const hat = new THREE.Group(); hat.position.set(0, 1.2, -0.04); hat.rotation.set(-0.15, 0, 0.12); fig.add(hat);
  part(hat, G.ball, '#a8d8a6', { s: [0.28, 0.13, 0.28], ol: 0.08 });
  const lotusG = slab(LOTUS, 0.025), brim = [];
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(); g.rotation.y = i * Math.PI / 4 + 0.2; hat.add(g);
    part(g, lotusG, i % 2 ? '#b7deb0' : '#94d0b8', { p: [0, -0.02, 0.12], r: [Math.PI / 2 - 0.4 - (i % 2) * 0.25, 0, 0], s: [1.5, 1.25, 1], ol: 0.03 });
    brim.push(g);
  }
  for (const [rz, ry] of [[0.35, 0.3], [-0.3, -0.5], [0.05, 0]]) part(hat, lotusG, '#b7deb0', { p: [0, 0.06, -0.06], r: [-0.25, ry, rz], s: [1.3, 1.4, 1], ol: 0.03 });
  // the arm holding a cattail
  const arm = new THREE.Group(); arm.position.set(-0.28, 0.6, 0.1); fig.add(arm);
  part(arm, G.ball, BLUE, { s: [0.09, 0.09, 0.09], ol: 0.3 });
  part(arm, G.cyl, '#3f4a3c', { p: [-0.03, 0.4, 0], r: [0, 0, 0.12], s: [0.014, 0.85, 0.014], ol: 0.6 });
  part(arm, G.cap, '#b98a5a', { p: [-0.07, 0.72, 0], r: [0, 0, 0.12], s: [0.1, 0.22, 0.1], ol: 0.3 });
  part(fig, G.ball, BLUE, { p: [0.28, 0.6, 0.08], s: [0.08, 0.08, 0.08], ol: 0.3 });
  // a stalk on its back with a water drop on the end
  const stalk = new THREE.Group(); stalk.position.set(0.2, 0.75, -0.18); fig.add(stalk);
  tube(stalk, [[0, 0, 0], [0.15, 0.15, -0.02], [0.28, 0.4, 0], [0.33, 0.68, 0.02]], 0.025, '#8fc9a8', { ol: 0.015 });
  const drop = part(stalk, G.ball, '#6cc3e8', { p: [0.34, 0.76, 0.02], s: [0.09, 0.11, 0.09], ol: 0.2 });
  part(drop, G.ballLo, '#ffffff', { p: [-0.3, 0.35, 0.7], s: [0.25, 0.2, 0.15], ol: 0, unlit: true });
  // rain drops falling around it
  const drops = [];
  for (let i = 0; i < 4; i++) { const d = part(root, G.ball, '#8fd3f0', { s: [0.035, 0.05, 0.035], ol: 0.3 }); drops.push([d, i % 2 ? 0.55 + rnd(i) * 0.2 : -0.6 - rnd(i) * 0.2, (rnd(i + 1) - 0.5) * 0.8, i / 4]); }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.8, height: 0.35, squash: 0.15 });
    arm.rotation.z = 0.4 + Math.sin(t * (moving ? 6 : 2)) * 0.2;
    stalk.rotation.z = Math.sin(t * 2.5 + 1) * 0.12; stalk.rotation.x = Math.sin(t * 1.9) * 0.08;
    brim.forEach((g, i) => { g.children[0].rotation.x = Math.PI / 2 - 0.4 - (i % 2) * 0.25 + Math.sin(t * 3 + i) * 0.05; });
    for (const [d, x, z, ph] of drops) { const f = (t * 0.7 + ph) % 1; d.position.set(x, 1.9 - f * 1.9, z); d.visible = f < 0.97; }
    blink(t, eyes, 3.1, 0.9);
  } };
};

N.flame_lily = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the red base and the round orange body
  part(body, G.ball, '#d9473a', { p: [0, 0.17, 0], s: [0.5, 0.18, 0.45], ol: 0.06 });
  part(body, G.ball, '#ea8a3e', { p: [0, 0.52, 0.03], s: [0.42, 0.38, 0.38], ol: 0.06 });
  for (const [x, y] of [[-0.18, 0.78], [0.25, 0.55], [-0.28, 0.36], [0.1, 0.3], [0.3, 0.75]]) part(body, G.ballLo, '#f7c86c', { p: [x, y, Math.sqrt(Math.max(0.01, 1 - (x / 0.42) ** 2 - ((y - 0.52) / 0.38) ** 2)) * 0.38 + 0.03], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
  // cream eyes with dark rims
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.15, 0.58, 0.37); e.rotation.y = s * 0.3; body.add(e); eyes.push(e);
    part(e, G.ballLo, '#4a2018', { s: [0.085, 0.105, 0.04], ol: 0, unlit: true });
    part(e, G.ballLo, '#f5e3a8', { p: [s * 0.012, 0, 0.02], s: [0.06, 0.085, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, '#c8443a', { p: [-s * 0.035, -0.02, 0.03], s: [0.025, 0.05, 0.02], ol: 0, unlit: true });
  }
  // fire petals bursting out around the sides and back
  const pg = slab(PETAL, 0.03), petals = [];
  const OUT = ['#e65a2c', '#ee7a32', '#d94a2a'], IN = ['#f7a645', '#f8dc9c', '#f6b84e'];
  for (let i = 0; i < 13; i++) {
    const phi = Math.PI * 0.58 + i * (Math.PI * 0.84 / 12), tilt = 0.25 + Math.abs(Math.cos(phi)) * 0.15 + (i % 3) * 0.25;
    const g = new THREE.Group(); g.position.set(Math.sin(phi) * 0.2, 0.55, Math.cos(phi) * 0.18); g.rotation.y = phi; body.add(g);
    const tl = new THREE.Group(); tl.rotation.x = tilt; g.add(tl);
    const L = 0.8 + rnd(i) * 0.45;
    part(tl, pg, OUT[i % 3], { s: [1.45, L, 1], ol: 0.03 });
    part(tl, pg, IN[i % 3], { p: [0, 0.08 * L, -0.03], s: [0.8, L * 0.62, 1], ol: 0 });
    petals.push([tl, tilt, L]);
  }
  // a few lower flames licking sideways at the base
  for (const s of [-1, 1]) for (const [k, rz] of [[0, 1.2], [1, 1.6]]) {
    const g = new THREE.Group(); g.position.set(s * 0.35, 0.25 + k * 0.1, -0.05); g.rotation.z = -s * rz; body.add(g);
    part(g, pg, OUT[k], { s: [0.9, 0.7, 1], ol: 0.03 }); petals.push([g, -s * rz, 0.7]);
  }
  // two green leaves hugging the body
  const lg = slab(LEAF, 0.03), arms = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.33, 0.2, 0.18); body.add(g);
    part(g, lg, '#2f9c79', { r: [0.25, 0, -s * 0.3], s: [0.85, 1.05, 1], ol: 0.03 });
    part(g, G.cyl, '#7fd0a8', { p: [-s * 0.05, 0.28, 0.03], r: [0.25, 0, -s * 0.3], s: [0.012, 0.4, 0.012], ol: 0 });
    arms.push(g);
  }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.1, bob: 0.06 });
    petals.forEach(([g, tilt, L], i) => {
      const f = Math.sin(t * 9 + i * 1.9);
      if (i < 13) { g.rotation.x = tilt + f * 0.06; g.scale.y = 1 + 0.12 * Math.sin(t * 12 + i * 2.3); }
      else { g.rotation.z = tilt + f * 0.1; g.scale.y = 1 + 0.15 * Math.sin(t * 11 + i); }
    });
    arms[0].rotation.z = Math.sin(t * (moving ? 6 : 1.8)) * 0.1; arms[1].rotation.z = -Math.sin(t * (moving ? 6 : 1.8)) * 0.1;
    blink(t, eyes, 3.3, 1.1);
  } };
};

N.iron_cactus = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the grey clay pot
  part(body, new THREE.CylinderGeometry(0.62, 0.48, 0.48, 28), '#7b6f6b', { p: [0, 0.25, 0], ol: 0.05 });
  part(body, new THREE.CylinderGeometry(0.74, 0.7, 0.22, 28), '#8b7f7a', { p: [0, 0.58, 0], ol: 0.05 });
  part(body, G.ball, '#998d88', { p: [0, 0.28, 0.45], r: [-0.25, 0, 0], s: [0.32, 0.1, 0.12], ol: 0 });
  part(body, G.ball, '#a0948f', { p: [-0.1, 0.6, 0.62], s: [0.3, 0.06, 0.12], ol: 0 });
  // the steel-teal cactus dome
  const top = new THREE.Group(); top.position.y = 0.7; body.add(top);
  const CS = [0.7, 0.55, 0.62];
  part(top, G.ball, '#88b8b3', { s: CS, ol: 0.05 });
  part(top, G.ball, '#a6cfca', { p: [-0.25, 0.25, 0.2], s: [0.16, 0.1, 0.1], ol: 0 });
  // iron spikes: big ones on top, little studs all over (none on the face)
  const spikeG = new THREE.ConeGeometry(1, 1, 4), studG = new THREE.OctahedronGeometry(1);
  let k = 0;
  for (let i = 0; i < 30; i++) {
    const y = 0.12 + 0.88 * (i + 0.5) / 30, rr = Math.sqrt(1 - y * y), a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    if (d.z > 0.5 && Math.abs(d.x) < 0.65 && y < 0.6) continue;
    const { p, n } = onEllipsoid(d, CS);
    const big = (k++ % 3 !== 1) && y > 0.25;
    const L = big ? 0.28 + rnd(i) * 0.18 : 0.07;
    const m = big
      ? part(top, spikeG, '#c7a273', { p: [p.x + n.x * L * 0.4, p.y + n.y * L * 0.4, p.z + n.z * L * 0.4], s: [L * 0.33, L, L * 0.33], ol: 0.15 })
      : part(top, studG, '#d6b47d', { p: [p.x, p.y, p.z], s: [0.05, 0.06, 0.05], ol: 0.3 });
    aim(m, n); m.rotateY(rnd(i + 3));
    if (big) part(m, spikeG, '#efdcaa', { p: [0.25, -0.05, 0.25], s: [0.4, 0.7, 0.4], ol: 0 });
  }
  // a few studs on the cheeks
  for (const [x, y] of [[-0.5, 0.08], [0.48, 0.0], [-0.32, -0.02], [0.36, 0.14], [0.0, 0.38], [-0.12, 0.02]]) {
    const d = new THREE.Vector3(x / CS[0], y / CS[1], 0); d.z = Math.sqrt(Math.max(0, 1 - d.x * d.x - d.y * d.y));
    const { p, n } = onEllipsoid(d, CS); aim(part(top, studG, '#d6b47d', { p: [p.x, p.y, p.z], s: [0.045, 0.06, 0.045], ol: 0.3 }), n);
  }
  // the angry face
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.2, 0.17, 0.555); e.rotation.y = s * 0.3; top.add(e); eyes.push(e);
    part(e, G.ballLo, INK, { s: [0.1, 0.095, 0.04], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [s * 0.01, 0.035, 0.03], r: [0, 0, -s * 0.35], s: [0.065, 0.012, 0.01], ol: 0, unlit: true });
    const br = part(top, G.cyl, INK, { p: [s * 0.2, 0.3, 0.5], s: [0.024, 0.2, 0.024], ol: 0, unlit: true });
    br.rotation.set(-0.45, 0, Math.PI / 2 + s * 0.45);
  }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.18, squash: 0.1 });
    const ph = t % 4;
    top.rotation.y = ph < 0.5 ? Math.sin(ph * 40) * 0.06 : 0;
    top.rotation.z = moving ? Math.sin(t * 8) * 0.04 : 0;
    blink(t, eyes, 4, 1.5);
  } };
};

N.gourd_head = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GREEN = '#8fbd6b', VINE = '#d3bd86', LEAFC = '#a9d077';
  // the round gourd body, with darker stripes
  part(body, G.ball, GREEN, { p: [0, 0.66, 0], s: [0.55, 0.52, 0.5], ol: 0.06 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5; if (Math.cos(a) > 0.5) continue; part(body, G.ball, '#76a457', { p: [Math.sin(a) * 0.3, 0.62, Math.cos(a) * 0.27], r: [0, a, 0], s: [0.05, 0.47, 0.25], ol: 0 }); }
  // the carved, cream face patch with a jagged grin
  part(body, G.ball, '#ead8a8', { p: [0, 0.72, 0.24], s: [0.44, 0.34, 0.3], ol: 0.08 });
  const eyes = [eye(body, -0.2, 0.86, 0.5, 0.065), eye(body, 0.2, 0.86, 0.5, 0.065)];
  const mg = bend(slab(smoothShape([[-0.26, 0.04], [0, -0.01], [0.26, 0.04], [0.2, -0.1], [0, -0.17], [-0.2, -0.1]], 6), 0.02), 0.9);
  const mouth = new THREE.Mesh(mg, flat('#4a3020')); mouth.position.set(0, 0.72, 0.545); outline(mouth, 0.012); body.add(mouth);
  for (let i = 0; i < 6; i++) { const x = -0.2 + i * 0.08; part(body, G.cone, '#f1e2b8', { p: [x, 0.7, 0.57 - 0.9 * x * x], r: [Math.PI, 0, 0], s: [0.035, 0.08, 0.012], ol: 0, unlit: true }); }
  for (let i = 0; i < 4; i++) { const x = -0.12 + i * 0.08; part(body, G.cone, '#f1e2b8', { p: [x, 0.6, 0.56 - 0.9 * x * x], s: [0.035, 0.07, 0.012], ol: 0, unlit: true }); }
  // the leaf hat over the gourd's neck
  part(body, G.ball, GREEN, { p: [0, 1.1, -0.02], s: [0.2, 0.18, 0.2], ol: 0.1 });
  const hat = new THREE.Group(); hat.position.set(0, 1.16, -0.02); hat.rotation.z = -0.1; body.add(hat);
  const lg = slab(LOTUS, 0.025);
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.rotation.y = i * Math.PI / 3 + 0.3; hat.add(g); part(g, lg, i % 2 ? LEAFC : '#c5dd8a', { p: [0, 0.02, 0.04], r: [Math.PI / 2 + 0.35, 0, 0], s: [1.45, 1.3, 1], ol: 0.03 }); }
  part(hat, lg, '#c5dd8a', { p: [0.03, 0.06, 0], r: [-0.2, 0.2, -0.3], s: [1.2, 1.1, 1], ol: 0.03 });
  part(hat, G.cyl, '#7d9b4f', { p: [-0.03, 0.12, 0.02], r: [0, 0, 0.3], s: [0.03, 0.2, 0.03], ol: 0.6 });
  // vine arms with leaf hands, vine legs
  const leafG = slab(LEAF, 0.025);
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.48, 0.55, 0.05); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.15, -0.05, 0.03], [s * 0.3, -0.03, 0.06]], 0.04, VINE);
    for (const r of [-0.6, 0, 0.6]) part(a, leafG, LEAFC, { p: [s * 0.3, -0.03, 0.06], r: [0, 0, -s * (Math.PI / 2) + r], s: [0.4, 0.35, 1], ol: 0.03 });
    return a;
  });
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.22, 0.25, 0.05); body.add(l);
    tube(l, [[0, 0.05, 0], [s * 0.03, -0.1, 0.02], [s * 0.02, -0.22, 0.08]], 0.045, VINE);
    part(l, G.ball, VINE, { p: [s * 0.02, -0.21, 0.1], s: [0.08, 0.04, 0.11], ol: 0.25 });
    part(l, leafG, LEAFC, { p: [s * 0.08, -0.16, 0.04], r: [0.3, 0, -s * 1.9], s: [0.35, 0.3, 1], ol: 0.03 });
    return l;
  });
  // a curling vine tendril out the back
  const tendril = new THREE.Group(); tendril.position.set(0.25, 0.9, -0.35); body.add(tendril);
  tube(tendril, [[0, 0, 0], [0.2, 0.1, -0.1], [0.35, 0.3, -0.12], [0.25, 0.45, -0.1], [0.15, 0.38, -0.08]], 0.035, VINE, { taper: 0.5 });
  part(tendril, leafG, LEAFC, { p: [0.36, 0.3, -0.12], r: [0, 0.4, -1.2], s: [0.5, 0.45, 1], ol: 0.03 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.1, bob: 0.06 });
    const s = Math.sin(t * Math.PI * 2);
    arms[0].rotation.z = moving ? s * 0.3 : Math.sin(t * 1.5) * 0.06; arms[1].rotation.z = moving ? s * 0.3 : -Math.sin(t * 1.5) * 0.06;
    legs[0].rotation.x = moving ? s * 0.4 : 0; legs[1].rotation.x = moving ? -s * 0.4 : 0;
    tendril.rotation.z = Math.sin(t * 2.2) * 0.15;
    hat.rotation.z = -0.1 + Math.sin(t * 2.4) * 0.04;
    blink(t, eyes, 3.5, 0.4);
  } };
};

N.coral_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PINK = '#eda2ac', AQUA = '#62d3da';
  const fl = new THREE.Group(); fl.position.y = 0.48; body.add(fl);
  // the aqua fin skirt and the round pink body with spots
  part(fl, G.ball, AQUA, { p: [0, -0.3, -0.02], s: [0.5, 0.12, 0.46], ol: 0.08 });
  const BS = [0.56, 0.44, 0.5];
  part(fl, G.ball, PINK, { s: BS, ol: 0.06 });
  for (let i = 0; i < 14; i++) {
    const y = -0.6 + 1.4 * (i + 0.5) / 14, rr = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996;
    const d = new THREE.Vector3(Math.cos(a) * rr, y, Math.sin(a) * rr);
    if (d.z > 0.6 && Math.abs(d.x) < 0.6 && y > -0.4 && y < 0.4) continue;
    const { p, n } = onEllipsoid(d, BS);
    const r = 0.05 + rnd(i) * 0.05;
    aim(part(fl, G.cyl, i % 3 ? '#d57e90' : '#f7d6da', { p: [p.x, p.y, p.z], s: [r, 0.012, r], ol: 0, unlit: true }), n);
  }
  // big teary blue eyes, blush, a little smile
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.17, 0.0, 0.47); e.rotation.y = s * 0.3; fl.add(e); eyes.push(e);
    part(e, G.ballLo, '#1f3550', { s: [0.1, 0.115, 0.04], ol: 0, unlit: true });
    part(e, G.ballLo, '#3d8fc2', { p: [0, -0.01, 0.015], s: [0.08, 0.095, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, '#59d6d2', { p: [0, -0.05, 0.03], s: [0.06, 0.04, 0.02], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.025, 0.04, 0.04], s: [0.03, 0.03, 0.01], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [0.03, -0.03, 0.04], s: [0.012, 0.012, 0.01], ol: 0, unlit: true });
    part(fl, G.ballLo, '#f08a9a', { p: [s * 0.3, -0.1, 0.4], r: [0, s * 0.6, 0], s: [0.05, 0.025, 0.01], ol: 0, unlit: true });
  }
  arc(fl, 0.035, 0.01, Math.PI, { p: [0, -0.1, 0.5], rz: Math.PI, rx: -0.3 });
  // the anemone hair: tentacles sweeping back over the head
  const tents = [];
  for (let i = 0; i < 12; i++) {
    // roots spread over the crown and back, each tentacle curling outward
    const az = Math.PI * 0.62 + (i / 11) * Math.PI * 0.76 + (rnd(i) - 0.5) * 0.3, el = 0.35 + (i % 3) * 0.22;
    const d = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    const { p, n } = onEllipsoid(d, BS);
    const g = new THREE.Group(); g.position.copy(p).addScaledVector(n, -0.04); aim(g, n.clone().add(new THREE.Vector3(0, 0.5, 0)).normalize()); fl.add(g);
    // curl each one outward and back: the wanted world direction, taken into the aimed frame
    const want = new THREE.Vector3(d.x * 1.5, 0, d.z - 0.8).normalize().applyQuaternion(g.quaternion.clone().invert());
    const sw = new THREE.Group(); sw.rotation.y = Math.atan2(-want.z, want.x); g.add(sw);
    const L = 0.75 + rnd(i + 3) * 0.5, aqua = i % 3 === 1;
    const c = aqua ? AQUA : '#e98e9c';
    tube(sw, [[0, 0, 0], [0, 0.18 * L, 0], [0.1 * L, 0.32 * L, 0], [0.24 * L, 0.36 * L, 0], [0.3 * L, 0.28 * L, 0]], 0.065, c, { taper: 0.3 });
    part(sw, G.ball, aqua ? '#a5eef0' : AQUA, { p: [0.3 * L, 0.28 * L, 0], s: [0.05, 0.05, 0.05], ol: 0.3 });
    tents.push(sw);
  }
  // two little horns in front
  for (const s of [-1, 1]) part(fl, G.cap, PINK, { p: [s * 0.3, 0.38, 0.12], r: [0.2, 0, -s * 0.4], s: [0.12, 0.14, 0.12], ol: 0.25 });
  // bubbles
  const bubbles = [];
  for (let i = 0; i < 5; i++) bubbles.push([part(root, G.ballLo, '#7fe0e6', { s: [0.05, 0.05, 0.05], ol: 0.3 }), (rnd(i) - 0.5) * 1.4, -0.2 - rnd(i + 1) * 0.3, rnd(i + 2)]);
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.4, height: 0.25, squash: 0.1 });
    fl.position.y = 0.48 + Math.sin(t * 2) * 0.03;
    tents.forEach((g, i) => { g.rotation.z = Math.sin(t * (moving ? 5 : 2.4) + i * 0.7) * 0.2 - h * 0.2; });
    for (const [b, x, z, ph] of bubbles) { const f = (t * 0.3 + ph) % 1; b.position.set(x + Math.sin(t * 2 + ph * 6) * 0.06, 0.5 + f * 1.3, z); b.scale.setScalar(0.03 + 0.04 * Math.sin(f * Math.PI)); }
    blink(t, eyes, 3.2, 0.3);
  } };
};

N.pepper_fiend = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#e0603f', DARK = '#c2443a', TEAL = '#6dd2ca';
  // the chili body, plump in front and narrowing toward the tail
  const bg = blob((v) => { if (v.z < 0) { const f = 1 + 0.3 * v.z; v.x *= f; v.y *= f; } });
  part(body, bg, RED, { p: [0, 0.5, 0], s: [0.5, 0.42, 0.6], ol: 0.06 });
  part(body, G.ballLo, '#f6dfc0', { p: [-0.25, 0.78, 0.32], s: [0.07, 0.04, 0.05], ol: 0, unlit: true });
  for (const [x, y, z, r] of [[0.3, 0.75, -0.15, 0.06], [0.4, 0.55, -0.2, 0.05], [-0.33, 0.7, -0.25, 0.05], [0.15, 0.88, -0.05, 0.04]]) {
    const d = new THREE.Vector3(x, y - 0.5, z); const { n } = onEllipsoid(d.clone().normalize(), [0.5, 0.42, 0.6]);
    aim(part(body, G.cyl, TEAL, { p: [x, y, z], s: [r, 0.015, r * 0.8], ol: 0 }), n);
  }
  // big round staring eyes
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.2, 0.55, 0.52); e.rotation.y = s * 0.35; body.add(e); eyes.push(e);
    part(e, G.ballLo, '#ede2e2', { s: [0.1, 0.13, 0.05], ol: 0.4 });
    part(e, G.ballLo, INK, { p: [0, -0.005, 0.04], s: [0.035, 0.06, 0.02], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.012, 0.025, 0.055], s: [0.012, 0.012, 0.01], ol: 0, unlit: true });
  }
  const mouth = part(body, G.ballLo, '#4a1612', { p: [0, 0.37, 0.58], s: [0.05, 0.03, 0.02], ol: 0, unlit: true });
  // the stem on top, burning
  tube(body, [[0, 0.85, 0.12], [0.02, 1.0, 0.1], [-0.02, 1.08, 0.0]], 0.06, '#b52e2b', { taper: 0.5 });
  const fg = slab(FIRE, 0.03), flames = [];
  const flame = (parent, p, r, s, inner = true) => {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
    part(g, fg, '#e5502a', { s: [s, s, 1], ol: 0.03 });
    if (inner) part(g, fg, '#f7c94a', { p: [0, 0.06 * s, 0.03], s: [s * 0.55, s * 0.6, 1], ol: 0 });
    flames.push([g, s]); return g;
  };
  flame(body, [0, 1.05, 0.0], [0, 0, -0.2], 0.55);
  flame(body, [-0.38, 0.72, 0.15], [0, 0.4, 0.6], 0.42);
  // stubby legs with teal toes
  const legs = [];
  for (const [x, z] of [[-0.28, 0.28], [0.28, 0.28], [-0.25, -0.25], [0.25, -0.25]]) {
    const l = new THREE.Group(); l.position.set(x, 0.22, z); body.add(l);
    part(l, G.ball, DARK, { p: [0, -0.06, 0], s: [0.13, 0.15, 0.14], ol: 0.2 });
    part(l, G.ball, TEAL, { p: [0, -0.15, 0.06], s: [0.11, 0.06, 0.08], ol: 0.25 });
    legs.push(l);
  }
  // the tail with a flame on its tip
  const tail = new THREE.Group(); tail.position.set(0, 0.35, -0.55); body.add(tail);
  part(tail, G.cone, DARK, { p: [0, 0, -0.12], r: [-Math.PI / 2 - 0.4, 0, 0], s: [0.1, 0.3, 0.1], ol: 0.2 });
  for (const s of [-1, 1]) part(tail, G.cone, DARK, { p: [s * 0.08, -0.05, -0.08], r: [-Math.PI / 2, 0, s * 0.8], s: [0.05, 0.18, 0.05], ol: 0.2 });
  flame(tail, [0, 0.12, -0.25], [-0.5, Math.PI / 2, 0], 0.5);
  // fire breath, puffed now and then
  const breath = new THREE.Group(); breath.position.set(0, 0.37, 0.6); body.add(breath);
  const puffs = [['#e5502a', 0.12, 0.35], ['#f39a3a', 0.08, 0.28], ['#f7d35a', 0.05, 0.2]].map(([c, r, l], i) => part(breath, G.cone, c, { p: [0, 0, l / 2 + i * 0.02], r: [Math.PI / 2, 0, 0], s: [r, l, r], ol: i ? 0 : 0.1 }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 3) : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.6; legs[1].rotation.x = legs[2].rotation.x = -s * 0.6;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    body.rotation.z = moving ? s * 0.04 : Math.sin(t * 1.4) * 0.02;
    flames.forEach(([g, sc], i) => { g.scale.set(1 + 0.08 * Math.sin(t * 13 + i), 1 + 0.2 * Math.sin(t * 11 + i * 2), 1); });
    tail.rotation.y = Math.sin(t * (moving ? 8 : 3)) * 0.3;
    const ph = t % 3.5, b = ph < 0.9 ? Math.sin(ph / 0.9 * Math.PI) : 0;
    breath.visible = b > 0.02; breath.scale.set(0.5 + b, 0.5 + b, 0.3 + b * 1.6);
    puffs[0].rotation.z = t * 6;
    mouth.scale.set(0.05, 0.03 + b * 0.04, 0.02);
    blink(t, eyes, 3.8, 0.5);
  } };
};

N.leaf_whirl = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#4dc9c6', TAN = '#f1c88e', BROWN = '#d4985f';
  const core = new THREE.Group(); core.position.y = 0.75; body.add(core);
  part(core, G.ball, TAN, { s: [0.48, 0.45, 0.44], ol: 0.06 });
  // swirling bands of leaves above and below the face, turning opposite ways
  const bands = [];
  for (const [y, r, n, dir] of [[-0.34, 0.36, 9, 1], [-0.16, 0.46, 11, 1], [0.04, 0.48, 11, -1], [0.26, 0.42, 10, -1]]) {
    const band = new THREE.Group(); band.position.y = y; core.add(band); bands.push([band, dir]);
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      if (y > -0.25 && Math.cos(a) > 0.35) continue;
      const g = new THREE.Group(); g.rotation.y = a; band.add(g);
      part(g, G.ball, i % 2 ? TEAL : (i % 3 ? TAN : BROWN), { p: [0, 0, r], r: [0.25 * dir, 0, 0.3], s: [0.26, 0.1, 0.16], ol: 0.12 });
    }
  }
  // big white staring eyes
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.16, 0.08, 0.44); e.rotation.y = s * 0.3; core.add(e); eyes.push(e);
    part(e, G.ballLo, '#3ab8b5', { s: [0.15, 0.16, 0.06], ol: 0.4 });
    part(e, G.ballLo, '#ffffff', { p: [0, 0, 0.03], s: [0.115, 0.125, 0.04], ol: 0, unlit: true });
  }
  // the brown leaf on its brow and the teal leaf for a nose, a dark mouth below
  const lg = slab(LEAF, 0.03);
  part(core, lg, BROWN, { p: [0.03, 0.24, 0.38], r: [-0.7, 0, 0.35], s: [1.0, 0.6, 1], ol: 0.03 });
  part(core, lg, TEAL, { p: [-0.02, 0.0, 0.56], r: [-0.2, 0, Math.PI + 0.25], s: [0.6, 0.42, 1], ol: 0.03 });
  part(core, G.ballLo, '#6a2e22', { p: [0.0, -0.2, 0.42], s: [0.13, 0.07, 0.05], ol: 0, unlit: true });
  // wisps: two curling up like ears, one curling out behind as a tail
  const wg = slab(WISP, 0.03), wisps = [];
  for (const [p, r, s] of [[[-0.2, 0.35, -0.05], [0, 0, 0.25], 0.65], [[0.25, 0.3, -0.05], [0, 0, -0.5], 0.7], [[0.3, -0.15, -0.35], [0.4, -0.6, -1.0], 0.8]]) {
    const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); core.add(g);
    part(g, wg, TAN, { s: [s, s, 1], ol: 0.03 });
    part(g, wg, TEAL, { p: [0.02, 0.05, 0.03], s: [s * 0.4, s * 0.35, 1], ol: 0 });
    wisps.push([g, r[2]]);
  }
  // loose leaves orbiting it
  const loose = [];
  for (let i = 0; i < 4; i++) loose.push(part(root, lg, [TEAL, TAN, BROWN, TAN][i], { s: [0.35, 0.3, 1], ol: 0.03 }));
  return { root, update(t, moving) {
    core.position.y = 0.75 + Math.sin(t * 2.2) * 0.07;
    body.rotation.x = moving ? 0.15 : 0;
    const sp = moving ? 2.2 : 0.8;
    for (const [b, dir] of bands) b.rotation.y = Math.sin(t * sp) * 0.22 * dir;
    wisps.forEach(([g, rz], i) => { g.rotation.z = rz + Math.sin(t * 3 + i * 2) * 0.12; });
    loose.forEach((m, i) => {
      const a = t * (moving ? 2.5 : 1.2) + i * Math.PI / 2;
      m.position.set(Math.cos(a) * 0.75, 0.45 + i * 0.22 + Math.sin(t * 2 + i) * 0.08, Math.sin(a) * 0.65);
      m.rotation.set(t * 2 + i, a, t * 3);
    });
    blink(t, eyes, 3.4, 0.8);
  } };
};

export default N;
