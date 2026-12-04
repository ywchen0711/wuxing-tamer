// The tamer's state: party, ranch, bag, monster book, seals, flags; saving to localStorage (guarded), rewards.
import { MON, LIST, ITEMS, REGIONS } from './data.js';
import { makeMon, gainExp, maxHp, statsOf, PARTY_MAX, fusionResult, fusionCost } from './rules.js';

const KEY = 'wuxing-tamer:';
export const SLOTS = ['auto', '1', '2', '3'];

export function newState({ name, look, starter }) {
  const s = {
    v: 1, name, look, money: 300,
    items: { talisman: 6, herb: 4, dew: 1 },
    party: [makeMon(starter, 6)], box: [],
    seen: [starter], caught: [starter],
    beaten: [], shards: [], finalBeaten: false,
    flags: {}, pos: { x: 2.5, z: 13, rot: Math.PI }, time: 0, created: Date.now(), saved: 0,
  };
  return s;
}
export function migrate(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.party)) return null;
  s.items ||= {}; s.box ||= []; s.seen ||= []; s.caught ||= []; s.beaten ||= []; s.shards ||= []; s.flags ||= {};
  s.pos ||= { x: 0, z: 9, rot: Math.PI };
  // drop monsters the gallery no longer has
  const ok = (m) => m && MON[m.id];
  s.party = s.party.filter(ok); s.box = s.box.filter(ok);
  for (const m of [...s.party, ...s.box]) { m.hp = Math.min(m.hp ?? maxHp(m), maxHp(m)); m.status = null; }
  if (!s.party.length) s.party.push(s.box.shift() || makeMon('jellybud', 5));
  return s;
}

export function saveTo(slot, s) {
  try {
    s.saved = Date.now();
    localStorage.setItem(KEY + 'slot:' + slot, JSON.stringify(s));
    return true;
  } catch (e) { return false; }
}
export function loadFrom(slot) {
  try { const t = localStorage.getItem(KEY + 'slot:' + slot); return t ? migrate(JSON.parse(t)) : null; } catch (e) { return null; }
}
export function slotInfo(slot) {
  try {
    const t = localStorage.getItem(KEY + 'slot:' + slot);
    if (!t) return null;
    const s = JSON.parse(t);
    return { name: s.name, time: s.time || 0, saved: s.saved || 0, caught: (s.caught || []).length, shards: (s.shards || []).length, lv: Math.max(...(s.party || []).map((m) => m.lv || 1), 1) };
  } catch (e) { return null; }
}
export const latestSlot = () => SLOTS.map((k) => [k, slotInfo(k)]).filter(([, i]) => i).sort((a, b) => b[1].saved - a[1].saved)[0]?.[0] || null;

// ---- monsters ----
export function see(s, id) { if (!s.seen.includes(id)) { s.seen.push(id); return true; } return false; }
// a tamed or fused monster joins the party, or the ranch when the party is full
export function addMonster(s, mon) {
  const fresh = !s.caught.includes(mon.id);
  if (fresh) s.caught.push(mon.id);
  see(s, mon.id);
  if (s.party.length < PARTY_MAX) { s.party.push(mon); return { where: 'party', fresh }; }
  s.box.push(mon); return { where: 'box', fresh };
}
export function healAll(s) { for (const m of [...s.party, ...s.box]) { m.hp = maxHp(m); m.status = null; } }
export const topLevel = (s) => Math.max(1, ...s.party.map((m) => m.lv));
export const ableCount = (s) => s.party.filter((m) => m.hp > 0).length;

// experience after a win: those who fought get it all, the rest of the party half
export function shareExp(s, total, fought) {
  const out = [];
  for (const m of s.party) {
    if (m.hp <= 0) { out.push({ uid: m.uid, exp: 0, levels: 0, learnt: [] }); continue; }
    const amt = Math.max(1, Math.round(fought.has(m.uid) ? total : total * 0.5));
    const from = m.lv;
    const r = gainExp(m, amt);
    out.push({ uid: m.uid, exp: amt, from, levels: r.levels, learnt: r.learnt });
  }
  return out;
}

// ---- shop and bag ----
export function buy(s, id, n = 1) {
  const it = ITEMS[id]; if (!it) return false;
  if (s.money < it.price * n) return false;
  s.money -= it.price * n; s.items[id] = (s.items[id] || 0) + n;
  return true;
}
// use a healing item outside battle; returns false when it would do nothing
export function useItemOn(s, id, mon) {
  const it = ITEMS[id];
  if (!it || !(s.items[id] > 0)) return false;
  const mx = maxHp(mon);
  if (it.kind === 'heal') { if (mon.hp <= 0 || mon.hp >= mx) return false; mon.hp = Math.min(mx, mon.hp + Math.max(1, Math.round(mx * it.heal))); }
  else if (it.kind === 'revive') { if (mon.hp > 0) return false; mon.hp = Math.round(mx * it.heal); }
  else if (it.kind === 'cure') { if (!mon.status) return false; mon.status = null; }
  else return false;
  s.items[id]--;
  return true;
}

// ---- fusion ----
export function fusionCtx(s) { return { beaten: new Set(s.beaten), finalBeaten: s.finalBeaten, owned: new Set([...s.party, ...s.box].map((m) => m.id)) }; }
export function previewFusion(s, a, b) {
  const r = fusionResult(a, b, fusionCtx(s));
  return { ...r, cost: fusionCost(a, b) };
}
export function doFusion(s, a, b) {
  const p = previewFusion(s, a, b);
  if (s.money < p.cost) return null;
  const inParty = (m) => s.party.includes(m);
  // the newborn takes the main's place
  const slot = inParty(a) ? s.party.indexOf(a) : -1;
  s.party = s.party.filter((m) => m !== a && m !== b);
  s.box = s.box.filter((m) => m !== a && m !== b);
  s.money -= p.cost;
  const mon = makeMon(p.id, p.lv);
  const fresh = !s.caught.includes(mon.id);
  if (fresh) s.caught.push(mon.id);
  see(s, mon.id);
  if (slot >= 0 && s.party.length < PARTY_MAX) s.party.splice(Math.min(slot, s.party.length), 0, mon);
  else if (s.party.length < PARTY_MAX) s.party.push(mon);
  else s.box.push(mon);
  return { mon, fresh, rule: p.rule };
}

// the region to suggest next: the lowest one whose seal is missing
export function nextRegion(s) {
  return [...REGIONS].sort((a, b) => a.lv[0] - b.lv[0]).find((r) => !s.shards.includes(r.el)) || null;
}
export const bookCount = (s) => ({ seen: s.seen.filter((id) => MON[id]).length, caught: s.caught.filter((id) => MON[id]).length, total: LIST.length });
export function fmtTime(sec) { const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60; return `${h}:${String(m).padStart(2, '0')}`; }
export { statsOf, maxHp };
