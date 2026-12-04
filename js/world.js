// The overworld: a village in the middle and six element regions around it, built in code in the toon look of the
// monsters; wild monsters wander and start a battle when touched; each region's lord waits at its far end.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { REGIONS, EL, MON, spawnTable, MYTHS, SECRET_LV } from './data.js';
import { monsterBody, tamerBody, folkBody, heightOf } from './models.js';
import { T, N } from './i18n.js';

export const R_VILLAGE = 28, R_START = 38, R_BOSS = 150, R_EDGE = 162;
const SECTOR = Math.PI / 3;
const TAU = Math.PI * 2;

// ---- noise ----
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
const fbm = (x, z) => vnoise(x, z) * 0.6 + vnoise(x * 2.1 + 5, z * 2.1 + 3) * 0.28 + vnoise(x * 4.3 + 9, z * 4.3 + 1) * 0.12;
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---- where things are ----
export function polar(x, z) {
  const r = Math.hypot(x, z);
  let a = Math.atan2(x, -z); if (a < 0) a += TAU;
  const i = Math.round(a / SECTOR) % 6;
  let d = a - i * SECTOR; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
  return { r, a, i, d, u: r * Math.cos(d), v: r * Math.sin(d) };   // u: along the region's road, v: across it
}
export const dirOf = (i) => ({ x: Math.sin(i * SECTOR), z: -Math.cos(i * SECTOR) });
export function regionAt(x, z) { const p = polar(x, z); return p.r < R_VILLAGE + 6 ? null : REGIONS[p.i]; }
export function depthAt(x, z) { return clamp01((Math.hypot(x, z) - R_START) / (R_BOSS - 12 - R_START)); }
// local frame of a region: u along its axis from the village, v to the side
const toWorld = (i, u, v) => { const a = i * SECTOR; return { x: Math.sin(a) * u + Math.cos(a) * v, z: -Math.cos(a) * u + Math.sin(a) * v }; };

// hand-placed features: lakes, lava pools, mesas
const LAKE = { u: 100, ru: 34, rv: 30 };
const MESAS = [], LAVA = [];
{
  const r = rng(77);
  const ei = REGIONS.findIndex((g) => g.el === 'earth');
  for (let k = 0; k < 16; k++) {
    const u = 52 + r() * 90, v = (r() * 2 - 1) * (u * 0.5);
    if (Math.abs(v) < 7 || u > R_BOSS - 18) continue;
    MESAS.push({ ...toWorld(ei, u, v), rad: 4 + r() * 6, h: 6 + r() * 5 });
  }
  const fi = REGIONS.findIndex((g) => g.el === 'fire');
  for (let k = 0; k < 11; k++) {
    const u = 55 + r() * 85, v = (r() * 2 - 1) * (u * 0.48);
    if (Math.abs(v) < 6) continue;
    LAVA.push({ ...toWorld(fi, u, v), rad: 2.5 + r() * 4 });
  }
}
const LAKE_I = REGIONS.findIndex((g) => g.el === 'water');
const WATER_Y = -0.55;
function lakeE(u, v) { return Math.hypot((u - LAKE.u) / LAKE.ru, v / LAKE.rv) + vnoise(u * 0.15, v * 0.15) * 0.07; }
const onBridge = (i, u, v) => i === LAKE_I && Math.abs(v) < 1.5 && Math.abs(u - LAKE.u) < LAKE.ru + 3;

function regionHeight(i, x, z, u, v, r) {
  const el = REGIONS[i].el, depth = clamp01((r - R_START) / (R_BOSS - R_START));
  let h;
  switch (el) {
    case 'wood': h = 1.6 * fbm(x * 0.05, z * 0.05) + 0.35 * vnoise(x * 0.25, z * 0.25); break;
    case 'water': {
      h = 0.7 * fbm(x * 0.05, z * 0.05);
      const e = lakeE(u, v);
      h = h * smooth(0.8, 1.2, e) + (-2.6) * (1 - smooth(0.82, 1.05, e)) + 0.25 * smooth(0.82, 1.05, e);
      break;
    }
    case 'fire': {
      h = depth * 5 + 1.1 * fbm(x * 0.06, z * 0.06);
      const dc = Math.hypot(u - 182, v);
      h += 30 * Math.pow(Math.max(0, 1 - dc / 40), 1.5);
      for (const L of LAVA) { const d = Math.hypot(x - L.x, z - L.z); h -= 0.6 * (1 - smooth(L.rad * 0.6, L.rad + 1.2, d)); }
      break;
    }
    case 'earth': {
      h = 0.7 * fbm(x * 0.04, z * 0.04) + 0.3 * Math.sin(x * 0.18 + z * 0.07);
      for (const M of MESAS) { const d = Math.hypot(x - M.x, z - M.z); h += M.h * (1 - smooth(M.rad - 0.8, M.rad + 1.3, d)); }
      break;
    }
    case 'metal': {
      const n = fbm(x * 0.045, z * 0.045);
      h = 2.4 * Math.abs(n) + 1.2 * vnoise(x * 0.12, z * 0.12) + depth * 3;
      break;
    }
    case 'wind': h = depth * 7 + 1.8 * fbm(x * 0.03, z * 0.03) + 0.4 * vnoise(x * 0.2, z * 0.2); break;
    default: h = 0;
  }
  // a road along the axis is flattened a little
  const road = 1 - smooth(2, 5, Math.abs(v));
  if (el !== 'water' || lakeE(u, v) > 1.05) h = h * (1 - road * 0.5);
  // ridges between the regions
  const bd = Math.abs(Math.abs(Math.atan2(v, u)) - SECTOR / 2) * r;
  h += 5.5 * Math.exp(-((bd / 4.5) ** 2)) * smooth(42, 60, r) * (0.7 + 0.3 * vnoise(r * 0.1, i));
  return h;
}
// the ground height anywhere
export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  let a = Math.atan2(x, -z); if (a < 0) a += TAU;
  const f = a / SECTOR, i0 = Math.floor(f) % 6, i1 = (i0 + 1) % 6, t = f - Math.floor(f);
  const w = smooth(0.44, 0.56, t);
  const loc = (i, dd) => ({ u: r * Math.cos(dd), v: r * Math.sin(dd) });
  const p0 = loc(i0, t * SECTOR), p1 = loc(i1, (t - 1) * SECTOR);
  let h = w < 1 ? regionHeight(i0, x, z, p0.u, p0.v, r) * (1 - w) : 0;
  if (w > 0) h += regionHeight(i1, x, z, p1.u, p1.v, r) * w;
  // the village is flat
  h *= smooth(R_VILLAGE - 2, R_VILLAGE + 12, r);
  // the mountains around the world
  if (r > R_EDGE - 6) h += Math.pow(r - (R_EDGE - 6), 1.5) * 0.9 * (0.8 + 0.4 * vnoise(a * 8, 1));
  return h;
}
// where you can stand (the walking height), or null where you cannot go
export function walkY(x, z) {
  const p = polar(x, z);
  if (p.r > R_EDGE) return null;
  if (onBridge(p.i, p.u, p.v)) return 0.35;
  const h = heightAt(x, z);
  if (p.i === LAKE_I && h < WATER_Y + 0.2 && p.r > R_VILLAGE) return null;
  return h;
}

