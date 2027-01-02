// THE PRO BOWL (first ever, Week 17 of 2026): the two semifinal losers play this
// instead of the 3rd place game. Both the home page card and probowl.html read it.
//
// TO FILL IN: edit PRO_BOWL below, nothing else.
//   After the draft: for each slot, type the player, his position (QB/RB/WR/TE), his
//     NFL team (e.g. SEA) and the league team he was drafted from (team name as the
//     site writes it, e.g. 'Romosexual', 'Barzal’s Balls', 'The zesty boyz').
//   During the games: type each player's points in pts (leave null until he plays).
// //   When every game is over: set status: 'final'.
window.PRO_BOWL = {
  season: 2026,
  week: 17,
  kickoff: '2027-01-01T01:15:00Z',   // Thu Dec 31, 7:15 PM Central: the draft must be done by then
  status: '',                        // '' = automatic (Draft before kickoff, Live after); 'final' when it's over
  draftUrl: '',                      // the online draft room (unused: the draft is happening in the group chat)
  // The draft, pick by pick (snake order: 4th and Downers, Dakyard, Dakyard, 4th and Downers...).
  // id = Sleeper player id; slot = QB, RB1, RB2, WR1-3, TE, FLEX1, FLEX2, SF (10 starters, no reserves).
  // When picks are listed, the lineups below are built from them.
  picks: [
    { n: 1, team: '618275434819313664', id: '9221', name: 'Jahmyr Gibbs', pos: 'RB', nfl: 'DET', from: '1046897735623884800', slot: 'RB1' },
    { n: 2, team: '1046897735623884800', id: '7564', name: "Ja'Marr Chase", pos: 'WR', nfl: 'CIN', from: '883771051753209856', slot: 'WR1' },
    { n: 3, team: '1046897735623884800', id: '8151', name: 'Kenneth Walker III', pos: 'RB', nfl: 'KC', from: '618149133118693376', slot: 'RB1' },
    { n: 4, team: '618275434819313664', id: '4034', name: 'Christian McCaffrey', pos: 'RB', nfl: 'SF', from: '618275434819313664', slot: 'RB2' },
    { n: 5, team: '618275434819313664', id: '8138', name: 'James Cook III', pos: 'RB', nfl: 'BUF', from: '1035241247805460480', slot: 'FLEX1' },
    { n: 6, team: '1046897735623884800', id: '11560', name: 'Caleb Williams', pos: 'QB', nfl: 'CHI', from: '618149133118693376', slot: 'QB' },
    { n: 7, team: '1046897735623884800', id: '8130', name: 'Trey McBride', pos: 'TE', nfl: 'ARI', from: '1046897735623884800', slot: 'TE' },
    { n: 8, team: '618275434819313664', id: '8183', name: 'Brock Purdy', pos: 'QB', nfl: 'SF', from: '617444516428853248', slot: 'QB' },
    { n: 9, team: '618275434819313664', id: '7547', name: 'Amon-Ra St. Brown', pos: 'WR', nfl: 'DET', from: '1035241247805460480', slot: 'WR1' },
    { n: 10, team: '1046897735623884800', id: '6790', name: "D'Andre Swift", pos: 'RB', nfl: 'CHI', from: '617444516428853248', slot: 'RB2' },
    { n: 11, team: '1046897735623884800', id: '8137', name: 'George Pickens', pos: 'WR', nfl: 'DAL', from: '618149133118693376', slot: 'WR2' },
    { n: 12, team: '618275434819313664', id: '5844', name: 'T.J. Hockenson', pos: 'TE', nfl: 'MIN', from: '618148744239599616', slot: 'TE' },
    { n: 13, team: '618275434819313664', id: '9509', name: 'Bijan Robinson', pos: 'RB', nfl: 'ATL', from: '1046878009501872128', slot: 'FLEX2' },
    { n: 14, team: '1046897735623884800', id: '11586', name: 'Blake Corum', pos: 'RB', nfl: 'LAR', from: '618275434819313664', slot: 'FLEX1' },
    { n: 15, team: '1046897735623884800', id: '9997', name: 'Zay Flowers', pos: 'WR', nfl: 'BAL', from: '1046878009501872128', slot: 'WR3' },
    { n: 16, team: '618275434819313664', id: '12526', name: 'Tetairoa McMillan', pos: 'WR', nfl: 'CAR', from: '883771051753209856', slot: 'WR2' },
    { n: 17, team: '618275434819313664', id: '8148', name: 'Jameson Williams', pos: 'WR', nfl: 'DET', from: '618149133118693376', slot: 'WR3' },
    { n: 18, team: '1046897735623884800', id: '11620', name: 'Rome Odunze', pos: 'WR', nfl: 'CHI', from: '618148744239599616', slot: 'SF' },
    { n: 19, team: '1046897735623884800', id: '8144', name: 'Chris Olave', pos: 'WR', nfl: 'NO', from: '1035241247805460480', slot: 'FLEX2' },
    { n: 20, team: '618275434819313664', id: '3294', name: 'Dak Prescott', pos: 'QB', nfl: 'DAL', from: '1046897735623884800', slot: 'SF' },
  ],
  // Changes after the draft (owner, 2027-01-01). The draft board keeps the picks as drafted.
  // { out: id } takes a player off his lineup; { id, team, slot } moves a drafted player;
  // { add: {...}, team, slot } puts in a player who wasn't drafted.
  // (The first McCaffrey/Corum/Kelce swap was undone by the owner on 2027-01-01.)
  moves: [
    { out: '4034', note: 'Christian McCaffrey ruled out' },
    { add: { id: '12489', name: 'RJ Harvey', pos: 'RB', nfl: 'DEN', from: '618275434819313664' }, team: '618275434819313664', slot: 'RB2', note: '4th and Downers replace McCaffrey with RJ Harvey, undrafted (owner, 2027-01-02)' },
  ],
  injured: {},   // injury tags by Sleeper player id, shown next to the player ('OUT', 'Q', 'D'); remove when he's cleared
  points: { '7564': 51.5, '9997': 28.65 },                        // Week 17 points by Sleeper player id, e.g. { '4984': 24.5 } (filled in from the scores)
  stats: { '7564': '12/20 REC, 185 YD, 3 TD', '9997': '7/11 REC, 120 YD · 1 CAR, 39 YD' },                         // Week 17 stat lines by Sleeper player id, e.g. { '4984': '22/31, 268 YD, 2 TD' } (same run)
  teams: [
    { owner: '618275434819313664', team: '4th and Downers', lineup: [   // picks first
      { slot: 'QB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'TE',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'FLEX', player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'FLEX', player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'SF',   player: '', pos: '', nfl: '', from: '', pts: null },
    ] },
    { owner: '1046897735623884800', team: 'Dakyard Football', lineup: [
      { slot: 'QB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RB',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'WR',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'TE',   player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'FLEX', player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'FLEX', player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'SF',   player: '', pos: '', nfl: '', from: '', pts: null },
    ] },
  ],
  // The eight teams in the pool (both Pro Bowl teams included): every lineup's starters need one
  // player from each. And the two finalists (off limits).
  cover: ['618275434819313664', '1046897735623884800', '617444516428853248', '618148744239599616', '1046878009501872128', '883771051753209856', '1035241247805460480', '618149133118693376'],
  finalists: ['618149388669235200', '618158914759929856'],
};

// ---------------------------------------------------------------------------
// Helpers the pages share. No need to touch anything below this line.
window.PRO_BOWL_KIT = (function () {
  const PB = window.PRO_BOWL;
  // PB.drafted: the picks as drafted (draft board, Pro Bowler badges). PB.picks: the rosters now,
  // after PB.moves (lineups, points, MVP).
  if (!PB.drafted) {
    PB.drafted = (PB.picks || []).slice();
    let cur = PB.drafted.map(p => ({ ...p }));
    for (const m of PB.moves || []) {
      if (m.out) cur = cur.filter(p => String(p.id) !== String(m.out));
      else if (m.add) cur.push({ n: null, swap: true, ...m.add, team: m.team, slot: m.slot });
      else { const p = cur.find(x => String(x.id) === String(m.id)); if (p) Object.assign(p, { team: m.team, slot: m.slot, swap: true }); }
    }
    PB.picks = cur;
  }
  const norm = s => String(s || '').toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]/g, '');
  const ALIAS = { zestyboys: 'zestyboyz', zesty: 'zestyboyz', longhorns: 'texaslonghorns', texas: 'texaslonghorns', barzals: 'barzalsballs', barzal: 'barzalsballs',
    klondike: 'klondikemike', bradybunch: 'bradybunch', brady: 'bradybunch', romo: 'romosexual', dakyard: 'dakyardfootball', '4thdowners': '4thanddowners', fourthanddowners: '4thanddowners' };
  // The league team a player came from: an owner id, or a team name as typed.
  function ownerOf(from, owners) {
    if (!from) return null;
    if (owners[from]) return from;
    let k = norm(from); k = ALIAS[k] || k;
    for (const [id, o] of Object.entries(owners)) { const t = norm(o.team); if (t && (t === k || t.startsWith(k) || k.startsWith(t))) return id; }
    return null;
  }
  const isStarter = s => s.slot !== 'RES';
  const filled = s => !!String(s.player || '').trim();
  const total = t => t.lineup.filter(isStarter).reduce((a, s) => a + (+s.pts || 0), 0);
  const started = () => PB.teams.some(t => t.lineup.some(s => s.pts != null && s.pts !== ''));
  const kick = new Date(PB.kickoff);
  const kickText = kick.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' }).replace(',', '');
  // 'draft' (before kickoff, lineups not all set), 'set' (drafted, before kickoff), 'live', 'final'
  function phase(now = new Date()) {
    const st = String(PB.status || '').toLowerCase();
    if (st === 'final') return 'final';
    if (st === 'live' || now >= kick) return 'live';
    return PB.teams.every(t => t.lineup.every(filled)) ? 'set' : 'draft';
  }
  const pickN = () => (PB.picks || []).length;
  const statusText = p => ({ draft: pickN() && pickN() < PICKS ? `Drafting · pick ${pickN() + 1} of ${PICKS}` : `Draft before ${kickText}`, set: `Kickoff ${kickText}`, live: 'Live', final: 'Final' })[p];
  // MVP: top scorer among the 20 starters; the FAAB goes to the top scorer whose
  // league team isn't one of the two Pro Bowl teams.
  function mvp(owners) {
    const pbTeams = PB.teams.map(t => t.owner);
    const all = PB.teams.flatMap(t => t.lineup.filter(s => isStarter(s) && filled(s) && s.pts != null && s.pts !== '')
      .map(s => ({ ...s, pts: +s.pts, pbOwner: t.owner, fromOwner: ownerOf(s.from, owners) })))
      .sort((a, b) => b.pts - a.pts);
    const top = all[0] || null;
    const faab = all.find(s => s.fromOwner && !pbTeams.includes(s.fromOwner)) || null;
    return { top, faab, tiedTop: top ? all.filter(s => s.pts === top.pts).length > 1 : false };
  }
  // 'Championship' for the title game, 'Pro Bowl' for this season's Pro Bowl (it took the
  // 3rd place game's spot), else null. a and b are the two owner ids.
  function gameLabel(D, season, week, a, b) {
    const s = (D.seasons || []).find(x => x.season === +season); if (!s) return null;
    const g = (s.winners || []).find(x => x.week === +week && x.a && x.b && [x.a.owner, x.b.owner].sort().join() === [a, b].sort().join());
    if (!g) return null;
    if (g.p === 1) return 'Championship';
    if (+season === PB.season && +week === PB.week && PB.teams.every(t => t.owner === a || t.owner === b)) return 'Pro Bowl';
    return null;
  }
  // ---- the draft ----
  const SLOT_KEYS = ['QB', 'RB1', 'RB2', 'WR1', 'WR2', 'WR3', 'TE', 'FLEX1', 'FLEX2', 'SF'];
  const base = k => String(k).replace(/\d+$/, '');
  const ELIG = { QB: ['QB'], RB: ['RB'], WR: ['WR'], TE: ['TE'], FLEX: ['RB', 'WR', 'TE'], SF: ['QB', 'RB', 'WR', 'TE'] };
  const PICKS = SLOT_KEYS.length * 2;   // 10 starters each, no reserves (owner, 2026-12-31)
  // Snake: 4th and Downers, Dakyard, Dakyard, 4th and Downers, ...
  const onClock = n => { const r = Math.floor(n / 2), first = r % 2 === 0 ? PB.teams[0].owner : PB.teams[1].owner, other = first === PB.teams[0].owner ? PB.teams[1].owner : PB.teams[0].owner; return n % 2 === 0 ? first : other; };
  // Week 17 kickoffs by NFL team (ESPN), a player locks when his game starts.
  const KICK = {"CIN":"2027-01-01T01:15Z","BAL":"2027-01-01T01:15Z","JAX":"2027-01-02T21:30Z","WAS":"2027-01-02T21:30Z","LAC":"2027-01-03T01:00Z","KC":"2027-01-03T01:00Z","ATL":"2027-01-03T18:00Z","NO":"2027-01-03T18:00Z","CLE":"2027-01-03T18:00Z","IND":"2027-01-03T18:00Z","DAL":"2027-01-03T18:00Z","NYG":"2027-01-03T18:00Z","TEN":"2027-01-03T18:00Z","PIT":"2027-01-03T18:00Z","MIA":"2027-01-03T18:00Z","BUF":"2027-01-03T18:00Z","NYJ":"2027-01-03T18:00Z","MIN":"2027-01-03T18:00Z","TB":"2027-01-03T18:00Z","LAR":"2027-01-03T18:00Z","LA":"2027-01-03T18:00Z","CAR":"2027-01-03T18:00Z","SEA":"2027-01-03T18:00Z","ARI":"2027-01-03T21:05Z","LV":"2027-01-03T21:05Z","CHI":"2027-01-03T21:25Z","DET":"2027-01-03T21:25Z","SF":"2027-01-03T21:25Z","PHI":"2027-01-03T21:25Z","NE":"2027-01-04T01:20Z","DEN":"2027-01-04T01:20Z","GB":"2027-01-05T01:15Z","HOU":"2027-01-05T01:15Z"};
  const kickOf = nfl => KICK[String(nfl || '').toUpperCase()] ? new Date(KICK[String(nfl).toUpperCase()]) : null;
  const kickLabel = nfl => { const d = kickOf(nfl); return d ? d.toLocaleString('en-US', { timeZone: 'America/Chicago', weekday: 'short', hour: 'numeric', minute: '2-digit' }).replace(',', '') : 'No game'; };
  const locked = (nfl, now = new Date()) => { const d = kickOf(nfl); return !!d && now >= d; };
  // A team's 10 slots from its draft picks (each pick knows its slot key).
  function lineupFromPicks(list, byId) {
    return SLOT_KEYS.map(k => {
      const p = list.find(x => x.slot === k);
      if (!p) return { slot: base(k), key: k, player: '', pos: '', nfl: '', from: '', pts: null };
      const q = (byId && byId[p.id]) || {};
      const pts = PB.points && PB.points[p.id] != null ? PB.points[p.id] : null;
      return { slot: base(k), key: k, id: p.id, player: p.name || q.name, pos: p.pos || q.pos, nfl: p.nfl || q.nfl, from: p.from || q.from, season: q.season != null ? q.season : null, pts };
    });
  }
  // Picks listed in PRO_BOWL.picks fill the lineups (every page that reads this file).
  if (pickN()) PB.teams.forEach(t => { t.lineup = lineupFromPicks(PB.picks.filter(x => x.team === t.owner)); });
  // A player's game in one short line, Sleeper style: passing for QBs, then rushing, then receiving
  // (a running back leads with rushing). st is Sleeper's stats object for that week.
  const statLine = (st, pos) => {
    if (!st) return '';
    const n = k => Math.round(+st[k] || 0), td = k => (n(k) ? `, ${n(k)} TD` : '');
    const pass = n('pass_att') ? `${n('pass_cmp')}/${n('pass_att')}, ${n('pass_yd')} YD${td('pass_td')}${n('pass_int') ? `, ${n('pass_int')} INT` : ''}` : '';
    const rush = n('rush_att') ? `${n('rush_att')} CAR, ${n('rush_yd')} YD${td('rush_td')}` : '';
    const rec = n('rec_tgt') || n('rec') ? `${n('rec')}/${n('rec_tgt') || n('rec')} REC, ${n('rec_yd')} YD${td('rec_td')}` : '';
    const P = String(pos || '').toUpperCase();
    const parts = (P === 'QB' ? [pass, rush, rec] : P === 'RB' ? [rush, rec, pass] : [rec, rush, pass]).filter(Boolean);
    if (n('fum_lost')) parts.push(`${n('fum_lost')} FUM`);
    return parts.join(' · ');
  };
  return { PB, SLOT_KEYS, statLine, base, ELIG, PICKS, onClock, kickOf, kickLabel, locked, lineupFromPicks, gameLabel, ownerOf, isStarter, filled, total, started, phase, statusText, mvp, kickText };
})();
