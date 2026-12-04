// The undead family in cartoon 3D, built from the paintings in the hero style.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers ----
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
// a tube along points whose radius follows rf(t); by default it closes both ends with rounded caps
const capped = (r0, r1) => (t) => { const r = r0 + (r1 - r0) * t, e = 0.08; if (t < e) return r * Math.sqrt(1 - ((e - t) / e) ** 2); if (t > 1 - e) return r * Math.sqrt(Math.max(0, 1 - ((t - 1 + e) / e) ** 2)); return r; };
function taper(pts, rf, seg = 24, rad = 10) {
  const c = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(c, seg, 1, rad, false);
  const pa = g.attributes.position, P = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, P); const r = Math.max(0.0005, rf(i / seg));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pa, k).sub(P).multiplyScalar(r).add(P); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m;
}
function tube(parent, pts, r0, r1, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], ol = 0.022, seg = 24, rad = 10, unlit = false, rf } = {}) {
  const m = new THREE.Mesh(taper(pts, rf || capped(r0, r1), seg, rad), unlit ? flat(color) : toon(color));
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s); m.castShadow = !unlit;
  if (ol) outline(m, ol);
  parent.add(m); return m;
}
// a thin flat shape with smoothed normals, so its outline does not break
function sslab(points, depth = 0.04) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: Math.min(0.025, depth * 0.6), bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g;
}
// a tongue of fire: a teardrop tube that bends as it rises
const flameR = (w) => (t) => w * 1.6 * Math.pow(Math.sin(Math.PI * t), 0.5) * Math.pow(1 - t, 0.6);
function flame(parent, { p, h = 0.4, w = 0.08, bx = 0.08, bz = 0, r = [0, 0, 0], color = '#f26a26', inner = '#f7d23c', ol = 0.022 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const pts = [[0, 0, 0], [bx * 0.35, h * 0.35, bz * 0.35], [-bx * 0.15, h * 0.68, -bz * 0.15], [bx, h, bz]];
  tube(g, pts, 0, 0, color, { rf: flameR(w), ol, seg: 20, rad: 9 });
  if (inner) tube(g, pts.map(([x, y, z]) => [x * 0.8, y * 0.62, z * 0.8 + w * 0.45]), 0, 0, inner, { rf: flameR(w * 0.55), ol: 0, seg: 14, rad: 8 });
  return g;
}
// a sharp almond eye with a pupil and a brow; returns the group (to blink)
function sharpEye(parent, x, y, z, { w = 0.07, h = 0.042, s = Math.sign(x) || 1, slant = 0.35, sclera = '#ffffff', iris = INK, ir = 0.75, brow = true, browW, ry, slit = false } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry ?? Math.atan2(x, Math.max(0.05, z)) * 0.8; parent.add(g);
  const e = new THREE.Group(); e.rotation.z = s * slant; g.add(e);
  part(e, G.ballLo, INK, { s: [w + 0.014, h + 0.014, 0.012], ol: 0, unlit: true });
  part(e, G.ballLo, sclera, { p: [0, 0, 0.006], s: [w, h, 0.014], ol: 0, unlit: true });
  part(e, G.ballLo, iris, { p: [-s * w * 0.2, 0, 0.012], s: slit ? [h * 0.22, h * 0.9, 0.01] : [h * ir, h * ir * 1.08, 0.01], ol: 0, unlit: true });
  if (!slit) part(e, G.ballLo, '#ffffff', { p: [-s * w * 0.2 - h * 0.25, h * 0.25, 0.018], s: [h * 0.22, h * 0.22, 0.006], ol: 0, unlit: true });
  if (brow) part(g, G.cyl, INK, { p: [0, h + 0.022, 0.012], r: [0, 0, Math.PI / 2 + s * (slant + 0.25)], s: [0.014, (browW || w * 2.3), 0.014], ol: 0, unlit: true });
  return g;
}
// a toothy grin: a dark crescent edged in ink, sharp teeth top and bottom (or a block of square teeth)
function grin(parent, { p, w = 0.12, h = 0.06, curve = 0.03, n = 6, rx = 0, ry = 0, rz = 0, mouth = '#3a1218', teeth = '#ffffff', block = false, lower = true, tl = 0.6 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(rx, ry, rz); parent.add(g);
  const N = 14, pts = [];
  for (let i = 0; i <= N; i++) { const u = -1 + 2 * i / N; pts.push([u * w, curve * u * u]); }
  for (let i = N - 1; i >= 1; i--) { const u = -1 + 2 * i / N; pts.push([u * w, curve * u * u - h * (1 - u * u)]); }
  const shape = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))));
  const ink = new THREE.Mesh(shape, flat(INK)); ink.scale.set(1.1, 1.25, 1); ink.position.set(0, -h * 0.06, -0.002); g.add(ink);
  const m = new THREE.Mesh(shape, flat(block ? teeth : mouth)); g.add(m);
  if (block) {
    for (let i = 1; i < n; i++) { const u = -1 + 2 * i / n; part(g, G.cyl, INK, { p: [u * w, curve * u * u - h * (1 - u * u) * 0.5, 0.003], s: [0.004, h * (1 - u * u) + 0.004, 0.002], ol: 0, unlit: true }); }
    part(g, G.cyl, INK, { p: [0, -h * 0.5 + curve * 0.3, 0.003], r: [0, 0, Math.PI / 2], s: [0.004, w * 1.7, 0.002], ol: 0, unlit: true });
    return g;
  }
  for (let i = 0; i < n; i++) {
    const u = -0.85 + 1.7 * i / (n - 1), x = u * w, y = curve * u * u, th = h * tl * (1 - u * u * 0.4);
    part(g, G.cone, teeth, { p: [x, y - th / 2, 0.004], r: [Math.PI, 0, 0], s: [w / n * 0.75, th, 0.004], ol: 0, unlit: true });
  }
  if (lower) for (let i = 0; i < n - 1; i++) {
    const u = -0.7 + 1.4 * i / Math.max(1, n - 2), x = u * w, yb = curve * u * u - h * (1 - u * u), th = h * tl * 0.7;
    part(g, G.cone, teeth, { p: [x, yb + th / 2, 0.005], s: [w / n * 0.6, th, 0.004], ol: 0, unlit: true });
  }
  return g;
}
// a limb wrapped in bandages: a tube and thin ink rings around it
const ZAX = new THREE.Vector3(0, 0, 1);
function wrapped(parent, a, b, r0, r1, color, n = 4, { ol = 0.022, mid } = {}) {
  const pts = mid ? [a, mid, b] : [a, b];
  const m = tube(parent, pts, r0, r1, color, { ol });
  const c = new THREE.CatmullRomCurve3(pts.map(V3)), P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = 0.15 + 0.7 * (i + 0.5) / n; c.getPointAt(t, P); c.getTangentAt(t, T);
    const rr = (r0 + (r1 - r0) * t) * 1.01;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.006, 4, 20), flat(INK));
    ring.position.copy(P); ring.quaternion.setFromUnitVectors(ZAX, T); ring.rotateX((i % 2 ? 1 : -1) * 0.3); parent.add(ring);
  }
  return m;
}
const claws = (parent, n, len, color, { p, r = [0, 0, 0], spread = 0.35, w = 0.025, ol = 0.03 }) => {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * spread; part(g, G.cone, color, { p: [Math.sin(a) * len * 0.5, 0, Math.cos(a) * len * 0.5], r: [Math.PI / 2, 0, -a], s: [w, len, w], ol }); }
  return g;
};

const U = {};

