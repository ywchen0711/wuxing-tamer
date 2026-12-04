// The nature family in cartoon 3D, built from the paintings in the hero style (cut/<id>.png).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab as rawSlab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- helpers ----
const V = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
// the kit's slab with welded vertices (smooth normals, an unbroken outline); bend curves it back around the y axis
function slab(points, depth = 0.05, bend = 0) {
  let g = rawSlab(points, depth); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  if (bend) { const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, pa.getZ(i) - bend * x * x); } }
  g.computeVertexNormals(); return g;
}
// a tube along points, its thickness shaped by f(u)
function ttube(parent, pts, r, color, f = () => 1, { seg = 24, rs = 10, ol = 0.02, unlit = false } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V));
  const g = new THREE.TubeGeometry(curve, seg, r, rs, false);
  const pa = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c); const k = f(i / seg);
    for (let j = 0; j <= rs; j++) { const n = i * (rs + 1) + j; v.fromBufferAttribute(pa, n).sub(c).multiplyScalar(k).add(c); pa.setXYZ(n, v.x, v.y, v.z); }
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, unlit ? flat(color) : toon(color)); m.castShadow = !unlit;
  if (ol) outline(m, ol);
  parent.add(m); return m;
}
// a cone from base along dir
function spike(parent, base, dir, len, rad, color, ol = 0.3) {
  const d = V(dir).normalize();
  const m = part(parent, G.cone, color, { p: [base[0] + d.x * len / 2, base[1] + d.y * len / 2, base[2] + d.z * len / 2], s: [rad, len, rad], ol });
  m.quaternion.setFromUnitVectors(UP, d); return m;
}
// a point on an ellipsoid (az 0 = front, el 0 = equator) and its normal
function ell(c, [sx, sy, sz], az, el) {
  const x = sx * Math.cos(el) * Math.sin(az), y = sy * Math.sin(el), z = sz * Math.cos(el) * Math.cos(az);
  return { p: [c[0] + x, c[1] + y, c[2] + z], n: new THREE.Vector3(x / sx / sx, y / sy / sy, z / sz / sz).normalize() };
}
// the same, with the poles front and back (phi 0 = front tip, psi 0 = top)
function ellZ(c, [sx, sy, sz], phi, psi) {
  const x = sx * Math.sin(phi) * Math.sin(psi), y = sy * Math.sin(phi) * Math.cos(psi), z = sz * Math.cos(phi);
  return { p: [c[0] + x, c[1] + y, c[2] + z], n: new THREE.Vector3(x / sx / sx, y / sy / sy, z / sz / sz).normalize() };
}
// turn obj so its +z is n and its +y leans toward up
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3();
function orient(obj, n, up = UP) {
  _y.copy(up).addScaledVector(n, -n.dot(up)).normalize(); _x.crossVectors(_y, n);
  _m.makeBasis(_x, _y, n); obj.quaternion.setFromRotationMatrix(_m); return obj;
}
// a pointed leaf, base at the origin, tip at (0, len)
function leafPts(w = 0.2, len = 1, n = 9, bulge = 0.9) {
  const R = [], L = [];
  for (let i = 0; i <= n; i++) { const t = i / n, x = w * Math.pow(Math.sin(Math.PI * t), bulge) * (1 - 0.35 * t); R.push([x, t * len]); }
  for (let i = n - 1; i > 0; i--) { const t = i / n, x = w * Math.pow(Math.sin(Math.PI * t), bulge) * (1 - 0.35 * t); L.push([-x, t * len]); }
  return R.concat(L);
}
const qb = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];
// a sharp almond eye (side +1 = the eye on +x, its inner corner toward the middle), a brow above; returns the lid to blink
function sharpEye(parent, x, y, z, r, side, { iris = null, white = '#ffffff', pupil = INK, ry = 0, rz = 0, h = 1, slit = false, tilt = 0.2, brow = INK, browUp = 0, pr = 1 } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz); parent.add(g);
  const lid = new THREE.Group(); g.add(lid);
  const inner = [-r, -tilt * r], outer = [r, tilt * r], ct = [0.25 * r, 0.95 * r * h], cb = [-0.1 * r, -0.8 * r * h], pts = [];
  for (let i = 0; i < 10; i++) pts.push(qb(inner, ct, outer, i / 10));
  for (let i = 0; i < 10; i++) pts.push(qb(outer, cb, inner, i / 10));
  const w = part(lid, fslab(pts.map(([a, b]) => [a * side, b]), 0.02), white, { ol: 0, unlit: true }); outline(w, 0.012);
  const px = -0.1 * r * side;
  if (iris) part(lid, G.ballLo, iris, { p: [px, 0, 0.03], s: [0.34 * r * pr, 0.36 * r * h * pr, 0.01], ol: 0, unlit: true });
  part(lid, G.ballLo, pupil, { p: [px, 0, 0.036], s: slit ? [0.08 * r, 0.34 * r * h, 0.01] : [0.2 * r * pr, 0.26 * r * h * pr, 0.01], ol: 0, unlit: true });
  part(lid, G.ballLo, '#ffffff', { p: [px - 0.1 * r, 0.1 * r * h, 0.042], s: [0.07 * r, 0.07 * r, 0.005], ol: 0, unlit: true });
  if (brow) part(g, fslab([[-1.2, 0.3], [0.95, 0.72], [1.1, 0.98], [-1.05, 0.66]].map(([a, b]) => [a * r * side, (b + browUp) * r]), 0.02), brow, { p: [0, 0, 0.01], ol: 0, unlit: true });
  return lid;
}
// a grin: a crescent of teeth (lines between), or with zig a dark mouth with white fangs top and bottom
function grin(parent, [x, y, z], w, h, { n = 6, zig = false, rx = 0, ry = 0, bend = 0, teeth = '#ffffff', mouth = '#3a1418', mid = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); parent.add(g);
  const top = (u) => 0.25 * h - 0.3 * h * (1 - u * u), bot = (u) => 0.25 * h - h * (1 - u * u), K = 16, pts = [];
  for (let i = 0; i <= K; i++) { const u = -1 + 2 * i / K; pts.push([u * w, top(u)]); }
  for (let i = K - 1; i >= 1; i--) { const u = -1 + 2 * i / K; pts.push([u * w, bot(u)]); }
  const m = part(g, fslab(pts, 0.02, bend), zig ? mouth : teeth, { ol: 0, unlit: true }); outline(m, 0.012);
  const zf = (xx) => 0.03 - bend * xx * xx;
  if (zig) {
    for (let i = 0; i < n; i++) {
      const u0 = -1 + 2 * i / n, u1 = -1 + 2 * (i + 1) / n, um = (u0 + u1) / 2;
      const a = [u0 * w, top(u0)], b = [u1 * w, top(u1)], c = [um * w, top(um) + (bot(um) - top(um)) * 0.62];
      part(g, fslab([a, c, b], 0.01), teeth, { p: [0, 0, zf(um * w)], ol: 0, unlit: true });
      if (i > 0) { const ua = -1 + 2 * (i - 0.5) / n, ub = -1 + 2 * (i + 0.5) / n; part(g, fslab([[ua * w, bot(ua)], [ub * w, bot(ub)], [u0 * w, bot(u0) + (top(u0) - bot(u0)) * 0.55]], 0.01), teeth, { p: [0, 0, zf(u0 * w)], ol: 0, unlit: true }); }
    }
  } else {
    for (let i = 1; i < n; i++) { const u = -1 + 2 * i / n, a = top(u), b = bot(u); part(g, G.cyl, INK, { p: [u * w, (a + b) / 2, zf(u * w)], s: [0.008, a - b, 0.004], ol: 0, unlit: true }); }
    if (mid) ttube(g, Array.from({ length: 9 }, (_, i) => { const u = -0.92 + 1.84 * i / 8; return [u * w, (top(u) + bot(u)) / 2, zf(u * w) + 0.002]; }), 0.007, INK, () => 1, { ol: 0, unlit: true, rs: 5 });
  }
  return g;
}
const FLAME = smoothShape([[-0.22, 0.05], [0, -0.06], [0.22, 0.05], [0.26, 0.32], [0.12, 0.55], [0.17, 0.8], [0, 1.05], [-0.06, 0.72], [-0.2, 0.52], [-0.26, 0.28]], 6);
const FLAME_G = slab(FLAME, 0.05), FLAME_MID = slab(FLAME, 0.1), FLAME_IN = slab(FLAME, 0.15);
// a three-tone flame from crossed slabs (reads from the front and the side)
function flame(parent, [x, y, z], s, { outer = '#d9442c', mid = '#f08a2a', inner = '#f6c94a', ry = 0, rz = 0, cross = true } = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, ry, rz); g.scale.setScalar(s); parent.add(g);
  for (const a of cross ? [0, Math.PI / 2] : [0]) {
    const k = new THREE.Group(); k.rotation.y = a; g.add(k);
    part(k, FLAME_G, outer, { ol: 0.03 });
    part(k, FLAME_MID, mid, { p: [0, 0.03, 0], s: [0.7, 0.72, 1], ol: 0 });
    part(k, FLAME_IN, inner, { p: [0, 0.03, 0], s: [0.4, 0.45, 1], ol: 0 });
  }
  return g;
}
const front = (sx, sy, sz, x, y) => sz * Math.sqrt(Math.max(0, 1 - (x / sx) ** 2 - (y / sy) ** 2));
function lumpy(detail, amp, sx, sy, sz, f = 4) {
  const g = new THREE.IcosahedronGeometry(1, detail), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const k = 1 + amp * Math.sin(v.x * f + v.y * 3) * Math.cos(v.z * (f + 1) + v.y); v.multiplyScalar(k); pa.setXYZ(i, v.x * sx, v.y * sy, v.z * sz); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); const m = mergeVertices(g); m.computeVertexNormals(); return m;
}
function lathe(pts, seg = 36) { return new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), seg); }

// merge the meshes of a scratch group (built with ol 0) into one mesh per material, each with one outline
function bake(parent, tmp, ol = 0.024) {
  tmp.updateMatrixWorld(true);
  const by = new Map();
  tmp.traverse((o) => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.clone() : mergeVertices(o.geometry.clone()); g.applyMatrix4(o.matrixWorld); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); });
  for (const [mat, list] of by) { const m = new THREE.Mesh(mergeGeometries(list), mat); m.castShadow = true; if (ol) outline(m, ol); parent.add(m); }
}

