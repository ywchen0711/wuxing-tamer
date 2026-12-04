// The demon lord family in cartoon 3D, built from their paintings (cut/<id>.png). Bosses: about 2-2.4 units tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab as rawSlab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// the kit's slab, with its vertices welded so the normals are smooth and the outline shell has no gaps
function slab(points, depth) { let g = rawSlab(points, depth); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g; }
// a slab bent round a vertical axis: its sides come forward (k > 0), like a cape or a cloak
function bent(points, depth, k) {
  const g = slab(points, depth), pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, pa.getZ(i) + k * x * x); }
  g.computeVertexNormals();
  return g;
}

// ---- helpers ----
const V = (a) => new THREE.Vector3(...a);
const Z = new THREE.Vector3(0, 0, 1);
// a tube along points, its thickness shaped by f(u) (u from 0 at the start to 1 at the end)
function ttube(parent, pts, r, color, f = () => 1, { p = [0, 0, 0], seg = 28, rs = 10, ol = 0.02 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, r, rs, false);
  const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const k = f(i / seg);
    for (let j = 0; j <= rs; j++) { const n = i * (rs + 1) + j; v.fromBufferAttribute(pa, n).sub(c).multiplyScalar(k).add(c); pa.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon(color)); m.position.set(...p); m.castShadow = true;
  if (ol) outline(m, ol);
  parent.add(m);
  m.userData.curve = curve;
  return m;
}
const taper = (a = 1, b = 0.15) => (u) => a + (b - a) * u;
// a flat mark lying on an ellipsoid (centre c, radii s), at angle th round from the front and ph up
function stud(parent, c, s, th, ph, size, color, { ol = 0, geom = G.ballLo, flatness = 0.3, out = 0 } = {}) {
  const n = new THREE.Vector3(Math.sin(th) * Math.cos(ph), Math.sin(ph), Math.cos(th) * Math.cos(ph));
  const p = [c[0] + n.x * (s[0] + out), c[1] + n.y * (s[1] + out), c[2] + n.z * (s[2] + out)];
  const m = part(parent, geom, color, { p, s: [size, size, size * flatness], ol, unlit: !ol });
  m.quaternion.setFromUnitVectors(Z, new THREE.Vector3(n.x / s[0], n.y / s[1], n.z / s[2]).normalize());
  return m;
}
// an eye with a coloured iris, a pupil and a glint
function bigEye(parent, x, y, z, r, iris, { white = '#ffffff', pupil = INK, ry = 0, pr = 0.5 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  part(g, G.ballLo, white, { s: [r, r * 1.15, r * 0.5], ol: 0.3, unlit: true });
  if (iris) part(g, G.ballLo, iris, { p: [0, -r * 0.08, r * 0.28], s: [r * 0.72, r * 0.85, r * 0.3], ol: 0, unlit: true });
  part(g, G.ballLo, pupil, { p: [0, -r * 0.08, r * 0.42], s: [r * pr * 0.8, r * pr, r * 0.2], ol: 0, unlit: true });
  part(g, G.ballLo, '#ffffff', { p: [-r * 0.3, r * 0.3, r * 0.52], s: [r * 0.22, r * 0.22, r * 0.1], ol: 0, unlit: true });
  return g;
}
const FLAME = smoothShape([[-0.22, 0.05], [0, -0.06], [0.22, 0.05], [0.26, 0.32], [0.12, 0.55], [0.17, 0.8], [0, 1.05], [-0.06, 0.72], [-0.2, 0.52], [-0.26, 0.28]], 6);
const FLAME_G = slab(FLAME, 0.05), FLAME_MID = slab(FLAME, 0.1), FLAME_IN = slab(FLAME, 0.15);
// a three-tone flame from crossed slabs (reads from the front and the side)
function flame(parent, [x, y, z], s, { outer = '#d9442c', mid = '#f08a2a', inner = '#f6c94a', ry = 0, rz = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz); g.scale.setScalar(s); parent.add(g);
  for (const a of [0, Math.PI / 2]) {
    const k = new THREE.Group(); k.rotation.y = a; g.add(k);
    part(k, FLAME_G, outer, { ol: 0.03 });
    part(k, FLAME_MID, mid, { p: [0, 0.03, 0], s: [0.7, 0.72, 1], ol: 0 });
    part(k, FLAME_IN, inner, { p: [0, 0.03, 0], s: [0.4, 0.45, 1], ol: 0 });
  }
  return g;
}
// a big three-tone fire wall: a tall wavy flame shape
const BIGFIRE = smoothShape([[-0.35, 0], [0.35, 0], [0.45, 0.35], [0.3, 0.6], [0.48, 0.85], [0.28, 1.05], [0.3, 1.35], [0.1, 1.2], [0.05, 1.55], [-0.12, 1.2], [-0.3, 1.3], [-0.25, 1.0], [-0.45, 0.8], [-0.32, 0.55], [-0.48, 0.3]], 5);
const BIGFIRE_G = [slab(BIGFIRE, 0.06), slab(BIGFIRE, 0.1), slab(BIGFIRE, 0.14)];
function fireWall(parent, [x, y, z], s, { outer = '#d9442c', mid = '#f08a2a', inner = '#f6c94a', ry = 0, flip = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.set(s * flip, s, s); parent.add(g);
  part(g, BIGFIRE_G[0], outer, { ol: 0.03 });
  part(g, BIGFIRE_G[1], mid, { p: [0.03, 0.04, 0], s: [0.72, 0.72, 1], ol: 0 });
  part(g, BIGFIRE_G[2], inner, { p: [0.05, 0.06, 0], s: [0.4, 0.45, 1], ol: 0 });
  // a narrower crossing sheet, so it is a flame from the side too
  part(g, BIGFIRE_G[0], outer, { r: [0, Math.PI / 2, 0], s: [0.5, 0.85, 1], ol: 0.03 });
  part(g, BIGFIRE_G[1], mid, { p: [0, 0.04, 0.0], r: [0, Math.PI / 2, 0], s: [0.36, 0.62, 1], ol: 0 });
  return g;
}
const OCTA = new THREE.OctahedronGeometry(1, 0);
const LEAF = slab(smoothShape([[0, 0], [0.07, 0.06], [0.08, 0.15], [0, 0.26], [-0.08, 0.15], [-0.07, 0.06]], 4), 0.02);
// a five-pointed star, flat
const STAR = slab((() => { const p = []; for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.45 : 1; p.push([Math.sin(a) * r, Math.cos(a) * r]); } return p; })(), 0.25);
// a little seeded random, so every build is the same
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

const B = {};

// ---------------------------------------------------------------- Infernal Lord
B.infernal_lord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#efcd8c', GOLDD = '#c99a52', FACE = '#f3d797', RED = '#d63a2a', GRAY = '#5f586a', CAPE = '#2b1c22', CAPER = '#c3342a';
  // armoured legs and the grey tabard between them
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.2, 0.5, 0); body.add(l);
    part(l, G.cyl, GOLD, { p: [0, -0.24, 0], s: [0.13, 0.42, 0.13], ol: 0.2 });
    part(l, G.cyl, GOLDD, { p: [0, -0.2, 0], s: [0.14, 0.05, 0.14], ol: 0 });
    part(l, G.ball, GOLD, { p: [0, -0.44, 0.06], s: [0.16, 0.08, 0.2], ol: 0.2 });
    return l;
  });
  part(body, G.cone, GRAY, { p: [0, 0.34, 0.16], r: [Math.PI + 0.15, 0, 0], s: [0.2, 0.42, 0.08], ol: 0.12 });
  // the golden armour: torso, chest plate with a red gem, belt, big shoulders
  part(body, G.ball, GOLD, { p: [0, 0.82, 0], s: [0.42, 0.38, 0.34], ol: 0.06 });
  part(body, G.cyl, GOLDD, { p: [0, 0.56, 0], s: [0.36, 0.08, 0.3], ol: 0.1 });
  for (const s of [-1, 1]) part(body, G.ball, GOLD, { p: [s * 0.15, 0.45, 0.12], r: [0.2, 0, s * 0.2], s: [0.15, 0.14, 0.12], ol: 0.15 });
  part(body, new RoundedBoxGeometry(0.26, 0.26, 0.06, 2, 0.02), GOLD, { p: [0, 0.88, 0.32], r: [0, 0, Math.PI / 4], ol: 0.04 });
  part(body, OCTA, RED, { p: [0, 0.88, 0.37], s: [0.09, 0.12, 0.04], ol: 0.2 });
  const glint = part(body, G.ballLo, '#ffffff', { p: [-0.03, 0.92, 0.41], s: [0.022, 0.022, 0.01], ol: 0, unlit: true });
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.42, 1.02, 0.02], s: [0.25, 0.18, 0.25], ol: 0.1 });
    part(body, G.ball, GOLDD, { p: [s * 0.44, 0.92, 0.02], s: [0.24, 0.05, 0.24], ol: 0.1 });
  }
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.48, 0.92, 0.04); body.add(a);
    part(a, G.cap, GOLD, { p: [s * 0.04, -0.15, 0], r: [0, 0, s * 0.25], s: [0.15, 0.22, 0.15], ol: 0.2 });
    part(a, G.ball, GRAY, { p: [s * 0.09, -0.36, 0.04], s: [0.09, 0.08, 0.09], ol: 0.3 });
    for (const c of [-1, 0, 1]) part(a, G.cone, GRAY, { p: [s * 0.09 + c * 0.04, -0.44, 0.06], r: [Math.PI, 0, 0], s: [0.02, 0.06, 0.02], ol: 0 });
    return a;
  });
  // the grey beard-collar under the chin
  for (let i = -3; i <= 3; i++) part(body, G.cone, GRAY, { p: [i * 0.07, 1.13, 0.28 - Math.abs(i) * 0.03], r: [Math.PI - 0.2, 0, i * 0.15], s: [0.05, 0.16, 0.04], ol: 0.2 });
  part(body, G.ball, GRAY, { p: [0, 1.17, 0.08], s: [0.28, 0.08, 0.24], ol: 0.12 });
  // the spiky-edged head with big black eyes and red marks
  const head = new THREE.Group(); head.position.set(0, 1.47, 0.02); body.add(head);
  part(head, G.ball, FACE, { s: [0.48, 0.42, 0.4], ol: 0.06 });
  for (let i = 0; i < 13; i++) {
    const a = -2.6 + i * (5.2 / 12); if (Math.abs(a) < 0.7) continue;
    part(head, G.cone, FACE, { p: [Math.sin(a) * 0.46, Math.cos(a) * 0.4, -0.04], r: [0, 0, -a], s: [0.08, 0.2, 0.07], ol: 0.15 });
  }
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.17, 0.0, 0.36); e.rotation.y = s * 0.25; head.add(e); part(e, G.ballLo, INK, { s: [0.11, 0.14, 0.04], ol: 0, unlit: true }); return e; });
  for (const s of [-1, 1]) arc(head, 0.12, 0.008, Math.PI * 0.6, { p: [s * 0.15, 0.05, 0.35], rz: s > 0 ? 0.3 : Math.PI * 0.4, color: RED });
  part(head, OCTA, RED, { p: [0, 0.22, 0.33], s: [0.03, 0.05, 0.015], ol: 0, unlit: true });
  arc(head, 0.06, 0.012, Math.PI, { p: [0, -0.2, 0.36], rz: Math.PI, rx: -0.3 });
  for (const s of [-1, 1]) part(head, G.cone, '#ffffff', { p: [s * 0.04, -0.27, 0.35], r: [Math.PI, 0, 0], s: [0.018, 0.04, 0.015], ol: 0.3 });
  // the tilted golden crown with its red teardrop gem
  const crown = new THREE.Group(); crown.position.set(0.04, 0.37, -0.02); crown.rotation.set(-0.12, 0, -0.16); head.add(crown);
  part(crown, new THREE.CylinderGeometry(0.42, 0.36, 0.2, 28), GOLD, { ol: 0.05 });
  part(crown, new THREE.CylinderGeometry(0.4, 0.4, 0.02, 28), GOLDD, { p: [0, 0.1, 0], ol: 0 });
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, h = i === 0 ? 0.5 : i === 1 || i === 7 ? 0.3 : 0.24;
    part(crown, G.cone, GOLD, { p: [Math.sin(a) * 0.38, 0.1 + h / 2, Math.cos(a) * 0.38], r: [Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15], s: [0.09, h, 0.06], ol: 0.12 });
  }
  part(crown, G.ball, RED, { p: [0, 0.02, 0.4], s: [0.055, 0.085, 0.03], ol: 0.25 });
  part(crown, G.ballLo, '#ffffff', { p: [-0.015, 0.05, 0.43], s: [0.015, 0.02, 0.01], ol: 0, unlit: true });
  // the black cape with red lining, ragged at the hem
  const cape = new THREE.Group(); cape.position.set(0, 0.05, -0.3); body.add(cape);
  const capePts = [[-0.32, 1.12], [0.32, 1.12], [0.62, 0.7], [0.85, 0.2], [0.98, -0.02], [0.72, 0.08], [0.55, -0.04], [0.3, 0.08], [0, -0.04], [-0.3, 0.08], [-0.55, -0.04], [-0.72, 0.08], [-0.98, -0.02], [-0.85, 0.2], [-0.62, 0.7]];
  part(cape, bent(capePts, 0.05, 0.45), CAPE, { ol: 0.03 });
  part(cape, bent(capePts.map(([x, y]) => [x * 0.86, y * 0.9 + 0.08]), 0.04, 0.52), CAPER, { p: [0, 0, 0.05], ol: 0 });
  // fire on both sides and embers drifting up
  const fires = [fireWall(body, [-0.8, 0.15, -0.75], 1.15, { ry: 0.5 }), fireWall(body, [0.8, 0.2, -0.75], 1.1, { ry: -0.35, flip: -1 }),
    fireWall(body, [-0.6, 0.0, -0.8], 0.75, { ry: 0.2, flip: -1 }), fireWall(body, [0.62, 0.0, -0.8], 0.8, { ry: -0.2 })];
  const FK = [1.15, 1.1, 0.75, 0.8];
  const R = rng(7), embers = [];
  for (let i = 0; i < 12; i++) {
    const x = (R() < 0.5 ? -1 : 1) * (0.7 + R() * 0.6), z = -0.4 + R() * 0.6;
    embers.push([part(root, OCTA, i % 3 ? '#e86a2c' : '#f2a03a', { p: [x, 0, z], s: [0.06, 0.1, 0.03], ol: 0.2 }), R(), 0.3 + R() * 0.3]);
  }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.6, roll: 0.06, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 1.6) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    arms[0].rotation.x = -s * 0.3; arms[1].rotation.x = s * 0.3;
    arms[0].rotation.z = -0.1 + Math.sin(t * 1.4) * 0.05; arms[1].rotation.z = 0.1 - Math.sin(t * 1.4) * 0.05;
    cape.rotation.x = -0.08 - (moving ? 0.15 : 0) + Math.sin(t * 2.2) * 0.05;
    fires.forEach((f, i) => { const k = FK[i]; f.scale.y = k * (1 + 0.1 * Math.sin(t * 7 + i * 1.9)); f.rotation.z = Math.sin(t * 3 + i) * 0.05; });
    for (const [m, off, sp] of embers) { const ph = (t * sp + off) % 1; m.position.y = 0.2 + ph * 2.0; m.rotation.y = t * 3 + off * 6; m.scale.set(0.06 * (1 - ph * 0.6), 0.1 * (1 - ph * 0.6), 0.03); }
    head.rotation.z = Math.sin(t * 1.2) * 0.04;
    glint.scale.setScalar(0.022 * (1 + Math.max(0, Math.sin(t * 2.5)) * 1.2));
    blink(t, eyes, 3.6, 0.3);
  } };
};

