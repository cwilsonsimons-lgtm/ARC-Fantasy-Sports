// Recap scoreboards: one broadcast-style score bug for every marked play on a
// matchup's "score through the week" chart (touchdowns and 5+ point plays) and every setback of -2 or worse (INTERCEPTION, PICK SIX or FUMBLE tab), for
// laying over game footage in a recap video. A stacked play (one play that
// scores for two starters, like a QB and his receiver) is one board with both.
//
//   NODE_USE_ENV_PROXY=1 node --no-warnings tools/recap/scoreboards.mjs <season> <week> <team or owner id> [out-dir]
//
// Each board is a transparent 1920x1080 PNG with the bug along the bottom, plus
// contact-sheet.jpg to review them all at once. On each board:
//   TOUCHDOWN (or BIG PLAY) tab and the week; both teams and their scores right
//   after the play (the scoring team's row lit in its color); the scoring team's
//   mascot; "<TEAM> SCORES", each player and his points; the play as the
//   broadcast would call it; the day and time (Central); win probability.
// Win probability: each starter's Sleeper projection, scaled by how much of his
// game is left, added to the score; the margin over the spread still to play
// (a starter's swing is about 45% of his projection, less as his game runs down). Capped: 80% until
// 2/3 of each team's starters have played, 99% until all have.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
// --big: only touchdowns, plays where a starter scored more than 5 points, and pick sixes.
const BIG = process.argv.includes('--big');
const [season, week, who, outArg] = process.argv.slice(2).filter(a => !a.startsWith('--'));
// --touches=Name,Name: also a board for every carry and catch by these players (to show a finish play by play).
const TOUCH = (process.argv.find(a => a.startsWith('--touches=')) || '').slice(10).split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
if (!season || !week || !who) { console.error('usage: scoreboards.mjs <season> <week> <team name or owner id> [out-dir] [--big] [--touches=Name,Name]'); process.exit(1); }
const TZ = 'America/Chicago';
// --xmas: the Christmas look (the league's Christmas logo, snow on the bar, a string of lights, candy-cane tab, falling snow).
const XMAS = process.argv.includes('--xmas');
// --odds=<file.json>: the owner's own win chances, { "<board number>": <first team's win %> }, read off the app's chart.
// Only the boards listed are drawn, with those odds in place of the estimate.
const ODDS_FILE = (process.argv.find(a => a.startsWith('--odds=')) || '').slice(7);

const load = (file, key) => { const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'docs', file), 'utf8'), ctx); return ctx.window[key]; };
const D = load('data.js', 'RECORDS'), ART = load('art.js', 'RECORDS_ART') || {};
const S = load(`weeks/${season}.js`, 'RECORDS_WEEKS')[season];
const W = S.weeks.find(w => w.week === +week);
if (!W) throw new Error(`no week ${week} in ${season}`);
const low = s => String(s).toLowerCase();
const g = W.games.find(x => [x.a, x.b].some(t => t.owner === who || low(t.team) === low(who)));
if (!g) throw new Error(`no ${who} game in week ${week}`);

// ---------- look ----------
const COLORS = { '1046897735623884800': '#1C4BC2', '618149388669235200': '#0C5C55', '617444516428853248': '#1F6FB2', '1046878009501872128': '#BF5700', '1035241247805460480': '#23379B', '618275434819313664': '#B3121D', '618158914759929856': '#6E767D', '883771051753209856': '#D81B7A' }; // Dakyard blue, Saquon teal, Klondike ice blue, Longhorns burnt orange
const SPARE = ['#B3261E', '#6B3FC4', '#C2701C', '#1E7A3A', '#8A1C5C', '#2F6F8F', '#7A5A12', '#4B5563'];
const color = o => COLORS[o] || SPARE[Object.keys(D.owners).indexOf(o) % SPARE.length];
const logoFor = o => { const u = D.owners[o]?.name; const f = ART.logos?.[u] || D.owners[o]?.logo; return f && !/^https?:/.test(f) ? path.join(ROOT, 'docs', f) : null; };
const dataUri = f => f && fs.existsSync(f) ? `data:image/${path.extname(f).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(f).toString('base64')}` : '';
const abbr = t => String(t).replace(/^the\s+/i, '').split(/\s+/).map(w => w[0]).join('').toUpperCase();
const short = n => { const p = String(n).split(' '); return p.length < 2 ? n.toUpperCase() : `${p[0][0]}. ${p.slice(1).join(' ')}`.toUpperCase(); };
const f1 = n => Number(n).toFixed(1);

