// Boot, the main loop, input, the HUD, and what happens where: title, the world, battles, the village.
import * as THREE from 'three';
import { initMonsters, MON, REGIONS, EL, STARTERS, FINAL, SECRET_LV, spawnTable, FAM } from './data.js';
import { Battle } from './battle-core.js';
import { World, regionAt, depthAt, R_VILLAGE } from './world.js';
import { BattleView } from './battle-view.js';
import { T, N, getLang, setLang } from './i18n.js';
import { sfx, playMusic, unlockAudio, setSound, setMusic, audioPrefs } from './audio.js';
import * as G from './game.js';
import * as UI from './ui.js';
import { monImg } from './models.js';

const $ = (id) => document.getElementById(id);
const h = UI.h;
const params = new URLSearchParams(location.search);

let state = null;          // the save
let mode = 'loading';      // loading | title | newgame | world | battle
let world, bview, renderer;

// ---- boot ----
async function boot() {
  const list = await (await fetch('gallery/monsters.json')).json();
  initMonsters(list);
  renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  state = G.newState({ name: T('defaultName'), look: 0, starter: STARTERS[0] });   // a stand-in until a game starts
  world = new World({ get state() { return state; } });
  world.setPlayer(0);
  world.teleport(0, 9);
  world.refreshShrines();
  bview = new BattleView(renderer, { state: () => state, hint: (k) => UI.hint(k), onEnd: (r) => afterBattle(r) });
  resize();
  addEventListener('resize', resize);
  setupInput();
  setupHud();
  $('loading').remove();
  showTitle();
  requestAnimationFrame(frame);
  window.READY = 1;
}

function resize() {
  const w = innerWidth, hh = innerHeight;
  renderer.setSize(w, hh, false);
  world.cam.aspect = w / hh; world.cam.fov = w / hh < 0.9 ? 68 : 50; world.cam.updateProjectionMatrix();
  bview.resize();
}

// ---- the loop ----
let last = performance.now(), saveTimer = 0, hudTimer = 0;
const input = { mx: 0, mz: 0, run: false, turn: 0 };
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (mode === 'battle') bview.render(dt);
  else {
    const busy = UI.panelOpen() || UI.dialogOpen() || mode !== 'world' || paused;
    const ev = world.update(dt, busy ? { mx: 0, mz: 0, run: false, turn: 0 } : readInput());
    if (mode === 'title' || mode === 'newgame') titleCamera(dt);
    renderer.render(world.scene, world.cam);
    if (mode === 'world') {
      state.time += dt;
      if (!busy) {
        if (ev.encounter) encounter(ev.encounter);
        if (ev.region) regionChanged(ev.region);
        if (world.player.speed > 0 && (world.stepT || 0) > 2.2) { world.stepT = 0; sfx('step'); }
      }
      hudTimer -= dt;
      if (hudTimer <= 0) { hudTimer = 0.1; updateHud(); }
      saveTimer += dt;
      if (saveTimer > 60 && !busy) { saveTimer = 0; autosave(); }
    }
  }
  requestAnimationFrame(frame);
}
let orbit = 0;
function titleCamera(dt) {
  orbit += dt * 0.05;
  const P = world.player;
  if (mode === 'newgame') {
    // close on the tamer, who turns to face us; on wide screens the tamer stands left of the panel
    world.player.rot = 0.25;
    const wide = innerWidth / innerHeight > 1.1;
    world.cam.position.set(P.x + (wide ? 1.6 : 0.4), P.y + (wide ? 1.5 : 2.2), P.z + (wide ? 4.6 : 5.4));
    world.cam.lookAt(P.x + (wide ? 1.9 : 0.3), P.y + (wide ? 1.0 : 0.4), P.z);
  } else {
    world.cam.position.set(Math.sin(orbit) * 30, 15, Math.cos(orbit) * 30);
    world.cam.lookAt(0, 2, 0);
  }
}