// ---- 鬼火: a teal ghost with a mane of fire, a long curling tail, and a cocky toothy grin ----
U.will_wisp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#3cc4a4', WH = '#f1f1ea', OR = '#f26a26', YE = '#f7d23c';
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.06); body.add(head);
  part(head, G.ball, TEAL, { s: [0.25, 0.23, 0.24], ol: 0.06 });
  part(head, G.ball, WH, { p: [0, -0.11, 0.1], s: [0.19, 0.12, 0.15], ol: 0.1 });
  for (const [x, rz, h] of [[0, 0, 0.3], [-0.11, 0.5, 0.24], [0.11, -0.5, 0.24]]) part(head, G.cone, TEAL, { p: [x, 0.25, 0.06], r: [-0.2, 0, rz], s: [0.06, h, 0.045], ol: 0.12 });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.095, 0.02, 0.215, { w: 0.065, h: 0.04, sclera: '#e5262a', iris: INK, ir: 0.6 }));
  grin(head, { p: [0, -0.13, 0.235], w: 0.13, h: 0.06, curve: 0.035, n: 7, rx: -0.2, block: true });
  // the mane of fire, sweeping up and back
  const flames = [];
  for (const [x, y, z, h, w, rz, rx] of [[0, 0.12, -0.12, 0.55, 0.09, 0, -0.5], [-0.17, 0.08, -0.06, 0.45, 0.08, 0.6, -0.3], [0.17, 0.08, -0.06, 0.48, 0.08, -0.6, -0.3],
    [-0.24, -0.06, -0.02, 0.35, 0.07, 1.1, -0.2], [0.24, -0.06, -0.02, 0.38, 0.07, -1.1, -0.2], [-0.08, 0.1, -0.2, 0.5, 0.08, 0.3, -0.9], [0.1, 0.1, -0.2, 0.52, 0.08, -0.3, -0.9]]) {
    flames.push(flame(head, { p: [x, y, z], h, w, bx: -Math.sign(x || 1) * 0.06, r: [rx, 0, rz], color: OR, inner: YE }));
  }
  // the long ghost tail curling round behind, with a wisp of fire at its tip
  const tail = new THREE.Group(); tail.position.set(0, 0.95, 0); body.add(tail);
  tube(tail, [[0, 0, 0], [0.02, -0.25, 0.05], [0.12, -0.48, 0.02], [0.2, -0.66, -0.14], [0.06, -0.76, -0.4], [-0.2, -0.7, -0.5], [-0.36, -0.55, -0.42]], 0, 0, TEAL, { rf: (t) => 0.17 * (1 - t) + 0.03, ol: 0.026, seg: 40 });
  part(tail, G.ball, WH, { p: [0, -0.2, 0.1], s: [0.12, 0.15, 0.08], ol: 0.12 });
  flames.push(flame(tail, { p: [-0.38, -0.55, -0.42], h: 0.3, w: 0.07, bx: -0.1, r: [-0.3, 0, 0.6], color: OR, inner: YE }));
  // long arms sweeping out, flames licking round the wrists
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.15, 0.9, 0.04); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.18, -0.06, 0.06], [s * 0.32, -0.22, 0.16], [s * 0.34, -0.4, 0.28]], 0.055, 0.04, TEAL);
    for (let i = 0; i < 3; i++) part(a, G.cone, TEAL, { p: [s * (0.33 + (i - 1) * 0.03), -0.47, 0.31 + (i - 1) * 0.02], r: [0.3, 0, s * (i - 1) * 0.3], s: [0.016, 0.08, 0.016], ol: 0.3 });
    for (const [dx, rz] of [[-0.05, 0.8], [0.05, -0.8], [0, 0]]) flames.push(flame(a, { p: [s * 0.33 + dx, -0.32, 0.24], h: 0.2, w: 0.04, bx: -s * 0.04, r: [0, 0, rz], color: OR, inner: null }));
    return a;
  });
  return { root, update(t, moving) {
    body.position.y = 0.06 + Math.sin(t * 2.2) * 0.06; body.rotation.x = moving ? 0.12 : 0;
    tail.rotation.y = Math.sin(t * 1.8) * 0.25; tail.rotation.z = Math.sin(t * 2.3) * 0.08;
    arms[0].rotation.z = Math.sin(t * 2.2) * 0.12; arms[1].rotation.z = -Math.sin(t * 2.2 + 0.5) * 0.12;
    flames.forEach((f, i) => { f.scale.y = 1 + 0.2 * Math.sin(t * 11 + i * 1.9); f.scale.x = 1 - 0.1 * Math.sin(t * 9 + i); });
    blink(t, eyes, 3.4, 0.4);
  } };
};

// ---- 水鬼: a round teal ghoul head under a mop of seaweed, a wicked grin, dripping tentacles ----
U.drowned_ghoul = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#2fb99a', TEAL2 = '#43c9b4', WEED = '#9ccc6a', WEED_D = '#6faa4e', DROP = '#62d2e6';
  const head = new THREE.Group(); head.position.set(0, 1.02, 0); body.add(head);
  part(head, G.ball, TEAL, { s: [0.36, 0.33, 0.33], ol: 0.06 });
  // big black eye hollows with orange-ringed eyes: the left one wide, the right one narrowed
  const eyes = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * 0.15, 0.06, 0.29); g.rotation.set(-0.1, s * 0.45, s * 0.25); head.add(g); eyes.push(g);
    const big = s < 0 ? 1 : 0.8;
    part(g, G.ballLo, INK, { s: [0.12 * big, 0.095 * big, 0.03], ol: 0, unlit: true });
    part(g, G.ballLo, '#f0a032', { p: [-s * 0.01, -0.005, 0.02], s: [0.06 * big, s < 0 ? 0.06 : 0.035, 0.01], ol: 0, unlit: true });
    part(g, G.ballLo, '#ffffff', { p: [-s * 0.012, -0.005, 0.026], s: [0.045 * big, s < 0 ? 0.045 : 0.025, 0.01], ol: 0, unlit: true });
    part(g, G.ballLo, INK, { p: [-s * 0.02, -0.005, 0.03], s: [0.016, s < 0 ? 0.03 : 0.018, 0.008], ol: 0, unlit: true });
  }
  grin(head, { p: [0.02, -0.13, 0.3], w: 0.17, h: 0.08, curve: 0.06, n: 8, rx: -0.35, tl: 0.45 });
  // the seaweed: a cap over the crown, drips over the face, fronds reaching out
  part(head, G.ball, WEED, { p: [0, 0.14, -0.02], s: [0.38, 0.24, 0.35], ol: 0.06 });
  const fronds = [];
  for (const [x, y, z, dx, dy, dz] of [[-0.05, 0.2, 0.25, -0.02, -0.22, 0.08], [0.12, 0.2, 0.26, 0.03, -0.18, 0.06], [-0.22, 0.12, 0.2, -0.04, -0.2, 0.04]]) {
    tube(head, [[x, y, z], [x + dx * 0.5, y + dy * 0.5, z + dz], [x + dx, y + dy, z + dz * 0.8]], 0.05, 0.04, WEED, { ol: 0.02 });
  }
  for (let i = 0; i < 6; i++) {
    const a = -1.2 + i * 0.48 + (i > 2 ? 0.6 : 0), s = Math.sign(Math.sin(a)) || 1;
    const f = new THREE.Group(); f.position.set(Math.sin(a) * 0.25, 0.22, Math.cos(a) * 0.1 - 0.1); head.add(f); fronds.push(f);
    const L = 0.35 + (i % 3) * 0.08, ex = Math.sin(a) * L, ey = 0.1 + (i % 2) * 0.12;
    tube(f, [[0, 0, 0], [ex * 0.4, ey + 0.08, -0.05], [ex * 0.8, ey, -0.08], [ex, ey + 0.08, -0.04]], 0.06, 0.04, i % 2 ? WEED : WEED_D);
    part(f, G.ballLo, i % 2 ? WEED : WEED_D, { p: [ex, ey + 0.1, -0.04], s: [0.06, 0.07, 0.06], ol: 0.15 });
    part(f, G.ballLo, TEAL2, { p: [ex * 0.7 + s * 0.03, ey + 0.12, -0.04], s: [0.045, 0.05, 0.045], ol: 0.15 });
  }
  // wavy tentacles hanging below the head
  const tents = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, tg = new THREE.Group();
    tg.position.set(Math.sin(a) * 0.18, 0.78, Math.cos(a) * 0.16); tg.rotation.y = a; body.add(tg);
    const L = 0.55 + (i % 3) * 0.08;
    tube(tg, [[0, 0, 0], [0, -L * 0.3, 0.08], [0, -L * 0.6, -0.02], [0, -L * 0.85, 0.1], [0, -L, 0.18]], 0, 0, i % 2 ? TEAL : TEAL2, { rf: (t) => 0.075 * (1 - t * 0.7) * (t > 0.92 ? Math.sqrt(Math.max(0, 1 - ((t - 0.92) / 0.08) ** 2)) : 1), seg: 28 });
    tents.push(tg);
  }
  // falling drops of water
  const drops = [];
  for (let i = 0; i < 4; i++) drops.push(part(root, G.ballLo, DROP, { s: [0.03, 0.045, 0.03], ol: 0.4 }));
  return { root, update(t, moving) {
    body.position.y = 0.05 + Math.sin(t * 2) * 0.06; body.rotation.z = moving ? Math.sin(t * 4) * 0.06 : 0;
    tents.forEach((tg, i) => { tg.rotation.x = Math.sin(t * (moving ? 5 : 2.4) + i * 0.9) * 0.22; });
    fronds.forEach((f, i) => { f.rotation.z = Math.sin(t * 2.6 + i) * 0.1; });
    drops.forEach((d, i) => { const ph = (t * 0.7 + i * 0.25) % 1, a = i * 1.7; d.position.set(Math.sin(a) * 0.3, 1.0 - ph * 1.0, Math.cos(a) * 0.25); d.visible = ph < 0.95; });
    for (const e of eyes) e.scale.y = ((t + 0.5) % 3.6) < 0.12 ? 0.15 : 1;
  } };
};