// ---- the face kit: heads from shaped geometry (not balls), so each face follows its painting ----
// a thin extruded shape with a fine bevel (the kit's bevel is too fat for small face parts)
function fslab(points, depth = 0.02, bend = 0, bev = Math.min(0.006, depth * 0.3)) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5);
  if (bend) { const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i); pa.setZ(i, pa.getZ(i) - bend * x * x); } }
  g.computeVertexNormals();
  return g;
}
const c01 = (v) => Math.max(0, Math.min(1, v));
// a skull: an ellipsoid (half sizes w, h, d) reshaped: top flattened, jaw pinched, cheeks puffed, a brow ridge pushed out,
// the back stretched, and a muzzle drawn forward out of the front (len; tip width mw and height mh as fractions;
// drop lowers the tip; pow sets how late the taper starts; z0 where it starts; flatNose flattens the muzzle's top)
function skullDef({ w = 0.15, h = 0.14, d = 0.15, top = 1, under = 1, pinch = 0, cheek = 0, cheekY = -0.25, brow = 0, browY = 0.38, back = 1, len = 0, mw = 0.6, mh = 0.6, drop = 0, pow = 1.6, z0 = 0, flatNose = 0, wide = 0 } = {}) {
  return (x, y, z, out) => {
    let X = x * w, Y = y * h, Z = z * d;
    if (z < 0) Z *= back;
    if (y > 0) Y *= top; else Y *= under;
    if (y < 0) X *= 1 - pinch * -y;
    if (cheek) X *= 1 + cheek * Math.exp(-((y - cheekY) ** 2) / 0.06) * c01(1 - Math.abs(z) * 0.8);
    if (wide) X *= 1 + wide * c01(z);
    if (brow) Z += brow * Math.exp(-((y - browY) ** 2) / 0.02) * c01(z * 1.4) * (0.6 + 0.4 * Math.cos(x * 2.2));
    if (len) {
      const t = c01((z - z0) / (1 - z0)), s = Math.pow(t, pow);
      Z += len * s; X *= 1 + (mw - 1) * s;
      Y = Y * (1 + (mh - 1) * s) * (y > 0 ? 1 - flatNose * s : 1) - drop * s;
    }
    return out.set(X, Y, Z);
  };
}
// paint (optional) colours it by place: paint(X, Y, Z, x, y, z) returns a colour, given the shaped point and the unit-sphere point
function skullGeo(o, ws = 48, hs = 36, paint = null) {
  const def = typeof o === 'function' ? o : skullDef(o), g = new THREE.SphereGeometry(1, ws, hs), pa = g.attributes.position, v = new THREE.Vector3();
  if (paint) {
    const col = new Float32Array(pa.count * 3), c = new THREE.Color();
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i); def(x, y, z, v); c.set(paint(v.x, v.y, v.z, x, y, z)); col.set([c.r, c.g, c.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  for (let i = 0; i < pa.count; i++) { def(pa.getX(i), pa.getY(i), pa.getZ(i), v); pa.setXYZ(i, v.x, v.y, v.z); }
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); m.userData.def = def; return m;
}
// a point on a shaped skull (az 0 = straight ahead, + toward +x; el 0 = level) lifted along its outward normal
function onSkull(def, az, el, lift = 0) {
  const P = (a, e) => def(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a), new THREE.Vector3());
  const p = P(az, el), da = P(az + 1e-3, el).sub(p), de = P(az, el + 1e-3).sub(p);
  const n = new THREE.Vector3().crossVectors(da, de).normalize();
  return { p: p.addScaledVector(n, lift).toArray(), n };
}
// the point on the front of a shaped skull seen at (x, y) from straight ahead, lifted along its normal
function onFace(def, x, y, lift = 0) {
  const v = new THREE.Vector3(); let best = 1e9, ba = 0, be = 0, bz = -1e9, ca = null, ce = 0;
  for (let a = -1.5; a <= 1.5; a += 0.03) for (let e = -1.45; e <= 1.45; e += 0.03) {
    def(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a), v); const d = (v.x - x) ** 2 + (v.y - y) ** 2;
    if (d < best) { best = d; ba = a; be = e; }
    if (d < 1e-4 && v.z > bz) { bz = v.z; ca = a; ce = e; }   // of the near hits, the frontmost
  }
  if (ca !== null) { ba = ca; be = ce; }
  const a0 = ba, e0 = be; best = 1e9;
  for (let a = a0 - 0.03; a <= a0 + 0.03; a += 0.003) for (let e = e0 - 0.03; e <= e0 + 0.03; e += 0.003) {
    def(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a), v); const d = (v.x - x) ** 2 + (v.y - y) ** 2;
    if (d < best) { best = d; ba = a; be = e; }
  }
  return onSkull(def, ba, be, lift);
}
// a shaped skull as a part; returns the mesh (its geometry carries def for placing features)
let _vcMat = null;
function skull(parent, o, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], ol = 0.06, paint = null, seg = paint ? [72, 54] : [48, 36] } = {}) {
  const m = part(parent, skullGeo(o, seg[0], seg[1], paint), color, { p, r, s, ol });
  if (paint) { if (!_vcMat) { _vcMat = toon('#ffffff').clone(); _vcMat.vertexColors = true; } m.material = _vcMat; }
  return m;
}
// a line drawn on the face (a closed mouth, a lip line) at height el (seen from the front), x from -a to +a; bow lifts the corners
function lineOn(parent, def, el, a, { r = 0.006, color = INK, lift = 0.003, bow = 0, n = 13, az0 = 0 } = {}) {
  const pts = [];
  for (let i = 0; i < n; i++) { const u = -1 + 2 * i / (n - 1); pts.push(onFace(def, az0 + u * a, el + bow * u * u, lift).p); }
  return ttube(parent, pts, r, color, (u) => 0.5 + 0.5 * Math.sin(Math.PI * u), { ol: 0, unlit: true, rs: 6 });
}
// a heavy brow: a tapered wedge, thick at the inner end, laid on the face where it is seen at (side * az, el) from the front;
// ang tilts it (+ = inner end down: angry), len and th its size, depth how far it stands out
const _bq = new THREE.Quaternion();
function browOn(parent, def, side, az, el, { len = 0.08, th = 0.025, ang = 0.35, color = INK, depth = 0.03, lift = 0.004, arch = 0.2, unlit = false, fwd = 0.6 } = {}) {
  const q = onFace(def, side * az, el, lift), pts = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8, x = (u - 0.5) * len * side, y = arch * len * Math.sin(Math.PI * u) * 0.5 + th * 0.5 * (1 - 0.7 * u); pts.push([x, y]); }
  for (let i = 8; i >= 0; i--) { const u = i / 8, x = (u - 0.5) * len * side, y = arch * len * Math.sin(Math.PI * u) * 0.5 - th * 0.5 * (1 - 0.7 * u); pts.push([x, y]); }
  const m = part(parent, fslab(pts, depth), color, { p: q.p, ol: unlit ? 0 : 0.03, unlit });
  orient(m, q.n.add(new THREE.Vector3(0, 0, fwd)).normalize()); m.rotateZ(side * ang);
  if (unlit) outline(m, 0.012);
  return m;
}
// an ear outline: widest at the rounded base, tapering to a point at (0, h); round 0 = straight sides, 1 = full
function earPts(w, h, round = 0.5, n = 10) {
  const xr = (t) => w * (1 - t) * (1 + round * 0.8 * Math.sin(Math.PI * t) * (1 - 0.3 * t)), pts = [];
  for (let i = 0; i <= n; i++) pts.push([xr(i / n), h * i / n]);
  for (let i = n - 1; i >= 0; i--) pts.push([-xr(i / n), h * i / n]);
  return pts.concat([[-w * 0.6, -w * 0.25], [0, -w * 0.35], [w * 0.6, -w * 0.25]]);
}
// a pointed ear: a thick slab with an inner colour, base at its origin, tip up; returns the group
function earSlab(parent, at, { w = 0.08, h = 0.18, color, inner = null, depth = 0.035, round = 0.9, rx = 0, ry = 0, rz = 0, tipC = null, ol = 0.03, leaf = false } = {}) {
  const g = new THREE.Group(); g.position.set(...at); g.rotation.set(rx, ry, rz, 'YXZ'); parent.add(g);
  const sh = leaf ? (a, b) => leafPts(a, b, 10, 0.6) : (a, b) => earPts(a, b, round);
  part(g, fslab(sh(w, h), depth), color, { ol });
  if (inner) part(g, fslab(sh(w * 0.58, h * 0.78), depth * 0.5), inner, { p: [0, h * 0.06, depth * 0.45], ol: 0 });
  if (tipC) part(g, fslab(earPts(w * 0.3, h * 0.3, round).map(([x, y]) => [x, y + h * 0.7]), depth * 1.2), tipC, { p: [0, 0, 0], ol: 0 });
  return g;
}
// a row of teeth (cones) between two points on a jaw, pointing along dir
function teethRow(parent, a, b, n, dir, len, rad, color = '#ffffff', { fangs = 0, fangK = 1.8, ol = 0.012 } = {}) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1), big = fangs && (i < fangs || i >= n - fangs) ? fangK : 1;
    const base = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    const m = spike(parent, base, dir, len * big, rad * Math.sqrt(big), color, 0); outline(m, ol); out.push(m);
  }
  return out;
}
// a tuft of fur or a feather: a pointed slab rooted at p, pointing along dir, its face toward fn
function tuft(parent, p, dir, fn, { w = 0.05, len = 0.15, color, depth = 0.03, bulge = 1.2, ol = 0.03 } = {}) {
  const m = part(parent, fslab(leafPts(w, len, 8, bulge), depth), color, { p, ol });
  const d = V(dir).normalize(), f = V(fn).normalize(); f.addScaledVector(d, -f.dot(d)).normalize();
  orient(m, f, d); return m;
}
// a lid group placed on a skull: the sharp eye laid onto the face where it is seen at (side * az, el) from the front,
// facing its normal turned forward by fwd
function eyeOn(parent, def, side, az, el, r, o = {}) {
  const q = onFace(def, side * az, el, o.lift ?? 0.003);
  const lid = sharpEye(parent, q.p[0], q.p[1], q.p[2], r, side, { ...o, ry: 0, rz: 0 });
  orient(lid.parent, q.n.add(new THREE.Vector3(0, 0, o.fwd ?? 0.6)).normalize()); if (o.rz) lid.parent.rotateZ(o.rz);
  return lid;
}

const N = {};

// ---- Sway Bloom: a root-legged tree creature, a red flower for a head in a crown of orange-tipped leaves ----
N.sway_bloom = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = '#7d5a30', GRN = '#5e8f38', CRM = '#e9dfb4', ORA = '#dc7a2c', RED = '#d8352c', YEL = '#f6d83c', LF = '#5aa343';
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.12, 0.92, 0); body.add(g);
    ttube(g, [[0, 0.06, 0], [s * 0.2, -0.2, 0.04], [s * 0.24, -0.42, 0.02], [s * 0.14, -0.6, 0]], 0.075, BR, (u) => 1 - 0.25 * u);
    ttube(g, [[s * 0.14, -0.55, 0], [s * 0.13, -0.72, 0.01], [s * 0.15, -0.84, 0.03]], 0.062, GRN, (u) => 1 + 0.35 * u);
    for (const k of [-1, 0, 1]) spike(g, [s * 0.15 + k * 0.05, -0.87, 0.06], [-k * 0.5, -0.1, 1], 0.17, 0.035, ORA);
    spike(g, [s * 0.15, -0.87, -0.04], [0, -0.1, -1], 0.1, 0.03, ORA);
    spike(g, [s * 0.24, -0.3, 0.02], [s, 0.3, 0], 0.08, 0.025, BR);
    return g;
  });
  ttube(body, [[0, 0.86, 0], [0, 1.05, 0.02], [0, 1.32, 0]], 0.14, BR, (u) => 0.75 + 0.5 * u);
  part(body, slab([[-0.13, 0.14], [0.13, 0.14], [0.04, -0.16], [0, -0.22], [-0.04, -0.16]], 0.03, 2), CRM, { p: [0, 1.15, 0.155], ol: 0 });
  for (const [x, y, s] of [[0.14, 1.0, 1], [-0.15, 1.08, -1], [0.17, 1.22, 1], [-0.17, 1.27, -1]]) spike(body, [x, y, 0], [s, 0.4, 0], 0.08, 0.025, BR);
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.17, 1.3, 0); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.22, -0.13, 0.04], [s * 0.4, -0.16, 0.08], [s * 0.52, -0.02, 0.1]], 0.05, BR, (u) => 1.1 - 0.3 * u);
    part(g, G.ball, BR, { p: [s * 0.53, 0.02, 0.1], s: [0.08, 0.09, 0.07], ol: 0.3 });
    for (const a of [-0.6, 0, 0.6]) spike(g, [s * (0.53 + a * 0.06), 0.08, 0.1], [s * (0.3 + a), 1, 0], 0.22, 0.03, ORA);
    spike(g, [s * 0.3, -0.15, 0.06], [0, -1, 0.2], 0.07, 0.022, BR);
    return g;
  });
  // the leaf blade in the left hand
  const blade = new THREE.Group(); blade.position.set(-0.53, 0.0, 0.14); blade.rotation.set(0, 0, 2.5); arms[0].add(blade);
  part(blade, slab(leafPts(0.09, 0.62), 0.03), '#4f9e3e', { ol: 0.03 });
  // the head: no face but the flower, as painted: a ruffled red bloom turned a little aside, its cupped petals
  // folded back, a spray of yellow stamens; behind it a tall bush of leaves reaching up and out, orange at the tips
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.4, 0.02); body.add(head);
  const leaves = [];
  const LEAF = slab(leafPts(0.13, 0.8), 0.035), TIP = slab(leafPts(0.06, 0.2), 0.05);
  for (let i = 0; i < 13; i++) {
    const th = -1.45 + i * (2.9 / 12), g = new THREE.Group(); g.position.set(Math.sin(th) * 0.05, 0.02, -0.06 - (i % 2) * 0.05); g.rotation.set(-0.1 - 0.25 * Math.cos(th) - (i % 2) * 0.2, (i % 3 - 1) * 0.3, th * 0.65); head.add(g);
    const sc = 0.75 + 0.35 * Math.cos(th * 1.1) + (i % 2) * 0.1;
    part(g, LEAF, i % 2 ? LF : '#6cb14c', { s: [1, sc, 1], ol: 0.03 });
    part(g, TIP, ORA, { p: [0, 0.6 * sc, 0], s: [1, sc, 1], ol: 0 });
    leaves.push(g);
  }
  const fl = new THREE.Group(); fl.position.set(0.03, 0.06, 0.12); fl.rotation.set(-0.15, 0.35, -0.15); fl.scale.setScalar(0.62); head.add(fl);
  const PET = fslab(smoothShape([[0, 0], [0.13, 0.04], [0.2, 0.2], [0.16, 0.33], [0.07, 0.3], [0, 0.37], [-0.08, 0.31], [-0.17, 0.34], [-0.2, 0.2], [-0.13, 0.04]], 6), 0.035, 1.6, 0.012);
  for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.rotation.z = i * Math.PI * 2 / 5 + 0.3; fl.add(g); part(g, PET, i % 2 ? RED : '#c92c26', { p: [0, 0.01, -0.02 * (i % 2)], r: [0.55 + (i % 2) * 0.25, 0, 0], s: [1.15, 1.1 + (i % 3) * 0.08, 1], ol: 0.03 }); }
  part(fl, G.ball, '#8e1c18', { s: [0.11, 0.11, 0.07], ol: 0 });
  const star = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, r = i % 2 ? 0.04 : 0.12; star.push([Math.sin(a) * r, Math.cos(a) * r]); }
  part(fl, fslab(star, 0.025), YEL, { p: [0, 0, 0.08], ol: 0.03 });
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; spike(fl, [0, 0, 0.08], [Math.sin(a) * 0.6, Math.cos(a) * 0.6, 1], 0.16, 0.012, YEL, 0); part(fl, G.ballLo, '#f4b83a', { p: [Math.sin(a) * 0.1, Math.cos(a) * 0.1, 0.08 + 0.13], s: [0.022, 0.022, 0.022], ol: 0 }); }
  return { root, update(t, moving) {
    const s = Math.sin(t * Math.PI * (moving ? 2 : 0.8));
    body.rotation.z = s * (moving ? 0.08 : 0.05); body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    legs[0].rotation.x = moving ? s * 0.4 : 0; legs[1].rotation.x = moving ? -s * 0.4 : 0;
    arms[0].rotation.z = -0.1 + s * 0.2; arms[1].rotation.z = 0.1 + s * 0.2;
    head.rotation.z = -s * 0.12; head.rotation.x = Math.sin(t * 1.7) * 0.06;
    for (let i = 0; i < leaves.length; i++) leaves[i].rotation.y = Math.sin(t * 6 + i * 1.3) * 0.08;
  } };
};