// ---- input ----
const keys = new Set();
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
let drag = null, pinch = null;
let paused = false;
function readInput() {
  let mx = 0, mz = 0, turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) mz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) mz -= 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  if (keys.has('KeyQ')) turn += 1;
  if (keys.has('KeyE')) turn -= 1;
  if (stick.id != null) { mx = stick.x; mz = -stick.y; }
  if (botInput) { mx = botInput.mx; mz = botInput.mz; }
  return { mx, mz, run: keys.has('ShiftLeft') || keys.has('ShiftRight') || (stick.id != null && Math.hypot(stick.x, stick.y) > 0.92) || !!botInput?.run, turn };
}
function setupInput() {
  addEventListener('keydown', (e) => {
    unlockAudio();
    if (e.target.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'Escape') {
      if (UI.dialogOpen()) return;
      if (UI.closeTop()) return;
      if (mode === 'world') pauseMenu();
    }
    if ((e.code === 'Space' || e.code === 'Enter') && mode === 'world' && !UI.panelOpen() && !UI.dialogOpen()) { e.preventDefault(); act(); }
    if (e.code === 'KeyM' && mode === 'world' && !UI.panelOpen()) pauseMenu();
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  const cv = $('c');
  const stickEl = $('stick'), knob = $('knob');
  const inStickZone = (e) => e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.45;
  cv.addEventListener('pointerdown', (e) => {
    unlockAudio();
    if (mode !== 'world') return;
    if (stick.id == null && inStickZone(e)) {
      stick.id = e.pointerId; stick.x0 = e.clientX; stick.y0 = e.clientY; stick.x = stick.y = 0;
      stickEl.style.left = e.clientX + 'px'; stickEl.style.top = e.clientY + 'px'; stickEl.classList.add('on');
      knob.style.transform = 'translate(-50%,-50%)';
      cv.setPointerCapture(e.pointerId);
      return;
    }
    if (drag && drag.id !== e.pointerId) { pinch = { d: 0, zoom: world.zoom }; }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pts: new Map([[e.pointerId, [e.clientX, e.clientY]]]) };
    if (pinch) drag = null;
    cv.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const pts = new Map();
  cv.addEventListener('pointermove', (e) => {
    if (e.pointerId === stick.id) {
      const R = 52, dx = e.clientX - stick.x0, dy = e.clientY - stick.y0, d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
      stick.x = dx * k / R; stick.y = dy * k / R;
      knob.style.transform = `translate(calc(-50% + ${dx * k}px), calc(-50% + ${dy * k}px))`;
      return;
    }
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size >= 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (!pinch || !pinch.d) pinch = { d, zoom: world.zoom };
      world.zoom = Math.max(6, Math.min(20, pinch.zoom * pinch.d / d));
      return;
    }
    if (drag && drag.id === e.pointerId && mode === 'world') {
      world.yaw -= (e.clientX - drag.x) * 0.008;
      world.pitch = Math.max(0.2, Math.min(1.1, world.pitch + (e.clientY - drag.y) * 0.004));
      drag.x = e.clientX; drag.y = e.clientY;
    }
  });
  const up = (e) => {
    if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; stickEl.classList.remove('on'); return; }
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = null;
    if (drag && drag.id === e.pointerId) drag = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => { if (mode === 'world') { world.zoom = Math.max(6, Math.min(20, world.zoom * (1 + Math.sign(e.deltaY) * 0.1))); e.preventDefault(); } }, { passive: false });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { keys.clear(); if (mode === 'world') autosave(); } });
}

