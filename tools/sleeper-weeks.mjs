#!/usr/bin/env node
// Build records/weeks/<season>.js — every week's matchups, lineups, stat lines and a
// play-by-play score timeline — for the Scores page (records/scores.html).
//
//   node tools/sleeper-weeks.mjs [leagueId] [--cache <dir>] [--force]
//
// Sources:
//   * Sleeper: matchups (starters, bench, official points), brackets, and each
//     week's stat lines for every player, scored under the league's settings.
//   * nflverse play-by-play: when each play happened (wall-clock time), so a
//     team's score can be replayed through the week. Each play is scored with
//     the league's rules; a player's plays are then reconciled to Sleeper's
//     official total (any small difference lands on his last play), so every
//     timeline finishes exactly on the real final score.
//   * Player ids are matched Sleeper -> NFL (gsis) through Sleeper's own gsis_id,
//     the DynastyProcess id crosswalk, and ESPN ids via nflverse's player table.
//
// A completed season is only rebuilt with --force; the season in progress is
// rebuilt every run.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'weeks');
const API = 'https://api.sleeper.app/v1';
const DEFAULT_LEAGUE = '1312045587541020672';

const args = process.argv.slice(2);
const cacheAt = args.indexOf('--cache');
const CACHE = cacheAt >= 0 ? args.splice(cacheAt, 2)[1] : null;
const FORCE = args.includes('--force');
const LEAGUE = args.find(a => !a.startsWith('--')) || DEFAULT_LEAGUE;
if (CACHE) fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

async function fetchRaw(url, { binary = false } = {}) {
  const file = CACHE && path.join(CACHE, url.replace(/^https:\/\/[^/]+\//, '').replace(/[^\w.-]+/g, '_'));
  if (file && fs.existsSync(file)) return binary ? fs.readFileSync(file) : fs.readFileSync(file, 'utf8');
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (file) fs.writeFileSync(file, buf);
      return binary ? buf : buf.toString('utf8');
    } catch (e) {
      if (attempt >= 4) throw new Error(`GET ${url}: ${e.message}`);
      await new Promise(r => setTimeout(r, 500 * 2 ** attempt));
    }
  }
}
const get = async p => JSON.parse(await fetchRaw(p.startsWith('http') ? p : API + p));

// Minimal RFC 4180 CSV parser (quoted fields, doubled quotes, embedded commas/newlines).
function* csvRows(text) {
  let i = 0, row = [], field = '', q = false;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { field += '"'; i += 2; continue; } q = false; i++; continue; }
      field += c; i++; continue;
    }
    if (c === '"') { q = true; i++; continue; }
    if (c === ',') { row.push(field); field = ''; i++; continue; }
    if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = ''; yield row; row = []; i++; continue;
    }
    field += c; i++;
  }
  if (field || row.length) { row.push(field); yield row; }
}
function readCsv(text, keep) {
  const it = csvRows(text);
  const head = it.next().value;
  const idx = keep.map(k => head.indexOf(k));
  const out = [];
  for (const r of it) {
    const o = {};
    keep.forEach((k, j) => { o[k] = idx[j] >= 0 ? r[idx[j]] : ''; });
    out.push(o);
  }
  return out;
}

const r2 = n => Math.round(n * 100) / 100;

// ---------- league history ----------
const nfl = await get('/state/nfl');
const seasons = [];
for (let id = LEAGUE; id && id !== '0';) {
  const league = await get(`/league/${id}`);
  seasons.push(league);
  id = league.previous_league_id;
}
seasons.reverse();
const playersDb = await get('/players/nfl');

