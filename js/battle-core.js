// The battle engine: turn order, skills, statuses, taming, the enemy's choices. Pure: resolveTurn returns a list of
// events that the view plays back (and that the tests read).
import { MON, SKILLS, ITEMS, skillsAt } from './data.js';
import { statsOf, damage, elementMult, captureChance, captureRoll, ACTIVE_MAX, expYield, goldYield, stageMult } from './rules.js';

// side: 'a' (the tamer's) or 'e' (enemy). mon: the saved monster ({uid,id,lv,hp,status...}) for allies
function fighter(mon, side, opts = {}) {
  const st = statsOf(mon.id, mon.lv);
  // a boss: far more HP, a little less bite, so the fight lasts and can be turned with good play
  // wild monsters hit a little softer than tamed ones, so an even fight favours the tamer
  if (side === 'e' && !opts.boss) { st.atk = Math.round(st.atk * 0.86); st.mag = Math.round(st.mag * 0.86); }
  if (opts.boss) { st.hp = Math.round(st.hp * (opts.hpMult || 1.7 + mon.lv * 0.026)); st.atk = Math.round(st.atk * 0.8); st.mag = Math.round(st.mag * 0.8); }
  return {
    uid: mon.uid, id: mon.id, lv: mon.lv, side, st, maxhp: st.hp,
    hp: opts.boss ? st.hp : Math.min(mon.hp ?? st.hp, st.hp),
    stg: {}, status: mon.status || null, stTurns: 0, cd: {}, taunt: 0,
    boss: !!opts.boss, tamable: !!opts.tamable, mon, seen: false, out: false, caught: false,
  };
}

export class Battle {
  // party: saved monsters in order; foes: [{id, lv}]; opts: { wild, boss, tamable, rng, items (bag ref) }
  constructor(party, foes, opts = {}) {
    this.r = opts.rng || Math.random;
    this.wild = opts.wild !== false;
    this.boss = !!opts.boss;
    this.bag = opts.bag || {};
    this.allies = party.map((m) => fighter(m, 'a'));
    this.enemies = foes.map((f, i) => fighter({ uid: 'e' + i, id: f.id, lv: f.lv, hp: undefined }, 'e', { boss: f.boss, tamable: f.tamable, hpMult: f.hpMult }));
    this.active = [];
    for (const f of this.allies) if (f.hp > 0 && this.active.length < ACTIVE_MAX) this.active.push(f);
    for (const f of this.active) f.seen = true;
    this.turn = 0;
    this.result = null;     // 'win' | 'lose' | 'run'
    this.caught = [];       // saved monsters tamed in this battle
    this.defeated = [];     // enemies beaten (for exp)
    this.partyTop = Math.max(...party.map((m) => m.lv));
  }
  get foes() { return this.enemies.filter((f) => f.hp > 0 && !f.caught); }
  get mine() { return this.active.filter((f) => f.hp > 0); }
  bench() { return this.allies.filter((f) => !this.active.includes(f) && f.hp > 0); }
  skillsOf(f) { return f.skills || (f.skills = skillsFor(f)); }
  canUse(f, s) { return !(f.cd[s] > 0); }

  // commands: [{ actor uid, type: 'skill'|'swap'|'item'|'capture'|'run', skill, target uid, item, swapIn uid }]
  resolveTurn(commands) {
    const ev = [];
    this.turn++;
    const acts = [];
    for (const c of commands) {
      const f = this.active.find((x) => x.uid === c.actor);
      if (!f || f.hp <= 0) continue;
      acts.push({ f, c, pri: c.type === 'skill' ? SKILLS[c.skill].pri : c.type === 'run' ? 6 : 5 });
    }
    if (commands.some((c) => c.type === 'run')) {
      const ok = this.tryRun();
      ev.push({ t: 'run', ok });
      if (ok) { this.result = 'run'; return ev; }
      acts.length = 0;   // a failed escape costs the turn
    }
    for (const e of this.foes) acts.push({ f: e, c: this.enemyChoice(e), pri: 0 });
    for (const a of acts) if (a.c.type === 'skill') a.pri = SKILLS[a.c.skill].pri;
    const spd = (f) => f.st.spd * stageMult(f.stg.spd || 0) * (f.status === 'sleep' ? 0.5 : 1);
    acts.sort((x, y) => y.pri - x.pri || spd(y.f) - spd(x.f) || (this.r() - 0.5));
    for (const { f, c } of acts) {
      if (this.result) break;
      if (f.hp <= 0 || f.caught) continue;
      if (f.side === 'a' && !this.active.includes(f)) continue;
      this.act(f, c, ev);
      this.checkEnd(ev);
    }
    if (!this.result) this.endOfTurn(ev);
    return ev;
  }