// ---- HUD ----
function setupHud() {
  $('menuBtn').onclick = () => { sfx('click'); if (mode === 'world') pauseMenu(); };
  $('actBtn').onclick = () => { sfx('click'); act(); };
  $('bHelp').onclick = () => { sfx('click'); UI.helpPanel('chart'); };
  $('bookBtn').onclick = () => { sfx('click'); if (mode === 'world') UI.bookPanel(state); };
  $('partyBtn').onclick = () => { sfx('click'); if (mode === 'world') UI.partyPanel(state, autosave); };
}
function updateHud() {
  $('hudName').textContent = state.name;
  $('partyBtn').textContent = T('party'); $('bookBtn').textContent = T('bookShort');
  $('hudMoney').textContent = state.money;
  const sh = $('hudShards');
  if (sh.dataset.v !== state.shards.join()) {
    sh.dataset.v = state.shards.join();
    sh.replaceChildren(...REGIONS.map((r) => { const s = h('span', 'shard' + (state.shards.includes(r.el) ? ' on' : ''), EL[r.el].zh); s.style.setProperty('--c', EL[r.el].color); return s; }));
  }
  // party HP pips
  const pp = $('hudParty');
  pp.replaceChildren(...state.party.map((m) => {
    const d = h('div', 'pip'); const i = h('i'); const k = m.hp / G.maxHp(m); i.style.width = k * 100 + '%'; i.className = k > 0.5 ? '' : k > 0.2 ? 'mid' : 'low';
    const im = h('img'); im.src = monImg(m.id); im.alt = ''; d.append(im, i); d.title = `${N(MON[m.id])} Lv${m.lv}`; return d;
  }));
  world.drawMinimap($('mini'), getLang());
  const it = world.nearInteract();
  const ab = $('actBtn');
  if (it) { ab.textContent = typeof it.label === 'function' ? it.label() : it.label; ab.classList.add('show'); }
  else ab.classList.remove('show');
  const reg = world.regionNow;
  $('hudRegion').textContent = reg ? `${N(reg)} · ${T('lvRange', ...lvRange(reg))}` : T('village');
}
function lvRange(reg) { return state.finalBeaten ? [reg.lv[0], reg.lv[1] + 8] : reg.lv; }
function regionChanged({ to }) {
  const b = $('banner');
  b.textContent = to ? T('enter', N(to)) : T('village');
  b.style.setProperty('--c', to ? EL[to.el].color : '#7cbd58');
  b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  playMusic(to ? 'field' : 'village');
  if (!to) autosave();
}

