// The rules: stats, element chart, damage, taming, experience and fusion. Pure functions, tested in tools/test_rules.mjs.
import { MON, BEATS, STATS, SKILLS, GROUPS, MYTHS, LORDS, FAM, skillsAt } from './data.js';

export const MAX_LV = 60;
export const PARTY_MAX = 6;
export const ACTIVE_MAX = 3;

// ---- element chart ----
export function elementMult(atkEl, defEl) {
  if (!atkEl || !defEl) return 1;
  if (BEATS[atkEl]?.includes(defEl)) return 1.5;
  if (BEATS[defEl]?.includes(atkEl)) return 0.67;
  return 1;
}

// ---- stats ----
export function statsOf(id, lv) {
  const b = MON[id].base, s = {};
  for (const k of STATS) s[k] = k === 'hp' ? Math.floor(b.hp * (lv + 10) / 10 + 12) : Math.floor(b[k] * (lv + 10) / 30 + 4);
  return s;
}
export const stageMult = (n) => (n >= 0 ? 1 + 0.25 * n : 1 / (1 - 0.25 * n));

// ---- experience ----
export const expToNext = (lv) => Math.floor(12 + lv * lv * 1.15 + lv * 4);
export function expYield(id, lv, boss = false) {
  const m = MON[id];
  return Math.floor((8 + lv * 5.5) * FAM[m.family].exp * (1 + 0.15 * (m.rank || 0)) * (boss ? 4 : 1));
}
export const goldYield = (lv, boss = false, r = Math.random) => Math.floor((6 + lv * 3.2) * (boss ? 8 : 1) * (0.8 + r() * 0.4));

// a new monster of a kind at a level
let uidCounter = 0;
export function newUid() { return Date.now().toString(36) + (uidCounter++).toString(36) + Math.floor(Math.random() * 1296).toString(36); }
export function makeMon(id, lv) {
  return { uid: newUid(), id, lv, exp: 0, hp: statsOf(id, lv).hp, status: null };
}
export const maxHp = (mon) => statsOf(mon.id, mon.lv).hp;
// add experience; returns the levels gained and the skills learnt on the way
export function gainExp(mon, amount) {
  const out = { levels: 0, learnt: [] };
  if (mon.lv >= MAX_LV) return out;
  mon.exp += amount;
  while (mon.lv < MAX_LV && mon.exp >= expToNext(mon.lv)) {
    mon.exp -= expToNext(mon.lv);
    const before = maxHp(mon), old = skillsAt(mon.id, mon.lv);
    mon.lv++; out.levels++;
    if (mon.hp > 0) mon.hp += maxHp(mon) - before;
    for (const s of skillsAt(mon.id, mon.lv)) if (!old.includes(s) && !out.learnt.includes(s)) out.learnt.push(s);
  }
  if (mon.lv >= MAX_LV) mon.exp = 0;
  return out;
}

// ---- damage ----
// a: attacker {id, lv, st (stats), stg (stages), status}, d: defender likewise; r: random in [0,1)
export function damage(a, d, skill, r = Math.random, { crit = null } = {}) {
  const phys = skill.kind === 'phys';
  const A = (phys ? a.st.atk * stageMult(a.stg.atk || 0) : a.st.mag * stageMult(a.stg.mag || 0));
  const D = (phys ? d.st.def * stageMult(d.stg.def || 0) : d.st.res * stageMult(d.stg.res || 0));
  const ratio = Math.min(3, Math.max(0.33, A / Math.max(1, D)));
  const eff = elementMult(skill.el, MON[d.id].element);
  const stab = skill.el && skill.el === MON[a.id].element ? 1.2 : 1;
  const isCrit = crit ?? (r() < (skill.crit || 0.06));
  const burn = phys && a.status === 'burn' ? 0.75 : 1;
  const spread = 0.88 + r() * 0.12;
  const n = skill.pow * ratio * (a.lv + 10) / 20 * eff * stab * (isCrit ? 1.5 : 1) * burn * spread;
  return { amount: Math.max(1, Math.round(n)), eff, crit: isCrit };
}

