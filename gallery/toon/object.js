// The object family in cartoon 3D, built from the paintings in the hero style.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers ----
const V3 = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
const BOX = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
// a thin flat shape with smoothed normals, so its outline stays unbroken
function sslab(points, depth = 0.04) {
  let g = slab(points, depth); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals(); return g;
}
// a tube along points that tapers from r0 to r1
function taper(parent, pts, r0, r1, color, { segs = 24, rad = 10, ol = true } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(curve, segs, 1, rad, false);
  const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    curve.getPointAt(i / segs, c); const r = r0 + (r1 - r0) * i / segs;
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pa, k).sub(c).multiplyScalar(r).add(c); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon(color)); m.castShadow = true; if (ol) outline(m, 0.02); parent.add(m); return m;
}
// a straight rod from a to b
function limb(parent, a, b, r, color, ol = 0.5) {
  const A = V3(a), B = V3(b), d = B.clone().sub(A), L = d.length();
  const m = part(parent, G.cyl, color, { p: A.clone().lerp(B, 0.5).toArray(), s: [r, L, r], ol });
  m.quaternion.setFromUnitVectors(UP, d.normalize()); return m;
}
// a jointed limb in its own group (for swinging): rods through the points with ball joints
function chain(parent, pos, pts, r0, r1, color, jc) {
  const g = new THREE.Group(); g.position.set(...pos); parent.add(g);
  const all = [[0, 0, 0], ...pts];
  for (let i = 0; i < all.length - 1; i++) {
    const r = r0 + (r1 - r0) * i / Math.max(1, all.length - 2);
    limb(g, all[i], all[i + 1], r, color);
    part(g, G.ballLo, jc || color, { p: all[i], s: [r * 1.4, r * 1.4, r * 1.4], ol: 0.3 });
  }
  return g;
}
// a sharp, angled almond eye with a small pupil (blinkable group)
function sharpEye(parent, x, y, z, s, iris = '#f2c843', { tilt = 0.35, ry = 0.25, rx = 0, white = '#ffffff', pupil = INK } = {}) {
  const side = Math.sign(x) || 1;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, side * ry, side * tilt); parent.add(g);
  part(g, G.ballLo, white, { s: [s, s * 0.6, s * 0.3], ol: 0.3 });
  part(g, G.ballLo, iris, { p: [-side * s * 0.22, -s * 0.04, s * 0.2], s: [s * 0.42, s * 0.5, s * 0.15], ol: 0, unlit: true });
  part(g, G.ballLo, pupil, { p: [-side * s * 0.24, -s * 0.04, s * 0.3], s: [s * 0.17, s * 0.32, s * 0.08], ol: 0, unlit: true });
  return g;
}
function brow(parent, x, y, z, w, { tilt = 0.45, th = 0.035, color = INK, ry = 0.25 } = {}) {
  const side = Math.sign(x) || 1;
  return part(parent, BOX, color, { p: [x, y, z], r: [0, side * ry, side * tilt], s: [w, th, th * 1.2], ol: 0 });
}
// a cocky crescent grin full of teeth, bent to sit on a round face of radius R
function grin(parent, { p, w, h, R = 0, rx = 0, ry = 0, rz = 0, top = 6, bot = 5, inside = '#5c1a1e', teeth = '#ffffff', up = 0.35, tl = 1.8 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(rx, ry, rz); parent.add(g);
  const N = 16, pts = [];
  const yt = (x) => up * h * (x / w) ** 2, yb = (x) => up * h * (x / w) ** 2 - h * (1 - (x / w) ** 2);
  for (let i = 0; i <= N; i++) { const x = -w + 2 * w * i / N; pts.push([x, yt(x)]); }
  for (let i = N - 1; i > 0; i--) { const x = -w + 2 * w * i / N; pts.push([x, yb(x)]); }
  const bend = (x) => R ? -(x * x) / (2 * R) : 0;
  const geo = sslab(pts, 0.02), pa = geo.attributes.position;
  for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) + bend(pa.getX(i)));
  geo.computeVertexNormals();
  part(g, geo, inside, { ol: 0.3, unlit: true });
  const tw = w / Math.max(top, 1) * 0.95;
  for (let i = 0; i < top; i++) { const x = (-1 + (2 * i + 1) / top) * w * 0.86; part(g, G.cone, teeth, { p: [x, yt(x) - tw * tl * 0.45, 0.03 + bend(x)], r: [Math.PI, 0, 0], s: [tw * 0.55, tw * tl, tw * 0.3], ol: 0, unlit: true }); }
  for (let i = 0; i < bot; i++) { const x = (-1 + (2 * i + 1) / bot) * w * 0.66; part(g, G.cone, teeth, { p: [x, yb(x) + tw * tl * 0.4, 0.03 + bend(x)], s: [tw * 0.5, tw * tl * 0.85, tw * 0.3], ol: 0, unlit: true }); }
  return g;
}
// a two-tone flame, crossed so it reads from every side; scale.y flickers it
const FL = [[0, 0], [0.2, 0.07], [0.28, 0.28], [0.2, 0.5], [0.26, 0.74], [0.08, 0.64], [0, 1], [-0.1, 0.72], [-0.25, 0.58], [-0.19, 0.38], [-0.27, 0.2], [-0.16, 0.05]];
function flame(parent, p, s, { r = [0, 0, 0], c1 = '#ee6a2a', c2 = '#f9cd4c', cross = true } = {}) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const d = 0.02 + 0.03 * s;
  const outer = sslab(smoothShape(FL.map(([x, y]) => [x * s, y * s]), 5), d);
  const inner = sslab(smoothShape(FL.map(([x, y]) => [x * s * 0.55, y * s * 0.62]), 5), 0.01);
  for (const ry of cross ? [0, Math.PI / 2] : [0]) {
    const k = new THREE.Group(); k.rotation.y = ry; g.add(k);
    part(k, outer, c1, { ol: 0.3 });
    for (const z of [-1, 1]) part(k, inner, c2, { p: [0, s * 0.02, z * (d / 2 + 0.02)], ol: 0, unlit: true });
  }
  return g;
}
const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const claws = (parent, p, n, len, color, { spread = 0.045, r = [Math.PI / 2, 0, 0] } = {}) => {
  for (let i = 0; i < n; i++) part(parent, G.cone, color, { p: [p[0] + (i - (n - 1) / 2) * spread, p[1], p[2]], r, s: [len * 0.3, len, len * 0.3], ol: 0.3 });
};

const O = {};

// ---- Lantern Imp: a mint lizard with red antlers and four orange eyes, a paper lantern dangling from a stalk ----
O.lantern_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const MINT = '#8fd8b6', MINT_D = '#5fae94', RED = '#e0542a', CREAM = '#eef5e4', LAN = '#f6b23c';
  part(body, G.ball, MINT, { p: [0, 0.62, -0.05], s: [0.36, 0.34, 0.52], ol: 0.06 });
  part(body, G.ball, CREAM, { p: [0, 0.54, 0.1], s: [0.27, 0.25, 0.4], ol: 0 });
  for (const z of [-0.32, -0.08, 0.16]) { const f = Math.sqrt(1 - ((z + 0.05) / 0.52) ** 2) * 1.04; part(body, G.ball, RED, { p: [0, 0.62, z], s: [0.36 * f, 0.34 * f, 0.06], ol: 0.1 }); }
  // the neck and head
  taper(body, [[0, 0.75, 0.22], [0, 0.95, 0.36], [0, 1.08, 0.42]], 0.17, 0.14, MINT);
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.12, 0.45); body.add(head);
  part(head, G.ball, MINT, { s: [0.27, 0.24, 0.27], ol: 0.08 });
  part(head, G.ball, MINT, { p: [0, -0.07, 0.2], s: [0.21, 0.14, 0.2], ol: 0.1 });
  for (const s of [-1, 1]) part(head, G.cone, MINT_D, { p: [s * 0.24, 0.08, -0.12], r: [-1.2, 0, s * -0.6], s: [0.08, 0.32, 0.04], ol: 0.2 });
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.08, 0.18, -0.04], [s * 0.13, 0.4, -0.06], [s * 0.2, 0.62, -0.14]], 0.035, 0.01, RED);
    taper(head, [[s * 0.13, 0.38, -0.06], [s * 0.24, 0.46, -0.04], [s * 0.32, 0.52, 0]], 0.025, 0.008, RED);
  }
  const eyes = [];
  for (const s of [-1, 1]) for (const [x, y, z, r] of [[0.1, 0.1, 0.22, 0.065], [0.2, 0.02, 0.17, 0.055]]) {
    const e = new THREE.Group(); e.position.set(s * x, y, z); e.rotation.y = s * 0.4; head.add(e); eyes.push(e);
    part(e, G.ballLo, '#f49a2a', { s: [r, r, r * 0.6], ol: 0.3 });
    part(e, G.ballLo, INK, { p: [0, 0, r * 0.5], s: [r * 0.25, r * 0.7, r * 0.2], ol: 0, unlit: true });
  }
  brow(head, -0.12, 0.17, 0.22, 0.12, { color: MINT_D, th: 0.04 }); brow(head, 0.12, 0.17, 0.22, 0.12, { color: MINT_D, th: 0.04 });
  grin(head, { p: [0, -0.1, 0.385], w: 0.17, h: 0.1, R: 0.22, top: 7, bot: 6 });
  const tongue = new THREE.Group(); tongue.position.set(0, -0.17, 0.36); head.add(tongue);
  taper(tongue, [[0, 0, 0], [0.03, -0.22, 0.14], [-0.04, -0.45, 0.12], [0.04, -0.62, 0]], 0.05, 0.025, '#c8304e');
  // the lantern on its stalk
  taper(head, [[0, 0.2, -0.06], [0.15, 0.44, 0.06], [0.36, 0.46, 0.3], [0.44, 0.32, 0.42]], 0.035, 0.022, RED);
  const lan = new THREE.Group(); lan.position.set(0.44, 0.32, 0.42); head.add(lan);
  limb(lan, [0, 0, 0], [0, -0.08, 0], 0.01, INK, 0);
  const lb = new THREE.Group(); lb.position.y = -0.24; lan.add(lb);
  const prof = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + Math.PI * i / 12; prof.push([0.02 + 0.17 * Math.cos(a), 0.15 * Math.sin(a)]); }
  prof[0][0] = 0.0; prof[12][0] = 0.0;
  part(lb, lathe(prof), LAN, { ol: 0.1 });
  for (const y of [-0.075, 0, 0.075]) { const r = 0.02 + 0.17 * Math.cos(Math.asin(y / 0.15)); const ring = new THREE.Mesh(new THREE.TorusGeometry(r + 0.003, 0.008, 6, 32), flat('#b8641e')); ring.rotation.x = Math.PI / 2; ring.position.y = y; lb.add(ring); }
  for (const y of [-0.16, 0.16]) part(lb, G.cyl, '#3a2a2a', { p: [0, y, 0], s: [0.08, 0.04, 0.08], ol: 0.3 });
  part(lb, G.cone, '#d8452e', { p: [0, -0.26, 0], r: [Math.PI, 0, 0], s: [0.04, 0.12, 0.04], ol: 0.3 });
  part(lb, G.ballLo, '#ffe9a0', { p: [0.0, 0.0, 0.17], s: [0.06, 0.08, 0.02], ol: 0, unlit: true });
  // four clawed legs, orange-red below the knee
  const legs = [];
  for (const [x, z] of [[-1, 0.28], [1, 0.28], [-1, -0.38], [1, -0.38]]) {
    const L = new THREE.Group(); L.position.set(x * 0.27, 0.58, z); body.add(L); legs.push(L);
    part(L, G.ball, MINT, { s: [0.13, 0.15, 0.15], ol: 0.2 });
    limb(L, [0, 0, 0], [x * 0.12, -0.25, 0.05], 0.065, MINT);
    part(L, G.ballLo, RED, { p: [x * 0.12, -0.25, 0.05], s: [0.07, 0.07, 0.07], ol: 0.3 });
    limb(L, [x * 0.12, -0.25, 0.05], [x * 0.14, -0.5, 0.08], 0.05, RED);
    part(L, G.ball, RED, { p: [x * 0.14, -0.53, 0.12], s: [0.08, 0.05, 0.11], ol: 0.2 });
    claws(L, [x * 0.14, -0.55, 0.22], 3, 0.08, '#2a2a30');
  }
  // fin wings on the shoulders
  const finPts = smoothShape([[0, 0], [0.25, 0.12], [0.55, 0.02], [0.42, -0.08], [0.2, -0.1]], 6);
  const fins = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.28, 0.82, 0.12); w.rotation.set(0, s * -0.7, s * 0.3); body.add(w); part(w, sslab(finPts, 0.035), MINT_D, { s: [s * 0.7, 0.7, 1], ol: 0.1 }); return w; });
  // the tail, flames on the back and the tail tip
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.5); body.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.04, -0.3], [0, 0.1, -0.55], [0, 0.32, -0.62]], 0.11, 0.04, MINT);
  const flames = [flame(tail, [0, 0.3, -0.62], 0.36), flame(body, [0, 0.9, -0.22], 0.3, { r: [-0.3, 0, 0] }), flame(body, [0, 0.86, 0.05], 0.22, { r: [-0.2, 0, 0] })];
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.6) : 0;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.5; legs[1].rotation.x = legs[2].rotation.x = -s * 0.5;
    head.rotation.y = Math.sin(t * 0.9) * 0.15; head.rotation.z = moving ? s * 0.05 : 0;
    lan.rotation.z = Math.sin(t * 2.2) * 0.25; lan.rotation.x = Math.sin(t * 1.7) * 0.18;
    lb.scale.setScalar(1 + 0.03 * Math.sin(t * 9));
    tongue.rotation.x = Math.sin(t * 3) * 0.15; tongue.rotation.z = Math.sin(t * 2.3) * 0.12;
    tail.rotation.y = Math.sin(t * 2) * 0.25;
    fins[0].rotation.z = -0.3 + Math.sin(t * 4) * 0.12; fins[1].rotation.z = 0.3 - Math.sin(t * 4) * 0.12;
    for (let i = 0; i < flames.length; i++) { flames[i].scale.y = 1 + 0.2 * Math.sin(t * 12 + i * 1.9); flames[i].scale.x = 1 - 0.08 * Math.sin(t * 9 + i); }
    blink(t, eyes, 3.3);
  } };
};

