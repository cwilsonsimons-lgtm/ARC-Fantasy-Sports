#!/usr/bin/env node
// Playoff chances from the newest game-day snapshot, for the headline blurbs.
//
//   node tools/gameday/odds.mjs [snapshot.json]
//
// Simulates the rest of the week 20,000 times: each team's final score is its
// projected final (points so far plus what its starters have left) give or take
// about 7 points per starter yet to play and 4 per starter mid-game, the same
// spread the snapshot's win chances use. Each team plays its matchup and the
// median (top half of the week's scores wins). Records come from docs/data.js
// through last week; ties in the standings go to points for. Prints each team's
// chance of a top-N finish (N = the league's playoff spots), clinched/out when
// (CLINCHED / ELIMINATED) only when no result still possible changes it, and the
// chance of each team's matchup and median win.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
let file = process.argv[2];
if (!file) {
  const base = path.join(ROOT, 'gameday', 'snapshots');
  const dirs = fs.readdirSync(base).filter(d => /^\d{4}-w\d+$/.test(d)).sort((a, b) => {
    const [sa, wa] = a.split('-w').map(Number), [sb, wb] = b.split('-w').map(Number); return sa - sb || wa - wb; });
  const dir = path.join(base, dirs.at(-1));
  file = path.join(dir, fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort().at(-1));
}
const snap = JSON.parse(fs.readFileSync(file, 'utf8'));
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'data.js'), 'utf8'), ctx);
const season = ctx.window.RECORDS.seasons.find(s => s.season === snap.season);
if (!season) throw new Error(`no ${snap.season} standings in docs/data.js`);
if (season.weeksPlayed !== snap.week - 1) throw new Error(`docs/data.js standings run through week ${season.weeksPlayed}; this needs them through week ${snap.week - 1}`);
if (snap.week >= season.playoffStart) { console.log(`Week ${snap.week} is a playoff week; no playoff race.`); process.exit(0); }
const lastReg = season.playoffStart - 1, nPO = season.playoffTeams;
if (snap.week !== lastReg) console.log(`Note: ${lastReg - snap.week} more regular-season week(s) after this one are not simulated; treat these as this week's swing only.`);

const st = Object.fromEntries(season.standings.map(r => [r.owner, r]));
const T = snap.teams.map(t => {
  const sd = Math.sqrt(t.starters.reduce((v, s) => v + (s.state === 'pre' ? 49 : s.state === 'live' ? (s.gameLeft ?? 16 / 49) * 49 : 0), 0));
  return { owner: t.owner, team: t.team, pts: t.pts, mean: t.projFinal, sd, matchup: t.matchup, w: st[t.owner].w, pf: st[t.owner].pf };
});
const opp = {};
for (const m of snap.matchups) { opp[m.a] = m.b; opp[m.b] = m.a; }
const N = 20000, half = Math.floor(T.length / 2);
const made = Object.fromEntries(T.map(t => [t.owner, 0])), h2h = { ...made }, med = { ...made };
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
for (let i = 0; i < N; i++) {
  const sc = {};
  for (const t of T) sc[t.owner] = Math.max(t.pts, t.mean + t.sd * gauss());
  const order = [...T].sort((a, b) => sc[b.owner] - sc[a.owner]);
  const top = new Set(order.slice(0, half).map(t => t.owner));
  const fin = T.map(t => {
    const hw = opp[t.owner] && sc[t.owner] > sc[opp[t.owner]] ? 1 : 0, mw = top.has(t.owner) ? 1 : 0;
    h2h[t.owner] += hw; med[t.owner] += mw;
    return { o: t.owner, w: t.w + hw + mw, pf: t.pf + sc[t.owner] };
  }).sort((a, b) => b.w - a.w || b.pf - a.pf);
  fin.slice(0, nPO).forEach(x => made[x.o]++);
}
// Clinched / eliminated for certain: every matchup winner and median result still
// possible (a decided matchup keeps its winner; once every team is done the median
// is fixed). A tie on wins counts as settled only when both teams are done, by points for.
const decidedWin = {};
for (const m of snap.matchups) if (m.decided) decidedWin[m.winA === 1 ? m.a : m.winA === 0 ? m.b : ''] = true;
const pairs = snap.matchups.map(m => [m.a, m.b]);
const settled = {};
for (const t of T) settled[t.owner] = { in: true, out: true };
const owners = T.map(t => t.owner), base = Object.fromEntries(T.map(t => [t.owner, t.w]));
const done = Object.fromEntries(snap.teams.map(t => [t.owner, !t.left.length]));
const finalPF = Object.fromEntries(T.map(t => [t.owner, Math.round((t.pf + t.pts) * 100)]));
const combos = (arr, k, start = 0, cur = [], out = []) => { if (cur.length === k) { out.push(new Set(cur)); return out; } for (let i = start; i < arr.length; i++) { cur.push(arr[i]); combos(arr, k, i + 1, cur, out); cur.pop(); } return out; };
const medSets = snap.allDone ? [new Set([...T].sort((a, b) => b.pts - a.pts).slice(0, half).map(t => t.owner))] : combos(owners, half);
for (let mask = 0; mask < 1 << pairs.length; mask++) {
  const winners = pairs.map(([a, b], i) => (mask >> i) & 1 ? b : a);
  if (pairs.some(([a, b], i) => (decidedWin[a] && winners[i] !== a) || (decidedWin[b] && winners[i] !== b))) continue;
  const ws = new Set(winners);
  for (const ms of medSets) {
    const fw = Object.fromEntries(owners.map(o => [o, base[o] + (ws.has(o) ? 1 : 0) + (ms.has(o) ? 1 : 0)]));
    for (const o of owners) {
      // A tie on wins between two teams that are both done is settled by points for.
      const fixedPair = x => done[x] && done[o];
      const above = owners.filter(x => x !== o && (fw[x] > fw[o] || (fw[x] === fw[o] && fixedPair(x) && finalPF[x] > finalPF[o]))).length;
      const tied = owners.filter(x => x !== o && fw[x] === fw[o] && !(fixedPair(x) && finalPF[x] !== finalPF[o])).length;
      if (above + tied >= nPO) settled[o].in = false;   // could miss (or sit in a points tiebreak)
      if (above < nPO) settled[o].out = false;           // could still get in (or sit in a points tiebreak)
    }
  }
}
const pct = (x, o) => {
  if (settled[o].in) return 'CLINCHED';
  if (settled[o].out) return 'ELIMINATED';
  const p = 100 * x / N;
  return p > 99.5 ? '>99%' : p < 0.5 ? '<1%' : `${Math.round(p)}%`;
};
console.log(`Playoff chances, week ${snap.week} as of ${new Date(snap.taken).toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' })} CT (${N.toLocaleString()} simulations; ${nPO} spots; ties on points for):`);
for (const t of [...T].sort((a, b) => made[b.owner] - made[a.owner] || b.w - a.w)) {
  console.log(`  ${t.team.padEnd(18)} ${String(st[t.owner].w + '-' + st[t.owner].l).padEnd(6)} playoffs ${pct(made[t.owner], t.owner).padEnd(10)} · wins matchup ${Math.round(100 * h2h[t.owner] / N)}% · beats median ${Math.round(100 * med[t.owner] / N)}% · ${t.pts.toFixed(1)} pts, projected ${t.mean.toFixed(1)}`);
}
console.log('CLINCHED / ELIMINATED are settled by every result still possible. Anything else is a chance: never write "clinched" or "out" for it.');
