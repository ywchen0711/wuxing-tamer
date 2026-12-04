// The demon family in cartoon 3D, built from the paintings in the hero style.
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
// a cocky crescent grin full of teeth, bent to sit on a round face of radius R
function grin(parent, { p, w, h, R = 0, rx = 0, ry = 0, rz = 0, top = 6, bot = 5, inside = '#5c1a1e', teeth = '#ffffff', up = 0.35, tl = 1.8 }) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(rx, ry, rz); parent.add(g);
  const N = 16, pts = [];
  const yt = (x) => up * h * (x / w) ** 2, yb = (x) => up * h * (x / w) ** 2 - h * (1 - (x / w) ** 2);
  for (let i = 0; i <= N; i++) { const x = -w + 2 * w * i / N; pts.push([x, yt(x)]); }
  for (let i = N - 1; i > 0; i--) { const x = -w + 2 * w * i / N; pts.push([x, yb(x)]); }
  const bend = (x) => R ? -(x * x) / (2 * R) : 0;
  // the mouth hole, with an ink rim behind it (a flat part laid on a face takes a rim, not an outline shell)
  for (const [geo, c, z] of [[fslab(grow(pts, 0.009), 0.014), INK, -0.004], [fslab(pts, 0.02), inside, 0]]) {
    const pa = geo.attributes.position;
    for (let i = 0; i < pa.count; i++) pa.setZ(i, pa.getZ(i) + bend(pa.getX(i)));
    geo.computeVertexNormals();
    part(g, geo, c, { p: [0, 0, z], ol: 0, unlit: true });
  }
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

// a flail chain: torus links along a curve, alternate links turned a quarter
function links(parent, pts, n, r, color) {
  const curve = new THREE.CatmullRomCurve3(pts.map(V3)), geo = new THREE.TorusGeometry(r, r * 0.3, 6, 14);
  const X = new THREE.Vector3(1, 0, 0), tg = new THREE.Vector3(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, m = part(parent, geo, color, { p: curve.getPointAt(u).toArray(), s: [1.5, 1, 1], ol: 0.3 });
    curve.getTangentAt(u, tg); m.quaternion.setFromUnitVectors(X, tg);
    if (i % 2) m.quaternion.premultiply(q.setFromAxisAngle(tg, Math.PI / 2));
  }
  return curve;
}
const BAT = smoothShape([[0, 0], [0.3, 0.3], [0.62, 0.48], [0.75, 0.42], [0.66, 0.2], [0.55, 0.22], [0.5, 0.02], [0.36, 0.1], [0.28, -0.12], [0.14, -0.04]], 6);
function batWing(parent, p, s, side, color, { ry = -0.4, rz = 0.2 } = {}) {
  const w = new THREE.Group(); w.position.set(...p); w.rotation.set(0, side * ry, side * rz); parent.add(w);
  part(w, sslab(BAT.map(([x, y]) => [x * s, y * s]), 0.035), color, { s: [side, 1, 1], ol: 0.1 });
  return w;
}

// ---- face kit: heads sculpted from a sphere, eyes and brows cut from flat shapes, pointed ears ----
const sm = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const smoothGeo = (g) => { g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals(); return g; };
// a unit head: chin (0..1 how far the lower half narrows to a point), chinLen (longer jaw), chinFwd (chin juts forward),
// jaw (0..1 square jaw), top (<1 flattens the skull), cheek (cheekbones wider at cheekY), brow (a ridge over the eyes at browY,
// lower at the middle by browTilt), snout (muzzle pushed out at snoutY, snoutW wide), back (<1 flattens the back of the head)
function skull(o = {}) {
  const { chin = 0, chinLen = 0, chinFwd = 0, jaw = 0, top = 1, cheek = 0, cheekY = -0.15, brow = 0, browY = 0.3, browTilt = 0.35, snout = 0, snoutY = -0.35, snoutW = 0.5, back = 1, peak = 0 } = o;
  const g = new THREE.SphereGeometry(1, 44, 32), pa = g.attributes.position;
  for (let i = 0; i < pa.count; i++) {
    let x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
    if (y < 0) {
      const t = -y;
      let f = 1 + chin * (Math.sqrt((1 + y) / (1 - y)) - 1);
      if (jaw) { const r = Math.hypot(x, z), m = Math.max(Math.abs(x), Math.abs(z)); if (m > 1e-6) f *= 1 + jaw * 0.8 * (r / m - 1) * sm(0, 0.6, t); y = -Math.pow(t, 1 / (1 + jaw * 1.5)); }
      x *= f; z *= f; y *= 1 + chinLen; z += chinFwd * t * t;
    } else { y *= top; if (peak) y += peak * Math.max(0, 1 - Math.hypot(x, z) * 1.6) * y; }
    x *= 1 + cheek * Math.exp(-(((y - cheekY) / 0.3) ** 2));
    if (z > 0) {
      const ax = Math.abs(x);
      z += brow * Math.exp(-(((y - browY + browTilt * (0.5 - ax)) / 0.11) ** 2)) * sm(0.2, 0.8, z) * (1 - 0.6 * ax);
      z += snout * Math.exp(-(((y - snoutY) / 0.33) ** 2)) * Math.exp(-((x / snoutW) ** 2)) * sm(0, 0.7, z);
    } else z *= back;
    pa.setXYZ(i, x, y, z);
  }
  return smoothGeo(g);
}
const headPart = (head, o, color, po) => { const m = part(head, skull(o), color, po); m.name = 'skull'; return m; };
// where a point of the face lies on a head mesh (front surface at x, y in the head's space) and which way it faces
const _rc = new THREE.Raycaster(), _n = new THREE.Vector3();
function faceAt(mesh, x, y) {
  const tmp = new THREE.Mesh(mesh.geometry); tmp.position.copy(mesh.position); tmp.rotation.copy(mesh.rotation); tmp.scale.copy(mesh.scale); tmp.updateMatrixWorld(true);
  _rc.set(new THREE.Vector3(x, y, 5), new THREE.Vector3(0, 0, -1));
  const hit = _rc.intersectObject(tmp)[0];
  if (!hit) return { z: mesh.position.z, rx: 0, ry: 0 };
  _n.copy(hit.face.normal).divide(tmp.scale).applyEuler(tmp.rotation).normalize();
  return { z: hit.point.z, rx: -Math.atan2(_n.y, _n.z), ry: Math.atan2(_n.x, _n.z) };
}
// the front surface of a head mesh as a height field (z of the face at x, y in the head's space), for laying features on it
function heightField(sk) {
  if (sk.userData.hf) return sk.userData.hf;
  sk.updateMatrix();
  const pa = sk.geometry.attributes.position, idx = sk.geometry.index, v = new THREE.Vector3(), P = new Float32Array(pa.count * 3);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(sk.matrix); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
  const N = 72, dx = (x1 - x0) / (N - 1), dy = (y1 - y0) / (N - 1), Z = new Float32Array(N * N).fill(-1e9);
  const n = idx ? idx.count : pa.count;
  for (let t = 0; t < n; t += 3) {
    const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], bx = P[b * 3], by = P[b * 3 + 1], bz = P[b * 3 + 2], cx = P[c * 3], cy = P[c * 3 + 1], cz = P[c * 3 + 2];
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-12) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - x0) / dx)), i1 = Math.min(N - 1, Math.ceil((Math.max(ax, bx, cx) - x0) / dx));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by, cy) - y0) / dy)), j1 = Math.min(N - 1, Math.ceil((Math.max(ay, by, cy) - y0) / dy));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const px = x0 + i * dx, py = y0 + j * dy;
      const w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      const z = w0 * az + w1 * bz + w2 * cz, k = j * N + i; if (z > Z[k]) Z[k] = z;
    }
  }
  // cells off the silhouette take their neighbours' height
  for (let pass = 0; pass < N; pass++) {
    let left = 0;
    for (let k = 0; k < N * N; k++) if (Z[k] < -1e8) { const i = k % N, j = (k / N) | 0; let m = -1e9; if (i > 0) m = Math.max(m, Z[k - 1]); if (i < N - 1) m = Math.max(m, Z[k + 1]); if (j > 0) m = Math.max(m, Z[k - N]); if (j < N - 1) m = Math.max(m, Z[k + N]); if (m > -1e8) Z[k] = m - 0.002; else left++; }
    if (!left) break;
  }
  const at = (x, y) => {
    const fx = Math.min(N - 1.001, Math.max(0, (x - x0) / dx)), fy = Math.min(N - 1.001, Math.max(0, (y - y0) / dy)), i = fx | 0, j = fy | 0, u = fx - i, w = fy - j;
    return (Z[j * N + i] * (1 - u) + Z[j * N + i + 1] * u) * (1 - w) + (Z[(j + 1) * N + i] * (1 - u) + Z[(j + 1) * N + i + 1] * u) * w;
  };
  return (sk.userData.hf = { at });
}
// lay every mesh of a feature group (built flat at the group's z) onto the head's surface, keeping each part's depth above it
const _M = new THREE.Matrix4(), _Mi = new THREE.Matrix4(), _v = new THREE.Vector3();
function conform(g, sk, lift) {
  const hf = heightField(sk), base = g.parent, planeZ = g.position.z;
  g.traverse((m) => {
    if (!m.isMesh || m.material.side === THREE.BackSide) return;
    _M.identity(); for (let o = m; o !== base; o = o.parent) { o.updateMatrix(); _M.premultiply(o.matrix); }
    _Mi.copy(_M).invert();
    // into head space, split long triangles so the part can bend with the face, lay it on, and back
    const src = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, sp = src.attributes.position, out = [], st = [];
    for (let i = 0; i < sp.count; i += 3) {
      const t = []; for (let k = 0; k < 3; k++) { _v.fromBufferAttribute(sp, i + k).applyMatrix4(_M); t.push(_v.x, _v.y, _v.z); }
      st.push(t);
      while (st.length) {
        const q = st.pop(), d01 = Math.hypot(q[0] - q[3], q[1] - q[4]), d12 = Math.hypot(q[3] - q[6], q[4] - q[7]), d20 = Math.hypot(q[6] - q[0], q[7] - q[1]), mx = Math.max(d01, d12, d20);
        if (mx < 0.012) { out.push(...q); continue; }
        const [a, b, c] = d01 === mx ? [0, 1, 2] : d12 === mx ? [1, 2, 0] : [2, 0, 1], P = (j) => [q[j * 3], q[j * 3 + 1], q[j * 3 + 2]];
        const A = P(a), B = P(b), C = P(c), Mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2];
        st.push([...A, ...Mid, ...C], [...Mid, ...B, ...C]);
      }
    }
    for (let i = 0; i < out.length; i += 3) { _v.set(out[i], out[i + 1], out[i + 2]); _v.z = hf.at(_v.x, _v.y) + lift + (_v.z - planeZ); _v.applyMatrix4(_Mi); out[i] = _v.x; out[i + 1] = _v.y; out[i + 2] = _v.z; }
    let geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
    geo = mergeVertices(geo); geo.computeVertexNormals(); geo.computeBoundingSphere();
    m.geometry = geo; for (const c of m.children) if (c.isMesh) c.geometry = geo;
  });
  return g;
}
// a closed outline pushed out by t (an ink rim drawn behind a flat part instead of an outline shell)
function grow(pts, t) {
  const n = pts.length, cw = pts.reduce((a, p, i) => { const q = pts[(i + 1) % n]; return a + (q[0] - p[0]) * (q[1] + p[1]); }, 0) > 0 ? -1 : 1;
  return pts.map((p, i) => {
    const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1;
    return [p[0] + cw * dy / l * t, p[1] - cw * dx / l * t];
  });
}
// a flat extruded shape without a bevel (eye parts, brows, ears), bent to lie on a face of radius R
function fslab(pts, depth = 0.02, R = 0, x0 = 0) {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -depth / 2);
  if (R) { const pa = g.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + x0, y = pa.getY(i); pa.setZ(i, pa.getZ(i) - (x * x + y * y) / (2 * R)); } }
  return smoothGeo(g);
}
// an eye: an almond (sharp 0 oval .. 1 lens) cut by a lid line (lid: how far down at the middle, slant: inner corner lower),
// an iris (null for none) and a round or slit pupil, a glint. o.on = the head mesh to sit on. Returns the blinkable group.
function eye2(parent, o) {
  const { x, y, w, h, iris = null, white = '#ffffff', pupil = INK, sharp = 0.4, low = 1, lid = 0, slant = 0, ir = 0.5, pr = 0.5, slit = false, look = [0, 0], shine = true, R = 0.2, tilt = 0, ryAdd = 0, lw = 0.3, glow = false, lift = 0.016, lidLine = 0, lidColor = INK } = o;
  const side = Math.sign(x) || 1;
  let z = o.z || 0, rx = o.rx || 0, ry = o.ry || 0;
  if (o.on) { z = heightField(o.on).at(x, y) + lift; rx = 0; ry = 0; }
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry + side * ryAdd, side * tilt, 'YXZ'); parent.add(g);
  const Rb = o.on ? 0 : R;
  const E = (lx) => Math.pow(Math.max(0, 1 - (lx / w) ** 2), (1 + sharp) / 2);
  const top = (lx) => Math.max(-h * low * E(lx) + 0.002, Math.min(h * E(lx), h * (1 - lid) + slant * h * (lx / w))), bot = (lx) => -h * low * E(lx);
  const N = 20, P = [];
  for (let i = 0; i <= N; i++) { const lx = -w * Math.cos(Math.PI * i / N); P.push([lx, top(lx)]); }
  for (let i = N - 1; i > 0; i--) { const lx = -w * Math.cos(Math.PI * i / N); P.push([lx, bot(lx)]); }
  const mir = (pts) => pts.map(([a, b]) => [a * side, b]);
  const clampIn = (pts) => pts.map(([a, b]) => { const c = Math.max(-w * 0.98, Math.min(w * 0.98, a)); return [c, Math.max(bot(c) + 0.002, Math.min(top(c) - 0.002, b))]; });
  if (lw) part(g, fslab(mir(grow(P, lw >= 0.1 && lw < 0.3 ? 0.006 : 0.009)), 0.012, Rb), INK, { p: [0, 0, -0.004], ol: 0, unlit: true });
  part(g, fslab(mir(P), 0.016, Rb), white, { ol: 0, unlit: glow });
  const cx = look[0] * w, cy = look[1] * h, circ = (r, ry2 = r) => { const q = []; for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; q.push([cx + Math.cos(a) * r, cy + Math.sin(a) * ry2]); } return q; };
  const irR = ir * h;
  if (iris) part(g, fslab(mir(clampIn(circ(irR))), 0.012, Rb), iris, { p: [0, 0, 0.006], ol: 0, unlit: true });
  const pR = (iris ? irR : h) * pr;
  if (pupil) part(g, fslab(mir(clampIn(slit ? circ(pR * 0.32, pR * 1.6) : circ(pR))), 0.012, Rb), pupil, { p: [0, 0, 0.011], ol: 0, unlit: true });
  if (shine) part(g, G.ballLo, '#ffffff', { p: [side * (cx - pR * 0.45), cy + pR * 0.45, 0.02], s: [pR * 0.35, pR * 0.35, 0.004], ol: 0, unlit: true });
  // a heavy ink stroke along the upper lid, thickest at the middle, running past the outer corner
  if (lidLine) {
    const L = [], M = 16, tt = (lx) => lidLine * (0.35 + 0.65 * Math.sin(Math.PI * (lx / w + 1) / 2));
    for (let i = 0; i <= M; i++) { const lx = -w + 2.12 * w * i / M; L.push([lx, top(Math.min(lx, w)) + tt(Math.min(lx, w)) * 0.55 + (lx > w ? (lx - w) * slant * 0.4 : 0)]); }
    for (let i = M; i >= 0; i--) { const lx = -w + 2.12 * w * i / M; L.push([lx, top(Math.min(lx, w)) - tt(Math.min(lx, w)) * 0.45 + (lx > w ? (lx - w) * slant * 0.4 : 0)]); }
    part(g, fslab(mir(L), 0.012, Rb), lidColor, { p: [0, 0, 0.014], ol: 0, unlit: true });
  }
  if (o.on) conform(g, o.on, lift);
  return g;
}
// a grin laid onto the head's surface
const grinOn = (parent, sk, o) => { const lift = o.lift || 0.02, x = o.x || 0; return conform(grin(parent, { ...o, R: 0, rx: 0, p: [x, o.y, heightField(sk).at(x, o.y) + lift] }), sk, lift); };
// a heavy wedge brow, thick at the inner end, tapering outward, tilted up (angry) by tilt
function brow2(parent, o) {
  const { x, y, len, th, color = INK, tilt = 0.4, arch = 0, depth = 0.035, R = 0.25, ryAdd = 0 } = o;
  const side = Math.sign(x) || 1;
  let z = o.z || 0, rx = o.rx || 0, ry = o.ry || 0;
  if (o.on) { z = heightField(o.on).at(x, y) + depth * 0.4; rx = 0; ry = 0; }
  const P = [], N = 10;
  for (let i = 0; i <= N; i++) { const u = i / N; P.push([(-0.5 + u) * len * side, th * 0.5 * (1 - 0.75 * u) + arch * Math.sin(Math.PI * u)]); }
  for (let i = N; i >= 0; i--) { const u = i / N; P.push([(-0.5 + u) * len * side, -th * 0.5 * (1 - 0.75 * u) + arch * Math.sin(Math.PI * u)]); }
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(rx, ry + side * ryAdd, side * tilt, 'YXZ'); parent.add(g);
  part(g, fslab(grow(P, 0.007), depth * 0.7, o.on ? 0 : R), INK, { p: [0, 0, -depth * 0.2], ol: 0, unlit: true });
  part(g, fslab(P, depth, o.on ? 0 : R), color, { ol: 0 });
  if (o.on) conform(g, o.on, depth * 0.4);
  return g;
}
// a long pointed ear (a leaf shape along +y), with a coloured inside; placed at p, turned by r
function ear2(parent, p, len, w, color, inner, { r = [0, 0, 0], depth = 0.04, bend = 0 } = {}) {
  const g = new THREE.Group(); g.position.set(...p); g.rotation.set(...r); parent.add(g);
  const shape = (L, W) => smoothShape([[0, 0], [W * 0.55, L * 0.12], [W * 0.5, L * 0.45], [W * 0.18 + bend * L, L * 0.8], [bend * L * 1.3, L], [-W * 0.08 + bend * L, L * 0.75], [-W * 0.4, L * 0.4], [-W * 0.5, L * 0.1]], 5);
  part(g, fslab(shape(len, w), depth), color, { ol: 0.1 });
  if (inner) part(g, fslab(shape(len * 0.72, w * 0.5).map(([a, b]) => [a, b + len * 0.1]), 0.01), inner, { p: [0, 0, depth / 2 + 0.004], ol: 0 });
  return g;
}

