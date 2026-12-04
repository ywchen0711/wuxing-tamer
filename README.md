# 五行靈獸錄 · Wuxing Tamer

A monster-taming RPG in 3D for the browser. Tame, raise and fuse the 120 original monsters of the
[Monster Gallery](https://ywchen0711.github.io/monster-gallery/), cross six element regions, defeat the six demon lords,
bring back the six seal shards and face the general behind them.

Play: https://ywchen0711.github.io/wuxing-tamer/

六位魔王打破了五行封印。帶著夥伴走遍金、木、水、火、土、風六個區域，收服靈獸、在合成祭壇創造新的靈獸，打倒魔王、取回六枚靈印，填滿一百二十隻的圖鑑。

## How to play

- **Move**: WASD or the arrow keys (Shift runs); on a phone, drag on the lower left for the stick.
  Turn the camera with Q/E or by dragging, zoom with the wheel or a pinch. Space / Enter (or the big button) talks
  and acts; Esc opens the menu.
- **Explore**: the village is in the middle; six roads lead out to the regions. The deeper you go, the stronger the
  monsters. Wild monsters wander in the open; walk into one to fight. A red ! means it has noticed you.
- **Battle** (turn based): up to three of your party fight at once (six in the party). Give each one an order: a skill,
  Tame (throw a spirit talisman), Item, Swap or Run. ▲ on a skill means super effective against the target, ▼ not very
  effective. AUTO picks good moves for you, ⏩ speeds things up, ? shows the element chart.
- **Taming**: the lower the foe's HP, the better the chance; sleep and stun help a lot, burn and poison a little,
  silver and gold talismans more. A demon lord cannot be tamed: beat it, then make it by fusion.
- **The village**: the spirit spring heals everyone for free, the shop sells talismans and remedies, the ranch keeps
  monsters that do not fit in the party, the elder suggests where to go next, and the fusion altar makes new monsters.
- **Goal**: defeat the lord at the far end of each region to recover its seal; with all six, the seal circle in the
  village opens the way to the final battle. After that, four greater lords wait at the shrines and legendary monsters
  roam the deep lands. The long-term goal is the full book of 120.

Recommended order: 木 Greenwood Forest (Lv 3–10) → 水 Deepwater Shore (8–16) → 土 Ochre Canyon (13–21) →
金 Silverpeak Mine (18–26) → 火 Crimson Volcano (23–31) → 風 Azure Wind Highland (28–36).

### Element chart

Five-element cycle (五行相剋): Metal beats Wood, Wood beats Earth, Earth beats Water, Water beats Fire, Fire beats Metal.
Wind is the outsider: it blows away Earth and Fire, but breaks on Metal and Wood.
Hitting an element you beat does ×1.5; hitting one that beats you does ×0.67. A skill of the user's own element gets
×1.2. Skills with no element are neutral.

| attacker \ defender | 金 | 木 | 水 | 火 | 土 | 風 |
|---|---|---|---|---|---|---|
| 金 Metal | | ×1.5 | | ×0.67 | | ×1.5 |
| 木 Wood | ×0.67 | | | | ×1.5 | ×1.5 |
| 水 Water | | | | ×1.5 | ×0.67 | |
| 火 Fire | ×1.5 | | ×0.67 | | | ×0.67 |
| 土 Earth | | ×0.67 | ×1.5 | | | ×0.67 |
| 風 Wind | ×0.67 | ×0.67 | | ×1.5 | ×1.5 | |

### Fusion rules

1. The main monster gives the **family**, the partner gives the **element**: the result is the monster of
   "main's family × partner's element". The higher the parents' average level, the higher the rank
   (a step at Lv 15, 30 and 45).
2. Two of the same family and element: one rank up. Already at the top of the line and both Lv 20+: the legendary
   (myth) monster of that element, once that element's lord has been beaten.
3. A demon and an undead, both Lv 30+: the demon lord of the partner's element, once it has been beaten.

The new monster takes the parents' average level. Fusion costs spirit stones. The altar shows the result before you
confirm.

### Families

Slimes are balanced but weak; dragons are strong all round; beasts are fast hitters; objects are tough walls with
guard and taunt; demons are spellcasters; undead put foes to sleep and poison them; nature monsters heal; lords are
bosses. Every monster has up to four skills from its element and family and learns new ones as it levels up.

## Files

- `index.html`, `style.css`: the page and its look.
- `js/main.js`: boot, the main loop, input, HUD, what happens where.
- `js/world.js`: the overworld (terrain, props, village, shrines, wild monsters, minimap).
- `js/battle-core.js`: the battle engine (pure, no DOM); `js/battle-view.js`: the arena, animations and command UI.
- `js/rules.js`: stats, element chart, damage, taming, experience, fusion (pure).
- `js/data.js`: elements, families, skills, items, regions, and the monster list built from the gallery.
- `js/game.js`: the save (party, ranch, bag, book), saving to localStorage, rewards.
- `js/ui.js`: menus and panels; `js/models.js`: monster bodies and the tamer; `js/i18n.js`: 繁體中文 / English;
  `js/audio.js`: synthesised sound and music.
- `gallery/`: copied from the Monster Gallery: `monsters.json`, the cartoon 3D model code `toon3d.js`, `toonkit.js`,
  `toon/*.js`. `img/mon/*.webp`: the paintings, downscaled.
- `tools/sync_gallery.py`: refreshes `gallery/` and `img/mon/` from the Monster Gallery.
- `tools/test_rules.mjs`: unit tests and a balance check (`node tools/test_rules.mjs`).
- `tools/browser.mjs`, `tools/screens.mjs`, `tools/bot.mjs`: headless browser checks (puppeteer-core and Chrome):
  screenshots of every screen and a bot that plays through the UI.

Language follows the browser; switch it on the title screen or with `?lang=zh` / `?lang=en`.

## Re-syncing the gallery

The monsters come from a local copy of the Monster Gallery. When its paintings are repainted or more cartoon 3D models
are added, run:

```
C:/sdenv/Scripts/python -I tools/sync_gallery.py [path-to-gallery]
```

(default path `C:/MonsterGallery`; needs Pillow). It copies `monsters.json`, `toon3d.js`, `toonkit.js` and `toon/*.js`
and writes `img/mon/<id>.webp` at about 320 px. A monster appears in 3D whenever `build(id)` in `toon3d.js` returns a
model; otherwise its painting stands on an upright card. New monsters get their family and element from
`monsters.json` (the first twenty have theirs in `js/data.js`).

## Licence

Code: MIT, copyright ywchen0711 (see LICENSE). Monster art: CC0 from the Monster Gallery. three.js (MIT) is loaded from
jsDelivr.
