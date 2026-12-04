// The cartoon (勇者風) monsters as real 3D, built in code from their paintings: flat cel shading in three tones and a
// thick black outline, like the paintings. build(id) returns { root, update(t, moving) }: root stands on the ground at
// the origin, about 1.5 units tall, facing +z; update animates it (t in seconds, moving: walking or standing).
// The first ten are here; the hundred more (eight families) are in toon/<family>.js, each exporting { id: builder }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon, outline, flat, INK, part, G, eye, arc, slab, smoothShape, hop, waddle, blink } from './toonkit.js';
import * as FAMILIES from './toon/index.js';
export { toon, outline };

// ---- the monsters ----
const B = {};

B.jellybud = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const g = new THREE.SphereGeometry(1, 72, 48), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const y = v.y, spread = 1 + 0.28 * Math.max(0, -y) + 0.06 * Math.sin(v.x * 5) * Math.cos(v.z * 4) * (1 - Math.abs(y));
    v.x *= 1.35 * spread; v.z *= 1.05 * spread; v.y = y > 0 ? y * 0.78 : y * 0.42;
    pa.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  part(body, g, '#8cc46b', { p: [0, 0.42, 0], ol: 0.045 });
  for (const [x, y, z, s] of [[-0.55, 1.02, 0.55, 0.16], [-0.25, 1.12, 0.6, 0.08], [0.75, 0.75, 0.62, 0.07]]) part(body, G.ballLo, '#ffffff', { p: [x, y, z], s: [s * 1.4, s * 0.8, s * 0.5], ol: 0, unlit: true });
  const eyes = [eye(body, -0.36, 0.72, 0.93, 0.13), eye(body, 0.36, 0.72, 0.93, 0.13)];
  arc(body, 0.13, 0.028, Math.PI, { p: [0, 0.63, 1.06], rz: Math.PI, rx: -0.35 });
  const sprout = new THREE.Group(); sprout.position.set(0.05, 1.05, 0.05); body.add(sprout);
  part(sprout, G.cyl, '#5f9a3e', { p: [0, 0.17, 0], s: [0.04, 0.35, 0.04], ol: 0.6 });
  for (const s of [-1, 1]) part(sprout, G.ball, '#7fbf55', { p: [s * 0.2, 0.36, 0], r: [0, 0, s * -0.45], s: [0.25, 0.065, 0.14], ol: 0.12 });
  return { root, update(t, moving) { const h = hop(body, t, moving); sprout.rotation.z = Math.sin(t * 10) * 0.25 * (moving ? 0.3 + h : 0.3); blink(t, eyes); } };
};