// ---- Teapot Gremlin: a round blue kettle with a handle arching over its head, tusks and a huge grin, steaming spout ----
O.teapot_gremlin = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#5cb0d4', LIGHT = '#8ad8de', NAVY = '#363f7e';
  const pot = new THREE.Group(); pot.position.y = 0.8; body.add(pot);
  part(pot, G.ball, BLUE, { s: [0.6, 0.46, 0.52], ol: 0.06 });
  part(pot, G.ball, NAVY, { p: [0, -0.2, 0], s: [0.55, 0.3, 0.47], ol: 0 });
  // lid, collars and the arching handle
  const lid = new THREE.Group(); lid.position.y = 0.43; pot.add(lid);
  part(lid, G.cyl, LIGHT, { s: [0.17, 0.08, 0.17], ol: 0.1 });
  part(lid, G.ball, LIGHT, { p: [0, 0.07, 0], s: [0.07, 0.06, 0.07], ol: 0.2 });
  for (const s of [-1, 1]) part(pot, G.cyl, LIGHT, { p: [s * 0.32, 0.42, 0], s: [0.1, 0.1, 0.1], ol: 0.2 });
  part(pot, new THREE.TorusGeometry(0.32, 0.06, 10, 28, Math.PI), LIGHT, { p: [0, 0.44, 0], ol: 0.1 });
  part(pot, G.cone, LIGHT, { p: [0, 0.86, 0], s: [0.07, 0.14, 0.04], ol: 0.2 });
  // the face: angry orange eyes and a wide toothy grin with two tusks
  const eyes = [sharpEye(pot, -0.17, 0.17, 0.44, 0.1, '#ff5a1e', { tilt: 0.3 }), sharpEye(pot, 0.17, 0.17, 0.44, 0.1, '#ff5a1e', { tilt: 0.3 })];
  brow(pot, -0.17, 0.26, 0.43, 0.17, { th: 0.04, color: NAVY, tilt: 0.4 }); brow(pot, 0.17, 0.26, 0.43, 0.17, { th: 0.04, color: NAVY, tilt: 0.4 });
  grin(pot, { p: [0, -0.02, 0.5], w: 0.42, h: 0.27, R: 0.5, rx: -0.2, top: 8, bot: 7, inside: '#a8321e', teeth: '#f4f4ec', tl: 1.4 });
  for (const s of [-1, 1]) part(pot, G.cone, LIGHT, { p: [s * 0.12, -0.08, 0.55], r: [Math.PI + 0.2, 0, 0], s: [0.055, 0.22, 0.035], ol: 0.2 });
  // the spout, rising on its right side, with a steaming tip
  taper(pot, [[0.48, -0.08, 0.05], [0.7, 0.02, 0.08], [0.84, 0.22, 0.08], [0.88, 0.42, 0.05]], 0.13, 0.065, BLUE);
  part(pot, new THREE.TorusGeometry(0.07, 0.025, 8, 20), LIGHT, { p: [0.88, 0.42, 0.05], r: [Math.PI / 2 - 0.2, 0, 0], ol: 0.2 });
  const steam = [0, 1, 2, 3].map(() => part(pot, G.ballLo, '#e8f8fb', { s: [0.08, 0.08, 0.08], ol: 0.2 }));
  // four spindly legs
  const legs = [];
  for (const [x, z] of [[-1, 0.2], [1, 0.2], [-1, -0.2], [1, -0.2]]) {
    const L = chain(pot, [x * 0.26, -0.34, z], [[x * 0.16, -0.16, z * 0.3], [x * 0.14, -0.43, z * 0.3]], 0.05, 0.045, BLUE);
    part(L, G.ball, LIGHT, { p: [x * 0.15, -0.44, z * 0.3 + 0.05], s: [0.08, 0.04, 0.11], ol: 0.2 });
    legs.push(L);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 3) : 0;
    pot.position.y = 0.8 + (moving ? Math.abs(s) * 0.06 : Math.sin(t * 2) * 0.01);
    pot.rotation.z = moving ? s * 0.07 : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.55; legs[1].rotation.x = legs[2].rotation.x = -s * 0.55;
    lid.position.y = 0.43 + Math.max(0, Math.sin(t * 17)) * (moving ? 0.04 : 0.012);
    lid.rotation.z = Math.sin(t * 13) * 0.05;
    for (let i = 0; i < 4; i++) {
      const ph = (t * 0.7 + i / 4) % 1;
      steam[i].position.set(0.9 + ph * 0.12 + Math.sin(t * 3 + i) * 0.03, 0.5 + ph * 0.55, 0.05);
      steam[i].scale.setScalar(0.04 + ph * 0.1 * (1 - ph * 0.5));
    }
    blink(t, eyes, 3.5, 0.6);
  } };
};