  tryRun() {
    if (this.boss) return false;
    const mine = this.mine, foes = this.foes;
    const ms = mine.reduce((s, f) => s + f.st.spd, 0) / Math.max(1, mine.length);
    const fs = foes.reduce((s, f) => s + f.st.spd, 0) / Math.max(1, foes.length);
    this.runTries = (this.runTries || 0) + 1;
    return this.r() < Math.min(0.95, 0.55 + 0.35 * (ms / fs - 1) + 0.15 * (this.runTries - 1));
  }

  act(f, c, ev) {
    // asleep or stunned: the turn is lost
    if (f.status === 'sleep') {
      f.stTurns--;
      if (f.stTurns <= 0) { f.status = null; ev.push({ t: 'wake', who: f.uid }); }
      else { ev.push({ t: 'asleep', who: f.uid }); return; }
    }
    if (f.status === 'stun') { f.status = null; ev.push({ t: 'stunned', who: f.uid }); return; }
    if (c.type === 'swap') return this.swap(f, c.swapIn, ev);
    if (c.type === 'item') return this.useItem(f, c, ev);
    if (c.type === 'capture') return this.capture(f, c, ev);
    if (c.type === 'skill') return this.useSkill(f, c.skill, c.target, ev);
  }

  swap(f, uid, ev) {
    const g = this.allies.find((x) => x.uid === uid);
    if (!g || g.hp <= 0 || this.active.includes(g)) return;
    const i = this.active.indexOf(f);
    f.stg = {}; f.taunt = 0;
    this.active[i] = g; g.seen = true;
    ev.push({ t: 'swap', out: f.uid, in: g.uid, slot: i });
  }

  useItem(f, c, ev) {
    const it = ITEMS[c.item];
    if (!it || !(this.bag[c.item] > 0)) return;
    const tg = this.allies.find((x) => x.uid === c.target);
    if (!tg) return;
    if (it.kind === 'revive' ? tg.hp > 0 : tg.hp <= 0) return;
    this.bag[c.item]--;
    ev.push({ t: 'item', who: f.uid, item: c.item, target: tg.uid });
    if (it.kind === 'heal' || it.kind === 'revive') {
      const amt = Math.min(tg.maxhp - tg.hp, Math.max(1, Math.round(tg.maxhp * it.heal)));
      tg.hp += amt;
      ev.push({ t: 'heal', target: tg.uid, amount: amt, hp: tg.hp });
      if (it.kind === 'revive') { tg.status = null; ev.push({ t: 'revived', target: tg.uid }); if (!this.active.includes(tg)) this.fillSlots(ev); }
    }
    if (it.kind === 'cure' && tg.status) { tg.status = null; ev.push({ t: 'cure', target: tg.uid }); }
  }

  capture(f, c, ev) {
    const it = ITEMS[c.item];
    const tg = this.foes.find((x) => x.uid === c.target) || this.foes[0];
    if (!it || !(this.bag[c.item] > 0) || !tg) return;
    this.bag[c.item]--;
    if (tg.boss && !tg.tamable) { ev.push({ t: 'throw', who: f.uid, target: tg.uid, item: c.item, shakes: 0, ok: false, sealed: true }); return; }
    const chance = captureChance(tg, it.mult, this.partyTop);
    const shakes = captureRoll(chance, this.r);
    const ok = shakes >= 3;
    ev.push({ t: 'throw', who: f.uid, target: tg.uid, item: c.item, shakes, ok, chance });
    if (ok) {
      tg.caught = true;
      const st = statsOf(tg.id, tg.lv);
      this.caught.push({ id: tg.id, lv: tg.lv, hp: Math.max(1, Math.min(st.hp, tg.hp)), status: null });
      this.defeated.push({ id: tg.id, lv: tg.lv, boss: tg.boss, caught: true });
    }
  }