B.mushpike = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the stem body: a squat beige barrel with stubby feet
  part(body, G.ball, '#efe3cf', { p: [0, 0.5, 0], s: [0.55, 0.5, 0.5], ol: 0.07 });
  for (const s of [-1, 1]) part(body, G.ball, '#e2d2b8', { p: [s * 0.24, 0.08, 0.08], s: [0.17, 0.1, 0.2], ol: 0.2 });
  // the cap: a red dome with white spots
  const cap = new THREE.Group(); cap.position.set(0, 0.88, 0); cap.rotation.z = 0.12; body.add(cap);
  const capG = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
  part(cap, capG, '#d8443a', { s: [0.85, 0.62, 0.8], ol: 0.05 });
  part(cap, G.cyl, '#f1e6d2', { p: [0, 0.03, 0], s: [0.8, 0.04, 0.75], ol: 0.05 });
  const spots = [[0, 0.98], [0.6, 0.55], [-0.6, 0.6], [0.35, 0.8], [-0.3, 0.85], [0.75, 0.25], [-0.78, 0.3], [0, 0.6]];
  spots.forEach(([a, h], i) => {
    const th = (i * 2.4) % (Math.PI * 2), rr = Math.sqrt(1 - h * h);
    const x = Math.cos(th) * rr * 0.85, z = Math.sin(th) * rr * 0.8, y = h * 0.62;
    const d = part(cap, G.cyl, '#fbf5ea', { p: [x, y, z], s: [0.1 + (i % 3) * 0.03, 0.02, 0.1 + (i % 3) * 0.03], ol: 0 });
    d.lookAt(cap.localToWorld(new THREE.Vector3(x * 2, y * 2, z * 2))); d.rotateX(Math.PI / 2);
  });
  // an angry little face
  const eyes = [eye(body, -0.17, 0.6, 0.47, 0.06), eye(body, 0.17, 0.6, 0.47, 0.06)];
  for (const s of [-1, 1]) { const br = part(body, G.cyl, INK, { p: [s * 0.18, 0.72, 0.46], r: [Math.PI / 2, 0, s * 0.5], s: [0.022, 0.03, 0.12], ol: 0, unlit: true }); br.rotation.set(0, 0, Math.PI / 2 + s * -0.45); }
  arc(body, 0.07, 0.016, Math.PI, { p: [0, 0.44, 0.5], rx: -0.3 });
  // the spear, in the right hand
  const arm = new THREE.Group(); arm.position.set(0.5, 0.5, 0.15); body.add(arm);
  part(arm, G.ball, '#efe3cf', { s: [0.1, 0.1, 0.1], ol: 0.3 });
  part(arm, G.cyl, '#8a5a2b', { p: [0, 0.35, 0], s: [0.035, 1.3, 0.035], ol: 0.6 });
  part(arm, G.cone, '#c9ccd2', { p: [0, 1.08, 0], s: [0.07, 0.2, 0.07], ol: 0.3 });
  return { root, update(t, moving) { waddle(body, t, moving, { rate: 2.4, roll: 0.14, bob: 0.08 }); arm.rotation.x = moving ? Math.sin(t * 7.5) * 0.15 : 0; blink(t, eyes, 3.6, 1); } };
};

B.batcat = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fly = new THREE.Group(); fly.position.y = 0.65; body.add(fly);
  part(fly, G.ball, '#2b2830', { s: [0.62, 0.55, 0.52], ol: 0.06 });
  part(fly, G.ball, '#8d8892', { p: [0, -0.12, 0.25], s: [0.42, 0.36, 0.32], ol: 0 });
  for (const s of [-1, 1]) part(fly, G.cone, '#2b2830', { p: [s * 0.3, 0.55, 0], r: [0, 0, s * -0.35], s: [0.17, 0.32, 0.12], ol: 0.12 });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.2, 0.12, 0.47); fly.add(e); eyes.push(e);
    part(e, G.ballLo, '#f2c843', { s: [0.1, 0.11, 0.05], ol: 0, unlit: true });
    part(e, G.ballLo, INK, { p: [0, 0, 0.03], s: [0.035, 0.08, 0.03], ol: 0, unlit: true });
  }
  // the grin with teeth
  const grin = arc(fly, 0.14, 0.022, Math.PI, { p: [0, -0.04, 0.5], rz: Math.PI, rx: -0.3 });
  for (const x of [-0.07, 0, 0.07]) part(fly, G.cone, '#ffffff', { p: [x, -0.1, 0.5], r: [Math.PI, 0, 0], s: [0.025, 0.05, 0.02], ol: 0, unlit: true });
  // bat wings
  const wingPts = smoothShape([[0, 0], [0.45, 0.35], [0.95, 0.42], [0.85, 0.1], [0.65, 0.16], [0.6, -0.1], [0.38, 0.02], [0.25, -0.2]], 6);
  const wings = [-1, 1].map((s) => {
    const w = new THREE.Group(); w.position.set(s * 0.45, 0.15, -0.1); fly.add(w);
    const m = part(w, slab(wingPts, 0.04), '#3a3440', { s: [s, 1, 1], ol: 0.03 });
    m.rotation.y = s * 0.2;
    return w;
  });
  // the curly tail
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.1, -0.15, -0.35], [0.35, -0.05, -0.6], [0.45, 0.2, -0.55], [0.3, 0.25, -0.42]].map((a) => new THREE.Vector3(...a))), 30, 0.045, 8), toon('#2b2830'));
  tail.position.set(0, -0.25, -0.4); outline(tail, 0.02); fly.add(tail);
  return { root, update(t, moving) {
    fly.position.y = 0.65 + Math.sin(t * 3) * 0.08;
    const f = Math.sin(t * (moving ? 14 : 8));
    wings[0].rotation.y = -0.2 + f * 0.6; wings[1].rotation.y = 0.2 - f * 0.6;
    body.rotation.x = moving ? 0.15 : 0; blink(t, eyes, 2.8, 0.5);
  } };
};

