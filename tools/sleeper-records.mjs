#!/usr/bin/env node
// Build records/data.js — the City Boys Dynasty Record Book — from the Sleeper API.
//
//   node tools/sleeper-records.mjs [leagueId] [--cache <dir>]
//
// Walks previous_league_id back to the league's first season, pulls every week's
// matchups, and computes the records the page shows. Everything is derived from
// Sleeper's own scores (starters_points / players_points), so the numbers match
// what the app shows.
//
// What counts as a game:
//   * Regular season (weeks before playoff_week_start): the head-to-head game, plus
//     — because the league plays the median (league_average_match) — a second
//     result against the week's median score. Both count toward win-loss records.
//   * Playoff weeks: only teams in a bracket game that week. Winners bracket games
//     are "Playoffs" (the 1st-place game is the "Championship"); losers bracket
//     games are "Consolation". A team on a bye or already out does not count,
//     so meaningless week-17 lineups never set a record.
//
// --cache <dir> keeps raw API responses on disk (handy while iterating; the player
// database alone is ~14 MB). Without it, everything is fetched fresh.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const API = 'https://api.sleeper.app/v1';
const DEFAULT_LEAGUE = '1312045587541020672'; // City Boys Dynasty, 2026

const args = process.argv.slice(2);
const cacheAt = args.indexOf('--cache');
const CACHE = cacheAt >= 0 ? args.splice(cacheAt, 2)[1] : null;
const LEAGUE = args[0] || DEFAULT_LEAGUE;
if (CACHE) fs.mkdirSync(CACHE, { recursive: true });