// ---- title & new game ----
function showTitle() {
  mode = 'title';
  UI.closeAll();
  $('hud').classList.add('hidden');
  const t = $('title');
  t.classList.remove('hidden');
  t.replaceChildren();
  const box = h('div', 'tbox');
  box.append(h('h1', null, T('title')), h('p', 'sub', T('subtitle')));
  const art = h('div', 'tart');
  for (const id of ['grove_drake', 'jellybud', 'infernal_lord', 'emberkin', 'tide_serpentling']) { if (!MON[id]) continue; const i = h('img'); i.src = monImg(id); i.alt = ''; art.append(i); }
  box.append(art);
  const btns = h('div', 'tbtns');
  const latest = G.latestSlot();
  if (latest) {
    const c = h('button', 'big', T('cont'));
    c.onclick = () => { unlockAudio(); sfx('click'); const s = G.loadFrom(latest); if (s) startGame(s); };
    btns.append(c);
  }
  const n = h('button', latest ? 'big ghost' : 'big', T('newGame'));
  n.onclick = async () => {
    unlockAudio(); sfx('click');
    if (G.slotInfo('auto') && (await UI.dialog(null, T('confirmNew'), [T('yes'), T('no')])) !== 0) return;
    newGameScreen();
  };
  btns.append(n);
  if (latest) { const l = h('button', 'big ghost', T('load')); l.onclick = () => { unlockAudio(); sfx('click'); UI.savePanel(state, 'load', startGame); }; btns.append(l); }
  const row = h('div', 'trow');
  const lang = h('button', 'pill', T('lang'));
  lang.onclick = () => { setLang(getLang() === 'zh' ? 'en' : 'zh'); sfx('click'); document.title = T('title') + ' · ' + (getLang() === 'zh' ? 'Wuxing Tamer' : '五行靈獸錄'); showTitle(); };
  const snd = h('button', 'pill', `${T('sound')} ${audioPrefs.sound ? T('on') : T('off')}`);
  snd.onclick = () => { unlockAudio(); setSound(!audioPrefs.sound); snd.textContent = `${T('sound')} ${audioPrefs.sound ? T('on') : T('off')}`; sfx('click'); };
  const mus = h('button', 'pill', `${T('music')} ${audioPrefs.music ? T('on') : T('off')}`);
  mus.onclick = () => { unlockAudio(); setMusic(!audioPrefs.music); mus.textContent = `${T('music')} ${audioPrefs.music ? T('on') : T('off')}`; sfx('click'); };
  const hp = h('button', 'pill', T('help')); hp.onclick = () => { sfx('click'); UI.helpPanel('chart'); };
  row.append(lang, snd, mus, hp);
  box.append(btns, row, h('p', 'credits', T('credits')));
  t.append(box);
  playMusic('village');
}
function newGameScreen() {
  mode = 'newgame';
  const t = $('title');
  t.replaceChildren();
  world.teleport(-2, 21);
  let look = 0, starter = STARTERS[0];
  world.setPlayer(look);
  const box = h('div', 'tbox newgame');
  box.append(h('h2', null, T('chooseLook')));
  const looks = h('div', 'choices');
  [T('lookA'), T('lookB')].forEach((label, i) => {
    const b = h('button', 'choice' + (i === look ? ' on' : ''), label);
    b.onclick = () => { sfx('click'); look = i; world.setPlayer(i); looks.querySelectorAll('.choice').forEach((x, j) => x.classList.toggle('on', j === i)); };
    looks.append(b);
  });
  box.append(looks);
  const nm = h('label', 'namebox'); nm.append(h('span', null, T('yourName')));
  const inp = h('input'); inp.value = T('defaultName'); inp.maxLength = 12; nm.append(inp);
  box.append(nm);
  box.append(h('h2', null, T('chooseStarter')));
  const sts = h('div', 'choices starters');
  for (const id of STARTERS) {
    const m = MON[id];
    const b = h('button', 'choice mon' + (id === starter ? ' on' : ''));
    const i = h('img'); i.src = monImg(id); i.alt = '';
    const tag = h('span', 'eldot', EL[m.element].zh); tag.style.background = EL[m.element].color;
    b.append(i, h('b', null, N(m)), tag, h('small', null, N({ zh: m.about[0], en: m.about[1] })));
    b.onclick = () => { sfx('click'); starter = id; sts.querySelectorAll('.choice').forEach((x) => x.classList.toggle('on', x === b)); };
    sts.append(b);
  }
  box.append(sts);
  const row = h('div', 'tbtns');
  const back = h('button', 'big ghost', T('back')); back.onclick = () => { sfx('back'); showTitle(); };
  const go = h('button', 'big', T('start'));
  go.onclick = async () => {
    sfx('click');
    const s = G.newState({ name: (inp.value || T('defaultName')).trim().slice(0, 12) || T('defaultName'), look, starter });
    startGame(s, true);
    await UI.dialog(T('elder'), T('intro', s.name));
    await UI.hint('tutWorld');
    state.flags.tutWorld = 1;
  };
  row.append(back, go);
  box.append(row);
  t.append(box);
}
function startGame(s, fresh = false) {
  state = s;
  UI.closeAll();
  $('title').classList.add('hidden');
  $('hud').classList.remove('hidden');
  world.setPlayer(state.look);
  world.teleport(state.pos.x, state.pos.z, state.pos.rot);
  world.regionNow = regionAt(state.pos.x, state.pos.z);
  world.refreshShrines();
  mode = 'world';
  paused = false;
  playMusic(world.regionNow ? 'field' : 'village');
  hudTimer = 0;
  if (fresh) autosave();
  else UI.toast(T('loaded'));
}
function autosave() {
  if (!state || mode === 'title' || mode === 'newgame') return;
  const P = world.player;
  // never save standing in a battle spot: save where the tamer is (battles do not move the tamer)
  state.pos = { x: P.x, z: P.z, rot: P.rot };
  G.saveTo('auto', state);
}

// ---- pause menu ----
function pauseMenu() {
  if (UI.panelOpen()) return;
  paused = true;
  const p = UI.openPanel(T('paused'), { onClose: () => { paused = false; } });
  const c = G.bookCount(state);
  p.body.append(h('p', 'note', `${state.name} · ${T('gold')} ${state.money} · ${T('book')} ${c.caught}/${c.total} · ${T('playtime')} ${G.fmtTime(state.time)}`));
  const grid = h('div', 'menugrid');
  const items = [
    [T('resume'), () => p.close()],
    [T('party'), () => UI.partyPanel(state, autosave)],
    [T('book'), () => UI.bookPanel(state)],
    [T('bag'), () => UI.bagPanel(state, autosave)],
    [T('save'), () => { autosave(); UI.savePanel(state, 'save'); }],
    [T('load'), () => UI.savePanel(state, 'load', (s) => startGame(s))],
    [T('settings'), () => UI.settingsPanel({
      lang: getLang, sound: () => audioPrefs.sound, music: () => audioPrefs.music,
      onLang: () => { setLang(getLang() === 'zh' ? 'en' : 'zh'); UI.closeAll(); paused = false; updateHud(); $('hudShards').dataset.v = ''; },
      onSound: () => setSound(!audioPrefs.sound), onMusic: () => setMusic(!audioPrefs.music),
    })],
    [T('help'), () => UI.helpPanel('chart')],
    [T('title_screen'), () => { autosave(); UI.closeAll(); paused = false; world.teleport(0, 9); showTitle(); }],
  ];
  for (const [label, fn] of items) { const b = h('button', 'big ghost', label); b.onclick = () => { sfx('click'); fn(); }; grid.append(b); }
  p.body.append(grid);
}

