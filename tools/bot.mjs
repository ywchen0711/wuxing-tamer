// A scripted player: walks into wild monsters, fights through the battle UI, tames weak ones, heals in the village,
// then fuses two monsters and challenges the forest lord. Run: node tools/bot.mjs [battles] [outdir]
import { launch, openPage, sleep } from './browser.mjs';

const N = +process.argv[2] || 10;
const OUT = (process.argv[3] || '').replace(/\\/g, '/').replace(/\/?$/, '/');
const b = await launch();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
try {
  const p = await openPage(b, { width: 1100, height: 700, query: '?lang=en' });
  // a new game through the real screens
  await p.evaluate(() => GAME.newGameScreen());
  await sleep(500);
  await p.evaluate(() => { document.querySelectorAll('.choice')[1].click(); document.querySelectorAll('.choice.mon')[1].click(); });
  await p.evaluate(() => [...document.querySelectorAll('#title .big')].pop().click());
  for (let k = 0; k < 4; k++) { await sleep(400); await p.evaluate(() => document.querySelector('.dialog .big')?.click()); }
  log('started', await p.evaluate(() => JSON.stringify({ name: GAME.state.name, party: GAME.state.party.map((m) => m.id + ' ' + m.lv) })));
  await p.evaluate(() => { GAME.bview.fast = true; GAME.world.teleport(0, -50); });

  let battles = 0, wins = 0, tamed = 0, losses = 0, turns = 0;
  const t0 = Date.now();
  while (battles < N && Date.now() - t0 < 25 * 60e3) {
    // ---- in the world: walk toward the nearest wild monster ----
    const st = await p.evaluate(() => {
      if (GAME.mode !== 'world') return { mode: GAME.mode };
      const d = document.querySelector('.dialog .big'); if (d) { d.click(); return { mode: 'dialog' }; }
      if (GAME.UI && document.querySelector('.panelwrap')) GAME.UI.closeAll();
      const W = GAME.world, P = W.player;
      let best = null, bd = 1e9;
      for (const w of W.wild) { if (w.region.el !== 'wood') continue; const dd = Math.hypot(w.x - P.x, w.z - P.z); if (dd < bd) { bd = dd; best = w; } }
      if (!best && Math.hypot(P.x, P.z + 60) > 30) { W.teleport(0, -55); return { mode: 'world', back: true }; }
      if (!best) { GAME.setInput(null); return { mode: 'world', none: true }; }
      // stuck behind a tree for a while: sidestep, and after that hop next to the target
      window.BOT ||= { last: [P.x, P.z], stuck: 0 };
      const moved = Math.hypot(P.x - BOT.last[0], P.z - BOT.last[1]); BOT.last = [P.x, P.z];
      BOT.stuck = moved < 0.3 ? BOT.stuck + 1 : 0;
      if (BOT.stuck > 24) { BOT.stuck = 0; W.player.x = best.x + 2.5; W.player.z = best.z; return { mode: 'world', hop: true }; }
      let dx = (best.x - P.x) / bd, dz = (best.z - P.z) / bd;
      if (BOT.stuck > 8) [dx, dz] = [-dz, dx];
      const fx = -Math.sin(W.yaw), fz = -Math.cos(W.yaw), rx = Math.cos(W.yaw), rz = -Math.sin(W.yaw);
      GAME.setInput({ mx: dx * rx + dz * rz, mz: dx * fx + dz * fz, run: true });
      return { mode: 'world', target: best.id, dist: Math.round(bd) };
    });
    if (st.mode === 'world') {
      // keep the party alive: back to the spring when weak
      const low = await p.evaluate(() => GAME.state.party.every((m) => m.hp < GAME.G.maxHp(m) * 0.35));
      if (low) { await p.evaluate(() => { GAME.G.healAll(GAME.state); GAME.world.teleport(0, -50); }); log('healed at the spring'); }
      await sleep(250);
      continue;
    }
    if (st.mode !== 'battle') { await sleep(300); continue; }
    // ---- a battle ----
    battles++;
    await p.evaluate(() => GAME.setInput(null));
    const foes = await p.evaluate(() => GAME.bview.b.enemies.map((f) => `${f.id} Lv${f.lv}`).join(', '));
    log(`battle ${battles}: vs ${foes}`);
    let guard = 0;
    while (guard++ < 400) {
      const r = await p.evaluate(() => {
        const res = document.querySelector('#battle .result .big');
        if (res) { res.click(); return 'result'; }
        const dlg = document.querySelector('.dialog .big'); if (dlg) { dlg.click(); return 'dialog'; }
        if (GAME.mode !== 'battle') return 'over';
        const bv = GAME.bview, B = bv.b;
        if (!bv.pending) return 'wait';
        // targeting: pick the weakest foe card
        const pick = [...document.querySelectorAll('.card.pickable')];
        if (pick.length) { pick.sort((a, b) => a.querySelector('.hpbar i').style.width.localeCompare(b.querySelector('.hpbar i').style.width)); pick[0].click(); return 'target'; }
        const list = document.querySelector('#bCmd .list .item:not(:disabled)');
        if (list) { list.click(); return 'list'; }
        const weak = B.foes.find((f) => f.hp < f.maxhp * 0.45 && !f.boss);
        const tal = Object.entries(GAME.state.items).some(([k, n]) => k.includes('talisman') && n > 0);
        if (weak && tal && Math.random() < 0.8) { document.querySelector('#bCmd .cmd.tame').click(); return 'tame'; }
        // the best skill: ▲ first, then the strongest that is ready
        const skills = [...document.querySelectorAll('#bCmd .skill:not(:disabled)')];
        const up = skills.find((s) => s.querySelector('.eff.up'));
        const pw = (s) => +((s.querySelector('small').textContent.match(/(\d+)/) || [0, 0])[1]);
        const best = up || skills.sort((a, b) => pw(b) - pw(a))[0];
        if (best) { best.click(); return 'skill'; }
        return 'none';
      });
      if (r === 'over') break;
      if (r === 'skill' || r === 'tame') turns++;
      await sleep(r === 'wait' ? 300 : 120);
    }
    const after = await p.evaluate(() => ({ party: GAME.state.party.map((m) => `${m.id} Lv${m.lv} ${m.hp}hp`), box: GAME.state.box.length, caught: GAME.state.caught.length, money: GAME.state.money, mode: GAME.mode }));
    if (after.caught > 1 + tamed) { tamed = after.caught - 1; }
    log('  ->', JSON.stringify(after));
    const lastRes = await p.evaluate(() => GAME.last === "lose");
    if (lastRes) losses++; else wins++;
    await sleep(400);
  }
  log(`battles ${battles}, won ${wins}, lost ${losses}, species tamed ${tamed}, choices ${turns}`);
  const s = await p.evaluate(() => ({ party: GAME.state.party.map((m) => [m.id, m.lv]), box: GAME.state.box.map((m) => [m.id, m.lv]), seen: GAME.state.seen.length, caught: GAME.state.caught.length }));
  log('final', JSON.stringify(s));

  // ---- fusion through the altar panel ----
  const fused = await p.evaluate(async () => {
    const st = GAME.state;
    const all = [...st.party, ...st.box];
    if (all.length < 2) return 'not enough monsters';
    st.money += 2000;
    GAME.UI.fusionPanel(st);
    const pick = async (slot, idx) => { document.querySelectorAll('.fslot')[slot].click(); await new Promise((r) => setTimeout(r, 200)); [...document.querySelectorAll('.panel')].pop().querySelectorAll('.mrow')[idx].click(); await new Promise((r) => setTimeout(r, 200)); };
    await pick(0, all.length - 1); await pick(1, 0);
    const preview = document.querySelector('.fres b')?.textContent;
    [...document.querySelectorAll('.fusion .drow .big')].pop().click();
    await new Promise((r) => setTimeout(r, 300));
    document.querySelector('.dialog .big').click();
    await new Promise((r) => setTimeout(r, 2500));
    const n = [...st.party, ...st.box].length;
    GAME.UI.closeAll();
    return { preview, before: all.length, after: n };
  });
  log('fusion', JSON.stringify(fused));
  if (OUT) await p.screenshot({ path: OUT + 'bot_end.png' });

  // ---- the forest lord: walk up to the shrine and challenge it, with a levelled party ----
  await p.evaluate(() => {
    const st = GAME.state;
    // a party a player would bring: five monsters around Lv 14
    const mk = (id) => ({ uid: Math.random().toString(36).slice(2), id, lv: 14, exp: 0, hp: 1, status: null });
    while (st.party.length < 5) st.party.push(mk(['moss_jelly', 'iron_jelly', 'ember_fox', 'leaf_monkey', 'steelhorn'][st.party.length]));
    for (const m of st.party) m.lv = Math.max(m.lv, 14);
    GAME.G.healAll(st);
    st.items.herb = 10;
    const s = GAME.world.shrines.find((x) => x.reg.el === 'wood');
    GAME.world.teleport(s.x * 0.95, s.z * 0.95, Math.PI);
  });
  await sleep(1500);
  await p.evaluate(() => { GAME.act(); });
  await sleep(600);
  await p.evaluate(() => document.querySelector('.dialog .big')?.click());
  await sleep(2500);
  if (OUT) await p.screenshot({ path: OUT + 'bot_boss.png' });
  await p.evaluate(() => { GAME.bview.auto = true; GAME.bview.pending?.auto(); });
  let g = 0;
  while (g++ < 300) {
    const m = await p.evaluate(() => { const r = document.querySelector('#battle .result .big'); if (r) { r.click(); return 'r'; } const d = document.querySelector('.dialog .big'); if (d) { d.click(); return 'd'; } return GAME.mode; });
    if (m === 'world') break;
    await sleep(500);
  }
  await sleep(1500);
  await p.evaluate(() => document.querySelector('.dialog .big')?.click());
  const boss = await p.evaluate(() => ({ beaten: GAME.state.beaten, shards: GAME.state.shards }));
  log('boss', JSON.stringify(boss));
  log('errors', p.errors.length ? p.errors.slice(0, 20) : 'none');
} finally { await b.close(); }
