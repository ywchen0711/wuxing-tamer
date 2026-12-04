// Unit tests for the rules (element chart, damage, taming, fusion, levels) and a quick balance simulation.
// Run: node tools/test_rules.mjs
import { readFileSync } from 'node:fs';
import { initMonsters, MON, LIST, GROUPS, MYTHS, LORDS, SKILLS, skillsAt, ELEMENTS, FAMILIES, REGIONS, spawnTable, STARTERS } from '../js/data.js';
import { elementMult, statsOf, damage, captureChance, captureRoll, fusionResult, makeMon, gainExp, expToNext, maxHp } from '../js/rules.js';
import { Battle } from '../js/battle-core.js';

const list = JSON.parse(readFileSync(new URL('../gallery/monsters.json', import.meta.url), 'utf8'));
initMonsters(list);
let fails = 0, passes = 0;
const ok = (c, msg) => { if (c) passes++; else { fails++; console.log('FAIL', msg); } };
const eq = (a, b, msg) => ok(a === b, `${msg}: got ${a}, want ${b}`);
// a seeded random
const seeded = (s) => () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);

// ---- data ----
eq(LIST.length, list.length, 'all monsters loaded');
ok(LIST.every((m) => ELEMENTS.includes(m.element) && FAMILIES.includes(m.family)), 'every monster has family and element');
for (const f of FAMILIES) if (f !== 'lord') for (const e of ELEMENTS) ok((GROUPS[f + '/' + e] || []).length >= 1, `group ${f}/${e} exists`);
for (const e of ELEMENTS) ok(MYTHS.some((id) => MON[id].element === e), `a myth of ${e}`);
for (const r of REGIONS) ok(MON[r.boss] && MON[r.boss].lord && MON[r.boss].element === r.el, `boss of ${r.el} is its lord`);
for (const id of STARTERS) ok(!!MON[id], 'starter ' + id);
for (const m of LIST) for (const lv of [1, 10, 30, 60]) {
  const s = skillsAt(m.id, lv);
  ok(s.length >= 2 && s.length <= 4 && s.every((x) => SKILLS[x]), `skills of ${m.id} at ${lv}: ${s}`);
  ok(s.some((x) => SKILLS[x].pow && !SKILLS[x].cd), `${m.id} Lv${lv} has a free attack`);
}

// ---- element chart ----
eq(elementMult('metal', 'wood'), 1.5, '金剋木');
eq(elementMult('wood', 'earth'), 1.5, '木剋土');
eq(elementMult('earth', 'water'), 1.5, '土剋水');
eq(elementMult('water', 'fire'), 1.5, '水剋火');
eq(elementMult('fire', 'metal'), 1.5, '火剋金');
eq(elementMult('wood', 'metal'), 0.67, 'wood into metal is weak');
eq(elementMult('wind', 'earth'), 1.5, 'wind beats earth');
eq(elementMult('wind', 'fire'), 1.5, 'wind beats fire');
eq(elementMult('metal', 'wind'), 1.5, 'metal stands against wind');
eq(elementMult('wind', 'wood'), 0.67, 'wind into trees is weak');
eq(elementMult('fire', 'wind'), 0.67, 'fire into wind is weak');
eq(elementMult('water', 'wind'), 1, 'water and wind neutral');
eq(elementMult(null, 'fire'), 1, 'no element is neutral');
eq(elementMult('fire', 'fire'), 1, 'same element neutral');
for (const a of ELEMENTS) for (const b of ELEMENTS) { const x = elementMult(a, b), y = elementMult(b, a); ok((x === 1 && y === 1) || x * y < 1.01 && x * y > 0.99, `chart symmetric ${a}/${b}`); }