// ---- 腐木屍: a crouching dead tree with a mane of branches, a bone-white jaw of fangs, glowing green eyes ----
U.rot_stump = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BARK = '#7c5c46', BARK_D = '#5e4434', BARK_L = '#a07e62', MOSS = '#9cb478', BONE = '#ece6d4', GLOW = '#7cf04a';
  // the hunched trunk
  part(body, G.ball, BARK, { p: [0, 0.72, -0.08], r: [0.5, 0, 0], s: [0.3, 0.38, 0.32], ol: 0.06 });
  part(body, G.ball, MOSS, { p: [0, 0.64, 0.12], r: [0.5, 0, 0], s: [0.18, 0.2, 0.14], ol: 0.1 });
  for (let i = 0; i < 4; i++) tube(body, [[-0.15 + i * 0.1, 0.95, 0.08], [-0.17 + i * 0.11, 0.7, 0.2], [-0.14 + i * 0.1, 0.5, 0.12]], 0.012, 0.01, BARK_D, { ol: 0 });
  // the head, thrust forward
  const head = new THREE.Group(); head.position.set(0, 1.0, 0.28); body.add(head);
  part(head, G.ball, BARK_L, { p: [0, 0.05, -0.05], s: [0.22, 0.2, 0.24], ol: 0.06 });
  part(head, G.ball, BONE, { p: [0, -0.06, 0.13], s: [0.16, 0.12, 0.2], ol: 0.08 });
  part(head, G.ball, BARK_L, { p: [0, 0.06, 0.12], s: [0.17, 0.08, 0.18], ol: 0.08 });
  grin(head, { p: [0, -0.06, 0.31], w: 0.12, h: 0.08, curve: 0.05, n: 7, rx: -0.15, tl: 0.7 });
  const eyes = [], glows = [];
  for (const s of [-1, 1]) {
    glows.push(part(head, G.ballLo, '#b8f07a', { p: [s * 0.13, 0.11, 0.17], r: [0, s * 0.6, 0], s: [0.075, 0.07, 0.03], ol: 0, unlit: true }));
    eyes.push(sharpEye(head, s * 0.135, 0.11, 0.19, { w: 0.05, h: 0.045, sclera: GLOW, iris: '#123a10', slit: true, slant: 0.2, ry: s * 0.6, brow: false }));
  }
  // a mane of dead branches sweeping back
  const branches = new THREE.Group(); branches.position.set(0, 0.12, -0.08); head.add(branches);
  for (const [x, y, z, len, sp] of [[0, 0.08, 0, 0.6, 0], [-0.12, 0.05, 0.02, 0.5, -0.5], [0.12, 0.05, 0.02, 0.55, 0.5], [-0.18, -0.04, -0.02, 0.45, -1.0], [0.18, -0.04, -0.02, 0.48, 1.0], [-0.06, 0.1, -0.08, 0.55, -0.25], [0.07, 0.1, -0.08, 0.52, 0.3]]) {
    const ex = Math.sin(sp) * len * 0.6, ey = len * 0.55, ez = -len * 0.65;
    tube(branches, [[x, y, z], [x + ex * 0.4, y + ey * 0.5, z + ez * 0.3], [x + ex, y + ey, z + ez]], 0.035, 0.008, BARK_L);
    tube(branches, [[x + ex * 0.6, y + ey * 0.7, z + ez * 0.55], [x + ex * 0.6 + Math.sign(ex || 1) * 0.08, y + ey * 0.95, z + ez * 0.5], [x + ex * 0.6 + Math.sign(ex || 1) * 0.12, y + ey * 1.1, z + ez * 0.55]], 0.016, 0.005, BARK_L, { seg: 10 });
  }
  // long branch arms reaching down to the ground, mossy clawed hands
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.25, 0.85, 0.12); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.12, -0.25, 0.12], [s * 0.18, -0.55, 0.3], [s * 0.2, -0.78, 0.38]], 0.075, 0.05, BARK);
    part(a, G.ball, MOSS, { p: [s * 0.2, -0.8, 0.42], s: [0.09, 0.05, 0.1], ol: 0.15 });
    claws(a, 3, 0.12, MOSS, { p: [s * 0.2, -0.82, 0.48], spread: 0.45, w: 0.022 });
    return a;
  });
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.22, 0.6, -0.25); body.add(l);
    tube(l, [[0, 0, 0], [s * 0.18, 0.02, -0.05], [s * 0.24, -0.25, 0.05], [s * 0.26, -0.55, 0.0]], 0.09, 0.05, BARK);
    part(l, G.ball, MOSS, { p: [s * 0.26, -0.56, 0.06], s: [0.1, 0.05, 0.14], ol: 0.15 });
    claws(l, 3, 0.1, MOSS, { p: [s * 0.26, -0.57, 0.14], spread: 0.4, w: 0.02 });
    return l;
  });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0; body.rotation.z = s * 0.05;
    arms[0].rotation.x = s * 0.3; arms[1].rotation.x = -s * 0.3; legs[0].rotation.x = -s * 0.25; legs[1].rotation.x = s * 0.25;
    head.rotation.y = Math.sin(t * 0.9) * 0.15; head.rotation.x = Math.sin(t * 1.7) * 0.05;
    branches.rotation.z = Math.sin(t * 2.2) * 0.06;
    const g = 1 + Math.sin(t * 5) * 0.15; for (const m of glows) m.scale.set(0.075 * g, 0.07 * g, 0.03);
    blink(t, eyes, 4, 0.3);
  } };
};

// ---- 殭屍: a hopping corpse in a Qing robe and official's hat, a paper talisman over its face, arms out ----
U.hopping_corpse = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SKIN = '#7cba78', ROBE = '#45a98a', ROBE_D = '#8a6440', TRIM = '#d9785a', PAPER = '#efe2b4', BAND = '#ece2c6';
  // feet and legs below the robe
  for (const s of [-1, 1]) { part(body, G.cyl, SKIN, { p: [s * 0.13, 0.15, 0], s: [0.06, 0.2, 0.06], ol: 0.3 }); part(body, G.ball, SKIN, { p: [s * 0.14, 0.05, 0.07], s: [0.09, 0.05, 0.14], ol: 0.2 }); }
  // the robe: a flared gown, brown at the sides, a salmon trim, a knotted cord
  part(body, new THREE.CylinderGeometry(0.24, 0.4, 0.62, 28), ROBE, { p: [0, 0.56, 0], ol: 0.05 });
  part(body, new THREE.CylinderGeometry(0.405, 0.41, 0.05, 28), TRIM, { p: [0, 0.255, 0], ol: 0.05 });
  for (const s of [-1, 1]) part(body, G.ball, ROBE_D, { p: [s * 0.3, 0.5, -0.02], s: [0.09, 0.28, 0.25], ol: 0.1 });
  part(body, G.ball, ROBE, { p: [0, 0.86, 0], s: [0.26, 0.12, 0.22], ol: 0.08 });
  tube(body, [[-0.18, 0.86, 0.15], [0, 0.72, 0.25], [0.12, 0.5, 0.31], [0.1, 0.27, 0.36]], 0.014, 0.014, TRIM, { ol: 0 });
  part(body, G.ballLo, TRIM, { p: [0.02, 0.78, 0.23], s: [0.04, 0.035, 0.03], ol: 0.3 });
  for (const s of [-1, 1]) tube(body, [[0.02, 0.77, 0.24], [0.02 + s * 0.04, 0.68, 0.27], [0.02 + s * 0.05, 0.6, 0.28]], 0.01, 0.01, TRIM, { ol: 0.02, seg: 8 });
  // the head with its blocky grin and yellow eyes
  const head = new THREE.Group(); head.position.set(0, 1.08, 0.03); body.add(head);
  part(head, G.ball, SKIN, { s: [0.25, 0.24, 0.23], ol: 0.06 });
  part(head, G.ball, '#5e8e58', { p: [0, -0.04, 0.05], s: [0.2, 0.14, 0.18], ol: 0 });
  grin(head, { p: [0, -0.1, 0.205], w: 0.14, h: 0.06, curve: 0.04, n: 8, rx: -0.3, block: true });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.105, 0.0, 0.2, { w: 0.05, h: 0.04, sclera: '#f2d23a', iris: INK, slit: true, slant: 0.3 }));
  part(head, new THREE.CylinderGeometry(0.245, 0.245, 0.06, 28, 1, true), BAND, { p: [0, 0.1, 0], ol: 0.05 });
  // the official's hat: an upturned brown brim and a green crown with a knob
  const brimG = new THREE.LatheGeometry([[0.12, 0], [0.32, -0.005], [0.38, 0.03], [0.4, 0.07], [0.36, 0.06], [0.3, 0.02], [0.12, 0.02]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
  part(head, brimG, ROBE_D, { p: [0, 0.16, 0], ol: 0.04 });
  part(head, new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), ROBE, { p: [0, 0.17, 0], s: [0.23, 0.2, 0.22], ol: 0.05 });
  part(head, G.ball, TRIM, { p: [0, 0.4, 0], s: [0.04, 0.04, 0.04], ol: 0.3 });
  // the talisman hanging from the brim over its face
  const tal = new THREE.Group(); tal.position.set(0.0, 0.19, 0.26); head.add(tal);
  part(tal, new RoundedBoxGeometry(0.11, 0.32, 0.01, 1, 0.004), PAPER, { p: [0, -0.16, 0], ol: 0.02 });
  for (const [y, w] of [[-0.06, 0.06], [-0.11, 0.04], [-0.16, 0.06], [-0.21, 0.03], [-0.26, 0.05]]) part(tal, G.cyl, '#b03a24', { p: [0, y, 0.008], r: [0, 0, Math.PI / 2], s: [0.006, w, 0.002], ol: 0, unlit: true });
  part(tal, G.cyl, '#b03a24', { p: [0, -0.16, 0.009], s: [0.006, 0.22, 0.002], ol: 0, unlit: true });
  // the arms held out, wide brown-lined sleeves, green hands with spread fingers
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.24, 0.86, 0.02); a.rotation.set(-1.2, 0, s * -0.25); body.add(a);
    part(a, new THREE.CylinderGeometry(0.07, 0.13, 0.36, 18, 1, true), ROBE, { p: [0, -0.18, 0], ol: 0.05 });
    part(a, new THREE.CylinderGeometry(0.128, 0.128, 0.02, 18, 1, true), ROBE_D, { p: [0, -0.36, 0], ol: 0 });
    const hand = new THREE.Group(); hand.position.set(0, -0.42, 0); a.add(hand);
    part(hand, G.ball, SKIN, { s: [0.07, 0.07, 0.035], ol: 0.2 });
    for (let i = 0; i < 4; i++) part(hand, G.cap, SKIN, { p: [(i - 1.5) * 0.035, -0.08, 0], r: [0, 0, (i - 1.5) * 0.18], s: [0.024, 0.06, 0.024], ol: 0.4 });
    part(hand, G.cap, SKIN, { p: [s * -0.07, -0.02, 0], r: [0, 0, s * 1.0], s: [0.024, 0.05, 0.024], ol: 0.4 });
    return a;
  });
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.4, height: 0.42, squash: 0.15 });
    tal.rotation.x = -0.15 - h * 0.6 + Math.sin(t * 3) * 0.05;
    for (const [i, a] of arms.entries()) a.rotation.x = -1.3 + h * 0.12 + Math.sin(t * 2 + i) * 0.03;
    blink(t, eyes, 3.3, 0.6);
  } };
};

