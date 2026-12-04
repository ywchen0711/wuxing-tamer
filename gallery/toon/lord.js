// The lord family in cartoon 3D, built from the paintings in the hero style: the demon lords are armoured, crowned bosses, about 2-2.3 units tall.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers ----
const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
// a tube along points whose radius follows rf(t); by default it closes both ends with rounded caps
const capped = (r0, r1) => (t) => { const r = r0 + (r1 - r0) * t, e = 0.08; if (t < e) return r * Math.sqrt(1 - ((e - t) / e) ** 2); if (t > 1 - e) return r * Math.sqrt(Math.max(0, 1 - ((t - 1 + e) / e) ** 2)); return r; };
function taper(pts, rf, seg = 24, rad = 10, sq) {
  const c = new THREE.CatmullRomCurve3(pts.map(V3));
  const g = new THREE.TubeGeometry(c, seg, 1, rad, false);
  const pa = g.attributes.position, P = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, P); const r = Math.max(0.0005, rf(i / seg));
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(pa, k).sub(P).multiplyScalar(r); if (sq) v.multiply(sq); v.add(P); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m;
}
function tube(parent, pts, r0, r1, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], ol = 0.022, seg = 24, rad = 10, unlit = false, rf, sq } = {}) {
  const m = new THREE.Mesh(taper(pts, rf || capped(r0, r1), seg, rad, sq && V3(sq)), unlit ? flat(color) : toon(color));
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
// a tongue of fire: a flattened teardrop that sways in an S as it rises and ends in a sharp hooked tip, a yellow heart in front
const flameR = (w) => (t) => w * (t < 0.14 ? Math.sqrt(t / 0.14) : Math.pow(1 - (t - 0.14) / 0.86, 1.15));
function flame(parent, { p, h = 0.4, w = 0.08, bx = 0.08, bz = 0, r = [0, 0, 0], color = '#f26a26', inner = '#f7d23c', ol = 0.022, fz = 0.45, fat = 1.35 }) {
  w *= fat;
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const pts = [[0, 0, 0], [bx * 0.5, h * 0.3, bz * 0.4], [-bx * 0.35, h * 0.6, -bz * 0.2], [bx * 0.3, h * 0.84, bz * 0.5], [bx * 1.1, h, bz]];
  tube(g, pts, 0, 0, color, { rf: flameR(w), ol, seg: 22, rad: 10, sq: [1, 1, fz] });
  if (inner) tube(g, pts.slice(0, 4).map(([x, y, z]) => [x * 0.7, y * 0.6 + w * 0.2, z * 0.7 + w * fz * 0.75]), 0, 0, inner, { rf: flameR(w * 0.6), ol: 0, seg: 14, rad: 8, sq: [1, 1, fz] });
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

// bend a flat shape round the body (sides come forward), for capes and cloaks
function bent(g, R) {
  const pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const a = v.x / R; pa.setXYZ(i, Math.sin(a) * (R - v.z), v.y, R - Math.cos(a) * (R - v.z)); }
  g.computeVertexNormals(); return g;
}
// a crown: a band with points (and a gem on each point if gems are given)
function crown(parent, { p, r = 0.15, h = 0.08, n = 5, ph = 0.14, color = '#e8b83a', gems, rx = 0 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.x = rx; parent.add(g);
  part(g, new THREE.CylinderGeometry(r, r * 0.92, h, 28, 1, true), color, { ol: 0.04 });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    part(g, G.cone, color, { p: [Math.sin(a) * r * 0.95, h / 2 + ph / 2, Math.cos(a) * r * 0.95], s: [r * 0.28, ph, r * 0.18], r: [0, a, 0], ol: 0.2 });
    if (gems) part(g, new THREE.OctahedronGeometry(1, 0), gems[i % gems.length], { p: [Math.sin(a) * r * 1.0, 0, Math.cos(a) * r * 1.0], s: [r * 0.16, r * 0.2, r * 0.1], r: [0, a, 0], ol: 0.3 });
  }
  return g;
}
const gem = (parent, color, p, s = 0.04, r = [0, 0, 0]) => part(parent, new THREE.OctahedronGeometry(1, 0), color, { p, s: [s, s * 1.3, s * 0.6], r, ol: 0.3 });

// a head shape: a unit sphere pushed about by f(v) (v changed in place), seams welded so the outline stays whole
function headGeo(f, w = 40, h = 28) {
  let g = new THREE.SphereGeometry(1, w, h); const pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); f(v); pa.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4); g.computeVertexNormals(); return g;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// common head shapes (unit size, facing +z)
const SHAPE = {
  // a skull: broad dome, cheeks pinched in under the eyes, a narrower squared jaw
  skull: (v) => { const y = v.y; const k = y > 0 ? 1 : 1 - 0.28 * sstep(0, -0.7, y); v.x *= k; if (y < -0.2 && v.z > 0) v.z *= 0.9; v.y *= y > 0 ? 1.05 : 0.95; },
  // a long face narrowing to a pointed chin (fox, lizard, treant)
  wedge: (v) => { const y = v.y; const k = 1 - 0.55 * sstep(0.3, -1, y); v.x *= k; v.z *= 1 - 0.2 * sstep(0.3, -1, y); if (y < 0) v.z += 0.25 * sstep(0, -1, y) * Math.max(0, v.z); },
  // a snout pushed forward from the lower face
  snout: (k = 0.6) => (v) => { if (v.z > 0) { const f = sstep(0.4, -0.3, v.y) * v.z; v.z += k * f * f; v.x *= 1 - 0.35 * f; } },
  // a square jaw and flat face
  square: (v) => { const a = Math.abs(v.x), b = Math.abs(v.z); const m = Math.max(a, b) / Math.max(1e-4, Math.hypot(a, b)); const k = 1 + 0.25 * (1 - m) * sstep(0.4, -0.6, v.y); v.x *= k; v.z *= k; if (v.y < -0.5) v.y = -0.5 - (-0.5 - v.y) * 0.5; },
};
const shape = (...fs) => (v) => { for (const f of fs) f(v); };
// a sunken eye socket: a dark hollow edged by a brow ridge above and a cheekbone below; glow (optional) burns in its depth
function socket(parent, x, y, z, { w = 0.05, h = 0.045, s = Math.sign(x) || 1, tilt = 0.35, bone = '#f2ecd8', glow, gs = 0.45, ry } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry ?? Math.atan2(x, Math.max(0.05, z)) * 0.9; parent.add(g);
  const e = new THREE.Group(); e.rotation.z = s * tilt; g.add(e);
  part(e, G.ballLo, '#1a1214', { s: [w, h, w * 0.5], ol: 0, unlit: true });
  part(e, G.cap, bone, { p: [0, h * 0.95, w * 0.12], r: [0, 0, Math.PI / 2], s: [w * 0.55, w * 1.2, w * 0.55], ol: 0.3 });
  part(g, G.ballLo, bone, { p: [s * w * 0.55, -h * 1.2, w * 0.05], s: [w * 0.5, w * 0.32, w * 0.4], ol: 0.3 });
  let gl = null;
  if (glow) { gl = new THREE.Group(); gl.position.z = w * 0.53; e.add(gl); part(gl, G.ballLo, glow, { s: [w * gs, h * gs, 0.006], ol: 0, unlit: true }); part(gl, G.ballLo, '#ffffff', { p: [-s * w * 0.1, h * 0.12, 0.004], s: [w * gs * 0.35, h * gs * 0.35, 0.004], ol: 0, unlit: true }); }
  return gl || g;
}
// a skull head: cranium, sunken angry sockets with glowing eyes, cheekbones, a nose hole, a square jaw full of teeth
function skull(parent, { color = '#f2ecd8', glow = '#ff3a1c', r = 0.18, tilt = 0.4, jawW = 0.6, teeth = 6, grinCurve = 0.3 } = {}) {
  const g = new THREE.Group(); parent.add(g);
  part(g, headGeo(SHAPE.skull), color, { s: [r * 0.95, r * 1.12, r * 1.0], ol: 0.07 });
  const eyes = [-1, 1].map((s) => socket(g, s * r * 0.4, r * 0.02, r * 0.86, { w: r * 0.3, h: r * 0.24, tilt, bone: color, glow }));
  part(g, G.cone, '#1a1214', { p: [0, -r * 0.3, r * 0.93], r: [Math.PI + 0.3, 0, 0], s: [r * 0.09, r * 0.14, r * 0.04], ol: 0, unlit: true });
  part(g, new RoundedBoxGeometry(r * jawW * 2, r * 0.46, r * 0.9, 2, r * 0.12), color, { p: [0, -r * 0.82, r * 0.3], ol: 0.12 });
  grin(g, { p: [0, -r * 0.56, r * 0.77], w: r * jawW * 0.85, h: r * 0.42, curve: r * 0.32 * grinCurve, n: teeth, block: true, rx: -0.1 });
  return { g, eyes };
}

const L = {};

