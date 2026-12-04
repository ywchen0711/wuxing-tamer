// Game data: elements, families, skills, items, regions, and the monster list built from gallery/monsters.json.
// Pure (no three.js, no DOM), so the rules can be tested in node.

export const ELEMENTS = ['metal', 'wood', 'water', 'fire', 'earth', 'wind'];
export const EL = {
  metal: { zh: '金', en: 'Metal', color: '#d9b64a' },
  wood: { zh: '木', en: 'Wood', color: '#5fae4a' },
  water: { zh: '水', en: 'Water', color: '#3f8fd8' },
  fire: { zh: '火', en: 'Fire', color: '#e8553a' },
  earth: { zh: '土', en: 'Earth', color: '#b4823e' },
  wind: { zh: '風', en: 'Wind', color: '#58c7b4' },
};
// who beats whom (x1.5 one way, x0.67 back): the five-element cycle, and wind as the outsider
// that blows away earth and fire but breaks on metal and trees
export const BEATS = {
  metal: ['wood', 'wind'],
  wood: ['earth', 'wind'],
  water: ['fire'],
  fire: ['metal'],
  earth: ['water'],
  wind: ['earth', 'fire'],
};

export const FAMILIES = ['slime', 'dragon', 'nature', 'beast', 'object', 'demon', 'undead', 'lord'];
export const FAM = {
  slime: { zh: '史萊姆', en: 'Slime', base: { hp: 62, atk: 52, def: 52, mag: 52, res: 52, spd: 52 }, exp: 0.8, h: 1.0 },
  dragon: { zh: '龍族', en: 'Dragon', base: { hp: 82, atk: 84, def: 70, mag: 76, res: 64, spd: 62 }, exp: 1.3, h: 1.55 },
  nature: { zh: '草木', en: 'Nature', base: { hp: 74, atk: 54, def: 60, mag: 72, res: 74, spd: 46 }, exp: 1.0, h: 1.25 },
  beast: { zh: '野獸', en: 'Beast', base: { hp: 72, atk: 82, def: 56, mag: 44, res: 50, spd: 90 }, exp: 1.05, h: 1.3 },
  object: { zh: '器物', en: 'Object', base: { hp: 70, atk: 62, def: 92, mag: 50, res: 84, spd: 36 }, exp: 1.0, h: 1.2 },
  demon: { zh: '魔族', en: 'Demon', base: { hp: 66, atk: 54, def: 56, mag: 92, res: 70, spd: 66 }, exp: 1.1, h: 1.4 },
  undead: { zh: '亡靈', en: 'Undead', base: { hp: 72, atk: 66, def: 60, mag: 70, res: 62, spd: 54 }, exp: 1.05, h: 1.4 },
  lord: { zh: '魔王', en: 'Demon Lord', base: { hp: 125, atk: 94, def: 84, mag: 96, res: 84, spd: 74 }, exp: 3, h: 2.5 },
};
const EL_BONUS = {
  metal: { atk: 8, def: 10 }, wood: { hp: 10, res: 8 }, water: { mag: 8, res: 10 },
  fire: { atk: 10, mag: 8 }, earth: { hp: 8, def: 10 }, wind: { spd: 16, atk: 2 },
};
export const STATS = ['hp', 'atk', 'def', 'mag', 'res', 'spd'];

// the twenty older monsters have no family or element in the gallery: theirs in this game
export const EXTRA = {
  jellybud: ['slime', 'wood'], mushpike: ['nature', 'wood'], batcat: ['beast', 'wind'], rockbun: ['object', 'earth'],
  emberkin: ['slime', 'fire'], chestnip: ['object', 'metal'], bonetot: ['undead', 'metal'], inkmage: ['demon', 'water'],
  stumpling: ['nature', 'earth'], puffwyrm: ['dragon', 'wind'],
  chimera: ['beast', 'fire'], abyssal: ['dragon', 'water'], irongolem: ['object', 'metal'], bonedrake: ['undead', 'earth'],
  maneater: ['nature', 'wood'], griffin: ['beast', 'earth'], reaper: ['undead', 'wind'], stormbird: ['beast', 'wind'],
  hellknight: ['demon', 'metal'], crystalcrab: ['beast', 'water'],
};