// ---- Puppet Soldier: a box-headed wooden puppet with one green eye and a snapping jaw, dangling from its control bar ----
O.puppet_soldier = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TAN = '#d6a868', TAN_L = '#ecc98e', WOOD = '#9a6040', WOOD_D = '#7a4a30';
  const swing = new THREE.Group(); swing.position.y = 1.95; body.add(swing);
  limb(swing, [-0.3, 0, 0], [0.3, 0, 0], 0.03, TAN_L); limb(swing, [0, 0, -0.2], [0, 0, 0.2], 0.03, TAN_L);
  limb(swing, [-0.2, 0, 0], [-0.15, -0.62, 0], 0.009, '#d8452e', 0); limb(swing, [0.2, 0, 0], [0.15, -0.62, 0], 0.009, '#4a8ad0', 0);
  const pup = new THREE.Group(); pup.position.y = -1.95; swing.add(pup);
  // the box head with peg horns, a carved window, a big green eye and a nutcracker jaw
  part(pup, BOX, TAN, { p: [0, 1.16, 0], s: [0.52, 0.36, 0.46], ol: 0.05 });
  for (const [x, z, rz, h] of [[-0.14, 0.04, 0.35, 0.22], [0.03, -0.06, -0.05, 0.2], [0.18, 0.06, -0.55, 0.22]]) part(pup, G.cyl, TAN_L, { p: [x - Math.sin(rz) * h * 0.4, 1.34 + h * 0.4, z], r: [0, 0, rz], s: [0.035, h, 0.035], ol: 0.3 });
  part(pup, BOX, '#3a2418', { p: [0.262, 1.16, -0.02], s: [0.01, 0.1, 0.15], ol: 0, unlit: true });
  const eyeG = new THREE.Group(); eyeG.position.set(-0.1, 1.18, 0.235); pup.add(eyeG);
  part(eyeG, G.cyl, '#f6f2e2', { r: [Math.PI / 2, 0, 0], s: [0.13, 0.03, 0.13], ol: 0.3 });
  part(eyeG, G.cyl, '#5cbf4a', { p: [0, 0, 0.012], r: [Math.PI / 2, 0, 0], s: [0.1, 0.02, 0.1], ol: 0, unlit: true });
  part(eyeG, G.cyl, '#3e9a34', { p: [0, 0, 0.018], r: [Math.PI / 2, 0, 0], s: [0.065, 0.02, 0.065], ol: 0, unlit: true });
  part(eyeG, G.cyl, INK, { p: [0, 0, 0.024], r: [Math.PI / 2, 0, 0], s: [0.03, 0.02, 0.03], ol: 0, unlit: true });
  part(eyeG, G.ballLo, '#ffffff', { p: [-0.035, 0.035, 0.03], s: [0.018, 0.018, 0.01], ol: 0, unlit: true });
  brow(pup, -0.1, 1.31, 0.235, 0.2, { th: 0.035, tilt: -0.25, ry: 0 });
  brow(pup, 0.13, 1.25, 0.235, 0.12, { th: 0.035, tilt: 0.3, ry: 0 });
  part(pup, G.ballLo, INK, { p: [0.13, 1.19, 0.235], s: [0.03, 0.035, 0.01], ol: 0, unlit: true });
  part(pup, BOX, '#4a1a14', { p: [0, 0.965, 0.02], s: [0.44, 0.05, 0.4], ol: 0, unlit: true });
  for (let i = 0; i < 6; i++) part(pup, G.cone, '#ffffff', { p: [-0.17 + i * 0.068, 0.96, 0.21], r: [Math.PI, 0, 0], s: [0.025, 0.06, 0.015], ol: 0, unlit: true });
  const jaw = new THREE.Group(); jaw.position.set(0, 0.95, -0.2); pup.add(jaw);
  part(jaw, BOX, TAN, { p: [0, -0.05, 0.2], s: [0.46, 0.09, 0.42], ol: 0.05 });
  for (let i = 0; i < 5; i++) part(jaw, G.cone, '#ffffff', { p: [-0.14 + i * 0.07, 0.0, 0.39], s: [0.025, 0.055, 0.015], ol: 0, unlit: true });
  // the jointed wooden body
  limb(pup, [0, 0.9, 0], [0, 0.78, 0], 0.05, WOOD);
  part(pup, BOX, TAN, { p: [0, 0.64, 0], s: [0.36, 0.28, 0.26], ol: 0.05 });
  part(pup, BOX, TAN_L, { p: [0, 0.77, 0.02], s: [0.42, 0.05, 0.3], ol: 0.1 });
  part(pup, G.ballLo, '#c88a3a', { p: [0, 0.66, 0.135], s: [0.04, 0.04, 0.02], ol: 0.3 });
  part(pup, G.ball, WOOD, { p: [0, 0.47, 0], s: [0.1, 0.08, 0.1], ol: 0.2 });
  part(pup, BOX, TAN, { p: [0, 0.4, 0], s: [0.28, 0.1, 0.2], ol: 0.08 });
  const arms = [-1, 1].map((s) => chain(pup, [s * 0.22, 0.74, 0], [[s * 0.1, -0.22, 0.04], [s * 0.12, -0.42, 0.12]], 0.035, 0.03, WOOD, WOOD_D));
  for (const [i, s] of [[0, -1], [1, 1]]) part(arms[i], G.ball, TAN, { p: [s * 0.12, -0.45, 0.13], s: [0.06, 0.06, 0.06], ol: 0.2 });
  // the toy sword in its right hand
  const sword = new THREE.Group(); sword.position.set(-0.12, -0.45, 0.13); sword.rotation.set(0.5, 0, 0.35); arms[0].add(sword);
  part(sword, G.cyl, '#6a4a8a', { s: [0.03, 0.16, 0.03], ol: 0.3 });
  for (const y of [-0.04, 0.03]) part(sword, G.cyl, '#d8c8e0', { p: [0, y, 0], s: [0.032, 0.015, 0.032], ol: 0 });
  part(sword, BOX, '#e8b83a', { p: [0, 0.1, 0], s: [0.16, 0.035, 0.06], ol: 0.2 });
  part(sword, BOX, '#d8452e', { p: [0, 0.38, 0], s: [0.07, 0.5, 0.025], ol: 0.1 });
  part(sword, BOX, '#f2cf52', { p: [0, 0.66, 0], s: [0.07, 0.1, 0.025], ol: 0.2 });
  const legs = [-1, 1].map((s) => {
    const L = chain(pup, [s * 0.1, 0.35, 0], [[s * 0.02, -0.16, 0.04], [0, -0.3, 0]], 0.04, 0.035, WOOD, WOOD_D);
    part(L, BOX, TAN, { p: [0, -0.32, 0.05], s: [0.1, 0.05, 0.17], ol: 0.2 });
    return L;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.1); pup.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.15, -0.25], [0.12, -0.3, -0.55], [0.32, -0.33, -0.75]], 0.045, 0.025, WOOD);
  part(tail, G.cyl, TAN, { p: [0.33, -0.33, -0.76], r: [0, 0.8, Math.PI / 2], s: [0.04, 0.06, 0.04], ol: 0.3 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    swing.rotation.z = Math.sin(t * 1.6) * 0.07; swing.rotation.x = Math.sin(t * 1.1) * 0.04;
    body.position.y = moving ? Math.abs(s) * 0.06 : Math.sin(t * 2.2) * 0.02;
    legs[0].rotation.x = moving ? s * 0.6 : Math.sin(t * 1.7) * 0.12; legs[1].rotation.x = moving ? -s * 0.6 : Math.sin(t * 1.7 + 1) * 0.12;
    arms[0].rotation.x = moving ? -s * 0.5 - 0.2 : -0.2 + Math.sin(t * 1.4) * 0.1; arms[1].rotation.x = moving ? s * 0.5 : Math.sin(t * 1.4 + 2) * 0.1;
    jaw.rotation.x = Math.max(0, Math.sin(t * (moving ? 6 : 2.5))) * 0.3;
    tail.rotation.y = Math.sin(t * 1.8) * 0.3;
    eyeG.scale.y = ((t + 1.1) % 3.7) < 0.12 ? 0.15 : 1;
  } };
};

// ---- Clay Jar: a cracked clay jar with a brass cap, hollow eyes and a jagged grin, scuttling on four spindly limbs ----
O.clay_jar = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const CLAY = '#a98763', CLAY_L = '#bf9d74', BRASS = '#d9b24c', BRASS_L = '#f0d27a';
  const jar = new THREE.Group(); jar.position.y = 0.25; body.add(jar);
  part(jar, lathe([[0, 0], [0.25, 0], [0.42, 0.08], [0.52, 0.3], [0.52, 0.5], [0.45, 0.68], [0.36, 0.8], [0.33, 0.86], [0, 0.86]]), CLAY, { ol: 0.06 });
  part(jar, G.cyl, BRASS, { p: [0, 1.0, 0], s: [0.36, 0.32, 0.36], ol: 0.06 });
  part(jar, G.cyl, BRASS_L, { p: [0, 1.18, 0], s: [0.38, 0.06, 0.38], ol: 0.08 });
  part(jar, G.cyl, '#3a2a1a', { p: [0, 1.212, 0], s: [0.3, 0.01, 0.3], ol: 0, unlit: true });
  part(jar, G.cyl, '#b8902e', { p: [0, 0.85, 0], s: [0.37, 0.03, 0.37], ol: 0.1 });
  // brass buttons on the cap
  for (const s of [-1, 1]) {
    const b = new THREE.Group(); b.position.set(s * 0.17, 1.0, 0.32); b.rotation.y = s * 0.5; jar.add(b);
    part(b, G.cyl, '#a8783a', { r: [Math.PI / 2, 0, 0], s: [0.085, 0.03, 0.085], ol: 0.3 });
    for (const a of [0.8, -0.8]) part(b, BOX, '#4a3018', { p: [0, 0, 0.018], r: [0, 0, a], s: [0.1, 0.014, 0.005], ol: 0, unlit: true });
  }
  // coins peeking out of the mouth
  const coins = [[-0.1, 1.27, 0.02, 0.4], [0.07, 1.29, -0.06, -0.3], [0.14, 1.25, 0.1, 0.9]].map(([x, y, z, a]) => part(jar, G.cyl, '#f2c843', { p: [x, y, z], r: [Math.PI / 2, a, 0.3], s: [0.11, 0.03, 0.11], ol: 0.2 }));
  // the face: dark eye holes and a jagged grin
  const eyes = [];
  for (const s of [-1, 1]) eyes.push(part(jar, G.ballLo, '#1a1210', { p: [s * 0.17, 0.6, 0.47], r: [0, s * 0.35, 0], s: [0.085, 0.1, 0.03], ol: 0, unlit: true }));
  grin(jar, { p: [0, 0.36, 0.52], w: 0.24, h: 0.11, R: 0.52, top: 6, bot: 5, inside: '#2a1612', teeth: '#f4f0e6', tl: 2 });
  // cracks
  for (const [a0, y0, segs] of [[0.7, 0.62, [[0.08, -0.1], [-0.04, -0.12], [0.06, -0.1]]], [-0.9, 0.35, [[-0.05, 0.1], [0.06, 0.1], [-0.03, 0.08]]], [2.6, 0.5, [[0.1, -0.08], [-0.06, -0.1]]]]) {
    let a = a0, y = y0;
    for (const [da, dy] of segs) {
      const r = 0.525, mid = a + da / 2, len = Math.hypot(da * r, dy);
      part(jar, BOX, '#4a3424', { p: [Math.sin(mid) * r, y + dy / 2, Math.cos(mid) * r], r: [0, mid, Math.atan2(dy, da * r) + Math.PI / 2], s: [0.012, len, 0.01], ol: 0, unlit: true });
      a += da; y += dy;
    }
  }
  // four spindly limbs: arms up top, legs below
  const limbs = [];
  for (const s of [-1, 1]) {
    const A = chain(body, [s * 0.44, 0.95, 0.05], [[s * 0.28, 0.12, 0.08], [s * 0.42, -0.25, 0.18]], 0.06, 0.05, CLAY_L);
    claws(A, [s * 0.42, -0.31, 0.2], 3, 0.08, CLAY_L, { r: [Math.PI, 0, 0], spread: 0.04 });
    const L = chain(body, [s * 0.38, 0.45, 0.05], [[s * 0.3, 0.12, 0.12], [s * 0.42, -0.42, 0.2]], 0.065, 0.05, CLAY_L);
    part(L, G.ball, CLAY_L, { p: [s * 0.42, -0.42, 0.24], s: [0.08, 0.04, 0.11], ol: 0.2 });
    claws(L, [s * 0.42, -0.43, 0.33], 3, 0.07, CLAY_L);
    limbs.push(A, L);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 3.2) : 0;
    jar.position.y = 0.25 + (moving ? Math.abs(s) * 0.05 : Math.sin(t * 2.2) * 0.012);
    jar.rotation.z = moving ? s * 0.06 : 0;
    limbs[1].rotation.x = s * 0.5; limbs[3].rotation.x = -s * 0.5;
    limbs[0].rotation.x = -s * 0.4 + (moving ? 0 : Math.sin(t * 1.5) * 0.1); limbs[2].rotation.x = s * 0.4 - (moving ? 0 : Math.sin(t * 1.5) * 0.1);
    for (let i = 0; i < 3; i++) coins[i].position.y = [1.27, 1.29, 1.25][i] + Math.max(0, Math.sin(t * 9 + i * 2)) * (moving ? 0.06 : 0.01);
    for (const e of eyes) e.scale.y = ((t + 0.5) % 3.4) < 0.12 ? 0.02 : 0.1;
  } };
};

