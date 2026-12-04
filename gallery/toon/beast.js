// The beast family in cartoon 3D, built from their paintings (cut/<id>.png).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab as rawSlab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// the kit's slab, with its vertices welded so the normals are smooth and the outline shell has no gaps
function slab(points, depth) { let g = rawSlab(points, depth); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g; }

// ---- helpers ----
const V = (a) => new THREE.Vector3(...a);
// a tube along points, its thickness shaped by f(u) (u from 0 at the start to 1 at the end)
function ttube(parent, pts, r, color, f = () => 1, { p = [0, 0, 0], seg = 28, rs = 10, ol = 0.02 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, r, rs, false);
  const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const k = f(i / seg);
    for (let j = 0; j <= rs; j++) { const n = i * (rs + 1) + j; v.fromBufferAttribute(pa, n).sub(c).multiplyScalar(k).add(c); pa.setXYZ(n, v.x, v.y, v.z); }
  }
  const m = new THREE.Mesh(g, toon(color)); m.position.set(...p); m.castShadow = true;
  if (ol) outline(m, ol);
  parent.add(m);
  return m;
}
// a leg hinged at the hip: a column and a paw
function leg(parent, [x, y, z], len, r, color, paw = color) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  part(g, G.cyl, color, { p: [0, -len / 2, 0], s: [r, len, r], ol: 0.3 });
  part(g, G.ball, paw, { p: [0, -len + r * 0.3, r * 0.35], s: [r * 1.2, r * 0.75, r * 1.45], ol: 0.3 });
  return g;
}
// legs in order front-left, front-right, back-left, back-right; diagonal pairs swing together
function trot(legs, t, moving, rate = 2.4, amp = 0.55) {
  const s = moving ? Math.sin(t * Math.PI * rate) : 0;
  legs[0].rotation.x = legs[3].rotation.x = s * amp;
  legs[1].rotation.x = legs[2].rotation.x = -s * amp;
  return s;
}
// an eye with a coloured iris, a pupil and a glint
function bigEye(parent, x, y, z, r, iris, { white = '#ffffff', pupil = INK, ry = 0, slit = false } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  part(g, G.ballLo, white, { s: [r, r * 1.15, r * 0.5], ol: 0.3, unlit: true });
  if (iris) part(g, G.ballLo, iris, { p: [0, -r * 0.08, r * 0.28], s: [r * 0.72, r * 0.85, r * 0.3], ol: 0, unlit: true });
  part(g, G.ballLo, pupil, { p: [0, -r * 0.08, r * 0.42], s: slit ? [r * 0.14, r * 0.7, r * 0.2] : [r * 0.4, r * 0.5, r * 0.2], ol: 0, unlit: true });
  part(g, G.ballLo, '#ffffff', { p: [-r * 0.3, r * 0.3, r * 0.52], s: [r * 0.22, r * 0.22, r * 0.1], ol: 0, unlit: true });
  return g;
}
// a straight brow bar
function brow(parent, x, y, z, len, tilt, color = INK, th = 0.022) {
  return part(parent, G.cyl, color, { p: [x, y, z], r: [0, 0, Math.PI / 2 + tilt], s: [th, len, th], ol: 0, unlit: true });
}
const FLAME = smoothShape([[-0.22, 0.05], [0, -0.06], [0.22, 0.05], [0.26, 0.32], [0.12, 0.55], [0.17, 0.8], [0, 1.05], [-0.06, 0.72], [-0.2, 0.52], [-0.26, 0.28]], 6);
const FLAME_G = slab(FLAME, 0.05), FLAME_MID = slab(FLAME, 0.1), FLAME_IN = slab(FLAME, 0.15);
// a three-tone flame from crossed slabs (reads from the front and the side)
function flame(parent, [x, y, z], s, { outer = '#d9442c', mid = '#f08a2a', inner = '#f6c94a', ry = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); parent.add(g);
  for (const a of [0, Math.PI / 2]) {
    const k = new THREE.Group(); k.rotation.y = a; g.add(k);
    part(k, FLAME_G, outer, { ol: 0.03 });
    part(k, FLAME_MID, mid, { p: [0, 0.03, 0], s: [0.7, 0.72, 1], ol: 0 });
    part(k, FLAME_IN, inner, { p: [0, 0.03, 0], s: [0.4, 0.45, 1], ol: 0 });
  }
  return g;
}
// the z of a point on the front of an ellipsoid of radii sx, sy, sz at (x, y) from its centre
const front = (sx, sy, sz, x, y) => sz * Math.sqrt(Math.max(0, 1 - (x / sx) ** 2 - (y / sy) ** 2));
const UP = new THREE.Vector3(0, 1, 0);

const B = {};

B.ember_fox = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const OR = '#d9773a', DK = '#5b3b36', TEAL = '#3fd2bf';
  part(body, G.ball, OR, { p: [0, 0.52, -0.12], s: [0.46, 0.4, 0.6], ol: 0.06 });
  // teal bands round the body
  for (const [z, k] of [[0.18, 0.86], [-0.1, 0.99]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 32), flat(TEAL));
    ring.position.set(0, 0.52, z); ring.scale.set(0.465 * k, 0.405 * k, 1); body.add(ring);
  }
  for (let i = 0; i < 3; i++) part(body, G.cone, DK, { p: [0, 0.9 - i * 0.03, -0.25 - i * 0.2], r: [-0.5 - i * 0.25, 0, 0], s: [0.06, 0.14, 0.06], ol: 0.2 });
  // the head
  const head = new THREE.Group(); head.position.set(0, 0.9, 0.36); body.add(head);
  part(head, G.ball, OR, { s: [0.4, 0.34, 0.35], ol: 0.06 });
  part(head, G.ball, OR, { p: [0, -0.1, 0.26], s: [0.2, 0.13, 0.16], ol: 0.15 });
  part(head, G.ballLo, DK, { p: [0, -0.04, 0.42], s: [0.045, 0.03, 0.03], ol: 0, unlit: true });
  // the sly grin and two little fangs
  arc(head, 0.11, 0.018, Math.PI * 0.9, { p: [0, -0.12, 0.39], rz: Math.PI * 1.05, rx: -0.4 });
  for (const s of [-1, 1]) part(head, G.cone, '#ffffff', { p: [s * 0.05, -0.2, 0.37], r: [Math.PI, 0, 0], s: [0.025, 0.05, 0.02], ol: 0.3 });
  const eyes = [-1, 1].map((s) => bigEye(head, s * 0.18, 0.05, front(0.4, 0.34, 0.35, s * 0.18, 0.05) - 0.01, 0.1, TEAL, { ry: s * 0.45 }));
  for (const s of [-1, 1]) brow(head, s * 0.17, 0.18, 0.3, 0.12, s * 0.35, DK);
  part(head, G.ballLo, '#f2c75a', { p: [0, 0.22, 0.27], s: [0.06, 0.035, 0.03], ol: 0, unlit: true });
  for (const s of [-1, 1]) part(head, G.ballLo, '#e0584a', { p: [s * 0.26, -0.06, 0.24], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.18, 0.25, -0.04); e.rotation.z = s * -0.18; head.add(e);
    part(e, G.cone, OR, { p: [0, 0.2, 0], s: [0.14, 0.42, 0.1], ol: 0.1 });
    part(e, G.cone, DK, { p: [0, 0.18, 0.05], s: [0.09, 0.32, 0.04], ol: 0 });
    return e;
  });
  // legs with dark socks and white claws
  const legs = [[-0.24, 0.32], [0.24, 0.32], [-0.26, -0.45], [0.26, -0.45]].map(([x, z]) => {
    const l = leg(body, [x, 0.3, z], 0.27, 0.1, OR, DK);
    for (const c of [-0.04, 0.04]) part(l, G.cone, '#ffffff', { p: [c, -0.24, 0.15], r: [Math.PI / 2, 0, 0], s: [0.025, 0.05, 0.025], ol: 0.3 });
    return l;
  });
  // the bushy tail, burning at the tip
  const tail = new THREE.Group(); tail.position.set(0, 0.55, -0.62); body.add(tail);
  ttube(tail, [[0, 0, 0.1], [0, 0.12, -0.2], [0, 0.42, -0.36], [0, 0.72, -0.28]], 0.2, OR, (u) => 0.5 + Math.sin(u * Math.PI) * 0.7, { ol: 0.025 });
  const tf = flame(tail, [0, 0.62, -0.28], 0.52, { outer: '#d6352a', mid: '#f08a2a', inner: '#f6d659' });
  // little flames floating about
  const fl = [[-0.75, 1.25, 0.1, 0.32], [0.72, 1.35, -0.2, 0.36], [0.55, 1.75, -0.5, 0.2]].map(([x, y, z, s]) => [flame(body, [x, y, z], s, { outer: '#d9542c' }), y]);
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.6, 0.6);
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    head.rotation.z = moving ? s * 0.06 : Math.sin(t * 1.3) * 0.05;
    tail.rotation.z = Math.sin(t * (moving ? 6 : 2.5)) * 0.3; tail.rotation.x = Math.sin(t * 2) * 0.08;
    tf.scale.set(0.52, 0.52 * (1 + 0.2 * Math.sin(t * 12)), 0.52);
    fl.forEach(([f, y], i) => { f.position.y = y + Math.sin(t * 2.5 + i * 2) * 0.08; f.scale.y = f.scale.x * (1 + 0.2 * Math.sin(t * 10 + i)); });
    ears[0].rotation.z = 0.18 + Math.sin(t * 3) * 0.04; ears[1].rotation.z = -0.18 - Math.sin(t * 3 + 1) * 0.04;
    blink(t, eyes, 3.3, 0.4);
  } };
};

