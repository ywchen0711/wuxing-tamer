// The slime family in cartoon 3D, built from the paintings in the hero style (sharp eyes, toothy grins).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- local helpers: blob bodies, marks stuck onto a curved surface (eyes, grins, patches), thin smooth slabs ----
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// a jelly blob: a sphere squashed flat underneath and spread at the base; at(dir) gives a point on its skin
function blob({ ax = 0.7, ay = 0.6, az = 0.65, flat: fl = 0.55, spread = 0.15, noise = 0, lobes = 0, lobeAmt = 0, peak = 0, seed = 1 } = {}) {
  const def = (v) => {
    let y = v.y; const th = Math.atan2(v.z, v.x);
    const r = 1 + noise * Math.sin(v.x * 5 + seed) * Math.cos(v.z * 4 + v.y * 3 + seed) + lobeAmt * Math.sin(lobes * th + seed) * (1 - Math.abs(y));
    let x = v.x * r, z = v.z * r;
    if (y < 0) { const k = 1 + spread * -y; x *= k; z *= k; y *= fl; }
    else if (peak) { const k = 1 - peak * y * 0.7; x *= k; z *= k; }
    return V(x * ax, y * ay, z * az);
  };
  const g = new THREE.SphereGeometry(1, 56, 40), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const d = def(v); pa.setXYZ(i, d.x, d.y, d.z); }
  g.computeVertexNormals();
  g.userData.at = (x, y, z) => def(V(x, y, z).normalize());
  g.userData.base = ay * fl;
  return g;
}
const _rc = new THREE.Raycaster(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
let _last = 0;
// the depth of the target's skin at (x, y) of frame fr, looking along -z of that frame
function surf(target, fr, x, y) {
  fr.updateWorldMatrix(true, false); target.updateWorldMatrix(true, false);
  _o.set(x, y, 6); fr.localToWorld(_o); _d.set(x, y, -6); fr.localToWorld(_d); _d.sub(_o).normalize();
  _rc.set(_o, _d); const h = _rc.intersectObject(target, false)[0];
  if (!h) return _last;
  _last = fr.worldToLocal(h.point).z; return _last;
}
// a frame turned around y, to stick marks on the side or back
function frame(F, ry = 0) { const g = new THREE.Group(); g.rotation.y = ry; F.add(g); return g; }
// a pivot on the skin at (x, y), for marks that blink or move
function pivot(fr, target, x, y) { const g = new THREE.Group(); g.userData.pivot = 1; g.position.set(x, y, surf(target, fr, x, y)); fr.add(g); return g; }
// a flat mark (outline points in the frame) laid onto the target's skin as a finely cut sheet, so it hugs the curve;
// ol > 0 lays an ink border of that width under it
function sheet(pts, th = 0.03) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), 4);
  const idx = g.index.array, pa = g.attributes.position; let tri = [];
  for (let i = 0; i < idx.length; i += 3) tri.push([0, 1, 2].map((k) => [pa.getX(idx[i + k]), pa.getY(idx[i + k])]));
  for (let pass = 0; pass < 6; pass++) {
    const nx = []; let split = false;
    for (const [a, b, c] of tri) {
      const e = Math.max(Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1]));
      if (e <= th) { nx.push([a, b, c]); continue; }
      split = true; const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = m(a, b), bc = m(b, c), ca = m(c, a);
      nx.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
    }
    tri = nx; if (!split) break;
  }
  const pos = new Float32Array(tri.length * 9); let o = 0;
  for (const t of tri) for (const p of t) { pos[o++] = p[0]; pos[o++] = p[1]; pos[o++] = 0; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); return out;
}
function grow(pts, w) {   // the outline pushed outward by w
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sg = area > 0 ? 1 : -1;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    return [p[0] + ty * w * sg, p[1] - tx * w * sg];
  });
}
function dec(h, target, pts, color, { lift = 0, ol = 0, unlit = true, depth, bevel } = {}) {
  const fr = h.userData.pivot ? h.parent : h, off = h.userData.pivot ? h.position : V(0, 0, 0);
  const lay = (P, col, L) => {
    let g = sheet(P); g = mergeVertices(g);
    const pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setXYZ(i, x - off.x, y - off.y, surf(target, fr, x, y) + L + 0.006 - off.z); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, unlit ? flat(col) : toon(col)); h.add(m); return m;
  };
  if (ol) lay(grow(pts, ol === true ? 0.014 : ol >= 0.1 ? 0.016 : ol), INK, lift);
  return lay(pts, color, lift + 0.003);
}
const rot2 = (pts, a, ox, oy) => pts.map(([x, y]) => [ox + (x - ox) * Math.cos(a) - (y - oy) * Math.sin(a), oy + (x - ox) * Math.sin(a) + (y - oy) * Math.cos(a)]);
const ell = (rw, rh, ox, oy, n = 36) => { const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; p.push([ox + rw * Math.cos(a), oy + rh * Math.sin(a)]); } return p; };
// a polyline thickened into a strip (ink lines, brows)
function strip(pl, w0, w1 = w0) {
  const L = [], R = [];
  for (let i = 0; i < pl.length; i++) {
    const a = pl[Math.max(0, i - 1)], b = pl[Math.min(pl.length - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const n = Math.hypot(tx, ty) || 1; tx /= n; ty /= n;
    const w = (w0 + (w1 - w0) * (i / (pl.length - 1))) / 2;
    L.push([pl[i][0] - ty * w, pl[i][1] + tx * w]); R.push([pl[i][0] + ty * w, pl[i][1] - tx * w]);
  }
  return L.concat(R.reverse());
}
// a sharp hero eye: an almond of white cut flat by a slanting brow line, iris, pupil, glint, and a thick brow;
// tilt leans the eye (top outward), lift raises every layer off the skin (over patches), gl sizes the glint
function sharpEye(F, target, x, y, side, o = {}) {
  const { w = 0.14, h = 0.12, slope = 0.7, cut = 0.45, white = '#ffffff', iris = null, irisR = 0.6, pupil = INK, pr = 0.32, lx = -side * 0.25, ly = 0, brow = true, browW = 0.04, glint = true,
    tilt = 0, lift: L = 0, gl = 0.13, gx = -0.16, gy = 0.22, slit = false } = o;
  const pv = pivot(F, target, x, y);
  const c = Math.cos(-side * tilt), sn = Math.sin(-side * tilt);
  const rot = (pts) => tilt ? pts.map(([px, py]) => { const dx = px - x, dy = py - y; return [x + dx * c - dy * sn, y + dx * sn + dy * c]; }) : pts;
  const lineY = (px) => y + h * (cut - slope * ((px - x) * -side) / w);
  const clip = (pts, m = 0) => pts.map(([px, py]) => [px, Math.min(py, lineY(px) - m)]);
  dec(pv, target, clip(rot(ell(w, h, x, y))), white, { lift: L, depth: 0.02, ol: 0.2 });
  const ix = x + lx * w, iy = y + ly * h;
  if (iris) dec(pv, target, clip(rot(ell(w * irisR, h * irisR * 1.1, ix, iy)), 0.006), iris, { lift: L + 0.026, depth: 0.008 });
  if (pr) dec(pv, target, clip(rot(slit ? ell(w * 0.12, h * 0.6, ix, iy) : ell(w * pr, h * pr * 1.15, ix, iy)), 0.008), pupil, { lift: L + 0.036, depth: 0.008 });
  if (glint) dec(pv, target, ell(w * gl, w * gl, ix + w * gx, iy + h * gy, 14), '#ffffff', { lift: L + 0.046, depth: 0.006 });
  if (brow) {
    const pl = []; for (let i = 0; i <= 8; i++) { const px = x - w * 1.1 + (i / 8) * w * 2.2; pl.push([px, lineY(px) + browW * 0.35]); }
    if (side > 0) pl.reverse();   // from the outer end to the inner end, thicker inside
    dec(F, target, strip(pl, browW * 0.5, browW * 1.3), INK, { lift: L + 0.004, depth: 0.02 });
  }
  return pv;
}
// a raised ridge of skin along a line drawn on the face (heavy brows, lids, socket rims): a tapered tube hugging the skin
function ridge(F, target, pl, r0, r1, color, { up = 0.4, closed = false } = {}) {
  const pts = pl.map(([px, py]) => [px, py, surf(target, F, px, py) + r0 * up]);
  if (closed) pts.push(pts[0]);
  return tube(F, pts, r0, color, { r1, seg: Math.max(16, pts.length * 3), ol: 0.02 });
}
const arcPts = (rw, rh, ox, oy, a0, a1, n = 12) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([ox + rw * Math.cos(a), oy + rh * Math.sin(a)]); } return p; };
// a grin: flat white teeth with ink lines, or a dark mouth with sharp white teeth
function grin(F, target, cx, cy, w, o = {}) {
  const { up = 0.06, dn = 0.13, teeth = 'flat', inside = '#ffffff', mouth = '#4a1418', n = 5, gold = -1, tl = 0.5, lift: L = 0 } = o;
  const top = (t) => cy + up * t * t, bot = (t) => cy + up * t * t - dn * Math.pow(1 - t * t, 0.7);
  const pts = [], N = 24;
  for (let i = 0; i <= N; i++) { const t = -1 + (2 * i) / N; pts.push([cx + w * t, top(t)]); }
  for (let i = N - 1; i > 0; i--) { const t = -1 + (2 * i) / N; pts.push([cx + w * t, bot(t)]); }
  if (teeth === 'flat') {
    dec(F, target, pts, inside, { lift: L, depth: 0.016, ol: 0.2 });
    const mid = (t) => top(t) - dn * 0.5 * Math.pow(1 - t * t, 0.7);
    const ml = []; for (let i = 0; i <= 16; i++) { const t = -0.92 + (1.84 * i) / 16; ml.push([cx + w * t, mid(t)]); }
    dec(F, target, strip(ml, 0.012), INK, { lift: L + 0.02, depth: 0.006 });
    for (let i = 1; i < n; i++) {
      const t = -1 + (2 * i) / n;
      dec(F, target, strip([[cx + w * t, top(t) - 0.004], [cx + w * t, mid(t)]], 0.011), INK, { lift: L + 0.02, depth: 0.006 });
      const t2 = t + 1 / n; if (t2 < 0.9) dec(F, target, strip([[cx + w * t2, mid(t2)], [cx + w * t2, bot(t2) + 0.004]], 0.011), INK, { lift: L + 0.02, depth: 0.006 });
    }
  } else {
    dec(F, target, pts, mouth, { lift: L, depth: 0.016, ol: 0.2 });
    for (let i = 0; i < n; i++) {
      const hw = 1 / n, t = -1 + hw + 2 * hw * i, a = t - hw * 0.9, b = t + hw * 0.9, len = dn * tl * Math.pow(1 - t * t * 0.8, 0.5);
      dec(F, target, [[cx + w * a, top(a) + 0.006], [cx + w * b, top(b) + 0.006], [cx + w * t, top(t) - len]], i === gold ? '#e8b838' : inside, { lift: L + 0.02, depth: 0.006 });
      if (i < n - 1) { const t2 = t + hw, a2 = t2 - hw * 0.8, b2 = t2 + hw * 0.8, l2 = len * 0.85;
        dec(F, target, [[cx + w * a2, bot(a2) - 0.006], [cx + w * t2, bot(t2) + l2], [cx + w * b2, bot(b2) - 0.006]], inside, { lift: L + 0.02, depth: 0.006 }); }
    }
  }
}
// a thin slab with smoothed normals, so its outline does not break
function slab2(points, depth = 0.04) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  let g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals();
  return g;
}
function tube(parent, pts, r, color, { r1 = r, seg = 30, ol = 0.02, p = [0, 0, 0] } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((a) => V(...a)));
  const g = new THREE.TubeGeometry(c, seg, 1, 10), pa = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    c.getPointAt(i / seg, q); const rr = r + (r1 - r) * (i / seg);
    for (let j = 0; j <= 10; j++) { const k = i * 11 + j; v.fromBufferAttribute(pa, k).sub(q).multiplyScalar(rr).add(q); pa.setXYZ(k, v.x, v.y, v.z); }
  }
  const m = new THREE.Mesh(g, toon(color)); m.position.set(...p); m.castShadow = true; if (ol) outline(m, ol); parent.add(m);
  part(m, G.ball, color, { p: pts[0], s: [r, r, r], ol: 0 });
  return m;
}
// a lumpy ice / rock chunk
function chunk(seed, amt = 0.22) {
  let g = new THREE.IcosahedronGeometry(1, 1); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); v.multiplyScalar(1 + amt * Math.sin(i * 12.9898 + seed * 78.233) * 0.9); pa.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