async function get(p, { fresh = false } = {}) { // fresh: skip the cache (live data)
  // A path is on api.sleeper.app; a full URL (api.sleeper.com) is fetched as is.
  const url = p.startsWith('http') ? p : API + p;
  const file = CACHE && path.join(CACHE, url.replace(/^https:\/\/[^/]+\//, '').replace(/[^\w.-]+/g, '_') + '.json');
  if (file && !fresh && fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const text = await res.text();
      if (file) fs.writeFileSync(file, text);
      return JSON.parse(text);
    } catch (e) {
      if (attempt >= 4) throw new Error(`GET ${p}: ${e.message}`);
      await new Promise(r => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}

const r2 = n => Math.round(n * 100) / 100;
const by = (k, dir = -1) => (a, b) => dir * (a[k] - b[k]);

// ---------- fetch ----------
const nfl = await get('/state/nfl', { fresh: true });
const seasons = [];
for (let id = LEAGUE; id && id !== '0';) {
  const league = await get(`/league/${id}`);
  const [users, rosters, wb, lb] = await Promise.all([
    get(`/league/${id}/users`), get(`/league/${id}/rosters`),
    get(`/league/${id}/winners_bracket`), get(`/league/${id}/losers_bracket`),
  ]);
  const s = league.settings;
  const lastWeek = league.status === 'complete'
    ? (s.last_scored_leg || 17)
    // Once the NFL has moved on to the next week, the last one counts as played even
    // before Sleeper marks it scored (that waits on stat corrections; the Wednesday
    // refresh picks up any change).
    : nfl.season === league.season ? Math.min(18, Math.max(s.last_scored_leg || 0, nfl.week - 1)) : Math.min(s.last_scored_leg || 0, 18);
  const weeks = [];
  for (let w = 1; w <= lastWeek; w++) weeks.push({ week: w, rows: await get(`/league/${id}/matchups/${w}`) });
  // The same for the playoff bracket: Sleeper fills in a round's winners only once the
  // week is scored, so a finished round is read from that week's final matchup scores
  // (one week per round).
  if (!s.playoff_round_type) for (const br of [wb || [], lb || []]) for (const g of br) {
    if (g.w != null || g.t1 == null || g.t2 == null) continue;
    const wk = weeks.find(x => x.week === (s.playoff_week_start || 15) + g.r - 1);
    const pts = r => wk?.rows.find(x => x.roster_id === r)?.points;
    const a = pts(g.t1), b = pts(g.t2);
    if (wk && a != null && b != null && a !== b) { g.w = a > b ? g.t1 : g.t2; g.l = a > b ? g.t2 : g.t1; }
  }
  seasons.push({ league, users, rosters, wb: wb || [], lb: lb || [], weeks, lastWeek });
  id = league.previous_league_id;
}
seasons.reverse(); // oldest first
const playersDb = await get('/players/nfl');

// ---------- owners ----------
// Owners are tracked by Sleeper user id, so a team renamed every season stays one owner.
const owners = {};
for (const S of seasons) {
  for (const u of S.users) {
    owners[u.user_id] = {
      id: u.user_id, name: u.display_name, avatar: u.avatar || null,
      team: (u.metadata && u.metadata.team_name) || u.display_name,
    }; // later seasons overwrite: the current name and team name win
  }
  S.rosterOwner = {}; S.teamName = {};
  const um = Object.fromEntries(S.users.map(u => [u.user_id, u]));
  for (const r of S.rosters) {
    S.rosterOwner[r.roster_id] = r.owner_id;
    const u = um[r.owner_id];
    S.teamName[r.roster_id] = (u && u.metadata && u.metadata.team_name) || (u && u.display_name) || `Team ${r.roster_id}`;
  }
}

// ---------- players ----------
const used = new Set();
function player(id) {
  used.add(id);
  const p = playersDb[id] || {};
  const pos = p.position || (p.fantasy_positions || [])[0] || '';
  return {
    id, pos: pos === 'DEF' ? 'D/ST' : pos, nfl: p.team || (pos === 'DEF' ? id : null),
    name: pos === 'DEF' ? `${p.last_name || id} D/ST` : (p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || id),
  };
}

// ---------- games ----------
const games = [];      // one row per team per counted week
const pairings = [];   // head-to-head games
const playerWeeks = []; // starter + bench rows
for (const S of seasons) {
  const season = +S.league.season;
  const pws = S.league.settings.playoff_week_start || 15;
  const median = !!S.league.settings.league_average_match;
  for (const { week, rows } of S.weeks) {
    const byRoster = Object.fromEntries(rows.map(r => [r.roster_id, r]));
    let pairs = []; // [rosterA, rosterB, kind]
    if (week < pws) {
      const m = {};
      for (const r of rows) if (r.matchup_id != null) (m[r.matchup_id] ||= []).push(r.roster_id);
      pairs = Object.values(m).filter(p => p.length === 2).map(p => [...p, 'Regular']);
    } else {
      const round = week - pws + 1;
      for (const [br, kind] of [[S.wb, 'Playoffs'], [S.lb, 'Consolation']]) {
        for (const g of br) {
          if (g.r !== round || g.t1 == null || g.t2 == null) continue;
          pairs.push([g.t1, g.t2, kind === 'Playoffs' && g.p === 1 ? 'Championship' : kind]);
        }
      }
    }
    // A week with no points at all has not been played yet.
    if (!pairs.some(([a, b]) => (byRoster[a]?.points || 0) + (byRoster[b]?.points || 0) > 0)) continue;

    const scores = pairs.flatMap(([a, b]) => [byRoster[a]?.points || 0, byRoster[b]?.points || 0]).sort((x, y) => x - y);
    const med = week < pws && median ? (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2 : null;

    for (const [a, b, kind] of pairs) {
      const A = byRoster[a], B = byRoster[b];
      if (!A || !B) continue;
      pairings.push({ season, week, kind, a: rowRef(S, A), b: rowRef(S, B) });
      for (const [me, opp] of [[A, B], [B, A]]) {
        games.push({
          season, week, kind, owner: S.rosterOwner[me.roster_id], team: S.teamName[me.roster_id],
          pts: r2(me.points), opp: r2(opp.points), oppOwner: S.rosterOwner[opp.roster_id],
          vsMedian: med == null ? null : (me.points > med ? 1 : me.points < med ? -1 : 0),
        });
        const starters = new Set(me.starters);
        me.starters.forEach((pid, i) => {
          if (!pid || pid === '0') return;
          playerWeeks.push({ season, week, kind, owner: S.rosterOwner[me.roster_id], team: S.teamName[me.roster_id],
            pid, pts: r2(me.starters_points[i] || 0), started: true });
        });
        for (const pid of me.players || []) {
          if (starters.has(pid)) continue;
          const pts = (me.players_points || {})[pid];
          if (pts) playerWeeks.push({ season, week, kind, owner: S.rosterOwner[me.roster_id], team: S.teamName[me.roster_id], pid, pts: r2(pts), started: false });
        }
      }
    }
  }
}
function rowRef(S, r) { return { owner: S.rosterOwner[r.roster_id], team: S.teamName[r.roster_id], pts: r2(r.points) }; }

// ---------- records ----------
const first = seasons[0].league.season;
const cur = seasons[seasons.length - 1];
const curSeason = +cur.league.season;
const started = playerWeeks.filter(p => p.started);
const curWeeks = games.filter(g => g.season === curSeason).map(g => g.week);
const latestWeek = curWeeks.length ? Math.max(...curWeeks) : null;

const pw = p => ({ ...player(p.pid), owner: p.owner, team: p.team, season: p.season, week: p.week, kind: p.kind, pts: p.pts });
const gm = g => ({ owner: g.owner, team: g.team, season: g.season, week: g.week, kind: g.kind, pts: g.pts, opp: g.opp, oppOwner: g.oppOwner });

// Sum a player's starts, crediting the team they started for most often.
function totals(rows) {
  const t = {};
  for (const p of rows) {
    const x = (t[p.pid] ||= { pid: p.pid, pts: 0, starts: 0, teams: {} });
    x.pts += p.pts; x.starts++;
    const k = p.owner + '|' + p.team; x.teams[k] = (x.teams[k] || 0) + 1;
  }
  return Object.values(t).map(x => {
    const [owner, team] = Object.entries(x.teams).sort((a, b) => b[1] - a[1])[0][0].split('|');
    return { ...player(x.pid), owner, team, pts: r2(x.pts), starts: x.starts };
  }).sort(by('pts'));
}
// Ties share a rank: 1, 1, 3.
const ranked = (list, k = 'pts') => list.map((x, i) => ({ ...x, rank: list.findIndex(y => y[k] === x[k]) + 1 }));
const top = (list, n, k) => ranked(list.slice(0, n), k);

const best = [...started].sort(by('pts'));
const hiScore = best.filter(p => p.pts === best[0].pts).map(pw);

const POSITIONS = [...new Set(cur.league.roster_positions)]
  .filter(p => ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].includes(p)).map(p => p === 'DEF' ? 'D/ST' : p);
const curTotals = totals(started.filter(p => p.season === curSeason));

const positionKings = seasons.filter(S => S !== cur || S.league.status === 'complete').map(S => {
  const t = totals(started.filter(p => p.season === +S.league.season));
  return { season: +S.league.season, kings: Object.fromEntries(POSITIONS.map(pos => [pos, t.find(x => x.pos === pos) || null])) };
}).reverse();

// Champions & finishes.
const champions = seasons.map(S => {
  const final = S.wb.find(g => g.p === 1);
  const third = S.wb.find(g => g.p === 3);
  if (!final || final.w == null) return { season: +S.league.season, done: false };
  const o = r => r == null ? null : { owner: S.rosterOwner[r], team: S.teamName[r] };
  const pws = S.league.settings.playoff_week_start || 15;
  const titleWeek = pws + Math.max(...S.wb.map(g => g.r)) - 1;
  const rows = S.weeks.find(x => x.week === titleWeek)?.rows || [];
  const ptsOf = r => r2(rows.find(x => x.roster_id === r)?.points || 0);
  const rs = S.rosters.find(r => r.roster_id === final.w)?.settings || {};
  return { season: +S.league.season, done: true, champ: o(final.w), runnerUp: o(final.l), third: o(third && third.w),
    final: { week: titleWeek, w: ptsOf(final.w), l: ptsOf(final.l) }, record: [rs.wins || 0, rs.losses || 0, rs.ties || 0] };
}).reverse();

// All-time owner table.
const table = {};
for (const g of games) {
  const t = (table[g.owner] ||= { owner: g.owner, w: 0, l: 0, t: 0, mw: 0, ml: 0, pf: 0, pa: 0, games: 0, titles: 0, playoffs: 0, playoffW: 0, playoffL: 0, seasons: new Set() });
  t.seasons.add(g.season);
  const res = g.pts > g.opp ? 'w' : g.pts < g.opp ? 'l' : 't';
  if (g.kind === 'Regular') {
    t[res]++; t.pf += g.pts; t.pa += g.opp; t.games++;
    if (g.vsMedian === 1) t.mw++; else if (g.vsMedian === -1) t.ml++;
  } else if (g.kind !== 'Consolation') {
    if (res === 'w') t.playoffW++; else if (res === 'l') t.playoffL++;
  }
}
for (const S of seasons) {
  const seen = new Set();
  for (const g of S.wb) for (const r of [g.t1, g.t2]) if (r != null) seen.add(S.rosterOwner[r]);
  for (const o of seen) if (table[o]) table[o].playoffs++;
}
for (const c of champions) if (c.done && table[c.champ.owner]) table[c.champ.owner].titles++;
const standings = Object.values(table).map(t => ({
  owner: t.owner, w: t.w + t.mw, l: t.l + t.ml, t: t.t, h2h: [t.w, t.l], median: [t.mw, t.ml],
  pct: r2((t.w + t.mw) / Math.max(1, t.w + t.mw + t.l + t.ml + t.t) * 1000) / 1000,
  pf: r2(t.pf), ppg: r2(t.pf / Math.max(1, t.games)), titles: t.titles, playoffs: t.playoffs,
  playoffRecord: [t.playoffW, t.playoffL], seasons: t.seasons.size,
})).sort((a, b) => b.titles - a.titles || b.pct - a.pct || b.pf - a.pf);

const games2 = games.filter(g => g.pts > 0);
const margins = pairings.filter(p => p.a.pts + p.b.pts > 0).map(p => {
  const [w, l] = p.a.pts >= p.b.pts ? [p.a, p.b] : [p.b, p.a];
  return { season: p.season, week: p.week, kind: p.kind, winner: w, loser: l, margin: r2(w.pts - l.pts) };
});

const data = {
  league: { id: LEAGUE, name: cur.league.name, avatar: cur.league.avatar || null, since: +first, season: curSeason,
    latestWeek, games: pairings.length, complete: cur.league.status === 'complete', median: !!cur.league.settings.league_average_match },
  updated: new Date().toISOString(),
  positions: POSITIONS,
  owners,
  champions,
  standings,
  hiScore,
  topScorers: latestWeek ? top([...started].filter(p => p.season === curSeason && p.week === latestWeek).sort(by('pts')).map(pw), 5) : [],
  seasonLeaders: top(curTotals, 5),
  bestByPosition: Object.fromEntries(POSITIONS.map(pos => [pos, top(curTotals.filter(x => x.pos === pos), 3)])),
  positionKings,
  biggestGames: top([...games2].sort(by('pts')).map(gm), 10),
  biggestWeeks: top(best.map(pw), 10),
  mostPoints: top(totals(started), 10),
  bench: top([...playerWeeks].filter(p => !p.started).sort(by('pts')).map(pw), 5),
  blowouts: top([...margins].sort(by('margin')), 5, 'margin'),
  closest: top([...margins].filter(m => m.margin > 0).sort(by('margin', 1)), 5, 'margin'),
  heartbreak: top([...games2].filter(g => g.pts < g.opp).sort(by('pts')).map(gm), 5),
  smallestGames: top([...games2].sort(by('pts', 1)).map(gm), 5),
  highWeeks: top((() => {
    const wk = {};
    for (const g of games) if (g.kind === 'Regular') {
      const k = g.season + ':' + g.week;
      const x = (wk[k] ||= { season: g.season, week: g.week, pts: 0, teams: 0, best: null });
      x.pts += g.pts; x.teams++;
      if (!x.best || g.pts > x.best.pts) x.best = { owner: g.owner, team: g.team, pts: g.pts };
    }
    return Object.values(wk).map(x => ({ ...x, pts: r2(x.pts), avg: r2(x.pts / x.teams) })).sort(by('pts'));
  })(), 5),
  // The week's median: the score every team had to beat for its second win.
  highMedians: top((() => {
    const wk = {};
    for (const g of games) if (g.kind === 'Regular') (wk[g.season + ':' + g.week] ||= { season: g.season, week: g.week, rows: [] }).rows.push(g);
    return Object.values(wk).map(x => {
      const sc = x.rows.map(g => g.pts).sort((a, b) => a - b), n = sc.length;
      const med = n % 2 ? sc[(n - 1) / 2] : (sc[n / 2 - 1] + sc[n / 2]) / 2;
      const missed = x.rows.filter(g => g.pts < med).sort((a, b) => b.pts - a.pts)[0];
      return { season: x.season, week: x.week, pts: r2(med), teams: n,
        missed: missed && { owner: missed.owner, team: missed.team, pts: missed.pts } };
    }).sort(by('pts'));
  })(), 5),
  worstStarts: top([...started].sort(by('pts', 1)).map(pw), 5),
};

// ---------- home page: last week's results and the Post Game ----------
// Everything the front page says about the latest finished week: results, the
// all-play table (how many teams each score would have beaten), the hot streak,
// biggest blowout, luckiest win, bad beat and close call, plus the facts the
// weekly headline is written from (tools/records-art.mjs).
function homePage() {
  const wk = latestWeek; if (!wk) return null;
  const weekGames = pairings.filter(g => g.season === curSeason && g.week === wk);
  const rows = games.filter(g => g.season === curSeason && g.week === wk);
  const scores = rows.map(g => g.pts);
  const allPlay = Object.fromEntries(rows.map(g => [g.owner, [scores.filter(x => x < g.pts).length, scores.filter(x => x > g.pts).length]]));
  const rank = Object.fromEntries(rows.map(g => [g.owner, scores.filter(x => x > g.pts).length + 1]));
  const res = weekGames.map(g => {
    const [w, l] = g.a.pts >= g.b.pts ? [g.a, g.b] : [g.b, g.a];
    return { kind: g.kind, winner: w, loser: l, margin: r2(w.pts - l.pts) };
  });
  // Head-to-head streaks, current season, through this week.
  const streaks = {};
  for (const o of Object.keys(owners)) {
    const mine = games.filter(g => g.season === curSeason && g.owner === o && g.kind !== 'Consolation').sort((a, b) => a.week - b.week);
    let n = 0, type = null;
    for (let i = mine.length - 1; i >= 0; i--) {
      const r = mine[i].pts > mine[i].opp ? 'W' : 'L';
      if (!type) type = r; if (r !== type) break; n++;
    }
    const last3 = mine.slice(-3);
    streaks[o] = { type, n, last3: r2(last3.reduce((t, g) => t + g.pts, 0) / Math.max(1, last3.length)),
      w: mine.filter(g => g.pts > g.opp).length, l: mine.filter(g => g.pts < g.opp).length };
  }
  const hot = Object.entries(streaks).filter(([, s]) => s.type === 'W').sort((a, b) => b[1].n - a[1].n || b[1].last3 - a[1].last3)[0];
  const hotGame = hot && res.find(r => r.winner.owner === hot[0]);
  // Streak snapped: the longest head-to-head win streak (3+) that ended this week.
  const snappedList = [];
  for (const o of Object.keys(owners)) {
    const mine = games.filter(g => g.season === curSeason && g.owner === o && g.kind !== 'Consolation').sort((a, b) => a.week - b.week);
    const now = mine[mine.length - 1]; if (!now || now.week !== wk || !(now.pts < now.opp)) continue;
    let n = 0; for (let i = mine.length - 2; i >= 0 && mine[i].pts > mine[i].opp; i--) n++;
    if (n >= 3) snappedList.push({ owner: o, team: owners[o].team, n, game: res.find(r => r.loser.owner === o) || null });
  }
  snappedList.sort((a, b) => b.n - a.n);
  const snapped = snappedList[0] || null;
  // Still alive: in the regular season with games left, the team with the fewest
  // wins that can still make the playoffs (fewer than playoff_teams teams already
  // out of its reach; a tie goes to points for, so a tie still counts as alive).
  // Records count the median game like the standings do.
  let alive = null, aliveList = [];
  {
    const lg = cur.league, pws = lg.settings.playoff_week_start || 15, nPO = lg.settings.playoff_teams || 6;
    const perWeek = lg.settings.league_average_match ? 2 : 1, left = wk < pws ? pws - 1 - wk : 0;
    const reg = games.filter(g => g.season === curSeason && g.kind === 'Regular' && g.week <= wk);
    const rec = Object.fromEntries(Object.keys(owners).map(o => {
      const mine = reg.filter(g => g.owner === o);
      return [o, { w: mine.filter(g => g.pts > g.opp).length + mine.filter(g => g.vsMedian === 1).length,
        l: mine.filter(g => g.pts < g.opp).length + mine.filter(g => g.vsMedian === -1).length, pf: r2(mine.reduce((x, g) => x + g.pts, 0)), mine }];
    }).filter(([, r]) => r.mine.length));
    const ids = Object.keys(rec), maxW = o => rec[o].w + perWeek * left;
    const canMake = o => ids.filter(x => x !== o && rec[x].w > maxW(o)).length < nPO;
    const clinched = o => ids.filter(x => x !== o && maxW(x) >= rec[o].w).length < nPO;
    for (const x of snappedList) if (rec[x.owner]) Object.assign(x, { w: rec[x.owner].w, l: rec[x.owner].l });
    if (left > 0 && ids.length > nPO) {
      const order = [...ids].sort((a, b) => rec[b].w - rec[a].w || rec[b].pf - rec[a].pf);
      const both = g => g.pts > g.opp && g.vsMedian === 1;
      aliveList = ids.filter(x => canMake(x) && !clinched(x) && order.indexOf(x) >= nPO).sort((a, b) => rec[a].w - rec[b].w || rec[a].pf - rec[b].pf).map(o => {
        const r = rec[o], wkG = r.mine.find(g => g.week === wk);
        return { owner: o, team: owners[o].team, w: r.w, l: r.l, pf: r.pf, gamesLeft: perWeek * left,
          back: Math.max(0, rec[order[nPO - 1]].w - r.w),
          week: wkG ? { won: wkG.pts > wkG.opp, beatMedian: wkG.vsMedian === 1, pts: wkG.pts, opp: wkG.opp, oppTeam: owners[wkG.oppOwner]?.team || null,
            firstSweep: both(wkG) && !r.mine.some(g => g.week < wk && both(g)) } : null };
      });
      alive = aliveList[0] || null;
    }
  }
  const blowout = [...res].sort((a, b) => b.margin - a.margin)[0];
  const close = [...res].sort((a, b) => a.margin - b.margin)[0];
  const lucky = [...res].sort((a, b) => allPlay[a.winner.owner][0] - allPlay[b.winner.owner][0])[0];
  // Benched: the loser who left the most points on his bench, preferring one whose
  // best possible lineup would have won.
  const FITS = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], K: ['K'], DEF: ['D/ST'], FLEX: ['RB', 'WR', 'TE'],
    SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['WR', 'RB'] };
  const slots = cur.league.roster_positions.filter(p => p !== 'BN');
  const order = slots.map((s, i) => [s, i]).sort((a, b) => (FITS[a[0]]?.length || 9) - (FITS[b[0]]?.length || 9));
  const wkRows = cur.weeks.find(x => x.week === wk)?.rows || [];
  const benchedList = res.map(g => {
    const r = wkRows.find(x => cur.rosterOwner[x.roster_id] === g.loser.owner); if (!r) return null;
    const left = (r.players || []).map(id => ({ pos: player(id).pos, pts: r.players_points?.[id] || 0 })).sort((a, b) => b.pts - a.pts);
    let best = 0;
    for (const [sl] of order) { const k = left.findIndex(p => (FITS[sl] || [sl]).includes(p.pos)); if (k >= 0) best += left.splice(k, 1)[0].pts; }
    return { ...g, sat: r2(best - g.loser.pts), optimal: r2(best), cost: best > g.winner.pts };
  }).filter(x => x && x.sat > 0).sort((a, b) => (b.cost - a.cost) || b.sat - a.sat);
  const benched = benchedList[0];
  const badBeat = [...res].sort((a, b) => allPlay[b.loser.owner][0] - allPlay[a.loser.owner][0])[0];
  const best = started.filter(p => p.season === curSeason && p.week === wk).sort((a, b) => b.pts - a.pts)[0];
  const bestBefore = started.filter(p => p.season === curSeason && p.week < wk && p.pid === best.pid).sort((a, b) => b.pts - a.pts)[0];
  const seasonHigh = !started.some(p => p.season === curSeason && p.pts > best.pts);
  const topTeam = [...rows].sort((a, b) => b.pts - a.pts)[0];
  return {
    season: curSeason, week: wk, results: res, allPlay, rank,
    median: (() => { const s = [...scores].sort((a, b) => a - b), n = s.length; return n ? r2(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; })(),
    streak: hot && { owner: hot[0], team: owners[hot[0]].team, ...hot[1], game: hotGame || null },
    snapped, alive,
    // Every candidate for each Post Game spot, best first, so the front page can
    // skip a story the week's headline already told and never show a game twice.
    picks: {
      alive: aliveList, snapped: snappedList,
      hot: Object.entries(streaks).filter(([, s]) => s.type === 'W' && s.n >= 2).sort((a, b) => b[1].n - a[1].n || b[1].last3 - a[1].last3)
        .map(([o, s]) => ({ owner: o, team: owners[o].team, ...s, game: res.find(r => r.winner.owner === o) || null })),
      blowout: [...res].sort((a, b) => b.margin - a.margin),
      lucky: [...res].sort((a, b) => allPlay[a.winner.owner][0] - allPlay[b.winner.owner][0]).map(x => ({ ...x, allPlay: allPlay[x.winner.owner], rank: rank[x.winner.owner] })),
      badBeat: [...res].sort((a, b) => allPlay[b.loser.owner][0] - allPlay[a.loser.owner][0]).map(x => ({ ...x, allPlay: allPlay[x.loser.owner], rank: rank[x.loser.owner] })),
      benched: benchedList,
      close: [...res].sort((a, b) => a.margin - b.margin),
    },
    blowout, close, benched: benched && benched.sat > 0 ? benched : null,
    lucky: lucky && { ...lucky, allPlay: allPlay[lucky.winner.owner], rank: rank[lucky.winner.owner] },
    badBeat: badBeat && { ...badBeat, allPlay: allPlay[badBeat.loser.owner], rank: rank[badBeat.loser.owner] },
    star: best && { ...player(best.pid), pts: best.pts, owner: best.owner, team: best.team, seasonHigh,
      before: bestBefore ? { week: bestBefore.week, pts: bestBefore.pts } : null },
    topTeam: topTeam && { owner: topTeam.owner, team: topTeam.team, pts: topTeam.pts },
  };
}
data.home = homePage();

// ---------- player cards ----------
// Every player the page shows gets a card: for each season, a week-by-week log with the
// real stat line, the points under this league's scoring, who had him on their roster
// that week and whether they started him, plus his rank at his position among players
// rostered in the league that season, and how he first came into the league.
const SLEEPER_COM = 'https://api.sleeper.com';
const score = (st, sc) => { let t = 0; for (const k in sc) if (st[k]) t += st[k] * sc[k]; return r2(t); };
const STAT_KEYS = ['pass_cmp', 'pass_att', 'pass_yd', 'pass_td', 'pass_int', 'rush_att', 'rush_yd', 'rush_td', 'rec_tgt', 'rec', 'rec_yd', 'rec_td'];

const cardIds = new Set();
(function walk(x) {
  if (Array.isArray(x)) return x.forEach(walk);
  if (x && typeof x === 'object') {
    if (x.id && x.pos && x.name && playersDb[x.id]) cardIds.add(x.id);
    Object.values(x).forEach(walk);
  }
})(data);

// Who had whom, week by week, and every league draft pick.
const draftOf = {};
for (const S of seasons) {
  const season = +S.league.season;
  S.rost = {};
  for (const { week, rows } of S.weeks) {
    const m = (S.rost[week] = {});
    for (const r of rows) {
      const st = new Set(r.starters || []);
      for (const pid of r.players || []) m[pid] = { owner: S.rosterOwner[r.roster_id], team: S.teamName[r.roster_id], started: st.has(pid) };
    }
  }
  for (const d of await get(`/league/${S.league.league_id}/drafts`)) {
    if (d.status !== 'complete') continue;
    const kind = (d.settings?.rounds || 0) >= 10 ? 'Startup' : 'Rookie';
    const teams = d.settings?.teams || S.rosters.length;
    for (const pk of await get(`/draft/${d.draft_id}/picks`)) {
      const prev = draftOf[pk.player_id];
      if (prev && prev.season <= season) continue;
      draftOf[pk.player_id] = { season: +d.season, kind, round: pk.round, pick: (pk.pick_no - 1) % teams + 1, overall: pk.pick_no, by: pk.picked_by };
    }
  }
}

// Season points for everyone rostered, to rank each player at his position.
const seasonRank = {}, seasonPts = {};
for (const S of seasons) {
  const season = +S.league.season, sc = S.league.scoring_settings;
  const pool = new Set(Object.values(S.rost).flatMap(Object.keys));
  const tot = {};
  for (let w = 1; w <= S.lastWeek; w++) {
    const st = await get(`/stats/nfl/regular/${season}/${w}`);
    for (const pid of pool) if (st[pid]) tot[pid] = (tot[pid] || 0) + score(st[pid], sc);
  }
  const byPos = {};
  for (const pid of pool) {
    const pos = player(pid).pos;
    (byPos[pos] ||= []).push({ pid, pts: tot[pid] || 0 });
  }
  seasonRank[season] = {}; seasonPts[season] = tot;
  for (const [pos, list] of Object.entries(byPos)) {
    list.sort((a, b) => b.pts - a.pts);
    list.forEach((x, i) => (seasonRank[season][x.pid] = { rank: i + 1, of: list.length }));
  }
}

const schedules = {};
for (const S of seasons) {
  const sch = await get(`${SLEEPER_COM}/schedule/nfl/regular/${S.league.season}`);
  const m = (schedules[S.league.season] = {});
  for (const g of sch) { (m[g.week] ||= new Set()).add(g.home); m[g.week].add(g.away); }
}

// ---------- this week's matchups ----------
// The week being played now (or next): both sides' logos, records and seeds, the
// all-time series between the two owners, and each side's two best starters by
// season points. Team logos are saved into docs/art/logos/ so the page works
// offline and in the published preview.
// Every team's Sleeper logo (its custom team avatar, else the owner's avatar), saved
// locally. Logos dropped into records/art.js override these on the page.
{
  const logoDir = path.join(ROOT, 'docs', 'art', 'logos');
  fs.mkdirSync(logoDir, { recursive: true });
  for (const u of cur.users) {
    const src = u.metadata?.avatar || (u.avatar ? `https://sleepercdn.com/avatars/${u.avatar}` : null);
    if (!src || !owners[u.user_id]) continue;
    try {
      const res = await fetch(src);
      if (!res.ok) throw new Error(res.status);
      const ext = (res.headers.get('content-type') || '').includes('png') ? 'png' : 'jpg';
      const file = `${u.user_id}.${ext}`;
      fs.writeFileSync(path.join(logoDir, file), Buffer.from(await res.arrayBuffer()));
      owners[u.user_id].logo = `art/logos/${file}`;
    } catch (e) { console.warn(`Logo for ${u.display_name}: ${e.message}`); }
  }
}

async function weekPreview() {
  const lg = cur.league, s = lg.settings;
  if (cur.league.status === 'complete') return null;
  const week = nfl.season === lg.season ? Math.max(1, nfl.week) : 1;
  const rows = await get(`/league/${lg.league_id}/matchups/${week}`, { fresh: true });
  // Which NFL games this week are over, to tell a final fantasy score from one still moving.
  const gameState = {};
  for (const g of await get(`${SLEEPER_COM}/schedule/nfl/regular/${lg.season}`, { fresh: true }).catch(() => []) || [])
    if (+g.week === week) gameState[g.home] = gameState[g.away] = g.status;
  if (!rows?.length) return null;
  const um = Object.fromEntries(cur.users.map(u => [u.user_id, u]));
  // Seeds: Sleeper's order — wins, then points for.
  const seeded = [...cur.rosters].sort((a, b) => (b.settings.wins - a.settings.wins) ||
    ((b.settings.fpts + (b.settings.fpts_decimal || 0) / 100) - (a.settings.fpts + (a.settings.fpts_decimal || 0) / 100)));
  const seed = Object.fromEntries(seeded.map((r, i) => [r.roster_id, i + 1]));
  const pts = seasonPts[+lg.season] || {};

  const season = +lg.season;
  const regular = games.filter(g => g.season === season && g.kind === 'Regular');
  async function side(r) {
    const ownerId = cur.rosterOwner[r.roster_id], u = um[ownerId] || {};
    const logo = owners[ownerId]?.logo || null;
    const top = (r.starters || []).filter(id => id && id !== '0')
      .map(id => ({ ...player(id), season: r2(pts[id] || 0) }))
      .sort((a, b) => b.season - a.season).slice(0, 2);
    const st = cur.rosters.find(x => x.roster_id === r.roster_id).settings;
    // Form for the matchup preview: this season's regular-season games so far.
    const mine = regular.filter(g => g.owner === ownerId && g.week < week).sort((a, b) => a.week - b.week);
    const n = mine.length, avg = n ? mine.reduce((t, g) => t + g.pts, 0) / n : 0;
    const sd = n > 1 ? Math.sqrt(mine.reduce((t, g) => t + (g.pts - avg) ** 2, 0) / (n - 1)) : 25;
    const hi = mine.reduce((b, g) => (!b || g.pts > b.pts ? g : b), null), lo = mine.reduce((b, g) => (!b || g.pts < b.pts ? g : b), null);
    let streak = '';
    for (let i = n - 1; i >= 0; i--) { const t = mine[i].pts > mine[i].opp ? 'W' : mine[i].pts < mine[i].opp ? 'L' : 'T'; if (!streak) streak = t + 0; if (streak[0] !== t) break; streak = t + (+streak.slice(1) + 1); }
    const last3 = mine.slice(-3).reverse().map(g => ({ week: g.week, pts: g.pts, opp: g.opp, oppOwner: g.oppOwner, oppTeam: cur.teamName[Object.entries(cur.rosterOwner).find(([, o]) => o === g.oppOwner)?.[0]] || owners[g.oppOwner]?.team, res: g.pts > g.opp ? 'W' : g.pts < g.opp ? 'L' : 'T' }));
    // Top scorers: this week's starting lineup only (players since traded or cut don't
    // count). Once games are played they rank by this week's points; before that, by
    // season points.
    const sp = r.starters_points || [], played = sp.some(x => x);
    const scorers = (r.starters || []).map((id, i) => ({ id, wk: r2(sp[i] || 0), szn: r2(pts[id] || 0) })).filter(x => x.id && x.id !== '0')
      .sort((a, b) => played ? b.wk - a.wk || b.szn - a.szn : b.szn - a.szn).slice(0, 3)
      .map(x => (cardIds.add(x.id), { ...player(x.id), pts: played ? x.wk : x.szn, basis: played ? 'week' : 'season' }));
    return { owner: ownerId, team: cur.teamName[r.roster_id], logo, seed: seed[r.roster_id],
      w: st.wins, l: st.losses, t: st.ties, pf: r2(st.fpts + (st.fpts_decimal || 0) / 100), live: r2(r.points || 0), top,
      // Starters whose NFL game hasn't finished yet (0 = this side's score is final).
      toPlay: (r.starters || []).filter(id => id && id !== '0' && player(id).nfl && gameState[player(id).nfl] && gameState[player(id).nfl] !== 'complete').length,
      avg: r2(avg), sd: r2(sd), best: hi && { week: hi.week, pts: hi.pts }, worst: lo && { week: lo.week, pts: lo.pts }, streak, last3, scorers };
  }

  const byId = {};
  for (const r of rows) if (r.matchup_id != null) (byId[r.matchup_id] ||= []).push(r);
  const list = [];
  const phi = x => 0.5 * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3)));
  for (const pair of Object.values(byId)) {
    if (pair.length !== 2) continue;
    const [a, b] = await Promise.all(pair.map(side));
    let aw = 0, bw = 0, met = null;
    for (const g of pairings) {
      const ids = [g.a.owner, g.b.owner];
      if (!ids.includes(a.owner) || !ids.includes(b.owner)) continue;
      const winner = g.a.pts > g.b.pts ? g.a.owner : g.b.pts > g.a.pts ? g.b.owner : null;
      if (winner === a.owner) aw++; else if (winner === b.owner) bw++;
      if (!met || g.season > met.season || (g.season === met.season && g.week > met.week)) met = { season: g.season, week: g.week, kind: g.kind, [g.a.owner]: g.a.pts, [g.b.owner]: g.b.pts, winner };
    }
    // Better seed on the left.
    const [L, R, lw, rw] = a.seed <= b.seed ? [a, b, aw, bw] : [b, a, bw, aw];
    // Win chance "on form": season averages and how much each team's score swings.
    const spread = Math.sqrt(L.sd ** 2 + R.sd ** 2) || 1;
    const winL = r2(phi((L.avg - R.avg) / spread));
    list.push({ left: L, right: R, series: [lw, rw], winL,
      lastMet: met && { season: met.season, week: met.week, kind: met.kind, left: met[L.owner], right: met[R.owner], winner: met.winner } });
  }
  // Main event: the two best seeds playing each other this week.
  list.sort((x, y) => (x.left.seed + x.right.seed) - (y.left.seed + y.right.seed));
  // Unless the owner picked this week's Game of the Week (tools/gotw-picks.json).
  const pick = JSON.parse(fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), 'gotw-picks.json'), 'utf8'))[`${lg.season}-${week}`];
  const pi = pick ? list.findIndex(g => pick.includes(g.left.owner) && pick.includes(g.right.owner)) : -1;
  if (pi > 0) list.unshift(...list.splice(pi, 1));
  const games_ = list;
  return { week, season: +lg.season, playoffs: week >= (s.playoff_week_start || 15), games: games_ };
}
data.preview = await weekPreview();
for (const g of data.preview?.games || []) for (const sd of [g.left, g.right]) for (const p of sd.top) cardIds.add(p.id);