B.moss_bear = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = '#8b7d74', CREAM = '#ddd1bf', DK = '#6c5c55', MOSS = '#b9d27c', MOSSD = '#6fa346';
  const S = [0.72, 0.55, 0.75];
  part(body, G.ball, BR, { p: [0, 0.57, 0], s: S, ol: 0.06 });
  // the cream muzzle-and-chest patch and the stripe up the brow
  part(body, G.ball, CREAM, { p: [0, 0.42, 0.37], s: [0.5, 0.3, 0.42], ol: 0 });
  const eyes = [-1, 1].map((s) => { const e = eye(body, s * 0.22, 0.68, front(0.72, 0.55, 0.75, s * 0.22, 0.11), 0.07); e.rotation.y = s * 0.3; return e; });
  part(body, G.ballLo, '#3a2e2c', { p: [0, 0.56, 0.79], s: [0.06, 0.04, 0.04], ol: 0, unlit: true });
  for (const s of [-1, 1]) arc(body, 0.04, 0.012, Math.PI, { p: [s * 0.04, 0.48, 0.78], rz: Math.PI, rx: -0.2 });
  for (const s of [-1, 1]) {
    part(body, G.ball, BR, { p: [s * 0.48, 1.0, 0.2], s: [0.15, 0.15, 0.08], ol: 0.15 });
    part(body, G.ballLo, DK, { p: [s * 0.48, 0.99, 0.26], s: [0.08, 0.08, 0.04], ol: 0 });
  }
  // moss and clover leaves over the back
  const moss = new THREE.Group(); moss.position.y = 0.57; body.add(moss);
  const leafG = slab(smoothShape([[0, 0], [0.12, 0.05], [0.16, 0.16], [0.08, 0.22], [0, 0.17], [-0.08, 0.22], [-0.16, 0.16], [-0.12, 0.05]], 6), 0.03);
  const leaves = [];
  for (const [x, z, s] of [[-0.25, 0.05, 0.26], [0.1, -0.1, 0.3], [0.38, -0.25, 0.24], [-0.05, -0.42, 0.25], [0.3, 0.12, 0.2], [-0.4, -0.25, 0.2], [0.15, -0.55, 0.18]]) {
    const y = 0.55 * Math.sqrt(Math.max(0, 1 - (x / 0.72) ** 2 - (z / 0.75) ** 2));
    part(moss, G.ballLo, MOSSD, { p: [x, y - 0.02, z], s: [s, s * 0.4, s], ol: 0.1 });
    part(moss, G.ballLo, MOSS, { p: [x, y + 0.04, z], s: [s * 0.85, s * 0.35, s * 0.85], ol: 0.1 });
    for (let k = 0; k < 2; k++) {
      const a = k * 2.4 + x * 5;
      const l = part(moss, leafG, k ? MOSS : '#cfe08f', { p: [x + Math.cos(a) * s * 0.4, y + 0.06, z + Math.sin(a) * s * 0.4], r: [-1.25, a, 0], s: [1.9, 1.9, 1], ol: 0.03 });
      l.rotation.order = 'YXZ'; leaves.push([l, l.rotation.x]);
    }
  }
  const feet = [[-0.4, 0.4], [0.4, 0.4], [-0.42, -0.4], [0.42, -0.4]].map(([x, z]) => part(body, G.ball, DK, { p: [x, 0.08, z], s: [0.16, 0.1, 0.2], ol: 0.2 }));
  part(body, G.ball, BR, { p: [0, 0.4, -0.75], s: [0.12, 0.12, 0.1], ol: 0.2 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.5, roll: 0.07, bob: 0.04 });
    const s = moving ? Math.sin(t * Math.PI * 1.5) * 0.1 : 0;
    feet[0].position.z = 0.4 + s; feet[3].position.z = -0.4 + s; feet[1].position.z = 0.4 - s; feet[2].position.z = -0.4 - s;
    leaves.forEach(([l, rx], i) => { l.rotation.x = rx + Math.sin(t * (moving ? 7 : 2) + i) * 0.15; });
    blink(t, eyes, 3.8, 0.9);
  } };
};

B.rock_pangolin = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TAN = '#ecd3a2', SC = '#d99d5e', SCL = '#f0d9a8', CL = '#5b3a24';
  const S = [0.5, 0.42, 0.6], C = new THREE.Vector3(0, 0.55, -0.08);
  part(body, G.ball, SC, { p: [C.x, C.y, C.z], s: S, ol: 0.06 });
  part(body, G.ball, TAN, { p: [0, 0.38, 0.0], s: [0.42, 0.25, 0.55], ol: 0 });
  // overlapping shingle scales: flat pointed plates lying on the surface, tips toward the tail
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Zv = new THREE.Vector3(), M = new THREE.Matrix4();
  const shingle = (parent, p, nrm, dir, sc, color) => {
    Y.copy(dir).addScaledVector(nrm, -nrm.dot(dir)).normalize().addScaledVector(nrm, 0.25).normalize();
    Zv.copy(nrm).addScaledVector(Y, -nrm.dot(Y)).normalize(); X.crossVectors(Y, Zv);
    const m = part(parent, G.ballLo, color, { p: [p.x + Y.x * sc * 0.2 + Zv.x * sc * 0.06, p.y + Y.y * sc * 0.2 + Zv.y * sc * 0.06, p.z + Y.z * sc * 0.2 + Zv.z * sc * 0.06], s: [sc * 0.42, sc * 0.55, sc * 0.16], ol: 0.1 });
    M.makeBasis(X, Y, Zv); m.quaternion.setFromRotationMatrix(M);
    return m;
  };
  const d = new THREE.Vector3(), n = new THREE.Vector3(), back = new THREE.Vector3(0, -0.4, -1);
  let k = 0;
  for (let row = 0; row < 6; row++) {
    const th = -0.95 + row * 0.38;           // along the back, front to rear
    const cnt = row === 0 ? 3 : 5;
    for (let i = 0; i < cnt; i++) {
      const ph = (i - (cnt - 1) / 2) * 0.5 + (row % 2 ? 0.25 : 0);  // around the back, staggered
      n.set(Math.sin(ph) * Math.cos(th), Math.cos(ph) * Math.cos(th), -Math.sin(th));
      const p = new THREE.Vector3(n.x * S[0], n.y * S[1], n.z * S[2]).add(C);
      d.set(n.x / S[0], n.y / S[1], n.z / S[2]).normalize();
      shingle(body, p, d, back, 0.3, (k++ % 3) ? SC : SCL);
    }
  }
  // the head, low at the front, with a little crest of scales
  const head = new THREE.Group(); head.position.set(0, 0.42, 0.5); body.add(head);
  part(head, G.ball, TAN, { s: [0.26, 0.24, 0.28], ol: 0.08 });
  part(head, G.ball, TAN, { p: [0, -0.06, 0.24], s: [0.13, 0.11, 0.16], ol: 0.15 });
  part(head, G.ballLo, '#6b4a34', { p: [0, -0.05, 0.4], s: [0.035, 0.025, 0.02], ol: 0, unlit: true });
  for (const [x, y, z, s] of [[0, 0.2, -0.02, 1], [-0.11, 0.17, -0.06, 0.8], [0.11, 0.17, -0.06, 0.8]]) part(head, G.cone, x ? SC : SCL, { p: [x, y, z], r: [-0.4, 0, -x * 3], s: [0.07 * s, 0.18 * s, 0.05 * s], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.cone, TAN, { p: [s * 0.2, 0.13, -0.04], r: [0, 0, s * -0.9], s: [0.05, 0.1, 0.04], ol: 0.2 });
  const eyes = [-1, 1].map((s) => { const e = eye(head, s * 0.13, 0.03, 0.22, 0.055); e.rotation.y = s * 0.6; return e; });
  const legs = [[-0.26, 0.3], [0.26, 0.3], [-0.28, -0.4], [0.28, -0.4]].map(([x, z]) => leg(body, [x, 0.25, z], 0.22, 0.09, TAN, CL));
  // the curled, scaly tail
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.6); body.add(tail);
  const tc = [[0, 0, 0.15], [0, 0.0, -0.2], [0, 0.22, -0.42], [0, 0.48, -0.36], [0, 0.48, -0.16]];
  const tw = (u) => 1 - u * 0.5;
  ttube(tail, tc, 0.2, SC, tw, { ol: 0.025 });
  const curve = new THREE.CatmullRomCurve3(tc.map(V)), tp = new THREE.Vector3(), tt = new THREE.Vector3(), cc = new THREE.Vector3(0, 0.24, -0.2);
  for (let i = 1; i < 8; i++) {
    const u = i / 8.5; curve.getPointAt(u, tp); curve.getTangentAt(u, tt);
    for (const sx of [-0.6, 0, 0.6]) {
      d.copy(tp).sub(cc); d.x = 0; d.normalize(); d.x = sx; d.normalize();
      const p = tp.clone().addScaledVector(d, 0.2 * tw(u));
      shingle(tail, p, d, tt, 0.24 * tw(u), (i + (sx ? 1 : 0)) % 2 ? SCL : SC);
    }
  }
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 3, 0.5);
    body.position.y = moving ? Math.abs(s) * 0.03 : 0;
    body.rotation.z = moving ? s * 0.04 : 0;
    head.rotation.y = moving ? 0 : Math.sin(t * 0.9) * 0.25;
    head.rotation.x = moving ? 0 : Math.max(0, Math.sin(t * 2.2)) * 0.12;
    tail.rotation.y = Math.sin(t * (moving ? 6 : 1.6)) * 0.2;
    blink(t, eyes, 3.5, 1.1);
  } };
};