const flamePts = smoothShape([[-0.09, 0], [0.09, 0], [0.13, 0.16], [0.05, 0.3], [0.13, 0.46], [0.1, 0.62], [0.02, 0.78], [-0.01, 0.6], [-0.08, 0.44], [-0.02, 0.32], [-0.13, 0.16]], 6);
const fib = (n) => { const out = []; for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; out.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return out; };

const B = {};

B.ember_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const RED = '#c8402e';
  const g = blob({ ax: 0.8, ay: 0.8, az: 0.72, flat: 0.55, noise: 0.02 }), c = g.userData.base;
  const skin = part(body, g, RED, { p: [0, c, 0], ol: 0.05 });
  dec(body, skin, ell(0.13, 0.11, -0.24, 1.08), '#f2cf5a', { lift: 0.002 });
  // big blank pale eyes as painted (no pupils, a faint grey crease), the left one rounder, both cut by steep angry lids
  const eyes = [[-1, 0.18, 0.24, 0.6], [1, 0.165, 0.2, 0.5]].map(([s, w, h, cut]) => {
    const x = s * 0.3, y = 0.8, pv = sharpEye(body, skin, x, y, s, { w, h, slope: 1.0, cut, white: '#d8e2e6', pr: 0, glint: false, brow: false, tilt: 0.12 });
    const lid = []; for (let i = 0; i <= 8; i++) { const px = x - w * 0.95 + (i / 8) * w * 1.9; const u = (px - x) / w; lid.push([px, Math.min(y + h * (cut - 1.0 * ((px - x) * -s) / w), y + h * Math.sqrt(Math.max(0, 1 - u * u))) + 0.008]); }
    if (s > 0) lid.reverse();
    dec(body, skin, strip(lid, 0.012, 0.04), INK, { lift: 0.004 });
    dec(pv, skin, strip(arcPts(w * 0.55, h * 0.7, x + s * w * 0.15, y - h * 0.1, Math.PI * (s < 0 ? 0.6 : -0.1), Math.PI * (s < 0 ? 1.1 : 0.4), 8), 0.012), '#9aaab2', { lift: 0.03 });
    return pv;
  });
  grin(body, skin, 0, 0.5, 0.5, { up: 0.17, dn: 0.24, n: 6, inside: '#dfe6e8' });
  // the two wavy flames at its sides
  const flames = [-1, 1].map((s) => {
    const f = new THREE.Group(); f.position.set(s * 0.7, 0.42, -0.05); f.rotation.set(0, s * 0.5, -s * 0.5); f.scale.setScalar(1.45); body.add(f);
    part(f, slab2(flamePts.map(([x, y]) => [x * s * 1.3, y]), 0.06), '#c63a26', { ol: 0.05 });
    part(f, slab2(flamePts.map(([x, y]) => [x * s * 0.8, y * 0.8 + 0.12]), 0.03), '#f08a30', { p: [0, 0, 0.04], ol: 0 });
    part(f, slab2(flamePts.map(([x, y]) => [x * s * 0.4, y * 0.45 + 0.32]), 0.02), '#f8d458', { p: [0, 0, 0.065], ol: 0 });
    return f;
  });
  // a droplet of itself floating overhead
  const drop = new THREE.Group(); drop.position.set(-0.3, 1.5, 0.1); body.add(drop);
  part(drop, G.ball, RED, { s: [0.09, 0.09, 0.09], ol: 0.15 });
  part(drop, G.ball, RED, { p: [0.03, -0.17, 0], s: [0.04, 0.045, 0.04], ol: 0.15 });
  part(drop, G.ballLo, '#f2cf5a', { p: [-0.03, 0.04, 0.07], s: [0.025, 0.025, 0.015], ol: 0, unlit: true });
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.6, height: 0.4 });
    flames.forEach((f, i) => { const s = i ? 1 : -1; f.scale.set(1.45, 1.45 * (1 + 0.12 * Math.sin(t * 9 + i * 2) + h * 0.2), 1.45); f.rotation.z = -s * (0.5 + 0.1 * Math.sin(t * 6 + i)); });
    drop.position.y = 1.5 + Math.sin(t * 2.5) * 0.06 - h * 0.15;
    blink(t, eyes, 3.2, 0.4);
  } };
};

B.dew_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#4cc2c4', PURP = '#8c4a82';
  const g = blob({ ax: 0.78, ay: 0.68, az: 0.7, flat: 0.55, noise: 0.03, seed: 2 }), c = g.userData.base;
  const skin = part(body, g, TEAL, { p: [0, c, 0], ol: 0.05 });
  // the purple face patch and patches round the sides, the white sheen on top
  dec(body, skin, smoothShape([[-0.6, 0.5], [-0.42, 0.9], [-0.05, 0.98], [0.3, 0.92], [0.5, 0.62], [0.42, 0.3], [0.05, 0.2], [-0.45, 0.24]], 6), PURP, { lift: 0 , depth: 0.01 });
  for (const ry of [1.6, Math.PI, -1.7]) dec(frame(body, ry), skin, smoothShape([[-0.35, 0.3], [-0.2, 0.7], [0.2, 0.75], [0.35, 0.45], [0.1, 0.2]], 6), PURP, { depth: 0.01 });
  dec(body, skin, ell(0.1, 0.05, -0.5, 0.86, 14), '#d8f6f2', { lift: 0.01 });
  const eyes = [-1, 1].map((s) => sharpEye(body, skin, s * 0.17, 0.76, s, { w: 0.11, h: 0.2, slope: 0, cut: 2, white: '#cdeeee', iris: '#4cb4bc', irisR: 0.66, pupil: '#1c5058', pr: 0.3, lx: s * 0.05, ly: -0.3, brow: false, tilt: 0.12, lift: 0.012, gl: 0.3, gx: 0.0, gy: 0.7 }));
  grin(body, skin, -0.02, 0.48, 0.44, { up: 0.17, dn: 0.18, n: 5, inside: '#d4eeee', lift: 0.012 });
  // bubbles rising round it
  const bubbles = [[-0.4, 1.35, 0.1, 0.12], [-0.1, 1.6, -0.1, 0.08], [0.55, 1.25, -0.2, 0.13], [0.3, 1.5, 0.2, 0.07]].map(([x, y, z, r], i) => {
    const b = part(root, G.ball, '#7ad8d8', { p: [x, y, z], s: [r, r * 1.1, r], ol: 0.15 });
    part(b, G.ballLo, '#ffffff', { p: [-0.35, 0.4, 0.6], s: [0.25, 0.25, 0.15], ol: 0, unlit: true });
    return [b, x, y, i];
  });
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.35, squash: 0.2 });
    for (const [b, x, y, i] of bubbles) { const ph = (t * 0.25 + i * 0.27) % 1; b.position.set(x + Math.sin(t * 2 + i) * 0.05, y - 0.35 + ph * 0.7, b.position.z); b.scale.setScalar(Math.max(0.001, Math.min(1, (1 - ph) * 4)) * [0.12, 0.08, 0.13, 0.07][i]); }
    blink(t, eyes, 3.6, 1.1);
  } };
};