const D = {};

// ---- Cinder Imp: a crimson floating imp with a blazing flame crest, bat wings, a pitchfork and a curling tail ----
D.cinder_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); root.scale.setScalar(0.87);
  const RED = '#b8344a', RED_D = '#8e2639', BELLY = '#ece4e2', WING = '#a8402e', FORK = '#e0642a';
  const fl = new THREE.Group(); body.add(fl);
  part(fl, G.ball, RED, { p: [0, 0.85, 0], s: [0.26, 0.3, 0.23], ol: 0.06 });
  part(fl, G.ball, BELLY, { p: [0, 0.8, 0.09], s: [0.19, 0.22, 0.16], ol: 0 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.25, 0.06); fl.add(head);
  // a wide, flat-topped imp head with cheekbones and a pointed chin, long ears swept out sideways, two stub horns
  const sk = headPart(head, { chin: 0.85, chinLen: 0.3, chinFwd: 0.3, cheek: 0.18, cheekY: -0.1, top: 0.8, brow: 0.08, browY: 0.42 }, RED, { s: [0.31, 0.27, 0.27], ol: 0.08 });
  for (const s of [-1, 1]) {
    ear2(head, [s * 0.26, 0.04, -0.02], 0.34, 0.15, RED, RED_D, { r: [0.1, s * 0.35, s * -1.2], bend: s * -0.08 });
    part(head, G.cone, RED_D, { p: [s * 0.12, 0.24, 0.02], r: [-0.1, 0, s * -0.35], s: [0.05, 0.15, 0.05], ol: 0.2 });
  }
  // big round cream eyes cut flat by a scowling lid, tiny black pupils, heavy dark brows
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.105, y: 0.035, w: 0.095, h: 0.085, white: '#f8f0c4', sharp: 0.1, lid: 0.45, slant: 0.75, pr: 0.17, look: [-0.2, -0.2], lift: 0.014, lidLine: 0.022 }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.11, y: 0.125, len: 0.17, th: 0.04, color: RED_D, tilt: 0.5 });
  part(head, G.ballLo, RED, { p: [0, -0.035, faceAt(sk, 0, -0.035).z - 0.01], s: [0.035, 0.028, 0.03], ol: 0.3 });
  const mz = faceAt(sk, 0, -0.105);
  grin(head, { p: [0.01, -0.105, mz.z + 0.004], rx: mz.rx, rz: -0.06, w: 0.17, h: 0.065, R: 0.2, top: 9, bot: 8, up: 0.55, inside: '#4a1018' });
  const crest = flame(head, [0, 0.18, -0.06], 0.62, { r: [-0.55, 0, 0] });
  // bat wings and the long curling tail
  const wings = [-1, 1].map((s) => batWing(fl, [s * 0.18, 0.95, -0.15], 0.85, s, WING));
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.05); fl.add(tail);
  taper(tail, [[0, 0, 0], [0, -0.25, -0.2], [0.25, -0.45, -0.35], [0.48, -0.5, -0.15], [0.45, -0.42, 0.02], [0.33, -0.4, -0.02]], 0.1, 0.02, RED);
  // arms gripping the pitchfork
  const fork = new THREE.Group(); fork.position.set(-0.3, 0.88, 0.28); fork.rotation.z = 0.22; fl.add(fork);
  limb(fork, [0, -0.82, 0], [0, 0.66, 0], 0.025, FORK);
  part(fork, G.cone, FORK, { p: [0, -0.86, 0], r: [Math.PI, 0, 0], s: [0.045, 0.1, 0.045], ol: 0.3 });
  part(fork, BOX, FORK, { p: [0, 0.68, 0], s: [0.3, 0.045, 0.045], ol: 0.2 });
  for (const x of [-0.13, 0, 0.13]) { limb(fork, [x, 0.68, 0], [x, 0.9, 0], 0.02, FORK); part(fork, G.cone, FORK, { p: [x, 0.95, 0], s: [0.035, 0.1, 0.03], ol: 0.3 }); }
  chain(fl, [-0.2, 1.0, 0.05], [[-0.08, -0.08, 0.2]], 0.045, 0.045, RED);
  part(fl, G.ball, RED, { p: [-0.29, 0.92, 0.26], s: [0.07, 0.07, 0.07], ol: 0.2 });
  chain(fl, [0.2, 0.98, 0.05], [[-0.32, -0.25, 0.22]], 0.045, 0.045, RED);
  part(fl, G.ball, RED, { p: [-0.13, 0.73, 0.28], s: [0.07, 0.07, 0.07], ol: 0.2 });
  return { root, update(t, moving) {
    fl.position.y = Math.sin(t * 2.6) * 0.06;
    fl.rotation.x = moving ? 0.15 : 0; fl.rotation.z = Math.sin(t * 1.3) * 0.05;
    const f = Math.sin(t * (moving ? 13 : 7)); wings[0].rotation.y = 0.4 + f * 0.5; wings[1].rotation.y = -0.4 - f * 0.5;
    fork.position.z = 0.28 + (moving ? Math.max(0, Math.sin(t * 4)) * 0.1 : 0);
    tail.rotation.y = Math.sin(t * 2.2) * 0.3; tail.rotation.z = Math.sin(t * 1.7) * 0.1;
    crest.scale.y = 1 + 0.18 * Math.sin(t * 12); crest.scale.x = 1 - 0.06 * Math.sin(t * 9);
    blink(t, eyes, 3.2, 0.5);
  } };
};