// ---- Snapjaw: a flytrap head with crocodile jaws in a clay pot on little green legs ----
N.snapjaw = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const POT = '#7c4f36', POTL = '#9a6747', G1 = '#9fcd5e', G2 = '#4fa63c', DARK = '#3b1d16';
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.18, 0.3, 0); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.04, -0.14, 0.04], [s * 0.04, -0.25, 0.08]], 0.055, G2);
    for (const k of [-1, 0, 1]) part(g, G.ball, G2, { p: [s * 0.04 + k * 0.05, -0.27, 0.15], r: [0, k * 0.4, 0], s: [0.03, 0.025, 0.08], ol: 0.3 });
    return g;
  });
  const pot = new THREE.Group(); pot.position.y = 0.2; body.add(pot);
  part(pot, lathe([[0, 0], [0.26, 0], [0.32, 0.04], [0.42, 0.34], [0.48, 0.56], [0.47, 0.6], [0, 0.6]]), POT, { ol: 0.06 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.05, 10, 36), toon(POTL)); rim.rotation.x = Math.PI / 2; rim.position.y = 0.58; outline(rim, 0.02); pot.add(rim);
  part(pot, G.ballLo, '#c9a070', { p: [-0.1, 0.36, 0.43], r: [0, -0.2, 0.2], s: [0.07, 0.05, 0.02], ol: 0, unlit: true });
  part(pot, G.ballLo, '#c9a070', { p: [-0.05, 0.27, 0.42], r: [0, -0.1, 0], s: [0.04, 0.03, 0.02], ol: 0, unlit: true });
  // leaves around the pot
  const LEAF = slab(leafPts(0.17, 0.62), 0.035, 1.2), leaves = [];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.4, g = new THREE.Group(); g.position.set(Math.sin(a) * 0.42, 0.8, Math.cos(a) * 0.42); g.rotation.set(0, a, 0); body.add(g);
    part(g, LEAF, i % 2 ? G2 : '#5cb545', { r: [2.0 + (i % 3) * 0.2, 0, 0], ol: 0.03 }); leaves.push(g);
  }
  const big = new THREE.Group(); big.position.set(0.14, 0.82, 0.44); big.rotation.set(0, 0, 0.35); body.add(big);
  part(big, slab(leafPts(0.12, 0.62), 0.04), G2, { r: [Math.PI - 0.25, 0, 0], ol: 0.03 });
  // the jaws, a crocodile's: a long flat-topped upper jaw tapering to a snout with nostril bumps, a brow ridge and a
  // heavy-lidded sly eye on each side up top, a thin lower lip on the pot rim, a dark mouth with big spaced fangs
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.84, -0.05); body.add(head);
  const LOW = { w: 0.47, h: 0.12, d: 0.3, top: 0.45, under: 0.9, len: 0.18, mw: 0.72, mh: 0.8, pow: 1.0, z0: -0.2 };
  part(head, skullGeo(LOW), G1, { p: [0, 0.07, 0.2], ol: 0.06 });
  part(head, G.ball, DARK, { p: [0, 0.14, 0.24], s: [0.42, 0.05, 0.5], ol: 0, unlit: true });
  for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6; spike(head, [Math.sin(a) * 0.36, 0.11, 0.24 + Math.cos(a) * 0.46], [0, 1, 0.1], 0.15, 0.055, '#ffffff', 0.4); }
  const jaw = new THREE.Group(); jaw.position.set(0, 0.16, -0.25); head.add(jaw);
  const UP = { w: 0.48, h: 0.36, d: 0.32, top: 0.85, under: 0.45, brow: 0.0, len: 0.34, mw: 0.52, mh: 0.7, drop: 0.06, pow: 1.3, z0: -0.15, flatNose: 0.3 };
  const uj = part(jaw, skullGeo(UP), G1, { p: [0, 0.14, 0.32], ol: 0.06 }), udef = uj.geometry.userData.def;
  part(jaw, G.ball, '#b9de7c', { p: [-0.1, 0.4, 0.55], r: [0, 0.3, 0], s: [0.14, 0.03, 0.2], ol: 0 });
  part(jaw, G.ball, DARK, { p: [0, 0.07, 0.42], s: [0.45, 0.05, 0.55], ol: 0, unlit: true });
  for (let i = 0; i < 5; i++) { const a = -1.05 + i * 0.525; spike(jaw, [Math.sin(a) * 0.38, 0.06, 0.36 + Math.cos(a) * 0.52], [0, -1, 0.15], 0.17 + (i % 2) * 0.05, 0.065, '#ffffff', 0.4); }
  for (const s of [-1, 1]) {
    // nostril bumps at the snout, a brow ridge, the eye on its bump
    part(jaw, G.ball, G1, { p: [s * 0.07, 0.165, 0.9], s: [0.055, 0.04, 0.055], ol: 0.2 });
    part(jaw, G.ballLo, DARK, { p: [s * 0.07, 0.2, 0.92], s: [0.02, 0.012, 0.02], ol: 0, unlit: true });
    part(jaw, G.ball, G1, { p: [s * 0.22, 0.43, 0.3], s: [0.13, 0.09, 0.13], ol: 0.08 });
  }
  const eyes = [-1, 1].map((s) => { const l = sharpEye(jaw, s * 0.25, 0.46, 0.4, 0.085, s, { white: '#2a1a14', pupil: '#2a1a14', ry: s * 0.45, rz: 0, h: 0.38, tilt: 0.35, brow: null }); l.parent.rotation.x = -0.35; return l; });
  for (const s of [-1, 1]) { const m = part(jaw, fslab([[-0.11, -0.01], [0.11, 0.03], [0.1, 0.06], [-0.12, 0.035]].map(([x, y]) => [x * s, y]), 0.05), G2, { p: [s * 0.25, 0.48, 0.39], r: [-0.5, s * 0.45, -s * 0.12], ol: 0.03 }); }
  for (const s of [-1, 1]) spike(jaw, [s * 0.24, 0.44, 0.18], [s * 0.6, 1, -0.4], 0.24, 0.06, G1, 0.3);
  // two tall leaves behind
  for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 0.15, 0.95, -0.25); g.rotation.set(-0.5, 0, -s * 0.5); body.add(g); part(g, slab(leafPts(0.1, 0.65), 0.035), '#5cb545', { ol: 0.03 }); leaves.push(g); }
  const base = leaves.map((g) => g.rotation.z);
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.6, height: 0.3, squash: 0.12 });
    const bite = moving ? Math.max(0, Math.sin(t * 3.2 * Math.PI)) : 0.35 + Math.sin(t * 1.4) * 0.12;
    jaw.rotation.x = -0.1 - bite * 0.45;
    for (let i = 0; i < leaves.length; i++) leaves[i].rotation.z = base[i] + Math.sin(t * 5 + i) * 0.06;
    legs[0].rotation.x = moving ? Math.sin(t * 10) * 0.4 : 0; legs[1].rotation.x = moving ? -Math.sin(t * 10) * 0.4 : 0;
    blink(t, eyes, 3.4, 1);
  } };
};