B.rockbun = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  // the boulder, a little lumpy
  const g = new THREE.IcosahedronGeometry(1, 4), pa = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i); const n = 1 + 0.06 * Math.sin(v.x * 4 + v.y * 3) * Math.cos(v.z * 5); v.multiplyScalar(n); pa.setXYZ(i, v.x * 0.72, v.y * 0.62, v.z * 0.62); }
  g.computeVertexNormals();
  part(body, g, '#a3a6a8', { p: [0, 0.72, 0], ol: 0.06 });
  // moss on top
  for (const [x, z, s] of [[0, 0, 0.34], [0.3, 0.1, 0.24], [-0.32, 0.05, 0.25], [0.12, -0.28, 0.22], [-0.15, 0.3, 0.2], [0.42, -0.2, 0.17]]) part(body, G.ballLo, '#7da64a', { p: [x, 1.22 - Math.hypot(x, z) * 0.55, z], s: [s, s * 0.55, s], ol: 0.08 });
  // sleepy eyes and a small mouth
  const eyes = [];
  for (const s of [-1, 1]) eyes.push(part(body, G.ballLo, '#2e3138', { p: [s * 0.2, 0.82, 0.6], s: [0.07, 0.05, 0.03], ol: 0, unlit: true }));
  arc(body, 0.05, 0.014, Math.PI, { p: [0, 0.66, 0.62], rz: Math.PI, rx: -0.2 });
  // stone arms and feet
  const arms = [-1, 1].map((s) => part(body, G.ballLo, '#8e9194', { p: [s * 0.72, 0.6, 0.05], s: [0.17, 0.22, 0.17], ol: 0.25 }));
  const feet = [-1, 1].map((s) => part(body, G.ballLo, '#8e9194', { p: [s * 0.3, 0.1, 0.1], s: [0.2, 0.12, 0.24], ol: 0.25 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.6, roll: 0.1, bob: 0.04 });
    const s = Math.sin(t * Math.PI * 1.6);
    arms[0].position.z = 0.05 + (moving ? s * 0.12 : 0); arms[1].position.z = 0.05 - (moving ? s * 0.12 : 0);
    feet[0].position.z = 0.1 + (moving ? s * 0.12 : 0); feet[1].position.z = 0.1 - (moving ? s * 0.12 : 0);
    for (const e of eyes) e.scale.y = ((t % 4) < 0.5 ? 0.012 : 0.05);
  } };
};

