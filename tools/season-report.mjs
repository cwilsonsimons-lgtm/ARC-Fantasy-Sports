// End-of-season reports: one per team, written once its season is over, shown at the
// top of its team page (docs/team.html) from docs/season-reports.js.
//
//   NODE_USE_ENV_PROXY=1 node tools/season-report.mjs status
//       Every team: is its season over, and is its report written?
//   NODE_USE_ENV_PROXY=1 node tools/season-report.mjs stats <owner id>
//       The numbers for one team's report, as JSON, to write the story from.
//   NODE_USE_ENV_PROXY=1 node tools/season-report.mjs write <owner id> <draft.json>
//       draft.json is {"title": "...", "text": ["paragraph", ...]}. Freezes the numbers
//       as they are now and saves the report. Refuses if the team's season isn't over.
//
// A season is over for a team that missed the playoffs (once the regular season is
// final), for one knocked out of the winners bracket, and for the champion.
// Numbers come from Sleeper and docs/data.js; refresh the scores first.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const FILE = path.join(ROOT, 'docs', 'season-reports.js');
const LEAGUE = '1312045587541020672';
const J = async u => { const r = await fetch(u); if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); };
const r1 = n => Math.round(n * 10) / 10;
const ORD = n => n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th');
const RND = ['', '1st', '2nd', '3rd', '4th'];

const load = (file, key) => { const ctx = { window: {} }; vm.createContext(ctx); if (fs.existsSync(file)) vm.runInContext(fs.readFileSync(file, 'utf8'), ctx); return ctx.window[key]; };
const D = load(path.join(ROOT, 'docs', 'data.js'), 'RECORDS');
const REPORTS = load(FILE, 'SEASON_REPORTS') || {};

const [st, league, rosters, wb, traded] = await Promise.all([
  J('https://api.sleeper.app/v1/state/nfl'),
  J(`https://api.sleeper.app/v1/league/${LEAGUE}`),
  J(`https://api.sleeper.app/v1/league/${LEAGUE}/rosters`),
  J(`https://api.sleeper.app/v1/league/${LEAGUE}/winners_bracket`),
  J(`https://api.sleeper.app/v1/league/${LEAGUE}/traded_picks`),
]);
const season = +league.season, pStart = +league.settings.playoff_week_start, spots = +league.settings.playoff_teams;
let regDone = st.season_type !== 'regular' || +st.week >= pStart || +st.season > season;
if (!regDone && +st.week === pStart - 1) {
  const sched = await J(`https://api.sleeper.com/schedule/nfl/regular/${season}`);
  const last = sched.filter(g => +g.week === pStart - 1);
  regDone = last.length > 0 && last.every(g => g.status === 'complete');
}

const dec = (a, b) => (a || 0) + (b || 0) / 100;
const T = rosters.map(r => {
  const s = r.settings;
  return { rid: r.roster_id, owner: r.owner_id, w: s.wins, l: s.losses, t: s.ties, pf: dec(s.fpts, s.fpts_decimal), pa: dec(s.fpts_against, s.fpts_against_decimal), max: dec(s.ppts, s.ppts_decimal) };
});
T.sort((a, b) => b.w - a.w || b.pf - a.pf).forEach((t, i) => { t.seed = i + 1; });
T.forEach(t => { t.eff = t.max ? t.pf / t.max : 0; });
const rank = (k, t) => 1 + T.filter(x => x[k] > t[k]).length;
const byRid = Object.fromEntries(T.map(t => [t.rid, t])), byOwner = Object.fromEntries(T.map(t => [t.owner, t]));
const teamName = o => (D.owners[o] || {}).team || '?';

// Sleeper fills in a bracket round only once the week is scored; once the NFL has moved
// on past a playoff week, read that round from its final matchup scores instead.
for (const m of wb) {
  const wk = pStart + m.r - 1;
  if (m.w != null || m.t1 == null || m.t2 == null || !(+st.season > season || +st.week > wk)) continue;
  const rows = await J(`https://api.sleeper.app/v1/league/${LEAGUE}/matchups/${wk}`);
  const a = rows.find(x => x.roster_id === m.t1)?.points, b = rows.find(x => x.roster_id === m.t2)?.points;
  if (a != null && b != null && a !== b) { m.w = a > b ? m.t1 : m.t2; m.l = a > b ? m.t2 : m.t1; }
}

// Where each team's season ended, if it has.
const lastRound = Math.max(0, ...wb.map(m => m.r));
const ROUND = r => r === lastRound ? 'the championship' : r === lastRound - 1 ? 'the semifinals' : 'the Play-in';
function ended(t) {
  if (t.seed > spots) return regDone ? { over: true, finish: `Missed the playoffs · ${ORD(t.seed)} of ${T.length}`, week: pStart - 1 } : { over: false };
  for (const m of [...wb].sort((a, b) => a.r - b.r)) {
    if (m.p && m.p !== 1) continue; // placement games come after the season is already over
    if (m.l === t.rid) return { over: true, finish: m.p === 1 ? 'Runner-up' : `Lost in ${ROUND(m.r)}`, week: pStart + m.r - 1 };
    if (m.p === 1 && m.w === t.rid) return { over: true, finish: 'Champion', week: pStart + m.r - 1 };
  }
  return { over: false };
}

