// Game-day snapshot: saves the week in progress, exactly as Sleeper has it right
// now, to gameday/snapshots/<season>-w<week>/<UTC time>.json. Each file is
// written once and never overwritten. If any fetch fails, nothing is saved and
// it exits with an error (no snapshot, no headline).
//
// Per team: score, every starter's points, whether his game is done, live, still
// to come, a bye or he's out; projected final; players left. Per matchup: the
// win chance from current points plus what's left to play.
//   NODE_USE_ENV_PROXY=1 node tools/gameday/snapshot.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const LEAGUE = '1312045587541020672';
const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };

try {
  const ctx = { window: {} }; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', 'data.js'), 'utf8'), ctx);
  const D = ctx.window.RECORDS;

  const st = await J('https://api.sleeper.app/v1/state/nfl');
  const season = +st.season, week = +st.week;
  if (st.season_type !== 'regular' && st.season_type !== 'post') throw new Error(`no games: ${st.season_type}`);
  const [league, rosters, users, ms, stats, proj, sched] = await Promise.all([
    J(`https://api.sleeper.app/v1/league/${LEAGUE}`),
    J(`https://api.sleeper.app/v1/league/${LEAGUE}/rosters`),
    J(`https://api.sleeper.app/v1/league/${LEAGUE}/users`),
    J(`https://api.sleeper.app/v1/league/${LEAGUE}/matchups/${week}`),
    J(`https://api.sleeper.app/v1/stats/nfl/regular/${season}/${week}`),
    J(`https://api.sleeper.com/projections/nfl/${season}/${week}?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K&position[]=DEF`),
    J(`https://api.sleeper.com/schedule/nfl/regular/${season}`),
  ]);
  if (!ms.length) throw new Error('no matchups this week');

  const sc = league.scoring_settings;
  const score = s => { let t = 0; for (const k in sc) if (s && s[k]) t += s[k] * sc[k]; return Math.round(t * 100) / 100; };
  const game = {}; // NFL team -> 'pre_game' | 'in_game' (older seasons: 'in_progress') | 'complete'
  for (const g of sched.filter(g => +g.week === week)) game[g.home] = game[g.away] = g.status;
  // How much of each live game is left, from ESPN's game clock (fraction of 60 minutes;
  // overtime counts as nearly done). Without it, a live player is guessed at half his
  // remaining projection.
  const ESPN = { WSH: 'WAS' }, gameLeft = {};
  try {
    const sb = await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?week=${week}&seasontype=2&dates=${season}`);
    for (const e of sb.events || []) {
      const c = e.competitions?.[0], s = c?.status; if (s?.type?.state !== 'in') continue;
      const [mm, ss] = String(s.displayClock || '0:00').split(':').map(Number), per = +s.period || 1;
      const frac = Math.max(0, Math.min(1, (Math.max(0, 4 - per) * 900 + (per <= 4 ? (mm * 60 + (ss || 0)) : 0)) / 3600));
      for (const t of c.competitors || []) gameLeft[ESPN[t.team?.abbreviation] || t.team?.abbreviation] = frac;
    }
  } catch { /* clock unavailable: fall back to the half guess */ }
  // A live player's points still to come: the share of his game left times a scoring rate
  // that starts at his projection and moves to his actual pace as the game goes on
  // (rate = left * projection + (1 - left) * pace, pace = points / share played).
  const liveLeft = (pj, pts, left) => Math.max(0, left * (left * pj + pts));
  const P = {};
  for (const p of proj) P[p.player_id] = { name: [p.player?.first_name, p.player?.last_name].filter(Boolean).join(' '), pos: p.player?.position, nfl: p.team, proj: score(p.stats) };
  const ownerOf = Object.fromEntries(rosters.map(r => [r.roster_id, r.owner_id]));
  const teamName = o => users.find(u => u.user_id === o)?.metadata?.team_name || D.owners[o]?.team || '?';
  const who = id => { const c = D.cards?.[id]; return { name: P[id]?.name || c?.name || id, pos: P[id]?.pos || c?.pos || '?', nfl: P[id]?.nfl || c?.nfl || null }; };

  const teams = ms.map(m => {
    const o = ownerOf[m.roster_id];
    const starters = (m.starters || []).filter(id => id && id !== '0').map((id, i) => {
      const w = who(id), pts = Number(m.starters_points?.[i] ?? m.players_points?.[id] ?? 0);
      const g = w.nfl ? game[w.nfl] : null;
      const state = !w.nfl ? 'out' : !g ? 'bye' : g === 'complete' ? 'done' : (g === 'in_game' || g === 'in_progress') ? 'live' : 'pre';
      const pj = P[id]?.proj ?? 0;
      const left = state === 'pre' ? pj : state === 'live' ? (w.nfl in gameLeft ? liveLeft(pj, pts, gameLeft[w.nfl]) : Math.max(0, pj - pts) * 0.5) : 0;
      const gl = state === 'live' && w.nfl in gameLeft ? Math.round(gameLeft[w.nfl] * 1000) / 1000 : undefined;
      return { id, ...w, pts, state, proj: pj, left: Math.round(left * 100) / 100, ...(gl !== undefined && { gameLeft: gl }), played: !!stats[id]?.gp };
    });
    const startSet = new Set(m.starters || []);
    const bench = (m.players || []).filter(id => !startSet.has(id)).map(id => ({ id, ...who(id), pts: Number(m.players_points?.[id] ?? 0) }));
    const pts = Number(m.custom_points ?? m.points ?? 0);
    const left = starters.filter(s => s.state === 'pre' || s.state === 'live');
    return { owner: o, team: teamName(o), matchup: m.matchup_id, pts, projFinal: Math.round((pts + starters.reduce((t, s) => t + s.left, 0)) * 100) / 100,
      left: left.map(s => ({ id: s.id, name: s.name, state: s.state })), starters, bench };
  });

  // Win chance: projected margin over the spread left to play (about 7 points per
  // player yet to start; mid-game, that spread times the share of the game left, or 4 without a clock). No one left on either side: decided.
  const phi = x => 0.5 * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3)));
  const byM = {};
  for (const t of teams) if (t.matchup) (byM[t.matchup] ||= []).push(t);
  const matchups = Object.values(byM).filter(p => p.length === 2).map(([a, b]) => {
    const sd = Math.sqrt([...a.starters, ...b.starters].reduce((v, s) => v + (s.state === 'pre' ? 49 : s.state === 'live' ? (s.gameLeft ?? 16 / 49) * 49 : 0), 0));
    const margin = a.projFinal - b.projFinal;
    const decided = !a.left.length && !b.left.length;
    const winA = decided ? (a.pts > b.pts ? 1 : a.pts < b.pts ? 0 : 0.5) : sd ? phi(margin / sd) : (margin > 0 ? 1 : margin < 0 ? 0 : 0.5);
    return { id: a.matchup, a: a.owner, b: b.owner, aPts: a.pts, bPts: b.pts, winA: Math.round(winA * 1000) / 1000, decided };
  });
  // The league median that week, if every team is done.
  const allDone = teams.every(t => !t.left.length);

  const taken = new Date();
  const dir = path.join(ROOT, 'gameday', 'snapshots', `${season}-w${week}`);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, taken.toISOString().replace(/:\d\d\.\d+Z$/, 'Z').replace(/:/g, '') + '.json');
  if (fs.existsSync(file)) throw new Error(`${path.relative(ROOT, file)} already exists; snapshots are never overwritten`);
  fs.writeFileSync(file, JSON.stringify({ taken: taken.toISOString(), season, week, allDone, games: game, teams, matchups }, null, 1));
  const live = Object.values(game).filter(s => s === 'in_game' || s === 'in_progress').length / 2, done = Object.values(game).filter(s => s === 'complete').length / 2;
  console.log(`Saved ${path.relative(ROOT, file)}: week ${week}, ${done} NFL games final, ${live} live, ${matchups.filter(m => m.decided).length}/${matchups.length} matchups decided.`);
} catch (e) {
  console.error(`Snapshot failed, nothing saved: ${e.message}`);
  process.exit(1);
}