// ---- Glowcap: a purple mushroom, a glowing spotted cap licked by yellow light, three eyes and a huge grin ----
N.glowcap = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PUR = '#7a4c96', PURD = '#5e3878';
  // the body under the cap is all face: a broad squat head, widest at the jaw, a paler mauve round the mouth
  const FB = skull(body, { w: 0.47, h: 0.42, d: 0.42, top: 0.88, under: 0.95, pinch: -0.12, cheek: 0.08, cheekY: -0.3 }, PUR, { p: [0, 0.5, 0], paint: (X, Y, Z) => (Z > 0.18 && Y < 0.02 && Y > -0.36) ? '#93608f' : PUR }), fdef = FB.geometry.userData.def;
  // arms reaching out to the ground
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.35, 0.45, 0.08); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.25, -0.05, 0.08], [s * 0.42, -0.25, 0.14], [s * 0.48, -0.4, 0.18]], 0.085, PUR, (u) => 1 - 0.3 * u);
    part(g, G.ball, PUR, { p: [s * 0.5, -0.4, 0.2], s: [0.1, 0.06, 0.12], ol: 0.3 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.5 + k * 0.05, -0.42, 0.28], [k * 0.3, -0.3, 1], 0.09, 0.03, '#4a4a78');
    return g;
  });
  // the face: three tall eyes pointed at the bottom, packed close under the cap's rim, thin slit pupils; a huge grin
  // of big flat teeth from cheek to cheek inside mauve lips
  const face = new THREE.Group(); face.name = 'head'; face.position.set(0, 0.5, 0); body.add(face);
  const EYE = fslab(leafPts(0.07, 0.2, 10, 0.55).map(([x, y]) => [x, 0.08 - y]), 0.02);
  const eyes = [];
  for (const x of [-0.13, 0, 0.13]) {
    const q = onFace(fdef, x, 0.18, 0.004), g = new THREE.Group(); g.position.set(...q.p); orient(g, q.n.clone().add(V([0, 0, 0.8])).normalize()); g.rotateZ(-x * 1.2); face.add(g);
    const lid = new THREE.Group(); g.add(lid); eyes.push(lid);
    const w = part(lid, EYE, '#eef0b8', { ol: 0, unlit: true }); outline(w, 0.014);
    part(lid, G.ballLo, INK, { p: [0, 0.0, 0.016], s: [0.008, 0.065, 0.006], ol: 0, unlit: true });
  }
  const mq = onFace(fdef, 0, -0.1, 0.004);
  const lip = grin(face, mq.p, 0.37, 0.25, { n: 1, mid: false, teeth: '#5e3460', bend: 1.2 }); orient(lip, mq.n.clone().add(V([0, 0, 1.5])).normalize());
  const tq = onFace(fdef, 0, -0.095, 0.012);
  const teeth = grin(face, tq.p, 0.33, 0.2, { n: 9, mid: true, teeth: '#eceade', bend: 1.2 }); teeth.quaternion.copy(lip.quaternion);
  // the cap
  const cap = new THREE.Group(); cap.position.set(0, 0.86, 0); body.add(cap);
  part(cap, new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), PUR, { s: [0.74, 0.46, 0.7], ol: 0.05 });
  part(cap, G.cyl, PURD, { p: [0, 0.0, 0], s: [0.73, 0.04, 0.69], ol: 0.05 });
  const SP = ['#7fd6e0', '#f2d55a', '#cdc8ea', '#7fd6e0', '#e8a640', '#c8dc4a', '#9ab0e8', '#f2d55a'];
  for (let i = 0; i < 16; i++) {
    const az = i * 2.4, el = 0.25 + (i % 4) * 0.28, q = ell([0, 0, 0], [0.74, 0.46, 0.7], az, el), sz = 0.06 + (i % 3) * 0.025;
    const d = part(cap, G.cyl, SP[i % SP.length], { p: q.p, s: [sz, 0.02, sz * 0.9], ol: 0 }); d.quaternion.setFromUnitVectors(UP, q.n);
  }
  // the light licking up from the rim
  const flames = [];
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * Math.PI * 2 + 0.2, q = ell([0, 0, 0], [0.74, 0.46, 0.7], a, 0.35);
    flames.push(flame(cap, q.p, 0.26 + (i % 3) * 0.06, { outer: '#e8862e', mid: '#f2df6a', inner: '#fbf6c0', ry: a, rz: -Math.sin(a) * 0.5 }));
  }
  // spores drifting round it
  const spores = [];
  for (let i = 0; i < 6; i++) spores.push(part(root, G.ballLo, i % 2 ? '#f6f0a0' : '#a8f0f0', { s: [0.03, 0.03, 0.03], ol: 0, unlit: true }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.3, squash: 0.14 });
    for (let i = 0; i < flames.length; i++) flames[i].scale.y = (0.26 + (i % 3) * 0.06) * (1 + 0.2 * Math.sin(t * 9 + i * 1.7));
    arms[0].rotation.z = Math.sin(t * (moving ? 7 : 2)) * 0.12; arms[1].rotation.z = -Math.sin(t * (moving ? 7 : 2)) * 0.12;
    for (let i = 0; i < spores.length; i++) { const a = t * 0.6 + i * 1.05, h = (t * 0.25 + i * 0.17) % 1; spores[i].position.set(Math.cos(a) * 0.85, 0.3 + h * 1.4, Math.sin(a) * 0.7); spores[i].scale.setScalar(0.03 * Math.sin(h * Math.PI) + 0.005); }
    blink(t, eyes, 3.2, 0.4);
  } };
};

// ---- Reed Sprite: a teal water spirit in a lotus-leaf hat, a cattail and a water-drop wand ----
N.reed_sprite = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#4ec3c0', NAVY = '#2b3352', LOTUS = '#6dc07f', LOTUSD = '#4f9e64', BELLY = '#d6dbdb', DROP = '#8ad8ee';
  // tentacle legs
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.18, 0.4, 0); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.08, -0.2, 0.04], [s * 0.05, -0.34, 0.12], [s * 0.15, -0.36, 0.24]], 0.1, TEAL, (u) => 1 - 0.45 * u);
    return g;
  });
  part(body, G.ball, TEAL, { p: [0, 0.62, 0], s: [0.46, 0.4, 0.38], ol: 0.06 });
  part(body, G.ball, BELLY, { p: [-0.06, 0.56, 0.2], s: [0.32, 0.27, 0.22], ol: 0.12 });
  for (const [x, y] of [[-0.12, 0.7], [0.08, 0.5]]) part(body, G.ballLo, TEAL, { p: [x, y, 0.4], s: [0.04, 0.04, 0.02], ol: 0.4 });
  part(body, G.ball, '#bff0f0', { p: [0.12, 0.88, 0.25], s: [0.08, 0.04, 0.04], ol: 0, unlit: true });
  // the dark face under the hat: narrow, drawn down to a pointed chin, the eyes only a glow in the shadow of the
  // brim, a tall jagged white grin the main thing you see; the lotus-leaf hat droops low over it
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.1, 0.03); body.add(head);
  const HS = { w: 0.17, h: 0.21, d: 0.18, top: 0.9, under: 1.0, pinch: 0.62, cheek: 0.05, len: 0.05, mw: 0.6, mh: 0.7, drop: 0.05, z0: 0.3 };
  const hk = skull(head, HS, NAVY, { ol: 0.08 }), hdef = hk.geometry.userData.def;
  const eyes = [-1, 1].map((s) => eyeOn(head, hdef, s, 0.065, 0.1, 0.045, { white: '#a8f4f0', h: 0.42, tilt: 0.4, brow: null, pupil: '#1e6a7a', fwd: 0.8 }));
  const mq = onFace(hdef, 0, -0.06, 0.004);
  const mo = grin(head, mq.p, 0.1, 0.14, { zig: true, n: 4, mouth: NAVY, bend: 4 }); orient(mo, mq.n.clone().add(V([0, 0.2, 1])).normalize());
  // the lotus-leaf hat, its brim drooping
  const hat = new THREE.Group(); hat.position.set(0, 1.27, 0); hat.rotation.z = 0.1; body.add(hat);
  part(hat, lathe([[0, -0.01], [0.26, -0.01], [0.46, -0.04], [0.6, -0.13], [0.63, -0.11], [0.5, 0.0], [0.3, 0.05], [0, 0.04]], 40), LOTUS, { ol: 0.05 });
  const PET = slab(smoothShape([[0, 0], [0.16, 0.06], [0.2, 0.22], [0.08, 0.36], [0, 0.4], [-0.08, 0.36], [-0.2, 0.22], [-0.16, 0.06]], 6), 0.035);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, g = new THREE.Group(); g.position.set(Math.sin(a) * 0.18, 0.02, Math.cos(a) * 0.18); g.rotation.y = a; hat.add(g); part(g, PET, i % 2 ? LOTUS : '#7ccc8c', { r: [0.5, 0, 0], ol: 0.03 }); }
  part(hat, G.ball, LOTUSD, { p: [0, 0.12, 0], s: [0.18, 0.18, 0.18], ol: 0.1 });
  const drops = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5; drops.push(part(hat, G.ball, DROP, { p: [Math.sin(a) * 0.55, -0.07, Math.cos(a) * 0.48], s: [0.035, 0.05, 0.035], ol: 0.4 })); }
  // arms: the cattail and the water-drop wand
  const armL = new THREE.Group(); armL.position.set(-0.42, 0.72, 0.05); body.add(armL);
  ttube(armL, [[0.05, 0, 0], [-0.08, 0.05, 0.08], [-0.12, 0.18, 0.12]], 0.06, TEAL);
  part(armL, G.ball, TEAL, { p: [-0.12, 0.2, 0.12], s: [0.08, 0.08, 0.08], ol: 0.3 });
  part(armL, G.cyl, '#6a8a3a', { p: [-0.18, 0.4, 0.12], r: [0, 0, 0.35], s: [0.02, 0.6, 0.02], ol: 0.6 });
  part(armL, G.cap, '#9a7048', { p: [-0.3, 0.72, 0.12], r: [0, 0, 0.35], s: [0.12, 0.34, 0.12], ol: 0.15 });
  const armR = new THREE.Group(); armR.position.set(0.42, 0.66, 0.05); body.add(armR);
  ttube(armR, [[-0.05, 0, 0], [0.12, -0.02, 0.08], [0.24, 0.06, 0.12]], 0.06, TEAL);
  part(armR, G.ball, TEAL, { p: [0.25, 0.07, 0.12], s: [0.08, 0.08, 0.08], ol: 0.3 });
  part(armR, G.cyl, '#5cbf7a', { p: [0.32, 0.32, 0.12], r: [0, 0, -0.3], s: [0.022, 0.6, 0.022], ol: 0.6 });
  const wand = part(armR, G.ball, DROP, { p: [0.43, 0.68, 0.12], r: [0, 0, -0.3], s: [0.11, 0.16, 0.11], ol: 0.12 });
  part(armR, G.cone, DROP, { p: [0.47, 0.84, 0.12], r: [0, 0, -0.3], s: [0.07, 0.12, 0.07], ol: 0.3 });
  part(armR, G.ballLo, '#e8fbff', { p: [0.4, 0.72, 0.21], s: [0.03, 0.05, 0.02], ol: 0, unlit: true });
  const bubbles = [0, 1, 2].map((i) => part(root, G.ball, i ? '#3c8e9e' : DROP, { s: [0.06, 0.06, 0.06], ol: 0.4 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.1, bob: 0.06 });
    const s = Math.sin(t * Math.PI * 2);
    legs[0].rotation.x = moving ? s * 0.35 : 0; legs[1].rotation.x = moving ? -s * 0.35 : 0;
    armL.rotation.z = Math.sin(t * 2.2) * 0.12; armR.rotation.z = -Math.sin(t * 2.2 + 1) * 0.1;
    hat.rotation.z = 0.1 + Math.sin(t * 1.8) * 0.05;
    for (let i = 0; i < drops.length; i++) drops[i].position.y = -0.07 - ((t * 0.6 + i * 0.27) % 1) * 0.05;
    wand.scale.y = 0.16 * (1 + Math.sin(t * 4) * 0.06);
    for (let i = 0; i < 3; i++) { const h = (t * 0.3 + i * 0.33) % 1; bubbles[i].position.set(0.7 - i * 0.15, 0.3 + h * 1.4, 0.1 + i * 0.1); bubbles[i].scale.setScalar(0.04 + 0.03 * Math.sin(h * Math.PI)); }
    blink(t, eyes, 3.6, 0.5);
  } };
};