B.moss_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GRN = '#8aa85e', DARK = '#6e8c48', DIRT = '#6a4a36';
  const g = blob({ ax: 0.78, ay: 0.62, az: 0.7, flat: 0.5, noise: 0.05, seed: 3 }), c = g.userData.base, at = g.userData.at;
  const skin = part(body, g, GRN, { p: [0, c, 0], ol: 0.05 });
  // moss dapples, the brown earth showing low on the right and back
  for (const [x, y, r] of [[-0.55, 0.62, 0.06], [-0.35, 0.95, 0.05], [0.45, 0.85, 0.06], [0.55, 0.55, 0.05], [-0.2, 0.25, 0.06], [0.1, 0.92, 0.04], [-0.62, 0.35, 0.05]]) dec(body, skin, ell(r * 1.3, r, x, y, 12), DARK);
  dec(body, skin, smoothShape([[0.25, 0.08], [0.6, 0.12], [0.72, 0.4], [0.55, 0.32], [0.35, 0.22]], 6), DIRT, { depth: 0.01 });
  dec(frame(body, Math.PI * 0.8), skin, smoothShape([[-0.55, 0.06], [0.5, 0.06], [0.45, 0.38], [0.1, 0.3], [-0.3, 0.42]], 6), DIRT, { depth: 0.01 });
  // knobbly bumps
  for (const [x, y, z, r] of [[0.3, 0.85, 0.3, 0.07], [-0.5, 0.6, 0.45, 0.07], [-0.85, 0.15, 0.2, 0.07], [0.8, 0.3, 0.2, 0.07], [0.6, 0.6, -0.4, 0.08], [-0.6, 0.55, -0.4, 0.08], [0, 0.7, -0.7, 0.08], [0.35, 0.95, -0.1, 0.07], [-0.4, 0.92, 0.05, 0.07], [0.15, 0.4, 0.92, 0.05], [-0.45, 0.15, 0.85, 0.06]]) {
    const p = at(x, y, z); part(body, G.ballLo, GRN, { p: [p.x, p.y + c, p.z], s: [r, r, r], ol: 0.15 });
  }
  // four eyes: two round ones above, two sly half-lidded ones below
  const eyes = [];
  for (const s of [-1, 1]) {
    eyes.push(sharpEye(body, skin, s * 0.15, 0.75, s, { w: 0.13, h: 0.14, slope: 0, cut: 2, white: '#f4f0e0', pupil: '#4a2c2c', pr: 0.74, lx: s * 0.06, ly: -0.05, brow: false, gl: 0.2, gx: 0.1, gy: 0.3 }));
    ridge(body, skin, arcPts(0.16, 0.17, s * 0.15, 0.75, 0, Math.PI * 2, 18), 0.028, 0.028, GRN, { closed: true });
  }
  for (const s of [-1, 1]) {
    eyes.push(sharpEye(body, skin, s * 0.42, 0.44, s, { w: 0.13, h: 0.12, slope: 0.25, cut: 0.15, white: '#f4f0e0', pupil: '#4a2c2c', pr: 0.72, lx: -s * 0.1, ly: -0.25, brow: false }));
    ridge(body, skin, arcPts(0.16, 0.06, s * 0.42, 0.455, Math.PI * 1.05, -Math.PI * 0.05, 10), 0.04, 0.02, GRN);
    ridge(body, skin, arcPts(0.15, 0.1, s * 0.42, 0.44, Math.PI * 1.1, Math.PI * 1.9, 10), 0.024, 0.024, GRN);
  }
  // a smirk with two teeth
  dec(body, skin, strip([[-0.2, 0.52], [-0.1, 0.47], [0.05, 0.46], [0.18, 0.5], [0.24, 0.56]], 0.022), INK, { lift: 0.002 });
  for (const x of [-0.06, 0.06]) dec(body, skin, [[x - 0.035, 0.468], [x + 0.035, 0.466], [x + 0.03, 0.41], [x - 0.03, 0.41]], '#ffffff', { lift: 0.004, ol: 0.2 });
  // spreading pseudopod feet
  const feet = [-0.5, 0.45, 2.4, -2.5].map((a, i) => {
    const f = new THREE.Group(); f.position.set(Math.sin(a) * 0.55, 0.06, Math.cos(a) * 0.5); f.rotation.y = a - Math.PI / 2 * 0; body.add(f);
    part(f, G.ball, i < 2 ? GRN : '#7a8e50', { p: [0, 0, 0.12], s: [0.13, 0.08, 0.38], ol: 0.1 });
    return f;
  });
  // the sprout and little white flowers
  const sprout = new THREE.Group(); sprout.position.set(-0.08, c + 0.6, 0); body.add(sprout);
  tube(sprout, [[0, -0.05, 0], [0.02, 0.15, 0], [0.08, 0.3, 0.02]], 0.022, '#5a7a3a');
  const leaf = smoothShape([[0, 0], [0.12, 0.05], [0.22, 0], [0.12, -0.04]], 6);
  for (const [x, y, rz, ry] of [[0.02, 0.1, 0.4, 0.3], [0.02, 0.14, 2.6, -0.3], [0.08, 0.3, 1.2, 0.2]]) part(sprout, slab2(leaf, 0.02), '#7aa858', { p: [x, y, 0], r: [0, ry, rz], ol: 0.1 });
  const flower = (x, y, z, k) => {
    const f = new THREE.Group(); f.position.set(x, y, z); body.add(f);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(f, G.ballLo, '#fbfaf2', { p: [Math.cos(a) * 0.045 * k, Math.sin(a) * 0.045 * k, 0], s: [0.035 * k, 0.035 * k, 0.015 * k], ol: 0.2 }); }
    part(f, G.ballLo, '#f0c850', { p: [0, 0, 0.012 * k], s: [0.022 * k, 0.022 * k, 0.012 * k], ol: 0 });
    f.lookAt(f.position.clone().multiplyScalar(2).setY(f.position.y + 0.3)); return f;
  };
  flower(-0.25, c + 0.6, 0.12, 1.2); flower(0.72, 0.62, 0.3, 1.3); flower(-0.32, 0.86, 0.52, 0.8); flower(0.5, 0.95, -0.2, 0.9);
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.5, roll: 0.07, bob: 0.03 });
    const s = Math.sin(t * Math.PI * 1.5);
    body.scale.set(1 + (moving ? s * 0.04 : 0), 1 - (moving ? s * 0.04 : Math.sin(t * 2) * 0.02), 1);
    feet.forEach((f, i) => { f.scale.z = 1 + (moving ? (i % 2 ? s : -s) * 0.25 : 0); });
    sprout.rotation.z = Math.sin(t * 2.2) * 0.12;
    blink(t, eyes, 3.4, 0.6);
  } };
};