B.steelhorn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GR = '#b9c2cf', GRD = '#8a94a3', GOLD = '#d3b27c', WH = '#f1f3f6';
  part(body, G.ball, GR, { p: [0, 0.62, -0.15], s: [0.58, 0.5, 0.72], ol: 0.06 });
  // gold armour bands and plates along the back
  const bandG = new THREE.CylinderGeometry(1, 1, 0.14, 28, 1, false, -Math.PI * 0.6, Math.PI * 1.2);
  for (const z of [0.15, -0.2, -0.55]) {
    const k = Math.sqrt(1 - ((z + 0.15) / 0.72) ** 2) + 0.02;
    part(body, bandG, GOLD, { p: [0, 0.62, z], r: [Math.PI / 2, 0, 0], s: [0.58 * k, 1, 0.5 * k], ol: 0.04 });
  }
  const plateG = slab([[-0.2, 0], [0.2, 0], [0.12, 0.2], [0, 0.32], [-0.12, 0.2]], 0.08);
  for (const [z, y, s] of [[0.05, 1.06, 1], [-0.3, 1.08, 1.15], [-0.62, 0.95, 0.9]]) part(body, plateG, GOLD, { p: [0, y, z], r: [0, Math.PI / 2, 0], s: [s, s, s], ol: 0.04 });
  // the head, held low for a charge
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.55); body.add(head);
  part(head, G.ball, GR, { s: [0.34, 0.3, 0.38], ol: 0.06 });
  part(head, G.ball, GR, { p: [0, -0.08, 0.3], s: [0.22, 0.17, 0.2], ol: 0.12 });
  for (const s of [-1, 1]) part(head, G.ballLo, '#4a505a', { p: [s * 0.08, -0.1, 0.495], s: [0.03, 0.022, 0.02], ol: 0, unlit: true });
  // the gold face plate and the great metal horn
  part(head, slab([[0, -0.05], [0.17, 0.12], [0.1, 0.3], [0, 0.4], [-0.1, 0.3], [-0.17, 0.12]], 0.05), GOLD, { p: [0, 0.0, 0.33], r: [-0.35, 0, 0], ol: 0.03 });
  part(head, slab([[0, 0], [0.05, 0.08], [0, 0.16], [-0.05, 0.08]], 0.02), '#f2dfb2', { p: [0, 0.12, 0.38], r: [-0.35, 0, 0], ol: 0 });
  ttube(head, [[0, 0.02, 0.38], [0, 0.16, 0.52], [0, 0.42, 0.56], [0, 0.66, 0.46]], 0.11, GOLD, (u) => 1 - u * 0.95, { ol: 0.025 });
  for (const s of [-1, 1]) part(head, G.cone, WH, { p: [s * 0.24, 0.28, 0.0], r: [-0.2, 0, s * -0.5], s: [0.08, 0.26, 0.08], ol: 0.15 });
  for (const s of [-1, 1]) part(head, G.cone, WH, { p: [s * 0.34, 0.02, 0.1], r: [0, 0, s * -1.3], s: [0.06, 0.18, 0.06], ol: 0.2 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.2, 0.08, 0.28); e.rotation.y = s * 0.5; head.add(e); part(e, G.ballLo, '#ffffff', { s: [0.06, 0.035, 0.03], ol: 0.4, unlit: true }); part(e, G.ballLo, INK, { p: [0, -0.005, 0.02], s: [0.028, 0.03, 0.02], ol: 0, unlit: true }); return e; });
  for (const s of [-1, 1]) brow(head, s * 0.18, 0.15, 0.28, 0.13, s * 0.45);
  // chunky ringed legs
  const legs = [[-0.32, 0.25], [0.32, 0.25], [-0.34, -0.55], [0.34, -0.55]].map(([x, z]) => {
    const l = leg(body, [x, 0.38, z], 0.34, 0.14, GR, GRD);
    part(l, G.cyl, GOLD, { p: [0, -0.18, 0], s: [0.155, 0.05, 0.155], ol: 0.3 });
    return l;
  });
  part(body, G.cone, GOLD, { p: [0, 0.6, -0.9], r: [-1.9, 0, 0], s: [0.07, 0.25, 0.07], ol: 0.2 });
  // snort puffs from the nostrils
  const puffs = [-1, 1].map((s) => { const p = part(root, G.ballLo, '#e2e5ea', { s: [0.07, 0.07, 0.07], ol: 0.3 }); p.userData.s = s; return p; });
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.2, 0.45);
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    const ph = t % 2.6, on = ph < 0.9;
    head.rotation.x = (moving ? 0.1 + s * 0.06 : Math.sin(t * 1.2) * 0.04) - (ph < 0.25 ? 0.12 : 0);
    for (const p of puffs) {
      p.visible = on;
      if (on) { p.position.set(p.userData.s * (0.1 + ph * 0.25), 0.4 + body.position.y + ph * 0.1, 1.08 + ph * 0.25); p.scale.setScalar(0.05 + ph * 0.12); }
    }
    blink(t, eyes, 3.6, 0.2);
  } };
};

