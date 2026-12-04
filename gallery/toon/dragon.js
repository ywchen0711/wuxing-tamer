// The dragon family in cartoon 3D (filled in from the paintings).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- helpers shared by the dragons ----
const ramp = (() => {
  const d = new Uint8Array([95, 95, 95, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const vcMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp });
function vpart(parent, g, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], ol = 0.026 } = {}) {
  const m = new THREE.Mesh(g, vcMat);
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); m.castShadow = true;
  if (ol) outline(m, ol);
  parent.add(m); return m;
}
const _c2 = new THREE.Color();
const cl = (t) => Math.max(0, Math.min(1, t));
const mixC = (c, a, b, t) => c.set(a).lerp(_c2.set(b), cl(t));
function paint(g, fn) {
  const pa = g.attributes.position, no = g.attributes.normal, a = new Float32Array(pa.count * 3), c = new THREE.Color();
  for (let i = 0; i < pa.count; i++) {
    fn(pa.getX(i), pa.getY(i), pa.getZ(i), no.getX(i), no.getY(i), no.getZ(i), c, i);
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// a unit sphere coloured per vertex (fn gets the unit-sphere point)
const paintBall = (fn, w = 48, h = 32) => paint(new THREE.SphereGeometry(1, w, h), fn);
// a tube along points whose radius follows fn(u); coloured per vertex when vc is given
function ttube(parent, pts, r, color, { fn = () => 1, seg = 48, rad = 12, vc, ol = 0.024 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map((a) => new THREE.Vector3(...a)));
  const g = new THREE.TubeGeometry(curve, seg, r, rad), pa = g.attributes.position, P = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, k = fn(u); curve.getPointAt(u, P);
    for (let j = 0; j <= rad; j++) { const n = i * (rad + 1) + j; pa.setXYZ(n, P.x + (pa.getX(n) - P.x) * k, P.y + (pa.getY(n) - P.y) * k, P.z + (pa.getZ(n) - P.z) * k); }
  }
  let m;
  if (vc) { paint(g, (x, y, z, nx, ny, nz, c, i) => vc(Math.floor(i / (rad + 1)) / seg, (i % (rad + 1)) / rad, x, y, z, nx, ny, nz, c)); m = vpart(parent, g, { ol }); }
  else { m = new THREE.Mesh(g, toon(color)); m.castShadow = true; outline(m, ol); parent.add(m); }
  m.userData.curve = curve; return m;
}
// a group on the surface of an ellipsoid (centre c, radii s) in direction dir, its +z pointing out
const _z = new THREE.Vector3(0, 0, 1);
function onBall(parent, c, s, dir, push = 0) {
  const d = new THREE.Vector3(...dir).normalize();
  const n = new THREE.Vector3(d.x / s[0], d.y / s[1], d.z / s[2]).normalize();
  const g = new THREE.Group(); parent.add(g);
  g.position.set(c[0] + d.x * s[0], c[1] + d.y * s[1], c[2] + d.z * s[2]).addScaledVector(n, push);
  g.quaternion.setFromUnitVectors(_z, n);
  return g;
}
function ovalEye(parent, w, h, { white = '#ffffff', irisLo, pupil = INK, pr = 0.55, ol = 0.3, glint = true, glintC = '#ffffff' } = {}) {
  const g = new THREE.Group(); parent.add(g);
  part(g, G.ballLo, white, { s: [w, h, 0.03], ol, unlit: true });
  if (irisLo) part(g, G.ballLo, irisLo, { p: [0, -h * 0.4, 0.02], s: [w * 0.6, h * 0.35, 0.02], ol: 0, unlit: true });
  if (pupil) part(g, G.ballLo, pupil, { p: [0, -h * 0.05, 0.025], s: [w * pr, h * pr, 0.02], ol: 0, unlit: true });
  if (glint) part(g, G.ballLo, glintC, { p: [-w * 0.25, h * 0.35, 0.035], s: [w * 0.3, w * 0.3, 0.01], ol: 0, unlit: true });
  return g;
}
const FLAME_PTS = smoothShape([[0, 0], [0.26, 0.05], [0.36, 0.22], [0.3, 0.45], [0.2, 0.62], [0.22, 0.8], [0.32, 1.0], [0.1, 0.9], [-0.02, 0.72], [-0.12, 0.62], [-0.16, 0.74], [-0.24, 0.5], [-0.34, 0.3], [-0.28, 0.08]], 5);
const FLAME_O = slab(FLAME_PTS, 0.1), FLAME_I = slab(FLAME_PTS.map(([x, y]) => [x * 0.55, y * 0.5]), 0.02);
function flame(parent, p, s, outer = '#f07a24', inner = '#ffd447') {
  const f = new THREE.Group(); f.position.set(...p); f.scale.setScalar(s); parent.add(f);
  for (const ry of [0, Math.PI / 2]) {
    const q = new THREE.Group(); q.rotation.y = ry; f.add(q);
    part(q, FLAME_O, outer, { ol: 0.2 });
    for (const z of [-0.075, 0.075]) part(q, FLAME_I, inner, { p: [0.01, 0.02, z], ol: 0, unlit: true });
  }
  return f;
}
function inkLine(parent, pts, r = 0.014, color = INK) {
  const path = new THREE.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 6, r, 6), flat(color)); parent.add(m); return m;
}
// a cone spike standing out of a group (its +z out), leaning by tilt toward +y
const spike = (g, color, len, rad, tilt = 0, ol = 0.15) => part(g, G.cone, color, { p: [0, Math.sin(tilt) * len * 0.5, Math.cos(tilt) * len * 0.5 - 0.01], r: [Math.PI / 2 - tilt, 0, 0], s: [rad, len, rad], ol });
// a stubby leg: a ball foot with claws in front
function foot(parent, p, s, color, claw = '#ffffff', n = 3) {
  const g = new THREE.Group(); g.position.set(...p); parent.add(g);
  part(g, G.ball, color, { s, ol: 0.1 });
  for (let i = 0; i < n; i++) part(g, G.cone, claw, { p: [(i - (n - 1) / 2) * s[0] * 0.55, -s[1] * 0.45, s[2] * 0.92], r: [Math.PI / 2, 0, 0], s: [s[0] * 0.2, s[2] * 0.35, s[0] * 0.2], ol: 0.3 });
  return g;
}
const starG = slab(smoothShape([[0, 0.1], [0.025, 0.025], [0.1, 0], [0.025, -0.025], [0, -0.1], [-0.025, -0.025], [-0.1, 0], [-0.025, 0.025]], 2), 0.01);
const boltPts = (h = 1) => [[0.02, 0.5], [0.16, 0.5], [0.06, 0.12], [0.18, 0.12], [-0.1, -0.5], [0.0, -0.06], [-0.12, -0.06]].map(([x, y]) => [x * h, y * h]);

const D = {};