// ---- Flame Lily: a lily of fire, a tiny fierce face in a yellow flame crest, long burning tendrils for legs ----
N.flame_lily = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#d8442a', ORA = '#e86a28', YEL = '#f4c23a', AMB = '#f09a30';
  const core = new THREE.Group(); core.position.y = 1.0; body.add(core);
  // the face: a small heart-shaped mask drawn down to a sharp chin, a yellow flame-leaf rising from between the eyes
  const fk = skull(core, { w: 0.18, h: 0.2, d: 0.16, top: 0.85, under: 1.25, pinch: 0.75, cheek: 0.12, cheekY: 0.05, brow: 0.02, browY: 0.3, len: 0.03, z0: 0.4 }, RED), fdef = fk.geometry.userData.def;
  core.name = 'head';
  // tendril legs to the ground
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2 + 0.25, c = Math.cos(a), s = Math.sin(a), g = new THREE.Group(); g.position.y = 0.9; body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.3, -0.15, c * 0.3], [s * 0.55, -0.55, c * 0.55], [s * 0.78, -0.86, c * 0.78], [s * 0.95, -0.82, c * 0.95]], 0.07, i % 2 ? ORA : '#e05a2a', (u) => 1 - 0.75 * u);
    flame(g, [s * 0.98, -0.8, c * 0.98], 0.13, { ry: a, rz: -0.6, outer: RED, mid: ORA, inner: YEL, cross: false });
    legs.push(g);
  }
  // burning arms up and out
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.12, 1.0, 0.02); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.3, 0.02, 0.05], [s * 0.55, 0.15, 0.05], [s * 0.72, 0.38, 0.0]], 0.06, ORA, (u) => 1 - 0.6 * u);
    flame(g, [s * 0.74, 0.36, 0], 0.32, { rz: -s * 0.5, outer: RED, mid: ORA, inner: YEL });
    flame(g, [s * 0.45, 0.1, 0], 0.22, { rz: -s * 1.1, outer: RED, mid: ORA, inner: YEL });
    return g;
  });
  // narrow pale-yellow eyes slanting hard up and out under dark red brows, a thin mouth line
  const eyes = [-1, 1].map((s) => eyeOn(core, fdef, s, 0.07, 0.0, 0.05, { white: '#f8e870', iris: '#f4c23a', h: 0.42, tilt: 0.65, slit: true, brow: null, fwd: 0.6 }));
  for (const s of [-1, 1]) browOn(core, fdef, s, 0.07, 0.035, { len: 0.075, th: 0.018, ang: 0.45, color: '#7a1a10', depth: 0.018, arch: 0.05 });
  lineOn(core, fdef, -0.13, 0.025, { r: 0.004, color: '#5a1008', bow: 0.006 });
  const cq = onFace(fdef, 0, 0.06, -0.01);
  const crest = part(core, fslab(leafPts(0.035, 0.26, 8, 0.8), 0.025), YEL, { p: cq.p, ol: 0.03 }); orient(crest, cq.n.clone().add(V([0, 0, 1])).normalize(), V([0, 1, 0.3]).normalize());
  // petals of fire: a yellow crest and a burst behind
  const petals = [];
  const PET = slab(leafPts(0.1, 0.42), 0.04), PETS = slab(leafPts(0.06, 0.32), 0.05);
  for (let i = 0; i < 7; i++) {
    const th = -1.2 + i * 0.4, g = new THREE.Group(); g.position.set(0, 0.12, 0.02); g.rotation.set(-0.2, 0, th); core.add(g);
    part(g, PET, i % 2 ? YEL : AMB, { s: [1, 1 - Math.abs(th) * 0.25, 1], ol: 0.03 });
    part(g, PETS, '#fbe36a', { p: [0, 0.02, 0], s: [0.6, 0.9, 1], ol: 0 }); petals.push(g);
  }
  const burst = [];
  for (let i = 0; i < 8; i++) { const th = -2.3 + i * 0.66; burst.push(flame(core, [Math.sin(th) * 0.14, 0.05 + Math.cos(th) * 0.12, -0.1], 0.55 + (i % 2) * 0.15, { rz: -th, outer: RED, mid: ORA, inner: AMB })); }
  const sparks = [0, 1, 2, 3].map((i) => part(root, G.ballLo, i % 2 ? YEL : ORA, { s: [0.035, 0.05, 0.02], ol: 0.4 }));
  return { root, update(t, moving) {
    core.position.y = 1.0 + Math.sin(t * 3) * 0.04;
    body.rotation.y = moving ? Math.sin(t * 4) * 0.1 : 0;
    for (let i = 0; i < legs.length; i++) legs[i].rotation.x = Math.sin(t * (moving ? 7 : 2.4) + i * 2.1) * (moving ? 0.12 : 0.04);
    arms[0].rotation.z = Math.sin(t * 2.6) * 0.15; arms[1].rotation.z = -Math.sin(t * 2.6 + 0.6) * 0.15;
    for (let i = 0; i < burst.length; i++) burst[i].scale.y = (0.55 + (i % 2) * 0.15) * (1 + 0.22 * Math.sin(t * 10 + i * 1.9));
    for (let i = 0; i < petals.length; i++) petals[i].rotation.x = -0.2 + Math.sin(t * 7 + i) * 0.08;
    for (let i = 0; i < 4; i++) { const h = (t * 0.45 + i * 0.25) % 1, a = i * 1.6 + t * 0.4; sparks[i].position.set(Math.cos(a) * (0.4 + h * 0.4), 1.1 + h * 0.8, Math.sin(a) * 0.4); sparks[i].scale.setScalar(0.04 * (1 - h) + 0.005); }
    blink(t, eyes, 3.3, 0.8);
  } };
};

// ---- Dandelion Puff: a teal lizard with a white mane, a dandelion puff on its back, seeds flying off ----
N.dandelion_puff = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#79c7ad', TEALD = '#5eae96', MAR = '#8e4c5c', BELLY = '#cdd8b6', WHITE = '#eef0e8', LEAF = '#a8dcb0';
  part(body, G.ball, TEAL, { p: [0, 0.52, -0.05], s: [0.48, 0.4, 0.56], ol: 0.06 });
  part(body, G.ball, BELLY, { p: [0, 0.47, 0.24], s: [0.38, 0.3, 0.3], ol: 0 });
  part(body, G.ball, MAR, { p: [0, 0.3, -0.12], s: [0.42, 0.14, 0.46], ol: 0.08 });
  const legs = [[-1, 0.26], [1, 0.26], [-1, -0.32], [1, -0.32]].map(([s, z]) => {
    const g = new THREE.Group(); g.position.set(s * 0.3, 0.36, z); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.1, -0.16, 0.03], [s * 0.12, -0.3, 0.06]], 0.085, TEAL, (u) => 1 - 0.2 * u);
    part(g, G.ball, MAR, { p: [s * 0.12, -0.32, 0.1], s: [0.09, 0.05, 0.12], ol: 0.3 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.12 + k * 0.045, -0.34, 0.18], [k * 0.4, -0.2, 1], 0.08, 0.025, TEALD);
    return g;
  });
  // the head: a short-muzzled cat's skull under a white fluffy hood, big pointed ears with maroon insides, a heavy
  // brow over red eyes, a snarl with a fang poking up from the lower lip
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.88, 0.36); body.add(head);
  for (const [x, y, z, r] of [[0, 0.1, -0.16, 0.22], [-0.2, -0.04, -0.14, 0.15], [0.2, -0.04, -0.14, 0.15]]) part(head, G.ballLo, WHITE, { p: [x, y, z], s: [r, r, r], ol: 0.1 });
  const HS = { w: 0.22, h: 0.19, d: 0.2, top: 0.85, under: 0.85, pinch: 0.15, cheek: 0.12, cheekY: -0.3, brow: 0.03, browY: 0.32, len: 0.085, mw: 0.62, mh: 0.58, drop: 0.05, pow: 1.4, z0: 0.35, flatNose: 0.3 };
  const hk = skull(head, HS, TEAL, { p: [0, -0.03, 0.08], paint: (X, Y, Z) => (Y > 0.06 - 0.12 * Math.max(0, Z - 0.05) * 4 && Z < 0.16) || (Y > 0.09) ? WHITE : TEAL }), hdef = hk.geometry.userData.def;
  const off = (q) => [q.p[0], q.p[1] - 0.03, q.p[2] + 0.08];
  part(head, G.ball, MAR, { p: off(onSkull(hdef, 0, 0.12)), s: [0.03, 0.02, 0.02], ol: 0 });
  for (const s of [-1, 1]) {
    earSlab(head, [s * 0.15, 0.1, 0.0], { w: 0.09, h: 0.22, color: TEAL, inner: MAR, depth: 0.03, round: 0.5, rx: -0.2, ry: s * 0.35, rz: -s * 0.45 });
    const br = browOn(head, hdef, s, 0.085, 0.06, { len: 0.1, th: 0.03, ang: 0.45, color: TEALD, depth: 0.025, arch: 0.05 }); br.position.y -= 0.03; br.position.z += 0.08;
  }
  const eyes = [-1, 1].map((s) => { const l = eyeOn(head, hdef, s, 0.085, 0.025, 0.055, { iris: '#c43a2c', h: 0.62, tilt: 0.45, brow: null, pr: 1.35, fwd: 0.7 }); l.parent.position.y -= 0.03; l.parent.position.z += 0.08; return l; });
  const mq = onFace(hdef, 0, -0.07, 0.004);
  const mo = grin(head, off(mq), 0.075, 0.04, { zig: true, n: 4, bend: 6 }); orient(mo, mq.n.clone().add(V([0, 0.2, 1.2])).normalize());
  for (const s of [-1, 1]) spike(head, [s * 0.05 + mo.position.x, mo.position.y - 0.03, mo.position.z - 0.005], [0, 1, 0.15], 0.05, 0.016, '#ffffff', 0);
  // the puff on its back, in pale sepals, a sprout on top
  const puff = new THREE.Group(); puff.position.set(0, 1.0, -0.25); puff.scale.setScalar(1.25); body.add(puff);
  const SEP = slab(leafPts(0.16, 0.38, 9, 0.7), 0.035);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, g = new THREE.Group(); g.rotation.y = a; puff.add(g); part(g, SEP, LEAF, { p: [0, -0.1, 0.1], r: [1.0, 0, 0], ol: 0.03 }); }
  part(puff, lumpy(3, 0.07, 0.3, 0.26, 0.3, 6), WHITE, { p: [0, 0.12, 0], ol: 0.05 });
  ttube(puff, [[0, 0.3, 0], [0.02, 0.42, 0.02], [-0.02, 0.52, 0]], 0.012, '#6a9a4a');
  part(puff, slab(leafPts(0.04, 0.1), 0.02), '#5aa843', { p: [-0.02, 0.52, 0], r: [0, 0, 0.6], ol: 0.03 });
  // the tail ending in a curled leaf
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.55); body.add(tail);
  ttube(tail, [[0, 0, 0], [0, 0.08, -0.25], [0, 0.3, -0.45], [0, 0.55, -0.5]], 0.12, TEAL, (u) => 1 - 0.55 * u);
  part(tail, slab(smoothShape([[0, 0], [0.12, 0.08], [0.16, 0.24], [0.06, 0.36], [-0.08, 0.32], [-0.14, 0.16]], 6), 0.05), TEAL, { p: [0, 0.55, -0.5], r: [0, Math.PI / 2, 0.2], ol: 0.03 });
  part(tail, G.ball, '#a8dcb0', { p: [0, 0.6, -0.36], s: [0.07, 0.07, 0.07], ol: 0.3 });
  // seeds blowing away
  const seeds = [];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.Group(); root.add(g);
    part(g, G.ballLo, WHITE, { s: [0.05, 0.035, 0.05], ol: 0.3 });
    part(g, G.cyl, '#9a9a88', { p: [0, -0.05, 0], s: [0.008, 0.07, 0.008], ol: 0 });
    seeds.push(g);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.6) : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.55; legs[1].rotation.x = legs[2].rotation.x = -s * 0.55;
    body.position.y = moving ? Math.abs(s) * 0.04 : Math.sin(t * 2.2) * 0.01;
    head.rotation.z = Math.sin(t * 1.4) * 0.06;
    tail.rotation.y = Math.sin(t * 2.5) * 0.3;
    puff.rotation.z = Math.sin(t * 3) * 0.05;
    for (let i = 0; i < seeds.length; i++) { const h = (t * 0.22 + i * 0.2) % 1; seeds[i].position.set(Math.sin(i * 2.3) * 0.2 + h * 0.6, 1.45 + h * 0.6, -0.2 - h * 0.3 + Math.sin(t * 2 + i) * 0.05); seeds[i].scale.setScalar(h < 0.1 ? h * 10 : h > 0.85 ? (1 - h) / 0.15 : 1); }
    blink(t, eyes, 3.5, 0.2);
  } };
};