// ---- Murk Imp: a navy and cyan water imp with a fin hood, a sly look, a trident with a blue blade, dripping ----
D.murk_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const CYAN = '#52c6d6', NAVY = '#3d3f8c', NAVY_D = '#2c2d6a', BLADE = '#3a6ad0';
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.12, 0.45, 0], [[s * 0.08, -0.22, 0.08], [-s * 0.02, -0.4, -0.02]], 0.06, 0.05, CYAN);
    part(L, G.ball, CYAN, { p: [s * 0.06, -0.42, 0.04], s: [0.08, 0.04, 0.12], ol: 0.2 });
    claws(L, [s * 0.06, -0.43, 0.15], 3, 0.06, CYAN, { spread: 0.035 });
    return L;
  });
  part(body, G.ball, NAVY, { p: [0, 0.66, 0], s: [0.24, 0.26, 0.2], ol: 0.06 });
  for (const [x, y, z, r] of [[0.1, 0.75, 0.16, 0.06], [-0.13, 0.6, 0.14, 0.05], [0.05, 0.52, 0.17, 0.04]]) part(body, G.ballLo, CYAN, { p: [x, y, z], s: [r, r, 0.03], ol: 0 });
  for (let i = 0; i < 3; i++) part(body, G.cone, CYAN, { p: [0, 0.82 - i * 0.12, -0.18 - i * 0.01], r: [-1.9, 0, 0], s: [0.05, 0.14, 0.03], ol: 0.2 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.07, 0.04); body.add(head);
  // a tall teardrop head peaking at the crown, narrowing to a sharp chin; a cyan spot on the brow, cyan fin ears
  const sk = headPart(head, { top: 1.2, peak: 0.45, chin: 0.75, chinLen: 0.2, chinFwd: 0.25, cheek: 0.1, brow: 0.08 }, NAVY, { s: [0.25, 0.23, 0.23], ol: 0.08 });
  { const f = faceAt(sk, 0.04, 0.14); part(head, G.ballLo, CYAN, { p: [0.04, 0.14, f.z - 0.012], r: [f.rx, f.ry, 0], s: [0.065, 0.06, 0.02], ol: 0 }); }
  for (const s of [-1, 1]) ear2(head, [s * 0.2, -0.02, 0], 0.22, 0.11, CYAN, null, { r: [0, s * 0.3, s * -1.35], bend: s * 0.05 });
  // the fin hood arching over the head
  const hood = new THREE.Group(); hood.position.set(0, 0.06, -0.12); head.add(hood);
  part(hood, new THREE.TorusGeometry(0.31, 0.085, 10, 28, Math.PI * 1.2), CYAN, { r: [0, 0, -Math.PI * 0.1], s: [1, 1.08, 0.55], ol: 0.08 });
  part(hood, G.cone, CYAN, { p: [0.02, 0.45, -0.04], r: [-0.4, 0, -0.15], s: [0.09, 0.26, 0.04], ol: 0.2 });
  for (const a of [0.5, 1.2, 1.9, 2.6]) part(hood, G.cone, CYAN, { p: [Math.cos(a) * 0.4, Math.sin(a) * 0.42, 0], r: [0, 0, a - Math.PI / 2], s: [0.04, 0.1, 0.025], ol: 0.3 });
  // sly half-lidded almond eyes: a heavy flat lid over a small cyan iris; a lopsided smirk with one fang hanging out
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.085, y: 0.0, w: 0.075, h: 0.05, iris: CYAN, sharp: 0.7, lid: 0.5, slant: 0.35, ir: 0.75, pr: 0.45, look: [-0.25, -0.2], tilt: 0.12, lidLine: 0.014, lidColor: NAVY_D }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.088, y: 0.02, len: 0.17, th: 0.03, color: NAVY_D, tilt: 0.3, arch: 0.004 });
  grinOn(head, sk, { x: 0.025, y: -0.1, rz: 0.14, w: 0.1, h: 0.045, R: 0.18, top: 7, bot: 5, up: 0.6, inside: '#1a1840' });
  { const f = faceAt(sk, 0.07, -0.1); part(head, G.cone, '#f4fbfc', { p: [0.075, -0.13, f.z + 0.004], r: [Math.PI, 0, 0], s: [0.022, 0.075, 0.014], ol: 0.3 }); }
  // arms and the trident
  const arms = new THREE.Group(); body.add(arms);
  chain(arms, [-0.2, 0.78, 0.02], [[-0.08, -0.12, 0.18]], 0.045, 0.045, CYAN);
  chain(arms, [0.2, 0.78, 0.02], [[-0.06, -0.06, 0.28]], 0.045, 0.045, CYAN);
  part(arms, G.ball, CYAN, { p: [-0.28, 0.66, 0.2], s: [0.06, 0.06, 0.06], ol: 0.2 });
  part(arms, G.ball, CYAN, { p: [0.14, 0.72, 0.3], s: [0.06, 0.06, 0.06], ol: 0.2 });
  const tri = new THREE.Group(); tri.position.set(-0.08, 0.68, 0.3); tri.rotation.z = -1.0; arms.add(tri);
  limb(tri, [0, -0.75, 0], [0, 0.6, 0], 0.024, CYAN);
  part(tri, BOX, CYAN, { p: [0, 0.6, 0], s: [0.24, 0.04, 0.04], ol: 0.2 });
  for (const x of [-0.11, 0, 0.11]) part(tri, G.cone, CYAN, { p: [x, 0.7 + (x ? 0 : 0.04), 0], s: [0.04, 0.2, 0.03], ol: 0.2 });
  part(tri, G.cone, BLADE, { p: [0, -0.88, 0], r: [Math.PI, 0, 0], s: [0.06, 0.28, 0.02], ol: 0.2 });
  part(tri, BOX, '#9fb2c8', { p: [0, -0.8, 0.012], s: [0.02, 0.12, 0.01], ol: 0, unlit: true });
  // falling drips
  const drips = [0, 1, 2].map(() => part(body, G.ballLo, '#a8eef4', { s: [0.03, 0.045, 0.03], ol: 0.3 }));
  const dripFrom = [[-0.28, 0.6, 0.2], [0.0, 0.92, 0.25], [0.2, 0.55, 0.12]];
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.1, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    arms.rotation.x = moving ? Math.sin(t * Math.PI * 2.4) * 0.08 : Math.sin(t * 1.4) * 0.04;
    hood.rotation.x = Math.sin(t * 2) * 0.06;
    for (let i = 0; i < 3; i++) { const ph = (t * 0.8 + i * 0.33) % 1, [x, y, z] = dripFrom[i]; drips[i].position.set(x, y - ph * ph * y, z); drips[i].visible = ph < 0.95; }
    blink(t, eyes, 3.6, 0.2);
  } };
};

// ---- Thorn Imp: a chubby green imp with orange eyes in dark sockets, thorny vine horns and a vine whip looped overhead ----
D.thorn_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GREEN = '#7cc27a', GREEN_L = '#9ed69a', VINE = '#b48c50', VINE_D = '#7a5a30';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.16, 0.3, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.03, -0.22, 0.02], 0.09, GREEN);
    part(L, G.ball, GREEN, { p: [s * 0.03, -0.25, 0.06], s: [0.11, 0.06, 0.14], ol: 0.2 });
    return L;
  });
  part(body, G.ball, GREEN, { p: [0, 0.58, 0], s: [0.34, 0.34, 0.3], ol: 0.06 });
  part(body, G.ball, GREEN_L, { p: [0, 0.54, 0.12], s: [0.24, 0.24, 0.2], ol: 0 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.08, 0.02); body.add(head);
  // a big head swelling up to a leaning point, cheekbones, a pointed chin; little fin ears high on the sides
  const sk = headPart(head, { top: 1.12, peak: 0.3, chin: 0.7, chinLen: 0.15, chinFwd: 0.2, cheek: 0.14, cheekY: -0.05, brow: 0.06, browY: 0.4 }, GREEN, { s: [0.36, 0.33, 0.32], ol: 0.08 });
  sk.rotation.z = -0.12;
  for (const s of [-1, 1]) ear2(head, [s * 0.3, 0.14, -0.04], 0.2, 0.13, GREEN, null, { r: [0, s * 0.3, s * -1.0] });
  // black almond sockets slanting down to the nose, orange slit eyes glaring inward; a wide toothy grin
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.13, y: 0.02, w: 0.115, h: 0.085, white: '#141410', iris: '#f2a52a', sharp: 0.5, lid: 0.12, slant: 0.7, ir: 0.55, pr: 0.6, slit: true, look: [-0.35, -0.15], tilt: 0.28, lw: 0.1 }));
  grinOn(head, sk, { y: -0.15, w: 0.19, h: 0.075, R: 0.26, top: 10, bot: 8, up: 0.5, inside: '#2a3a20' });
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.08, 0.16, 0.26], [s * 0.15, 0.36, 0.2], [s * 0.26, 0.5, 0.02], [s * 0.34, 0.5, -0.15]], 0.04, 0.012, VINE);
    for (const [x, y, z, a] of [[0.14, 0.34, 0.21, -0.6], [0.24, 0.48, 0.06, -1.2]]) part(head, G.cone, VINE_D, { p: [s * x, y, z], r: [0.4, 0, s * a], s: [0.02, 0.07, 0.02], ol: 0.3 });
  }
  // the vine whip held overhead in a loop, and a vine round its belly
  const up = new THREE.Group(); up.position.set(0, 0.78, 0.04); body.add(up);
  for (const s of [-1, 1]) { chain(up, [s * 0.3, 0, 0], [[s * 0.2, 0.18, 0.06]], 0.06, 0.06, GREEN); part(up, G.ball, GREEN, { p: [s * 0.52, 0.2, 0.06], s: [0.08, 0.08, 0.08], ol: 0.2 }); }
  const loop = [[-0.52, 0.2, 0.06], [-0.6, 0.6, 0.0], [-0.38, 1.0, -0.08], [0, 1.1, -0.12], [0.38, 1.0, -0.08], [0.6, 0.6, 0.0], [0.52, 0.2, 0.06]];
  taper(up, loop, 0.035, 0.035, VINE, { segs: 48 });
  taper(up, loop.map(([x, y, z]) => [x * 0.98, y + 0.02, z + 0.025]), 0.018, 0.018, VINE_D, { segs: 48, ol: false });
  taper(up, [[0.52, 0.2, 0.06], [0.58, 0.0, 0.12], [0.5, -0.3, 0.2], [0.6, -0.55, 0.15]], 0.03, 0.015, VINE);
  const belt = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; belt.push([Math.sin(a) * 0.35, 0.48 + 0.12 * Math.sin(a + 0.7), Math.cos(a) * 0.31]); }
  taper(body, belt, 0.03, 0.03, VINE, { segs: 48 });
  const tail = new THREE.Group(); tail.position.set(0, 0.4, -0.25); body.add(tail);
  taper(tail, [[0, 0, 0], [0.15, -0.1, -0.2], [0.35, -0.05, -0.3], [0.5, 0.1, -0.25]], 0.07, 0.02, GREEN);
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.12, bob: 0.07 });
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    up.rotation.x = moving ? -0.1 + Math.sin(t * 5) * 0.25 : Math.sin(t * 1.6) * 0.08;
    tail.rotation.y = Math.sin(t * 2.6) * 0.35;
    blink(t, eyes, 3.4, 1.1);
  } };
};

