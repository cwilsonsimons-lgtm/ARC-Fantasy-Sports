#!/usr/bin/env node
// Save the Lottery page's live Rumble record as docs/lottery-live.js, the copy
// visitors see when they can't read the site's database (signed out of claude.ai,
// or the site on GitHub Pages).
//
//   node tools/lottery-live.mjs <lottery/live.json exported from the preview's database>
//
// Export it with the ArtifactData tool: get collection "lottery", doc "live" on
// https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5 with out_dir set.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) { console.error('Usage: node tools/lottery-live.mjs <live.json>'); process.exit(1); }
let d = JSON.parse(fs.readFileSync(src, 'utf8')); d = d.data || d;
const keep = { season: d.season, nums: d.nums || {}, entrants: d.entrants || {}, elims: d.elims || [], draws: d.draws || [], revealAt: d.revealAt || null, odds: d.odds || null,
  declared: d.declared || [], cards: d.cards || {}, updated: d.updated || null };
fs.writeFileSync(path.join(ROOT, 'docs', 'lottery-live.js'),
  `// The Lottery page's Rumble record (numbers, wrestlers, eliminations, odds, declared, bios), as last saved.\n` +
  `// The page reads the live copy from the site's database when it can; this is the fallback.\n` +
  `// Refresh: node tools/lottery-live.mjs <exported lottery/live.json>\nwindow.LOTTERY_LIVE = ${JSON.stringify(keep, null, 1)};\n`);
console.log(`Saved docs/lottery-live.js: ${Object.keys(keep.nums).length} numbers, ${keep.elims.length} eliminated, ${keep.declared.length} declared.`);