B.gale_weasel = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#f4f4f6', TEAL = '#2fc4b4', GRY = '#b5b9c6', DK = '#3e4052';
  const fly = new THREE.Group(); fly.position.y = 0.72; body.add(fly);
  // the round cat-like head
  const head = new THREE.Group(); head.position.set(0, 0.42, 0.02); fly.add(head);
  part(head, G.ball, WH, { s: [0.36, 0.31, 0.31], ol: 0.06 });
  for (const s of [-1, 1]) {
    part(head, G.cone, WH, { p: [s * 0.22, 0.28, -0.04], r: [0, 0, s * -0.45], s: [0.13, 0.22, 0.1], ol: 0.12 });
    part(head, G.cone, TEAL, { p: [s * 0.215, 0.27, 0.01], r: [0, 0, s * -0.45], s: [0.08, 0.15, 0.05], ol: 0 });
    part(head, G.ballLo, TEAL, { p: [s * 0.31, -0.02, 0.15], s: [0.05, 0.08, 0.03], r: [0, s * 0.9, 0], ol: 0, unlit: true });
  }
  const eyes = [-1, 1].map((s) => bigEye(head, s * 0.14, 0.0, front(0.36, 0.31, 0.31, s * 0.14, 0) - 0.02, 0.1, '#3a78b0', { pupil: '#262a3c', ry: s * 0.4 }));
  for (const s of [-1, 1]) brow(head, s * 0.15, 0.1, 0.27, 0.15, s * 0.3, DK, 0.03);
  for (const s of [-1, 1]) arc(head, 0.03, 0.01, Math.PI, { p: [s * 0.03, -0.12, 0.3], rz: Math.PI, rx: -0.3 });
  // the small body, little arms and feet
  part(fly, G.ball, WH, { p: [0, 0.0, 0], s: [0.22, 0.27, 0.2], ol: 0.08 });
  part(fly, G.ball, GRY, { p: [0, 0.12, -0.04], s: [0.24, 0.12, 0.18], ol: 0 });
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.18, 0.1, 0.04); fly.add(a);
    part(a, G.cap, WH, { p: [s * 0.1, -0.02, 0.05], r: [0.4, 0, s * 1.1], s: [0.09, 0.16, 0.09], ol: 0.2 });
    part(a, G.ballLo, TEAL, { p: [s * 0.2, -0.07, 0.1], s: [0.06, 0.06, 0.06], ol: 0.3 });
    return a;
  });
  for (const s of [-1, 1]) part(fly, G.ball, WH, { p: [s * 0.1, -0.27, 0.05], s: [0.08, 0.1, 0.09], ol: 0.25 });
  // the sickle tail: a crescent blade curling round the body, white with a teal edge
  const tail = new THREE.Group(); tail.position.set(0, -0.05, -0.05); tail.rotation.x = 0.35; fly.add(tail);
  const a0 = Math.PI * 0.6, a1 = Math.PI * 2.15, R = 0.62, outer = [], inner = [], stripe = [];
  for (let i = 0; i <= 24; i++) {
    const u = i / 24, a = a0 + (a1 - a0) * u, w = 0.17 * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.9)) + 0.005;
    outer.push([Math.cos(a) * R, Math.sin(a) * R]);
    inner.push([Math.cos(a) * (R - w), Math.sin(a) * (R - w)]);
    stripe.push([Math.cos(a) * (R - w * 0.45), Math.sin(a) * (R - w * 0.45)]);
  }
  part(tail, slab([...outer, ...inner.reverse()], 0.07), WH, { ol: 0.03 });
  part(tail, slab([...outer.map(([x, y]) => [x * 0.985, y * 0.985]), ...stripe.reverse()], 0.02), TEAL, { p: [0, 0, 0.055], ol: 0 });
  // swirls of wind
  const winds = [0, 1].map((i) => {
    const w = new THREE.Group(); w.position.y = 0.35 + i * 0.5; root.add(w);
    const m = new THREE.Mesh(new THREE.TorusGeometry(0.8 - i * 0.15, 0.012, 6, 40, Math.PI * 0.7), flat('#bfeee8')); m.rotation.x = Math.PI / 2; w.add(m);
    return w;
  });
  return { root, update(t, moving) {
    fly.position.y = 0.72 + Math.sin(t * 2.6) * 0.07;
    fly.rotation.x = moving ? 0.25 : 0;
    tail.rotation.z = Math.sin(t * (moving ? 5 : 1.8)) * 0.18;
    head.rotation.z = Math.sin(t * 1.3) * 0.06;
    arms[0].rotation.x = Math.sin(t * 4) * 0.2; arms[1].rotation.x = -Math.sin(t * 4) * 0.2;
    winds[0].rotation.y = t * (moving ? 6 : 2.5); winds[1].rotation.y = -t * (moving ? 5 : 2);
    blink(t, eyes, 3.1, 0.6);
  } };
};

B.lava_boar = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BK = '#4a4e5a', BKD = '#30333c', SN = '#5f6370';
  part(body, G.ball, BK, { p: [0, 0.6, -0.12], s: [0.6, 0.5, 0.72], ol: 0.06 });
  // the burning mane down its back
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const z = 0.3 - i * 0.2, y = 0.6 + 0.5 * Math.sqrt(Math.max(0, 1 - ((z + 0.12) / 0.72) ** 2)) - 0.08;
    const s = 0.55 - Math.abs(i - 2) * 0.06;
    flames.push([flame(body, [0, y, z], s, { ry: (i % 2) * 0.4 }), s]);
  }
  for (const s of [-1, 1]) flames.push([flame(body, [s * 0.45, 0.55, -0.45], 0.32, { ry: s * 0.8 }), 0.32]);
  // the head with glowing eyes, a big snout and lava tusks
  const head = new THREE.Group(); head.position.set(0, 0.5, 0.52); body.add(head);
  part(head, G.ball, BK, { s: [0.38, 0.34, 0.34], ol: 0.06 });
  part(head, G.cyl, SN, { p: [0, -0.1, 0.36], r: [Math.PI / 2, 0, 0], s: [0.17, 0.12, 0.13], ol: 0.12 });
  for (const s of [-1, 1]) part(head, G.ballLo, BKD, { p: [s * 0.06, -0.1, 0.43], s: [0.03, 0.045, 0.02], ol: 0, unlit: true });
  for (const s of [-1, 1]) part(head, G.cone, BK, { p: [s * 0.26, 0.28, -0.08], r: [0, 0, s * -0.4], s: [0.09, 0.18, 0.07], ol: 0.2 });
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.2, 0.08, 0.28); e.rotation.y = s * 0.5; head.add(e); part(e, G.ballLo, '#fbe7a0', { s: [0.08, 0.08, 0.04], ol: 0.4, unlit: true }); part(e, G.ballLo, '#ffffff', { p: [0, 0.01, 0.025], s: [0.045, 0.045, 0.02], ol: 0, unlit: true }); return e; });
  for (const s of [-1, 1]) brow(head, s * 0.18, 0.18, 0.28, 0.15, s * 0.4, '#d9442c', 0.03);
  for (const s of [-1, 1]) part(head, G.cone, '#ffffff', { p: [s * 0.16, -0.17, 0.33], r: [0, 0, s * -0.3], s: [0.03, 0.09, 0.03], ol: 0.3 });
  // horn-flames sweeping up from the cheeks and a flame on the brow
  for (const s of [-1, 1]) {
    ttube(head, [[s * 0.22, -0.05, 0.22], [s * 0.42, 0.05, 0.25], [s * 0.55, 0.35, 0.2], [s * 0.5, 0.65, 0.12]], 0.07, '#f08a2a', (u) => 1 - u * 0.85, { ol: 0.022 });
    ttube(head, [[s * 0.24, -0.02, 0.26], [s * 0.42, 0.08, 0.29], [s * 0.53, 0.35, 0.24], [s * 0.49, 0.6, 0.16]], 0.035, '#f6c94a', (u) => 1 - u * 0.85, { ol: 0 });
  }
  const brf = flame(head, [0, 0.15, 0.25], 0.35, {});
  brf.rotation.x = -0.3;
  const legs = [[-0.3, 0.28], [0.3, 0.28], [-0.32, -0.5], [0.32, -0.5]].map(([x, z]) => {
    const l = leg(body, [x, 0.32, z], 0.3, 0.12, BK, BKD);
    part(l, G.cyl, '#d9442c', { p: [0, -0.22, 0], s: [0.125, 0.04, 0.125], ol: 0 });
    return l;
  });
  const tail = ttube(body, [[0, 0.6, -0.8], [0, 0.65, -0.95], [0.08, 0.78, -0.95], [0.04, 0.82, -0.85]], 0.03, BK, () => 1);
  // smoke from the snout
  const smoke = [0, 1, 2].map(() => part(root, G.ballLo, '#8d8f96', { s: [0.07, 0.07, 0.07], ol: 0.3 }));
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.6, 0.5);
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    head.rotation.x = moving ? 0.08 : Math.sin(t * 1.5) * 0.05;
    flames.forEach(([f, sc], i) => { f.scale.set(sc, sc * (1 + 0.22 * Math.sin(t * 11 + i * 1.9)), sc); });
    brf.scale.y = 0.35 * (1 + 0.2 * Math.sin(t * 13));
    smoke.forEach((m, i) => {
      const ph = (t * 0.7 + i / 3) % 1, sd = i % 2 ? 1 : -1;
      m.position.set(sd * (0.1 + ph * 0.4), 0.4 + body.position.y - ph * 0.2, 0.96 + ph * 0.3);
      m.scale.setScalar(0.03 + ph * 0.06); m.visible = ph < 0.8;
    });
    tail.rotation.z = Math.sin(t * 6) * 0.1;
    blink(t, eyes, 4, 0.3);
  } };
};

