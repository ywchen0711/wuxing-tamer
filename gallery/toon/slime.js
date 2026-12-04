// The slime family in cartoon 3D (filled in from the paintings).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from '../toonkit.js';

// ---- helpers shared by the slimes ----
// the same three-tone ramp as the kit, for bodies coloured per vertex (patches, cracks, rainbow sheen)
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
// colour every vertex: fn(x, y, z, nx, ny, nz, color)
function paint(g, fn) {
  const pa = g.attributes.position, no = g.attributes.normal, a = new Float32Array(pa.count * 3), c = new THREE.Color();
  for (let i = 0; i < pa.count; i++) {
    fn(pa.getX(i), pa.getY(i), pa.getZ(i), no.getX(i), no.getY(i), no.getZ(i), c);
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// a jelly blob standing on y=0, h tall; it spreads at the bottom (flare) and can have a drippy hem (drip)
function blob(B) {
  const { rx, h, rz, flare = 0.25, wob = 0.04, top = 0.65, drip = 0, seg = 72 } = B;
  const g = new THREE.SphereGeometry(1, seg, Math.round(seg * 0.6)), pa = g.attributes.position, v = new THREE.Vector3(), lo = 1 - top;
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const y = v.y, ang = Math.atan2(v.z, v.x);
    const sp = (1 + flare * Math.max(0, -y) + wob * Math.sin(v.x * 5) * Math.cos(v.z * 4) * (1 - Math.abs(y))) * (1 + drip * Math.sin(ang * 7) * Math.max(0, -y - 0.2));
    pa.setXYZ(i, v.x * rx * sp, (y > 0 ? y * top : y * lo) * h + lo * h, v.z * rz * sp);
  }
  g.computeVertexNormals(); return g;
}
// where the blob's front surface is at (x, y)
function surfZ(B, x, y) {
  const { rx, h, rz, flare = 0.25, top = 0.65 } = B, lo = 1 - top;
  const yn = y >= lo * h ? (y - lo * h) / (top * h) : (y - lo * h) / (lo * h);
  const sp = 1 + flare * Math.max(0, -yn), c2 = Math.max(0, 1 - yn * yn), xn = x / (rx * sp);
  return rz * sp * Math.sqrt(Math.max(0, c2 - xn * xn));
}
// a group sitting on the blob's front at (x, y), turned to face out along the surface (found by a ray onto B.mesh)
const _ray = new THREE.Raycaster();
function onSurf(parent, B, x, y, push = 0.01) {
  const g = new THREE.Group(); parent.add(g);
  let p, n;
  if (B.mesh) {
    B.mesh.updateMatrixWorld(true);
    _ray.set(new THREE.Vector3(x, y, 9).add(B.mesh.position), new THREE.Vector3(0, 0, -1));
    const hit = _ray.intersectObject(B.mesh, false)[0];
    if (hit) { p = hit.point.sub(B.mesh.position); n = hit.face.normal.clone(); }
  }
  if (!p) {
    const z = surfZ(B, x, y), e = 0.02;
    const dx = (surfZ(B, x + e, y) - surfZ(B, x - e, y)) / (2 * e), dy = (surfZ(B, x, y + e) - surfZ(B, x, y - e)) / (2 * e);
    p = new THREE.Vector3(x, y, z); n = new THREE.Vector3(-dx, -dy, 1).normalize();
  }
  g.position.copy(p).addScaledVector(n, push);
  g.lookAt(g.position.clone().add(n));
  return g;
}
// white shine marks
const shine = (parent, B, x, y, sx, sy, color = '#ffffff') => { const g = onSurf(parent, B, x, y, 0); part(g, G.ballLo, color, { s: [sx, sy, 0.02], ol: 0, unlit: true }); return g; };
// an oval eye: outlined white (or coloured) oval, an iris, a pupil, a glint
function ovalEye(parent, w, h, { white = '#ffffff', iris, irisLo, pupil = INK, pr = 0.55, ol = 0.3, glint = true } = {}) {
  const g = new THREE.Group(); parent.add(g);
  part(g, G.ballLo, white, { s: [w, h, 0.03], ol, unlit: true });
  if (iris) part(g, G.ballLo, iris, { p: [0, -h * 0.1, 0.012], s: [w * 0.85, h * 0.8, 0.02], ol: 0, unlit: true });
  if (irisLo) part(g, G.ballLo, irisLo, { p: [0, -h * 0.4, 0.02], s: [w * 0.6, h * 0.35, 0.02], ol: 0, unlit: true });
  if (pupil) part(g, G.ballLo, pupil, { p: [0, -h * 0.05, 0.025], s: [w * pr, h * pr, 0.02], ol: 0, unlit: true });
  if (glint) part(g, G.ballLo, '#ffffff', { p: [-w * 0.25, h * 0.35, 0.035], s: [w * 0.3, w * 0.3, 0.01], ol: 0, unlit: true });
  return g;
}
// a flame: two crossed flat tongues of fire with a curled tip, a bright heart on each face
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
// a thin ink line through points (zigzag mouths)
function inkLine(parent, pts, r = 0.014, color = INK) {
  const path = new THREE.CurvePath();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i]), new THREE.Vector3(...pts[i + 1])));
  const m = new THREE.Mesh(new THREE.TubeGeometry(path, pts.length * 6, r, 6), flat(color)); parent.add(m); return m;
}
// a ground puddle
const puddle = (parent, rx, rz, color, y = 0.012) => part(parent, G.cyl, color, { p: [0, y, 0], s: [rx, 0.02, rz], ol: 0.05 });
const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();

const S = {};