// ---- 炎獄魔王: a golden-armoured demon lord with a horned crown, a red cape, flames at the shoulders and a dragon's tail ----
L.infernal_lord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#e8c24a', GOLD_D = '#a8822e', GOLD_L = '#f8e494', RED = '#cc3220', RED_D = '#801c14', MAROON = '#9a3428', OR = '#f27a28', YE = '#ffd640';
  // armoured legs: thigh, knee spike, greave, pointed sabaton
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.16, 1.0, 0); body.add(l);
    part(l, G.cap, GOLD, { p: [0, -0.2, 0], s: [0.15, 0.24, 0.16], ol: 0.1 });
    part(l, G.cap, GOLD, { p: [0, -0.62, 0.0], s: [0.13, 0.25, 0.14], ol: 0.1 });
    part(l, G.cone, GOLD_L, { p: [0, -0.42, 0.11], r: [1.25, 0, 0], s: [0.06, 0.16, 0.05], ol: 0.2 });
    part(l, G.cone, GOLD_L, { p: [s * 0.09, -0.62, 0], r: [0, 0, s * -1.2], s: [0.035, 0.12, 0.035], ol: 0.2 });
    part(l, G.cone, GOLD_D, { p: [0, -0.92, 0.1], r: [1.45, 0, 0], s: [0.1, 0.32, 0.06], ol: 0.12 });
    return l;
  });
  // the waist: faulds and a red tabard hanging in front
  part(body, new THREE.CylinderGeometry(0.22, 0.3, 0.22, 24), GOLD_D, { p: [0, 1.06, 0], ol: 0.05 });
  const tab = new THREE.Group(); tab.position.set(0, 1.0, 0.25); body.add(tab);
  part(tab, sslab([[-0.1, 0], [0.1, 0], [0.12, -0.45], [0, -0.55], [-0.12, -0.45]], 0.03), RED, { ol: 0.03 });
  for (const s of [-1, 1]) part(body, sslab([[-0.12, 0], [0.12, 0], [0.1, -0.3], [0, -0.36], [-0.1, -0.3]], 0.03), GOLD, { p: [s * 0.22, 1.0, 0.18], r: [0.15, s * 0.5, 0], ol: 0.03 });
  // the chest: gold plates set with red gems
  part(body, G.ball, GOLD_D, { p: [0, 1.22, 0.02], s: [0.19, 0.17, 0.16], ol: 0.06 });
  part(body, G.ball, GOLD, { p: [0, 1.46, 0], s: [0.28, 0.3, 0.21], ol: 0.05 });
  part(body, G.ball, GOLD_L, { p: [0, 1.5, 0.09], s: [0.22, 0.19, 0.14], ol: 0.08 });
  gem(body, RED, [0, 1.5, 0.235], 0.05);
  for (const s of [-1, 1]) gem(body, RED, [s * 0.12, 1.44, 0.2], 0.035, [0, s * 0.4, 0]);
  // huge spiked pauldrons
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.42, 1.64, 0], s: [0.22, 0.17, 0.22], ol: 0.06 });
    part(body, new THREE.TorusGeometry(0.2, 0.025, 6, 24), GOLD_D, { p: [s * 0.44, 1.56, 0], r: [Math.PI / 2, s * 0.25, 0], ol: 0.3 });
    part(body, G.cone, GOLD_L, { p: [s * 0.5, 1.86, -0.02], r: [0, 0, s * -0.45], s: [0.06, 0.32, 0.06], ol: 0.15 });
    part(body, G.cone, GOLD, { p: [s * 0.62, 1.72, -0.04], r: [0, 0, s * -1.1], s: [0.05, 0.22, 0.05], ol: 0.2 });
    gem(body, RED, [s * 0.44, 1.68, 0.2], 0.04);
  }
  // arms: gold gauntlets with red claws
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.47, 1.52, 0.02); body.add(a);
    part(a, G.cap, GOLD_D, { p: [s * 0.04, -0.2, 0], r: [0, 0, s * 0.15], s: [0.13, 0.15, 0.13], ol: 0.12 });
    part(a, G.cone, GOLD, { p: [s * 0.08, -0.5, 0.04], r: [Math.PI, 0, s * -0.1], s: [0.13, 0.36, 0.13], ol: 0.1 });
    part(a, G.cone, GOLD_L, { p: [s * 0.17, -0.45, 0.0], r: [0, 0, s * -1.3], s: [0.035, 0.14, 0.035], ol: 0.2 });
    part(a, G.ball, RED_D, { p: [s * 0.08, -0.72, 0.05], s: [0.08, 0.07, 0.08], ol: 0.15 });
    claws(a, 3, 0.16, RED_D, { p: [s * 0.08, -0.76, 0.06], r: [Math.PI / 2 - 0.3, 0, 0], spread: 0.45, w: 0.025 });
    return a;
  });
  // the head: a gold dragon-helm, glowing eyes and fangs, a tall horn crown with swept-back red horns and a red jewel
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.88, 0.04); body.add(head);
  part(head, G.cyl, GOLD_D, { p: [0, -0.12, -0.02], s: [0.11, 0.1, 0.11], ol: 0.2 });
  // a pointed dragon-helm: beaked brow, a V-shaped dark face slot with slanted burning eyes, flared cheek guards, fangs at the muzzle
  part(head, headGeo(shape(SHAPE.wedge, SHAPE.snout(0.6))), GOLD, { s: [0.15, 0.19, 0.16], ol: 0.07 });
  part(head, sslab([[-0.11, 0.05], [-0.04, 0.03], [0, -0.01], [0.04, 0.03], [0.11, 0.05], [0.07, -0.05], [0, -0.17], [-0.07, -0.05]], 0.02), '#3a1410', { p: [0, -0.01, 0.15], r: [-0.2, 0, 0], ol: 0 });
  part(head, G.cone, GOLD_L, { p: [0, 0.06, 0.15], r: [Math.PI / 2 + 0.55, 0, 0], s: [0.13, 0.1, 0.04], ol: 0.12 });
  for (const s of [-1, 1]) { part(head, G.cone, GOLD, { p: [s * 0.12, -0.08, 0.07], r: [0.35, 0, s * 0.5], s: [0.05, 0.17, 0.04], ol: 0.2 }); part(head, G.cone, '#ffffff', { p: [s * 0.03, -0.14, 0.17], r: [Math.PI, 0, 0], s: [0.012, 0.04, 0.01], ol: 0.4 }); }
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.05, 0.0, 0.165, { w: 0.04, h: 0.014, sclera: YE, iris: '#ff6a00', ir: 0.7, slant: 0.55, brow: false, ry: s * 0.35 }));
  gem(head, RED, [0, 0.1, 0.17], 0.035);
  const crownG = new THREE.Group(); crownG.position.set(0, 0.1, 0); head.add(crownG);
  part(crownG, G.cone, GOLD_L, { p: [0, 0.3, -0.02], s: [0.035, 0.45, 0.035], ol: 0.25 });
  for (const s of [-1, 1]) {
    tube(crownG, [[s * 0.08, 0, 0], [s * 0.18, 0.18, -0.08], [s * 0.26, 0.4, -0.2], [s * 0.3, 0.56, -0.32]], 0.04, 0.006, RED);
    tube(crownG, [[s * 0.12, -0.05, -0.02], [s * 0.26, 0.05, -0.12], [s * 0.4, 0.18, -0.25]], 0.03, 0.005, RED_D);
    part(crownG, G.cone, GOLD, { p: [s * 0.07, 0.14, 0.04], r: [0, 0, s * -0.3], s: [0.025, 0.16, 0.025], ol: 0.3 });
  }
  // the red cape, ragged at the hem
  const cape = new THREE.Group(); cape.position.set(0, 1.7, -0.2); body.add(cape);
  const capePts = smoothShape([[-0.36, 0], [0.36, 0], [0.62, -0.6], [0.95, -1.25], [0.68, -1.2], [0.5, -1.55], [0.22, -1.38], [0.02, -1.62], [-0.2, -1.4], [-0.45, -1.58], [-0.62, -1.22], [-0.92, -1.3], [-0.6, -0.6]], 4);
  part(cape, bent(sslab(capePts, 0.035), 0.95), RED, { p: [0, 0, -0.32], ol: 0.03 });
  // flames streaming from the shoulders
  const flames = [];
  for (const [x, y, z, rz, h] of [[-0.5, 1.7, -0.15, 0.9, 0.6], [0.5, 1.7, -0.15, -0.9, 0.65], [-0.62, 1.55, -0.1, 1.5, 0.5], [0.62, 1.55, -0.1, -1.5, 0.55], [0.3, 1.82, -0.22, -0.4, 0.55]]) flames.push(flame(body, { p: [x, y, z], h, w: 0.09, bx: -Math.sign(x) * 0.12, r: [-0.4, 0, rz], color: OR, inner: YE }));
  // the dragon tail, maroon with gold scutes, curling round on the ground
  const tail = new THREE.Group(); tail.position.set(0, 1.0, -0.2); body.add(tail);
  const tailPts = [[0, 0, 0], [0.08, -0.35, -0.25], [0.32, -0.72, -0.38], [0.65, -0.82, -0.15], [0.8, -0.78, 0.18], [0.68, -0.68, 0.38]];
  tube(tail, tailPts, 0.13, 0.025, MAROON, { seg: 40 });
  const tc = new THREE.CatmullRomCurve3(tailPts.map(V3)), P = new THREE.Vector3();
  for (let i = 1; i < 7; i++) { tc.getPointAt(i / 8, P); part(tail, G.cone, GOLD, { p: [P.x, P.y + 0.12 - i * 0.012, P.z], s: [0.04, 0.1, 0.03], ol: 0.25 }); }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.7) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 1.4) * 0.012;
    arms[0].rotation.x = -s * 0.3; arms[1].rotation.x = s * 0.3 + (moving ? 0 : Math.sin(t * 1.2) * 0.05);
    cape.rotation.x = 0.06 + Math.sin(t * 1.8) * 0.06 + (moving ? 0.12 : 0);
    tail.rotation.y = Math.sin(t * 1.3) * 0.2;
    flames.forEach((f, i) => { f.scale.y = 1 + 0.22 * Math.sin(t * 10 + i * 1.7); f.rotation.y = Math.sin(t * 5 + i) * 0.2; });
    head.rotation.y = Math.sin(t * 0.7) * 0.08;
    blink(t, eyes, 4.5, 0.5);
  } };
};

// ---- 深海魔王: a sea king with a red scowling face, a red octopus beard, a coral crown, tentacles everywhere and a trident ----
L.abyss_king = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#3cbcb6', TEAL_D = '#2a8a88', TEAL_L = '#8ae0d4', RED = '#d8423c', RED_D = '#9a2a30', GOLD = '#e0b04a', CORAL = '#5ec8b8', SHAFT = '#a8486a', PRONG = '#3e4c90';
  // the tentacle mass he stands on, curling out over the ground
  const legs = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4, tg = new THREE.Group(); tg.position.set(Math.sin(a) * 0.25, 0.75, Math.cos(a) * 0.22); tg.rotation.y = a; body.add(tg);
    const L2 = 0.75 + (i % 3) * 0.1;
    tube(tg, [[0, 0, 0], [0, -0.3, 0.2], [0, -0.62, 0.45], [0, -0.68, L2 * 0.85], [0, -0.55, L2 * 0.98], [0, -0.45, L2 * 0.88]], 0, 0, i % 2 ? TEAL : TEAL_D, { rf: (t) => 0.13 * (1 - t * 0.8) * (t > 0.92 ? Math.sqrt(Math.max(0, 1 - ((t - 0.92) / 0.08) ** 2)) : 1), seg: 36 });
    for (let k = 0; k < 3; k++) part(tg, G.ballLo, i % 2 ? RED : TEAL_L, { p: [0, -0.3 - k * 0.15 + 0.1, 0.18 + k * 0.17], s: [0.035, 0.035, 0.035], ol: 0 });
    legs.push(tg);
  }
  // the body: a teal mass splashed with red
  part(body, G.ball, TEAL, { p: [0, 1.0, 0], s: [0.46, 0.42, 0.42], ol: 0.05 });
  for (const [x, y, z, s] of [[0.25, 1.05, 0.3, 0.14], [-0.3, 0.92, 0.25, 0.12], [0.05, 0.8, 0.38, 0.1], [-0.15, 1.2, 0.3, 0.09]]) part(body, G.ball, RED, { p: [x, y, z], s: [s, s * 0.8, s * 0.5], ol: 0 });
  for (const [x, y, z] of [[0.35, 1.2, 0.2], [-0.38, 1.1, 0.12], [0.15, 0.9, 0.4], [-0.1, 0.75, 0.36]]) part(body, G.ballLo, TEAL_L, { p: [x, y, z], s: [0.03, 0.03, 0.02], ol: 0 });
  // the head: teal dome, red face with a scowl and a toothy grin
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.5, 0.08); body.add(head);
  part(head, G.ball, TEAL, { s: [0.34, 0.33, 0.31], ol: 0.06 });
  part(head, headGeo(shape(SHAPE.square, SHAPE.snout(0.25))), RED, { p: [0, -0.06, 0.13], s: [0.29, 0.26, 0.21], ol: 0.08 });
  for (const s of [-1, 1]) { part(head, G.cap, RED_D, { p: [s * 0.1, 0.1, 0.32], r: [0, s * 0.3, Math.PI / 2 + s * 0.5], s: [0.05, 0.13, 0.05], ol: 0.2 }); part(head, G.ballLo, RED_D, { p: [s * 0.17, -0.05, 0.28], s: [0.06, 0.04, 0.04], ol: 0 }); }
  part(head, G.ball, RED_D, { p: [0, -0.02, 0.36], s: [0.04, 0.05, 0.04], ol: 0.2 });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.1, 0.04, 0.325, { w: 0.065, h: 0.042, sclera: '#fff6e0', iris: INK, ir: 0.4, slant: 0.45, brow: false }));
  grin(head, { p: [0, -0.12, 0.335], w: 0.15, h: 0.08, curve: 0.06, n: 8, rx: -0.25, tl: 0.6 });
  for (const s of [-1, 1]) part(head, G.cone, TEAL, { p: [s * 0.3, 0.05, 0.0], r: [0, 0, s * -1.3], s: [0.07, 0.2, 0.05], ol: 0.15 });
  // the octopus beard
  const beard = [];
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.07, bg = new THREE.Group(); bg.position.set(x, -0.2, 0.25); head.add(bg); beard.push(bg);
    tube(bg, [[0, 0, 0], [x * 0.3, -0.14, 0.04], [x * 0.6, -0.26, 0.0], [x * 0.9 + (i % 2 ? 0.04 : -0.04), -0.32, 0.06]], 0.045, 0.015, i % 2 ? RED_D : RED, { seg: 16 });
  }
  // the coral crown: a gold band with gold spikes and teal coral branches
  const cr = new THREE.Group(); cr.position.set(0, 0.27, -0.02); head.add(cr);
  part(cr, new THREE.CylinderGeometry(0.22, 0.2, 0.08, 24, 1, true), GOLD, { ol: 0.04 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, x = Math.sin(a) * 0.2, z = Math.cos(a) * 0.2;
    if (i % 2 === 0) part(cr, G.cone, GOLD, { p: [x * 1.25, 0.3, z * 1.25], r: [Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35], s: [0.055, 0.6, 0.035], ol: 0.2 });
    else {
      tube(cr, [[x, 0.04, z], [x * 1.25, 0.24, z * 1.25], [x * 1.1, 0.42, z * 1.1], [x * 1.25, 0.52, z * 1.25]], 0.03, 0.012, CORAL, { seg: 12 });
      tube(cr, [[x * 1.2, 0.2, z * 1.2], [x * 1.5, 0.3, z * 1.5], [x * 1.6, 0.4, z * 1.6]], 0.02, 0.008, CORAL, { seg: 8 });
    }
  }
  // two great tentacles rising behind him, curling at the tips
  const curls = [-1, 1].map((s) => {
    const c = new THREE.Group(); c.position.set(s * 0.35, 1.15, -0.2); body.add(c);
    tube(c, [[0, 0, 0], [s * 0.25, 0.25, -0.1], [s * 0.4, 0.62, -0.1], [s * 0.36, 0.92, 0.0], [s * 0.2, 0.98, 0.05], [s * 0.15, 0.85, 0.05]], 0, 0, TEAL, { rf: (t) => 0.12 * (1 - t * 0.85), seg: 36 });
    for (let k = 0; k < 4; k++) part(c, G.ballLo, RED, { p: [s * (0.2 + k * 0.06), 0.2 + k * 0.18, -0.02], s: [0.04, 0.04, 0.04], ol: 0 });
    return c;
  });
  // arms: a tentacle arm gripping the trident, another curling free
  const tri = new THREE.Group(); tri.position.set(-0.4, 0.74, 0.5); tri.rotation.set(0.25, 0.25, -1.25); body.add(tri);
  tube(body, [[-0.3, 1.1, 0.12], [-0.46, 0.92, 0.3], [-0.42, 0.76, 0.48]], 0.09, 0.07, TEAL);
  part(tri, G.cyl, SHAFT, { p: [0, 0.0, 0], s: [0.03, 1.6, 0.03], ol: 0.5 });
  part(tri, G.cyl, GOLD, { p: [0, -0.78, 0], s: [0.045, 0.05, 0.045], ol: 0.3 });
  const head3 = new THREE.Group(); head3.position.set(0, -0.82, 0); head3.rotation.x = Math.PI; tri.add(head3);
  part(head3, new THREE.TorusGeometry(0.12, 0.022, 8, 20, Math.PI), PRONG, { p: [0, 0.1, 0], r: [0, 0, Math.PI], ol: 0.3 });
  for (const x of [-0.12, 0, 0.12]) part(head3, G.cone, PRONG, { p: [x, x ? 0.2 : 0.22, 0], s: [0.03, x ? 0.22 : 0.28, 0.02], ol: 0.25 });
  const free = new THREE.Group(); free.position.set(0.38, 1.18, 0.12); body.add(free);
  tube(free, [[0, 0, 0], [0.2, -0.05, 0.12], [0.3, -0.25, 0.2], [0.24, -0.38, 0.28], [0.16, -0.32, 0.3]], 0, 0, TEAL, { rf: (t) => 0.09 * (1 - t * 0.8), seg: 24 });
  return { root, update(t, moving) {
    body.position.y = Math.sin(t * (moving ? 3.4 : 1.6)) * (moving ? 0.05 : 0.025);
    legs.forEach((tg, i) => { tg.rotation.x = Math.sin(t * (moving ? 4 : 1.8) + i * 0.8) * 0.1; });
    curls.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.5 + i * 2) * 0.12; c.rotation.x = Math.sin(t * 1.2 + i) * 0.08; });
    beard.forEach((b, i) => { b.rotation.x = Math.sin(t * 2.5 + i) * 0.2; });
    free.rotation.z = Math.sin(t * 2) * 0.15;
    tri.position.y = 0.74 + Math.max(0, Math.sin(t * 1.3)) * 0.12; tri.rotation.z = -1.25 + Math.max(0, Math.sin(t * 1.3)) * 0.15;
    blink(t, eyes, 3.8, 0.4);
  } };
};