// ---- Pot Knight: a floating iron pot with a golden horned helmet, a toothy grin, a ladle for a sword and a long tail ----
O.pot_knight = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const POT = '#5d5362', POT_L = '#7c7181', GOLD = '#d9b153', GOLD_D = '#a07a30';
  const fl = new THREE.Group(); body.add(fl);
  part(fl, lathe([[0, 0], [0.2, 0.02], [0.36, 0.1], [0.45, 0.28], [0.43, 0.45], [0.37, 0.56], [0.38, 0.6], [0, 0.6]]), POT, { p: [0, 0.42, 0], ol: 0.06 });
  part(fl, new THREE.TorusGeometry(0.38, 0.045, 10, 36), GOLD, { p: [0, 1.02, 0], r: [Math.PI / 2, 0, 0], ol: 0.1 });
  part(fl, new THREE.TorusGeometry(0.445, 0.02, 8, 36), GOLD, { p: [0, 0.72, 0], r: [Math.PI / 2, 0, 0], ol: 0.2 });
  for (const s of [-1, 1]) part(fl, new THREE.TorusGeometry(0.07, 0.022, 8, 18), GOLD, { p: [s * 0.44, 0.9, 0], r: [0, Math.PI / 2, 0], ol: 0.2 });
  part(fl, G.ballLo, '#ffffff', { p: [-0.2, 0.75, 0.37], s: [0.05, 0.12, 0.02], r: [0, -0.5, 0.3], ol: 0, unlit: true });
  // the head under its golden helmet
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.22, 0.04); fl.add(head);
  part(head, G.ball, POT, { s: [0.29, 0.26, 0.27], ol: 0.08 });
  part(head, new THREE.SphereGeometry(1, 32, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), GOLD, { p: [0, 0.04, -0.01], s: [0.31, 0.3, 0.3], ol: 0.08 });
  part(head, G.cyl, GOLD, { p: [0, 0.055, 0], s: [0.3, 0.035, 0.29], ol: 0.1 });
  part(head, G.cyl, GOLD_D, { p: [0, 0.38, 0], s: [0.045, 0.16, 0.045], ol: 0.3 });
  part(head, G.ball, GOLD, { p: [0, 0.48, 0], s: [0.065, 0.05, 0.065], ol: 0.3 });
  const hornPts = smoothShape([[0, 0], [0.1, 0.02], [0.5, 0.26], [0.04, 0.1]], 6);
  for (const s of [-1, 1]) part(head, sslab(hornPts, 0.05), GOLD, { p: [s * 0.05, 0.12, 0.25], r: [0.2, s * -0.3, s * 0.35], s: [s, 1, 1], ol: 0.1 });
  part(head, BOX, '#bfe6f5', { p: [-0.13, 0.13, 0.25], r: [0, -0.3, 0.35], s: [0.14, 0.025, 0.02], ol: 0, unlit: true });
  const eyes = [sharpEye(head, -0.1, -0.02, 0.24, 0.07, '#7cc8f0', { tilt: 0.4 }), sharpEye(head, 0.1, -0.02, 0.24, 0.07, '#7cc8f0', { tilt: 0.4 })];
  grin(head, { p: [0, -0.13, 0.245], w: 0.17, h: 0.09, R: 0.27, top: 7, bot: 6, inside: '#3a1418', tl: 2 });
  // arms: a gauntlet and the ladle
  const armL = chain(fl, [-0.42, 0.92, 0.05], [[-0.2, -0.12, 0.15]], 0.04, 0.04, POT_L);
  part(armL, G.ball, GOLD, { p: [-0.22, -0.14, 0.17], s: [0.08, 0.08, 0.08], ol: 0.2 });
  const ladle = new THREE.Group(); ladle.position.set(-0.22, -0.14, 0.17); ladle.rotation.z = 0.12; armL.add(ladle);
  limb(ladle, [0, -0.6, 0], [0, 0.75, 0], 0.025, GOLD);
  part(ladle, G.cyl, '#c8322a', { p: [0, 0.18, 0], s: [0.04, 0.32, 0.04], ol: 0.2 });
  part(ladle, lathe([[0, 0], [0.09, 0.01], [0.14, 0.06], [0.15, 0.11], [0.13, 0.11], [0.09, 0.05], [0, 0.04]], 24), GOLD, { p: [0, 0.74, 0], ol: 0.1 });
  part(ladle, G.cyl, GOLD_D, { p: [0, 0.856, 0], s: [0.12, 0.01, 0.12], ol: 0, unlit: true });
  part(ladle, G.ball, GOLD, { p: [0, -0.62, 0], s: [0.04, 0.04, 0.04], ol: 0.3 });
  const armR = chain(fl, [0.42, 0.92, 0.05], [[0.22, -0.05, 0.12]], 0.04, 0.04, POT_L);
  const hand = new THREE.Group(); hand.position.set(0.24, -0.06, 0.14); armR.add(hand);
  part(hand, BOX, GOLD, { s: [0.14, 0.12, 0.08], ol: 0.2 });
  for (let i = 0; i < 4; i++) part(hand, G.cone, GOLD, { p: [0.07 + (i < 3 ? 0.03 : -0.02), (1 - i) * 0.04 + (i === 3 ? 0.05 : 0), 0], r: [0, 0, i === 3 ? 0.4 : -1.4 + i * 0.15], s: [0.025, 0.14, 0.025], ol: 0.3 });
  part(hand, BOX, GOLD_D, { p: [-0.09, 0, 0], s: [0.06, 0.15, 0.1], ol: 0.2 });
  // the long tail curling to the ground
  const tail = new THREE.Group(); tail.position.set(0, 0.46, -0.1); fl.add(tail);
  taper(tail, [[0, 0, 0], [0.02, -0.2, -0.3], [0.2, -0.32, -0.55], [0.45, -0.3, -0.5], [0.5, -0.22, -0.32]], 0.1, 0.035, POT);
  part(tail, G.ball, POT_L, { p: [0.5, -0.2, -0.3], s: [0.06, 0.06, 0.06], ol: 0.2 });
  return { root, update(t, moving) {
    fl.position.y = -0.08 + Math.sin(t * 2.4) * 0.05;
    fl.rotation.z = moving ? Math.sin(t * 4) * 0.06 : 0; fl.rotation.x = moving ? 0.08 : 0;
    armL.rotation.x = moving ? -0.3 + Math.sin(t * 5) * 0.4 : Math.sin(t * 1.3) * 0.08;
    armR.rotation.z = Math.sin(t * 2) * 0.1;
    tail.rotation.y = Math.sin(t * 2.2) * 0.25; tail.rotation.x = Math.sin(t * 2.4) * 0.08;
    head.rotation.y = Math.sin(t * 0.8) * 0.12;
    blink(t, eyes, 3.6, 0.9);
  } };
};