S.ember_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.82, h: 1.08, rz: 0.72, flare: 0.32, drip: 0.08 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    mixC(c, '#f39a68', '#e2562a', (y - 0.12) / 0.3);
    if (y > 0.85 && nz < 0.6) mixC(c, '#e2562a', '#c9401f', (y - 0.85) / 0.2);
  }));
  for (const [x, y, sx, sy] of [[-0.55, 0.78, 0.09, 0.17], [-0.42, 0.98, 0.08, 0.05], [0.62, 0.62, 0.05, 0.1], [-0.2, 0.25, 0.14, 0.05]]) shine(body, B, x, y, sx, sy);
  const eyes = [-1, 1].map((s) => {
    const g = onSurf(body, B, s * 0.28, 0.66);
    const e = ovalEye(g, 0.1, 0.16, { white: '#fff4ec', iris: null, pupil: null, glint: false });
    part(e, G.ballLo, '#f6c4a2', { p: [s * 0.015, -0.06, 0.02], s: [0.06, 0.06, 0.01], ol: 0, unlit: true });
    return e;
  });
  const m = onSurf(body, B, 0, 0.5);
  for (const s of [-1, 1]) arc(m, 0.035, 0.011, Math.PI, { p: [s * 0.035, 0.02, 0.01], rz: Math.PI });
  for (const s of [-1, 1]) { const ck = onSurf(body, B, s * 0.42, 0.5); for (const [dx, dy] of [[-0.03, 0], [0.02, 0.015], [0.03, -0.02]]) part(ck, G.ballLo, '#f5c04a', { p: [dx, dy, 0], s: [0.014, 0.014, 0.01], ol: 0, unlit: true }); }
  // the glowing ember on its head
  const core = new THREE.Group(); core.position.set(0, 1.25, 0); body.add(core);
  part(core, G.ball, '#c8401c', { s: [0.27, 0.24, 0.25], ol: 0.06 });
  part(core, G.ball, '#f7a62a', { p: [0, -0.02, 0.07], s: [0.22, 0.19, 0.2], ol: 0 });
  part(core, G.ball, '#ffd75a', { p: [0, -0.04, 0.12], s: [0.14, 0.11, 0.15], ol: 0, unlit: true });
  part(core, G.ballLo, '#ffffff', { p: [-0.1, 0.12, 0.15], s: [0.06, 0.035, 0.03], ol: 0, unlit: true });
  // little flames dancing round it, and a wisp drifting off
  const flames = [[-0.36, 1.0, 0.1, 0.13], [0.38, 0.98, 0.05, 0.11], [0.12, 1.05, -0.3, 0.12], [-0.2, 1.02, -0.3, 0.1]].map(([x, y, z, s]) => flame(body, [x, y, z], s));
  const wisp = flame(body, [-0.98, 1.1, 0.1], 0.3, '#c25838', '#e8865a'); wisp.rotation.z = 0.3;
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.5, height: 0.35 });
    flames.forEach((f, i) => { const k = 1 + 0.25 * Math.sin(t * 12 + i * 2.1); f.scale.set(0.3 * (2 - k), 0.3 * k, 0.3); f.rotation.z = Math.sin(t * 6 + i) * 0.2; });
    core.scale.setScalar(1 + 0.05 * Math.sin(t * 4));
    wisp.position.y = 1.1 + Math.sin(t * 1.7) * 0.1; wisp.rotation.z = 0.3 + Math.sin(t * 3) * 0.25;
    blink(t, eyes, 3.3);
  } };
};

S.dew_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.85, h: 1.02, rz: 0.72, flare: 0.3 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    const d = Math.sqrt((x / 0.66) ** 2 + ((y - 0.55) / 0.46) ** 2);
    if (z > 0.1) mixC(c, '#ee8cb6', '#5ccad6', (d - 0.8) / 0.25); else c.set('#5ccad6');
    if (y < 0.12) mixC(c, c.getHex(), '#e88ab8', 0.35);
    if (y > 0.9 && Math.abs(x) < 0.4) mixC(c, c.getHex(), '#f2d48a', 0.6);
  }));
  // the tail lobe and its droplet stalk at the back right
  const LB = { rx: 0.42, h: 0.62, rz: 0.4, flare: 0.2 };
  vpart(body, paint(blob(LB), (x, y, z, nx, ny, nz, c) => mixC(c, '#5ccad6', '#e88ab8', (nz + 0.2) * (y < 0.4 ? 1.2 : 0.4))), { p: [0.68, 0, -0.35] });
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.75, 0.5, -0.4], [0.82, 0.8, -0.42], [0.95, 0.98, -0.45]].map((a) => new THREE.Vector3(...a))), 16, 0.07, 10), toon('#5ccad6'));
  outline(stalk, 0.02); body.add(stalk);
  const drop = part(body, G.ball, '#7ed8e0', { p: [0.97, 1.08, -0.45], s: [0.11, 0.13, 0.11], ol: 0.2 });
  for (const [x, y, sx, sy] of [[-0.5, 0.86, 0.12, 0.06], [-0.2, 1.0, 0.1, 0.04], [0.45, 0.88, 0.05, 0.05], [-0.62, 0.45, 0.04, 0.1]]) shine(body, B, x, y, sx, sy);
  shine(body, B, 0, 0.18, 0.2, 0.04, '#f4c0d8');
  const eyes = [-1, 1].map((s) => ovalEye(onSurf(body, B, s * 0.2, 0.62), 0.075, 0.15, { white: '#2a86c4', iris: null, irisLo: '#5fd2e6', pupil: null, ol: 0.3 }));
  for (const s of [-1, 1]) part(onSurf(body, B, s * 0.4, 0.5), G.ballLo, '#e0508a', { s: [0.07, 0.055, 0.01], ol: 0, unlit: true });
  // bubbles drifting up around it
  const bubbles = [];
  for (let i = 0; i < 5; i++) bubbles.push(part(root, G.ballLo, '#aeeaf0', { s: [0.05, 0.05, 0.05], ol: 0.3 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.3 });
    bubbles.forEach((b, i) => {
      const ph = (t * 0.35 + i / 5) % 1, a = i * 1.3 + t * 0.4;
      b.position.set(Math.cos(a) * 0.95, 0.2 + ph * 1.4, Math.sin(a) * 0.7 + 0.15);
      b.scale.setScalar(0.03 + 0.04 * Math.sin(ph * Math.PI));
    });
    drop.position.y = 1.08 + Math.sin(t * 3) * 0.03;
    blink(t, eyes, 3.5, 0.4);
  } };
};