// ---- 森羅魔王: a towering treant king with branching antlers, glowing green crystals and long clawed limbs ----
L.verdant_tyrant = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BARK = '#a8926e', BARK_D = '#6e5a44', BARK_M = '#8a7456', ANT = '#7a5434', GEM = '#3ec44a', GEM_L = '#b4f4a8';
  const crystals = [];
  const crystal = (par, p, s = 0.06, r = [0, 0, 0]) => { s *= 1.7; part(par, new THREE.OctahedronGeometry(1, 0), '#1e7a2a', { p, s: [s * 0.8, s * 1.12, s * 0.4], r, ol: 0.25 }); const c = part(par, new THREE.OctahedronGeometry(1, 0), GEM, { p: [p[0], p[1], p[2] + 0.012], s: [s * 0.6, s * 0.9, s * 0.42], r, ol: 0 }); crystals.push(c); return c; };
  // legs: thick root legs bent like a beast's, clawed
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.2, 1.0, -0.05); body.add(l);
    tube(l, [[0, 0, 0], [s * 0.2, -0.3, 0.16], [s * 0.26, -0.62, -0.02], [s * 0.28, -0.94, 0.08]], 0.14, 0.07, BARK_M);
    part(l, G.ball, BARK, { p: [s * 0.2, -0.3, 0.18], s: [0.12, 0.12, 0.12], ol: 0.12 });
    crystal(l, [s * 0.2, -0.12, 0.14], 0.05, [0, s * 0.6, 0]);
    claws(l, 3, 0.2, BARK, { p: [s * 0.28, -0.96, 0.14], spread: 0.45, w: 0.03 });
    for (let i = -1; i <= 1; i++) crystals.push(part(l, G.cone, GEM, { p: [s * 0.28 + Math.sin(i * 0.45) * 0.23, -0.96, 0.14 + Math.cos(i * 0.45) * 0.23], r: [Math.PI / 2, 0, -i * 0.45], s: [0.02, 0.05, 0.02], ol: 0, unlit: true }));
    return l;
  });
  // the trunk body, leaning forward, broad bark shoulders
  tube(body, [[0, 0.95, -0.05], [0, 1.3, 0.0], [0, 1.6, 0.08]], 0.16, 0.24, BARK_M, { ol: 0.026 });
  part(body, G.ball, BARK, { p: [0, 1.62, 0.04], s: [0.38, 0.22, 0.25], ol: 0.05 });
  part(body, G.cone, BARK, { p: [0, 1.36, 0.12], r: [Math.PI, 0, 0], s: [0.26, 0.5, 0.18], ol: 0.06 });
  for (let i = 0; i < 4; i++) tube(body, [[-0.18 + i * 0.12, 1.55, 0.36], [-0.2 + i * 0.13, 1.25, 0.32], [-0.16 + i * 0.1, 1.0, 0.28]], 0.016, 0.012, BARK_D, { ol: 0 });
  crystal(body, [0, 1.35, 0.34], 0.07); crystal(body, [-0.3, 1.7, 0.22], 0.08, [0, -0.5, 0.3]); crystal(body, [0.32, 1.72, 0.2], 0.07, [0, 0.5, -0.3]);
  // bark blades sweeping up from the shoulders
  for (const s of [-1, 1]) for (const [x, y, z, h, rz] of [[0.4, 1.75, -0.02, 0.7, -0.6], [0.28, 1.82, -0.12, 0.55, -0.3], [0.5, 1.62, -0.06, 0.5, -1.1], [0.46, 1.4, -0.1, 0.4, -1.4]]) {
    tube(body, [[s * x, y, z], [s * (x + 0.1), y + h * 0.5, z - 0.08], [s * (x + h * Math.sin(-rz) * 0.7), y + h * Math.cos(rz) * 0.9, z - 0.15]], 0.09, 0.008, BARK, { sq: [1, 1, 0.45] });
  }
  // long arms ending in claws
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.46, 1.62, 0.05); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.18, -0.28, 0.05], [s * 0.24, -0.6, 0.2], [s * 0.26, -0.95, 0.3]], 0.1, 0.06, BARK_M);
    part(a, G.ball, BARK, { p: [s * 0.22, -0.5, 0.15], s: [0.08, 0.09, 0.08], ol: 0.15 });
    crystal(a, [s * 0.28, -0.3, 0.1], 0.045, [0, s * 0.8, 0]);
    for (let i = 0; i < 4; i++) { const ang = (i - 1.5) * 0.35; tube(a, [[s * 0.26, -0.95, 0.3], [s * (0.26 + Math.sin(ang) * 0.08), -1.07, 0.36 + Math.cos(ang) * 0.04], [s * (0.26 + Math.sin(ang) * 0.12), -1.17, 0.42]], 0.03, 0.006, BARK, { seg: 10 }); }
    return a;
  });
  // the head: a narrow bark face, fanged grin, glowing eyes, a mane of blades and great antlers
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.97, 0.2); head.scale.setScalar(1.3); body.add(head);
  // a long narrow bark face drawn down to a pointed snout, slanted glowing eyes under bark brows, fangs at the tip
  part(head, headGeo(shape(SHAPE.wedge, SHAPE.snout(1.0))), BARK, { s: [0.13, 0.18, 0.15], ol: 0.07 });
  for (const s of [-1, 1]) { part(head, G.cone, BARK_M, { p: [s * 0.07, 0.07, 0.12], r: [-0.3, s * 0.3, s * -1.05], s: [0.035, 0.16, 0.025], ol: 0.2 }); part(head, G.cone, '#f4f0dc', { p: [s * 0.022, -0.14, 0.2], r: [Math.PI, 0, 0], s: [0.01, 0.035, 0.008], ol: 0.4 }); }
  part(head, G.cyl, '#2a1a10', { p: [0, -0.125, 0.19], r: [0.4, 0, Math.PI / 2], s: [0.008, 0.07, 0.008], ol: 0, unlit: true });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.055, 0.03, 0.14, { w: 0.045, h: 0.016, sclera: GEM_L, iris: GEM, ir: 0.8, slant: 0.55, brow: false }));
  for (const s of [-1, 1]) crystal(head, [s * 0.1, 0.1, 0.1], 0.04, [0, s * 0.5, s * -0.4]);
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.4; tube(head, [[Math.sin(a) * 0.1, 0.06, -0.05], [Math.sin(a) * 0.26, 0.16, -0.18], [Math.sin(a) * 0.4, 0.14 - Math.abs(a) * 0.12, -0.36]], 0.06, 0.006, i % 2 ? BARK : BARK_M, { sq: [1, 0.5, 1], seg: 14 }); }
  const antlers = new THREE.Group(); antlers.position.set(0, 0.12, -0.04); antlers.scale.setScalar(0.8); head.add(antlers);
  for (const s of [-1, 1]) {
    const m = [[s * 0.08, 0, 0], [s * 0.18, 0.2, -0.04], [s * 0.3, 0.42, -0.06], [s * 0.36, 0.62, -0.04]];
    tube(antlers, m, 0.035, 0.012, ANT);
    for (const [t0, dx, dy] of [[0.35, -0.1, 0.18], [0.55, 0.14, 0.12], [0.75, -0.06, 0.16], [0.9, 0.12, 0.08]]) {
      const c = new THREE.CatmullRomCurve3(m.map(V3)), P = c.getPointAt(t0);
      tube(antlers, [[P.x, P.y, P.z], [P.x + s * dx * 0.5, P.y + dy * 0.6, P.z], [P.x + s * dx, P.y + dy, P.z + 0.01]], 0.02, 0.006, ANT, { seg: 8 });
    }
  }
  for (const c of crystals) c.userData.b = c.scale.clone();
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.4) : 0;
    legs[0].rotation.x = s * 0.35; legs[1].rotation.x = -s * 0.35;
    arms[0].rotation.x = -s * 0.35; arms[1].rotation.x = s * 0.35;
    body.position.y = moving ? Math.abs(s) * 0.06 : 0; body.rotation.z = s * 0.04;
    arms[0].rotation.z = moving ? 0 : Math.sin(t * 1.1) * 0.05; arms[1].rotation.z = moving ? 0 : -Math.sin(t * 1.1) * 0.05;
    head.rotation.y = Math.sin(t * 0.6) * 0.15; antlers.rotation.z = Math.sin(t * 1.4) * 0.03;
    for (let i = 0; i < crystals.length; i++) { const c = crystals[i], b = c.userData.b, k = 1 + 0.18 * Math.max(0, Math.sin(t * 3 + i * 1.3)); c.scale.set(b.x * k, b.y * k, b.z * k); }
    blink(t, eyes, 4.2, 0.6);
  } };
};