// ---------------------------------------------------------------- Abyss King
B.abyss_king = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PINK = '#e2737c', PINKD = '#c85a68', CY = '#3fd8d2';
  const C = [0, 1.05, 0], S = [0.85, 0.8, 0.72];
  part(body, G.ball, PINK, { p: C, s: S, ol: 0.05 });
  // cyan spots over the head
  const R = rng(11);
  for (let i = 0; i < 16; i++) {
    const th = (R() - 0.5) * 3.6, ph = -0.5 + R() * 1.1;
    if (Math.abs(th) < 0.5 && ph > -0.3 && ph < 0.35) continue;
    stud(body, C, S, th, ph, 0.04 + R() * 0.05, CY, { flatness: 0.2 });
  }
  // dot eyes ringed in cyan
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.27, 1.17, 0.66); e.rotation.y = s * 0.35; body.add(e);
    part(e, G.ballLo, CY, { s: [0.155, 0.165, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, INK, { p: [0, 0, 0.02], s: [0.13, 0.14, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.04, 0.05, 0.04], s: [0.03, 0.03, 0.01], ol: 0, unlit: true });
    return e;
  });
  // the curly octopus beard
  const beard = new THREE.Group(); beard.position.set(0, 1.0, 0.68); body.add(beard);
  ttube(beard, [[0, 0.05, 0], [0.05, -0.15, 0.08], [-0.06, -0.32, 0.1], [0.05, -0.5, 0.08], [-0.02, -0.62, 0.04], [0.06, -0.66, 0.02]], 0.1, CY, (u) => 1 - u * 0.5, { ol: 0.025 });
  for (const s of [-1, 1]) ttube(beard, [[s * 0.08, 0.02, -0.02], [s * 0.17, -0.15, 0.02], [s * 0.14, -0.32, 0.03], [s * 0.2, -0.4, 0.0]], 0.06, CY, taper(1, 0.4), { ol: 0.022 });
  for (const [x, y] of [[0.05, -0.12], [-0.04, -0.3], [0.04, -0.47]]) part(beard, G.ballLo, '#9ff0ea', { p: [x, y, 0.19], s: [0.025, 0.025, 0.01], ol: 0, unlit: true });
  // the crown: a band of cyan gems and branching coral
  for (let i = -4; i <= 4; i++) stud(body, C, S, i * 0.16, 0.48 - Math.abs(i) * 0.012, i % 2 ? 0.035 : 0.05, i % 2 ? '#2a3a4a' : CY, { geom: OCTA, flatness: 0.8, ol: i % 2 ? 0 : 0.2 });
  const corals = [];
  for (const [x, z, h, lean] of [[-0.5, 0.15, 0.55, 0.5], [-0.22, 0.3, 0.6, 0.2], [0.12, 0.25, 0.7, -0.15], [0.45, 0.2, 0.55, -0.4], [0.68, 0.0, 0.45, -0.7]]) {
    const g = new THREE.Group(); g.position.set(x, 1.05 + Math.sqrt(Math.max(0, 1 - (x / 0.85) ** 2 - (z / 0.72) ** 2)) * 0.8 - 0.06, z); g.rotation.z = lean; body.add(g);
    ttube(g, [[0, 0, 0], [0.04, h * 0.4, 0], [-0.04, h * 0.75, 0], [0.06, h, 0]], 0.1, CY, taper(1, 0.5), { ol: 0.022 });
    ttube(g, [[0.02, h * 0.35, 0], [0.15, h * 0.5, 0], [0.2, h * 0.7, 0]], 0.065, CY, taper(1, 0.4), { ol: 0.02 });
    ttube(g, [[-0.02, h * 0.55, 0], [-0.14, h * 0.68, 0], [-0.15, h * 0.85, 0]], 0.06, CY, taper(1, 0.4), { ol: 0.02 });
    corals.push(g);
  }
  // tentacles spread round the base, pink with cyan suckers
  const tents = [];
  for (let i = 0; i < 7; i++) {
    const a = -1.5 + i * 0.5 + (i > 3 ? 0.3 : 0);
    const g = new THREE.Group(); g.position.set(Math.sin(a) * 0.35, 0.32, Math.cos(a) * 0.3); g.rotation.y = a; body.add(g);
    const len = 0.75 + (i % 2) * 0.15;
    const m = ttube(g, [[0, 0.05, 0], [0, -0.15, len * 0.4], [0, -0.22, len * 0.8], [0, -0.12, len * 1.05], [0, 0.02, len * 1.0]], 0.17, PINK, taper(1, 0.25), { ol: 0.025 });
    const pt = new THREE.Vector3();
    for (let k = 1; k < 5; k++) { m.userData.curve.getPointAt(k / 6, pt); part(g, G.ballLo, CY, { p: [pt.x, pt.y + 0.14 * (1 - k / 7), pt.z], s: [0.06, 0.02, 0.06], ol: 0 }); }
    tents.push(g);
  }
  // the big tentacle curling up on its right, and the back ones
  const curl = new THREE.Group(); curl.position.set(0.7, 0.45, -0.2); body.add(curl);
  ttube(curl, [[-0.1, 0, 0], [0.4, -0.25, 0.05], [0.8, 0.0, 0], [0.85, 0.5, -0.05], [0.65, 0.75, -0.05], [0.55, 0.6, 0]], 0.17, PINK, taper(1, 0.25), { ol: 0.025 });
  for (const [x, y] of [[0.4, -0.12], [0.75, 0.1], [0.82, 0.45]]) part(curl, G.ballLo, CY, { p: [x, y, 0.13], s: [0.06, 0.06, 0.02], ol: 0 });
  for (const s of [-1, 1]) ttube(body, [[s * 0.3, 0.35, -0.4], [s * 0.55, 0.12, -0.7], [s * 0.85, 0.08, -0.8], [s * 1.0, 0.2, -0.7]], 0.15, PINKD, taper(1, 0.25), { ol: 0.025 });
  // the arm holding the trident, and the trident
  const arm = new THREE.Group(); arm.position.set(-0.72, 0.75, 0.25); body.add(arm);
  ttube(arm, [[0.25, 0.1, -0.1], [0, -0.1, 0.05], [-0.22, 0.05, 0.1], [-0.3, 0.25, 0.08]], 0.12, PINK, taper(1, 0.5), { ol: 0.025 });
  const tri = new THREE.Group(); tri.position.set(-0.3, 0.2, 0.08); arm.add(tri);
  part(tri, G.cyl, '#e45a6e', { p: [0, 0.35, 0], s: [0.035, 1.6, 0.035], ol: 0.4 });
  part(tri, G.cyl, '#e45a6e', { p: [0, 1.15, 0], s: [0.05, 0.06, 0.05], ol: 0.3 });
  part(tri, G.cone, '#e45a6e', { p: [0, 1.38, 0], s: [0.05, 0.42, 0.04], ol: 0.2 });
  for (const s of [-1, 1]) {
    ttube(tri, [[0, 1.17, 0], [s * 0.14, 1.2, 0], [s * 0.17, 1.35, 0]], 0.03, '#e45a6e', () => 1, { ol: 0.02 });
    part(tri, G.cone, '#e45a6e', { p: [s * 0.17, 1.45, 0], s: [0.04, 0.2, 0.03], ol: 0.2 });
  }
  return { root, update(t, moving) {
    const sp = moving ? 5 : 1.6;
    body.position.y = moving ? Math.abs(Math.sin(t * 3)) * 0.06 : 0;
    body.rotation.z = moving ? Math.sin(t * 3) * 0.05 : 0;
    const b = Math.sin(t * 1.8) * 0.02; body.scale.set(1 + b, 1 - b, 1 + b);
    tents.forEach((g, i) => { g.rotation.x = Math.sin(t * sp + i * 0.9) * 0.12; g.rotation.z = Math.sin(t * sp * 0.7 + i) * 0.06; });
    curl.rotation.z = Math.sin(t * 1.5) * 0.12; curl.rotation.y = Math.sin(t * 1.1) * 0.1;
    beard.rotation.z = Math.sin(t * 1.7) * 0.08; beard.rotation.x = Math.sin(t * 2.3) * 0.05;
    corals.forEach((g, i) => { g.scale.y = 1 + Math.sin(t * 2 + i) * 0.04; });
    const lift = Math.max(0, Math.sin(t * 0.9)); tri.position.y = 0.2 + lift * 0.18; arm.rotation.z = -lift * 0.12;
    blink(t, eyes, 3.4, 1);
  } };
};