S.moss_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.92, h: 1.0, rz: 0.78, flare: 0.3, wob: 0.06 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    mixC(c, '#9cbc5e', '#b8cc72', (y - 0.2) / 0.6);
    const n = Math.sin(x * 3.2 + 1.3) * Math.cos(z * 2.7 - 0.5) + Math.sin(y * 5 + x * 2) * 0.6 + x * 0.9 - z * 0.3;
    if (n > 0.75 || (y > 0.8 && Math.sin(x * 6 + z * 3) > 0.1)) c.set('#8a6a3c');
    else if (n > 0.6) c.set('#a8a24a');
  }));
  // moss spots and tiny white flowers
  for (const [x, y, r] of [[0.12, 0.72, 0.13], [-0.55, 0.88, 0.06], [0.68, 0.48, 0.07]]) part(onSurf(body, B, x, y, 0.005), G.ballLo, '#8e9a3c', { s: [r, r, 0.025], ol: 0.3 });
  for (const [x, y] of [[0.42, 0.25], [0.62, 0.32], [-0.7, 0.3]]) {
    const f = onSurf(body, B, x, y, 0.01);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; part(f, G.ballLo, '#ffffff', { p: [Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0], s: [0.028, 0.028, 0.012], ol: 0.3 }); }
    part(f, G.ballLo, '#e8c95a', { p: [0, 0, 0.012], s: [0.018, 0.018, 0.01], ol: 0, unlit: true });
  }
  shine(body, B, -0.6, 0.62, 0.05, 0.16); shine(body, B, -0.35, 0.92, 0.1, 0.04);
  const eyes = [-1, 1].map((s) => ovalEye(onSurf(body, B, s * 0.36, 0.5), 0.1, 0.12, { white: '#5a2c1c', pupil: null, irisLo: '#8a4a32', ol: 0.3 }));
  for (const s of [-1, 1]) part(onSurf(body, B, s * 0.48, 0.38), G.ballLo, '#f0a8a0', { s: [0.07, 0.04, 0.01], ol: 0, unlit: true });
  // the leafy sprout on its head
  const sprout = new THREE.Group(); sprout.position.set(-0.05, 0.98, 0); body.add(sprout);
  const leafPts = smoothShape([[0, 0], [0.12, 0.08], [0.2, 0.22], [0.16, 0.36], [0, 0.42], [-0.16, 0.36], [-0.2, 0.22], [-0.12, 0.08]], 6);
  const leafG = slab(leafPts, 0.03);
  for (let [a, tilt, s] of [[0.3, 0.9, 1], [2.1, 0.8, 1.1], [3.6, 0.9, 0.9], [5.0, 0.7, 1.05], [1.2, 0.3, 0.8]]) {
    const l = new THREE.Group(); l.rotation.set(0, a, 0); sprout.add(l);
    s *= 1.5;
    part(l, leafG, '#c2d89a', { r: [tilt, 0, 0], s: [s, s, s], ol: 0.05 });
    part(l, G.cyl, '#6e9a48', { p: [0, Math.cos(tilt) * 0.2 * s, Math.sin(tilt) * 0.2 * s + 0.03], r: [tilt, 0, 0], s: [0.01, 0.36 * s, 0.01], ol: 0, unlit: true });
  }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.28 });
    sprout.rotation.z = Math.sin(t * 4) * (moving ? 0.15 : 0.05); sprout.rotation.y = Math.sin(t * 0.8) * 0.2;
    blink(t, eyes, 3.6, 1.1);
  } };
};

S.mud_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 1.05, h: 0.78, rz: 0.8, flare: 0.3, wob: 0.07, top: 0.6, drip: 0.06 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    mixC(c, '#7c5a4e', '#94766a', (y - 0.1) / 0.4);
    const cap = y - z * 0.25 - x * 0.2 - 0.6 + 0.04 * Math.sin(x * 9);
    if (cap > 0) mixC(c, '#d8a860', '#c08a48', cap * 3);
  }));
  puddle(root, 1.15, 0.9, '#7a5a4e');
  shine(body, B, -0.72, 0.36, 0.04, 0.03); shine(body, B, -0.45, 0.72, 0.1, 0.03, '#f4e4c4');
  // sleepy half-shut eyes
  const eyes = [-1, 1].map((s) => {
    const g = onSurf(body, B, s * 0.32, 0.4); g.rotateZ(s * -0.12);
    return part(g, G.cap, INK, { r: [0, 0, Math.PI / 2], s: [0.055, 0.16, 0.02], ol: 0, unlit: true });
  });
  // pebbles stuck in the mud
  for (const [x, y, z, s] of [[0.78, 0.3, 0.35, 0.07], [-0.4, 0.66, -0.3, 0.06], [0.2, 0.15, 0.78, 0.05], [0.5, 0.55, -0.45, 0.08]]) part(body, G.ballLo, '#a39a92', { p: [x, y, z], s: [s * 1.2, s, s], ol: 0.2 });
  // drips left on the ground behind it
  for (const [x, z, s] of [[0.5, -0.9, 0.09], [-0.3, -1.15, 0.075], [0.1, -1.45, 0.06]]) part(root, G.ballLo, '#7c5a4e', { p: [x, 0.02, z], s: [s, 0.03, s], ol: 0.2 });
  return { root, update(t, moving) {
    // it oozes: a slow stretch forward and back
    const s = moving ? Math.sin(t * 4) : Math.sin(t * 1.5) * 0.3;
    body.scale.set(1 - 0.05 * s, 1 - 0.06 * s, 1 + 0.1 * s); body.position.z = moving ? s * 0.05 : 0;
    for (const e of eyes) e.scale.x = ((t % 5) < 0.6 ? 0.3 : 1) * 0.055;
  } };
};