// Next season's picks this team holds.
function picks(rid) {
  const next = String(season + 1), out = [];
  const rounds = +league.settings.draft_rounds || 4;
  for (let rd = 1; rd <= rounds; rd++) for (const t of T) {
    const moves = traded.filter(p => p.season === next && +p.round === rd && p.roster_id === t.rid);
    const holder = moves.length ? moves[moves.length - 1].owner_id : t.rid;
    if (holder === rid) out.push({ round: rd, label: `${RND[rd]}${t.rid === rid ? ' (own)' : ` (${teamName(t.owner)})`}` });
  }
  return { season: +next, list: out.map(p => p.label) };
}

function stats(owner) {
  const t = byOwner[owner]; if (!t) throw new Error(`no team for owner ${owner}`);
  const DT = D.teams[owner] || {}, e = ended(t);
  const games = (DT.strip || []).filter(g => g.kind === 'Regular' || !g.kind);
  const best = games.reduce((a, g) => !a || g.pts > a.pts ? g : a, null), worst = games.reduce((a, g) => !a || g.pts < a.pts ? g : a, null);
  const g2 = g => g && { week: g.week, pts: r1(g.pts), opp: r1(g.opp), oppTeam: teamName(g.oppOwner), res: g.res };
  const sc = DT.scored || [], mvp = sc[0], benchKing = [...sc].sort((a, b) => b.bench - a.bench)[0];
  const lot = ((D.lottery || {}).entries || []).find(x => x.owner === owner);
  const S = (D.seasons || []).find(s => +s.season === season) || {}, row = (S.standings || []).find(s => s.owner === owner) || {};
  const call = (S.worstCalls || []).filter(c => +c.season === season && c.owner === owner).sort((a, b) => b.diff - a.diff)[0];
  return {
    season, owner, team: teamName(owner), over: e.over, finish: e.finish || null, endedWeek: e.week || null,
    record: `${t.w}-${t.l}${t.t ? '-' + t.t : ''}`, h2h: row.h2h ? row.h2h.slice(0, row.h2h[2] ? 3 : 2).join('-') : null, median: row.med ? row.med.join('-') : null,
    seed: t.seed, teams: T.length,
    pf: r1(t.pf), pfRank: rank('pf', t), pa: r1(t.pa), paRank: rank('pa', t), maxPf: r1(t.max), maxRank: rank('max', t),
    eff: Math.round(t.eff * 1000) / 10, effRank: rank('eff', t),
    best: g2(best), worst: g2(worst),
    mvp: mvp && { id: mvp.id, name: mvp.name, pos: mvp.pos, nfl: mvp.nfl, pts: r1(mvp.pts), share: Math.round(mvp.share * 100) },
    bench: benchKing && benchKing.bench > 0 ? { id: benchKing.id, name: benchKing.name, pos: benchKing.pos, nfl: benchKing.nfl, pts: r1(benchKing.bench) } : null,
    worstCall: call ? { week: call.week, benched: call.benchedName, bpts: r1(call.bpts), started: call.startedName, spts: r1(call.spts) } : null,
    lottery: lot ? { odds: lot.odds, holderTeam: lot.holder === owner ? null : lot.holderTeam } : null,
    picks: picks(t.rid),
  };
}

const [cmd, owner, draft] = process.argv.slice(2);
if (cmd === 'status') {
  for (const t of [...T].sort((a, b) => a.seed - b.seed)) {
    const e = ended(t), done = !!(REPORTS[season] || {})[t.owner];
    console.log(`${String(t.seed).padStart(2)}. ${teamName(t.owner).padEnd(18)} ${t.owner}  ${e.over ? 'OVER: ' + e.finish : 'still playing'}${e.over ? (done ? '  · report written' : '  · REPORT NEEDED') : ''}`);
  }
} else if (cmd === 'stats') {
  console.log(JSON.stringify(stats(owner), null, 2));
} else if (cmd === 'write') {
  const s = stats(owner), d = JSON.parse(fs.readFileSync(draft, 'utf8'));
  if (!s.over) throw new Error(`${s.team}'s season isn't over`);
  if (!d.title || !Array.isArray(d.text) || !d.text.length) throw new Error('draft needs a title and a text array');
  const bad = [d.title, ...d.text].join(' ').match(/\p{Extended_Pictographic}|\b(ARI|ATL|BAL|BUF|CAR|CHI|CIN|CLE|DAL|DEN|DET|GB|HOU|IND|JAX|KC|LAC|LAR|LV|MIA|MIN|NE|NO|NYG|NYJ|PHI|PIT|SEA|SF|TB|TEN|WAS)\b/u);
  if (bad) throw new Error(`no emoji or team abbreviations: "${bad[0]}"`);
  delete s.over;
  REPORTS[season] = { ...(REPORTS[season] || {}), [owner]: { ...s, title: d.title, text: d.text, written: new Date().toISOString() } };
  fs.writeFileSync(FILE, `// End-of-season reports, one per team once its season is over. Written by\n// tools/season-report.mjs; shown at the top of each team page.\nwindow.SEASON_REPORTS = ${JSON.stringify(REPORTS, null, 1)};\n`);
  console.log(`saved ${s.team} (${s.finish})`);
} else {
  console.log('usage: season-report.mjs status | stats <owner id> | write <owner id> <draft.json>');
  process.exit(1);
}
