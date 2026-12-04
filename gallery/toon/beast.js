// The beast family in cartoon 3D, built from the paintings in the hero style (cut/<id>.png).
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

// a limb: a tube from the hip, a paw at its end and claws
function limb(parent, at, pts, r, color, { f = (u) => 1 - 0.25 * u, paw = null, ps = [0.1, 0.06, 0.13], claw = null, cl = 0.1, cr = 0.03, n = 3, spread = 0.045 } = {}) {
  const g = new THREE.Group(); g.position.set(...at); parent.add(g);
  ttube(g, pts, r, color, f);
  const e = pts[pts.length - 1];
  if (paw) part(g, G.ball, paw, { p: [e[0], e[1], e[2] + ps[2] * 0.3], s: ps, ol: 0.3 });
  if (claw) for (let k = 0; k < n; k++) { const o = k - (n - 1) / 2; spike(g, [e[0] + o * spread, e[1] - ps[1] * 0.3, e[2] + ps[2] * 0.95], [o * 0.4, -0.3, 1], cl, cr, claw); }
  return g;
}
// legs in order front-left, front-right, back-left, back-right; diagonal pairs swing together
function trot(legs, t, moving, rate = 2.4, amp = 0.5) {
  const s = moving ? Math.sin(t * Math.PI * rate) : 0;
  legs[0].rotation.x = legs[3].rotation.x = s * amp;
  legs[1].rotation.x = legs[2].rotation.x = -s * amp;
  return s;
}
// scale slabs along a curve, fanned round its top
function scalesAlong(parent, pts, n, color2, SC, { from = 0.05, to = 0.95, sides = [-0.9, 0, 0.9], k = 1, lift = 0.5, ol = 0.03 } = {}) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V)), p = new THREE.Vector3(), tn = new THREE.Vector3(), up = new THREE.Vector3(), sd = new THREE.Vector3(), nn = new THREE.Vector3();
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = from + (to - from) * i / (n - 1); curve.getPointAt(u, p); curve.getTangentAt(u, tn);
    up.set(0, 1, 0).addScaledVector(tn, -tn.y).normalize(); sd.crossVectors(tn, up);
    sides.forEach((a, j) => {
      nn.copy(up).multiplyScalar(Math.cos(a)).addScaledVector(sd, Math.sin(a)).normalize();
      const sc = k * (1 - 0.5 * u);
      const m = part(parent, SC, color2[(i + j) % color2.length], { p: [p.x + nn.x * 0.06 * sc, p.y + nn.y * 0.06 * sc, p.z + nn.z * 0.06 * sc], s: [sc, sc, sc], ol });
      orient(m, nn.clone(), tn.clone()); m.rotateX(lift); out.push(m);
    });
  }
  return out;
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

const B = {};

// ---- Ember Fox: a tall orange fox on its hind legs, a mane of fire, a great bushy tail burning at the tip ----
B.ember_fox = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const OR = '#d9762e', ORD = '#b85a22', WH = '#f4efe6', DK = '#3a2420', YEL = '#f6c843';
  const fl = { outer: '#e0562a', mid: '#f29a32', inner: '#fbd94e' };
  const legs = [-1, 1].map((s) => limb(body, [s * 0.13, 0.86, -0.06], [[0, 0, 0], [s * 0.03, -0.28, 0.12], [s * 0.02, -0.58, -0.06], [s * 0.02, -0.79, 0.04]], 0.085, OR, { f: (u) => 1.15 - 0.6 * u, paw: OR, ps: [0.07, 0.05, 0.11], claw: DK, cl: 0.08, cr: 0.022, spread: 0.035 }));
  ttube(body, [[0, 0.82, -0.06], [0, 1.0, -0.02], [0, 1.18, 0.02], [0, 1.34, 0.03]], 0.15, OR, (u) => 1.1 - 1.3 * u + 1.35 * u * u);
  part(body, slab([[-0.13, 0.16], [0.13, 0.16], [0.06, -0.1], [0, -0.3], [-0.06, -0.1]], 0.03, 2.5), WH, { p: [0, 1.16, 0.17], ol: 0 });
  const arms = [-1, 1].map((s) => {
    const g = limb(body, [s * 0.19, 1.3, 0.03], [[0, 0, 0], [s * 0.12, -0.2, 0.04], [s * 0.17, -0.38, 0.14], [s * 0.18, -0.48, 0.2]], 0.055, OR, { f: (u) => 1.1 - 0.3 * u });
    part(g, G.ball, OR, { p: [s * 0.18, -0.52, 0.22], s: [0.07, 0.07, 0.07], ol: 0.3 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.18 + k * 0.03, -0.56, 0.27], [k * 0.3, -1, 0.6], 0.07, 0.018, DK);
    return g;
  });
  // the tail: bushy, white beneath, burning at its tip
  const tail = new THREE.Group(); tail.position.set(0, 0.85, -0.18); body.add(tail);
  const TP = [[0, 0, 0], [0.12, -0.15, -0.25], [0.38, -0.2, -0.42], [0.62, 0.0, -0.42], [0.75, 0.3, -0.32]];
  ttube(tail, TP, 0.15, OR, (u) => 0.4 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.05)), { seg: 30 });
  ttube(tail, TP.map(([x, y, z]) => [x * 0.98, y - 0.05, z]), 0.12, WH, (u) => 0.3 + 0.9 * Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.05)), { seg: 30, ol: 0 });
  const tailFire = [flame(tail, [0.76, 0.32, -0.32], 0.55, { ...fl, rz: -0.4 }), flame(tail, [0.62, 0.18, -0.36], 0.4, { ...fl, rz: -1.0 })];
  // the head: a narrow wedge of a face drawn to a pointed snout, white from the muzzle down over the cheeks,
  // narrow slanted yellow eyes under dark brows, a stern closed mouth, very tall black-tipped ears, a mane of fire
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.52, 0.06); body.add(head);
  const SK = { w: 0.105, h: 0.1, d: 0.105, top: 0.85, under: 0.8, pinch: 0.4, cheek: 0.22, cheekY: -0.4, brow: 0.014, browY: 0.36, back: 1.1, len: 0.15, mw: 0.28, mh: 0.32, drop: 0.035, pow: 1.15, z0: 0.25, flatNose: 0.25 };
  const sk = skull(head, SK, OR, { paint: (X, Y, Z, x, y, z) => (z > 0.6 && !(y > 0.4 && Math.abs(x) < 0.22)) || (y < 0.1 - 0.4 * (1 - z) && z > -0.35) ? WH : OR }), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0.12);
  part(head, G.ball, DK, { p: tip.p, s: [0.016, 0.012, 0.014], ol: 0 });
  lineOn(head, def, -0.04, 0.04, { r: 0.005, color: DK, bow: 0.01 });
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) tuft(head, [s * 0.085, -0.045 - k * 0.022, 0.02 - k * 0.01], [s * 0.8, -0.35 - k * 0.2, -0.3], [s * 0.2, 0, 1], { w: 0.02, len: 0.1 - k * 0.015, color: WH });
    const ear = earSlab(head, [s * 0.055, 0.07, -0.03], { w: 0.058, h: 0.3, color: OR, inner: '#f2dcc0', tipC: DK, depth: 0.03, round: 0.25, rx: -0.12, ry: s * 0.3, rz: -s * 0.2 });
    spike(ear, [0, 0.29, 0], [s * 0.1, 1, 0], 0.08, 0.012, DK, 0);
    browOn(head, def, s, 0.047, 0.018, { len: 0.05, th: 0.011, ang: 0.5, color: DK, depth: 0.012, arch: 0.1 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.044, 0.0, 0.029, { white: YEL, h: 0.45, tilt: 0.65, brow: null, slit: true, pr: 1.2, fwd: 0.8 }));
  const mane = [];
  for (let i = 0; i < 6; i++) { const th = (i < 3 ? -1 : 1) * (1.2 + (i % 3) * 0.45); mane.push(flame(head, [Math.sin(th) * 0.15, -0.06 + Math.cos(th) * 0.06, -0.08], 0.3 + (i % 2) * 0.1, { ...fl, rz: -th * 0.9 })); }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5; arms[0].rotation.x = -s * 0.4; arms[1].rotation.x = s * 0.4;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    tail.rotation.y = Math.sin(t * 2.2) * 0.25; tail.rotation.z = Math.sin(t * 1.7) * 0.06;
    head.rotation.z = Math.sin(t * 1.3) * 0.05;
    for (let i = 0; i < mane.length; i++) mane[i].scale.y = (0.3 + (i % 2) * 0.1) * (1 + 0.2 * Math.sin(t * 10 + i * 1.8));
    tailFire[0].scale.y = 0.55 * (1 + 0.2 * Math.sin(t * 9)); tailFire[1].scale.y = 0.4 * (1 + 0.25 * Math.sin(t * 11 + 1));
    blink(t, eyes, 3.4, 0.5);
  } };
};