// ---- colours ----
const C = (h) => new THREE.Color(h);
const PAL = {
  wood: [C('#5c9c42'), C('#3f8034'), C('#7aae4c')],
  water: [C('#79b65a'), C('#5aa04a'), C('#d6c58c')],
  fire: [C('#5a4640'), C('#3c302e'), C('#8a4a32')],
  earth: [C('#d9a35c'), C('#c4813f'), C('#e6c07e')],
  metal: [C('#8c9199'), C('#6f747c'), C('#a6abb2')],
  wind: [C('#a7cf78'), C('#86bf8a'), C('#c7e09a')],
};
const ROAD = C('#c7ab78'), VILLAGE_G = C('#7cbd58'), PLAZA = C('#d3c7a8'), SNOW = C('#f2f5f8'), LAKEBED = C('#5a8f8a');
const tmpC = new THREE.Color();
function regionColor(i, x, z, u, v, r, h, out) {
  const el = REGIONS[i].el, P = PAL[el];
  const n = fbm(x * 0.08 + 7, z * 0.08 - 3);
  out.copy(P[0]).lerp(P[1], clamp01(n * 0.9 + 0.35));
  if (n > 0.45) out.lerp(P[2], 0.6);
  if (el === 'water') { const e = lakeE(u, v); if (e < 1.15) out.lerp(P[2], smooth(1.15, 1.0, e)); if (e < 0.95) out.copy(LAKEBED); }
  if (el === 'earth' && h > 2) { const band = Math.floor(h * 0.9) % 3; out.copy(band === 0 ? C('#b8653a') : band === 1 ? C('#d9955a') : C('#e9bf86')); }
  if (el === 'metal' && h > 4.2) out.lerp(SNOW, smooth(4.2, 6, h));
  if (el === 'fire') { for (const L of LAVA) { const d = Math.hypot(x - L.x, z - L.z); if (d < L.rad + 2.5) out.lerp(C('#a2402a'), 1 - smooth(L.rad, L.rad + 2.5, d)); } if (h > 9) out.lerp(C('#2e2523'), smooth(9, 14, h)); }
  // the road toward the lord
  const road = 1 - smooth(1.6, 3, Math.abs(v + vnoise(u * 0.1, i) * 0.8));
  if (road > 0 && r < R_BOSS - 8) out.lerp(ROAD, road * 0.85);
  return out;
}
function groundColor(x, z, h, out) {
  const r = Math.hypot(x, z);
  let a = Math.atan2(x, -z); if (a < 0) a += TAU;
  const f = a / SECTOR, i0 = Math.floor(f) % 6, i1 = (i0 + 1) % 6, t = f - Math.floor(f);
  const w = smooth(0.42, 0.58, t);
  const c0 = regionColor(i0, x, z, r * Math.cos(t * SECTOR), r * Math.sin(t * SECTOR), r, h, new THREE.Color());
  const c1 = regionColor(i1, x, z, r * Math.cos((t - 1) * SECTOR), r * Math.sin((t - 1) * SECTOR), r, h, tmpC);
  out.copy(c0).lerp(c1, w);
  const vw = 1 - smooth(R_VILLAGE - 1, R_VILLAGE + 8, r);
  if (vw > 0) {
    const vc = VILLAGE_G.clone().lerp(C('#6aae4c'), clamp01(fbm(x * 0.1, z * 0.1) + 0.5) * 0.5);
    if (r < 10.5) vc.copy(PLAZA);
    // the six roads out of the village
    const p = polar(x, z);
    if (Math.abs(p.v) < 2.2 && r > 9) vc.copy(ROAD);
    out.lerp(vc, vw);
  }
  if (r > R_EDGE - 4) out.lerp(C('#7d7a72'), smooth(R_EDGE - 4, R_EDGE + 6, r));
  return out;
}

// ---- materials ----
const ramp = (() => {
  const d = new Uint8Array([95, 95, 95, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const matCache = new Map();
export function toonMat(color, { flat = false, emissive = null } = {}) {
  const k = color + (flat ? 'f' : '') + (emissive || '');
  if (!matCache.has(k)) {
    const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, flatShading: flat });
    if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = 0.8; }
    matCache.set(k, m);
  }
  return matCache.get(k);
}
const olCache = new Map();
function outlineMat(w) {
  if (olCache.has(w)) return olCache.get(w);
  const m = new THREE.MeshBasicMaterial({ color: '#141414', side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4( transformed, 1.0 );
      vec3 nn = normal;
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
        nn = mat3( instanceMatrix ) * nn;
      #endif
      mvPosition = modelViewMatrix * mvPosition;
      mvPosition.xyz += normalize( normalMatrix * nn ) * ${w.toFixed(4)};
      gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'wol' + w;
  olCache.set(w, m);
  return m;
}
// the outline needs smooth normals or the line cracks at hard edges
const olGeoCache = new WeakMap();
function smoothGeo(g) {
  if (olGeoCache.has(g)) return olGeoCache.get(g);
  const c = g.clone();
  for (const k of Object.keys(c.attributes)) if (k !== 'position') c.deleteAttribute(k);
  const m = mergeVertices(c, 1e-3); m.computeVertexNormals();
  olGeoCache.set(g, m);
  return m;
}
export function olMesh(mesh, w = 0.05) {
  const o = new THREE.Mesh(smoothGeo(mesh.geometry), outlineMat(w));
  o.raycast = () => {};
  mesh.add(o);
  return o;
}
function mk(geo, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], flat = false, ol = 0.05, emissive = null, shadow = true } = {}) {
  const m = new THREE.Mesh(geo, toonMat(color, { flat, emissive }));
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  m.castShadow = shadow; m.receiveShadow = true;
  if (ol) olMesh(m, ol);
  return m;
}

// ---- props: shapes made of parts, drawn instanced ----
const GEO = {
  cone5: new THREE.ConeGeometry(1, 1, 6), cone8: new THREE.ConeGeometry(1, 1, 10), cyl6: new THREE.CylinderGeometry(1, 1, 1, 7),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12), ball: new THREE.IcosahedronGeometry(1, 1), ballS: new THREE.SphereGeometry(1, 14, 10),
  rock: new THREE.DodecahedronGeometry(1, 0), box: new THREE.BoxGeometry(1, 1, 1), oct: new THREE.OctahedronGeometry(1, 0),
  pyr: new THREE.ConeGeometry(1, 1, 4), half: new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2),
};
function bake(geo, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1] } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s));
  return geo.clone().applyMatrix4(m);
}
const PROPS = {
  pine: [{ g: bake(GEO.cyl6, { p: [0, 0.6, 0], s: [0.22, 1.2, 0.22] }), c: '#7a5232' }, { g: bake(GEO.cone8, { p: [0, 1.9, 0], s: [1.25, 1.8, 1.25] }), c: '#3d8a3e' }, { g: bake(GEO.cone8, { p: [0, 2.9, 0], s: [0.95, 1.5, 0.95] }), c: '#4c9e48' }, { g: bake(GEO.cone8, { p: [0, 3.75, 0], s: [0.6, 1.1, 0.6] }), c: '#5fb153' }],
  roundtree: [{ g: bake(GEO.cyl6, { p: [0, 0.8, 0], s: [0.25, 1.6, 0.25] }), c: '#7a5232' }, { g: bake(GEO.ballS, { p: [0, 2.3, 0], s: [1.3, 1.15, 1.3] }), c: '#5aa646' }, { g: bake(GEO.ballS, { p: [0.6, 2.0, 0.3], s: [0.8, 0.7, 0.8] }), c: '#4c963d' }],
  bush: [{ g: bake(GEO.ballS, { p: [0, 0.35, 0], s: [0.8, 0.6, 0.8] }), c: '#4e9a40' }, { g: bake(GEO.ballS, { p: [0.5, 0.3, 0.1], s: [0.5, 0.45, 0.5] }), c: '#5fae4c' }],
  mushroom: [{ g: bake(GEO.cyl, { p: [0, 0.3, 0], s: [0.14, 0.6, 0.14] }), c: '#f1e6d0' }, { g: bake(GEO.half, { p: [0, 0.55, 0], s: [0.45, 0.35, 0.45] }), c: '#d8443a' }],
  rock: [{ g: bake(GEO.rock, { p: [0, 0.3, 0], s: [1, 0.75, 0.9] }), c: '#9a9a92', flat: true }],
  darkrock: [{ g: bake(GEO.rock, { p: [0, 0.3, 0], s: [1, 0.8, 0.9] }), c: '#4a3c38', flat: true }],
  sandrock: [{ g: bake(GEO.rock, { p: [0, 0.3, 0], s: [1, 0.7, 1] }), c: '#c98a4e', flat: true }],
  reed: [0, 1, 2, 3].map((k) => ({ g: bake(GEO.cyl6, { p: [Math.cos(k * 1.7) * 0.25, 0.7, Math.sin(k * 1.7) * 0.25], r: [Math.cos(k) * 0.1, 0, Math.sin(k) * 0.1], s: [0.05, 1.4 + k * 0.15, 0.05] }), c: k % 2 ? '#6c9a3a' : '#7fae44', ol: 0 })),
  willow: [{ g: bake(GEO.cyl6, { p: [0, 1, 0], s: [0.3, 2, 0.3] }), c: '#6b4a30' }, { g: bake(GEO.ballS, { p: [0, 2.4, 0], s: [1.6, 1.3, 1.6] }), c: '#7db85a' }, { g: bake(GEO.cyl, { p: [0, 1.6, 0], s: [1.45, 1.2, 1.45] }), c: '#6ea84e' }],
  deadtree: [{ g: bake(GEO.cyl6, { p: [0, 1.1, 0], s: [0.22, 2.2, 0.22] }), c: '#3a2c28' }, { g: bake(GEO.cyl6, { p: [0.35, 1.8, 0], r: [0, 0, -0.8], s: [0.1, 1, 0.1] }), c: '#3a2c28' }, { g: bake(GEO.cyl6, { p: [-0.3, 1.5, 0.1], r: [0.2, 0, 0.9], s: [0.09, 0.8, 0.09] }), c: '#3a2c28' }],
  vent: [{ g: bake(GEO.cone5, { p: [0, 0.6, 0], s: [1.1, 1.2, 1.1] }), c: '#4a3c38', flat: true }, { g: bake(GEO.cyl, { p: [0, 1.15, 0], s: [0.35, 0.1, 0.35] }), c: '#ff7a2a', emissive: '#ff5a1a', ol: 0 }],
  cactus: [{ g: bake(GEO.cyl, { p: [0, 1, 0], s: [0.3, 2, 0.3] }), c: '#4f9a4a' }, { g: bake(GEO.ballS, { p: [0, 2, 0], s: [0.3, 0.3, 0.3] }), c: '#4f9a4a' }, { g: bake(GEO.cyl, { p: [0.45, 1.3, 0], s: [0.18, 0.9, 0.18] }), c: '#58a650' }, { g: bake(GEO.cyl, { p: [0.25, 0.95, 0], r: [0, 0, 1.57], s: [0.16, 0.45, 0.16] }), c: '#58a650' }],
  drybush: [{ g: bake(GEO.ball, { p: [0, 0.3, 0], s: [0.6, 0.4, 0.6] }), c: '#a68a4a', flat: true }],
  crag: [{ g: bake(GEO.cone5, { p: [0, 1.6, 0], s: [1.3, 3.2, 1.3] }), c: '#7d828a', flat: true }, { g: bake(GEO.cone5, { p: [0.9, 1, 0.3], s: [0.8, 2, 0.8] }), c: '#8d929a', flat: true }],
  crystalG: [{ g: bake(GEO.oct, { p: [0, 0.8, 0], s: [0.35, 0.9, 0.35] }), c: '#f2cf4a', flat: true, emissive: '#7a5a00' }, { g: bake(GEO.oct, { p: [0.35, 0.5, 0.1], r: [0, 0, -0.5], s: [0.22, 0.55, 0.22] }), c: '#f6dc6a', flat: true, emissive: '#7a5a00' }],
  crystalB: [{ g: bake(GEO.oct, { p: [0, 0.8, 0], s: [0.35, 0.9, 0.35] }), c: '#8fd8f2', flat: true, emissive: '#1a5a7a' }, { g: bake(GEO.oct, { p: [-0.3, 0.5, 0.1], r: [0, 0, 0.5], s: [0.22, 0.55, 0.22] }), c: '#b4e8f8', flat: true, emissive: '#1a5a7a' }],
  snowpine: [{ g: bake(GEO.cyl6, { p: [0, 0.5, 0], s: [0.2, 1, 0.2] }), c: '#6a4a30' }, { g: bake(GEO.cone8, { p: [0, 1.8, 0], s: [1, 2.4, 1] }), c: '#2f6b4a' }, { g: bake(GEO.cone8, { p: [0, 2.75, 0], s: [0.5, 0.7, 0.5] }), c: '#f2f5f8' }],
  tallgrass: [0, 1, 2, 3, 4].map((k) => ({ g: bake(GEO.cone5, { p: [Math.cos(k * 1.3) * 0.3, 0.45, Math.sin(k * 1.3) * 0.3], r: [Math.cos(k) * 0.25, 0, Math.sin(k) * 0.25], s: [0.08, 0.9 + (k % 3) * 0.2, 0.08] }), c: k % 2 ? '#9cc86a' : '#b5d880', ol: 0 })),
  pillar: [{ g: bake(GEO.cyl6, { p: [0, 1.6, 0], s: [0.6, 3.2, 0.6] }), c: '#b8b8a8', flat: true }, { g: bake(GEO.cyl6, { p: [0, 3.25, 0], s: [0.68, 0.18, 0.68] }), c: '#8cbf6a', flat: true }],
  windflower: [{ g: bake(GEO.cyl, { p: [0, 0.25, 0], s: [0.03, 0.5, 0.03] }), c: '#5a9a44', ol: 0 }, { g: bake(GEO.ballS, { p: [0, 0.52, 0], s: [0.12, 0.08, 0.12] }), c: '#f4f0f8', ol: 0 }],
  flowerY: [{ g: bake(GEO.ballS, { p: [0, 0.1, 0], s: [0.12, 0.08, 0.12] }), c: '#ffd84a', ol: 0 }],
  flowerP: [{ g: bake(GEO.ballS, { p: [0, 0.1, 0], s: [0.12, 0.08, 0.12] }), c: '#ff8fb0', ol: 0 }],
  flowerW: [{ g: bake(GEO.ballS, { p: [0, 0.1, 0], s: [0.12, 0.08, 0.12] }), c: '#ffffff', ol: 0 }],
  lily: [{ g: bake(GEO.cyl, { p: [0, 0, 0], s: [0.6, 0.05, 0.6] }), c: '#5fae4a', ol: 0 }, { g: bake(GEO.ballS, { p: [0.15, 0.08, 0.1], s: [0.12, 0.1, 0.12] }), c: '#ff9fc0', ol: 0 }],
  house: [{ g: bake(GEO.box, { p: [0, 1.2, 0], s: [4.2, 2.4, 3.4] }), c: '#efe2c4' }, { g: bake(GEO.pyr, { p: [0, 3.2, 0], r: [0, Math.PI / 4, 0], s: [3.7, 1.8, 3.2] }), c: '#b5523a', flat: true }, { g: bake(GEO.box, { p: [0, 0.75, 1.72], s: [0.9, 1.5, 0.1] }), c: '#6a4428' }, { g: bake(GEO.box, { p: [1.3, 1.5, 1.72], s: [0.7, 0.6, 0.08] }), c: '#8fc8e8' }],
  houseB: [{ g: bake(GEO.box, { p: [0, 1.2, 0], s: [3.6, 2.4, 3.6] }), c: '#e8dcc0' }, { g: bake(GEO.pyr, { p: [0, 3.1, 0], r: [0, Math.PI / 4, 0], s: [3.4, 1.6, 3.4] }), c: '#4f6b8f', flat: true }, { g: bake(GEO.box, { p: [0, 0.75, 1.82], s: [0.9, 1.5, 0.1] }), c: '#6a4428' }],
  fence: [{ g: bake(GEO.box, { p: [0, 0.5, 0], s: [0.15, 1, 0.15] }), c: '#9a6a3a' }, { g: bake(GEO.box, { p: [0, 0.7, 0], s: [0.1, 0.12, 2.2] }), c: '#b07a44' }, { g: bake(GEO.box, { p: [0, 0.35, 0], s: [0.1, 0.12, 2.2] }), c: '#b07a44' }],
  lantern: [{ g: bake(GEO.cyl6, { p: [0, 0.9, 0], s: [0.07, 1.8, 0.07] }), c: '#5a3a24' }, { g: bake(GEO.ballS, { p: [0, 1.9, 0], s: [0.25, 0.3, 0.25] }), c: '#ff5a3a', emissive: '#c02a10' }],
  wall: [{ g: bake(GEO.box, { p: [0, 0.6, 0], s: [0.8, 1.2, 4.6] }), c: '#b8ae9a', flat: true }, { g: bake(GEO.box, { p: [0, 1.25, 0], s: [1, 0.15, 4.8] }), c: '#5a6b8a' }],
};