// ---- Bell Golem: a brass bell-bodied golem with goggle eyes, cat ears and a little temple-bell hat, clapper swinging below ----
O.bell_golem = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = '#d3b16a', BL = '#f0dca2', BD = '#9c7838', HOSE = '#8c4a44';
  const bell = new THREE.Group(); bell.position.y = 0.62; body.add(bell);
  part(bell, lathe([[0, 0.04], [0.3, 0.02], [0.38, 0], [0.36, 0.03], [0.29, 0.13], [0.25, 0.3], [0.22, 0.44], [0.14, 0.51], [0, 0.52]]), B, { ol: 0.06 });
  part(bell, new THREE.TorusGeometry(0.37, 0.025, 8, 36), BD, { p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], ol: 0.2 });
  part(bell, new THREE.TorusGeometry(0.235, 0.018, 8, 30), BD, { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], ol: 0.2 });
  part(bell, G.ballLo, BD, { p: [0, 0.53, 0], s: [0.08, 0.05, 0.08], ol: 0.3 });
  // the sunburst chest plate
  const plate = new THREE.Group(); plate.position.set(0, 0.22, 0.275); plate.rotation.x = -0.25; bell.add(plate);
  part(plate, G.cyl, BD, { r: [Math.PI / 2, 0, 0], s: [0.17, 0.03, 0.17], ol: 0.2 });
  part(plate, G.cyl, BL, { p: [0, 0, 0.016], r: [Math.PI / 2, 0, 0], s: [0.06, 0.01, 0.06], ol: 0, unlit: true });
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; part(plate, BOX, '#6a4e20', { p: [Math.cos(a) * 0.11, Math.sin(a) * 0.11, 0.017], r: [0, 0, a], s: [0.07, 0.012, 0.004], ol: 0, unlit: true }); }
  // the clapper hanging below
  const clap = new THREE.Group(); clap.position.y = 0.05; bell.add(clap);
  limb(clap, [0, 0, 0], [0, -0.13, 0], 0.02, BD);
  part(clap, G.ball, BL, { p: [0, -0.17, 0], s: [0.07, 0.07, 0.07], ol: 0.2 });
  // the head: goggle eyes, cat ears, a long nose and a temple-bell hat
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.4, 0.02); body.add(head);
  limb(body, [0, 1.12, 0], [0, 1.25, 0], 0.05, BD);
  part(head, G.ball, B, { s: [0.27, 0.21, 0.24], ol: 0.08 });
  for (const s of [-1, 1]) {
    part(head, G.cone, B, { p: [s * 0.2, 0.18, -0.02], r: [0, 0, s * -0.55], s: [0.1, 0.25, 0.06], ol: 0.2 });
    part(head, G.cone, BD, { p: [s * 0.2, 0.17, 0.02], r: [0, 0, s * -0.55], s: [0.055, 0.17, 0.03], ol: 0 });
  }
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.12, 0.02, 0.19); e.rotation.y = s * 0.35; head.add(e);
    part(e, new THREE.TorusGeometry(0.085, 0.026, 8, 24), BD, { ol: 0.2 });
    const ball = new THREE.Group(); e.add(ball); eyes.push(ball);
    part(ball, G.ballLo, BL, { s: [0.085, 0.085, 0.05], ol: 0 });
    part(ball, G.ballLo, '#9a5a24', { p: [-s * 0.01, 0, 0.035], s: [0.045, 0.045, 0.02], ol: 0, unlit: true });
    part(ball, G.ballLo, INK, { p: [-s * 0.01, 0, 0.05], s: [0.022, 0.022, 0.01], ol: 0, unlit: true });
    part(ball, G.ballLo, '#ffffff', { p: [-0.025, 0.025, 0.055], s: [0.012, 0.012, 0.006], ol: 0, unlit: true });
  }
  part(head, G.cone, B, { p: [0, -0.1, 0.24], r: [Math.PI - 0.5, 0, 0], s: [0.05, 0.16, 0.05], ol: 0.2 });
  arc(head, 0.08, 0.012, Math.PI, { p: [0, -0.12, 0.215], rz: Math.PI, rx: -0.4 });
  part(head, lathe([[0, 0], [0.14, 0], [0.13, 0.01], [0.09, 0.07], [0.08, 0.14], [0.05, 0.19], [0, 0.2]], 24), B, { p: [0, 0.17, 0], ol: 0.1 });
  part(head, G.ballLo, BL, { p: [0, 0.41, 0], s: [0.04, 0.035, 0.04], ol: 0.3 });
  part(head, new THREE.TorusGeometry(0.13, 0.012, 6, 24), BD, { p: [0, 0.19, 0], r: [Math.PI / 2, 0, 0], ol: 0 });
  // spindly limbs and a hose tail
  const arms = [-1, 1].map((s) => {
    const A = chain(body, [s * 0.27, 1.02, 0], [[s * 0.15, -0.26, 0.05], [s * 0.2, -0.54, 0.12]], 0.035, 0.032, B, BL);
    part(A, G.ball, BL, { p: [s * 0.2, -0.57, 0.12], s: [0.06, 0.06, 0.06], ol: 0.2 });
    return A;
  });
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.19, 0.6, 0], [[s * 0.08, -0.28, 0.1], [s * 0.04, -0.54, 0.02]], 0.04, 0.035, B, BL);
    part(L, G.ball, BL, { p: [s * 0.04, -0.56, 0.06], s: [0.08, 0.04, 0.11], ol: 0.2 });
    return L;
  });
  taper(body, [[0, 0.7, -0.25], [0.1, 0.35, -0.45], [0.38, 0.06, -0.5], [0.6, 0.05, -0.3]], 0.035, 0.03, HOSE);
  part(body, G.ballLo, B, { p: [0.6, 0.05, -0.3], s: [0.05, 0.05, 0.05], ol: 0.3 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    arms[0].rotation.x = -s * 0.45; arms[1].rotation.x = s * 0.45;
    bell.rotation.z = moving ? s * 0.06 : Math.sin(t * 1.4) * 0.02;
    clap.rotation.z = moving ? -s * 0.6 : Math.sin(t * 1.4) * 0.15;
    clap.rotation.x = Math.sin(t * 3.1) * 0.2;
    head.rotation.z = moving ? s * 0.08 : Math.sin(t) * 0.05;
    blink(t, eyes, 3.2, 0.4);
  } };
};

// ---- Candle Fiend: a teal wax beast crowned with toothy candles, each spewing flame, orange wax dripping down ----
O.candle_fiend = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#5cc0c2', TEAL_D = '#3f8fae', WAX = '#e3592c';
  part(body, G.ball, TEAL, { p: [0, 0.55, 0], s: [0.5, 0.38, 0.44], ol: 0.06 });
  part(body, G.ball, WAX, { p: [0, 0.8, 0], s: [0.44, 0.15, 0.39], ol: 0.08 });
  const drips = [];
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2 + 0.3, x = Math.sin(a) * 0.42, z = Math.cos(a) * 0.37;
    const d = new THREE.Group(); d.position.set(x, 0.76, z); body.add(d);
    part(d, G.ball, WAX, { p: [0, -0.08, 0], s: [0.055, 0.1, 0.055], ol: 0.2 });
    drips.push(d);
  }
  // four candles, each a mouth of teeth breathing fire; the middle one has the face
  const flames = [], eyes = [];
  for (const [x, z, h, r, face] of [[0, 0.06, 0.62, 0.14, true], [-0.3, 0.1, 0.36, 0.1], [0.31, 0.04, 0.48, 0.11], [-0.08, -0.26, 0.44, 0.1], [0.2, -0.24, 0.3, 0.085]]) {
    const c = new THREE.Group(); c.position.set(x, 0.82, z); c.rotation.z = -x * 0.35; body.add(c);
    part(c, G.cyl, TEAL, { p: [0, h / 2, 0], s: [r, h, r], ol: 0.08 });
    part(c, G.cyl, WAX, { p: [0, h - 0.02, 0], s: [r * 1.12, 0.06, r * 1.12], ol: 0.1 });
    for (const a of [0.5, 3.4]) part(c, G.ball, WAX, { p: [Math.sin(a) * r, h - 0.09, Math.cos(a) * r], s: [0.035, 0.08, 0.035], ol: 0.3 });
    part(c, G.cyl, '#3a1012', { p: [0, h + 0.012, 0], s: [r * 0.95, 0.01, r * 0.95], ol: 0, unlit: true });
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(c, G.cone, '#f6f2e6', { p: [Math.sin(a) * r * 0.9, h + 0.04, Math.cos(a) * r * 0.9], s: [0.025, 0.07, 0.02], r: [Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], ol: 0 }); }
    flames.push(flame(c, [0, h + 0.02, 0], 0.28 + r * 1.2));
    if (face) {
      eyes.push(sharpEye(c, -0.06, h * 0.62, r * 0.92, 0.055, '#f6d24a', { tilt: 0.4, ry: 0.4 }), sharpEye(c, 0.06, h * 0.62, r * 0.92, 0.055, '#f6d24a', { tilt: 0.4, ry: 0.4 }));
      grin(c, { p: [0, h * 0.38, r * 0.97], w: 0.11, h: 0.07, R: r, top: 5, bot: 4, inside: '#4a1418', tl: 2 });
    }
  }
  // four stubby legs with wax-tipped toes
  const legs = [];
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const L = new THREE.Group(); L.position.set(x * 0.32, 0.34, z * 0.2); body.add(L);
    limb(L, [0, 0, 0], [x * 0.14, -0.26, z * 0.08], 0.085, TEAL);
    part(L, G.ball, TEAL_D, { p: [x * 0.15, -0.28, z * 0.08 + 0.03], s: [0.11, 0.07, 0.13], ol: 0.2 });
    part(L, G.ball, WAX, { p: [x * 0.15, -0.3, z * 0.08 + 0.12], s: [0.07, 0.04, 0.05], ol: 0.3 });
    legs.push(L);
  }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.2, roll: 0.1, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.45; legs[1].rotation.x = legs[2].rotation.x = -s * 0.45;
    for (let i = 0; i < flames.length; i++) { flames[i].scale.y = 1 + 0.22 * Math.sin(t * 11 + i * 1.7); flames[i].rotation.z = Math.sin(t * 6 + i) * 0.1; }
    for (let i = 0; i < drips.length; i++) { const ph = (t * 0.35 + i * 0.37) % 1; drips[i].scale.y = 0.6 + ph * 0.9; drips[i].position.y = 0.76 - ph * 0.04; }
    blink(t, eyes, 3.1, 0.2);
  } };
};

