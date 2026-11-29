// Game-day timeline: compares every snapshot of a week, matchup by matchup, and
// prints what happened between them, for picking the headline's story:
// lead changes, comebacks, the biggest win-chance swing, who scored most since
// the last snapshot, lineup moves, lineup calls that decided a game, who still
// has players left, plus the last three headlines (so the story is new).
//   node tools/gameday/timeline.mjs [season-wN]      (default: the newest week)
//   add --json for the raw data
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const base = path.join(ROOT, 'gameday', 'snapshots');
const args = process.argv.slice(2);
const wk = args.find(a => /^\d{4}-w\d+$/.test(a)) || fs.readdirSync(base).filter(d => /^\d{4}-w\d+$/.test(d))
  .sort((a, b) => { const [ys, ws] = a.split('-w').map(Number), [yt, wt] = b.split('-w').map(Number); return ys - yt || ws - wt; }).pop();
const files = fs.readdirSync(path.join(base, wk)).filter(f => f.endsWith('.json')).sort();
if (!files.length) { console.log(`No snapshots for ${wk}.`); process.exit(1); }
const snaps = files.map(f => ({ file: f, ...JSON.parse(fs.readFileSync(path.join(base, wk, f), 'utf8')) }));
const last = snaps[snaps.length - 1], prev = snaps[snaps.length - 2] || null;
const f1 = n => Number(n).toFixed(1), pct = n => Math.round(n * 100) + '%';
const when = s => new Date(s.taken).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' });
const team = (s, o) => s.teams.find(t => t.owner === o);

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'art-auto.js'), 'utf8'), ctx);
const recent = (ctx.window.RECORDS_ART_AUTO?.headlines || []).slice(0, 3);

// Lineup slots a benched player could have filled (same position, or a flex).
const fits = (bpos, spos, slotFlex) => bpos === spos || slotFlex;