B.emberkin = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const core = new THREE.Group(); core.position.y = 0.75; body.add(core);
  // the flame: a round belly drawn up into tongues of fire
  part(core, G.ball, '#f07a2c', { s: [0.5, 0.48, 0.45], ol: 0.06 });
  const tongues = [];
  for (const [x, h, z, r] of [[0, 0.75, 0, 0.2], [-0.28, 0.55, 0.05, 0.15], [0.3, 0.6, -0.02, 0.15], [-0.15, 0.5, -0.25, 0.12], [0.18, 0.45, -0.28, 0.12]]) {
    const tg = part(core, G.cone, '#f39a3a', { p: [x, 0.25 + h / 2, z], r: [0, 0, -x * 0.8], s: [r, h, r], ol: 0.1 });
    tongues.push([tg, h]);
  }
  part(core, G.ball, '#fff1c9', { p: [0, -0.02, 0.26], s: [0.32, 0.27, 0.2], ol: 0 });
  const eyes = [eye(core, -0.12, 0.03, 0.43, 0.075), eye(core, 0.12, 0.03, 0.43, 0.075)];
  for (const s of [-1, 1]) { const br = part(core, G.cyl, INK, { p: [s * 0.13, 0.16, 0.44], s: [0.02, 0.12, 0.02], ol: 0, unlit: true }); br.rotation.z = Math.PI / 2 + s * 0.45; }
  // flames licking at its base
  const base = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; base.push(part(body, G.cone, '#e0592a', { p: [Math.cos(a) * 0.32, 0.22, Math.sin(a) * 0.3], r: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], s: [0.12, 0.3, 0.12], ol: 0.1 })); }
  return { root, update(t, moving) {
    core.position.y = 0.75 + Math.sin(t * 3.2) * 0.06;
    core.rotation.z = moving ? Math.sin(t * 5) * 0.08 : 0;
    tongues.forEach(([m, h], i) => { m.scale.y = h * (1 + 0.18 * Math.sin(t * 11 + i * 1.7)); });
    base.forEach((m, i) => { m.scale.y = 0.3 * (1 + 0.3 * Math.sin(t * 13 + i)); });
    blink(t, eyes, 3, 2);
  } };
};

B.chestnip = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const W = 1.1, D = 0.8;
  part(body, new RoundedBoxGeometry(W, 0.55, D, 3, 0.06), '#b8392f', { p: [0, 0.3, 0], ol: 0.03 });
  for (const x of [-0.42, 0.42]) part(body, new RoundedBoxGeometry(0.12, 0.57, D + 0.04, 2, 0.03), '#e2b13c', { p: [x, 0.3, 0], ol: 0.02 });
  part(body, new RoundedBoxGeometry(W + 0.04, 0.08, D + 0.04, 2, 0.03), '#e2b13c', { p: [0, 0.56, 0], ol: 0.02 });
  // the inside: dark mouth, a red tongue, teeth along the rim
  part(body, new THREE.BoxGeometry(W - 0.12, 0.02, D - 0.12), '#3a0f12', { p: [0, 0.6, 0], ol: 0, unlit: true });
  const tongue = part(body, G.ball, '#e0607a', { p: [0, 0.6, 0.2], s: [0.22, 0.05, 0.38], ol: 0.1 });
  for (let i = 0; i < 7; i++) part(body, G.cone, '#ffffff', { p: [-0.42 + i * 0.14, 0.66, D / 2 - 0.08], s: [0.05, 0.12, 0.04], ol: 0.15 });
  // the lid, hinged at the back
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -D / 2); body.add(lid);
  const lidG = new THREE.CylinderGeometry(D / 2, D / 2, W, 24, 1, false, 0, Math.PI); lidG.rotateZ(Math.PI / 2); lidG.rotateX(Math.PI / 2);
  part(lid, lidG, '#b8392f', { p: [0, 0, D / 2], s: [1, 0.7, 1], ol: 0.03 });
  for (const x of [-0.42, 0.42]) part(lid, new THREE.CylinderGeometry(D / 2 + 0.02, D / 2 + 0.02, 0.12, 24, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).rotateY(0), '#e2b13c', { p: [x, 0, D / 2], s: [1, 0.7, 1], ol: 0.02 });
  for (let i = 0; i < 7; i++) part(lid, G.cone, '#ffffff', { p: [-0.42 + i * 0.14, -0.06, D - 0.08], r: [Math.PI, 0, 0], s: [0.05, 0.12, 0.04], ol: 0.15 });
  const eyes = [eye(lid, -0.25, 0.2, D - 0.02, 0.07), eye(lid, 0.25, 0.2, D - 0.02, 0.07)];
  // a lock plate and a few coins on the ground
  part(body, new RoundedBoxGeometry(0.16, 0.18, 0.04, 2, 0.02), '#e2b13c', { p: [0, 0.42, D / 2 + 0.02], ol: 0.04 });
  for (const [x, z] of [[-0.75, 0.35], [0.7, 0.45], [0.85, 0.1]]) part(root, G.cyl, '#f2c843', { p: [x, 0.02, z], s: [0.09, 0.03, 0.09], ol: 0.2 });
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.3, height: 0.35, squash: 0.12 });
    const bite = moving ? Math.max(0, Math.sin(t * 2.6 * Math.PI)) : 0.3 + Math.sin(t * 1.5) * 0.1;
    lid.rotation.x = -0.15 - bite * 0.7;
    tongue.position.z = 0.2 + bite * 0.12;
    blink(t, eyes, 3.4, 1.4);
  } };
};