// ---- Shell Otter: a teal otter on its hind legs, a scallop shell raised high, a round shield, a long tail ----
B.otter_brute = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TE = '#3fb8b8', BL = '#3a5ab0', TL = '#76d2c8', SH = '#a8e6d6', SHD = '#6cbcae';
  const legs = [-1, 1].map((s) => limb(body, [s * 0.15, 0.6, -0.05], [[0, 0, 0], [s * 0.04, -0.2, 0.1], [s * 0.03, -0.42, -0.04], [s * 0.03, -0.52, 0.04]], 0.1, TE, { f: (u) => 1.15 - 0.5 * u, paw: BL, ps: [0.08, 0.05, 0.13], claw: '#e8f0f0', cl: 0.06, cr: 0.022, spread: 0.04 }));
  ttube(body, [[0, 0.58, -0.06], [0, 0.85, -0.02], [0, 1.12, 0.03]], 0.19, TE, (u) => 1.05 - 0.2 * u);
  part(body, G.ball, BL, { p: [0, 0.62, -0.08], s: [0.2, 0.12, 0.18], ol: 0 });
  part(body, G.ball, TE, { p: [0, 1.13, 0.03], s: [0.15, 0.09, 0.15], ol: 0.06 });
  // the head: a cat-like otter skull, flat on top, a short blunt muzzle, a blue mask over the brow and small pointed
  // ears, white slanted eyes under heavy blue brows, a wide clenched grin of teeth
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.28, 0.06); body.add(head);
  const SK = { w: 0.13, h: 0.115, d: 0.125, top: 0.75, under: 0.85, pinch: 0.15, cheek: 0.15, cheekY: -0.3, brow: 0.02, browY: 0.35, back: 1.1, len: 0.085, mw: 0.66, mh: 0.62, drop: 0.03, pow: 1.4, z0: 0.3, flatNose: 0.3 };
  const sk = skull(head, SK, TE, { paint: (X, Y, Z, x, y, z) => (y > 0.32 - 0.12 * Math.abs(x) || (z < -0.2 && y > 0.05)) ? BL : TE }), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0.1);
  part(head, G.ball, '#1e2a50', { p: tip.p, s: [0.025, 0.017, 0.016], ol: 0 });
  const mq = onSkull(def, 0, -0.32, 0.004);
  const mo = grin(head, mq.p, 0.058, 0.032, { n: 7, bend: 7, mid: true }); orient(mo, mq.n.clone().add(V([0, 0.3, 1])).normalize());
  for (const s of [-1, 1]) {
    earSlab(head, [s * 0.085, 0.065, -0.04], { w: 0.045, h: 0.08, color: BL, inner: TE, depth: 0.025, round: 0.5, rx: -0.2, ry: s * 0.4, rz: -s * 0.55 });
    browOn(head, def, s, 0.054, 0.03, { len: 0.07, th: 0.026, ang: 0.55, color: BL, depth: 0.02, arch: 0.05, fwd: 1.0 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.057, 0.01, 0.036, { h: 0.5, tilt: 0.5, brow: null, pr: 0.7, fwd: 1.2 }));
  // the left arm holds the scallop shell high
  const armL = limb(body, [-0.2, 1.1, 0.0], [[0, 0, 0], [-0.12, 0.12, 0.04], [-0.16, 0.3, 0.06]], 0.06, TE);
  part(armL, G.ball, BL, { p: [-0.16, 0.33, 0.06], s: [0.06, 0.06, 0.06], ol: 0.3 });
  const shell = new THREE.Group(); shell.position.set(-0.14, 0.38, 0.06); shell.rotation.set(-0.25, 0.2, 0.35); shell.scale.setScalar(1.35); armL.add(shell);
  const CS = [0, 0.2, 0], CR = [0.24, 0.21, 0.16];
  part(shell, G.ball, SH, { p: CS, s: CR, ol: 0.05 });
  part(shell, G.ball, '#e8f4dc', { p: [0, 0.05, 0.02], s: [0.2, 0.06, 0.14], ol: 0.08 });
  for (let i = 0; i < 7; i++) { const a = -1.1 + i / 6 * 2.2, pts = []; for (let k = 0; k <= 6; k++) { const el = -0.9 + k * 0.38, q = ell(CS, CR, a * 0.75, el); pts.push([q.p[0] * 1.02, q.p[1], q.p[2] * 1.02]); } ttube(shell, pts, 0.008, '#5a9c90', () => 1, { ol: 0, unlit: true, rs: 5 }); }
  part(shell, new RoundedBoxGeometry(0.14, 0.06, 0.08, 2, 0.02), SHD, { p: [0, 0.0, 0.0], ol: 0.03 });
  // the right arm bears the shield
  const armR = limb(body, [0.2, 1.08, 0.02], [[0, 0, 0], [0.1, -0.18, 0.08], [0.14, -0.3, 0.18]], 0.06, TE);
  const shield = new THREE.Group(); shield.position.set(0.17, -0.28, 0.25); shield.rotation.set(0, 0.45, -0.15); armR.add(shield);
  part(shield, G.cyl, '#8a5030', { r: [Math.PI / 2, 0, 0], s: [0.25, 0.05, 0.3], ol: 0.06 });
  part(shield, G.cyl, '#6a2e2a', { p: [0, -0.1, 0.005], r: [Math.PI / 2, 0, 0], s: [0.2, 0.05, 0.12], ol: 0 });
  const rim = part(shield, new THREE.TorusGeometry(1, 0.1, 8, 36), '#b8bcc0', { s: [0.25, 0.3, 0.35], ol: 0.06 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; part(shield, G.ballLo, '#d8dce0', { p: [Math.sin(a) * 0.25, Math.cos(a) * 0.3, 0.04], s: [0.018, 0.018, 0.012], ol: 0 }); }
  for (const x of [-0.05, 0.05]) part(shield, new RoundedBoxGeometry(0.035, 0.3, 0.02, 2, 0.008), '#f0f0e8', { p: [x, 0, 0.035], r: [0, 0, x * 3], ol: 0.03 });
  // the long tail
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.18); body.add(tail);
  ttube(tail, [[0, 0, 0], [-0.25, -0.15, -0.25], [-0.55, 0.05, -0.3], [-0.62, 0.45, -0.2], [-0.5, 0.62, -0.12]], 0.065, TE, (u) => 1 - 0.8 * u, { seg: 30 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    body.rotation.z = moving ? s * 0.04 : 0;
    armL.rotation.z = Math.sin(t * (moving ? 4.4 : 1.6)) * 0.08;
    armR.rotation.x = moving ? -s * 0.15 : 0;
    tail.rotation.y = Math.sin(t * 2) * 0.25;
    blink(t, eyes, 3.6, 0.8);
  } };
};

// ---- Moss Bear: a chubby brown bear, a sneering grin, a bush of leaves growing on its back ----
B.moss_bear = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = '#7a6656', BRD = '#5e4c40', CR = '#d8ccb0', CL = '#1e1a18';
  part(body, G.ball, BR, { p: [0, 0.62, -0.1], s: [0.52, 0.46, 0.72], ol: 0.06 });
  part(body, G.ball, CR, { p: [0, 0.48, 0.3], s: [0.4, 0.32, 0.36], ol: 0 });
  const legs = [[-1, 0.36], [1, 0.36], [-1, -0.52], [1, -0.52]].map(([s, z]) => limb(body, [s * 0.33, 0.42, z], [[0, 0, 0], [0, -0.2, 0.02], [0, -0.3, 0.04]], 0.14, BR, { f: () => 1, paw: BR, ps: [0.15, 0.08, 0.17], claw: CL, cl: 0.09, cr: 0.03, n: 4, spread: 0.06 }));
  part(body, G.ball, BR, { p: [0, 0.7, -0.8], s: [0.08, 0.08, 0.07], ol: 0.2 });
  // the bush on its back
  const bush = new THREE.Group(); body.add(bush);
  for (const [x, y, z, r] of [[0, 1.02, -0.15, 0.34], [-0.26, 0.97, -0.35, 0.25], [0.26, 0.97, -0.3, 0.25], [0, 0.97, -0.55, 0.25], [0.0, 1.0, 0.12, 0.24], [-0.3, 0.95, 0.0, 0.2], [0.3, 0.95, 0.02, 0.2]]) part(bush, lumpy(2, 0.08, r, r * 0.7, r, 7), '#6aa83a', { p: [x, y, z], ol: 0.05 });
  const LV = slab(leafPts(0.13, 0.28, 8, 0.7), 0.03), LC = ['#8cc84a', '#c8e070', '#6fae3a', '#a6d65a'];
  const tl = new THREE.Group();
  for (let i = 0; i < 40; i++) {
    const q = ellZ([0, 0.7, -0.15], [0.52, 0.52, 0.72], 0.5 + ((i * 0.37) % 1) * 1.9, ((i * 0.618) % 1 - 0.5) * 2.6);
    const m = part(tl, LV, LC[i % 4], { p: [q.p[0], q.p[1] + 0.1, q.p[2]], ol: 0 });
    orient(m, q.n, V([Math.sin(i * 2.1), 0.3, Math.cos(i * 2.1)]).normalize()); m.rotateX(0.35 + (i % 3) * 0.2);
  }
  bake(bush, tl);
  // the head: broad and flat-topped with heavy jowls, sunk on the shoulders; a wide blunt cream muzzle with a black
  // nose, small black eyes narrowed under dark brows in pale patches, round ears, a wide smug grin full of teeth
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.86, 0.58); body.add(head);
  const SK = { w: 0.3, h: 0.24, d: 0.22, top: 0.78, under: 0.9, cheek: 0.16, cheekY: -0.35, brow: 0.03, browY: 0.4, len: 0.14, mw: 0.5, mh: 0.5, drop: 0.07, pow: 1.4, z0: 0.35, flatNose: 0.4 };
  const sk = skull(head, SK, BR, { paint: (X, Y, Z) => (Z > 0.19 && Y < 0.025) || (Y < -0.1 && Z > 0.12 && Math.abs(X) < 0.16) ? CR : BR }), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0.18);
  part(head, G.ball, CL, { p: tip.p, s: [0.06, 0.035, 0.04], ol: 0 });
  const mq = onFace(def, 0, -0.105, 0.006);
  const mo = grin(head, mq.p, 0.1, 0.06, { n: 8, bend: 5 }); orient(mo, mq.n.clone().add(V([0, 0, 0.8])).normalize());
  for (const s of [-1, 1]) {
    part(head, G.ball, BR, { p: [s * 0.21, 0.17, -0.04], s: [0.085, 0.085, 0.045], ol: 0.2 }); part(head, G.ball, CR, { p: [s * 0.21, 0.17, 0.0], s: [0.05, 0.05, 0.02], ol: 0 });
    browOn(head, def, s, 0.11, 0.105, { len: 0.11, th: 0.034, ang: 0.6, color: CL, depth: 0.025, arch: 0.08, fwd: 0.9 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.1, 0.075, 0.036, { white: '#f4f0e6', iris: CL, pupil: CL, pr: 1.7, h: 0.42, tilt: 0.5, brow: null, fwd: 0.9 }));
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 1.8, 0.4);
    body.position.y = moving ? Math.abs(s) * 0.04 : Math.sin(t * 1.8) * 0.01;
    body.rotation.z = moving ? s * 0.04 : 0;
    head.rotation.y = Math.sin(t * 0.9) * 0.12; head.rotation.x = moving ? Math.abs(s) * 0.05 : 0;
    bush.rotation.z = Math.sin(t * (moving ? 7 : 2)) * 0.015;
    blink(t, eyes, 3.8, 1.1);
  } };
};

