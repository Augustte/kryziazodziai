import { picOf, LETTERS, parse, wordAt, isFull, isSolved, progress, rev, snap, update } from './engine.js';

const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg');
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'on') for (const [n, f] of Object.entries(v)) e.addEventListener(n, f);
    else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  }
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
};
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Nepavyko išsaugoti eigos'); } };
const getJSON = async u => { const r = await fetch(u); if (!r.ok) throw new Error(u); return r.json(); };
let toastT;
const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => (t.className = ''), 2600); };

// Eiga susieta su tinkleliu. Kas nutinka jį ar klausimus pakeitus, sprendžia catchUp ir nustatymas „kz-upd“.
const stateKey = z => `kz:${z.id}:${z.cells.map(c => c ?? '.').join('')}`;
// Teminis vadinamas temos vardu, kiti – „Mini Nr. 3“.
const nameOf = z => z.theme?.title ?? z.title;
const blank = () => ({ v: {}, bad: {}, shown: {}, ok: {}, done: false });
// Atskleistos ir patikrintos teisingos raidės užrakintos: jų nei ištrinsi, nei perrašysi.
const locked = i => st.shown[i] || st.ok[i];
const clueNode = k => el('span', { className: k.play ? 'play' : '' }, k.play ? '✱ ' : '', k.play ? el('em', {}, k.text) : k.text);

let z, st, cur, dir, ui = {};

/* ---------- Atnaujinti kryžiažodžiai ---------- */
const seenKey = id => `kz-seen:${id}`, chgKey = id => `kz-chg:${id}`, letters = s => Object.keys(s?.v ?? {}).length;
const states = id => Object.keys(localStorage).filter(k => k.startsWith(`kz:${id}:`) && letters(load(k, null)));
const stale = p => { const s = load(seenKey(p.id), null); return s ? s.rev !== p.rev : states(p.id).length > 0; };
const updMode = () => { const m = load('kz-upd', 'clear'); return ['clear', 'changed', 'keep'].includes(m) ? m : 'clear'; };
// Jei kryžiažodis nuo paskutinio karto pasikeitė, perkelia eigą pagal nustatymą ir įsimena, kurie klausimai nauji.
function catchUp(z) {
  const id = z.id, now = stateKey(z);
  let old = load(seenKey(id), null);
  if (old?.rev === rev(z)) return;
  const mine = load(now, null), was = load(chgKey(id), null);
  if (!old) {
    // Iki šio nustatymo klausimai nebuvo įsimenami, bet senas tinklelis įrašytas eigos rakte.
    const all = states(id);
    if (!all.length) return;
    const weigh = k => { const s = load(k, null); return (s.done ? 1e6 : 0) + letters(s); };
    const g = all.sort((a, b) => weigh(b) - weigh(a))[0].slice(`kz:${id}:`.length), side = Math.sqrt([...g].length);
    old = { g, w: [...g].length === z.w * z.h ? z.w : side };
    if (letters(mine) || !Number.isInteger(old.w)) return save(seenKey(id), snap(z));
  }
  const from = `kz:${id}:${old.g}`, s = { ...blank(), ...load(from, {}) };
  if ((from !== now && letters(mine)) || (!letters(s) && !was)) return save(seenKey(id), snap(z));
  const { st, list } = update(z, old, s, updMode());
  // Dar neperžiūrėti ankstesni pakeitimai lieka sąraše, jei tie klausimai tebėra.
  const earlier = was && !was.seen ? was.list.flatMap(c => { const k = z.words.find(k => k.text === c.text); return k && !list.some(n => n.key === k.key) ? [{ ...c, key: k.key }] : []; }) : [];
  save(now, st); save(seenKey(id), snap(z));
  if (list.length || earlier.length) save(chgKey(id), { list: [...list, ...earlier], done: s.done || !!was?.done, seen: false });
}
function changes() {
  const c = load(chgKey(z.id), null);
  if (!c) return;
  save(chgKey(z.id), { ...c, seen: true });
  const n = c.list.length, close = f => () => { f(); dlg.close(); };
  // Likusius žodžius galima įrašyti neliečiant to, kas jau spręsta iš naujo.
  const same = () => { for (const k of z.words) if (!c.list.some(x => x.key === k.key)) for (const i of k.cells) if (!st.v[i] && !z.words.some(w => w.cells.includes(i) && c.list.some(x => x.key === w.key))) st.v[i] = z.cells[i]; finish(); };
  const all = () => { z.cells.forEach((ch, i) => { if (ch) st.v[i] = ch; }); st.bad = {}; st.done = true; keep(); };
  const note = st.done ? 'Kryžiažodis liko išspręstas.' : !c.done ? 'Tavo raidės nepasikeitusiuose žodžiuose liko.' : letters(st) ? 'Ištrinti tik pakeisti žodžiai.' : 'Kryžiažodį gali spręsti iš naujo.';
  show('Kas pasikeitė', el('p', {}, `Pakeista klausimų: ${n} iš ${z.words.length}. ${note} Pakeisti klausimai pažymėti tašku.`),
    el('div', { className: 'rows changed' }, ...c.list.map(x => { const k = z.words.find(k => k.key === x.key); return k && el('button', { type: 'button', on: { click: close(() => go(k)) } },
      el('span', {}, el('b', {}, `${k.n} ${k.dir === 'H' ? '→' : '↓'} `, clueNode(k)), el('small', {}, x.was ? `Buvo: ${x.was}` : 'Naujas žodis'))); }).filter(Boolean)),
    el('button', { type: 'button', className: 'primary', on: { click: () => dlg.close() } }, st.done ? 'Gerai' : 'Spręsti'),
    c.done && !letters(st) && n < z.words.length && el('button', { type: 'button', className: 'second', on: { click: close(same) } }, 'Įrašyti nepasikeitusius žodžius'),
    c.done && !st.done && el('button', { type: 'button', className: 'second', on: { click: close(all) } }, 'Palikti kaip išspręstą'));
}
const updSetting = () => el('div', { className: 'rows', role: 'radiogroup', 'aria-label': 'Kai išspręstas kryžiažodis atnaujinamas' }, ...[
  ['clear', 'Pradėti iš naujo', 'Ištrina visas raides ir parodo, kas pasikeitė'],
  ['changed', 'Ištrinti tik pakeistus žodžius', 'Kiti žodžiai lieka įrašyti'],
  ['keep', 'Palikti išspręstą', 'Įrašo ir naujus atsakymus'],
].map(([m, t, d]) => el('label', {}, el('span', {}, el('b', {}, t), el('small', {}, d)), el('input', { type: 'radio', name: 'upd', checked: updMode() === m, on: { change: () => save('kz-upd', m) } }))));