S.iron_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.88, h: 0.95, rz: 0.74, flare: 0.3, drip: 0.05 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => { mixC(c, '#c6cad8', '#6f7d94', (nz > 0.2 ? 0 : 0.8) + (y - 0.3) / 0.2); }));
  shine(body, B, -0.7, 0.28, 0.04, 0.06);
  // the iron helmet: a dome with ribs, a riveted band, round ear guards
  const helm = new THREE.Group(); helm.position.set(0, 0.55, -0.02); body.add(helm);
  const dome = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const HS = [0.93, 0.6, 0.83];
  part(helm, dome, '#b9c4ce', { s: HS, ol: 0.05 });
  for (const a of [-0.55, 0, 0.55]) {
    const rib = new THREE.Group(); rib.scale.set(...HS); helm.add(rib);
    const m = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.07, 8, 32, Math.PI), toon(a === 0 ? '#dccb8e' : '#d6c486'));
    m.rotation.order = 'ZYX'; m.rotation.set(0, Math.PI / 2, a); m.scale.set(1, 1, 2.2); outline(m, 0.022); rib.add(m);
  }
  part(helm, new THREE.CylinderGeometry(1, 1, 1, 40, 1, true), '#9aa6b2', { p: [0, 0.03, 0], s: [0.96, 0.12, 0.86], ol: 0.05 });
  part(helm, new THREE.CylinderGeometry(1, 1, 1, 40), '#9aa6b2', { p: [0, 0.03, 0], s: [0.955, 0.11, 0.855], ol: 0 });
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.32; part(helm, G.ballLo, '#4a525e', { p: [Math.sin(a) * 0.97, 0.04, Math.cos(a) * 0.87], s: [0.04, 0.04, 0.03], ol: 0.3 }); }
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.45; part(helm, G.ballLo, '#59626e', { p: [Math.sin(a) * 0.8, 0.3, Math.cos(a) * 0.71], s: [0.045, 0.045, 0.03], ol: 0.3 }); }
  for (const s of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(s * 0.9, -0.02, 0.22); ear.rotation.order = 'YXZ'; ear.rotation.set(0, s * -0.6, s * -Math.PI / 2); helm.add(ear);
    part(ear, G.cyl, '#d9c486', { s: [0.2, 0.08, 0.2], ol: 0.1 });
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; part(ear, G.cyl, '#6e5a30', { p: [Math.cos(a) * 0.1, s * 0.04, Math.sin(a) * 0.1], s: [0.035, 0.02, 0.035], ol: 0 }); }
  }
  // brave yellow eyes under the brim, with heavy brows
  const eyes = [-1, 1].map((s) => {
    const g = onSurf(body, B, s * 0.27, 0.36, 0.0);
    const e = ovalEye(g, 0.12, 0.1, { white: '#f2cc48', pupil: INK, pr: 0.45, ol: 0.3 });
    part(g, G.cap, INK, { p: [s * 0.02, 0.1, 0.03], r: [0, 0, Math.PI / 2 + s * 0.35], s: [0.03, 0.12, 0.02], ol: 0, unlit: true });
    return e;
  });
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2.4, roll: 0.1, bob: 0.08 });
    helm.rotation.z = moving ? Math.sin(t * Math.PI * 2.4 + 0.6) * 0.06 : 0;
    helm.position.y = 0.55 + (moving ? Math.abs(Math.sin(t * Math.PI * 2.4 + 0.6)) * 0.03 : 0);
    blink(t, eyes, 3.8, 0.2);
  } };
};

S.magma_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.95, h: 1.15, rz: 0.84, flare: 0.35, wob: 0.06, drip: 0.08, top: 0.7, seg: 128 };
  // the rock crust: cells split by glowing cracks; molten below and over the face
  const seeds = []; for (let i = 0; i < 46; i++) { const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u); seeds.push(new THREE.Vector3(Math.cos(a) * r, u, Math.sin(a) * r)); }
  const g = blob(B), v = new THREE.Vector3();
  paint(g, (x, y, z, nx, ny, nz, c) => {
    const molten = y < 0.34 + 0.06 * Math.sin(x * 7 + z * 3) || (z > 0.35 && y < 0.72 - 0.4 * x && x < 0.5);
    if (molten) { mixC(c, '#f8c63a', '#ec7a1e', (y - 0.05) / 0.5); return; }
    v.set(x / 0.95, (y - 0.4) / 0.65, z / 0.84).normalize();
    let d1 = 9, d2 = 9; for (const s of seeds) { const d = v.distanceTo(s); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    if (d2 - d1 < 0.05) c.set('#f6a62c'); else mixC(c, '#6a2a1a', '#4a1c14', (d1 - 0.1) / 0.25);
  });
  B.mesh = vpart(body, g);
  puddle(root, 1.08, 0.92, '#e8861e');
  // grumpy shut eyes and a sulky mouth on the molten face
  for (const s of [-1, 1]) {
    const f = onSurf(body, B, -0.12 + s * 0.24, 0.4);
    arc(f, 0.08, 0.016, Math.PI * 0.8, { p: [0, 0.02, 0], rz: Math.PI + 0.1 * Math.PI });
    part(f, G.cap, '#5a1c10', { p: [s * -0.01, 0.13, 0], r: [0, 0, Math.PI / 2 - s * 0.3], s: [0.022, 0.1, 0.01], ol: 0, unlit: true });
  }
  arc(onSurf(body, B, -0.12, 0.27), 0.05, 0.012, Math.PI, { p: [0, 0, 0] });
  // flames beside it and smoke rising
  const flames = [[-1.0, 0.75, 0.15, 0.17], [1.05, 0.6, 0.0, 0.15]].map(([x, y, z, s]) => flame(root, [x, y, z], s * 1.6, '#d8501c', '#f8b030'));
  const smoke = []; for (let i = 0; i < 4; i++) smoke.push(part(root, G.ballLo, '#b4aeb0', { s: [0.1, 0.1, 0.1], ol: 0.2 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.4, roll: 0.07, bob: 0.05 });
    flames.forEach((f, i) => { const k = 1 + 0.25 * Math.sin(t * 10 + i * 2); f.scale.set(0.4 * (2 - k), 0.4 * k, 0.4); f.position.y = (i ? 0.6 : 0.75) + Math.sin(t * 2 + i) * 0.08; });
    smoke.forEach((m, i) => { const ph = (t * 0.3 + i / 4) % 1; m.position.set(0.25 + Math.sin(ph * 5 + i) * 0.12, 1.1 + ph * 1.0, -0.2); m.scale.setScalar(0.04 + ph * 0.08); });
  } };
};

