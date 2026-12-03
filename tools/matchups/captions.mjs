// Matchup captions: check them and put them on the site.
//   node tools/matchups/captions.mjs check   <captions.json>
//   node tools/matchups/captions.mjs publish <captions.json>
// captions.json: { "season": 2026, "week": 13, "teams": { "<owner id>": "caption", ... } }
// One caption per team (about the team or its players: trades, last week, byes,
// streaks, a bad lineup call), like the owner's matchup graphics. At most 90
// characters, no emoji, no NFL team abbreviations. publish writes docs/captions.js.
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
const need = (P?.games || []).flatMap(g => [g.left, g.right]);
for (const t of need) if (!C.teams?.[t.owner]) errs.push(`missing a caption for ${t.team} (${t.owner})`);
for (const [id, t] of Object.entries(C.teams || {})) {
  if (t.length > 90) errs.push(`${id}: ${t.length} characters (max 90): "${t}"`);
  if (/\p{Extended_Pictographic}/u.test(t)) errs.push(`${id}: no emoji`);
  const ab = NFL.filter(a => new RegExp(`\\b${a}\\b`).test(t)); if (ab.length) errs.push(`${id}: no team abbreviations (${ab.join(', ')})`);
}
if (errs.length) { console.error('Captions rejected:\n- ' + errs.join('\n- ')); process.exit(1); }
if (cmd === 'publish') {
  const out = { season: C.season, week: C.week, written: new Date().toISOString(), teams: C.teams };
  fs.writeFileSync(path.join(ROOT, 'docs', 'captions.js'), `// Matchup captions, one per team, written each Thursday (see .claude/skills/matchups/SKILL.md).\nwindow.MATCHUP_CAPTIONS = ${JSON.stringify(out, null, 1)};\n`);
  console.log(`Published ${Object.keys(C.teams).length} team captions for week ${C.week}.`);
} else console.log(`OK: ${need.length} teams, all captioned.`);
