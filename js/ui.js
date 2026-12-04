// Menus and panels: dialogs, hints, party, ranch, book, bag, shop, fusion altar, saves, settings, help.
import { MON, LIST, SKILLS, ITEMS, SHOP_ORDER, EL, FAM, ELEMENTS, BEATS, REGIONS, STATUS, STATS, spawnTable, skillsAt } from './data.js';
import { statsOf, maxHp, expToNext, elementMult, PARTY_MAX } from './rules.js';
import { T, N, getLang } from './i18n.js';
import { sfx } from './audio.js';
import * as G from './game.js';
import { describeSkill } from './battle-view.js';

export const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const layer = () => document.getElementById('ui');
const img = (id, cls = '') => { const i = h('img', cls); i.src = `img/mon/${id}.webp`; i.alt = ''; i.loading = 'lazy'; i.draggable = false; return i; };
const elDot = (e) => { const d = h('span', 'eldot', EL[e].zh); d.style.background = EL[e].color; d.title = N(EL[e]); return d; };

// ---- panels: a stack; Esc or the close button pops the top one ----
const stack = [];
export const panelOpen = () => stack.length > 0;
export function openPanel(title, { cls = '', onClose, wide = false } = {}) {
  const wrap = h('div', 'panelwrap');
  const p = h('div', 'panel ' + cls + (wide ? ' wide' : ''));
  const head = h('div', 'phead');
  head.append(h('h2', null, title));
  const x = h('button', 'x', '✕'); x.setAttribute('aria-label', T('close'));
  head.append(x);
  const body = h('div', 'pbody');
  p.append(head, body); wrap.append(p); layer().append(wrap);
  const api = {
    body, el: p, head,
    close() { if (!wrap.isConnected) return; wrap.remove(); stack.splice(stack.indexOf(api), 1); onClose?.(); },
    setTitle(t) { head.querySelector('h2').textContent = t; },
  };
  x.onclick = () => { sfx('back'); api.close(); };
  wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) { sfx('back'); api.close(); } });
  stack.push(api);
  return api;
}
export function closeTop() { const p = stack[stack.length - 1]; if (p) { p.close(); return true; } return false; }
export function closeAll() { while (stack.length) stack[stack.length - 1].close(); }

// ---- dialog: a speaker, text, and choices; resolves with the chosen index ----
export function dialog(speaker, text, choices = [T('ok')]) {
  return new Promise((resolve) => {
    const d = h('div', 'dialog');
    if (speaker) d.append(h('div', 'speaker', speaker));
    const p = h('p'); p.textContent = text; d.append(p);
    const row = h('div', 'drow');
    choices.forEach((c, i) => {
      const b = h('button', i === 0 ? 'big' : 'big ghost', c);
      b.onclick = () => { sfx('click'); d.remove(); dlgOpen--; resolve(i); };
      row.append(b);
    });
    d.append(row); layer().append(d);
    dlgOpen++;
    setTimeout(() => row.firstChild?.focus(), 30);
  });
}
let dlgOpen = 0;
export const dialogOpen = () => dlgOpen > 0;
export const hint = (key) => dialog('💡', T(key));

