// Atnaujina puzzles/index.json pagal kryžiažodžių failus. Paleidimas: node build.mjs
// Sąraše laikomi tinkleliai, kad pirmam puslapiui nereikėtų atsisiųsti kiekvieno kryžiažodžio.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse, rev } from './engine.js';
const dir = new URL('puzzles/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, dir)));
const ids = readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5));
const old = read('index.json').map(p => p.id).filter(id => ids.includes(id));
export const entry = id => {
  const p = read(`${id}.json`), z = parse(p);
  return { id, title: titles[id], size: `${z.w} × ${z.h}`, color: z.color, rev: rev(z), grid: p.grid, ...(p.theme && { theme: p.theme.title, tint: z.tint, ...(p.theme.art && { art: p.theme.art }), ...(p.theme.show && { show: true }), ...(p.theme.pic && { pic: p.theme.pic }) }) };
};
// Naujausi – viršuje.
const order = [...ids.filter(id => !old.includes(id)).sort().reverse(), ...old];
// Numeriai skaičiuojami patys, nuo seniausio, atskirai kiekvienam dydžiui. Teminiai numerio neturi ir skaičiavime nedalyvauja. Failo vardas (id) nekinta, nes prie jo pririšta eiga.
const titles = {}, count = {};
for (const id of [...order].reverse()) { const p = read(`${id}.json`), size = p.title.split(' ')[0]; titles[id] = p.theme ? size : `${size} Nr. ${(count[size] = (count[size] ?? 0) + 1)}`; }
export const list = order.map(entry);
if (process.argv[1]?.endsWith('build.mjs')) {
  for (const id of ids) { const f = new URL(`${id}.json`, dir), s = readFileSync(f, 'utf8'); writeFileSync(f, s.replace(/("title": ")[^"]*"/, `$1${titles[id]}"`)); }
  writeFileSync(new URL('index.json', dir), JSON.stringify(list, null, 1));
}