// ---- talking to things ----
async function act() {
  if (mode !== 'world' || UI.panelOpen() || UI.dialogOpen()) return;
  const it = world.nearInteract();
  if (!it) return;
  const st = state;
  switch (it.action) {
    case 'shop': UI.shopPanel(st, autosave); break;
    case 'ranch': UI.ranchPanel(st, autosave); break;
    case 'fusion':
      if (!st.flags.tutFusion) { st.flags.tutFusion = 1; await UI.hint('tutFusion'); }
      UI.fusionPanel(st, autosave);
      break;
    case 'spring': G.healAll(st); sfx('heal'); await UI.dialog(T('spring'), T('springHealed')); autosave(); break;
    case 'elder': {
      let text;
      if (st.finalBeaten) text = T('elderTalkEnd', st.name);
      else if (st.shards.length >= 6) text = T('elderTalkAll');
      else if (!st.shards.length) text = T('elderTalk0');
      else { const r = G.nextRegion(st); text = T('elderTalkN', 6 - st.shards.length, N(r), r.lv[0], r.lv[1]); }
      await UI.dialog(T('elder'), text);
      if (st.box.length && !st.flags.tutParty) { st.flags.tutParty = 1; await UI.hint('tutParty'); }
      break;
    }
    case 'gate': {
      if (st.shards.length < 6) { await UI.dialog(T('sealGate'), T('gateLocked', st.shards.length)); break; }
      if (st.finalBeaten) { await UI.dialog(T('sealGate'), T('elderTalkEnd', st.name)); break; }
      if ((await UI.dialog(T('sealGate'), T('gateOpen'), [T('yes'), T('no')])) !== 0) break;
      await UI.dialog(null, T('finalIntro'));
      startBattle(FINAL.team.map((id, i) => ({ id, lv: FINAL.lv[i], boss: true })), { final: true, el: 'final', boss: true });
      break;
    }
    case 'boss': {
      const s = it.shrine;
      if (!s.bossId) break;
      const lv = s.sec ? SECRET_LV : s.reg.bossLv;
      const msg = (s.sec ? T('secretHere', N(MON[s.bossId])) + '\n' : T('bossGuard', N(MON[s.bossId]), N(s.reg)) + '\n') + T('challenge', N(MON[s.bossId]), lv);
      if ((await UI.dialog(N(MON[s.bossId]), msg, [T('yes'), T('no')])) !== 0) break;
      const foes = [{ id: s.bossId, lv, boss: true }];
      // later lords bring guards
      const guards = s.sec ? 2 : lv >= 33 ? 2 : lv >= 28 ? 1 : 0;
      const pool = spawnTable(s.reg.el, 1).map(([id]) => id).filter((id) => MON[id].element === s.reg.el);
      for (let k = 0; k < guards; k++) foes.push({ id: pool[(k * 3 + 1) % pool.length], lv: lv - 4 });
      startBattle(foes, { el: s.reg.el, boss: true, shrine: s });
      break;
    }
  }
}