// ---- Gargoyle: a grey stone gargoyle with red eyes and a fanged grin, crouched on its pedestal, stone wings raised ----
D.gargoyle = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const STONE = '#a9a9a6', STONE_L = '#c4c4c0', STONE_D = '#86868a', MEMB = '#a88b62', PED = '#c9bfae';
  part(body, lathe([[0, 0], [0.48, 0], [0.48, 0.1], [0.42, 0.13], [0.34, 0.18], [0.28, 0.24], [0.28, 0.4], [0.34, 0.45], [0.44, 0.5], [0.48, 0.53], [0.48, 0.6], [0, 0.6]]), PED, { ol: 0.05 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; part(body, BOX, '#8a8070', { p: [Math.sin(a) * 0.285, 0.32, Math.cos(a) * 0.285], r: [0, a, 0], s: [0.012, 0.14, 0.01], ol: 0, unlit: true }); }
  const gar = new THREE.Group(); gar.position.y = 0.6; body.add(gar);
  part(gar, G.ball, STONE, { p: [0, 0.38, -0.02], s: [0.34, 0.3, 0.28], ol: 0.06 });
  for (const s of [-1, 1]) part(gar, G.ball, STONE_L, { p: [s * 0.13, 0.48, 0.18], s: [0.15, 0.11, 0.1], ol: 0.12 });
  for (const y of [0.3, 0.22]) for (const s of [-1, 1]) part(gar, G.ball, STONE_L, { p: [s * 0.06, y, 0.22], s: [0.06, 0.04, 0.04], ol: 0 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 0.74, 0.1); gar.add(head);
  // a beast's head: a heavy brow ridge, a broad snout pushed forward, a square jaw; tall bat ears and a spiky crest
  const sk = headPart(head, { top: 0.85, brow: 0.2, browY: 0.32, browTilt: 0.5, snout: 0.42, snoutY: -0.32, snoutW: 0.6, jaw: 0.35, cheek: 0.12, cheekY: -0.05 }, STONE, { s: [0.24, 0.21, 0.22], ol: 0.08 });
  for (const s of [-1, 1]) ear2(head, [s * 0.15, 0.12, -0.05], 0.38, 0.2, STONE, STONE_D, { r: [-0.15, s * 0.25, s * -0.62], bend: s * -0.05 });
  for (const [x, a, l] of [[-0.09, 0.45, 0.13], [-0.03, 0.12, 0.17], [0.03, -0.12, 0.17], [0.09, -0.45, 0.13]]) part(head, G.cone, STONE, { p: [x, 0.19, 0.02], r: [-0.25, 0, a], s: [0.04, l, 0.035], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.cone, STONE_L, { p: [s * 0.2, -0.08, 0.06], r: [0, 0, s * 1.9], s: [0.035, 0.1, 0.03], ol: 0.3 });
  // narrow glowing red eyes under a scowl that meets over the nose, a wrinkled nose, a clenched grin of fangs
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.085, y: 0.035, w: 0.07, h: 0.04, white: '#f04a30', glow: true, pupil: '#3a0e0a', sharp: 0.9, lid: 0.25, slant: 0.9, pr: 0.45, slit: true, look: [-0.2, -0.1], tilt: 0.38, shine: false }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.08, y: 0.085, len: 0.15, th: 0.05, color: STONE_D, tilt: 0.6, depth: 0.045 });
  { const f = faceAt(sk, 0, -0.03); part(head, G.ballLo, STONE_L, { p: [0, -0.03, f.z - 0.012], s: [0.05, 0.03, 0.035], ol: 0.3 }); for (const s of [-1, 1]) part(head, G.ballLo, '#3a3a3a', { p: [s * 0.02, -0.04, f.z + 0.012], s: [0.012, 0.008, 0.006], ol: 0, unlit: true }); }
  grinOn(head, sk, { y: -0.11, w: 0.14, h: 0.045, R: 0.15, top: 9, bot: 8, up: 0.5, tl: 2.4, inside: '#3a2a2a' });
  // arms gripping the edge, crouched legs
  for (const s of [-1, 1]) {
    part(gar, G.ball, STONE, { p: [s * 0.3, 0.52, 0.04], s: [0.14, 0.14, 0.14], ol: 0.2 });
    limb(gar, [s * 0.32, 0.5, 0.06], [s * 0.3, 0.12, 0.26], 0.085, STONE);
    part(gar, G.ball, STONE_L, { p: [s * 0.3, 0.05, 0.3], s: [0.1, 0.06, 0.12], ol: 0.2 });
    claws(gar, [s * 0.3, 0.02, 0.43], 3, 0.07, STONE_L, { r: [Math.PI / 2 + 0.6, 0, 0], spread: 0.05 });
    part(gar, G.ball, STONE, { p: [s * 0.32, 0.17, -0.06], s: [0.15, 0.14, 0.2], ol: 0.2 });
    part(gar, G.ball, STONE_D, { p: [s * 0.36, 0.04, 0.1], s: [0.09, 0.05, 0.12], ol: 0.2 });
  }
  // the wings: a stone frame over a tan membrane
  const WING = smoothShape([[0, 0], [0.12, 0.35], [0.35, 0.75], [0.5, 0.95], [0.6, 0.62], [0.7, 0.2], [0.55, 0.26], [0.47, -0.02], [0.32, 0.08], [0.2, -0.18]], 6);
  const FRAME = smoothShape([[0, 0], [0.12, 0.35], [0.35, 0.75], [0.5, 0.95], [0.58, 0.66], [0.4, 0.5], [0.22, 0.2]], 6);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.22, 0.55, -0.2); w.rotation.set(0, s * -0.55, s * -0.15); gar.add(w);
    part(w, sslab(WING.map(([x, y]) => [x * 0.85, y * 0.85]), 0.035), MEMB, { s: [s, 1, 1], ol: 0.1 });
    part(w, sslab(FRAME.map(([x, y]) => [x * 0.85, y * 0.85]), 0.05), STONE, { p: [0, 0, 0.02], s: [s, 1, 1], ol: 0.1 });
    return w;
  });
  const tail = new THREE.Group(); tail.position.set(0, 0.2, -0.25); gar.add(tail);
  taper(tail, [[0, 0, 0], [0.1, -0.1, -0.2], [0.3, -0.18, -0.25], [0.42, -0.3, -0.12]], 0.06, 0.015, STONE);
  return { root, update(t, moving) {
    const h = hop(gar, t, moving, { rate: 1.2, height: 0.18, squash: 0.1 });
    gar.position.y = 0.6 + h * 0.18;
    const f = moving ? Math.sin(t * 9) : Math.sin(t * 1.2) * 0.2;
    wings[0].rotation.y = 0.55 + f * 0.35; wings[1].rotation.y = -0.55 - f * 0.35;
    head.rotation.y = Math.sin(t * 0.7) * 0.15;
    tail.rotation.y = Math.sin(t * 1.8) * 0.2;
    blink(t, eyes, 4.2, 0.5);
  } };
};

// ---- Iron Fiend: a golden armoured demon soldier, spiked horned helm with green eyes, swinging a chain flail ----
D.iron_fiend = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#cfae4c', GOLD_L = '#ecd68c', GOLD_D = '#8e6c22', DARK = '#3a3540';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.14, 0.72, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.03, -0.32, 0.04], 0.085, GOLD);
    part(L, G.ball, GOLD_L, { p: [s * 0.03, -0.32, 0.06], s: [0.08, 0.08, 0.08], ol: 0.2 });
    part(L, G.cone, GOLD, { p: [s * 0.03, -0.3, 0.14], r: [Math.PI / 2, 0, 0], s: [0.04, 0.12, 0.04], ol: 0.3 });
    limb(L, [s * 0.03, -0.32, 0.04], [s * 0.03, -0.62, 0], 0.09, GOLD);
    part(L, G.cone, GOLD_D, { p: [s * 0.03, -0.66, 0.1], r: [Math.PI / 2, 0, 0], s: [0.07, 0.3, 0.05], ol: 0.2 });
    part(L, G.ball, GOLD_D, { p: [s * 0.03, -0.66, 0], s: [0.09, 0.06, 0.1], ol: 0.2 });
    return L;
  });
  part(body, BOX, DARK, { p: [0, 0.76, 0], s: [0.34, 0.14, 0.22], ol: 0.1 });
  part(body, G.cone, GOLD, { p: [0, 0.66, 0.1], r: [Math.PI, 0, 0], s: [0.12, 0.2, 0.04], ol: 0.2 });
  part(body, new RoundedBoxGeometry(0.5, 0.42, 0.32, 3, 0.1), GOLD, { p: [0, 1.04, 0], ol: 0.05 });
  part(body, G.cone, GOLD_L, { p: [0, 1.06, 0.165], r: [Math.PI / 2 + Math.PI, 0, Math.PI], s: [0.14, 0.2, 0.02], ol: 0.2 });
  for (const y of [0.92, 0.85]) part(body, BOX, GOLD_D, { p: [0, y, 0.14], s: [0.3, 0.025, 0.04], ol: 0 });
  for (const s of [-1, 1]) {
    part(body, G.ball, GOLD, { p: [s * 0.32, 1.2, 0], s: [0.16, 0.12, 0.16], ol: 0.12 });
    part(body, G.cone, GOLD_L, { p: [s * 0.4, 1.32, 0], r: [0, 0, s * -0.7], s: [0.05, 0.22, 0.05], ol: 0.2 });
    part(body, G.cone, GOLD_L, { p: [s * 0.3, 1.33, -0.02], r: [0, 0, s * -0.25], s: [0.04, 0.16, 0.04], ol: 0.2 });
  }
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.42, 0.03); body.add(head);
  // a dark face narrowing to a sharp chin, under a pointed golden helm whose visor comes down in a beak between the eyes
  const sk = headPart(head, { chin: 0.9, chinLen: 0.35, chinFwd: 0.3, cheek: 0.12, top: 1.0 }, DARK, { s: [0.18, 0.19, 0.19], ol: 0.08 });
  part(head, skull({ top: 1.25, peak: 0.5, back: 1.1 }), GOLD, { p: [0, 0.035, -0.035], s: [0.205, 0.2, 0.2], ol: 0.08 });
  { const f = faceAt(sk, 0, 0.04), V = [[-0.2, 0.12], [0.2, 0.12], [0.19, 0.02], [0.1, 0.01], [0.035, -0.02], [0, -0.1], [-0.035, -0.02], [-0.1, 0.01], [-0.19, 0.02]];
    part(head, fslab(V, 0.05, 0.17), GOLD, { p: [0, 0.04, f.z + 0.02], r: [f.rx - 0.15, 0, 0], ol: 0.12 });
    part(head, fslab([[-0.012, 0.11], [0.012, 0.11], [0.006, -0.06], [-0.006, -0.06]], 0.02, 0.17), GOLD_L, { p: [0, 0.04, f.z + 0.05], r: [f.rx - 0.15, 0, 0], ol: 0 }); }
  part(head, G.cone, GOLD_L, { p: [0, 0.24, 0.05], r: [-0.45, 0, 0], s: [0.06, 0.26, 0.05], ol: 0.2 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.17, 0.2, -0.02], r: [-0.2, 0, s * -0.6], s: [0.06, 0.38, 0.05], ol: 0.2 });
    part(head, G.cone, GOLD_L, { p: [s * 0.27, 0.03, -0.02], r: [0, 0, s * -1.35], s: [0.05, 0.3, 0.04], ol: 0.2 });
  }
  // glowing green slit eyes slanting up under the visor's edge; a wide grin of white teeth in the dark jaw
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.062, y: -0.01, w: 0.048, h: 0.017, white: '#3ce8b0', glow: true, pupil: '#d8fff0', sharp: 1, pr: 0.5, slit: false, tilt: 0.42, shine: false, lw: 0.1, lift: 0.012 }));
  grinOn(head, sk, { y: -0.085, w: 0.1, h: 0.05, R: 0.15, top: 8, bot: 7, up: 0.55, tl: 1.5, inside: '#120e14' });
  // arms: a fist, and the flail
  const armR = chain(body, [-0.33, 1.13, 0.02], [[-0.08, -0.25, 0.08], [-0.04, -0.48, 0.12]], 0.065, 0.06, GOLD, DARK);
  part(armR, G.ball, GOLD_D, { p: [-0.04, -0.5, 0.13], s: [0.08, 0.08, 0.08], ol: 0.2 });
  part(armR, G.cone, GOLD_L, { p: [-0.1, -0.3, 0.08], r: [0, 0, 1.3], s: [0.04, 0.14, 0.04], ol: 0.3 });
  const armL = chain(body, [0.33, 1.13, 0.02], [[0.1, -0.22, 0.14], [0.1, -0.38, 0.32]], 0.065, 0.06, GOLD, DARK);
  part(armL, G.ball, GOLD_D, { p: [0.1, -0.4, 0.34], s: [0.08, 0.08, 0.08], ol: 0.2 });
  limb(armL, [0.1, -0.4, 0.34], [0.1, -0.4, 0.58], 0.035, '#6a5030');
  const flail = new THREE.Group(); flail.position.set(0.1, -0.4, 0.6); armL.add(flail);
  links(flail, [[0, 0, 0], [0.02, -0.2, 0.02], [0, -0.42, 0]], 7, 0.03, GOLD_D);
  const mace = new THREE.Group(); mace.position.set(0, -0.52, 0); flail.add(mace);
  part(mace, G.ball, GOLD, { s: [0.12, 0.12, 0.12], ol: 0.12 });
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.5], [-0.6, 0.6, -0.5], [0.6, -0.6, -0.5], [-0.6, -0.6, 0.5]]) {
    const v = V3(d).normalize(), m = part(mace, G.cone, GOLD_L, { p: v.clone().multiplyScalar(0.14).toArray(), s: [0.035, 0.1, 0.035], ol: 0.3 });
    m.quaternion.setFromUnitVectors(UP, v);
  }
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    armR.rotation.x = -s * 0.4;
    armL.rotation.x = moving ? 0.1 + s * 0.2 : Math.sin(t * 1.2) * 0.05;
    flail.rotation.x = Math.sin(t * (moving ? 5 : 2)) * (moving ? 0.9 : 0.25);
    flail.rotation.z = Math.cos(t * (moving ? 5 : 2)) * (moving ? 0.5 : 0.1);
    mace.rotation.y = t * 2;
    head.rotation.y = Math.sin(t * 0.9) * 0.12;
    for (const e of eyes) e.scale.y = ((t + 0.7) % 3.9) < 0.12 ? 0.2 : 1;
  } };
};