B.bonetot = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const BONE = '#f4f1e8';
  // the big round skull
  const head = new THREE.Group(); head.position.y = 1.05; body.add(head);
  part(head, G.ball, BONE, { s: [0.46, 0.44, 0.42], ol: 0.06 });
  part(head, G.ball, BONE, { p: [0, -0.28, 0.08], s: [0.28, 0.16, 0.26], ol: 0.12 });
  for (const s of [-1, 1]) part(head, G.ballLo, INK, { p: [s * 0.16, 0.02, 0.36], s: [0.1, 0.12, 0.05], ol: 0, unlit: true });
  part(head, G.ballLo, INK, { p: [0, -0.12, 0.4], s: [0.03, 0.04, 0.02], ol: 0, unlit: true });
  const grin = arc(head, 0.12, 0.018, Math.PI, { p: [0, -0.22, 0.32], rz: Math.PI, rx: -0.3 });
  for (const x of [-0.06, 0, 0.06]) part(head, G.cyl, INK, { p: [x, -0.27, 0.32], s: [0.008, 0.05, 0.008], ol: 0, unlit: true });
  // the thin bone body
  part(body, G.cap, BONE, { p: [0, 0.6, 0], s: [0.12, 0.25, 0.12], ol: 0.2 });
  for (let i = 0; i < 3; i++) part(body, G.cyl, BONE, { p: [0, 0.72 - i * 0.08, 0.02], s: [0.17 - i * 0.02, 0.025, 0.1], ol: 0.2 });
  const legs = [-1, 1].map((s) => {
    const l = new THREE.Group(); l.position.set(s * 0.09, 0.42, 0); body.add(l);
    part(l, G.cyl, BONE, { p: [0, -0.18, 0], s: [0.035, 0.36, 0.035], ol: 0.6 });
    part(l, G.ball, BONE, { p: [0, -0.37, 0.04], s: [0.07, 0.04, 0.1], ol: 0.3 });
    return l;
  });
  // sword arm and shield arm
  const sword = new THREE.Group(); sword.position.set(0.22, 0.72, 0.05); body.add(sword);
  part(sword, G.cyl, BONE, { p: [0.05, -0.08, 0], r: [0, 0, 0.6], s: [0.03, 0.2, 0.03], ol: 0.6 });
  part(sword, new RoundedBoxGeometry(0.07, 0.55, 0.02, 1, 0.01), '#b9bcc2', { p: [0.15, 0.12, 0.08], r: [0.4, 0, -0.3], ol: 0.02 });
  part(sword, new RoundedBoxGeometry(0.2, 0.04, 0.05, 1, 0.01), '#8a5a2b', { p: [0.1, -0.13, 0.05], r: [0.4, 0, -0.3], ol: 0.03 });
  const shield = new THREE.Group(); shield.position.set(-0.28, 0.66, 0.12); body.add(shield);
  part(shield, G.cyl, '#9a6a3a', { r: [Math.PI / 2, 0, 0], s: [0.22, 0.04, 0.22], ol: 0.08 });
  part(shield, G.ballLo, '#c9ccd2', { p: [0, 0, 0.03], s: [0.06, 0.06, 0.03], ol: 0.3 });
  return { root, update(t, moving) {
    const s = moving ? Math.sin(t * Math.PI * 2.4) : 0;
    legs[0].rotation.x = s * 0.5; legs[1].rotation.x = -s * 0.5;
    body.position.y = moving ? Math.abs(s) * 0.05 : 0;
    head.rotation.z = moving ? s * 0.08 : Math.sin(t * 1.2) * 0.04;
    sword.rotation.x = moving ? -s * 0.3 : 0;
  } };
};