// ---- 骷髏騎士: a skeleton knight in gilded armour, a crested helm, red eyes, a long sword and a kite shield ----
U.bone_knight = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#dcb85c', GOLD_D = '#9c7a36', GOLD_L = '#f2dc96', BONE = '#efe8d2';
  // armoured legs with knee spikes and clawed sabatons
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.16, 0.62, 0); body.add(l);
    part(l, G.cap, GOLD, { p: [0, -0.14, 0], s: [0.15, 0.2, 0.16], ol: 0.12 });
    part(l, G.cap, GOLD, { p: [0, -0.42, 0.02], s: [0.13, 0.22, 0.14], ol: 0.12 });
    part(l, G.cone, GOLD_L, { p: [0, -0.3, 0.12], r: [1.2, 0, 0], s: [0.05, 0.14, 0.05], ol: 0.2 });
    part(l, G.ball, GOLD_D, { p: [0, -0.58, 0.08], s: [0.1, 0.05, 0.16], ol: 0.15 });
    claws(l, 3, 0.08, GOLD_L, { p: [0, -0.6, 0.22], spread: 0.45, w: 0.022 });
    return l;
  });
  // the faulds and the ribbed chest
  part(body, new THREE.CylinderGeometry(0.2, 0.28, 0.16, 20), GOLD_D, { p: [0, 0.66, 0], ol: 0.06 });
  part(body, new RoundedBoxGeometry(0.2, 0.22, 0.06, 2, 0.02), GOLD, { p: [0, 0.6, 0.2], r: [0.15, 0, 0], ol: 0.04 });
  part(body, G.ball, GOLD, { p: [0, 0.9, 0], s: [0.24, 0.22, 0.18], ol: 0.06 });
  for (let i = 0; i < 4; i++) part(body, new THREE.TorusGeometry(0.2 - i * 0.015, 0.018, 6, 24, Math.PI * 0.9), GOLD_L, { p: [0, 0.98 - i * 0.07, 0.04], r: [0, 0, Math.PI * 0.05], s: [1, 0.6, 0.9], ol: 0.3 });
  // the helm: a gold dome, a crest spike, a skull face with red eyes behind the visor
  const head = new THREE.Group(); head.position.set(0, 1.22, 0.02); body.add(head);
  part(head, G.ball, GOLD, { s: [0.17, 0.17, 0.17], ol: 0.08 });
  part(head, G.ball, BONE, { p: [0, -0.05, 0.1], s: [0.1, 0.1, 0.09], ol: 0.15 });
  part(head, new RoundedBoxGeometry(0.2, 0.05, 0.08, 2, 0.02), GOLD_D, { p: [0, 0.04, 0.12], ol: 0.05 });
  const eyes = [];
  for (const s of [-1, 1]) eyes.push(part(head, G.ballLo, '#ff3a1c', { p: [s * 0.045, -0.02, 0.18], r: [0, 0, s * 0.4], s: [0.028, 0.018, 0.01], ol: 0, unlit: true }));
  grin(head, { p: [0, -0.1, 0.17], w: 0.06, h: 0.035, curve: 0.01, n: 5, block: true, rx: -0.2 });
  part(head, G.cone, GOLD_L, { p: [0, 0.24, -0.02], s: [0.04, 0.18, 0.04], ol: 0.2 });
  part(head, G.ball, GOLD, { p: [0, 0.15, -0.02], s: [0.03, 0.06, 0.1], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.cone, GOLD, { p: [s * 0.15, 0.08, -0.03], r: [0, 0, s * -0.6], s: [0.035, 0.14, 0.03], ol: 0.2 });
  // great spiked pauldrons
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.3, 1.02, 0], s: [0.16, 0.13, 0.17], ol: 0.08 });
    part(body, G.cone, GOLD_L, { p: [s * 0.38, 1.18, -0.02], r: [0, 0, s * -0.5], s: [0.05, 0.22, 0.05], ol: 0.2 });
    part(body, G.cone, GOLD, { p: [s * 0.44, 1.08, -0.06], r: [0, 0, s * -1.1], s: [0.04, 0.16, 0.04], ol: 0.2 });
  }
  // the sword arm (its right, -x): gauntlet and a long blade raised across the body
  const sword = new THREE.Group(); sword.position.set(-0.32, 0.95, 0.05); body.add(sword);
  part(sword, G.cap, GOLD, { p: [-0.02, -0.15, 0.05], r: [0.5, 0, 0.2], s: [0.12, 0.2, 0.12], ol: 0.12 });
  part(sword, G.ball, GOLD_D, { p: [-0.02, -0.3, 0.18], s: [0.08, 0.08, 0.08], ol: 0.2 });
  const blade = new THREE.Group(); blade.position.set(-0.02, -0.3, 0.2); blade.rotation.set(0.2, 0, -0.7); sword.add(blade);
  part(blade, G.cyl, GOLD_D, { p: [0, -0.06, 0], s: [0.022, 0.16, 0.022], ol: 0.4 });
  part(blade, G.ball, GOLD, { p: [0, -0.15, 0], s: [0.035, 0.035, 0.035], ol: 0.3 });
  part(blade, new RoundedBoxGeometry(0.22, 0.04, 0.05, 1, 0.012), GOLD, { p: [0, 0.03, 0], ol: 0.04 });
  part(blade, new RoundedBoxGeometry(0.07, 0.8, 0.02, 1, 0.008), GOLD_L, { p: [0, 0.44, 0], ol: 0.03 });
  part(blade, G.cone, GOLD_L, { p: [0, 0.88, 0], s: [0.05, 0.1, 0.012], ol: 0.3 });
  // the shield arm (its left, +x): a tall gold kite shield
  const shield = new THREE.Group(); shield.position.set(0.36, 0.78, 0.16); shield.rotation.set(0, 0.35, -0.12); body.add(shield);
  const kite = smoothShape([[0, 0.3], [0.2, 0.26], [0.22, 0.02], [0.1, -0.28], [0, -0.42], [-0.1, -0.28], [-0.22, 0.02], [-0.2, 0.26]], 4);
  part(shield, sslab(kite, 0.04), GOLD, { ol: 0.03 });
  part(shield, sslab(kite.map(([x, y]) => [x * 0.72, y * 0.72 + 0.01]), 0.02), GOLD_L, { p: [0, 0, 0.03], ol: 0.02 });
  part(shield, G.cone, GOLD_D, { p: [0, 0.02, 0.05], r: [Math.PI / 2, 0, 0], s: [0.05, 0.06, 0.05], ol: 0.2 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0; body.rotation.y = s * 0.05;
    sword.rotation.x = moving ? -s * 0.2 : Math.sin(t * 1.5) * 0.05; shield.position.z = 0.16 + (moving ? s * 0.04 : 0);
    head.rotation.y = Math.sin(t * 0.8) * 0.1;
    const on = ((t + 1.1) % 3.5) < 0.12 ? 0.2 : 1; for (const e of eyes) e.scale.y = 0.018 * on;
  } };
};

// ---- 哭哭鬼: a pale sheet ghost with a pointed hood, teal eyes, a huge toothy wail, a teal sash and a flame-tipped tail ----
U.wailing_ghost = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SHEET = '#dbe6ea', SHADE = '#a9b0c8', TEAL = '#33c2b6', BELLY = '#8e9298', MOUTH = '#3e3a64';
  const fly = new THREE.Group(); fly.position.y = 0.2; body.add(fly);
  const g = new THREE.SphereGeometry(1, 48, 32), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const y = v.y; const k = y > 0 ? 1 - 0.62 * Math.pow(y, 1.6) : 1 + 0.05 * y; v.x *= k; v.z *= k; v.y = y > 0 ? y * 1.25 : y * 0.9; pa.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  part(fly, g, SHEET, { p: [0, 0.55, 0], s: [0.48, 0.55, 0.45], ol: 0.05 });
  part(fly, G.ball, SHADE, { p: [0, 0.18, -0.02], s: [0.42, 0.18, 0.4], ol: 0.06 });
  // the grey belly patch and the teal sash wrapping round
  part(fly, G.ball, BELLY, { p: [-0.06, 0.38, 0.33], r: [0, -0.15, 0], s: [0.26, 0.2, 0.1], ol: 0.1 });
  const sash = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.035, 8, 40), toon(TEAL)); sash.position.set(0, 0.3, 0); sash.rotation.set(Math.PI / 2 + 0.35, -0.25, 0); sash.scale.set(1, 0.95, 1); outline(sash, 0.02); fly.add(sash);
  // the overhanging brow, teal eyes and the big wailing mouth
  part(fly, G.ball, SHEET, { p: [0, 0.82, 0.26], s: [0.3, 0.08, 0.14], ol: 0.1 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.16, 0.77, 0.34); fly.add(e); eyes.push(e);
    part(e, G.ballLo, TEAL, { s: [0.07, 0.06, 0.05], ol: 0.3 });
    part(e, G.ballLo, '#8fe8de', { p: [-s * 0.015, 0.015, 0.035], s: [0.025, 0.02, 0.015], ol: 0, unlit: true });
  }
  const mouth = new THREE.Group(); mouth.position.set(0, 0.6, 0.38); mouth.rotation.x = -0.15; fly.add(mouth);
  part(mouth, G.ball, MOUTH, { s: [0.17, 0.12, 0.05], ol: 0.15 });
  for (let i = 0; i < 5; i++) part(mouth, new RoundedBoxGeometry(0.05, 0.06, 0.02, 1, 0.01), '#ffffff', { p: [-0.1 + i * 0.05, 0.065 - Math.abs(i - 2) * 0.008, 0.035], ol: 0.03 });
  for (let i = 0; i < 4; i++) part(mouth, new RoundedBoxGeometry(0.045, 0.05, 0.02, 1, 0.01), '#ffffff', { p: [-0.075 + i * 0.05, -0.07, 0.035], ol: 0.03 });
  part(fly, G.ball, SHEET, { p: [0, 0.69, 0.4], s: [0.1, 0.05, 0.05], ol: 0.2 });
  // the trailing tail, curling up behind with a teal flame tip
  const tail = new THREE.Group(); tail.position.set(0.2, 0.25, -0.2); fly.add(tail);
  tube(tail, [[0, 0, 0], [0.2, -0.05, -0.15], [0.42, 0.05, -0.25], [0.55, 0.3, -0.25], [0.58, 0.5, -0.2]], 0, 0, SHEET, { rf: (t) => 0.16 * (1 - t) + 0.03, seg: 32 });
  const tip = flame(tail, { p: [0.58, 0.48, -0.2], h: 0.32, w: 0.09, bx: 0.08, r: [0, 0, -0.2], color: TEAL, inner: '#7fe6dc' });
  return { root, update(t, moving) {
    fly.position.y = 0.2 + Math.sin(t * 2) * 0.07; fly.rotation.z = Math.sin(t * 1.3) * 0.05; body.rotation.x = moving ? 0.12 : 0;
    tail.rotation.y = Math.sin(t * 2.4) * 0.3; tail.rotation.x = Math.sin(t * 1.9) * 0.1;
    tip.scale.y = 1 + 0.2 * Math.sin(t * 10);
    mouth.scale.set(1, 1 + 0.15 * Math.sin(t * 3.4), 1);
    blink(t, eyes, 3.8, 1);
  } };
};

