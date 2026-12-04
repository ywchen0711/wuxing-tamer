// Makes thumb.jpg (960x540) from a real battle: node tools/thumb.mjs
import { launch, openPage, sleep } from './browser.mjs';
import { ROOT } from './browser.mjs';
const b = await launch();
try {
  const p = await openPage(b, { width: 960, height: 540, query: '?lang=zh' });
  await p.evaluate(() => {
    const s = GAME.newState({ name: '阿靈', look: 0, starter: 'emberkin' });
    const mk = (id, lv) => ({ uid: Math.random().toString(36).slice(2), id, lv, exp: 0, hp: 9999, status: null });
    s.party = [mk('cinder_drakelet', 24), mk('frost_wolf', 23), mk('dew_jelly', 22)];
    for (const m of s.party) m.hp = GAME.G.maxHp(m);
    s.flags = { tutBattle: 1, tutTame: 1, tutWorld: 1 };
    s.items.talisman = 8;
    GAME.startGame(s, true);
    GAME.startBattle([{ id: 'verdant_tyrant', lv: 13, boss: true }, { id: 'moss_bear', lv: 10 }, { id: 'thornwyrm', lv: 10 }], { el: 'wood', boss: true, shrine: GAME.world.shrines[0] });
  });
  await sleep(3000);
  await p.evaluate(() => document.querySelectorAll('#bCmd .skill')[3]?.click());
  await sleep(200);
  await p.evaluate(() => document.querySelector('.card.pickable')?.click());
  await sleep(900);
  await p.evaluate(() => { const s = [...document.querySelectorAll('#bCmd .skill')].find((x) => x.querySelector('.eff.up')) || document.querySelector('#bCmd .skill'); s?.click(); });
  await sleep(200);
  await p.evaluate(() => document.querySelector('.card.pickable')?.click());
  await sleep(600);
  await p.evaluate(() => document.querySelector('#bCmd .skill')?.click());
  await sleep(200);
  await p.evaluate(() => document.querySelector('.card.pickable')?.click());
  await sleep(+process.argv[2] || 1500);
  await p.screenshot({ path: ROOT + 'thumb.jpg', type: 'jpeg', quality: 86 });
  console.log('thumb written', p.errors);
} finally { await b.close(); }