// ---- Gust Devil: a purple devil with long feather ears, a teal whirlwind coiled round its body, riding the wind ----
D.gust_devil = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURPLE = '#9a5bb8', PURPLE_D = '#6c3e90', TEAL = '#2fc6b2', TEAL_L = '#a6ecd2', RED = '#e8705a';
  const legs = [-1, 1].map((s) => {
    const L = chain(body, [s * 0.13, 0.45, 0], [[s * 0.06, -0.2, 0.07], [s * 0.03, -0.4, -0.03]], 0.06, 0.05, TEAL);
    part(L, G.ball, TEAL, { p: [s * 0.03, -0.42, 0.03], s: [0.08, 0.04, 0.12], ol: 0.2 });
    claws(L, [s * 0.03, -0.43, 0.15], 3, 0.08, TEAL, { spread: 0.04 });
    return L;
  });
  part(body, G.ball, PURPLE, { p: [0, 0.7, 0], s: [0.27, 0.32, 0.25], ol: 0.06 });
  part(body, G.ball, '#c08ad6', { p: [0, 0.66, 0.1], s: [0.18, 0.22, 0.16], ol: 0 });
  const coil = new THREE.Group(); coil.position.y = 0.42; body.add(coil);
  const hel = []; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 5; hel.push([Math.sin(a) * (0.33 - u * 0.08), u * 0.5, Math.cos(a) * (0.3 - u * 0.07)]); }
  taper(coil, hel, 0.05, 0.065, TEAL, { segs: 120 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.12, 0.04); body.add(head);
  // a wide, cheeky devil's head with a pointed chin and a low brow ridge; teal fins flaring from the cheeks
  const sk = headPart(head, { chin: 0.75, chinLen: 0.2, chinFwd: 0.3, cheek: 0.22, cheekY: -0.12, top: 0.85, brow: 0.08, browY: 0.4 }, PURPLE, { s: [0.25, 0.22, 0.23], ol: 0.08 });
  for (const s of [-1, 1]) ear2(head, [s * 0.22, -0.07, 0.02], 0.2, 0.1, TEAL, null, { r: [0, s * 0.3, s * -2.0] });
  const EAR = smoothShape([[0, 0], [0.09, 0.22], [0.1, 0.55], [0.03, 0.85], [-0.04, 0.6], [-0.07, 0.25]], 6);
  const EARIN = smoothShape([[0, 0.05], [0.04, 0.3], [0.03, 0.6], [-0.02, 0.35]], 6);
  const ears = [-1, 1].map((s) => {
    const e = new THREE.Group(); e.position.set(s * 0.12, 0.14, -0.04); e.rotation.set(-0.35, 0, s * -0.5); head.add(e);
    part(e, sslab(EAR, 0.035), TEAL, { ol: 0.1 });
    part(e, sslab(EARIN, 0.01), RED, { p: [0, 0, 0.03], ol: 0 });
    return e;
  });
  for (const s of [-1, 1]) part(head, G.cone, PURPLE_D, { p: [s * 0.07, 0.22, 0.05], r: [0, 0, s * -0.3], s: [0.035, 0.1, 0.035], ol: 0.3 });
  // big pale almond eyes with small teal irises glaring inward under heavy slanted brows; a wide sly grin of teeth
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.09, y: 0.02, w: 0.08, h: 0.06, white: '#f8f2c0', iris: '#2fc6b2', sharp: 0.6, lid: 0.25, slant: 0.8, ir: 0.5, pr: 0.5, look: [-0.4, -0.1], tilt: 0.25, lidLine: 0.016 }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.09, y: 0.075, len: 0.16, th: 0.04, color: PURPLE_D, tilt: 0.55 });
  grinOn(head, sk, { x: 0.01, y: -0.1, rz: -0.08, w: 0.13, h: 0.05, R: 0.17, top: 9, bot: 7, up: 0.6, inside: '#3a1a40' });
  // a long streamer, and a tail ending in a feather tuft
  const ribbon = new THREE.Group(); ribbon.position.set(-0.12, 0.1, -0.12); head.add(ribbon);
  taper(ribbon, [[0, 0, 0], [-0.3, 0.1, -0.15], [-0.5, -0.2, -0.2], [-0.5, -0.6, -0.1], [-0.35, -0.85, 0.05]], 0.035, 0.012, TEAL);
  const tail = new THREE.Group(); tail.position.set(0, 0.6, -0.22); body.add(tail);
  taper(tail, [[0, 0, 0], [0.08, -0.05, -0.25], [0.2, 0.08, -0.48], [0.25, 0.3, -0.6]], 0.1, 0.04, PURPLE);
  const tuft = flame(tail, [0.25, 0.28, -0.6], 0.38, { c1: TEAL, c2: TEAL_L, r: [-0.7, 0, -0.2] }); tuft.children.forEach((k) => k.scale.x = 1.6);
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.7, height: 0.3, squash: 0.12 });
    const s = moving ? Math.sin(t * Math.PI * 1.7 * 2) : 0;
    legs[0].rotation.x = s * 0.3; legs[1].rotation.x = -s * 0.3;
    coil.rotation.y = t * (moving ? 7 : 3);
    ears[0].rotation.z = 0.5 + Math.sin(t * 6) * 0.08; ears[1].rotation.z = -0.5 - Math.sin(t * 6 + 1) * 0.08;
    ribbon.rotation.z = Math.sin(t * 3) * 0.2; ribbon.rotation.x = Math.sin(t * 2.3) * 0.15;
    tail.rotation.y = Math.sin(t * 2.5) * 0.3; tuft.scale.y = 1 + Math.sin(t * 8) * 0.12;
    blink(t, eyes, 3.3, 0.9);
  } };
};

// ---- Blaze Ogre: a hulking red ogre with a mane of fire, back spikes, a raised fist and a gold-banded spiked club ----
D.blaze_ogre = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#c8473a', RED_L = '#dc6450', RED_D = '#94302c', CLUB = '#7a4a2a', GOLD = '#d8a040', SPIKE = '#ece0c4';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.26, 0.42, 0); body.add(L);
    part(L, G.ball, RED, { s: [0.17, 0.2, 0.18], ol: 0.12 });
    limb(L, [0, 0, 0], [s * 0.04, -0.32, 0.06], 0.1, RED);
    part(L, G.ball, RED_D, { p: [s * 0.04, -0.36, 0.12], s: [0.13, 0.07, 0.17], ol: 0.2 });
    claws(L, [s * 0.04, -0.38, 0.28], 3, 0.07, SPIKE, { spread: 0.06 });
    return L;
  });
  part(body, G.ball, RED, { p: [0, 0.82, 0], s: [0.46, 0.42, 0.38], ol: 0.06 });
  for (const s of [-1, 1]) part(body, G.ball, RED_L, { p: [s * 0.17, 0.95, 0.24], s: [0.2, 0.15, 0.13], ol: 0.12 });
  for (const y of [0.74, 0.62]) for (const s of [-1, 1]) part(body, G.ball, RED_L, { p: [s * 0.08, y, 0.32], s: [0.08, 0.05, 0.05], ol: 0 });
  for (const [x, y, z, a] of [[0, 1.12, -0.25, -0.7], [0.18, 1.02, -0.3, -0.9], [-0.18, 1.02, -0.3, -0.9], [0, 0.9, -0.36, -1.2]]) part(body, G.cone, SPIKE, { p: [x, y, z], r: [a, 0, -x], s: [0.06, 0.2, 0.06], ol: 0.2 });
  // the mane of fire behind the head and shoulders
  const flames = [];
  for (let i = 0; i < 7; i++) { const a = -1.3 + i * (2.6 / 6); flames.push(flame(body, [Math.sin(a) * 0.4, 1.12 + Math.cos(a) * 0.12, -0.12 - Math.abs(Math.sin(a)) * 0.05], 0.48 + (i % 2) * 0.1, { r: [-0.25, 0, -a * 0.55] })); }
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.2, 0.24); body.add(head);
  // a brutish head: a heavy brow ridge, a broad muzzle with a black nose, a big square jaw; pointed ears and a horn spike
  const sk = headPart(head, { top: 0.82, brow: 0.2, browY: 0.36, browTilt: 0.5, snout: 0.45, snoutY: -0.2, snoutW: 0.45, jaw: 0.5, cheek: 0.14, cheekY: -0.2 }, RED, { s: [0.26, 0.23, 0.23], ol: 0.08 });
  { const f = faceAt(sk, 0, -0.03); part(head, G.ballLo, '#2a1414', { p: [0, -0.03, f.z - 0.008], s: [0.026, 0.016, 0.02], ol: 0 }); }
  for (const s of [-1, 1]) ear2(head, [s * 0.18, 0.12, -0.04], 0.26, 0.14, RED, RED_D, { r: [-0.2, s * 0.2, s * -0.75] });
  part(head, G.cone, SPIKE, { p: [0.02, 0.24, 0.02], r: [-0.25, 0, -0.1], s: [0.045, 0.2, 0.045], ol: 0.2 });
  // narrow yellow eyes under a deep scowl; a huge jagged grin, two lower tusks jutting up at its corners
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.085, y: 0.065, w: 0.065, h: 0.04, white: '#f8eec8', iris: '#f2b62a', sharp: 0.7, lid: 0.2, slant: 0.9, ir: 0.85, pr: 0.35, look: [-0.25, 0], tilt: 0.3, lidLine: 0.014 }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.08, y: 0.115, len: 0.15, th: 0.05, color: RED_D, tilt: 0.55, depth: 0.045 });
  const mz = faceAt(sk, 0, -0.12);
  grinOn(head, sk, { y: -0.12, w: 0.17, h: 0.05, R: 0.16, top: 10, bot: 9, up: 0.55, tl: 2.3, inside: '#3a0e10' });
  for (const s of [-1, 1]) part(head, G.cone, SPIKE, { p: [s * 0.12, -0.12, mz.z - 0.02], r: [0, 0, s * -0.3], s: [0.025, 0.08, 0.02], ol: 0.3 });
  // the raised fist and the club arm
  const armR = chain(body, [-0.42, 1.0, 0.05], [[-0.2, 0.18, 0.2], [0.05, 0.38, 0.12]], 0.1, 0.09, RED);
  part(armR, G.ball, RED, { p: [0.05, 0.4, 0.12], s: [0.13, 0.13, 0.13], ol: 0.12 });
  const armL = chain(body, [0.42, 0.98, 0.05], [[0.14, -0.25, 0.12], [0.16, -0.45, 0.3]], 0.1, 0.09, RED);
  part(armL, G.ball, RED, { p: [0.16, -0.46, 0.32], s: [0.11, 0.11, 0.11], ol: 0.12 });
  const club = new THREE.Group(); club.position.set(0.16, -0.46, 0.32); club.quaternion.setFromUnitVectors(UP, V3([0.75, -0.35, 0.55]).normalize()); armL.add(club);
  part(club, G.cyl, CLUB, { p: [0, 0.15, 0], s: [0.04, 0.45, 0.04], ol: 0.2 });
  part(club, new THREE.CylinderGeometry(0.11, 0.07, 0.5, 18), CLUB, { p: [0, 0.6, 0], ol: 0.1 });
  for (const y of [0.42, 0.78]) part(club, G.cyl, GOLD, { p: [0, y, 0], s: [0.1 + (y - 0.35) * 0.06, 0.05, 0.1 + (y - 0.35) * 0.06], ol: 0.2 });
  for (let i = 0; i < 8; i++) { const a = i * 2.4, y = 0.5 + (i % 4) * 0.08, v = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); const m = part(club, G.cone, SPIKE, { p: [v.x * 0.11, y, v.z * 0.11], s: [0.03, 0.09, 0.03], ol: 0.3 }); m.quaternion.setFromUnitVectors(UP, v); }
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.08, bob: 0.06 });
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    armL.rotation.x = moving ? -0.3 + Math.max(0, Math.sin(t * 3.6)) * 0.9 - 0.3 : Math.sin(t * 1.3) * 0.06;
    armR.rotation.z = Math.sin(t * (moving ? 6 : 1.5)) * (moving ? 0.15 : 0.05);
    for (let i = 0; i < flames.length; i++) { flames[i].scale.y = 1 + 0.2 * Math.sin(t * 10 + i * 1.3); flames[i].scale.x = 1 - 0.07 * Math.sin(t * 8 + i); }
    blink(t, eyes, 3.6, 0.4);
  } };
};