// ---------------------------------------------------------------- Verdant Tyrant
B.verdant_tyrant = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = '#7b5236', BRL = '#8d5f3e', LEAFS = ['#a8d85a', '#7cc657', '#3f9a6e', '#c6e07a'];
  const C = [0, 0.9, 0], S = [0.8, 0.68, 0.68];
  body.scale.setScalar(0.92);
  const frontZ = (x, y) => S[2] * Math.sqrt(Math.max(0, 1 - (x / S[0]) ** 2 - ((y - C[1]) / S[1]) ** 2)) + C[2];
  part(body, G.ball, BR, { p: C, s: S, ol: 0.05 });
  // speckles
  const R = rng(5);
  for (let i = 0; i < 12; i++) stud(body, C, S, (R() - 0.5) * 2.6, 0.25 + R() * 0.8, 0.014 + R() * 0.01, '#e8d070');
  // three ringed green eyes, big and low, one on the brow
  function ringEye(x, y, r, ry) {
    const g = new THREE.Group(); g.position.set(x, y, frontZ(x, y) - r * 0.25); g.rotation.set(-(y - C[1]) * 0.8, ry, 0); body.add(g);
    part(g, G.ballLo, '#d4e47c', { s: [r, r * 1.05, r * 0.4], ol: 0.3, unlit: true });
    part(g, G.ballLo, '#3fb460', { p: [0, -r * 0.08, r * 0.18], s: [r * 0.75, r * 0.82, r * 0.3], ol: 0, unlit: true });
    part(g, G.ballLo, '#aee07a', { p: [0, -r * 0.12, r * 0.3], s: [r * 0.5, r * 0.58, r * 0.2], ol: 0, unlit: true });
    part(g, G.ballLo, '#2f9e6a', { p: [0, -r * 0.18, r * 0.4], s: [r * 0.3, r * 0.36, r * 0.15], ol: 0, unlit: true });
    part(g, G.ballLo, '#ffffff', { p: [-r * 0.35, r * 0.35, r * 0.45], s: [r * 0.16, r * 0.16, r * 0.08], ol: 0, unlit: true });
    return g;
  }
  const eyes = [ringEye(-0.3, 0.74, 0.2, -0.4), ringEye(0.3, 0.74, 0.2, 0.4), ringEye(0, 1.06, 0.13, 0)];
  // the wide mouth line under the eyes
  arc(body, 0.5, 0.014, Math.PI * 0.3, { p: [0, 0.98, 0.55], rz: Math.PI * 1.35 });
  // leaf marks on the brow and green crystals
  for (const [x, y, rz] of [[-0.17, 1.24, 0.5], [0.17, 1.24, -0.5], [-0.3, 1.12, 0.9], [0.3, 1.12, -0.9], [0, 1.32, 0]]) {
    part(body, LEAF, '#b4dc6a', { p: [x, y, frontZ(x, y) - 0.01], r: [-0.7, x * 0.8, rz + Math.PI], s: [0.6, 0.6, 0.5], ol: 0.04 });
  }
  const gems = [];
  gems.push(part(body, OCTA, '#5ccf6a', { p: [0.56, 0.98, frontZ(0.56, 0.98) - 0.03], r: [0, 0.6, 0], s: [0.09, 0.15, 0.05], ol: 0.15 }));
  gems.push(part(body, OCTA, '#4cc46a', { p: [0, 0.3, 0.42], r: [0.3, 0, 0], s: [0.12, 0.16, 0.06], ol: 0.15 }));
  // branch antlers, with leaves, all round (start on the body, direction, length, thickness)
  const branches = [];
  const leafAt = (g, pt, r2, n = 2) => {
    for (let k = 0; k < n; k++) {
      const a = r2() * Math.PI * 2;
      part(g, LEAF, LEAFS[Math.floor(r2() * 4)], { p: [pt.x + Math.cos(a) * 0.07, pt.y + Math.sin(a) * 0.07, pt.z + 0.02], r: [-0.3 + r2() * 0.6, r2() - 0.5, a - Math.PI / 2], s: [0.95, 0.95, 1], ol: 0.03 });
    }
  };
  const tip = new THREE.Vector3();
  for (const [x, y, z, dx, dy, dz, len, r] of [
    [-0.25, 1.45, 0.0, -0.3, 1, 0.1, 0.95, 0.1], [0.25, 1.45, 0.0, 0.3, 1, 0.1, 0.95, 0.1], [0.0, 1.5, -0.25, 0.05, 1, -0.4, 0.8, 0.09],
    [-0.55, 1.3, -0.05, -1, 0.7, 0, 0.85, 0.09], [0.55, 1.3, -0.05, 1, 0.7, 0, 0.85, 0.09],
    [-0.4, 1.35, -0.35, -0.6, 0.8, -0.6, 0.7, 0.08], [0.4, 1.35, -0.35, 0.6, 0.8, -0.6, 0.7, 0.08],
    [-0.72, 0.95, -0.05, -1, 0.1, 0, 0.6, 0.08], [0.72, 0.95, -0.05, 1, 0.1, 0, 0.6, 0.08],
    [-0.65, 0.6, 0.0, -1, -0.35, 0.2, 0.5, 0.07], [0.65, 0.6, 0.0, 1, -0.35, 0.2, 0.5, 0.07]]) {
    const g = new THREE.Group(); g.position.set(x, y, z); body.add(g);
    const n = Math.hypot(dx, dy, dz), ux = dx / n, uy = dy / n, uz = dz / n;
    const pn = Math.hypot(uy, ux) || 1, px = -uy / pn, py = ux / pn;
    const w = 0.1 * (dx >= 0 ? 1 : -1);
    const pts = [[0, 0, 0], [ux * len * 0.35 + px * w, uy * len * 0.35 + py * w, uz * len * 0.35], [ux * len * 0.7 - px * w, uy * len * 0.7 - py * w, uz * len * 0.7], [ux * len, uy * len, uz * len]];
    ttube(g, pts, r * 1.3, BR, taper(1, 0.3), { ol: 0.022 });
    // a fork
    const fs = dx >= 0 ? 1 : -1, fx = ux * len * 0.5, fy = uy * len * 0.5, fz = uz * len * 0.5;
    const fd = [ux * 0.5 + px * 0.7 * fs, uy * 0.5 + py * 0.7 * fs];
    ttube(g, [[fx, fy, fz], [fx + fd[0] * len * 0.2, fy + fd[1] * len * 0.2, fz], [fx + fd[0] * len * 0.4, fy + fd[1] * len * 0.42, fz]], r * 0.85, BRL, taper(1, 0.35), { ol: 0.02 });
    tip.set(ux * len, uy * len, uz * len); leafAt(g, tip, R, 2);
    tip.set(fx + fd[0] * len * 0.4, fy + fd[1] * len * 0.42, fz); leafAt(g, tip, R, 1);
    branches.push(g);
  }
  // eyes peeking from among the branches
  eyes.push(bigEye(body, -0.32, 1.5, frontZ(-0.32, 1.5) + 0.02, 0.1, '#3fb460', { ry: -0.3, pr: 0.35 }));
  eyes.push(bigEye(body, 0.34, 1.48, frontZ(0.34, 1.48) + 0.02, 0.09, '#4cc46a', { white: '#2a2a2a', ry: 0.3, pr: 0.3 }));
  // stubby root feet with leaves
  const feet = [];
  for (const [x, z, a] of [[-0.38, 0.15, -0.5], [0.38, 0.15, 0.5], [-0.15, 0.32, -0.2], [0.15, 0.32, 0.2], [-0.2, -0.3, -0.3], [0.2, -0.3, 0.3]]) {
    const g = new THREE.Group(); g.position.set(x, 0.32, z); body.add(g);
    ttube(g, [[0, 0.08, 0], [Math.sin(a) * 0.12, -0.12, 0.06 * Math.sign(z)], [Math.sin(a) * 0.25, -0.27, 0.16 * Math.sign(z)], [Math.sin(a) * 0.38, -0.3, 0.24 * Math.sign(z)]], 0.11, BR, taper(1, 0.35), { ol: 0.022 });
    feet.push(g);
  }
  for (const [x, z] of [[-0.3, 0.5], [0.32, 0.5], [0.05, 0.58], [-0.6, 0.3], [0.6, 0.3]]) part(body, LEAF, LEAFS[Math.floor(R() * 4)], { p: [x, 0.18, z], r: [-0.6, 0, R() * 2 - 1], s: [1.1, 1.1, 1], ol: 0.03 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.3, roll: 0.06, bob: 0.05 });
    branches.forEach((g, i) => { g.rotation.z = Math.sin(t * (moving ? 4 : 1.4) + i * 0.8) * 0.05; g.rotation.x = Math.sin(t * 1.1 + i) * 0.04; });
    const s = moving ? Math.sin(t * Math.PI * 1.3) : 0;
    feet.forEach((g, i) => { g.rotation.x = (i % 2 ? s : -s) * 0.2; });
    gems.forEach((m, i) => { m.rotation.y = t * 1.2 + i; });
    blink(t, eyes, 3.8, 0.5);
  } };
};