// ---- Iron Cactus: a golden spiked cactus with a furious glare, peering over a grey pot that grins ----
N.iron_cactus = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const POT = '#9a948c', POTD = '#6e6862', CAC = '#d4bb70', CACD = '#a88c44', SPK = '#d7b85a';
  // an iron pot hammered into flat facets, as painted
  part(body, lathe([[0, 0], [0.42, 0], [0.58, 0.14], [0.66, 0.38], [0.66, 0.58], [0.7, 0.62], [0, 0.62]], 10), POT, { ol: 0.06, r: [0, Math.PI / 10, 0] });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.06, 6, 10), toon(POTD)); rim.rotation.z = Math.PI / 10; rim.rotation.x = Math.PI / 2; rim.position.y = 0.6; outline(rim, 0.02); body.add(rim);
  part(body, new THREE.TorusGeometry(0.62, 0.025, 6, 40), POTD, { p: [0, 0.38, 0], r: [Math.PI / 2, 0, 0], ol: 0 });
  // the grin on the pot: big flat teeth in a dark-lipped sneer, the corners hooked up
  const face = new THREE.Group(); face.name = 'head'; body.add(face);
  grin(face, [0, 0.47, 0.645], 0.33, 0.22, { n: 1, mid: false, teeth: '#3a2a26', bend: 0.75 });
  grin(face, [0, 0.46, 0.66], 0.28, 0.15, { n: 7, mid: true, teeth: '#f2f2ea', bend: 0.75 });
  for (const s of [-1, 1]) part(face, G.cyl, INK, { p: [s * 0.35, 0.52, 0.6], r: [0, -s * 0.5, s * 0.5], s: [0.014, 0.1, 0.012], ol: 0, unlit: true });
  // the cactus head
  const head = new THREE.Group(); head.position.set(0, 0.8, -0.02); body.add(head);
  // a knobbly cactus skull with a furrowed brow; the eyes don't match: the left one wide open and staring, the right
  // one screwed half shut under a heavy scowl; a spine points down from between them like a nose
  const CS = (x, y, z, out) => { const r = 1 + 0.04 * Math.sin(x * 9) * Math.cos(y * 7) + (y > 0.2 && z > 0.3 ? 0.08 * Math.exp(-((y - 0.42) ** 2) / 0.015) * (0.7 + 0.3 * Math.cos(x * 6)) : 0); return out.set(x * 0.42 * r, y * 0.37 * r, z * 0.38 * r); };
  const hk = skull(head, CS, CAC), hdef = hk.geometry.userData.def;
  for (const a of [-0.9, 0.9]) { const m = part(head, G.ball, CACD, { p: [Math.sin(a) * 0.37, 0.05, Math.cos(a) * 0.33], s: [0.02, 0.26, 0.02], ol: 0 }); m.rotation.y = a; }
  const eyes = [
    eyeOn(head, hdef, -1, 0.15, 0.04, 0.13, { white: '#e6eef2', h: 0.95, tilt: 0.15, brow: null, pr: 1.2, fwd: 0.6 }),
    eyeOn(head, hdef, 1, 0.16, 0.02, 0.13, { white: '#e6eef2', h: 0.5, tilt: 0.35, brow: null, pr: 1.4, fwd: 0.6 }),
  ];
  browOn(head, hdef, -1, 0.15, 0.17, { len: 0.2, th: 0.05, ang: 0.3, color: CACD, depth: 0.05, arch: 0.15 });
  browOn(head, hdef, 1, 0.16, 0.105, { len: 0.22, th: 0.07, ang: 0.45, color: CACD, depth: 0.06, arch: 0.05 });
  for (const [x, y, a] of [[-0.05, 0.22, 0.5], [0.05, 0.22, -0.5], [0, 0.27, 0]]) browOn(head, hdef, 1, x, y, { len: 0.08, th: 0.008, ang: a, color: '#7a6030', depth: 0.008, arch: 0.1, unlit: true });
  const nq = onFace(hdef, 0, -0.02, -0.01);
  spike(head, nq.p, [0, -0.6, 1], 0.14, 0.04, SPK);
  for (let i = 0; i < 14; i++) { const q = ell([0, 0, 0], [0.42, 0.38, 0.38], i * 2.4 + 0.6, 0.15 + (i % 4) * 0.33); if (q.n.z > 0.75 && q.n.y < 0.6) continue; spike(head, q.p, [q.n.x, q.n.y, q.n.z], 0.32, 0.07, SPK); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + 0.35, y = 0.2 + (i % 3) * 0.14, r = 0.62 + (y > 0.3 ? 0.04 : -0.04); if (Math.abs(Math.sin(a)) < 0.45 && Math.cos(a) > 0) continue; spike(body, [Math.sin(a) * r, y, Math.cos(a) * r], [Math.sin(a), 0.15, Math.cos(a)], 0.2, 0.05, SPK); }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.22, squash: 0.1 });
    head.position.y = 0.8 + (moving ? 0 : Math.sin(t * 2) * 0.02);
    head.rotation.z = moving ? Math.sin(t * 9) * 0.06 : Math.sin(t * 1.1) * 0.04;
    blink(t, eyes, 4, 1.5);
  } };
};

// ---- Rock Sapling: a grumpy boulder with a bonsai tree growing out of its top ----
N.rock_sapling = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const ROCK = '#8f8c7b', TOP = '#b6b19c', BASE = '#8c7867', TRUNK = '#8a5a32', LF = '#5fae3e', LFL = '#a5d66c';
  // a boulder cut in flat facets with a flat top, as painted (not a ball): shaded flat, outlined smooth
  const RD = (x, y, z, out) => { const k = 1 + 0.06 * Math.sin(x * 5 + z * 3) * Math.cos(y * 4 - x * 2); return out.set(x * 0.62 * k, Math.min(y * 0.52 * k, 0.36 + 0.02 * x), z * 0.56 * k); };
  const rock = skull(body, RD, ROCK, { p: [0, 0.5, 0], ol: 0, seg: [11, 8], paint: (X, Y) => (Y > 0.3 ? TOP : ROCK) });
  outline(rock, 0.022); rock.geometry = rock.geometry.toNonIndexed(); rock.geometry.computeVertexNormals();
  part(body, lumpy(3, 0.04, 0.58, 0.16, 0.52, 3), BASE, { p: [0, 0.17, 0], ol: 0.06 });
  // cracks
  for (const pts of [[[-0.45, 0.75], [-0.3, 0.58], [-0.36, 0.38], [-0.25, 0.24]], [[0.38, 0.8], [0.44, 0.6], [0.32, 0.45], [0.4, 0.3]], [[0.05, 0.22], [0.12, 0.33], [0.25, 0.35]]]) ttube(body, pts.map(([x, y]) => [x, y, front(0.62, 0.5, 0.56, x, y - 0.5) + 0.01]), 0.008, INK, () => 1, { ol: 0, unlit: true, rs: 5 });
  // the face: two small white eyes set close together, sunk under a jutting V of a brow ledge, thin slit pupils
  const face = new THREE.Group(); face.name = 'head'; face.position.set(0, 0.5, 0); body.add(face);
  const eyes = [-1, 1].map((s) => eyeOn(face, RD, s, 0.11, -0.02, 0.09, { h: 0.75, tilt: 0.3, slit: true, brow: null, pr: 1.2, fwd: 0.4, lift: -0.01 }));
  for (const s of [-1, 1]) browOn(face, RD, s, 0.11, 0.06, { len: 0.24, th: 0.06, ang: 0.42, color: '#7c796a', depth: 0.07, arch: 0.0, lift: -0.01, fwd: 0.4 });
  // the trunk and its roots over the rock
  const tree = new THREE.Group(); tree.position.set(0, 0.92, -0.05); body.add(tree);
  ttube(tree, [[0, -0.02, 0], [0.04, 0.15, 0], [-0.03, 0.3, 0.02], [0.03, 0.45, 0]], 0.1, TRUNK, (u) => 1.2 - 0.5 * u);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; ttube(tree, [[0, 0.04, 0], [Math.sin(a) * 0.15, -0.0, Math.cos(a) * 0.15], [Math.sin(a) * 0.3, -0.06, Math.cos(a) * 0.28]], 0.035, TRUNK, (u) => 1 - 0.7 * u); }
  // the canopy: clouds of leaves, lighter on top
  const can = new THREE.Group(); can.position.set(0, 0.48, 0); can.scale.set(1.3, 0.85, 1.15); tree.add(can);
  for (const [x, y, z, r] of [[0, 0.12, 0, 0.24], [-0.3, 0.0, 0.05, 0.19], [0.3, 0.02, 0.0, 0.2], [-0.15, 0.25, -0.05, 0.18], [0.15, 0.28, 0.02, 0.17], [0, 0.0, 0.2, 0.17], [0, 0.05, -0.22, 0.18], [-0.42, -0.08, -0.05, 0.13], [0.43, -0.06, 0.02, 0.13]]) {
    part(can, lumpy(2, 0.08, r, r * 0.75, r, 7), LF, { p: [x, y, z], ol: 0.05 });
    part(can, lumpy(2, 0.08, r * 0.75, r * 0.4, r * 0.75, 7), LFL, { p: [x, y + r * 0.45, z + r * 0.1], ol: 0 });
  }
  part(can, slab(leafPts(0.04, 0.12), 0.02), '#3d8a2a', { p: [0, 0.42, 0.12], ol: 0.03 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.5, roll: 0.08, bob: 0.07 });
    tree.rotation.z = Math.sin(t * (moving ? 4.7 : 1.3)) * (moving ? 0.1 : 0.04);
    can.rotation.y = Math.sin(t * 1.1) * 0.08;
    blink(t, eyes, 4.2, 2);
  } };
};

// ---- Gourd Head: a green gourd under a leaf hat, orange eyes, a jagged grin and twig arms ----
N.gourd_head = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GO = '#8ea35a', GOL = '#a9bc72', TW = '#9aaa62', LF = '#5aa848', LFD = '#3f8a35';
  // one gourd, not two balls: a fat bottom bulb pinched at the waist into a smaller head bulb
  const gourd = part(body, lathe([[0, 0.14], [0.2, 0.15], [0.34, 0.22], [0.42, 0.34], [0.45, 0.48], [0.43, 0.62], [0.37, 0.74], [0.31, 0.83], [0.3, 0.92], [0.31, 1.0], [0.29, 1.08], [0.23, 1.16], [0.13, 1.21], [0, 1.23]], 40), GO, { ol: 0.06 });
  gourd.scale.z = 0.92;
  for (const [x, y, z] of [[-0.2, 0.75, 0.32], [0.24, 0.62, 0.33], [-0.1, 1.08, 0.24]]) part(body, G.ballLo, '#c8d898', { p: [x, y, z], s: [0.03, 0.03, 0.01], ol: 0, unlit: true });
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.22, 0.25, 0); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.06, -0.12, 0.02], [s * 0.08, -0.22, 0.04]], 0.07, GO);
    for (const k of [-1, 0, 1]) spike(g, [s * 0.08 + k * 0.04, -0.24, 0.06], [k * 0.5, -0.1, 1], 0.12, 0.03, GOL);
    return g;
  });
  // twig arms, raised, ending in pincers
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.38, 0.72, 0); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.18, 0.02, 0.04], [s * 0.3, 0.15, 0.06], [s * 0.3, 0.36, 0.06]], 0.06, TW, (u) => 1 - 0.3 * u);
    ttube(g, [[s * 0.3, 0.34, 0.06], [s * 0.22, 0.46, 0.06], [s * 0.26, 0.54, 0.06]], 0.04, TW, (u) => 1 - 0.3 * u);
    part(g, G.ball, GOL, { p: [s * 0.27, 0.56, 0.06], s: [0.05, 0.05, 0.05], ol: 0.3 });
    ttube(g, [[s * 0.3, 0.34, 0.06], [s * 0.42, 0.4, 0.06], [s * 0.44, 0.5, 0.06]], 0.04, TW, (u) => 1 - 0.3 * u);
    part(g, G.ball, GOL, { p: [s * 0.44, 0.52, 0.06], s: [0.05, 0.05, 0.05], ol: 0.3 });
    ttube(g, [[s * 0.18, 0.02, 0.04], [s * 0.3, -0.12, 0.05], [s * 0.36, -0.22, 0.06]], 0.035, TW, (u) => 1 - 0.5 * u);
    return g;
  });
  // the face carved in the head bulb: big round black sockets, orange eyes looking out of their upper halves, white
  // fangs hanging over them from the brim; a wide jagged grin from cheek to cheek, its corners curling up
  const face = new THREE.Group(); face.name = 'head'; body.add(face);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.12, 0.97, 0.245); e.rotation.set(-0.05, s * 0.42, 0); face.add(e);
    part(e, G.ballLo, INK, { s: [0.095, 0.1, 0.03], ol: 0, unlit: true });
    const lid = new THREE.Group(); e.add(lid);
    part(lid, G.ballLo, '#e8a030', { p: [-s * 0.012, -0.005, 0.02], s: [0.062, 0.062, 0.01], ol: 0, unlit: true });
    part(lid, G.ballLo, INK, { p: [-s * 0.012, -0.015, 0.028], s: [0.022, 0.045, 0.01], ol: 0, unlit: true });
    part(lid, G.ballLo, '#ffffff', { p: [-s * 0.035, 0.02, 0.034], s: [0.013, 0.013, 0.005], ol: 0, unlit: true });
    for (let k = 0; k < 3; k++) { const m = part(e, fslab([[-0.024, 0], [0.024, 0], [0, -0.05]], 0.01), '#ffffff', { p: [(k - 1) * 0.05, 0.12 - Math.abs(k - 1) * 0.02, 0.035], ol: 0, unlit: true }); outline(m, 0.008); }
    eyes.push(lid);
  }
  grin(face, [0, 0.78, 0.37], 0.3, 0.19, { zig: true, n: 7, bend: 1.4, mouth: '#2a1a12' });
  for (const s of [-1, 1]) arc(face, 0.04, 0.008, 2.2, { p: [s * 0.3, 0.83, 0.31], rz: s > 0 ? -0.6 : 1.6, rx: 0 }).rotation.y = s * 0.7;
  // the leaf hat
  const hat = new THREE.Group(); hat.position.set(0, 1.25, 0); hat.rotation.z = -0.15; body.add(hat);
  part(hat, slab(leafPts(0.34, 0.75, 10, 0.7), 0.04, 0.8), LF, { p: [0, -0.08, 0.2], r: [-1.15, 0, 0.1], ol: 0.03 });
  part(hat, slab(leafPts(0.3, 0.62, 10, 0.7), 0.04, 0.8), '#66b553', { p: [0.05, 0.0, -0.05], r: [-0.5, 0.3, -0.35], ol: 0.03 });
  part(hat, G.cyl, LFD, { p: [0, 0.05, 0], s: [0.025, 0.15, 0.025], ol: 0.6 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.1, roll: 0.1, bob: 0.07 });
    const s = Math.sin(t * Math.PI * 2.1);
    legs[0].rotation.x = moving ? s * 0.45 : 0; legs[1].rotation.x = moving ? -s * 0.45 : 0;
    arms[0].rotation.z = Math.sin(t * (moving ? 6 : 2)) * 0.15; arms[1].rotation.z = Math.sin(t * (moving ? 6 : 2) + 1.5) * 0.15;
    hat.rotation.z = -0.15 + Math.sin(t * 2) * 0.05;
    blink(t, eyes, 3.6, 0.9);
  } };
};