// ---------- data from Sleeper and nflverse ----------
const J = u => fetch(u).then(r => { if (!r.ok) throw new Error(`${r.status} ${u}`); return r.json(); });
const leagueId = (D.seasons || []).find?.(x => +x.season === +season)?.id || D.league.id;
const [league, players, proj] = await Promise.all([
  J(`https://api.sleeper.app/v1/league/${leagueId}`), J('https://api.sleeper.app/v1/players/nfl'),
  J(`https://api.sleeper.com/projections/nfl/${season}/${week}?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K&position[]=DEF`)]);
const sc = league.scoring_settings;
const projPts = {}; for (const p of proj) { let t = 0; for (const k in p.stats || {}) if (sc[k]) t += p.stats[k] * sc[k]; projPts[p.player_id] = t; }
// Full names for everyone in the play-by-play (receivers who aren't on a roster too).
const gsisName = {};
{
  const csv = await (await fetch('https://github.com/nflverse/nflverse-data/releases/download/players/players.csv')).text();
  const lines = csv.split('\n'), h = lines[0].replace(/\r$/, '').split(','), gi = h.indexOf('gsis_id'), ni = h.indexOf('display_name');
  for (const l of lines.slice(1)) { const r = l.replace(/\r$/, '').split(','); if (r[gi] && r[ni]) gsisName[r[gi]] = r[ni].replace(/^"|"$/g, ''); }
}