// ---- 岩山魔王: a walking mountain of boulders with huge stone fists, green crystal eyes and a gold crown ----
L.mountain_lord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const ROCK = '#a08466', ROCK_L = '#c8ae86', ROCK_D = '#76604a', GOLD = '#ecb83a', GEM = '#2eaa3a';
  const rock = (detail = 1) => new THREE.IcosahedronGeometry(1, detail);
  // stumpy legs and boulder feet
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.32, 0.75, 0); body.add(l);
    part(l, rock(), ROCK_D, { p: [0, -0.1, 0], s: [0.2, 0.22, 0.2], ol: 0.08 });
    part(l, rock(), ROCK, { p: [0, -0.42, 0.02], s: [0.18, 0.2, 0.18], ol: 0.08 });
    part(l, rock(), ROCK, { p: [0, -0.64, 0.08], s: [0.22, 0.12, 0.26], ol: 0.08 });
    return l;
  });
  part(body, rock(), ROCK_D, { p: [0, 0.82, 0], s: [0.38, 0.2, 0.3], ol: 0.06 });
  // the great boulder body, which is also its head
  part(body, rock(2), ROCK, { p: [0, 1.4, 0], s: [0.64, 0.58, 0.5], ol: 0.05 });
  for (const [x, y, z, s] of [[-0.25, 1.62, 0.35, 0.18], [0.22, 1.7, 0.33, 0.16], [0.0, 1.32, 0.45, 0.2], [-0.32, 1.25, 0.32, 0.15], [0.33, 1.3, 0.3, 0.16], [0.0, 1.88, 0.2, 0.18], [0.1, 1.05, 0.38, 0.14]]) part(body, rock(), ROCK_L, { p: [x, y, z], r: [x * 3, y, z], s: [s, s * 0.8, s * 0.45], ol: 0.12 });
  for (const [x, y, z, s] of [[-0.4, 1.6, -0.2, 0.2], [0.4, 1.55, -0.25, 0.2], [0, 1.7, -0.35, 0.22], [0, 1.25, -0.4, 0.2]]) part(body, rock(), ROCK_D, { p: [x, y, z], s: [s, s * 0.8, s * 0.5], ol: 0.12 });
  // green crystal eyes, angry
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.22, 1.62, 0.44); e.rotation.set(-0.2, s * 0.4, s * 0.3); body.add(e); eyes.push(e);
    part(e, G.cone, '#e8fff0', { r: [0, 0, s * Math.PI / 2], s: [0.13, 0.28, 0.04], ol: 0.2 });
    part(e, G.cone, GEM, { p: [s * -0.03, -0.015, 0.02], r: [0, 0, s * Math.PI / 2], s: [0.085, 0.18, 0.025], ol: 0, unlit: true });
    part(e, G.cone, ROCK_D, { p: [s * -0.01, 0.12, 0.02], r: [0, 0, s * (Math.PI / 2 + 0.25)], s: [0.04, 0.34, 0.05], ol: 0.2 });
  }
  part(body, G.cyl, ROCK_D, { p: [0, 1.38, 0.5], r: [Math.PI / 2, 0, Math.PI / 2], s: [0.025, 0.24, 0.02], ol: 0 });
  // the gold crown with an orange gem
  const cr = crown(body, { p: [0, 1.98, 0.02], r: 0.22, h: 0.09, n: 5, ph: 0.26, color: GOLD, rx: -0.1 });
  part(cr, G.cone, GOLD, { p: [0, 0.25, 0.2], s: [0.05, 0.4, 0.04], ol: 0.2 });
  const jewel = gem(cr, '#f08a20', [0, 0.06, 0.23], 0.05);
  gem(cr, GEM, [0.12, 0.04, 0.17], 0.03, [0, 0.6, 0]); gem(cr, GEM, [-0.12, 0.04, 0.17], 0.03, [0, -0.6, 0]);
  // boulder shoulders, rock arms and huge stone fists
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.66, 1.5, 0.05); body.add(a);
    part(a, rock(), ROCK, { s: [0.28, 0.26, 0.28], ol: 0.08 });
    part(a, rock(), ROCK_D, { p: [s * 0.08, -0.3, 0.04], s: [0.16, 0.2, 0.16], ol: 0.1 });
    const fist = new THREE.Group(); fist.position.set(s * 0.14, -0.66, 0.12); a.add(fist);
    part(fist, rock(), ROCK, { s: [0.36, 0.33, 0.35], ol: 0.06 });
    for (let i = 0; i < 4; i++) part(fist, rock(), ROCK_L, { p: [(i - 1.5) * 0.15, -0.04, 0.28], s: [0.08, 0.14, 0.1], ol: 0.15 });
    part(fist, rock(), ROCK_L, { p: [s * -0.26, 0.08, 0.2], r: [0, 0, s * 0.6], s: [0.07, 0.12, 0.08], ol: 0.15 });
    return a;
  });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.3) : 0;
    legs[0].rotation.x = s * 0.3; legs[1].rotation.x = -s * 0.3;
    body.rotation.z = s * 0.06; body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 1.2) * 0.01;
    arms[0].rotation.x = -s * 0.35 + (moving ? 0 : Math.sin(t * 1.0) * 0.04); arms[1].rotation.x = s * 0.35;
    const g = 1 + 0.25 * Math.max(0, Math.sin(t * 2.2)); jewel.scale.set(0.05 * g, 0.065 * g, 0.03 * g);
    for (const e of eyes) e.scale.y = ((t + 1.3) % 4.2) < 0.15 ? 0.2 : 1;
  } };
};

// ---- 機械魔王: a round golden robot king with a crown, gauge eyes, steam puffs, gears in its belly and a cannon arm ----
L.iron_emperor = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#e2c264', GOLD_D = '#a8883c', GOLD_L_ = '#f4e2a0', STEEL = '#cfcfc6', STEEL_D = '#8a8a86', DARK = '#3a3640', STEAM = '#f4f4f0';
  // short legs in gold boots
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.25, 0.55, 0); body.add(l);
    part(l, G.cyl, STEEL_D, { p: [0, -0.12, 0], s: [0.08, 0.26, 0.08], ol: 0.25 });
    for (let i = 0; i < 3; i++) part(l, G.cyl, STEEL, { p: [0, -0.04 - i * 0.08, 0], s: [0.1, 0.03, 0.1], ol: 0.3 });
    part(l, G.ball, GOLD, { p: [0, -0.38, 0.06], s: [0.16, 0.13, 0.2], ol: 0.1 });
    part(l, G.cone, STEEL, { p: [0, -0.46, 0.22], r: [Math.PI / 2, 0, 0], s: [0.08, 0.1, 0.05], ol: 0.2 });
    return l;
  });
  // the belly: a steel drum with spinning gears
  part(body, G.cyl, STEEL_D, { p: [0, 0.75, 0], s: [0.42, 0.42, 0.4], ol: 0.05 });
  part(body, G.cyl, STEEL, { p: [0, 0.88, 0], s: [0.46, 0.06, 0.44], ol: 0.06 });
  part(body, G.cyl, STEEL, { p: [0, 0.6, 0], s: [0.44, 0.06, 0.42], ol: 0.06 });
  const gears = [];
  const gearG = (r, n) => { const pts = []; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 0.78; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); } return sslab(pts, 0.03); };
  for (const [x, y, r, n] of [[-0.15, 0.74, 0.12, 9], [0.12, 0.72, 0.09, 7], [0.0, 0.66, 0.06, 6]]) { const gm = part(body, gearG(r, n), GOLD_D, { p: [x, y, 0.42 + r * 0.1], ol: 0.03 }); part(gm, G.cyl, DARK, { p: [0, 0, 0.02], r: [Math.PI / 2, 0, 0], s: [r * 0.3, 0.02, r * 0.3], ol: 0 }); gears.push(gm); }
  // the great dome head-body
  const dome = new THREE.Group(); dome.name = 'head'; dome.position.set(0, 1.3, 0); body.add(dome);
  part(dome, G.ball, GOLD, { s: [0.62, 0.52, 0.56], ol: 0.05 });
  part(dome, G.cyl, STEEL, { p: [0, -0.3, 0], s: [0.6, 0.1, 0.54], ol: 0.05 });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; part(dome, G.ballLo, GOLD_D, { p: [Math.sin(a) * 0.6, -0.25, Math.cos(a) * 0.54], s: [0.025, 0.025, 0.025], ol: 0 }); }
  // gauge eyes with turbine spokes
  const fans = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.25, 0.1, 0.46); e.rotation.set(-0.1, s * 0.45, 0); dome.add(e);
    part(e, G.cyl, STEEL, { r: [Math.PI / 2, 0, 0], s: [0.2, 0.1, 0.2], ol: 0.08 });
    part(e, G.cyl, DARK, { p: [0, 0, 0.052], r: [Math.PI / 2, 0, 0], s: [0.155, 0.01, 0.155], ol: 0, unlit: true });
    const fan = new THREE.Group(); fan.position.z = 0.06; fan.scale.setScalar(1.25); e.add(fan); fans.push(fan);
    for (let k = 0; k < 8; k++) part(fan, new THREE.BoxGeometry(0.015, 0.11, 0.008), STEEL, { p: [Math.sin(k * 0.785) * 0.065, Math.cos(k * 0.785) * 0.065, 0], r: [0, 0, -k * 0.785 + 0.3], ol: 0, unlit: true });
    part(fan, G.cyl, STEEL_D, { p: [0, 0, 0.005], r: [Math.PI / 2, 0, 0], s: [0.03, 0.01, 0.03], ol: 0 });
  }
  // the mouth: a dark grille with an orange glowing eye peeking out, framed by steam puffs like a moustache
  part(dome, G.ball, DARK, { p: [0, -0.2, 0.42], s: [0.2, 0.1, 0.12], ol: 0.12 });
  const glowEye = part(dome, G.ballLo, '#ff8a2a', { p: [0.04, -0.19, 0.53], s: [0.04, 0.03, 0.02], ol: 0, unlit: true });
  const puffs = [];
  for (const [x, y, z, s] of [[-0.3, -0.2, 0.4, 0.14], [-0.16, -0.3, 0.48, 0.12], [0.16, -0.3, 0.48, 0.12], [0.32, -0.2, 0.4, 0.14], [0.0, -0.38, 0.46, 0.12], [-0.42, -0.12, 0.28, 0.11], [0.44, -0.12, 0.28, 0.11]]) puffs.push([part(dome, G.ball, STEAM, { p: [x, y, z], s: [s, s * 0.8, s * 0.8], ol: 0.1 }), s]);
  // the crown with ball-tipped points, and two steam pipes
  const cr = crown(dome, { p: [0, 0.44, -0.02], r: 0.32, h: 0.12, n: 7, ph: 0.26, color: GOLD });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; part(cr, G.ball, GOLD, { p: [Math.sin(a) * 0.3, 0.34, Math.cos(a) * 0.3], s: [0.045, 0.045, 0.045], ol: 0.3 }); }
  part(cr, G.cone, GOLD, { p: [0, 0.3, 0], s: [0.12, 0.34, 0.12], ol: 0.1 });
  part(cr, G.ball, GOLD, { p: [0, 0.5, 0], s: [0.05, 0.05, 0.05], ol: 0.3 });
  for (const s of [-1, 1]) { part(dome, G.cyl, GOLD_D, { p: [s * 0.36, 0.42, -0.12], r: [0, 0, s * -0.35], s: [0.04, 0.24, 0.04], ol: 0.25 }); part(dome, G.cyl, GOLD, { p: [s * 0.41, 0.54, -0.12], r: [0, 0, s * -0.35], s: [0.055, 0.04, 0.055], ol: 0.25 }); }
  const steam = [];
  for (let i = 0; i < 4; i++) steam.push(part(dome, G.ball, STEAM, { s: [0.06, 0.06, 0.06], ol: 0.12 }));
  // the cannon arm (its left, +x) and the small claw arm
  const cannon = new THREE.Group(); cannon.position.set(0.62, 1.0, 0.1); cannon.rotation.set(-0.1, 0.3, 0); body.add(cannon);
  part(cannon, G.ball, STEEL, { s: [0.2, 0.2, 0.2], ol: 0.1 });
  part(cannon, G.cyl, DARK, { p: [0.08, -0.08, 0.18], r: [Math.PI / 2, 0, 0], s: [0.1, 0.3, 0.1], ol: 0.1 });
  part(cannon, G.cyl, GOLD, { p: [0.12, -0.1, 0.55], r: [Math.PI / 2, 0, 0], s: [0.22, 0.6, 0.22], ol: 0.05 });
  for (const z of [0.32, 0.62]) part(cannon, G.cyl, STEEL, { p: [0.12, -0.1, z], r: [Math.PI / 2, 0, 0], s: [0.235, 0.08, 0.235], ol: 0.1 });
  part(cannon, G.cyl, GOLD_D, { p: [0.12, -0.1, 0.9], r: [Math.PI / 2, 0, 0], s: [0.26, 0.12, 0.26], ol: 0.06 });
  part(cannon, G.cyl, DARK, { p: [0.12, -0.1, 0.962], r: [Math.PI / 2, 0, 0], s: [0.17, 0.01, 0.17], ol: 0, unlit: true });
  for (let k = 0; k < 4; k++) part(cannon, new THREE.BoxGeometry(0.03, 0.15, 0.01), GOLD_L_, { p: [0.12 + Math.sin(k * 1.57) * 0.08, -0.1 + Math.cos(k * 1.57) * 0.08, 0.966], r: [0, 0, -k * 1.57], ol: 0, unlit: true });
  part(cannon, G.ball, '#e04a2a', { p: [0.12, -0.1, 0.966], s: [0.05, 0.05, 0.01], ol: 0, unlit: true });
  const claw = new THREE.Group(); claw.position.set(-0.6, 1.08, 0.05); body.add(claw);
  part(claw, G.ball, STEEL, { s: [0.12, 0.12, 0.12], ol: 0.12 });
  part(claw, G.cyl, GOLD_D, { p: [-0.1, -0.18, 0.04], r: [0.2, 0, -0.5], s: [0.06, 0.3, 0.06], ol: 0.2 });
  part(claw, G.ball, GOLD, { p: [-0.18, -0.32, 0.08], s: [0.09, 0.08, 0.09], ol: 0.15 });
  claws(claw, 3, 0.1, STEEL, { p: [-0.2, -0.38, 0.12], r: [0.8, 0, 0], spread: 0.6, w: 0.025 });
  tube(body, [[0.3, 0.75, -0.2], [0.55, 0.55, -0.15], [0.75, 0.7, 0.0], [0.68, 0.9, 0.08]], 0.045, 0.045, DARK);
  body.scale.setScalar(1.08);
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.6, roll: 0.07, bob: 0.05 });
    const s = moving ? Math.sin(t * Math.PI * 1.6) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    gears.forEach((g, i) => { g.rotation.z = t * (i % 2 ? -2 : 2) * (1 + i * 0.4); });
    fans.forEach((f) => { f.rotation.z = t * 3; });
    const rc = (t % 3) < 0.25 ? (0.25 - (t % 3)) * 0.6 : 0; cannon.position.z = 0.1 - rc; cannon.rotation.x = -0.1 - rc * 0.8;
    puffs.forEach(([m, k], i) => { const g = 1 + 0.08 * Math.sin(t * 4 + i); m.scale.set(k * g, k * 0.8 * g, k * 0.8 * g); });
    steam.forEach((m, i) => { const ph = (t * 0.6 + i * 0.25) % 1, sx = i % 2 ? 1 : -1; m.position.set(sx * (0.45 + ph * 0.15), 0.6 + ph * 0.5, -0.12); m.scale.setScalar(0.04 + ph * 0.09); m.visible = ph < 0.9; });
    claw.rotation.x = Math.sin(t * 2) * 0.12;
    glowEye.scale.x = ((t + 0.6) % 3.4) < 0.12 ? 0.004 : 0.04;
  } };
};