// ---- Rock Pangolin: an upright pangolin in rocky orange scales, a scaly mane, a grinning pointed snout ----
B.rock_pangolin = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SC1 = '#e09a50', SC2 = '#b8643a', CR = '#f2dca8', CL = '#f6e6c0', SK = '#b8683a';
  const SC = slab([[0, 0], [0.08, 0.02], [0.13, 0.1], [0.11, 0.2], [0, 0.3], [-0.11, 0.2], [-0.13, 0.1], [-0.08, 0.02]], 0.03);
  const legs = [-1, 1].map((s) => limb(body, [s * 0.15, 0.7, -0.05], [[0, 0, 0], [s * 0.05, -0.25, 0.12], [s * 0.04, -0.5, -0.04], [s * 0.04, -0.64, 0.06]], 0.085, SK, { f: (u) => 1.2 - 0.5 * u, paw: SC2, ps: [0.08, 0.05, 0.12], claw: CL, cl: 0.15, cr: 0.03, spread: 0.05 }));
  for (const s of [-1, 1]) { const m = part(legs[(s + 1) / 2], SC, SC1, { p: [s * 0.06, -0.12, 0.12], s: [1.1, 1.1, 1.1], ol: 0.03 }); orient(m, V([s * 0.4, 0.2, 1]).normalize(), V([0, -1, 0])); }
  ttube(body, [[0, 0.68, -0.05], [0, 0.95, 0], [0, 1.2, 0.05]], 0.17, SK, (u) => 1.1 - 0.15 * u);
  // belly plates
  const tb = new THREE.Group(), tm = new THREE.Group(), tt = new THREE.Group();
  for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.08, y = 1.12 - r * 0.12, m = part(tb, SC, r % 2 ? CR : '#e8c890', { p: [x, y, 0.17 + 0.02 * (1 - Math.abs(i - 1))], s: [0.8, 0.7, 0.8], ol: 0 }); orient(m, V([x * 2, 0.2, 1]).normalize(), V([0, -1, 0.1])); m.rotateX(0.2); }
  // back scales and the mane
  const mane = new THREE.Group(); mane.position.set(0, 1.22, -0.02); body.add(mane);
  const PT = slab(leafPts(0.1, 0.34, 8, 0.75), 0.035);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 11; i++) {
    const th = -2.5 + i * 0.5 + ring * 0.25, g = new THREE.Group(); g.position.set(0, 0.12 - ring * 0.04, -0.06 - ring * 0.05); g.rotation.set(-0.35 - ring * 0.25, 0, th); tm.add(g);
    part(g, PT, (i + ring) % 3 ? SC1 : SC2, { p: [0, 0.05, 0], s: [1, 1.1 - ring * 0.15 + (i % 2) * 0.15, 1], ol: 0 });
  }
  for (let i = 0; i < 6; i++) { const a = Math.PI + (i - 2.5) * 0.45, m = part(tm, SC, i % 2 ? SC1 : SC2, { p: [Math.sin(a) * 0.14, 0.05, Math.cos(a) * 0.14], s: [1.7, 1.7, 1.7], ol: 0 }); orient(m, V([Math.sin(a), 0, Math.cos(a)]), UP); m.rotateX(0.3); }
  bake(mane, tm);
  scalesAlong(tb, [[0, 1.15, -0.15], [0, 0.95, -0.2], [0, 0.75, -0.2]], 3, [SC1, SC2], SC, { sides: [-0.8, 0, 0.8], k: 1.4, lift: 0.4, ol: 0 });
  // arms
  const arms = [-1, 1].map((s) => limb(body, [s * 0.2, 1.12, 0.05], [[0, 0, 0], [s * 0.1, -0.2, 0.08], [s * 0.12, -0.36, 0.16]], 0.055, SK, { paw: SK, ps: [0.06, 0.05, 0.07], claw: CL, cl: 0.1, cr: 0.022, spread: 0.03 }));
  // the head: a long narrow reptile face tapering to a downturned snout, a pinched chin, scales over the brow,
  // pointed ears swept up and back, narrow red eyes slanted under a heavy ridge, a wide grin of teeth along the snout
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.4, 0.1); body.add(head);
  const HS = { w: 0.1, h: 0.125, d: 0.11, top: 0.9, under: 0.85, pinch: 0.45, brow: 0.022, browY: 0.3, back: 1.1, len: 0.14, mw: 0.5, mh: 0.5, drop: 0.07, pow: 1.2, z0: 0.2, flatNose: 0.2 };
  const sk = skull(head, HS, CR), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0.1);
  part(head, G.ball, '#5a3020', { p: tip.p, s: [0.016, 0.012, 0.012], ol: 0 });
  const mq = onFace(def, 0, -0.055, 0.006);
  const mo = grin(head, mq.p, 0.07, 0.03, { n: 9, bend: 10 }); orient(mo, mq.n.clone().add(V([0, 0, 2.5])).normalize());
  for (const s of [-1, 1]) {
    earSlab(head, [s * 0.06, 0.07, -0.03], { w: 0.04, h: 0.15, color: CR, inner: SC1, depth: 0.025, round: 0.2, rx: -0.55, ry: s * 0.3, rz: -s * 0.35 });
    browOn(head, def, s, 0.042, 0.035, { len: 0.06, th: 0.022, ang: 0.5, color: SC2, depth: 0.02, arch: 0.05, fwd: 0.8 });
  }
  const FSC = fslab([[0, 0], [0.08, 0.02], [0.13, 0.1], [0.11, 0.2], [0, 0.3], [-0.11, 0.2], [-0.13, 0.1], [-0.08, 0.02]].map(([x, y]) => [x * 0.38, y * 0.38]), 0.012);
  for (let i = 0; i < 3; i++) { const q = onFace(def, 0, 0.07 + i * 0.022, 0.004); const m = part(head, FSC, i % 2 ? SC1 : SC2, { p: q.p, s: [0.6 - i * 0.1, 0.6 - i * 0.1, 1], ol: 0.03 }); orient(m, q.n, V([0, -0.4, 1]).normalize()); }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.045, 0.012, 0.03, { iris: '#d8442a', h: 0.5, tilt: 0.6, brow: null, pr: 1.3, fwd: 0.8 }));
  // the long scaly tail
  const tail = new THREE.Group(); tail.position.set(0, 0.68, -0.18); body.add(tail);
  const TP = [[0, 0, 0], [0.15, -0.25, -0.3], [0.4, -0.5, -0.45], [0.7, -0.5, -0.4], [0.9, -0.3, -0.3]];
  ttube(tail, TP, 0.12, SK, (u) => 1 - 0.7 * u, { seg: 30 });
  scalesAlong(tt, TP, 7, [SC1, SC2, SC1], SC, { sides: [-1.1, -0.35, 0.35, 1.1], k: 1.35, ol: 0 });
  bake(tail, tt); bake(body, tb);
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.2) : 0;
    legs[0].rotation.x = s * 0.45; legs[1].rotation.x = -s * 0.45; arms[0].rotation.x = -s * 0.35; arms[1].rotation.x = s * 0.35;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    tail.rotation.y = Math.sin(t * 1.8) * 0.2;
    head.rotation.z = Math.sin(t * 1.2) * 0.06;
    mane.rotation.y = Math.sin(t * 1.5) * 0.04;
    blink(t, eyes, 3.2, 0.2);
  } };
};

// ---- Steelhorn: a crouching armoured rhino in silver plate, a great golden horn and golden spikes ----
B.steelhorn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SI = '#b9c1c9', SIL = '#d6dce2', DK = '#4a4650', GO = '#c9a24e';
  part(body, G.ball, SI, { p: [0, 0.75, -0.15], s: [0.45, 0.38, 0.6], ol: 0.06 });
  part(body, G.ball, DK, { p: [0, 0.55, -0.15], s: [0.38, 0.22, 0.5], ol: 0.06 });
  for (const z of [0.18, -0.12, -0.42]) { const k = Math.sqrt(1 - ((z + 0.15) / 0.62) ** 2); part(body, new THREE.TorusGeometry(1, 0.05, 6, 30, Math.PI), SIL, { p: [0, 0.75, z], s: [0.46 * k, 0.39 * k, 1], ol: 0.03 }); }
  const spikes = [];
  for (let i = 0; i < 5; i++) { const z = 0.15 - i * 0.17, k = Math.sqrt(Math.max(0.1, 1 - ((z + 0.15) / 0.62) ** 2)); spikes.push(spike(body, [0, 0.75 + 0.38 * k - 0.03, z], [0, 1, -0.6], 0.22 - i * 0.02, 0.06, GO)); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) spike(body, [s * 0.36, 0.92 - i * 0.04, 0.15 - i * 0.22], [s * 0.7, 1, -0.5], 0.2, 0.055, GO);
  const legs = [[-1, 0.28], [1, 0.28], [-1, -0.45], [1, -0.45]].map(([s, z]) => {
    const g = limb(body, [s * 0.32, 0.6, z], [[0, 0, 0], [s * 0.06, -0.28, 0.05], [s * 0.06, -0.48, 0.08]], 0.12, SI, { f: (u) => 1.1 - 0.15 * u, paw: SI, ps: [0.13, 0.08, 0.15], claw: GO, cl: 0.11, cr: 0.035, spread: 0.06 });
    part(g, G.ball, DK, { p: [s * 0.05, -0.26, 0.04], s: [0.11, 0.07, 0.11], ol: 0.2 });
    part(g, new RoundedBoxGeometry(0.2, 0.12, 0.22, 2, 0.04), SIL, { p: [s * 0.03, -0.08, 0.02], ol: 0.03 });
    spike(g, [s * 0.1, -0.05, -0.02], [s * 0.6, 0.6, -0.5], 0.16, 0.04, GO);
    return g;
  });
  // the head: a long armoured face hung low, a flat helmet brow, the snout dropping to a pointed upper lip over a
  // snarl of fangs; a great horn curving up from the nose, a short one on the brow, swept-back plates for ears,
  // narrow glowing yellow slit eyes under an angled brow plate
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.82, 0.5); body.add(head);
  const HS = { w: 0.19, h: 0.17, d: 0.2, top: 0.72, under: 0.85, pinch: 0.3, brow: 0.035, browY: 0.32, len: 0.22, mw: 0.55, mh: 0.62, drop: 0.11, pow: 1.15, z0: 0.2, flatNose: 0.15 };
  const sk = skull(head, HS, SI, { seg: [20, 14] }), def = sk.geometry.userData.def;
  const nose = onFace(def, 0, -0.04, -0.01);
  ttube(head, [nose.p, [0, nose.p[1] + 0.14, nose.p[2] + 0.08], [0, nose.p[1] + 0.36, nose.p[2] + 0.06], [0, nose.p[1] + 0.56, nose.p[2] - 0.08]], 0.075, GO, (u) => 1 - 0.95 * u);
  const fh = onFace(def, 0, 0.1, -0.01);
  spike(head, fh.p, [0, 1, 0.35], 0.16, 0.05, GO);
  const mq = onFace(def, 0, -0.15, 0.004);
  const mo = grin(head, mq.p, 0.085, 0.05, { zig: true, n: 6, bend: 5, mouth: '#2a2228' }); orient(mo, mq.n.clone().add(V([0, 0.2, 1])).normalize());
  for (const s of [-1, 1]) {
    spike(head, [s * 0.16, 0.08, -0.06], [s * 0.6, 0.8, -0.6], 0.24, 0.05, GO);
    earSlab(head, [s * 0.15, 0.05, -0.02], { w: 0.05, h: 0.13, color: SIL, depth: 0.03, round: 0.1, rx: -1.0, ry: s * 0.6, rz: -s * 0.9 });
    browOn(head, def, s, 0.085, 0.07, { len: 0.13, th: 0.04, ang: 0.42, color: SIL, depth: 0.04, arch: 0.0, fwd: 0.6 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.085, 0.035, 0.045, { white: '#f6e04a', h: 0.35, tilt: 0.55, brow: null, slit: true, fwd: 0.7 }));
  const puffs = [0, 1].map(() => part(root, G.ball, '#eef0f2', { s: [0.05, 0.05, 0.05], ol: 0.3 }));
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.0, 0.4);
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    const snort = (t % 3) < 0.4;
    head.rotation.x = moving ? 0.08 : (snort ? 0.12 : Math.sin(t * 1.2) * 0.03);
    for (let i = 0; i < 2; i++) { const h = ((t % 3) - 0.2 * i) / 0.9; puffs[i].visible = h > 0 && h < 1; puffs[i].position.set((i ? 1 : -1) * (0.1 + h * 0.25), 0.66 - h * 0.08, 0.86 + h * 0.1); puffs[i].scale.setScalar(0.02 + h * 0.04); }
    blink(t, eyes, 3.9, 0.4);
  } };
};