// ---- skills ----
// kind: phys (atk vs def), mag (mag vs res), heal, buff, debuff, status. tgt: one, all (enemies), self, ally, allies.
// el null = no element. cd = turns to wait after use. pri = acts first. st = [status, chance]. buff = [[stat, stages]...]
export const SKILLS = {
  // metal
  steel_shard: { zh: '金屑彈', en: 'Steel Shard', el: 'metal', kind: 'phys', pow: 42, tgt: 'one' },
  iron_wall: { zh: '鐵壁', en: 'Iron Wall', el: 'metal', kind: 'buff', tgt: 'allies', buff: [['def', 1]], cd: 2 },
  iron_cleave: { zh: '斬鐵', en: 'Iron Cleave', el: 'metal', kind: 'phys', pow: 70, tgt: 'one', crit: 0.2 },
  gold_ray: { zh: '金光陣', en: 'Golden Array', el: 'metal', kind: 'mag', pow: 56, tgt: 'all' },
  thousand_blades: { zh: '千刃', en: 'Thousand Blades', el: 'metal', kind: 'phys', pow: 108, tgt: 'one', cd: 2 },
  // wood
  vine_lash: { zh: '藤鞭', en: 'Vine Lash', el: 'wood', kind: 'phys', pow: 42, tgt: 'one' },
  sleep_pollen: { zh: '催眠花粉', en: 'Sleep Pollen', el: 'wood', kind: 'status', tgt: 'one', st: ['sleep', 0.7], cd: 2 },
  renewal: { zh: '回春', en: 'Renewal', el: 'wood', kind: 'heal', tgt: 'ally', heal: 0.38, cd: 1 },
  toxic_thorn: { zh: '毒刺', en: 'Toxic Thorn', el: 'wood', kind: 'phys', pow: 58, tgt: 'one', st: ['poison', 0.4] },
  verdant_storm: { zh: '森羅萬象', en: 'Verdant Storm', el: 'wood', kind: 'mag', pow: 86, tgt: 'all', cd: 2 },
  // water
  water_shot: { zh: '水彈', en: 'Water Shot', el: 'water', kind: 'mag', pow: 42, tgt: 'one' },
  clear_spring: { zh: '清泉', en: 'Clear Spring', el: 'water', kind: 'heal', tgt: 'ally', heal: 0.32, cure: true, cd: 1 },
  ice_spike: { zh: '冰錐', en: 'Ice Spike', el: 'water', kind: 'phys', pow: 62, tgt: 'one', st: ['stun', 0.2] },
  whirlpool: { zh: '漩渦', en: 'Whirlpool', el: 'water', kind: 'mag', pow: 54, tgt: 'all', debuff: [['spd', -1]] },
  tidal_surge: { zh: '怒濤', en: 'Tidal Surge', el: 'water', kind: 'mag', pow: 96, tgt: 'all', cd: 3 },
  // fire
  spark_flame: { zh: '火花', en: 'Spark Flame', el: 'fire', kind: 'mag', pow: 42, tgt: 'one', st: ['burn', 0.15] },
  fighting_spirit: { zh: '燃魂', en: 'Kindle Soul', el: 'fire', kind: 'buff', tgt: 'self', buff: [['atk', 2], ['mag', 1]], cd: 2 },
  blaze_fist: { zh: '火炎拳', en: 'Blaze Fist', el: 'fire', kind: 'phys', pow: 66, tgt: 'one', st: ['burn', 0.2] },
  flame_wave: { zh: '烈焰', en: 'Flame Wave', el: 'fire', kind: 'mag', pow: 58, tgt: 'all', st: ['burn', 0.1] },
  heavenfire: { zh: '天火', en: 'Heavenfire', el: 'fire', kind: 'mag', pow: 115, tgt: 'one', cd: 2 },
  // earth
  rockfall: { zh: '落石', en: 'Rockfall', el: 'earth', kind: 'phys', pow: 45, tgt: 'one' },
  sandstorm: { zh: '沙塵暴', en: 'Sandstorm', el: 'earth', kind: 'debuff', tgt: 'all', debuff: [['spd', -1], ['atk', -1]], cd: 2 },
  earth_shield: { zh: '大地之盾', en: 'Earth Shield', el: 'earth', kind: 'buff', tgt: 'allies', buff: [['def', 1], ['res', 1]], cd: 2 },
  quake: { zh: '地裂', en: 'Quake', el: 'earth', kind: 'phys', pow: 62, tgt: 'all' },
  landslide: { zh: '山崩', en: 'Landslide', el: 'earth', kind: 'phys', pow: 112, tgt: 'one', st: ['stun', 0.2], cd: 2 },
  // wind
  wind_blade: { zh: '風刃', en: 'Wind Blade', el: 'wind', kind: 'phys', pow: 40, tgt: 'one', pri: 1 },
  tailwind: { zh: '順風', en: 'Tailwind', el: 'wind', kind: 'buff', tgt: 'allies', buff: [['spd', 1]], cd: 2 },
  thunderbolt: { zh: '雷擊', en: 'Thunderbolt', el: 'wind', kind: 'mag', pow: 66, tgt: 'one', st: ['stun', 0.15] },
  tornado: { zh: '龍捲風', en: 'Tornado', el: 'wind', kind: 'mag', pow: 58, tgt: 'all' },
  tempest: { zh: '天嵐', en: 'Tempest', el: 'wind', kind: 'mag', pow: 100, tgt: 'all', cd: 3 },
  // families (no element)
  tackle: { zh: '撞擊', en: 'Tackle', el: null, kind: 'phys', pow: 38, tgt: 'one' },
  goo: { zh: '黏液', en: 'Sticky Goo', el: null, kind: 'debuff', tgt: 'one', debuff: [['spd', -2]] },
  regroup: { zh: '凝聚', en: 'Regroup', el: null, kind: 'heal', tgt: 'self', heal: 0.45, cd: 2 },
  bounce_slam: { zh: '彈跳衝撞', en: 'Bounce Slam', el: null, kind: 'phys', pow: 78, tgt: 'one' },
  dragon_claw: { zh: '龍爪', en: 'Dragon Claw', el: null, kind: 'phys', pow: 50, tgt: 'one' },
  roar: { zh: '龍威', en: 'Dread Roar', el: null, kind: 'debuff', tgt: 'all', debuff: [['atk', -1]], cd: 2 },
  dragon_breath: { zh: '龍息', en: 'Dragon Breath', el: null, kind: 'mag', pow: 80, tgt: 'all', cd: 2 },
  wrath: { zh: '逆鱗', en: 'Scale Wrath', el: null, kind: 'phys', pow: 125, tgt: 'one', cd: 3 },
  spore: { zh: '毒孢子', en: 'Spore Cloud', el: null, kind: 'status', tgt: 'one', st: ['poison', 0.8] },
  photosynth: { zh: '光合作用', en: 'Sunbathe', el: null, kind: 'heal', tgt: 'allies', heal: 0.2, cd: 2 },
  life_song: { zh: '生命之歌', en: 'Song of Life', el: null, kind: 'heal', tgt: 'allies', heal: 0.38, cure: true, cd: 3 },
  bite: { zh: '猛咬', en: 'Bite', el: null, kind: 'phys', pow: 46, tgt: 'one', st: ['stun', 0.1] },
  howl: { zh: '嚎叫', en: 'Howl', el: null, kind: 'buff', tgt: 'allies', buff: [['atk', 1]], cd: 2 },
  pounce: { zh: '疾撲', en: 'Pounce', el: null, kind: 'phys', pow: 70, tgt: 'one', pri: 1 },
  frenzy: { zh: '狂暴', en: 'Frenzy', el: null, kind: 'phys', pow: 100, tgt: 'one', crit: 0.25, cd: 1 },
  body_press: { zh: '重壓', en: 'Body Press', el: null, kind: 'phys', pow: 42, tgt: 'one' },
  guard: { zh: '守護', en: 'Bulwark', el: null, kind: 'buff', tgt: 'self', buff: [['def', 2], ['res', 1]], cd: 2 },
  taunt: { zh: '挑釁', en: 'Taunt', el: null, kind: 'buff', tgt: 'self', taunt: 2, buff: [['def', 1]], cd: 3 },
  patch_up: { zh: '修補', en: 'Patch Up', el: null, kind: 'heal', tgt: 'self', heal: 0.55, cd: 2 },
  shadow_bolt: { zh: '暗影彈', en: 'Shadow Bolt', el: null, kind: 'mag', pow: 46, tgt: 'one' },
  curse: { zh: '詛咒', en: 'Curse', el: null, kind: 'debuff', tgt: 'one', debuff: [['def', -1], ['res', -1]] },
  mana_surge: { zh: '魔力暴走', en: 'Mana Surge', el: null, kind: 'buff', tgt: 'self', buff: [['mag', 2]], cd: 2 },
  chaos_blast: { zh: '魔炎爆', en: 'Chaos Blast', el: null, kind: 'mag', pow: 92, tgt: 'all', cd: 3 },
  claw: { zh: '抓撓', en: 'Scratch', el: null, kind: 'phys', pow: 40, tgt: 'one', st: ['poison', 0.1] },
  wail: { zh: '鬼哭', en: 'Ghastly Wail', el: null, kind: 'status', tgt: 'one', st: ['sleep', 0.6], cd: 1 },
  miasma: { zh: '毒霧', en: 'Miasma', el: null, kind: 'status', tgt: 'all', st: ['poison', 0.5], cd: 2 },
  soul_drain: { zh: '吸魂', en: 'Soul Drain', el: null, kind: 'mag', pow: 72, tgt: 'one', drain: 0.5 },
  overlord_aura: { zh: '魔王之威', en: 'Overlord Aura', el: null, kind: 'debuff', tgt: 'all', debuff: [['atk', -1], ['def', -1]], cd: 3 },
  sovereign_strike: { zh: '魔王斬', en: 'Sovereign Strike', el: null, kind: 'phys', pow: 88, tgt: 'one' },
  cataclysm: { zh: '滅世', en: 'Cataclysm', el: null, kind: 'mag', pow: 105, tgt: 'all', cd: 3 },
  royal_command: { zh: '王之號令', en: 'Royal Command', el: null, kind: 'buff', tgt: 'allies', buff: [['atk', 1], ['mag', 1]], cd: 3 },
};
for (const [id, s] of Object.entries(SKILLS)) { s.id = id; s.cd ??= 0; s.pri ??= 0; }