// ---- Dice Golem: a big cream die for a head, pips on every face, horns, angry eyes and fangs, on a crouching brown beast ----
O.dice_golem = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const CUBE = '#eed39a', PIP = '#4a2e1c', BODY = '#9b5a35', BODY_L = '#b8744a', BELLY = '#d9773a', CLAW = '#ecd6a8', HORN = '#c8a070';
  // the crouching beast
  part(body, G.ball, BODY, { p: [0, 0.55, -0.3], s: [0.38, 0.3, 0.5], ol: 0.06 });
  for (const z of [-0.5, -0.3, -0.1]) part(body, BOX, BODY_L, { p: [0, 0.83, z], s: [0.3, 0.05, 0.12], r: [0.15, 0, 0], ol: 0.1 });
  const jaw = new THREE.Group(); jaw.position.set(0, 0.62, 0.22); body.add(jaw);
  part(jaw, G.ball, BELLY, { s: [0.32, 0.2, 0.26], ol: 0.08 });
  grin(jaw, { p: [0, 0.02, 0.25], w: 0.19, h: 0.09, R: 0.3, top: 6, bot: 5, inside: '#4a1814', tl: 2 });
  // the die
  const cube = new THREE.Group(); cube.position.set(0, 1.04, 0.16); body.add(cube);
  const S = 0.76, h = S / 2;
  part(cube, new RoundedBoxGeometry(S, S * 0.92, S, 4, 0.09), CUBE, { ol: 0.05 });
  const pip = (n, u, v, r, color = PIP) => {
    const [ax, sg] = n, p = [0, 0, 0], rot = [0, 0, 0];
    const hs = ax === 'y' ? h * 0.92 : h;
    if (ax === 'x') { p[0] = sg * (hs + 0.004); p[2] = u; p[1] = v; rot[2] = Math.PI / 2; }
    if (ax === 'y') { p[1] = sg * (hs + 0.004); p[0] = u; p[2] = v; }
    if (ax === 'z') { p[2] = sg * (hs + 0.004); p[0] = u; p[1] = v; rot[0] = Math.PI / 2; }
    part(cube, G.cyl, color, { p, r: rot, s: [r, 0.012, r], ol: 0, unlit: true });
  };
  const q = 0.2;
  pip(['y', 1], 0, 0, 0.12, '#d23a2a');
  for (const k of [-1, 0, 1]) pip(['x', 1], k * q, -k * q * 0.9, 0.06);
  for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1]]) pip(['x', -1], u * q, v * q * 0.9, 0.06);
  for (const [u, v] of [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]) pip(['z', -1], u * q, v * q * 0.9, 0.06);
  for (const [u, v] of [[-1, 1], [1, 1]]) pip(['z', 1], u * q * 0.8, v * 0.2, 0.055);
  // the face on the front: white angry eyes under a scowl, fangs hanging below
  const eyes = [sharpEye(cube, -0.15, -0.12, h + 0.01, 0.1, '#f4f4f0', { tilt: 0.35, ry: 0, pupil: INK }), sharpEye(cube, 0.15, -0.12, h + 0.01, 0.1, '#f4f4f0', { tilt: 0.35, ry: 0, pupil: INK })];
  brow(cube, -0.15, -0.03, h + 0.01, 0.2, { th: 0.04, ry: 0, tilt: 0.45 }); brow(cube, 0.15, -0.03, h + 0.01, 0.2, { th: 0.04, ry: 0, tilt: 0.45 });
  for (const s of [-1, 1]) part(cube, G.cone, '#ffffff', { p: [s * 0.17, -h * 0.92 - 0.06, h - 0.06], r: [Math.PI, 0, 0], s: [0.05, 0.14, 0.04], ol: 0.2 });
  for (const s of [-1, 1]) taper(cube, [[s * 0.24, h * 0.85, -0.12], [s * 0.3, h + 0.2, -0.2], [s * 0.34, h + 0.42, -0.4]], 0.06, 0.012, HORN);
  // four crouched, clawed legs
  const legs = [];
  for (const [x, z] of [[-1, 0.12], [1, 0.12], [-1, -0.55], [1, -0.55]]) {
    const L = new THREE.Group(); L.position.set(x * 0.3, 0.5, z); body.add(L); legs.push(L);
    part(L, G.ball, BODY, { p: [x * 0.06, 0.02, 0], s: [0.15, 0.17, 0.17], ol: 0.2 });
    limb(L, [x * 0.06, 0.02, 0], [x * 0.25, 0.08, 0.05], 0.08, BODY);
    limb(L, [x * 0.25, 0.08, 0.05], [x * 0.3, -0.42, 0.1], 0.07, BODY);
    part(L, G.ballLo, BODY, { p: [x * 0.25, 0.08, 0.05], s: [0.09, 0.09, 0.09], ol: 0.3 });
    part(L, G.ball, BODY_L, { p: [x * 0.3, -0.45, 0.14], s: [0.1, 0.05, 0.13], ol: 0.2 });
    claws(L, [x * 0.3, -0.46, 0.26], 3, 0.08, CLAW, { spread: 0.05 });
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.75); body.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.1, -0.25], [0.1, -0.2, -0.45]], 0.09, 0.02, BODY);
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.4; legs[1].rotation.x = legs[2].rotation.x = -s * 0.4;
    // now and then the die rolls right over and lands face front again
    const ph = t % 5;
    cube.rotation.x = moving && ph < 0.7 ? -(ph / 0.7) * Math.PI * 2 : 0;
    cube.rotation.z = moving ? s * 0.06 : Math.sin(t * 1.2) * 0.04;
    cube.position.y = 1.04 + (moving && ph < 0.7 ? Math.sin(ph / 0.7 * Math.PI) * 0.25 : 0);
    jaw.scale.y = 1 + (moving ? Math.max(0, s) * 0.12 : 0);
    tail.rotation.y = Math.sin(t * 2.5) * 0.3;
    blink(t, eyes, 3.7, 1.2);
  } };
};

// ---- Grimoire Mimic: a green lizard whose upper jaw is an old red book, pages for teeth, a bookmark tongue ----
O.grimoire_mimic = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  root.scale.setScalar(1.15);
  const GREEN = '#6fa060', GREEN_L = '#94c27e', BROWN = '#7a5a4a', CLAW = '#e8c890', PAGE = '#efe4c8', COVER = '#a8402e', TRIM = '#e0b040';
  part(body, G.ball, GREEN, { p: [0, 0.45, -0.25], s: [0.36, 0.27, 0.55], ol: 0.06 });
  for (const z of [-0.6, -0.4, -0.2, 0]) { const f = Math.sqrt(1 - ((z + 0.25) / 0.55) ** 2) * 1.03; part(body, G.ball, BROWN, { p: [0, 0.47, z], s: [0.36 * f, 0.27 * f, 0.06], ol: 0 }); }
  // the head: big white eyes and a fanged grin
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.6, 0.32); body.add(head);
  part(head, G.ball, GREEN, { s: [0.3, 0.24, 0.3], ol: 0.08 });
  part(head, G.ball, GREEN_L, { p: [0, -0.1, 0.1], s: [0.24, 0.12, 0.22], ol: 0 });
  const eyes = [sharpEye(head, -0.13, 0.05, 0.25, 0.1, '#f0b030', { tilt: 0.3 }), sharpEye(head, 0.13, 0.05, 0.25, 0.1, '#f0b030', { tilt: 0.3 })];
  grin(head, { p: [0, -0.06, 0.28], w: 0.21, h: 0.13, R: 0.3, rx: -0.1, top: 6, bot: 5, inside: '#5a1418', tl: 2.2 });
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.16, 0.12, -0.08], [s * 0.26, 0.34, -0.14], [s * 0.3, 0.52, -0.3]], 0.055, 0.035, GREEN);
    taper(head, [[s * 0.3, 0.52, -0.3], [s * 0.3, 0.58, -0.4]], 0.035, 0.008, CLAW);
  }
  // the bookmark tongue
  const tongue = new THREE.Group(); tongue.position.set(0.03, -0.1, 0.28); tongue.scale.set(1.8, 1, 0.45); head.add(tongue);
  taper(tongue, [[0, 0, 0], [0, -0.02, 0.1], [0.02, -0.2, 0.16], [-0.02, -0.4, 0.14]], 0.04, 0.035, '#c83a2e');
  // the book on its head, a biting cover hinged at the spine
  const book = new THREE.Group(); book.position.set(0, 0.17, -0.2); book.rotation.x = -0.3; head.add(book);
  part(book, BOX, COVER, { p: [0, 0.0, 0.26], s: [0.66, 0.04, 0.54], ol: 0.06 });
  part(book, BOX, PAGE, { p: [0, 0.1, 0.25], s: [0.6, 0.16, 0.48], ol: 0.06 });
  for (const y of [0.05, 0.1, 0.15]) part(book, BOX, '#b8a888', { p: [0, y, 0.495], s: [0.56, 0.008, 0.01], ol: 0, unlit: true });
  for (const s of [-1, 1]) for (const y of [0.05, 0.1, 0.15]) part(book, BOX, '#b8a888', { p: [s * 0.302, y, 0.25], s: [0.01, 0.008, 0.44], ol: 0, unlit: true });
  part(book, new THREE.CylinderGeometry(0.11, 0.11, 0.67, 20, 1, false, Math.PI, Math.PI), COVER, { p: [0, 0.1, 0.0], r: [0, 0, Math.PI / 2], ol: 0.06 });
  for (const s of [-1, 1]) part(book, G.cyl, TRIM, { p: [s * 0.3, 0.1, 0], r: [0, 0, Math.PI / 2], s: [0.115, 0.04, 0.115], ol: 0.2 });
  const top = new THREE.Group(); top.position.set(0, 0.19, 0.0); book.add(top);
  part(top, BOX, COVER, { p: [0, 0.0, 0.26], s: [0.66, 0.04, 0.54], ol: 0.06 });
  part(top, BOX, TRIM, { p: [0, 0.025, 0.26], s: [0.42, 0.01, 0.34], ol: 0 });
  part(top, BOX, COVER, { p: [0, 0.032, 0.26], s: [0.36, 0.01, 0.28], ol: 0 });
  for (const s of [-1, 1]) part(top, BOX, TRIM, { p: [s * 0.29, 0.01, 0.48], s: [0.09, 0.05, 0.09], ol: 0.2 });
  for (let i = 0; i < 7; i++) part(top, G.cone, '#ffffff', { p: [-0.24 + i * 0.08, -0.05, 0.46], r: [Math.PI, 0, 0], s: [0.03, 0.08, 0.025], ol: 0.3 });
  const bookEye = sharpEye(top, 0.2, 0.035, 0.4, 0.06, '#f0b030', { rx: -Math.PI / 2, ry: 0, tilt: 0.2 });
  eyes.push(bookEye);
  // four splayed, clawed legs and a tail
  const legs = [];
  for (const [x, z] of [[-1, 0.15], [1, 0.15], [-1, -0.55], [1, -0.55]]) {
    const L = new THREE.Group(); L.position.set(x * 0.28, 0.42, z); body.add(L); legs.push(L);
    part(L, G.ball, GREEN, { s: [0.13, 0.14, 0.15], ol: 0.2 });
    limb(L, [0, 0, 0], [x * 0.24, 0.0, 0.04], 0.07, GREEN);
    part(L, G.ballLo, BROWN, { p: [x * 0.24, 0, 0.04], s: [0.08, 0.08, 0.08], ol: 0.3 });
    limb(L, [x * 0.24, 0, 0.04], [x * 0.3, -0.38, 0.1], 0.06, BROWN);
    part(L, G.ball, GREEN_L, { p: [x * 0.3, -0.39, 0.15], s: [0.09, 0.045, 0.12], ol: 0.2 });
    claws(L, [x * 0.3, -0.4, 0.26], 3, 0.08, CLAW);
  }
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.75); body.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.1, -0.25], [0.15, -0.2, -0.45], [0.3, -0.2, -0.5]], 0.1, 0.02, GREEN);
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.6) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.45; legs[1].rotation.x = legs[2].rotation.x = -s * 0.45;
    const bite = moving ? Math.max(0, Math.sin(t * Math.PI * 2.2)) : 0.25 + Math.sin(t * 1.5) * 0.12;
    book.rotation.x = -0.3 - bite * 0.12;
    top.rotation.x = -bite * 0.7;
    tongue.rotation.x = Math.sin(t * 3) * 0.15;
    tail.rotation.y = Math.sin(t * 2.4) * 0.35;
    blink(t, eyes, 3.3, 0.8);
  } };
};