  useSkill(f, sid, target, ev) {
    const s = SKILLS[sid];
    if (!s) return;
    if (s.cd) f.cd[sid] = s.cd + 1;
    const foes = f.side === 'a' ? this.foes : this.mine;
    const friends = f.side === 'a' ? this.mine : this.foes;
    let targets;
    if (s.tgt === 'all') targets = foes;
    else if (s.tgt === 'allies') targets = friends;
    else if (s.tgt === 'self') targets = [f];
    else if (s.tgt === 'ally') {
      const t = friends.find((x) => x.uid === target);
      targets = [t || friends.slice().sort((x, y) => x.hp / x.maxhp - y.hp / y.maxhp)[0]];
    } else {
      // one foe: the one asked for, unless someone is taunting
      const taunter = foes.find((x) => x.taunt > 0);
      const t = taunter || foes.find((x) => x.uid === target) || foes[Math.floor(this.r() * foes.length)];
      targets = t ? [t] : [];
    }
    targets = targets.filter(Boolean);
    ev.push({ t: 'use', who: f.uid, skill: sid, targets: targets.map((x) => x.uid) });
    if (!targets.length) return;
    for (const tg of targets) {
      if (s.pow) {
        if (tg.hp <= 0) continue;
        if (this.r() > (s.acc || 0.96)) { ev.push({ t: 'miss', target: tg.uid }); continue; }
        const d = damage(f, tg, s, this.r);
        tg.hp = Math.max(0, tg.hp - d.amount);
        ev.push({ t: 'dmg', target: tg.uid, amount: d.amount, eff: d.eff, crit: d.crit, hp: tg.hp, el: s.el });
        if (tg.status === 'sleep' && tg.hp > 0 && this.r() < 0.5) { tg.status = null; ev.push({ t: 'wake', who: tg.uid }); }
        if (s.drain) { const h = Math.min(f.maxhp - f.hp, Math.round(d.amount * s.drain)); if (h > 0) { f.hp += h; ev.push({ t: 'heal', target: f.uid, amount: h, hp: f.hp }); } }
        if (tg.hp <= 0) { this.faint(tg, ev); continue; }
      }
      if (s.heal) {
        if (tg.hp <= 0) continue;
        const amt = Math.min(tg.maxhp - tg.hp, Math.round(tg.maxhp * s.heal));
        tg.hp += amt;
        ev.push({ t: 'heal', target: tg.uid, amount: amt, hp: tg.hp });
      }
      if (s.cure && tg.status) { tg.status = null; ev.push({ t: 'cure', target: tg.uid }); }
      if (s.st && tg.hp > 0) this.inflict(tg, s.st[0], s.st[1], ev, !s.pow);
      for (const [k, n] of s.buff || []) this.stage(tg, k, n, ev);
      for (const [k, n] of s.debuff || []) if (tg.hp > 0) this.stage(tg, k, n, ev);
      if (s.taunt) { tg.taunt = s.taunt; ev.push({ t: 'taunt', who: tg.uid }); }
    }
  }