S.frost_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.98, h: 0.92, rz: 0.78, flare: 0.36, drip: 0.08 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    const k = 0.5 + 0.5 * Math.sin(x * 2.6 - y * 2.2 + z * 1.5 + 0.8);
    mixC(c, '#eab4d6', '#92d2ee', k * k);
    if (y < 0.16) mixC(c, c.getHex(), '#bfeef6', (0.16 - y) * 6);
  }));
  for (const [x, y, sx, sy] of [[-0.6, 0.66, 0.06, 0.13], [-0.25, 0.84, 0.16, 0.04], [0.15, 0.88, 0.06, 0.03]]) shine(body, B, x, y, sx, sy);
  // ice crystals growing on its head and back
  const OCT = new THREE.OctahedronGeometry(1, 0);
  for (const [x, y, z, s, rz] of [[-0.15, 0.92, 0.08, 0.13, 0.3], [0.05, 0.98, 0.0, 0.17, -0.1], [0.18, 0.9, -0.08, 0.11, -0.5], [-0.3, 0.72, -0.5, 0.12, 0.6], [0.35, 0.7, -0.52, 0.14, -0.4], [0.0, 0.62, -0.68, 0.11, 0.1]]) part(body, OCT, '#a6e4f4', { p: [x, y, z], r: [rz * 0.5, rz, rz], s: [s * 0.6, s * 1.3, s * 0.6], ol: 0.1 });
  part(body, G.ballLo, '#ffffff', { p: [0.0, 0.88, 0.1], s: [0.18, 0.06, 0.15], ol: 0.1 });
  const eyes = [-1, 1].map((s) => ovalEye(onSurf(body, B, s * 0.26, 0.46), 0.07, 0.14, { white: '#3a6ec0', iris: null, irisLo: '#5ad0e6', pupil: null, ol: 0.3 }));
  for (const s of [-1, 1]) part(onSurf(body, B, s * 0.42, 0.36), G.ballLo, '#f0a0c8', { s: [0.05, 0.03, 0.01], ol: 0, unlit: true });
  // sparkles and frosty breath
  const starG = slab(smoothShape([[0, 0.1], [0.025, 0.025], [0.1, 0], [0.025, -0.025], [0, -0.1], [-0.025, -0.025], [-0.1, 0], [-0.025, 0.025]], 2), 0.01);
  const stars = [[0.62, 0.42, 0.62], [0.78, 0.6, 0.3], [-0.85, 0.95, 0.2], [0.55, 1.1, 0.0]].map(([x, y, z]) => part(root, starG, '#ffffff', { p: [x, y, z], ol: 0, unlit: true }));
  const puffs = []; for (let i = 0; i < 3; i++) puffs.push(part(root, G.ballLo, '#e8f6fb', { s: [0.05, 0.05, 0.05], ol: 0.2 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.28 });
    stars.forEach((m, i) => { const k = Math.max(0, Math.sin(t * 3 + i * 1.7)); m.scale.setScalar(0.3 + k); m.rotation.z = t + i; });
    puffs.forEach((m, i) => { const ph = (t * 0.6 + i / 3) % 1; m.visible = ph < 0.8; m.position.set(Math.sin(i * 2 + t) * 0.05, body.position.y + 0.32 + ph * 0.15, 0.8 + ph * 0.6); m.scale.setScalar(0.02 + ph * 0.06); });
    blink(t, eyes, 3.4, 0.9);
  } };
};

S.gold_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.8, h: 1.22, rz: 0.74, flare: 0.12, top: 0.58 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    mixC(c, '#c9952e', '#eec64e', (y - 0.05) / 0.5);
    const sp = Math.sin(x * 11 + 1) * Math.sin(y * 9) * Math.sin(z * 10 + 2);
    if (sp > 0.55 && y < 0.7) c.set('#8fd0c2'); else if (sp < -0.6) c.set('#d6a63a');
  }));
  shine(body, B, 0.42, 0.95, 0.14, 0.14, '#eeeadc'); shine(body, B, -0.5, 0.95, 0.04, 0.08); shine(body, B, -0.25, 1.1, 0.06, 0.03);
  const eyes = [-1, 1].map((s) => ovalEye(onSurf(body, B, s * 0.2, 0.82), 0.065, 0.13, { white: INK, pupil: null, ol: 0 }));
  // the greedy grin, full of teeth
  const m = onSurf(body, B, 0, 0.56, 0.0);
  const grinPts = []; for (let i = 0; i <= 16; i++) { const a = Math.PI + i / 16 * Math.PI; grinPts.push([Math.cos(a) * 0.3, Math.sin(a) * 0.2 + 0.02]); }
  part(m, slab(grinPts, 0.02), '#fffaf0', { ol: 0.2 });
  part(m, G.cyl, INK, { p: [0, -0.07, 0.022], r: [0, 0, Math.PI / 2], s: [0.006, 0.5, 0.006], ol: 0, unlit: true });
  for (const x of [-0.2, -0.1, 0, 0.1, 0.2]) part(m, G.cyl, INK, { p: [x, -0.05, 0.022], r: [Math.PI / 2, 0, 0], s: [0.006, 0.01, Math.max(0.03, 0.16 - Math.abs(x) * 0.5)], ol: 0, unlit: true });
  for (const s of [-1, 1]) arc(m, 0.04, 0.01, Math.PI * 0.6, { p: [s * 0.3, 0.04, 0.01], rz: s > 0 ? Math.PI * 1.1 : Math.PI * 1.3 });
  // coins circling its head, nuggets at its sides
  const coins = new THREE.Group(); coins.position.y = 0.95; body.add(coins);
  const coinList = [];
  for (let i = 0; i < 5; i++) { const a = Math.PI * (0.1 + i * 0.2); const c = new THREE.Group(); c.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.5, 0.05); coins.add(c); coinList.push(c); const m = part(c, G.cyl, '#e8bf52', { r: [Math.PI / 2 - 0.3, 0, 0], s: [0.13, 0.04, 0.13], ol: 0.2 }); part(m, G.cyl, '#c99a34', { p: [0, 0.55, 0], s: [0.65, 0.2, 0.65], ol: 0 }); }
  const NUG = new RoundedBoxGeometry(1, 1, 1, 2, 0.15);
  for (const [x, y, z, s] of [[-0.8, 0.28, 0.3, 0.2], [0.85, 0.4, 0.2, 0.26], [0.72, 0.13, 0.5, 0.15], [-0.45, 0.09, 0.66, 0.14]]) part(body, NUG, '#e3b44a', { p: [x, y, z], r: [x, y * 3, z], s: [s, s * 0.85, s], ol: 0.1 });
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.6, height: 0.35 });
    coinList.forEach((c, i) => { c.rotation.y = t * 2 + i; c.position.z = 0.05 + Math.sin(t * 2.5 + i) * 0.04; }); coins.position.y = 0.95 + Math.sin(t * 2.5) * 0.05;
    blink(t, eyes, 3.0, 0.6);
  } };
};

