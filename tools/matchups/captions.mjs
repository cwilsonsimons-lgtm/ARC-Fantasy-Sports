// Matchup captions: check them and put them on the site.
//   node tools/matchups/captions.mjs check   <captions.json>
//   node tools/matchups/captions.mjs publish <captions.json>
// captions.json: { "season": 2026, "week": 12, "captions": { "<player id>": "caption", ... } }
// Rules: one caption for every fighter this week, at most 70 characters, no emoji,
// no NFL team abbreviations. publish writes docs/captions.js.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const [cmd, file] = process.argv.slice(2);
const C = JSON.parse(fs.readFileSync(file, 'utf8'));
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'data.js'), 'utf8'), ctx);
const P = ctx.window.RECORDS.preview;
const NFL = 'ARI ATL BAL BUF CAR CHI CIN CLE DAL DEN DET GB HOU IND JAX KC LAC LAR LV MIA MIN NE NO NYG NYJ PHI PIT SEA SF TB TEN WAS'.split(' ');
const errs = [];
if (!P || C.season !== P.season || C.week !== P.week) errs.push(`captions are for ${C.season} week ${C.week}, the site is on ${P?.season} week ${P?.week}`);
const need = (P?.games || []).flatMap(g => [...g.left.top, ...g.right.top]);
for (const p of need) if (!C.captions?.[p.id]) errs.push(`missing a caption for ${p.name} (${p.id})`);
for (const [id, t] of Object.entries(C.captions || {})) {
  if (t.length > 70) errs.push(`${id}: ${t.length} characters (max 70): "${t}"`);
  if (/\p{Extended_Pictographic}/u.test(t)) errs.push(`${id}: no emoji`);
  const ab = NFL.filter(a => new RegExp(`\\b${a}\\b`).test(t)); if (ab.length) errs.push(`${id}: no team abbreviations (${ab.join(', ')})`);
}
if (errs.length) { console.error('Captions rejected:\n- ' + errs.join('\n- ')); process.exit(1); }
if (cmd === 'publish') {
  const out = { season: C.season, week: C.week, written: new Date().toISOString(), captions: C.captions };
  fs.writeFileSync(path.join(ROOT, 'docs', 'captions.js'), `// Matchup captions, written each Thursday (see .claude/skills/matchups/SKILL.md).\nwindow.MATCHUP_CAPTIONS = ${JSON.stringify(out, null, 1)};\n`);
  console.log(`Published ${Object.keys(C.captions).length} captions for week ${C.week}.`);
} else console.log(`OK: ${need.length} fighters, all captioned.`);