B.inkmage = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  part(body, G.ball, '#f08a3a', { p: [0, 0.52, 0], s: [0.5, 0.42, 0.45], ol: 0.06 });
  // the big eye-patch face of the painting: two large white eyes with black pupils
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * 0.17, 0.6, 0.38); body.add(e); eyes.push(e);
    part(e, G.ballLo, '#ffffff', { s: [0.11, 0.13, 0.06], ol: 0.4 });
    part(e, G.ballLo, INK, { p: [0, -0.01, 0.04], s: [0.055, 0.07, 0.03], ol: 0, unlit: true });
  }
  // tentacles curling out from under it
  const tents = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const pts = [[0, 0, 0], [0.2, -0.12, 0], [0.38, -0.1, 0], [0.48, 0.02, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const tg = new THREE.Group(); tg.position.set(Math.cos(a) * 0.25, 0.25, Math.sin(a) * 0.22); tg.rotation.y = -a; body.add(tg);
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.065, 8), toon('#f08a3a')); m.castShadow = true; outline(m, 0.02); tg.add(m);
    tents.push(tg);
  }
  // the tall striped hat: a cone in blue and white bands, and a wide brim
  const hat = new THREE.Group(); hat.position.set(0, 0.88, 0); hat.rotation.z = -0.12; body.add(hat);
  part(hat, G.cyl, '#5bb6d1', { s: [0.62, 0.04, 0.58], ol: 0.06 });
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const r0 = 0.36 * (1 - i / bands), r1 = 0.36 * (1 - (i + 1) / bands);
    const g = new THREE.CylinderGeometry(Math.max(r1, 0.001), r0, 0.22, 24);
    part(hat, g, i % 2 ? '#f6f6f2' : '#5bb6d1', { p: [0, 0.13 + i * 0.22, 0], ol: 0.05 });
  }
  // the crooked wooden staff
  const staff = new THREE.Group(); staff.position.set(0.55, 0.45, 0.2); body.add(staff);
  part(staff, G.cyl, '#9a6a3a', { p: [0, 0.3, 0], s: [0.035, 0.95, 0.035], ol: 0.6 });
  const curl = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20, Math.PI * 1.5), toon('#9a6a3a')); curl.position.set(-0.11, 0.78, 0); outline(curl, 0.02); staff.add(curl);
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 1.8, roll: 0.08, bob: 0.05 });
    tents.forEach((tg, i) => { tg.rotation.z = Math.sin(t * (moving ? 6 : 2.5) + i) * 0.25; });
    hat.rotation.z = -0.12 + Math.sin(t * 2) * 0.05;
    blink(t, eyes, 3.8, 0.7);
  } };
};