/* ---------- Sąrašas ---------- */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (!z) home(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function installCard() {
  if (standalone() || self !== top) return null;
  if (installEvt) return el('section', { className: 'install' }, el('h2', {}, 'Įsirašyk kaip appsą'),
    el('button', { className: 'primary', on: { click: async () => { installEvt.prompt(); await installEvt.userChoice; installEvt = null; home(); } } }, 'Įsirašyti'));
  if (isIOS()) return el('section', { className: 'install' }, el('h2', {}, 'Įsirašyk kaip appsą'),
    el('ol', {}, el('li', {}, 'Atidaryk šį puslapį per Safari.'),
      el('li', {}, 'Paspausk „Bendrinti“ (kvadratas su rodykle). Jei nematai, pirma paspausk „···“.'),
      el('li', {}, 'Pasirink „Pridėti prie pradžios ekrano“ ir patvirtink.')));
  return null;
}

async function home() {
  z = null; ui = {};
  let list;
  try { list = await getJSON('puzzles/index.json'); }
  catch { app.replaceChildren(el('p', { className: 'fail' }, 'Nepavyko įkelti kryžiažodžių. Prisijunk prie interneto ir atidaryk iš naujo.')); return; }
  await Promise.all(list.filter(stale).map(p => getJSON(`puzzles/${p.id}.json`).then(j => catchUp(parse(j))).catch(() => {})));
  if (location.hash.length > 1) return;
  const items = list.map(p => {
    const cells = p.grid.flatMap(r => [...r].map(ch => (ch === '.' ? null : ch)));
    const q = { ...p, cells, w: [...p.grid[0]].length, h: p.grid.length, tint: p.tint ?? {}, pic: picOf(p.pic, [...p.grid[0]].length) };
    const s = { ...blank(), ...load(stateKey(q), {}) }, pr = progress(q, s.v);
    const upd = load(chgKey(p.id), null)?.seen === false;
    return { q, s, pr, upd, begun: pr > 0 && !s.done, note: s.done ? 'Išspręstas' : pr ? `Užpildyta ${pr}\u00a0%` : 'Dar nepradėtas', go: s.done ? 'Peržiūrėti' : pr ? 'Tęsti' : 'Spręsti' };
  });
  if (!items.length) { app.replaceChildren(el('p', { className: 'fail' }, 'Kryžiažodžių dar nėra.')); return; }
  const name = x => x.q.theme ?? x.q.title, size = x => x.q.title.split(' ')[0];
  const card = x => el('a', { className: `card ${tone(x.q)}${x.s.done ? ' solved' : ''}`, href: `#${x.q.id}`, 'aria-label': `${name(x)}, ${x.q.title}, ${x.note}${x.upd ? ', atnaujintas' : ''}` },
    el('div', { className: 'pic' }, thumb(x)), el('strong', {}, name(x)), x.q.theme && el('span', {}, size(x)), x.upd && el('span', { className: 'upd' }, 'Atnaujintas'), x.s.done && el('i', { className: 'tick' }, '✓'));
  // Viršuje – pradėtas, o jei tokio nėra, naujausias neišspręstas.
  const top = items.find(x => x.begun) ?? items.find(x => !x.s.done) ?? items[0], solved = items.filter(x => x.s.done).length;
  // Kiekvienas kryžiažodis tik viename skyriuje: su tema – prie teminių, kiti – pagal dydį.
  const groups = [...['Mini', 'Midi', 'Maxi'].map(t => [t, `c-${t.toLowerCase()}`, x => !x.q.theme && size(x) === t]), ['Teminiai', 'c-theme', x => !!x.q.theme]];
  const kinds = { Neišspręsti: x => !x.s.done, Išspręsti: x => x.s.done, Visi: () => true };
  const nav = el('div', { className: 'tabs', role: 'group', 'aria-label': 'Rodyti' }), out = el('div', { className: 'groups' });
  const fill = () => {
    const now = items.filter(kinds[filter]);
    for (const b of nav.children) b.setAttribute('aria-pressed', b.dataset.k === filter);
    out.replaceChildren(...groups.map(([t, c, f]) => [t, c, now.filter(f)]).filter(([, , l]) => l.length).map(([t, c, l]) => {
      const row = el('div', { className: `shelf${opened.has(t) ? ' all' : ''}` }, ...l.map(card));
      const more = el('button', { type: 'button', className: 'more', on: { click: () => { opened.has(t) ? opened.delete(t) : opened.add(t); fill(); } } }, opened.has(t) ? 'Suskleisti' : 'Rodyti visus');
      return el('section', { className: c }, el('div', { className: 'head' }, el('h2', {}, t, el('small', {}, l.length)), more), row);
    }));
    if (!now.length) out.replaceChildren(el('p', {}, filter === 'Išspręsti' ? 'Čia atsiras išspręsti kryžiažodžiai.' : 'Viską išsprendei! Seni kryžiažodžiai yra skiltyje „Išspręsti“.'));
    // Mygtukas reikalingas tik tada, kai eilutė netelpa.
    for (const r of out.querySelectorAll('.shelf:not(.all)')) r.parentNode.querySelector('.more').hidden = r.scrollWidth <= r.clientWidth + 1;
  };
  nav.append(...Object.keys(kinds).map(k => el('button', { type: 'button', on: { click: () => { filter = k; save('kz-filter', k); fill(); } } }, k, el('small', {}, items.filter(kinds[k]).length))));
  for (const b of nav.children) b.dataset.k = b.firstChild.textContent;
  paint(tone(top.q), true);
  app.replaceChildren(el('div', { className: 'home' },
    el('div', { className: `hero ${tone(top.q)}` }, el('div', { className: 'wrap' }, el('h1', {}, 'Kryžiažodžiai'),
      items.length > 60 ? el('p', { className: 'tally' }, `Išspręsta ${solved} iš ${items.length}`)
        : el('div', { className: 'tally', role: 'img', 'aria-label': `Išspręsta ${solved} iš ${items.length}` }, ...items.map((x, i) => el('i', { className: i < solved ? 'on' : '' }))),
      el('a', { className: 'big', href: `#${top.q.id}` }, el('div', { className: 'info' }, el('strong', {}, name(top)), el('span', {}, [top.q.theme && top.q.title, top.begun ? `${top.pr}\u00a0%` : top.note].filter(Boolean).join(', ')), el('span', { className: 'cta' }, top.go)), el('div', { className: 'pic' }, thumb(top))))),
    el('div', { className: 'wrap body' }, installCard(), nav, out, el('div', { className: 'foot' }, el('button', { type: 'button', on: { click: settings } }, 'Nustatymai'), el('button', { type: 'button', on: { click: () => share() } }, 'Pasidalinti'))),
    (ui.send = el('button', { type: 'button', className: 'primary bubble', on: { click: sendAll } }))));
  fill(); bubble();
}
const opened = new Set();
let filter = load('kz-filter', 'Neišspręsti');
if (!['Neišspręsti', 'Išspręsti', 'Visi'].includes(filter)) filter = 'Neišspręsti';
// Mini, Midi ir Maxi – giminingos spalvos nuo žydros iki žalios, teminiai skirtingų violetinių atspalvių.
const tone = p => { const art = p.art ?? p.theme?.art; return p.theme ? `c-theme${art ? ` art-${art}` : ''}` : `c-${p.title.split(' ')[0].toLowerCase()}`; };

// iPhone įrašyto appso ikona pati neatsinaujina, o naujai įrašytas pradeda tuščias, todėl eigą galima persikelti tekstu.
function transfer() {
  const area = el('textarea', { rows: 4, placeholder: 'Įklijuok eigą čia', 'aria-label': 'Eiga' });
  const mine = () => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => /^kz(-fb|-seen|-chg)?:/.test(k)).map(k => [k, load(k, null)])));
  const filled = s => (s?.done ? 1e6 : 0) + Object.keys(s?.v ?? s ?? {}).length;
  show('Perkelti eigą', el('p', {}, 'Sename appse nukopijuok, naujame įklijuok. Raidės, kurių naujame daugiau, lieka.'),
    el('button', { type: 'button', className: 'primary', on: { click: async () => { try { await navigator.clipboard.writeText(mine()); toast('Eiga nukopijuota'); } catch { area.value = mine(); area.select(); } } } }, 'Kopijuoti eigą'),
    area, el('button', { type: 'button', className: 'second', on: { click: () => {
      let data; try { data = JSON.parse(area.value); } catch { /* žemiau */ }
      const list = data && typeof data === 'object' ? Object.entries(data).filter(([k, v]) => /^kz(-fb|-seen|-chg)?:/.test(k) && v && typeof v === 'object') : [];
      if (!list.length) return toast('Tai ne nukopijuota eiga');
      for (const [k, v] of list) if (/^kz-(seen|chg):/.test(k) ? !load(k, null) : filled(v) > filled(load(k, null))) save(k, v);
      dlg.close(); home(); toast('Eiga perkelta');
    } } }, 'Įkelti įklijuotą eigą'));
}
// Miniatiūra rodo tikrą tinklelį ir jau įrašytas raides.
function thumb({ q, s }) {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${q.w * 10} ${q.h * 10}`); svg.setAttribute('aria-hidden', 'true');
  const add = (tag, at, text) => { const n = document.createElementNS(ns, tag); for (const k in at) n.setAttribute(k, at[k]); if (text) n.textContent = text; svg.append(n); };
  q.cells.forEach((ch, i) => {
    const x = i % q.w * 10, y = Math.floor(i / q.w) * 10, v = s.v[i];
    if (ch === null) { if (q.pic?.has(i)) add('rect', { x: x - .4, y: y - .4, width: 10.8, height: 10.8, class: 'pic-on' }); return; }
    add('rect', { x: x + .4, y: y + .4, width: 9.2, height: 9.2, rx: 1.1, class: (s.done || q.show) && q.tint[i] ? `t-${q.tint[i]}` : v ? 'has' : '' });
    if (v) add('text', { x: x + 5, y: y + 7.7, 'text-anchor': 'middle' }, v);
  });
  return svg;
}
// Statuso juostos spalva sutampa su viršutiniu lauku.
const paint = (cls, isHome) => {
  document.body.className = `${isHome ? '' : 'solving '}${cls}`;
  const field = getComputedStyle(document.body).getPropertyValue('--field').trim();
  edge();
  document.querySelectorAll('meta[name=theme-color]').forEach(m => (m.content = field));
};
// Už krašto matomas <html> ir <body> fonas (iPhone ima <body>, žr. style.css): pradžios puslapyje jis tokios spalvos kaip viršutinis laukas.
const edge = () => { document.documentElement.style.background = document.body.classList.contains('solving') ? 'var(--bg)' : getComputedStyle(document.body).getPropertyValue('--field'); };

/* ---------- Sprendimas ---------- */
async function open(id) {
  try { z = parse(await getJSON(`puzzles/${id}.json`)); }
  catch { location.hash = ''; toast('Nepavyko atidaryti kryžiažodžio'); return; }
  catchUp(z);
  st = { ...blank(), ...load(stateKey(z), {}) };
  const chg = load(chgKey(z.id), null);
  ui.chg = new Set(chg?.list.map(c => c.key));
  const first = z.words[0];
  dir = first.dir; cur = first.cells.find(i => !st.v[i]) ?? first.cells[0];
  paint(tone(z));
  ui.cells = {};
  const grid = el('div', { className: 'grid', role: 'group', 'aria-label': 'Tinklelis' });
  grid.style.setProperty('--w', z.w); grid.style.setProperty('--h', z.h);
  z.cells.forEach((ch, i) => {
    if (ch === null) return grid.append(el('span', { className: z.pic.has(i) ? 'void pic-on' : 'void' }));
    const b = el('button', { type: 'button', className: 'cell', on: { click: () => tap(i) } },
      el('small', {}, z.numbers[i] ?? ''), el('b', {}));
    ui.cells[i] = b; grid.append(b);
  });
  ui.clue = el('button', { type: 'button', className: 'cluetext', on: { click: () => tap(cur) } });
  const bar = el('div', { className: 'cluebar' },
    el('button', { type: 'button', 'aria-label': 'Ankstesnis klausimas', on: { click: () => step(-1) } }, '‹'), ui.clue,
    el('button', { type: 'button', 'aria-label': 'Kitas klausimas', on: { click: () => step(1) } }, '›'));
  ui.items = {};
  const lists = el('div', { className: 'lists' }, ...['H', 'V'].map(d => el('section', {},
    el('h2', {}, d === 'H' ? 'Horizontaliai' : 'Vertikaliai'),
    ...z.words.filter(k => k.dir === d).map(k => (ui.items[k.key] = el('button', { type: 'button', on: { click: () => go(k) } },
      el('b', {}, k.n), el('span', {}, dot(k), clueNode(k), ` (${k.cells.length})`, el('span', { className: 'inwhy' }, k.why))))))));
  const kb = el('div', { className: 'kb' }, ...['ĄČĘĖĮŠŲŪŽ', 'QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM⌫'].map(r => el('div', {}, ...[...r].map(k =>
    el('button', { type: 'button', className: k === '⌫' ? 'wide' : '', 'aria-label': k === '⌫' ? 'Ištrinti' : k, disabled: k !== '⌫' && !LETTERS.includes(k), on: { click: () => (k === '⌫' ? erase() : type(k)) } }, k)))));
  // Dideliame tinklelyje langeliai priartinti ir slenkami, o mygtukas parodo visą kryžiažodį.
  const large = z.w > 13, board = el('div', { className: `board${large ? ' large' : ''}` }, large ? (ui.pan = el('div', { className: 'pan' }, grid)) : grid, bar);
  if (large) {
    const zoom = el('button', { type: 'button', className: 'zoom', on: { click: () => { zoom.textContent = board.classList.toggle('whole') ? 'Priartinti' : 'Rodyti visą'; follow(true); } } }, 'Rodyti visą');
    board.append(zoom);
  } else ui.pan = null;
  app.replaceChildren(
    el('header', {}, (ui.back = el('a', { href: '#', 'aria-label': 'Grįžti į sąrašą' }, '‹ Sąrašas')), (ui.head = el('h1')),
      el('div', {}, (ui.why = el('button', { type: 'button', hidden: true, on: { click: explain } }, 'Faktai')), (ui.rate = el('button', { type: 'button', className: 'rate', on: { click: rate } }, 'Vertinti')), (ui.help = el('button', { type: 'button', on: { click: help } }, 'Pagalba')))),
    el('div', { className: 'play-area' }, board, lists, (ui.box = el('section', { className: 'ratebox', 'aria-label': 'Klausimo vertinimas' }))), kb, (ui.fact = el('section', { className: 'fact', 'aria-live': 'polite' })));
  ui.full = isFull(z, st.v);
  setRating(false);
  if (chg && !chg.seen) changes();
}
const dot = k => ui.chg.has(k.key) && el('i', { className: 'mark-new', role: 'img', 'aria-label': 'Pakeista' });

function draw() {
  const word = wordAt(z, cur, dir);
  for (const [i, b] of Object.entries(ui.cells)) {
    const n = +i, v = st.v[n] || '';
    b.lastChild.textContent = v;
    b.className = ['cell', word.cells.includes(n) && 'word', n === cur && 'cur', st.bad[n] && 'bad', st.shown[n] ? 'shown' : st.ok[n] && 'ok', (st.done || z.theme?.show) && z.tint[n] && `t-${z.tint[n]}`].filter(Boolean).join(' ');
    b.setAttribute('aria-label', `${Math.floor(n / z.w) + 1} eilutė, ${n % z.w + 1} stulpelis, ${v || 'tuščia'}${st.bad[n] ? ', klaida' : st.ok[n] ? ', patikrinta' : ''}`);
  }
  ui.why.hidden = !st.done || rating;
  // Išsprendus klaviatūros vietoje rodomas pasirinkto klausimo paaiškinimas, o plačiame ekrane – prie kiekvieno klausimo sąraše.
  app.classList.toggle('done', st.done);
  if (st.done) ui.fact.replaceChildren(...whyNodes(word));
  if (rating) rateBox(word);
  follow();
  ui.clue.replaceChildren(...[el('b', {}, `${word.n} ${word.dir === 'H' ? '→' : '↓'} `), dot(word), clueNode(word), ` (${word.cells.length})`].filter(Boolean));
  for (const k of z.words) {
    const b = ui.items[k.key], on = k === word;
    b.className = [on && 'on', k.cells.every(i => st.v[i]) && 'full'].filter(Boolean).join(' ');
    if (on && b.offsetParent) { const p = b.closest('.lists'), y = b.offsetTop - p.offsetTop; if (y < p.scrollTop || y + b.offsetHeight > p.scrollTop + p.clientHeight) p.scrollTop = y - 40; }
  }
}
// Slenka didelį tinklelį tik tada, kai pasirinktas langelis artėja prie krašto arba už jo.
function follow(center) {
  const p = ui.pan, c = p && ui.cells[cur];
  if (!c) return;
  const a = p.getBoundingClientRect(), b = c.getBoundingClientRect(), edge = b.width * 1.5;
  const by = (lo, hi, from, to) => (center || lo < from + edge || hi > to - edge ? (lo + hi - from - to) / 2 : 0);
  p.scrollLeft += by(b.left, b.right, a.left, a.right); p.scrollTop += by(b.top, b.bottom, a.top, a.bottom);
}
const keep = () => { save(stateKey(z), st); if (!load(seenKey(z.id), null)) save(seenKey(z.id), snap(z)); ui.full = isFull(z, st.v); draw(); };
const go = k => { dir = k.dir; cur = k.cells.find(i => !st.v[i]) ?? k.cells[0]; draw(); };
// Pagal nustatymą rodyklės peršoka užpildytus žodžius. Vertinant, išsprendus arba kai tuščių žodžių nebėra, sustoja ties kiekvienu.
const step = d => {
  const n = z.words.length, at = z.words.indexOf(wordAt(z, cur, dir));
  const order = z.words.map((_, j) => z.words[(at + d * (j + 1) + n * 2) % n]).slice(0, -1);
  go((load('kz-skip', false) && !rating && order.find(k => k.cells.some(i => !st.v[i]))) || order[0]);
};
const skipSetting = () => el('div', { className: 'rows' }, el('label', {}, el('span', {}, el('b', {}, 'Peršokti užpildytus žodžius'), el('small', {}, 'Rodyklės ‹ › sustoja tik ten, kur dar trūksta raidžių')),
  el('input', { type: 'checkbox', checked: load('kz-skip', false), on: { change: e => save('kz-skip', e.target.checked) } })));
function settings() {
  const row = (t, d, f) => el('button', { type: 'button', on: { click: f } }, el('span', {}, el('b', {}, t), el('small', {}, d)), el('i', { 'aria-hidden': 'true' }, '›')), n = unsent().length;
  show('Nustatymai', el('h3', {}, 'Sprendimas'), skipSetting(),
    el('h3', {}, 'Kai išspręstas kryžiažodis atnaujinamas'), updSetting(),
    el('h3', {}, 'Įvertinimai'), el('div', { className: 'rows' }, ...(n ? [row(`Siųsti naujus (${n})`, 'Visi dar neišsiųsti įvertinimai kartu', sendAll)] : []), row('Siųsti visus iš naujo', 'Jei „GitHub“ jų nepriėmė', resend)),
    el('h3', {}, 'Appsas'), el('div', { className: 'rows' }, row('Pasidalinti su kitais', 'Nuoroda veikia telefone, planšetėje ir kompiuteryje', () => share()), row('Perkelti eigą į kitą įrenginį', 'Išspręsti kryžiažodžiai ir įvertinimai', transfer)));
}
// Telefone atsidaro sistemos dalijimosi langas, o kur jo nėra, nuoroda nukopijuojama.
async function share(id = '', name = 'Kryžiažodžiai') {
  const url = `${location.origin}${location.pathname}${id && `#${id}`}`;
  if (navigator.share) { try { await navigator.share({ title: name, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('Nuoroda nukopijuota'); }
  catch { show('Pasidalinti', el('p', {}, 'Nukopijuok nuorodą:'), el('p', { className: 'url' }, url)); }
}
function tap(i) {
  const other = dir === 'H' ? 'V' : 'H';
  if ((i === cur && wordAt(z, i, other)) || !wordAt(z, i, dir)) dir = other;
  cur = i; draw();
}
function type(ch) {
  const word = wordAt(z, cur, dir), wasFull = word.cells.every(i => st.v[i]);
  if (!locked(cur)) { st.v[cur] = ch; delete st.bad[cur]; }
  const at = word.cells.indexOf(cur), rest = word.cells.slice(at + 1);
  const nextEmpty = rest.find(i => !st.v[i]) ?? word.cells.find(i => !st.v[i]);
  if (wasFull) cur = rest.find(i => !locked(i)) ?? cur;
  else if (nextEmpty !== undefined) cur = nextEmpty;
  else {
    const n = z.words.length, s = z.words.indexOf(word);
    for (let j = 1; j < n; j++) { const k = z.words[(s + j) % n], e = k.cells.find(i => !st.v[i]); if (e !== undefined) { dir = k.dir; cur = e; break; } }
  }
  finish();
}
function erase() {
  const k = wordAt(z, cur, dir), c = k.cells;
  if (!st.v[cur] || locked(cur)) {
    const back = c.slice(0, c.indexOf(cur)).reverse().find(i => !locked(i));
    // Žodžio pradžioje nebėra ką trinti: grįžta į ankstesnio žodžio paskutinę raidę, o ją ištrina tik kitas paspaudimas.
    if (back === undefined) { const p = z.words[z.words.indexOf(k) - 1]; if (p) { dir = p.dir; cur = p.cells.at(-1); draw(); } return; }
    cur = back;
  }
  delete st.v[cur]; delete st.bad[cur];
  st.done = false; keep();
}
function finish() {
  const before = st.done, had = ui.full; st.done = isSolved(z, st.v); keep();
  if (st.done && !before) win(); else if (!st.done && ui.full) had ? toast('Dar yra klaidų') : almost();
}
function move(dr, dc) {
  const d = dc ? 'H' : 'V';
  if (d !== dir && wordAt(z, cur, d)) { dir = d; return draw(); }
  let r = Math.floor(cur / z.w) + dr, c = cur % z.w + dc;
  for (; r >= 0 && c >= 0 && r < z.h && c < z.w; r += dr, c += dc) if (z.cells[r * z.w + c] !== null) {
    cur = r * z.w + c; if (!wordAt(z, cur, dir)) dir = dir === 'H' ? 'V' : 'H'; return draw();
  }
}
addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('keys'); }, true);
addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);
addEventListener('keydown', e => {
  if (!z || dlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest('input,textarea')) return;
  if (rating && !e.key.startsWith('Arrow')) { if (e.key === 'Escape') setRating(false); return; }
  const k = e.key.toUpperCase(), arrows = { ARROWUP: [-1, 0], ARROWDOWN: [1, 0], ARROWLEFT: [0, -1], ARROWRIGHT: [0, 1] };
  if (k.length === 1 && LETTERS.includes(k)) type(k);
  else if (k === 'BACKSPACE') erase();
  else if (arrows[k]) move(...arrows[k]);
  else if (k === ' ' && !e.target.closest('header,.lists,.kb')) tap(cur);
  else return;
  e.preventDefault();
});

/* ---------- Langai ---------- */
function show(title, ...body) {
  dlg.className = '';
  dlg.replaceChildren(el('div', { className: 'dlg-head' }, el('h2', { id: 'dlg-title' }, title),
    el('button', { type: 'button', on: { click: () => dlg.close() } }, 'Uždaryti')), ...body.filter(Boolean));
  if (!dlg.open) dlg.showModal();
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

function check(list) {
  const wrong = list.filter(i => st.v[i] && st.v[i] !== z.cells[i]);
  wrong.forEach(i => (st.bad[i] = 1));
  list.forEach(i => { if (st.v[i] === z.cells[i]) st.ok[i] = 1; }); keep(); dlg.close();
  toast(wrong.length ? `Neteisingų raidžių: ${wrong.length}` : list.some(i => st.v[i]) ? 'Klaidų nėra' : 'Dar nėra ką tikrinti');
}
function reveal(list) {
  list.forEach(i => { if (st.v[i] !== z.cells[i]) { st.v[i] = z.cells[i]; st.shown[i] = 1; delete st.bad[i]; } });
  dlg.close(); finish();
}
function help() {
  const all = Object.keys(ui.cells).map(Number), word = () => wordAt(z, cur, dir).cells;
  const b = (t, f) => el('button', { type: 'button', on: { click: f } }, t);
  let armed = false;
  const clear = b('Pradėti iš naujo', () => { if (!armed) { armed = true; clear.textContent = 'Tikrai ištrinti visas raides?'; return; } st = blank(); keep(); dlg.close(); });
  show('Pagalba', z.theme?.show && el('p', {}, `Spalvoti langeliai yra temos „${z.theme.title}“ užuomina.`), el('p', {}, '✱ ir pasviras tekstas reiškia žaismą: klausimo nereikia suprasti pažodžiui.'), el('p', {}, 'Patikrintos teisingos raidės tampa žalios ir užsirakina.'),
    el('div', { className: 'acts' }, b('Tikrinti žodį', () => check(word())), b('Tikrinti viską', () => check(all)),
      b('Atskleisti raidę', () => reveal([cur])), b('Atskleisti žodį', () => reveal(word())), b('Atskleisti viską', () => reveal(all)), clear, ui.chg.size > 0 && b('Kas pasikeitė', changes)), el('h3', {}, 'Nustatymai'), skipSetting());
}
const fbKey = () => `kz-fb:${z.id}`;
/* Vertinimas: po vieną klausimą, o kryžiažodis su apibrauktu žodžiu lieka matomas. */
let rating = false, rated = null;
function setRating(on) {
  rating = on; rated = null;
  app.classList.toggle('rating', on);
  ui.rate.textContent = on ? 'Baigti' : 'Vertinti';
  // Vertinant viršuje lieka tik „Baigti“, kad netyčia nepaspaustum „Sąrašas“.
  ui.back.hidden = ui.help.hidden = on;
  ui.head.replaceChildren(...(on ? ['Vertinimas', el('small', {}, nameOf(z))] : [nameOf(z), z.theme && el('small', {}, z.title)].filter(Boolean)));
  draw();
}
function rate() { if (dlg.open) dlg.close(); setRating(!rating); }
// Pastaba stovi pačiame viršuje: telefono klaviatūra uždengia tik tai, kas žemiau, todėl ekranas nejuda.
function rateBox(k) {
  if (rated === k) return; // tas pats klausimas: neperpiešti, kad nedingtų rašoma pastaba
  rated = k;
  let fb = load(fbKey(), {});
  const f = () => (fb[k.text] ??= { r: '', n: '' }), i = z.words.indexOf(k), last = i === z.words.length - 1;
  const kinds = [['gerai', 'Geras'], ['blogai', 'Netinka'], ['nežinau, ar tinka: patikrinti', '? Nežinau'], ['ne tas linksnis', 'Ne tas linksnis'], ['keista formuluotė', 'Keista formuluotė'], ['niekas taip nesako', 'Niekas taip nesako']];
  const bs = kinds.map(([r, t]) => el('button', { type: 'button', on: { click: () => { fb = load(fbKey(), {}); f().r = f().r === r ? '' : r; put(); } } }, t));
  const paint = () => {
    bs.forEach((x, n) => x.setAttribute('aria-pressed', fb[k.text]?.r === kinds[n][0]));
  };
  const put = () => { Object.assign(f(), { k: k.key, t: nameOf(z) }); save(fbKey(), fb); paint(); bubble(); };
  const note = el('textarea', { rows: 2, placeholder: 'Pastaba (nebūtina)', 'aria-label': `Pastaba klausimui ${k.n}`, value: fb[k.text]?.n || '',
    on: { input: e => { fb = load(fbKey(), {}); f().n = e.target.value; put(); }, blur: () => scrollTo(0, 0) } });
  ui.send = el('button', { type: 'button', className: last ? 'go' : '', on: { click: sendAll } });
  ui.box.replaceChildren(note, el('div', { className: 'marks kinds' }, ...bs), el('div', { className: 'info' }, ...(st.done ? whyNodes(k) : [el('p', {}, 'Paaiškinimas pasirodys, kai išspręsi kryžiažodį.')])),
    el('div', { className: 'marks' }, ui.send, el('button', { type: 'button', className: last ? '' : 'go', on: { click: () => step(1) } }, last ? 'Į pradžią' : `Kitas (${i + 2} iš ${z.words.length})`)));
  ui.box.scrollTop = 0; paint(); bubble();
}
// Neišsiųsti visų kryžiažodžių įvertinimai. Prie kiekvieno saugomas jo klausimo tekstas ir numeris, todėl perdarius kryžiažodį sena pastaba prie naujo klausimo neprikimba.
const ISSUES = 'https://github.com/Augustte/kryziazodziai/issues/new', SHORT = 1500, LONGEST = 60000;
// Ilga nuoroda stringa, ypač kai „GitHub“ dar prašo prisijungti, todėl ilgesnis tekstas keliauja per iškarpinę, o nuorodoje lieka tik pavadinimas. LONGEST – kiek telpa į vieną įrašą.
const said = x => [x.r, x.n?.trim()].filter(Boolean).join(', ');
const unsent = () => Object.keys(localStorage).filter(k => k.startsWith('kz-fb:')).sort().flatMap(key =>
  Object.entries(load(key, {})).filter(([, x]) => said(x) && x.posted !== said(x)).map(([text, x]) => ({ key, text, x, said: said(x) })));
const idsOf = list => [...new Set(list.map(e => e.key))].map(k => k.slice(6));
const titleIn = (list, id) => list.find(e => e.key === `kz-fb:${id}` && e.x.t)?.x.t ?? id;
const issueText = list => idsOf(list).map(id => [`**${titleIn(list, id)}** (${id})`, ...list.filter(e => e.key === `kz-fb:${id}`).map(e => `- ${e.x.k ? `${e.x.k} ` : ''}„${e.text}“: ${e.said}`)].join('\n')).join('\n\n');
const issueLink = (list, body) => `${ISSUES}?title=${encodeURIComponent(`Įvertinimai: ${idsOf(list).map(id => titleIn(list, id)).join(', ')}`)}${body ? `&body=${encodeURIComponent(body)}` : ''}`;
const bubble = () => { const n = unsent().length; if (ui.send) { ui.send.hidden = !n; ui.send.textContent = `Siųsti įvertinimus (${n})`; } };
function sendAll() {
  const all = unsent();
  bubble();
  if (!all.length) return dlg.open ? (dlg.close(), toast('Viskas išsiųsta')) : toast('Naujų įvertinimų nėra');
  // Kas netelpa į vieną įrašą, keliauja kitu.
  let n = 1;
  while (n < all.length && issueText(all.slice(0, n + 1)).length < LONGEST) n++;
  const part = all.slice(0, n), rest = all.length - n;
  const done = () => {
    for (const e of part) { const fb = load(e.key, {}); if (fb[e.text]) { fb[e.text].posted = e.said; save(e.key, fb); } }
    sendAll();
  };
  const ask = () => show('Ar pateikei?', el('p', {}, 'Jei „GitHub“ puslapyje paspaudei pateikimo mygtuką, pažymėsiu šiuos įvertinimus kaip išsiųstus. Jei ne, jie lieka čia.'),
    el('button', { type: 'button', className: 'primary', on: { click: done } }, 'Taip, pateikiau'),
    el('button', { type: 'button', className: 'second', on: { click: () => dlg.close() } }, 'Dar ne'));
  const text = issueText(part), full = issueLink(part, text), short = full.length <= SHORT, more = rest ? ` Likę ${rest} netelpa, juos siųsi kitu įrašu.` : '';
  const area = el('textarea', { rows: 5, readOnly: true, value: text, 'aria-label': 'Įvertinimų tekstas' });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch { area.select(); if (!document.execCommand('copy')) return toast('Pažymėk tekstą ir nukopijuok'); }
    toast('Nukopijuota');
  };
  const link = (t, href) => el('a', { className: 'primary', href, target: '_blank', rel: 'noopener', on: { click: () => setTimeout(ask, 300) } }, t);
  show('Siųsti įvertinimus', el('p', {}, short ? `Atsidarys viešas „GitHub“ įrašas su įvertinimais (${n}). Ten paspausk pateikimo mygtuką ir grįžk čia.`
    : `Nukopijuok įvertinimus (${n}), tada atidaryk viešą „GitHub“ įrašą, įklijuok į didįjį lauką ir pateik.${more}`),
    ...(short ? [link('Atidaryti GitHub', full), el('button', { type: 'button', className: 'second', on: { click: copy } }, 'Kopijuoti tekstą')]
      : [el('button', { type: 'button', className: 'primary', on: { click: copy } }, '1. Kopijuoti tekstą'), link('2. Atidaryti GitHub', issueLink(part))]), area);
}
// Jei įvertinimai pažymėti kaip išsiųsti, bet „GitHub“ jų nepriėmė, juos galima siųsti dar kartą.
function resend() {
  for (const key of Object.keys(localStorage).filter(k => k.startsWith('kz-fb:'))) { const fb = load(key, {}); for (const x of Object.values(fb)) delete x.posted; save(key, fb); }
  dlg.close(); sendAll();
}
// Temos spalvos ir paaiškinimas atsiranda tik išsprendus.
const themeNote = () => z.theme && el('div', { className: 'themebox' }, el('h3', {}, `Tema: ${z.theme.title}`), el('p', {}, z.theme.text));
// Paskutinė raidė įrašyta, bet kažkur suklysta.
function almost() {
  show('Dar ne viskas teisinga', el('p', {}, 'Visi langeliai užpildyti, bet bent viena raidė neteisinga.'),
    el('button', { type: 'button', className: 'primary', on: { click: () => check(Object.keys(ui.cells).map(Number)) } }, 'Parodyti klaidas'),
    el('button', { type: 'button', className: 'second', on: { click: () => dlg.close() } }, 'Ieškosiu toliau'));
}
function win() {
  const helped = Object.keys(st.shown).length, all = z.cells.filter(Boolean).length;
  const buttons = [el('button', { type: 'button', className: 'primary', on: { click: explain } }, 'Skaityti paaiškinimus'),
    el('button', { type: 'button', className: 'second', on: { click: () => { dlg.close(); go(z.words[0]); rate(); } } }, 'Vertinti klausimus')];
  if (helped === all) return show('Visi atsakymai', themeNote(), ...buttons);
  const pick = a => a[Math.floor(Math.random() * a.length)], some = (a, b) => a + Math.random() * (b - a);
  const confetti = el('div', { className: 'confetti', 'aria-hidden': 'true' }, ...Array.from({ length: 110 }, () => {
    const c = el('i', { className: pick(['', 'dot', 'strip']) });
    c.style.cssText = `left:${some(0, 100)}%;background:${pick(['#ffcf33', '#ff6b8b', '#4ecdc4', '#7c5cff', '#ff8a3d', '#fff'])};--dx:${some(-90, 90)}px;--turn:${some(360, 1400)}deg;animation-duration:${some(2.4, 4.6)}s;animation-delay:${some(0, 1.6)}s`;
    return c;
  }));
  show('Sveikinu!', confetti, el('div', { className: 'pic' }, thumb({ q: { ...z, show: true }, s: st })),
    el('p', { className: 'won' }, `${nameOf(z)} ${z.theme ? '– išspręsta' : 'išspręstas'}${helped ? '' : ' be jokios pagalbos'}!`),
    helped ? el('p', {}, `Atskleistų raidžių: ${helped}.`) : null, themeNote(), ...buttons,
    el('button', { type: 'button', className: 'second', on: { click: () => share(z.id, nameOf(z)) } }, 'Pasidalinti kryžiažodžiu'));
  dlg.className = 'win';
}
// Paaiškinimai atskleidžia atsakymus, todėl rodomi tik išsprendus.
const whyNodes = k => [el('h3', {}, k.cells.map(i => z.cells[i]).join('')), k.why && el('p', {}, k.why),
  k.src && el('a', { href: k.src, target: '_blank', rel: 'noopener' }, 'Šaltinis')].filter(Boolean);
function explain() {
  show('Paaiškinimai', themeNote(), ...z.words.map(k => el('article', { className: 'why' },
    el('h3', {}, k.cells.map(i => z.cells[i]).join('')),
    el('p', { className: 'q' }, `${k.n} ${k.dir === 'H' ? '→' : '↓'} `, clueNode(k)), ...whyNodes(k).slice(1))));
}

const route = () => { rating = false; app.classList.remove('rating'); if (dlg.open) dlg.close(); const id = location.hash.slice(1); /^[a-z0-9-]+$/.test(id) ? open(id) : home(); };
addEventListener('hashchange', route); route();
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