// ---- taming ----
export const RARITY_RATE = { common: 0.55, uncommon: 0.4, rare: 0.28, myth: 0.1, lord: 0.06 };
export function captureChance(target, talismanMult = 1, partyTopLv = 99) {
  const m = MON[target.id];
  if (target.boss && !target.tamable) return 0;
  const hpPart = (3 * target.maxhp - 2 * target.hp) / (3 * target.maxhp);   // 1/3 at full HP, 1 at none
  const st = target.status === 'sleep' || target.status === 'stun' ? 2 : target.status ? 1.5 : 1;
  const over = target.lv > partyTopLv + 5 ? Math.max(0.25, 1 - (target.lv - partyTopLv - 5) * 0.1) : 1;
  return Math.min(0.97, RARITY_RATE[m.rarity] * hpPart * st * talismanMult * over);
}
// the shakes before the result: 0..3, 3 = caught
export function captureRoll(chance, r = Math.random) {
  const shake = Math.pow(chance, 1 / 3);
  let n = 0;
  while (n < 3 && r() < shake) n++;
  return n;
}

// ---- fusion ----
// main gives the family, partner gives the element; see help for the full rules.
// ctx: { beaten: Set of defeated boss ids, finalBeaten: bool, owned: Set of ids caught }
export function fusionResult(main, partner, ctx = {}) {
  const A = MON[main.id], B = MON[partner.id];
  const beaten = ctx.beaten || new Set(), owned = ctx.owned || new Set();
  const avg = Math.floor((main.lv + partner.lv) / 2);
  const lv = Math.max(1, avg);
  const res = (id, rule, extra = {}) => ({ id, lv, rule, ...extra });
  const el = B.element;
  // 3. a demon and an undead, both Lv 30+: the demon lord of the partner's element, once beaten
  const pair = [A.family, B.family].sort().join('+');
  if (pair === 'demon+undead' && main.lv >= 30 && partner.lv >= 30) {
    const lords = LORDS.filter((id) => MON[id].element === el && beaten.has(id));
    if (lords.length) return res(lords.find((id) => !owned.has(id)) || lords[0], 'lord');
  }
  // lords pass on their crown: a lord as main gives the lord of the partner's element, if beaten
  if (A.lord) {
    const lords = LORDS.filter((id) => MON[id].element === el && beaten.has(id));
    if (lords.length) return res(lords.find((id) => !owned.has(id) && id !== main.id) || lords[0], 'lord');
  }
  const fam = A.lord ? 'demon' : A.family;
  const g = GROUPS[fam + '/' + el];
  // 2. same family and same element: one rank up; at the top of the line, both Lv 20+: the myth of that element
  if (A.family === B.family && A.element === B.element && !A.lord) {
    const top = Math.max(A.rank ?? 0, B.rank ?? 0);
    if (!A.myth && !B.myth && g && top + 1 < g.length) return res(g[top + 1], 'rankup');
    if (main.lv >= 20 && partner.lv >= 20) {
      const myths = MYTHS.filter((id) => MON[id].element === el && mythOpen(id, ctx));
      if (myths.length) {
        myths.sort((x, y) => (MON[y].family === A.family) - (MON[x].family === A.family));
        return res(myths.find((id) => !owned.has(id) && id !== main.id && id !== partner.id) || myths[0], 'myth');
      }
    }
  }
  // 1. family of main + element of partner; the stronger the parents, the higher the rank
  const idx = Math.min(g.length - 1, Math.floor(avg / 15));
  return res(g[idx], 'cross');
}
// a myth answers fusion once the lord of its element is beaten (the dark general: once the final battle is won)
export function mythOpen(id, ctx) {
  if (id === 'hellknight') return !!ctx.finalBeaten;
  const el = MON[id].element;
  return [...(ctx.beaten || [])].some((b) => MON[b] && MON[b].element === el);
}
export const fusionCost = (main, partner) => 20 + (main.lv + partner.lv) * 8;