// ---- 天嵐魔王: a winged storm king in a tattered teal cloak, a horned mask with orange eyes, tornadoes circling him ----
L.tempest_sovereign = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#3ab0b0', TEAL_D = '#2a7a80', GREY = '#8c9ca2', GREY_L = '#c4ccd0', OR = '#f07a3a', TAN = '#d8b880', MASK = '#ece4c6', DARK = '#283438';
  // legs: armoured with talon feet
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.16, 0.95, 0); body.add(l);
    part(l, G.cap, TEAL_D, { p: [0, -0.22, 0], s: [0.16, 0.24, 0.17], ol: 0.1 });
    part(l, G.cone, TEAL, { p: [0, -0.62, 0.02], r: [Math.PI, 0, 0], s: [0.13, 0.5, 0.14], ol: 0.1 });
    part(l, G.cone, TAN, { p: [0, -0.45, 0.1], r: [1.2, 0, 0], s: [0.04, 0.14, 0.04], ol: 0.2 });
    claws(l, 3, 0.16, GREY_L, { p: [0, -0.88, 0.05], spread: 0.5, w: 0.025 });
    return l;
  });
  // the armoured body: teal plates traced in gold
  part(body, G.ball, TEAL_D, { p: [0, 1.15, 0], s: [0.24, 0.24, 0.2], ol: 0.06 });
  part(body, G.ball, TEAL, { p: [0, 1.45, 0], s: [0.32, 0.3, 0.24], ol: 0.05 });
  for (const s of [-1, 1]) tube(body, [[s * 0.05, 1.62, 0.21], [s * 0.15, 1.42, 0.23], [s * 0.06, 1.2, 0.2], [s * 0.1, 1.0, 0.16]], 0.016, 0.012, TAN, { ol: 0.015 });
  part(body, G.cone, OR, { p: [0, 1.3, 0.22], r: [Math.PI, 0, 0], s: [0.05, 0.12, 0.03], ol: 0.2 });
  // the storm cloak: a tattered mantle round the back and sides
  const cloak = new THREE.Group(); cloak.position.set(0, 1.72, -0.12); body.add(cloak);
  const cloakPts = [[-0.5, 0.05]];
  for (let i = 0; i <= 16; i++) { const u = -1 + i / 8, x = u * 0.9; cloakPts.push([x, -1.35 - (i % 2 ? 0 : 0.22) + Math.abs(u) * 0.35]); }
  cloakPts.push([0.5, 0.05]);
  part(cloak, bent(sslab(smoothShape(cloakPts, 3), 0.035), 0.62), TEAL, { p: [0, 0, -0.26], ol: 0.03 });
  part(cloak, bent(sslab(smoothShape(cloakPts.map(([x, y]) => [x * 0.85, y * 0.82]), 3), 0.03), 0.56), GREY, { p: [0, 0, -0.2], ol: 0.03 });
  // a ragged storm mantle over the shoulders
  const mantlePts = []; for (let i = 0; i <= 14; i++) { const u = -1 + i / 7; mantlePts.push([u * 0.62, -0.38 - (i % 2 ? 0 : 0.14) + Math.abs(u) * 0.1]); }
  part(cloak, bent(sslab(smoothShape([[-0.4, 0.06], ...mantlePts, [0.4, 0.06]], 3), 0.035), 0.3), TEAL_D, { p: [0, -0.02, -0.12], ol: 0.03 });
  // collar spikes and shoulder plates with orange slashes
  for (const s of [-1, 1]) {
    part(body, G.ball, TEAL, { p: [s * 0.36, 1.66, 0], s: [0.18, 0.13, 0.18], ol: 0.08 });
    part(body, G.cone, GREY_L, { p: [s * 0.44, 1.82, -0.04], r: [0, 0, s * -0.5], s: [0.06, 0.28, 0.05], ol: 0.15 });
    part(body, G.cone, OR, { p: [s * 0.36, 1.7, 0.16], r: [0.5, 0, s * -0.8], s: [0.03, 0.14, 0.02], ol: 0.3 });
  }
  // ragged wings rising behind
  const wingPts = smoothShape([[0, 0], [0.2, 0.2], [0.45, 0.48], [0.7, 0.7], [0.66, 0.42], [0.82, 0.38], [0.66, 0.2], [0.78, 0.04], [0.56, 0.0], [0.62, -0.2], [0.4, -0.12], [0.36, -0.36], [0.2, -0.16]], 4);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.25, 1.7, -0.3); body.add(w);
    part(w, sslab(wingPts, 0.04), GREY, { s: [s * 1.5, 1.5, 1], r: [0, 0, 0], ol: 0.03 });
    part(w, sslab(wingPts.map(([x, y]) => [x * 0.72, y * 0.72]), 0.03), TEAL, { p: [0, 0, 0.03], s: [s * 1.5, 1.5, 1], ol: 0 });
    return w;
  });
  // arms in teal with grey talons
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.4, 1.6, 0.04); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.12, -0.22, 0.04], [s * 0.2, -0.45, 0.14], [s * 0.24, -0.62, 0.2]], 0.08, 0.06, TEAL_D);
    part(a, G.cone, TEAL, { p: [s * 0.21, -0.5, 0.16], r: [Math.PI + 0.3, 0, s * -0.3], s: [0.1, 0.24, 0.1], ol: 0.12 });
    claws(a, 4, 0.14, GREY_L, { p: [s * 0.25, -0.66, 0.22], r: [1.0, 0, 0], spread: 0.35, w: 0.022 });
    return a;
  });
  // the horned mask: cream face plate, dark eyes slits with orange glow, crescent horns
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.96, 0.04); head.scale.setScalar(1.3); body.add(head);
  part(head, G.ball, DARK, { s: [0.16, 0.17, 0.16], ol: 0.07 });
  part(head, headGeo(shape(SHAPE.wedge, SHAPE.snout(0.4))), MASK, { p: [0, -0.01, 0.04], s: [0.15, 0.19, 0.14], ol: 0.08 });
  part(head, G.cone, TEAL, { p: [0, 0.1, 0.15], r: [-0.3, 0, 0], s: [0.03, 0.16, 0.02], ol: 0.25 });
  grin(head, { p: [0, -0.1, 0.17], w: 0.06, h: 0.045, curve: 0.02, n: 5, rx: -0.45, tl: 0.8, mouth: DARK, teeth: MASK });
  const eyes = [-1, 1].map((s) => socket(head, s * 0.06, 0.02, 0.15, { w: 0.05, h: 0.026, tilt: 0.55, bone: MASK, glow: OR, gs: 0.6 }));
  for (const s of [-1, 1]) {
    tube(head, [[s * 0.12, 0.08, -0.02], [s * 0.3, 0.2, -0.06], [s * 0.36, 0.42, -0.08], [s * 0.28, 0.6, -0.04]], 0.05, 0.006, TEAL);
    tube(head, [[s * 0.08, 0.14, 0.02], [s * 0.14, 0.3, 0.0], [s * 0.1, 0.44, 0.02]], 0.03, 0.005, OR);
    part(head, G.cone, MASK, { p: [s * 0.15, 0.0, 0.04], r: [0, 0, s * -1.2], s: [0.04, 0.16, 0.03], ol: 0.2 });
  }
  // tornadoes circling round
  const twisters = [];
  // each twister: a spiral of wind winding up and out round a thin grey core
  const helix = []; for (let k = 0; k <= 40; k++) { const u = k / 40, a = u * Math.PI * 7, r = 0.03 + u * 0.2; helix.push([Math.cos(a) * r, u * 0.6, Math.sin(a) * r]); }
  const spin = new THREE.Group(); body.add(spin);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2, tw = new THREE.Group(); tw.position.set(Math.sin(a) * 1.0, 0.05 + i * 0.3, Math.cos(a) * 0.9); spin.add(tw);
    tube(tw, helix, 0, 0, GREY_L, { rf: (t) => 0.012 + t * 0.03, seg: 80, rad: 6, ol: 0.015 });
    part(tw, new THREE.CylinderGeometry(0.12, 0.01, 0.55, 14, 1, true), GREY, { p: [0, 0.3, 0], ol: 0.02 });
    twisters.push(tw);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.7) : 0;
    legs[0].rotation.x = s * 0.35; legs[1].rotation.x = -s * 0.35;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 1.5) * 0.02;
    cloak.rotation.x = 0.08 + Math.sin(t * 2) * 0.07 + (moving ? 0.1 : 0);
    const f = Math.sin(t * 1.8); wings[0].rotation.y = 0.5 + f * 0.25; wings[1].rotation.y = -0.5 - f * 0.25;
    arms[0].rotation.x = -s * 0.3; arms[1].rotation.x = s * 0.3 - (moving ? 0 : 0.2 + Math.sin(t * 1.3) * 0.15);
    spin.rotation.y = t * 0.8; twisters.forEach((tw, i) => { tw.rotation.y = t * 6 + i; });
    blink(t, eyes, 4.4, 1.2);
  } };
};

