// The battle on screen: a small round arena with the real models, HP cards, damage numbers, the command panel,
// and playback of the engine's events with little animations.
import * as THREE from 'three';
import { MON, SKILLS, ITEMS, EL, STATUS, FAM } from './data.js';
import { elementMult, captureChance, maxHp } from './rules.js';
import { monsterBody } from './models.js';
import { toonMat, olMesh } from './world.js';
import { T, N } from './i18n.js';
import { sfx, playMusic } from './audio.js';
import { see, addMonster, shareExp } from './game.js';

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ARENA = {
  wood: ['#a4d4c0', '#6aa84f', '#4f8f3c'], water: ['#92c4ee', '#7cc0d8', '#4f9ab8'], fire: ['#d8906e', '#6a4a40', '#a2402a'],
  earth: ['#eac898', '#d9a35c', '#b8653a'], metal: ['#b4c0d2', '#9aa0a8', '#6f747c'], wind: ['#a4e2f2', '#a7cf78', '#7ab88a'],
  village: ['#9cc6e8', '#7cbd58', '#5a9a44'], final: ['#2a1c3a', '#4a3a5a', '#7a3ad8'],
};

export class BattleView {
  constructor(renderer, hooks) {
    this.R = renderer; this.hooks = hooks;   // hooks: { state, hint(key) -> Promise, onEnd(result) }
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#606060', 1.7));
    const sun = new THREE.DirectionalLight('#fff3dc', 2.1);
    sun.position.set(6, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 });
    this.scene.add(sun);
    this.arena = new THREE.Group(); this.scene.add(this.arena);
    this.fx = new THREE.Group(); this.scene.add(this.fx);
    this.tweens = [];
    this.vis = new Map();
    this.t = 0;
    this.fast = false; this.auto = false;
    this.el = {
      root: document.getElementById('battle'), foes: document.getElementById('bFoes'), allies: document.getElementById('bAllies'),
      msg: document.getElementById('bMsg'), cmd: document.getElementById('bCmd'), float: document.getElementById('bFloat'),
      autoBtn: document.getElementById('bAuto'), fastBtn: document.getElementById('bFast'),
    };
    this.el.autoBtn.onclick = () => { this.auto = !this.auto; this.el.autoBtn.classList.toggle('on', this.auto); sfx('click'); if (this.auto && this.pending) this.pending.auto(); };
    this.el.fastBtn.onclick = () => { this.fast = !this.fast; this.el.fastBtn.classList.toggle('on', this.fast); sfx('click'); };
    this.ray = new THREE.Raycaster();
    renderer.domElement.addEventListener('pointerup', (e) => this.pick(e));
  }

  // ---- set up ----
  start(battle, { el = 'village', boss = false, final = false, intro } = {}) {
    this.b = battle; this.boss = boss; this.final = final; this.regionEl = el;
    this.over = false; this.focus = null; this.focusTapped = false;
    const pal = ARENA[final ? 'final' : el] || ARENA.village;
    this.scene.background = new THREE.Color(pal[0]);
    this.scene.fog = new THREE.Fog(pal[0], 18, 40);
    this.arena.clear(); this.fx.clear(); this.vis.clear(); this.tweens = [];
    const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshToonMaterial({ color: pal[1] }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; this.arena.add(ground);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 8, 0.3, 40), toonMat(pal[2]));
    plat.position.y = -0.14; plat.receiveShadow = true; this.arena.add(plat); olMesh(plat, 0.04);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(7.2, 0.08, 6, 60), new THREE.MeshBasicMaterial({ color: final ? '#c48cf2' : EL[el]?.color || '#ffffff' }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.03; this.arena.add(ring);
    // a few stones around the edge
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * Math.PI * 2 + 0.3, d = 10 + (k % 3) * 2.5;
      const s = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6 + (k % 4) * 0.35, 0), toonMat(final ? '#3a2a4a' : '#8a8a80', { flat: true }));
      s.position.set(Math.cos(a) * d, 0.2, Math.sin(a) * d - 3); s.castShadow = true; olMesh(s, 0.05); this.arena.add(s);
    }
    for (const f of battle.active) this.addVis(f);
    battle.enemies.forEach((f) => this.addVis(f));
    this.nameEnemies();
    this.layout(true);
    this.renderCards();
    this.el.root.classList.remove('hidden');
    this.el.cmd.innerHTML = '';
    this.el.autoBtn.classList.toggle('on', this.auto);
    playMusic(boss || final ? 'boss' : 'battle');
    sfx('encounter');
    // the book learns who was met
    const st = this.hooks.state();
    this.newSeen = [];
    for (const f of battle.enemies) if (see(st, f.id)) this.newSeen.push(f.id);
    this.say(intro || (boss ? T('bBoss', this.nm(battle.enemies[0])) : battle.enemies.length > 1 ? T('bWildN', this.nm(battle.enemies[0]), battle.enemies.length - 1) : T('bWild', this.nm(battle.enemies[0]))));
    this.loop();
  }
  nameEnemies() {
    const count = {};
    for (const f of this.b.enemies) count[f.id] = (count[f.id] || 0) + 1;
    const idx = {};
    for (const f of this.b.enemies) { f.tag = count[f.id] > 1 ? ' ' + 'ABC'[(idx[f.id] = (idx[f.id] || 0) + 1) - 1] : ''; }
  }
  nm(f) { return N(MON[f.id]) + (f.tag || ''); }
  fighter(uid) { return this.b.allies.find((f) => f.uid === uid) || this.b.enemies.find((f) => f.uid === uid); }

  addVis(f) {
    const body = monsterBody(f.id, { scale: f.boss ? 1.25 : 1 });
    this.arena.add(body.root);
    const v = { f, body, home: new THREE.Vector3(), off: new THREE.Vector3(), t: Math.random() * 5, alive: f.hp > 0 };
    if (f.hp <= 0) body.root.visible = false;
    this.vis.set(f.uid, v);
    return v;
  }
  // where everyone stands: a diagonal on wide screens, two rows on tall ones
  layout(snap = false) {
    const w = this.R.domElement.clientWidth || innerWidth, hgt = this.R.domElement.clientHeight || innerHeight;
    const aspect = w / hgt;
    this.cam.aspect = aspect;
    const wide = aspect > 1.05;
    const A = wide ? [[-3.2, 1.6], [-5.4, 0.2], [-1.4, 3.2]] : [[0, 3.4], [-2.5, 2.7], [2.5, 2.7]];
    const E = wide ? [[3.2, -0.6], [5.4, 0.8], [1.4, -2.2]] : [[0, -2.4], [-2.6, -1.9], [2.6, -1.9]];
    if (wide && hgt < 520) { this.cam.fov = 36; this.cam.position.set(0, 5.6, 13.5); this.cam.lookAt(0, -2.2, 0.4); }
    else if (wide) { this.cam.fov = 40; this.cam.position.set(0, 5.2, 13); this.cam.lookAt(0, -0.2, 0.4); }
    else { this.cam.fov = 52; const d = 15 + (1 / aspect - 1) * 3; this.cam.position.set(0, 7.5, d); this.cam.lookAt(0, -0.6, 0.2); }
    this.cam.updateProjectionMatrix();
    const place = (list, pos) => list.forEach((f, i) => {
      const v = this.vis.get(f.uid); if (!v) return;
      const p = pos[i] || pos[pos.length - 1];
      v.home.set(p[0], 0, p[1]);
      if (snap) v.body.root.position.copy(v.home);
    });
    place(this.b.active, A);
    place(this.b.enemies, E);
    // face the other side
    const cen = (list) => { const c = new THREE.Vector3(); let n = 0; for (const f of list) { const v = this.vis.get(f.uid); if (v) { c.add(v.home); n++; } } return n ? c.divideScalar(n) : c; };
    const ca = cen(this.b.active), ce = cen(this.b.enemies);
    for (const v of this.vis.values()) {
      // face the other side, turned partly toward the camera so faces show
      const other = v.f.side === 'a' ? ce : ca;
      const dx = other.x - v.home.x, dz = other.z - v.home.z, dl = Math.hypot(dx, dz) || 1;
      const cx = this.cam.position.x - v.home.x, cz = this.cam.position.z - v.home.z, cl = Math.hypot(cx, cz) || 1;
      const k = v.f.side === 'a' ? 0.9 : 0.55;
      v.body.root.rotation.y = Math.atan2(dx / dl + cx / cl * k, dz / dl + cz / cl * k);
      v.body.lockFacing = wide ? (v.f.side === 'a' ? 1 : -1) : null;
    }
  }
  resize() { if (this.b) this.layout(); }

  // ---- each frame ----
  render(dt) {
    const k = this.fast ? 2 : 1;
    this.t += dt;
    const now = performance.now();
    for (const tw of [...this.tweens]) {
      const p = Math.min(1, (now - tw.t0) / tw.dur);
      tw.fn(p);
      if (p >= 1) { this.tweens.splice(this.tweens.indexOf(tw), 1); tw.done(); }
    }
    for (const v of this.vis.values()) {
      if (!v.body.root.visible) continue;
      v.t += dt * k;
      if (!v.busy) v.body.root.position.lerp(v.home, Math.min(1, dt * 10));
      v.body.update(v.t, false, this.cam);
    }
    this.R.render(this.scene, this.cam);
    this.placeMarkers();
  }
  tween(ms, fn) { return new Promise((done) => this.tweens.push({ t0: performance.now(), dur: ms / (this.fast ? 2 : 1), fn, done })); }
  wait(ms) { return new Promise((r) => setTimeout(r, ms / (this.fast ? 2 : 1))); }
  screenOf(uid, up = 1) {
    const v = this.vis.get(uid); if (!v) return null;
    const p = v.body.root.position.clone(); p.y += v.body.height * up;
    p.project(this.cam);
    const r = this.R.domElement.getBoundingClientRect();
    return { x: (p.x + 1) / 2 * r.width, y: (1 - p.y) / 2 * r.height };
  }
  // the little arrow over the one choosing, and target rings
  placeMarkers() {
    const m = document.getElementById('bMarker');
    if (this.current && this.vis.get(this.current.uid)) {
      const s = this.screenOf(this.current.uid, 1.05);
      m.style.display = 'block'; m.style.transform = `translate(${s.x}px, ${s.y}px)`;
    } else m.style.display = 'none';
  }

  // ---- cards ----
  renderCards() {
    const mk = (f) => {
      const c = h('div', 'card' + (f.side === 'e' ? ' foe' : '') + (f.boss ? ' boss' : ''));
      c.dataset.uid = f.uid;
      const top = h('div', 'ctop');
      const dot = h('span', 'eldot', EL[MON[f.id].element].zh); dot.style.background = EL[MON[f.id].element].color;
      top.append(dot, h('b', 'cname', this.nm(f)), h('span', 'clv', 'Lv' + f.lv));
      const st = h('span', 'cst'); top.append(st);
      const bar = h('div', 'hpbar'), fill = h('i'); bar.append(fill);
      const num = h('div', 'hpnum');
      c.append(top, bar, num);
      c.onclick = () => this.cardClick(f);
      this.updateCard(f, c);
      return c;
    };
    this.el.foes.replaceChildren(...this.b.enemies.filter((f) => !f.caught).map(mk));
    this.el.allies.replaceChildren(...this.b.active.map(mk));
  }
  card(uid) { return this.el.root.querySelector(`.card[data-uid="${uid}"]`); }
  updateCard(f, c = this.card(f.uid)) {
    if (!c) return;
    const k = Math.max(0, f.hp / f.maxhp);
    const fill = c.querySelector('.hpbar i');
    fill.style.width = (k * 100).toFixed(1) + '%';
    fill.className = k > 0.5 ? '' : k > 0.2 ? 'mid' : 'low';
    c.querySelector('.hpnum').textContent = f.side === 'a' ? `${f.hp} / ${f.maxhp}` : '';
    c.querySelector('.cst').textContent = f.status ? STATUS[f.status].icon : '';
    c.querySelector('.cst').title = f.status ? N(STATUS[f.status]) : '';
    c.classList.toggle('down', f.hp <= 0);
    c.classList.toggle('acting', this.current === f);
  }
  refreshCards() { for (const f of [...this.b.active, ...this.b.enemies]) this.updateCard(f); }

  say(text) { this.el.msg.textContent = text; this.el.msg.classList.remove('pop'); void this.el.msg.offsetWidth; this.el.msg.classList.add('pop'); }
  popup(uid, text, cls = '') {
    const s = this.screenOf(uid, 0.8); if (!s) return;
    const d = h('div', 'dmg ' + cls, text);
    d.style.left = s.x + 'px'; d.style.top = s.y + 'px';
    if (this.fast) d.style.animationDuration = '0.6s';
    this.el.float.append(d);
    setTimeout(() => d.remove(), 1300);
  }

  // ---- choosing ----
  pick(e) {
    if (!this.pending || !this.pending.wantTarget || this.el.root.classList.contains('hidden')) return;
    const r = this.R.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), this.cam);
    const hits = this.ray.intersectObjects([...this.vis.values()].filter((v) => v.body.root.visible).map((v) => v.body.root), true);
    for (const hit of hits) {
      for (const v of this.vis.values()) {
        let o = hit.object; while (o && o !== v.body.root) o = o.parent;
        if (o) { this.cardClick(v.f); return; }
      }
    }
  }
  cardClick(f) {
    const p = this.pending;
    if (!p) return;
    if (p.wantTarget && p.wantTarget(f)) { sfx('click'); p.target(f); return; }
    // tapping an enemy while choosing a skill sets the default target
    if (f.side === 'e' && f.hp > 0 && !f.caught && p.setFocus) { sfx('click'); p.setFocus(f); }
  }

  autoCommand(f) {
    const b = this.b, foes = b.foes, mine = b.mine;
    const sk = b.skillsOf(f).filter((s) => b.canUse(f, s));
    const hurt = mine.filter((x) => x.hp < x.maxhp * 0.38).sort((x, y) => x.hp / x.maxhp - y.hp / y.maxhp)[0];
    if (hurt) {
      const heal = sk.find((s) => SKILLS[s].heal && (SKILLS[s].tgt !== 'self' || hurt === f));
      if (heal) return { actor: f.uid, type: 'skill', skill: heal, target: hurt.uid };
    }
    let best = null, score = -1;
    for (const s of sk) {
      const S = SKILLS[s];
      if (!S.pow) continue;
      for (const t of S.tgt === 'all' ? [foes[0]] : foes) {
        if (!t) continue;
        const n = S.tgt === 'all' ? foes.reduce((a, x) => a + elementMult(S.el, MON[x.id].element), 0) * 0.85 : elementMult(S.el, MON[t.id].element);
        let sc = S.pow * n * (S.el && S.el === MON[f.id].element ? 1.2 : 1) * (S.kind === 'phys' ? f.st.atk : f.st.mag);
        if (S.tgt === 'one' && t.hp < t.maxhp * 0.3) sc *= 1.15;
        if (this.focus === t) sc *= 1.1;
        if (sc > score) { score = sc; best = { actor: f.uid, type: 'skill', skill: s, target: t.uid }; }
      }
    }
    return best || { actor: f.uid, type: 'skill', skill: sk[0] || b.skillsOf(f)[0], target: foes[0]?.uid };
  }

  async collect() {
    const b = this.b, cmds = [];
    const actors = b.mine;
    let i = 0;
    while (i < actors.length) {
      const f = actors[i];
      if (this.auto) { cmds[i] = this.autoCommand(f); i++; continue; }
      this.current = f; this.refreshCards();
      const c = await this.choose(f, i > 0);
      if (c === 'back') { i = Math.max(0, i - 1); continue; }
      if (c === 'auto') continue;
      if (c.type === 'run') { this.current = null; this.refreshCards(); return [c]; }
      cmds[i] = c; i++;
    }
    this.current = null; this.refreshCards();
    this.el.cmd.innerHTML = '';
    return cmds;
  }

  // one monster's order: skills, or tame / item / swap / run
  choose(f, canBack) {
    return new Promise((resolve) => {
      const b = this.b, st = this.hooks.state();
      const panel = this.el.cmd;
      const done = (c) => { this.pending = null; panel.innerHTML = ''; this.clearTargeting(); resolve(c); };
      if (!this.focus || this.focus.hp <= 0 || this.focus.caught) this.focus = b.foes[0];
      const p = this.pending = { auto: () => done('auto') };
      const main = () => {
        this.clearTargeting();
        p.wantTarget = null;
        p.setFocus = (t) => { this.focus = t; this.focusTapped = true; main(); };
        this.say(T('cmdFor', this.nm(f)));
        panel.replaceChildren();
        const grid = h('div', 'skills');
        for (const sid of b.skillsOf(f)) {
          const s = SKILLS[sid], cd = f.cd[sid] || 0;
          const btn = h('button', 'skill');
          const col = s.el ? EL[s.el].color : '#8a8a8a';
          btn.style.setProperty('--c', col);
          const nm = h('b', null, N(s));
          const info = h('small', null, `${s.el ? N(EL[s.el]) : T('neutral')} · ${s.pow ? T('power') + ' ' + s.pow : T('kind_' + s.kind)}${s.tgt === 'all' ? ' · ' + T('tgt_all') : s.tgt === 'allies' ? ' · ' + T('tgt_allies') : ''}`);
          btn.append(nm, info);
          if (s.pow && s.el && this.focus) {
            const m = s.tgt === 'all' ? null : elementMult(s.el, MON[this.focus.id].element);
            if (m > 1) btn.append(h('span', 'eff up', '▲'));
            else if (m && m < 1) btn.append(h('span', 'eff down', '▼'));
          }
          if (cd > 0) { btn.disabled = true; btn.append(h('span', 'cd', T('cooldown') + ' ' + cd)); }
          btn.title = describeSkill(s);
          btn.onclick = () => { sfx('click'); pickTargetFor(sid); };
          grid.append(btn);
        }
        const row = h('div', 'cmdrow');
        const talismans = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'capture').reduce((a, k) => a + (st.items[k] || 0), 0);
        const bTame = h('button', 'cmd tame', `${T('tame')} ×${talismans}`);
        bTame.onclick = () => { sfx('click'); tame(); };
        const bItem = h('button', 'cmd', T('item')); bItem.onclick = () => { sfx('click'); items(); };
        const bSwap = h('button', 'cmd', T('swap')); bSwap.onclick = () => { sfx('click'); swap(); };
        bSwap.disabled = !b.bench().length;
        const bRun = h('button', 'cmd', T('run')); bRun.onclick = () => {
          if (this.boss || this.final) { sfx('error'); this.say(T('noRunBoss')); return; }
          sfx('run'); done({ actor: f.uid, type: 'run' });
        };
        row.append(bTame, bItem, bSwap, bRun);
        if (canBack) { const bb = h('button', 'cmd back', '◀'); bb.onclick = () => { sfx('back'); done('back'); }; row.prepend(bb); }
        panel.append(grid, row);
        this.markFocus();
      };
      const pickTargetFor = (sid) => {
        const s = SKILLS[sid];
        if (s.tgt === 'one') {
          const foes = b.foes;
          if (foes.length === 1) return done({ actor: f.uid, type: 'skill', skill: sid, target: foes[0].uid });
          if (this.focus && this.focusChosen) return done({ actor: f.uid, type: 'skill', skill: sid, target: this.focus.uid });
          return targeting(T('chooseTarget'), (t) => t.side === 'e' && t.hp > 0 && !t.caught, (t) => { this.focus = t; done({ actor: f.uid, type: 'skill', skill: sid, target: t.uid }); });
        }
        if (s.tgt === 'ally') {
          const mine = b.mine;
          if (mine.length === 1) return done({ actor: f.uid, type: 'skill', skill: sid, target: mine[0].uid });
          return targeting(T('chooseAlly'), (t) => t.side === 'a' && t.hp > 0 && b.active.includes(t), (t) => done({ actor: f.uid, type: 'skill', skill: sid, target: t.uid }));
        }
        done({ actor: f.uid, type: 'skill', skill: sid, target: null });
      };
      const targeting = (msg, ok, then) => {
        this.say(msg);
        p.wantTarget = ok; p.target = then; p.setFocus = null;
        for (const t of [...b.active, ...b.enemies]) this.card(t.uid)?.classList.toggle('pickable', ok(t));
        panel.replaceChildren(backRow());
      };
      const backRow = () => { const r = h('div', 'cmdrow'); const bb = h('button', 'cmd back', '◀ ' + T('back')); bb.onclick = () => { sfx('back'); main(); }; r.append(bb); return r; };
      const tame = () => {
        const kinds = Object.keys(ITEMS).filter((k) => ITEMS[k].kind === 'capture' && st.items[k] > 0);
        if (!kinds.length) { sfx('error'); this.say(T('noTalisman')); return; }
        const go = (item) => {
          const foes = b.foes;
          const fin = (t) => done({ actor: f.uid, type: 'capture', item, target: t.uid });
          if (foes.length === 1) return fin(foes[0]);
          targeting(T('chooseTarget'), (t) => t.side === 'e' && t.hp > 0 && !t.caught, fin);
        };
        if (kinds.length === 1) return go(kinds[0]);
        this.say(T('tame'));
        const list = h('div', 'list');
        for (const k of kinds) {
          const it = ITEMS[k];
          const btn = h('button', 'item', `${N(it)} ×${st.items[k]}`);
          if (this.focus) btn.append(h('small', null, ` ${Math.round(captureChance(this.focus, it.mult, b.partyTop) * 100)}%`));
          btn.onclick = () => { sfx('click'); go(k); };
          list.append(btn);
        }
        panel.replaceChildren(list, backRow());
      };
      const items = () => {
        const kinds = Object.keys(ITEMS).filter((k) => ITEMS[k].kind !== 'capture' && st.items[k] > 0);
        if (!kinds.length) { sfx('error'); this.say(T('noItems')); return; }
        this.say(T('item'));
        const list = h('div', 'list');
        for (const k of kinds) {
          const btn = h('button', 'item', `${N(ITEMS[k])} ×${st.items[k]}`);
          btn.title = N({ zh: ITEMS[k].about[0], en: ITEMS[k].about[1] });
          btn.onclick = () => { sfx('click'); itemTarget(k); };
          list.append(btn);
        }
        panel.replaceChildren(list, backRow());
      };
      const itemTarget = (k) => {
        const it = ITEMS[k];
        this.say(T('useOn'));
        const list = h('div', 'list');
        for (const a of b.allies) {
          const ok = it.kind === 'revive' ? a.hp <= 0 : a.hp > 0 && (it.kind === 'cure' ? !!a.status : a.hp < a.maxhp);
          const btn = h('button', 'item', `${N(MON[a.id])} Lv${a.lv}  ${a.hp}/${a.maxhp}${a.status ? ' ' + STATUS[a.status].icon : ''}`);
          btn.disabled = !ok;
          btn.onclick = () => { sfx('click'); done({ actor: f.uid, type: 'item', item: k, target: a.uid }); };
          list.append(btn);
        }
        panel.replaceChildren(list, backRow());
      };
      const swap = () => {
        const bench = b.bench();
        if (!bench.length) { sfx('error'); this.say(T('noBench')); return; }
        this.say(T('swap'));
        const list = h('div', 'list');
        for (const a of bench) {
          const btn = h('button', 'item');
          const dot = h('span', 'eldot', EL[MON[a.id].element].zh); dot.style.background = EL[MON[a.id].element].color;
          btn.append(dot, ` ${N(MON[a.id])} Lv${a.lv}  ${a.hp}/${a.maxhp}`);
          btn.onclick = () => { sfx('click'); done({ actor: f.uid, type: 'swap', swapIn: a.uid }); };
          list.append(btn);
        }
        panel.replaceChildren(list, backRow());
      };
      main();
    });
  }
  markFocus() { for (const f of this.b.enemies) this.card(f.uid)?.classList.toggle('focus', f === this.focus && this.b.foes.length > 1); this.focusChosen = this.b.foes.length > 1 && !!this.focus && this.focusTapped; }
  clearTargeting() { this.el.root.querySelectorAll('.pickable').forEach((c) => c.classList.remove('pickable')); }

  // ---- the turn loop ----
  async loop() {
    await this.wait(900);
    const st = this.hooks.state();
    if (!st.flags.tutBattle) { st.flags.tutBattle = 1; await this.hooks.hint('tutBattle'); }
    while (!this.b.result) {
      const cmds = await this.collect();
      const ev = this.b.resolveTurn(cmds);
      await this.play(ev);
      this.layout();
      this.renderCards();
      if (!this.b.result && !st.flags.tutTame && !this.boss && this.b.foes.some((f) => f.hp < f.maxhp * 0.5)) {
        st.flags.tutTame = 1; await this.hooks.hint('tutTame');
      }
    }
    await this.finish();
  }

  async play(events) {
    let lastUse = null;
    for (const e of events) {
      const f = e.who ? this.fighter(e.who) : null;
      const tgt = e.target ? this.fighter(e.target) : null;
      switch (e.t) {
        case 'use': {
          const s = SKILLS[e.skill]; lastUse = e;
          this.say(T('uses', this.nm(f), N(s)));
          await this.animUse(f, s, e.targets);
          break;
        }
        case 'dmg': {
          const v = this.vis.get(e.target);
          sfx(e.eff > 1 ? 'strong' : e.eff < 1 ? 'weak' : 'hit');
          this.popup(e.target, String(e.amount), (e.eff > 1 ? 'strong' : e.eff < 1 ? 'weak' : '') + (e.crit ? ' crit' : ''));
          this.hitFx(v, e.el);
          this.updateCard(tgt);
          if (e.crit) { this.say(T('crit')); await this.wait(350); }
          if (e.eff > 1) { this.say(T('strong')); await this.wait(420); }
          else if (e.eff < 1) { this.say(T('weak')); await this.wait(420); }
          else await this.wait(250);
          break;
        }
        case 'miss': this.popup(e.target, 'MISS', 'weak'); this.say(T('miss')); await this.wait(450); break;
        case 'heal': sfx('heal'); this.popup(e.target, '+' + e.amount, 'heal'); this.sparkle(e.target, '#7dff9a'); this.updateCard(tgt); this.say(T('healed', this.nm(tgt), e.amount)); await this.wait(450); break;
        case 'cure': this.updateCard(tgt); this.say(T('cured', this.nm(tgt))); await this.wait(400); break;
        case 'status': sfx('status'); this.updateCard(tgt); this.say(T('statusGot', this.nm(tgt), N(STATUS[e.status]))); this.popup(e.target, STATUS[e.status].icon, 'icon'); await this.wait(550); break;
        case 'resist': case 'nostatus': this.say(T('resist', this.nm(tgt))); await this.wait(400); break;
        case 'stage': {
          sfx(e.n > 0 ? 'buff' : 'debuff');
          this.say(T(e.n > 0 ? 'statUp' : 'statDown', this.nm(tgt), T('stat_' + e.stat)));
          this.popup(e.target, (e.n > 0 ? '▲' : '▼') + T('stat_' + e.stat), e.n > 0 ? 'up' : 'down');
          this.ringFx(e.target, e.n > 0 ? '#ffd84a' : '#6a8aff', e.n > 0);
          await this.wait(420); break;
        }
        case 'taunt': this.say(T('taunting', this.nm(f))); await this.wait(450); break;
        case 'asleep': this.say(T('asleep', this.nm(f))); this.popup(e.who, '💤', 'icon'); await this.wait(600); break;
        case 'wake': this.updateCard(f); this.say(T('wake', this.nm(f))); await this.wait(450); break;
        case 'stunned': this.updateCard(f); this.say(T('stunned', this.nm(f))); this.popup(e.who, '💫', 'icon'); await this.wait(600); break;
        case 'dot': sfx('hit'); this.popup(e.target, String(e.amount), 'dot'); this.updateCard(tgt); this.say(T('dot', this.nm(tgt), N(STATUS[e.status]))); await this.wait(500); break;
        case 'faint': {
          sfx('faint'); this.say(T('faint', this.nm(tgt)));
          await this.animFaint(this.vis.get(e.target));
          this.updateCard(tgt);
          break;
        }
        case 'swap': {
          const inF = this.fighter(e.in), outV = e.out ? this.vis.get(e.out) : null;
          if (outV) { outV.body.root.visible = false; this.arena.remove(outV.body.root); this.vis.delete(e.out); }
          const v = this.addVis(inF);
          this.layout(true);
          this.say(T('swapIn', this.nm(inF)));
          sfx('buff');
          v.body.root.scale.setScalar(0.01);
          await this.tween(300, (k) => v.body.root.scale.setScalar(Math.max(0.01, k)));
          this.renderCards();
          await this.wait(250);
          break;
        }
        case 'item': sfx('heal'); this.say(T('useItem', N(ITEMS[e.item]), this.nm(tgt))); await this.wait(450); break;
        case 'revived': {
          const v = this.vis.get(e.target);
          if (v) { v.body.root.visible = true; v.body.root.scale.setScalar(1); v.body.root.position.copy(v.home); }
          this.updateCard(tgt); break;
        }
        case 'throw': await this.animThrow(f, tgt, e); break;
        case 'run': this.say(T(e.ok ? 'runOk' : 'runFail')); await this.wait(700); break;
        case 'win': case 'lose': break;
        default: break;
      }
    }
    void lastUse;
  }

  // ---- little animations ----
  async animUse(f, s, targets) {
    const v = this.vis.get(f.uid); if (!v) return;
    const tvs = targets.map((u) => this.vis.get(u)).filter(Boolean);
    const col = s.el ? EL[s.el].color : (s.kind === 'heal' ? '#7dff9a' : '#e0e0ff');
    if (s.kind === 'phys' && tvs.length) {
      // a lunge toward the target
      const to = new THREE.Vector3();
      for (const t of tvs) to.add(t.body.root.position); to.divideScalar(tvs.length);
      const from = v.home.clone(), mid = from.clone().lerp(to, s.tgt === 'all' ? 0.45 : 0.62);
      v.busy = true;
      await this.tween(170, (k) => { v.body.root.position.lerpVectors(from, mid, k * k); v.body.root.position.y = Math.sin(k * Math.PI) * 0.4; });
      if (s.tgt === 'all') for (const t of tvs) this.burst(t.body.root.position, col);
      else this.burst(tvs[0].body.root.position, col);
      this.tween(220, (k) => { v.body.root.position.lerpVectors(mid, from, k); v.body.root.position.y = 0; }).then(() => { v.busy = false; });
      await this.wait(60);
    } else if ((s.kind === 'mag' || s.kind === 'status' || s.kind === 'debuff') && tvs.length && tvs[0] !== v) {
      sfx('magic');
      await this.hop(v);
      await Promise.all(tvs.map((t) => this.projectile(v, t, col)));
      for (const t of tvs) this.burst(t.body.root.position, col);
    } else {
      sfx(s.kind === 'heal' ? 'heal' : 'buff');
      await this.hop(v);
      for (const t of tvs) this.ringFx(t.f.uid, col, true);
      await this.wait(200);
    }
  }
  hop(v) { v.busy = true; return this.tween(260, (k) => { v.body.root.position.y = Math.sin(k * Math.PI) * 0.5; }).then(() => { v.body.root.position.y = 0; v.busy = false; }); }
  projectile(from, to, col) {
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshBasicMaterial({ color: col }));
    const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, 1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35 }));
    ball.add(glow); this.fx.add(ball);
    const a = from.body.root.position.clone(); a.y += from.body.height * 0.6;
    const b = to.body.root.position.clone(); b.y += to.body.height * 0.5;
    return this.tween(300, (k) => { ball.position.lerpVectors(a, b, k); ball.position.y += Math.sin(k * Math.PI) * 1.2; ball.rotation.y = k * 8; }).then(() => this.fx.remove(ball));
  }
  burst(pos, col) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.55, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, side: THREE.DoubleSide }));
    ring.position.copy(pos); ring.position.y += 0.9; ring.lookAt(this.cam.position);
    this.fx.add(ring);
    const bits = [];
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: k % 2 ? '#ffffff' : col }));
      m.position.copy(ring.position); this.fx.add(m);
      bits.push([m, new THREE.Vector3(Math.cos(k * 0.8) * 2, 1 + Math.sin(k * 1.3), Math.sin(k * 0.8) * 2)]);
    }
    this.tween(380, (k) => {
      ring.scale.setScalar(1 + k * 3.5); ring.material.opacity = 1 - k;
      for (const [m, d] of bits) { m.position.addScaledVector(d, 0.04); m.scale.setScalar(1 - k); }
    }).then(() => { this.fx.remove(ring); for (const [m] of bits) this.fx.remove(m); });
  }
  ringFx(uid, col, up) {
    const v = this.vis.get(uid); if (!v) return;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 6, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true }));
    ring.rotation.x = Math.PI / 2; this.fx.add(ring);
    const p = v.body.root.position;
    this.tween(500, (k) => { ring.position.set(p.x, up ? k * v.body.height * 1.1 : (1 - k) * v.body.height * 1.1, p.z); ring.material.opacity = 1 - k * 0.8; }).then(() => this.fx.remove(ring));
  }
  sparkle(uid, col) {
    const v = this.vis.get(uid); if (!v) return;
    const p = v.body.root.position.clone();
    for (let k = 0; k < 10; k++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: col }));
      this.fx.add(m);
      const a = k * 0.63, r = 0.6 + (k % 3) * 0.2;
      this.tween(600 + k * 30, (q) => { m.position.set(p.x + Math.cos(a + q * 3) * r, p.y + q * v.body.height * 1.3, p.z + Math.sin(a + q * 3) * r); m.scale.setScalar(1 - q); }).then(() => this.fx.remove(m));
    }
  }
  hitFx(v, el) {
    if (!v) return;
    v.busy = true;
    const base = v.body.root.position.clone();
    if (v.body.mat) v.body.mat.color.set('#ff8080');
    this.tween(260, (k) => { v.body.root.position.x = base.x + Math.sin(k * 40) * 0.12 * (1 - k); }).then(() => {
      v.body.root.position.copy(base); v.busy = false;
      if (v.body.mat) v.body.mat.color.set('#ffffff');
    });
    void el;
  }
  async animFaint(v) {
    if (!v) return;
    v.busy = true;
    const r = v.body.root;
    await this.tween(480, (k) => { r.scale.set(1 + k * 0.2, Math.max(0.01, 1 - k), 1 + k * 0.2); r.position.y = -k * 0.2; });
    r.visible = false; r.scale.setScalar(1); r.position.y = 0; v.busy = false;
  }
  async animThrow(f, tgt, e) {
    const it = ITEMS[e.item];
    this.say(T('throwT', N(it)));
    sfx('throw');
    const fv = this.vis.get(f.uid), tv = this.vis.get(tgt.uid);
    const tal = talisman(e.item);
    this.fx.add(tal);
    const a = fv.body.root.position.clone(); a.y += 1;
    const b = tv.body.root.position.clone(); b.y += tv.body.height * 0.55;
    await this.tween(420, (k) => { tal.position.lerpVectors(a, b, k); tal.position.y += Math.sin(k * Math.PI) * 2; tal.rotation.z = k * 12; tal.lookAt(this.cam.position); tal.rotateZ(k * 12); });
    if (e.sealed) {
      sfx('broke'); this.burst(b, '#ff4040');
      await this.tween(300, (k) => { tal.position.y = b.y + k * 2; tal.position.x = b.x + k * 2; });
      this.fx.remove(tal); this.say(T('sealed')); await this.wait(900); return;
    }
    // the monster is drawn into the talisman, which falls and shakes
    tv.busy = true;
    const r = tv.body.root;
    await this.tween(300, (k) => { r.scale.setScalar(Math.max(0.01, 1 - k)); });
    r.visible = false;
    const ground = b.clone(); ground.y = 0.35;
    await this.tween(250, (k) => { tal.position.lerpVectors(b, ground, k); });
    for (let i = 0; i < Math.min(3, e.shakes); i++) {
      sfx('shake');
      await this.tween(380, (k) => { tal.rotation.z = Math.sin(k * Math.PI * 2) * 0.5; });
      await this.wait(240);
    }
    if (e.ok) {
      sfx('caught'); this.sparkle(tgt.uid, '#ffe04a'); this.burst(ground, '#ffe04a');
      this.say(T('caught', this.nm(tgt)));
      await this.wait(900);
      this.fx.remove(tal);
      this.renderCards();
    } else {
      sfx('broke');
      this.fx.remove(tal); this.burst(ground, '#ffffff');
      r.visible = true;
      await this.tween(250, (k) => r.scale.setScalar(Math.max(0.01, k)));
      tv.busy = false;
      this.say(T('broke', this.nm(tgt)));
      await this.wait(800);
    }
  }

  // ---- the end ----
  async finish() {
    const b = this.b, st = this.hooks.state();
    this.el.cmd.innerHTML = '';
    b.writeBack();
    const res = { result: b.result, caught: [], fresh: [], exp: [], gold: 0, boss: this.boss, final: this.final, enemies: b.enemies.map((f) => f.id) };
    if (b.result === 'win') {
      sfx('win'); playMusic('victory');
      this.say(T('win'));
      const rw = b.rewards();
      res.gold = rw.gold; st.money += rw.gold;
      const fought = new Set(b.allies.filter((f) => f.seen).map((f) => f.uid));
      res.exp = shareExp(st, rw.exp, fought);
      for (const c of b.caught) {
        const mon = { ...c, uid: Math.random().toString(36).slice(2) + Date.now().toString(36), exp: 0 };
        const where = addMonster(st, mon);
        res.caught.push({ mon, ...where });
      }
      await this.wait(700);
      await this.resultPanel(res, rw.exp);
    } else if (b.result === 'lose') {
      sfx('lose'); this.say(T('lose'));
      await this.wait(1800);
    } else {
      await this.wait(300);
    }
    this.el.root.classList.add('hidden');
    this.b = null;
    this.hooks.onEnd(res);
  }
  resultPanel(res, total) {
    return new Promise((resolve) => {
      const st = this.hooks.state();
      const box = h('div', 'result');
      box.append(h('h2', null, T('win')));
      box.append(h('p', 'gold', `${T('goldGot', res.gold)}　${T('expGot', total)}`));
      const list = h('div', 'rlist');
      let leveled = false;
      for (const r of res.exp) {
        const m = st.party.find((x) => x.uid === r.uid); if (!m) continue;
        const row = h('div', 'rrow');
        const img = h('img'); img.src = `img/mon/${m.id}.webp`; img.alt = '';
        const txt = h('div');
        txt.append(h('b', null, `${N(MON[m.id])}  Lv ${m.lv}`));
        if (r.levels) { leveled = true; txt.append(h('span', 'lvup', ' ' + T('lvUp', m.lv))); }
        for (const s of r.learnt) txt.append(h('div', 'learn', T('learnt', N(SKILLS[s]))));
        txt.append(h('div', 'sub', '+' + r.exp + ' EXP'));
        row.append(img, txt); list.append(row);
      }
      box.append(list);
      for (const c of res.caught) {
        const row = h('div', 'rrow caught');
        const img = h('img'); img.src = `img/mon/${c.mon.id}.webp`; img.alt = '';
        row.append(img, h('b', null, `${T('caught', N(MON[c.mon.id]))} → ${T(c.where === 'party' ? 'toParty' : 'toBox')}${c.fresh ? '  ★ ' + T('newBook') : ''}`));
        box.append(row);
      }
      if (leveled) sfx('levelup');
      const ok = h('button', 'big', T('ok'));
      box.append(ok);
      this.el.root.append(box);
      ok.focus();
      ok.onclick = () => { sfx('click'); box.remove(); resolve(); };
    });
  }
}