// ---- 火焰骷髏: a grinning horned skull in a crown of fire on a lean red demon body with a long tail ----
U.skull_flame = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BONE = '#f5f1e4', RED = '#c83a26', RED_D = '#7e2018', OR = '#f2782a', YE = '#ffd23c', CLAW = '#f0a040';
  const fly = new THREE.Group(); fly.position.y = 0.12; body.add(fly);
  // the skull
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.08); fly.add(head);
  part(head, G.ball, BONE, { s: [0.19, 0.2, 0.19], ol: 0.07 });
  part(head, G.ball, BONE, { p: [0, -0.13, 0.06], s: [0.13, 0.09, 0.12], ol: 0.12 });
  for (const [x, h, rz] of [[0, 0.2, 0], [-0.09, 0.16, 0.35], [0.09, 0.16, -0.35], [-0.15, 0.11, 0.8], [0.15, 0.11, -0.8]]) part(head, G.cone, BONE, { p: [x, 0.17 + h * 0.3, -0.02], r: [-0.2, 0, rz], s: [0.035, h, 0.03], ol: 0.2 });
  const eyes = [];
  for (const s of [-1, 1]) {
    part(head, G.ballLo, INK, { p: [s * 0.075, 0.0, 0.16], r: [0, s * 0.4, s * 0.5], s: [0.06, 0.035, 0.03], ol: 0, unlit: true });
    eyes.push(part(head, G.ballLo, OR, { p: [s * 0.075, 0.0, 0.185], s: [0.018, 0.018, 0.01], ol: 0, unlit: true }));
  }
  part(head, G.cone, INK, { p: [0, -0.06, 0.185], r: [Math.PI, 0, 0], s: [0.02, 0.03, 0.01], ol: 0, unlit: true });
  grin(head, { p: [0, -0.15, 0.17], w: 0.1, h: 0.05, curve: 0.03, n: 6, rx: -0.2, block: true });
  // its crown of fire
  const flames = [];
  for (const [x, y, z, h, w, rz, rx] of [[0, 0.1, -0.1, 0.55, 0.1, 0, -0.4], [-0.15, 0.05, -0.08, 0.5, 0.09, 0.5, -0.3], [0.15, 0.05, -0.08, 0.5, 0.09, -0.5, -0.3],
    [-0.22, -0.05, -0.05, 0.4, 0.08, 1.1, -0.2], [0.22, -0.05, -0.05, 0.42, 0.08, -1.1, -0.2], [0, 0.05, -0.2, 0.6, 0.1, 0.1, -1.0]]) {
    flames.push(flame(head, { p: [x, y, z], h, w, bx: -Math.sign(x || 1) * 0.07, r: [rx, 0, rz], color: OR, inner: YE }));
  }
  // the lean red body with a yellow chest
  part(fly, G.ball, RED, { p: [0, 0.88, 0], r: [0.2, 0, 0], s: [0.16, 0.24, 0.13], ol: 0.08 });
  part(fly, G.ball, YE, { p: [0, 0.95, 0.09], s: [0.09, 0.13, 0.06], ol: 0.15 });
  for (let i = 0; i < 3; i++) part(fly, G.cyl, RED_D, { p: [0, 1.0 - i * 0.045, 0.145], r: [0, 0, Math.PI / 2], s: [0.006, 0.12 - i * 0.02, 0.006], ol: 0, unlit: true });
  part(fly, G.ball, RED_D, { p: [0, 0.68, -0.02], s: [0.12, 0.08, 0.1], ol: 0.12 });
  for (const s of [-1, 1]) part(fly, G.cone, RED_D, { p: [s * 0.15, 1.05, -0.04], r: [0, 0, s * -0.8], s: [0.04, 0.12, 0.04], ol: 0.2 });
  // clawed arms flung wide
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.14, 1.0, 0); fly.add(a);
    tube(a, [[0, 0, 0], [s * 0.2, -0.08, 0.04], [s * 0.32, -0.2, 0.1], [s * 0.42, -0.24, 0.18]], 0.045, 0.03, RED);
    claws(a, 3, 0.14, CLAW, { p: [s * 0.44, -0.25, 0.2], r: [0.3, s * 0.6, 0], spread: 0.4, w: 0.02 });
    return a;
  });
  // thin legs and a long tail with a blade tip, fire trailing off it
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.08, 0.68, 0); fly.add(l);
    tube(l, [[0, 0, 0], [s * 0.1, -0.2, 0.12], [s * 0.12, -0.42, 0.0], [s * 0.14, -0.55, 0.04]], 0.045, 0.03, RED);
    claws(l, 2, 0.1, CLAW, { p: [s * 0.14, -0.57, 0.08], spread: 0.5, w: 0.02 });
    return l;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.08); fly.add(tail);
  tube(tail, [[0, 0, 0], [0.05, -0.15, -0.25], [0.3, -0.25, -0.45], [0.55, -0.1, -0.4], [0.62, 0.15, -0.25]], 0.05, 0.02, RED, { seg: 32 });
  part(tail, G.cone, CLAW, { p: [0.63, 0.24, -0.23], r: [0.3, 0, -0.1], s: [0.05, 0.18, 0.025], ol: 0.2 });
  for (const [x, y, z] of [[0.3, -0.22, -0.45], [0.55, -0.08, -0.4]]) flames.push(flame(tail, { p: [x, y, z], h: 0.3, w: 0.07, bx: 0.1, r: [-0.4, 0, -0.3], color: OR, inner: YE }));
  return { root, update(t, moving) {
    fly.position.y = 0.12 + Math.sin(t * 2.6) * 0.06; body.rotation.x = moving ? 0.18 : 0.04;
    flames.forEach((f, i) => { f.scale.y = 1 + 0.22 * Math.sin(t * 12 + i * 1.7); f.rotation.y = Math.sin(t * 6 + i) * 0.15; });
    arms[0].rotation.z = Math.sin(t * 2.4) * 0.15; arms[1].rotation.z = -Math.sin(t * 2.4) * 0.15;
    legs[0].rotation.x = Math.sin(t * 2) * 0.15; legs[1].rotation.x = -Math.sin(t * 2) * 0.15;
    tail.rotation.y = Math.sin(t * 1.7) * 0.25; head.rotation.z = Math.sin(t * 1.4) * 0.06;
    const k = ((t + 0.7) % 3) < 0.12 ? 0.2 : 1; for (const e of eyes) e.scale.y = 0.018 * k;
  } };
};