S.bud_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.84, h: 0.95, rz: 0.72, flare: 0.3, drip: 0.06 };
  const pink = (x, y, z, nx, ny, nz, c) => { mixC(c, '#c8707c', '#e49aa2', (y - 0.05) / 0.4); };
  B.mesh = vpart(body, paint(blob(B), pink));
  // a little tail lobe behind on the right
  const tail = vpart(body, paint(blob({ rx: 0.32, h: 0.5, rz: 0.3, flare: 0.3 }), pink), { p: [0.72, 0, -0.25] });
  for (const [x, y, sx, sy] of [[-0.45, 0.78, 0.1, 0.06], [-0.18, 0.86, 0.06, 0.04], [0.2, 0.82, 0.04, 0.03], [-0.65, 0.5, 0.035, 0.035]]) shine(body, B, x, y, sx, sy);
  const eyes = [-1, 1].map((s) => ovalEye(onSurf(body, B, s * 0.27, 0.5), 0.035, 0.075, { white: INK, pupil: null, ol: 0, glint: false }));
  for (const s of [-1, 1]) { const ck = onSurf(body, B, s * 0.43, 0.4); part(ck, G.ballLo, '#e66a80', { s: [0.07, 0.04, 0.01], ol: 0, unlit: true }); for (const d of [-0.03, 0, 0.03]) part(ck, G.cyl, '#b84860', { p: [d, 0, 0.012], r: [0, 0, 0.5], s: [0.006, 0.05, 0.006], ol: 0, unlit: true }); }
  // the flower on its head: leaves, five cream petals, a golden heart
  const fl = new THREE.Group(); fl.position.set(-0.05, 0.9, 0.05); fl.scale.setScalar(1.7); body.add(fl);
  const leafG = slab(smoothShape([[0, 0], [0.12, 0.05], [0.22, 0.18], [0.2, 0.3], [0.05, 0.38], [-0.04, 0.2]], 6), 0.03);
  for (const [a, s] of [[-1.1, 1.1], [1.1, 1.15], [2.6, 0.9], [3.6, 1.0], [4.6, 0.9]]) { const l = new THREE.Group(); l.rotation.y = a; fl.add(l); part(l, leafG, '#7fb060', { r: [1.1, 0, 0], s: [s, s, s], ol: 0.05 }); }
  const petals = new THREE.Group(); petals.position.set(0, 0.14, 0.1); petals.rotation.x = 0.8; fl.add(petals);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; part(petals, G.ball, '#f7e8c6', { p: [Math.cos(a) * 0.12, 0.04, Math.sin(a) * 0.12], r: [0, -a, 0.35], s: [0.11, 0.05, 0.09], ol: 0.1 }); }
  part(petals, G.ball, '#f1c044', { p: [0, 0.08, 0], s: [0.07, 0.05, 0.07], ol: 0.2 });
  // two petals drifting down
  const fall = [0, 1].map(() => part(root, G.ball, '#c88a80', { s: [0.07, 0.02, 0.05], ol: 0.2 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.4, height: 0.3 });
    fl.rotation.z = Math.sin(t * 3) * 0.08; petals.rotation.y = Math.sin(t * 0.7) * 0.3;
    tail.rotation.y = Math.sin(t * 2.5) * 0.15;
    fall.forEach((m, i) => { const ph = (t * 0.25 + i * 0.5) % 1; m.position.set(0.9 + i * 0.25 + Math.sin(ph * 9 + i) * 0.1, 1.1 - ph * 1.1, 0.2 - i * 0.3); m.rotation.set(Math.sin(ph * 7) * 0.8, ph * 4, Math.cos(ph * 6) * 0.6); });
    blink(t, eyes, 3.6, 1.6);
  } };
};

S.sand_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.88, h: 1.08, rz: 0.75, flare: 0.36, drip: 0.08 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    mixC(c, '#d08a3a', '#ecc274', (y - 0.06) / 0.14);
    if (y > 0.95 && nz < 0.3) mixC(c, '#ecc274', '#c2783c', (y - 0.95) / 0.08);
  }));
  for (const [x, y, sx, sy] of [[-0.62, 0.85, 0.06, 0.12], [-0.38, 0.62, 0.07, 0.07], [-0.24, 0.7, 0.03, 0.03]]) shine(body, B, x, y, sx, sy);
  // round eyes ringed in black and a wobbly zigzag mouth
  const eyes = [-1, 1].map((s) => {
    const g = onSurf(body, B, s * 0.26, 0.62);
    const e = new THREE.Group(); g.add(e);
    part(e, G.ballLo, INK, { s: [0.075, 0.105, 0.02], ol: 0, unlit: true });
    part(e, G.ballLo, '#ffffff', { p: [0.012 * s, 0, 0.01], s: [0.035, 0.06, 0.02], ol: 0, unlit: true });
    return e;
  });
  const m = onSurf(body, B, 0.12, 0.42);
  inkLine(m, [[-0.22, 0.01, 0], [-0.15, 0.05, 0], [-0.08, -0.02, 0], [0, 0.05, 0], [0.08, -0.02, 0], [0.15, 0.05, 0], [0.22, -0.01, 0]], 0.014);
  // a tiny prickly cactus-ball sitting on top, with its own worried face
  const cac = new THREE.Group(); cac.position.set(0.12, 1.02, 0.0); body.add(cac);
  part(cac, G.ball, '#9a5a2a', { p: [0, 0.02, 0], s: [0.26, 0.08, 0.22], ol: 0.1 });
  part(cac, G.ball, '#e2a03c', { p: [0, 0.16, 0], s: [0.17, 0.15, 0.15], ol: 0.1 });
  for (const [a, el] of [[0.3, 1.1], [1.6, 0.9], [2.8, 1.2], [4.0, 0.9], [5.2, 1.1], [0, 0.2]]) {
    const sp = new THREE.Group(); sp.position.set(0, 0.16, 0); sp.rotation.set(0, a, el - Math.PI / 2 + 0.9); cac.add(sp);
    part(sp, G.cone, '#b8b8bc', { p: [0, 0.18, 0], s: [0.03, 0.1, 0.03], ol: 0.3 });
  }
  inkLine(cac, [[-0.06, 0.16, 0.15], [-0.03, 0.18, 0.15], [0, 0.15, 0.155], [0.03, 0.18, 0.15], [0.06, 0.16, 0.145]], 0.008);
  inkLine(cac, [[-0.05, 0.11, 0.135], [-0.02, 0.09, 0.14], [0.01, 0.11, 0.14], [0.04, 0.09, 0.135]], 0.007);
  // sand trickling down its sides
  const grains = []; for (let i = 0; i < 6; i++) grains.push(part(root, G.ballLo, '#e0b060', { s: [0.03, 0.03, 0.03], ol: 0.3 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.5, height: 0.3 });
    cac.rotation.z = Math.sin(t * 5) * (moving ? 0.15 : 0.04);
    grains.forEach((g, i) => { const ph = (t * 0.7 + i / 6) % 1, a = i * 1.05 + 0.4; g.position.set(Math.cos(a) * (0.95 + ph * 0.1), body.position.y + 0.55 * (1 - ph), Math.sin(a) * 0.82); });
    blink(t, eyes, 3.2, 0.2);
  } };
};