B.iron_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SKIN = '#6c8092', STEEL = '#b9bfc4', KHAKI = '#cfc68a';
  const g = blob({ ax: 0.74, ay: 0.6, az: 0.66, flat: 0.55, noise: 0.015 }), c = g.userData.base;
  const skin = part(body, g, SKIN, { p: [0, c, 0], ol: 0.05 });
  const eyes = [
    sharpEye(body, skin, -0.24, 0.64, -1, { w: 0.19, h: 0.17, slope: 0.55, cut: 0.72, white: '#f4f6f8', pr: 0.46, lx: 0.2, ly: -0.1, browW: 0.05 }),
    sharpEye(body, skin, 0.24, 0.63, 1, { w: 0.17, h: 0.12, slope: 1.0, cut: 0.35, white: '#f4f6f8', pr: 0.52, lx: -0.3, ly: -0.25, browW: 0.055 }),
  ];
  grin(body, skin, 0.02, 0.42, 0.4, { up: 0.13, dn: 0.2, teeth: 'sharp', n: 7, gold: 1, mouth: '#3a1a20', tl: 0.6 });
  // the riveted helmet: a khaki dome, a steel ridge front to back, a steel rim, round lugs at the sides
  const helm = new THREE.Group(); helm.position.set(0, 0.8, -0.02); helm.rotation.x = -0.05; body.add(helm);
  part(helm, new THREE.SphereGeometry(1, 40, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), KHAKI, { s: [0.6, 0.44, 0.6], ol: 0.05 });
  part(helm, new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), STEEL, { p: [0, 0.02, 0], s: [0.63, 0.1, 0.63], ol: 0.05 });
  const ridge = new THREE.TorusGeometry(1, 0.13, 8, 30, Math.PI); ridge.rotateY(Math.PI / 2);
  part(helm, ridge, STEEL, { s: [0.6, 0.45, 0.6], ol: 0.05 });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; part(helm, G.ballLo, '#9aa0a6', { p: [Math.sin(a) * 0.64, 0.02, Math.cos(a) * 0.64], s: [0.03, 0.03, 0.03], ol: 0.3 }); }
  for (const [a, e] of [[0.6, 0.55], [-0.5, 0.7], [0.9, 0.25], [-0.9, 0.3], [0.3, 0.85], [-0.25, 0.4]]) {
    const y = Math.sin(e * Math.PI / 2) * 0.44, r = Math.cos(e * Math.PI / 2);
    part(helm, G.ballLo, '#a8aeb4', { p: [Math.sin(a) * r * 0.62, y, Math.cos(a) * r * 0.62], s: [0.05, 0.05, 0.05], ol: 0.2 });
  }
  for (const s of [-1, 1]) {
    part(helm, G.cyl, STEEL, { p: [s * 0.62, 0.12, 0], r: [0, 0, Math.PI / 2], s: [0.12, 0.16, 0.12], ol: 0.1 });
    part(helm, G.cyl, KHAKI, { p: [s * 0.71, 0.12, 0], r: [0, 0, Math.PI / 2], s: [0.1, 0.03, 0.1], ol: 0.15 });
  }
  // armoured arms with claws
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.66, 0.5, 0.16); a.scale.setScalar(1.25); body.add(a);
    part(a, G.ball, STEEL, { s: [0.19, 0.17, 0.18], ol: 0.1 });
    part(a, G.cyl, STEEL, { p: [s * 0.13, -0.24, 0.04], r: [0.1, 0, s * 0.3], s: [0.16, 0.34, 0.16], ol: 0.1 });
    part(a, G.cyl, '#9aa0a6', { p: [s * 0.08, -0.1, 0.03], r: [0.1, 0, s * 0.3], s: [0.17, 0.05, 0.17], ol: 0.15 });
    part(a, G.ball, STEEL, { p: [s * 0.2, -0.42, 0.06], s: [0.15, 0.08, 0.15], ol: 0.12 });
    for (const k of [-1, 0, 1]) part(a, G.cone, '#d4d8dc', { p: [s * 0.2 + k * 0.08, -0.44, 0.16 + Math.abs(k) * -0.03], r: [1.9, 0, -k * 0.3], s: [0.04, 0.12, 0.04], ol: 0.2 });
    return a;
  });
  part(body, slab2([[0, 0], [0.18, 0.02], [0.05, 0.2]], 0.04), SKIN, { p: [0.15, 0.18, -0.62], r: [0, Math.PI / 2, 0], ol: 0.1 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.12, bob: 0.07 });
    const s = Math.sin(t * Math.PI * 2);
    arms[0].rotation.x = moving ? s * 0.5 : Math.sin(t * 1.4) * 0.05; arms[1].rotation.x = moving ? -s * 0.5 : -Math.sin(t * 1.4) * 0.05;
    blink(t, eyes, 3.8, 2.1);
  } };
};

B.magma_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const LAVA = '#ec8a3a', ROCK = ['#6e4a44', '#7a524a', '#644040'];
  const g = blob({ ax: 1.0, ay: 0.72, az: 0.82, flat: 0.25, spread: 0.3, peak: 0.6, noise: 0.05, seed: 5 }), c = g.userData.base, at = g.userData.at;
  const core = part(body, g, LAVA, { p: [0, c, 0], ol: 0.05 });
  // the rock plates, with glowing lava in the cracks between them; the face is one big dark plate
  const inFace = (d) => d[2] > 0.55 && Math.abs(d[0]) < 0.5 && d[1] > -0.25 && d[1] < 0.62;
  fib(90).forEach((d, i) => {
    if (d[1] < -0.55 || inFace(d)) return;
    const p = at(...d), m = part(body, chunk(i, 0.15), ROCK[i % 3], { p: [p.x, p.y + c, p.z], s: [0.165, 0.15, 0.045], ol: 0.1 });
    m.lookAt(p.x * 3, p.y * 3 + c, p.z * 3); m.rotateZ(i);
  });
  const facePlate = dec(body, core, smoothShape([[-0.5, 0.25], [-0.44, 0.6], [-0.1, 0.72], [0.3, 0.66], [0.48, 0.42], [0.42, 0.14], [0, 0.06], [-0.35, 0.1]], 5), '#5c3a36', { depth: 0.06, ol: 0.1, unlit: false });
  const eyes = [-1, 1].map((s) => {
    const pv = pivot(body, core, s * 0.22, 0.34), top = [], bot = [];
    for (let i = 0; i <= 12; i++) { const t = i / 12, x = s * (0.05 + 0.36 * t), y = 0.3 + 0.13 * t; top.push([x, y + 0.025 * Math.sin(Math.PI * t)]); bot.push([x, y - 0.075 * Math.sin(Math.PI * Math.pow(t, 0.8))]); }
    dec(pv, core, top.concat(bot.reverse()), '#f4a450', { lift: 0.06, ol: 0.012 }); return pv;
  });
  { const L = [], R = []; for (let i = 0; i <= 12; i++) { const t = i / 12, w = 0.045 * Math.pow(Math.sin(Math.PI * t), 0.8); L.push([-0.02 - w, 0.42 + 0.3 * t]); R.push([-0.02 + w, 0.42 + 0.3 * t]); }
    dec(body, core, L.concat(R.reverse()), '#d8301e', { lift: 0.06, ol: 0.012 }); }
  // flame horns rising from the top, and a flame off its right side
  const flames = [[-0.32, 0.7, 0.05, 0.5, 1.3], [0.1, 0.78, -0.05, -0.2, 1.4], [0.82, 0.32, -0.1, -1.1, 0.95]].map(([x, y, z, rz, k], i) => {
    const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.z = rz; body.add(f);
    part(f, slab2(flamePts.map(([a, b]) => [a * (i === 1 ? -1.6 : 1.6), b * k]), 0.05), '#e8833a', { ol: 0.05 });
    part(f, slab2(flamePts.map(([a, b]) => [a * (i === 1 ? -0.9 : 0.9), b * k * 0.7 + 0.15]), 0.03), '#f6b860', { p: [0, 0, 0.035], ol: 0 });
    return f;
  });
  const smoke = [0, 1, 2].map((i) => part(root, G.ballLo, '#b4aaa6', { s: [0.08, 0.08, 0.08], ol: 0.15 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.2, roll: 0.05, bob: 0.02 });
    const s = Math.sin(t * Math.PI * 1.2); body.scale.set(1 + s * 0.03, 1 - s * 0.03, 1 + s * 0.03);
    flames.forEach((f, i) => { f.scale.set(1 + 0.08 * Math.sin(t * 8 + i), 1 + 0.15 * Math.sin(t * 10 + i * 2), 1); });
    smoke.forEach((m, i) => { const ph = (t * 0.4 + i / 3) % 1; m.position.set(0.3 + Math.sin(ph * 6 + i) * 0.08, 0.95 + ph * 0.6, -0.3); m.scale.setScalar(0.03 + ph * 0.07); m.visible = ph < 0.85; });
    for (const e of eyes) e.scale.y = ((t + 1.3) % 4) < 0.15 ? 0.2 : 1;
  } };
};

