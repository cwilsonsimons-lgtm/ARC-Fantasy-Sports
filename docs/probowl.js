// THE PRO BOWL (first ever, Week 17 of 2026): the two semifinal losers play this
// instead of the 3rd place game. Both the home page card and probowl.html read it.
//
// TO FILL IN: edit PRO_BOWL below, nothing else.
//   After the draft: for each slot, type the player, his position (QB/RB/WR/TE), his
//     NFL team (e.g. SEA) and the league team he was drafted from (team name as the
//     site writes it, e.g. 'Romosexual', 'Barzal’s Balls', 'The zesty boyz').
//   During the games: type each player's points in pts (leave null until he plays).
//     A reserve swapped in: swap the two players' lines (starters score, reserves don't).
//   When every game is over: set status: 'final'.
window.PRO_BOWL = {
  season: 2026,
  week: 17,
  kickoff: '2027-01-01T01:15:00Z',   // Thu Dec 31, 7:15 PM Central: the draft must be done by then
  status: '',                        // '' = automatic (Draft before kickoff, Live after); 'final' when it's over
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
      { slot: 'RES',  player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RES',  player: '', pos: '', nfl: '', from: '', pts: null },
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
      { slot: 'RES',  player: '', pos: '', nfl: '', from: '', pts: null },
      { slot: 'RES',  player: '', pos: '', nfl: '', from: '', pts: null },
    ] },
  ],
  // The six teams every lineup's starters must cover, and the two finalists (off limits).
  cover: ['617444516428853248', '618148744239599616', '1046878009501872128', '883771051753209856', '1035241247805460480', '618149133118693376'],
  finalists: ['618149388669235200', '618158914759929856'],
};

// ---------------------------------------------------------------------------
// Helpers the pages share. No need to touch anything below this line.
window.PRO_BOWL_KIT = (function () {
  const PB = window.PRO_BOWL;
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
  const statusText = p => ({ draft: `Draft before ${kickText}`, set: `Kickoff ${kickText}`, live: 'Live', final: 'Final' })[p];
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
  return { PB, gameLabel, ownerOf, isStarter, filled, total, started, phase, statusText, mvp, kickText };
})();