// ---------- trades ----------
// Every completed trade, both sides, with what each piece has scored as a starter
// for its new team since the trade (from playerWeeks, which only credits weeks a
// player was actually on that roster). Traded draft picks are traced through the
// draft they belong to (slot_to_roster_id) to the player taken with them.
const pickups = []; // waiver and free-agent adds, for the Waiver Wire Gem badge
// Every move of every player (waiver claims with the winning and losing bids,
// free-agent pickups, drops, trades), so his card can say why his team changed.
const playerMoves = {}; // pid -> [{ s: season, l: leg, c: created, k: 'w'|'f'|'d'|'t', to, from, bid, o: [[owner, bid, note]], g: [what the other side got] }]
const addMove = (pid, m) => (playerMoves[pid] ||= []).push(m);
async function tradeHistory() {
  const pickOwner = {}; // `${season}:${round}:${origRoster}` -> { player, pickNo, by }
  for (const S of seasons) {
    for (const dl of await get(`/league/${S.league.league_id}/drafts`)) {
      if (dl.status !== 'complete') continue;
      const d = await get(`/draft/${dl.draft_id}`); // the list leaves out slot_to_roster_id
      const slotTo = d.slot_to_roster_id || {};
      const teams = d.settings?.teams || S.rosters.length;
      for (const pk of await get(`/draft/${d.draft_id}/picks`)) {
        const orig = slotTo[pk.draft_slot];
        pickOwner[`${d.season}:${pk.round}:${orig}`] = { player: pk.player_id, pickNo: `${pk.round}.${String((pk.pick_no - 1) % teams + 1).padStart(2, '0')}`, by: pk.picked_by };
      }
    }
  }
  const scoredFor = (pid, o, season, week) => {
    const rows = started.filter(p => p.pid === pid && p.owner === o && (p.season > season || (p.season === season && p.week >= week)));
    // by: points and starts per season ({ 2025: [pts, starts] }), so the Trades
    // page can show only the season picked in its filter.
    const by = {};
    for (const p of rows) { const b = (by[p.season] ||= [0, 0]); b[0] += p.pts; b[1]++; }
    for (const b of Object.values(by)) b[0] = r2(b[0]);
    return { pts: r2(rows.reduce((t, p) => t + p.pts, 0)), starts: rows.length, by };
  };
  const curRoster = Object.fromEntries(cur.rosters.map(r => [r.owner_id, new Set(r.players || [])]));
  const out = [];
  for (const S of seasons) {
    const season = +S.league.season;
    for (let leg = 0; leg <= 18; leg++) {
      const txs = await get(`/league/${S.league.league_id}/transactions/${leg}`).catch(() => []);
      // Losing waiver bids: claims on the same player settled in the same waiver run.
      const lost = {};
      for (const t of txs || []) if (t.type === 'waiver' && t.status === 'failed')
        for (const [pid, rid] of Object.entries(t.adds || {}))
          (lost[pid + ':' + t.status_updated] ||= []).push([S.rosterOwner[rid], t.settings?.waiver_bid ?? 0,
            /claimed by another/i.test(t.metadata?.notes || '') ? null : (t.metadata?.notes || 'claim failed')]);
      for (const t of txs || []) {
        if ((t.type === 'waiver' || t.type === 'free_agent') && t.status === 'complete') {
          const base = { s: season, l: Math.max(0, t.leg ?? leg), c: t.created };
          for (const [pid, rid] of Object.entries(t.drops || {})) addMove(pid, { ...base, k: 'd', from: S.rosterOwner[rid] });
          for (const [pid, rid] of Object.entries(t.adds || {})) addMove(pid, { ...base, k: t.type === 'waiver' ? 'w' : 'f', to: S.rosterOwner[rid],
            ...(t.type === 'waiver' ? { bid: t.settings?.waiver_bid ?? 0, o: (lost[pid + ':' + t.status_updated] || []).sort((a, b) => b[1] - a[1]) } : {}) });
        }
        if ((t.type === 'waiver' || t.type === 'free_agent') && t.status === 'complete')
          for (const [pid, rid] of Object.entries(t.adds || {}))
            pickups.push({ pid, owner: S.rosterOwner[rid], team: S.teamName[rid], season, week: Math.max(1, t.leg || leg || 1), pre: (t.leg || leg) <= 0, created: t.created });
        if (t.type !== 'trade' || t.status !== 'complete') continue;
        const week = Math.max(1, t.leg || leg || 1);
        const sides = (t.roster_ids || []).map(rid => {
          const o = S.rosterOwner[rid];
          const gets = [];
          for (const [pid, to] of Object.entries(t.adds || {})) if (to === rid) {
            cardIds.add(pid);
            gets.push({ type: 'player', ...player(pid), ...scoredFor(pid, o, season, week), kept: !!curRoster[o]?.has(pid) });
          }
          for (const dp of t.draft_picks || []) if (dp.owner_id === rid) {
            const res = pickOwner[`${dp.season}:${dp.round}:${dp.roster_id}`];
            const from = S.rosterOwner[dp.roster_id];
            const item = { type: 'pick', season: +dp.season, round: dp.round, from, pickNo: res?.pickNo || null, player: null, pts: 0, starts: 0 };
            if (res?.player) {
              cardIds.add(res.player);
              item.player = player(res.player);
              item.draftedBy = res.by;
              Object.assign(item, scoredFor(res.player, o, season, week));
            }
            gets.push(item);
          }
          for (const wb of t.waiver_budget || []) if (wb.receiver === rid) gets.push({ type: 'faab', amount: wb.amount });
          return { owner: o, team: S.teamName[rid], gets, total: r2(gets.reduce((x, g) => x + (g.pts || 0), 0)) };
        });
        const label = g => g.type === 'player' ? g.name : g.type === 'pick' ? `${g.season} round ${g.round} pick${g.pickNo ? ` (${g.pickNo})` : ''}` : g.type === 'faab' ? `$${g.amount} FAAB` : '';
        for (const sd of sides) for (const g of sd.gets) if (g.type === 'player') {
          const dropRid = (t.drops || {})[g.id];
          const from = dropRid != null ? S.rosterOwner[dropRid] : sides.find(x => x.owner !== sd.owner)?.owner;
          const back = sides.filter(x => x.owner !== sd.owner).flatMap(x => x.gets.map(label)).filter(Boolean);
          addMove(g.id, { s: season, l: Math.max(0, t.leg ?? leg), c: t.created, k: 't', to: sd.owner, from, g: back, id: t.transaction_id });
        }
        out.push({ id: t.transaction_id, season, week, offseason: S.league.status !== 'in_season' && S.league.status !== 'complete' ? true : (t.leg || 0) <= 0,
          created: t.created, sides });
      }
    }
  }
  // A pick a team received and later traded away: point at the trade that flipped it.
  const moves = {}; // pick key -> [{ created, to, from, trade, team }]
  for (const t of out) for (const sd of t.sides) for (const g of sd.gets) if (g.type === 'pick')
    (moves[`${g.season}:${g.round}:${g.from}`] ||= []).push({ created: t.created, to: sd.owner, team: sd.team, trade: t.id, givers: t.sides.map(x => x.owner).filter(o => o !== sd.owner) });
  for (const t of out) for (const sd of t.sides) for (const g of sd.gets) if (g.type === 'pick') {
    const next = (moves[`${g.season}:${g.round}:${g.from}`] || []).filter(m => m.created > t.created && m.givers.includes(sd.owner)).sort((a, b) => a.created - b.created)[0];
    if (next) g.flip = { to: next.to, team: next.team, trade: next.trade };
    // Traded away and back again: it only counts as flipped if this team didn't end
    // up with it (didn't make the pick, or for a future pick, doesn't own it now).
    if (g.flip) {
      const all = (moves[`${g.season}:${g.round}:${g.from}`] || []).sort((a, b) => a.created - b.created);
      const lastTo = all.length ? all[all.length - 1].to : null;
      if (g.player ? g.draftedBy === sd.owner : lastTo === sd.owner) delete g.flip;
    }
  }
  return out.sort((a, b) => b.created - a.created);
}
data.trades = await tradeHistory();