// ---- 龍魔王: a dragon king standing tall in black-and-gold armour, a red-visored dragon helm, blades, flames all round ----
L.dragon_overlord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#f0c040', GOLD_D = '#b08020', GOLD_L = '#fae38a', BLACK = '#2c2c38', RED = '#e04a2a', OR = '#f27a28', YE = '#ffd640';
  // legs: black under gold greaves, red-orange talons
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.22, 1.0, 0); body.add(l);
    part(l, G.cap, BLACK, { p: [0, -0.2, 0], s: [0.2, 0.22, 0.21], ol: 0.1 });
    part(l, G.cone, GOLD, { p: [0, -0.18, 0.06], r: [Math.PI + 0.15, 0, 0], s: [0.2, 0.42, 0.18], ol: 0.1 });
    part(l, G.cap, BLACK, { p: [0, -0.62, 0], s: [0.15, 0.22, 0.16], ol: 0.1 });
    part(l, G.cone, GOLD, { p: [0, -0.58, 0.06], r: [Math.PI + 0.1, 0, 0], s: [0.16, 0.4, 0.15], ol: 0.1 });
    part(l, G.cone, GOLD_L, { p: [0, -0.4, 0.14], r: [1.2, 0, 0], s: [0.05, 0.16, 0.05], ol: 0.2 });
    part(l, G.ball, BLACK, { p: [0, -0.9, 0.06], s: [0.14, 0.07, 0.16], ol: 0.12 });
    claws(l, 3, 0.18, OR, { p: [0, -0.92, 0.16], spread: 0.5, w: 0.035 });
    return l;
  });
  // black body, gold plated chest and faulds with red tassets
  part(body, G.ball, BLACK, { p: [0, 1.2, 0], s: [0.26, 0.24, 0.21], ol: 0.06 });
  for (const s of [-1, 1]) part(body, sslab([[-0.1, 0], [0.1, 0], [0.08, -0.38], [0, -0.46], [-0.08, -0.38]], 0.03), s > 0 ? RED : GOLD, { p: [s * 0.13, 1.08, 0.2], r: [0.12, s * 0.3, s * 0.12], ol: 0.03 });
  part(body, sslab([[-0.09, 0], [0.09, 0], [0.07, -0.34], [0, -0.42], [-0.07, -0.34]], 0.03), GOLD, { p: [0, 1.08, 0.22], r: [0.1, 0, 0], ol: 0.03 });
  part(body, G.ball, GOLD, { p: [0, 1.48, 0], s: [0.34, 0.3, 0.25], ol: 0.05 });
  part(body, G.cone, GOLD_L, { p: [0, 1.4, 0.18], r: [Math.PI + 0.3, 0, 0], s: [0.18, 0.3, 0.08], ol: 0.1 });
  gem(body, RED, [0, 1.5, 0.27], 0.045);
  // huge flared pauldrons with spikes
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.44, 1.66, 0], s: [0.22, 0.16, 0.22], ol: 0.06 });
    const fin = smoothShape([[0, 0], [0.2, 0.06], [0.42, 0.3], [0.3, 0.1], [0.4, 0.04], [0.18, -0.06]], 4);
    part(body, sslab(fin, 0.04), GOLD_L, { p: [s * 0.5, 1.7, -0.04], r: [0, s * 0.25, 0], s: [s, 1, 1], ol: 0.03 });
    part(body, G.cone, GOLD, { p: [s * 0.4, 1.86, -0.04], r: [0, 0, s * -0.3], s: [0.05, 0.24, 0.05], ol: 0.15 });
  }
  // arms with long golden blades along the forearms
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.48, 1.55, 0.02); body.add(a);
    part(a, G.cap, BLACK, { p: [s * 0.05, -0.2, 0], r: [0, 0, s * 0.2], s: [0.12, 0.15, 0.12], ol: 0.12 });
    part(a, G.cone, GOLD, { p: [s * 0.11, -0.5, 0.04], r: [Math.PI, 0, s * -0.15], s: [0.13, 0.36, 0.13], ol: 0.1 });
    part(a, G.ball, GOLD_D, { p: [s * 0.13, -0.72, 0.06], s: [0.08, 0.08, 0.08], ol: 0.15 });
    claws(a, 3, 0.12, OR, { p: [s * 0.13, -0.76, 0.08], r: [Math.PI / 2 - 0.3, 0, 0], spread: 0.45, w: 0.025 });
    const bladePts = [[0, 0], [0.06, 0.04], [0.08, -0.6], [0.02, -1.0], [-0.02, -0.6]];
    part(a, sslab(bladePts, 0.03), GOLD_L, { p: [s * 0.2, -0.38, 0.0], r: [0, s * Math.PI / 2, s * 0.5], ol: 0.03 });
    return a;
  });
  // the dragon helm: a crested gold head with a red visor and a crown of horns
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.95, 0.05); head.scale.setScalar(1.25); body.add(head);
  part(head, headGeo(shape(SHAPE.wedge, SHAPE.snout(0.7))), GOLD, { s: [0.16, 0.19, 0.17], ol: 0.07 });
  for (const sd of [-1, 1]) part(head, G.cone, GOLD, { p: [sd * 0.12, -0.09, 0.06], r: [0.35, 0, sd * 0.45], s: [0.05, 0.16, 0.04], ol: 0.2 });
  part(head, G.ball, RED, { p: [0, 0.01, 0.12], s: [0.12, 0.08, 0.08], ol: 0.12 });
  for (const sd of [-1, 1]) part(head, G.cone, GOLD_L, { p: [sd * 0.05, 0.08, 0.17], r: [0.3, 0, sd * 0.6], s: [0.025, 0.14, 0.02], ol: 0.3 });
  for (const s of [-1, 1]) {
    const v = new THREE.Group(); v.position.set(s * 0.065, 0.02, 0.198); v.rotation.set(0, s * 0.35, s * 0.4); head.add(v);
    part(v, G.ballLo, INK, { s: [0.07, 0.035, 0.015], ol: 0, unlit: true });
    part(v, G.ballLo, RED, { p: [0, 0, 0.008], s: [0.06, 0.026, 0.012], ol: 0, unlit: true });
  }
  const eyes = [-1, 1].map((s) => part(head, G.ballLo, YE, { p: [s * 0.06, 0.02, 0.212], s: [0.018, 0.014, 0.008], ol: 0, unlit: true }));
  part(head, G.cone, GOLD_L, { p: [0, 0.3, -0.02], s: [0.04, 0.4, 0.04], ol: 0.25 });
  for (const s of [-1, 1]) {
    tube(head, [[s * 0.1, 0.1, -0.02], [s * 0.22, 0.22, -0.1], [s * 0.3, 0.38, -0.2]], 0.035, 0.006, GOLD_L);
    tube(head, [[s * 0.14, 0.0, -0.04], [s * 0.3, 0.06, -0.12], [s * 0.42, 0.16, -0.2]], 0.03, 0.005, GOLD);
  }
  // the black tail with gold bands, and fire all round him
  const tail = new THREE.Group(); tail.position.set(0, 1.0, -0.2); body.add(tail);
  const tailPts = [[0, 0, 0], [0.1, -0.35, -0.25], [0.3, -0.72, -0.4], [0.6, -0.85, -0.3], [0.85, -0.8, -0.05], [0.95, -0.7, 0.18]];
  tube(tail, tailPts, 0.14, 0.03, BLACK, { seg: 40 });
  const tc = new THREE.CatmullRomCurve3(tailPts.map(V3)), P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let i = 1; i < 7; i++) { tc.getPointAt(i / 8, P); tc.getTangentAt(i / 8, T); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13 - i * 0.012, 0.012, 4, 20), flat(GOLD)); ring.position.copy(P); ring.quaternion.setFromUnitVectors(ZAX, T); tail.add(ring); part(tail, G.cone, RED, { p: [P.x, P.y + 0.13 - i * 0.013, P.z], s: [0.035, 0.1, 0.025], ol: 0.25 }); }
  const flames = [];
  for (const [x, y, z, rz, h] of [[-0.62, 1.75, -0.15, 0.7, 0.55], [0.62, 1.75, -0.15, -0.7, 0.6], [-0.7, 1.35, -0.1, 1.1, 0.45], [0.72, 1.4, -0.1, -1.1, 0.5], [-0.25, 2.1, -0.2, 0.4, 0.5], [0.28, 2.12, -0.2, -0.4, 0.5], [-0.6, 0.9, -0.15, 0.6, 0.4], [0.6, 0.85, -0.15, -0.6, 0.42]]) flames.push(flame(body, { p: [x, y, z], h, w: 0.09, bx: -Math.sign(x) * 0.12, r: [-0.3, 0, rz], color: OR, inner: YE }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.6) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 1.4) * 0.012;
    arms[0].rotation.x = -s * 0.3 + (moving ? 0 : Math.sin(t * 1.1) * 0.06); arms[1].rotation.x = s * 0.3;
    tail.rotation.y = Math.sin(t * 1.2) * 0.22;
    flames.forEach((f, i) => { f.scale.y = 1 + 0.25 * Math.sin(t * 10 + i * 1.7); f.rotation.y = Math.sin(t * 5 + i) * 0.2; });
    head.rotation.y = Math.sin(t * 0.7) * 0.08;
    const k = ((t + 2.1) % 4.6) < 0.12 ? 0.003 : 0.014; for (const e of eyes) e.scale.y = k;
  } };
};