// ---- Snow Demon: a fluffy white quadruped with cyan stripes, curled horns and ice-crystal horns, a fanged grin ----
D.snow_demon = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WHITE = '#eef3f4', SHADE = '#a9c0c6', CYAN = '#3cc6d2', ICE = '#9eeef2', HORN = '#6a5a5e';
  const ICEG = new THREE.ConeGeometry(1, 1, 6);
  part(body, G.ball, WHITE, { p: [0, 0.68, -0.15], s: [0.46, 0.4, 0.58], ol: 0.06 });
  part(body, G.ball, WHITE, { p: [0, 0.72, 0.25], s: [0.38, 0.38, 0.3], ol: 0.06 });
  for (let i = 0; i < 12; i++) { const a = -1.3 + (i % 6) * 0.52, side = i < 6 ? 1 : -1; const v = new THREE.Vector3(side * Math.cos(a) * 0.6, Math.sin(a) * 0.5 - 0.3, 0).normalize(); const m = part(body, G.cone, WHITE, { p: [side * (0.36 + Math.cos(a) * 0.08), 0.62 + Math.sin(a) * 0.25, -0.35 + (i % 3) * 0.3], s: [0.08, 0.2, 0.08], ol: 0.12 }); m.quaternion.setFromUnitVectors(UP, v); }
  for (let i = 0; i < 5; i++) part(body, G.cone, WHITE, { p: [-0.24 + i * 0.12, 0.42, 0.4], r: [Math.PI - 0.3, 0, (i - 2) * 0.15], s: [0.07, 0.18, 0.06], ol: 0.12 });
  for (const [x, y, z, rz] of [[0.44, 0.75, -0.2, -0.4], [0.42, 0.62, 0.0, -0.6], [-0.44, 0.75, -0.2, 0.4], [-0.42, 0.62, 0.0, 0.6], [0.3, 0.95, -0.45, -0.3], [-0.3, 0.95, -0.45, 0.3]]) part(body, G.ball, CYAN, { p: [x, y, z], r: [0, Math.sign(x) * 1.3, rz], s: [0.14, 0.03, 0.02], ol: 0 });
  for (const [z, h] of [[0.0, 0.32], [-0.25, 0.26], [-0.5, 0.2]]) part(body, ICEG, ICE, { p: [0, 1.06 - z * 0.1, z], r: [-0.3, 0, 0], s: [0.06, h, 0.06], ol: 0.2 });
  // the head with mane, curled horns and ice horns
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.02, 0.45); body.add(head);
  // a long beast head: a heavy brow, a long muzzle with a nose ridge, a strong jaw; fur tufts flaring off the cheeks
  const sk = headPart(head, { top: 0.8, brow: 0.16, browY: 0.38, browTilt: 0.5, snout: 0.7, snoutY: -0.32, snoutW: 0.38, jaw: 0.2, cheek: 0.12, chinFwd: 0.2 }, WHITE, { s: [0.22, 0.21, 0.24], ol: 0.08 });
  { const f = faceAt(sk, 0, -0.045); part(head, G.ballLo, '#2a3a48', { p: [0, -0.045, f.z - 0.004], s: [0.026, 0.016, 0.02], ol: 0 }); }
  for (const s of [-1, 1]) for (const [y, a, l] of [[-0.04, 1.7, 0.16], [-0.12, 2.1, 0.14]]) part(head, G.cone, WHITE, { p: [s * 0.2, y, 0.04], r: [0, 0, s * a], s: [0.05, l, 0.035], ol: 0.2 });
  for (let i = 0; i < 7; i++) { const a = -1.4 + i * 0.47; part(head, G.cone, WHITE, { p: [Math.sin(a) * 0.24, Math.cos(a) * 0.18 - 0.04, -0.1], r: [-1.2, 0, -a * 0.9], s: [0.07, 0.2, 0.06], ol: 0.12 }); }
  for (const s of [-1, 1]) {
    taper(head, [[s * 0.15, 0.12, -0.02], [s * 0.28, 0.18, -0.1], [s * 0.33, 0.02, -0.14], [s * 0.26, -0.08, -0.04], [s * 0.22, -0.02, 0.04]], 0.05, 0.015, HORN);
    part(head, ICEG, ICE, { p: [s * 0.1, 0.32, -0.04], r: [-0.25, 0, s * -0.35], s: [0.05, 0.32, 0.05], ol: 0.2 });
    part(head, ICEG, ICE, { p: [s * 0.2, 0.22, -0.06], r: [-0.3, 0, s * -0.8], s: [0.035, 0.2, 0.035], ol: 0.2 });
  }
  // narrow slanted cyan eyes deep under the brow; a snarl full of fangs along the muzzle, long canines top and bottom
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.08, y: 0.06, w: 0.055, h: 0.03, white: '#e8fbfc', iris: CYAN, sharp: 0.9, lid: 0.3, slant: 1.1, ir: 0.9, pr: 0.4, slit: true, look: [-0.2, 0], tilt: 0.42, lidLine: 0.012 }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.075, y: 0.1, len: 0.12, th: 0.03, color: SHADE, tilt: 0.6 });
  const mz = faceAt(sk, 0, -0.11);
  grinOn(head, sk, { y: -0.11, w: 0.11, h: 0.032, R: 0.1, top: 8, bot: 7, up: 0.7, tl: 2.6, inside: '#2a3a48' });
  for (const s of [-1, 1]) { part(head, G.cone, '#ffffff', { p: [s * 0.06, -0.12, mz.z + 0.0], r: [Math.PI, 0, 0], s: [0.016, 0.06, 0.014], ol: 0.3 }); part(head, G.cone, '#ffffff', { p: [s * 0.075, -0.13, mz.z - 0.012], s: [0.012, 0.045, 0.01], ol: 0.3 }); }
  // four thick legs with ice claws
  const legs = [];
  for (const [x, z] of [[-1, 0.28], [1, 0.28], [-1, -0.5], [1, -0.5]]) {
    const L = new THREE.Group(); L.position.set(x * 0.27, 0.5, z); body.add(L); legs.push(L);
    part(L, G.ball, WHITE, { s: [0.16, 0.18, 0.18], ol: 0.12 });
    limb(L, [0, 0, 0], [x * 0.04, -0.4, 0.04], 0.1, SHADE);
    part(L, G.ball, SHADE, { p: [x * 0.04, -0.43, 0.08], s: [0.12, 0.06, 0.15], ol: 0.2 });
    claws(L, [x * 0.04, -0.44, 0.22], 3, 0.09, CYAN, { spread: 0.06 });
  }
  // the big fluffy curled tail
  const tail = new THREE.Group(); tail.position.set(0, 0.8, -0.65); body.add(tail);
  const tc = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.15, -0.3], [0, 0.5, -0.4], [0, 0.8, -0.25], [0, 0.85, 0.0]].map(V3));
  for (let i = 0; i < 8; i++) { const u = i / 7, r = 0.13 + Math.sin(u * Math.PI) * 0.1; part(tail, G.ball, i % 3 === 2 ? '#d6eef2' : WHITE, { p: tc.getPointAt(u).toArray(), s: [r, r, r], ol: 0.1 }); }
  for (const u of [0.3, 0.65]) part(tail, G.ball, CYAN, { p: tc.getPointAt(u).toArray(), s: [0.2, 0.04, 0.2], r: [0.6, 0, 0], ol: 0 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2) : 0;
    body.position.y = moving ? Math.abs(s) * 0.05 : Math.sin(t * 2) * 0.01;
    legs[0].rotation.x = legs[3].rotation.x = s * 0.45; legs[1].rotation.x = legs[2].rotation.x = -s * 0.45;
    tail.rotation.z = Math.sin(t * 2) * 0.15; tail.rotation.x = Math.sin(t * 1.6) * 0.06;
    head.rotation.y = Math.sin(t * 0.8) * 0.15; head.rotation.x = moving ? s * 0.05 : 0;
    blink(t, eyes, 3.8, 0.3);
  } };
};