S.bubble_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const B = { rx: 0.88, h: 1.4, rz: 0.82, flare: 0.12, top: 0.62 };
  B.mesh = vpart(body, paint(blob(B), (x, y, z, nx, ny, nz, c) => {
    const w = Math.sin(x * 2.4 + y * 3.0 - z * 1.3 + 0.5) + 0.4 * Math.sin(y * 5 - x * 3);
    c.set('#ea86b6');
    if (w > 0.4) mixC(c, '#ea86b6', '#f2d77e', (w - 0.4) * 2.5);
    else if (w < -0.5) mixC(c, '#ea86b6', '#62d2d6', (-0.5 - w) * 2.5);
  }));
  for (const [x, y, sx, sy] of [[-0.3, 1.25, 0.26, 0.07], [0.35, 1.08, 0.12, 0.08], [-0.7, 0.6, 0.04, 0.1], [0.6, 0.65, 0.03, 0.03]]) shine(body, B, x, y, sx, sy);
  const eyes = [-1, 1].map((s) => {
    const e = ovalEye(onSurf(body, B, s * 0.3, 0.55), 0.1, 0.12, { white: '#1c3a50', pupil: null, ol: 0 });
    part(e, G.ballLo, '#44bcc6', { p: [0, -0.01, 0.015], s: [0.075, 0.095, 0.02], ol: 0, unlit: true });
    return e;
  });
  const bubs = []; for (let i = 0; i < 4; i++) bubs.push(part(root, G.ballLo, '#d8ecf6', { s: [0.06, 0.06, 0.06], ol: 0.3 }));
  return { root, update(t, moving) {
    // it floats, swaying, and wobbles like a soap bubble
    body.position.y = 0.12 + Math.sin(t * 2) * 0.08;
    const w = Math.sin(t * (moving ? 6 : 3)) * 0.04; body.scale.set(1 + w, 1 - w, 1 + w * 0.5);
    body.rotation.z = Math.sin(t * 1.3) * (moving ? 0.1 : 0.04);
    bubs.forEach((b, i) => { const ph = (t * 0.3 + i / 4) % 1, a = i * 1.6 + 0.5; b.position.set(Math.cos(a) * 1.05, 0.2 + ph * 1.6, Math.sin(a) * 0.6); b.scale.setScalar(0.03 + 0.05 * Math.sin(ph * Math.PI)); });
    blink(t, eyes, 3.4, 2.2);
  } };
};

S.spark_jelly = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PINK = '#e2457e', CYAN = '#3fb6cf', YEL = '#f7d64a';
  // the long pink body trailing back, with yellow sparkle-stars, ending in a flame-curl tail
  const curve = new THREE.CatmullRomCurve3([[0, 0.36, -0.05], [0.3, 0.3, -0.45], [0.65, 0.26, -0.7], [0.95, 0.32, -0.8], [1.15, 0.5, -0.75]].map((a) => new THREE.Vector3(...a)));
  const tg = new THREE.TubeGeometry(curve, 40, 0.34, 16), pa = tg.attributes.position, P = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { const u = Math.floor(i / 17) / 40; curve.getPointAt(u, P); const k = 1 - u * 0.75; pa.setXYZ(i, P.x + (pa.getX(i) - P.x) * k, Math.max(0, P.y + (pa.getY(i) - P.y) * k), P.z + (pa.getZ(i) - P.z) * k); }
  tg.computeVertexNormals();
  const tailM = part(body, tg, PINK, { ol: 0.05 });
  const starG = slab(smoothShape([[0, 0.06], [0.015, 0.015], [0.06, 0], [0.015, -0.015], [0, -0.06], [-0.015, -0.015], [-0.06, 0], [-0.015, 0.015]], 2), 0.01);
  for (const [x, y, z] of [[0.38, 0.55, -0.5], [0.62, 0.48, -0.85], [0.85, 0.58, -0.7], [0.2, 0.62, -0.3]]) part(body, starG, YEL, { p: [x, y, z], r: [-0.8, 0.6, 0], ol: 0, unlit: true });
  const curlG = slab(smoothShape([[0, 0], [0.14, 0.1], [0.3, 0.32], [0.26, 0.5], [0.18, 0.36], [0.06, 0.22], [-0.08, 0.14]], 6), 0.06);
  const curlA = [0.2, -0.3, 0.9];
  const curls = [[1.0, 0.42, -0.8], [1.12, 0.52, -0.72], [1.05, 0.3, -0.9]].map(([x, y, z], i) => { const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.set(0, -0.6, curlA[i]); body.add(c); part(c, curlG, PINK, { s: [0.85, 0.85, 0.85], ol: 0.05 }); return c; });
  // the head: a cyan hood round a yellow face
  const head = new THREE.Group(); head.position.set(0, 0.6, 0.15); head.scale.setScalar(1.25); body.add(head);
  part(head, G.ball, CYAN, { p: [0, 0.02, -0.1], s: [0.5, 0.48, 0.46], ol: 0.06 });
  part(head, G.ball, YEL, { p: [0, -0.02, 0.1], s: [0.38, 0.38, 0.33], ol: 0.06 });
  // spiky static hair with lightning bolts
  const hair = new THREE.Group(); head.add(hair);
  for (const [a, el, s, c] of [[0, 0.1, 1.2, PINK], [-0.5, 0.6, 1, PINK], [0.5, 0.6, 1, PINK], [-0.9, 1.1, 0.9, CYAN], [0.9, 1.1, 0.9, CYAN], [-0.3, -0.3, 1, PINK], [0.3, -0.3, 1, PINK], [0, -0.5, 1.1, PINK], [-1.2, 0.2, 0.8, PINK], [1.2, 0.2, 0.8, PINK]]) {
    const sp = new THREE.Group(); sp.rotation.set(el * 0.6 - 0.3, 0, a); hair.add(sp);
    part(sp, G.cone, c, { p: [0, 0.55, -0.08], s: [0.17 * s, 0.42 * s, 0.13 * s], ol: 0.1 });
  }
  const boltG = slab([[0, 0.2], [0.08, 0.2], [0.03, 0.06], [0.09, 0.06], [-0.04, -0.2], [0.0, -0.02], [-0.06, -0.02]], 0.03);
  for (const [x, y, z, r] of [[-0.2, 0.42, 0.18, 0.3], [0.2, 0.42, 0.18, -0.3]]) part(head, boltG, YEL, { p: [x, y, z], r: [0, 0, r], ol: 0.1 });
  const eyes = [-1, 1].map((s) => {
    const g = new THREE.Group(); g.position.set(s * 0.15, 0.0, 0.42); g.rotation.y = s * 0.3; head.add(g);
    return ovalEye(g, 0.1, 0.13, { white: '#2b4bb0', iris: null, irisLo: '#53c8e0', pupil: null, ol: 0.3 });
  });
  for (const s of [-1, 1]) part(head, G.cap, '#e0a02a', { p: [s * 0.15, 0.17, 0.4], r: [0, 0, Math.PI / 2 - s * 0.5], s: [0.02, 0.07, 0.02], ol: 0, unlit: true });
  // crackling sparks round it
  const sparks = [[-0.65, 0.95, 0.2, 0.5], [0.6, 1.05, 0.05, -0.4], [-0.55, 0.3, 0.45, 2.6], [0.7, 0.75, 0.35, -2.4], [0.1, 1.25, -0.1, 0.1]].map(([x, y, z, r]) => part(root, boltG, YEL, { p: [x, y, z], r: [0, 0, r], s: [0.7, 0.7, 0.7], ol: 0.1 }));
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.8, height: 0.25, squash: 0.12 });
    sparks.forEach((m, i) => { m.visible = Math.sin(t * 17 + i * 2.7) + Math.sin(t * 5.3 + i) > 0.2; });
    hair.rotation.z = Math.sin(t * 25) * 0.02;
    curls.forEach((c, i) => { c.rotation.z = curlA[i] + Math.sin(t * 4 + i) * 0.25; });
    tailM.rotation.y = Math.sin(t * 2.5) * 0.08;
    blink(t, eyes, 3.1, 0.8);
  } };
};