// ---------- Sleeper id -> gsis id ----------
const toGsis = {};
for (const [sid, p] of Object.entries(playersDb)) if (p.gsis_id) toGsis[sid] = String(p.gsis_id).trim();
{
  const dp = readCsv(await fetchRaw('https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv'), ['sleeper_id', 'gsis_id']);
  for (const r of dp) if (r.sleeper_id && r.gsis_id && r.gsis_id !== 'NA' && !toGsis[r.sleeper_id]) toGsis[r.sleeper_id] = r.gsis_id;
  const nv = readCsv(await fetchRaw('https://github.com/nflverse/nflverse-data/releases/download/players/players.csv'), ['gsis_id', 'espn_id']);
  const espnToGsis = Object.fromEntries(nv.filter(r => r.espn_id && r.gsis_id).map(r => [r.espn_id, r.gsis_id]));
  for (const [sid, p] of Object.entries(playersDb)) if (!toGsis[sid] && p.espn_id && espnToGsis[String(p.espn_id)]) toGsis[sid] = espnToGsis[String(p.espn_id)];
}

// ---------- scoring ----------
const score = (st, sc) => { let t = 0; for (const k in sc) if (st[k]) t += st[k] * sc[k]; return r2(t); };
const recTier = y => y >= 40 ? 'rec_40p' : y >= 30 ? 'rec_30_39' : y >= 20 ? 'rec_20_29' : y >= 10 ? 'rec_10_19' : y >= 5 ? 'rec_5_9' : 'rec_0_4';
const num = v => (v === '' || v === 'NA' ? 0 : +v);

// Points one play gives one player under the league's settings, with a short label.
function playPoints(pl, g, sc, isTE) {
  let pts = 0; const what = [];
  const add = (k, n = 1) => { if (sc[k]) pts += sc[k] * n; };
  const twoPt = pl.two_point_conv_result === 'success';
  // Sleeper does not count a touchdown as a first down; the play-by-play does.
  const td = pl.touchdown === '1';
  if (pl.passer_player_id === g) {
    if (pl.complete_pass === '1') add('pass_yd', num(pl.passing_yards));
    if (pl.pass_touchdown === '1') { add('pass_td'); what.push(`${num(pl.passing_yards)}-yd TD pass`); }
    if (pl.interception === '1') { add('pass_int'); what.push('INT'); if (pl.return_touchdown === '1') add('pass_int_td'); }
    if (twoPt && pl.pass_attempt === '1') add('pass_2pt');
  }
  if (pl.rusher_player_id === g) {
    add('rush_yd', num(pl.rushing_yards));
    if (pl.first_down_rush === '1' && !td) add('rush_fd');
    if (pl.rush_touchdown === '1' && pl.td_player_id === g) { add('rush_td'); what.push(`${num(pl.rushing_yards)}-yd TD run`); }
    if (twoPt) add('rush_2pt');
  }
  if (pl.receiver_player_id === g && pl.complete_pass === '1') {
    const y = num(pl.receiving_yards);
    add('rec_yd', y); add(recTier(y));
    if (isTE) add('bonus_rec_te');
    if (pl.first_down_pass === '1' && !td) add('rec_fd');
    if (pl.pass_touchdown === '1' && pl.td_player_id === g) { add('rec_td'); what.push(`${num(pl.receiving_yards)}-yd TD catch`); }
  }
  if (pl.receiver_player_id === g && twoPt && pl.pass_attempt === '1') add('rec_2pt');
  if (pl.fumbled_1_player_id === g || pl.fumbled_2_player_id === g) {
    add('fum'); if (pl.fumble_lost === '1') { add('fum_lost'); what.push('fumble lost'); }
  }
  const isTD = /TD/.test(what.join());
  // Only touchdowns and plays worth 5+ points get a label (they're the ones the chart marks).
  if (!isTD && Math.abs(pts) < 5) return { pts, what: '' };
  if (!what.length) {
    if (pl.receiver_player_id === g) what.push(`${num(pl.receiving_yards)}-yd catch`);
    else if (pl.rusher_player_id === g) what.push(`${num(pl.rushing_yards)}-yd run`);
    else if (pl.passer_player_id === g) what.push(`${num(pl.passing_yards)}-yd completion`);
  }
  return { pts, what: what.join(', ') };
}