// ---------------------------------------------------------------- Tempest Sovereign
B.tempest_sovereign = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GRAY = '#8d8c9c', CLOAK = '#bba99b', TEAL = '#2fc4c6', TEALL = '#a8ebe6', BELLY = '#5d5373', HORN = '#7f9be0', GOLD = '#d9b35a';
  const fly = new THREE.Group(); fly.position.y = 0.2; body.add(fly);
  part(fly, G.ball, BELLY, { p: [0, 0.55, 0], s: [0.5, 0.48, 0.45], ol: 0.06 });
  // the head with blue blade-ears and a small gold mark
  const head = new THREE.Group(); head.position.set(0, 1.28, 0.08); head.rotation.z = 0.1; fly.add(head);
  part(head, G.ball, GRAY, { s: [0.46, 0.4, 0.4], ol: 0.06 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.17, -0.02, 0.35); e.rotation.y = s * 0.35; head.add(e); part(e, G.ballLo, INK, { s: [0.1, 0.12, 0.04], ol: 0, unlit: true }); part(e, G.ballLo, '#ffffff', { p: [-0.025, 0.03, 0.03], s: [0.02, 0.02, 0.01], ol: 0, unlit: true }); return e; });
  for (const [x, y] of [[-0.03, 0.2], [0.03, 0.2], [0, 0.24]]) part(head, G.ballLo, GOLD, { p: [x, y + 0.02, 0.34], s: [0.025, 0.025, 0.015], ol: 0.3 });
  const BLADE = slab(smoothShape([[-0.07, 0], [0.07, 0], [0.05, 0.25], [0, 0.5], [-0.05, 0.25]], 3), 0.04);
  for (const s of [-1, 1]) {
    part(head, BLADE, HORN, { p: [s * 0.17, 0.24, -0.05], r: [-0.2, 0, s * -0.4], ol: 0.04 });
    part(head, BLADE, '#b9cbf2', { p: [s * 0.17, 0.26, -0.03], r: [-0.2, 0, s * -0.4], s: [0.5, 0.7, 1], ol: 0 });
  }
  // the blade wings behind the shoulders
  const WING = slab(smoothShape([[0, 0], [0.12, 0.08], [0.55, 0.42], [0.7, 0.62], [0.4, 0.38], [0.1, 0.18]], 3), 0.04);
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.25, 1.05, -0.25); fly.add(w); part(w, WING, HORN, { s: [s, 1, 1], ol: 0.03 }); part(w, WING, '#b9cbf2', { p: [s * 0.05, 0.04, 0.025], s: [s * 0.7, 0.6, 0.5], ol: 0 }); return w; });
  // the storm cloak: taupe, trimmed in teal and white, wrapped round the shoulders
  const CL = [[-0.42, 0.95], [0.42, 0.95], [0.8, 0.62], [1.02, 0.3], [0.85, 0.05], [0.55, 0.0], [0.3, -0.12], [0, 0.05], [-0.3, -0.12], [-0.55, 0.0], [-0.85, 0.05], [-1.02, 0.3], [-0.8, 0.62]];
  const cloak = new THREE.Group(); cloak.position.set(0, 0.25, -0.18); fly.add(cloak);
  part(cloak, bent(CL.map(([x, y]) => [x * 0.9, y * 1.05 - 0.04]), 0.05, 0.85), TEAL, { p: [0, 0, -0.03], ol: 0.03 });
  part(cloak, bent(CL.map(([x, y]) => [x * 0.85, y]), 0.05, 0.9), CLOAK, { ol: 0 });
  // the front folds, crossing at a jewelled clasp
  for (const s of [-1, 1]) {
    part(fly, G.ball, TEAL, { p: [s * 0.4, 0.68, 0.22], r: [0.1, s * 0.3, s * 0.65], s: [0.33, 0.48, 0.2], ol: 0.08 });
    part(fly, G.ball, CLOAK, { p: [s * 0.42, 0.72, 0.26], r: [0.1, s * 0.3, s * 0.65], s: [0.3, 0.44, 0.18], ol: 0 });
    part(fly, G.ball, TEALL, { p: [s * 0.3, 0.48, 0.32], r: [0.1, s * 0.3, s * 0.65], s: [0.08, 0.25, 0.08], ol: 0.1 });
  }
  part(fly, G.cyl, CLOAK, { p: [0, 1.0, 0], s: [0.34, 0.12, 0.3], ol: 0.1 });
  part(fly, new RoundedBoxGeometry(0.14, 0.14, 0.05, 2, 0.02), GOLD, { p: [0, 0.95, 0.31], r: [0, 0, Math.PI / 4], ol: 0.04 });
  const gem = part(fly, OCTA, '#3b8ee0', { p: [0, 0.95, 0.35], s: [0.05, 0.06, 0.025], ol: 0, unlit: true });
  // wind ribbons swirling round it: tapered arcs, teal with a white streak, kept off its face
  const ring = new THREE.Group(); ring.position.y = 0.2; body.add(ring);
  const ribbons = [];
  for (const [a0, span, y0, rise, rr] of [[0.9, 1.0, 1.35, 0.35, 0.95], [-0.9, -1.0, 1.4, 0.3, 0.95], [2.0, 1.1, 1.0, 0.4, 1.0], [-2.1, -1.0, 1.05, 0.45, 1.0],
    [0.35, 0.9, 1.9, 0.2, 0.7], [-0.45, -0.9, 1.85, 0.25, 0.7], [3.1, 1.0, 1.7, 0.3, 0.8]]) {
    const pts = [], ptsW = [];
    for (let k = 0; k <= 4; k++) { const a = a0 + span * k / 4, y = y0 + rise * k / 4 + Math.sin(k / 4 * Math.PI) * 0.1; pts.push([Math.sin(a) * rr, y, Math.cos(a) * rr]); ptsW.push([Math.sin(a) * (rr + 0.04), y + 0.05, Math.cos(a) * (rr + 0.04)]); }
    const g = new THREE.Group(); ring.add(g);
    ttube(g, pts, 0.075, TEAL, (u) => Math.sin(u * Math.PI) * 0.9 + 0.1, { ol: 0.02 });
    ttube(g, ptsW.slice(1, 4), 0.03, '#e6f7f5', (u) => Math.sin(u * Math.PI) * 0.9 + 0.1, { ol: 0 });
    ribbons.push(g);
  }
  const twisters = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 1.0, 0, 0.35); root.add(g);
    for (let k = 0; k < 5; k++) { const tr = new THREE.Mesh(new THREE.TorusGeometry(0.06 + k * 0.035, 0.025, 6, 18), toon(k % 2 ? TEALL : TEAL)); tr.rotation.x = Math.PI / 2; tr.position.set(Math.sin(k) * 0.02, 0.06 + k * 0.1, 0); outline(tr, 0.016); g.add(tr); }
    return g;
  });
  return { root, update(t, moving) {
    fly.position.y = 0.2 + Math.sin(t * 2) * 0.08;
    body.rotation.x = moving ? 0.12 : 0;
    ring.rotation.y = Math.sin(t * (moving ? 2 : 0.8)) * 0.35;
    ribbons.forEach((g, i) => { g.position.y = Math.sin(t * 2.2 + i * 1.3) * 0.06; });
    cloak.rotation.x = -0.05 - (moving ? 0.25 : 0) + Math.sin(t * 2.6) * 0.06;
    const f = Math.sin(t * (moving ? 8 : 3));
    wings[0].rotation.y = 0.3 + f * 0.25; wings[1].rotation.y = -0.3 - f * 0.25;
    twisters.forEach((g, i) => { g.rotation.y = t * 6 * (i ? 1 : -1); g.position.y = Math.abs(Math.sin(t * 2 + i)) * 0.05; });
    head.rotation.z = 0.1 + Math.sin(t * 1.3) * 0.05;
    gem.scale.set(0.05 * (1 + Math.max(0, Math.sin(t * 2.2)) * 0.4), 0.06 * (1 + Math.max(0, Math.sin(t * 2.2)) * 0.4), 0.025);
    blink(t, eyes, 3.2, 0.8);
  } };
};