S.jelly_tower = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // a heap of jelly balls, every one its own colour
  const balls = [
    [-0.62, 0.3, 0.4, 0.33, '#f2cf8e'], [-0.08, 0.27, 0.62, 0.3, '#45b8cc'], [0.5, 0.3, 0.45, 0.33, '#e45a46'], [0.92, 0.3, -0.05, 0.3, '#c46ac8'], [-0.95, 0.3, -0.15, 0.3, '#f0d27a'],
    [-0.4, 0.3, -0.55, 0.32, '#e8904a'], [0.35, 0.3, -0.6, 0.32, '#58b47e'],
    [-0.62, 0.78, 0.15, 0.3, '#e8904a'], [0.6, 0.78, 0.1, 0.3, '#8e5a46'], [0.0, 0.72, 0.38, 0.3, '#58c49a'], [-0.2, 0.82, -0.35, 0.3, '#7fc4e4'], [0.3, 0.85, -0.3, 0.28, '#e07c74'],
    [-0.42, 1.22, -0.05, 0.27, '#7fc6e6'], [0.42, 1.2, -0.02, 0.26, '#a6d8a0'], [0.0, 1.46, -0.15, 0.27, '#e47c70'],
  ];
  const jig = balls.map(([x, y, z, r, c]) => {
    const g = new THREE.Group(); g.position.set(x, y, z); body.add(g);
    part(g, G.ball, c, { s: [r * 1.1, r, r], ol: 0.06 });
    part(g, G.ballLo, '#ffffff', { p: [-r * 0.35, r * 0.5, r * 0.62], r: [-0.6, -0.4, 0], s: [r * 0.3, r * 0.17, 0.02], ol: 0, unlit: true });
    return g;
  });
  // the samurai helmet worn by the front ball
  const helm = new THREE.Group(); helm.position.set(0.0, 0.98, 0.42); helm.rotation.x = 0.12; helm.scale.setScalar(1.35); body.add(helm);
  part(helm, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), '#8a4426', { s: [0.36, 0.36, 0.34], ol: 0.06 });
  part(helm, new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.12), '#d8a248', { p: [0, 0.005, 0], s: [0.365, 0.365, 0.345], ol: 0 });
  part(helm, new THREE.CylinderGeometry(1, 1, 1, 32, 1, true), '#e8b850', { p: [0, -0.02, 0], s: [0.4, 0.05, 0.38], ol: 0.1 });
  part(helm, slab([[-0.2, 0], [0, 0.28], [0.2, 0], [0.1, 0.02], [0, 0.16], [-0.1, 0.02]], 0.03), '#f0cf6a', { p: [0, 0.08, 0.3], r: [-0.25, 0, 0], ol: 0.1 });
  // the striped face-guard hanging below the brim
  const guard = new THREE.Group(); guard.position.y = -0.04; helm.add(guard);
  part(guard, new THREE.CylinderGeometry(0.34, 0.31, 0.26, 32, 1, true, -Math.PI * 0.42, Math.PI * 0.84), '#f2f2ee', { p: [0, -0.13, 0], ol: 0.1 });
  for (let i = 0; i < 9; i++) { const a = -0.95 + i * 0.2375; part(guard, G.cyl, i % 2 ? '#3a6aa8' : '#2a2a2a', { p: [Math.sin(a) * 0.335, -0.13, Math.cos(a) * 0.335], r: [0.12, a, 0], s: [0.016, 0.24, 0.016], ol: 0 }); }
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.2, height: 0.22, squash: 0.1 });
    jig.forEach((g, i) => { const w = Math.sin(t * (moving ? 9 : 3) + i * 1.3) * 0.05; g.scale.set(1 + w, 1 - w, 1 + w); });
    helm.rotation.z = Math.sin(t * 4.5) * 0.05;
  } };
};

export default S;