D.cinder_drakelet = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#d65a48', DARK = '#6e2a26';
  part(body, G.ball, RED, { p: [0, 0.42, -0.1], s: [0.55, 0.4, 0.58], ol: 0.06 });
  part(body, G.ball, '#f2e2d4', { p: [0, 0.26, 0.28], s: [0.34, 0.17, 0.26], ol: 0.1 });
  const head = new THREE.Group(); head.position.set(0, 0.82, 0.2); body.add(head);
  part(head, G.ball, RED, { s: [0.5, 0.42, 0.42], ol: 0.06 });
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.19, 0.02, 0.385); g.rotation.y = s * 0.4; head.add(g);
    return ovalEye(g, 0.085, 0.14, { white: '#e9b46a', pupil: null, glint: false, ol: 0.3 });
  });
  for (const s of [-1, 1]) arc(head, 0.03, 0.009, Math.PI, { p: [s * 0.03, -0.12, 0.415], rz: Math.PI });
  // big horns and spiky cheeks
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(s * 0.22, 0.3, 0.02); h.rotation.set(-0.1, 0, -s * 0.18); head.add(h);
    part(h, G.cone, DARK, { p: [0, 0.24, 0], s: [0.11, 0.52, 0.11], ol: 0.1 });
    part(h, G.cone, '#a84a3c', { p: [0, 0.14, 0.05], s: [0.045, 0.28, 0.05], ol: 0, unlit: true });
    for (const [y, a] of [[0.1, 1.3], [-0.08, 1.6]]) part(head, G.cone, DARK, { p: [s * 0.5, y, -0.05], r: [0, 0, -s * a], s: [0.06, 0.18, 0.06], ol: 0.15 });
  }
  // the spiky ridge down its back
  for (let i = 0; i < 5; i++) part(body, G.cone, DARK, { p: [0, 0.8 - i * 0.07, -0.2 - i * 0.14], r: [-0.5 - i * 0.2, 0, 0], s: [0.07, 0.16, 0.07], ol: 0.15 });
  for (const [x, z] of [[-0.32, 0.22], [0.32, 0.22], [-0.34, -0.38], [0.34, -0.38]]) foot(body, [x, 0.11, z], [0.14, 0.11, 0.15], RED);
  // the tail and the flame on its tip
  const tail = new THREE.Group(); tail.position.set(0.2, 0.32, -0.5); body.add(tail);
  ttube(tail, [[0, 0, 0.1], [0.3, -0.05, -0.15], [0.62, 0.08, -0.15], [0.78, 0.32, -0.05]], 0.13, RED, { fn: (u) => 1 - 0.6 * u });
  const tflame = flame(tail, [0.8, 0.34, -0.05], 0.4);
  // a puff of fire it lets slip now and then
  const puff = flame(head, [0, -0.12, 0.55], 0.25); puff.rotation.x = Math.PI / 2;
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.1, bob: 0.07 });
    tail.rotation.y = Math.sin(t * 3) * 0.25;
    const k = 1 + 0.2 * Math.sin(t * 13); tflame.scale.set(0.4 * (2 - k), 0.4 * k, 0.4);
    const ph = t % 3.5; puff.visible = ph < 0.6; puff.scale.setScalar(0.1 + ph * 0.5);
    head.rotation.x = ph < 0.6 ? -0.12 : 0;
    blink(t, eyes, 3.2, 0.5);
  } };
};

D.tide_serpentling = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#3ea8dc', WH = '#f2f8fc', CX = 0.12, CY = 0.68;
  // the body curled into a wheel facing us: down from the neck, round the bottom, the tail spiralling in at the front
  const pts = [[-0.3, 1.12, 0.12], [-0.36, 0.95, 0.06]];
  for (let i = 0; i <= 18; i++) { const u = i / 18, a = Math.PI * (0.92 + u * 1.75), r = 0.5 - u * 0.3; pts.push([CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.max(0, u - 0.55) * 0.5]); }
  const coil = ttube(body, pts, 0.2, BLUE, { seg: 110, rad: 14, fn: (u) => (u < 0.12 ? 0.65 + u * 2.9 : 1 - Math.max(0, u - 0.45) * 1.6),
    vc: (u, v, x, y, z, nx, ny, nz, c) => { const dx = x - CX, dy = y - CY, d = Math.hypot(dx, dy) || 1; c.set((dx * nx + dy * ny) / d < -0.45 && u > 0.1 ? WH : BLUE); } });
  // white frill fins round the outside of the wheel
  const finG = slab(smoothShape([[0, 0], [0.05, 0.14], [0.11, 0.07], [0.17, 0.2], [0.24, 0.06], [0.3, 0]], 3), 0.03);
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * (1.0 + i * 0.14), r = 0.5 - 0.3 * (a / Math.PI - 0.92) / 1.75;
    const g = new THREE.Group(); g.position.set(CX + Math.cos(a) * (r + 0.13), CY + Math.sin(a) * (r + 0.13), -0.02); g.rotation.z = a - Math.PI / 2 + 0.3; body.add(g);
    part(g, finG, WH, { p: [-0.15, 0, 0], ol: 0.1 });
  }
  // the head on top, a horn and white crest fins
  const head = new THREE.Group(); head.position.set(-0.28, 1.22, 0.16); head.scale.setScalar(1.3); body.add(head);
  part(head, G.ball, BLUE, { s: [0.21, 0.19, 0.21], ol: 0.06 });
  part(head, G.ball, BLUE, { p: [0.0, -0.07, 0.15], s: [0.13, 0.1, 0.13], ol: 0.1 });
  part(head, G.ball, WH, { p: [0, -0.12, 0.14], s: [0.1, 0.04, 0.1], ol: 0, unlit: true });
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.1, 0.02, 0.18); g.rotation.y = s * 0.45; head.add(g); return ovalEye(g, 0.045, 0.06, { white: INK, pupil: null, ol: 0 }); });
  part(head, G.cone, WH, { p: [0, 0.22, 0.05], r: [-0.2, 0, 0], s: [0.04, 0.14, 0.04], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.ballLo, WH, { p: [s * 0.05, 0.12, 0.17], s: [0.02, 0.025, 0.01], ol: 0, unlit: true });
  const crestG = slab(smoothShape([[0, 0], [0.05, 0.12], [0.1, 0.06], [0.16, 0.2], [0.2, 0.04], [0.28, 0.14], [0.32, -0.02]], 3), 0.025);
  const crests = [-1, 1].map((s) => { const c = new THREE.Group(); c.position.set(s * 0.15, 0.05, -0.06); c.rotation.set(0, s > 0 ? 0.4 : Math.PI - 0.4, 0.5); head.add(c); part(c, crestG, WH, { ol: 0.1 }); return c; });
  { const c = new THREE.Group(); c.position.set(0, 0.14, -0.1); c.rotation.set(0, Math.PI / 2, 0.7); head.add(c); part(c, crestG, WH, { s: [1.3, 1.3, 1], ol: 0.1 }); }
  // the splash it rises from
  part(root, G.cyl, '#8fd2ee', { p: [0, 0.01, 0.05], s: [0.9, 0.02, 0.6], ol: 0.05 });
  const drops = [];
  for (let i = 0; i < 7; i++) { const a = Math.PI * (0.05 + i / 6 * 0.9); const f = flame(root, [CX + Math.cos(a) * 0.75 - 0.1, 0.02, 0.25 - Math.sin(a) * 0.1], 0.3, i % 2 ? '#7cc8ea' : '#a8dcf2', '#e4f6fc'); f.rotation.set(0.2, 0, Math.cos(a) * -0.9); drops.push(f); }
  return { root, update(t, moving) {
    body.position.y = Math.sin(t * 2.2) * 0.03 + (moving ? Math.abs(Math.sin(t * 3)) * 0.06 : 0);
    head.rotation.z = Math.sin(t * 1.8) * 0.12; head.rotation.x = Math.sin(t * 2.2 + 1) * 0.08;
    body.rotation.z = moving ? Math.sin(t * 3) * 0.06 : Math.sin(t * 1.2) * 0.02;
    crests.forEach((c, i) => { c.rotation.z = 0.5 + Math.sin(t * 4 + i) * 0.15; });
    drops.forEach((g, i) => { const k = 0.6 + 0.5 * Math.abs(Math.sin(t * (moving ? 5 : 2.5) + i * 1.3)); g.scale.set(0.3, 0.3 * k, 0.3); });
    blink(t, eyes, 3.4, 0.7);
  } };
};