// ---- 冰屍: a hunched mummy in icy bandages under a hood, a shark grin and one yellow eye, frost shards around it ----
U.frost_mummy = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BAND = '#c4e2e6', BAND_D = '#86bcc4', HOOD = '#9ccfd6', CYAN = '#3cc2d2', ICE = '#d8f6ff';
  // crouched legs
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.2, 0.5, -0.05); body.add(l);
    wrapped(l, [0, 0, 0], [s * 0.05, -0.42, 0.08], 0.11, 0.08, BAND, 4, { mid: [s * 0.12, -0.18, 0.18] });
    part(l, G.ball, BAND, { p: [s * 0.06, -0.45, 0.14], s: [0.1, 0.05, 0.15], ol: 0.15 });
    claws(l, 3, 0.08, BAND_D, { p: [s * 0.06, -0.46, 0.25], spread: 0.45, w: 0.02 });
    return l;
  });
  // the hunched wrapped torso, a hood over the head
  wrapped(body, [0, 0.5, -0.08], [0, 0.95, 0.05], 0.27, 0.24, BAND, 5);
  part(body, G.ball, BAND_D, { p: [0, 0.55, -0.06], s: [0.26, 0.12, 0.24], ol: 0.08 });
  const head = new THREE.Group(); head.position.set(0, 1.1, 0.14); body.add(head);
  const hoodG = new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62);
  part(head, hoodG, HOOD, { p: [0, 0.02, -0.04], r: [-0.25, 0, 0], s: [0.27, 0.3, 0.27], ol: 0.05 });
  part(head, G.cone, HOOD, { p: [0, 0.26, -0.12], r: [-0.6, 0, 0], s: [0.1, 0.22, 0.1], ol: 0.12 });
  part(head, G.ball, BAND, { s: [0.21, 0.19, 0.2], ol: 0.07 });
  part(head, G.ball, CYAN, { p: [0, 0.08, 0.1], s: [0.15, 0.06, 0.12], ol: 0.1 });
  for (let i = 0; i < 3; i++) part(head, G.cyl, '#1d7f8c', { p: [0, 0.06 + i * 0.025, 0.215], r: [0, 0, Math.PI / 2], s: [0.006, 0.18 - i * 0.03, 0.006], ol: 0, unlit: true });
  part(head, G.ball, BAND, { p: [-0.07, 0.04, 0.13], r: [0, 0, 0.4], s: [0.12, 0.05, 0.1], ol: 0.12 });
  const eyes = [sharpEye(head, 0.08, 0.03, 0.19, { w: 0.05, h: 0.035, sclera: '#ffffff', iris: '#e8c020', ir: 0.7, slant: 0.35 })];
  grin(head, { p: [0, -0.08, 0.19], w: 0.14, h: 0.09, curve: 0.05, n: 7, rx: -0.25, tl: 0.55, mouth: '#20343a' });
  // claw arms: one raised high, one reaching low
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.26, 0.92, 0.04); body.add(a);
    const end = s > 0 ? [0.22, 0.28, 0.12] : [-0.18, -0.25, 0.25];
    wrapped(a, [0, 0, 0], end, 0.08, 0.06, BAND, 4, { mid: s > 0 ? [0.22, 0.0, 0.05] : [-0.16, -0.05, 0.12] });
    claws(a, 4, 0.13, BAND_D, { p: end, r: s > 0 ? [-1.2, 0, 0] : [0.4, 0, 0], spread: 0.35, w: 0.02 });
    return a;
  });
  // loose bandage strips trailing in the cold wind
  const strips = [];
  for (const [x, y, z, s] of [[0.2, 0.85, -0.15, 1], [-0.22, 0.75, -0.15, -1], [0.05, 1.18, -0.1, 1]]) {
    const st = new THREE.Group(); st.position.set(x, y, z); body.add(st); strips.push(st);
    tube(st, [[0, 0, 0], [s * 0.12, -0.05, -0.18], [s * 0.28, 0.06, -0.3], [s * 0.4, -0.02, -0.45]], 0.035, 0.02, BAND, { s: [1, 0.45, 1], seg: 20, rad: 8 });
  }
  // frost shards circling
  const ring = new THREE.Group(); body.add(ring);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(ring, new THREE.OctahedronGeometry(1, 0), ICE, { p: [Math.cos(a) * 0.62, 0.35 + (i % 3) * 0.3, Math.sin(a) * 0.55], r: [a, a * 2, 0], s: [0.04, 0.07, 0.04], ol: 0.3 }); }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.08, bob: 0.05 });
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    legs[0].rotation.x = s * 0.3; legs[1].rotation.x = -s * 0.3;
    arms[1].rotation.x = Math.sin(t * 2.2) * 0.15; arms[0].rotation.z = Math.sin(t * 1.6) * 0.1;
    strips.forEach((st, i) => { st.rotation.y = Math.sin(t * 4 + i * 2) * 0.35; st.rotation.x = Math.sin(t * 3 + i) * 0.15; });
    ring.rotation.y = t * 0.6;
    blink(t, eyes, 3.9, 0.2);
  } };
};

// ---- 沙木乃伊: a crawling tan mummy, a cream head-wrap with a ringed horn, loose strips streaming, sand pouring out ----
U.sand_mummy = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BAND = '#d8b47a', BAND_D = '#9a7a50', WRAP = '#f2e8cc', HORN = '#e6c45c', SAND = '#e8a845';
  // the low crawling torso
  wrapped(body, [0, 0.55, -0.35], [0, 0.78, 0.08], 0.24, 0.22, BAND, 5);
  // the head under its cream wrap, the ringed horn curling over it
  const head = new THREE.Group(); head.position.set(0, 0.92, 0.25); head.rotation.x = 0.35; body.add(head);
  part(head, G.ball, BAND, { s: [0.18, 0.2, 0.2], ol: 0.07 });
  part(head, new THREE.CylinderGeometry(0.2, 0.2, 0.09, 24, 1, true), WRAP, { p: [0, 0.07, 0], r: [0.3, 0, 0], ol: 0.05 });
  part(head, new THREE.CylinderGeometry(0.205, 0.205, 0.07, 24, 1, true), WRAP, { p: [0, -0.05, 0.01], r: [-0.2, 0, 0.2], ol: 0.05 });
  const hornC = [[-0.08, 0.12, -0.1], [-0.12, 0.24, 0.0], [-0.08, 0.26, 0.14], [-0.02, 0.15, 0.22], [0.0, 0.02, 0.22]];
  tube(head, hornC, 0.04, 0.025, HORN, { seg: 30 });
  const hc = new THREE.CatmullRomCurve3(hornC.map(V3)), P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let i = 1; i < 9; i++) { hc.getPointAt(i / 9, P); hc.getTangentAt(i / 9, T); const r = new THREE.Mesh(new THREE.TorusGeometry(0.04 - i * 0.0015, 0.006, 4, 16), flat('#7a5a20')); r.position.copy(P); r.quaternion.setFromUnitVectors(ZAX, T); head.add(r); }
  const eyes = [sharpEye(head, 0.07, 0.02, 0.18, { w: 0.045, h: 0.03, sclera: '#ffffff', iris: INK, slant: 0.45 })];
  grin(head, { p: [0.03, -0.09, 0.17], w: 0.09, h: 0.05, curve: 0.03, n: 6, rx: -0.3, tl: 0.6, mouth: '#3a2414' });
  // loose strips streaming back from the head
  const strips = [];
  for (const [x, y, z, s, L] of [[0.12, 0.12, -0.1, 1, 0.7], [-0.12, 0.14, -0.08, -1, 0.6], [0.02, 0.18, -0.15, 1, 0.5]]) {
    const st = new THREE.Group(); st.position.set(x, y, z); head.add(st); strips.push(st);
    tube(st, [[0, 0, 0], [s * 0.15, 0.2, -0.15], [s * 0.3, 0.3, -L * 0.6], [s * 0.42, 0.25, -L]], 0.035, 0.025, BAND, { s: [1, 0.4, 1], seg: 20, rad: 8 });
  }
  // long arms clawing at the ground, crouched legs
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.22, 0.78, 0.1); body.add(a);
    const end = [s * 0.2, -0.72, 0.42];
    wrapped(a, [0, 0, 0], end, 0.075, 0.055, BAND, 4, { mid: [s * 0.22, -0.3, 0.12] });
    part(a, G.ball, BAND, { p: [end[0], end[1] - 0.02, end[2] + 0.03], s: [0.09, 0.04, 0.1], ol: 0.15 });
    claws(a, 4, 0.14, '#e8d090', { p: [end[0], end[1] - 0.03, end[2] + 0.08], spread: 0.35, w: 0.02 });
    return a;
  });
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.2, 0.5, -0.35); body.add(l);
    wrapped(l, [0, 0, 0], [s * 0.18, -0.45, 0.05], 0.1, 0.065, BAND, 4, { mid: [s * 0.22, -0.05, 0.15] });
    part(l, G.ball, BAND, { p: [s * 0.18, -0.47, 0.12], s: [0.09, 0.04, 0.14], ol: 0.15 });
    claws(l, 3, 0.09, '#e8d090', { p: [s * 0.18, -0.48, 0.24], spread: 0.4, w: 0.02 });
    return l;
  });
  // sand pouring from its jaw into a little pile
  tube(body, [[0.03, 0.8, 0.43], [0.04, 0.5, 0.5], [0.05, 0.1, 0.52]], 0.025, 0.04, SAND, { ol: 0.02, rf: (t) => 0.02 + t * 0.03 });
  part(root, G.cone, SAND, { p: [0.05, 0.05, 0.52], s: [0.14, 0.1, 0.14], ol: 0.12 });
  const grains = [];
  for (let i = 0; i < 6; i++) grains.push(part(body, G.ballLo, SAND, { s: [0.022, 0.022, 0.022], ol: 0 }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    body.position.y = Math.abs(s) * 0.04; body.rotation.z = s * 0.05;
    arms[0].rotation.x = s * 0.25; arms[1].rotation.x = -s * 0.25; legs[0].rotation.x = -s * 0.2; legs[1].rotation.x = s * 0.2;
    head.rotation.y = Math.sin(t * 1.1) * 0.12;
    strips.forEach((st, i) => { st.rotation.y = Math.sin(t * 3.5 + i * 2) * 0.3; st.rotation.z = Math.sin(t * 2.7 + i) * 0.15; });
    grains.forEach((g, i) => { const ph = (t * 1.2 + i / 6) % 1, a = i * 2.1; g.position.set(0.05 + Math.sin(a) * 0.09, 0.8 - ph * 0.75, 0.5 + Math.cos(a) * 0.08); });
    blink(t, eyes, 3.6, 1.2);
  } };
};