// Play-by-play for the week: game start and end times, and each play.
const gz = Buffer.from(await (await fetch(`https://github.com/nflverse/nflverse-data/releases/download/pbp/play_by_play_${season}.csv.gz`)).arrayBuffer());
const text = zlib.gunzipSync(gz).toString('utf8');
const splitCsv = line => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const c = line[i]; if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; } else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c; } out.push(cur); return out; };
const nl = text.indexOf('\n'), head = splitCsv(text.slice(0, nl).replace(/\r$/, '')), col = Object.fromEntries(head.map((h, i) => [h, i]));
const tag = `"${season}_${String(week).padStart(2, '0')}_`, tag2 = `${season}_${String(week).padStart(2, '0')}_`;
const plays = [];
for (const line of text.slice(nl + 1).split('\n')) {
  if (!line.includes(tag2) && !line.includes(tag)) continue;
  const r = splitCsv(line.replace(/\r$/, '')), get = k => r[col[k]];
  if (!String(get('game_id')).startsWith(tag2)) continue;
  plays.push({ game: get('game_id'), home: get('home_team'), away: get('away_team'), pos: get('posteam'), t: Date.parse(get('time_of_day')) || null, desc: get('desc'),
    passer: get('passer_player_id'), receiver: get('receiver_player_id'), rusher: get('rusher_player_id'), passerN: get('passer_player_name'), receiverN: get('receiver_player_name'), rusherN: get('rusher_player_name'),
    yds: +get('yards_gained') || 0, td: get('touchdown') === '1', pass: get('pass_attempt') === '1', complete: get('complete_pass') === '1',
    rushYds: +get('rushing_yards') || 0, recYds: +get('receiving_yards') || 0, passYds: +get('passing_yards') || 0,
    int: get('interception') === '1', fumLost: get('fumble_lost') === '1', intBy: get('interception_player_name'), fumBy: get('fumbled_1_player_name'),
    recBy: get('fumble_recovery_1_player_name'), retYds: +get('return_yards') || 0, retTd: get('return_touchdown') === '1' });
}
let lastT = null, lastG = null; for (const p of plays) { if (p.game !== lastG) { lastG = p.game; lastT = null; } if (!p.t) p.t = lastT; lastT = p.t; }
const span = {}; for (const p of plays) if (p.t) { const s = (span[p.game] ||= [p.t, p.t]); s[0] = Math.min(s[0], p.t); s[1] = Math.max(s[1], p.t); }
// Sleeper team codes that nflverse spells differently.
const NV = { LAR: 'LA', JAC: 'JAX', WSH: 'WAS' };
const gameOfTeam = t => { const c = NV[t] || t; return Object.keys(span).find(id => id.split('_').slice(2).includes(c)); };
// Kickoff times from ESPN for games the play-by-play doesn't have yet (Monday night before it's posted):
// such a game runs from kickoff to about 3 1/4 hours later. A starter whose game can't be found at all
// counts as still to play, never as finished.
const espnSpan = {}, espnEvent = {};
try {
  const ev = (await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?dates=${season}&seasontype=2&week=${week}`)).events || [];
  for (const e of ev) { const t0 = Date.parse(e.date); for (const c of e.competitions[0].competitors) { espnSpan[c.team.abbreviation] = [t0, t0 + 3.25 * 3600e3]; espnEvent[c.team.abbreviation] = e.id; } }
} catch (e) { console.log('ESPN schedule unavailable:', e.message); }
const spanOf = t => { const gm = gameOfTeam(t); if (gm && span[gm]) return span[gm]; return espnSpan[{ WAS: 'WSH', JAC: 'JAX' }[t] || t] || null; };
const nameOf = (gs, fallback) => gsisName[gs] || (fallback || '').replace(/^(\w)\./, '$1. ');

// ---------- the plays on the chart ----------
// Marked plays (touchdowns and 5+ point plays), plus every setback of -2 or worse (interceptions, lost fumbles).
const side = { a: g.a, b: g.b }, nflOf = id => (S.players[id] || [])[2];
// A starter whose game the play-by-play doesn't have yet sits in the data as one lump at the final whistle.
// For a --touches player, rebuild it play by play from ESPN's play list, scored with the league's settings
// and settled to Sleeper's official total on the last play.
async function espnTouches(k, i) {
  const id = side[k].starters[i], p = players[id] || {}, team = nflOf(id), ab = { WAS: 'WSH', JAC: 'JAX' }[team] || team;
  if (!espnEvent[ab] || !p.last_name) return;
  const d = await J(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=${espnEvent[ab]}`);
  const full = {}; for (const tm of d.boxscore?.players || []) for (const st of tm.statistics || []) for (const a of st.athletes || []) full[`${(a.athlete.firstName || '?')[0]}.${String(a.athlete.lastName).split(' ')[0]}`] = a.athlete.displayName;
  const me = `${p.first_name[0]}.${p.last_name.split(' ')[0]}`.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), name = (S.players[id] || [])[0] || p.full_name;
  const all = (d.drives?.previous || []).flatMap(x => x.plays || []), ev = [];
  const band = y => y <= 4 ? 'rec_0_4' : y <= 9 ? 'rec_5_9' : y <= 19 ? 'rec_10_19' : y <= 29 ? 'rec_20_29' : y <= 39 ? 'rec_30_39' : 'rec_40p';
  for (const pl of all) {
    const t = pl.text || '', ty = pl.type?.text || '', y = pl.statYardage || 0, td = /touchdown/i.test(ty), fd = td || y >= (pl.start?.distance ?? 99);
    if (/no play|nullified/i.test(t) || !pl.wallclock) continue;
    let pts, what, call;
    const lat = t.match(new RegExp(`Lateral to ${me} .*?for (-?\\d+) yards?`)), from = lat && (t.slice(0, lat.index).match(/[A-Z]\.[\w'-]+/g) || []).pop();
    if (lat) { // yards after a lateral count as receiving yards, with no catch
      const ly = +lat[1]; pts = (sc.rec_yd || 0) * ly + (td ? sc.rec_td || 0 : 0);
      what = `${ly}-yd ${td ? 'TD ' : ''}lateral`; call = `${name} ${ly} yards after a lateral from ${full[from] || from}${td ? ' for a TD' : ''}`;
    } else if (/rush/i.test(ty) && new RegExp(`(^|\\s|\\))${me} (left|right|up the middle|middle|scrambles|kneels)`).test(t)) {
      pts = (sc.rush_yd || 0) * y + (fd ? sc.rush_fd || 0 : 0) + (td ? sc.rush_td || 0 : 0);
      what = `${y}-yd ${td ? 'TD ' : ''}run`; call = y > 0 ? `${name} ${y}-yard ${td ? 'TD run' : 'run'}` : y < 0 ? `${name} stopped for a loss of ${-y}` : `${name} run, no gain`;
    } else if (/reception|passing touchdown/i.test(ty) && new RegExp(`pass .*?to ${me}\\b`).test(t)) {
      pts = (sc.rec || 0) + (sc[band(y)] || 0) + (sc.rec_yd || 0) * y + (fd ? sc.rec_fd || 0 : 0) + (p.position === 'TE' ? sc.bonus_rec_te || 0 : 0) + (td ? sc.rec_td || 0 : 0);
      const qb = (t.match(/([A-Z]\.[\w'-]+) pass/) || [])[1];
      what = `${y}-yd ${td ? 'TD ' : ''}catch`; call = `${name} ${y}-yard ${td ? 'TD catch' : 'catch'}${qb ? ` from ${full[qb] || qb}` : ''}`;
    } else continue;
    const m = Math.round((Date.parse(pl.wallclock) - W.base) / 600) / 100; // to the second, so plays in one minute stay in order
    ev.push([m, pts, i, what, call]);
  }
  if (!ev.length) return;
  const official = side[k].events.filter(e => e[2] === i).reduce((t, e) => t + e[1], 0), diff = official - ev.reduce((t, e) => t + e[1], 0);
  ev[ev.length - 1][1] += diff;
  for (const e of ev) e[1] = Math.round(e[1] * 100) / 100;
  side[k].events = side[k].events.filter(e => e[2] !== i).concat(ev).sort((a, b) => a[0] - b[0]);
  const last = Date.parse(all[all.length - 1].wallclock); if (espnSpan[ab] && last) espnSpan[ab][1] = Math.max(last, espnSpan[ab][0] + 1);
  console.log(`${name}: ${ev.length} touches from ESPN, official ${official.toFixed(2)}, settled ${diff >= 0 ? '+' : ''}${diff.toFixed(2)} on the last`);
}
const touched = (k, i) => TOUCH.includes(String((S.players[side[k].starters[i]] || [])[0]).toLowerCase());
for (const k of ['a', 'b']) for (const [i, id] of side[k].starters.entries()) if (id && touched(k, i) && !gameOfTeam(nflOf(id))) await espnTouches(k, i);
const marks = [];
const keep = e => BIG ? ((e[3] && (/\bTD\b/.test(e[3]) || e[1] > 5)) || e[1] <= -2) : (e[3] || e[1] <= -2);
for (const k of ['a', 'b']) for (const e of side[k].events) if (keep(e) || touched(k, e[2])) marks.push({ k, m: e[0], id: side[k].starters[e[2]], pts: e[1], what: e[3] || '', call: e[4] });
marks.sort((x, y) => x.m - y.m);
const groups = [];
for (const mk of marks) {
  const gr = !mk.call && groups.find(x => x.m === mk.m && !x.list[0].call && nflOf(x.list[0].id) === nflOf(mk.id)); // every touch gets its own board
  if (gr) gr.list.push(mk); else groups.push({ m: mk.m, list: [mk] });
}
// After the play: everything each side has scored up to and including that minute.
const total = (k, m) => side[k].events.reduce((t, e) => t + (e[0] <= m ? e[1] : 0), 0);
const phi = x => 0.5 * (1 + Math.tanh(0.7978845608 * (x + 0.044715 * x ** 3)));
// Limits (owner, 2026-12-21): neither side above 80% until at least 2/3 of EACH team's
// starters have finished their games, and never 100% (or 0%) until every starter has played.
function winA(m) {
  const T = W.base + m * 60e3; let margin = 0, v = 0, left = 0; const done = { a: 0, b: 0 }, n = { a: 0, b: 0 };
  for (const k of ['a', 'b']) {
    let tot = total(k, m);
    for (const id of side[k].starters) {
      if (!id) continue; const sp = spanOf(nflOf(id));
      const frac = !sp ? 1 : T < sp[0] ? 1 : T >= sp[1] ? 0 : (sp[1] - T) / (sp[1] - sp[0]);
      const pj = projPts[id] || 0; tot += pj * frac; v += Math.max(5, 0.45 * pj) ** 2 * frac; if (frac > 0) left++;
      n[k]++; if (frac === 0) done[k]++;
    }
    margin += k === 'a' ? tot : -tot;
  }
  if (process.env.WPDEBUG && +process.env.WPDEBUG === m) for (const k of ['a', 'b']) for (const id of side[k].starters) { if (!id) continue; const gm = gameOfTeam(nflOf(id)), sp = gm && span[gm];
    console.log(k, (S.players[id] || [])[0], nflOf(id), gm, sp && new Date(sp[0]).toISOString(), sp && new Date(sp[1]).toISOString(), 'proj', (projPts[id] || 0).toFixed(1)); }
  if (!left) return margin > 0 ? 1 : margin < 0 ? 0 : 0.5;
  const cap = ['a', 'b'].every(k => done[k] >= (2 / 3) * n[k]) ? 0.99 : 0.8;
  return Math.min(cap, Math.max(1 - cap, phi(margin / Math.sqrt(v))));
}
// A setback (negative points): the interception or lost fumble behind it, from the play-by-play.
const nm2 = n => String(n || '').replace(/^(\w)\./, '$1. ');
function setback(gr) {
  const T = W.base + gr.m * 60e3, x = gr.list[0], team = nflOf(x.id), gm = gameOfTeam(team), last = String((S.players[x.id] || [''])[0]).split(' ').filter(w => !/^(jr|sr|ii|iii|iv)\.?$/i.test(w)).pop();
  const near = plays.filter(p => p.game === gm && p.pos === (NV[team] || team) && p.t && Math.abs(p.t - T) <= 240e3 && (p.int || p.fumLost))
    .sort((a, b) => ((b.passerN + b.fumBy).includes(last) - (a.passerN + a.fumBy).includes(last)) || Math.abs(a.t - T) - Math.abs(b.t - T));
  const p = near[0], who = (S.players[x.id] || [''])[0];
  if (!p) return { tab: 'SETBACK', call: `${who} loses ${f1(-x.pts)} points` };
  if (p.int) return { tab: p.retTd ? 'PICK SIX' : 'INTERCEPTION', call: `${nameOf(p.passer, p.passerN)} intercepted by ${nm2(p.intBy)}${p.retTd ? `, returned ${p.retYds} yards for a TD` : p.retYds > 0 ? `, returned ${p.retYds} yards` : ''}` };
  return { tab: 'FUMBLE', call: `${String(p.fumBy).includes(last) ? who : nm2(p.fumBy)} fumble, recovered by ${nm2(p.recBy)}` };
}
// The play as a broadcast would call it, from the play-by-play.
function callPlay(gr) {
  if (gr.list.every(y => y.call)) return gr.list.map(y => y.call).join(', ');
  const T = W.base + gr.m * 60e3, x = gr.list[0], team = nflOf(x.id), gm = gameOfTeam(team);
  const yd = +(x.what.match(/(-?\d+)-yd/) || [])[1], kind = /pass|completion/.test(x.what) ? 'pass' : /catch/.test(x.what) ? 'catch' : /run/.test(x.what) ? 'run' : '';
  const fits = p => p.game === gm && p.pos === (NV[team] || team) && p.t && Math.abs(p.t - T) <= 150e3 &&
    (kind === 'run' ? p.rushYds === yd : kind ? p.complete && (kind === 'pass' ? p.passYds : p.recYds) === yd : true);
  const p = plays.filter(fits).sort((a, b) => Math.abs(a.t - T) - Math.abs(b.t - T))[0];
  if (!p) return gr.list.map(y => `${(S.players[y.id] || [''])[0]} ${y.what}`).join(', ');
  const yards = `${Math.abs(p.yds)}-yard`;
  if (p.pass && p.complete) return `${nameOf(p.receiver, p.receiverN)} ${yards} ${p.td ? 'TD pass' : 'catch'} from ${nameOf(p.passer, p.passerN)}`;
  if (p.rusher && p.rusher !== 'NA') return `${nameOf(p.rusher, p.rusherN)} ${yards} ${p.td ? 'TD run' : 'run'}`;
  return p.desc.replace(/^\(.*?\)\s*/, '');
}

// --big keeps a setback only when it was a pick six.
const shown = BIG ? groups.filter(gr => !gr.list.every(x => x.pts < 0) || setback(gr).tab === 'PICK SIX') : groups;
const boards = shown.map((gr, i) => {
  // passer first, like the broadcast
  gr.list.sort((x, y) => (/pass/.test(y.what) - /pass/.test(x.what)));
  const lead = gr.list[0].k, wa = winA(gr.m), neg = gr.list.every(x => x.pts < 0), sb = neg ? setback(gr) : null;
  // A routine touch (--touches) is labeled for what it was, not as a big play.
  const small = !sb && gr.list.every(x => x.call && x.pts <= 5 && !/TD/.test(x.what)), touchTab = small && (/catch/.test(gr.list[0].what) ? 'CATCH' : /lateral/.test(gr.list[0].what) ? 'LATERAL' : 'CARRY');
  return { n: i + 1, m: gr.m, lead, td: gr.list.some(x => /TD/.test(x.what)), neg, tab: (sb && sb.tab) || touchTab || null,
    when: new Date(W.base + gr.m * 60e3).toLocaleString('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' }).replace(',', '').toUpperCase(),
    a: total('a', gr.m), b: total('b', gr.m), wa, call: sb ? sb.call : callPlay(gr),
    who: gr.list.map(x => ({ k: x.k, name: short((S.players[x.id] || [x.id])[0]), pts: x.pts })) };
});

// ---------- render ----------
const T = { a: { ...g.a, c: color(g.a.owner), logo: dataUri(logoFor(g.a.owner)) }, b: { ...g.b, c: color(g.b.owner), logo: dataUri(logoFor(g.b.owner)) } };
const cityBoys = dataUri(path.join(ROOT, 'docs', 'art', XMAS ? 'league-logo-xmas.webp' : 'league-logo.webp'));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const css = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1920px;height:1080px;background:transparent;overflow:hidden}
.bug{position:absolute;left:36px;right:36px;bottom:48px;height:206px;display:flex;background:#0C1424;border-radius:3px;box-shadow:0 10px 40px rgba(0,0,0,.45)}
.tabs{position:absolute;left:36px;bottom:254px;display:flex;height:44px}
.tabs div{display:flex;align-items:center;padding:0 22px;font:700 22px/1 'Space Mono',monospace;letter-spacing:3px;color:#fff}
.tabs .wk{background:#0C1424;color:#C9D2E3;font-size:19px;letter-spacing:2.5px}
.rows{width:628px;display:flex;flex-direction:column}
.row{flex:1;display:flex;align-items:center;gap:18px;padding:0 30px 0 22px;border-left:8px solid #8E97AA}
.row + .row{border-top:1px solid rgba(255,255,255,.06)}
.row img{width:62px;height:62px;object-fit:contain}
.row .tn{flex:1;font:600 37px/1 'Oswald',sans-serif;text-transform:uppercase;color:#fff;letter-spacing:.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.row .sc{font:600 54px/1 'Oswald',sans-serif;color:#fff;letter-spacing:-.5px}
.mid{position:relative;display:flex;align-items:flex-end;gap:4px;padding:0 10px 0 30px}
.mid img{height:250px;width:auto;max-width:200px;object-fit:contain;object-position:bottom;margin-bottom:-2px;filter:drop-shadow(0 6px 14px rgba(0,0,0,.5))}
.mid.two img{height:214px;max-width:150px}
.play{flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 18px 0 22px;min-width:0}
.row.lit img{filter:drop-shadow(2px 0 0 #fff) drop-shadow(-2px 0 0 #fff) drop-shadow(0 2px 0 #fff) drop-shadow(0 -2px 0 #fff)} /* a logo in the team's own color would vanish on its lit row */
.who{display:flex;align-items:center;gap:12px;font:400 19px/1 'Space Mono',monospace;letter-spacing:4px;color:#C9D2E3;text-transform:uppercase}
.who i{width:16px;height:16px;border:2px solid;display:inline-block}
.names{display:flex;align-items:center;gap:20px;margin:16px 0 14px;flex-wrap:nowrap}
.pl{display:flex;align-items:center;gap:16px}
.pl b{font:700 54px/1 'Oswald',sans-serif;color:#fff;text-transform:uppercase;letter-spacing:.5px;white-space:nowrap}
.pl span{font:600 30px/1 'Oswald',sans-serif;color:#fff;padding:8px 12px;border:2px solid rgba(255,255,255,.75)}
.call{font:500 30px/1.1 'Barlow Condensed',sans-serif;color:#E8ECF4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wp{width:352px;display:flex;flex-direction:column;justify-content:center;padding:0 34px 0 30px;background:#101A2E}
.wp .t{font:700 22px/1 'Space Mono',monospace;letter-spacing:3px;color:#fff}
.wp .l{margin-top:16px;font:400 15px/1 'Space Mono',monospace;letter-spacing:4px;color:#AEB8CC}
.bar{display:flex;height:16px;margin:14px 0 16px}
.bar div{height:100%}
.pct{display:flex;justify-content:space-between;font:600 34px/1 'Oswald',sans-serif;color:#fff}
.cb{position:absolute;right:58px;bottom:196px;height:118px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.5))}`
+ (XMAS ? `
.bug{background:#0C1424 radial-gradient(circle,rgba(255,255,255,.55) 1.2px,transparent 1.6px) 0 0/46px 38px,#0C1424 radial-gradient(circle,rgba(255,255,255,.35) 1px,transparent 1.4px) 23px 19px/46px 38px;background-color:#0C1424}
.wp{background:#101A2E radial-gradient(circle,rgba(255,255,255,.5) 1.2px,transparent 1.6px) 10px 8px/40px 34px}
.snow{position:absolute;left:30px;right:30px;bottom:236px;height:30px;z-index:3;pointer-events:none}
.lights{position:absolute;left:36px;right:36px;bottom:224px;height:40px;z-index:4;pointer-events:none}
.tabs .cc{width:16px;padding:0;background:repeating-linear-gradient(135deg,#fff 0 7px,#D7262E 7px 14px)}
.tabs .wk::after{content:'';display:inline-block;width:26px;height:22px;margin-left:12px;background:radial-gradient(circle at 50% 70%,#D7262E 4px,transparent 5px),radial-gradient(ellipse at 28% 40%,#1E8A3C 7px,transparent 8px),radial-gradient(ellipse at 72% 40%,#1E8A3C 7px,transparent 8px)}
.cb{z-index:6;height:132px;bottom:192px}` : '');
// a snow drift along the top edge of the bar and a string of bulbs hanging under it
const snowSvg = () => { let d = 'M0 30 L0 16'; for (let x = 0; x <= 1860; x += 60) d += ` Q${x + 15} ${4 + (x / 60 % 3) * 3} ${x + 30} 14 Q${x + 45} ${8 + (x / 60 % 2) * 4} ${x + 60} 16`;
  let ic = ''; for (let x = 40; x < 1860; x += 97) ic += `<path d="M${x} 29 l5 ${8 + (x % 7)} l5 -${8 + (x % 7)}z" fill="#EAF3FF"/>`;
  return `<svg class="snow" viewBox="0 0 1860 40" preserveAspectRatio="none" width="1860" height="40" style="height:40px;bottom:228px"><path d="${d} L1860 30Z" fill="#F4F8FF"/><path d="M0 30 L1860 30" stroke="#D6E2F2" stroke-width="3"/>${ic}</svg>`; };
const lightsSvg = () => { const cols = ['#FF3B3B', '#FFD23F', '#3BD16F', '#3BA4FF', '#FF7AD9']; let wire = 'M0 6', b = '';
  for (let i = 0, x = 20; x < 1848; x += 64, i++) { wire += ` Q${x + 32} 22 ${x + 64} 6`; const c = cols[i % cols.length];
    b += `<g transform="translate(${x + 32} 16)"><rect x="-4" y="-3" width="8" height="6" fill="#2a2a2a"/><ellipse cx="0" cy="11" rx="6.5" ry="10" fill="${c}"/><ellipse cx="0" cy="11" rx="14" ry="16" fill="${c}" opacity=".22"/><ellipse cx="-2" cy="7" rx="2" ry="3.5" fill="#fff" opacity=".7"/></g>`; }
  return `<svg class="lights" viewBox="0 0 1848 40" width="1848" height="40"><path d="${wire}" stroke="#1F3A24" stroke-width="2.5" fill="none"/>${b}</svg>`; };
const html = bd => {
  const L = T[bd.lead], both = new Set(bd.who.map(x => x.k)), lit = k => both.size > 1 || k === bd.lead;
  // One play that scores for both sides (a QB on one team, his receiver on the other): both rows lit, split tab, BOTH TEAMS SCORE.
  const sq = c => `<i style="border-color:${c};background:${c}55"></i>`, tabBg = both.size > 1 ? `linear-gradient(90deg,${T.a.c},${T.b.c})` : L.c;
  const row = k => `<div class="row${lit(k) ? ' lit' : ''}" style="${lit(k) ? `background:${T[k].c}` : ''}"><img src="${T[k].logo}"><div class="tn">${esc(T[k].team)}</div><div class="sc">${f1(bd[k])}</div></div>`;
  const pa = Math.round(bd.wa * 100);
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600&family=Space+Mono:wght@400;700&display=block" rel="stylesheet">
<style>${css}</style></head><body>
<div class="tabs">${XMAS ? '<div class="cc"></div>' : ''}<div style="background:${tabBg}">${bd.tab || (bd.td ? 'TOUCHDOWN' : 'BIG PLAY')}</div><div class="wk">WEEK ${W.week}</div></div>
<div class="bug">
  <div class="rows">${row('a')}${row('b')}</div>
  <div class="mid${both.size > 1 ? ' two' : ''}">${[...['a', 'b'].filter(k => both.has(k))].map(k => `<img src="${T[k].logo}">`).join('')}</div>
  <div class="play"><div class="who">${both.size > 1 ? `${sq(T.a.c)}${sq(T.b.c)}Both teams score` : `${sq(L.c)}${esc(L.team)} ${bd.neg ? 'loses points' : 'scores'}`}</div>
    <div class="names">${bd.who.map(x => `<div class="pl"><b>${esc(x.name)}</b><span style="background:${T[x.k].c}">${x.pts < 0 ? '' : '+'}${f1(x.pts)}</span></div>`).join('')}</div>
    <div class="call">${esc(bd.call)}</div></div>
  <div class="wp"><div class="t">${esc(bd.when)}</div><div class="l">WIN PROBABILITY</div>
    <div class="bar"><div style="width:${pa}%;background:${T.a.c}"></div><div style="flex:1;background:${T.b.c}"></div></div>
    <div class="pct"><span>${abbr(T.a.team)} ${pa}%</span><span>${abbr(T.b.team)} ${100 - pa}%</span></div></div>
</div>
${XMAS ? snowSvg() + lightsSvg() : ''}
${cityBoys ? `<img class="cb" src="${cityBoys}">` : ''}
</body></html>`;
};

const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const out = outArg || path.join(ROOT, 'recaps', `${season}-w${week}-${slug(abbr(g.a.team))}-vs-${slug(abbr(g.b.team))}`);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const files = [];
const ODDS = ODDS_FILE ? JSON.parse(fs.readFileSync(ODDS_FILE, 'utf8')) : null;
for (const bd of boards) {
  if (ODDS) { if (ODDS[bd.n] == null) continue; bd.wa = ODDS[bd.n] / 100; }
  await page.setContent(html(bd), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  // a player line too long for the space: shrink the names until it fits
  await page.evaluate(() => { const n = document.querySelector('.names'), p = document.querySelector('.play'); let s = 54;
    while (n.scrollWidth > p.clientWidth - 40 && s > 30) { s -= 2; n.querySelectorAll('.pl b').forEach(b => (b.style.fontSize = s + 'px')); }
    const c = document.querySelector('.call'); let f = 30; while (c.scrollWidth > c.clientWidth && f > 20) { f -= 1; c.style.fontSize = f + 'px'; } });
  const f = path.join(out, `${String(bd.n).padStart(2, '0')}-${bd.when.replace(/[: ]+/g, '').toLowerCase()}-${slug(bd.who.map(x => x.name.split(' ')[1] || x.name).join('-'))}.png`);
  await page.screenshot({ path: f, omitBackground: true });
  files.push(f);
  console.log(`${path.basename(f)}  ${bd.when}  ${T.a.team} ${f1(bd.a)} - ${T.b.team} ${f1(bd.b)}  ${bd.who.map(x => `${x.name} ${x.pts < 0 ? '' : '+'}${f1(x.pts)}`).join(', ')}  | ${bd.call} | win ${Math.round(bd.wa * 100)}%`);
}
await browser.close();
fs.writeFileSync(path.join(out, 'boards.json'), JSON.stringify(boards, null, 1));
console.log(`${files.length} boards in ${out}`);
