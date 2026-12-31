// Paleidimas: node --test
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { LETTERS, parse, isSolved, isFull, wordAt, snap, rev, update } from './engine.js';
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url)));
for (const p of read('puzzles/index.json')) test(`${p.id}: tinklelis ir klausimai sutampa`, () => {
  const z = parse(read(`puzzles/${p.id}.json`));
  assert.equal(p.size, `${z.w} × ${z.h}`); assert.equal(p.title, z.title, 'numeris pasenęs: node build.mjs');
  z.cells.forEach((ch, i) => { if (ch) { assert.ok(LETTERS.includes(ch)); assert.ok(wordAt(z, i, 'H') || wordAt(z, i, 'V')); } });
  const words = z.words.map(k => k.cells.map(i => z.cells[i]).join(''));
  assert.equal(new Set(words).size, words.length);
  // 2–3 raidžių žodeliai (ir, ne, jis) yra tik užpildas: jie gali pasitaikyti klausimuose, o paaiškinimo nereikia nei jiems, nei paprastiems 4 raidžių žodžiams.
  for (const k of z.words) for (const w of words) if (w.length > 3) assert.ok(!k.text.toUpperCase().split(/[^\p{L}]+/u).includes(w), `${k.key} klausime yra atsakymas ${w}`);
  for (const k of z.words) { assert.ok(k.why?.length > 20 || (!k.why && k.cells.length < 5), `${k.key} be paaiškinimo`); if (k.src) assert.match(k.src, /^https:\/\//); }
  if (z.theme) { assert.ok(z.theme.title && z.theme.text); if (z.theme.colors) assert.ok(Object.keys(z.tint).length); }
  assert.ok(isSolved(z, z.cells)); assert.ok(!isFull(z, {}));
});
test('abėcėlė', () => assert.equal(new Set(LETTERS).size, 32));
test('sąrašas atnaujintas (node build.mjs)', async () => { const { list } = await import('./build.mjs'); assert.deepEqual(read('puzzles/index.json'), JSON.parse(JSON.stringify(list))); });
test('atnaujintas kryžiažodis: eiga pagal nustatymą', () => {
  const mk = (grid, clues) => parse({ id: 'a', title: 'Mini', grid, clues: Object.fromEntries(Object.entries(clues).map(([k, t]) => [k, { t }])) });
  const A = mk(['KASA', '.K..', '.I..'], { H1: 'Pinigų vieta', V2: 'Slidė' }), B = mk(['KASA', '.K..', '.Į..'], { H1: 'Pinigų vieta.', V2: 'Kita' });
  const C = mk(['KASA', '.K..', '.I..'], { H1: 'Plaukų pynė', V2: 'Slidė' }), D = mk(['KASA', '.K..', '.I..'], { H1: 'Pinigų vieta!', V2: 'Slidė' });
  const done = { v: { ...A.cells }, ok: {}, shown: {}, bad: {}, done: true }, go = (z, m, s = done) => update(z, snap(A), s, m), txt = (z, r) => z.cells.map((c, i) => c && (r.st.v[i] ?? '_')).filter(Boolean).join('');
  assert.deepEqual(go(B, 'clear').list, [{ key: 'V2', text: 'Kita' }]);
  assert.equal(txt(B, go(B, 'clear')), '______'); assert.equal(txt(B, go(B, 'changed')), 'K_SA__'); assert.ok(go(B, 'keep').st.done && isSolved(B, go(B, 'keep').st.v));
  assert.equal(go(C, 'changed').list[0].was, 'Pinigų vieta'); assert.equal(txt(C, go(C, 'changed')), '____KI'.replace('K', 'K')); assert.ok(!go(C, 'changed').st.done);
  // Vien skyrybos pataisymas išsprendimo nenuima, o nebaigtas lieka su savo raidėmis.
  assert.ok(go(D, 'clear').st.done && !go(D, 'clear').list.length); assert.notEqual(rev(A), rev(D));
  const half = { ...done, done: false, v: { 0: 'K', 2: 'X' } }; assert.equal(txt(B, go(B, 'clear', half)), 'K_X___'); assert.equal(go(C, 'clear', half).st, half);
});