// ---- battles ----
let battleCtx = null;
function encounter(w) {
  const depth = w.depth, reg = w.region;
  const first = !state.flags.tutBattle;
  // the very first fight is a gentle one
  const foes = [{ id: w.id, lv: first ? Math.min(w.lv, G.topLevel(state) - 2) : w.lv }];
  if (!first && !MON[w.id].myth) {
    const r = Math.random(), cap = Math.max(1, Math.min(3, G.ableCount(state) + (depth > 0.5 ? 1 : 0)));
    const n = Math.min(cap, r < 0.12 + 0.25 * depth ? 3 : r < 0.42 + 0.3 * depth ? 2 : 1);
    const table = spawnTable(reg.el, depth);
    const sum = table.reduce((s, [, x]) => s + x, 0);
    for (let k = 1; k < n; k++) {
      let roll = Math.random() * sum, id = table[0][0];
      for (const [mid, x] of table) { roll -= x; if (roll <= 0) { id = mid; break; } }
      foes.push({ id, lv: Math.max(2, w.lv + Math.round(Math.random() * 2 - 1)) });
    }
  }
  startBattle(foes, { el: reg.el, wild: w });
}
function startBattle(foes, ctx) {
  if (!G.ableCount(state)) { G.healAll(state); }
  // the able ones fight first
  const party = [...state.party].sort((a, b) => (b.hp > 0) - (a.hp > 0));
  const b = new Battle(party, foes, { bag: state.items, boss: !!ctx.boss, wild: !ctx.boss });
  battleCtx = ctx;
  mode = 'battle';
  UI.closeAll();
  $('hud').classList.add('hidden');
  bview.start(b, { el: ctx.el, boss: !!ctx.boss && !ctx.final, final: !!ctx.final });
}
async function afterBattle(res) {
  const ctx = battleCtx; battleCtx = null; window.GAME.last = res.result;
  mode = 'world';
  $('hud').classList.remove('hidden');
  playMusic(world.regionNow ? 'field' : 'village');
  hudTimer = 0;
  if (res.result === 'lose') {
    const lost = Math.floor(state.money * 0.25);
    state.money -= lost;
    G.healAll(state);
    world.teleport(2.5, 13);
    world.regionNow = null;
    playMusic('village');
    await UI.dialog(null, T('loseMsg', state.name) + ` (-${lost})`);
    autosave();
    return;
  }
  if (ctx.wild) {
    if (res.result === 'win') world.removeWild(ctx.wild);
    world.calmAround(res.result === 'win' ? 2 : 3);
  }
  if (res.result === 'win' && ctx.boss && !ctx.final) {
    const s = ctx.shrine;
    const id = res.enemies[0];
    if (!state.beaten.includes(id)) state.beaten.push(id);
    if (!s.sec && !state.shards.includes(s.reg.el)) {
      state.shards.push(s.reg.el);
      sfx('shard');
      world.refreshShrines();
      await UI.dialog(N(s.reg), T('gotShard', EL[s.reg.el].zh + (getLang() === 'en' ? ' (' + EL[s.reg.el].en + ')' : '')));
      if (state.shards.length >= 6) await UI.dialog(T('elder'), T('elderTalkAll'));
    }
    world.refreshShrines();
    world.calmAround(3);
  }
  if (res.result === 'win' && ctx.final) {
    state.finalBeaten = true;
    for (const id of FINAL.team) if (!state.beaten.includes(id)) state.beaten.push(id);
    world.refreshShrines();
    autosave();
    await ending();
  }
  autosave();
}
async function ending() {
  const c = G.bookCount(state);
  const p = UI.openPanel(T('endTitle'), { wide: true, cls: 'ending' });
  const art = h('div', 'tart');
  for (const id of state.party.map((m) => m.id)) { const i = h('img'); i.src = monImg(id); i.alt = ''; art.append(i); }
  p.body.append(art, h('p', 'pre', T('endText', state.name)), h('p', 'note', T('endStats', c.caught, c.total, G.fmtTime(state.time))), h('p', 'note', T('credits')));
  const b = h('button', 'big', T('keepPlaying'));
  b.onclick = () => { sfx('click'); p.close(); };
  p.body.append(b);
  sfx('win');
}

// ---- for tests: a handle on the game ----
let botInput = null;
window.GAME = {
  get state() { return state; }, get mode() { return mode; }, get world() { return world; }, get bview() { return bview; },
  setInput(v) { botInput = v; }, act, encounter, startBattle, startGame, newState: G.newState, afterBattle, pauseMenu, MON, UI, G,
  showTitle, newGameScreen, regionAt, depthAt, R_VILLAGE, FAM,
};
boot().catch((e) => { console.error(e); const l = $('loading'); if (l) l.textContent = 'Error: ' + e.message; });