let toastT = null;
export function toast(text, ms = 2200) {
  const t = document.getElementById('toast');
  t.textContent = text; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// ---- a monster row and its detail page ----
function monRow(m, extra) {
  const r = h('button', 'mrow');
  const meta = MON[m.id], mx = maxHp(m);
  r.append(img(m.id, 'thumb'));
  const t = h('div', 'mtxt');
  const top = h('div', 'mtop');
  top.append(elDot(meta.element), h('b', null, N(meta)), h('span', 'lv', 'Lv ' + m.lv));
  t.append(top);
  const bar = h('div', 'hpbar'), fill = h('i'); fill.style.width = (m.hp / mx * 100) + '%'; fill.className = m.hp / mx > 0.5 ? '' : m.hp / mx > 0.2 ? 'mid' : 'low';
  bar.append(fill);
  t.append(bar, h('small', null, `${m.hp}/${mx}  ·  ${N(FAM[meta.family])}`));
  r.append(t);
  if (m.hp <= 0) r.classList.add('down');
  if (extra) r.append(extra);
  return r;
}
export function monDetail(m, { actions = [] } = {}) {
  const meta = MON[m.id];
  const p = openPanel(N(meta), { cls: 'detail' });
  const top = h('div', 'dtop');
  top.append(img(m.id, 'big'));
  const info = h('div', 'dinfo');
  const tags = h('div', 'tags');
  tags.append(elDot(meta.element), h('span', 'tag', N(EL[meta.element])), h('span', 'tag', N(FAM[meta.family])), rarityTag(meta));
  info.append(h('div', 'lvline', `Lv ${m.lv}`), tags);
  const st = statsOf(m.id, m.lv);
  const tbl = h('div', 'stats');
  for (const k of STATS) {
    const row = h('div', 'srow'); row.append(h('span', null, T('stat_' + k)));
    const bar = h('div', 'sbar'), i = h('i'); i.style.width = Math.min(100, meta.base[k] / 1.6) + '%'; bar.append(i);
    row.append(bar, h('b', null, k === 'hp' ? `${m.hp}/${st.hp}` : st[k]));
    tbl.append(row);
  }
  info.append(tbl);
  if (m.lv < 60) {
    const eb = h('div', 'expbar'), i = h('i'); i.style.width = (m.exp / expToNext(m.lv) * 100) + '%'; eb.append(i);
    info.append(h('small', null, `${T('exp')} ${m.exp}/${expToNext(m.lv)}`), eb);
  }
  top.append(info);
  p.body.append(top);
  p.body.append(h('h3', null, T('skills')));
  const sk = h('div', 'sklist');
  for (const sid of skillsAt(m.id, m.lv)) {
    const s = SKILLS[sid], row = h('div', 'skrow');
    const d = h('span', 'eldot', s.el ? EL[s.el].zh : '·'); d.style.background = s.el ? EL[s.el].color : '#888';
    row.append(d, h('b', null, N(s)), h('small', null, describeSkill(s)));
    sk.append(row);
  }
  // what it learns later
  const next = meta.learn.filter(([l]) => l > m.lv).slice(0, 2);
  for (const [l, sid] of next) sk.append(h('div', 'skrow later', `Lv ${l}: ${N(SKILLS[sid])}`));
  p.body.append(sk);
  p.body.append(h('p', 'about', N({ zh: meta.about[0], en: meta.about[1] })));
  if (actions.length) {
    const row = h('div', 'drow');
    for (const [label, fn, cls] of actions) { const b = h('button', 'big ' + (cls || ''), label); b.onclick = () => { sfx('click'); fn(p); }; row.append(b); }
    p.body.append(row);
  }
  return p;
}
function rarityTag(meta) {
  if (meta.myth) return h('span', 'tag myth', T('myth'));
  if (meta.lord) return h('span', 'tag lord', T('lordTag'));
  return h('span', 'tag', T('rank') + ' ' + '★'.repeat((meta.rank || 0) + 1));
}

// ---- party ----
export function partyPanel(st, onChange) {
  const p = openPanel(T('party'));
  const draw = () => {
    p.body.replaceChildren(h('p', 'note', T('partyHint')));
    let sel = null;
    st.party.forEach((m, i) => {
      const order = h('div', 'order');
      const up = h('button', 'mini', '▲'); up.disabled = i === 0;
      up.onclick = (e) => { e.stopPropagation(); sfx('click'); [st.party[i - 1], st.party[i]] = [st.party[i], st.party[i - 1]]; onChange?.(); draw(); };
      const dn = h('button', 'mini', '▼'); dn.disabled = i === st.party.length - 1;
      dn.onclick = (e) => { e.stopPropagation(); sfx('click'); [st.party[i + 1], st.party[i]] = [st.party[i], st.party[i + 1]]; onChange?.(); draw(); };
      order.append(up, dn);
      const r = monRow(m, order);
      if (i < 3) r.classList.add('front');
      r.onclick = () => { sfx('click'); sel = m; void sel; monDetail(m, { actions: useActions(st, m, draw) }); };
      p.body.append(r);
    });
  };
  draw();
  return p;
}
function useActions(st, m, redraw) {
  const acts = [];
  for (const k of ['herb', 'elixir', 'revive', 'dew']) {
    if (!(st.items[k] > 0)) continue;
    acts.push([`${N(ITEMS[k])} ×${st.items[k]}`, (panel) => {
      if (G.useItemOn(st, k, m)) { sfx('heal'); toast(T('useItem', N(ITEMS[k]), N(MON[m.id]))); panel.close(); redraw(); monDetail(m, { actions: useActions(st, m, redraw) }); }
      else { sfx('error'); toast(T('noEffect')); }
    }, 'ghost']);
  }
  return acts;
}

// ---- ranch: move monsters between party and ranch ----
export function ranchPanel(st, onChange) {
  const p = openPanel(T('ranch'), { wide: true });
  const draw = () => {
    p.body.replaceChildren(h('p', 'note', T('ranchHint')));
    const cols = h('div', 'cols');
    const a = h('div', 'col'), b = h('div', 'col');
    a.append(h('h3', null, `${T('inParty')} ${st.party.length}/${PARTY_MAX}`));
    b.append(h('h3', null, `${T('inRanch')} ${st.box.length}`));
    st.party.forEach((m) => {
      const r = monRow(m, h('span', 'arrow', '→'));
      r.onclick = () => {
        if (st.party.length <= 1 || !st.party.some((x) => x !== m && x.hp > 0)) { sfx('error'); toast(T('partyMin')); return; }
        sfx('click'); st.party = st.party.filter((x) => x !== m); st.box.unshift(m); onChange?.(); draw();
      };
      a.append(r);
    });
    if (!st.box.length) b.append(h('p', 'note', T('empty')));
    st.box.forEach((m) => {
      const r = monRow(m, h('span', 'arrow', '←'));
      r.onclick = () => {
        if (st.party.length >= PARTY_MAX) { sfx('error'); toast(T('partyFull')); return; }
        sfx('click'); st.box = st.box.filter((x) => x !== m); st.party.push(m); onChange?.(); draw();
      };
      b.append(r);
    });
    cols.append(a, b); p.body.append(cols);
  };
  draw();
  return p;
}

// ---- monster book ----
export function bookPanel(st) {
  const c = G.bookCount(st);
  const p = openPanel(`${T('book')}  ${T('caughtN')} ${c.caught} · ${T('seen')} ${c.seen} / ${c.total}`, { wide: true, cls: 'book' });
  let filter = 'all';
  const tabs = h('div', 'tabs');
  for (const f of ['all', ...ELEMENTS]) {
    const b = h('button', 'tab' + (f === filter ? ' on' : ''), f === 'all' ? T('all') : EL[f].zh + (getLang() === 'en' ? ' ' + EL[f].en : ''));
    if (f !== 'all') b.style.setProperty('--c', EL[f].color);
    b.onclick = () => { sfx('click'); filter = f; tabs.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b)); draw(); };
    tabs.append(b);
  }
  const grid = h('div', 'bgrid');
  p.body.append(tabs, grid);
  const draw = () => {
    grid.replaceChildren();
    for (const m of LIST) {
      if (filter !== 'all' && m.element !== filter) continue;
      const seen = st.seen.includes(m.id), caught = st.caught.includes(m.id);
      const t = h('button', 'btile' + (caught ? ' caught' : seen ? ' seen' : ' unseen'));
      t.append(h('span', 'no', String(m.no).padStart(3, '0')));
      t.append(img(m.id));
      t.append(h('span', 'bn', seen ? N(m) : T('unknown')));
      if (caught) t.append(h('span', 'star', '●'));
      t.onclick = () => { sfx('click'); bookDetail(st, m); };
      grid.append(t);
    }
  };
  draw();
  return p;
}
function bookDetail(st, m) {
  const seen = st.seen.includes(m.id), caught = st.caught.includes(m.id);
  const p = openPanel(seen ? `No.${String(m.no).padStart(3, '0')}  ${N(m)}` : `No.${String(m.no).padStart(3, '0')}  ${T('unknown')}`, { cls: 'detail' });
  const top = h('div', 'dtop');
  const im = img(m.id, 'big' + (seen ? '' : ' shadow'));
  top.append(im);
  const info = h('div', 'dinfo');
  if (seen) {
    info.append(h('div', 'names', `${m.zh}　${m.en}`));
    const tags = h('div', 'tags');
    tags.append(elDot(m.element), h('span', 'tag', N(EL[m.element])), h('span', 'tag', N(FAM[m.family])), rarityTag(m));
    info.append(tags);
    info.append(h('p', 'about', N({ zh: m.about[0], en: m.about[1] })));
    const tbl = h('div', 'stats');
    for (const k of STATS) { const row = h('div', 'srow'); row.append(h('span', null, T('stat_' + k))); const bar = h('div', 'sbar'), i = h('i'); i.style.width = Math.min(100, m.base[k] / 1.6) + '%'; bar.append(i); row.append(bar, h('b', null, m.base[k])); tbl.append(row); }
    info.append(tbl);
  } else {
    info.append(h('p', 'about', '？？？'));
    info.append(h('div', 'tags')); info.lastChild.append(elDot(m.element), h('span', 'tag', N(EL[m.element])));
  }
  // where to find it
  const where = REGIONS.filter((r) => [0, 0.5, 1].some((d) => spawnTable(r.el, d).some(([id]) => id === m.id))).map((r) => N(r));
  const how = h('p', 'how');
  how.textContent = `${T('obtained')}: ${where.length ? T('wildIn', where.join('、')) + ' / ' : ''}${T('byFusion')}`;
  if (m.lord && !st.beaten.includes(m.id)) how.textContent += ` (${T('sealedBoss')})`;
  info.append(how);
  if (caught) info.append(h('p', 'caughtmark', '● ' + T('caughtN')));
  top.append(info);
  p.body.append(top);
}