B.stumpling = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  part(body, new THREE.CylinderGeometry(0.42, 0.5, 0.85, 24), '#a47148', { p: [0, 0.55, 0], ol: 0.05 });
  part(body, new THREE.CylinderGeometry(0.4, 0.4, 0.04, 24), '#e7c48f', { p: [0, 0.99, 0], ol: 0.05 });
  for (const r of [0.28, 0.16]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 24), flat('#b98a55')); ring.rotation.x = Math.PI / 2; ring.position.y = 1.015; body.add(ring); }
  // bark lines
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.2; const m = part(body, G.cyl, '#7d5232', { p: [Math.sin(a) * 0.46, 0.55, Math.cos(a) * 0.46], s: [0.02, 0.6, 0.02], ol: 0 }); m.rotation.y = a; }
  // the face in the bark: dark hollows for eyes, a small mouth
  const eyes = [];
  for (const s of [-1, 1]) eyes.push(part(body, G.ballLo, '#2a1a10', { p: [s * 0.15, 0.7, 0.44], s: [0.08, 0.1, 0.05], ol: 0, unlit: true }));
  arc(body, 0.06, 0.016, Math.PI, { p: [0, 0.52, 0.47], rz: Math.PI, rx: -0.1 });
  // sprouts on top and branch arms with leaves
  for (const [x, z] of [[0.12, 0.05], [-0.1, -0.08]]) {
    part(body, G.cyl, '#6a8a3a', { p: [x, 1.12, z], s: [0.025, 0.22, 0.025], ol: 0.6 });
    part(body, G.ball, '#79b54a', { p: [x + 0.06, 1.24, z], r: [0, 0, -0.5], s: [0.1, 0.03, 0.06], ol: 0.2 });
  }
  const arms = [-1, 1].map((s) => {
    const a = new THREE.Group(); a.position.set(s * 0.45, 0.65, 0); body.add(a);
    part(a, G.cyl, '#8a5a35', { p: [s * 0.2, 0.08, 0], r: [0, 0, s * -1.1], s: [0.045, 0.45, 0.045], ol: 0.5 });
    part(a, G.cyl, '#8a5a35', { p: [s * 0.32, 0.22, 0], r: [0, 0, s * -0.3], s: [0.03, 0.2, 0.03], ol: 0.6 });
    for (const [lx, ly] of [[0.42, 0.3], [0.36, 0.38], [0.48, 0.18]]) part(a, G.ball, '#79b54a', { p: [s * lx, ly, 0], r: [0.3, 0, s * -0.6], s: [0.1, 0.035, 0.07], ol: 0.2 });
    return a;
  });
  // root feet
  const feet = [-1, 1].map((s) => part(body, G.ball, '#8a5a35', { p: [s * 0.25, 0.08, 0.15], s: [0.14, 0.08, 0.2], ol: 0.25 }));
  return { root, update(t, moving) {
    waddle(body, t, moving, { rate: 2, roll: 0.09, bob: 0.06 });
    const s = Math.sin(t * Math.PI * 2);
    arms[0].rotation.z = moving ? s * 0.25 : Math.sin(t * 1.3) * 0.05; arms[1].rotation.z = moving ? s * 0.25 : -Math.sin(t * 1.3) * 0.05;
    feet[0].position.z = 0.15 + (moving ? s * 0.1 : 0); feet[1].position.z = 0.15 - (moving ? s * 0.1 : 0);
    for (const e of eyes) e.scale.y = ((t + 0.8) % 3.6) < 0.12 ? 0.02 : 0.1;
  } };
};