// ---------- team pages ----------
// One entry per owner: this season's record, standing and results; the current
// roster (starters by slot, bench) with each player's season and last-week points;
// who has scored for them this season; and the team's own record book across
// every season: top scorers, best single weeks, the highest-scoring lineup ever,
// biggest/worst games, longest streak and season-by-season finishes.
async function teamPages() {
  const season = curSeason, slots = cur.league.roster_positions.filter(p => p !== 'BN');
  const lastStats = latestWeek ? await get(`/stats/nfl/regular/${season}/${latestWeek}`) : {};
  // The week being played now: anyone whose game has started shows this week's
  // points instead of last week's. (Pages also refresh this live from Sleeper.)
  const nowWeek = cur.league.status === 'in_season' && +nfl.week > (latestWeek || 0) ? +nfl.week : null;
  const nowStats = nowWeek ? await get(`/stats/nfl/regular/${season}/${nowWeek}`, { fresh: true }).catch(() => ({})) : {};
  const sc = cur.league.scoring_settings;
  const ptsNow = seasonPts[season] || {};
  const seeded = [...cur.rosters].sort((a, b) => (b.settings.wins - a.settings.wins) ||
    ((b.settings.fpts + (b.settings.fpts_decimal || 0) / 100) - (a.settings.fpts + (a.settings.fpts_decimal || 0) / 100)));
  const out = {};
  const pl = id => {
    const x = { ...player(id), season: r2(ptsNow[id] || 0), last: lastStats[id] ? score(lastStats[id], sc) : null };
    if (nowWeek && nowStats[id]?.gp) { x.now = score(nowStats[id], sc); x.nowWeek = nowWeek; }
    return x;
  };
  for (const r of cur.rosters) {
    const o = r.owner_id; if (!owners[o]) continue;
    const st = r.settings;
    const starters = (r.starters || []).map(id => (id && id !== '0' ? (cardIds.add(id), pl(id)) : null));
    const startSet = new Set(r.starters || []);
    const bench = (r.players || []).filter(id => !startSet.has(id) && !(r.taxi || []).includes(id) && !(r.reserve || []).includes(id))
      .map(id => (cardIds.add(id), pl(id))).sort((a, b) => b.season - a.season);
    const taxi = [...(r.taxi || []).map(id => [id, 'TAXI']), ...(r.reserve || []).map(id => [id, 'IR'])].map(([id, slot]) => (cardIds.add(id), { ...pl(id), slot }));
    const onRoster = new Set(r.players || []);

    // This season: results strip and who scored.
    const mine = games.filter(g => g.season === season && g.owner === o).sort((a, b) => a.week - b.week);
    const strip = mine.map(g => ({ week: g.week, kind: g.kind, res: g.pts > g.opp ? 'W' : g.pts < g.opp ? 'L' : 'T', pts: g.pts, opp: g.opp, oppOwner: g.oppOwner, med: g.vsMedian }));
    const who = {};
    for (const p of playerWeeks.filter(p => p.season === season && p.owner === o)) {
      const x = (who[p.pid] ||= { pts: 0, bench: 0, starts: 0, weeks: new Set() });
      if (p.started) { x.pts += p.pts; x.starts++; } else x.bench += p.pts;
      x.weeks.add(p.week);
    }
    // Weeks rostered with zero points still count as rostered.
    for (const S of seasons.filter(S => +S.league.season === season)) for (const [w, m] of Object.entries(S.rost)) for (const [pid, h] of Object.entries(m)) if (h.owner === o) (who[pid] ||= { pts: 0, bench: 0, starts: 0, weeks: new Set() }).weeks.add(+w);
    const teamPts = Object.values(who).reduce((t, x) => t + x.pts, 0);
    const scored = Object.entries(who).filter(([, x]) => x.pts || x.bench).map(([pid, x]) => ({ ...player(pid), pts: r2(x.pts), bench: r2(x.bench), starts: x.starts,
      weeks: x.weeks.size, share: teamPts ? r2(x.pts / teamPts) : 0, gone: !onRoster.has(pid) })).sort((a, b) => b.pts - a.pts || b.bench - a.bench);

    // All-time record book for this owner.
    const allStarts = started.filter(p => p.owner === o);
    const topScorers = top(totals(allStarts), 10);
    const bestWeeks = top([...allStarts].sort(by('pts')).map(pw), 5);
    const myGames = games.filter(g => g.owner === o && g.pts > 0);
    const hi = [...myGames].sort((a, b) => b.pts - a.pts)[0], lo = [...myGames].sort((a, b) => a.pts - b.pts)[0];
    const bigWin = [...myGames].filter(g => g.pts > g.opp).sort((a, b) => (b.pts - b.opp) - (a.pts - a.opp))[0];
    const badLoss = [...myGames].filter(g => g.pts < g.opp).sort((a, b) => (b.opp - b.pts) - (a.opp - a.pts))[0];
    let best = 0, run = 0, bestEnd = null;
    for (const g of [...myGames].filter(g => g.kind !== 'Consolation').sort((a, b) => a.season - b.season || a.week - b.week)) {
      if (g.pts > g.opp) { run++; if (run > best) { best = run; bestEnd = g; } } else run = 0;
    }
    // The highest-scoring lineup ever, slot by slot.
    let topLineup = null;
    if (hi) {
      const S = seasons.find(S => +S.league.season === hi.season);
      const row = S.weeks.find(x => x.week === hi.week)?.rows.find(x => S.rosterOwner[x.roster_id] === o);
      if (row) topLineup = { season: hi.season, week: hi.week, kind: hi.kind, team: hi.team, pts: hi.pts, opp: hi.opp, oppOwner: hi.oppOwner,
        slots: S.league.roster_positions.filter(p => p !== 'BN'),
        players: (row.starters || []).map((id, i) => (id && id !== '0' ? { ...player(id), pts: r2(row.starters_points[i] || 0) } : null)) };
      topLineup?.players.forEach(p => p && cardIds.add(p.id));
    }
    const history = seasons.map(S => {
      const rr = S.rosters.find(x => x.owner_id === o); if (!rr) return null;
      const c = champions.find(c => c.season === +S.league.season);
      const inPO = (S.wb || []).some(g => [g.t1, g.t2].includes(rr.roster_id));
      const finish = c?.done ? (c.champ?.owner === o ? 'Champion' : c.runnerUp?.owner === o ? 'Runner-up' : c.third?.owner === o ? 'Third' : inPO ? 'Playoffs' : 'Missed playoffs') : 'In progress';
      return { season: +S.league.season, team: S.teamName[rr.roster_id], w: rr.settings.wins, l: rr.settings.losses, t: rr.settings.ties,
        pf: r2(rr.settings.fpts + (rr.settings.fpts_decimal || 0) / 100), finish };
    }).filter(Boolean).reverse();

    [...topScorers, ...bestWeeks].forEach(p => cardIds.add(p.id));
    scored.forEach(p => cardIds.add(p.id));
    out[o] = {
      owner: o, team: owners[o].team, season, slots,
      w: st.wins, l: st.losses, t: st.ties, pf: r2(st.fpts + (st.fpts_decimal || 0) / 100),
      seed: seeded.findIndex(x => x.roster_id === r.roster_id) + 1, of: cur.rosters.length,
      strip, starters, bench, taxi, scored, teamPts: r2(teamPts), playersUsed: Object.keys(who).length,
      book: { topScorers, bestWeeks, topLineup, history,
        hi: hi && gm(hi), lo: lo && gm(lo), bigWin: bigWin && gm(bigWin), badLoss: badLoss && gm(badLoss),
        streak: best ? { n: best, season: bestEnd.season, week: bestEnd.week } : null },
    };
  }
  return out;
}
data.teams = await teamPages();

// Which positions fit each lineup slot.
const SLOT_FITS = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], K: ['K'], DEF: ['D/ST'], FLEX: ['RB', 'WR', 'TE'],
  SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['WR', 'RB'] };