// ---- 冰霜女王: an ice queen with a crystal crown, a flowing veil, cold glowing eyes and a gown of ice petals ----
L.frost_empress = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const ICE = '#cfeaf2', ICE_M = '#94c8da', DEEP = '#6e86c8', XTAL = '#a8eeff', GLOW = '#4ef0f0';
  // the gown: a deep blue skirt under two rings of big pointed ice petals that spread out like a star
  const gown = new THREE.Group(); body.add(gown);
  part(gown, new THREE.CylinderGeometry(0.2, 0.5, 0.95, 28), DEEP, { p: [0, 0.55, 0], ol: 0.04 });
  const petal = (w, l) => sslab(smoothShape([[-w, 0], [w, 0], [w * 0.9, -l * 0.6], [0, -l], [-w * 0.9, -l * 0.6]], 3), 0.035);
  const outer = petal(0.22, 0.95), inner = petal(0.16, 0.7);
  const petals = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, pg = new THREE.Group(); pg.position.set(Math.sin(a) * 0.3, 0.92, Math.cos(a) * 0.28); pg.rotation.set(0, a, 0); gown.add(pg);
    part(pg, outer, i % 2 ? DEEP : ICE_M, { r: [-0.62, 0, 0], ol: 0.03 }); petals.push(pg);
    for (const k of [-1, 1]) part(pg, new THREE.OctahedronGeometry(1, 0), XTAL, { p: [k * 0.1, -0.45, 0.32], s: [0.025, 0.05, 0.015], r: [-0.6, 0, 0], ol: 0 });
  }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; const pg = new THREE.Group(); pg.position.set(Math.sin(a) * 0.2, 1.06, Math.cos(a) * 0.18); pg.rotation.set(0, a, 0); gown.add(pg); part(pg, inner, ICE, { r: [-0.4, 0, 0], ol: 0.03 }); }
  gem(gown, XTAL, [0, 1.02, 0.24], 0.06);
  // the bodice and round frosted shoulders
  part(body, G.ball, ICE, { p: [0, 1.25, 0], s: [0.22, 0.28, 0.18], ol: 0.06 });
  part(body, G.cone, ICE_M, { p: [0, 1.15, 0.13], r: [Math.PI + 0.2, 0, 0], s: [0.1, 0.22, 0.04], ol: 0.12 });
  for (const s of [-1, 1]) { part(body, G.ball, ICE, { p: [s * 0.26, 1.45, 0.02], s: [0.15, 0.14, 0.15], ol: 0.08 }); part(body, new THREE.OctahedronGeometry(1, 0), XTAL, { p: [s * 0.34, 1.56, 0.0], r: [0, 0, s * -0.5], s: [0.04, 0.1, 0.03], ol: 0.25 }); }
  // slender arms ending in pointed ice cuffs
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.28, 1.4, 0.02); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.1, -0.22, 0.06], [s * 0.1, -0.42, 0.2]], 0.05, 0.04, ICE);
    part(a, G.cone, ICE_M, { p: [s * 0.1, -0.38, 0.17], r: [Math.PI + 0.7, 0, 0], s: [0.07, 0.16, 0.07], ol: 0.15 });
    part(a, G.ball, ICE, { p: [s * 0.1, -0.47, 0.24], s: [0.05, 0.05, 0.05], ol: 0.2 });
    return a;
  });
  // the head: a pale face with glowing cold eyes and a jagged closed mouth, a veil and a crystal crown
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.72, 0.04); body.add(head);
  const veil = new THREE.Group(); veil.position.set(0, 0.12, -0.06); head.add(veil);
  const vp = [[-0.24, 0.06], [0.24, 0.06]]; for (let i = 0; i <= 12; i++) { const u = 1 - i / 6; vp.push([u * 0.8, -1.25 + (i % 2 ? 0.2 : 0) + Math.abs(u) * 0.3]); }
  vp.splice(2, 0, [0.5, -0.4]); vp.push([-0.5, -0.4]);
  part(veil, bent(sslab(smoothShape(vp, 3), 0.03), 0.75), ICE_M, { p: [0, 0, -0.18], ol: 0.03 });
  part(veil, bent(sslab(smoothShape(vp.map(([x, y]) => [x * 0.86, y * 0.9]), 3), 0.025), 0.7), ICE, { p: [0, -0.02, -0.14], ol: 0 });
  for (const sd of [-1, 1]) part(head, G.ball, ICE_M, { p: [sd * 0.17, -0.08, -0.02], s: [0.08, 0.2, 0.1], ol: 0.1 });
  part(head, G.ball, ICE, { p: [0, 0.04, -0.06], s: [0.22, 0.22, 0.2], ol: 0.06 });
  part(head, headGeo(SHAPE.wedge), '#e6f6fa', { p: [0, -0.02, 0], s: [0.16, 0.21, 0.16], ol: 0.07 });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.065, 0.02, 0.14, { w: 0.055, h: 0.032, sclera: GLOW, iris: '#e8ffff', ir: 0.4, slant: 0.45, browW: 0.09 }));
  const zig = []; for (let i = 0; i <= 6; i++) zig.push(new THREE.Vector3(-0.075 + i * 0.025, -0.1 + (i % 2 ? -0.032 : 0.0), 0.15 - Math.abs(i - 3) * 0.006));
  const zm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(zig, false, 'catmullrom', 0), 24, 0.007, 4), flat(INK)); head.add(zm);
  const cr = new THREE.Group(); cr.position.set(0, 0.16, 0); head.add(cr);
  part(cr, new THREE.CylinderGeometry(0.16, 0.17, 0.06, 20, 1, true), XTAL, { ol: 0.04 });
  for (const [x, h, z, rz] of [[0, 0.46, 0.07, 0], [-0.09, 0.3, 0.08, 0.25], [0.09, 0.3, 0.08, -0.25], [-0.17, 0.22, 0.02, 0.6], [0.17, 0.22, 0.02, -0.6], [0, 0.26, -0.13, 0], [-0.12, 0.2, -0.1, 0.4], [0.12, 0.2, -0.1, -0.4]]) part(cr, new THREE.OctahedronGeometry(1, 0), XTAL, { p: [x, h * 0.45, z], r: [0, 0, rz], s: [0.05, h * 0.55, 0.035], ol: 0.2 });
  const jewel = gem(cr, GLOW, [0, 0.04, 0.17], 0.04);
  // ice shards drifting round her
  const ring = new THREE.Group(); body.add(ring);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; part(ring, new THREE.OctahedronGeometry(1, 0), XTAL, { p: [Math.cos(a) * 0.8, 0.5 + (i % 3) * 0.45, Math.sin(a) * 0.7], r: [a, a, 0], s: [0.04, 0.09, 0.04], ol: 0.3 }); }
  return { root, update(t, moving) {
    body.position.y = Math.sin(t * 1.6) * 0.03; body.rotation.x = moving ? 0.06 : 0;
    gown.rotation.y = moving ? Math.sin(t * 3) * 0.05 : 0;
    petals.forEach((p, i) => { p.rotation.x = Math.sin(t * 2 + i) * (moving ? 0.08 : 0.03); });
    veil.rotation.x = 0.05 + Math.sin(t * 1.7) * 0.06 + (moving ? 0.1 : 0);
    arms[0].rotation.x = Math.sin(t * 1.3) * 0.08; arms[1].rotation.x = -Math.sin(t * 1.3) * 0.08;
    ring.rotation.y = t * 0.5;
    const g = 1 + 0.3 * Math.max(0, Math.sin(t * 2.5)); jewel.scale.set(0.04 * g, 0.052 * g, 0.024 * g);
    blink(t, eyes, 5, 0.9);
  } };
};

// ---- 骸骨魔王: a skeleton king in a jewelled crown, spiked golden pauldrons and a purple robe, with a gem-cluster staff ----
L.bone_tyrant = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BONE = '#f2ecd8', GOLD = '#e8b840', ORANGE = '#e89a3a', PURP = '#8a6aa8', PURP_L = '#b0a0d8', PURP_D = '#5a4070', GLOW = '#6af08a';
  // armoured boots and robe
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.17, 0.75, 0); body.add(l);
    part(l, G.cyl, PURP_D, { p: [0, -0.2, 0], s: [0.09, 0.4, 0.09], ol: 0.2 });
    part(l, G.cone, GOLD, { p: [0, -0.45, 0.02], r: [Math.PI, 0, 0], s: [0.12, 0.42, 0.13], ol: 0.1 });
    part(l, G.cone, GOLD, { p: [0, -0.68, 0.12], r: [1.4, 0, 0], s: [0.08, 0.3, 0.06], ol: 0.12 });
    return l;
  });
  part(body, new THREE.CylinderGeometry(0.26, 0.42, 0.75, 24, 1, true, -2.4, 4.8), PURP, { p: [0, 0.82, -0.02], ol: 0.04 });
  // an orange tabard edged in gold, a belt with a skull buckle
  part(body, sslab([[-0.12, 0], [0.12, 0], [0.12, -0.42], [0, -0.55], [-0.12, -0.42]], 0.03), ORANGE, { p: [0, 1.15, 0.22], r: [0.08, 0, 0], ol: 0.03 });
  part(body, sslab([[-0.07, 0], [0.07, 0], [0.07, -0.3], [0, -0.38], [-0.07, -0.3]], 0.02), GOLD, { p: [0, 1.1, 0.25], r: [0.08, 0, 0], ol: 0 });
  part(body, G.cyl, GOLD, { p: [0, 1.18, 0], s: [0.25, 0.05, 0.22], ol: 0.06 });
  const buckle = new THREE.Group(); buckle.position.set(0, 1.18, 0.23); body.add(buckle);
  part(buckle, G.ball, BONE, { s: [0.06, 0.055, 0.03], ol: 0.2 });
  for (const s of [-1, 1]) part(buckle, G.ballLo, INK, { p: [s * 0.022, 0.005, 0.025], s: [0.014, 0.016, 0.006], ol: 0, unlit: true });
  // the ribcage and spine
  part(body, G.cyl, BONE, { p: [0, 1.38, -0.05], s: [0.04, 0.4, 0.04], ol: 0.3 });
  for (let i = 0; i < 5; i++) part(body, new THREE.TorusGeometry(0.17 - i * 0.012, 0.022, 6, 20, Math.PI * 1.2), BONE, { p: [0, 1.58 - i * 0.075, 0.0], r: [Math.PI / 2, 0, -Math.PI * 0.1], s: [1, 0.85, 1], ol: 0.3 });
  part(body, G.ball, BONE, { p: [0, 1.6, 0.1], s: [0.05, 0.12, 0.03], ol: 0.2 });
  // the purple cape falling from the pauldrons
  const cape = new THREE.Group(); cape.position.set(0, 1.68, -0.2); body.add(cape);
  const capePts = smoothShape([[-0.4, 0], [0.4, 0], [0.7, -0.6], [1.0, -1.3], [0.7, -1.2], [0.45, -1.5], [0.12, -1.32], [-0.18, -1.55], [-0.45, -1.3], [-0.95, -1.42], [-0.7, -0.6]], 4);
  part(cape, bent(sslab(capePts, 0.035), 0.85), PURP, { p: [0, 0, -0.3], ol: 0.03 });
  part(cape, bent(sslab(capePts.map(([x, y]) => [x * 0.92, y * 0.95]), 0.03), 0.8), PURP_L, { p: [0, -0.02, -0.25], ol: 0 });
  // huge spiked orange-gold pauldrons set with gems
  for (const s of [-1, 1]) {
    part(body, G.ball, ORANGE, { p: [s * 0.36, 1.66, 0], s: [0.24, 0.16, 0.24], ol: 0.06 });
    part(body, new THREE.TorusGeometry(0.22, 0.03, 6, 24), GOLD, { p: [s * 0.38, 1.6, 0], r: [Math.PI / 2, s * 0.2, 0], ol: 0.3 });
    part(body, G.cone, GOLD, { p: [s * 0.62, 1.74, -0.02], r: [0, 0, s * -1.25], s: [0.07, 0.36, 0.06], ol: 0.15 });
    part(body, G.cone, GOLD, { p: [s * 0.42, 1.9, -0.06], r: [0, 0, s * -0.35], s: [0.06, 0.3, 0.05], ol: 0.15 });
    gem(body, s > 0 ? '#3ab8a0' : '#d84a6a', [s * 0.4, 1.7, 0.22], 0.04);
  }
  // bony arms; the right holds the gem-cluster staff
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.4, 1.55, 0.02); body.add(a);
    tube(a, [[0, 0, 0], [s * 0.1, -0.25, 0.04], [s * 0.14, -0.5, 0.15]], 0.035, 0.03, BONE);
    part(a, G.cone, PURP_L, { p: [s * 0.08, -0.12, 0.02], r: [Math.PI, 0, s * -0.3], s: [0.1, 0.26, 0.1], ol: 0.12 });
    part(a, G.ball, BONE, { p: [s * 0.15, -0.55, 0.17], s: [0.05, 0.06, 0.05], ol: 0.2 });
    claws(a, 3, 0.1, BONE, { p: [s * 0.15, -0.58, 0.19], r: [Math.PI / 2 - 0.2, 0, 0], spread: 0.5, w: 0.014 });
    return a;
  });
  const staff = new THREE.Group(); staff.position.set(0.56, 1.0, 0.18); body.add(staff);
  part(staff, G.cyl, '#7a5034', { p: [0, 0.05, 0], s: [0.03, 1.9, 0.03], ol: 0.5 });
  const top = new THREE.Group(); top.position.set(0, 1.08, 0); staff.add(top);
  part(top, new THREE.TorusGeometry(0.17, 0.035, 8, 24), GOLD, { p: [0, 0.12, 0], ol: 0.3 });
  for (const s of [-1, 1]) part(top, G.cone, GOLD, { p: [s * 0.2, 0.2, 0], r: [0, 0, s * -0.6], s: [0.03, 0.14, 0.03], ol: 0.3 });
  part(top, G.cone, GOLD, { p: [0, 0.3, 0], s: [0.03, 0.12, 0.03], ol: 0.3 });
  const jewels = [];
  const gc = ['#d83a3a', '#3a6ad8', '#3ac85a', '#a04ad8', '#f0a030', '#3ac8c8', '#e85aa8'];
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? 0.1 + (i % 2) * 0.04 : 0; jewels.push(part(top, G.ball, gc[i % 7], { p: [Math.cos(a) * r, 0.2 + Math.sin(a) * r * 0.8, Math.sin(a) * r * 0.4 + 0.04], s: [0.065, 0.065, 0.065], ol: 0.2 })); }
  // the skull: grinning, green eyes, a jewelled crown
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.92, 0.04); head.scale.setScalar(1.15); body.add(head);
  // the skull: sunken sockets with green fire, cheekbones, a big square grin
  const sk = skull(head, { color: BONE, glow: GLOW, r: 0.17, tilt: 0.45, jawW: 0.6, teeth: 7 });
  const eyes = sk.eyes;
  crown(head, { p: [0, 0.16, -0.01], r: 0.15, h: 0.08, n: 5, ph: 0.15, color: GOLD, gems: ['#d83a3a', '#3ab8a0', '#3a6ad8'], rx: -0.12 });
  part(head, G.ball, '#a82a3a', { p: [0, 0.2, -0.01], s: [0.13, 0.05, 0.13], ol: 0 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.6) : 0;
    legs[0].rotation.x = s * 0.35; legs[1].rotation.x = -s * 0.35;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    cape.rotation.x = 0.06 + Math.sin(t * 1.8) * 0.06 + (moving ? 0.12 : 0);
    const lift = Math.max(0, Math.sin(t * 1.2)); staff.position.y = 1.0 + lift * 0.12; arms[1].rotation.x = -lift * 0.2; arms[0].rotation.x = -s * 0.3;
    jewels.forEach((j, i) => { const g = 1 + 0.25 * Math.max(0, Math.sin(t * 3 + i * 0.9)); j.scale.set(0.065 * g, 0.065 * g, 0.065 * g); });
    head.rotation.z = Math.sin(t * 1.1) * 0.05;
    const k = ((t + 0.4) % 4) < 0.12 ? 0.2 : 1; for (const e of eyes) e.scale.y = k;
  } };
};