B.puffwyrm = () => {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const PURPLE = '#a68bd1';
  part(body, G.ball, PURPLE, { p: [0, 0.5, 0], s: [0.55, 0.45, 0.62], ol: 0.06 });
  part(body, G.ball, '#efe6f6', { p: [0, 0.42, 0.28], s: [0.4, 0.32, 0.36], ol: 0 });
  // the head, with small horns and a round snout
  const head = new THREE.Group(); head.position.set(0, 0.92, 0.35); body.add(head);
  part(head, G.ball, PURPLE, { s: [0.38, 0.33, 0.35], ol: 0.08 });
  part(head, G.ball, '#efe6f6', { p: [0, -0.08, 0.28], s: [0.2, 0.13, 0.12], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.cone, '#f3e9cf', { p: [s * 0.18, 0.3, -0.05], r: [-0.3, 0, s * -0.3], s: [0.06, 0.16, 0.06], ol: 0.2 });
  for (const s of [-1, 1]) part(head, G.cone, PURPLE, { p: [s * 0.28, 0.12, -0.1], r: [0, 0, s * -1.2], s: [0.08, 0.16, 0.05], ol: 0.2 });
  const eyes = [eye(head, -0.15, 0.04, 0.3, 0.075), eye(head, 0.15, 0.04, 0.3, 0.075)];
  for (const s of [-1, 1]) part(head, G.ballLo, '#f2a0b8', { p: [s * 0.24, -0.08, 0.24], s: [0.05, 0.03, 0.02], ol: 0, unlit: true });
  // tiny wings and back spikes, a tail
  const wingPts = smoothShape([[0, 0], [0.25, 0.22], [0.42, 0.18], [0.35, 0.02], [0.2, -0.06]], 6);
  const wings = [-1, 1].map((s) => { const w = new THREE.Group(); w.position.set(s * 0.35, 0.78, -0.15); body.add(w); part(w, slab(wingPts, 0.035), '#8c71b8', { s: [s, 1, 1], ol: 0.03 }); return w; });
  for (let i = 0; i < 4; i++) part(body, G.cone, '#8c71b8', { p: [0, 0.92 - i * 0.12, -0.25 - i * 0.12], r: [-0.6 - i * 0.2, 0, 0], s: [0.06, 0.13, 0.06], ol: 0.2 });
  const tail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0, -0.3], [0.2, 0.08, -0.5], [0.35, 0.2, -0.45]].map((a) => new THREE.Vector3(...a))), 20, 0.07, 8), toon(PURPLE));
  tail.position.set(0, 0.32, -0.45); outline(tail, 0.02); body.add(tail);
  for (const s of [-1, 1]) part(body, G.ball, PURPLE, { p: [s * 0.28, 0.1, 0.15], s: [0.14, 0.1, 0.18], ol: 0.25 });
  // the smoke ring it puffs now and then
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 20), toon('#d5d5d8')); ring.visible = false; outline(ring, 0.02); root.add(ring);
  return { root, update(t, moving) {
    hop(body, t, moving, { rate: 1.5, height: 0.3, squash: 0.12 });
    const f = Math.sin(t * 9); wings[0].rotation.y = 0.3 + f * 0.4; wings[1].rotation.y = -0.3 - f * 0.4;
    tail.rotation.y = Math.sin(t * 3) * 0.3;
    // a puff every 4.5 s: the ring leaves the snout and drifts forward, growing
    const ph = t % 4.5;
    ring.visible = ph > 0.15 && ph < 1.6;
    if (ring.visible) { ring.position.set(0, 0.85 + ph * 0.25, 1.05 + ph * 0.55); ring.scale.setScalar(0.8 + ph); }
    head.rotation.x = ph < 0.3 ? -0.25 : 0;
    blink(t, eyes, 3.1, 0.3);
  } };
};

// the families' monsters join the first ten
for (const fam of Object.values(FAMILIES)) Object.assign(B, fam);
export const TOON_IDS = Object.keys(B);
export function build(id) { return B[id] ? B[id]() : null; }
// Families whose paintings are too detailed for these code-built models to do them justice: scenes (the meadow, the
// game) show these as their painting on a standee card instead. toon.html still shows every 3D model.
export const STANDEE_FAMILIES = ['lord', 'dragon', 'demon', 'undead', 'beast'];
const STANDEE_IDS = new Set(STANDEE_FAMILIES.flatMap((f) => Object.keys(FAMILIES[f] || {})));
export const prefers2d = (id) => STANDEE_IDS.has(id);
