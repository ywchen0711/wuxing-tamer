// Two languages: 繁體中文 and English. Follows ?lang=, then the saved choice, then the browser.
const S = {
  title: ['五行靈獸錄', 'Wuxing Tamer'],
  subtitle: ['收服、培育、合成一百二十隻靈獸，解開六大封印', 'Tame, raise and fuse 120 monsters; restore the six seals'],
  newGame: ['新的旅程', 'New Journey'], cont: ['繼續', 'Continue'], load: ['讀取存檔', 'Load'],
  lang: ['English', '中文'], sound: ['音效', 'Sound'], music: ['音樂', 'Music'], on: ['開', 'On'], off: ['關', 'Off'],
  help: ['說明', 'Help'], back: ['返回', 'Back'], close: ['關閉', 'Close'], ok: ['好', 'OK'], cancel: ['取消', 'Cancel'],
  yes: ['是', 'Yes'], no: ['否', 'No'], confirm: ['確定', 'Confirm'],
  chooseLook: ['選擇你的模樣', 'Choose your look'], lookA: ['斗笠旅人', 'Straw-hat Wanderer'], lookB: ['雙髻靈師', 'Twin-bun Tamer'],
  yourName: ['名字', 'Name'], defaultName: ['阿靈', 'Ling'], chooseStarter: ['選擇第一隻夥伴', 'Choose your first partner'],
  start: ['出發！', 'Set out!'],
  intro: ['六位魔王打破了五行封印，靈獸們變得狂暴。年輕的靈獸師 {0}，帶著夥伴踏上旅程：擊敗六位魔王、取回六枚靈印，重新封印災厄吧！',
    'Six demon lords have broken the Wuxing seals and the monsters run wild. Young tamer {0} sets out with a partner: defeat the six lords, bring back the six seal shards and seal the calamity again!'],
  // hud
  gold: ['靈石', 'Spirit Stones'], shards: ['靈印', 'Seals'], menu: ['選單', 'Menu'], talk: ['對話', 'Talk'], act: ['互動', 'Act'],
  party: ['隊伍', 'Party'], bookShort: ['圖鑑', 'Book'], book: ['圖鑑', 'Monster Book'], bag: ['行囊', 'Bag'], save: ['存檔', 'Save'], settings: ['設定', 'Settings'],
  title_screen: ['回標題', 'Title Screen'], resume: ['繼續遊戲', 'Resume'], paused: ['暫停', 'Paused'],
  village: ['五行村', 'Wuxing Village'], enter: ['進入 {0}', 'Entering {0}'], lvRange: ['靈獸等級 {0}–{1}', 'Monsters Lv {0}–{1}'],
  // npc
  shop: ['商店', 'Shop'], fusion: ['合成祭壇', 'Fusion Altar'], ranch: ['靈獸園', 'Monster Ranch'], spring: ['靈泉', 'Spirit Spring'], elder: ['村長', 'Village Elder'],
  sealGate: ['五行封印陣', 'Wuxing Seal Circle'],
  springHealed: ['泉水閃閃發光，所有靈獸都恢復了精神！', 'The spring sparkles. All your monsters are fully healed!'],
  challenge: ['挑戰 {0}（Lv {1}）？', 'Challenge {0} (Lv {1})?'], bossGuard: ['{0} 守護著{1}的靈印。', '{0} guards the seal of {1}.'],
  gotShard: ['取回了「{0}」靈印！', 'You recovered the {0} seal!'],
  gateLocked: ['六枚靈印的台座。已集齊 {0}/6。', 'Six pedestals for the seal shards. {0}/6 restored.'],
  gateOpen: ['六枚靈印齊聚，封印陣打開了通往冥府的門……要進去嗎？', 'All six seals shine. The circle opens a gate to the underworld... Enter?'],
  finalIntro: ['冥府魔將現身了！牠就是指使六位魔王的幕後黑手！', 'The Hell Knight appears: the general behind the six lords!'],
  secretHere: ['一股更強的氣息…… {0} 出現了！', 'A greater presence... {0} has appeared!'],
  // battle
  bWild: ['野生的 {0} 出現了！', 'A wild {0} appears!'], bWildN: ['{0} 等 {1} 隻靈獸出現了！', '{0} and {1} more appear!'],
  bBoss: ['{0} 擋住了去路！', '{0} blocks the way!'],
  cmdFor: ['{0} 要做什麼？', 'What will {0} do?'], tame: ['收服', 'Tame'], item: ['道具', 'Item'], swap: ['換手', 'Swap'], run: ['逃跑', 'Run'],
  auto: ['自動', 'Auto'], speed: ['加速', 'Fast'], chooseTarget: ['選擇目標', 'Choose a target'], chooseAlly: ['選擇夥伴', 'Choose an ally'],
  noItems: ['沒有可用的道具', 'No usable items'], noTalisman: ['沒有靈符了！到商店買一些吧。', 'No talismans left! Buy some at the shop.'],
  noBench: ['沒有可以換上的夥伴', 'No one to swap in'],
  uses: ['{0} 使用了 {1}！', '{0} used {1}!'], strong: ['效果絕佳！', "It's super effective!"], weak: ['效果不太好……', "It's not very effective..."],
  crit: ['會心一擊！', 'Critical hit!'], miss: ['沒有命中！', 'It missed!'], faint: ['{0} 倒下了！', '{0} fainted!'],
  healed: ['{0} 回復了 {1} 體力', '{0} recovered {1} HP'], cured: ['{0} 的異常狀態治好了', "{0}'s condition is cured"],
  statusGot: ['{0} {1}了！', '{0} is inflicted with {1}!'], resist: ['{0} 沒有受到影響', '{0} was not affected'],
  asleep: ['{0} 正在呼呼大睡', '{0} is fast asleep'], wake: ['{0} 醒來了！', '{0} woke up!'], stunned: ['{0} 暈頭轉向，無法行動', '{0} is stunned and cannot move'],
  dot: ['{0} 受到{1}的傷害', '{0} is hurt by {1}'], statUp: ['{0} 的{1}提升了！', "{0}'s {1} rose!"], statDown: ['{0} 的{1}下降了！', "{0}'s {1} fell!"],
  taunting: ['{0} 吸引了敵人的注意！', "{0} draws the enemy's attention!"],
  swapIn: ['換上 {0}！', 'Go, {0}!'], throwT: ['丟出了{0}！', 'Threw a {0}!'], caught: ['成功收服了 {0}！', '{0} was tamed!'],
  broke: ['可惜！{0} 掙脫了！', 'Oh no! {0} broke free!'], sealed: ['魔王的力量彈開了靈符！先打倒牠吧。', "The lord's power repels the talisman! Defeat it first."],
  runOk: ['順利逃走了！', 'Got away safely!'], runFail: ['逃不掉！', "Couldn't get away!"], noRunBoss: ['無法從魔王戰逃跑！', "You can't flee from a lord!"],
  useItem: ['對 {1} 使用了{0}', 'Used {0} on {1}'],
  win: ['勝利！', 'Victory!'], lose: ['全軍覆沒……', 'Your party has fallen...'],
  loseMsg: ['{0} 被村民救回了五行村，遺失了一些靈石。', '{0} was carried back to the village and lost some spirit stones.'],
  expGot: ['獲得經驗 {0}', '{0} EXP'], goldGot: ['獲得靈石 {0}', '{0} spirit stones'], lvUp: ['升到 Lv {0}！', 'Reached Lv {0}!'],
  learnt: ['學會了 {0}！', 'Learnt {0}!'], toParty: ['加入隊伍', 'joined the party'], toBox: ['送往靈獸園', 'sent to the ranch'],
  newBook: ['圖鑑新登錄！', 'New in the Monster Book!'],
  stat_hp: ['體力', 'HP'], stat_atk: ['攻擊', 'Attack'], stat_def: ['防禦', 'Defense'], stat_mag: ['靈力', 'Spirit'], stat_res: ['抗性', 'Resist'], stat_spd: ['速度', 'Speed'],
  kind_phys: ['物理', 'Physical'], kind_mag: ['法術', 'Magic'], kind_heal: ['回復', 'Heal'], kind_buff: ['強化', 'Boost'], kind_debuff: ['弱化', 'Weaken'], kind_status: ['異常', 'Status'],
  tgt_one: ['單體', 'One foe'], tgt_all: ['全體敵人', 'All foes'], tgt_self: ['自己', 'Self'], tgt_ally: ['一位夥伴', 'One ally'], tgt_allies: ['全體夥伴', 'All allies'],
  power: ['威力', 'Power'], neutral: ['無屬性', 'Neutral'], cooldown: ['冷卻', 'Cooldown'], turns: ['{0} 回合', '{0} turns'], ready: ['可用', 'Ready'],
  // menus
  lv: ['Lv', 'Lv'], exp: ['經驗', 'EXP'], skills: ['技能', 'Skills'], family: ['族群', 'Family'], element: ['屬性', 'Element'],
  stats: ['能力', 'Stats'], about: ['介紹', 'About'], seen: ['見過', 'Seen'], caughtN: ['收服', 'Tamed'], unknown: ['？？？', '???'],
  partyHint: ['點兩隻靈獸交換順序；前三隻會先上場。', 'Tap two monsters to swap their order; the first three fight first.'],
  ranchHint: ['點隊伍中的靈獸送進靈獸園，點靈獸園的靈獸加入隊伍（最多 6 隻）。', 'Tap a party monster to send it to the ranch, a ranch monster to add it to the party (up to 6).'],
  partyFull: ['隊伍已滿（6 隻）', 'The party is full (6)'], partyMin: ['隊伍至少要有一隻能戰鬥的靈獸', 'Keep at least one able monster in the party'],
  rename: ['取名', 'Rename'], release: ['放生', 'Release'], releaseQ: ['確定要放生 {0} 嗎？', 'Release {0}?'],
  inParty: ['隊伍', 'Party'], inRanch: ['靈獸園', 'Ranch'], empty: ['（空）', '(empty)'],
  buy: ['購買', 'Buy'], have: ['持有 {0}', 'Have {0}'], notEnough: ['靈石不夠', 'Not enough spirit stones'], bought: ['買了 {0}', 'Bought {0}'],
  useOn: ['要對誰使用？', 'Use on whom?'], noEffect: ['沒有效果', 'It would have no effect'],
  fusionTitle: ['合成祭壇', 'Fusion Altar'], fusionMain: ['主體（決定族群）', 'Main (gives the family)'], fusionPartner: ['副體（決定屬性）', 'Partner (gives the element)'],
  fusionPick: ['選擇兩隻靈獸', 'Pick two monsters'], fusionResult: ['合成結果', 'Result'], fusionCost: ['費用 {0} 靈石', 'Cost: {0} spirit stones'],
  fusionGo: ['合成！', 'Fuse!'], fusionSwap: ['主副對調', 'Swap roles'], fusionDone: ['合成成功！誕生了 {0}！', 'Fusion complete! {0} is born!'],
  fusionNeed: ['兩隻靈獸會消失，合成出新的靈獸。', 'Both monsters are used up to make a new one.'],
  fusionNeedTwo: ['需要至少兩隻靈獸（隊伍＋靈獸園）', 'You need at least two monsters (party + ranch)'],
  fusionKeepOne: ['合成後隊伍會沒有靈獸', 'Your party would be left empty'],
  rule_cross: ['族群 × 屬性', 'Family × Element'], rule_rankup: ['同族同屬性：進階！', 'Same family and element: rank up!'],
  rule_myth: ['傳說合成！', 'Legendary fusion!'], rule_lord: ['魔王合成！', 'Demon lord fusion!'],
  slot: ['存檔 {0}', 'Slot {0}'], autosave: ['自動存檔', 'Autosave'], saved: ['已存檔', 'Saved'], loaded: ['已讀取', 'Loaded'],
  emptySlot: ['空白', 'Empty'], saveHere: ['存在這裡', 'Save here'], loadThis: ['讀取', 'Load'], overwrite: ['覆蓋這個存檔？', 'Overwrite this save?'],
  playtime: ['遊戲時間', 'Play time'], noSave: ['沒有存檔', 'No saves'], storageFail: ['無法存檔（瀏覽器不允許儲存）', 'Could not save (storage is blocked)'],
  // help
  helpChart: ['屬性相剋', 'Element Chart'], helpControls: ['操作', 'Controls'], helpFusion: ['合成規則', 'Fusion Rules'], helpTame: ['收服', 'Taming'],
  chartNote: ['攻擊克制的屬性傷害 ×1.5，被克制則 ×0.67。技能和自己屬性相同時威力 ×1.2。無屬性技能沒有相剋。',
    'Hitting the element you beat does ×1.5; hitting one that beats you does ×0.67. A skill of the user\'s own element gets ×1.2. Skills with no element are always neutral.'],
  chartCycle: ['五行相剋：金剋木、木剋土、土剋水、水剋火、火剋金。風是外來之氣：風吹散土與火，卻被金與木擋下。',
    'Five-element cycle: Metal beats Wood, Wood beats Earth, Earth beats Water, Water beats Fire, Fire beats Metal. Wind is the outsider: it blows away Earth and Fire, but breaks on Metal and Wood.'],
  ctlKeys: ['WASD／方向鍵：移動　Shift：快跑　Q/E 或拖曳：轉動視角　滾輪：縮放　空白鍵／Enter：互動　Esc：選單',
    'WASD / arrows: move   Shift: run   Q/E or drag: turn the camera   Wheel: zoom   Space / Enter: act   Esc: menu'],
  ctlTouch: ['左下搖桿移動，拖曳畫面轉動視角，雙指縮放，右下按鈕互動。', 'Left stick to move, drag the screen to turn, pinch to zoom, the button at the bottom right to act.'],
  ctlBattle: ['戰鬥：為每隻上場靈獸選一個指令。走進野生靈獸就會開戰；魔王在每個區域的最深處。', 'Battle: give each monster on the field an order. Walk into a wild monster to fight; each region\'s lord waits at its far end.'],
  tameNote: ['對手體力越低越好收服；睡眠、暈眩時更容易，燒傷與中毒也有幫助。高級靈符效果更好。魔王在被打倒前無法收服，之後可以靠合成得到。',
    'The lower its HP, the easier to tame; sleep and stun help a lot, burn and poison a little. Better talismans help too. A lord cannot be tamed before it is defeated; after that it can be made by fusion.'],
  fusionRules: [
    '① 主體給族群、副體給屬性：結果是「主體的族群 × 副體的屬性」的靈獸。兩隻的平均等級越高，結果越進階（Lv 15、30、45 各升一階）。\n② 同族同屬性的兩隻：升一階。已是最高階、且兩隻都 Lv 20 以上：合成出該屬性的傳說靈獸（需先打倒該屬性的魔王）。\n③ 魔族 ＋ 亡靈，兩隻都 Lv 30 以上：合成出副體屬性的魔王（需先打倒牠）。\n新靈獸的等級是兩隻的平均。合成要付靈石。',
    '1. The main monster gives the family, the partner gives the element: the result is the monster of "main\'s family × partner\'s element". The higher their average level, the higher the rank (one step at Lv 15, 30 and 45).\n2. Two of the same family and element: one rank up. Already at the top, both Lv 20+: the legendary monster of that element (once that element\'s lord is beaten).\n3. A demon and an undead, both Lv 30+: the demon lord of the partner\'s element (once it is beaten).\nThe new monster has their average level. Fusion costs spirit stones.'],
  // tutorials
  tutBattle: ['戰鬥教學：為每隻上場的靈獸選擇技能。技能上的 ▲ 表示對目前目標效果絕佳、▼ 表示效果不好。點敵人可以選目標。',
    'Battle tips: pick a skill for each monster on the field. ▲ on a skill means super effective against the target, ▼ means not very effective. Tap an enemy to target it.'],
  tutTame: ['對手體力變低了！按「收服」丟出靈符，體力越低越容易成功。', 'The foe is weak! Press Tame to throw a talisman; the lower its HP, the better the chance.'],
  tutFusion: ['在合成祭壇，兩隻靈獸會合成一隻新的靈獸。主體決定族群、副體決定屬性。合成是收集全部 120 隻的關鍵！',
    'At the Fusion Altar two monsters become a new one. The main gives the family, the partner the element. Fusion is the key to collecting all 120!'],
  tutWorld: ['走進四周的靈獸就會開始戰鬥。村子裡的靈泉能回復體力，商店可以買靈符。先往北方的青木森林出發吧！',
    'Walk into a wandering monster to battle. The spring in the village heals, the shop sells talismans. Head north to Greenwood Forest first!'],
  tutParty: ['靈獸太多時會送到村裡的靈獸園，可以在那裡調整隊伍。', 'When the party is full, new monsters go to the ranch in the village, where you can change your party.'],
  // ending
  endTitle: ['封印完成', 'The Seal Is Restored'],
  endText: ['{0} 和夥伴們打倒了冥府魔將，五行封印重新閃耀。靈獸們恢復了平靜，村子裡響起慶祝的鑼鼓聲。\n\n但傳說中還有四位更強的魔王，正在各地的祭壇等待挑戰者……圖鑑也還沒有填滿呢！',
    '{0} and the team defeated the Hell Knight, and the Wuxing seals shine again. The monsters calm down and the village drums play in celebration.\n\nBut legend tells of four greater lords waiting at the shrines... and the Monster Book is not full yet!'],
  endStats: ['圖鑑 {0}/{1}　遊戲時間 {2}', 'Book {0}/{1}   Play time {2}'], keepPlaying: ['繼續冒險', 'Keep adventuring'],
  elderTalk0: ['先去北方的青木森林吧，那裡的靈獸最溫和。打倒森林深處的森羅魔王，就能取回木之靈印。',
    'Start with Greenwood Forest to the north; its monsters are the gentlest. Defeat the Verdant Tyrant deep in the forest to recover the Wood seal.'],
  elderTalkN: ['還差 {0} 枚靈印。建議下一站：{1}（Lv {2}–{3}）。', '{0} seals to go. Try next: {1} (Lv {2}–{3}).'],
  elderTalkAll: ['六枚靈印都回來了！到村子中央的封印陣去吧。', 'All six seals are back! Go to the seal circle in the middle of the village.'],
  elderTalkEnd: ['謝謝你，{0}！聽說四座祭壇出現了更強的魔王，傳說靈獸也在深處出沒。', 'Thank you, {0}! They say greater lords now wait at four shrines, and legendary monsters roam the deep lands.'],
  shopTalk: ['歡迎光臨！靈符、丹藥、應有盡有。', 'Welcome! Talismans and remedies, all here.'],
  depth: ['深處', 'deep'], region: ['區域', 'Region'], rare: ['稀有', 'Rare'], myth: ['傳說', 'Legend'], lordTag: ['魔王', 'Lord'],
  rank: ['階級', 'Rank'], obtained: ['取得方式', 'How to get'], wildIn: ['野生：{0}', 'Wild: {0}'], byFusion: ['合成', 'Fusion'],
  sealedBoss: ['尚未擊敗', 'Not yet beaten'], all: ['全部', 'All'],
  confirmNew: ['開始新遊戲？（自動存檔會被覆蓋，手動存檔會保留）', 'Start a new game? (The autosave is replaced; save slots are kept.)'],
  credits: ['靈獸原畫：Monster Gallery（CC0）　程式與設計：ywchen0711', 'Monster art: Monster Gallery (CC0)   Code & design: ywchen0711'],
};
const params = new URLSearchParams(location.search);
let lang = params.get('lang');
if (lang !== 'zh' && lang !== 'en') { try { lang = localStorage.getItem('wuxing-tamer:lang'); } catch (e) { lang = null; } }
if (lang !== 'zh' && lang !== 'en') lang = /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
export const getLang = () => lang;
export function setLang(l) {
  lang = l;
  try { localStorage.setItem('wuxing-tamer:lang', l); } catch (e) { /* storage blocked */ }
  document.documentElement.lang = l === 'zh' ? 'zh-Hant' : 'en';
}
document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
export function T(key, ...args) {
  const e = S[key];
  let s = e ? e[lang === 'zh' ? 0 : 1] : key;
  args.forEach((a, i) => { s = s.split('{' + i + '}').join(a); });
  return s;
}
// the name of anything with zh/en fields
export const N = (o) => (o ? (lang === 'zh' ? o.zh : o.en) : '');