// ---- 幽靈蝙蝠: a teal ghost-flame bat with a grinning skull face, one glowing eye, ragged wings ----
U.ghost_bat = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#5ad8ca', PINK = '#d86a9c', LAV = '#8a7cbc', BONE = '#f6f2f0', BELLY = '#9c9ea6', GLOW = '#3af0f0';
  const fly = new THREE.Group(); fly.position.y = 0.85; body.add(fly);
  part(fly, G.ball, TEAL, { s: [0.36, 0.4, 0.3], ol: 0.06 });
  part(fly, G.ball, PINK, { p: [0, -0.05, -0.08], s: [0.34, 0.34, 0.25], ol: 0 });
  part(fly, G.ball, BELLY, { p: [-0.04, -0.12, 0.2], s: [0.22, 0.24, 0.12], ol: 0.1 });
  // a flame hood rising behind the skull
  part(fly, G.cone, TEAL, { p: [0, 0.45, -0.08], r: [-0.25, 0, 0], s: [0.24, 0.45, 0.2], ol: 0.08 });
  for (const s of [-1, 1]) part(fly, G.cone, TEAL, { p: [s * 0.25, 0.32, -0.05], r: [0, 0, s * -0.6], s: [0.09, 0.3, 0.08], ol: 0.12 });
  // the skull
  const head = new THREE.Group(); head.position.set(0.02, 0.22, 0.2); fly.add(head);
  part(head, G.ball, BONE, { s: [0.2, 0.21, 0.18], ol: 0.07 });
  part(head, G.ball, BONE, { p: [0, -0.15, 0.04], s: [0.13, 0.08, 0.12], ol: 0.12 });
  for (const s of [-1, 1]) part(head, G.ballLo, PINK, { p: [s * 0.13, -0.08, 0.1], s: [0.06, 0.05, 0.05], ol: 0, unlit: true });
  part(head, G.ballLo, INK, { p: [-0.08, 0.0, 0.155], r: [0, -0.4, -0.5], s: [0.065, 0.04, 0.03], ol: 0, unlit: true });
  const glowEye = new THREE.Group(); glowEye.position.set(0.08, 0.0, 0.155); glowEye.rotation.set(0, 0.4, 0.5); head.add(glowEye);
  part(glowEye, G.ballLo, INK, { s: [0.065, 0.04, 0.03], ol: 0, unlit: true });
  part(glowEye, G.ballLo, GLOW, { p: [0, 0, 0.02], s: [0.04, 0.025, 0.02], ol: 0, unlit: true });
  for (const s of [-1, 1]) part(head, G.cyl, INK, { p: [s * 0.08, 0.06, 0.16], r: [0, 0, Math.PI / 2 + s * 0.6], s: [0.012, 0.11, 0.012], ol: 0, unlit: true });
  part(head, G.cone, INK, { p: [0, -0.06, 0.175], r: [Math.PI, 0, 0], s: [0.02, 0.03, 0.01], ol: 0, unlit: true });
  grin(head, { p: [0, -0.15, 0.16], w: 0.1, h: 0.05, curve: 0.02, n: 6, rx: -0.15, tl: 0.6, mouth: '#4a2a50' });
  // ragged flame wings
  const wingPts = smoothShape([[0, 0.05], [0.25, 0.25], [0.45, 0.42], [0.62, 0.55], [0.58, 0.3], [0.7, 0.22], [0.55, 0.08], [0.62, -0.08], [0.42, -0.06], [0.45, -0.25], [0.25, -0.12], [0.1, -0.15]], 5);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.28, 0.08, -0.08); fly.add(w);
    part(w, sslab(wingPts, 0.035), TEAL, { s: [s, 1, 1], ol: 0.03 });
    part(w, sslab(wingPts.map(([x, y]) => [x * 0.6, y * 0.6]), 0.02), LAV, { p: [s * 0.04, 0, 0.025], s: [s, 1, 1], ol: 0 });
    return w;
  });
  // clawed arms reaching forward and a wispy tail
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.25, -0.1, 0.15); fly.add(a);
    tube(a, [[0, 0, 0], [s * 0.08, -0.12, 0.12], [s * 0.05, -0.22, 0.25]], 0.06, 0.04, TEAL);
    claws(a, 3, 0.1, BONE, { p: [s * 0.05, -0.25, 0.28], r: [0.5, 0, 0], spread: 0.4, w: 0.018 });
    return a;
  });
  const tail = new THREE.Group(); tail.position.set(0, -0.3, -0.05); fly.add(tail);
  tube(tail, [[0, 0, 0], [0.1, -0.2, -0.1], [-0.05, -0.38, -0.2], [0.08, -0.5, -0.3]], 0, 0, TEAL, { rf: (t) => 0.14 * (1 - t) + 0.01 });
  return { root, update(t, moving) {
    fly.position.y = 0.85 + Math.sin(t * 2.6) * 0.08; body.rotation.x = moving ? 0.15 : 0;
    const f = Math.sin(t * (moving ? 12 : 6));
    wings[0].rotation.y = 0.3 + f * 0.5; wings[1].rotation.y = -0.3 - f * 0.5;
    wings[0].rotation.z = f * 0.15; wings[1].rotation.z = -f * 0.15;
    arms[0].rotation.x = Math.sin(t * 3) * 0.15; arms[1].rotation.x = -Math.sin(t * 3) * 0.15;
    tail.rotation.z = Math.sin(t * 2.5) * 0.3;
    const g = 1 + Math.sin(t * 6) * 0.12; glowEye.scale.set(g, ((t + 0.4) % 3.3) < 0.12 ? 0.15 : g, 1);
  } };
};

// ---- 幽靈鎧甲: a hollow suit of horned golden armour, violet ghost fire in the helm and a glowing core ----
U.haunted_armor = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#dcb65c', GOLD_D = '#9a7432', GOLD_L = '#f4e0a2', PURP = '#6a3a9c', PURP_D = '#3a2058', FIRE = '#b45ae6', FIRE_L = '#e6a8ff';
  // legs
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.17, 0.62, 0); body.add(l);
    part(l, G.ball, PURP_D, { p: [0, -0.02, 0], s: [0.09, 0.09, 0.09], ol: 0.2 });
    part(l, G.cone, GOLD, { p: [0, -0.18, 0.02], r: [Math.PI, 0, 0], s: [0.14, 0.3, 0.15], ol: 0.1 });
    part(l, G.cone, GOLD_L, { p: [s * 0.1, -0.12, 0.0], r: [0, 0, s * -1.2], s: [0.04, 0.14, 0.04], ol: 0.2 });
    part(l, G.cyl, PURP_D, { p: [0, -0.4, 0], s: [0.05, 0.16, 0.05], ol: 0.3 });
    part(l, G.cone, GOLD, { p: [0, -0.52, 0.06], r: [1.3, 0, 0], s: [0.09, 0.24, 0.07], ol: 0.12 });
    return l;
  });
  // the waist, a violet tail with a blade tip
  part(body, G.ball, GOLD_D, { p: [0, 0.68, 0], s: [0.22, 0.1, 0.18], ol: 0.08 });
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.15); body.add(tail);
  tube(tail, [[0, 0, 0], [0.05, -0.2, -0.2], [-0.15, -0.38, -0.35], [-0.42, -0.4, -0.3]], 0.07, 0.03, PURP, { seg: 30 });
  part(tail, G.cone, FIRE, { p: [-0.5, -0.38, -0.29], r: [0, 0, 1.3], s: [0.06, 0.18, 0.03], ol: 0.2 });
  // the chest: gold plates round a violet heart with a glowing core
  part(body, G.ball, PURP, { p: [0, 0.92, 0], s: [0.22, 0.24, 0.18], ol: 0.06 });
  for (const s of [-1, 1]) part(body, G.ball, GOLD, { p: [s * 0.13, 0.95, 0.04], r: [0, s * 0.3, s * 0.3], s: [0.12, 0.2, 0.13], ol: 0.08 });
  part(body, G.cone, GOLD, { p: [0, 0.76, 0.1], r: [Math.PI, 0, 0], s: [0.09, 0.14, 0.05], ol: 0.15 });
  const core = part(body, G.ballLo, FIRE_L, { p: [0, 0.92, 0.17], s: [0.07, 0.07, 0.03], ol: 0, unlit: true });
  const coreHalo = part(body, G.ballLo, FIRE, { p: [0, 0.92, 0.155], s: [0.11, 0.11, 0.03], ol: 0, unlit: true });
  // the horned helm: a gold mask with a violet face and slanted magenta eyes, ghost fire pouring out
  const head = new THREE.Group(); head.position.set(0, 1.25, 0.02); body.add(head);
  part(head, G.ball, PURP_D, { s: [0.15, 0.16, 0.15], ol: 0.08 });
  part(head, G.cone, GOLD, { p: [0, 0.04, 0.05], r: [0.2, 0, 0], s: [0.17, 0.3, 0.13], ol: 0.08 });
  part(head, G.ball, PURP, { p: [0, -0.02, 0.1], s: [0.09, 0.1, 0.06], ol: 0.15 });
  part(head, G.cone, GOLD, { p: [0, -0.12, 0.13], r: [Math.PI + 0.3, 0, 0], s: [0.06, 0.12, 0.04], ol: 0.2 });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.045, 0.0, 0.155, { w: 0.035, h: 0.016, sclera: '#ff80f0', iris: '#ffffff', ir: 0.5, slant: 0.5, brow: false, ry: s * 0.3 }));
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD_L, { p: [s * 0.15, 0.16, -0.02], r: [0, 0, s * -0.5], s: [0.04, 0.24, 0.04], ol: 0.2 });
    part(head, G.cone, GOLD, { p: [s * 0.19, 0.0, 0.0], r: [0, 0, s * -1.4], s: [0.04, 0.16, 0.04], ol: 0.2 });
  }
  const flames = [];
  for (const [x, z, h, rz] of [[-0.08, -0.04, 0.35, 0.4], [0.08, -0.04, 0.38, -0.4], [0, -0.08, 0.42, 0], [-0.17, -0.02, 0.3, 0.9], [0.17, -0.02, 0.3, -0.9]]) flames.push(flame(head, { p: [x, 0.16, z], h, w: 0.06, bx: -Math.sign(x || 1) * 0.05, r: [-0.3, 0, rz], color: FIRE, inner: FIRE_L }));
  // spiked pauldrons and gauntlets with violet claws
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.3, 1.08, 0], s: [0.15, 0.12, 0.16], ol: 0.08 });
    part(body, G.cone, GOLD_L, { p: [s * 0.42, 1.25, -0.04], r: [0, 0, s * -0.55], s: [0.05, 0.3, 0.05], ol: 0.2 });
    part(body, G.cone, GOLD, { p: [s * 0.47, 1.1, -0.04], r: [0, 0, s * -1.2], s: [0.04, 0.18, 0.04], ol: 0.2 });
  }
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.33, 1.0, 0.02); body.add(a);
    part(a, G.cyl, PURP_D, { p: [s * 0.05, -0.12, 0], r: [0, 0, s * 0.3], s: [0.045, 0.2, 0.045], ol: 0.3 });
    part(a, G.cone, GOLD, { p: [s * 0.13, -0.33, 0.05], r: [Math.PI, 0, s * -0.2], s: [0.1, 0.3, 0.1], ol: 0.12 });
    part(a, G.cone, GOLD_L, { p: [s * 0.22, -0.3, 0.0], r: [0, 0, s * -1.0], s: [0.035, 0.16, 0.035], ol: 0.2 });
    claws(a, 3, 0.12, PURP, { p: [s * 0.17, -0.52, 0.08], r: [Math.PI / 2 + 0.3, 0, 0], spread: 0.45, w: 0.022 });
    return a;
  });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    body.position.y = moving ? Math.abs(s) * 0.04 : Math.sin(t * 1.6) * 0.015;
    arms[0].rotation.x = -s * 0.3; arms[1].rotation.x = s * 0.3;
    tail.rotation.y = Math.sin(t * 2) * 0.3;
    flames.forEach((f, i) => { f.scale.y = 1 + 0.25 * Math.sin(t * 10 + i * 1.6); f.rotation.y = Math.sin(t * 5 + i) * 0.2; });
    const p = 1 + Math.sin(t * 4) * 0.2; core.scale.set(0.07 * p, 0.07 * p, 0.03); coreHalo.scale.set(0.11 * p, 0.11 * p, 0.03);
    blink(t, eyes, 4.2, 0.8);
  } };
};

