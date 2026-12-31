#!/usr/bin/env node
// Fill the Pro Bowl's Week 17 points from Sleeper into docs/probowl.js (PRO_BOWL.points).
// Usage: NODE_USE_ENV_PROXY=1 node tools/probowl-points.mjs [--dry]
// Only players whose NFL game has kicked off get a number (the rest stay blank).
// Once every drafted player's game is at least 4 hours old, it sets status: 'final'.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const file = path.join(root, 'docs/probowl.js');
const src = fs.readFileSync(file, 'utf8');
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'docs/data.js'), 'utf8'), ctx);
vm.runInContext(src, ctx);
const PB = ctx.window.PRO_BOWL, K = ctx.window.PRO_BOWL_KIT, D = ctx.window.RECORDS;
const picks = PB.picks || [];
if (!picks.length) { console.log('No Pro Bowl picks yet: nothing to fill.'); process.exit(0); }

const url = `https://api.sleeper.app/v1/league/${D.league.id}/matchups/${PB.week}`;
const res = await fetch(url);
if (!res.ok) { console.error(`Sleeper ${res.status} for ${url}`); process.exit(1); }
const all = {};
for (const r of await res.json()) Object.assign(all, r.players_points || {});
// Stat lines for the head-to-head lineups (Sleeper's weekly stats; no stats is not an error).
const sres = await fetch(`https://api.sleeper.app/v1/stats/nfl/regular/${PB.season}/${PB.week}`).catch(() => null);
const allStats = sres && sres.ok ? await sres.json() : {};

const now = new Date();
const points = {}, stats = {}, missing = [], waiting = [];
for (const p of picks) {
  if (!K.locked(p.nfl, now)) { waiting.push(p.name); continue; }
  if (all[p.id] == null) { missing.push(p.name); continue; }
  points[p.id] = Math.round(all[p.id] * 100) / 100;
  const line = K.statLine(allStats[p.id], p.pos); if (line) stats[p.id] = line;
}
const lastKick = Math.max(...picks.map(p => +(K.kickOf(p.nfl) || 0)));
const isFinal = !waiting.length && lastKick && now - lastKick > 4 * 3600e3;

const body = Object.entries(points).map(([id, v]) => `'${id}': ${v}`).join(', ');
let out = src.replace(/^(\s*points:\s*)\{[^\n]*?\}(,)/m, `$1{ ${body} }$2`);
if (out === src && body) { console.error('Could not find the points line in docs/probowl.js'); process.exit(1); }
const sbody = Object.entries(stats).map(([id, v]) => `'${id}': '${String(v).replace(/[\\']/g, '')}'`).join(', ');   // lines are digits, letters, / , ·
out = out.replace(/^(\s*stats:\s*)\{[^\n]*?\}(,)/m, `$1{ ${sbody} }$2`);
if (isFinal) out = out.replace(/^(\s*status:\s*)'[^']*'/m, "$1'final'");

const tot = o => picks.filter(p => p.team === o).reduce((a, p) => a + (points[p.id] || 0), 0);
const name = o => PB.teams.find(t => t.owner === o).team;
console.log(PB.teams.map(t => `${name(t.owner)} ${tot(t.owner).toFixed(2)}`).join(' · ')
  + ` | ${Object.keys(points).length}/${picks.length} players in`
  + (waiting.length ? ` | still to play: ${waiting.length}` : '')
  + (missing.length ? ` | no Sleeper points for: ${missing.join(', ')}` : '')
  + (isFinal ? ' | FINAL' : ''));
if (!process.argv.includes('--dry') && out !== src) { fs.writeFileSync(file, out); console.log('Wrote docs/probowl.js'); }