B.frost_wolf = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#f3f5f8', SH = '#d9dfe8', CY = '#3cc6e0', CYL = '#9fe6f2', DK = '#26303a';
  // sitting: a fluffy chest, haunches and front legs
  part(body, G.ball, WH, { p: [0, 0.6, 0.0], s: [0.4, 0.48, 0.38], ol: 0.06 });
  for (const s of [-1, 1]) part(body, G.ball, WH, { p: [s * 0.27, 0.27, -0.12], s: [0.2, 0.24, 0.3], ol: 0.1 });
  // the fur ruff: tufts pointing down and out
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.55 + i * (Math.PI * 1.1 / 8);
    part(body, G.cone, i % 2 ? WH : SH, { p: [Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.3 + 0.02], r: [Math.PI - 0.5 * Math.cos(a), 0, -0.5 * Math.sin(a)], s: [0.11, 0.25, 0.08], ol: 0.12 });
  }
  part(body, G.ballLo, CY, { p: [0.08, 0.5, 0.37], r: [0, 0, 0.5], s: [0.04, 0.16, 0.02], ol: 0, unlit: true });
  part(body, G.ballLo, CY, { p: [-0.1, 0.72, 0.35], r: [0, 0, -0.4], s: [0.03, 0.1, 0.02], ol: 0, unlit: true });
  const fl = [-1, 1].map((s) => leg(body, [s * 0.15, 0.4, 0.22], 0.36, 0.08, WH, WH));
  // the head
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.06); body.add(head);
  part(head, G.ball, WH, { s: [0.34, 0.3, 0.3], ol: 0.06 });
  for (const s of [-1, 1]) part(head, G.cone, WH, { p: [s * 0.33, -0.08, 0.02], r: [0, 0, s * 1.9], s: [0.08, 0.16, 0.08], ol: 0.2 });
  part(head, G.ball, WH, { p: [0, -0.1, 0.24], s: [0.15, 0.11, 0.13], ol: 0.12 });
  part(head, G.ballLo, DK, { p: [0, -0.04, 0.37], s: [0.05, 0.035, 0.03], ol: 0, unlit: true });
  const mouth = part(head, G.ballLo, '#4a4f58', { p: [0, -0.17, 0.33], s: [0.07, 0.035, 0.03], ol: 0.4, unlit: true });
  const eyes = [-1, 1].map((s) => bigEye(head, s * 0.14, 0.04, front(0.34, 0.3, 0.3, s * 0.14, 0.04) - 0.02, 0.085, '#4a8fd8', { pupil: '#1f3c6a', ry: s * 0.4 }));
  for (const s of [-1, 1]) {
    brow(head, s * 0.15, 0.15, 0.25, 0.14, s * 0.15, CY, 0.022);
    part(head, G.ballLo, CY, { p: [s * 0.26, 0.0, 0.18], r: [0, s * 0.8, s * 0.6], s: [0.02, 0.07, 0.02], ol: 0, unlit: true });
    const e = new THREE.Group(); e.position.set(s * 0.17, 0.24, -0.02); e.rotation.z = s * -0.25; head.add(e);
    part(e, G.cone, WH, { p: [0, 0.12, 0], s: [0.11, 0.24, 0.08], ol: 0.12 });
    part(e, G.cone, '#2a3440', { p: [0, 0.1, 0.04], s: [0.065, 0.16, 0.03], ol: 0 });
  }
  // a big curled tail
  const tail = new THREE.Group(); tail.position.set(0.15, 0.25, -0.35); body.add(tail);
  ttube(tail, [[0, 0, 0.1], [0.2, 0.05, -0.15], [0.35, 0.35, -0.2], [0.25, 0.55, -0.05], [0.12, 0.48, 0.02]], 0.13, SH, (u) => 0.6 + Math.sin(u * Math.PI) * 0.6 - u * 0.3, { ol: 0.025 });
  // icy flames about its feet and floating shards
  const ice = [];
  for (const [x, z, s, r] of [[-0.45, 0.25, 0.6, -0.4], [0.48, 0.2, 0.55, 0.5], [-0.38, -0.35, 0.45, 0.2], [0.45, -0.4, 0.45, -0.2]]) ice.push([flame(body, [x, 0.0, z], s, { outer: CY, mid: '#8fe3f0', inner: '#e8fbff', ry: r }), s]);
  const shards = [[-0.7, 1.0, 0.1], [0.7, 0.75, 0.2], [-0.55, 1.45, -0.2]].map(([x, y, z]) => [part(root, new THREE.OctahedronGeometry(1, 0), CYL, { p: [x, y, z], s: [0.05, 0.1, 0.05], ol: 0.3 }), y]);
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    body.position.y = moving ? Math.abs(s) * 0.07 : 0;
    fl[0].rotation.x = s * 0.5; fl[1].rotation.x = -s * 0.5;
    // a howl every few seconds when still: the head tips back, the mouth opens
    const ph = t % 6, howl = !moving && ph > 3.5 && ph < 5.2 ? Math.sin((ph - 3.5) / 1.7 * Math.PI) : 0;
    head.rotation.x = -howl * 0.6; mouth.scale.set(0.07, 0.035 + howl * 0.05, 0.03);
    head.rotation.z = moving ? s * 0.05 : 0;
    tail.rotation.y = Math.sin(t * (moving ? 7 : 2)) * 0.25;
    ice.forEach(([f, sc], i) => { f.scale.set(sc, sc * (1 + 0.2 * Math.sin(t * 8 + i * 2)), sc); });
    shards.forEach(([m, y], i) => { m.position.y = y + Math.sin(t * 2 + i * 2) * 0.08; m.rotation.y = t * (1 + i * 0.3); });
    blink(t, eyes, 3.4, 1.2);
  } };
};