// ---- Gale Weasel: a white weasel riding a great egg of wind, a teal sickle on its tail ----
B.gale_weasel = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#eef0ee', SH = '#b8b4d0', EGG = '#c9c6da', TE = '#40c0c0';
  const egg = new THREE.Group(); egg.position.y = 0.8; body.add(egg);
  part(egg, G.ball, EGG, { s: [0.42, 0.55, 0.4], ol: 0.06 });
  part(egg, new THREE.TorusGeometry(1, 0.07, 8, 48, Math.PI * 1.35), TE, { p: [0, 0, 0.0], r: [0, 0, 1.75], s: [0.44, 0.57, 0.6], ol: 0.03 });
  // fins at the bottom
  for (const s of [-1, 1]) part(body, slab(leafPts(0.1, 0.32, 8, 0.7), 0.04), WH, { p: [s * 0.1, 0.3, 0.12], r: [-0.4, 0, Math.PI + s * 0.6], ol: 0.03 });
  // the weasel on top: neck down the front of the egg, forepaws, head
  ttube(body, [[0, 1.33, 0.06], [0, 1.25, 0.3], [0, 1.02, 0.4]], 0.13, WH, (u) => 1 - 0.2 * u);
  const paws = [-1, 1].map((s) => limb(body, [s * 0.1, 1.18, 0.34], [[0, 0, 0], [s * 0.05, -0.2, 0.09], [s * 0.08, -0.42, 0.1]], 0.06, WH, { paw: WH, ps: [0.06, 0.045, 0.07] }));
  // the head: a long narrow wedge bowed toward the ground, a pointed snout with a small dark nose, a closed mouth,
  // narrow half-shut teal eyes under pale brows, small round ears with teal insides set wide
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.42, 0.2); head.scale.setScalar(1.35); body.add(head);
  const hp = new THREE.Group(); hp.rotation.x = 0.3; head.add(hp);
  const HS = { w: 0.105, h: 0.095, d: 0.11, top: 0.85, under: 0.8, pinch: 0.35, cheek: 0.12, cheekY: -0.3, brow: 0.012, browY: 0.35, back: 1.1, len: 0.17, mw: 0.32, mh: 0.38, drop: 0.035, pow: 1.1, z0: 0.2, flatNose: 0.2 };
  const sk = skull(hp, HS, WH), def = sk.geometry.userData.def;
  part(hp, G.ball, '#3a3a48', { p: onSkull(def, 0, 0.1).p, s: [0.017, 0.013, 0.013], ol: 0 });
  lineOn(hp, def, -0.038, 0.035, { r: 0.004, color: '#3a3a48', bow: 0.006 });
  for (const s of [-1, 1]) {
    earSlab(hp, [s * 0.07, 0.06, -0.04], { w: 0.04, h: 0.07, color: WH, inner: TE, depth: 0.022, round: 0.9, rx: -0.2, ry: s * 0.5, rz: -s * 0.75 });
    browOn(hp, def, s, 0.045, 0.024, { len: 0.05, th: 0.014, ang: 0.35, color: SH, depth: 0.014, arch: 0.15 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(hp, def, s, 0.045, 0.008, 0.028, { iris: TE, h: 0.32, tilt: 0.5, brow: null, pr: 1.4, fwd: 0.7 }));
  // the tail and its sickle
  const tail = new THREE.Group(); tail.position.set(0.32, 0.75, -0.12); body.add(tail);
  ttube(tail, [[0, 0, 0], [0.2, 0.12, -0.05], [0.34, 0.35, -0.05], [0.38, 0.62, 0]], 0.08, WH, (u) => 0.7 + 0.5 * Math.sin(Math.PI * u));
  const sick = []; for (let i = 0; i <= 12; i++) { const a = i / 12; sick.push([Math.sin(a * 2.4) * 0.22, a * 0.4]); } for (let i = 11; i > 0; i--) { const a = i / 12; sick.push([Math.sin(a * 2.4) * 0.22 - 0.09 * Math.sin(a * Math.PI), a * 0.4]); }
  part(tail, slab(sick, 0.05), TE, { p: [0.36, 0.6, 0], r: [0, Math.PI / 2 - 0.4, 0.3], ol: 0.03 });
  // wind rings round the egg
  const winds = [0, 1].map((i) => { const m = part(root, new THREE.TorusGeometry(0.62 + i * 0.1, 0.012, 6, 40, Math.PI * 0.8), '#7fe0e0', { p: [0, 0.55 + i * 0.4, 0], r: [Math.PI / 2, 0, 0], ol: 0, unlit: true }); return m; });
  return { root, update(t, moving) {
    egg.position.y = 0.8; body.position.y = Math.sin(t * 2.4) * 0.05 + (moving ? 0.05 : 0);
    body.rotation.x = moving ? 0.1 : 0;
    egg.rotation.y = Math.sin(t * 1.2) * 0.2;
    tail.rotation.z = Math.sin(t * (moving ? 6 : 2)) * 0.15;
    paws[0].rotation.x = moving ? Math.sin(t * 8) * 0.3 : 0; paws[1].rotation.x = moving ? -Math.sin(t * 8) * 0.3 : 0;
    winds[0].rotation.z = t * 3; winds[1].rotation.z = -t * 2.4;
    blink(t, eyes, 3.3, 0.9);
  } };
};

// ---- Lava Boar: a dark boar cracked with glowing lava, ivory tusks, flames down its back ----
B.lava_boar = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SL = '#4a5068', SLD = '#33384a', LAVA = '#f08030', IV = '#efe6c8', HOOF = '#7a6aa0';
  const fl = { outer: '#e86a24', mid: '#f4a534', inner: '#fbe05a' };
  const BC = [0, 0.7, -0.12], BS = [0.42, 0.4, 0.62];
  part(body, G.ball, SL, { p: BC, s: BS, ol: 0.06 });
  part(body, G.ball, SLD, { p: [0, 0.5, -0.12], s: [0.35, 0.22, 0.52], ol: 0 });
  // lava cracks
  for (const [s, path] of [[1, [[0.6, 0.3], [0.9, 0.1], [1.2, 0.25], [1.5, 0.0], [1.8, 0.15]]], [-1, [[0.7, 0.4], [1.0, 0.2], [1.3, 0.35], [1.6, 0.1]]], [1, [[1.0, -0.2], [1.3, -0.35], [1.7, -0.25]]], [-1, [[1.1, -0.15], [1.4, -0.3], [1.9, -0.2]]]]) {
    ttube(body, path.map(([az, el]) => { const q = ell(BC, BS, s * az, el); return [q.p[0] + q.n.x * 0.01, q.p[1] + q.n.y * 0.01, q.p[2] + q.n.z * 0.01]; }), 0.02, LAVA, (u) => 1 - 0.6 * Math.abs(u - 0.4), { ol: 0, unlit: true, rs: 6 });
  }
  const legs = [[-1, 0.28], [1, 0.28], [-1, -0.5], [1, -0.5]].map(([s, z]) => {
    const g = limb(body, [s * 0.27, 0.5, z], [[0, 0, 0], [0, -0.25, 0.03], [0, -0.42, 0.05]], 0.11, SL, { f: (u) => 1.2 - 0.4 * u });
    for (const k of [-1, 1]) spike(g, [k * 0.035, -0.46, 0.07], [0, -1, 0.15], 0.08, 0.045, HOOF);
    part(g, G.cyl, HOOF, { p: [0, -0.43, 0.05], s: [0.08, 0.06, 0.08], ol: 0.2 });
    return g;
  });
  // the head: a heavy wedge drawn out into a long snout ending in a broad flat nose disc; the jaw hangs open on a
  // glowing lava mouth ringed with fangs, great tusks curve up from the snout, small yellow eyes glare under a heavy
  // brow ridge scored with lava, pointed ears laid back
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.76, 0.5); head.scale.setScalar(1.2); body.add(head);
  const HS = { w: 0.2, h: 0.18, d: 0.2, top: 0.8, under: 0.85, pinch: 0.1, cheek: 0.1, cheekY: -0.3, brow: 0.04, browY: 0.36, len: 0.2, mw: 0.56, mh: 0.56, drop: 0.05, pow: 1.2, z0: 0.2, flatNose: 0.15 };
  const sk = skull(head, HS, SL), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0, -0.012);
  part(head, G.cyl, '#7a5a6a', { p: tip.p, r: [Math.PI / 2 - 0.15, 0, 0], s: [0.085, 0.035, 0.072], ol: 0.08 });
  for (const s of [-1, 1]) part(head, G.ballLo, '#2a1a22', { p: [s * 0.032, tip.p[1] - 0.005, tip.p[2] + 0.018], s: [0.016, 0.024, 0.008], ol: 0, unlit: true });
  // the open jaw and the lava mouth
  const jawG = new THREE.Group(); jawG.position.set(0, -0.11, 0.04); jawG.rotation.x = 0.5; head.add(jawG);
  part(jawG, skullGeo({ w: 0.13, h: 0.05, d: 0.13, len: 0.1, mw: 0.62, mh: 0.7, pow: 1.2, top: 0.5 }), SL, { p: [0, -0.02, 0.04], ol: 0.06 });
  part(head, G.ball, '#f2902e', { p: [0, -0.14, 0.16], s: [0.1, 0.08, 0.15], ol: 0 });
  part(head, G.ball, '#fbd04a', { p: [0, -0.15, 0.2], s: [0.06, 0.05, 0.1], ol: 0, unlit: true });
  for (const s of [-1, 1]) {
    teethRow(head, [s * 0.1, -0.11, 0.12], [s * 0.05, -0.1, 0.3], 4, [0, -1, 0.1], 0.04, 0.014, IV, { fangs: 1, fangK: 1.8 });
    teethRow(jawG, [s * 0.09, 0.02, 0.06], [s * 0.05, 0.02, 0.2], 3, [0, 1, 0.1], 0.04, 0.015, IV, { fangs: 1, fangK: 1.6 });
    // the tusks, out of the snout's sides and up past the eyes
    ttube(head, [[s * 0.09, -0.08, 0.27], [s * 0.17, -0.04, 0.33], [s * 0.2, 0.08, 0.33], [s * 0.16, 0.18, 0.28]], 0.035, IV, (u) => 1 - 0.85 * u);
    earSlab(head, [s * 0.13, 0.13, -0.06], { w: 0.065, h: 0.15, color: SL, inner: '#9a6a78', depth: 0.03, round: 0.35, rx: -0.6, ry: s * 0.5, rz: -s * 0.6 });
    browOn(head, def, s, 0.1, 0.085, { len: 0.12, th: 0.04, ang: 0.45, color: SLD, depth: 0.035, arch: 0.05, fwd: 0.7 });
    for (let k = 0; k < 2; k++) browOn(head, def, s, 0.07 + k * 0.05, 0.13 + k * 0.01, { len: 0.05, th: 0.012, ang: 0.8 - k * 0.3, color: LAVA, depth: 0.008, arch: 0, unlit: true, fwd: 0.3 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.1, 0.05, 0.04, { white: '#f6c83a', h: 0.5, tilt: 0.5, brow: null, pr: 1.0, fwd: 0.7 }));
  // the spiky mane and the flames down the back
  for (let i = 0; i < 6; i++) spike(body, [0, 1.0 - i * 0.02, 0.4 - i * 0.12], [0, 1, -0.7], 0.14, 0.05, SLD);
  const fire = [];
  for (let i = 0; i < 6; i++) { const z = 0.25 - i * 0.16, k = Math.sqrt(Math.max(0.15, 1 - ((z + 0.12) / 0.62) ** 2)); fire.push(flame(body, [0, 0.7 + 0.4 * k - 0.05, z], 0.38 + (i % 2) * 0.12 - i * 0.02, { ...fl, rz: 0, ry: 0.4 })); fire[i].rotation.x = -0.5; }
  const smoke = [0, 1, 2].map(() => part(root, G.ballLo, '#a6a6ae', { s: [0.05, 0.05, 0.05], ol: 0 }));
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.4, 0.45);
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    head.rotation.x = moving ? 0.1 + s * 0.05 : Math.sin(t * 1.4) * 0.04;
    jawG.rotation.x = 0.5 + (moving ? Math.abs(s) * 0.08 : Math.sin(t * 2.2) * 0.04);
    for (let i = 0; i < fire.length; i++) fire[i].scale.y = (0.38 + (i % 2) * 0.12 - i * 0.02) * (1 + 0.22 * Math.sin(t * 10 + i * 1.6));
    for (let i = 0; i < 3; i++) { const h = (t * 0.7 + i / 3) % 1; smoke[i].position.set((i % 2 ? 1 : -1) * (0.12 + h * 0.3), 0.7 + h * 0.4, 1.0 + h * 0.15); smoke[i].scale.setScalar(0.02 + h * 0.06); }
    blink(t, eyes, 3.5, 0.7);
  } };
};