D.grove_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GR = '#8eb064', C = [0, 0.55, -0.05], S = [0.78, 0.55, 0.72];
  part(body, G.ball, GR, { p: C, s: S, ol: 0.06 });
  part(body, G.ball, '#efe2b8', { p: [0, 0.4, 0.36], s: [0.52, 0.3, 0.34], ol: 0 });
  const eyes = [-1, 1].map((s) => { const g = onBall(body, C, S, [s * 0.36, 0.28, 0.9]); return ovalEye(g, 0.06, 0.075, { white: INK, pupil: null, ol: 0 }); });
  for (const s of [-1, 1]) part(onBall(body, C, S, [s * 0.5, 0.15, 0.85]), G.ballLo, '#e8a090', { s: [0.05, 0.03, 0.01], ol: 0, unlit: true });
  // bark plates over its back, leaves sprouting among them, mossy horns
  const PL = new RoundedBoxGeometry(1, 1, 1, 2, 0.2);
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, el = 0.2 + (i % 5) * 0.16, d = [Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el) * 0.9 - 0.25];
    if (d[2] > 0.45 && d[1] < 0.6) continue;
    const g = onBall(body, C, S, d); g.rotateZ(a);
    part(g, PL, i % 3 ? '#9a6848' : '#b07a54', { s: [0.22, 0.16, 0.06], ol: 0.1 });
  }
  const leafG = slab(smoothShape([[0, 0], [0.09, 0.08], [0.12, 0.22], [0.0, 0.36], [-0.12, 0.22], [-0.09, 0.08]], 6), 0.025);
  const leaves = new THREE.Group(); body.add(leaves);
  for (let i = 0; i < 18; i++) {
    const x = ((i * 0.618) % 1) * 1.1 - 0.55, z = ((i * 0.382 + 0.1) % 1) * 0.85 - 0.6;
    const y = C[1] + S[1] * Math.sqrt(Math.max(0, 1 - (x / S[0]) ** 2 - ((z - C[2]) / S[2]) ** 2)) - 0.06;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = i * 2.3; leaves.add(g);
    part(g, leafG, i % 3 ? '#86bc5c' : '#a8d07a', { r: [-0.35 - (i % 3) * 0.2, 0, (i % 2 ? 1 : -1) * 0.4], s: [1.4, 1.4, 1.4], ol: 0.05 });
  }
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(s * 0.34, 0.98, 0.25); h.rotation.set(-0.2, 0, -s * 0.45); body.add(h);
    ttube(h, [[0, -0.05, 0], [s * 0.04, 0.18, 0], [s * 0.14, 0.4, -0.05]], 0.11, '#8a5a3a', { fn: (u) => 1 - 0.85 * u });
    part(h, G.ballLo, '#7aa050', { p: [0, 0.03, 0.02], s: [0.09, 0.05, 0.09], ol: 0.2 });
  }
  const feet = [[-0.45, 0.3], [0.45, 0.3], [-0.48, -0.4], [0.48, -0.4]].map(([x, z]) => foot(body, [x, 0.1, z], [0.17, 0.12, 0.17], GR, '#efe2b8'));
  ttube(body, [[0, 0.35, -0.6], [0.1, 0.22, -0.9], [0.3, 0.12, -1.05]], 0.14, GR, { fn: (u) => 1 - 0.8 * u });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.5, roll: 0.06, bob: 0.04 });
    const s = moving ? Math.sin(t * Math.PI * 1.5) * 0.08 : 0;
    feet[0].position.z = 0.3 + s; feet[3].position.z = -0.4 + s; feet[1].position.z = 0.3 - s; feet[2].position.z = -0.4 - s;
    leaves.rotation.z = Math.sin(t * 2.6) * 0.02; leaves.position.y = Math.sin(t * 5) * 0.005;
    blink(t, eyes, 4, 1.2);
  } };
};

D.steelwing = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#eceef2', GREY = '#9aa1ad', GOLD = '#dcb456';
  // legs, torso and chest armour
  const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.15, 0.3, 0); body.add(l); part(l, G.cap, WH, { p: [0, -0.1, 0], s: [0.2, 0.18, 0.2], ol: 0.1 }); part(l, G.ball, GREY, { p: [0, -0.24, 0.06], s: [0.12, 0.07, 0.16], ol: 0.1 }); part(l, G.cone, GOLD, { p: [0, -0.06, 0.1], r: [1.3, 0, 0], s: [0.05, 0.14, 0.05], ol: 0.2 }); return l; });
  part(body, G.ball, WH, { p: [0, 0.55, 0], s: [0.3, 0.3, 0.26], ol: 0.06 });
  part(body, slab([[-0.18, 0.12], [0.18, 0.12], [0.12, -0.05], [0, -0.17], [-0.12, -0.05]], 0.04), GOLD, { p: [0, 0.6, 0.25], r: [-0.2, 0, 0], ol: 0.1 });
  part(body, slab([[-0.12, 0.06], [0.12, 0.06], [0, -0.1]], 0.03), GREY, { p: [0, 0.4, 0.25], r: [0.1, 0, 0], ol: 0.1 });
  for (const s of [-1, 1]) { part(body, G.ball, GREY, { p: [s * 0.27, 0.68, 0.05], s: [0.13, 0.1, 0.13], ol: 0.1 }); part(body, G.cap, WH, { p: [s * 0.3, 0.5, 0.12], r: [0.3, 0, s * 0.3], s: [0.09, 0.1, 0.09], ol: 0.1 }); part(body, G.cyl, GOLD, { p: [s * 0.32, 0.45, 0.15], r: [0.3, 0, s * 0.3], s: [0.06, 0.05, 0.06], ol: 0.2 }); }
  // the helmeted head
  const head = new THREE.Group(); head.position.set(0, 1.05, 0.05); body.add(head);
  part(head, G.ball, WH, { s: [0.38, 0.35, 0.35], ol: 0.06 });
  part(head, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.42), '#dcc27a', { p: [0, 0.03, 0], s: [0.4, 0.37, 0.37], ol: 0.06 });
  part(head, G.cyl, GOLD, { p: [0, 0.3, 0.06], r: [0.15, 0, 0], s: [0.09, 0.08, 0.2], ol: 0.1 });
  part(head, slab([[-0.2, 0], [0.2, 0], [0.24, 0.06], [0.06, 0.08], [0, 0.16], [-0.06, 0.08], [-0.24, 0.06]], 0.04), GOLD, { p: [0, 0.12, 0.32], r: [-0.4, 0, 0], ol: 0.1 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.26, 0.32, -0.04], r: [-0.15, 0, -s * 0.45], s: [0.08, 0.3, 0.06], ol: 0.15 });
    part(head, G.cone, GREY, { p: [s * 0.36, 0.08, -0.08], r: [0, 0, -s * 1.3], s: [0.06, 0.2, 0.05], ol: 0.15 });
    for (const y of [0.18, 0.06]) part(head, G.ballLo, '#6a707a', { p: [s * 0.24, y, 0.27], s: [0.022, 0.022, 0.015], ol: 0, unlit: true });
  }
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.14, -0.01, 0.31); g.rotation.y = s * 0.35; head.add(g); return ovalEye(g, 0.085, 0.12, { white: INK, pupil: null, ol: 0, glintC: '#f2d44a' }); });
  // the metal muzzle guard
  part(head, G.ball, GREY, { p: [0, -0.2, 0.24], s: [0.2, 0.1, 0.13], ol: 0.1 });
  part(head, G.cyl, GOLD, { p: [0, -0.13, 0.3], r: [Math.PI / 2 - 0.3, 0, Math.PI / 2], s: [0.012, 0.32, 0.012], ol: 0 });
  // blade wings: a grey arm bone, a membrane, gold blades
  const memG = slab(smoothShape([[0, 0.05], [0.4, 0.3], [0.7, 0.32], [0.62, 0.05], [0.5, -0.12], [0.3, -0.05], [0.12, -0.15]], 5), 0.03);
  const bladeG = slab([[0, 0], [0.06, 0.02], [0.03, -0.42], [-0.03, -0.1]], 0.04);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.26, 0.75, -0.12); body.add(w);
    const inner = new THREE.Group(); inner.scale.set(s * 1.3, 1.3, 1); w.add(inner);
    part(inner, memG, '#a8aeb8', { ol: 0.05 });
    ttube(inner, [[0, 0.05, 0], [0.35, 0.3, 0], [0.7, 0.34, 0]], 0.035, GREY);
    for (const [x, y, r, k] of [[0.7, 0.32, 0.35, 1.25], [0.52, 0.22, 0.2, 1.05], [0.32, 0.12, 0.05, 0.9]]) part(inner, bladeG, GOLD, { p: [x, y, 0.02], r: [0, 0, r], s: [k, k, 1], ol: 0.1 });
    part(inner, G.cone, GOLD, { p: [0.75, 0.42, 0], r: [0, 0, -0.5], s: [0.05, 0.16, 0.04], ol: 0.2 });
    return w;
  });
  // a spiked tail behind
  const tail = ttube(body, [[0, 0.4, -0.15], [0.1, 0.22, -0.45], [0.35, 0.12, -0.6], [0.55, 0.15, -0.55]], 0.09, GREY, { fn: (u) => 1 - 0.75 * u });
  for (let i = 0; i < 3; i++) part(body, G.cone, GOLD, { p: [0.1 + i * 0.15, 0.33 - i * 0.07, -0.38 - i * 0.1], r: [-0.9, 0, -0.4], s: [0.04, 0.12, 0.04], ol: 0.2 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    const f = Math.sin(t * (moving ? 6 : 2.5));
    wings[0].rotation.set(0, 0.35 + f * 0.25, -0.1 + f * 0.15); wings[1].rotation.set(0, -0.35 - f * 0.25, 0.1 - f * 0.15);
    head.rotation.z = moving ? s * 0.06 : Math.sin(t * 1.1) * 0.04;
    blink(t, eyes, 3.6, 0.3);
  } };
};