// ---------- draft lottery ----------
// The four teams outside the playoff spots right now are in next year's rookie
// lottery, seeded by Max Points For, Sleeper's way: the best lineup each team could
// have started each regular-season week, added up (not every bench point). Lowest MPF gets the best odds at the #1
// pick (40 / 30 / 20 / 10). The odds travel with the 1st-round pick, so whoever
// owns that pick today (Sleeper's traded_picks) carries the badge.
async function draftLottery() {
  const lg = cur.league, pws = lg.settings.playoff_week_start || 15, nPO = lg.settings.playoff_teams || 6;
  const ODDS = [40, 30, 20, 10], BALLS = [12, 9, 6, 3];
  const mpf = {};
  for (const { week, rows } of cur.weeks) {
    if (week >= pws) continue;
    for (const r of rows) mpf[r.roster_id] = (mpf[r.roster_id] || 0) + bestLineup(cur, r);
  }
  const outs = Object.values(data.teams).filter(t => t.seed > nPO);
  const rid = o => cur.rosters.find(r => r.owner_id === o)?.roster_id;
  const pickSeason = String(+lg.season + 1);
  const traded = (await get(`/league/${lg.league_id}/traded_picks`)) || [];
  // Locked in: a team that can no longer reach a playoff spot even by winning out
  // (at least nPO teams already have more wins than its best possible finish) is
  // in the lottery for sure; its odds and entries can still move until the
  // regular season ends.
  const left = Math.max(0, pws - 1 - Math.min(latestWeek || 0, pws - 1)), perWeek = lg.settings.league_average_match ? 2 : 1;
  const all = Object.values(data.teams);
  const locked = t => all.filter(x => x.owner !== t.owner && x.w > t.w + perWeek * left).length >= nPO;
  const entries = outs.map(t => ({ owner: t.owner, team: t.team, seed: t.seed, w: t.w, l: t.l, mpf: r2(mpf[rid(t.owner)] || 0), locked: locked(t) || undefined }))
    .sort((a, b) => a.mpf - b.mpf)
    .slice(0, ODDS.length)
    .map((e, i) => {
      const tp = traded.find(x => x.season === pickSeason && x.round === 1 && x.roster_id === rid(e.owner));
      const holder = tp ? cur.rosterOwner[tp.owner_id] : e.owner;
      return { ...e, odds: ODDS[i], balls: BALLS[i], holder, holderTeam: owners[holder]?.team || e.team };
    });
  // The whole projected draft order: picks 1-4 by lottery odds (best odds first),
  // then the playoff teams by the round they went out, earliest first (the
  // champion last); teams out in the same round go lowest MPF first. Before a
  // playoff game is played, the higher seed is projected to win it. The same order
  // every round; each pick shows who owns it today.
  const seededTeams = Object.values(data.teams).sort((a, b) => a.seed - b.seed);
  const poTeams = seededTeams.filter(t => t.seed <= nPO);
  // tier: 0 = champion, 1 = lost the final, 2 = lost the semis, ... (bigger = out earlier)
  const seedTier = seed => Math.ceil(Math.log2(seed));
  const wbMain = (cur.wb || []).filter(g => !g.p || g.p === 1);
  const lastR = wbMain.length ? Math.max(...wbMain.map(g => g.r)) : 0;
  const tierOf = o => {
    const r = rid(o), t = poTeams.find(x => x.owner === o);
    const lost = wbMain.find(g => g.l === r);
    if (lost) return lastR - lost.r + 1;
    if (wbMain.some(g => g.r === lastR && g.w === r)) return 0;
    // Still alive: it can't go out before the round it's in. In a game already set,
    // the higher seed is projected to win; otherwise fall back on the seed.
    const won = Math.max(0, ...wbMain.filter(g => g.w === r).map(g => g.r));
    const next = wbMain.find(g => g.r === won + 1 && g.w == null && (g.t1 === r || g.t2 === r) && g.t1 != null && g.t2 != null);
    if (next) {
      const opp = poTeams.find(x => rid(x.owner) === (next.t1 === r ? next.t2 : next.t1));
      if (opp && opp.seed < t.seed) return lastR - next.r + 1;
      if (next.r === lastR) return 0;
      return Math.min(seedTier(t.seed), lastR - next.r);
    }
    return Math.min(seedTier(t.seed), lastR - won);
  };
  const poOrder = poTeams.map(t => ({ o: t.owner, tier: tierOf(t.owner), mpf: mpf[rid(t.owner)] || 0 }))
    .sort((a, b) => b.tier - a.tier || a.mpf - b.mpf).map(x => x.o);
  // Official: a playoff team's draft slot can't move any more. It lost, and every
  // game of the round it lost in is played (so the MPF order within that round is
  // set); or it won the final. Sleeper fills in the bracket once the week is scored.
  const roundDone = r => wbMain.filter(g => g.r === r).every(g => g.w != null && g.l != null);
  const official = o => {
    const r = rid(o), lost = wbMain.find(g => g.l === r);
    if (lost) return roundDone(lost.r);
    return wbMain.some(g => g.r === lastR && g.w === r);
  };
  const slotOrder = [...entries.map(e => e.owner), ...poOrder];
  const rounds = lg.settings.draft_rounds || 4;
  const order = [];
  for (let r = 1; r <= rounds; r++) slotOrder.forEach((o, i) => {
    const tp = traded.find(x => x.season === pickSeason && x.round === r && x.roster_id === rid(o));
    const holder = tp ? cur.rosterOwner[tp.owner_id] : o;
    order.push({ round: r, pick: i + 1, label: `${r}.${String(i + 1).padStart(2, '0')}`, original: o, holder, lottery: r === 1 && i < entries.length,
      ...(i >= entries.length && official(o) ? { official: true } : {}) });
  });
  return { season: pickSeason, playoffSpots: nPO, weeksCounted: Math.min(latestWeek || 0, pws - 1), final: lg.status === 'complete' || (latestWeek || 0) >= pws - 1, entries, order };
}
data.lottery = await draftLottery();

// ---------- mock draft history ----------
// A new mock is saved only when the projected first-round order changes (who picks
// where, or who holds a pick). Each keeps the order and the prospect board it was
// made with, so an old mock stays as it was. docs/mock-history.js is never rebuilt,
// only added to.
{
  const file = path.join(ROOT, 'docs', 'mock-history.js');
  let hist = {};
  try { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx); hist = ctx.window.RECORDS_MOCKS || {}; } catch {}
  let board = [];
  try { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'docs', 'prospects.js'), 'utf8'), ctx); board = ctx.window.PROSPECTS?.board || []; } catch {}
  const L = data.lottery, r1 = (L?.order || []).filter(x => x.round === 1);
  if (r1.length) {
    const sig = r1.map(x => `${x.original}>${x.holder}`).join(',');
    const list = (hist[L.season] ||= []);
    const last = list[list.length - 1];
    if (!last || last.order.map(x => `${x.original}>${x.holder}`).join(',') !== sig) {
      list.push({ week: latestWeek, date: new Date().toISOString().slice(0, 10), final: !!L.final,
        order: r1.map(x => ({ label: x.label, original: x.original, holder: x.holder, lottery: x.lottery })),
        board: board.map(b => ({ id: b.id, name: b.name, pos: b.pos, school: b.school, nfl: b.nfl || null })) });
      fs.writeFileSync(file, `// Generated by tools/sleeper-records.mjs: a saved mock draft each time the projected first-round order changed.\n` +
        `window.RECORDS_MOCKS = ${JSON.stringify(hist)};\n`);
      console.log(`Mock draft: draft order changed, saved mock #${list.length} for ${L.season}.`);
    }
  }
}

// ---------- draft recaps ----------
// Every completed league draft (the 2024 startup and each rookie draft), graded on
// what the picks have actually done since: total points under league scoring in
// every regular-season game from the draft's season on, for whichever team. A pick
// is graded against what the picks around its slot produced (one round either way);
// a team's value is the sum of how far its picks beat their slots, in points.
async function draftRecaps() {
  const statsWeek = {};
  for (const S of seasons) {
    const y = +S.league.season, last = S.league.status === 'complete' ? 17 : S.lastWeek;
    for (let w = 1; w <= last; w++) statsWeek[y + ':' + w] = await get(`/stats/nfl/regular/${y}/${w}`);
  }
  const sc = cur.league.scoring_settings;
  const prod = (pid, from) => {
    let pts = 0, gp = 0;
    for (const [k, st] of Object.entries(statsWeek)) {
      if (+k.split(':')[0] < from) continue;
      const x = st[pid]; if (!x || !x.gp) continue;
      pts += score(x, sc); gp++;
    }
    return { pts: r2(pts), gp, ppg: gp ? r2(pts / gp) : 0 };
  };
  const nowRoster = Object.fromEntries(cur.rosters.map(r => [r.owner_id, new Set([...(r.players || [])])]));
  const GR = ['A+', 'A', 'B', 'C', 'D', 'F'];
  const out = [];
  for (const S of seasons) {
    for (const dl of await get(`/league/${S.league.league_id}/drafts`)) {
      if (dl.status !== 'complete') continue;
      const d = await get(`/draft/${dl.draft_id}`);
      const picks = await get(`/draft/${d.draft_id}/picks`);
      const year = +d.season, teams = d.settings?.teams || S.rosters.length, rounds = d.settings?.rounds || 0;
      const startup = rounds >= 10;
      const slotTo = d.slot_to_roster_id || {};
      const columns = Array.from({ length: teams }, (_, i) => {
        const rid = slotTo[i + 1]; const o = S.rosterOwner[rid];
        return { slot: i + 1, owner: o, team: S.teamName[rid] };
      });
      const rows = picks.filter(pk => pk.player_id).map(pk => {
        const pl = player(pk.player_id), pr = prod(pk.player_id, year);
        cardIds.add(pk.player_id);
        const asStarter = started.filter(x => x.pid === pk.player_id && x.owner === pk.picked_by && x.season >= year).reduce((t, x) => t + x.pts, 0);
        return { no: pk.pick_no, round: pk.round, slot: pk.draft_slot, label: `${pk.round}.${String((pk.pick_no - 1) % teams + 1).padStart(2, '0')}`,
          owner: pk.picked_by, ...pl, ...pr, forTeam: r2(asStarter), kept: !!nowRoster[pk.picked_by]?.has(pk.player_id) };
      }).sort((a, b) => a.no - b.no);
      // How good each player is for his position (z-score of total points among
      // this draft's picks at that position), against what the picks around his
      // slot turned out to be. Shown in points (z times the draft's spread) so
      // quarterbacks don't win every award just for scoring like quarterbacks.
      const graded = rows;
      const pstat = {};
      for (const r of graded) (pstat[r.pos] ||= []).push(r.pts);
      for (const [pos, v] of Object.entries(pstat)) {
        const m = v.reduce((t, x) => t + x, 0) / v.length;
        pstat[pos] = { m, sd: Math.sqrt(v.reduce((t, x) => t + (x - m) ** 2, 0) / v.length) || 1 };
      }
      const all = graded.map(r => r.pts), mAll = all.reduce((t, x) => t + x, 0) / (all.length || 1);
      const sdAll = Math.sqrt(all.reduce((t, x) => t + (x - mAll) ** 2, 0) / (all.length || 1)) || 1;
      // Positional draft order vs. positional finish (by total points since).
      const posOrder = {}, posFinish = {};
      for (const r of rows) { (posOrder[r.pos] ||= []).push(r); }
      for (const [pos, list] of Object.entries(posOrder)) {
        list.forEach((r, i) => (r.posDrafted = `${pos}${i + 1}`));
        [...list].sort((a, b) => b.pts - a.pts).forEach((r, i) => (r.posFinish = `${pos}${i + 1}`));
      }
      for (const r of graded) r.z = (r.pts - pstat[r.pos].m) / pstat[r.pos].sd;
      // Plus the climb (or fall) at his position: taken WR27, finished WR1 counts more
      // than TE4 to TE1. Measured as ln(drafted rank / finish rank), so each doubling
      // is worth the same; CLIMB sets its weight against the rest (owner's call, 2026-12-05).
      const CLIMB = 0.25, prk = x => +String(x).replace(/^\D+/, '');
      for (const r of rows) {
        const win = graded.filter(x => Math.abs(x.no - r.no) <= teams && x !== r);
        const exp = win.length ? win.reduce((t, x) => t + x.z, 0) / win.length : 0;
        r.climb = Math.log(prk(r.posDrafted) / prk(r.posFinish));
        r.delta = r2((r.z - exp + CLIMB * r.climb) * sdAll);
      }
      const ds = rows.filter(r => r.delta != null).sort((a, b) => b.delta - a.delta);
      const cut = [0.10, 0.25, 0.45, 0.70, 0.85, 1.01];
      ds.forEach((r, i) => { const q = (i + 1) / ds.length; r.grade = GR[cut.findIndex(c => q <= c)]; });
      // Color: total points against the same position in this draft (0-1).
      const byPos = {};
      for (const r of graded) (byPos[r.pos] ||= []).push(r.pts);
      for (const r of rows) {
        const list = (byPos[r.pos] || []).sort((a, b) => a - b);
        r.heat = list.length > 1 ? r2(list.filter(v => v < r.pts).length / (list.length - 1)) : null;
      }
      // Team report cards.
      const cards = Object.values(Object.groupBy ? Object.groupBy(rows, r => r.owner) : rows.reduce((m, r) => ((m[r.owner] ||= []).push(r), m), {})).map(list => {
        const o = list[0].owner;
        return { owner: o, team: owners[o]?.team || '', value: r2(list.reduce((t, r) => t + (r.delta || 0), 0)), pts: r2(list.reduce((t, r) => t + r.pts, 0)),
          hits: list.filter(r => r.grade === 'A+' || r.grade === 'A').length, busts: list.filter(r => r.grade === 'F').length,
          kept: list.filter(r => r.kept).length, picks: list.length };
      });
      const mean = cards.reduce((t, c) => t + c.value, 0) / cards.length;
      const sd = Math.sqrt(cards.reduce((t, c) => t + (c.value - mean) ** 2, 0) / cards.length) || 1;
      for (const c of cards) { const z = (c.value - mean) / sd; c.grade = z > 1 ? 'A+' : z > 0.5 ? 'A' : z > 0 ? 'B' : z > -0.5 ? 'C' : z > -1 ? 'D' : 'F'; }
      cards.sort((a, b) => b.value - a.value);
      // Awards.
      const pickFields = r => r && { no: r.no, label: r.label, id: r.id, name: r.name, pos: r.pos, nfl: r.nfl, owner: r.owner, ppg: r.ppg, pts: r.pts, posDrafted: r.posDrafted, posFinish: r.posFinish, grade: r.grade };
      const best = ds[0];
      const half = rows.length / 2;
      const steal = ds.find(r => r.no > half && r !== best);
      // A bust has to have finished worse at his position than where he was taken.
      const pn = x => +String(x).replace(/^\D+/, '');
      const early = rows.filter(r => r.no <= (startup ? teams * 2 : teams) && r.delta != null && r.delta < 0 && pn(r.posFinish) > pn(r.posDrafted))
        .sort((a, b) => a.delta - b.delta)[0];
      const last = rows[rows.length - 1];
      out.push({ id: d.draft_id, year, kind: startup ? 'Startup' : 'Rookie', title: `${year} ${startup ? 'Startup' : 'Rookie'} Draft`, type: d.type,
        teams, rounds, columns, picks: rows.map(r => ({ no: r.no, round: r.round, slot: r.slot, label: r.label, id: r.id, name: r.name, pos: r.pos, nfl: r.nfl,
          owner: r.owner, pts: r.pts, ppg: r.ppg, gp: r.gp, grade: r.grade || null, heat: r.heat, kept: r.kept,
          val: r.delta, forTeam: r.forTeam, posDrafted: r.posDrafted, posFinish: r.posFinish })),
        cards, awards: { best: pickFields(best), steal: pickFields(steal), bust: pickFields(early), last: pickFields(last) } });
    }
  }
  return out.sort((a, b) => b.year - a.year || (a.kind === 'Rookie' ? -1 : 1));
}
data.drafts = await draftRecaps();