// ---- Key Sprite: a spindly brass imp whose face sits in the ring of a key, its body the key's shaft and bit ----
O.key_sprite = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#d8b86a', GOLD_L = '#f0dca0', GOLD_D = '#9a7a38';
  // the key: ring bow (the face), shaft (the body), toothed bit
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.4, 0); body.add(head);
  part(head, new THREE.TorusGeometry(0.27, 0.065, 12, 40), GOLD, { ol: 0.06 });
  part(head, G.ball, GOLD_L, { s: [0.23, 0.23, 0.12], ol: 0 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.22, 0.27, 0], r: [0, 0, s * -0.5], s: [0.09, 0.26, 0.05], ol: 0.2 });
    part(head, G.cone, GOLD_D, { p: [s * 0.21, 0.25, 0.025], r: [0, 0, s * -0.5], s: [0.05, 0.16, 0.02], ol: 0 });
  }
  limb(head, [0, 0.32, 0], [0, 0.44, 0], 0.02, GOLD_D);
  part(head, new THREE.TorusGeometry(0.06, 0.018, 8, 20), GOLD, { p: [0, 0.5, 0], ol: 0.2 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.095, 0.03, 0.1); e.rotation.y = s * 0.25; head.add(e);
    part(e, new THREE.TorusGeometry(0.08, 0.022, 8, 24), GOLD_D, { ol: 0.2 });
    const b = new THREE.Group(); e.add(b); eyes.push(b);
    part(b, G.ballLo, '#f8eed0', { s: [0.075, 0.075, 0.04], ol: 0 });
    part(b, G.ballLo, '#7a1e1e', { p: [-s * 0.008, 0, 0.03], s: [0.045, 0.05, 0.02], ol: 0, unlit: true });
    part(b, G.ballLo, INK, { p: [-s * 0.008, 0, 0.042], s: [0.02, 0.026, 0.01], ol: 0, unlit: true });
    part(b, G.ballLo, '#ffffff', { p: [-0.02, 0.022, 0.048], s: [0.012, 0.012, 0.006], ol: 0, unlit: true });
  }
  arc(head, 0.06, 0.012, Math.PI, { p: [0, -0.1, 0.12], rz: Math.PI });
  for (const s of [-1, 1]) part(head, BOX, INK, { p: [s * 0.1, -0.11, 0.115], r: [0, 0, s * 0.25], s: [0.08, 0.01, 0.01], ol: 0, unlit: true });
  part(body, G.cyl, GOLD, { p: [0, 0.83, 0], s: [0.065, 0.62, 0.065], ol: 0.1 });
  for (const y of [1.1, 0.98, 0.56]) part(body, new THREE.TorusGeometry(0.07, 0.02, 8, 20), GOLD_D, { p: [0, y, 0], r: [Math.PI / 2, 0, 0], ol: 0.2 });
  part(body, BOX, GOLD, { p: [0.13, 0.74, 0], s: [0.2, 0.08, 0.05], ol: 0.1 });
  part(body, BOX, GOLD, { p: [0.2, 0.66, 0], s: [0.06, 0.12, 0.05], ol: 0.1 });
  part(body, BOX, GOLD, { p: [0.11, 0.62, 0], s: [0.06, 0.08, 0.05], ol: 0.1 });
  part(body, G.ballLo, GOLD_L, { p: [0, 0.52, 0], s: [0.08, 0.06, 0.08], ol: 0.2 });
  // spindly limbs with claw toes, a curled tail
  const arms = [-1, 1].map((s) => {
    const A = chain(body, [s * 0.07, 1.02, 0], [[s * 0.22, -0.18, 0.04], [s * 0.3, -0.45, 0.12]], 0.028, 0.025, GOLD, GOLD_L);
    claws(A, [s * 0.3, -0.5, 0.13], 3, 0.07, GOLD_L, { r: [Math.PI, 0, 0], spread: 0.03 });
    return A;
  });
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.05, 0.52, 0], [[s * 0.16, -0.24, 0.06], [s * 0.14, -0.5, -0.02]], 0.03, 0.028, GOLD, GOLD_L);
    claws(L, [s * 0.14, -0.51, 0.04], 3, 0.09, GOLD_L, { spread: 0.035 });
    return L;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.05); body.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.1, -0.25], [-0.2, -0.15, -0.4], [-0.32, -0.02, -0.32], [-0.25, 0.05, -0.2]], 0.03, 0.02, GOLD);
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.6) : 0;
    body.position.y = moving ? Math.abs(s) * 0.06 : 0;
    body.rotation.z = moving ? s * 0.05 : Math.sin(t * 1.2) * 0.03;
    legs[0].rotation.x = s * 0.6; legs[1].rotation.x = -s * 0.6;
    arms[0].rotation.x = -s * 0.5; arms[1].rotation.x = s * 0.5;
    arms[1].rotation.z = moving ? 0 : Math.sin(t * 2) * 0.1;
    head.rotation.z = Math.sin(t * 1.5) * 0.06;
    tail.rotation.y = Math.sin(t * 2.2) * 0.3;
    blink(t, eyes, 3.4, 0.3);
  } };
};


// ---- Wind Chime: a pale glass cat-eared chime with a sleepy smile, glass and paper strips and a gold jingle bell, hanging and floating ----
O.wind_chime = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GLASS = '#c4e8dc', GLASS_D = '#8cc8c4', STRIP = '#7cc4c0', PAPER = '#f2f6f4', GOLD = '#ecb434';
  const sw = new THREE.Group(); sw.position.y = 1.9; body.add(sw);
  const ch = new THREE.Group(); ch.position.y = -1.9; sw.add(ch);
  // hanging cords up to the top
  for (const s of [-1, 1]) { part(ch, BOX, STRIP, { p: [s * 0.3, 1.62, 0.05], s: [0.07, 0.56, 0.015], ol: 0.2 }); part(ch, new THREE.TorusGeometry(0.025, 0.01, 6, 12), '#5a8a88', { p: [s * 0.3, 1.33, 0.06], ol: 0 }); }
  // the glass dome with cat ears
  part(ch, lathe([[0, 0.72], [0.4, 0.74], [0.56, 0.8], [0.6, 0.92], [0.56, 1.1], [0.44, 1.24], [0.24, 1.33], [0, 1.35]]), GLASS, { ol: 0.06 });
  part(ch, G.cyl, GLASS_D, { p: [0, 0.74, 0], s: [0.44, 0.03, 0.44], ol: 0 });
  for (const s of [-1, 1]) {
    part(ch, G.cone, GLASS, { p: [s * 0.36, 1.32, -0.02], r: [0, 0, s * -0.55], s: [0.13, 0.22, 0.09], ol: 0.12 });
    part(ch, G.cone, GLASS_D, { p: [s * 0.35, 1.31, 0.03], r: [0, 0, s * -0.55], s: [0.07, 0.13, 0.04], ol: 0 });
  }
  part(ch, G.ballLo, '#ffffff', { p: [-0.32, 1.12, 0.42], r: [0, -0.6, 0.5], s: [0.05, 0.12, 0.02], ol: 0, unlit: true });
  // sleepy closed eyes, a little oval mouth and a smile
  for (const s of [-1, 1]) arc(ch, 0.06, 0.012, Math.PI, { p: [s * 0.15, 1.08, 0.53], rx: -0.4, color: '#4a7a78' });
  part(ch, G.ballLo, '#3e9a9c', { p: [0, 0.98, 0.55], r: [-0.4, 0, 0], s: [0.035, 0.06, 0.015], ol: 0, unlit: true });
  arc(ch, 0.05, 0.01, Math.PI, { p: [0.08, 0.9, 0.57], rz: Math.PI, rx: -0.5, color: '#4a7a78' });
  // glass strips and paper strips hanging from the rim
  const strips = [];
  for (const [x, z, h, c, w] of [[-0.42, 0.25, 0.55, PAPER, 0.16], [0.42, 0.25, 0.5, PAPER, 0.16], [-0.25, 0.42, 0.22, STRIP, 0.24], [0.27, 0.42, 0.22, STRIP, 0.24], [0, -0.4, 0.45, PAPER, 0.15], [0.12, 0.36, 0.42, PAPER, 0.1]]) {
    const g = new THREE.Group(); g.position.set(x, 0.74, z); g.rotation.y = Math.atan2(x, z); ch.add(g);
    part(g, BOX, c, { p: [0, -h / 2, 0], s: [w, h, 0.012], ol: 0.2 });
    strips.push(g);
  }
  // the gold jingle bell
  const bell = new THREE.Group(); bell.position.set(-0.02, 0.68, 0.3); ch.add(bell);
  limb(bell, [0, 0.06, 0], [0, -0.04, 0], 0.012, '#5a8a88', 0);
  part(bell, G.ball, GOLD, { p: [0, -0.14, 0], s: [0.13, 0.13, 0.13], ol: 0.12 });
  part(bell, new THREE.TorusGeometry(0.13, 0.012, 6, 28), '#c88a1a', { p: [0, -0.13, 0], r: [Math.PI / 2, 0, 0], ol: 0 });
  part(bell, G.ballLo, '#3a2a10', { p: [0, -0.2, 0.1], r: [0.6, 0, 0], s: [0.03, 0.03, 0.015], ol: 0, unlit: true });
  part(bell, G.ballLo, '#fff4c0', { p: [-0.05, -0.08, 0.1], s: [0.025, 0.02, 0.01], ol: 0, unlit: true });
  return { root, update(t, moving) {
    body.position.y = Math.sin(t * 2) * 0.05;
    sw.rotation.z = Math.sin(t * (moving ? 2.2 : 1.3)) * (moving ? 0.1 : 0.05); sw.rotation.x = moving ? 0.08 + Math.sin(t * 1.7) * 0.05 : Math.sin(t * 1.1) * 0.03;
    for (let i = 0; i < strips.length; i++) strips[i].rotation.x = Math.sin(t * 3 + i * 1.3) * (moving ? 0.35 : 0.15);
    bell.rotation.z = Math.sin(t * 7) * 0.25; bell.rotation.x = Math.sin(t * 5.3) * 0.15;
  } };
};