const EL_LEARN = {
  metal: [[1, 'steel_shard'], [7, 'iron_wall'], [14, 'iron_cleave'], [22, 'gold_ray'], [32, 'thousand_blades']],
  wood: [[1, 'vine_lash'], [7, 'sleep_pollen'], [12, 'renewal'], [18, 'toxic_thorn'], [30, 'verdant_storm']],
  water: [[1, 'water_shot'], [8, 'clear_spring'], [15, 'ice_spike'], [22, 'whirlpool'], [34, 'tidal_surge']],
  fire: [[1, 'spark_flame'], [7, 'fighting_spirit'], [14, 'blaze_fist'], [22, 'flame_wave'], [33, 'heavenfire']],
  earth: [[1, 'rockfall'], [8, 'sandstorm'], [15, 'earth_shield'], [22, 'quake'], [33, 'landslide']],
  wind: [[1, 'wind_blade'], [7, 'tailwind'], [14, 'thunderbolt'], [22, 'tornado'], [34, 'tempest']],
};
const FAM_LEARN = {
  slime: [[1, 'tackle'], [4, 'goo'], [11, 'regroup'], [26, 'bounce_slam']],
  dragon: [[1, 'dragon_claw'], [9, 'roar'], [24, 'dragon_breath'], [40, 'wrath']],
  nature: [[1, 'tackle'], [5, 'spore'], [10, 'photosynth'], [28, 'life_song']],
  beast: [[1, 'bite'], [6, 'howl'], [16, 'pounce'], [30, 'frenzy']],
  object: [[1, 'body_press'], [5, 'guard'], [12, 'taunt'], [20, 'patch_up']],
  demon: [[1, 'shadow_bolt'], [8, 'curse'], [15, 'mana_surge'], [30, 'chaos_blast']],
  undead: [[1, 'claw'], [6, 'wail'], [14, 'miasma'], [24, 'soul_drain']],
  lord: [[1, 'sovereign_strike'], [1, 'overlord_aura'], [1, 'royal_command'], [1, 'cataclysm']],
};