B.frost_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#78acd8', ICE = '#a8dcd4', PURP = '#6c68b8';
  const g = blob({ ax: 0.8, ay: 0.66, az: 0.7, flat: 0.55, noise: 0.015 }), c = g.userData.base;
  const skin = part(body, g, BLUE, { p: [0, c, 0], ol: 0.05 });
  dec(frame(body, 1.3), skin, smoothShape([[-0.3, 0.06], [0.55, 0.06], [0.5, 0.45], [0.1, 0.3], [-0.2, 0.2]], 6), PURP, { depth: 0.01 });
  dec(frame(body, Math.PI), skin, smoothShape([[-0.5, 0.06], [0.5, 0.06], [0.4, 0.3], [-0.4, 0.3]], 6), PURP, { depth: 0.01 });
  for (const [x, y, w, h] of [[-0.38, 0.75, 0.06, 0.035], [0.1, 0.82, 0.05, 0.08], [0.4, 0.62, 0.03, 0.03]]) dec(body, skin, ell(w, h, x, y, 14), '#e8f4fb', { lift: 0.002 });
  const eyes = [-1, 1].map((s) => {
    const pv = sharpEye(body, skin, s * 0.23, 0.56, s, { w: 0.1, h: 0.16, slope: 0, cut: 2, white: '#5c58a8', iris: '#9c9ae0', irisR: 0.82, pr: 0, lx: 0, ly: 0, brow: false, tilt: 0.3, gl: 0.18, gx: -0.2, gy: 0.35 });
    dec(pv, skin, ell(0.012, 0.016, s * 0.23 + 0.02, 0.5, 10), '#ffffff', { lift: 0.05 }); return pv;
  });
  grin(body, skin, -0.04, 0.4, 0.06, { up: 0.03, dn: 0.06, n: 2, inside: '#f0f0f4' });
  // the cap of ice on its head and the icy splash rising behind
  const cap = new THREE.Group(); cap.position.y = c + 0.55; cap.scale.setScalar(1.15); body.add(cap);
  for (const [x, y, z, s, sy] of [[-0.25, 0, 0.1, 0.18, 0.13], [0.22, 0.02, 0.1, 0.17, 0.12], [0, 0, -0.22, 0.2, 0.13], [0, 0.02, 0.22, 0.16, 0.1], [-0.12, 0.16, 0, 0.17, 0.15], [0.12, 0.17, 0.02, 0.15, 0.14], [0, 0.3, 0, 0.13, 0.12]]) part(cap, chunk(x * 9 + y * 5 + z * 3, 0.2), ICE, { p: [x, y, z], s: [s, sy, s], ol: 0.1 });
  const tail = new THREE.Group(); tail.position.set(0.5, 0.42, -0.38); body.add(tail);
  [[0, 0, 0, 0.13], [0.12, 0.2, -0.06, 0.11], [0.2, 0.4, -0.1, 0.1], [0.3, 0.58, -0.12, 0.08], [0.38, 0.74, -0.12, 0.06], [0.42, 0.86, -0.12, 0.035]].forEach(([x, y, z, s], i) => part(tail, chunk(i + 20, 0.25), ICE, { p: [x, y, z], s: [s, s * 1.2, s], ol: 0.1 }));
  // the frozen puddle round it
  const pud = smoothShape(Array.from({ length: 15 }, (_, i) => { const a = (i / 11) * Math.PI * 2, r = 1.0 + 0.2 * Math.sin(i * 2.7) + 0.1 * Math.cos(i * 5.1); return [Math.cos(a) * r, Math.sin(a) * r * 0.85]; }), 5);
  part(root, slab2(pud, 0.02), ICE, { p: [0, 0.015, 0], r: [-Math.PI / 2, 0, 0], ol: 0.05 });
  const breath = [0, 1, 2].map(() => part(root, G.ballLo, '#eef8fb', { s: [0.05, 0.05, 0.05], ol: 0.15 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.25, squash: 0.15 });
    tail.rotation.z = Math.sin(t * 2.4) * 0.1; tail.rotation.x = Math.sin(t * 1.7) * 0.08;
    breath.forEach((m, i) => { const ph = (t * 0.5 + i / 3) % 1; m.visible = ph < 0.8; m.position.set(0.25 + ph * 0.5, body.position.y + 0.3 + ph * 0.1, 0.62 + ph * 0.3); m.scale.setScalar(0.02 + ph * 0.06); });
    blink(t, eyes, 3.3, 0.8);
  } };
};

B.gold_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const GOLD = '#e4b848', DEEP = '#cf9a2c';
  const g = blob({ ax: 0.74, ay: 0.7, az: 0.68, flat: 0.6, noise: 0.03, seed: 4 }), c = g.userData.base;
  const skin = part(body, g, GOLD, { p: [0, c, 0], ol: 0.05 });
  for (const [x, y, w, h] of [[-0.42, 0.95, 0.12, 0.07], [-0.55, 0.55, 0.04, 0.12], [0.2, 0.15, 0.22, 0.05], [0.45, 0.88, 0.06, 0.04]]) dec(body, skin, ell(w, h, x, y, 16), '#fff3cc', { lift: 0.002 });
  const eyes = [-1, 1].map((s) => sharpEye(body, skin, s * 0.25, 0.82, s, { w: 0.2, h: 0.19, slope: 0.85, cut: 0.5, white: '#fffaf0', iris: '#5a1c12', irisR: 0.8, pupil: '#1c0806', pr: 0.34, lx: -0.32, ly: -0.12, brow: false }));
  for (const s of [-1, 1]) ridge(body, skin, [[s * 0.05, 0.86], [s * 0.18, 0.95], [s * 0.32, 1.02], [s * 0.45, 1.04]], 0.05, 0.02, DEEP, { up: 0.3 });
  grin(body, skin, -0.02, 0.5, 0.44, { up: 0.14, dn: 0.22, teeth: 'sharp', n: 8, mouth: '#5a2414' });
  // the ribbon of molten gold swirling round it, two drips reaching up
  const swirl = new THREE.Group(); swirl.position.y = 0.72; body.add(swirl);
  const ring = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push(V(Math.cos(a) * 0.88, 0.2 * Math.sin(2 * a) + 0.3 * Math.cos(a), Math.sin(a) * 0.86)); }
  const rm = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 120, 0.032, 8, true), toon(DEEP)); outline(rm, 0.02); swirl.add(rm);
  const drips = [-1, 1].map((s) => { const d = new THREE.Group(); d.position.set(s * 0.25, 1.22, -0.05); body.add(d); tube(d, [[0, -0.1, 0], [s * 0.05, 0.12, 0], [s * 0.18, 0.28, 0], [s * 0.32, 0.3, 0]], 0.05, GOLD, { r1: 0.03 }); part(d, G.ball, GOLD, { p: [s * 0.36, 0.28, 0], s: [0.06, 0.05, 0.05], ol: 0.15 }); return d; });
  // a coin stuck to its side and coins orbiting it
  part(body, G.cyl, '#eec456', { p: [0.7, 0.5, 0.2], r: [0, 0.4, Math.PI / 2 - 0.2], s: [0.12, 0.04, 0.12], ol: 0.1 });
  const orbit = new THREE.Group(); orbit.position.y = 0.6; body.add(orbit);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; const cn = part(orbit, G.cyl, '#f2cc5a', { p: [Math.cos(a) * 1.0, Math.sin(i * 2) * 0.15, Math.sin(a) * 1.0], r: [Math.PI / 2, 0, a], s: [0.08, 0.025, 0.08], ol: 0.15 }); }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.5, height: 0.35 });
    swirl.rotation.y = t * 0.8; orbit.rotation.y = -t * 1.3;
    drips.forEach((d, i) => { d.rotation.z = Math.sin(t * 3 + i * 2) * 0.12; });
    blink(t, eyes, 3.5, 1.7);
  } };
};

B.bud_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PINK = '#d8707a';
  const g = blob({ ax: 0.82, ay: 0.56, az: 0.72, flat: 0.55, lobes: 7, lobeAmt: 0.08, noise: 0.02, seed: 6 }), c = g.userData.base;
  const skin = part(body, g, PINK, { p: [0, c, 0], ol: 0.05 });
  for (const [x, y, w, h] of [[-0.42, 0.62, 0.1, 0.05], [-0.05, 0.74, 0.07, 0.045], [0.42, 0.66, 0.09, 0.05]]) dec(body, skin, ell(w, h, x, y, 16), '#f3b8c0', { lift: 0.002 });
  const eyes = [[-0.27, 0.5, -1], [0.23, 0.48, 1]].map(([x, y, s]) => sharpEye(body, skin, x, y, s, { w: 0.13, h: 0.2, slope: 0, cut: 2, white: '#eef0ee', pr: 0.22, lx: -0.5, ly: -0.55, brow: false, tilt: 0.06, glint: false }));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) dec(body, skin, strip([[s * 0.42 + i * 0.05 - 0.05, 0.33], [s * 0.42 + i * 0.05 - 0.03, 0.37]], 0.014), '#e04a5c', { lift: 0.002 });
  grin(body, skin, 0.1, 0.3, 0.14, { up: 0.07, dn: 0.06, n: 4 });
  // the sprout on its head: a curving stem, broad leaves, a tight bud at the top
  const sprout = new THREE.Group(); sprout.position.set(0, c + 0.5, 0); sprout.scale.setScalar(1.45); body.add(sprout);
  tube(sprout, [[0, -0.05, 0], [0.02, 0.15, 0], [-0.02, 0.32, 0], [0.02, 0.46, 0]], 0.025, '#7aa24c');
  const leaf = smoothShape([[0, 0], [0.12, 0.08], [0.28, 0.06], [0.36, 0], [0.24, -0.06], [0.1, -0.05]], 6);
  const leaves = [[0.02, 0.06, 0.25, 0.4, 0], [0.0, 0.1, 2.9, -0.4, 0], [0.0, 0.22, 0.6, 0.2, 1.6], [0.0, 0.26, 2.5, -0.2, 1.6], [0, 0.34, 0.9, 0.3, 0.8]].map(([x, y, rz, rx, ry]) => {
    const l = new THREE.Group(); l.position.set(x, y, 0); l.rotation.set(0, ry, 0); sprout.add(l);
    part(l, slab2(leaf, 0.02), '#b8d890', { r: [rx, 0, rz], ol: 0.1 });
    return l;
  });
  part(sprout, G.ball, '#e8909c', { p: [0.02, 0.5, 0], s: [0.06, 0.08, 0.06], ol: 0.15 });
  part(sprout, G.cone, '#e8909c', { p: [0.02, 0.58, 0], s: [0.04, 0.06, 0.04], ol: 0.2 });
  // petals stuck to it and drifting round
  const petal = smoothShape([[0, 0], [0.08, 0.05], [0.16, 0], [0.08, -0.04]], 6);
  for (const [x, y, z, ry, rz, col] of [[0.7, 0.55, 0.25, 0.9, 0.5, '#f0d070'], [0.66, 0.42, 0.38, 0.8, -0.3, '#f0d070'], [-0.74, 0.5, 0.2, -0.9, 2.8, '#e2b884'], [-0.4, 0.92, 0.2, -0.3, 2.2, '#e2b884']]) part(body, slab2(petal, 0.02), col, { p: [x, y, z], r: [0, ry, rz], ol: 0.1 });
  const drift = [0, 1].map((i) => part(root, slab2(petal, 0.02), '#e07a88', { s: [1.2, 1.2, 1.2], ol: 0.1 }));
  return { root, update(t, moving) {
    const h = hop(body, t, moving, { rate: 1.5, height: 0.3, squash: 0.16 });
    leaves.forEach((l, i) => { l.rotation.z = Math.sin(t * 3 + i) * 0.08 - h * 0.2 * (i % 2 ? -1 : 1); });
    drift.forEach((m, i) => { const a = t * 0.8 + i * Math.PI; m.position.set(Math.cos(a) * 0.95, 1.0 + Math.sin(t * 1.5 + i) * 0.15, Math.sin(a) * 0.8); m.rotation.set(t * 2 + i, a, t); });
    blink(t, eyes, 3.6, 0.2);
  } };
};