D.gale_wyrm = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#f4fbfd', CY = '#36bfcf';
  const fly = new THREE.Group(); body.add(fly);
  // the long white body looping round itself, striped in cyan
  ttube(fly, [[-0.02, 1.2, 0.36], [0, 1.02, 0.3], [0.38, 0.88, 0.28], [0.48, 0.6, 0.12], [0.25, 0.4, -0.05], [-0.15, 0.42, 0.0], [-0.45, 0.6, 0.05], [-0.4, 0.88, -0.12], [-0.05, 1.0, -0.3], [0.4, 1.08, -0.3], [0.7, 1.3, -0.1], [0.82, 1.55, 0.05]], 0.2, WH, {
    seg: 120, rad: 16, fn: (u) => (u < 0.08 ? 0.55 + u * 5.6 : 1 - 0.85 * Math.max(0, u - 0.45) / 0.55),
    vc: (u, v, x, y, z, nx, ny, nz, c) => { const w = (v * 3 + u * 2) % 1; c.set(w < 0.24 ? CY : w < 0.34 ? '#9ee2ea' : WH); } });
  // the feathered tail tip
  const featherG = slab(smoothShape([[0, 0], [0.08, 0.12], [0.06, 0.32], [0, 0.42], [-0.05, 0.3], [-0.06, 0.12]], 5), 0.025);
  for (const [r, k] of [[-0.5, 1], [0.1, 1.2], [0.7, 0.9]]) part(fly, featherG, k > 1 ? '#a8e6ee' : WH, { p: [0.82, 1.52, 0.05], r: [0, 0, r - 0.6], s: [k, k, 1], ol: 0.1 });
  // the head with a feathery crest
  const head = new THREE.Group(); head.position.set(0, 1.28, 0.42); head.scale.setScalar(1.3); fly.add(head);
  part(head, G.ball, WH, { s: [0.18, 0.16, 0.17], ol: 0.06 });
  part(head, G.ball, WH, { p: [0, -0.05, 0.12], s: [0.1, 0.08, 0.1], ol: 0.1 });
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.085, 0.02, 0.15); g.rotation.y = s * 0.45; head.add(g); return ovalEye(g, 0.045, 0.055, { white: '#1d4f68', irisLo: CY, pupil: null, ol: 0 }); });
  for (const [x, r, k] of [[-0.08, 0.5, 0.8], [0, 0, 1], [0.08, -0.5, 0.8]]) part(head, featherG, x === 0 ? '#bdeef2' : WH, { p: [x, 0.12, -0.04], r: [-0.4, 0, r], s: [k * 0.8, k * 0.8, 1], ol: 0.1 });
  for (const s of [-1, 1]) part(head, featherG, WH, { p: [s * 0.15, 0.02, -0.05], r: [0, 0, -s * 1.5], s: [0.5, 0.5, 1], ol: 0.1 });
  // little feather wings
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.3, 1.0, 0.22); fly.add(w); for (const [r, k] of [[0.3, 1], [0.8, 0.85], [1.2, 0.7]]) part(w, featherG, '#e4f7fa', { r: [0, 0, -s * r], s: [k, k, 1], ol: 0.1 }); return w; });
  // the cloud it rides on and wisps drifting round
  const clouds = new THREE.Group(); root.add(clouds);
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(clouds, G.ball, i % 3 ? '#e8f7fa' : '#bfe9f0', { p: [Math.cos(a) * 0.6, 0.14 + (i % 2) * 0.05, Math.sin(a) * 0.5], s: [0.2, 0.14, 0.18], ol: 0.06 }); }
  const wisps = [[-0.75, 1.05, 0.1], [0.75, 0.75, 0.3]].map(([x, y, z]) => { const g = new THREE.Group(); g.position.set(x, y, z); root.add(g); for (let k = 0; k < 3; k++) part(g, G.ball, '#dff4f8', { p: [k * 0.12 - 0.12, Math.sin(k) * 0.03, 0], s: [0.1, 0.08, 0.08], ol: 0.1 }); return g; });
  return { root, update(t, moving) {
    fly.position.y = 0.06 + Math.sin(t * 2) * 0.06;
    fly.rotation.z = Math.sin(t * 1.3) * 0.05; fly.rotation.x = moving ? 0.08 : 0;
    const f = Math.sin(t * (moving ? 9 : 5)); wings[0].rotation.y = 0.4 + f * 0.4; wings[1].rotation.y = -0.4 - f * 0.4;
    clouds.rotation.y = t * 0.4;
    wisps.forEach((g, i) => { g.position.x = (i ? 0.75 : -0.75) + Math.sin(t * 0.8 + i * 2) * 0.12; });
    head.rotation.y = Math.sin(t * 0.9) * 0.15;
    blink(t, eyes, 3.3, 1.5);
  } };
};

D.blaze_wyvern = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const OR = '#e8823c', CREAM = '#f4dcb4', BLK = '#2a1c18';
  const tiger = (x, y, z, nx, ny, nz, c) => { if (z > 0.55 && Math.abs(x) < 0.6) c.set(CREAM); else c.set(Math.sin(y * 11 + Math.abs(x) * 3 + z * 2) > 0.62 && Math.abs(x) > 0.25 ? BLK : OR); };
  const ball = paintBall(tiger);
  vpart(body, ball, { p: [0, 0.52, 0], s: [0.4, 0.46, 0.36] });
  for (const s of [-1, 1]) {
    vpart(body, ball, { p: [s * 0.28, 0.25, 0.04], s: [0.17, 0.22, 0.22] });
    foot(body, [s * 0.3, 0.06, 0.16], [0.1, 0.06, 0.12], OR, BLK);
  }
  // the head thrown back in a roar
  const neck = new THREE.Group(); neck.position.set(0, 0.88, 0.06); body.add(neck);
  vpart(neck, ball, { p: [0, 0.08, 0.04], s: [0.2, 0.22, 0.19] });
  const head = new THREE.Group(); head.position.set(0, 0.28, 0.06); head.rotation.x = -0.8; head.scale.setScalar(1.3); neck.add(head);
  vpart(head, ball, { p: [0, 0.07, -0.04], s: [0.2, 0.17, 0.18] });
  vpart(head, ball, { p: [0, 0.05, 0.14], s: [0.16, 0.1, 0.26] });
  part(head, G.ball, '#5a1820', { p: [0, -0.02, 0.1], s: [0.13, 0.05, 0.22], ol: 0, unlit: true });
  for (const x of [-0.1, 0.1]) part(head, G.cone, '#ffffff', { p: [x, -0.04, 0.3], r: [Math.PI, 0, 0], s: [0.025, 0.07, 0.025], ol: 0.3 });
  const jaw = new THREE.Group(); jaw.position.set(0, -0.02, -0.04); head.add(jaw);
  part(jaw, G.ball, CREAM, { p: [0, -0.05, 0.16], s: [0.14, 0.06, 0.24], ol: 0.1 });
  part(jaw, G.ball, '#e87888', { p: [0, -0.01, 0.14], s: [0.09, 0.03, 0.16], ol: 0, unlit: true });
  for (const x of [-0.08, 0.08]) part(jaw, G.cone, '#ffffff', { p: [x, 0.02, 0.32], s: [0.022, 0.06, 0.022], ol: 0.3 });
  for (const s of [-1, 1]) {
    part(head, G.ballLo, BLK, { p: [s * 0.15, 0.1, 0.06], r: [0, s * 0.6, s * 0.4], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
    part(head, G.cone, OR, { p: [s * 0.14, 0.14, -0.1], r: [-1.2, 0, -s * 0.5], s: [0.05, 0.2, 0.05], ol: 0.15 });
    part(head, G.cone, OR, { p: [s * 0.2, 0.0, -0.08], r: [-1.3, 0, -s * 1.0], s: [0.04, 0.16, 0.04], ol: 0.15 });
  }
  // burning wings: dark bone arms holding sheets of flame
  const fireG = slab(smoothShape([[0, 0], [0.3, 0.3], [0.62, 0.62], [0.98, 0.92], [0.82, 0.6], [0.98, 0.5], [0.72, 0.36], [0.86, 0.18], [0.56, 0.12], [0.6, -0.1], [0.34, -0.04], [0.26, -0.24], [0.1, -0.1]], 4), 0.04);
  const fireI = slab(smoothShape([[0.08, 0], [0.3, 0.2], [0.55, 0.42], [0.62, 0.3], [0.5, 0.18], [0.42, 0.02], [0.25, 0.0], [0.18, -0.1]], 4), 0.02);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.26, 0.82, -0.12); body.add(w);
    const inner = new THREE.Group(); inner.scale.x = s; w.add(inner);
    part(inner, fireG, '#f0802a', { ol: 0.05 });
    const hot = part(inner, fireI, '#f8cc48', { p: [0, 0, 0.035], ol: 0, unlit: true });
    ttube(inner, [[0, 0, 0.03], [0.35, 0.32, 0.03], [0.98, 0.92, 0.03]], 0.025, BLK);
    for (const [x, y] of [[0.84, 0.18], [0.56, 0.12]]) ttube(inner, [[0.32, 0.29, 0.03], [x, y, 0.03]], 0.02, BLK, { fn: (u) => 1 - 0.6 * u });
    w.userData.hot = hot; return w;
  });
  // embers flying off the wings
  const embers = []; for (let i = 0; i < 6; i++) embers.push(part(root, G.ballLo, i % 2 ? '#f8b030' : '#e8582a', { s: [0.025, 0.025, 0.025], ol: 0 }));
  const tail = ttube(body, [[0, 0.3, -0.2], [0.2, 0.12, -0.5], [0.55, 0.06, -0.65], [0.85, 0.1, -0.6]], 0.12, OR, { fn: (u) => 1 - 0.8 * u, vc: (u, v, x, y, z, nx, ny, nz, c) => c.set(Math.sin(u * 30) > 0.6 && ny > -0.3 ? BLK : OR) });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.07, bob: 0.06 });
    const f = Math.sin(t * (moving ? 6 : 3));
    wings[0].rotation.set(0, 0.3 + f * 0.35, 0.1 + f * 0.12); wings[1].rotation.set(0, -0.3 - f * 0.35, -0.1 - f * 0.12);
    wings.forEach((w, i) => { const k = 1 + 0.15 * Math.sin(t * 14 + i * 2); w.userData.hot.scale.set(k, k, 1); });
    const roar = (t % 4) < 1.6; jaw.rotation.x = roar ? 0.85 + Math.sin(t * 30) * 0.05 : 0.3; head.rotation.x = roar ? -0.85 : -0.5;
    embers.forEach((m, i) => { const ph = (t * 0.6 + i / 6) % 1, s = i % 2 ? 1 : -1; m.position.set(s * (0.6 + ph * 0.5 + i * 0.05), 1.0 + ph * 0.7, -0.15 + Math.sin(i * 3) * 0.2); m.visible = ph < 0.85; });
    tail.rotation.y = Math.sin(t * 2.5) * 0.12;
  } };
};