// ---- items ----
export const ITEMS = {
  talisman: { zh: '靈符', en: 'Spirit Talisman', price: 40, kind: 'capture', mult: 1, about: ['收服靈獸用的符咒。', 'A charm for taming monsters.'] },
  silver_talisman: { zh: '銀紋靈符', en: 'Silver Talisman', price: 120, kind: 'capture', mult: 1.7, about: ['收服率 ×1.7。', 'Taming chance ×1.7.'] },
  gold_talisman: { zh: '金紋靈符', en: 'Gold Talisman', price: 350, kind: 'capture', mult: 2.6, about: ['收服率 ×2.6。', 'Taming chance ×2.6.'] },
  herb: { zh: '回春草', en: 'Mending Herb', price: 30, kind: 'heal', heal: 0.4, about: ['回復一隻靈獸 40% 體力。', 'Restores 40% HP to one monster.'] },
  elixir: { zh: '大還丹', en: 'Grand Elixir', price: 140, kind: 'heal', heal: 1, about: ['體力全滿。', 'Fully restores HP.'] },
  revive: { zh: '還魂香', en: 'Revival Incense', price: 220, kind: 'revive', heal: 0.5, about: ['讓倒下的靈獸以一半體力起來。', 'Revives a fainted monster with half HP.'] },
  dew: { zh: '淨心露', en: 'Clear Dew', price: 25, kind: 'cure', about: ['治好燒傷、中毒、睡眠和暈眩。', 'Cures burn, poison, sleep and stun.'] },
};
export const SHOP_ORDER = ['talisman', 'silver_talisman', 'gold_talisman', 'herb', 'elixir', 'revive', 'dew'];