// ---- damage ----
const F = (id, lv) => ({ id, lv, st: statsOf(id, lv), stg: {}, status: null });
const r0 = () => 0.5;
{
  const a = F('emberkin', 10), d = F('moss_jelly', 10);
  const hit = damage(a, d, SKILLS.spark_flame, r0, { crit: false }).amount;   // fire vs wood: neutral
  const strong = damage(F('emberkin', 10), F('iron_jelly', 10), SKILLS.spark_flame, r0, { crit: false });   // fire vs metal
  ok(strong.eff === 1.5, 'fire on metal is strong');
  const plain = damage(F('emberkin', 10), F('moss_jelly', 10), SKILLS.tackle, r0, { crit: false }).amount;
  ok(hit > plain, `own-element bonus and power: ${hit} > ${plain}`);
  const crit = damage(a, d, SKILLS.spark_flame, r0, { crit: true }).amount;
  ok(Math.abs(crit / hit - 1.5) < 0.05, 'crit x1.5');
  const hp = statsOf('moss_jelly', 10).hp;
  ok(hp / hit > 2.5 && hp / hit < 7, `equal level: ${(hp / hit).toFixed(1)} hits to beat (${hit}/${hp})`);
  const high = damage(F('emberkin', 40), F('moss_jelly', 40), SKILLS.spark_flame, r0, { crit: false }).amount;
  const hp40 = statsOf('moss_jelly', 40).hp;
  ok(hp40 / high > 2.5 && hp40 / high < 7, `Lv40: ${(hp40 / high).toFixed(1)} hits`);
  const buffed = F('emberkin', 10); buffed.stg.mag = 2;
  ok(damage(buffed, d, SKILLS.spark_flame, r0, { crit: false }).amount > hit * 1.4, 'buff raises damage');
  ok(damage(a, d, SKILLS.spark_flame, () => 0.99, { crit: false }).amount >= 1, 'damage at least 1');
}

// ---- taming ----
{
  const t = { id: 'moss_jelly', lv: 5, hp: 100, maxhp: 100, status: null };
  const full = captureChance(t), low = captureChance({ ...t, hp: 5 }), slept = captureChance({ ...t, hp: 5, status: 'sleep' });
  ok(full < low && low < slept, `lower HP and sleep help: ${full.toFixed(2)} ${low.toFixed(2)} ${slept.toFixed(2)}`);
  ok(captureChance({ ...t, hp: 5 }, 2.6) > low, 'better talisman helps');
  eq(captureChance({ ...t, id: 'abyss_king', boss: true, tamable: false }), 0, 'sealed boss cannot be tamed');
  ok(captureChance({ id: 'hellknight', lv: 40, hp: 1, maxhp: 400, status: 'sleep' }, 2.6) < 0.6, 'myths stay hard');
  ok(captureChance({ ...t, lv: 30 }, 1, 5) < full, 'far stronger monsters resist');
  const r = seeded(7); let n = 0; for (let i = 0; i < 20000; i++) if (captureRoll(0.3, r) === 3) n++;
  ok(Math.abs(n / 20000 - 0.3) < 0.02, `roll matches chance: ${(n / 20000).toFixed(3)}`);
}

// ---- levels ----
{
  const m = makeMon('jellybud', 5);
  ok(expToNext(5) < expToNext(6), 'exp curve rises');
  const g = gainExp(m, expToNext(5) + expToNext(6) + 1);
  eq(m.lv, 7, 'two levels'); eq(g.levels, 2, 'reported levels');
  ok(m.hp === maxHp(m), 'HP grows with level');
  const n = makeMon('moss_jelly', 6); const gg = gainExp(n, expToNext(6));
  ok(gg.learnt.includes('sleep_pollen') || skillsAt('moss_jelly', 7).includes('sleep_pollen'), 'learns sleep pollen at 7');
}