export class World {
  constructor(game) {
    this.game = game;      // { state, onEncounter, onInteract }
    this.scene = new THREE.Scene();
    this.sky = new THREE.Color('#9cc6e8');
    this.scene.background = this.sky.clone();
    this.scene.fog = new THREE.Fog(this.sky.clone(), 45, 120);
    this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
    this.yaw = 0; this.zoom = 11; this.pitch = 0.55;
    this.time = 0;
    this.obstacles = [];      // { x, z, r }
    this.grid = new Map();
    this.wild = [];
    this.animated = [];       // functions (t, dt)
    this.interactables = [];
    this.shrines = [];
    this.setupLights();
    this.buildTerrain();
    this.buildWater();
    this.buildVillage();
    this.scatterProps();
    this.buildShrines();
    this.buildSky();
    this.player = { x: 0, z: 9, y: 0, rot: Math.PI, speed: 0, body: null, immune: 0 };
    this.playerRoot = new THREE.Group(); this.scene.add(this.playerRoot);
    this.buildMinimapBase();
    this.regionNow = undefined;
  }

  setupLights() {
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#5a7040', 1.6));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.1);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 120 });
    sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
    this.scene.add(sun, sun.target);
    this.sun = sun;
  }

  buildTerrain() {
    const S = 2 * (R_EDGE + 26), N = 200;
    const g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
    const pa = g.attributes.position, col = new Float32Array(pa.count * 3), c = new THREE.Color();
    for (let k = 0; k < pa.count; k++) {
      const x = pa.getX(k), z = pa.getZ(k);
      const h = heightAt(x, z);
      pa.setY(k, h);
      groundColor(x, z, h, c);
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp, flatShading: true });
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrain = mesh;
  }

  buildWater() {
    // the lake: a big flat sheet with drifting ripple rings
    const lc = toWorld(LAKE_I, LAKE.u, 0);
    const water = new THREE.Mesh(new THREE.CircleGeometry(48, 48), new THREE.MeshToonMaterial({ color: '#4aa3d8', gradientMap: ramp, transparent: true, opacity: 0.82 }));
    water.rotation.x = -Math.PI / 2; water.position.set(lc.x, WATER_Y, lc.z);
    this.scene.add(water);
    const ripples = [];
    for (let k = 0; k < 14; k++) {
      const rm = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24), new THREE.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.6 }));
      rm.rotation.x = -Math.PI / 2; this.scene.add(rm);
      ripples.push({ m: rm, ph: k / 14 });
    }
    const r = rng(5);
    const placeRipple = (o) => { for (let t = 0; t < 20; t++) { const u = LAKE.u + (r() * 2 - 1) * LAKE.ru * 0.8, v = (r() * 2 - 1) * LAKE.rv * 0.8; if (lakeE(u, v) < 0.8 && Math.abs(v) > 2.5) { const p = toWorld(LAKE_I, u, v); o.m.position.set(p.x, WATER_Y + 0.02, p.z); return; } } };
    ripples.forEach(placeRipple);
    this.animated.push((t) => {
      for (const o of ripples) {
        const ph = (t * 0.25 + o.ph) % 1;
        if (ph < 0.02 && !o.moved) { placeRipple(o); o.moved = true; } else if (ph > 0.5) o.moved = false;
        o.m.scale.setScalar(0.5 + ph * 3); o.m.material.opacity = 0.6 * (1 - ph);
      }
      water.material.color.setHSL(0.56, 0.6, 0.57 + Math.sin(t * 0.8) * 0.02);
    });
    // the bridge across the lake to the lord's shore
    const bridge = new THREE.Group();
    const len = (LAKE.ru + 3) * 2;
    const deck = mk(GEO.box, '#a8743e', { p: [0, 0.2, 0], s: [3, 0.25, len], ol: 0.04 });
    bridge.add(deck);
    for (let k = -len / 2; k <= len / 2; k += 4) for (const s of [-1, 1]) {
      bridge.add(mk(GEO.cyl6, '#7a5230', { p: [s * 1.45, -0.6, k], s: [0.15, 2.4, 0.15], ol: 0.03 }));
      bridge.add(mk(GEO.box, '#8a5a30', { p: [s * 1.45, 0.75, k + 2], s: [0.1, 0.1, 4], ol: 0.03 }));
    }
    const bc = toWorld(LAKE_I, LAKE.u, 0);
    bridge.position.set(bc.x, 0.05, bc.z); bridge.rotation.y = -LAKE_I * SECTOR;
    this.scene.add(bridge);
    // lava pools glow and churn
    const lavaMat = new THREE.MeshBasicMaterial({ color: '#ff6a1a' });
    const lavaHot = new THREE.MeshBasicMaterial({ color: '#ffc14a' });
    for (const L of LAVA) {
      const y = heightAt(L.x, L.z) + 0.15;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(L.rad + 0.6, 20), lavaMat);
      disc.rotation.x = -Math.PI / 2; disc.position.set(L.x, y, L.z); this.scene.add(disc);
      const hot = new THREE.Mesh(new THREE.CircleGeometry(L.rad * 0.5, 14), lavaHot);
      hot.rotation.x = -Math.PI / 2; hot.position.set(L.x + 0.4, y + 0.02, L.z - 0.3); this.scene.add(hot);
      this.addObstacle(L.x, L.z, L.rad + 0.6);
    }
    this.animated.push((t) => { lavaMat.color.setHSL(0.05, 1, 0.52 + Math.sin(t * 2) * 0.05); lavaHot.color.setHSL(0.11, 1, 0.62 + Math.sin(t * 3.1) * 0.06); });
    // smoke from the volcano top
    const fi = REGIONS.findIndex((g) => g.el === 'fire');
    const top = toWorld(fi, 182, 0), topY = heightAt(top.x, top.z);
    const puffs = [];
    for (let k = 0; k < 10; k++) {
      const p = mk(GEO.ballS, '#6a605c', { s: [3, 3, 3], ol: 0.08, shadow: false });
      this.scene.add(p); puffs.push({ p, ph: k / 10 });
    }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(6, 16), lavaMat); glow.rotation.x = -Math.PI / 2; glow.position.set(top.x, topY + 0.5, top.z); this.scene.add(glow);
    this.animated.push((t) => {
      for (const o of puffs) {
        const ph = (t * 0.07 + o.ph) % 1;
        o.p.position.set(top.x + Math.sin(o.ph * 20) * 3 + ph * 10, topY + 2 + ph * 30, top.z + Math.cos(o.ph * 20) * 3);
        o.p.scale.setScalar(2 + ph * 6);
      }
    });
  }

  addObstacle(x, z, r) {
    const o = { x, z, r };
    this.obstacles.push(o);
    const c0 = Math.floor((x - r) / 8), c1 = Math.floor((x + r) / 8), d0 = Math.floor((z - r) / 8), d1 = Math.floor((z + r) / 8);
    for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const k = a + ',' + b; if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(o); }
  }
  near(x, z) { return this.grid.get(Math.floor(x / 8) + ',' + Math.floor(z / 8)) || []; }
  blocked(x, z, rad = 0.4) {
    if (walkY(x, z) == null) return true;
    for (const o of this.near(x, z)) if ((x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + rad) ** 2) return true;
    return false;
  }

  scatterProps() {
    const lists = {};
    const add = (type, x, z, s = 1, rot = 0, y = null, sy = null) => { (lists[type] ||= []).push([x, y ?? heightAt(x, z) - 0.05, z, s, rot, sy ?? s]); };
    const r = rng(1234);
    const shrinePos = REGIONS.map((g, i) => toWorld(i, R_BOSS, 0));
    const free = (x, z, pad) => {
      const p = polar(x, z);
      if (p.r < R_VILLAGE + 6 || p.r > R_EDGE - 1) return false;
      if (Math.abs(p.v) < 4.5 && p.r < R_BOSS + 4) return false;   // keep the road clear
      if (walkY(x, z) == null) return false;
      for (const s of shrinePos) if (Math.hypot(x - s.x, z - s.z) < 15) return false;
      for (const M of MESAS) if (Math.hypot(x - M.x, z - M.z) < M.rad + 1.5) return false;
      for (const L of LAVA) if (Math.hypot(x - L.x, z - L.z) < L.rad + 1.5) return false;
      for (const o of this.near(x, z)) if (Math.hypot(x - o.x, z - o.z) < o.r + pad) return false;
      return true;
    };
    const kinds = {
      wood: [['pine', 260, 1, 0.8], ['roundtree', 140, 1, 0.9], ['bush', 160, 0, 0], ['mushroom', 70, 0, 0], ['rock', 40, 1, 0.9], ['flowerY', 140, 0, 0], ['flowerP', 140, 0, 0], ['flowerW', 120, 0, 0]],
      water: [['willow', 70, 1, 0.9], ['roundtree', 50, 1, 0.9], ['reed', 160, 0, 0], ['rock', 60, 1, 0.8], ['bush', 80, 0, 0], ['flowerW', 120, 0, 0]],
      fire: [['darkrock', 170, 1, 0.9], ['deadtree', 80, 1, 0.5], ['vent', 30, 1, 1]],
      earth: [['cactus', 110, 1, 0.45], ['sandrock', 120, 1, 0.9], ['drybush', 150, 0, 0]],
      metal: [['crag', 130, 1, 1.2], ['crystalG', 55, 1, 0.5], ['crystalB', 55, 1, 0.5], ['snowpine', 90, 1, 0.7], ['rock', 90, 1, 0.9]],
      wind: [['tallgrass', 320, 0, 0], ['pillar', 34, 1, 0.8], ['windflower', 260, 0, 0], ['rock', 40, 1, 0.9], ['roundtree', 25, 1, 0.9]],
    };
    REGIONS.forEach((reg, i) => {
      for (const [type, n, solid, rr] of kinds[reg.el]) {
        let placed = 0;
        for (let tries = 0; tries < n * 4 && placed < n; tries++) {
          const u = R_VILLAGE + 8 + r() * (R_EDGE - R_VILLAGE - 6), v = (r() * 2 - 1) * Math.tan(SECTOR / 2) * u;
          const p = toWorld(i, u, v);
          const s = 0.7 + r() * 0.8;
          if (!free(p.x, p.z, solid ? 1.5 : 0.3)) continue;
          add(type, p.x, p.z, s, r() * TAU);
          if (solid) this.addObstacle(p.x, p.z, rr * s);
          placed++;
        }
      }
      // lily pads on the lake
      if (reg.el === 'water') for (let k = 0; k < 70; k++) {
        const u = LAKE.u + (r() * 2 - 1) * LAKE.ru, v = (r() * 2 - 1) * LAKE.rv;
        if (lakeE(u, v) < 0.92 && Math.abs(v) > 3) { const p = toWorld(i, u, v); add('lily', p.x, p.z, 0.6 + r() * 0.8, r() * TAU, WATER_Y + 0.03, 1); }
      }
    });
    // the village wall with six gates, houses, lanterns
    for (let k = 0; k < 6; k++) {
      for (let j = 0; j < 7; j++) {
        const a = k * SECTOR + (j - 3) * 0.105 + SECTOR / 2;
        const x = Math.sin(a) * (R_VILLAGE + 1), z = -Math.cos(a) * (R_VILLAGE + 1);
        add('wall', x, z, 1, -a + Math.PI / 2, 0, 1);
        this.addObstacle(x, z, 2.2);
      }
      const ga = k * SECTOR;
      for (const s of [-1, 1]) {
        const p = toWorld(k, R_VILLAGE - 1, s * 4);
        add('lantern', p.x, p.z, 1, 0, 0, 1);
        const q = toWorld(k, 14, s * 3.2);
        add('lantern', q.x, q.z, 1, 0, 0, 1);
      }
      void ga;
    }
    for (const [type, n, solid] of [['roundtree', 28, 1], ['flowerY', 60, 0], ['flowerP', 60, 0], ['bush', 30, 0]]) {
      let placed = 0;
      for (let t = 0; t < n * 6 && placed < n; t++) {
        const a = r() * TAU, d = 11 + r() * 15, x = Math.sin(a) * d, z = -Math.cos(a) * d;
        const p = polar(x, z);
        if (Math.abs(p.v) < 3.5) continue;
        if (this.near(x, z).some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.5)) continue;
        if (this.villageSpots.some((s) => Math.hypot(x - s.x, z - s.z) < 6)) continue;
        if (Math.hypot(x, z) < 12) continue;
        add(type, x, z, 0.7 + r() * 0.5, r() * TAU);
        if (solid) this.addObstacle(x, z, 0.8);
        placed++;
      }
    }
    // draw them
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    for (const [type, items] of Object.entries(lists)) {
      for (const pt of PROPS[type]) {
        const inst = new THREE.InstancedMesh(pt.g, toonMat(pt.c, { flat: pt.flat, emissive: pt.emissive }), items.length);
        items.forEach(([x, y, z, s, rot, sy], k) => { m4.compose(v3.set(x, y, z), q.setFromEuler(e.set(0, rot, 0)), s3.set(s, sy, s)); inst.setMatrixAt(k, m4); });
        inst.castShadow = pt.ol !== 0; inst.receiveShadow = true;
        inst.computeBoundingSphere();
        this.scene.add(inst);
        if (pt.ol !== 0) {
          const o = new THREE.InstancedMesh(smoothGeo(pt.g), outlineMat(0.045), items.length);
          for (let k = 0; k < items.length; k++) { inst.getMatrixAt(k, m4); o.setMatrixAt(k, m4); }
          o.computeBoundingSphere();
          this.scene.add(o);
        }
      }
    }
    // windmills and floating stones on the highland, mine entrances on the mountain
    const wi = REGIONS.findIndex((g) => g.el === 'wind');
    for (let k = 0; k < 7; k++) {
      for (let t = 0; t < 30; t++) {
        const u = 55 + r() * 85, v = (r() * 2 - 1) * u * 0.45;
        const p = toWorld(wi, u, v);
        if (!free(p.x, p.z, 4)) continue;
        this.windmill(p.x, p.z, r() * TAU); this.addObstacle(p.x, p.z, 1.3);
        break;
      }
    }
    for (let k = 0; k < 14; k++) {
      const u = 50 + r() * 100, v = (r() < 0.5 ? -1 : 1) * (10 + r() * (u * 0.5 - 10)), p = toWorld(wi, u, v);
      const st = mk(GEO.rock, '#9aa49a', { s: [1 + r() * 1.5, 0.8 + r(), 1 + r() * 1.5], flat: true, ol: 0.05 });
      const top = mk(GEO.half, '#8cc46a', { p: [0, 0.6, 0], s: [0.95, 0.3, 0.95], ol: 0.05 }); st.add(top);
      const baseY = heightAt(p.x, p.z) + 13 + r() * 9, ph = r() * 6;
      st.position.set(p.x, baseY, p.z); this.scene.add(st);
      this.animated.push((t) => { st.position.y = baseY + Math.sin(t * 0.6 + ph) * 0.6; st.rotation.y = t * 0.05 + ph; });
    }
    const mi = REGIONS.findIndex((g) => g.el === 'metal');
    for (const side of [-1, 1]) for (const u of [70, 115]) {
      const v = side * (u * Math.tan(SECTOR / 2) - 6);
      const p = toWorld(mi, u, v);
      this.mineEntrance(p.x, p.z, Math.atan2(-(p.x - toWorld(mi, u, 0).x), -(p.z - toWorld(mi, u, 0).z)));
    }
  }

  windmill(x, z, rot) {
    const g = new THREE.Group(); g.position.set(x, heightAt(x, z) - 0.1, z); g.rotation.y = rot;
    g.add(mk(new THREE.CylinderGeometry(0.7, 1.2, 5, 8), '#eee4d0', { p: [0, 2.5, 0] }));
    g.add(mk(GEO.cone8, '#b5523a', { p: [0, 5.6, 0], s: [1.1, 1.3, 1.1] }));
    const hub = new THREE.Group(); hub.position.set(0, 4.4, 0.9); g.add(hub);
    hub.add(mk(GEO.ballS, '#6a4a30', { s: [0.25, 0.25, 0.25] }));
    for (let k = 0; k < 4; k++) {
      const b = new THREE.Group(); b.rotation.z = k * Math.PI / 2; hub.add(b);
      b.add(mk(GEO.box, '#f4f0e6', { p: [0, 1.5, 0], s: [0.55, 2.6, 0.06], ol: 0.03 }));
    }
    this.scene.add(g);
    const sp = 0.8 + Math.random() * 0.8;
    this.animated.push((t) => { hub.rotation.z = t * sp; });
  }
  mineEntrance(x, z, rot) {
    const g = new THREE.Group(); g.position.set(x, heightAt(x, z) - 0.2, z); g.rotation.y = rot;
    g.add(mk(GEO.box, '#2a2522', { p: [0, 1.4, -0.2], s: [2.6, 2.8, 0.4], ol: 0 }));
    for (const s of [-1, 1]) g.add(mk(GEO.box, '#8a5a30', { p: [s * 1.45, 1.5, 0], s: [0.35, 3, 0.35] }));
    g.add(mk(GEO.box, '#8a5a30', { p: [0, 3.05, 0], s: [3.6, 0.4, 0.45] }));
    // a little cart on rails
    const cart = new THREE.Group(); cart.position.set(0.5, 0, 2.4); g.add(cart);
    cart.add(mk(GEO.box, '#6b6f78', { p: [0, 0.65, 0], s: [1.1, 0.6, 1.5] }));
    cart.add(mk(GEO.oct, '#f2cf4a', { p: [0, 1.05, 0], s: [0.45, 0.35, 0.6], flat: true }));
    for (const a of [-1, 1]) for (const b of [-1, 1]) cart.add(mk(GEO.cyl, '#2e2e32', { p: [a * 0.58, 0.22, b * 0.5], r: [0, 0, Math.PI / 2], s: [0.22, 0.08, 0.22], ol: 0.03 }));
    for (const s of [-0.45, 0.45]) g.add(mk(GEO.box, '#5a4a3a', { p: [s, 0.05, 3], s: [0.1, 0.1, 6], ol: 0 }));
    this.scene.add(g);
    this.addObstacle(x, z, 1.8);
  }

  buildVillage() {
    const v = new THREE.Group(); this.scene.add(v);
    const at = (deg, d) => { const a = deg * Math.PI / 180; return [Math.sin(a) * d, -Math.cos(a) * d]; };
    const face = (x, z) => Math.atan2(-x, -z);   // turn toward the village centre
    const house = (type, x, z) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face(x, z);
      for (const pt of PROPS[type]) { const m = new THREE.Mesh(pt.g, toonMat(pt.c, { flat: pt.flat })); m.castShadow = true; m.receiveShadow = true; olMesh(m, 0.045); g.add(m); }
      v.add(g); this.addObstacle(x, z, 2.6);
      return g;
    };
    const npc = (kind, x, z, label, action) => {
      const b = folkBody(kind); b.root.position.set(x, 0, z); b.root.rotation.y = face(x, z); v.add(b.root);
      this.animated.push((t, dt) => b.update(t, 0, dt));
      this.addObstacle(x, z, 0.5);
      this.interactables.push({ x, z, r: 3.2, label, action, kind });
      return b;
    };
    // shop: a stall under an awning
    const [sx, sz] = at(30, 18);
    house('house', sx * 1.12, sz * 1.12);
    const stall = new THREE.Group(); stall.position.set(sx * 0.86, 0, sz * 0.86); stall.rotation.y = face(sx, sz); v.add(stall);
    stall.add(mk(GEO.box, '#a8743e', { p: [0, 0.5, 0], s: [3, 1, 1.1] }));
    stall.add(mk(GEO.box, '#e8553a', { p: [0, 2.3, 0.1], r: [0.3, 0, 0], s: [3.4, 0.12, 1.8] }));
    for (const s of [-1, 1]) stall.add(mk(GEO.cyl6, '#7a5232', { p: [s * 1.4, 1.2, 0.5], s: [0.08, 2.4, 0.08] }));
    for (let k = 0; k < 5; k++) stall.add(mk(GEO.box, ['#f2cf4a', '#ffffff', '#ff8f6a', '#8fd8f2', '#b4e07a'][k], { p: [-1.1 + k * 0.55, 1.12, 0], s: [0.3, 0.25, 0.4], ol: 0.03 }));
    this.addObstacle(sx * 0.86, sz * 0.86, 1.6);
    npc('shop', sx * 0.72, sz * 0.72, () => T('shop'), 'shop');
    // ranch: a fenced paddock
    const [rx, rz] = at(90, 19);
    house('houseB', rx * 1.18, rz * 1.18);
    const pen = new THREE.Group(); pen.position.set(rx, 0, rz); v.add(pen);
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * TAU, f = new THREE.Group();
      f.position.set(Math.cos(a) * 4.2, 0, Math.sin(a) * 4.2); f.rotation.y = -a;
      for (const pt of PROPS.fence) { const m = new THREE.Mesh(pt.g, toonMat(pt.c)); m.castShadow = true; olMesh(m, 0.03); f.add(m); }
      if (k !== 5) pen.add(f);
    }
    this.ranchPen = { x: rx, z: rz };
    npc('ranch', rx * 0.72, rz * 0.72, () => T('ranch'), 'ranch');
    // fusion altar: a round stone dais with two pillars and a spinning ring
    const [fx, fz] = at(150, 18);
    const alt = new THREE.Group(); alt.position.set(fx, 0, fz); v.add(alt);
    alt.add(mk(GEO.cyl, '#b9b3c8', { p: [0, 0.25, 0], s: [3.2, 0.5, 3.2] }));
    alt.add(mk(GEO.cyl, '#9a8fb8', { p: [0, 0.6, 0], s: [2.2, 0.3, 2.2] }));
    for (const s of [-1, 1]) {
      alt.add(mk(GEO.cyl6, '#7b6f9c', { p: [s * 2.4, 1.8, 0], s: [0.35, 3.6, 0.35], flat: true }));
      alt.add(mk(GEO.oct, '#c48cf2', { p: [s * 2.4, 3.9, 0], s: [0.4, 0.55, 0.4], flat: true, emissive: '#5a2a8a' }));
    }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 8, 40), new THREE.MeshBasicMaterial({ color: '#d8a8ff' }));
    ring.position.set(0, 2, 0); alt.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.06, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffe08a' }));
    ring2.position.set(0, 2, 0); alt.add(ring2);
    this.animated.push((t) => { ring.rotation.set(t * 0.9, t * 0.6, 0); ring2.rotation.set(-t * 0.7, 0, t * 1.1); ring.position.y = ring2.position.y = 2 + Math.sin(t * 1.5) * 0.15; });
    this.addObstacle(fx, fz, 3.3);
    npc('fusion', fx * 0.7, fz * 0.7, () => T('fusion'), 'fusion');
    // the spirit spring: a pool with glowing water
    const [px, pz] = at(210, 17);
    const pool = new THREE.Group(); pool.position.set(px, 0, pz); v.add(pool);
    pool.add(mk(GEO.cyl, '#b8b0a0', { p: [0, 0.2, 0], s: [3, 0.4, 3], flat: true }));
    const wat = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32), new THREE.MeshBasicMaterial({ color: '#7ee8e0' }));
    wat.rotation.x = -Math.PI / 2; wat.position.y = 0.42; pool.add(wat);
    const sparks = [];
    for (let k = 0; k < 8; k++) { const s = new THREE.Mesh(GEO.oct, new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.scale.setScalar(0.12); pool.add(s); sparks.push(s); }
    this.animated.push((t) => {
      wat.material.color.setHSL(0.48, 0.65, 0.68 + Math.sin(t * 2) * 0.05);
      sparks.forEach((s, k) => { const ph = (t * 0.4 + k / 8) % 1; s.position.set(Math.cos(k * 2.3) * 1.6, 0.5 + ph * 2.2, Math.sin(k * 2.3) * 1.6); s.scale.setScalar(0.14 * (1 - ph)); s.rotation.y = t * 3; });
    });
    this.addObstacle(px, pz, 3);
    npc('spring', px * 0.72, pz * 0.72, () => T('spring'), 'spring');
    // the elder's house
    const [ex, ez] = at(270, 18);
    house('houseB', ex * 1.15, ez * 1.15);
    npc('elder', ex * 0.8, ez * 0.8, () => T('elder'), 'elder');
    // more homes
    for (const [deg, d, t] of [[330, 19, 'house'], [345, 23, 'houseB'], [315, 23.5, 'house'], [120, 23, 'house'], [180, 22, 'houseB'], [240, 23, 'house'], [60, 22.5, 'houseB']]) {
      const [x, z] = at(deg, d);
      if (polar(x, z).v ** 2 < 16) continue;
      house(t, x, z);
    }
    // the seal circle in the middle: six pillars, one per region, lit when its seal is back
    this.sealOrbs = [];
    REGIONS.forEach((reg, i) => {
      const p = toWorld(i, 6.5, 0);
      v.add(mk(GEO.cyl6, '#d8d0bc', { p: [p.x, 1.2, p.z], s: [0.5, 2.4, 0.5], flat: true }));
      const orb = new THREE.Mesh(GEO.ballS, new THREE.MeshBasicMaterial({ color: '#555555' }));
      orb.scale.setScalar(0.45); orb.position.set(p.x, 2.85, p.z); v.add(orb); olMesh(orb, 0.04);
      this.sealOrbs.push({ orb, el: reg.el });
      this.addObstacle(p.x, p.z, 0.6);
    });
    v.add(mk(GEO.cyl, '#bdb49c', { p: [0, 0.06, 0], s: [4, 0.12, 4], flat: true, ol: 0.03 }));
    // the gate that opens when all six are back
    const portal = new THREE.Group(); portal.position.set(0, 0, 0); v.add(portal);
    const swirl = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.35, 12, 40), new THREE.MeshBasicMaterial({ color: '#7a3ad8' }));
    swirl.position.y = 2.3; portal.add(swirl);
    const core = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ color: '#1a0a2a', side: THREE.DoubleSide }));
    core.position.y = 2.3; portal.add(core);
    portal.visible = false; this.portal = portal;
    this.animated.push((t) => { if (portal.visible) { swirl.rotation.z = t * 2; swirl.scale.setScalar(1 + Math.sin(t * 3) * 0.05); portal.rotation.y = this.yaw; } });
    this.interactables.push({ x: 0, z: 0, r: 8, label: () => T('sealGate'), action: 'gate', kind: 'gate' });
    // a signpost at each gate: the element, the region's name in both languages, its levels
    REGIONS.forEach((reg, i) => {
      const p = toWorld(i, R_VILLAGE - 4.5, 4.6);
      const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = -i * SECTOR; v.add(g);
      g.add(mk(GEO.cyl6, '#7a5232', { p: [0, 1.1, 0], s: [0.12, 2.2, 0.12] }));
      const c = document.createElement('canvas'); c.width = 256; c.height = 128;
      const x = c.getContext('2d');
      x.fillStyle = '#f2e3c0'; x.fillRect(0, 0, 256, 128);
      x.strokeStyle = '#5a3a20'; x.lineWidth = 8; x.strokeRect(4, 4, 248, 120);
      x.fillStyle = EL[reg.el].color; x.beginPath(); x.arc(48, 64, 34, 0, TAU); x.fill();
      x.strokeStyle = '#141414'; x.lineWidth = 4; x.stroke();
      x.fillStyle = '#fff'; x.font = 'bold 44px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(EL[reg.el].zh, 48, 66);
      x.fillStyle = '#3a2614'; x.textAlign = 'left';
      x.font = 'bold 30px sans-serif'; x.fillText(reg.zh, 94, 34);
      x.font = '18px sans-serif'; x.fillText(reg.en, 94, 68);
      x.font = 'bold 20px sans-serif'; x.fillText(`Lv ${reg.lv[0]}–${reg.lv[1]}`, 94, 100);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const wood = toonMat('#8a5a30'), face = new THREE.MeshBasicMaterial({ map: tex });
      const board = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.1), [wood, wood, wood, wood, face, wood]);
      board.position.y = 2.1; board.castShadow = true; olMesh(board, 0.03);
      g.add(board);
    });
    this.villageSpots = this.interactables.map((o) => ({ x: o.x, z: o.z }));
  }

  buildShrines() {
    REGIONS.forEach((reg, i) => {
      const p = toWorld(i, R_BOSS, 0);
      const y = Math.max(heightAt(p.x, p.z), (walkY(p.x, p.z) ?? 0));
      const g = new THREE.Group(); g.position.set(p.x, y, p.z); g.rotation.y = -i * SECTOR; this.scene.add(g);
      const col = EL[reg.el].color;
      g.add(mk(GEO.cyl, '#cfc6b0', { p: [0, 0.2, 0], s: [7, 0.6, 7], flat: true }));
      g.add(mk(GEO.cyl, col, { p: [0, 0.55, 0], s: [5.5, 0.2, 5.5] }));
      for (let k = 0; k < 6; k++) {
        const a = k / 6 * TAU;
        g.add(mk(GEO.cyl6, '#b8ae98', { p: [Math.cos(a) * 6.3, 2, Math.sin(a) * 6.3], s: [0.45, 4, 0.45], flat: true }));
        g.add(mk(GEO.oct, col, { p: [Math.cos(a) * 6.3, 4.4, Math.sin(a) * 6.3], s: [0.3, 0.45, 0.3], flat: true }));
      }
      const shard = mk(GEO.oct, col, { p: [0, 5.6, 0], s: [0.6, 1, 0.6], flat: true, emissive: col, ol: 0.05 });
      g.add(shard);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = 30; beam.visible = false; g.add(beam);
      const s = { reg, i, g, x: p.x, z: p.z, y, shard, beam, boss: null, bossId: null, sec: false };
      this.shrines.push(s);
      this.animated.push((t) => { shard.rotation.y = t * 1.2; shard.position.y = 5.6 + Math.sin(t * 2 + i) * 0.25; beam.material.opacity = 0.25 + Math.sin(t * 2) * 0.08; });
      this.interactables.push({ x: p.x, z: p.z, r: 8.5, label: () => s.bossId ? N(MON[s.bossId]) : N(reg), action: 'boss', shrine: s, kind: 'boss' });
      this.addObstacle(p.x, p.z, 2.2);
    });
  }

  // show the lords still waiting, the seals taken, and the four greater lords after the final battle
  refreshShrines() {
    const st = this.game.state;
    for (const s of this.shrines) {
      const beat = st.beaten.includes(s.reg.boss);
      let want = null, sec = false;
      if (!beat) want = s.reg.boss;
      else if (st.finalBeaten && s.reg.secret && !st.beaten.includes(s.reg.secret)) { want = s.reg.secret; sec = true; }
      s.shard.visible = !st.shards.includes(s.reg.el);
      s.beam.visible = st.shards.includes(s.reg.el);
      if (want !== s.bossId) {
        if (s.boss) { s.g.remove(s.boss.root); s.boss = null; }
        s.bossId = want; s.sec = sec;
        if (want) {
          const b = monsterBody(want, { scale: 1.35 });
          b.root.position.set(0, 0.65, 0);
          s.g.add(b.root); s.boss = b;
        }
      }
    }
    for (const o of this.sealOrbs) {
      const on = st.shards.includes(o.el);
      o.orb.material.color.set(on ? EL[o.el].color : '#555555');
    }
    this.portal.visible = st.shards.length >= 6;
  }

  buildSky() {
    const clouds = [];
    const r = rng(9);
    for (let k = 0; k < 18; k++) {
      const g = new THREE.Group();
      for (let j = 0; j < 4; j++) g.add(mk(GEO.ballS, '#ffffff', { p: [j * 2.2 - 3, r() * 0.8, r() * 1.5], s: [2 + r() * 1.5, 1.2 + r() * 0.6, 1.8], ol: 0.06, shadow: false }));
      const a = r() * TAU, d = 30 + r() * 140;
      g.position.set(Math.sin(a) * d, 32 + r() * 14, -Math.cos(a) * d);
      this.scene.add(g); clouds.push({ g, sp: 0.6 + r() });
    }
    this.animated.push((t, dt) => { for (const c of clouds) { c.g.position.x += c.sp * dt; if (c.g.position.x > 190) c.g.position.x = -190; } });
  }

  setPlayer(look) {
    if (this.player.body) this.playerRoot.remove(this.player.body.root);
    this.player.body = tamerBody(look);
    this.playerRoot.add(this.player.body.root);
  }
  teleport(x, z, rot = Math.PI) {
    this.player.x = x; this.player.z = z; this.player.rot = rot;
    this.player.y = walkY(x, z) ?? 0;
    this.yaw = rot + Math.PI;
    for (const w of this.wild) this.scene.remove(w.body.root);
    this.wild = [];
    this.fill = true;
    this.cam.position.set(x + Math.sin(this.yaw) * this.zoom, this.player.y + 6, z + Math.cos(this.yaw) * this.zoom);
  }

  // ---- wild monsters ----
  spawnOne(near = false) {
    const st = this.game.state;
    const P = this.player;
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * TAU, d = near ? 14 + Math.random() * 30 : 30 + Math.random() * 26;
      const x = P.x + Math.sin(a) * d, z = P.z - Math.cos(a) * d;
      const p = polar(x, z);
      if (p.r < R_START - 2 || p.r > R_EDGE - 4) continue;
      if (this.blocked(x, z, 1)) continue;
      if (this.shrines.some((s) => Math.hypot(s.x - x, s.z - z) < 16)) continue;
      const reg = REGIONS[p.i], depth = depthAt(x, z);
      let id, lv;
      const mythOk = st.finalBeaten && depth > 0.75 && Math.random() < 0.03;
      if (mythOk) {
        const ms = MYTHS.filter((m) => MON[m].element === reg.el && m !== 'hellknight');
        id = ms[Math.floor(Math.random() * ms.length)] || null;
      }
      if (!id) {
        const table = spawnTable(reg.el, depth);
        let sum = table.reduce((s, [, w]) => s + w, 0), roll = Math.random() * sum;
        for (const [mid, w] of table) { roll -= w; if (roll <= 0) { id = mid; break; } }
        id ||= table[0][0];
      }
      lv = Math.round(reg.lv[0] + (reg.lv[1] - reg.lv[0]) * depth + (Math.random() * 2 - 1));
      if (st.finalBeaten) lv += Math.round(depth * 8);
      if (MON[id].myth) lv = Math.max(lv, 45);
      lv = Math.max(2, lv);
      const body = monsterBody(id);
      body.root.position.set(x, walkY(x, z) ?? 0, z);
      body.root.rotation.y = Math.random() * TAU;
      this.scene.add(body.root);
      const top = Math.max(1, ...st.party.map((m) => m.lv));
      const w = { id, lv, body, x, z, home: { x, z }, target: null, wait: Math.random() * 2, t: Math.random() * 10,
        speed: MON[id].family === 'beast' ? 3.2 : MON[id].family === 'slime' ? 2 : 2.5, region: reg, depth,
        aggro: lv >= top - 1 || Math.random() < 0.35, stun: 0, mark: null };
      this.wild.push(w);
      return w;
    }
    return null;
  }
  removeWild(w) { this.scene.remove(w.body.root); this.wild = this.wild.filter((x) => x !== w); }
  calmAround(sec = 3) {
    this.player.immune = sec;
    for (const w of this.wild) if (Math.hypot(w.x - this.player.x, w.z - this.player.z) < 9) { w.stun = sec + 1; w.target = null; }
  }
  updateWild(dt) {
    const P = this.player;
    const inVillage = Math.hypot(P.x, P.z) < R_VILLAGE + 2;
    const want = inVillage ? 4 : 9;
    for (const w of [...this.wild]) if (Math.hypot(w.x - P.x, w.z - P.z) > 75) this.removeWild(w);
    this.spawnT = (this.spawnT || 0) - dt;
    if (this.fill) { this.fill = false; for (let k = 0; k < 6; k++) this.spawnOne(true); }
    else if (this.wild.length < want && this.spawnT <= 0) { this.spawnOne(this.wild.length < 4); this.spawnT = 0.35; }
    let hit = null;
    for (const w of this.wild) {
      w.t += dt;
      const dx = P.x - w.x, dz = P.z - w.z, dist = Math.hypot(dx, dz);
      let moving = false, sp = w.speed;
      if (w.stun > 0) { w.stun -= dt; }
      else if (w.aggro && dist < 8 && P.immune <= 0 && !inVillage) {
        w.target = { x: P.x, z: P.z }; sp *= 1.45; w.chasing = true;
      } else if (w.chasing) { w.chasing = false; w.target = null; }
      if (!w.target && w.stun <= 0 && (w.wait -= dt) <= 0) {
        const a = Math.random() * TAU, d = Math.random() * 9;
        w.target = { x: w.home.x + Math.sin(a) * d, z: w.home.z + Math.cos(a) * d };
      }
      if (w.target && w.stun <= 0) {
        const tx = w.target.x - w.x, tz = w.target.z - w.z, td = Math.hypot(tx, tz);
        if (td < 0.4) { w.target = null; w.wait = 1 + Math.random() * 3; }
        else {
          const want2 = Math.atan2(tx, tz);
          let dd = want2 - w.body.root.rotation.y; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
          w.body.root.rotation.y += Math.sign(dd) * Math.min(Math.abs(dd), dt * 5);
          if (Math.abs(dd) < 0.8) {
            const nx = w.x + Math.sin(w.body.root.rotation.y) * sp * dt, nz = w.z + Math.cos(w.body.root.rotation.y) * sp * dt;
            const np = polar(nx, nz);
            if (!this.blocked(nx, nz, 0.5) && np.r > R_START - 4 && np.r < R_EDGE - 3) { w.x = nx; w.z = nz; moving = true; }
            else { w.target = null; w.wait = 0.5; }
          }
        }
      }
      const y = walkY(w.x, w.z) ?? 0;
      w.body.root.position.set(w.x, y, w.z);
      const vis = dist < 62;
      w.body.root.visible = vis;
      if (vis) w.body.update(w.t, moving, this.cam);
      this.markChase(w);
      if (!hit && P.immune <= 0 && dist < w.body.radius + 0.55 && !inVillage) hit = w;
    }
    return hit;
  }
  markChase(w) {
    if (w.chasing && !w.mark) {
      w.mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: bangTex(), depthTest: false }));
      w.mark.scale.set(0.7, 0.7, 1); w.mark.renderOrder = 10;
      w.mark.position.y = w.body.height / (w.body.root.scale.y || 1) + 0.6;
      w.body.root.add(w.mark);
    } else if (!w.chasing && w.mark) { w.body.root.remove(w.mark); w.mark = null; }
  }

  // ---- each frame ----
  // input: { mx, mz (stick, -1..1, up = forward), run, turn }
  update(dt, input) {
    this.time += dt;
    const P = this.player;
    if (P.immune > 0) P.immune -= dt;
    this.yaw += (input.turn || 0) * dt * 2.2;
    // move relative to the camera
    const len = Math.min(1, Math.hypot(input.mx, input.mz));
    let speed = 0;
    if (len > 0.08) {
      const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);    // camera forward on the ground
      const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw);
      let dx = fx * input.mz + rx * input.mx, dz = fz * input.mz + rz * input.mx;
      const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
      speed = (input.run ? 11 : 7.5) * len;
      const step = speed * dt;
      // step, then push out of any obstacle touched: this slides along trees and rocks instead of sticking
      let nx = P.x + dx * step, nz = P.z + dz * step;
      for (let it = 0; it < 2; it++) {
        for (const o of this.near(nx, nz)) {
          const ox = nx - o.x, oz = nz - o.z, d = Math.hypot(ox, oz), m = o.r + 0.4;
          if (d < m) { if (d > 1e-4) { nx = o.x + ox / d * m; nz = o.z + oz / d * m; } else nx = o.x + m; }
        }
      }
      if (walkY(nx, nz) != null) { P.x = nx; P.z = nz; }
      else if (walkY(P.x + dx * step, P.z) != null && !this.blocked(P.x + dx * step, P.z)) P.x += dx * step;
      else if (walkY(P.x, P.z + dz * step) != null && !this.blocked(P.x, P.z + dz * step)) P.z += dz * step;
      else speed = 0;
      const want = Math.atan2(dx, dz);
      let dd = want - P.rot; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
      P.rot += dd * Math.min(1, dt * 12);
      this.stepT = (this.stepT || 0) + dt * speed;
    }
    P.speed = speed;
    const gy = walkY(P.x, P.z) ?? P.y;
    P.y += (gy - P.y) * Math.min(1, dt * 15);
    this.playerRoot.position.set(P.x, P.y, P.z);
    this.playerRoot.rotation.y = P.rot;
    P.body?.update(this.time, speed, dt);
    for (const f of this.animated) f(this.time, dt);
    for (const s of this.shrines) if (s.boss) s.boss.update(this.time, false, this.cam);
    // camera: behind and above, smoothed, kept above the ground
    const cd = this.zoom * (this.cam.aspect < 0.9 ? 1.25 : 1), cp = this.pitch;
    const tx = P.x + Math.sin(this.yaw) * cd * Math.cos(cp), tz = P.z + Math.cos(this.yaw) * cd * Math.cos(cp);
    let ty = P.y + 1.2 + cd * Math.sin(cp);
    ty = Math.max(ty, heightAt(tx, tz) + 1.2);
    const k = Math.min(1, dt * 8);
    this.cam.position.x += (tx - this.cam.position.x) * k;
    this.cam.position.y += (ty - this.cam.position.y) * k;
    this.cam.position.z += (tz - this.cam.position.z) * k;
    this.cam.lookAt(P.x, P.y + 1.1, P.z);
    // the sun follows, so shadows stay sharp near the tamer
    this.sun.position.set(P.x + 18, P.y + 36, P.z + 12); this.sun.target.position.set(P.x, P.y, P.z);
    // the sky takes the colour of the region
    const reg = regionAt(P.x, P.z);
    const skyWant = SKY[reg ? reg.el : 'village'];
    this.sky.lerp(skyWant, Math.min(1, dt * 1.5));
    this.scene.background.copy(this.sky); this.scene.fog.color.copy(this.sky);
    const hit = this.updateWild(dt);
    const ev = {};
    if (hit) ev.encounter = hit;
    if (reg !== this.regionNow) { ev.region = { from: this.regionNow, to: reg }; this.regionNow = reg; }
    return ev;
  }
  // the nearest thing to talk to
  nearInteract() {
    const P = this.player;
    let best = null, bd = 1e9;
    for (const o of this.interactables) {
      if (o.kind === 'boss' && !o.shrine.bossId && o.shrine.shard.visible === false) continue;
      const d = Math.hypot(o.x - P.x, o.z - P.z);
      if (d < o.r && d < bd) { best = o; bd = d; }
    }
    return best;
  }

  // ---- the minimap ----
  buildMinimapBase() {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), k = S / (2 * (R_EDGE + 6)), col = new THREE.Color();
    const img = g.createImageData(S, S);
    for (let py = 0; py < S; py++) for (let px = 0; px < S; px++) {
      const x = (px - S / 2) / k, z = (py - S / 2) / k, r = Math.hypot(x, z), o = (py * S + px) * 4;
      if (r > R_EDGE + 4) { img.data[o + 3] = 0; continue; }
      const h = heightAt(x, z);
      groundColor(x, z, h, col);
      const p = polar(x, z);
      if (p.i === LAKE_I && walkY(x, z) == null && r < R_EDGE - 4) col.set('#4aa3d8');
      img.data[o] = col.r * 255; img.data[o + 1] = col.g * 255; img.data[o + 2] = col.b * 255; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1;
    for (let i = 0; i < 6; i++) { const a = (i + 0.5) * SECTOR; g.beginPath(); g.moveTo(S / 2 + Math.sin(a) * (R_VILLAGE + 2) * k, S / 2 - Math.cos(a) * (R_VILLAGE + 2) * k); g.lineTo(S / 2 + Math.sin(a) * R_EDGE * k, S / 2 - Math.cos(a) * R_EDGE * k); g.stroke(); }
    g.beginPath(); g.arc(S / 2, S / 2, R_VILLAGE * k, 0, TAU); g.stroke();
    this.mapBase = c; this.mapK = k;
  }
  drawMinimap(cv, lang) {
    const g = cv.getContext('2d'), S = cv.width, k = this.mapK * S / 256, P = this.player;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1, 0, TAU); g.clip();
    // north up, centred on the world; the whole map fits
    g.drawImage(this.mapBase, 0, 0, S, S);
    // region labels (element characters)
    g.font = `bold ${Math.round(S * 0.075)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    REGIONS.forEach((reg, i) => {
      const p = toWorld(i, 95, 0);
      g.fillStyle = 'rgba(255,255,255,.9)'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
      const ch = lang === 'zh' ? EL[reg.el].zh : EL[reg.el].en[0];
      g.strokeText(ch, S / 2 + p.x * k, S / 2 + p.z * k); g.fillText(ch, S / 2 + p.x * k, S / 2 + p.z * k);
    });
    for (const s of this.shrines) {
      const x = S / 2 + s.x * k, y = S / 2 + s.z * k;
      g.fillStyle = s.bossId ? (s.sec ? '#b060ff' : '#e83a3a') : '#ffffff';
      g.strokeStyle = '#000'; g.lineWidth = 1.5;
      g.beginPath(); g.arc(x, y, S * 0.025, 0, TAU); g.fill(); g.stroke();
    }
    if (this.portal.visible) { g.fillStyle = '#b060ff'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.03, 0, TAU); g.fill(); }
    // the tamer: an arrow the way the camera looks
    const x = S / 2 + P.x * k, y = S / 2 + P.z * k;
    g.translate(x, y); g.rotate(Math.PI - P.rot);
    g.fillStyle = '#ffe04a'; g.strokeStyle = '#000'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(0, -S * 0.05); g.lineTo(S * 0.032, S * 0.035); g.lineTo(0, S * 0.015); g.lineTo(-S * 0.032, S * 0.035); g.closePath(); g.fill(); g.stroke();
    g.restore();
  }
}
const SKY = {
  village: new THREE.Color('#9cc6e8'), wood: new THREE.Color('#a4d4c0'), water: new THREE.Color('#92c4ee'),
  fire: new THREE.Color('#d29a82'), earth: new THREE.Color('#eac898'), metal: new THREE.Color('#b4c0d2'), wind: new THREE.Color('#a4e2f2'),
};
let bang = null;
function bangTex() {
  if (bang) return bang;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#ffdf3a'; g.strokeStyle = '#000'; g.lineWidth = 5;
  g.beginPath(); g.arc(32, 32, 26, 0, TAU); g.fill(); g.stroke();
  g.fillStyle = '#d11'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 34);
  bang = new THREE.CanvasTexture(c); bang.colorSpace = THREE.SRGBColorSpace;
  return bang;
}
export { toWorld, heightOf, SECTOR };