  inflict(tg, st, chance, ev, loud) {
    if (tg.status) { if (loud) ev.push({ t: 'nostatus', target: tg.uid }); return; }
    if (tg.boss) chance *= 0.45;
    if (this.r() >= chance) { if (loud) ev.push({ t: 'resist', target: tg.uid }); return; }
    tg.status = st;
    tg.stTurns = st === 'sleep' ? (tg.boss ? 1 : 1 + Math.floor(this.r() * 3)) : 0;
    ev.push({ t: 'status', target: tg.uid, status: st });
  }
  stage(tg, k, n, ev) {
    const old = tg.stg[k] || 0, nw = Math.max(-3, Math.min(3, old + n));
    tg.stg[k] = nw;
    ev.push({ t: 'stage', target: tg.uid, stat: k, n: nw - old });
  }
  faint(f, ev) {
    f.hp = 0; f.status = null; f.stg = {};
    ev.push({ t: 'faint', target: f.uid, side: f.side });
    if (f.side === 'e') this.defeated.push({ id: f.id, lv: f.lv, boss: f.boss });
  }
  // fill empty slots from the bench, in party order
  fillSlots(ev) {
    for (let i = 0; i < ACTIVE_MAX; i++) {
      const cur = this.active[i];
      if (cur && cur.hp > 0) continue;
      const g = this.bench()[0];
      if (!g) continue;
      if (cur) { this.active[i] = g; ev.push({ t: 'swap', out: cur.uid, in: g.uid, slot: i, auto: true }); }
      else { this.active.push(g); ev.push({ t: 'swap', out: null, in: g.uid, slot: this.active.length - 1, auto: true }); }
      g.seen = true;
    }
  }
  checkEnd(ev) {
    if (this.result) return;
    if (!this.foes.length) { this.result = 'win'; ev.push({ t: 'win' }); return; }
    if (!this.allies.some((f) => f.hp > 0)) { this.result = 'lose'; ev.push({ t: 'lose' }); }
  }
  endOfTurn(ev) {
    for (const f of [...this.mine, ...this.foes]) {
      for (const k of Object.keys(f.cd)) if (f.cd[k] > 0) f.cd[k]--;
      if (f.taunt > 0) f.taunt--;
      if (f.status === 'burn' || f.status === 'poison') {
        const amt = Math.max(1, Math.round(f.maxhp * (f.status === 'burn' ? 1 / 14 : 1 / 10) * (f.boss ? 0.35 : 1)));
        f.hp = Math.max(0, f.hp - amt);
        ev.push({ t: 'dot', target: f.uid, amount: amt, status: f.status, hp: f.hp });
        if (f.hp <= 0) this.faint(f, ev);
      }
    }
    this.checkEnd(ev);
    if (!this.result) this.fillSlots(ev);
  }

  // the enemy's choice: mostly the best hit it has, with healing when hurt and a little randomness
  enemyChoice(e) {
    const skills = this.skillsOf(e).filter((s) => this.canUse(e, s));
    const targets = this.mine;
    if (!targets.length || !skills.length) return { type: 'skill', skill: this.skillsOf(e)[0], target: null };
    let best = null, bestScore = -1;
    for (const sid of skills) {
      const s = SKILLS[sid];
      for (const t of s.tgt === 'one' ? targets : [targets[0]]) {
        let score;
        if (s.pow) {
          const n = s.tgt === 'all' ? targets.length * 0.8 : 1;
          score = s.pow * n * (s.tgt === 'all' ? 1 : elementMult(s.el, MON[t.id].element)) * (s.el === MON[e.id].element ? 1.2 : 1);
          if (s.tgt === 'one' && t.hp < t.maxhp * 0.3) score *= 1.3;   // finish off the weak
        } else if (s.heal) {
          const low = this.foes.some((x) => x.hp < x.maxhp * 0.45);
          score = low ? 90 : 0;
        } else if (s.st) score = this.mine.some((x) => !x.status) && this.turn < 6 ? 45 : 5;
        else score = this.turn <= 2 ? 50 : 18;
        score *= 0.75 + this.r() * 0.5;
        if (score > bestScore) { bestScore = score; best = { type: 'skill', skill: sid, target: t.uid }; }
      }
    }
    if (best) return best;
    return { type: 'skill', skill: skills[0], target: targets[0].uid };
  }

  // after a win: experience and gold
  rewards() {
    let exp = 0, gold = 0;
    for (const d of this.defeated) { exp += expYield(d.id, d.lv, d.boss) * (d.caught ? 0.6 : 1); gold += goldYield(d.lv, d.boss, this.r); }
    return { exp: Math.round(exp), gold };
  }
  // copy HP back to the saved monsters
  writeBack() {
    for (const f of this.allies) { f.mon.hp = Math.max(0, Math.min(f.hp, f.maxhp)); f.mon.status = null; }
  }
}
export const skillsFor = (f) => skillsAt(f.id, f.lv);