D.frost_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BL = '#a2bfe6', C = [0, 0.5, 0.05], S = [0.62, 0.5, 0.6];
  vpart(body, paintBall((x, y, z, nx, ny, nz, c) => mixC(c, '#c6dcf6', BL, (y + 0.7) * 1.5)), { p: C, s: S });
  ttube(body, [[0.1, 0.35, -0.35], [0.45, 0.22, -0.6], [0.85, 0.12, -0.7], [1.2, 0.1, -0.62]], 0.24, BL, { fn: (u) => 1 - 0.88 * u });
  // the snowcap and eyes
  for (const [x, z, r] of [[-0.12, 0.2, 0.13], [0.06, 0.24, 0.1], [0.2, 0.12, 0.08], [-0.02, 0.08, 0.11]]) part(body, G.ball, '#ffffff', { p: [x, 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - (x / 0.62) ** 2 - ((z - 0.05) / 0.6) ** 2)) - 0.02, z], s: [r, r * 0.55, r], ol: 0.2 });
  const eyes = [-1, 1].map((s) => ovalEye(onBall(body, C, S, [s * 0.38, 0.22, 0.9]), 0.06, 0.09, { white: '#24345e', irisLo: '#6a8ad0', pupil: null, ol: 0 }));
  arc(onBall(body, C, S, [0, 0.0, 1]), 0.05, 0.01, Math.PI, { p: [0, 0, 0.01], rz: Math.PI });
  // icicle spikes down the back and tail
  const OCT = new THREE.OctahedronGeometry(1, 0);
  const spikes = [[-0.3, 0.92, -0.1, 0.2, 0.4], [0.05, 0.98, -0.25, 0.24, 0.2], [0.35, 0.9, -0.35, 0.26, -0.2], [0.55, 0.72, -0.48, 0.22, -0.5], [0.68, 0.48, -0.6, 0.18, -0.7], [0.9, 0.3, -0.7, 0.13, -0.9], [1.1, 0.22, -0.66, 0.09, -1.0]];
  for (const [x, y, z, s, r] of spikes) { part(body, OCT, '#d2ecfa', { p: [x, y, z], r: [0, 0.3, r], s: [s * 0.8, s * 1.9, s * 0.14], ol: 0.1 }); part(body, OCT, '#8fd0f0', { p: [x, y - s * 0.2, z], r: [0, 0.3, r], s: [s * 0.42, s * 1.2, s * 0.16], ol: 0, unlit: true }); }
  part(body, OCT, '#d2ecfa', { p: [-0.5, 0.62, -0.25], r: [0, 0.3, 0.9], s: [0.06, 0.16, 0.04], ol: 0.1 });
  // flippers in front
  const fl = [-1, 1].map((s) => part(body, G.ball, BL, { p: [s * 0.52, 0.08, 0.3], r: [0, s * 0.5, 0], s: [0.18, 0.07, 0.12], ol: 0.1 }));
  // snowflakes and frosty breath
  const flakes = []; for (let i = 0; i < 5; i++) flakes.push(part(root, starG, '#ffffff', { ol: 0.2 }));
  const puffs = []; for (let i = 0; i < 3; i++) puffs.push(part(root, G.ballLo, '#eef8fc', { ol: 0.2 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.08, bob: 0.05 });
    fl[0].rotation.x = moving ? Math.sin(t * 6) * 0.4 : 0; fl[1].rotation.x = moving ? -Math.sin(t * 6) * 0.4 : 0;
    flakes.forEach((m, i) => { const ph = (t * 0.18 + i / 5) % 1; m.position.set(Math.sin(i * 2.4) * 1.0 + Math.sin(t + i) * 0.08, 1.7 - ph * 1.7, Math.cos(i * 2.4) * 0.6); m.rotation.z = t + i; m.scale.setScalar(0.7 + (i % 2) * 0.4); });
    puffs.forEach((m, i) => { const ph = (t * 0.5 + i / 3) % 1; m.visible = (t % 4) < 2; m.position.set(Math.sin(i * 2 + t) * 0.05, 0.42 + ph * 0.12, 0.75 + ph * 0.6); m.scale.setScalar(0.015 + ph * 0.04); });
    blink(t, eyes, 3.5, 0.8);
  } };
};