// ---- Frost Wolf: a white wolf with teal-tipped icy fur, a great mane, a snarl, a tail like cold fire ----
B.frost_wolf = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WH = '#eef2f6', SH = '#b9c4d6', TE = '#3fc8c8', DK = '#2a3040';
  // a lean, deep-chested wolf on long legs
  part(body, skullGeo({ w: 0.21, h: 0.23, d: 0.56, pinch: 0.25, back: 0.9 }), WH, { p: [0, 0.98, -0.1], r: [0.06, 0, 0], ol: 0.06 });
  part(body, lumpy(3, 0.08, 0.27, 0.32, 0.25, 6), WH, { p: [0, 1.08, 0.28], ol: 0.06 });
  const FUR = slab(leafPts(0.06, 0.34, 8, 1.3), 0.04), furs = [];
  for (let i = 0; i < 18; i++) {
    const a = -2.3 + i * (4.6 / 17), el = (i % 2) * 0.3 - 0.1, n = V([Math.sin(a) * Math.cos(el), Math.sin(el) - 0.2, Math.cos(a) * Math.cos(el) * 0.6]).normalize();
    const m = part(body, FUR, i % 3 === 1 ? TE : (i % 3 ? WH : SH), { p: [n.x * 0.26, 1.05 + n.y * 0.3, 0.32 + n.z * 0.2], ol: 0.03 });
    orient(m, n, V([n.x * 0.4, -0.6, -1]).normalize()); m.rotateX(0.35); m.scale.setScalar(0.8 + (i % 3) * 0.2); furs.push(m);
  }
  const legs = [[-1, 0.28], [1, 0.28], [-1, -0.46], [1, -0.46]].map(([s, z]) => {
    const g = limb(body, [s * 0.13, 0.86, z], [[0, 0, 0], [0, -0.2, z > 0 ? 0.03 : -0.06], [0, -0.48, z > 0 ? 0.0 : 0.04], [0, -0.78, 0.04]], 0.07, WH, { f: (u) => 1.3 - 0.6 * u, paw: WH, ps: [0.06, 0.04, 0.09], claw: DK, cl: 0.06, cr: 0.018, spread: 0.03 });
    part(g, slab(leafPts(0.06, 0.24), 0.04), z > 0 ? TE : SH, { p: [s * 0.05, -0.18, -0.04], r: [-2.4, s * 0.3, 0], ol: 0.03 });
    return g;
  });
  // the head: a long narrow muzzle with a straight bridge, a heavy brow over slanted teal eyes, tall ears set back,
  // a snarling open jaw full of fangs, a ruff of fur sweeping back from the cheeks
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.42, 0.52); body.add(head);
  const SK = { w: 0.125, h: 0.115, d: 0.13, top: 0.8, under: 0.8, pinch: 0.2, brow: 0.025, browY: 0.32, back: 1.15, len: 0.22, mw: 0.42, mh: 0.42, drop: 0.035, pow: 1.3, flatNose: 0.3, z0: 0.3 };
  const sk = skull(head, SK, WH), def = sk.geometry.userData.def;
  const tip = onSkull(def, 0, 0.05);
  part(head, G.ball, DK, { p: [tip.p[0], tip.p[1] + 0.008, tip.p[2] - 0.004], s: [0.026, 0.02, 0.022], ol: 0 });
  // the lower jaw, a little open, the dark mouth between
  const jawG = new THREE.Group(); jawG.position.set(0, -0.055, 0.04); jawG.rotation.x = 0.1; head.add(jawG);
  part(jawG, skullGeo({ w: 0.07, h: 0.032, d: 0.09, len: 0.12, mw: 0.5, mh: 0.7, pow: 1.2, top: 0.6 }), WH, { p: [0, -0.012, 0.03], ol: 0.04 });
  part(head, G.ball, '#5a1e26', { p: [0, -0.065, 0.12], s: [0.05, 0.03, 0.14], ol: 0 });
  for (const s of [-1, 1]) {
    teethRow(head, [s * 0.05, -0.056, 0.15], [s * 0.022, -0.058, 0.29], 4, [0, -1, 0.15], 0.022, 0.008, '#ffffff', { fangs: 1, fangK: 1.7 });
    teethRow(jawG, [s * 0.045, 0.012, 0.1], [s * 0.02, 0.008, 0.2], 3, [0, 1, 0.1], 0.018, 0.007, '#ffffff', { fangs: 1, fangK: 1.5 });
  }
  for (const s of [-1, 1]) {
    // tall ears set back on the skull, leaning out
    earSlab(head, [s * 0.065, 0.075, -0.06], { w: 0.055, h: 0.19, color: WH, inner: TE, depth: 0.03, rx: -0.15, ry: s * 0.35, rz: -s * 0.22 });
    browOn(head, def, s, 0.062, 0.032, { len: 0.085, th: 0.03, ang: 0.38, color: SH, depth: 0.03, arch: 0.12 });
    // the cheek ruff
    for (let k = 0; k < 4; k++) tuft(head, [s * 0.1, -0.02 - k * 0.03, -0.01 - k * 0.01], [s * 0.4, -0.2 - k * 0.15, -1], [s, 0.3, 0], { w: 0.035, len: 0.14 + 0.02 * (k % 2), color: k === 1 ? TE : WH });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.07, 0.01, 0.036, { iris: TE, h: 0.45, tilt: 0.55, brow: null, pr: 1.25, fwd: 0.9 }));
  // the tail of cold fire
  const tail = new THREE.Group(); tail.position.set(0, 1.08, -0.66); tail.rotation.x = -0.4; body.add(tail);
  const ice = { outer: TE, mid: '#bff0f0', inner: '#ffffff' };
  const tf = [flame(tail, [0, 0, 0], 0.62, ice), flame(tail, [0.06, -0.05, -0.08], 0.45, { ...ice, rz: -0.4 }), flame(tail, [-0.06, -0.05, -0.06], 0.42, { ...ice, rz: 0.4 })];
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.6, 0.5);
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    const howl = !moving && (t % 7) > 5.5;
    head.rotation.x = howl ? -0.6 : moving ? -0.06 : -0.12 + Math.sin(t * 1.2) * 0.04;
    jawG.rotation.x = howl ? 0.4 : 0.1 + Math.sin(t * 1.7) * 0.03;
    tail.rotation.z = Math.sin(t * (moving ? 6 : 2.2)) * 0.2;
    tf[0].scale.y = 0.62 * (1 + 0.12 * Math.sin(t * 7)); tf[1].scale.y = 0.45 * (1 + 0.15 * Math.sin(t * 8 + 1)); tf[2].scale.y = 0.42 * (1 + 0.15 * Math.sin(t * 9 + 2));
    blink(t, eyes, 3.3, 0.4);
  } };
};