// ---- Dream Imp: a round purple imp in a teal nightcap, star eyes and a toothy grin, hugging its pillow, bat wings ----
D.dream_imp = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURPLE = '#9356b4', PURPLE_D = '#6c3e8a', CAP = '#2fbca8', WHITE = '#f4f4f2', STAR = '#f2d56a', PILLOW = '#3aa59e', MOON = '#e9a95a', MEMB = '#5b4a6e';
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.15, 0.28, 0); body.add(L);
    limb(L, [0, 0, 0], [s * 0.02, -0.2, 0.02], 0.08, PURPLE);
    part(L, G.ball, PURPLE, { p: [s * 0.02, -0.23, 0.06], s: [0.1, 0.06, 0.13], ol: 0.2 });
    return L;
  });
  part(body, G.ball, PURPLE, { p: [0, 0.58, 0], s: [0.37, 0.38, 0.33], ol: 0.06 });
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.08, 0.04); body.add(head);
  // a soft bean of a head, squarer and wider at the jaw than at the crown
  const sk = headPart(head, { jaw: 0.45, top: 0.88, cheek: 0.1, cheekY: -0.35, back: 0.9 }, PURPLE, { s: [0.31, 0.29, 0.29], ol: 0.08 });
  sk.rotation.z = 0.08;
  // big five-point star eyes and a lopsided grin of big triangle teeth
  const STARP = []; for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.05 : 0.115; STARP.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const starG = fslab(STARP, 0.025, 0.3);
  const eyes = [-1, 1].map((s) => { const f = faceAt(sk, s * 0.12, 0.07); const e = new THREE.Group(); e.position.set(s * 0.12, 0.07, f.z + 0.008); e.rotation.set(f.rx, f.ry, s * -0.15, 'YXZ'); head.add(e); part(e, starG, STAR, { ol: 0.3 }); return e; });
  grinOn(head, sk, { x: 0.02, y: -0.08, rz: 0.1, w: 0.15, h: 0.07, R: 0.28, top: 5, bot: 3, up: 0.5, tl: 2.2, inside: '#3a1a40' });
  // the nightcap with its brim and pompom
  const cap = new THREE.Group(); cap.position.set(0, 0.16, -0.02); cap.rotation.z = 0.2; head.add(cap);
  part(cap, new THREE.TorusGeometry(0.27, 0.075, 12, 32), WHITE, { r: [Math.PI / 2 - 0.15, 0, 0], ol: 0.08 });
  taper(cap, [[0, 0.0, 0], [0.02, 0.25, -0.03], [-0.1, 0.45, -0.06], [-0.3, 0.45, -0.08], [-0.42, 0.28, -0.08]], 0.27, 0.05, CAP, { segs: 32, rad: 16 });
  const pom = part(cap, G.ball, WHITE, { p: [-0.43, 0.24, -0.08], s: [0.1, 0.1, 0.1], ol: 0.12 });
  // the pillow hugged in front, a crescent moon cushion behind
  const pillow = new THREE.Group(); pillow.position.set(0.02, 0.62, 0.33); pillow.rotation.set(0.1, 0, -0.35); body.add(pillow);
  part(pillow, new RoundedBoxGeometry(0.46, 0.38, 0.16, 4, 0.08), PILLOW, { ol: 0.06 });
  for (const [x, y] of [[-0.23, 0.19], [0.23, -0.19], [0.23, 0.19], [-0.23, -0.19]]) part(pillow, G.ballLo, PILLOW, { p: [x, y, 0], s: [0.05, 0.05, 0.05], ol: 0.3 });
  const MOONP = smoothShape([[0, 0.3], [0.2, 0.22], [0.3, 0], [0.2, -0.22], [0, -0.3], [0.1, -0.15], [0.14, 0], [0.1, 0.15]], 6);
  part(body, sslab(MOONP, 0.08), MOON, { p: [-0.36, 0.6, 0.15], r: [0, -0.5, 0.2], s: [-1, 1, 1], ol: 0.08 });
  for (const s of [-1, 1]) { chain(body, [s * 0.3, 0.78, 0.05], [[-s * 0.12, -0.08, 0.32]], 0.06, 0.06, PURPLE); part(body, G.ball, PURPLE, { p: [s * 0.18, 0.7, 0.4], s: [0.07, 0.07, 0.07], ol: 0.2 }); }
  // bat wings and a devil tail
  const wings = [-1, 1].map((s) => batWing(body, [s * 0.25, 0.75, -0.18], 0.75, s, MEMB));
  const tail = new THREE.Group(); tail.position.set(0, 0.35, -0.28); body.add(tail);
  taper(tail, [[0, 0, 0], [0.1, -0.15, -0.2], [0.3, -0.18, -0.35], [0.45, -0.1, -0.4]], 0.05, 0.025, PURPLE);
  part(tail, sslab([[0, 0.08], [0.15, 0], [0, -0.08], [0.04, 0]], 0.03), PURPLE, { p: [0.45, -0.1, -0.4], r: [Math.PI / 2, 0, 0.3], ol: 0.2 });
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.25, squash: 0.15 });
    const s = moving ? Math.sin(t * Math.PI * 2.8) : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    const f = Math.sin(t * (moving ? 10 : 4)); wings[0].rotation.y = 0.4 + f * 0.4; wings[1].rotation.y = -0.4 - f * 0.4;
    cap.rotation.z = 0.2 + Math.sin(t * 2.2) * 0.08; pom.position.y = 0.24 + Math.sin(t * 2.2 + 0.5) * 0.03;
    pillow.scale.set(1 + Math.sin(t * 2.4) * 0.03, 1 - Math.sin(t * 2.4) * 0.03, 1);
    head.rotation.z = Math.sin(t * 1.1) * 0.08;
    tail.rotation.y = Math.sin(t * 2.6) * 0.35;
    for (const e of eyes) e.rotation.z = Math.sin(t * 1.5) * 0.25;
  } };
};

// ---- Chain Wraith: a dark serpent demon in gold armour with a green eye glow, spiked chains with blades coiling round it ----
D.chain_wraith = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const DARK = '#3a1c28', DARK2 = '#5a2434', RED = '#c02e3e', GOLD = '#dcc68a', GOLD_D = '#9a8048', PURP = '#4a3a7a';
  const fl = new THREE.Group(); body.add(fl);
  part(fl, G.ball, DARK, { p: [0, 1.0, 0], s: [0.23, 0.3, 0.19], ol: 0.06 });
  for (let i = 0; i < 4; i++) part(fl, new THREE.TorusGeometry(0.2 - i * 0.015, 0.022, 6, 20, Math.PI), GOLD, { p: [0, 1.12 - i * 0.1, 0.02], r: [Math.PI / 2 - 0.2, 0, Math.PI], s: [1, 0.85, 1], ol: 0.2 });
  const tail = new THREE.Group(); tail.position.set(0, 0.78, 0); fl.add(tail);
  const tailPts = [[0, 0, 0], [0.05, -0.3, -0.1], [0.3, -0.55, -0.2], [0.52, -0.62, 0.05], [0.35, -0.65, 0.3], [0.05, -0.62, 0.32]];
  taper(tail, tailPts, 0.17, 0.02, DARK, { segs: 40 });
  const tcv = new THREE.CatmullRomCurve3(tailPts.map(V3));
  for (let i = 1; i < 7; i++) { const u = i / 8, m = part(tail, G.cone, i % 2 ? GOLD : RED, { p: tcv.getPointAt(u).toArray(), s: [0.035, 0.1, 0.035], ol: 0.3 }); m.position.y += 0.15 - u * 0.13; }
  // the armoured head
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.4, 0.08); fl.add(head);
  // a long arrowhead helm: a skull drawn down and forward into a sharp beak, a ridge down the middle, a red gem on the brow
  const sk = headPart(head, { chin: 1, chinLen: 0.55, chinFwd: 0.7, cheek: 0.18, cheekY: 0.0, top: 1.05, peak: 0.25, brow: 0.12, browY: 0.25 }, GOLD, { s: [0.17, 0.17, 0.2], ol: 0.08 });
  { const f = faceAt(sk, 0, 0.07); part(head, new THREE.OctahedronGeometry(1, 0), RED, { p: [0, 0.07, f.z + 0.004], r: [f.rx, 0, 0], s: [0.028, 0.05, 0.018], ol: 0.3 }); }
  part(head, skull({ chin: 0.8, chinLen: 0.3 }), DARK, { p: [0, -0.1, 0.06], s: [0.1, 0.08, 0.12], ol: 0.1 });
  for (const s of [-1, 1]) part(head, G.cone, '#f4f0e0', { p: [s * 0.04, -0.14, 0.16], r: [Math.PI - 0.2, 0, s * 0.15], s: [0.012, 0.05, 0.01], ol: 0.3 });
  for (const s of [-1, 1]) {
    part(head, G.cone, GOLD, { p: [s * 0.12, 0.22, -0.04], r: [-0.3, 0, s * -0.35], s: [0.05, 0.36, 0.05], ol: 0.2 });
    part(head, G.cone, GOLD_D, { p: [s * 0.22, 0.05, -0.04], r: [-0.2, 0, s * -1.2], s: [0.04, 0.26, 0.04], ol: 0.2 });
  }
  part(head, G.cone, GOLD_D, { p: [0, 0.12, -0.2], r: [-1.9, 0, 0], s: [0.05, 0.25, 0.05], ol: 0.2 });
  // glowing green slits slanting up along the helm's sides
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.07, y: 0.0, w: 0.045, h: 0.016, white: '#4af06a', glow: true, pupil: '#e0ffe0', sharp: 1, pr: 0.55, tilt: 0.45, shine: false, lw: 0.1, lift: 0.01 }));
  // shoulders and thin armoured arms
  for (const s of [-1, 1]) {
    part(fl, G.ball, GOLD, { p: [s * 0.22, 1.18, 0], s: [0.11, 0.08, 0.11], ol: 0.2 });
    part(fl, G.cone, GOLD, { p: [s * 0.3, 1.26, 0], r: [0, 0, s * -0.9], s: [0.04, 0.18, 0.04], ol: 0.3 });
  }
  const arms = [-1, 1].map((s) => {
    const A = chain(fl, [s * 0.24, 1.14, 0.02], [[s * 0.14, -0.2, 0.08], [s * 0.1, -0.38, 0.18]], 0.035, 0.03, DARK2, PURP);
    limb(A, [s * 0.14, -0.2, 0.08], [s * 0.12, -0.3, 0.13], 0.045, GOLD);
    claws(A, [s * 0.1, -0.42, 0.2], 3, 0.06, GOLD_D, { r: [Math.PI, 0, 0], spread: 0.025 });
    return A;
  });
  // two chains with blades swinging round it
  const blade = (parent, p, dir) => {
    const g = new THREE.Group(); g.position.set(...p); parent.add(g);
    const m = part(g, G.cone, GOLD, { s: [0.06, 0.26, 0.02], ol: 0.2 }); m.quaternion.setFromUnitVectors(UP, V3(dir).normalize()); m.position.copy(V3(dir).normalize().multiplyScalar(0.12));
    part(g, G.cyl, RED, { s: [0.035, 0.05, 0.035], ol: 0.3 });
  };
  const chains = [-1, 1].map((s) => {
    const c = new THREE.Group(); c.position.set(s * 0.34, 0.74, 0.2); fl.add(c);
    const pts = [[0, 0, 0], [s * 0.2, 0.15, 0.1], [s * 0.42, 0.05, 0.05], [s * 0.5, -0.25, 0.15], [s * 0.38, -0.45, 0.3]];
    const cv = links(c, pts, 12, 0.025, GOLD_D);
    for (const u of [0.3, 0.7]) part(c, G.cyl, RED, { p: cv.getPointAt(u).toArray(), s: [0.035, 0.04, 0.035], ol: 0.3 });
    blade(c, pts[4], [-s * 0.3, -0.6, 0.4]);
    return c;
  });
  return { root, update(t, moving) {
    fl.position.y = Math.sin(t * 2.2) * 0.06;
    fl.rotation.x = moving ? 0.12 : 0;
    tail.rotation.y = Math.sin(t * 1.8) * 0.3; tail.rotation.z = Math.sin(t * 2.3) * 0.08;
    chains[0].rotation.set(Math.sin(t * 2.4) * 0.25, Math.sin(t * 1.7) * 0.3, Math.sin(t * 2) * 0.15);
    chains[1].rotation.set(Math.sin(t * 2.4 + 1.5) * 0.25, Math.sin(t * 1.7 + 1) * 0.3, Math.sin(t * 2 + 2) * 0.15);
    arms[0].rotation.x = Math.sin(t * 2) * 0.15; arms[1].rotation.x = Math.sin(t * 2 + 1.5) * 0.15;
    head.rotation.y = Math.sin(t * 0.9) * 0.15;
    for (const e of eyes) e.scale.x = 1 + Math.sin(t * 6) * 0.15;
  } };
};