// ---------- standings & playoff brackets ----------
// For every season: the standings table (record counting the median game, as
// Sleeper does; head-to-head and median splits; points for and against; streak;
// seed; games back of the last playoff spot) and both brackets with each game's
// score. Sleeper fills this year's bracket from the current seeds, so it shows
// the playoffs as they'd start today until the regular season ends.
function standingsAndBrackets() {
  const out = [];
  for (const S of seasons) {
    const season = +S.league.season, pws = S.league.settings.playoff_week_start || 15, nPO = S.league.settings.playoff_teams || 6;
    const reg = games.filter(g => g.season === season && g.kind === 'Regular').sort((a, b) => a.week - b.week);
    const rows = S.rosters.map(r => {
      const o = S.rosterOwner[r.roster_id], mine = reg.filter(g => g.owner === o);
      const hw = mine.filter(g => g.pts > g.opp).length, hl = mine.filter(g => g.pts < g.opp).length, ht = mine.length - hw - hl;
      const mw = mine.filter(g => g.vsMedian === 1).length, ml = mine.filter(g => g.vsMedian === -1).length;
      let n = 0, type = null;
      for (let i = mine.length - 1; i >= 0; i--) { const t = mine[i].pts > mine[i].opp ? 'W' : mine[i].pts < mine[i].opp ? 'L' : 'T'; if (!type) type = t; if (t !== type) break; n++; }
      return { owner: o, team: S.teamName[r.roster_id], rid: r.roster_id, w: hw + mw, l: hl + ml, t: ht, h2h: [hw, hl, ht], med: [mw, ml],
        pf: r2(mine.reduce((x, g) => x + g.pts, 0)), pa: r2(mine.reduce((x, g) => x + g.opp, 0)), streak: type ? type + n : '',
        last5: mine.slice(-5).map(g => g.pts > g.opp ? 'W' : g.pts < g.opp ? 'L' : 'T') };
    }).sort((a, b) => b.w - a.w || a.l - b.l || b.pf - a.pf);
    rows.forEach((r, i) => (r.seed = i + 1));
    // Seed locked: with the regular-season games left, no team can pass it or fall
    // behind it, even into a tie (ties go to points for, which can still move).
    const lastReg = reg.length ? Math.max(...reg.map(g => g.week)) : 0, left = Math.max(0, pws - 1 - lastReg);
    if (left > 0 && S.league.status !== 'complete') {
      const maxW = r => r.w + (S.league.settings.league_average_match ? 2 : 1) * left;
      for (const r of rows) r.locked = rows.every(x => x === r || x.w > maxW(r) || r.w > maxW(x)) || undefined;
    }
    const cut = rows[nPO - 1], next = rows[nPO];
    for (const r of rows) r.gb = r.seed <= nPO ? (next ? r2(((r.w - next.w) + (next.l - r.l)) / 2) : 0) : r2(((cut.w - r.w) + (r.l - cut.l)) / 2);
    const seedOf = Object.fromEntries(rows.map(r => [r.rid, r.seed]));
    const wkRows = w => S.weeks.find(x => x.week === w)?.rows || [];
    const bracket = br => (br || []).map(g => {
      const week = pws + g.r - 1, wr = wkRows(week), pts = rid => { const x = wr.find(y => y.roster_id === rid); return x && x.points ? r2(x.points) : null; };
      const side = rid => rid == null ? null : { owner: S.rosterOwner[rid], team: S.teamName[rid], seed: seedOf[rid], pts: pts(rid) };
      return { r: g.r, m: g.m, p: g.p || null, week, a: side(g.t1), b: side(g.t2), winner: g.w != null ? S.rosterOwner[g.w] : null,
        aFrom: g.t1_from || null, bFrom: g.t2_from || null };
    });
    out.push({ season, complete: S.league.status === 'complete', playoffTeams: nPO, playoffStart: pws, weeksPlayed: reg.length ? Math.max(...reg.map(g => g.week)) : 0,
      standings: rows.map(({ rid, ...r }) => r), winners: bracket(S.wb), losers: bracket(S.lb) });
  }
  return out.reverse();
}
data.seasons = standingsAndBrackets();

// ---------- schedules ----------
// Every team's season week by week: played games with the score and whether it
// beat the median, then the regular-season games still to come (Sleeper sets the
// whole regular-season schedule up front). Opened by tapping a team's record.
data.schedules = {};
for (const S of seasons) {
  const season = +S.league.season, pws = S.league.settings.playoff_week_start || 15;
  const out = (data.schedules[season] = {});
  for (const g of games.filter(g => g.season === season).sort((a, b) => a.week - b.week))
    (out[g.owner] ||= []).push({ w: g.week, k: g.kind, opp: g.oppOwner, pts: g.pts, op: g.opp, med: g.vsMedian });
  if (S.league.status === 'complete') continue;
  for (let w = S.lastWeek + 1; w < pws; w++) {
    const rows = await get(`/league/${S.league.league_id}/matchups/${w}`).catch(() => []);
    const byM = {};
    for (const r of rows || []) if (r.matchup_id) (byM[r.matchup_id] ||= []).push(r);
    for (const pair of Object.values(byM)) if (pair.length === 2)
      for (const [me, opp] of [pair, [...pair].reverse()]) (out[S.rosterOwner[me.roster_id]] ||= []).push({ w, k: 'Regular', opp: S.rosterOwner[opp.roster_id], up: true });
  }
  if (S.league.status !== 'complete') for (const o of Object.keys(out)) out[o].push({ w: pws, k: 'Playoffs', up: true, tbd: true });
}

// ---------- lineup IQ ----------
// For every team-week of the regular season: the best lineup it could have set
// from its own roster (fixed slots first, then flexes, so a flex never steals a
// starter), what it actually started, and the single worst call: the benched
// player who would have scored the most more than a starter he could have replaced.
// The most a team could have scored in a week: fill the most restrictive slots
// first, each with the highest scorer left who fits.
function bestLineup(S, r) {
  const slots = S.league.roster_positions.filter(p => p !== 'BN');
  const order = slots.map((s, i) => [s, i]).sort((a, b) => (SLOT_FITS[a[0]]?.length || 9) - (SLOT_FITS[b[0]]?.length || 9));
  const left = (r.players || []).map(id => ({ pos: player(id).pos, pts: r2(r.players_points?.[id] || 0) })).sort((a, b) => b.pts - a.pts);
  let best = 0;
  for (const [sl] of order) { const k = left.findIndex(p => (SLOT_FITS[sl] || [sl]).includes(p.pos)); if (k >= 0) best += left.splice(k, 1)[0].pts; }
  return best;
}
function lineupIQ() {
  for (const S of seasons) {
    const season = +S.league.season, pws = S.league.settings.playoff_week_start || 15;
    const slots = S.league.roster_positions.filter(p => p !== 'BN');
    const order = slots.map((s, i) => [s, i]).sort((a, b) => (SLOT_FITS[a[0]]?.length || 9) - (SLOT_FITS[b[0]]?.length || 9));
    const teams = {}, calls = [];
    for (const { week, rows } of S.weeks) {
      if (week >= pws) continue;
      for (const r of rows) {
        if (!r.points) continue;
        const o = S.rosterOwner[r.roster_id];
        const pool = (r.players || []).map(id => ({ id, pos: player(id).pos, pts: r2(r.players_points?.[id] || 0) })).sort((a, b) => b.pts - a.pts);
        const left = [...pool]; let best = 0;
        for (const [sl] of order) { const k = left.findIndex(p => (SLOT_FITS[sl] || [sl]).includes(p.pos)); if (k >= 0) best += left.splice(k, 1)[0].pts; }
        const actual = r2((r.starters_points || []).reduce((t, x) => t + (x || 0), 0));
        const t = (teams[o] ||= { owner: o, team: S.teamName[r.roster_id], actual: 0, optimal: 0, weeks: 0, perfect: 0 });
        t.actual += actual; t.optimal += best; t.weeks++; if (best - actual < 0.01) t.perfect++;
        // The worst single swap this week.
        const st = new Set(r.starters || []);
        let worst = null;
        (r.starters || []).forEach((sid, i) => {
          if (!sid || sid === '0') return;
          const sp = r.starters_points[i] || 0, fit = SLOT_FITS[slots[i]] || [slots[i]];
          for (const b of pool) if (!st.has(b.id) && fit.includes(b.pos) && b.pts - sp > (worst?.diff || 0))
            worst = { diff: r2(b.pts - sp), benched: b.id, bpts: b.pts, started: sid, spts: r2(sp) };
        });
        if (worst) {
          const g = games.find(x => x.season === season && x.week === week && x.owner === o);
          const flipped = g && g.pts < g.opp && g.opp - g.pts < worst.diff;
          [worst.benched, worst.started].forEach(id => cardIds.add(id));
          calls.push({ season, week, owner: o, team: S.teamName[r.roster_id], ...worst,
            benchedName: player(worst.benched).name, benchedPos: player(worst.benched).pos,
            startedName: player(worst.started).name, startedPos: player(worst.started).pos, cost: !!flipped, lost: g ? r2(g.opp - g.pts) : null });
        }
      }
    }
    const row = data.seasons.find(x => x.season === season);
    if (!row) continue;
    row.lineups = Object.values(teams).map(t => ({ owner: t.owner, team: t.team, actual: r2(t.actual), optimal: r2(t.optimal), left: r2(t.optimal - t.actual),
      pct: r2(100 * t.actual / (t.optimal || 1)), weeks: t.weeks, perfect: t.perfect })).sort((a, b) => b.pct - a.pct);
    row.worstCalls = calls.sort((a, b) => b.diff - a.diff).slice(0, 10);
  }
}
lineupIQ();

// ---------- power rankings ----------
// A score blending season points per game (40%), the last three weeks (30%) and
// record with the median game (30%), each scaled 0-1 across the league. Last
// week's ranks come from the same formula through the week before.
function powerRankings() {
  const pws = cur.league.settings.playoff_week_start || 15, nPO = cur.league.settings.playoff_teams || 6;
  const reg = games.filter(g => g.season === curSeason && g.kind === 'Regular');
  const weeksPlayed = [...new Set(reg.map(g => g.week))].sort((a, b) => a - b);
  const rank = upTo => {
    const by = {};
    for (const g of reg) if (g.week <= upTo) (by[g.owner] ||= []).push(g);
    const rows = Object.entries(by).map(([o, list]) => {
      list.sort((a, b) => a.week - b.week);
      const w = list.reduce((t, g) => t + (g.pts > g.opp) + (g.vsMedian === 1), 0), n = list.length * 2;
      const last3 = list.slice(-3);
      const lg = list[list.length - 1];
      return { owner: o, ppg: list.reduce((t, g) => t + g.pts, 0) / list.length, l3: last3.reduce((t, g) => t + g.pts, 0) / last3.length, wp: w / n,
        w, l: n - w, strip: last3.map(g => (g.pts > g.opp ? 'W' : 'L')).join(''),
        last: lg && { week: lg.week, pts: r2(lg.pts), opp: r2(lg.opp), oppOwner: lg.oppOwner, won: lg.pts > lg.opp } };
    });
    const norm = k => { const v = rows.map(r => r[k]), lo = Math.min(...v), hi = Math.max(...v); rows.forEach(r => (r[k + 'N'] = hi > lo ? (r[k] - lo) / (hi - lo) : 0.5)); };
    ['ppg', 'l3', 'wp'].forEach(norm);
    rows.forEach(r => (r.score = 0.4 * r.ppgN + 0.3 * r.l3N + 0.3 * r.wpN));
    // Where each team stands on each part of the formula, for the "why" line.
    for (const k of ['ppg', 'l3', 'wp']) [...rows].sort((a, b) => b[k] - a[k]).forEach((r, i) => (r[k + 'R'] = i + 1));
    // Once the regular season is over, a team that missed the playoffs is done: it
    // ranks below every team still playing, however well it scored.
    const done = upTo >= pws - 1;
    rows.forEach(r => (r.out = done && (data.teams[r.owner]?.seed || 0) > nPO));
    return rows.sort((a, b) => (a.out - b.out) || (b.score - a.score)).map((r, i) => ({ ...r, rank: i + 1 }));
  };
  const last = weeksPlayed[weeksPlayed.length - 1], now = rank(last), prev = weeksPlayed.length > 1 ? rank(weeksPlayed[weeksPlayed.length - 2]) : [];
  // Every week's rankings, saved so the page can show any week and why.
  const weeks = [];
  let before = [];
  for (const wk of weeksPlayed) {
    const cur_ = rank(wk);
    weeks.push({ week: wk, list: cur_.map(r => ({ owner: r.owner, team: data.teams[r.owner]?.team, rank: r.rank,
      prev: before.find(x => x.owner === r.owner)?.rank ?? null, score: r2(r.score * 100), ppg: r2(r.ppg), last3: r2(r.l3),
      w: r.w, l: r.l, strip: r.strip, ppgR: r.ppgR, l3R: r.l3R, wpR: r.wpR, last: r.last, out: r.out || undefined })) });
    before = cur_;
  }
  return { season: curSeason, week: last, weeks, list: now.map(r => {
    const t = data.teams[r.owner], p = prev.find(x => x.owner === r.owner);
    return { owner: r.owner, team: t?.team, rank: r.rank, prev: p ? p.rank : null, score: r2(r.score * 100), ppg: r2(r.ppg), last3: r2(r.l3),
      w: t?.w, l: t?.l, seed: t?.seed, strip: (t?.strip || []).slice(-3).map(x => x.res).join(''), out: r.out || undefined };
  }) };
}
data.power = powerRankings();