// ---- Horned Hare: a lean brown hare crouched on huge feet, long ears, one sharp yellow horn, a cheeky grin ----
B.horned_hare = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BR = '#a87a50', BRL = '#c49468', CR = '#f0e2c6', YE = '#e2b23c', PU = '#7a6a92';
  part(body, skullGeo({ w: 0.19, h: 0.32, d: 0.2, pinch: 0.2, top: 0.85 }), BR, { p: [0, 0.72, -0.05], r: [-0.3, 0, 0], ol: 0.06 });
  part(body, G.ball, CR, { p: [0, 0.8, 0.11], r: [-0.3, 0, 0], s: [0.1, 0.19, 0.07], ol: 0 });
  const hind = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.23, 0.45, -0.12); body.add(g);
    part(g, G.ball, BR, { s: [0.16, 0.21, 0.25], ol: 0.06 });
    part(g, G.ball, BR, { p: [s * 0.1, -0.36, 0.2], r: [0, s * 0.3, 0], s: [0.12, 0.07, 0.3], ol: 0.1 });
    part(g, G.ball, PU, { p: [s * 0.1, -0.41, 0.22], r: [0, s * 0.3, 0], s: [0.09, 0.025, 0.2], ol: 0 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.18 + k * 0.06, -0.38, 0.46], [k * 0.4 + s * 0.3, -0.25, 1], 0.14, 0.035, YE);
    return g;
  });
  const arms = [-1, 1].map((s) => limb(body, [s * 0.16, 0.9, 0.08], [[0, 0, 0], [s * 0.1, -0.3, 0.14], [s * 0.14, -0.62, 0.26], [s * 0.15, -0.8, 0.3]], 0.06, BR, { f: (u) => 1.2 - 0.3 * u, paw: BR, ps: [0.1, 0.055, 0.13], claw: YE, cl: 0.13, cr: 0.03, spread: 0.05 }));
  // the head: a V-shaped face tapering to a pointed chin and a short snout, a crown of spiky fur, one yellow horn
  // jutting from the brow, big slanted yellow eyes under dark brows, a huge grin of teeth from cheek to cheek,
  // long ears with yellow insides
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.12, 0.14); body.add(head);
  const HS = { w: 0.125, h: 0.12, d: 0.12, top: 0.9, under: 0.9, pinch: 0.55, cheek: 0.12, cheekY: -0.15, brow: 0.015, browY: 0.38, len: 0.075, mw: 0.45, mh: 0.5, drop: 0.045, pow: 1.3, z0: 0.3, flatNose: 0.2 };
  const sk = skull(head, HS, BR, { paint: (X, Y, Z) => (Y < -0.07 && Z > 0.0) ? CR : BR }), def = sk.geometry.userData.def;
  part(head, G.ball, '#3a2418', { p: onSkull(def, 0, 0.15).p, s: [0.016, 0.012, 0.012], ol: 0 });
  const mq = onFace(def, 0, -0.058, 0.004);
  const mo = grin(head, mq.p, 0.08, 0.042, { n: 9, bend: 8 }); orient(mo, mq.n.clone().add(V([0, 0.3, 1.4])).normalize());
  for (const s of [-1, 1]) for (const [y, a] of [[0.0, 0.1], [-0.06, -0.4], [0.07, 0.5]]) spike(head, [s * 0.11, y, -0.01], [s, a, -0.3], 0.1, 0.035, BR);
  for (let i = 0; i < 3; i++) spike(head, [(i - 1) * 0.055, 0.1, -0.03], [(i - 1) * 0.4, 1, -0.5], 0.1, 0.035, BR);
  const hq = onFace(def, 0, 0.065, -0.01);
  spike(head, hq.p, [0, 1, 0.65], 0.15, 0.035, YE);
  const ears = [-1, 1].map((s) => { const e = earSlab(head, [s * 0.065, 0.09, -0.05], { w: 0.06, h: 0.38, color: BR, inner: YE, depth: 0.025, leaf: true, rx: -0.15, ry: s * 0.25, rz: -s * 0.3 }); return e; });
  for (const s of [-1, 1]) browOn(head, def, s, 0.046, 0.035, { len: 0.06, th: 0.018, ang: 0.55, color: '#5a3a20', depth: 0.016, arch: 0.05 });
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.048, 0.012, 0.038, { iris: YE, h: 0.62, tilt: 0.55, brow: null, pr: 1.35, fwd: 0.8 }));
  // the long thin tail
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.3); body.add(tail);
  ttube(tail, [[0, 0, 0], [-0.15, 0.08, -0.2], [-0.26, 0.38, -0.25], [-0.2, 0.64, -0.2]], 0.045, BR, (u) => 1 - 0.7 * u);
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.7, height: 0.35, squash: 0.12 });
    arms[0].rotation.x = arms[1].rotation.x = moving ? -h * 0.6 : 0;
    hind[0].rotation.x = hind[1].rotation.x = moving ? h * 0.4 : 0;
    ears[0].rotation.x = -0.15 - (moving ? h * 0.3 : Math.sin(t * 1.3) * 0.05); ears[1].rotation.x = -0.15 - (moving ? h * 0.3 : Math.sin(t * 1.3 + 1) * 0.05);
    tail.rotation.y = Math.sin(t * 3) * 0.2;
    blink(t, eyes, 3, 0.6);
  } };
};

// ---- Bladeclaw: a black panther striped silver and gold, a mane of blades, a blue gem, steel claws ----
B.bladeclaw = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BK = '#262838', HI = '#4a5878', SI = '#d8dce8', GO = '#c99a3a';
  part(body, G.ball, BK, { p: [0, 0.78, -0.12], s: [0.3, 0.32, 0.6], ol: 0.06 });
  for (const s of [-1, 1]) part(body, G.ball, BK, { p: [s * 0.17, 0.82, 0.25], s: [0.17, 0.22, 0.2], ol: 0.06 });
  for (const [z, c] of [[0.18, SI], [0.0, GO], [-0.18, SI], [-0.36, GO], [-0.52, SI]]) { const k = Math.sqrt(Math.max(0.1, 1 - ((z + 0.12) / 0.6) ** 2)); part(body, new THREE.TorusGeometry(1, 0.022, 6, 30, Math.PI * 0.8), c, { p: [0, 0.78, z], r: [0.15, 0, Math.PI * 0.1], s: [0.31 * k, 0.33 * k, 1], ol: 0, unlit: true }); }
  for (const s of [-1, 1]) part(body, G.ballLo, HI, { p: [s * 0.24, 0.92, 0.3], s: [0.06, 0.03, 0.05], ol: 0 });
  const legs = [[-1, 0.3], [1, 0.3], [-1, -0.48], [1, -0.48]].map(([s, z]) => {
    const g = limb(body, [s * 0.2, 0.62, z], [[0, 0, 0], [s * 0.04, -0.28, 0.04], [s * 0.05, -0.54, 0.08]], 0.085, BK, { f: (u) => 1.25 - 0.45 * u, paw: BK, ps: [0.08, 0.05, 0.11], claw: SI, cl: 0.14, cr: 0.025, spread: 0.04 });
    part(g, new THREE.TorusGeometry(0.085, 0.015, 6, 20), GO, { p: [s * 0.03, -0.3, 0.04], r: [Math.PI / 2, 0, 0], ol: 0, unlit: true });
    return g;
  });
  // the head: a big cat's skull carried low, a strong muzzle drawn into a fanged snarl, white ruffs at the cheeks,
  // narrow yellow slit eyes under silver brows, a blue gem on the brow and blades swept back over the skull
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.84, 0.52); body.add(head);
  const HS = { w: 0.165, h: 0.14, d: 0.16, top: 0.75, under: 0.85, pinch: 0.15, cheek: 0.12, cheekY: -0.3, brow: 0.03, browY: 0.34, len: 0.13, mw: 0.6, mh: 0.58, drop: 0.06, pow: 1.3, z0: 0.3, flatNose: 0.3 };
  const sk = skull(head, HS, BK), def = sk.geometry.userData.def;
  part(head, G.ball, '#0e0e14', { p: onSkull(def, 0, 0.12).p, s: [0.03, 0.02, 0.02], ol: 0 });
  const mq = onFace(def, 0, -0.085, 0.004);
  const mo = grin(head, mq.p, 0.075, 0.045, { zig: true, n: 6, bend: 7, teeth: SI, mouth: '#4a1a22' }); orient(mo, mq.n.clone().add(V([0, 0.2, 1.2])).normalize());
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) tuft(head, [s * 0.13, -0.04 - k * 0.025, 0.06 - k * 0.02], [s * 0.9, -0.3 - k * 0.15, -0.4], [s * 0.3, 0, 1], { w: 0.03, len: 0.12 - k * 0.01, color: SI });
    browOn(head, def, s, 0.07, 0.04, { len: 0.085, th: 0.025, ang: 0.45, color: SI, depth: 0.02, arch: 0.05, fwd: 0.7 });
  }
  const gq = onFace(def, 0, 0.07, 0.006);
  const gem = part(head, fslab([[0, 0.05], [0.028, 0], [0, -0.04], [-0.028, 0]], 0.015), '#3a7ad8', { p: gq.p, ol: 0.03 }); orient(gem, gq.n);
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.07, 0.015, 0.042, { white: '#f6d84a', h: 0.45, tilt: 0.55, brow: null, slit: true, fwd: 0.8 }));
  const BL = slab(leafPts(0.065, 0.55, 8, 0.7), 0.035), blades = new THREE.Group(); head.add(blades);
  for (let i = 0; i < 11; i++) {
    const x = ((i % 6) - 2.5) * 0.05, row = i < 6 ? 0 : 1, g = new THREE.Group(); g.position.set(x, 0.09 - row * 0.03, 0.02 - row * 0.1); g.rotation.set(-1.05 - row * 0.3, 0, -x * 2.6); blades.add(g);
    part(g, BL, i % 2 ? GO : SI, { s: [1, 1 - row * 0.15 + (i % 3) * 0.08, 1], ol: 0.03 });
  }
  for (let i = 0; i < 8; i++) { const g = new THREE.Group(); g.position.set((i % 2 ? 1 : -1) * 0.06, 1.0 - i * 0.02, 0.32 - (i >> 1) * 0.16); g.rotation.set(-1.0, 0, (i % 2 ? -1 : 1) * 0.35); body.add(g); part(g, BL, i % 2 ? SI : GO, { s: [0.9, 0.75 - (i >> 1) * 0.08, 0.9], ol: 0.03 }); }
  const tail = new THREE.Group(); tail.position.set(0, 0.85, -0.68); body.add(tail);
  ttube(tail, [[0, 0, 0], [0, -0.1, -0.25], [0.15, -0.35, -0.35], [0.3, -0.5, -0.25]], 0.05, BK, (u) => 1 - 0.5 * u);
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.2, 0.45);
    body.position.y = moving ? Math.abs(s) * 0.03 - 0.02 : Math.sin(t * 1.8) * 0.01;
    head.rotation.y = moving ? 0 : Math.sin(t * 0.8) * 0.15;
    tail.rotation.y = Math.sin(t * 2) * 0.35; tail.rotation.x = Math.sin(t * 1.4) * 0.1;
    blades.rotation.x = Math.sin(t * 3) * 0.04;
    blink(t, eyes, 3.6, 1.1);
  } };
};