// ---------------------------------------------------------------- Dragon Overlord
B.dragon_overlord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#eccb8c', GOLDD = '#c99a58', DK = '#2e2b33', RED = '#d8402c', CAPER = '#c9372a';
  body.scale.setScalar(0.93);
  // armoured legs with white claws
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.24, 0.55, 0); body.add(l);
    part(l, G.cyl, DK, { p: [0, -0.22, 0], s: [0.13, 0.4, 0.13], ol: 0.2 });
    part(l, G.ball, GOLD, { p: [0, -0.06, 0.03], s: [0.19, 0.17, 0.19], ol: 0.15 });
    part(l, G.cyl, GOLD, { p: [0, -0.33, 0.02], s: [0.16, 0.22, 0.17], ol: 0.15 });
    part(l, G.ball, GOLD, { p: [0, -0.5, 0.08], s: [0.18, 0.08, 0.22], ol: 0.15 });
    for (const c of [-1, 0, 1]) part(l, G.cone, '#f4f1e8', { p: [c * 0.08, -0.53, 0.28], r: [Math.PI / 2, 0, 0], s: [0.03, 0.08, 0.03], ol: 0.3 });
    return l;
  });
  // torso, belt and chest plate with the red gem
  part(body, G.ball, DK, { p: [0, 0.82, -0.02], s: [0.4, 0.36, 0.32], ol: 0.06 });
  part(body, G.ball, GOLD, { p: [0, 0.86, 0.06], s: [0.36, 0.33, 0.28], ol: 0.06 });
  for (let i = 0; i < 3; i++) part(body, G.ball, GOLD, { p: [0, 0.68 - i * 0.07, 0.2 + i * 0.01], s: [0.26 - i * 0.04, 0.05, 0.12], ol: 0.12 });
  part(body, new RoundedBoxGeometry(0.22, 0.22, 0.06, 2, 0.02), GOLDD, { p: [0, 0.9, 0.33], r: [0, 0, Math.PI / 4], ol: 0.04 });
  part(body, OCTA, RED, { p: [0, 0.9, 0.38], s: [0.08, 0.11, 0.04], ol: 0.2 });
  const glint = part(body, G.ballLo, '#ffffff', { p: [-0.025, 0.94, 0.42], s: [0.02, 0.02, 0.01], ol: 0, unlit: true });
  // shoulders with spiral curls, and clawed arms
  const arms = [-1, 1].map((s) => {
    part(body, G.ball, GOLD, { p: [s * 0.4, 1.05, 0.0], s: [0.2, 0.18, 0.2], ol: 0.12 });
    const sp = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 8, 20, Math.PI * 1.6), toon(GOLDD)); sp.position.set(s * 0.45, 1.07, 0.17); sp.rotation.y = s * 0.4; outline(sp, 0.016); body.add(sp);
    part(body, G.ball, GOLDD, { p: [s * 0.45, 1.07, 0.17], s: [0.035, 0.035, 0.03], ol: 0.3 });
    const a = new THREE.Group(); a.position.set(s * 0.46, 0.92, 0.04); body.add(a);
    part(a, G.cap, GOLD, { p: [s * 0.06, -0.14, 0.02], r: [0, 0, s * 0.35], s: [0.15, 0.2, 0.15], ol: 0.2 });
    part(a, G.ball, GOLD, { p: [s * 0.14, -0.33, 0.06], s: [0.11, 0.1, 0.11], ol: 0.2 });
    for (const c of [-1, 0, 1]) part(a, G.cone, '#f4f1e8', { p: [s * 0.14 + c * 0.05, -0.43, 0.1], r: [Math.PI + 0.3, 0, c * 0.3], s: [0.025, 0.08, 0.025], ol: 0.3 });
    return a;
  });
  // the dragon head: a big golden helm-skull with a snout, black eyes, wide horn-fins and a flame crest
  const head = new THREE.Group(); head.position.set(0, 1.42, 0.04); body.add(head);
  part(head, G.ball, DK, { p: [0, -0.26, 0.0], s: [0.32, 0.16, 0.28], ol: 0.1 });
  part(head, G.ball, GOLD, { s: [0.5, 0.44, 0.44], ol: 0.06 });
  part(head, G.ball, GOLD, { p: [0, -0.2, 0.3], s: [0.3, 0.19, 0.26], ol: 0.08 });
  for (const s of [-1, 1]) part(head, G.ballLo, DK, { p: [s * 0.08, -0.12, 0.54], s: [0.03, 0.02, 0.02], ol: 0, unlit: true });
  arc(head, 0.16, 0.012, Math.PI * 0.6, { p: [0, -0.12, 0.5], rz: Math.PI * 1.2, rx: -0.5 });
  for (const s of [-1, 1]) part(head, G.cone, '#ffffff', { p: [s * 0.1, -0.31, 0.47], r: [Math.PI, 0, 0], s: [0.022, 0.05, 0.015], ol: 0.3 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.19, 0.06, 0.37); e.rotation.set(-0.1, s * 0.4, 0); head.add(e); part(e, G.ballLo, INK, { s: [0.11, 0.14, 0.04], ol: 0, unlit: true }); return e; });
  // the V of the helm between the eyes
  for (const s of [-1, 1]) part(head, G.cyl, GOLDD, { p: [s * 0.08, 0.24, 0.36], r: [0.35, 0, s * 0.8], s: [0.022, 0.26, 0.022], ol: 0 });
  part(head, G.cone, GOLD, { p: [0, 0.15, 0.43], r: [Math.PI + 0.35, 0, 0], s: [0.06, 0.16, 0.035], ol: 0.2 });
  // the wide horn-fins sweeping up and out, and jagged spines on the cheeks
  const HORN = slab(smoothShape([[0, -0.06], [0.16, -0.08], [0.38, 0.15], [0.58, 0.5], [0.8, 0.98], [0.45, 0.52], [0.25, 0.32], [0.06, 0.14]], 4), 0.09);
  for (const s of [-1, 1]) {
    part(head, HORN, GOLD, { p: [s * 0.3, 0.12, -0.08], r: [0, s * -0.35, 0], s: [s * 0.9, 0.85, 1], ol: 0.035 });
    for (const [y, l] of [[-0.02, 0.26], [-0.18, 0.2]]) part(head, G.cone, GOLD, { p: [s * (0.48 + l * 0.35), y, -0.04], r: [0, 0, s * -(Math.PI / 2 + 0.35)], s: [0.07, l, 0.05], ol: 0.15 });
  }
  const crest = flame(head, [0.04, 0.3, -0.02], 0.82, { outer: '#d9442c', rz: -0.3 });
  // the dark cape with red lining
  const cape = new THREE.Group(); cape.position.set(0, 0.05, -0.28); body.add(cape);
  const capePts = [[-0.32, 1.1], [0.32, 1.1], [0.6, 0.6], [0.78, 0.05], [0.5, 0.12], [0.25, 0.0], [0, 0.1], [-0.25, 0.0], [-0.5, 0.12], [-0.78, 0.05], [-0.6, 0.6]];
  part(cape, bent(capePts, 0.05, 0.5), DK, { ol: 0.03 });
  part(cape, bent(capePts.map(([x, y]) => [x * 0.85, y * 0.9 + 0.08]), 0.04, 0.58), CAPER, { p: [0, 0, 0.05], ol: 0 });
  // the tail
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.35); body.add(tail);
  ttube(tail, [[0, 0.1, 0.1], [0.1, -0.15, -0.3], [0.35, -0.3, -0.55], [0.6, -0.3, -0.6]], 0.15, GOLD, taper(1, 0.1), { ol: 0.022 });
  // fire on both sides
  const FK = [1.05, 0.85, 0.6];
  const fires = [fireWall(body, [-0.85, 0.2, -0.65], 1.05, { ry: 0.5 }), fireWall(body, [0.85, 0.1, -0.65], 0.85, { ry: -0.5, flip: -1 }), fireWall(body, [0.45, 0.0, -0.9], 0.6, { ry: -0.2 })];
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    body.rotation.z = moving ? s * 0.05 : 0;
    arms[0].rotation.x = -s * 0.35; arms[1].rotation.x = s * 0.35;
    arms[0].rotation.z = Math.sin(t * 1.6) * 0.06; arms[1].rotation.z = -Math.sin(t * 1.6) * 0.06;
    head.rotation.z = moving ? s * 0.05 : Math.sin(t * 1.1) * 0.04;
    crest.scale.set(0.82, 0.82 * (1 + 0.12 * Math.sin(t * 9)), 0.82);
    cape.rotation.x = -0.06 - (moving ? 0.15 : 0) + Math.sin(t * 2) * 0.05;
    tail.rotation.y = Math.sin(t * (moving ? 5 : 1.8)) * 0.25;
    fires.forEach((f, i) => { const k = FK[i]; f.scale.y = k * (1 + 0.12 * Math.sin(t * 7 + i * 2.1)); f.rotation.z = Math.sin(t * 2.6 + i) * 0.05; });
    glint.scale.setScalar(0.02 * (1 + Math.max(0, Math.sin(t * 2.4)) * 1.2));
    blink(t, eyes, 3.5, 1.2);
  } };
};