// ---- 稻草殭屍: a scarecrow with a stitched sack head, a button eye, a jagged stitched grin, a leafy hat and a sack ----
U.scarecrow_zombie = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SACK = '#ddd4a8', SACK_D = '#b0a47a', COAT = '#e2e4da', COAT_D = '#a9ab9e', BURLAP = '#9c6c46', LEAF = '#8cc07a', LEAF_D = '#5e9452', STICK = '#7a5636';
  // twig legs with claw feet
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.12, 0.45, 0); body.add(l);
    tube(l, [[0, 0, 0], [s * 0.04, -0.2, 0.02], [s * 0.02, -0.38, 0.0]], 0.035, 0.03, STICK);
    for (let i = 0; i < 3; i++) part(l, G.cyl, '#4e3420', { p: [s * 0.03, -0.1 - i * 0.09, 0.0], r: [0.4, 0, 0.2], s: [0.04, 0.008, 0.04], ol: 0 });
    claws(l, 3, 0.1, '#f0ead0', { p: [s * 0.02, -0.4, 0.04], spread: 0.5, w: 0.02 });
    return l;
  });
  // the coat: grey-white with buttons and a dark lower hem
  part(body, G.ball, COAT, { p: [0, 0.68, 0], s: [0.3, 0.3, 0.25], ol: 0.06 });
  part(body, new THREE.CylinderGeometry(0.29, 0.31, 0.12, 24), BURLAP, { p: [0, 0.46, 0], ol: 0.05 });
  for (const y of [0.74, 0.62]) part(body, G.cyl, '#ffffff', { p: [-0.07, y, 0.245], r: [Math.PI / 2 - 0.2, 0, 0], s: [0.022, 0.01, 0.022], ol: 0.4 });
  // a collar of leaves and a rope tie
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; part(body, G.ball, i % 2 ? LEAF : LEAF_D, { p: [Math.sin(a) * 0.22, 0.92, Math.cos(a) * 0.18], r: [Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9], s: [0.1, 0.03, 0.14], ol: 0.15 }); }
  tube(body, [[-0.05, 0.9, 0.2], [0.0, 0.84, 0.25], [0.04, 0.76, 0.26]], 0.012, 0.01, BURLAP, { ol: 0, seg: 8 });
  // the sack head: one stitched button eye, one shiny black eye, a stitched mouth full of fangs
  const head = new THREE.Group(); head.position.set(0, 1.18, 0.03); body.add(head);
  part(head, G.ball, SACK, { s: [0.3, 0.27, 0.27], ol: 0.06 });
  part(head, G.ball, SACK_D, { p: [0, -0.1, 0.02], s: [0.26, 0.15, 0.24], ol: 0 });
  const button = new THREE.Group(); button.position.set(-0.13, 0.05, 0.235); button.rotation.set(0, -0.5, 0); head.add(button);
  part(button, G.cyl, '#7a5a3a', { r: [Math.PI / 2, 0, 0], s: [0.065, 0.02, 0.065], ol: 0.2 });
  for (const r of [0.6, -0.6]) part(button, G.cyl, '#3a2814', { p: [0, 0, 0.012], r: [0, 0, r], s: [0.008, 0.09, 0.004], ol: 0, unlit: true });
  const eyes = [eye(head, 0.12, 0.05, 0.235, 0.065)];
  const mouth = grin(head, { p: [0, -0.07, 0.25], w: 0.17, h: 0.1, curve: 0.04, n: 6, rx: -0.15, tl: 0.65, mouth: '#2a2018', teeth: '#f6f2e0' });
  for (let i = 0; i < 7; i++) part(head, G.cyl, BURLAP, { p: [-0.15 + i * 0.05, -0.06 + Math.abs(i - 3) * 0.008, 0.275], s: [0.008, 0.07, 0.008], ol: 0.6 });
  // the leafy hat
  part(head, G.cyl, COAT_D, { p: [0, 0.2, -0.02], r: [-0.15, 0, 0.12], s: [0.3, 0.03, 0.28], ol: 0.06 });
  part(head, G.ball, '#c4c6b8', { p: [0, 0.27, -0.03], r: [-0.15, 0, 0.12], s: [0.18, 0.12, 0.17], ol: 0.08 });
  for (const s of [-1, 1]) part(head, G.ball, LEAF, { p: [s * 0.2, 0.26, 0.05], s: [0.09, 0.08, 0.08], ol: 0.15 });
  const leaves = [];
  for (const [x, z, rz] of [[-0.1, 0.0, 0.5], [0.05, -0.08, -0.3], [0.14, 0.02, -0.9]]) leaves.push(part(head, G.ball, LEAF, { p: [x, 0.38, z], r: [0.2, 0, rz], s: [0.1, 0.03, 0.06], ol: 0.15 }));
  tube(head, [[0.2, 0.1, 0.0], [0.33, 0.16, 0.0], [0.42, 0.13, 0.02]], 0.012, 0.008, STICK, { ol: 0.02, seg: 8 });
  // burlap arms: the right fist raised, the left holding the sack
  const fist = new THREE.Group(); fist.position.set(-0.27, 0.82, 0.03); body.add(fist);
  tube(fist, [[0, 0, 0], [-0.12, 0.08, 0.05], [-0.16, 0.28, 0.1]], 0.06, 0.055, BURLAP);
  part(fist, G.ball, BURLAP, { p: [-0.16, 0.36, 0.12], s: [0.1, 0.09, 0.09], ol: 0.12 });
  for (const [x, y] of [[-0.25, 0.24], [-0.1, 0.32]]) part(fist, G.ball, LEAF, { p: [x, y, 0.0], r: [0, 0, x * 3], s: [0.08, 0.025, 0.05], ol: 0.2 });
  const arm = new THREE.Group(); arm.position.set(0.27, 0.8, 0.0); body.add(arm);
  tube(arm, [[0, 0, 0], [0.1, -0.12, -0.05], [0.15, -0.2, -0.15]], 0.06, 0.05, BURLAP);
  // the striped sack slung behind
  const sack = new THREE.Group(); sack.position.set(0.25, 0.62, -0.28); body.add(sack);
  part(sack, G.ball, '#e2d498', { s: [0.2, 0.22, 0.18], ol: 0.08 });
  for (const y of [-0.08, 0.04]) part(sack, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20, 1, true), '#a88e58', { p: [0, y, 0], s: [1, 1, 0.9], ol: 0 });
  part(sack, G.cone, '#e2d498', { p: [0, 0.26, 0], s: [0.07, 0.12, 0.07], ol: 0.2 });
  part(sack, G.cyl, '#c04a30', { p: [0, 0.22, 0], s: [0.05, 0.02, 0.05], ol: 0.3 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.2, roll: 0.12, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    fist.rotation.z = Math.sin(t * (moving ? 6 : 2)) * 0.15; sack.rotation.z = Math.sin(t * 3) * 0.08;
    head.rotation.z = Math.sin(t * 1.3) * 0.08;
    leaves.forEach((l, i) => { l.rotation.x = 0.2 + Math.sin(t * 3 + i) * 0.2; });
    mouth.scale.y = 1 + Math.sin(t * 2.5) * 0.08;
    blink(t, eyes, 3.5, 0.9);
  } };
};

export default U;
