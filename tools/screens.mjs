// Screenshots of the main screens, for a look: node tools/screens.mjs <outdir> [width height] [lang]
import { launch, openPage, sleep } from './browser.mjs';
import { mkdirSync } from 'node:fs';

const OUT = (process.argv[2] || 'shots').replace(/\\/g, '/').replace(/\/?$/, '/');
const W = +process.argv[3] || 1280, H = +process.argv[4] || 720, LANG = process.argv[5] || 'zh';
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
mkdirSync(OUT, { recursive: true });
const b = await launch();
const want = (k) => !only || only.includes(k);
try {
  const p = await openPage(b, { width: W, height: H, mobile: W < 700, query: '?lang=' + LANG });
  const shot = async (name) => { await p.screenshot({ path: OUT + name + '.png' }); console.log('shot', name); };
  await sleep(1200);
  if (want('title')) await shot('title');
  if (want('newgame')) { await p.evaluate(() => GAME.newGameScreen()); await sleep(1500); await shot('newgame'); }
  // a game in progress: a party of six
  await p.evaluate(() => {
    const s = GAME.newState({ name: '阿靈', look: 1, starter: 'emberkin' });
    const mk = (id, lv) => ({ uid: Math.random().toString(36).slice(2), id, lv, exp: 0, hp: 9999, status: null });
    s.party = [mk('emberkin', 14), mk('moss_bear', 13), mk('dew_jelly', 12), mk('batcat', 12), mk('iron_jelly', 11), mk('chimera', 30)];
    s.box = [mk('jellybud', 6), mk('mushpike', 7), mk('glowcap', 9), mk('cinder_imp', 30), mk('will_wisp', 30)];
    for (const m of [...s.party, ...s.box]) m.hp = GAME.G.maxHp(m);
    s.seen = GAME.MON ? Object.keys(GAME.MON).slice(0, 60) : []; s.caught = s.party.map((m) => m.id).concat(s.box.map((m) => m.id));
    s.money = 2400; s.items = { talisman: 9, silver_talisman: 3, herb: 5, elixir: 1, revive: 1, dew: 2 };
    s.shards = ['wood']; s.beaten = ['verdant_tyrant'];
    s.flags = { tutBattle: 1, tutTame: 1, tutFusion: 1, tutWorld: 1 };
    GAME.startGame(s, true);
  });
  await sleep(1500);
  if (want('village')) await shot('village');
  // each region, partway in, looking outward
  const regions = [['wood', 0], ['fire', 1], ['earth', 2], ['metal', 3], ['water', 4], ['wind', 5]];
  for (const [el, i] of regions) {
    if (!want('region') && !want('region_' + el)) continue;
    await p.evaluate((i) => {
      const a = i * Math.PI / 3, d = i === 4 ? 62 : 95;
      const W = GAME.world;
      W.teleport(Math.sin(a) * d, -Math.cos(a) * d, Math.PI - a);
      W.yaw = -a; W.zoom = 14; W.pitch = 0.45;
    }, i);
    await sleep(3500);
    await shot('region_' + el);
  }
  if (want('boss')) {
    await p.evaluate(() => { const a = 1 * Math.PI / 3, d = 140; const W = GAME.world; W.teleport(Math.sin(a) * d, -Math.cos(a) * d, Math.PI - a); W.yaw = -a + 0.3; W.zoom = 14; });
    await sleep(2500); await shot('shrine_fire');
  }
  if (want('battle')) {
    await p.evaluate(() => { GAME.world.teleport(0, -70); GAME.startBattle([{ id: 'mushpike', lv: 8 }, { id: 'snapjaw', lv: 9 }, { id: 'moss_jelly', lv: 8 }], { el: 'wood', wild: null }); });
    await sleep(2500); await shot('battle');
    // pick a skill for the first fighter to see the targeting
    await p.evaluate(() => document.querySelector('#bCmd .skill')?.click());
    await sleep(600); await shot('battle_target');
    await p.evaluate(() => { GAME.bview.auto = true; GAME.bview.pending?.auto(); });
    await sleep(2200); await shot('battle_fx');
    await p.waitForFunction(() => GAME.mode === 'world' || document.querySelector('.result'), { timeout: 120000 });
    await sleep(800); await shot('battle_result');
    await p.evaluate(() => document.querySelector('.result .big')?.click());
    await p.evaluate(() => { GAME.bview.auto = false; });
    await sleep(800);
  }
  if (want('capture')) {
    await p.evaluate(() => { GAME.startBattle([{ id: 'sway_bloom', lv: 6 }], { el: 'wood', wild: null }); });
    await sleep(1800);
    await p.evaluate(() => { const f = GAME.bview.b.enemies[0]; f.hp = 1; f.status = 'sleep'; f.stTurns = 3; GAME.bview.refreshCards(); });
    await p.evaluate(() => document.querySelector('#bCmd .cmd.tame')?.click());
    await sleep(400);
    await p.evaluate(() => document.querySelector('#bCmd .item')?.click());
    await sleep(300);
    for (let k = 0; k < 3; k++) { await p.evaluate(() => document.querySelector('#bCmd .skill')?.click()); await sleep(300); }
    await sleep(1300); await shot('capture');
    await p.waitForFunction(() => GAME.mode === 'world' || document.querySelector('.result'), { timeout: 60000 });
    await sleep(500); await shot('capture_result');
    await p.evaluate(() => document.querySelector('.result .big')?.click());
    await sleep(600);
  }
  if (want('book')) { await p.evaluate(() => GAME.UI.bookPanel(GAME.state)); await sleep(1500); await shot('book'); await p.evaluate(() => GAME.UI.closeAll()); }
  if (want('party')) { await p.evaluate(() => GAME.UI.partyPanel(GAME.state)); await sleep(800); await shot('party'); await p.evaluate(() => document.querySelector('.mrow')?.click()); await sleep(600); await shot('detail'); await p.evaluate(() => GAME.UI.closeAll()); }
  if (want('shop')) { await p.evaluate(() => GAME.UI.shopPanel(GAME.state)); await sleep(600); await shot('shop'); await p.evaluate(() => GAME.UI.closeAll()); }
  if (want('fusion')) {
    await p.evaluate(() => GAME.UI.fusionPanel(GAME.state));
    await sleep(500);
    await p.evaluate(() => document.querySelectorAll('.fslot')[0].click()); await sleep(300);
    await p.evaluate(() => [...document.querySelectorAll('.panel')].pop().querySelectorAll('.mrow')[6].click()); await sleep(300);
    await p.evaluate(() => document.querySelectorAll('.fslot')[1].click()); await sleep(300);
    await p.evaluate(() => [...document.querySelectorAll('.panel')].pop().querySelectorAll('.mrow')[0].click()); await sleep(800);
    await shot('fusion');
    await p.evaluate(() => GAME.UI.closeAll());
  }
  if (want('help')) { await p.evaluate(() => GAME.UI.helpPanel('chart')); await sleep(500); await shot('help'); await p.evaluate(() => GAME.UI.closeAll()); }
  if (want('bossfight')) {
    await p.evaluate(() => { GAME.startBattle([{ id: 'infernal_lord', lv: 34, boss: true }, { id: 'blaze_ogre', lv: 30 }, { id: 'lava_boar', lv: 30 }], { el: 'fire', boss: true, shrine: GAME.world.shrines[1] }); });
    await sleep(2500); await shot('bossfight');
    await p.evaluate(() => GAME.UI.closeAll());
  }
  console.log('errors:', p.errors.length ? p.errors.slice(0, 20) : 'none');
} finally { await b.close(); }