// ---------- team streaks ----------
// The owner's rule: over the last three weeks played (six games, the median game
// included), 5 or more wins is 🔥 and 1 or fewer wins is ❄️. Weeks with no median
// game count only the head-to-head one; it takes at most one loss (or at most one
// win) and at least three games. This season only.
data.teamStreaks = {};
{
  const byOwner = {};
  for (const g of games.filter(g => g.season === curSeason)) (byOwner[g.owner] ||= []).push(g);
  for (const [o, list] of Object.entries(byOwner)) {
    const weeks = [...new Set(list.map(g => g.week))].sort((a, b) => a - b).slice(-3);
    if (weeks.length < 3) continue;
    let w = 0, l = 0;
    for (const g of list.filter(g => weeks.includes(g.week))) {
      if (g.pts > g.opp) w++; else if (g.pts < g.opp) l++;
      if (g.vsMedian === 1) w++; else if (g.vsMedian === -1) l++;
    }
    const span = `${w}-${l} over Weeks ${weeks[0]}-${weeks[2]}, median games included`;
    if (w >= 3 && l <= 1) data.teamStreaks[o] = { k: 'hot', icon: '🔥', name: 'On fire', text: span };
    else if (l >= 3 && w <= 1) data.teamStreaks[o] = { k: 'cold', icon: '❄️', name: 'Ice cold', text: span };
  }
}

// ---------- what could've been ----------
// For each team: everyone who has ever been on its roster (any week, any season),
// what each scored while there and, for those who left, since the last week they
// were there; plus the best lineup it could field if it had kept all of them:
// all-time (total points since 2024) and this season. Points are every fantasy
// point under league scoring, for any team.
async function couldHaveBeen() {
  const wk = []; // [season, week, stats]
  for (const S of seasons) {
    const y = +S.league.season, last = S.league.status === 'complete' ? 17 : S.lastWeek;
    for (let w = 1; w <= last; w++) wk.push([y, w, await get(`/stats/nfl/regular/${y}/${w}`)]);
  }
  const sc = cur.league.scoring_settings;
  const pts = {}; // pid -> [{y,w,p}]
  const ptsOf = pid => (pts[pid] ||= wk.map(([y, w, st]) => ({ y, w, p: st[pid]?.gp ? score(st[pid], sc) : 0 })));
  const slots = cur.league.roster_positions.filter(p => p !== 'BN');
  const fits = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], FLEX: ['RB', 'WR', 'TE'], SUPER_FLEX: ['QB', 'RB', 'WR', 'TE'], REC_FLEX: ['WR', 'TE'], WRRB_FLEX: ['WR', 'RB'] };
  const lineup = (pool, key) => {
    const left = [...pool].sort((a, b) => b[key] - a[key]), out = [];
    // Fixed spots first, then the flexes, so a flex never steals a starter.
    const order = slots.map((s, i) => [s, i]).sort((a, b) => (fits[a[0]]?.length || 9) - (fits[b[0]]?.length || 9));
    for (const [s, i] of order) {
      const k = left.findIndex(p => (fits[s] || [s]).includes(p.pos));
      out[i] = k >= 0 ? left.splice(k, 1)[0] : null;
    }
    return { slots, players: out.map(p => p && { id: p.id, name: p.name, pos: p.pos, nfl: p.nfl, pts: p[key] }), total: r2(out.reduce((t, p) => t + (p ? p[key] : 0), 0)) };
  };
  const res = {};
  for (const o of Object.keys(data.teams)) {
    const weeksOn = {}; // pid -> Set('y:w')
    for (const S of seasons) for (const [w, m] of Object.entries(S.rost || {})) for (const [pid, h] of Object.entries(m))
      if (h.owner === o) (weeksOn[pid] ||= new Set()).add(S.league.season + ':' + w);
    const onNow = new Set(cur.rosters.find(r => r.owner_id === o)?.players || []);
    const ever = Object.entries(weeksOn).map(([pid, set]) => {
      const pl = player(pid); if (!['QB', 'RB', 'WR', 'TE'].includes(pl.pos)) return null;
      const log = ptsOf(pid);
      let withUs = 0, since = 0, career = 0, season = 0, lastIdx = -1;
      log.forEach((x, i) => { if (set.has(x.y + ':' + x.w)) lastIdx = i; });
      log.forEach((x, i) => {
        career += x.p; if (x.y === curSeason) season += x.p;
        if (set.has(x.y + ':' + x.w)) withUs += x.p; else if (i > lastIdx) since += x.p;
      });
      const seasonsOn = [...new Set([...set].map(k => +k.split(':')[0]))].sort();
      return { id: pid, name: pl.name, pos: pl.pos, nfl: pl.nfl, weeks: set.size, seasons: seasonsOn, withUs: r2(withUs), career: r2(career),
        season: r2(season), gone: !onNow.has(pid), since: onNow.has(pid) ? 0 : r2(since) };
    }).filter(Boolean).sort((a, b) => b.withUs - a.withUs || b.career - a.career);
    ever.forEach(p => cardIds.add(p.id));
    const thisYear = ever.filter(p => p.seasons.includes(curSeason));
    res[o] = { count: ever.length, ever, allTime: lineup(ever, 'career'), thisSeason: lineup(thisYear, 'season'),
      gotAway: [...ever].filter(p => p.gone).sort((a, b) => b.since - a.since).slice(0, 5).map(p => p.id) };
  }
  return res;
}
const could = await couldHaveBeen();
for (const [o, c] of Object.entries(could)) data.teams[o].could = c;