// ---- Coral Imp: a tangle of pink and turquoise coral tentacles round a white star mouth ----
N.coral_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PINK = '#e2707e', TURQ = '#3cc6c0', PINKL = '#f0a0b0';
  const core = new THREE.Group(); core.position.y = 0.85; body.add(core);
  // the face is the mouth, as painted: a sunken crater ringed by the crowded roots of the tentacles, dark inside,
  // with a ragged white star of a throat
  core.name = 'head';
  part(core, lathe([[0, -0.2], [0.2, -0.17], [0.27, -0.04], [0.26, 0.08], [0.2, 0.15], [0.15, 0.12], [0.11, 0.05], [0, 0.02]], 32), '#c85a6e', { r: [Math.PI / 2, 0, 0], ol: 0.06 });
  part(core, G.cyl, INK, { p: [0, 0, 0.06], r: [Math.PI / 2, 0, 0], s: [0.15, 0.02, 0.15], ol: 0, unlit: true });
  const st = []; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r = i % 2 ? 0.055 + 0.015 * Math.sin(i * 3.7) : 0.11 + 0.025 * Math.sin(i * 2.3); st.push([Math.sin(a) * r, Math.cos(a) * r]); }
  const star = part(core, fslab(smoothShape(st, 3), 0.015), '#f6f4ee', { p: [0, 0, 0.075], ol: 0, unlit: true });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.2, d = V([Math.sin(a), Math.cos(a), 0.55]).normalize(); const m = part(core, G.ball, i % 2 ? PINK : TURQ, { p: [Math.sin(a) * 0.2, Math.cos(a) * 0.2, 0.12], s: [0.06, 0.1, 0.06], ol: 0.12 }); m.quaternion.setFromUnitVectors(UP, d); }
  // tentacles out in every direction, the lowest ones its legs
  const tents = [];
  for (let i = 0; i < 16; i++) {
    const yy = 1 - 2 * (i + 0.5) / 16, rr = Math.sqrt(1 - yy * yy), aa = i * 2.4;
    const g = new THREE.Group(); core.add(g);
    const d = V([Math.cos(aa) * rr, yy * 0.9 + 0.05, Math.sin(aa) * rr]).normalize();
    if (d.z > 0.45) { d.z = 0.2; d.x += Math.sign(d.x || 1) * 0.6; d.normalize(); }
    const side = new THREE.Vector3(-d.z, 0, d.x).normalize();
    const len = 0.62 + (i % 3) * 0.12, down = yy < -0.55;
    const pts = [];
    for (let k = 0; k <= 6; k++) { const u = k / 6, w = Math.sin(u * Math.PI * 2 + i) * 0.22 * u; const p = d.clone().multiplyScalar(0.15 + u * len).addScaledVector(side, w); if (down) p.y = Math.max(p.y, -0.85 + 0.08 * (1 - u)); else p.y += u * u * 0.15 * (i % 2 ? 1 : -0.5); pts.push([p.x, p.y, p.z]); }
    ttube(g, pts, 0.08, i % 2 ? PINK : TURQ, (u) => 1 - 0.25 * u, { seg: 32 });
    part(g, G.ball, i % 2 ? PINK : TURQ, { p: pts[6], s: [0.07, 0.07, 0.07], ol: 0.3 });
    if (i % 4 === 1) part(g, G.ballLo, PINKL, { p: [pts[2][0], pts[2][1] + 0.05, pts[2][2]], s: [0.04, 0.02, 0.04], ol: 0 });
    tents.push(g);
  }
  const bubbles = [0, 1, 2, 3].map(() => part(root, G.ball, '#bfeaf2', { s: [0.05, 0.05, 0.05], ol: 0.4 }));
  return { root, update(t, moving) {
    core.position.y = 0.85 + Math.sin(t * 2.4) * 0.04 + (moving ? Math.abs(Math.sin(t * 5)) * 0.06 : 0);
    core.rotation.z = Math.sin(t * 0.7) * 0.15;
    for (let i = 0; i < tents.length; i++) { tents[i].rotation.x = Math.sin(t * (moving ? 5 : 2) + i * 1.3) * 0.08; tents[i].rotation.y = Math.sin(t * 1.6 + i) * 0.06; }
    star.rotation.z = t * 0.5;
    for (let i = 0; i < 4; i++) { const h = (t * 0.28 + i * 0.25) % 1; bubbles[i].position.set(Math.sin(i * 2.1) * 0.7, 0.4 + h * 1.4, Math.cos(i * 2.1) * 0.5); bubbles[i].scale.setScalar(0.03 + 0.03 * Math.sin(h * Math.PI)); }
  } };
};

// ---- Pepper Fiend: a crouching red chili demon, its head a blaze, a grin full of teeth ----
N.pepper_fiend = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#8e2a22', REDL = '#a83a2c', MASK = '#f2c444', CL = '#2a1410';
  const fl = { outer: '#d9442c', mid: '#f08a2a', inner: '#f8d24a' };
  ttube(body, [[0, 0.62, -0.28], [0, 0.82, -0.08], [0, 1.02, 0.1]], 0.15, RED, (u) => 0.85 + 0.4 * u);
  for (let i = 0; i < 4; i++) part(body, G.ball, REDL, { p: [0, 0.72 + i * 0.08, -0.08 + i * 0.05], r: [-0.8, 0, 0], s: [0.12, 0.03, 0.08], ol: 0.2 });
  // legs: digitigrade, flame fins at the knees, black claws
  const legs = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.16, 0.62, -0.25); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.1, -0.18, 0.18], [s * 0.12, -0.42, -0.02], [s * 0.12, -0.58, 0.08]], 0.075, RED, (u) => 1 - 0.4 * u);
    for (const k of [-1, 0, 1]) spike(g, [s * 0.12 + k * 0.04, -0.6, 0.12], [k * 0.4, -0.3, 1], 0.12, 0.028, CL);
    flame(g, [s * 0.12, -0.18, 0.15], 0.18, { ...fl, rz: -s * 0.9, cross: false, ry: s * 0.5 });
    return g;
  });
  const arms = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.2, 1.0, 0.12); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.18, -0.25, 0.05], [s * 0.2, -0.55, 0.22], [s * 0.22, -0.88, 0.32]], 0.06, RED, (u) => 1 - 0.3 * u);
    for (const k of [-1, 0, 1]) spike(g, [s * 0.22 + k * 0.04, -0.9, 0.36], [k * 0.4, -0.4, 1], 0.12, 0.026, CL);
    flame(g, [s * 0.19, -0.27, 0.0], 0.2, { ...fl, rz: -s * 1.6, cross: false, ry: s * 0.4 });
    return g;
  });
  // the tail, curling round, its tip a flame
  const tail = new THREE.Group(); tail.position.set(0, 0.58, -0.36); body.add(tail);
  ttube(tail, [[0, 0, 0], [0.15, -0.25, -0.3], [0.5, -0.4, -0.2], [0.7, -0.35, 0.1], [0.75, -0.2, 0.25]], 0.07, RED, (u) => 1 - 0.7 * u, { seg: 30 });
  flame(tail, [0.76, -0.2, 0.26], 0.2, fl);
  // the head: a long yellow skull-mask, angular, narrowing to a jutting jaw that hangs open on long white fangs;
  // small dark eye slits glowing red under a heavy brow, horns of the mask swept up, all in a blaze
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.22, 0.24); body.add(head);
  const HS = { w: 0.14, h: 0.19, d: 0.15, top: 0.8, under: 0.9, pinch: 0.4, cheek: 0.1, cheekY: 0.0, brow: 0.03, browY: 0.42, len: 0.07, mw: 0.62, mh: 0.6, drop: 0.06, pow: 1.3, z0: 0.3 };
  const hk = skull(head, HS, MASK, { seg: [28, 20] }), hdef = hk.geometry.userData.def;
  const jawG = new THREE.Group(); jawG.position.set(0, -0.12, 0.02); jawG.rotation.x = 0.35; head.add(jawG);
  part(jawG, skullGeo({ w: 0.1, h: 0.05, d: 0.11, len: 0.08, mw: 0.5, mh: 0.7, top: 0.5, pow: 1.1 }, 20, 14), MASK, { p: [0, -0.02, 0.04], ol: 0.06 });
  part(head, G.ball, '#4a1010', { p: [0, -0.13, 0.11], s: [0.085, 0.06, 0.1], ol: 0 });
  for (const s of [-1, 1]) {
    teethRow(head, [s * 0.085, -0.1, 0.08], [s * 0.025, -0.11, 0.2], 3, [0, -1, 0.05], 0.075, 0.016, '#fff8ea', { fangs: 1, fangK: 1.3 });
    teethRow(jawG, [s * 0.07, 0.0, 0.05], [s * 0.025, 0.0, 0.17], 3, [0, 1, 0.05], 0.06, 0.014, '#fff8ea');
    spike(head, [s * 0.09, 0.12, -0.02], [s * 0.45, 1, -0.2], 0.2, 0.045, MASK, 0.3);
    browOn(head, hdef, s, 0.06, 0.06, { len: 0.08, th: 0.026, ang: 0.6, color: '#a8401c', depth: 0.022, arch: 0.0 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, hdef, s, 0.06, 0.03, 0.034, { white: '#2a1410', iris: '#e8402a', h: 0.5, tilt: 0.6, brow: null, pr: 0.9, fwd: 0.7 }));
  const blaze = [];
  for (let i = 0; i < 9; i++) { const th = -1.9 + i * 0.475; blaze.push(flame(head, [Math.sin(th) * 0.15, 0.05 + Math.cos(th) * 0.1, -0.1 - Math.abs(Math.cos(th)) * 0.05], 0.42 + (i % 3) * 0.1, { ...fl, rz: -th * 0.8 - 0.15, ry: 0 })); }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5; arms[0].rotation.x = -s * 0.4; arms[1].rotation.x = s * 0.4;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    tail.rotation.y = Math.sin(t * 2.2) * 0.25;
    head.rotation.z = Math.sin(t * 1.5) * 0.06; jawG.rotation.x = 0.35 + Math.sin(t * 2.6) * 0.06;
    for (let i = 0; i < blaze.length; i++) blaze[i].scale.y = (0.42 + (i % 3) * 0.1) * (1 + 0.2 * Math.sin(t * 11 + i * 1.7));
    blink(t, eyes, 3.1, 1.2);
  } };
};

