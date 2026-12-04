// The kit the cartoon 3D monsters are built with (toon3d.js and the family files in toon/): the look (flat cel shading
// in three tones and a thick black outline, like the paintings), simple parts, eyes and marks, and shared motions.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---- the look ----
const ramp = (() => {
  const d = new Uint8Array([95, 95, 95, 255, 178, 178, 178, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
})();
const mats = new Map();
export const toon = (color) => { if (!mats.has(color)) mats.set(color, new THREE.MeshToonMaterial({ color, gradientMap: ramp })); return mats.get(color); };
export const flat = (color) => { const k = 'flat' + color; if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color })); return mats.get(k); };
export const INK = '#141414';
function outlineMat(width) {
  const k = 'ol' + width;
  if (mats.has(k)) return mats.get(k);
  const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
  // pushed out in camera space, so the line is equally thick on every part, however the part is scaled
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );\n mvPosition.xyz += normalize( normalMatrix * normal ) * ${width.toFixed(4)};\n gl_Position = projectionMatrix * mvPosition;`);
  };
  mats.set(k, m);
  return m;
}
// the black outline: the same shape drawn behind, back faces only, pushed out along its normals (width in world units)
export function outline(mesh, width = 0.026) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(width));
  o.raycast = () => {};
  mesh.add(o);
  return o;
}
// a part: geometry, colour, place; outlined unless ol is 0; flat (unshaded) for eyes and marks
export function part(parent, geom, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], ol = 0.04, unlit = false } = {}) {
  const m = new THREE.Mesh(geom, unlit ? flat(color) : toon(color));
  m.position.set(...p); m.rotation.set(...r); m.scale.set(...s);
  m.castShadow = !unlit;
  if (ol) outline(m, ol >= 0.1 ? 0.022 : 0.028);   // big parts a bold line, small parts a lighter one
  parent.add(m);
  return m;
}
export const G = {
  ball: new THREE.SphereGeometry(1, 40, 28),
  ballLo: new THREE.SphereGeometry(1, 16, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 24),
  cone: new THREE.ConeGeometry(1, 1, 24),
  cap: new THREE.CapsuleGeometry(0.5, 1, 8, 16),
};
// a dot eye with a white glint; returns the group so it can blink
export function eye(parent, x, y, z, r = 0.11, color = INK) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  part(g, G.ballLo, color, { s: [r, r * 1.15, r * 0.55], ol: 0, unlit: true });
  part(g, G.ballLo, '#ffffff', { p: [-r * 0.3, r * 0.4, r * 0.45], s: [r * 0.32, r * 0.32, r * 0.2], ol: 0, unlit: true });
  return g;
}
// a curved mark (smile, frown, brow): a piece of torus
export function arc(parent, r, tube, angle, { p, rz = 0, rx = 0, color = INK }) {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 20, angle), flat(color));
  m.position.set(...p); m.rotation.set(rx, 0, rz); parent.add(m); return m;
}
// a flat shape given as points, extruded thin (wings, leaves, flames), so the outline works on it
export function slab(points, depth = 0.05) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2, curveSegments: 12 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals();
  return g;
}
export function smoothShape(points, n = 8) {   // a closed outline through the points, smoothed
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true);
  return c.getPoints(points.length * n).map((v) => [v.x, v.y]);
}
// shared motion: a hop with squash and stretch, or a slow breath when still
export function hop(body, t, moving, { rate = 1.6, height = 0.45, squash = 0.18 } = {}) {
  if (moving) {
    const ph = (t * rate) % 1, h = Math.sin(ph * Math.PI);
    const land = ph < 0.12 ? 1 - ph / 0.12 : ph > 0.9 ? (ph - 0.9) / 0.1 : 0;
    body.position.y = h * height;
    body.scale.set(1 + squash * land - 0.05 * h, 1 - squash * 1.2 * land + 0.1 * h, 1 + squash * land - 0.05 * h);
    return h;
  }
  const b = Math.sin(t * 2.4) * 0.025;
  body.position.y = 0; body.scale.set(1 + b, 1 - b, 1 + b);
  return 0;
}
export function waddle(body, t, moving, { rate = 2.2, roll = 0.12, bob = 0.06 } = {}) {
  const s = moving ? t * Math.PI * rate : 0;
  body.rotation.z = moving ? Math.sin(s) * roll : Math.sin(t * 1.5) * 0.02;
  body.position.y = moving ? Math.abs(Math.sin(s)) * bob : 0;
}
export const blink = (t, eyes, every = 3.2, off = 0) => { for (const e of eyes) e.scale.y = ((t + off) % every) < 0.12 ? 0.15 : 1; };