// ---- bag ----
export function bagPanel(st, onChange) {
  const p = openPanel(T('bag'));
  const draw = () => {
    p.body.replaceChildren(h('p', 'money', `${T('gold')}: ${st.money}`));
    for (const k of SHOP_ORDER) {
      const n = st.items[k] || 0; if (!n) continue;
      const it = ITEMS[k], r = h('div', 'irow');
      r.append(h('b', null, `${N(it)} ×${n}`), h('small', null, N({ zh: it.about[0], en: it.about[1] })));
      if (it.kind !== 'capture') {
        const b = h('button', 'mini wide', T('confirm'));
        b.textContent = '▶'; b.title = T('useOn');
        b.onclick = () => { sfx('click'); pickMon(st, T('useOn'), (m) => { if (G.useItemOn(st, k, m)) { sfx('heal'); toast(T('useItem', N(it), N(MON[m.id]))); onChange?.(); draw(); return true; } sfx('error'); toast(T('noEffect')); return false; }); };
        r.append(b);
      }
      p.body.append(r);
    }
  };
  draw();
  return p;
}
function pickMon(st, title, fn, list = st.party) {
  const p = openPanel(title);
  for (const m of list) { const r = monRow(m); r.onclick = () => { if (fn(m)) p.close(); }; p.body.append(r); }
  return p;
}