B.sand_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const SAND = '#dcbc6c', DEEP = '#b8924c';
  const g = blob({ ax: 0.56, ay: 0.82, az: 0.52, flat: 0.32, spread: 0.6, peak: 0.35, noise: 0.04, seed: 7 }), c = g.userData.base, at = g.userData.at;
  const skin = part(body, g, SAND, { p: [0, c, 0], ol: 0.05 });
  for (const [x, y, z, r] of [[-0.9, -0.6, 0.2, 0.09], [-0.5, -0.7, 0.75, 0.08], [0.3, -0.75, 0.85, 0.07], [0.85, -0.6, 0.4, 0.09], [0.6, -0.7, -0.6, 0.08], [-0.6, -0.65, -0.7, 0.08]]) { const p = at(x, y, z); part(body, G.ballLo, SAND, { p: [p.x, p.y + c, p.z], s: [r, r * 0.8, r], ol: 0.15 }); }
  dec(body, skin, smoothShape([[-0.5, 0.12], [-0.2, 0.22], [0.25, 0.18], [0.55, 0.1], [0.3, 0.05], [-0.3, 0.05]], 5), DEEP, { depth: 0.01 });
  // round black eyes with an orange glow at the bottom
  const eyes = [-1, 1].map((s) => {
    const x = s * 0.16, y = 0.84, pv = pivot(body, skin, x, y);
    dec(pv, skin, ell(0.1, 0.11, x, y), '#141414', { depth: 0.02, ol: 0.2 });
    const cr = []; for (let i = 0; i <= 10; i++) { const a = -0.1 + 1.5 * i / 10; cr.push([x + 0.075 * Math.cos(a), y + 0.085 * Math.sin(a)]); }
    for (let i = 10; i >= 0; i--) { const a = -0.1 + 1.5 * i / 10; cr.push([x + 0.045 * Math.cos(a) + 0.012, y + 0.06 * Math.sin(a) + 0.008]); }
    dec(pv, skin, cr, '#e8782c', { lift: 0.024 });
    return pv;
  });
  grin(body, skin, 0, 0.62, 0.25, { up: 0.1, dn: 0.18, n: 4, inside: '#e8e8e0' });
  // arms: the left raised high, the right held out
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.38, 0.55, 0.05); body.add(a);
    const pts = s < 0 ? [[0, 0, 0], [-0.22, 0.1, 0], [-0.36, 0.3, 0.02], [-0.38, 0.5, 0.04]] : [[0, 0, 0], [0.22, 0.05, 0], [0.42, 0.04, 0.02], [0.52, 0.0, 0.04]];
    tube(a, pts, 0.1, SAND, { r1: 0.075 });
    const end = pts[3]; part(a, G.ball, SAND, { p: end, s: [0.09, 0.1, 0.08], ol: 0.12 });
    part(a, G.ball, SAND, { p: [end[0] + (s < 0 ? 0.06 : 0.0), end[1] + (s < 0 ? 0.0 : 0.09), end[2]], s: [0.04, 0.06, 0.04], ol: 0.15 });
    return a;
  });
  // the spiky urchin-cactus napping on its head
  const urch = new THREE.Group(); urch.position.set(0, c + 0.86, -0.02); urch.scale.setScalar(1.35); body.add(urch);
  part(urch, G.ball, '#e6c870', { s: [0.18, 0.17, 0.17], ol: 0.08 });
  fib(18).forEach((d) => { if (d[1] < -0.4) return; const m = part(urch, G.cone, '#d4b05c', { p: [d[0] * 0.2, d[1] * 0.19, d[2] * 0.19], s: [0.022, 0.12, 0.022], ol: 0.2 }); m.lookAt(urch.localToWorld(V(d[0] * 2, d[1] * 2, d[2] * 2))); m.rotateX(Math.PI / 2); });
  arc(urch, 0.04, 0.008, Math.PI, { p: [0.06, 0.03, 0.165], rz: Math.PI });
  for (const [x, z, r] of [[-0.25, 0.1, 0.09], [0.22, 0.08, 0.08], [0, -0.15, 0.1]]) part(urch, G.ballLo, DEEP, { p: [x, -0.15, z], s: [r, r * 0.6, r], ol: 0.15 });
  for (const [x, z, s, col] of [[-1.05, 0.3, 0.1, '#a8a49a'], [0.9, 0.5, 0.07, DEEP], [1.1, 0.15, 0.09, SAND]]) part(root, G.ballLo, col, { p: [x, s * 0.4, z], s: [s * 1.4, s * 0.6, s], ol: 0.15 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.09, bob: 0.06 });
    arms[0].rotation.z = Math.sin(t * (moving ? 6 : 2.5)) * 0.25; arms[1].rotation.z = Math.sin(t * (moving ? 6 : 2.5) + 1) * 0.15;
    urch.rotation.z = -body.rotation.z * 1.5; urch.position.y = c + 0.86 + Math.abs(Math.sin(t * 3)) * (moving ? 0.04 : 0.01);
    blink(t, eyes, 3.1, 0.9);
  } };
};

B.spark_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const TEAL = '#3cc2aa', MAG = '#d24a8c', LIME = '#b0e070', YEL = '#f2c230';
  const g = blob({ ax: 0.74, ay: 0.56, az: 0.62, flat: 0.55, noise: 0.03, seed: 8 }), c = g.userData.base, at = g.userData.at;
  const skin = part(body, g, TEAL, { p: [0, c, 0], ol: 0.05 });
  // the shaggy static fur: spikes standing out all over, some magenta
  fib(60).forEach((d, i) => {
    if (d[1] < -0.45 || (d[2] > 0.5 && Math.abs(d[0]) < 0.65 && d[1] < 0.85)) return;
    const p = at(...d), m = part(body, G.cone, i % 4 === 0 ? MAG : TEAL, { p: [p.x, p.y + c, p.z], s: [0.13, 0.3 + (i % 3) * 0.08, 0.06], ol: 0.1 });
    m.lookAt(p.x * 3, (p.y + 0.15) * 3 + c, p.z * 3); m.rotateX(Math.PI / 2);
  });
  for (const [x, y, w] of [[-0.55, 0.3, 0.12], [0.5, 0.25, 0.1], [0.3, 0.75, 0.08], [-0.45, 0.65, 0.07]]) dec(body, skin, smoothShape([[x - w, y], [x, y + w * 0.8], [x + w, y + 0.01], [x + w * 0.2, y - w * 0.7]], 4), MAG, { depth: 0.01 });
  // the yellow muzzle mask with a fanged grin, angry green eyes
  const mg = new THREE.SphereGeometry(1, 36, 24), mp = mg.attributes.position;
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i), d = Math.max(0, -y); mp.setXYZ(i, x * (1 - 0.8 * d * d) * (1 + 0.15 * Math.max(0, y)), y * (1 + 0.25 * d), z * (1 + 0.5 * d) + 0.4 * d * d); }
  mg.computeVertexNormals();
  const mz = surf(skin, body, 0, 0.44);
  const muzzle = part(body, mg, YEL, { p: [0, 0.44, mz - 0.06], r: [0.15, 0, 0], s: [0.3, 0.2, 0.17], ol: 0.1 });
  grin(body, muzzle, 0, 0.42, 0.22, { up: 0.07, dn: 0.15, teeth: 'sharp', n: 6, mouth: '#3a1022', tl: 0.6 });
  const eyes = [-1, 1].map((s) => sharpEye(body, skin, s * 0.24, 0.66, s, { w: 0.18, h: 0.14, slope: 1.1, cut: 0.55, white: '#f4fff8', iris: '#2aa080', irisR: 0.66, pr: 0.3, slit: true, lx: -s * 0.25, ly: -0.15, browW: 0.06, lift: 0.012 }));
  // the lightning horns
  tube(body, [[0.12, 0.8, 0.0], [0.3, 1.15, -0.02], [0.5, 1.5, -0.08], [0.66, 1.78, -0.12]], 0.08, YEL, { r1: 0.008 });
  tube(body, [[-0.25, 0.8, 0.05], [-0.38, 1.1, 0.02], [-0.55, 1.42, -0.02]], 0.06, YEL, { r1: 0.006 });
  tube(body, [[-0.45, 0.62, 0.1], [-0.65, 0.85, 0.08], [-0.88, 1.12, 0.04]], 0.05, YEL, { r1: 0.006 });
  // little legs and a raised arm, tipped lime
  const legs = [-1, 1].map((s) => { const l = new THREE.Group(); l.position.set(s * 0.28, 0.1, 0.3); body.add(l); tube(l, [[0, 0.05, 0], [s * 0.05, -0.05, 0.1], [s * 0.1, -0.02, 0.2]], 0.06, TEAL, { r1: 0.04 }); part(l, G.ball, LIME, { p: [s * 0.1, -0.02, 0.22], s: [0.06, 0.05, 0.07], ol: 0.15 }); return l; });
  const arm = new THREE.Group(); arm.position.set(0.6, 0.5, 0); body.add(arm);
  tube(arm, [[0, 0, 0], [0.15, 0.18, 0], [0.25, 0.42, 0]], 0.07, TEAL, { r1: 0.05 });
  part(arm, G.ball, LIME, { p: [0.26, 0.46, 0], s: [0.08, 0.07, 0.07], ol: 0.15 });
  for (const k of [-1, 0, 1]) part(arm, G.cone, LIME, { p: [0.26 + k * 0.05, 0.54, 0], r: [0, 0, -k * 0.4], s: [0.025, 0.08, 0.025], ol: 0.2 });
  // crackling bolts that flash round it
  const bolt = [[0, 0], [0.08, 0.1], [0.03, 0.11], [0.1, 0.22], [-0.02, 0.09], [0.03, 0.08], [-0.04, 0]];
  const bolts = [[-0.9, 0.55, 0.1, 0.4], [0.95, 0.9, 0.0, -0.3], [-0.6, 1.2, -0.2, 0.2], [0.1, 1.25, -0.4, 0]].map(([x, y, z, rz]) => part(body, slab2(bolt, 0.03), '#ffe44a', { p: [x, y, z], r: [0, 0, rz], s: [1.3, 1.3, 1.3], ol: 0.1 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 2.2, height: 0.3, squash: 0.2 });
    body.rotation.y = Math.sin(t * 23) * 0.02;
    bolts.forEach((b, i) => { b.visible = Math.sin(t * 7 + i * 2.3) > 0.2; });
    arm.rotation.z = Math.sin(t * 4) * 0.2; legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(t * 13.8 + i * Math.PI) * 0.4 : 0; });
    blink(t, eyes, 2.9, 0.1);
  } };
};