function talisman(kind) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = kind === 'gold_talisman' ? '#f6d04a' : kind === 'silver_talisman' ? '#e8eef4' : '#f4e39a'; g.fillRect(0, 0, 64, 128);
  g.strokeStyle = '#c0281c'; g.lineWidth = 5; g.strokeRect(5, 5, 54, 118);
  g.fillStyle = '#c0281c'; g.font = 'bold 34px serif'; g.textAlign = 'center';
  g.fillText('靈', 32, 50); g.fillText('符', 32, 96);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
  return m;
}
export function describeSkill(s) {
  const parts = [`${s.el ? N(EL[s.el]) : T('neutral')} · ${T('kind_' + s.kind)} · ${T('tgt_' + s.tgt)}`];
  if (s.pow) parts.push(`${T('power')} ${s.pow}`);
  if (s.heal) parts.push(`+${Math.round(s.heal * 100)}% HP`);
  if (s.st) parts.push(`${N(STATUS[s.st[0]])} ${Math.round(s.st[1] * 100)}%`);
  for (const [k, n] of [...(s.buff || []), ...(s.debuff || [])]) parts.push(`${T('stat_' + k)} ${n > 0 ? '+' : ''}${n}`);
  if (s.pri) parts.push(T('speed') + '!');
  if (s.cd) parts.push(`${T('cooldown')} ${T('turns', s.cd)}`);
  return parts.join(' · ');
}
export { FAM, maxHp };