// ---- shop ----
export function shopPanel(st, onChange) {
  const p = openPanel(T('shop'));
  const draw = () => {
    p.body.replaceChildren(h('p', 'note', T('shopTalk')), h('p', 'money', `${T('gold')}: ${st.money}`));
    for (const k of SHOP_ORDER) {
      const it = ITEMS[k], r = h('div', 'irow');
      const t = h('div', 'itxt');
      t.append(h('b', null, N(it)), h('small', null, N({ zh: it.about[0], en: it.about[1] }) + '  ·  ' + T('have', st.items[k] || 0)));
      r.append(t);
      for (const n of [1, 5]) {
        const b = h('button', 'buy', `×${n}  ${it.price * n}`);
        b.disabled = st.money < it.price * n;
        b.onclick = () => { if (G.buy(st, k, n)) { sfx('buy'); toast(T('bought', N(it) + ' ×' + n)); onChange?.(); draw(); } else { sfx('error'); toast(T('notEnough')); } };
        r.append(b);
      }
      p.body.append(r);
    }
  };
  draw();
  return p;
}

// ---- fusion altar ----
export function fusionPanel(st, onChange, onFused) {
  const p = openPanel(T('fusionTitle'), { wide: true, cls: 'fusion' });
  let main = null, partner = null;
  const all = () => [...st.party, ...st.box];
  const draw = () => {
    p.body.replaceChildren();
    if (all().length < 2) { p.body.append(h('p', 'note', T('fusionNeedTwo'))); return; }
    const top = h('div', 'fuse');
    const slot = (m, label, which) => {
      const s = h('button', 'fslot' + (m ? ' set' : ''));
      s.append(h('small', null, label));
      if (m) { s.append(img(m.id)); s.append(h('b', null, `${N(MON[m.id])} Lv${m.lv}`)); const tg = h('div', 'tags'); tg.append(elDot(MON[m.id].element), h('span', 'tag', N(FAM[MON[m.id].family]))); s.append(tg); }
      else s.append(h('div', 'plus', '＋'));
      s.onclick = () => { sfx('click'); choose(which); };
      return s;
    };
    top.append(slot(main, T('fusionMain'), 'main'), h('div', 'fop', '＋'), slot(partner, T('fusionPartner'), 'partner'), h('div', 'fop', '＝'));
    const res = h('div', 'fslot fres');
    let pv = null;
    if (main && partner) {
      pv = G.previewFusion(st, main, partner);
      const meta = MON[pv.id];
      res.append(h('small', null, T('fusionResult')));
      const known = st.seen.includes(pv.id);
      res.append(img(pv.id, known ? '' : 'shadow'));
      res.append(h('b', null, `${known ? N(meta) : T('unknown')} Lv${pv.lv}`));
      const tg = h('div', 'tags'); tg.append(elDot(meta.element), h('span', 'tag', N(FAM[meta.family]))); res.append(tg);
      res.append(h('div', 'rule ' + pv.rule, T('rule_' + pv.rule)));
    } else res.append(h('small', null, T('fusionPick')));
    top.append(res);
    p.body.append(top);
    const row = h('div', 'drow');
    const sw = h('button', 'big ghost', '⇄ ' + T('fusionSwap'));
    sw.disabled = !(main && partner);
    sw.onclick = () => { sfx('click'); [main, partner] = [partner, main]; draw(); };
    const go = h('button', 'big', pv ? `${T('fusionGo')}  (${pv.cost})` : T('fusionGo'));
    go.disabled = !pv || st.money < pv.cost;
    go.onclick = async () => {
      const left = st.party.filter((m) => m !== main && m !== partner);
      void left;
      const ok = await dialog(T('fusion'), `${T('fusionNeed')}\n${T('fusionCost', pv.cost)}`, [T('fusionGo'), T('cancel')]);
      if (ok !== 0) return;
      const r = G.doFusion(st, main, partner);
      if (!r) { sfx('error'); toast(T('notEnough')); return; }
      sfx('fusion');
      main = partner = null;
      onChange?.();
      await fusionFlash(r.mon.id);
      onFused?.(r);
      draw();
      monDetail(r.mon);
      toast(T('fusionDone', N(MON[r.mon.id])) + (r.fresh ? '  ★ ' + T('newBook') : ''), 3200);
    };
    row.append(sw, go);
    p.body.append(row, h('p', 'note', `${T('gold')}: ${st.money}`));
    const rules = h('details', 'rules');
    rules.append(h('summary', null, T('helpFusion')), h('p', 'pre', T('fusionRules')));
    p.body.append(rules);
  };
  const choose = (which) => {
    const pp = openPanel(which === 'main' ? T('fusionMain') : T('fusionPartner'));
    for (const m of all()) {
      if (m === (which === 'main' ? partner : main)) continue;
      const tag = h('span', 'where', st.party.includes(m) ? T('inParty') : T('inRanch'));
      // show what this pick would make
      const other = which === 'main' ? partner : main;
      if (other) {
        const r = G.previewFusion(st, which === 'main' ? m : other, which === 'main' ? other : m);
        tag.textContent += ' → ' + (st.seen.includes(r.id) ? N(MON[r.id]) : T('unknown'));
      }
      const r = monRow(m, tag);
      r.onclick = () => { sfx('click'); if (which === 'main') main = m; else partner = m; pp.close(); draw(); };
      pp.body.append(r);
    }
  };
  draw();
  return p;
}
function fusionFlash(id) {
  return new Promise((resolve) => {
    const f = h('div', 'flash');
    const i = img(id); f.append(i);
    layer().append(f);
    setTimeout(() => { f.classList.add('show'); }, 30);
    setTimeout(() => { f.remove(); resolve(); }, 1700);
  });
}