B.jelly_tower = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the heap of jelly brothers: each a little blob with its own face, bobbing out of step
  const kids = [];
  const kid = (x, y, z, r, color, face, ry = 0) => {
    const k = new THREE.Group(); k.position.set(x, y, z); k.rotation.y = ry; body.add(k);
    const g = blob({ ax: r * 1.12, ay: r, az: r, flat: 0.65, spread: 0.1, seed: x * 7 + y });
    const m = part(k, g, color, { ol: 0.07 });
    dec(k, m, ell(r * 0.22, r * 0.12, -r * 0.45, r * 0.55, 12), '#ffffff', { lift: 0.002 });
    const e = [];
    if (face === 'grin' || face === 'fang' || face === 'sly') {
      for (const s of [-1, 1]) e.push(sharpEye(k, m, s * r * 0.32, r * 0.25, s, { w: r * 0.24, h: r * 0.2, slope: face === 'sly' ? 0.3 : 0.8, cut: face === 'sly' ? 0.1 : 0.45, pr: 0.45, lx: -s * 0.2, browW: r * 0.12 }));
      grin(k, m, 0, -r * 0.12, r * 0.55, { up: r * 0.18, dn: r * 0.36, n: face === 'fang' ? 5 : 4, teeth: face === 'fang' ? 'sharp' : 'flat' });
    } else if (face === 'dot') {
      for (const s of [-1, 1]) e.push(sharpEye(k, m, s * r * 0.3, r * 0.2, s, { w: r * 0.2, h: r * 0.25, slope: 0, cut: 2, pr: 0.55, lx: 0.1, brow: false }));
      dec(k, m, strip([[-r * 0.2, -r * 0.18], [0, -r * 0.26], [r * 0.2, -r * 0.18]], 0.016), INK, { lift: 0.002 });
    }
    kids.push([k, y, kids.length]); return { k, m, eyes: e };
  };
  const all = [
    kid(0, 0.25, -0.42, 0.28, '#5a8ac8', 'none'),
    kid(-0.58, 0.24, 0.05, 0.27, '#d8c8a0', 'dot', -0.3),
    kid(0.0, 0.26, 0.22, 0.29, '#e07a48', 'grin'),
    kid(0.58, 0.24, 0.05, 0.27, '#c84a3a', 'fang', 0.3),
    kid(-0.3, 0.68, -0.02, 0.25, '#5a8ac8', 'sly', -0.2),
    kid(0.3, 0.67, 0.0, 0.25, '#6aa860', 'fang', 0.2),
    kid(0.0, 0.62, -0.38, 0.24, '#e8c040', 'none'),
    kid(0.0, 1.06, -0.12, 0.26, '#4a4448', 'grin'),
  ];
  const eyes = all.flatMap((a) => a.eyes);
  // the top brother's samurai helmet: a dome, a flared neck guard, a gold crest
  const top = all[7].k;
  part(top, new THREE.SphereGeometry(1, 32, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), '#d87048', { p: [0, 0.1, -0.02], s: [0.29, 0.25, 0.29], ol: 0.07 });
  part(top, new THREE.CylinderGeometry(0.28, 0.38, 0.1, 32, 1, true, Math.PI * 0.35, Math.PI * 1.3), '#b85a3a', { p: [0, 0.08, -0.02], ol: 0.07 });
  part(top, G.cyl, '#e8c040', { p: [0, 0.16, 0.26], s: [0.07, 0.02, 0.07], r: [Math.PI / 2 - 0.3, 0, 0], ol: 0.2 });
  const crest = smoothShape([[0, 0], [0.06, 0.04], [0.16, 0.24], [0.2, 0.36], [0.1, 0.18], [0.02, 0.06]], 4);
  for (const s of [-1, 1]) part(top, slab2(crest.map(([x, y]) => [x * s, y]), 0.025), '#f0c840', { p: [s * 0.02, 0.2, 0.22], r: [-0.3, 0, 0], ol: 0.1 });
  // party hats on the bottom corners
  for (const [i, col, band] of [[1, '#f0c840', '#4a7ac0'], [3, '#f0c840', '#c84a3a']]) {
    const k = all[i].k;
    part(k, G.cone, col, { p: [0, 0.38, -0.02], r: [0, 0, i === 1 ? 0.3 : -0.3], s: [0.12, 0.3, 0.12], ol: 0.12 });
    part(k, G.cyl, band, { p: [0.0, 0.24, -0.02], r: [0, 0, i === 1 ? 0.3 : -0.3], s: [0.24, 0.03, 0.24], ol: 0.12 });
  }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.18, squash: 0.08 });
    for (const [k, y, i] of kids) { const b = Math.sin(t * (moving ? 6 : 2.4) + i * 1.3); k.scale.set(1 + b * 0.04, 1 - b * 0.05, 1 + b * 0.04); k.position.y = y + b * 0.015; }
    blink(t, eyes, 3.2, 0.5);
  } };
};

B.mud_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const MUD = '#9c8470', DEEP = '#7a6452';
  // a drippy trunk spreading at the base, under a great overhanging dome
  const tg = blob({ ax: 0.6, ay: 0.72, az: 0.5, flat: 0.4, spread: 0.7, noise: 0.05, seed: 9 }), tc = tg.userData.base;
  const trunk = part(body, tg, MUD, { p: [0, tc, 0.02], ol: 0.05 });
  const hg = blob({ ax: 0.8, ay: 0.48, az: 0.6, flat: 0.75, spread: 0.05, noise: 0.05, seed: 10 });
  const dome = part(body, hg, MUD, { p: [0.05, 1.1, -0.11], r: [0.1, 0, -0.06], ol: 0.05 });
  dec(body, dome, smoothShape([[-0.05, 1.5], [0.25, 1.54], [0.35, 1.46], [0.1, 1.44]], 5), DEEP, { lift: 0.002 });
  for (const [x, y, w, h] of [[-0.35, 1.38, 0.07, 0.035], [0.42, 1.22, 0.04, 0.03]]) dec(body, dome, ell(w, h, x, y, 14), '#e8dcc8', { lift: 0.002 });
  // sly half-lidded eyes in the shadow of the dome, glancing aside, and a sharp grin on the trunk
  const eyes = [-1, 1].map((s) => sharpEye(body, trunk, s * 0.23 + 0.02, 0.74, s, { w: 0.19, h: 0.075, slope: 0.5, cut: 0.3, white: '#f4f4f0', pr: 0.2, lx: 0.55, ly: -0.15, browW: 0.045, tilt: 0.1 }));
  grin(body, trunk, -0.03, 0.56, 0.36, { up: 0.15, dn: 0.11, teeth: 'sharp', n: 9, mouth: '#3a2620', tl: 0.55, inside: '#f2f2ee' });
  // drips hanging off the rim and the trunk
  const drips = [[-0.72, 0.95, 0.1], [0.74, 1.0, -0.05], [-0.45, 0.88, 0.35], [0.5, 0.88, 0.3], [0.2, 0.45, 0.48]].map(([x, y, z], i) => {
    const d = new THREE.Group(); d.position.set(x, y, z); body.add(d);
    part(d, G.ball, MUD, { p: [0, -0.06, 0], s: [0.045, 0.1, 0.045], ol: 0.15 });
    part(d, G.ball, MUD, { p: [0, -0.15, 0], s: [0.04, 0.04, 0.04], ol: 0.15 });
    return d;
  });
  for (const [x, z, s] of [[-0.75, 0.35, 0.09], [0.8, 0.25, 0.08], [0.55, -0.6, 0.07]]) part(root, G.ballLo, DEEP, { p: [x, 0.02, z], s: [s * 1.6, s * 0.3, s], ol: 0.15 });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.3, roll: 0.07, bob: 0.03 });
    const s = Math.sin(t * Math.PI * 1.3); body.scale.set(1 + s * 0.03, 1 - s * 0.03, 1 + s * 0.03);
    drips.forEach((d, i) => { d.scale.y = 1 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7)); });
    for (const e of eyes) e.scale.y = ((t + 0.6) % 4.2) < 0.18 ? 0.15 : 1;
  } };
};