// ---- 幻影魔王: a masked phantom king with a horned gold helm, a long teal cape and violet armour, floating in purple mist ----
L.phantom_lord = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#3aa8a0', TEAL_D = '#2a7a78', PURP = '#7a4ab0', PURP_D = '#3a2a5a', GOLD = '#d8b050', BRONZE = '#8a6a40', MIST = '#b080e0', MASK = '#f0ece0';
  const fly = new THREE.Group(); fly.position.y = 0.25; body.add(fly);
  // legs tapering to pointed boots, hanging as he floats
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.15, 0.95, 0); fly.add(l);
    part(l, G.cap, PURP_D, { p: [0, -0.2, 0], s: [0.15, 0.22, 0.16], ol: 0.1 });
    part(l, G.cone, PURP, { p: [0, -0.6, 0.02], r: [Math.PI, 0, 0], s: [0.12, 0.5, 0.13], ol: 0.1 });
    part(l, G.ball, BRONZE, { p: [0, -0.4, 0.08], s: [0.07, 0.06, 0.05], ol: 0.2 });
    gem(l, TEAL, [0, -0.5, 0.11], 0.03);
    return l;
  });
  // armour: violet plates traced in gold
  part(fly, G.ball, PURP_D, { p: [0, 1.12, 0], s: [0.24, 0.22, 0.19], ol: 0.06 });
  part(fly, G.ball, PURP, { p: [0, 1.42, 0], s: [0.25, 0.3, 0.2], ol: 0.05 });
  part(fly, G.ball, TEAL, { p: [0, 1.45, 0.1], s: [0.15, 0.2, 0.12], ol: 0.1 });
  for (const s of [-1, 1]) tube(fly, [[s * 0.03, 1.62, 0.22], [s * 0.15, 1.45, 0.23], [s * 0.05, 1.25, 0.2], [s * 0.12, 1.05, 0.15]], 0.016, 0.012, GOLD, { ol: 0.015 });
  part(fly, G.cone, GOLD, { p: [0, 1.2, 0.2], r: [Math.PI, 0, 0], s: [0.06, 0.16, 0.03], ol: 0.2 });
  // the long teal cape, sweeping wide
  const cape = new THREE.Group(); cape.position.set(0, 1.7, -0.18); fly.add(cape);
  const capePts = smoothShape([[-0.4, 0], [0.4, 0], [0.75, -0.5], [1.1, -1.35], [0.7, -1.2], [0.45, -1.55], [0.12, -1.38], [-0.15, -1.6], [-0.48, -1.35], [-0.95, -1.45], [-0.72, -0.5]], 4);
  part(cape, bent(sslab(capePts, 0.035), 0.8), TEAL, { p: [0, 0, -0.3], ol: 0.03 });
  part(cape, bent(sslab(capePts.map(([x, y]) => [x * 0.9, y * 0.93]), 0.03), 0.75), PURP_D, { p: [0, -0.02, -0.25], ol: 0 });
  // great swept gold pauldrons
  for (const s of [-1, 1]) {
    part(fly, G.ball, GOLD, { p: [s * 0.38, 1.66, 0], s: [0.2, 0.14, 0.2], ol: 0.06 });
    const fin = smoothShape([[0, 0], [0.25, 0.05], [0.55, 0.22], [0.36, 0.06], [0.42, -0.02], [0.2, -0.06]], 4);
    part(fly, sslab(fin, 0.04), GOLD, { p: [s * 0.42, 1.72, -0.02], r: [0, s * 0.2, 0], s: [s, 1, 1], ol: 0.03 });
    part(fly, G.cone, BRONZE, { p: [s * 0.36, 1.86, -0.08], r: [0, 0, s * -0.4], s: [0.05, 0.26, 0.05], ol: 0.15 });
  }
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.42, 1.55, 0.02); fly.add(a);
    part(a, G.cap, PURP_D, { p: [s * 0.05, -0.2, 0], r: [0, 0, s * 0.2], s: [0.11, 0.15, 0.11], ol: 0.12 });
    part(a, G.cone, PURP, { p: [s * 0.1, -0.5, 0.05], r: [Math.PI, 0, s * -0.15], s: [0.11, 0.34, 0.11], ol: 0.1 });
    part(a, G.cone, GOLD, { p: [s * 0.18, -0.42, 0.0], r: [0, 0, s * -1.2], s: [0.03, 0.14, 0.03], ol: 0.2 });
    claws(a, 3, 0.12, PURP_D, { p: [s * 0.12, -0.72, 0.08], r: [Math.PI / 2 - 0.3, 0, 0], spread: 0.45, w: 0.022 });
    return a;
  });
  // the head: a horned gold helm round a pale skull-mask with glowing eyes, teal hair streaming back
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.9, 0.04); fly.add(head);
  part(head, G.ball, PURP_D, { s: [0.15, 0.16, 0.15], ol: 0.07 });
  tube(head, [[0, 0.08, -0.08], [0.06, 0.04, -0.28], [0.12, -0.12, -0.42]], 0.08, 0.01, TEAL, { sq: [1, 0.5, 1] });
  // a narrow skull-mask: slanted sunken eye holes with a pink glow, a long jaw of thin teeth
  part(head, headGeo(shape(SHAPE.skull, SHAPE.wedge)), MASK, { p: [0, -0.03, 0.06], s: [0.1, 0.15, 0.1], ol: 0.1 });
  const eyes = [-1, 1].map((s) => socket(head, s * 0.04, 0.0, 0.14, { w: 0.035, h: 0.02, tilt: 0.55, bone: MASK, glow: '#ff60d0', gs: 0.6 }));
  grin(head, { p: [0, -0.1, 0.15], w: 0.04, h: 0.04, curve: 0.01, n: 5, block: true, rx: -0.3 });
  part(head, G.cone, GOLD, { p: [0, 0.1, 0.05], r: [0.25, 0, 0], s: [0.15, 0.22, 0.12], ol: 0.1 });
  gem(head, '#ff60d0', [0, 0.1, 0.16], 0.025);
  for (const s of [-1, 1]) {
    tube(head, [[s * 0.1, 0.08, 0], [s * 0.2, 0.25, -0.05], [s * 0.22, 0.48, -0.1], [s * 0.16, 0.62, -0.12]], 0.04, 0.006, GOLD);
    part(head, G.cone, BRONZE, { p: [s * 0.16, -0.04, 0.02], r: [0, 0, s * -1.2], s: [0.035, 0.16, 0.03], ol: 0.2 });
  }
  // purple mist swirling round him: tongues of violet smoke and two thin trailing ribbons
  const mist = new THREE.Group(); mist.position.y = 0.14; body.add(mist);
  const wisps = [];
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + 0.3, r = 0.62 + (i % 3) * 0.12, y = ((i * 5) % 13) / 13 * 1.6;
    if (Math.sin(a) > 0.8 && y > 0.4) continue;
    const w = flame(mist, { p: [Math.cos(a) * r, y, Math.sin(a) * r], h: 0.7 + (i % 3) * 0.18, w: 0.17, bx: 0.14, r: [0, -a, -0.45], color: MIST, inner: '#d8b8f4', fz: 0.22 });
    w.rotation.order = 'YXZ'; wisps.push(w);
  }
  return { root, update(t, moving) {
    fly.position.y = 0.25 + Math.sin(t * 1.6) * 0.06; fly.rotation.x = moving ? 0.1 : 0;
    legs[0].rotation.x = 0.1 + Math.sin(t * 1.6) * 0.06; legs[1].rotation.x = 0.1 - Math.sin(t * 1.6) * 0.06;
    cape.rotation.x = 0.1 + Math.sin(t * 1.5) * 0.08 + (moving ? 0.15 : 0);
    arms[0].rotation.x = Math.sin(t * 1.2) * 0.1; arms[1].rotation.x = -Math.sin(t * 1.2) * 0.1;
    mist.rotation.y = t * 0.5; wisps.forEach((w, i) => { w.scale.y = 1 + 0.2 * Math.sin(t * 4 + i * 1.3); });
    const k = ((t + 1.7) % 4.4) < 0.12 ? 0.2 : 1; for (const e of eyes) e.scale.y = k;
  } };
};

export default L;
