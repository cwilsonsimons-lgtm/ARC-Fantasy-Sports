// Facts for this week's matchup captions: every fighter (each team's top two
// starters by season points) with true numbers to write a fun fact or roast from.
//   node tools/matchups/facts.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const ctx = { window: {} }; vm.createContext(ctx);
for (const f of ['data.js', 'cards.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', f), 'utf8'), ctx);
const D = ctx.window.RECORDS, P = D.preview;
if (!P?.games?.length) { console.log('No matchups this week.'); process.exit(1); }
const f1 = n => Number(n).toFixed(1);
console.log(`Week ${P.week}, ${P.season}. Write one caption per player id below (see .claude/skills/matchups/SKILL.md).\n`);
for (const g of P.games) {
  console.log(`== ${g.left.team} (${g.left.w}-${g.left.l}, #${g.left.seed}) vs ${g.right.team} (${g.right.w}-${g.right.l}, #${g.right.seed}) · series ${g.series[0]}-${g.series[1]} · win chance ${Math.round(g.winL * 100)}%-${Math.round((1 - g.winL) * 100)}%`);
  for (const sd of [g.left, g.right]) for (const p of sd.top) {
    const c = D.cards[p.id]; const S = c?.seasons.find(s => s.season === P.season);
    const facts = [`${p.pos}, ${p.nfl || 'FA'}`, `${f1(p.season)} pts this season`];
    if (S) {
      if (S.rank) facts.push(`${p.pos}${S.rank} of ${S.of} rostered`);
      const played = S.log.filter(r => r.pts != null);
      if (played.length) {
        facts.push(`${f1(S.pts / played.length)} per game in ${played.length} games`);
        const best = played.reduce((b, r) => (r.pts > b.pts ? r : b));
        facts.push(`best game ${f1(best.pts)} in week ${best.w}`);
        facts.push(`last three: ${played.slice(-3).map(r => `wk${r.w} ${f1(r.pts)}`).join(', ')}`);
      }
      const mine = S.log.filter(r => r.owner === sd.owner);
      const bench = mine.filter(r => r.used === 'B' && r.pts != null).reduce((t, r) => t + r.pts, 0);
      if (bench) facts.push(`${f1(bench)} pts left on ${sd.team}'s bench`);
      if (S.owners > 1) facts.push(`${S.owners} different City Boys owners this season`);
      const out = S.log.filter(r => r.out).length; if (out) facts.push(`missed ${out} game${out > 1 ? 's' : ''}`);
    }
    if (c?.draft) facts.push(`${c.draft.season} ${c.draft.kind.toLowerCase()} pick ${c.draft.round}.${String(c.draft.pick).padStart(2, '0')}`);
    for (const b of c?.badges || []) facts.push(`badge ${b.name}: ${b.text}`);
    console.log(`  ${p.id} ${p.name} (${sd.team}): ${facts.join('; ')}`);
  }
  console.log('');
}