// ---- saves ----
export function savePanel(st, mode, onLoad) {   // mode: 'save' | 'load'
  const p = openPanel(mode === 'save' ? T('save') : T('load'));
  const draw = () => {
    p.body.replaceChildren();
    for (const k of G.SLOTS) {
      if (mode === 'save' && k === 'auto') continue;
      const info = G.slotInfo(k);
      const r = h('div', 'irow slot');
      const t = h('div', 'itxt');
      t.append(h('b', null, k === 'auto' ? T('autosave') : T('slot', k)));
      t.append(h('small', null, info ? `${info.name} · Lv${info.lv} · ${T('shards')} ${info.shards}/6 · ${T('book')} ${info.caught} · ${G.fmtTime(info.time)} · ${new Date(info.saved).toLocaleString()}` : T('emptySlot')));
      r.append(t);
      const b = h('button', 'buy', mode === 'save' ? T('saveHere') : T('loadThis'));
      b.disabled = mode === 'load' && !info;
      b.onclick = async () => {
        sfx('click');
        if (mode === 'save') {
          if (info && (await dialog(null, T('overwrite'), [T('yes'), T('no')])) !== 0) return;
          if (G.saveTo(k, st)) { toast(T('saved')); draw(); } else toast(T('storageFail'));
        } else { const s = G.loadFrom(k); if (s) { closeAll(); onLoad(s); } }
      };
      r.append(b);
      p.body.append(r);
    }
  };
  draw();
  return p;
}