B.horned_hare = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TP = '#a8958a', TPD = '#8a766c', YEL = '#e9b34f', ORD = '#b97c3e', CREAM = '#f3ead8';
  // the round loaf body, flat underneath
  const g = new THREE.SphereGeometry(1, 48, 32), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); if (v.y < 0) v.y *= 0.55; v.x *= 1 + 0.1 * Math.max(0, -v.y); pa.setXYZ(i, v.x * 0.55, v.y * 0.5, v.z * 0.6); }
  g.computeVertexNormals();
  part(body, g, TP, { p: [0, 0.42, 0], ol: 0.06 });
  // yellow slit eyes and a little face
  const eyes = [-1, 1].map((s) => bigEye(body, s * 0.22, 0.56, front(0.55, 0.5, 0.6, s * 0.22, 0.14) - 0.02, 0.09, null, { white: YEL, slit: true, ry: s * 0.5 }));
  for (const s of [-1, 1]) arc(body, 0.09, 0.012, Math.PI * 0.5, { p: [s * 0.3, 0.5, 0.42], rz: s > 0 ? Math.PI * 1.05 : Math.PI * 1.45, rx: -0.2 });
  part(body, G.ballLo, '#5a463e', { p: [0, 0.42, 0.6], s: [0.03, 0.02, 0.02], ol: 0, unlit: true });
  arc(body, 0.04, 0.01, Math.PI, { p: [0, 0.38, 0.6], rz: Math.PI, rx: -0.2 });
  // long ears with yellow insides
  const earG = slab(smoothShape([[0, 0], [0.12, 0.1], [0.15, 0.4], [0.08, 0.7], [-0.02, 0.62], [-0.1, 0.35], [-0.1, 0.1]], 8), 0.06);
  const earIn = slab(smoothShape([[0, 0.05], [0.07, 0.15], [0.08, 0.42], [0.04, 0.6], [-0.03, 0.5], [-0.05, 0.3], [-0.05, 0.1]], 8), 0.02);
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.22, 0.8, -0.05); e.rotation.set(-0.15, s * 0.3, s * -0.35); body.add(e);
    part(e, earG, TP, { s: [s, 1, 1], ol: 0.03 });
    part(e, earIn, YEL, { p: [0, 0.02, 0.045], s: [s, 1, 1], ol: 0 });
    return e;
  });
  // the single horn
  ttube(body, [[-0.04, 0.82, 0.32], [-0.1, 0.98, 0.42], [-0.2, 1.15, 0.46], [-0.32, 1.28, 0.4]], 0.07, CREAM, (u) => 1 - u * 0.92, { ol: 0.022 });
  part(body, G.ball, CREAM, { p: [-0.04, 0.8, 0.32], s: [0.08, 0.06, 0.08], ol: 0.2 });
  // big feet and a fluffy tail
  const feet = [-1, 1].map((s) => part(body, G.ball, TPD, { p: [s * 0.22, 0.08, 0.36], s: [0.12, 0.07, 0.17], ol: 0.2 }));
  for (const s of [-1, 1]) part(body, G.ball, TPD, { p: [s * 0.36, 0.09, -0.15], s: [0.13, 0.08, 0.26], ol: 0.2 });
  const tail = new THREE.Group(); tail.position.set(0, 0.42, -0.6); body.add(tail);
  for (const [x, y, z, r, c] of [[0, 0, 0, 0.2, YEL], [0.1, 0.1, -0.07, 0.13, YEL], [-0.1, -0.07, -0.06, 0.13, ORD], [0.05, -0.1, -0.12, 0.11, YEL], [-0.06, 0.12, -0.1, 0.11, '#f6e7c5']]) part(tail, G.ballLo, c, { p: [x, y, z], s: [r, r, r], ol: 0.12 });
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.8, height: 0.4, squash: 0.16 });
    ears[0].rotation.x = -0.15 - h * 0.4 + Math.sin(t * 2) * 0.03; ears[1].rotation.x = -0.15 - h * 0.4 + Math.sin(t * 2 + 1) * 0.03;
    ears[0].rotation.z = 0.35 + (moving ? 0 : Math.max(0, Math.sin(t * 0.8)) * 0.15);
    tail.rotation.y = Math.sin(t * 9) * 0.15;
    feet[0].rotation.x = feet[1].rotation.x = h * 0.4;
    blink(t, eyes, 3, 0.2);
  } };
};

B.bladeclaw = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BK = '#3b3d45', BKL = '#55585f', GOLD = '#d9bf8c', SIL = '#dcdde2';
  part(body, G.ball, BK, { p: [0, 0.48, -0.15], s: [0.52, 0.38, 0.72], ol: 0.06 });
  // gold lightning stripes over the back
  const stripeG = new THREE.TorusGeometry(1, 0.06, 6, 24, Math.PI * 0.32);
  for (const [z, ry] of [[0.12, 0.15], [-0.15, -0.15], [-0.42, 0.15], [-0.65, -0.15]]) for (const side of [-1, 1]) {
    const k = Math.sqrt(1 - ((z + 0.15) / 0.72) ** 2) + 0.01;
    const m = new THREE.Mesh(stripeG, flat(GOLD));
    m.position.set(0, 0.48, z); m.scale.set(0.52 * k, 0.38 * k, 1); m.rotation.set(0, side * ry, side > 0 ? Math.PI * 0.1 : Math.PI * 0.58); body.add(m);
  }
  // the head: a silver blade crest, gold horn-ears and gold markings
  const head = new THREE.Group(); head.position.set(0, 0.55, 0.45); body.add(head);
  part(head, G.ball, BK, { s: [0.38, 0.32, 0.36], ol: 0.06 });
  part(head, G.ball, BKL, { p: [0, -0.1, 0.25], s: [0.2, 0.13, 0.15], ol: 0.12 });
  part(head, G.ballLo, '#16171b', { p: [0, -0.06, 0.4], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
  const crestG = slab([[-0.12, 0], [0.12, 0], [0.1, 0.35], [0.03, 0.62], [-0.06, 0.4]], 0.07);
  part(head, crestG, SIL, { p: [0, 0.12, 0.1], r: [-0.15, 0, 0.05], ol: 0.03 });
  part(head, slab([[0, 0], [0.05, 0.12], [0, 0.26], [-0.05, 0.12]], 0.02), GOLD, { p: [0, 0.25, 0.16], r: [-0.15, 0, 0.05], ol: 0 });
  const earG = slab(smoothShape([[0, 0], [0.1, 0.05], [0.12, 0.25], [0.05, 0.42], [-0.04, 0.2]], 6), 0.05);
  const ears = [-1, 1].map((s) => part(head, earG, GOLD, { p: [s * 0.24, 0.18, -0.05], r: [0, 0, s * -0.5], s: [s, 1, 1], ol: 0.03 }));
  for (const s of [-1, 1]) {
    part(head, slab([[0, 0], [0.16, 0.06], [0.05, 0.1]], 0.02), GOLD, { p: [s * 0.08, -0.13, 0.32], r: [-0.3, s * 0.4, 0], s: [s, 1, 1], ol: 0 });
    part(head, G.cone, SIL, { p: [s * 0.36, -0.08, 0.05], r: [0, 0, s * -1.6], s: [0.06, 0.2, 0.05], ol: 0.2 });
  }
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.16, 0.04, front(0.38, 0.32, 0.36, s * 0.16, 0.04) - 0.02); e.rotation.set(0, s * 0.45, s * -0.35); head.add(e); part(e, G.ballLo, GOLD, { s: [0.08, 0.045, 0.03], ol: 0.4, unlit: true }); part(e, G.ballLo, INK, { p: [0, 0, 0.02], s: [0.018, 0.04, 0.02], ol: 0, unlit: true }); return e; });
  // legs with gold cuffs and steel claws
  const legs = [[-0.28, 0.28], [0.28, 0.28], [-0.3, -0.55], [0.3, -0.55]].map(([x, z]) => {
    const l = leg(body, [x, 0.3, z], 0.28, 0.1, BK, BK);
    part(l, G.cyl, GOLD, { p: [0, -0.17, 0], s: [0.11, 0.05, 0.11], ol: 0.3 });
    for (const c of [-0.05, 0, 0.05]) part(l, G.cone, SIL, { p: [c, -0.25, 0.18], r: [Math.PI / 2 - 0.3, 0, 0], s: [0.025, 0.09, 0.025], ol: 0.3 });
    return l;
  });
  // the ringed tail curling up behind
  const tail = new THREE.Group(); tail.position.set(0, 0.45, -0.8); body.add(tail);
  const tc = [[0, 0, 0.1], [0.1, 0.0, -0.2], [0.3, 0.2, -0.35], [0.38, 0.5, -0.25], [0.25, 0.6, -0.1]];
  ttube(tail, tc, 0.08, BK, (u) => 1 - u * 0.4, { ol: 0.022 });
  const curve = new THREE.CatmullRomCurve3(tc.map(V)), tp = new THREE.Vector3(), tt = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 1; i < 7; i++) {
    const u = i / 7.5; curve.getPointAt(u, tp); curve.getTangentAt(u, tt);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.08 * (1 - u * 0.4) + 0.005, 0.018, 6, 16), flat(i % 2 ? GOLD : SIL));
    r.position.copy(tp); r.quaternion.setFromUnitVectors(Z, tt); tail.add(r);
  }
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.2, 0.45);
    body.position.y = moving ? Math.abs(s) * 0.03 : 0;
    head.rotation.y = moving ? s * 0.06 : Math.sin(t * 0.7) * 0.2;
    tail.rotation.y = Math.sin(t * (moving ? 5 : 1.8)) * 0.3;
    ears[0].rotation.z = 0.5 + Math.sin(t * 2.2) * 0.05; ears[1].rotation.z = -0.5 - Math.sin(t * 2.2) * 0.05;
    blink(t, eyes, 3.7, 0.5);
  } };
};