D.dune_lizard = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TAN = '#c48c5c', CREAM = '#f2dcb8', BRN = '#9a6438';
  vpart(body, paintBall((x, y, z, nx, ny, nz, c) => { if (z > 0.35 && y < 0.5) c.set(CREAM); else c.set(Math.sin(x * 14) * Math.sin(z * 12 + y * 5) > 0.55 ? '#b07a4c' : TAN); }), { p: [0, 0.42, -0.08], s: [0.5, 0.4, 0.58] });
  part(root, G.cyl, '#d8c8a8', { p: [0, 0.01, 0], s: [0.95, 0.02, 0.9], ol: 0.05 });
  // the head with its zigzag grin and curved horns
  const head = new THREE.Group(); head.position.set(0, 0.8, 0.3); body.add(head);
  vpart(head, paintBall((x, y, z, nx, ny, nz, c) => { c.set(y < -0.35 && z > 0.2 ? CREAM : TAN); }), { s: [0.36, 0.28, 0.3] });
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.13, 0.05, 0.27); g.rotation.y = s * 0.35; head.add(g); return ovalEye(g, 0.05, 0.075, { white: INK, pupil: null, ol: 0 }); });
  inkLine(head, [[-0.12, -0.08, 0.27], [-0.07, -0.04, 0.285], [-0.03, -0.09, 0.295], [0.01, -0.04, 0.3], [0.05, -0.09, 0.295], [0.09, -0.04, 0.285], [0.13, -0.08, 0.27]], 0.011);
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(s * 0.26, 0.12, -0.02); head.add(h);
    ttube(h, [[0, -0.05, 0], [s * 0.14, 0.08, -0.02], [s * 0.16, 0.28, 0.0], [s * 0.06, 0.42, 0.06]], 0.08, BRN, { fn: (u) => 1 - 0.88 * u });
  }
  for (const x of [-0.12, 0, 0.12]) part(head, G.cone, '#ffffff', { p: [x, 0.27, -0.08], r: [-0.5, 0, -x * 2], s: [0.03, 0.08, 0.03], ol: 0.3 });
  // the neck frill it snaps open when startled
  const frill = new THREE.Group(); frill.position.set(0, 0.75, 0.12); body.add(frill);
  const fanPts = []; for (let i = 0; i <= 18; i++) { const a = Math.PI * (0.05 + 0.9 * i / 18), r = i % 2 ? 0.5 : 0.42; fanPts.push([Math.cos(a) * r, Math.sin(a) * r - 0.1]); } fanPts.push([0.1, -0.12], [-0.1, -0.12]);
  part(frill, slab(fanPts.map(([x, y]) => [x * 1.3, y]), 0.03), '#d9a06a', { ol: 0.05 });
  for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); part(frill, G.cone, '#ffffff', { p: [Math.cos(a) * 0.6, Math.sin(a) * 0.46 - 0.08, 0.0], r: [0, 0, a - Math.PI / 2], s: [0.035, 0.12, 0.03], ol: 0.2 }); }
  for (const [x, y] of [[-0.35, 0.15], [0.35, 0.15], [-0.18, 0.3], [0.18, 0.3]]) part(frill, G.ballLo, BRN, { p: [x, y, 0.025], s: [0.04, 0.04, 0.01], ol: 0, unlit: true });
  // white back spikes, a spiky tail, stubby legs
  for (let i = 0; i < 5; i++) part(body, G.cone, '#ffffff', { p: [0, 0.8 - i * 0.03, -0.12 - i * 0.14], r: [-0.7 - i * 0.15, 0, 0], s: [0.04, 0.11, 0.04], ol: 0.2 });
  const tail = new THREE.Group(); tail.position.set(0.15, 0.3, -0.55); body.add(tail);
  const tm = ttube(tail, [[0, 0, 0.1], [0.3, -0.08, -0.15], [0.62, 0.05, -0.2], [0.78, 0.35, -0.1]], 0.13, TAN, { fn: (u) => 1 - 0.85 * u });
  const tc = tm.userData.curve, P = new THREE.Vector3();
  for (let i = 1; i < 6; i++) { tc.getPointAt(i / 6.5, P); part(tail, G.cone, '#ffffff', { p: [P.x, P.y + 0.12 - i * 0.015, P.z], r: [0, 0, -0.3], s: [0.035, 0.1, 0.035], ol: 0.2 }); }
  const feet = [[-0.35, 0.2], [0.35, 0.2], [-0.38, -0.38], [0.38, -0.38]].map(([x, z]) => foot(body, [x, 0.1, z], [0.13, 0.1, 0.15], TAN));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.6, roll: 0.08, bob: 0.05 });
    const s = moving ? Math.sin(t * Math.PI * 2.6) * 0.08 : 0;
    feet[0].position.z = 0.2 + s; feet[3].position.z = -0.38 + s; feet[1].position.z = 0.2 - s; feet[2].position.z = -0.38 - s;
    // every five seconds it gets a fright and fans the frill wide
    const ph = t % 5, open = ph < 1.4 ? Math.min(1, ph * 6) * Math.min(1, (1.4 - ph) * 4) : 0;
    frill.scale.set(0.75 + 0.45 * open, 0.75 + 0.45 * open, 1); frill.rotation.x = -0.25 + open * 0.2;
    head.position.y = 0.8 + open * 0.04;
    tail.rotation.y = Math.sin(t * 3) * 0.2;
    blink(t, eyes, 3.1, 0.2);
  } };
};

D.goldscale = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#e4c272', DEEP = '#c49a48', BELLY = '#f6eed6', BLUE = '#8ec2e4';
  // the serpent body: up from a coiled tail to the chest, scaled gold with a pale belly
  const bodyM = ttube(body, [[0.92, 0.95, -0.3], [1.02, 0.55, -0.25], [0.85, 0.24, -0.15], [0.5, 0.2, -0.2], [0.2, 0.28, -0.1], [0.02, 0.52, 0.0], [0.0, 0.88, 0.05], [0.0, 1.18, 0.08]], 0.3, GOLD, {
    seg: 90, rad: 16, fn: (u) => (u < 0.45 ? 0.3 + u * 1.55 : 1 - (u - 0.45) * 0.55),
    vc: (u, v, x, y, z, nx, ny, nz, c) => { if (nz > 0.45 && u > 0.55) c.set(Math.sin(y * 40) > 0.75 ? '#e6dcc0' : BELLY); else c.set(Math.sin(u * 64) * Math.sin(v * Math.PI * 10) > 0.25 ? DEEP : GOLD); } });
  const tc = bodyM.userData.curve, P = new THREE.Vector3();
  for (let i = 0; i < 6; i++) { tc.getPointAt(0.08 + i * 0.1, P); part(body, G.cone, '#f0d890', { p: [P.x, P.y + 0.12 + i * 0.015, P.z - 0.05], r: [-0.4, 0, -0.2], s: [0.04, 0.12, 0.04], ol: 0.2 }); }
  // the tail tuft
  for (const r of [-0.5, 0, 0.5]) part(body, G.cone, '#f0d890', { p: [0.92, 1.05, -0.3], r: [0, 0, r], s: [0.05, 0.18, 0.04], ol: 0.2 });
  // the head: snout, round eyes, antler horns, a spiky mane, long whiskers
  const head = new THREE.Group(); head.position.set(0, 1.36, 0.18); head.scale.setScalar(1.2); body.add(head);
  part(head, G.ball, GOLD, { s: [0.25, 0.21, 0.22], ol: 0.06 });
  part(head, G.ball, '#ecd08a', { p: [0, -0.06, 0.18], s: [0.15, 0.1, 0.14], ol: 0.1 });
  for (const s of [-1, 1]) part(head, G.ballLo, '#8a6a30', { p: [s * 0.05, -0.02, 0.31], s: [0.015, 0.012, 0.01], ol: 0, unlit: true });
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.13, 0.06, 0.18); g.rotation.y = s * 0.55; head.add(g); return ovalEye(g, 0.055, 0.06, { white: INK, pupil: null, ol: 0 }); });
  for (const s of [-1, 1]) {
    const h = new THREE.Group(); h.position.set(s * 0.1, 0.17, -0.06); h.rotation.set(-0.5, 0, -s * 0.3); head.add(h);
    part(h, G.cone, '#f0d890', { p: [0, 0.12, 0], s: [0.04, 0.26, 0.04], ol: 0.2 });
    part(h, G.cone, '#f0d890', { p: [s * 0.05, 0.1, 0], r: [0, 0, -s * 0.8], s: [0.025, 0.1, 0.025], ol: 0.2 });
  }
  const maneG = slab([[0, -0.06], [0.42, 0], [0, 0.07]], 0.03);
  for (let i = 0; i < 8; i++) { const a = -1.2 + i * 0.34; const m = new THREE.Group(); m.position.set(0, 0.02, -0.12); m.rotation.set(0, Math.PI / 2 + Math.sin(a) * 0.9, Math.cos(a) * 0.9 + 0.3); head.add(m); part(m, maneG, i % 3 === 1 ? BLUE : '#f0d890', { ol: 0.1 }); }
  const whiskers = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.12, -0.06, 0.26); head.add(w); ttube(w, [[0, 0, 0], [s * 0.15, 0.04, 0.02], [s * 0.3, -0.05, 0.0], [s * 0.4, -0.18, -0.04]], 0.012, '#e8cc80', { fn: (u) => 1 - 0.6 * u, rad: 6, seg: 20, ol: 0.012 }); return w; });
  // little arms clutching the pearl, and a second pearl floating by its head
  const pearl = new THREE.Group(); pearl.position.set(0.05, 0.9, 0.4); body.add(pearl);
  part(pearl, G.ball, '#ece8e2', { s: [0.13, 0.13, 0.13], ol: 0.08 });
  part(pearl, G.ballLo, '#ffffff', { p: [-0.05, 0.05, 0.1], s: [0.04, 0.03, 0.02], ol: 0, unlit: true });
  for (const s of [-1, 1]) { ttube(body, [[s * 0.2, 1.0, 0.2], [s * 0.22, 0.88, 0.34], [s * 0.12, 0.84, 0.44]], 0.045, GOLD); part(body, G.ballLo, BLUE, { p: [s * 0.12, 0.84, 0.45], s: [0.035, 0.035, 0.035], ol: 0.3 }); }
  const pearl2 = part(body, G.ball, '#e2ded6', { p: [-0.45, 1.25, 0.15], s: [0.1, 0.1, 0.1], ol: 0.1 });
  for (const s of [-1, 1]) foot(body, [s * 0.22, 0.09, 0.18], [0.11, 0.09, 0.13], GOLD, BLUE);
  return { root, update(t, moving) {
    body.rotation.z = Math.sin(t * 1.5) * 0.03; body.position.y = moving ? Math.abs(Math.sin(t * 5)) * 0.05 : 0;
    head.rotation.z = Math.sin(t * 1.2) * 0.08; head.rotation.y = Math.sin(t * 0.7) * 0.12;
    whiskers.forEach((w, i) => { w.rotation.z = Math.sin(t * 2.5 + i * 1.5) * 0.25; w.rotation.y = Math.sin(t * 1.7 + i) * 0.2; });
    pearl.rotation.y = t; pearl2.position.y = 1.25 + Math.sin(t * 2) * 0.06;
    blink(t, eyes, 3.7, 0.4);
  } };
};

