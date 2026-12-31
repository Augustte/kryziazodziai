// Tinklelio logika be DOM, kad ją būtų galima testuoti atskirai.
export const LETTERS = 'AĄBCČDEĘĖFGHIĮYJKLMNOPRSŠTUŲŪVZŽ';

export function parse(p) {
  const h = p.grid.length, w = [...p.grid[0]].length;
  const cells = p.grid.flatMap(r => [...r].map(ch => (ch === '.' ? null : ch)));
  if (cells.length !== w * h) throw new Error(`${p.id}: nelygios eilutės`);
  const at = (r, c) => r >= 0 && c >= 0 && r < h && c < w && cells[r * w + c] !== null;
  const words = [], numbers = {};
  let n = 0;
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    if (!at(r, c)) continue;
    const H = !at(r, c - 1) && at(r, c + 1), V = !at(r - 1, c) && at(r + 1, c);
    if (!H && !V) continue;
    numbers[r * w + c] = ++n;
    for (const [dir, on, dr, dc] of [['H', H, 0, 1], ['V', V, 1, 0]]) {
      if (!on) continue;
      const list = [];
      for (let y = r, x = c; at(y, x); y += dr, x += dc) list.push(y * w + x);
      const clue = p.clues[dir + n];
      if (!clue) throw new Error(`${p.id}: nėra klausimo ${dir + n}`);
      words.push({ key: dir + n, n, dir, cells: list, text: clue.t, play: !!clue.play, why: clue.why, src: clue.src });
    }
  }
  if (Object.keys(p.clues).length !== words.length) throw new Error(`${p.id}: per daug klausimų`);
  words.sort((a, b) => (a.dir === b.dir ? a.n - b.n : a.dir < b.dir ? -1 : 1));
  // Temos spalvą gauna tik nurodyti žodžiai. [spalva, nuo] nuspalvina žodžio dalį nuo tos raidės.
  const tint = {};
  for (const [key, c] of Object.entries(p.theme?.colors ?? {})) for (const i of words.find(k => k.key === key).cells.slice(c[1] ?? 0)) tint[i] = c[0];
  // Temos piešinys iš tuščių langelių: theme.pic eilutėse „#“ žymi langelius, kurie nudažomi.
  const pic = picOf(p.theme?.pic, w);
  if ([...pic].some(i => cells[i] !== null)) throw new Error(`${p.id}: piešinys uždengia raidę`);
  return { id: p.id, tint, pic, title: p.title, theme: p.theme, color: p.color || 'night', w, h, cells, words, numbers };
}

export const wordAt = (z, i, dir) => z.words.find(k => k.dir === dir && k.cells.includes(i));
export const isFull = (z, v) => z.cells.every((ch, i) => ch === null || v[i]);
export const isSolved = (z, v) => z.cells.every((ch, i) => ch === null || v[i] === ch);
export const progress = (z, v) => {
  const all = z.cells.filter(ch => ch !== null).length;
  return Math.round(100 * z.cells.filter((ch, i) => ch !== null && v[i]).length / all);
};

/* ---------- Atnaujinti kryžiažodžiai ---------- */
const answer = (z, k) => k.cells.map(i => z.cells[i]).join('');
const gridText = z => z.cells.map(c => c ?? '.').join('');
// Versijos žymė: keičiasi pakeitus raides arba klausimo tekstą, bet ne paaiškinimą.
export const picOf = (rows, w) => new Set((rows ?? []).flatMap((row, r) => [...row].flatMap((ch, c) => ch === '#' ? [r * w + c] : [])));
export const rev = z => {
  let h = 5381;
  for (const ch of gridText(z) + z.words.map(k => k.key + k.text).join('|')) h = (h * 33 ^ ch.codePointAt(0)) >>> 0;
  return h.toString(36);
};
// Kas įsimenama apie sprendžiamą versiją, kad vėliau būtų su kuo palyginti.
export const snap = z => ({ rev: rev(z), w: z.w, g: gridText(z), t: Object.fromEntries(z.words.map(k => [answer(z, k), k.text])) });
// Senojo tinklelio žodžiai ir jų langeliai: { žodis: [langeliai] }.
function wordsOf(g, w) {
  const cells = [...g], h = cells.length / w, found = {};
  const line = list => { let run = []; for (const i of [...list, -1]) if (i >= 0 && cells[i] !== '.') run.push(i); else { if (run.length > 1) found[run.map(j => cells[j]).join('')] = run; run = []; } };
  for (let r = 0; r < h; r++) line(cells.slice(0, w).map((_, c) => r * w + c));
  for (let c = 0; c < w; c++) line(Array.from({ length: h }, (_, r) => r * w + c));
  return found;
}
const plain = t => t.toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, ' ').trim();
// Perkelia eigą iš senos versijos (old – snap, s – būsena) į naują. mode: 'clear' ištrina viską, 'changed' – tik pakeistus žodžius, 'keep' palieka išspręstą.
// Nebaigto kryžiažodžio nepasikeitę žodžiai lieka visada. list – pakeisti klausimai; was – senas klausimas, jei žodis tas pats.
export function update(z, old, s, mode) {
  const before = wordsOf(old.g, old.w), list = [];
  for (const k of z.words) {
    const a = answer(z, k), was = old.t?.[a];
    if (!before[a]) list.push({ key: k.key, text: k.text });
    else if (was && plain(was) !== plain(k.text)) list.push({ key: k.key, text: k.text, was });
  }
  const changed = z.words.filter(k => list.some(c => c.key === k.key));
  const st = { v: {}, bad: {}, shown: {}, ok: {}, done: false };
  const fill = () => { for (const k of z.words) if (!changed.includes(k)) before[answer(z, k)].forEach((from, j) => { for (const p of ['v', 'shown', 'ok']) if (s[p]?.[from]) st[p][k.cells[j]] = s[p][from]; }); };
  if (s.done && (mode === 'keep' || !list.length)) z.cells.forEach((ch, i) => { if (ch) st.v[i] = ch; });
  else if (s.done && mode === 'changed') { fill(); for (const k of changed) for (const i of k.cells) for (const p of ['v', 'shown', 'ok']) delete st[p][i]; }
  else if (!s.done && old.g === gridText(z)) return { st: s, list };
  else if (!s.done) fill();
  st.done = isSolved(z, st.v);
  return { st, list };
}