B.leaf_monkey = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GR = '#9fcf86', GRD = '#6fae5a', CREAM = '#f1ecc6', WOOD = '#b8865a', WOODL = '#e3c28e', WOODD = '#7d5532';
  // sitting body: green with a cream belly, knees up
  part(body, G.ball, GR, { p: [0, 0.42, -0.02], s: [0.33, 0.36, 0.3], ol: 0.06 });
  part(body, G.ball, CREAM, { p: [0, 0.38, 0.12], s: [0.24, 0.27, 0.2], ol: 0 });
  for (const s of [-1, 1]) {
    part(body, G.ball, GR, { p: [s * 0.2, 0.2, 0.22], s: [0.14, 0.16, 0.17], ol: 0.12 });
    part(body, G.ball, CREAM, { p: [s * 0.22, 0.05, 0.36], s: [0.08, 0.05, 0.1], ol: 0.2 });
  }
  // the leaf cape around the neck
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.75 + i * (Math.PI * 1.5 / 8);
    part(body, G.cone, i % 2 ? GR : GRD, { p: [Math.sin(a) * 0.3, 0.6, Math.cos(a) * 0.26], r: [Math.PI - 0.6 * Math.cos(a), 0, -0.6 * Math.sin(a)], s: [0.13, 0.25, 0.07], ol: 0.12 });
  }
  // the head: a cream face in a spiky leafy mane
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.05); body.add(head);
  part(head, G.ball, GR, { p: [0, 0.02, -0.08], s: [0.38, 0.36, 0.3], ol: 0.06 });
  for (let i = 0; i < 11; i++) {
    const a = i / 11 * Math.PI * 2;
    part(head, G.ball, i % 3 ? GR : GRD, { p: [Math.sin(a) * 0.38, Math.cos(a) * 0.36, -0.1], s: [0.13, 0.13, 0.12], ol: 0.1 });
  }
  part(head, G.ball, CREAM, { p: [0, -0.02, 0.1], s: [0.28, 0.26, 0.22], ol: 0.06 });
  for (const [x, y, r] of [[-0.25, 0.32, 0.04], [-0.2, 0.36, 0.025], [0.3, 0.15, 0.035]]) part(head, G.ballLo, '#c7e6b4', { p: [x, y, 0.15], s: [r, r, r], ol: 0.4 });
  const eyes = [-1, 1].map((s) => bigEye(head, s * 0.12, 0.02, 0.27, 0.075, null, { ry: s * 0.3 }));
  for (const s of [-1, 1]) brow(head, s * 0.12, 0.13, 0.28, 0.13, s * 0.45, '#5a3a2a', 0.02);
  // the cheeky toothy grin
  const grin = new THREE.Group(); grin.position.set(0, -0.13, 0.29); grin.rotation.x = -0.25; head.add(grin);
  part(grin, G.ball, '#ffffff', { s: [0.15, 0.055, 0.03], ol: 0.4, unlit: true });
  for (const x of [-0.08, -0.04, 0, 0.04, 0.08]) part(grin, G.cyl, INK, { p: [x, 0, 0.02], s: [0.006, 0.08, 0.006], ol: 0, unlit: true });
  // the club, gripped in the right hand (viewer's left)
  const arm = new THREE.Group(); arm.position.set(-0.3, 0.5, 0.1); body.add(arm);
  part(arm, G.cap, GR, { p: [-0.06, 0.0, 0.05], r: [0.5, 0, 0.8], s: [0.1, 0.18, 0.1], ol: 0.2 });
  part(arm, G.ball, GR, { p: [-0.14, 0.05, 0.17], s: [0.08, 0.08, 0.08], ol: 0.3 });
  const club = new THREE.Group(); club.position.set(-0.14, 0.05, 0.17); club.rotation.z = 0.45; arm.add(club);
  part(club, new THREE.CylinderGeometry(0.1, 0.05, 0.85, 12), WOOD, { p: [0, 0.25, 0], ol: 0.06 });
  part(club, new THREE.CylinderGeometry(0.085, 0.085, 0.02, 12), WOODL, { p: [0, 0.68, 0], ol: 0 });
  part(club, G.cyl, WOODD, { p: [0.02, 0.35, 0.06], s: [0.012, 0.4, 0.012], ol: 0 });
  part(body, G.cap, GR, { p: [0.3, 0.5, 0.1], r: [0.3, 0, -0.5], s: [0.1, 0.18, 0.1], ol: 0.2 });
  // a curly tail
  ttube(body, [[0, 0.3, -0.3], [0.1, 0.25, -0.55], [0.3, 0.45, -0.6], [0.3, 0.65, -0.45], [0.18, 0.6, -0.4]], 0.04, GR, () => 1);
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.7, height: 0.35, squash: 0.14 });
    arm.rotation.z = moving ? -0.3 + h * 0.6 : Math.sin(t * 1.4) * 0.08;
    arm.rotation.x = moving ? -h * 0.6 : 0;
    head.rotation.z = Math.sin(t * (moving ? 6 : 1.5)) * 0.06;
    blink(t, eyes, 3.2, 0.8);
  } };
};

B.thunder_hawk = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TAN = '#ecca98', BR = '#8c5a38', CY = '#2fc9cf', YEL = '#f2bd2a', LY = '#eef0a8';
  const fly = new THREE.Group(); fly.position.y = 0.85; body.add(fly);
  part(fly, G.ball, BR, { p: [0, 0.02, -0.06], s: [0.44, 0.46, 0.38], ol: 0.06 });
  part(fly, G.ball, TAN, { p: [0, 0, 0.02], s: [0.42, 0.44, 0.38], ol: 0 });
  // speckles and a teal diamond on the brow
  const dia = slab([[0, -0.07], [0.05, 0], [0, 0.07], [-0.05, 0]], 0.01);
  part(fly, dia, CY, { p: [0, 0.24, 0.36], r: [-0.45, 0, 0], s: [1, 1.4, 1], ol: 0 });
  for (const [x, y] of [[-0.1, -0.25], [0.12, -0.22], [0, -0.3]]) part(fly, dia, CY, { p: [x, y, front(0.42, 0.44, 0.38, x, y) + 0.01], r: [0.4, x * 2, 0], ol: 0 });
  for (const [x, y] of [[0.22, 0.12], [0.26, 0.05], [-0.25, 0.1], [0.2, -0.05], [-0.22, -0.1], [0.05, -0.15]]) part(fly, G.ballLo, '#c99a64', { p: [x, y, front(0.42, 0.44, 0.38, x, y) + 0.005], s: [0.02, 0.015, 0.01], ol: 0, unlit: true });
  // yellow beak mask and the hooked beak
  part(fly, slab([[-0.2, 0.04], [0.2, 0.04], [0.05, -0.08], [0, -0.13], [-0.05, -0.08]], 0.02), YEL, { p: [0, 0.0, 0.38], r: [-0.05, 0, 0], ol: 0 });
  part(fly, G.cone, YEL, { p: [0, -0.06, 0.42], r: [Math.PI * 0.85, 0, 0], s: [0.05, 0.1, 0.04], ol: 0.2 });
  const eyes = [-1, 1].map((s) => bigEye(fly, s * 0.17, 0.07, front(0.42, 0.44, 0.38, s * 0.17, 0.07) - 0.01, 0.095, '#2aa0c0', { pupil: '#173a4a', ry: s * 0.45 }));
  for (const s of [-1, 1]) brow(fly, s * 0.17, 0.2, 0.33, 0.17, s * 0.4, BR, 0.03);
  // ear tufts and a crest feather
  const featherG = slab(smoothShape([[0, 0], [0.07, 0.1], [0.06, 0.4], [0, 0.6], [-0.06, 0.4], [-0.07, 0.1]], 6), 0.04);
  for (const s of [-1, 1]) {
    part(fly, featherG, TAN, { p: [s * 0.25, 0.3, -0.02], r: [0, 0, s * -0.4], s: [1, 1.1, 1], ol: 0.03 });
    part(fly, G.cyl, BR, { p: [s * 0.35, 0.65, 0.02], r: [0, 0, Math.PI / 2 - s * 0.4], s: [0.025, 0.12, 0.02], ol: 0 });
  }
  const crest = new THREE.Group(); crest.position.set(0, 0.36, 0.05); fly.add(crest);
  part(crest, featherG, LY, { r: [-0.2, 0, 0.15], s: [1.5, 1.2, 1], ol: 0.03 });
  part(crest, featherG, CY, { p: [0, 0.03, 0.03], r: [-0.2, 0, 0.15], s: [0.6, 1.0, 1], ol: 0 });
  // the fluffy teal collar
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI * 0.8 + i * (Math.PI * 1.6 / 8);
    part(fly, G.cone, i % 2 ? CY : '#5fdad8', { p: [Math.sin(a) * 0.36, -0.15, Math.cos(a) * 0.3], r: [Math.PI - 0.8 * Math.cos(a), 0, -0.8 * Math.sin(a)], s: [0.08, 0.22, 0.05], ol: 0.12 });
  }
  // the wings: fans of tan and teal feathers
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.35, 0.05, -0.1); fly.add(w);
    for (let i = 0; i < 5; i++) part(w, featherG, i % 2 ? CY : TAN, { p: [s * (0.05 + i * 0.07), 0.0, -i * 0.01], r: [0, 0, s * -(0.5 + i * 0.25)], s: [1.2, 1.5 - i * 0.12, 1], ol: 0.03 });
    return w;
  });
  // the tail feathers and the legs with talons
  for (const [r, c] of [[-0.3, TAN], [0, CY], [0.3, TAN]]) part(fly, featherG, c, { p: [0, -0.15, -0.35], r: [-2.2, r, 0], s: [1.1, 0.9, 1], ol: 0.03 });
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.12, -0.38, 0.05); fly.add(l);
    part(l, G.cyl, CY, { p: [0, -0.1, 0], s: [0.03, 0.2, 0.03], ol: 0.5 });
    for (const a of [-0.5, 0, 0.5]) part(l, G.cone, YEL, { p: [Math.sin(a) * 0.04, -0.22, Math.cos(a) * 0.04], r: [Math.PI / 2 + 0.6, a, 0], s: [0.02, 0.08, 0.02], ol: 0.5 });
    return l;
  });
  // the lightning bolt that comes with each screech
  const bolt = part(root, slab([[0.05, 0.4], [-0.08, 0.05], [0.0, 0.05], [-0.07, -0.3], [0.1, 0.1], [0.02, 0.1], [0.12, 0.4]], 0.04), '#fff07a', { p: [0.65, 1.55, 0.0], ol: 0.03 });
  return { root, update(t, moving) {
    fly.position.y = 0.85 + Math.sin(t * 3) * 0.08;
    fly.rotation.x = moving ? 0.25 : 0;
    const f = Math.sin(t * (moving ? 13 : 7));
    wings[0].rotation.z = f * 0.45; wings[1].rotation.z = -f * 0.45;
    wings[0].rotation.y = -0.2; wings[1].rotation.y = 0.2;
    crest.rotation.z = Math.sin(t * 3) * 0.1;
    legs[0].rotation.x = legs[1].rotation.x = moving ? 0.6 : 0.1;
    const ph = t % 4; bolt.visible = (ph > 2.2 && ph < 2.5) || (ph > 2.6 && ph < 2.75);
    blink(t, eyes, 3.4, 0.9);
  } };
};