// ---- Spider Demon: a purple-chested spider demon with a lime crest helmet, long orange horns and eight brown legs ----
D.spider_demon = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BROWN = '#8a6244', BROWN_D = '#5e3f2c', PURPLE = '#8a3c9c', PURPLE_D = '#5e2470', LIME = '#bcd877', HORN = '#c0733a';
  part(body, G.ball, BROWN, { p: [0, 0.68, -0.42], s: [0.36, 0.3, 0.4], ol: 0.06 });
  for (const z of [-0.3, -0.45, -0.6]) part(body, G.ball, PURPLE, { p: [0, 0.94 - Math.abs(z + 0.45) * 0.35, z], r: [0.2, 0, 0], s: [0.18 - Math.abs(z + 0.45) * 0.3, 0.04, 0.06], ol: 0 });
  part(body, G.ball, PURPLE, { p: [0, 0.86, 0.08], s: [0.21, 0.27, 0.17], ol: 0.06 });
  for (let i = 0; i < 5; i++) part(body, BOX, PURPLE_D, { p: [0, 0.94 - i * 0.07, 0.235 - i * 0.004], r: [0, 0, 0], s: [0.22 - i * 0.02, 0.018, 0.02], ol: 0 });
  part(body, G.cone, LIME, { p: [0, 1.02, 0.2], r: [Math.PI + 0.3, 0, 0], s: [0.12, 0.18, 0.03], ol: 0.2 });
  // the head with its lime helmet, flaps and horns
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.2, 0.14); body.add(head);
  // a narrow insect face drawn down to a needle chin, under a lime helm that comes down to a point between the eyes
  const sk = headPart(head, { chin: 1, chinLen: 0.6, chinFwd: 0.35, cheek: 0.2, cheekY: 0.0, top: 0.95 }, PURPLE, { s: [0.15, 0.15, 0.15], ol: 0.08 });
  part(head, new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), LIME, { p: [0, 0.03, -0.02], r: [-0.25, 0, 0], s: [0.18, 0.17, 0.2], ol: 0.08 });
  { const f = faceAt(sk, 0, 0.05); part(head, fslab([[-0.06, 0.07], [0.06, 0.07], [0.012, -0.04], [0, -0.06], [-0.012, -0.04]], 0.03, 0.15), LIME, { p: [0, 0.05, f.z + 0.008], r: [f.rx, 0, 0], ol: 0.2 }); }
  const FLAP = smoothShape([[0, 0], [0.18, 0.1], [0.4, 0.06], [0.28, -0.04], [0.12, -0.08]], 6);
  for (const s of [-1, 1]) part(head, sslab(FLAP, 0.04), LIME, { p: [s * 0.13, 0.06, -0.02], r: [0, s * 0.5, s * 0.35], s: [s, 1, 1], ol: 0.1 });
  for (const s of [-1, 1]) taper(head, [[s * 0.06, 0.15, 0.04], [s * 0.1, 0.36, 0.0], [s * 0.18, 0.52, -0.12], [s * 0.3, 0.56, -0.2]], 0.04, 0.008, HORN);
  // narrow yellow eyes slanting up from the helm's point, slit pupils; a thin fanged grin low on the chin
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.06, y: -0.005, w: 0.05, h: 0.024, white: '#f2d24a', glow: true, pupil: '#3a1a10', sharp: 0.9, lid: 0.15, slant: 0.8, pr: 0.5, slit: true, look: [-0.2, 0], tilt: 0.45, shine: false, lift: 0.012 }));
  grinOn(head, sk, { y: -0.09, w: 0.05, h: 0.018, R: 0.08, top: 6, bot: 5, up: 0.6, tl: 2.4, inside: '#2a0e30' });
  // eight long jointed legs, purple at the claws
  const legs = [];
  [0.18, 0.04, -0.12, -0.3].forEach((z, i) => {
    for (const s of [-1, 1]) {
      const L = new THREE.Group(); L.position.set(s * 0.18, 0.86, z); L.rotation.y = s * (-0.95 + i * 0.65); body.add(L);
      const knee = [s * 0.42, 0.34, 0], foot = [s * 0.78, -0.84, 0];
      limb(L, [0, 0, 0], knee, 0.045, BROWN);
      part(L, G.ballLo, BROWN_D, { p: knee, s: [0.06, 0.06, 0.06], ol: 0.3 });
      limb(L, knee, [s * 0.7, -0.6, 0], 0.04, BROWN);
      limb(L, [s * 0.7, -0.6, 0], foot, 0.03, PURPLE);
      part(L, G.ballLo, PURPLE, { p: [s * 0.7, -0.6, 0], s: [0.045, 0.045, 0.045], ol: 0.3 });
      legs.push(L);
    }
  });
  return { root, update(t, moving) {
    const r = moving ? 9 : 1.5;
    body.position.y = moving ? Math.abs(Math.sin(t * r)) * 0.03 : Math.sin(t * 2) * 0.01;
    for (let i = 0; i < 8; i++) {
      const ph = t * r + (i % 2 === (i >> 1) % 2 ? 0 : Math.PI), s = i % 2 ? 1 : -1;
      legs[i].rotation.z = s * Math.max(0, Math.sin(ph)) * (moving ? 0.2 : 0.03);
      legs[i].rotation.x = Math.cos(ph) * (moving ? 0.15 : 0.02);
    }
    head.rotation.y = Math.sin(t * 0.8) * 0.15;
    blink(t, eyes, 3.5, 0.6);
  } };
};


// ---- Sand Djinn: a hulking purple djinn with one swept horn and a toothy grin, arms crossed, in a sand robe, a swirl of sand for a tail ----
D.sand_djinn = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURP = '#9a8aa0', PURP_L = '#b2a4b8', PURP_D = '#76687e', SAND = '#cdb07a', SAND_L = '#e2c894', SAND_D = '#a88a58';
  // the sand puddle
  for (const [x, z, r] of [[0, 0.05, 0.6], [-0.55, 0.3, 0.18], [0.45, -0.3, 0.3]]) part(root, G.ball, SAND_L, { p: [x, 0, z], s: [r, 0.03, r * 0.7], ol: 0.1 });
  // baggy trousers and purple feet
  const legs = [-1, 1].map((s) => {
    const L = new THREE.Group(); L.position.set(s * 0.2, 0.62, 0); body.add(L);
    part(L, G.ball, SAND, { p: [s * 0.04, -0.2, 0.02], s: [0.16, 0.24, 0.16], ol: 0.12 });
    part(L, G.cyl, SAND_D, { p: [s * 0.05, -0.44, 0.03], s: [0.11, 0.06, 0.11], ol: 0.2 });
    part(L, G.ball, PURP, { p: [s * 0.06, -0.55, 0.1], s: [0.13, 0.07, 0.19], ol: 0.12 });
    return L;
  });
  // the robe
  part(body, G.cyl, SAND, { p: [0, 0.75, 0], s: [0.3, 0.3, 0.24], ol: 0.08 });
  part(body, G.cone, SAND, { p: [0, 0.6, 0.18], r: [Math.PI, 0, 0], s: [0.22, 0.32, 0.05], ol: 0.12 });
  part(body, G.ball, SAND, { p: [0, 1.08, 0], s: [0.4, 0.34, 0.28], ol: 0.06 });
  part(body, G.cyl, SAND_D, { p: [0, 0.88, 0], s: [0.35, 0.05, 0.26], ol: 0.1 });
  part(body, new THREE.TorusGeometry(0.2, 0.07, 10, 24), SAND_L, { p: [0, 1.32, 0], r: [Math.PI / 2 + 0.2, 0, 0], s: [1.2, 1, 1], ol: 0.1 });
  // the head with one swept horn
  const head = new THREE.Group(); head.name = 'head'; head.position.set(0, 1.45, 0.06); body.add(head);
  // a shark's head: a blunt pointed snout, a deep jaw, a heavy brow; one long fin-horn swept back off the crown
  const sk = headPart(head, { snout: 0.55, snoutY: -0.15, snoutW: 0.7, chin: 0.35, chinLen: 0.1, chinFwd: 0.35, top: 0.95, brow: 0.14, browY: 0.3, browTilt: 0.5, cheek: 0.08 }, PURP, { s: [0.17, 0.17, 0.19], ol: 0.08 });
  sk.rotation.x = 0.2;
  taper(head, [[0, 0.1, 0.0], [0.02, 0.3, -0.05], [0.1, 0.46, -0.18], [0.22, 0.54, -0.32]], 0.08, 0.006, PURP);
  // small mean yellow eyes under a low brow; a wide grin of triangle teeth along the jaw
  const eyes = [-1, 1].map((s) => eye2(head, { on: sk, x: s * 0.065, y: 0.035, w: 0.042, h: 0.028, white: '#f2d24a', pupil: INK, sharp: 0.8, lid: 0.15, slant: 0.9, pr: 0.35, look: [-0.25, 0], tilt: 0.38, shine: false, lift: 0.012 }));
  for (const s of [-1, 1]) brow2(head, { on: sk, x: s * 0.065, y: 0.07, len: 0.1, th: 0.032, color: PURP_D, tilt: 0.55 });
  grinOn(head, sk, { y: -0.065, w: 0.105, h: 0.03, R: 0.1, top: 9, bot: 8, up: 0.5, tl: 2.4, inside: '#3a1a2a' });
  // big shoulders and crossed arms
  const arms = new THREE.Group(); body.add(arms);
  for (const s of [-1, 1]) {
    part(arms, G.ball, PURP, { p: [s * 0.4, 1.18, 0.02], s: [0.2, 0.19, 0.2], ol: 0.1 });
    part(arms, G.ball, PURP, { p: [s * 0.44, 0.98, 0.14], s: [0.16, 0.2, 0.16], ol: 0.1 });
    part(arms, G.ball, PURP_L, { p: [s * 0.44, 1.18, 0.15], s: [0.1, 0.07, 0.06], ol: 0 });
  }
  part(arms, G.cap, PURP, { p: [0, 0.98, 0.3], r: [0, 0, Math.PI / 2 - 0.12], s: [0.24, 0.34, 0.22], ol: 0.1 });
  part(arms, G.cap, PURP, { p: [0, 1.05, 0.36], r: [0, 0, Math.PI / 2 + 0.12], s: [0.22, 0.32, 0.2], ol: 0.1 });
  for (const s of [-1, 1]) part(arms, G.ball, PURP_D, { p: [s * 0.36, s > 0 ? 0.96 : 1.08, 0.38], s: [0.1, 0.1, 0.09], ol: 0.12 });
  // the swirl of sand for a tail
  const tail = new THREE.Group(); tail.position.set(0.15, 0.8, -0.2); body.add(tail);
  taper(tail, [[0, 0, 0], [0.35, 0.15, -0.25], [0.55, 0.55, -0.3], [0.4, 0.85, -0.3], [0.1, 0.75, -0.35]], 0.2, 0.05, SAND, { segs: 40 });
  part(tail, G.ballLo, SAND, { p: [0.1, 0.75, -0.35], s: [0.05, 0.05, 0.05], ol: 0 });
  taper(tail, [[0, 0, 0], [-0.3, -0.25, -0.2], [-0.55, -0.6, -0.1], [-0.75, -0.78, 0.15]], 0.15, 0.03, SAND, { segs: 30 });
  const grains = [0, 1, 2, 3, 4].map(() => part(root, G.ballLo, SAND_L, { s: [0.03, 0.03, 0.03], ol: 0.3 }));
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 1.8) : 0;
    body.position.y = moving ? Math.abs(s) * 0.04 : 0;
    body.rotation.z = moving ? s * 0.04 : 0;
    legs[0].rotation.x = s * 0.4; legs[1].rotation.x = -s * 0.4;
    arms.position.y = Math.sin(t * 2) * 0.01;
    head.rotation.y = Math.sin(t * 0.8) * 0.15; head.rotation.x = -0.05 + Math.sin(t * 1.6) * 0.03;
    tail.rotation.y = Math.sin(t * 1.5) * 0.15; tail.rotation.z = Math.sin(t * 2) * 0.05;
    for (let i = 0; i < 5; i++) { const ph = (t * 0.5 + i / 5) % 1, a = i * 1.26 + t; grains[i].position.set(0.7 + Math.cos(a) * 0.2, 0.1 + ph * 1.2, -0.4 + Math.sin(a) * 0.2); grains[i].scale.setScalar(0.03 * (1 - ph)); }
    blink(t, eyes, 3.7, 0.2);
  } };
};

export default D;
