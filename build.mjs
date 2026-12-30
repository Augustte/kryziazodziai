// Atnaujina puzzles/index.json pagal kryžiažodžių failus. Paleidimas: node build.mjs
// Sąraše laikomi tinkleliai, kad pirmam puslapiui nereikėtų atsisiųsti kiekvieno kryžiažodžio.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from './engine.js';
const dir = new URL('puzzles/', import.meta.url), read = f => JSON.parse(readFileSync(new URL(f, dir)));
const ids = readdirSync(dir).filter(f => f.endsWith('.json') && f !== 'index.json').map(f => f.slice(0, -5));
const old = read('index.json').map(p => p.id).filter(id => ids.includes(id));
export const entry = id => {
  const p = read(`${id}.json`), z = parse(p);
  return { id, title: p.title, size: `${z.w} × ${z.h}`, color: z.color, grid: p.grid, ...(p.theme && { theme: p.theme.title, tint: z.tint, ...(p.theme.icon && { icon: p.theme.icon }), ...(p.theme.show && { show: true }) }) };
};
// Naujausi – viršuje.
export const list = [...ids.filter(id => !old.includes(id)).sort().reverse(), ...old].map(entry);
if (process.argv[1]?.endsWith('build.mjs')) writeFileSync(new URL('index.json', dir), JSON.stringify(list, null, 1));