B.burrow_mole = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const OR = '#e2a463', CR = '#f2dcb5', BR = '#a96d42', HEL = '#3d3d40', GOLD = '#cfa55a', LENS = '#f2df9a';
  part(body, G.ball, CR, { p: [0, 0.36, 0], s: [0.62, 0.36, 0.56], ol: 0.06 });
  part(body, G.ball, OR, { p: [0, 0.46, 0.0], s: [0.58, 0.33, 0.55], ol: 0 });
  for (const [x, z] of [[-0.25, 0.48], [0.3, 0.45], [0.2, 0.5]]) part(body, G.ballLo, '#d59a6c', { p: [x, 0.13, z], s: [0.03, 0.025, 0.02], ol: 0, unlit: true });
  // white bead eyes and a cat mouth
  const fz = (x, y) => Math.max(front(0.58, 0.33, 0.55, x, y - 0.46), front(0.62, 0.36, 0.56, x, y - 0.36));
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(); e.position.set(s * 0.15, 0.52, fz(s * 0.15, 0.52) - 0.012); e.rotation.y = s * 0.3; body.add(e); part(e, G.ballLo, '#ffffff', { s: [0.05, 0.07, 0.03], ol: 0.4, unlit: true }); return e; });
  for (const s of [-1, 1]) arc(body, 0.03, 0.009, Math.PI, { p: [s * 0.03, 0.44, fz(0, 0.44) + 0.004], rz: Math.PI, rx: -0.5 });
  for (const s of [-1, 1]) part(body, G.ballLo, '#e88a6a', { p: [s * 0.3, 0.44, fz(s * 0.3, 0.44) - 0.01], r: [0, s * 0.55, 0], s: [0.05, 0.03, 0.02], ol: 0, unlit: true });
  // the miner helmet with goggles, a band and the lamp
  const hel = new THREE.Group(); hel.position.set(0, 0.64, -0.03); hel.rotation.x = -0.18; body.add(hel);
  part(hel, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), HEL, { s: [0.45, 0.33, 0.45], ol: 0.05 });
  part(hel, G.cyl, HEL, { p: [0, 0.0, 0.06], s: [0.62, 0.03, 0.58], ol: 0.05 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.018, 6, 40), flat(GOLD)); band.rotation.x = Math.PI / 2; band.position.y = 0.06; hel.add(band);
  for (const s of [-1, 1]) {
    const gg = new THREE.Group(); gg.position.set(s * 0.13, 0.2, 0.33); gg.rotation.set(-0.5, s * 0.25, 0); hel.add(gg);
    part(gg, G.cyl, '#2a2a2c', { r: [Math.PI / 2, 0, 0], s: [0.095, 0.06, 0.095], ol: 0.2 });
    part(gg, G.cyl, LENS, { p: [0, 0, 0.032], r: [Math.PI / 2, 0, 0], s: [0.07, 0.01, 0.07], ol: 0, unlit: true });
  }
  const lamp = new THREE.Group(); lamp.position.set(-0.12, 0.3, 0.15); hel.add(lamp);
  part(lamp, G.cyl, '#2a2a2c', { p: [0, 0.06, 0], r: [-0.4, 0, 0], s: [0.07, 0.12, 0.07], ol: 0.25 });
  part(lamp, G.cyl, '#fffbea', { p: [0, 0.12, 0.05], r: [Math.PI / 2 - 0.4, 0, 0], s: [0.1, 0.03, 0.1], ol: 0.25, unlit: true });
  const glow = part(lamp, slab(smoothShape([[0, 0.3], [0.07, 0.08], [0.28, 0.06], [0.1, -0.06], [0.17, -0.28], [0, -0.13], [-0.17, -0.28], [-0.1, -0.06], [-0.28, 0.06], [-0.07, 0.08]], 2), 0.01), '#ffd36a', { p: [0, 0.17, 0.0], r: [-0.4, 0, 0], ol: 0, unlit: true });
  // a striped tail and little feet
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.5); body.add(tail);
  const tc = [[0, 0, 0.1], [0, 0.05, -0.2], [0, 0.3, -0.35], [0, 0.55, -0.25]];
  const tf = (u) => 0.8 + Math.sin(u * Math.PI) * 0.4 - u * 0.4;
  ttube(tail, tc, 0.12, OR, tf, { ol: 0.025 });
  const curve = new THREE.CatmullRomCurve3(tc.map(V)), tp = new THREE.Vector3(), tt = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  for (let i = 2; i < 6; i++) {
    const u = i / 7; curve.getPointAt(u, tp); curve.getTangentAt(u, tt);
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.12 * tf(u) + 0.004, 0.02, 6, 16), flat(BR));
    r.position.copy(tp); r.quaternion.setFromUnitVectors(Z, tt); tail.add(r);
  }
  const feet = [[-0.3, 0.35], [0.3, 0.35], [-0.32, -0.3], [0.32, -0.3]].map(([x, z]) => part(body, G.ball, BR, { p: [x, 0.05, z], s: [0.1, 0.06, 0.13], ol: 0.25 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.08, bob: 0.04 });
    const s = moving ? Math.sin(t * Math.PI * 2.4) * 0.08 : 0;
    feet[0].position.z = 0.35 + s; feet[3].position.z = -0.3 + s; feet[1].position.z = 0.35 - s; feet[2].position.z = -0.3 - s;
    lamp.rotation.z = Math.sin(t * (moving ? 5 : 1.6)) * 0.25;
    glow.scale.setScalar(1 + Math.sin(t * 4) * 0.12); glow.rotation.z = t * 0.5;
    tail.rotation.y = Math.sin(t * (moving ? 6 : 2)) * 0.25;
    for (const e of eyes) e.scale.y = ((t + 0.5) % 3.4) < 0.12 ? 0.15 : 1;
  } };
};

export default B;