D.thornwyrm = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const C = [0, 0.62, 0], S = [0.56, 0.58, 0.52];
  // a body banded purple, yellow and green, hidden under layers of leaves
  vpart(body, paintBall((x, y, z, nx, ny, nz, c) => { const b = Math.sin(y * 9 + x * 1.5); c.set(b > 0.45 ? '#8a4e8e' : b > -0.2 ? '#dcd06a' : '#6aa04a'); }), { p: C, s: S });
  const leafG = slab(smoothShape([[0, 0], [0.1, 0.06], [0.14, 0.2], [0.06, 0.34], [0, 0.42], [-0.06, 0.34], [-0.14, 0.2], [-0.1, 0.06]], 5), 0.025);
  const LC = ['#8cc85a', '#5e9c40', '#c84a62', '#d2dc6a', '#8cc85a', '#c84a62'];
  const leaves = new THREE.Group(); body.add(leaves);
  let n = 0;
  for (let i = 0; i < 60 && n < 44; i++) {
    const a = i * 2.39996, y = 1 - (i + 0.5) / 60 * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), d = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (d[2] > 0.45 && d[1] < 0.35) continue;
    if (d[1] < -0.4) continue;
    const g = onBall(leaves, C, S, d, -0.05); g.rotateZ(a * 0.7);
    part(g, leafG, LC[n % 6], { r: [0.55, 0, 0], s: [0.9, 0.9, 0.9], ol: 0.05 }); n++;
  }
  // a little head peeking out of the leaves
  const head = new THREE.Group(); head.position.set(0, 0.95, 0.42); body.add(head);
  part(head, G.ball, '#76a84c', { s: [0.2, 0.16, 0.17], ol: 0.06 });
  part(head, G.ball, '#76a84c', { p: [0, -0.05, 0.12], s: [0.12, 0.08, 0.1], ol: 0.1 });
  const eyes = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.09, 0.04, 0.15); g.rotation.y = s * 0.45; head.add(g); const e = ovalEye(g, 0.045, 0.05, { white: '#f2e04a', pupil: INK, pr: 0.35, ol: 0.3, glint: false }); return e; });
  for (const s of [-1, 1]) part(head, G.cone, '#4a3a50', { p: [s * 0.1, 0.17, -0.02], r: [-0.3, 0, -s * 0.4], s: [0.03, 0.12, 0.03], ol: 0.2 });
  // poison flowers
  const flowers = [[-0.6, 0.5, 0.45], [0.55, 0.75, 0.4], [-0.2, 1.0, -0.6]].map((d) => {
    const g = onBall(body, C, S, d, 0.08);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; part(g, G.ball, '#9a48c8', { p: [Math.cos(a) * 0.06, Math.sin(a) * 0.06, 0], r: [0, 0, a], s: [0.06, 0.035, 0.02], ol: 0.2 }); }
    part(g, G.ballLo, '#f2d84a', { p: [0, 0, 0.02], s: [0.03, 0.03, 0.02], ol: 0, unlit: true });
    return g;
  });
  // the curling vine tail, banded, with thorns and leaves
  const tail = new THREE.Group(); tail.position.set(-0.25, 0.25, -0.2); body.add(tail);
  const tm = ttube(tail, [[0.1, 0.05, 0.0], [-0.35, -0.08, 0.15], [-0.6, -0.1, 0.45], [-0.48, -0.1, 0.75], [-0.25, -0.05, 0.72], [-0.22, 0.02, 0.55], [-0.35, 0.06, 0.52]], 0.12, '#6aa04a', {
    seg: 70, fn: (u) => 1 - 0.75 * u, vc: (u, v, x, y, z, nx, ny, nz, c) => c.set(Math.sin(u * 40) > 0.3 ? '#8a4e8e' : '#6aa04a') });
  const tc = tm.userData.curve, P = new THREE.Vector3();
  for (let i = 1; i < 9; i++) {
    tc.getPointAt(i / 9.5, P);
    if (i % 2) part(tail, G.cone, '#4a3a50', { p: [P.x, P.y + 0.1 - i * 0.008, P.z], r: [0, 0, 0.3], s: [0.025, 0.08, 0.025], ol: 0.3 });
    else { const g = new THREE.Group(); g.position.copy(P); g.rotation.set(0.4, i, 1.2); tail.add(g); part(g, leafG, LC[i % 6], { p: [0, 0.05, 0], s: [0.7, 0.7, 0.7], ol: 0.05 }); }
  }
  const feet = [[-0.32, 0.25], [0.32, 0.25], [-0.34, -0.25], [0.34, -0.25]].map(([x, z]) => foot(body, [x, 0.08, z], [0.12, 0.09, 0.13], '#6aa04a', '#4a3a50'));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.08, bob: 0.05 });
    leaves.scale.setScalar(1 + Math.sin(t * 4) * 0.015);
    tail.rotation.y = Math.sin(t * 2.2) * 0.12;
    flowers.forEach((f, i) => { f.scale.setScalar(1 + 0.12 * Math.sin(t * 3 + i * 2)); });
    blink(t, eyes, 3.6, 1.8);
  } };
};