// ---- help: element chart, controls, taming, fusion ----
export function chartTable() {
  const t = h('table', 'chart');
  const head = h('tr'); head.append(h('th', null, getLang() === 'zh' ? '攻＼守' : 'Atk \\ Def'));
  for (const d of ELEMENTS) { const th = h('th'); th.append(elDot(d)); head.append(th); }
  t.append(head);
  for (const a of ELEMENTS) {
    const tr = h('tr'); const th = h('th'); th.append(elDot(a)); tr.append(th);
    for (const d of ELEMENTS) {
      const m = elementMult(a, d), td = h('td', m > 1 ? 'up' : m < 1 ? 'down' : '', m > 1 ? '×1.5' : m < 1 ? '×0.67' : '');
      tr.append(td);
    }
    t.append(tr);
  }
  return t;
}
export function chartList() {
  const ul = h('div', 'beats');
  for (const a of ELEMENTS) {
    const row = h('div', 'brow'); row.append(elDot(a), h('span', null, ' → '));
    for (const d of BEATS[a]) row.append(elDot(d));
    ul.append(row);
  }
  return ul;
}
export function helpPanel(tab = 'chart') {
  const p = openPanel(T('help'), { wide: true });
  const tabs = h('div', 'tabs'), body = h('div');
  const pages = {
    chart: () => { body.replaceChildren(h('p', null, T('chartCycle')), chartTable(), h('p', 'note', T('chartNote'))); },
    controls: () => { body.replaceChildren(h('p', null, T('ctlKeys')), h('p', null, T('ctlTouch')), h('p', null, T('ctlBattle'))); },
    tame: () => { body.replaceChildren(h('p', null, T('tameNote')), statusList()); },
    fusion: () => { body.replaceChildren(h('p', 'pre', T('fusionRules'))); },
  };
  for (const [k, label] of [['chart', T('helpChart')], ['controls', T('helpControls')], ['tame', T('helpTame')], ['fusion', T('helpFusion')]]) {
    const b = h('button', 'tab' + (k === tab ? ' on' : ''), label);
    b.onclick = () => { sfx('click'); tabs.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b)); pages[k](); };
    tabs.append(b);
  }
  p.body.append(tabs, body);
  pages[tab]();
  return p;
}
function statusList() {
  const d = h('div', 'sts');
  const txt = {
    burn: ['每回合受傷，物理攻擊變弱。', 'Hurts every turn and weakens physical attacks.'],
    poison: ['每回合受到較多傷害。', 'Hurts more every turn.'],
    sleep: ['睡一到三回合，被打可能醒來。', 'Sleeps one to three turns; a hit may wake it.'],
    stun: ['下一次行動會失去。', 'Loses its next action.'],
  };
  for (const k of Object.keys(STATUS)) d.append(h('p', null, `${STATUS[k].icon} ${N(STATUS[k])}：${N({ zh: txt[k][0], en: txt[k][1] })}`));
  return d;
}

// ---- settings ----
export function settingsPanel({ lang, sound, music, onLang, onSound, onMusic }) {
  const p = openPanel(T('settings'));
  const row = (label, val, fn) => {
    const r = h('div', 'irow'); r.append(h('b', null, label));
    const b = h('button', 'buy', val()); b.onclick = () => { sfx('click'); fn(); b.textContent = val(); };
    r.append(b); p.body.append(r);
  };
  row('語言 Language', () => (lang() === 'zh' ? '中文' : 'English'), onLang);
  row(T('sound'), () => (sound() ? T('on') : T('off')), onSound);
  row(T('music'), () => (music() ? T('on') : T('off')), onMusic);
  return p;
}
export { STATS, statsOf };