// ---- fusion ----
{
  const M = (id, lv) => ({ id, lv });
  const r1 = fusionResult(M('jellybud', 8), M('ember_fox', 8));   // slime + fire, low level
  eq(r1.id, GROUPS['slime/fire'][0], 'slime main + fire partner = first fire slime');
  eq(r1.rule, 'cross', 'cross rule');
  const r2 = fusionResult(M('jellybud', 20), M('ember_fox', 20));
  eq(r2.id, GROUPS['slime/fire'][1], 'stronger parents give a higher rank');
  const r3 = fusionResult(M('ember_fox', 8), M('jellybud', 8));
  eq(MON[r3.id].family + '/' + MON[r3.id].element, 'beast/wood', 'order matters: beast + wood');
  const r4 = fusionResult(M('ember_jelly', 10), M('emberkin', 10));   // same family + element
  eq(r4.id, GROUPS['slime/fire'][2], 'same family and element: one rank up');
  eq(r4.rule, 'rankup', 'rank-up rule');
  const top = GROUPS['beast/fire'], topId = top[top.length - 1];
  const r5 = fusionResult(M(topId, 25), M(topId, 25), { beaten: new Set(['infernal_lord']) });
  eq(r5.id, 'chimera', 'two top fire beasts at 25 with the fire lord beaten: the chimera');
  const r5b = fusionResult(M(topId, 25), M(topId, 25), { beaten: new Set() });
  ok(r5b.rule !== 'myth', 'no myth before the lord falls');
  const r6 = fusionResult(M('cinder_imp', 30), M('will_wisp', 30), { beaten: new Set(['infernal_lord']) });
  eq(r6.id, 'infernal_lord', 'demon + undead at 30: the beaten lord of fire');
  const r7 = fusionResult(M('cinder_imp', 30), M('will_wisp', 30), { beaten: new Set() });
  ok(!MON[r7.id].lord, 'no lord before it is beaten');
  for (const a of LIST) for (const b of LIST) {
    const r = fusionResult(M(a.id, 25), M(b.id, 25), { beaten: new Set(LORDS), finalBeaten: true });
    if (!MON[r.id]) { ok(false, `fusion ${a.id}+${b.id} gives nothing`); break; }
  }
  // every monster can be had: in the wild, by fusion, or both
  const reach = new Set();
  for (const r of REGIONS) for (const d of [0, 0.5, 1]) for (const [id] of spawnTable(r.el, d)) reach.add(id);
  for (const a of LIST) for (const b of LIST) for (const lv of [5, 20, 35]) reach.add(fusionResult(M(a.id, lv), M(b.id, lv), { beaten: new Set(LORDS), finalBeaten: true }).id);
  const missing = LIST.filter((m) => !reach.has(m.id)).map((m) => m.id);
  eq(missing.length, 0, 'every monster obtainable (missing: ' + missing.join(',') + ')');
}

