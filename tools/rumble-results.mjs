#!/usr/bin/env node
// Save the finished Royal Rumble runs into docs/rumble-results.js, the copy the
// public site (and anyone not signed in on the claude.ai preview) reads.
//
//   node tools/rumble-results.mjs <dir with practice-<year>.json files>
//
// The owner re-enters each past Rumble on the Lottery page's board (a practice run,
// saved in the site's database as lottery/practice-<year>) while rewatching it; a
// finished run is that year's record: who came in at each number, the order they went
// out, and when (if recorded). Export those documents as JSON and run this. Unfinished
// runs are skipped; years already in the file stay unless a newer finished run replaces them.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'rumble-results.js');
const dir = process.argv[2];
if (!dir) { console.error('Usage: node tools/rumble-results.mjs <export dir>'); process.exit(1); }

const ctx = { window: {} }; vm.createContext(ctx);
if (fs.existsSync(OUT)) vm.runInContext(fs.readFileSync(OUT, 'utf8'), ctx);
const results = ctx.window.RUMBLE_RESULTS || {};

for (const f of fs.readdirSync(dir).filter(f => /^practice-\d{4}\.json$/.test(f)).sort()) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), d = raw.data || raw;
  const year = +f.match(/\d{4}/)[0];
  const nums = d.nums || {}, ns = Object.keys(nums), elims = (d.elims || []).map(Number).filter((n, i, a) => nums[n] && a.indexOf(n) === i);
  const named = ns.every(n => String((d.entrants || {})[n] || '').trim()), left = ns.filter(n => !elims.includes(+n));
  if (+d.season !== year || ns.length < 2 || !named || left.length !== 1) { console.log(`${year}: not finished, skipped (${ns.length} numbers, ${elims.length} out)`); continue; }
  const at = { e: {}, x: {} };
  for (const w of ['e', 'x']) for (const [n, v] of Object.entries((d.at && d.at[w]) || {})) if (nums[n] && Number.isFinite(+v)) at[w][n] = +v;
  const keep = results[year] && results[year].after ? { after: results[year].after } : {};   // remembered facts stay
  results[year] = { ...keep, season: year, nums, entrants: Object.fromEntries(ns.map(n => [n, String(d.entrants[n]).trim()])), elims, at, updated: d.updated || null };
  console.log(`${year}: saved, #${left[0]} ${d.entrants[left[0]]} wins, ${elims.length} eliminations${Object.keys(at.x).length ? ', with times' : ''}`);
}

const sorted = Object.fromEntries(Object.keys(results).sort().map(y => [y, results[y]]));
fs.writeFileSync(OUT, `// Finished Royal Rumble runs: each past Rumble as the owner recorded it on the Lottery\n// page's board (who came in at each number, the order they went out, and when). The\n// Lottery page shows these as each year's result and replays them. The claude.ai\n// preview reads the live copies from the site's database; this is the saved one.\n// Refresh: node tools/rumble-results.mjs <dir with exported lottery/practice-<year>.json>\nwindow.RUMBLE_RESULTS = ${JSON.stringify(sorted, null, 1)};\n`);
console.log(`Wrote ${path.relative(ROOT, OUT)} (${Object.keys(sorted).join(', ') || 'none'})`);