// ---------------------------------------------------------------- Frost Empress
B.frost_empress = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#f5f9fc', ICE = '#cbe8f3', ICEM = '#93cde3', ICED = '#5fa8cc', NAVY = '#27314f';
  // the floating ice platform, with crystals dangling under it
  const plat = new THREE.Group(); plat.position.y = 0.22; body.add(plat);
  part(plat, new THREE.CylinderGeometry(0.95, 0.75, 0.18, 6), ICE, { r: [0, Math.PI / 6, 0], ol: 0.04 });
  part(plat, new THREE.CylinderGeometry(0.88, 0.95, 0.04, 6), WH, { p: [0, 0.1, 0], r: [0, Math.PI / 6, 0], ol: 0.04 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + Math.PI / 6 + 0.5; part(plat, OCTA, ICEM, { p: [Math.sin(a) * 0.85, 0.1, Math.cos(a) * 0.85], r: [0.4, a, 0.3], s: [0.08, 0.12, 0.06], ol: 0.2 }); }
  const dangles = [];
  for (const s of [-1, 1]) {
    const d = new THREE.Group(); d.position.set(s * 0.6, -0.08, 0.45); plat.add(d);
    part(d, G.cyl, ICED, { p: [0, -0.04, 0], s: [0.008, 0.08, 0.008], ol: 0 });
    part(d, OCTA, ICEM, { p: [0, -0.12, 0], s: [0.05, 0.07, 0.05], ol: 0.25 });
    dangles.push(d);
  }
  // the gown: tiers of pale blue with crystal hems
  const gown = new THREE.Group(); gown.position.y = 0.32; body.add(gown);
  part(gown, new THREE.CylinderGeometry(0.22, 0.72, 0.75, 28), ICE, { p: [0, 0.38, 0], ol: 0.04 });
  part(gown, new THREE.CylinderGeometry(0.22, 0.55, 0.45, 28), WH, { p: [0, 0.5, 0.06], ol: 0.04 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; part(gown, OCTA, i % 2 ? ICEM : WH, { p: [Math.sin(a) * 0.72, 0.04, Math.cos(a) * 0.72], s: [0.07, 0.1, 0.04], r: [0, a, 0], ol: 0.2 }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; part(gown, OCTA, ICEM, { p: [Math.sin(a) * 0.53, 0.3, Math.cos(a) * 0.53 + 0.05], s: [0.05, 0.07, 0.03], r: [0, a, 0], ol: 0 }); }
  // bodice, bow collar and the neck gem
  part(gown, G.ball, WH, { p: [0, 0.78, 0.0], s: [0.24, 0.16, 0.2], ol: 0.1 });
  for (const s of [-1, 1]) part(gown, G.cone, WH, { p: [s * 0.13, 0.85, 0.15], r: [0.2, 0, s * 1.3], s: [0.08, 0.18, 0.04], ol: 0.15 });
  const gem = part(gown, OCTA, ICED, { p: [0, 0.85, 0.2], s: [0.05, 0.065, 0.03], ol: 0.2 });
  // little arms folded
  for (const s of [-1, 1]) part(gown, G.cap, WH, { p: [s * 0.2, 0.62, 0.14], r: [0.5, 0, s * 0.5], s: [0.1, 0.18, 0.1], ol: 0.2 });
  // the head: white hair, bangs, long locks with crystal clips
  const head = new THREE.Group(); head.position.set(0, 1.42, 0); head.scale.setScalar(1.15); body.add(head);
  part(head, G.ball, WH, { p: [0, 0.04, -0.06], s: [0.46, 0.44, 0.42], ol: 0.05 });
  part(head, G.ball, '#ffffff', { p: [0, -0.04, 0.04], s: [0.38, 0.34, 0.34], ol: 0 });
  for (let i = -3; i <= 3; i++) part(head, G.cone, WH, { p: [i * 0.1, 0.18 - Math.abs(i) * 0.02, 0.33 - Math.abs(i) * 0.04], r: [Math.PI + 0.35, i * 0.15, i * 0.12], s: [0.08, 0.24, 0.04], ol: 0.15 });
  for (const s of [-1, 1]) {
    ttube(head, [[s * 0.36, 0, 0.0], [s * 0.42, -0.35, 0.02], [s * 0.4, -0.7, 0.0], [s * 0.45, -0.95, -0.05]], 0.13, WH, (u) => 1 - u * 0.4, { ol: 0.022 });
    ttube(head, [[s * 0.3, 0.05, -0.25], [s * 0.38, -0.4, -0.3], [s * 0.36, -0.9, -0.28]], 0.15, ICE, (u) => 1 - u * 0.3, { ol: 0.022 });
    part(head, OCTA, ICEM, { p: [s * 0.43, -0.32, 0.12], r: [0, 0, s * 0.4], s: [0.05, 0.08, 0.04], ol: 0.2 });
    part(head, OCTA, ICEM, { p: [s * 0.46, -0.42, 0.08], r: [0, 0, s * -0.3], s: [0.04, 0.06, 0.03], ol: 0.2 });
  }
  // cold eyes: navy with a pale blue lower half, heavy flat lids, a tiny frown
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.15, -0.06, 0.33); e.rotation.y = s * 0.32; head.add(e);
    part(e, G.ballLo, NAVY, { s: [0.095, 0.115, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, '#9fd2ea', { p: [0, -0.05, 0.012], s: [0.075, 0.055, 0.025], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.03, 0.035, 0.02], s: [0.018, 0.018, 0.01], ol: 0, unlit: true });
    return e;
  });
  for (const s of [-1, 1]) part(head, G.cyl, NAVY, { p: [s * 0.155, 0.045, 0.335], r: [0, s * 0.32, Math.PI / 2 - s * 0.12], s: [0.02, 0.2, 0.02], ol: 0, unlit: true });
  part(head, G.cyl, NAVY, { p: [0, -0.2, 0.36], r: [0, 0, Math.PI / 2], s: [0.01, 0.05, 0.01], ol: 0, unlit: true });
  // the crystal crown: a white band set with blue beads, ice points, a tall centre crystal
  const crown = new THREE.Group(); crown.position.set(0, 0.36, -0.04); head.add(crown);
  part(crown, new THREE.CylinderGeometry(0.3, 0.33, 0.12, 24), WH, { ol: 0.04 });
  for (let i = -4; i <= 4; i++) { const a = i * 0.28; part(crown, G.ballLo, ICEM, { p: [Math.sin(a) * 0.33, 0, Math.cos(a) * 0.33], s: [0.025, 0.025, 0.02], ol: 0.3 }); }
  part(crown, OCTA, ICED, { p: [0, 0.0, 0.34], s: [0.045, 0.06, 0.02], ol: 0.25 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; part(crown, OCTA, i % 2 ? ICE : ICEM, { p: [Math.sin(a) * 0.27, 0.15, Math.cos(a) * 0.27], r: [Math.cos(a) * 0.25, 0, -Math.sin(a) * 0.25], s: [0.08, 0.16, 0.06], ol: 0.15 }); }
  const peak = part(crown, OCTA, ICE, { p: [0, 0.24, 0], s: [0.15, 0.24, 0.13], ol: 0.1 });
  part(crown, OCTA, ICEM, { p: [0, 0.24, 0.04], s: [0.08, 0.16, 0.1], ol: 0 });
  // snowflake crystals drifting round her
  const flakes = [];
  for (let i = 0; i < 6; i++) flakes.push(part(root, OCTA, i % 2 ? ICE : WH, { s: [0.04, 0.06, 0.04], ol: 0.25 }));
  return { root, update(t, moving) {
    const f = Math.sin(t * 1.6) * 0.06;
    plat.position.y = 0.22 + f; gown.position.y = 0.32 + f; head.position.y = 1.42 + f;
    body.rotation.z = moving ? Math.sin(t * 2.4) * 0.03 : 0;
    body.position.y = moving ? Math.abs(Math.sin(t * 2.4)) * 0.05 : 0;
    gown.rotation.y = Math.sin(t * 1.2) * 0.05;
    head.rotation.z = Math.sin(t * 0.9) * 0.03;
    dangles.forEach((d, i) => { d.rotation.z = Math.sin(t * 2 + i * 2) * 0.25; });
    flakes.forEach((m, i) => { const a = t * 0.6 + i / 6 * Math.PI * 2; m.position.set(Math.sin(a) * 1.05, 0.6 + i * 0.22 + Math.sin(t * 1.5 + i) * 0.08, Math.cos(a) * 0.8); m.rotation.y = t * 2 + i; });
    peak.rotation.y = t * 0.8;
    gem.scale.set(0.05 * (1 + Math.max(0, Math.sin(t * 2)) * 0.5), 0.065 * (1 + Math.max(0, Math.sin(t * 2)) * 0.5), 0.03);
    blink(t, eyes, 4.5, 0.6);
  } };
};

// ---------------------------------------------------------------- Bone Tyrant
B.bone_tyrant = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BONE = '#f3efe4', GOLD = '#e2aa44', GOLDD = '#b67b28', PUR = '#8b6c9e', GEMS = ['#e04a4a', '#3fb6e0', '#3fbf7a', '#7a4ad0', '#3a5ad8'];
  // the purple robe with a gold hem and bony feet
  const robe = new THREE.Group(); body.add(robe);
  part(robe, new THREE.CylinderGeometry(0.32, 0.68, 1.0, 28), PUR, { p: [0, 0.55, 0], ol: 0.04 });
  part(robe, new THREE.CylinderGeometry(0.69, 0.7, 0.07, 28), GOLD, { p: [0, 0.07, 0], ol: 0.04 });
  part(robe, G.cyl, GOLD, { p: [0, 0.55, 0.5], r: [-0.33, 0, 0], s: [0.035, 0.95, 0.02], ol: 0 });
  for (const s of [-1, 1]) part(body, G.ball, BONE, { p: [s * 0.22, 0.04, 0.68], s: [0.1, 0.05, 0.14], ol: 0.25 });
  // the gold collar with gems and a skull medallion
  part(body, new THREE.TorusGeometry(0.34, 0.07, 10, 28), GOLD, { p: [0, 1.06, 0.02], r: [Math.PI / 2 - 0.15, 0, 0], s: [1, 1, 0.9], ol: 0.1 });
  for (const [x, c] of [[-0.18, 2], [0.18, 0]]) part(body, G.ball, GEMS[c], { p: [x, 1.0, 0.33], s: [0.06, 0.06, 0.04], ol: 0.25 });
  part(body, G.ball, BONE, { p: [0, 0.93, 0.36], s: [0.08, 0.08, 0.05], ol: 0.25 });
  for (const s of [-1, 1]) part(body, G.ballLo, INK, { p: [s * 0.028, 0.94, 0.41], s: [0.018, 0.02, 0.01], ol: 0, unlit: true });
  // gold spiky shoulders
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.42, 1.0, 0], s: [0.18, 0.15, 0.18], ol: 0.12 });
    for (const [a, l] of [[0.3, 0.22], [1.0, 0.2], [1.7, 0.18]]) part(body, G.cone, GOLD, { p: [s * (0.42 + Math.sin(a) * 0.18), 1.0 + Math.cos(a) * 0.15, 0], r: [0, 0, -s * a], s: [0.05, l, 0.05], ol: 0.2 });
  }
  // the white ruff fanned behind the head
  const ruff = new THREE.Group(); ruff.position.set(0, 1.35, -0.22); body.add(ruff);
  const fan = []; for (let i = 0; i <= 12; i++) { const a = 1.9 - i * (3.8 / 12), r = i % 2 ? 0.66 : 0.72; fan.push([Math.sin(a) * r, Math.cos(a) * r * 0.9]); }
  fan.push([-Math.sin(1.9) * 0.3, -0.2], [0, -0.3], [Math.sin(1.9) * 0.3, -0.2]);
  part(ruff, slab(fan, 0.04), BONE, { ol: 0.03 });
  for (let i = 0; i < 9; i++) { const a = -1.6 + i * 0.4; part(ruff, G.cyl, INK, { p: [Math.sin(a) * 0.45, Math.cos(a) * 0.42, 0.035], r: [0, 0, -a], s: [0.008, 0.45, 0.004], ol: 0, unlit: true }); }
  // the skull: big black sockets, a red gem on the brow, teeth
  const head = new THREE.Group(); head.position.set(0, 1.4, 0.05); body.add(head);
  part(head, G.ball, BONE, { s: [0.46, 0.36, 0.4], ol: 0.06 });
  part(head, G.ball, BONE, { p: [0, -0.22, 0.08], s: [0.3, 0.14, 0.26], ol: 0.1 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.18, -0.02, 0.32); e.rotation.y = s * 0.4; head.add(e); part(e, G.ballLo, INK, { s: [0.14, 0.125, 0.04], ol: 0, unlit: true }); return e; });
  part(head, G.ballLo, INK, { p: [0, -0.13, 0.38], s: [0.03, 0.04, 0.02], ol: 0, unlit: true });
  part(head, G.ball, '#d8434a', { p: [0, 0.14, 0.36], s: [0.05, 0.05, 0.035], ol: 0.25 });
  const jaw = new THREE.Group(); jaw.position.set(0, -0.25, 0.25); head.add(jaw);
  for (let i = -3; i <= 3; i++) part(jaw, new RoundedBoxGeometry(0.045, 0.07, 0.03, 1, 0.01), BONE, { p: [i * 0.05, 0, 0.04 - Math.abs(i) * 0.012], r: [0, i * 0.15, 0], ol: 0.03 });
  // the jewelled crown and its star-tipped spikes
  const crown = new THREE.Group(); crown.position.set(0, 0.22, -0.04); head.add(crown);
  part(crown, new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), GOLD, { s: [0.34, 0.32, 0.32], ol: 0.05 });
  part(crown, new THREE.CylinderGeometry(0.37, 0.37, 0.07, 28), GOLDD, { p: [0, 0.02, 0], ol: 0.05 });
  for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; part(crown, G.cyl, GOLDD, { p: [Math.sin(a) * 0.2, 0.2, Math.cos(a) * 0.2], r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], s: [0.02, 0.28, 0.02], ol: 0 }); }
  const jewels = [], jsz = [];
  for (const [th, ph, c, sz] of [[0, 0.5, 0, 0.07], [-0.55, 0.35, 1, 0.06], [0.55, 0.35, 4, 0.055], [-1.1, 0.2, 2, 0.05], [1.1, 0.2, 2, 0.05], [0.3, 0.9, 1, 0.04], [-0.3, 0.9, 0, 0.04]]) { jewels.push(stud(crown, [0, 0, 0], [0.34, 0.32, 0.32], th, ph, sz, GEMS[c], { ol: 0.25, flatness: 0.7 })); jsz.push(sz); }
  const R = rng(9);
  for (let i = 0; i < 40; i++) stud(crown, [0, 0, 0], [0.34, 0.32, 0.32], (R() - 0.5) * 3, 0.15 + R() * 1.2, 0.008, INK);
  const spikes = new THREE.Group(); spikes.position.set(0, 1.55, -0.12); body.add(spikes);
  for (let i = 0; i < 7; i++) {
    const a = -1.35 + i * 0.45, len = 0.55 + (i % 2) * 0.12;
    const g = new THREE.Group(); g.rotation.z = -a; spikes.add(g);
    part(g, G.cyl, GOLD, { p: [0, len / 2 + 0.25, 0], s: [0.03, len, 0.03], ol: 0.4 });
    part(g, STAR, GOLD, { p: [0, len + 0.3, 0], s: [0.09, 0.09, 0.2], ol: 0.05 });
  }
  // bony hands and the staff with a skull and a purple gem
  const hands = [-1, 1].map((s) => {
    const h = new THREE.Group(); h.position.set(s * 0.45, 0.75, 0.2); body.add(h);
    part(h, G.ball, PUR, { p: [0, 0.12, -0.05], s: [0.13, 0.17, 0.13], ol: 0.15 });
    part(h, G.ball, BONE, { p: [0, -0.04, 0.03], s: [0.07, 0.06, 0.07], ol: 0.3 });
    for (const c of [-1, 0, 1]) part(h, G.cyl, BONE, { p: [c * 0.03, -0.1, 0.05], s: [0.012, 0.07, 0.012], ol: 0.6 });
    return h;
  });
  const staff = new THREE.Group(); staff.position.set(0, -0.04, 0.06); staff.rotation.z = -0.12; hands[1].add(staff);
  part(staff, G.cyl, GOLD, { p: [0, 0.1, 0], s: [0.035, 1.5, 0.035], ol: 0.4 });
  for (const y of [-0.35, 0.3]) part(staff, G.cyl, GOLDD, { p: [0, y, 0], s: [0.05, 0.05, 0.05], ol: 0.3 });
  part(staff, G.ball, GOLD, { p: [0, 0.88, 0], s: [0.13, 0.13, 0.13], ol: 0.12 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(staff, G.cone, GOLD, { p: [Math.sin(a) * 0.15, 0.88 + Math.cos(a) * 0.15, 0], r: [0, 0, -a], s: [0.04, 0.12, 0.04], ol: 0.25 }); }
  const orb = part(staff, G.ball, '#8a4ae0', { p: [0, 0.88, 0.1], s: [0.07, 0.08, 0.05], ol: 0.25 });
  const sk = new THREE.Group(); sk.position.set(0, 1.12, 0); staff.add(sk);
  part(sk, G.ball, BONE, { s: [0.11, 0.1, 0.1], ol: 0.2 });
  for (const s of [-1, 1]) part(sk, G.ballLo, INK, { p: [s * 0.04, 0, 0.085], s: [0.03, 0.03, 0.015], ol: 0, unlit: true });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.6, roll: 0.06, bob: 0.05 });
    robe.rotation.z = moving ? 0 : Math.sin(t * 1.5) * 0.015;
    const lift = Math.max(0, Math.sin(t * 1.1)); hands[1].position.y = 0.75 + lift * 0.18; staff.rotation.z = -0.12 - lift * 0.1;
    hands[0].position.z = 0.2 + Math.sin(t * 1.4) * 0.04;
    jaw.position.y = -0.25 - Math.max(0, Math.sin(t * 6)) * (moving ? 0.03 : 0.01);
    orb.scale.set(0.07 * (1 + lift * 0.4), 0.08 * (1 + lift * 0.4), 0.05);
    jewels.forEach((m, i) => { const k = jsz[i] * (1 + Math.max(0, Math.sin(t * 3 + i * 1.3)) * 0.3); m.scale.x = m.scale.y = k; });
    spikes.rotation.z = Math.sin(t * 1.2) * 0.04;
    blink(t, eyes, 4, 0.2);
  } };
};