// ---- Leaf Monkey: a green monkey in a crown of leaves and a leaf cape, red eyes, a wooden club ----
B.leaf_monkey = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GR = '#8cc05a', GRD = '#6ea845', PA = '#d6ebb0', OL = '#a89a3a', WD = '#8a5a34';
  const legs = [-1, 1].map((s) => {
    const g = limb(body, [s * 0.12, 0.5, 0], [[0, 0, 0], [s * 0.08, -0.2, 0.1], [s * 0.06, -0.38, 0.02], [s * 0.07, -0.44, 0.08]], 0.075, GR, { f: (u) => 1.2 - 0.4 * u, paw: GR, ps: [0.08, 0.04, 0.11] });
    for (const k of [-1, 0, 1]) part(g, G.ball, GR, { p: [s * 0.07 + k * 0.04, -0.46, 0.2], s: [0.025, 0.025, 0.045], ol: 0.3 });
    return g;
  });
  ttube(body, [[0, 0.48, 0], [0, 0.7, 0.02], [0, 0.92, 0.03]], 0.16, GR, (u) => 1.1 - 0.25 * u);
  part(body, G.ball, PA, { p: [0, 0.66, 0.11], s: [0.12, 0.18, 0.08], ol: 0 });
  // the cape
  const capePts = [[-0.24, 0.08], [0.24, 0.08], [0.44, -0.5], [0.16, -0.36], [0, -0.46], [-0.16, -0.36], [-0.44, -0.5]];
  const cape = new THREE.Group(); cape.position.set(0, 0.98, -0.12); cape.rotation.x = 0.12; body.add(cape);
  part(cape, slab(capePts, 0.03, -1.4), GR, { p: [0, 0, -0.03], ol: 0.03 });
  part(cape, slab(capePts.map(([x, y]) => [x * 0.95, y * 0.95]), 0.03, -1.5), OL, { p: [0, -0.01, 0.0], ol: 0 });
  for (const s of [-1, 1]) part(body, slab(leafPts(0.08, 0.2), 0.03), GRD, { p: [s * 0.13, 0.95, 0.08], r: [0.3, 0, -s * 1.9], ol: 0.03 });
  // the head and its crown of leaves
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.05); body.add(head);
  const crown = new THREE.Group(); crown.position.z = -0.04; head.add(crown);
  const LF = slab(leafPts(0.1, 0.28, 8, 0.8), 0.035);
  for (let i = 0; i < 9; i++) { const th = -2.4 + i * 0.6, g = new THREE.Group(); g.rotation.set(-0.2, 0, th); crown.add(g); part(g, LF, i % 2 ? GR : GRD, { p: [0, 0.12, 0], s: [1, i === 4 ? 1.35 : 1, 1], ol: 0.03 }); }
  // the face: a wide brow narrowing to a pointed chin, a pale mask round huge red slit-pupilled eyes, leaf-vein
  // ridges up the forehead, a small sly grin of teeth
  head.name = 'head';
  const HS = { w: 0.18, h: 0.165, d: 0.15, top: 0.92, under: 0.95, pinch: 0.6, cheek: 0.1, cheekY: 0.05, brow: 0.018, browY: 0.42, len: 0.035, mw: 0.6, mh: 0.6, drop: 0.04, pow: 1.4, z0: 0.4 };
  const sk = skull(head, HS, GR, { paint: (X, Y, Z) => (Z > 0.07 && Y > -0.085 && Y < 0.075 && Math.abs(X) < 0.15) ? '#b6d88a' : GR }), def = sk.geometry.userData.def;
  for (const s of [-1, 1]) {
    browOn(head, def, s, 0.04, 0.1, { len: 0.1, th: 0.008, ang: 0.9, color: GRD, depth: 0.008, arch: 0.15, unlit: true, fwd: 0.4 });
    browOn(head, def, s, 0.075, 0.07, { len: 0.1, th: 0.022, ang: 0.3, color: GRD, depth: 0.02, arch: 0.2, fwd: 0.6 });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.072, 0.012, 0.06, { iris: '#d84a3a', h: 0.82, tilt: 0.3, brow: null, slit: true, pr: 1.7, fwd: 0.9 }));
  const mq = onFace(def, 0.012, -0.1, 0.004);
  const mo = grin(head, mq.p, 0.042, 0.026, { n: 5, bend: 10 }); orient(mo, mq.n.clone().add(V([0, 0, 1])).normalize()); mo.rotateZ(-0.12);
  // the club arm and the fist
  const armR = limb(body, [-0.17, 0.88, 0.02], [[0, 0, 0], [-0.12, 0.04, 0.08], [-0.18, 0.18, 0.12]], 0.05, GR);
  part(armR, G.ball, GR, { p: [-0.18, 0.2, 0.12], s: [0.065, 0.065, 0.065], ol: 0.3 });
  const club = new THREE.Group(); club.position.set(-0.18, 0.2, 0.12); club.rotation.z = 0.45; armR.add(club);
  part(club, new THREE.CylinderGeometry(0.075, 0.035, 0.55, 14), WD, { p: [0, 0.22, 0], ol: 0.08 });
  for (const y of [-0.04, 0.03]) part(club, new THREE.TorusGeometry(0.04, 0.012, 6, 16), '#f0ece0', { p: [0, y, 0], r: [Math.PI / 2, 0, 0], ol: 0 });
  spike(club, [0.05, 0.38, 0], [1, 0.3, 0], 0.08, 0.025, WD);
  const armL = limb(body, [0.17, 0.88, 0.02], [[0, 0, 0], [0.1, -0.15, 0.1], [0.06, -0.22, 0.2]], 0.05, GR);
  part(armL, G.ball, GR, { p: [0.06, -0.24, 0.22], s: [0.07, 0.065, 0.065], ol: 0.3 });
  // the tail with a leaf
  const tail = new THREE.Group(); tail.position.set(0, 0.5, -0.15); body.add(tail);
  ttube(tail, [[0, 0, 0], [0.15, 0.0, -0.25], [0.35, 0.2, -0.3], [0.45, 0.45, -0.25]], 0.04, GR, (u) => 1 - 0.4 * u);
  part(tail, slab(leafPts(0.12, 0.32), 0.035), GR, { p: [0.45, 0.45, -0.25], r: [0, 0.3, -0.5], ol: 0.03 });
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.8, height: 0.25, squash: 0.1 });
    legs[0].rotation.x = legs[1].rotation.x = moving ? -h * 0.4 : 0;
    club.rotation.z = 0.45 + (moving ? Math.sin(t * 5.6) * 0.3 : Math.sin(t * 1.5) * 0.1);
    armR.rotation.z = moving ? Math.sin(t * 5.6) * 0.15 : 0;
    cape.rotation.x = 0.12 + (moving ? h * 0.25 : Math.sin(t * 1.6) * 0.03);
    crown.rotation.z = Math.sin(t * 2.2) * 0.05;
    tail.rotation.y = Math.sin(t * 2.4) * 0.3;
    blink(t, eyes, 3.2, 1.3);
  } };
};