// ---- battle engine: a party at an even level wins against a wild group, and taming works ----
{
  const r = seeded(42);
  let wins = 0, turns = 0;
  for (let i = 0; i < 200; i++) {
    const party = [makeMon('emberkin', 8), makeMon('moss_jelly', 7), makeMon('batcat', 7)];
    const b = new Battle(party, [{ id: 'jellybud', lv: 7 }, { id: 'mushpike', lv: 7 }], { rng: r, bag: { talisman: 5 } });
    let n = 0;
    while (!b.result && n < 60) {
      const cmds = b.mine.map((f) => { const s = b.skillsOf(f).filter((x) => b.canUse(f, x) && SKILLS[x].pow)[0] || b.skillsOf(f)[0]; return { actor: f.uid, type: 'skill', skill: s, target: b.foes[0]?.uid }; });
      b.resolveTurn(cmds); n++;
    }
    if (b.result === 'win') wins++;
    turns += n;
  }
  ok(wins > 170, `even fight win rate ${wins}/200, avg ${(turns / 200).toFixed(1)} turns`);
  console.log(`even fight: wins ${wins}/200, ${(turns / 200).toFixed(1)} turns per battle`);
  // a fresh starter alone against an early forest monster, using its best move
  for (const st of STARTERS) {
    let w1 = 0; const r1 = seeded(9);
    for (let i = 0; i < 200; i++) {
      const b = new Battle([makeMon(st, 6)], [{ id: ['mushpike', 'moss_jelly', 'sway_bloom', 'jellybud'][i % 4], lv: 5 + (i % 2) }], { rng: r1 });
      let n = 0;
      while (!b.result && n < 40) {
        const f = b.mine[0], foe = b.foes[0];
        const sk = b.skillsOf(f).filter((x) => b.canUse(f, x) && SKILLS[x].pow).sort((x, y) => SKILLS[y].pow * elementMult(SKILLS[y].el, MON[foe.id].element) * (SKILLS[y].el === MON[st].element ? 1.2 : 1) - SKILLS[x].pow * elementMult(SKILLS[x].el, MON[foe.id].element) * (SKILLS[x].el === MON[st].element ? 1.2 : 1));
        b.resolveTurn([{ actor: f.uid, type: 'skill', skill: sk[0], target: foe.uid }]); n++;
      }
      if (b.result === 'win') w1++;
    }
    console.log(`starter ${st} Lv6 vs forest Lv5-6 alone: ${w1}/200`);
    ok(w1 > 150, `starter ${st} can win its early fights alone (${w1}/200)`);
  }
  // capture
  const r2 = seeded(3); let caught = 0;
  for (let i = 0; i < 300; i++) {
    const b = new Battle([makeMon('emberkin', 10)], [{ id: 'jellybud', lv: 5 }], { rng: r2, bag: { talisman: 1 } });
    b.foes[0].hp = 3;
    b.resolveTurn([{ actor: b.mine[0].uid, type: 'capture', item: 'talisman', target: b.foes[0].uid }]);
    if (b.caught.length) { caught++; ok(b.result === 'win', 'battle ends when the last foe is tamed'); }
  }
  ok(caught > 120 && caught < 300, `taming low-HP common: ${caught}/300`);
  // a sealed boss cannot be tamed
  const bb = new Battle([makeMon('emberkin', 30)], [{ id: 'verdant_tyrant', lv: 13, boss: true }], { bag: { talisman: 1 } });
  const ev = bb.resolveTurn([{ actor: bb.mine[0].uid, type: 'capture', item: 'talisman', target: bb.foes[0].uid }]);
  ok(ev.some((e) => e.t === 'throw' && e.sealed), 'boss is sealed');
  // the region bosses with a party at the recommended level
  for (const reg of REGIONS) {
    let w = 0;
    const rr = seeded(11);
    for (let i = 0; i < 60; i++) {
      const lv = reg.bossLv - 1;
      const pool = [...spawnTable(reg.el, 0.5).map(([id]) => id)];
      const party = [0, 1, 2, 3, 4, 5].map((k) => makeMon(['emberkin', 'dew_jelly', 'jellybud', ...pool][(k * 7 + i) % (3 + pool.length)], lv));
      const b = new Battle(party, [{ id: reg.boss, lv: reg.bossLv, boss: true }], { rng: rr, boss: true, bag: {} });
      let n = 0;
      while (!b.result && n < 80) {
        const cmds = b.mine.map((f) => {
          const sk = b.skillsOf(f).filter((x) => b.canUse(f, x));
          const best = sk.filter((x) => SKILLS[x].pow).sort((x, y) => SKILLS[y].pow * elementMult(SKILLS[y].el, reg.el) - SKILLS[x].pow * elementMult(SKILLS[x].el, reg.el))[0] || sk[0];
          return { actor: f.uid, type: 'skill', skill: best, target: b.foes[0]?.uid };
        });
        b.resolveTurn(cmds); n++;
      }
      if (b.result === 'win') w++;
    }
    console.log(`boss ${reg.boss} Lv${reg.bossLv} vs party Lv${reg.bossLv - 1}: wins ${w}/60`);
    ok(w > 20 && w < 60, `boss ${reg.boss} is beatable but not trivial (${w}/60)`);
  }
}

console.log(`${passes} passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