B.cloud_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const WHITE = '#eef3f1', SHADE = '#8ec6c2', PINK = '#dc8a96';
  const fly = new THREE.Group(); fly.position.y = 0.22; body.add(fly);
  // a big puff with the face, surrounded by smaller puffs; teal shade under them, pink at the edges
  const core = part(fly, G.ball, WHITE, { p: [0, 0.68, 0], s: [0.58, 0.52, 0.52], ol: 0.05 });
  const puffs = [[-0.5, 0.45, 0.05, 0.3, WHITE], [0.55, 0.5, -0.05, 0.33, WHITE], [0.3, 1.0, -0.1, 0.32, WHITE], [-0.32, 1.0, -0.05, 0.3, WHITE], [0.0, 0.25, 0.05, 0.3, SHADE], [-0.35, 0.28, -0.2, 0.26, SHADE], [0.42, 0.25, -0.15, 0.27, SHADE], [0.0, 0.72, -0.4, 0.42, WHITE], [0.72, 0.75, -0.2, 0.24, WHITE], [-0.7, 0.7, -0.15, 0.22, WHITE]].map(([x, y, z, r, col], i) => [part(fly, G.ball, col, { p: [x, y, z], s: [r, r * 0.9, r], ol: 0.07 }), r, i]);
  for (const s of [-1, 1]) dec(fly, core, rot2(ell(0.2, 0.13, s * 0.22, 0.71), s * 0.25, s * 0.22, 0.71), '#3a7c7a', { lift: 0.002 });
  const eyes = [-1, 1].map((s) => sharpEye(fly, core, s * 0.22, 0.71, s, { w: 0.15, h: 0.1, slope: 1.1, cut: 0.5, white: '#efe6dc', iris: '#22c8b0', irisR: 0.8, pupil: '#0c3a36', pr: 0.28, lx: -s * 0.15, ly: -0.1, browW: 0.06, lift: 0.008 }));
  grin(fly, core, -0.02, 0.5, 0.3, { up: 0.11, dn: 0.07, teeth: 'sharp', n: 9, mouth: '#3a2a30', tl: 0.6 });
  // pink tufts on top and wind wisps curling off behind
  for (const s of [-1, 1]) part(fly, G.cone, PINK, { p: [s * 0.32, 1.25, 0.05], r: [-0.2, 0, -s * 0.5], s: [0.06, 0.18, 0.05], ol: 0.15 });
  for (const [x, y, rz] of [[-0.9, 0.62, 1.9], [0.92, 0.7, -1.9], [-0.62, 0.22, 2.5], [0.66, 0.2, -2.5]]) part(fly, G.cone, PINK, { p: [x, y, -0.1], r: [0, 0, rz], s: [0.05, 0.16, 0.04], ol: 0.15 });
  const wisps = [[1, 1.1, '#a8d8d4'], [-1, 0.95, WHITE], [1, 0.4, SHADE]].map(([s, y, col], i) => {
    const w = new THREE.Group(); w.position.set(s * 0.45, y, -0.35); fly.add(w);
    tube(w, [[0, 0, 0], [s * 0.25, 0.12, -0.15], [s * 0.5, 0.1, -0.2], [s * 0.6, 0.25, -0.1]], 0.07, col, { r1: 0.012 });
    return w;
  });
  return { root, update(t, moving) {
    fly.position.y = 0.22 + Math.sin(t * 1.8) * 0.08; fly.rotation.z = moving ? Math.sin(t * 3) * 0.08 : Math.sin(t * 1.2) * 0.03;
    fly.position.x = moving ? Math.sin(t * 1.5) * 0.05 : 0;
    for (const [m, r, i] of puffs) { const k = r * (1 + 0.06 * Math.sin(t * 2.5 + i)); m.scale.set(k, k * 0.9, k); }
    wisps.forEach((w, i) => { w.rotation.y = Math.sin(t * 2 + i) * 0.3; });
    blink(t, eyes, 3.5, 0.9);
  } };
};

B.bubble_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BLUE = '#5cb8d4';
  const fly = new THREE.Group(); body.add(fly);
  // a round bubble head with rainbow bands, its tail of colours curling down to two drips
  const hg = blob({ ax: 0.52, ay: 0.48, az: 0.48, flat: 1, spread: 0, noise: 0.01 });
  const head = part(fly, hg, BLUE, { p: [-0.05, 1.08, 0], ol: 0.05 });
  dec(fly, head, smoothShape([[-0.5, 1.2], [-0.2, 1.42], [0.2, 1.4], [0.38, 1.22], [0.1, 1.3], [-0.25, 1.28]], 6), '#d86a9a');
  dec(fly, head, smoothShape([[-0.48, 1.12], [-0.25, 1.26], [0.1, 1.28], [0.3, 1.12], [0.05, 1.18], [-0.3, 1.14]], 6), '#9a6ad0', { lift: 0.006 });
  dec(fly, head, ell(0.32, 0.22, -0.05, 0.92, 28), '#9ab4c8', { lift: 0.006 });
  for (const [x, y, w, h] of [[-0.38, 1.38, 0.09, 0.05], [0.25, 1.45, 0.05, 0.03]]) dec(fly, head, ell(w, h, x, y, 14), '#ffffff', { lift: 0.012 });
  const eyes = [[-0.23, 1.09, -1], [0.13, 1.11, 1]].map(([x, y, s]) => sharpEye(fly, head, x, y, s, { w: 0.115, h: 0.14, slope: 0, cut: 2, white: '#ffffff', iris: '#2a6a7c', irisR: 0.74, pupil: '#10303e', pr: 0.42, lx: 0.12, ly: -0.12, brow: false, lift: 0.012, gl: 0.26, gx: -0.12, gy: 0.38 }));
  grin(fly, head, -0.04, 0.94, 0.25, { up: 0.1, dn: 0.12, n: 6, lift: 0.012 });
  const tail = new THREE.Group(); tail.position.set(0.15, 0.75, 0); fly.add(tail);
  [[0.05, 0, 0.36, '#56b8c8'], [0.2, -0.2, 0.31, '#5cc890'], [0.26, -0.4, 0.25, '#a8d060'], [0.2, -0.56, 0.18, '#f0c84a'], [0.08, -0.65, 0.12, '#f0904a']].forEach(([x, y, r, col]) => part(tail, G.ball, col, { p: [x, y, -0.05], s: [r, r, r * 0.9], ol: 0.07 }));
  const feet = [[-0.08, -0.7, 0.05, '#5cc8a8'], [0.12, -0.7, -0.05, '#f0804a']].map(([x, y, r, col]) => { tube(tail, [[x * 0.5 + 0.05, y + 0.1, 0], [x, y - 0.02, 0.02]], 0.03, col, { r1: 0.025 }); return part(tail, G.ball, col, { p: [x, y - 0.04, 0.02], s: [0.05, 0.04, 0.05], ol: 0.15 }); });
  // little bubbles clinging and drifting
  const bub = [[0.42, 1.2, 0.25, 0.08], [-0.55, 0.85, 0.2, 0.07], [0.5, 0.6, 0.1, 0.05]].map(([x, y, z, r], i) => {
    const b = part(root, G.ball, '#d4eef6', { p: [x, y, z], s: [r, r, r], ol: 0.15 });
    part(b, G.ballLo, '#ffffff', { p: [-0.35, 0.4, 0.6], s: [0.3, 0.3, 0.2], ol: 0, unlit: true });
    return [b, x, y, z, i];
  });
  return { root, update(t, moving) {
    fly.position.y = (moving ? Math.abs(Math.sin(t * 3)) * 0.1 : 0) + Math.sin(t * 1.6) * 0.04;
    fly.rotation.z = Math.sin(t * 1.4) * 0.06;
    tail.rotation.z = Math.sin(t * 2.2) * 0.12;
    const sq = Math.sin(t * 2.4) * 0.03; head.scale.set(1 + sq, 1 - sq, 1 + sq);
    for (const [b, x, y, z, i] of bub) { b.position.set(x + Math.sin(t + i) * 0.05, y + Math.sin(t * 1.3 + i * 2) * 0.08, z); }
    blink(t, eyes, 3.4, 0.3);
  } };
};

export default B;
