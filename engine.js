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
  return { id: p.id, tint, title: p.title, theme: p.theme, color: p.color || 'night', w, h, cells, words, numbers };
}

export const wordAt = (z, i, dir) => z.words.find(k => k.dir === dir && k.cells.includes(i));
export const isFull = (z, v) => z.cells.every((ch, i) => ch === null || v[i]);
export const isSolved = (z, v) => z.cells.every((ch, i) => ch === null || v[i] === ch);
export const progress = (z, v) => {
  const all = z.cells.filter(ch => ch !== null).length;
  return Math.round(100 * z.cells.filter((ch, i) => ch !== null && v[i]).length / all);
};