// ---- Leaf Whirl: a grey round beast in a turning teal ruff, orange horns, a bushy tail, leaves swirling round ----
N.leaf_whirl = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GREY = '#cdc8c0', TEAL = '#3cc0b6', TEALL = '#86dcc0', ORA = '#e0602a', RED = '#a8322a', YEL = '#f2c83c';
  part(body, G.ball, GREY, { p: [0, 0.6, -0.08], s: [0.46, 0.44, 0.52], ol: 0.06 });
  for (const z of [0.05, -0.18]) part(body, new THREE.TorusGeometry(1, 0.012, 6, 32), '#8a8680', { p: [0, 0.6, z], s: [0.455, 0.435, 1], ol: 0 });
  const legs = [[-1, 0.2], [1, 0.2], [-1, -0.35], [1, -0.35]].map(([s, z]) => {
    const g = new THREE.Group(); g.position.set(s * 0.3, 0.36, z); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.04, -0.15, 0.02], [s * 0.05, -0.28, 0.04]], 0.09, z > 0 ? RED : '#c84a2a', (u) => 1 - 0.15 * u);
    part(g, G.ball, GREY, { p: [s * 0.05, -0.3, 0.06], s: [0.1, 0.06, 0.12], ol: 0.3 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.05 + k * 0.05, -0.32, 0.15], [k * 0.4, -0.2, 1], 0.08, 0.028, ORA);
    return g;
  });
  // the ruff, a ring of teal leaf spikes round the face
  const ruff = new THREE.Group(); ruff.position.set(0, 0.68, 0.3); body.add(ruff);
  const RF = slab(leafPts(0.12, 0.3, 8, 0.8), 0.04);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, g = new THREE.Group(); g.rotation.z = a; ruff.add(g); part(g, RF, i % 3 === 2 ? TEALL : TEAL, { p: [0, 0.24, 0], r: [-0.25, 0, 0.3], ol: 0.03 }); }
  part(ruff, G.cyl, GREY, { r: [Math.PI / 2, 0, 0], s: [0.27, 0.05, 0.27], ol: 0.08 });
  // the face, deep in a hood: a dark cowl rim round a pale mask that narrows to a pointed chin; an orange V of a
  // crest comes down from the horns to a beak point between big round teal eyes; a zigzag grin of teeth below
  part(ruff, new THREE.TorusGeometry(0.235, 0.05, 10, 32), '#3a2a2e', { p: [0, 0, 0.05], ol: 0.03 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.68, 0.36); body.add(head);
  const HS = { w: 0.2, h: 0.2, d: 0.14, top: 0.95, under: 1.05, pinch: 0.5, cheek: 0.05, brow: 0.02, browY: 0.35, len: 0.05, mw: 0.5, mh: 0.5, drop: 0.07, pow: 1.4, z0: 0.4 };
  const hk = skull(head, HS, '#dcd8cf'), hdef = hk.geometry.userData.def;
  for (const s of [-1, 1]) browOn(head, hdef, s, 0.07, 0.045, { len: 0.17, th: 0.045, ang: 0.7, color: ORA, depth: 0.025, arch: 0.05, fwd: 0.5 });
  const nq = onFace(hdef, 0, -0.015, 0.004);
  part(head, G.cone, ORA, { p: nq.p, r: [Math.PI + 0.35, 0, 0], s: [0.035, 0.09, 0.03], ol: 0.3 });
  const eyes = [-1, 1].map((s) => eyeOn(head, hdef, s, 0.085, -0.005, 0.055, { iris: '#3cc0a0', h: 0.62, tilt: 0.45, brow: null, pr: 1.45, fwd: 0.7 }));
  const mq = onFace(hdef, 0, -0.1, 0.004);
  const mo = grin(head, mq.p, 0.1, 0.06, { zig: true, n: 6, bend: 6, teeth: '#f6eec0' }); orient(mo, mq.n.clone().add(V([0, 0.2, 1.2])).normalize());
  // the horns, sweeping up
  for (const s of [-1, 1]) {
    ttube(head, [[s * 0.08, 0.14, 0.02], [s * 0.18, 0.32, -0.04], [s * 0.3, 0.55, -0.12], [s * 0.42, 0.78, -0.2]], 0.05, ORA, (u) => 1 - 0.85 * u);
    ttube(head, [[s * 0.1, 0.15, 0.05], [s * 0.2, 0.32, 0.0], [s * 0.31, 0.54, -0.08]], 0.018, YEL, (u) => 1 - 0.7 * u, { ol: 0 });
  }
  // a teal plume on top and the bushy tail
  const plume = new THREE.Group(); plume.position.set(0, 1.0, 0.0); body.add(plume);
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); g.rotation.set(-0.5, 0, (i - 1) * 0.35); plume.add(g); part(g, slab(leafPts(0.08, 0.38 - Math.abs(i - 1) * 0.1), 0.04), i === 1 ? TEALL : TEAL, { ol: 0.03 }); }
  const tail = new THREE.Group(); tail.position.set(0, 0.7, -0.55); body.add(tail);
  const TF = slab(leafPts(0.13, 0.5, 9, 0.8), 0.05);
  [[0, TEAL], [0.5, GREY], [-0.5, ORA], [0.9, TEALL], [-0.9, GREY]].forEach(([a, c]) => { const g = new THREE.Group(); g.rotation.set(-0.7, Math.PI / 2, a * 0.6); tail.add(g); part(g, TF, c, { ol: 0.03 }); });
  // autumn leaves whirling round it
  const whirl = new THREE.Group(); body.add(whirl);
  const LV = slab(leafPts(0.05, 0.13), 0.02);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; part(whirl, LV, ['#e0602a', '#f2c83c', '#a8322a'][i % 3], { p: [Math.cos(a) * 0.75, 0.3 + (i % 3) * 0.3, Math.sin(a) * 0.75], r: [a, a * 2, a], ol: 0.03 }); }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.6) : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.5; legs[1].rotation.x = legs[2].rotation.x = -s * 0.5;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    ruff.rotation.z = t * (moving ? 2.5 : 0.8);
    whirl.rotation.y = t * 1.6; whirl.position.y = Math.sin(t * 1.3) * 0.05;
    tail.rotation.x = Math.sin(t * 3) * 0.12; tail.rotation.y = Math.sin(t * 2) * 0.2;
    plume.rotation.z = Math.sin(t * 4) * 0.1;
    blink(t, eyes, 3.3, 0.6);
  } };
};

// ---- Iron Pinecone: a golden pinecone head with eyes peeking between the scales, a scaled body on clawed feet ----
N.iron_pinecone = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#c9a648', GOLDL = '#e2c66a', GOLDD = '#9a7a30', SKIN = '#67616e';
  const SC = slab([[0, 0], [0.07, 0.01], [0.115, 0.06], [0.12, 0.13], [0.07, 0.2], [0, 0.27], [-0.07, 0.2], [-0.12, 0.13], [-0.115, 0.06], [-0.07, 0.01]], 0.03);
  const BACK = V([0, 0.25, -1]).normalize();
  // the body and its scales, pointing back
  const BC = [0, 0.48, -0.15], BS = [0.32, 0.28, 0.48];
  part(body, G.ball, GOLDD, { p: BC, s: BS, ol: 0.06 });
  const tb = new THREE.Group(), tt = new THREE.Group(), th = new THREE.Group();
  for (let r = 0; r < 5; r++) for (let i = 0; i < 7; i++) {
    const q = ellZ(BC, BS, 0.55 + r * 0.42, (i - 3) * 0.42 + (r % 2) * 0.21);
    const m = part(tb, SC, (i + r) % 3 ? GOLD : GOLDL, { p: q.p, s: [1.2, 1.2, 1.2], ol: 0 }); orient(m, q.n, BACK); m.rotateX(0.55);
  }
  bake(body, tb);
  // the tail, a cone of scales
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.6); tail.rotation.x = -0.6; body.add(tail);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + r * 0.6, rr = 0.15 - r * 0.03; const m = part(tt, SC, (i + r) % 2 ? GOLD : GOLDL, { p: [Math.sin(a) * rr, Math.cos(a) * rr, -r * 0.1], s: [0.9 - r * 0.12, 0.9 - r * 0.12, 0.9], ol: 0 }); orient(m, V([Math.sin(a), Math.cos(a), 0]), V([0, 0, -1])); m.rotateX(0.5); }
  bake(tail, tt);
  // legs
  const legs = [[-1, 0.12], [1, 0.12], [-1, -0.38], [1, -0.38]].map(([s, z]) => {
    const g = new THREE.Group(); g.position.set(s * 0.26, 0.36, z); body.add(g);
    ttube(g, [[0, 0, 0], [s * 0.12, -0.12, 0.02], [s * 0.16, -0.28, 0.06]], 0.07, SKIN);
    part(g, G.ball, GOLD, { p: [s * 0.16, -0.3, 0.1], s: [0.09, 0.05, 0.12], ol: 0.3 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.16 + k * 0.05, -0.31, 0.2], [k * 0.4, -0.25, 1], 0.12, 0.03, GOLDL);
    return g;
  });
  // the pinecone head: a tall cone of scales coming to a point, the face peeking out at its foot: big white eyes
  // pressed under the scale helmet, a scale ridge running down between them like a beak, a small fanged mouth
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.95, 0.22); body.add(head);
  part(head, lathe([[0, -0.33], [0.18, -0.3], [0.28, -0.16], [0.3, 0.02], [0.26, 0.2], [0.17, 0.36], [0.07, 0.46], [0, 0.5]], 28), GOLDD, { ol: 0.06 });
  const eyes = [-1, 1].map((s) => sharpEye(head, s * 0.12, -0.13, 0.27, 0.11, s, { h: 0.85, tilt: 0.35, ry: s * 0.4, brow: null, pr: 0.9 }));
  for (const s of [-1, 1]) { const m = part(head, fslab([[-0.13, 0.0], [0.12, 0.05], [0.13, 0.09], [-0.12, 0.06]].map(([x, y]) => [x * s, y]), 0.04), GOLD, { p: [s * 0.12, -0.08, 0.29], r: [0, s * 0.4, s * 0.38], ol: 0.03 }); }
  const ridge = part(head, fslab([[0, 0.12], [0.05, 0.04], [0.035, -0.08], [0, -0.13], [-0.035, -0.08], [-0.05, 0.04]], 0.05), GOLDL, { p: [0, -0.1, 0.31], r: [-0.25, 0, 0], ol: 0.03 });
  grin(head, [0, -0.26, 0.24], 0.06, 0.04, { zig: true, n: 4, bend: 4, mouth: '#2e2a30' });
  for (let r = 0; r < 7; r++) {
    const n = r === 0 ? 4 : 7, el = 1.35 - r * 0.36;
    for (let i = 0; i < n; i++) {
      const az = i / n * Math.PI * 2 + r * 0.45, q = ell([0, 0.02, 0], [0.29 - Math.max(0, el) * 0.08, 0.42, 0.29 - Math.max(0, el) * 0.08], az, el);
      if (q.n.z > 0.45 && el < 0.2 && el > -0.7) continue;
      const m = part(th, SC, (i + r) % 2 ? GOLD : GOLDL, { p: q.p, s: [1.2, 1.2, 1.2], ol: 0 });
      orient(m, q.n, UP); m.rotateX(0.6 + r * 0.04);
    }
  }
  bake(head, th);
  part(head, G.cone, GOLDL, { p: [0, 0.52, 0], s: [0.06, 0.14, 0.06], ol: 0.3 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 3) : 0;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.5; legs[1].rotation.x = legs[2].rotation.x = -s * 0.5;
    body.position.y = moving ? Math.abs(s) * 0.03 : 0;
    head.rotation.z = moving ? s * 0.05 : Math.sin(t * 1.2) * 0.04;
    head.rotation.x = Math.sin(t * 0.9) * 0.04;
    tail.rotation.y = Math.sin(t * 2.4) * 0.25;
    blink(t, eyes, 3.7, 0.3);
  } };
};

export default N;