// ---- Thunder Hawk: a four-legged hawk, teal lightning feathers, a crest of long plumes, wings raised ----
B.thunder_hawk = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TAN = '#c8a878', BR = '#8a6a50', TE = '#3cc8b0', OR = '#e8a040', CRM = '#ecdcb0', YE = '#e8c040';
  part(body, G.ball, TAN, { p: [0, 0.72, -0.1], s: [0.28, 0.28, 0.5], ol: 0.06 });
  const FT = slab(leafPts(0.07, 0.24, 8, 0.8), 0.035);
  for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.08, m = part(body, FT, i % 2 ? TE : '#5ad8c0', { p: [x, 0.9 - Math.abs(i - 2) * 0.03, 0.3], ol: 0.03 }); m.rotation.set(0.35, 0, Math.PI + x * 1.5); }
  const legs = [[-1, 0.22], [1, 0.22], [-1, -0.4], [1, -0.4]].map(([s, z]) => {
    const g = limb(body, [s * 0.16, 0.56, z], [[0, 0, 0], [s * 0.05, -0.25, 0.06], [s * 0.06, -0.48, 0.06]], 0.06, z > 0 ? TAN : BR, { f: (u) => 1.3 - 0.5 * u, paw: BR, ps: [0.06, 0.04, 0.08], claw: YE, cl: 0.11, cr: 0.022, spread: 0.035 });
    spike(g, [s * 0.06, -0.5, -0.02], [0, -0.3, -1], 0.07, 0.02, YE);
    part(g, FT, TE, { p: [s * 0.06, -0.1, 0.0], r: [Math.PI - 0.3, s * 0.4, 0], s: [0.8, 0.8, 0.8], ol: 0.03 });
    return g;
  });
  // the wings, raised
  const WF = slab(leafPts(0.085, 0.62, 9, 0.8), 0.04), WT = slab(leafPts(0.05, 0.28, 8, 0.8), 0.05);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.2, 0.88, -0.02); body.add(w);
    for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.rotation.set(-0.35, s * 0.2, -s * (0.25 + i * 0.28)); w.add(g); const k = 1 - i * 0.12; part(g, WF, i % 2 ? TAN : CRM, { s: [1, k, 1], ol: 0.03 }); part(g, WT, TE, { p: [0, 0.4 * k, 0], s: [1, k, 1], ol: 0 }); }
    return w;
  });
  // the head: a raptor's wedge of a skull with a jutting brow, a teal mask over brow and eyes, a deep hooked yellow
  // beak curling down to a dark point, fierce narrow eyes under the ridge, feathers flaring at the cheeks, and a
  // crest of long plumes swept up and back
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.0, 0.36); body.add(head);
  const HS = { w: 0.12, h: 0.115, d: 0.12, top: 0.8, under: 0.9, pinch: 0.3, brow: 0.03, browY: 0.3, back: 1.15, len: 0.03, mw: 0.7, mh: 0.7, drop: 0.02, z0: 0.4 };
  const sk = skull(head, HS, TAN, { paint: (X, Y, Z) => (Y > -0.025 + 0.15 * Math.max(0, -Z)) ? TE : TAN }), def = sk.geometry.userData.def;
  const bk = new THREE.Group(); bk.position.set(0, -0.015, 0.1); bk.scale.set(0.7, 1, 1); head.add(bk);
  ttube(bk, [[0, 0.01, 0], [0, 0.0, 0.07], [0, -0.035, 0.12], [0, -0.085, 0.125], [0, -0.11, 0.105]], 0.05, YE, (u) => 1 - 0.9 * u, { ol: 0.022 });
  ttube(bk, [[0, -0.045, 0.135], [0, -0.075, 0.138], [0, -0.1, 0.118]], 0.014, '#3a3a40', (u) => 1 - 0.5 * u, { ol: 0, unlit: true });
  part(bk, G.cone, '#d8b040', { p: [0, -0.045, 0.05], r: [Math.PI / 2 + 0.5, 0, 0], s: [0.03, 0.1, 0.025], ol: 0.2 });
  for (const s of [-1, 1]) {
    browOn(head, def, s, 0.05, 0.035, { len: 0.075, th: 0.026, ang: 0.5, color: '#2a9a88', depth: 0.025, arch: 0.05, fwd: 0.7 });
    for (let k = 0; k < 3; k++) tuft(head, [s * 0.1, -0.03 - k * 0.025, 0.0 - k * 0.015], [s * 0.7, -0.3 - k * 0.2, -0.6], [s * 0.4, 0, 1], { w: 0.03, len: 0.13 - k * 0.015, color: k === 1 ? TE : TAN });
  }
  const eyes = [-1, 1].map((s) => eyeOn(head, def, s, 0.055, 0.012, 0.03, { iris: '#a83a20', h: 0.45, tilt: 0.55, brow: null, pr: 1.1, fwd: 0.6 }));
  const PL = slab(leafPts(0.06, 0.55, 9, 0.8), 0.035), crest = new THREE.Group(); crest.position.set(0, 0.08, -0.06); head.add(crest);
  [[-0.7, OR, 0.9], [-0.35, CRM, 1.1], [0, TE, 1.25], [0.35, OR, 1.1], [0.7, TE, 0.9], [-0.15, '#8ae0c8', 0.8], [0.18, CRM, 0.85]].forEach(([a, c, k]) => { const g = new THREE.Group(); g.rotation.set(-0.75, 0, a); crest.add(g); part(g, PL, c, { s: [1, k, 1], ol: 0.03 }); });
  // tail feathers
  for (const [a, c] of [[-0.4, TE], [0, TAN], [0.4, TE]]) { const g = new THREE.Group(); g.position.set(0, 0.75, -0.55); g.rotation.set(-1.9, 0, a); body.add(g); part(g, WF, c, { s: [0.9, 0.7, 0.9], ol: 0.03 }); }
  return { root, update(t, moving) {
    const s = trot(legs, t, moving, 2.6, 0.5);
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    const f = Math.sin(t * (moving ? 10 : 2.5));
    wings[0].rotation.z = 0.15 + f * (moving ? 0.4 : 0.1); wings[1].rotation.z = -0.15 - f * (moving ? 0.4 : 0.1);
    const scr = !moving && (t % 6) > 5.2;
    head.rotation.x = scr ? -0.35 : Math.sin(t * 1.3) * 0.05;
    crest.rotation.x = Math.sin(t * 3) * 0.06;
    blink(t, eyes, 3.4, 0.7);
  } };
};

// ---- Burrow Mole: a round mole in a brass miner's helmet with a lamp on an arm, big eyes, a toothy grin ----
B.burrow_mole = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const MO = '#8a6868', LI = '#b89c84', CL = '#ece0e4', HE = '#a88a48', BRA = '#c8a858';
  // a lumpy potato of a body that is all face: wider at the bottom, puffed cheeks, a paler front
  const BODY = (x, y, z, out) => { const k = 1 + 0.05 * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2); return out.set(x * 0.45 * k * (1.08 - 0.12 * y), y * 0.42 * k * (y < 0 ? 1.05 : 0.92), z * 0.4 * k); };
  const bm = skull(body, BODY, MO, { p: [0, 0.6, 0], paint: (X, Y, Z) => (Z > 0.2 && Y < 0.12 && Y > -0.36) ? LI : MO }), bdef = bm.geometry.userData.def;
  const legs = [-1, 1].map((s) => limb(body, [s * 0.24, 0.24, 0.05], [[0, 0, 0], [s * 0.04, -0.1, 0.04], [s * 0.05, -0.16, 0.08]], 0.09, MO, { paw: MO, ps: [0.09, 0.05, 0.11], claw: CL, cl: 0.1, cr: 0.03, spread: 0.045 }));
  const arms = [-1, 1].map((s) => {
    const g = limb(body, [s * 0.38, 0.68, 0.05], [[0, 0, 0], [s * 0.15, 0.06, 0.05], [s * 0.2, 0.24, 0.08]], 0.08, MO);
    part(g, G.ball, MO, { p: [s * 0.2, 0.3, 0.08], s: [0.11, 0.1, 0.09], ol: 0.2 });
    for (const k of [-1, 0, 1]) spike(g, [s * 0.2 + k * 0.05, 0.38, 0.1], [k * 0.3, 1, 0.3], 0.1, 0.03, CL);
    return g;
  });
  // the face: big round goggling eyes set close under the helmet brim, a bulb of a nose, and a wide open D of a
  // grin with a row of big teeth along the top, a little off to one side
  const face = new THREE.Group(); face.name = 'head'; face.position.set(0, 0.6, 0); body.add(face);
  const eyes = [-1, 1].map((s) => {
    const q = onFace(bdef, s * 0.1, 0.2, 0.0);
    const e = new THREE.Group(); e.position.set(...q.p); orient(e, q.n.clone().add(V([0, 0, 1.2])).normalize()); face.add(e);
    part(e, G.ball, '#ffffff', { p: [0, 0, 0.02], s: [0.085, 0.095, 0.06], ol: 0.3, unlit: true });
    part(e, G.ballLo, INK, { p: [s * 0.012, 0.025, 0.07], s: [0.026, 0.03, 0.012], ol: 0, unlit: true });
    return e;
  });
  const nq = onFace(bdef, 0.0, 0.1, 0.0);
  part(face, G.ball, '#7a5858', { p: [nq.p[0], nq.p[1], nq.p[2] + 0.02], s: [0.06, 0.05, 0.055], ol: 0.2 });
  const mq = onFace(bdef, 0.04, -0.04, 0.006);
  const mo = grin(face, mq.p, 0.15, 0.17, { n: 1, mid: false, teeth: '#3a1418', bend: 1.6 }); orient(mo, mq.n.clone().add(V([0, 0, 1])).normalize()); mo.rotateZ(0.1);
  const tq = onFace(bdef, 0.04, -0.035, 0.012);
  const tt = grin(face, tq.p, 0.135, 0.075, { n: 7, mid: false, bend: 1.6 }); tt.quaternion.copy(mo.quaternion); tt.position.y += 0.005;
  // the helmet and its lamp
  const helm = new THREE.Group(); helm.position.set(0, 0.88, -0.02); helm.rotation.z = 0.08; body.add(helm);
  part(helm, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), HE, { s: [0.36, 0.26, 0.34], ol: 0.06 });
  part(helm, G.cyl, HE, { s: [0.42, 0.03, 0.4], ol: 0.06 });
  part(helm, G.cyl, '#7a6030', { p: [0, 0.08, 0], s: [0.355, 0.04, 0.335], ol: 0 });
  part(helm, G.cyl, BRA, { p: [0.3, 0.1, 0.12], r: [0, 0, Math.PI / 2], s: [0.06, 0.08, 0.06], ol: 0.2 });
  const lampArm = new THREE.Group(); helm.add(lampArm);
  ttube(lampArm, [[0, 0.18, -0.25], [0.02, 0.42, -0.2], [0.04, 0.55, 0.0], [0.05, 0.5, 0.18]], 0.035, BRA, () => 1);
  const lamp = new THREE.Group(); lamp.position.set(0.05, 0.48, 0.2); lampArm.add(lamp);
  part(lamp, new THREE.CylinderGeometry(0.06, 0.09, 0.1, 18), BRA, { p: [0, 0.0, 0], ol: 0.1 });
  const bulb = part(lamp, G.ball, '#fff2b0', { p: [0, -0.1, 0], s: [0.06, 0.08, 0.06], ol: 0.3, unlit: true });
  part(lamp, G.cyl, BRA, { p: [0, -0.18, 0], s: [0.065, 0.03, 0.065], ol: 0.2 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.2, roll: 0.12, bob: 0.07 });
    const s = Math.sin(t * Math.PI * 2.2);
    legs[0].rotation.x = moving ? s * 0.5 : 0; legs[1].rotation.x = moving ? -s * 0.5 : 0;
    arms[0].rotation.z = Math.sin(t * (moving ? 7 : 1.8)) * 0.15; arms[1].rotation.z = -Math.sin(t * (moving ? 7 : 1.8) + 1) * 0.15;
    lamp.rotation.z = Math.sin(t * 3) * 0.25;
    bulb.scale.setScalar(0.06 * (1 + 0.08 * Math.sin(t * 13)));
    blink(t, eyes, 3.5, 0.3);
  } };
};

export default B;