const out = { week: wk, snapshots: snaps.map(s => s.taken), recentHeadlines: recent.map(h => ({ key: h.key, title: h.title, blurb: h.blurb })), matchups: [], sinceLast: [], lineupMoves: [] };
for (const m of last.matchups) {
  const hist = snaps.map(s => { const x = s.matchups.find(y => y.id === m.id) || s.matchups.find(y => y.a === m.a || y.b === m.a); return x && { taken: s.taken, a: x.a === m.a ? x.aPts : x.bPts, b: x.a === m.a ? x.bPts : x.aPts, win: x.a === m.a ? x.winA : 1 - x.winA, decided: x.decided }; }).filter(Boolean);
  let changes = 0, worstA = 0, worstB = 0, swing = { d: 0 };
  hist.forEach((h, i) => {
    worstA = Math.min(worstA, h.a - h.b); worstB = Math.min(worstB, h.b - h.a);
    if (i) {
      const p = hist[i - 1];
      if (Math.sign(h.a - h.b) && Math.sign(p.a - p.b) && Math.sign(h.a - h.b) !== Math.sign(p.a - p.b)) changes++;
      const d = h.win - p.win; if (Math.abs(d) > Math.abs(swing.d)) swing = { d, from: p.win, to: h.win, at: h.taken };
    }
  });
  const A = team(last, m.a), B = team(last, m.b), lead = m.aPts >= m.bPts ? 'a' : 'b';
  const comeback = lead === 'a' ? -worstA : -worstB; // biggest deficit the leader climbed out of
  // A lineup call that decided it: in a decided game, a benched player who
  // outscored a started one at his position by more than the final margin.
  let call = null;
  if (m.decided) for (const [T, O] of [[A, B], [B, A]]) {
    if (T.pts >= O.pts) continue;
    const margin = O.pts - T.pts;
    for (const s of T.starters) for (const b of T.bench) if (fits(b.pos, s.pos, false) && b.pts - s.pts > margin && (!call || b.pts - s.pts > call.diff))
      call = { team: T.team, benched: b.name, bpts: b.pts, started: s.name, spts: s.pts, diff: Math.round((b.pts - s.pts) * 100) / 100, lostBy: Math.round(margin * 100) / 100 };
  }
  out.matchups.push({
    teams: `${A.team} vs ${B.team}`, score: `${f1(m.aPts)}–${f1(m.bPts)}`, decided: m.decided,
    winChance: m.decided ? null : `${A.team} ${pct(m.winA)}`, projected: `${f1(A.projFinal)}–${f1(B.projFinal)}`,
    leftToPlay: { [A.team]: A.left.map(x => `${x.name}${x.state === 'live' ? ' (live)' : ''}`), [B.team]: B.left.map(x => `${x.name}${x.state === 'live' ? ' (live)' : ''}`) },
    leadChanges: changes, comeback: comeback > 0 ? `${lead === 'a' ? A.team : B.team} came back from ${f1(comeback)} down` : null,
    biggestSwing: swing.at ? `${A.team} ${pct(swing.from)} → ${pct(swing.to)} by ${when({ taken: swing.at })}` : null,
    decidingCall: call && `${call.team} benched ${call.benched} (${f1(call.bpts)}) for ${call.started} (${f1(call.spts)}) and lost by ${f1(call.lostBy)}`,
    history: hist.map(h => `${when(h)}: ${f1(h.a)}–${f1(h.b)}${h.decided ? ' final' : ` (${A.team} ${pct(h.win)})`}`),
  });
}
if (prev) {
  const before = {};
  for (const t of prev.teams) for (const s of t.starters) before[s.id] = s.pts;
  const deltas = last.teams.flatMap(t => t.starters.map(s => ({ name: s.name, team: t.team, gained: Math.round((s.pts - (before[s.id] ?? 0)) * 100) / 100, pts: s.pts })))
    .filter(x => x.gained > 0).sort((a, b) => b.gained - a.gained).slice(0, 5);
  out.sinceLast = deltas.map(d => `${d.name} (${d.team}) +${f1(d.gained)}, ${f1(d.pts)} total`);
  for (const t of last.teams) {
    const p = team(prev, t.owner); if (!p) continue;
    const was = new Set(p.starters.map(s => s.id)), now = new Set(t.starters.map(s => s.id));
    const inn = t.starters.filter(s => !was.has(s.id)).map(s => s.name), outt = p.starters.filter(s => !now.has(s.id)).map(s => s.name);
    if (inn.length || outt.length) out.lineupMoves.push(`${t.team}: in ${inn.join(', ') || '—'}; out ${outt.join(', ') || '—'}`);
  }
}
const top = last.teams.flatMap(t => t.starters.map(s => ({ ...s, team: t.team }))).sort((a, b) => b.pts - a.pts).slice(0, 3);
out.topScorers = top.map(s => `${s.name} (${s.team}) ${f1(s.pts)}`);

if (args.includes('--json')) { console.log(JSON.stringify(out, null, 1)); process.exit(0); }
console.log(`${wk}: ${snaps.length} snapshot(s), latest ${when(last)}${prev ? `, previous ${when(prev)}` : ''}`);
console.log(`Last headlines: ${out.recentHeadlines.map(h => `"${h.title}"`).join(' · ') || 'none'}`);
console.log(`Top scorers this week: ${out.topScorers.join(' · ')}`);
if (prev) console.log(`Since the last snapshot: ${out.sinceLast.join(' · ') || 'no new points'}`);
if (out.lineupMoves.length) console.log(`Lineup moves: ${out.lineupMoves.join(' | ')}`);
for (const m of out.matchups) {
  console.log(`\n${m.teams}: ${m.score}${m.decided ? ' FINAL' : ` · win chance ${m.winChance} · projected ${m.projected}`}`);
  if (!m.decided) for (const [t, l] of Object.entries(m.leftToPlay)) if (l.length) console.log(`  ${t} still has: ${l.join(', ')}`);
  for (const k of ['comeback', 'biggestSwing', 'decidingCall']) if (m[k]) console.log(`  ${k}: ${m[k]}`);
  if (m.leadChanges) console.log(`  lead changes: ${m.leadChanges}`);
  if (m.history.length > 1) console.log(`  ${m.history.join(' → ')}`);
}