// ---------------------------------------------------------------- Phantom Lord
B.phantom_lord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const MASK = '#f6f4f8', DK = '#433d55', DK2 = '#5c5470', TEAL = '#3fd2d0', PINK = '#d06ad8', VIO = '#9a6ad8', MIST = ['#a070d8', '#c27ae0', '#7a6ad8', '#d8a0e8'];
  const fly = new THREE.Group(); fly.position.y = 0.35; body.add(fly);
  // the long cape: dark outside, violet within, sweeping wide and down to the ground
  const cape = new THREE.Group(); cape.position.set(0, 0.0, -0.18); fly.add(cape);
  const CP = smoothShape([[-0.3, 1.08], [0.3, 1.08], [0.75, 0.8], [1.08, 0.4], [1.12, 0.0], [0.85, -0.3], [0.45, -0.36], [0.05, -0.3], [-0.35, -0.36], [-0.8, -0.25], [-1.1, 0.1], [-1.0, 0.5], [-0.7, 0.85]], 5);
  part(cape, bent(CP, 0.05, 0.75), DK, { ol: 0.03 });
  part(cape, bent(CP.map(([x, y]) => [x * 0.88, y * 0.9 + 0.05]), 0.04, 0.85), '#8a5cb8', { p: [0, 0, 0.04], ol: 0 });
  // its back sweeps out behind in a long fold
  ttube(cape, [[0, 0.95, -0.05], [0.05, 0.6, -0.3], [0.15, 0.15, -0.5], [0.4, -0.2, -0.6], [0.7, -0.3, -0.5]], 0.3, DK, (u) => 0.9 - u * 0.7, { ol: 0.025 });
  ttube(cape, [[-0.15, 0.85, -0.05], [-0.25, 0.4, -0.3], [-0.45, 0.0, -0.4], [-0.75, -0.2, -0.3]], 0.2, '#6c4c94', (u) => 0.9 - u * 0.7, { ol: 0.022 });
  const streaks = [];
  for (const [x, c, w] of [[-0.72, TEAL, 0.07], [-0.5, PINK, 0.06], [0.52, PINK, 0.06], [0.75, TEAL, 0.07]]) {
    const pts = smoothShape([[x * 0.8 - w, 0.85], [x * 0.8 + w, 0.85], [x + w * 1.2, 0.3], [x * 1.05 + w * 0.5, -0.22], [x * 1.05 - w, 0.0], [x - w * 1.2, 0.35]], 4);
    streaks.push(part(cape, bent(pts, 0.03, 0.85), c, { p: [0, 0, 0.07], ol: 0 }));
  }
  // the flowing robe in front: ribbons of violet, teal, pink and white swirling down and curling aside
  const tail = new THREE.Group(); fly.add(tail);
  ttube(tail, [[0, 0.55, 0.1], [0.02, 0.2, 0.25], [-0.1, -0.12, 0.32], [-0.4, -0.3, 0.3], [-0.75, -0.25, 0.2], [-0.95, -0.05, 0.1]], 0.2, VIO, taper(1, 0.15), { ol: 0.025 });
  ttube(tail, [[0.18, 0.5, 0.15], [0.2, 0.12, 0.33], [0.05, -0.18, 0.42], [-0.3, -0.3, 0.42], [-0.6, -0.22, 0.32]], 0.12, TEAL, taper(1, 0.2), { ol: 0.022 });
  ttube(tail, [[-0.15, 0.5, 0.18], [-0.12, 0.15, 0.36], [-0.25, -0.1, 0.44], [-0.5, -0.15, 0.42]], 0.08, PINK, taper(1, 0.25), { ol: 0.02 });
  ttube(tail, [[0.3, 0.45, 0.05], [0.4, 0.05, 0.2], [0.35, -0.25, 0.3], [0.1, -0.33, 0.38]], 0.09, '#e8e6f0', taper(1, 0.2), { ol: 0.02 });
  // the dark body with teal-and-white armour
  part(fly, G.ball, DK2, { p: [0, 0.75, 0], s: [0.36, 0.38, 0.3], ol: 0.06 });
  part(fly, G.cone, TEAL, { p: [0, 0.8, 0.27], r: [Math.PI + 0.2, 0, 0], s: [0.12, 0.3, 0.05], ol: 0.15 });
  part(fly, G.cone, MASK, { p: [0, 0.86, 0.3], r: [Math.PI + 0.2, 0, 0], s: [0.06, 0.16, 0.03], ol: 0 });
  for (const s of [-1, 1]) {
    part(fly, G.ball, MASK, { p: [s * 0.34, 1.0, 0.02], s: [0.17, 0.12, 0.17], ol: 0.12 });
    part(fly, G.cone, TEAL, { p: [s * 0.46, 1.06, 0.02], r: [0, 0, s * -1.1], s: [0.06, 0.2, 0.06], ol: 0.2 });
  }
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.38, 0.92, 0.05); fly.add(a);
    part(a, G.cap, DK, { p: [s * 0.08, -0.18, 0.06], r: [0.3, 0, s * 0.5], s: [0.13, 0.25, 0.13], ol: 0.2 });
    part(a, G.cone, TEAL, { p: [s * 0.17, -0.36, 0.15], r: [Math.PI - 0.4, 0, s * 0.5], s: [0.07, 0.2, 0.07], ol: 0.2 });
    for (const c of [-1, 1]) part(a, G.cone, MASK, { p: [s * 0.2 + c * 0.04, -0.45, 0.2], r: [Math.PI - 0.5, 0, c * 0.3], s: [0.02, 0.08, 0.02], ol: 0.3 });
    return a;
  });
  // the mask: white, big dark eyes with a violet sheen, a horned crest
  const head = new THREE.Group(); head.position.set(0, 1.32, 0.05); fly.add(head);
  part(head, G.ball, MASK, { s: [0.34, 0.36, 0.3], ol: 0.06 });
  for (const s of [-1, 1]) part(head, G.cone, MASK, { p: [s * 0.36, 0.03, -0.02], r: [0, 0, s * -1.6], s: [0.08, 0.24, 0.06], ol: 0.15 });
  for (const s of [-1, 1]) part(head, G.cone, TEAL, { p: [s * 0.3, -0.15, 0.05], r: [0, 0, s * -2.4], s: [0.06, 0.18, 0.05], ol: 0.15 });
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.13, -0.04, 0.27); e.rotation.y = s * 0.35; head.add(e);
    part(e, G.ballLo, DK, { s: [0.1, 0.12, 0.04], ol: 0.4, unlit: true });
    part(e, G.ballLo, '#120f1c', { p: [0, 0, 0.02], s: [0.075, 0.09, 0.03], ol: 0, unlit: true });
    part(e, G.ballLo, VIO, { p: [0.02, -0.04, 0.035], s: [0.035, 0.035, 0.01], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [-0.03, 0.04, 0.04], s: [0.018, 0.018, 0.01], ol: 0, unlit: true });
    return e;
  });
  const crest = new THREE.Group(); crest.position.set(0, 0.2, 0.1); head.add(crest);
  part(crest, G.cone, MASK, { p: [0, 0.22, 0], s: [0.1, 0.45, 0.06], ol: 0.12 });
  part(crest, G.cone, PINK, { p: [0, 0.13, 0.05], s: [0.06, 0.22, 0.03], ol: 0 });
  part(crest, OCTA, TEAL, { p: [0, 0.0, 0.08], s: [0.05, 0.06, 0.03], ol: 0.25 });
  for (const s of [-1, 1]) part(crest, G.cone, DK2, { p: [s * 0.12, 0.08, -0.03], r: [0, 0, s * -0.5], s: [0.06, 0.28, 0.05], ol: 0.15 });
  // the swirl of white-and-teal ribbon over its head
  const swirl = new THREE.Group(); swirl.position.set(0.1, 1.55, -0.15); fly.add(swirl);
  ttube(swirl, [[-0.4, -0.05, 0.1], [-0.3, 0.3, 0], [0.05, 0.42, -0.05], [0.4, 0.25, 0], [0.6, -0.05, 0.05], [0.8, -0.35, 0.1]], 0.1, '#e8e6f0', taper(0.6, 1), { ol: 0.022 });
  ttube(swirl, [[-0.4, -0.1, 0.18], [-0.22, 0.28, 0.1], [0.1, 0.4, 0.06], [0.4, 0.22, 0.1], [0.52, -0.05, 0.14]], 0.05, TEAL, taper(0.5, 1), { ol: 0.02 });
  // purple mist curling round its sides and back
  const mist = [];
  const R = rng(13);
  for (let i = 0; i < 12; i++) {
    const a = 1.0 + i / 11 * (Math.PI * 2 - 2.0), r = 0.85 + R() * 0.3, s = 0.12 + R() * 0.1;
    mist.push([part(root, G.ball, MIST[i % 4], { p: [Math.sin(a) * r, 0.1 + R() * 0.5, Math.cos(a) * r * 0.7 - 0.1], s: [s, s * 0.8, s], ol: 0.12 }), s, i]);
  }
  return { root, update(t, moving) {
    fly.position.y = 0.35 + Math.sin(t * 1.8) * 0.1;
    body.rotation.x = moving ? 0.1 : 0;
    cape.rotation.x = -0.08 - (moving ? 0.25 : 0) + Math.sin(t * 2.2) * 0.07;
    cape.rotation.y = Math.sin(t * 1.3) * 0.06;
    tail.rotation.z = Math.sin(t * 1.8) * 0.08; tail.rotation.y = Math.sin(t * 1.4) * 0.15;
    swirl.rotation.y = Math.sin(t * 1.1) * 0.3; swirl.rotation.z = Math.sin(t * 1.7) * 0.06;
    arms[0].rotation.x = Math.sin(t * 1.6) * 0.15 - 0.1; arms[1].rotation.x = Math.sin(t * 1.6 + 1.5) * 0.15 - 0.1;
    head.rotation.z = Math.sin(t * 0.9) * 0.05;
    for (const [m, s, i] of mist) { const k = 1 + Math.sin(t * 1.5 + i * 1.7) * 0.18; m.scale.set(s * k, s * 0.8 * k, s * k); }
    blink(t, eyes, 3.7, 0.9);
  } };
};

export default B;