export const STATUS = {
  burn: { zh: '燒傷', en: 'Burn', icon: '🔥' },
  poison: { zh: '中毒', en: 'Poison', icon: '☠' },
  sleep: { zh: '睡眠', en: 'Sleep', icon: '💤' },
  stun: { zh: '暈眩', en: 'Stun', icon: '💫' },
};

// ---- regions: one per element around the village; levels rise with depth; a demon lord guards each seal ----
// angle: where the region sits around the village (0 = north, clockwise, radians)
export const REGIONS = [
  { el: 'wood', zh: '青木森林', en: 'Greenwood Forest', lv: [3, 10], boss: 'verdant_tyrant', bossLv: 12, secret: null },
  { el: 'fire', zh: '赤焰火山', en: 'Crimson Volcano', lv: [23, 31], boss: 'infernal_lord', bossLv: 34, secret: 'dragon_overlord' },
  { el: 'earth', zh: '黃沙峽谷', en: 'Ochre Canyon', lv: [13, 21], boss: 'mountain_lord', bossLv: 24, secret: 'bone_tyrant' },
  { el: 'metal', zh: '白金礦山', en: 'Silverpeak Mine', lv: [18, 26], boss: 'iron_emperor', bossLv: 29, secret: null },
  { el: 'water', zh: '玄水湖畔', en: 'Deepwater Shore', lv: [8, 16], boss: 'abyss_king', bossLv: 18, secret: 'frost_empress' },
  { el: 'wind', zh: '蒼風高原', en: 'Azure Wind Highland', lv: [28, 36], boss: 'tempest_sovereign', bossLv: 39, secret: 'phantom_lord' },
];
REGIONS.forEach((r, i) => { r.angle = i * Math.PI / 3; r.index = i; });
export const REGION_OF = Object.fromEntries(REGIONS.map((r) => [r.el, r]));
// which elements also wander in a region: the one that feeds it in the cycle of generation (相生) and wind's neighbour
const FEEDS = { wood: 'water', fire: 'wood', earth: 'fire', metal: 'earth', water: 'metal', wind: 'wood' };
export const FINAL = { team: ['reaper', 'hellknight', 'bonedrake'], lv: [43, 46, 43] };
export const SECRET_LV = 52;
export const STARTERS = ['grove_drake', 'cinder_drakelet', 'tide_serpentling'];

// ---- the monsters ----
export const MON = {};       // id -> meta
export let LIST = [];        // in gallery order
export const GROUPS = {};    // 'family/element' -> ids of ordinary monsters, weakest first
export const MYTHS = [];     // the rare painted ones
export const LORDS = [];