D.stormhorn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const NAVY = '#2c3656', CY = '#62d8f4', HOT = '#bff4ff';
  part(body, G.ball, NAVY, { p: [0, 0.45, -0.1], s: [0.62, 0.44, 0.6], ol: 0.06 });
  part(body, G.ball, '#3a4870', { p: [0, 0.34, 0.3], s: [0.4, 0.25, 0.25], ol: 0 });
  part(body, G.ball, '#4cc4e8', { p: [0, 0.3, 0.42], s: [0.3, 0.16, 0.14], ol: 0.1 });
  const head = new THREE.Group(); head.position.set(0, 0.74, 0.3); body.add(head);
  part(head, G.ball, NAVY, { s: [0.42, 0.33, 0.36], ol: 0.06 });
  part(head, G.ball, '#3fa6cc', { p: [0, -0.14, 0.2], s: [0.3, 0.16, 0.2], ol: 0.1 });
  // glowing slanted eyes, a cyan forehead gem, jagged teeth
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.16, 0.02, 0.31); g.rotation.set(0, s * 0.4, s * -0.35); head.add(g);
    part(g, G.ballLo, CY, { s: [0.14, 0.075, 0.03], ol: 0.3, unlit: true });
    part(g, G.ballLo, HOT, { p: [0, 0, 0.02], s: [0.07, 0.03, 0.02], ol: 0, unlit: true });
    return g;
  });
  part(head, slab([[0, 0.09], [0.06, 0], [0, -0.06], [-0.06, 0]], 0.02), CY, { p: [0, 0.18, 0.3], r: [-0.5, 0, 0], ol: 0.2 });
  for (let i = 0; i < 5; i++) part(head, G.cone, '#ffffff', { p: [(i - 2) * 0.07, -0.08, 0.38 - Math.abs(i - 2) * 0.03], s: [0.025, 0.06, 0.025], ol: 0.3 });
  // the lightning horns
  const hornG = slab(boltPts(0.8), 0.05), hornI = slab(boltPts(0.8).map(([x, y]) => [x * 0.45, y * 0.75]), 0.02);
  const horns = [-1, 1].map((s) => {
    const h = new THREE.Group(); h.position.set(s * 0.22, 0.6, -0.02); h.rotation.set(-0.15, 0, -s * 0.2); head.add(h);
    const inner = new THREE.Group(); inner.scale.x = s; h.add(inner);
    part(inner, hornG, '#8ae4ff', { ol: 0.05 });
    const hot = part(inner, hornI, '#ffffff', { p: [0, 0, 0.03], ol: 0, unlit: true });
    return hot;
  });
  // cyan back spikes, shoulder spines, claws
  for (let i = 0; i < 4; i++) part(body, G.cone, '#4ab8e0', { p: [0, 0.86 - i * 0.04, -0.15 - i * 0.16], r: [-0.6 - i * 0.2, 0, 0], s: [0.07, 0.18, 0.07], ol: 0.15 });
  for (const s of [-1, 1]) for (const [y, z, a] of [[0.7, 0.0, 1.0], [0.6, -0.3, 1.2]]) part(body, G.cone, '#4ab8e0', { p: [s * 0.58, y, z], r: [0, 0, -s * a], s: [0.07, 0.2, 0.07], ol: 0.15 });
  const feet = [[-0.42, 0.32], [0.42, 0.32], [-0.48, -0.35], [0.48, -0.35]].map(([x, z]) => foot(body, [x, 0.1, z], [0.16, 0.11, 0.17], NAVY, CY));
  ttube(body, [[0, 0.3, -0.6], [0.2, 0.15, -0.9], [0.5, 0.1, -1.0]], 0.13, NAVY, { fn: (u) => 1 - 0.8 * u });
  // lightning crackling round it
  const boltG = slab(boltPts(0.45), 0.03);
  const bolts = [[-0.75, 0.8, 0.2, 0.4], [0.78, 0.9, 0.1, -0.4], [-0.6, 0.25, 0.55, 2.5], [0.65, 0.3, 0.5, -2.6], [0.3, 1.5, -0.2, 0.2], [-0.35, 1.45, -0.1, -0.3]].map(([x, y, z, r]) => part(root, boltG, CY, { p: [x, y, z], r: [0, 0, r], ol: 0.1 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.07, bob: 0.05 });
    const s = moving ? Math.sin(t * Math.PI * 1.8) * 0.08 : 0;
    feet[0].position.z = 0.32 + s; feet[3].position.z = -0.35 + s; feet[1].position.z = 0.32 - s; feet[2].position.z = -0.35 - s;
    bolts.forEach((m, i) => { m.visible = Math.sin(t * 19 + i * 2.3) + Math.sin(t * 6.1 + i * 1.1) > 0.3; });
    horns.forEach((h, i) => { h.visible = Math.sin(t * 23 + i * 3) > -0.6; });
    for (const e of eyes) e.scale.y = ((t + 1.3) % 3.8) < 0.12 ? 0.15 : 1;
  } };
};

D.twinhead_drake = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#5ac4dc', RED = '#d8504a', ORANGE = '#e9a274', PALE = '#d8ebf0', SPK = '#e8954c';
  // one chubby body, each half coloured for its own head
  vpart(body, paintBall((x, y, z, nx, ny, nz, c) => {
    if (x < 0) c.set(z > 0.2 && y < 0.55 ? ORANGE : BLUE);
    else c.set(z > 0.25 && y < 0.6 ? PALE : (Math.sin(x * 9 + y * 7) > 0.5 ? '#f0c850' : RED));
  }), { p: [0, 0.5, 0], s: [0.72, 0.5, 0.55] });
  // two heads on short necks, glaring at each other
  const mkHead = (s, col, neckCol) => {
    ttube(body, [[s * 0.32, 0.7, 0.05], [s * 0.4, 0.92, 0.15], [s * 0.4, 1.05, 0.22]], 0.15, neckCol);
    const hp = new THREE.Group(); hp.position.set(s * 0.4, 1.08, 0.24); hp.scale.setScalar(1.25); body.add(hp);
    const h = new THREE.Group(); h.rotation.y = -s * 0.75; hp.add(h);
    part(h, G.ball, col, { s: [0.22, 0.2, 0.22], ol: 0.06 });
    part(h, G.ball, col, { p: [0, -0.05, 0.18], s: [0.14, 0.11, 0.13], ol: 0.1 });
    part(h, G.ballLo, INK, { p: [0.05, 0.0, 0.3], s: [0.012, 0.012, 0.01], ol: 0, unlit: true }); part(h, G.ballLo, INK, { p: [-0.05, 0.0, 0.3], s: [0.012, 0.012, 0.01], ol: 0, unlit: true });
    const eyes = [];
    for (const e of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(e * 0.1, 0.07, 0.17); g.rotation.y = e * 0.45; h.add(g);
      eyes.push(ovalEye(g, 0.04, 0.045, { white: '#ffffff', pupil: INK, pr: 0.6, ol: 0.3, glint: false }));
      part(g, G.cap, INK, { p: [0, 0.055, 0.02], r: [0, 0, Math.PI / 2 + e * 0.4], s: [0.018, 0.06, 0.01], ol: 0, unlit: true });
    }
    arc(h, 0.05, 0.01, Math.PI * 0.8, { p: [0, -0.12, 0.27], rx: -0.3, rz: Math.PI * 0.1 });
    for (let i = 0; i < 4; i++) part(h, G.cone, SPK, { p: [0, 0.2 - i * 0.05, -0.08 - i * 0.07], r: [-0.6 - i * 0.35, 0, 0], s: [0.05, 0.14, 0.05], ol: 0.15 });
    for (const e of [-1, 1]) part(h, G.cone, s * e > 0 ? SPK : col, { p: [e * 0.2, 0.08, -0.05], r: [0, 0, -e * 1.0], s: [0.04, 0.12, 0.04], ol: 0.15 });
    return { hp, h, eyes };
  };
  const L = mkHead(-1, RED, BLUE), R = mkHead(1, BLUE, PALE);
  // orange spikes down both sides of the back
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = 0.6 + i * 0.35; part(body, G.cone, SPK, { p: [s * 0.62 * Math.cos(a - 0.6), 0.6 + 0.3 * Math.sin(i * 0.6), -0.1 - i * 0.12], r: [-0.5, 0, -s * (1.0 - i * 0.1)], s: [0.06, 0.18, 0.06], ol: 0.15 }); }
  const feet = [[-0.42, 0.25], [0.42, 0.25], [-0.45, -0.25], [0.45, -0.25]].map(([x, z], i) => foot(body, [x, 0.08, z], [0.14, 0.09, 0.15], i % 2 ? PALE : BLUE));
  ttube(body, [[0, 0.3, -0.45], [0.1, 0.15, -0.75], [0.3, 0.12, -0.85]], 0.12, RED, { fn: (u) => 1 - 0.8 * u });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.2, roll: 0.1, bob: 0.06 });
    // the heads bob out of phase and snap at each other
    const a = Math.sin(t * 4), b = Math.sin(t * 4 + Math.PI);
    L.hp.position.y = 1.08 + a * 0.04; R.hp.position.y = 1.08 + b * 0.04;
    L.h.rotation.y = 0.75 + Math.max(0, a) * 0.25; R.h.rotation.y = -0.75 - Math.max(0, b) * 0.25;
    L.h.rotation.x = Math.max(0, a) * -0.15; R.h.rotation.x = Math.max(0, b) * -0.15;
    blink(t, L.eyes, 3.3, 0.2); blink(t, R.eyes, 3.7, 1.9);
  } };
};

export default D;