// Fetch every card's weekly logs up front, 8 at a time.
const logCache = {};
{
  const jobs = [...cardIds].flatMap(pid => seasons.map(S => [pid, +S.league.season]));
  let i = 0;
  await Promise.all(Array.from({ length: 8 }, async () => {
    while (i < jobs.length) {
      const [pid, y] = jobs[i++];
      logCache[pid + ':' + y] = await get(`${SLEEPER_COM}/stats/nfl/player/${pid}?season_type=regular&season=${y}&grouping=week`, { fresh: y === curSeason }).catch(() => ({}));
    }
  }));
}
// The week in progress: who has whom and whether each NFL game has started, so
// player cards show this week's points as the games are played.
// Playoff weeks count too, up to the title game (6 teams from week 15 = weeks 15, 16, 17).
const lastPlayoffW = (+cur.league.settings.playoff_week_start || 18) + Math.ceil(Math.log2(Math.max(2, +cur.league.settings.playoff_teams || 2))) - 1;
const liveW = (cur.league.status === 'in_season' || cur.league.status === 'post_season') && +nfl.week > cur.lastWeek && +nfl.week <= lastPlayoffW ? +nfl.week : null;
const liveRost = {}, liveGame = {}, liveOpp = {};
if (liveW) {
  for (const r of await get(`/league/${cur.league.league_id}/matchups/${liveW}`, { fresh: true }).catch(() => []) || []) {
    const st = new Set(r.starters || []);
    for (const pid of r.players || []) liveRost[pid] = { owner: cur.rosterOwner[r.roster_id], team: cur.teamName[r.roster_id], started: st.has(pid) };
  }
  for (const g of await get(`${SLEEPER_COM}/schedule/nfl/regular/${cur.league.season}`, { fresh: true }).catch(() => []) || [])
    if (+g.week === liveW) { liveGame[g.home] = liveGame[g.away] = g.status; liveOpp[g.home] = { opp: g.away, away: false }; liveOpp[g.away] = { opp: g.home, away: true }; }
}
const cards = {};
let checked = 0, mismatched = 0;
for (const pid of cardIds) {
  const info = player(pid);
  const out = { ...info, draft: draftOf[pid] || null, seasons: [] };
  for (const S of [...seasons].reverse()) {
    const season = +S.league.season, sc = S.league.scoring_settings;
    const weeks = logCache[pid + ':' + season] || {};
    const log = [];
    let pts = 0, games = 0;
    const owners = new Set();
    const wEnd = S === cur && liveW ? liveW : S.lastWeek;
    for (let w = 1; w <= wEnd; w++) {
      const isLive = S === cur && w === liveW;
      const g = weeks[w];
      const had = isLive ? liveRost[pid] : S.rost[w]?.[pid];
      if (had) owners.add(had.owner);
      const row = { w, owner: had?.owner || null, team: had?.team || null, used: had ? (had.started ? 'S' : 'B') : null };
      if (isLive) {
        // This week, still being played: his NFL team's game is upcoming, on, or final.
        const tm = g?.team || info.nfl, gs = tm ? liveGame[tm] : null;
        row.wip = gs === 'complete' ? 'final' : (gs === 'in_game' || gs === 'in_progress') ? 'live' : gs ? 'pre' : null;
        if (row.wip === 'pre') { Object.assign(row, { pending: true, nfl: tm, opp: liveOpp[tm]?.opp, away: liveOpp[tm]?.away }); log.push(row); continue; }
      }
      if (g && g.stats && g.stats.gp) {
        const p = score(g.stats, sc);
        Object.assign(row, { opp: g.opponent, away: !!g.is_away_team, nfl: g.team, pts: p, s: {} });
        for (const k of STAT_KEYS) if (g.stats[k]) row.s[k] = g.stats[k];
        pts += p; games++;
        // Check our scoring against Sleeper's own number for any week he was rostered.
        const row2 = isLive ? null : S.weeks.find(x => x.week === w)?.rows.find(r => (r.players || []).includes(pid));
        if (row2 && row2.players_points?.[pid] != null) { checked++; if (Math.abs(row2.players_points[pid] - p) > 0.06) mismatched++; }
      } else if (g?.team) row.nfl = g.team; // listed on a team but didn't play
      log.push(row);
    }
    // A week he didn't play is a bye only if his NFL team had no game that week;
    // otherwise he was out (injured, inactive, suspended). His team that week is the
    // one he played for nearest to it that season, so a mid-season trade or an
    // old season after a move doesn't mix them up.
    for (const row of log) {
      if (row.pts != null || row.pending) continue;
      const near = log.filter(r => r.nfl).sort((a, b) => Math.abs(a.w - row.w) - Math.abs(b.w - row.w))[0];
      const team = near?.nfl || (season === curSeason ? info.nfl : null);
      const sch = schedules[season]?.[row.w];
      row.bye = !!(team && sch && !sch.has(team));
      if (!row.bye && team && sch) row.out = true;
      if (row.nfl && row.pts == null) delete row.nfl;
    }
    // Playoff weeks: the team he was on that week played in the winners bracket. Counted from the
    // last round: Final (the title game only), Semis, Play-in. 3rd and 5th place games get no tag
    // (owner, 2027-01-01).
    {
      const pws = +S.league.settings.playoff_week_start || 15, wb = S.wb || [], R = wb.length ? Math.max(...wb.map(g => g.r)) : 0;
      const label = g => g.r === R ? (g.p === 1 ? 'Final' : null) : g.p ? null : g.r === R - 1 ? 'Semis' : g.r === R - 2 ? 'Play-in' : null;
      const po = {};
      for (const g of wb) { const l = label(g); if (!l) continue; for (const rid of [g.t1, g.t2]) if (rid != null) po[(pws + g.r - 1) + ':' + S.rosterOwner[rid]] = l; }
      // First-round byes: in the semifinals without having played the play-in.
      if (R >= 3) {
        const inR = r => new Set(wb.filter(g => g.r === r && !g.p).flatMap(g => [g.t1, g.t2]).filter(x => x != null));
        const r1 = inR(R - 2);
        for (const rid of inR(R - 1)) if (!r1.has(rid)) po[(pws + R - 3) + ':' + S.rosterOwner[rid]] = 'Playoff bye';
      }
      for (const row of log) if (row.owner && po[row.w + ':' + row.owner]) row.po = po[row.w + ':' + row.owner];
    }
    // Why his team changed: each move goes on the week the change shows up (the
    // move's week or the next one), else on its own week.
    const prevOwner = w => (log.find(x => x.w === w - 1) || {}).owner ?? null;
    const mv = (playerMoves[pid] || []).filter(m => m.s === season).sort((a, b) => a.c - b.c);
    for (const m of mv) {
      const w0 = Math.max(1, m.l);
      const changed = log.find(r => (r.w === w0 || r.w === w0 + 1) && r.owner !== prevOwner(r.w) && (m.k === 'd' ? r.owner !== m.from : r.owner === m.to));
      const row = changed || log.find(r => r.w === w0) || log[log.length - 1];
      if (!row) continue;
      const { s: _s, ...keep } = m;
      // Made before the season started (offseason, or week 1's leg before September):
      // the card shows it above week 1, not after it.
      if (m.l <= 1 && (m.l <= 0 || new Date(m.c).getMonth() < 8)) keep.pre = true;
      (row.mv ||= []).push(keep);
    }
    if (!games && !owners.size) continue; // not in the league or the NFL that season
    out.seasons.push({ season, pts: r2(pts), games, weeks: wEnd, owners: owners.size, ...(seasonRank[season][pid] || {}), log });
  }
  cards[pid] = out;
}
// ---------- player badges ----------
// Little achievements shown next to a player's name on his card. Each has a
// short name, an icon and one line saying how he earned it.
{
  const teamNow = id => owners[id]?.team || '?';
  const nowRoster = {};
  for (const r of cur.rosters) for (const pid of r.players || []) nowRoster[pid] = r.owner_id;
  const champOf = Object.fromEntries(champions.filter(c => c.done).map(c => [c.season, c.champ.owner]));
  const f = n => Number(n).toFixed(1);
  const POSN = { QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', K: 'kicker', DEF: 'defense' };

  // League records: best single week at each position, and most started points
  // in one season at each position.
  const weekRec = {}, seasonTot = {};
  for (const r of started) {
    const pos = player(r.pid).pos;
    if (!weekRec[pos] || r.pts > weekRec[pos].pts) weekRec[pos] = r;
    const k = r.pid + ':' + r.season;
    (seasonTot[k] ||= { pid: r.pid, season: r.season, pts: 0 }).pts += r.pts;
  }
  const seasonRec = {};
  for (const x of Object.values(seasonTot)) { const pos = player(x.pid).pos; if (!seasonRec[pos] || x.pts > seasonRec[pos].pts) seasonRec[pos] = x; }
  const allTime = best[0];

  const counts = {};
  // Championship team MVPs, as named by the league owner. Add one each title.
  const TITLE_MVPS = [
    { pid: '6770', season: 2024, team: 'Starvin Marvin' },   // Joe Burrow
    { pid: '9493', season: 2025, team: 'Brady Bunch' },      // Puka Nacua
  ];
  // Pro Bowlers: everyone drafted in the Pro Bowl (docs/probowl.js, PRO_BOWL.picks).
  const PRO_BOWLERS = {}, PRO_BOWL_PLAYED = {};
  try {
    const pbCtx = { window: {} }; vm.createContext(pbCtx);
    vm.runInContext(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../docs/probowl.js'), 'utf8'), pbCtx);
    const PBx = pbCtx.window.PRO_BOWL || {};
    for (const p of PBx.drafted || PBx.picks || []) (PRO_BOWLERS[String(p.id)] ||= []).push({ season: PBx.season, week: PBx.week, n: p.n, team: (PBx.teams.find(t => t.owner === p.team) || {}).team || '' });
    // Who actually suits up (after PRO_BOWL.moves): their Pro Bowl week gets the card tag.
    for (const p of PBx.picks || []) (PRO_BOWL_PLAYED[String(p.id)] ||= []).push({ season: PBx.season, week: PBx.week, team: (PBx.teams.find(t => t.owner === p.team) || {}).team || '' });
  } catch (e) { console.warn('Pro Bowl picks not read:', e.message); }
  for (const [pid, card] of Object.entries(cards)) {
    const b = [];
    const logs = card.seasons.flatMap(S => S.log.map(r => ({ ...r, season: S.season })));
    const pos = card.pos;

    // Day One: drafted by this team (startup or rookie draft), never cut or
    // traded away since, and now in his 3rd season (or more) with them.
    const d = draftOf[pid];
    if (d && nowRoster[pid] === d.by) {
      let loyal = !pickups.some(x => x.pid === pid && x.season >= d.season)
        && !data.trades.some(t => t.season >= d.season && t.sides.some(sd => sd.owner !== d.by && sd.gets.some(g => g.type === 'player' && g.id === pid)));
      for (const S of seasons) if (+S.league.season >= d.season)
        for (const m of Object.values(S.rost)) if (m[pid]?.owner !== d.by) loyal = false;
      const yrs = curSeason - d.season + 1;
      if (loyal && yrs >= 3) b.push({ k: 'dayone', icon: '🏠', name: 'Day One',
        text: `Drafted by ${teamNow(d.by)} in the ${d.season} ${d.kind.toLowerCase()} draft (pick ${d.round}.${String(d.pick).padStart(2, '0')}) and never left: ${yrs} seasons` });
    }

    // Ring Bearer: started in a title game for the team that won it.
    const rings = started.filter(r => r.pid === pid && r.kind === 'Championship' && champOf[r.season] === r.owner);
    if (rings.length) b.push({ k: 'ring', icon: '💍', name: 'Ring Bearer', text: rings.map(r => `Started for ${r.team} in the ${r.season} championship (${f(r.pts)} pts)`).join(' · ') });

    // Bench Mob: a top-30 player at his position this season who has scored
    // more points sitting on benches than he has in lineups. This season only.
    const mob = [];
    for (const cs of card.seasons) {
      if (cs.season !== curSeason || !cs.rank || cs.rank > 30) continue;
      const bench = cs.log.filter(r => r.used === 'B' && r.pts != null && !r.wip).reduce((t, r) => t + r.pts, 0);
      const start = cs.log.filter(r => r.used === 'S' && r.pts != null && !r.wip).reduce((t, r) => t + r.pts, 0);
      if (bench > start) mob.push(`${cs.season}${cs.season === curSeason && cur.league.status !== 'complete' ? ' (so far)' : ''}: ${pos}${cs.rank}, ${f(bench)} pts on the bench vs ${f(start)} in lineups`);
    }
    if (mob.length) b.push({ k: 'bench', icon: '🪑', name: 'Bench Mob', text: mob.join(' · ') });

    // Iron Man: every regular-season week on one team, started every game he played.
    const iron = [];
    for (const S of seasons) {
      const season = +S.league.season, pws = S.league.settings.playoff_week_start || 15;
      const done = S.league.status === 'complete';
      const lastReg = done ? pws - 1 : Math.min(pws - 1, latestWeek || 0);
      const cs = card.seasons.find(x => x.season === season); if (!cs || lastReg < 1) continue;
      const reg = cs.log.filter(r => r.w <= lastReg), o = reg[0]?.owner;
      const played = reg.filter(r => r.pts != null);
      const missed = reg.filter(r => r.out).length; // out hurt/inactive (byes don't count against him)
      if (o && reg.length === lastReg && reg.every(r => r.owner === o) && !missed && played.every(r => r.used === 'S') && played.length >= (done ? 12 : 8))
        iron.push(`${season}${done ? '' : ' (so far)'}: started all ${played.length} games for ${reg[0].team}, never missed one`);
    }
    // (Iron Man badge retired at the owner's request, 2026-11-30.)

    // Homie Hopper: traded 4+ times.
    const hops = data.trades.filter(t => t.sides.some(sd => sd.gets.some(g => g.type === 'player' && g.id === pid)))
      .sort((a, c) => a.created - c.created);
    if (hops.length >= 4) {
      const to = hops.map(t => t.sides.find(sd => sd.gets.some(g => g.type === 'player' && g.id === pid)).team);
      b.push({ k: 'hopper', icon: '🦘', name: 'Homie Hopper', text: `Traded ${hops.length} times: ${to.join(' → ')}` });
    }

    // Waiver Wire Gem: this season only. Picked up off waivers/free agency this
    // season and top-24 at his position this season.
    const adds = pickups.filter(x => x.pid === pid && x.season === curSeason).sort((a, c) => c.created - a.created);
    for (const a of adds) {
      const fin = Object.keys(seasonRank).map(Number).filter(y => y === curSeason && seasonRank[y][pid]?.rank <= 24)
        .map(y => ({ y, rank: seasonRank[y][pid].rank })).sort((x, z) => x.rank - z.rank)[0];
      if (!fin) continue;
      b.push({ k: 'gem', icon: '💎', name: 'Waiver Wire Gem',
        text: `Picked up by ${a.team} ${a.pre ? `before the ${a.season} season` : `in Week ${a.week}, ${a.season}`} · ${pos}${fin.rank} in ${fin.y}${fin.y === curSeason && cur.league.status !== 'complete' ? ' so far' : ''}` });
      break;
    }

    // Title MVP: named by the owner as his title team's MVP (TITLE_MVPS, top of this block).
    const mvps = TITLE_MVPS.filter(m => m.pid === pid);
    if (mvps.length) b.push({ k: 'mvp', icon: '🏆', name: 'Title MVP',
      text: mvps.map(m => `MVP of ${m.team}'s ${m.season} championship team`).join(' · ') });

    // Pro Bowler: drafted in the league's Pro Bowl (owner, 2026-12-31).
    const pbs = PRO_BOWLERS[pid] || [];
    // ... and his Pro Bowl week gets a tag in the card's game log (owner, 2027-01-01).
    for (const x of PRO_BOWL_PLAYED[pid] || []) { const r = (card.seasons.find(S => S.season === x.season) || { log: [] }).log.find(r => r.w === x.week); if (r) r.pb = x.team || 1; }
    if (pbs.length) b.push({ k: 'probowl', icon: '⭐', name: 'Pro Bowler',
      text: pbs.map(x => `Drafted in the ${x.season} Pro Bowl, the league's first ever: pick ${x.n} for ${x.team}`).join(' · ') });

    // Record Breaker: holds a league record.
    const recs = [];
    if (allTime && allTime.pid === pid) recs.push(`Highest score in league history: ${f(allTime.pts)} for ${allTime.team}, Week ${allTime.week}, ${allTime.season}`);
    else if (weekRec[pos]?.pid === pid) { const r = weekRec[pos]; recs.push(`Best week by a ${POSN[pos] || pos} in league history: ${f(r.pts)} for ${r.team}, Week ${r.week}, ${r.season}`); }
    if (seasonRec[pos]?.pid === pid) recs.push(`Most started points by a ${POSN[pos] || pos} in one season: ${f(seasonRec[pos].pts)} in ${seasonRec[pos].season}`);
    if (recs.length) b.push({ k: 'record', icon: '📜', name: 'Record Breaker', text: recs.join(' · ') });

    // Hot Streak / Cold Streak. Earned by three games in a row each scoring more (or
    // less) than the one before, e.g. 10 → 12 → 15. Once lit it stays until a
    // game goes the other way: Hot Streak ends on a lower game, Cold Streak on a higher
    // one. Weeks he didn't play (byes, injuries) are skipped. The week each was
    // earned is marked on that season's game log.
    for (const cs of card.seasons) {
      const maxW = cs.season === curSeason ? (latestWeek || 0) : cs.weeks;
      const games = cs.log.filter(r => (r.w <= maxW || r.wip === 'final') && r.pts != null); // a game that's over counts right away, even mid-week
      let state = null, up = 0, down = 0, since = null;
      games.forEach((r, i) => {
        const prev = games[i - 1];
        if (prev) {
          up = r.pts > prev.pts ? up + 1 : 0;
          down = r.pts < prev.pts ? down + 1 : 0;
          if (state === 'hot' && r.pts < prev.pts) state = null;
          if (state === 'cold' && r.pts > prev.pts) state = null;
        }
        if (!state && up >= 2) { state = 'hot'; since = i - 2; r.st = 'hot'; }
        else if (!state && down >= 2) { state = 'cold'; since = i - 2; r.st = 'cold'; }
      });
      // The current badge: this season only, and only if he's played lately.
      const lastG = games[games.length - 1];
      if (cs.season === curSeason && state && lastG && lastG.w >= maxW - 2) {
        const run = games.slice(since), span = `${run.map(r => f(r.pts)).join(' → ')} (Weeks ${run.map(r => r.w).join(', ')})`;
        b.unshift(state === 'hot'
          ? { k: 'hot', icon: '🔥', name: 'Hot Streak', text: `Earned Week ${run[2].w}, no lower game since: ${span}` }
          : { k: 'cold', icon: '❄️', name: 'Cold Streak', text: `Earned Week ${run[2].w}, no higher game since: ${span}` });
      }
    }
    if (b.length) card.badges = b;
    for (const x of b) counts[x.name] = (counts[x.name] || 0) + 1;
  }
  for (const row of data.seasons) for (const c of row.worstCalls || []) {
    const r = cards[c.started]?.seasons.find(x => x.season === c.season)?.log.find(x => x.w === c.week);
    c.startedWhy = r?.bye ? 'bye' : r?.out ? 'out' : null;
  }
  // Draft recap rings: a pick who started in a title game for the team that
  // drafted him, and that team won it.
  for (const d of data.drafts || []) for (const pk of d.picks) {
    const yrs = started.filter(r => r.pid === pk.id && r.owner === pk.owner && r.kind === 'Championship' && champOf[r.season] === r.owner).map(r => r.season);
    if (yrs.length) pk.ring = [...new Set(yrs)].sort();
  }
  console.log('Badges:', Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
}

// Cards live in their own file (records/cards.js) so pages load the main data fast.
const cardsOut = path.join(ROOT, 'docs', 'cards.js');
console.log(`Cards: ${Object.keys(cards).length} players; scoring matched Sleeper on ${checked - mismatched}/${checked} rostered weeks.`);

const out = path.join(ROOT, 'docs', 'data.js');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `// Generated by tools/sleeper-records.mjs — do not edit by hand.\n// Refresh: npm run records\nwindow.RECORDS = ${JSON.stringify(data)};\n`);
fs.writeFileSync(cardsOut, `// Generated by tools/sleeper-records.mjs — player cards. Load after data.js.\n(window.RECORDS ||= {}).cards = ${JSON.stringify(cards)};\n`);
console.log(`Wrote ${path.relative(ROOT, out)}: ${seasons.length} seasons (${first}–${curSeason}), ` +
  `${games.length / 2 | 0} games, ${started.length} starts, latest week ${latestWeek}.`);