export function initMonsters(list) {
  LIST = [];
  for (const k of Object.keys(MON)) delete MON[k];
  for (const k of Object.keys(GROUPS)) delete GROUPS[k];
  MYTHS.length = 0; LORDS.length = 0;
  list.forEach((m, i) => {
    let family = m.family, element = m.element;
    if (!family || !element) [family, element] = EXTRA[m.id] || ['slime', ELEMENTS[i % 6]];
    if (!FAM[family]) family = 'slime';
    if (!EL[element]) element = 'earth';
    const meta = { ...m, family, element, no: i + 1, myth: m.style === 'myth', lord: family === 'lord' };
    MON[m.id] = meta; LIST.push(meta);
    if (meta.myth) MYTHS.push(meta.id);
    else if (meta.lord) LORDS.push(meta.id);
    else (GROUPS[family + '/' + element] ||= []).push(meta.id);
  });
  for (const ids of Object.values(GROUPS)) ids.forEach((id, r) => { MON[id].rank = r; });
  for (const id of [...MYTHS, ...LORDS]) MON[id].rank = 3;
  for (const m of LIST) {
    m.rarity = m.myth ? 'myth' : m.lord ? 'lord' : ['common', 'uncommon', 'rare', 'rare'][Math.min(3, m.rank)];
    m.base = baseStats(m);
    m.learn = learnset(m);
  }
  return LIST;
}

function baseStats(m) {
  const b = { ...FAM[m.family].base }, e = EL_BONUS[m.element] || {};
  for (const k of STATS) b[k] += e[k] || 0;
  const mult = m.myth ? 1.32 : m.lord ? 1 : 1 + 0.11 * m.rank;
  for (const k of STATS) b[k] = Math.round(b[k] * mult);
  return b;
}
function learnset(m) {
  const fam = FAM_LEARN[m.family], el = EL_LEARN[m.element];
  if (m.lord) return [...fam, ...el.filter(([l]) => l > 1).map(([l, s]) => [Math.max(1, l - 10), s])].sort((a, b) => a[0] - b[0]);
  return [...fam, ...el].sort((a, b) => a[0] - b[0] || (SKILLS[a[1]].el ? 1 : -1));
}
// the (up to) four skills a monster knows at a level: the newest four, keeping one free attack
export function skillsAt(id, lv) {
  const m = MON[id];
  const known = m.learn.filter(([l]) => l <= lv).map(([, s]) => s);
  if (m.lord) {   // lords keep their four royal skills plus their element's two strongest
    const el = known.filter((s) => SKILLS[s].el);
    return [...new Set([el[el.length - 1] || 'sovereign_strike', 'sovereign_strike', 'cataclysm', el[el.length - 2] || 'overlord_aura'])].slice(0, 4);
  }
  let set = known.slice(-4);
  const free = (s) => SKILLS[s].pow && !SKILLS[s].cd;
  if (!set.some(free)) { const f = known.filter(free).pop(); if (f) set = [f, ...set.slice(-3)]; }
  // and one move of its own element
  const own = known.filter((s) => SKILLS[s].el === m.element).pop();
  if (own && !set.some((s) => SKILLS[s].el === m.element)) {
    const i = set.findIndex((s) => !free(s));
    set[i >= 0 ? i : 0] = own;
  }
  return [...new Set(set)];
}
// the monsters that wander in a region at a depth (0 near the village .. 1 at the boss)
export function spawnTable(el, depth) {
  const out = [];
  const add = (e, w) => {
    for (const f of FAMILIES) {
      const g = GROUPS[f + '/' + e]; if (!g) continue;
      g.forEach((id, r) => {
        let k = r === 0 ? 1 : r === 1 ? (depth > 0.3 ? 0.6 + depth * 0.5 : 0.15) : depth > 0.7 ? 0.12 : 0;
        if (f === 'dragon') k *= depth > 0.4 ? 0.7 : 0.2;
        if (k > 0) out.push([id, k * w]);
      });
    }
  };
  add(el, 1); add(FEEDS[el], 0.3);
  return out;
}
export const elName = (e, lang) => (EL[e] ? EL[e][lang] : lang === 'zh' ? '無' : 'None');