const PBP_COLS = ['game_id', 'week', 'season_type', 'posteam', 'defteam', 'home_team', 'away_team', 'time_of_day', 'qtr', 'time',
  'passer_player_id', 'receiver_player_id', 'rusher_player_id', 'td_player_id', 'complete_pass', 'pass_attempt',
  'passing_yards', 'receiving_yards', 'rushing_yards', 'pass_touchdown', 'rush_touchdown', 'return_touchdown', 'interception',
  'first_down_rush', 'first_down_pass', 'touchdown', 'two_point_conv_result', 'fumbled_1_player_id', 'fumbled_2_player_id', 'fumble_lost',
  'desc'];

// ---------- build each season ----------
for (const league of seasons) {
  const season = +league.season, sc = league.scoring_settings, s = league.settings;
  const file = path.join(OUT, `${season}.js`);
  const inProgress = league.status !== 'complete';
  if (!inProgress && !FORCE && fs.existsSync(file)) { console.log(`${season}: up to date (use --force to rebuild)`); continue; }

  const [users, rosters, wb, lb] = await Promise.all([
    get(`/league/${league.league_id}/users`), get(`/league/${league.league_id}/rosters`),
    get(`/league/${league.league_id}/winners_bracket`), get(`/league/${league.league_id}/losers_bracket`),
  ]);
  const um = Object.fromEntries(users.map(u => [u.user_id, u]));
  const ownerOf = Object.fromEntries(rosters.map(r => [r.roster_id, r.owner_id]));
  const teamOf = Object.fromEntries(rosters.map(r => [r.roster_id, um[r.owner_id]?.metadata?.team_name || um[r.owner_id]?.display_name || `Team ${r.roster_id}`]));
  const pws = s.playoff_week_start || 15;
  const lastWeek = inProgress ? (nfl.season === league.season ? nfl.week : 0) : (s.last_scored_leg || 17);

  // Play-by-play for the season, grouped by gsis id.
  const gz = await fetchRaw(`https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_${season}.csv.gz`, { binary: true });
  const plays = readCsv(zlib.gunzipSync(gz).toString('utf8'), PBP_COLS).filter(p => p.season_type === 'REG');
  // Fill missing wall-clock times from the previous play in the same game.
  let lastT = null, lastG = null;
  for (const p of plays) {
    if (p.game_id !== lastG) { lastG = p.game_id; lastT = null; }
    const t = p.time_of_day && p.time_of_day !== 'NA' ? Date.parse(p.time_of_day) : NaN;
    p.t = Number.isFinite(t) ? t : lastT; lastT = p.t;
  }
  const byWeekGsis = {};   // week -> gsis -> [play]
  const gameSpan = {};     // week -> game_id -> [first, last]
  for (const p of plays) {
    if (!p.t) continue;
    const w = +p.week;
    const span = ((gameSpan[w] ||= {})[p.game_id] ||= [p.t, p.t]);
    if (p.t < span[0]) span[0] = p.t; if (p.t > span[1]) span[1] = p.t;
    for (const k of ['passer_player_id', 'receiver_player_id', 'rusher_player_id', 'fumbled_1_player_id', 'fumbled_2_player_id']) {
      const g = p[k]; if (!g || g === 'NA') continue;
      const list = ((byWeekGsis[w] ||= {})[g] ||= []);
      if (list[list.length - 1] !== p) list.push(p);
    }
  }

  const players = {};
  const usePlayer = id => {
    if (!players[id]) {
      const p = playersDb[id] || {};
      const pos = p.position || (p.fantasy_positions || [])[0] || '';
      players[id] = [pos === 'DEF' ? `${p.last_name || id} D/ST` : (p.full_name || `${p.first_name || ''} ${p.last_name || ''}`.trim() || id), pos === 'DEF' ? 'D/ST' : pos, p.team || ''];
    }
    return id;
  };

  const weeks = [];
  let matched = 0, total = 0, drift = 0;
  for (let w = 1; w <= lastWeek; w++) {
    const rows = await get(`/league/${league.league_id}/matchups/${w}`);
    if (!rows?.length || !rows.some(r => r.points)) continue;
    const stats = await get(`/stats/nfl/regular/${season}/${w}`);
    const by = Object.fromEntries(rows.map(r => [r.roster_id, r]));

    // Pairings: matchup ids in the regular season, the brackets in the playoffs.
    let pairs = [];
    if (w < pws) {
      const m = {};
      for (const r of rows) if (r.matchup_id != null) (m[r.matchup_id] ||= []).push(r.roster_id);
      pairs = Object.values(m).filter(p => p.length === 2).map(p => [...p, 'Regular']);
    } else {
      const round = w - pws + 1;
      for (const [br, kind] of [[wb, 'Playoffs'], [lb, 'Consolation']])
        for (const g of br || []) if (g.r === round && g.t1 != null && g.t2 != null)
          pairs.push([g.t1, g.t2, kind === 'Playoffs' && g.p === 1 ? 'Championship' : kind]);
    }
    if (!pairs.length) continue;
    const scores = rows.map(r => r.points || 0).sort((a, b) => a - b);
    const median = w < pws && s.league_average_match ? r2((scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2) : null;

    // A game the play-by-play doesn't have yet (Monday night, until nflverse posts it): take its window from
    // ESPN's schedule, so its points land at its final whistle instead of at the week's first kickoff.
    if (inProgress && w === lastWeek) try {
      const NV = { LAR: 'LA', WSH: 'WAS' };
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${season}&seasontype=2&week=${w}`);
      for (const e of (await res.json()).events || []) {
        const cs = e.competitions[0].competitors, ab = h => { const a = cs.find(c => c.homeAway === h).team.abbreviation; return NV[a] || a; };
        const away = ab('away'), home = ab('home'), t0 = Date.parse(e.date);
        if (!Object.keys(gameSpan[w] ||= {}).some(id => id.split('_').slice(2).includes(home)) && t0 < Date.now())
          gameSpan[w][`${season}_${String(w).padStart(2, '0')}_${away}_${home}`] = [t0, t0 + 3.25 * 3600e3];
      }
    } catch (e) { console.log('ESPN schedule unavailable:', e.message); }

    // The week's game windows, for an x axis with the dead hours taken out.
    const spans = Object.values(gameSpan[w] || {}).sort((a, b) => a[0] - b[0]);
    const windows = [];
    for (const [a, b] of spans) {
      const last = windows[windows.length - 1];
      if (last && a <= last[1] + 20 * 60e3) last[1] = Math.max(last[1], b); else windows.push([a, b]);
    }
    const base = windows.length ? windows[0][0] : 0;
    const toMin = t => Math.round((t - base) / 60e3);

    const statOut = {}, oppOut = {};
    const side = r => {
      const starters = (r.starters || []).map(id => (id && id !== '0' ? usePlayer(id) : null));
      const spts = (r.starters_points || []).map(r2);
      const bench = (r.players || []).filter(id => !starters.includes(id)).map(id => [usePlayer(id), r2(r.players_points?.[id] || 0)]);
      const events = [];
      starters.forEach((id, i) => {
        if (!id) return;
        const official = spts[i] || 0;
        const g = toGsis[id], isTE = playersDb[id]?.position === 'TE';
        const mine = (g && byWeekGsis[w]?.[g]) || [];
        let sum = 0; const ev = [];
        for (const pl of mine) {
          const { pts, what } = playPoints(pl, g, sc, isTE);
          if (Math.abs(pts) < 1e-9) continue;
          sum += pts; ev.push([toMin(pl.t), pts, what]);
        }
        total++;
        const diff = official - sum;
        if (Math.abs(diff) < 0.06) matched++; else drift += Math.abs(diff);
        if (Math.abs(diff) >= 0.01) {
          // Settle the difference on his last play (or at his game's final whistle).
          if (ev.length) ev[ev.length - 1][1] += diff;
          else if (official) {
            const team = playersDb[id]?.team;
            const gs = Object.entries(gameSpan[w] || {}).find(([gid]) => team && gid.split('_').slice(2).includes(team));
            ev.push([gs ? toMin(gs[1][1]) : 0, diff, '']);
          }
        }
        for (const e of ev) events.push([e[0], r2(e[1]), i, e[2]]);
        if (mine[0]) oppOut[id] = mine[0].posteam === mine[0].home_team ? `vs ${mine[0].away_team}` : `@ ${mine[0].home_team}`;
      });
      events.sort((a, b) => a[0] - b[0]);
      for (const id of [...starters, ...bench.map(b => b[0])]) {
        if (!id || !stats[id]) continue;
        const st = {}; for (const k in stats[id]) if (stats[id][k] && (sc[k] || /^(pass_(att|cmp|yd|td|int)|rush_(att|yd|td)|rec(_tgt|_yd|_td)?|fum_lost|gp)$/.test(k))) st[k] = stats[id][k];
        statOut[id] = st;
      }
      return { owner: ownerOf[r.roster_id], team: teamOf[r.roster_id], pts: r2(r.points || 0), starters, spts, bench,
        vsMedian: median == null ? null : r.points > median ? 'W' : r.points < median ? 'L' : 'T', events };
    };
    const games = pairs.filter(([a, b]) => by[a] && by[b]).map(([a, b, kind]) => ({ kind, a: side(by[a]), b: side(by[b]) }));
    weeks.push({ week: w, base, windows: windows.map(([a, b]) => [toMin(a), toMin(b)]), median, games, stats: statOut, opp: oppOut,
      final: !(inProgress && w === lastWeek) });
  }
  // Each team's record and streak as they stood that week: after the week's games
  // for a finished week, going into it for one still being played. The record is
  // regular-season head-to-head plus the median game, as Sleeper's standings count
  // it; the streak follows head-to-head results, playoffs included.
  {
    const st = {};
    for (const W of [...weeks].sort((a, b) => a.week - b.week)) {
      for (const g of W.games) for (const [me, op] of [[g.a, g.b], [g.b, g.a]]) {
        const r = (st[me.owner] ||= { w: 0, l: 0, t: 0, type: null, n: 0 });
        const snap = () => ({ rec: [r.w, r.l, r.t], streak: r.n ? `${r.type}${r.n}` : null });
        if (!W.final) { Object.assign(me, snap()); continue; }
        const res = me.pts > op.pts ? 'W' : me.pts < op.pts ? 'L' : 'T';
        if (g.kind === 'Regular') {
          r[res.toLowerCase()]++;
          if (me.vsMedian) r[me.vsMedian.toLowerCase()]++;
        }
        if (res === 'T') { r.type = null; r.n = 0; } else if (r.type === res) r.n++; else { r.type = res; r.n = 1; }
        Object.assign(me, snap());
      }
    }
  }
  const data = { season, slots: league.roster_positions.filter(p => p !== 'BN'), scoring: Object.fromEntries(Object.entries(sc).filter(([, v]) => v)), players, weeks };
  fs.writeFileSync(file, `// Generated by tools/sleeper-weeks.mjs — do not edit by hand.\n(window.RECORDS_WEEKS ||= {})[${season}] = ${JSON.stringify(data)};\n`);
  console.log(`${season}: ${weeks.length} weeks, ${(fs.statSync(file).size / 1024) | 0} KB; play-by-play matched Sleeper exactly on ${matched}/${total} starts (other starts off by ${(drift / Math.max(1, total - matched)).toFixed(2)} pts on average, settled on their last play).`);
}
fs.writeFileSync(path.join(OUT, 'index.js'), `// Generated by tools/sleeper-weeks.mjs.\nwindow.RECORDS_WEEK_SEASONS = ${JSON.stringify(seasons.map(l => +l.season))};\n`);