// ---- Umbrella Hopper: a folded-umbrella body with one big eye and a huge tongue, holding its open parasol, hopping on one leg ----
O.umbrella_hopper = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#9cd0cc', TEAL_D = '#74b0b0', CANOPY = '#dcefe2', SKIN = '#e8a870', PINK = '#e07a70', WOOD = '#c89a5a';
  // the single leg and pink foot
  const leg = new THREE.Group(); leg.position.set(0, 0.42, 0); body.add(leg);
  limb(leg, [0, 0, 0], [0, -0.34, 0.02], 0.09, TEAL);
  part(leg, G.ball, PINK, { p: [0, -0.37, 0.07], s: [0.13, 0.06, 0.17], ol: 0.12 });
  // the folded umbrella body: pleated cone with a ferrule on top
  const pleat = new THREE.ConeGeometry(1, 1, 8);
  part(body, pleat, TEAL, { p: [0, 0.98, 0], s: [0.42, 1.2, 0.42], ol: 0.05 });
  part(body, G.ball, TEAL, { p: [0, 0.5, 0], s: [0.38, 0.16, 0.38], ol: 0.1 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; part(body, G.cone, TEAL_D, { p: [Math.sin(a) * 0.4, 0.42, Math.cos(a) * 0.4], r: [Math.cos(a) * 2.6, 0, -Math.sin(a) * 2.6], s: [0.06, 0.16, 0.04], ol: 0.2 }); }
  part(body, G.cyl, WOOD, { p: [0, 1.66, 0], s: [0.025, 0.2, 0.025], ol: 0.3 });
  part(body, G.ball, WOOD, { p: [0, 1.77, 0], s: [0.04, 0.04, 0.04], ol: 0.3 });
  part(body, new THREE.TorusGeometry(0.05, 0.015, 6, 14), '#3a4a4a', { p: [0, 1.4, 0.15], r: [0.4, 0, 0], ol: 0 });
  // one big eye and the huge tongue mouth
  const eyeG = new THREE.Group(); eyeG.position.set(0, 1.0, 0.27); eyeG.rotation.x = -0.35; body.add(eyeG);
  part(eyeG, G.ballLo, SKIN, { s: [0.15, 0.17, 0.05], ol: 0.2 });
  part(eyeG, G.ballLo, '#ffffff', { p: [0, 0, 0.03], s: [0.1, 0.12, 0.03], ol: 0 });
  part(eyeG, G.ballLo, '#3a8ab0', { p: [0.01, -0.01, 0.055], s: [0.06, 0.075, 0.02], ol: 0, unlit: true });
  part(eyeG, G.ballLo, INK, { p: [0.015, -0.01, 0.07], s: [0.025, 0.04, 0.01], ol: 0, unlit: true });
  part(eyeG, G.ballLo, '#ffffff', { p: [-0.02, 0.03, 0.075], s: [0.015, 0.015, 0.008], ol: 0, unlit: true });
  part(body, BOX, TEAL_D, { p: [0.0, 1.16, 0.25], r: [-0.35, 0, -0.2], s: [0.22, 0.035, 0.03], ol: 0 });
  grin(body, { p: [0, 0.8, 0.36], w: 0.2, h: 0.13, R: 0.36, rx: -0.3, top: 6, bot: 0, inside: '#5a1a1e', tl: 1.6 });
  const tongue = new THREE.Group(); tongue.position.set(0, 0.74, 0.38); body.add(tongue);
  part(tongue, G.ball, PINK, { p: [0, -0.12, 0.08], r: [0.6, 0, 0], s: [0.12, 0.22, 0.05], ol: 0.12 });
  part(tongue, BOX, '#b85450', { p: [0, -0.12, 0.115], r: [0.6, 0, 0], s: [0.012, 0.25, 0.01], ol: 0, unlit: true });
  // the open parasol in its right hand
  const arm = chain(body, [-0.24, 0.85, 0.08], [[-0.18, -0.12, 0.15]], 0.045, 0.045, TEAL);
  part(arm, G.ball, PINK, { p: [-0.19, -0.13, 0.16], s: [0.06, 0.06, 0.06], ol: 0.2 });
  const para = new THREE.Group(); para.position.set(-0.19, -0.13, 0.16); para.rotation.set(0.25, 0, 0.35); arm.add(para);
  limb(para, [0, -0.15, 0], [0, 0.85, 0], 0.018, WOOD);
  part(para, new THREE.TorusGeometry(0.06, 0.018, 6, 16, Math.PI), WOOD, { p: [0.06, -0.15, 0], r: [0, 0, Math.PI], ol: 0.3 });
  part(para, new THREE.ConeGeometry(0.55, 0.3, 12, 1, true), CANOPY, { p: [0, 0.75, 0], ol: 0.06 });
  { const m = toon(TEAL_D).clone(); m.side = THREE.BackSide; const inn = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.3, 12, 1, true).scale(0.995, 1, 0.995), m); inn.position.y = 0.749; para.add(inn); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; limb(para, [0, 0.9, 0], [Math.sin(a) * 0.55, 0.6, Math.cos(a) * 0.55], 0.006, '#4a6a64', 0); }
  part(para, G.ball, WOOD, { p: [0, 0.92, 0], s: [0.03, 0.03, 0.03], ol: 0.3 });
  // a pink curly tail
  const tail = new THREE.Group(); tail.position.set(0.2, 0.62, -0.2); body.add(tail);
  taper(tail, [[0, 0, 0], [0.2, -0.05, -0.15], [0.32, 0.12, -0.2], [0.25, 0.24, -0.1]], 0.05, 0.03, PINK);
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.8, height: 0.4, squash: 0.2 });
    leg.rotation.x = moving ? -h * 0.3 : 0;
    para.rotation.z = 0.35 + Math.sin(t * 2) * 0.08;
    tongue.rotation.x = Math.sin(t * 4) * 0.2; tongue.rotation.z = Math.sin(t * 3) * 0.1;
    tail.rotation.y = Math.sin(t * 3) * 0.3;
    eyeG.scale.y = ((t + 0.4) % 3.3) < 0.12 ? 0.15 : 1;
  } };
};

// ---- Kite Phantom: a teal and cream kite with fox-mask face, orange markings and bead, flying on its ribbon tail ----
O.kite_phantom = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#5aa898', CREAM = '#f4ecd8', ORANGE = '#e8703a', BEAD = '#ea8a2a';
  const kite = new THREE.Group(); kite.position.set(0, 1.12, 0); body.add(kite);
  const outer = smoothShape([[0, 0.38], [-0.32, 0.82], [-0.38, 0.3], [-0.95, 0.18], [-0.45, -0.25], [0, -0.5], [0.45, -0.25], [0.95, 0.18], [0.38, 0.3], [0.32, 0.82]], 4);
  const inner = smoothShape([[0, 0.3], [-0.24, 0.62], [-0.3, 0.22], [-0.75, 0.12], [-0.38, -0.16], [0, -0.38], [0.38, -0.16], [0.75, 0.12], [0.3, 0.22], [0.24, 0.62]], 4);
  part(kite, sslab(outer, 0.04), TEAL, { ol: 0.06 });
  for (const z of [1, -1]) part(kite, sslab(inner, 0.01), CREAM, { p: [0, 0, z * 0.032], ol: 0 });
  for (const z of [1, -1]) for (const [x, y, a, l] of [[-0.55, 0.12, 0.2, 0.22], [0.55, 0.12, -0.2, 0.22], [-0.25, 0.45, 0.3, 0.2], [0.25, 0.45, -0.3, 0.2], [-0.4, -0.05, -0.4, 0.14], [0.4, -0.05, 0.4, 0.14]]) part(kite, BOX, ORANGE, { p: [x, y, z * 0.056], r: [0, 0, a + Math.PI / 2], s: [0.04, l, 0.008], ol: 0 });
  for (const z of [1, -1]) { part(kite, BOX, '#9a7a52', { p: [0, 0.05, z * 0.058], s: [0.02, 0.9, 0.01], ol: 0 }); part(kite, BOX, '#9a7a52', { p: [0, 0.16, z * 0.058], s: [1.6, 0.02, 0.01], ol: 0 }); }
  // the fox-mask face and the orange bead
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.0, 0.12); kite.add(head);
  part(head, G.ball, CREAM, { s: [0.2, 0.18, 0.14], ol: 0.08 });
  for (const s of [-1, 1]) {
    part(head, G.cone, CREAM, { p: [s * 0.11, 0.22, 0], r: [0, 0, s * -0.3], s: [0.08, 0.22, 0.05], ol: 0.2 });
    part(head, BOX, ORANGE, { p: [s * 0.1, 0.2, 0.04], r: [0, 0, s * -0.3], s: [0.03, 0.12, 0.01], ol: 0 });
  }
  part(head, BOX, ORANGE, { p: [0, 0.12, 0.13], s: [0.025, 0.07, 0.01], ol: 0 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.075, -0.01, 0.125); e.rotation.y = s * 0.3; head.add(e); part(e, G.ballLo, '#ffffff', { s: [0.05, 0.06, 0.02], ol: 0.3 }); part(e, G.ballLo, '#3a5a7a', { p: [-s * 0.008, -0.005, 0.015], s: [0.035, 0.045, 0.01], ol: 0, unlit: true }); part(e, G.ballLo, INK, { p: [-s * 0.008, -0.005, 0.022], s: [0.016, 0.022, 0.006], ol: 0, unlit: true }); part(e, G.ballLo, '#ffffff', { p: [-0.012, 0.015, 0.026], s: [0.01, 0.01, 0.004], ol: 0, unlit: true }); return e; });
  arc(head, 0.03, 0.008, Math.PI, { p: [0, -0.08, 0.13], rz: Math.PI });
  part(kite, G.ball, BEAD, { p: [0, -0.22, 0.1], s: [0.13, 0.1, 0.1], ol: 0.12 });
  part(kite, G.ballLo, '#ffe0a0', { p: [-0.05, -0.19, 0.19], s: [0.03, 0.02, 0.01], ol: 0, unlit: true });
  // the ribbon tail, in links that wave
  const segs = []; let parent = kite, pos = [0, -0.48, 0];
  const RIB = sslab([[-0.05, 0], [0.05, 0], [0.04, -0.2], [-0.04, -0.2]], 0.015);
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); part(g, RIB, TEAL, { ol: 0.2 }); segs.push(g); parent = g; pos = [0, -0.17, 0]; }
  return { root, update(t, moving) {
    kite.position.y = 1.12 + Math.sin(t * 2) * 0.08;
    kite.rotation.z = Math.sin(t * 1.3) * 0.12; kite.rotation.x = moving ? -0.25 : Math.sin(t * 1.6) * 0.06;
    kite.rotation.y = Math.sin(t * 0.9) * 0.15;
    for (let i = 0; i < segs.length; i++) { segs[i].rotation.z = 0.35 + Math.sin(t * 3.5 - i * 0.8) * 0.3; segs[i].rotation.x = Math.sin(t * 2.5 - i * 0.7) * 0.25 + (moving ? 0.12 : 0); }
    blink(t, eyes, 3.4, 0.2);
  } };
};

export default O;
