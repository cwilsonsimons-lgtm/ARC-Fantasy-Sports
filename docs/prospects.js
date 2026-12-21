// The Jeremiah Smith Bowl's prospect board: the top of the 2027 superflex rookie
// class. Hand-kept: update the stats as the college season ends. Order and the
// top 12 follow NFL Mock Draft Database's dynasty rookie rankings (Dec 2, 2026), the owner's pick.
// Austin Simmons added at #9 (behind Darian Mensah) when he declared, Dec 2026, at the owner's call.
// Moved up to #4 (ahead of Jadan Baugh) at the owner's call, Dec 9, 2026.
// Each stat line says how current it is, since sources disagree mid-season.
// Not in the class: Dante Moore (Oregon) and Julian Sayin (Ohio State) said they're returning to school
// for 2027 (Dec 2026), so keep them off the board.
// Board entries can carry `why`: a line on what makes him good or an interesting fact.
// The top 12 get full cards; the rest of the top 40 show as compact rows.
window.PROSPECTS = {
  asOf: 'Dec 2, 2026',
  smith: {
    id: 'jeremiah-smith', name: 'Jeremiah Smith', pos: 'WR', school: 'Ohio State', colors: 'scarlet and gray',
    season: { label: '2026 regular season', games: 12, stats: [['Catches', '94'], ['Yards', '1,572'], ['TDs', '20']] },
    // Season awards, newest first (Heisman Dec 12 2026; Maxwell and Biletnikoff Dec 11; AP Player of the Year Dec 10).
    awards: ['Heisman Trophy', 'Maxwell Award', 'Biletnikoff Award', 'AP Player of the Year'],
    notes: [
      'Won the 2026 Heisman Trophy, plus the Maxwell, the Biletnikoff and AP Player of the Year',
      '20 TD catches broke Desmond Howard\'s Big Ten single-season record (19)',
      '4,130 career receiving yards, the Big Ten career record',
      'Ohio State\'s career leader in catches and TD catches',
      'Capped it with 8 catches, 90 yards and 3 TDs in a 45-0 rout of Michigan',
    ],
    career: [['2024', '76', '1,362', '16'], ['2025', '87', '1,264', '13'], ['2026', '94', '1,572', '20']],
  },
  board: [
    { id: 'jeremiah-smith', name: 'Jeremiah Smith', pos: 'WR', school: 'Ohio State', colors: 'scarlet and gray', line: '94 rec · 1,572 yds · 20 TD', note: 'Final regular season' },
    { id: 'drew-mestemaker', name: 'Drew Mestemaker', pos: 'QB', school: 'Oklahoma State', colors: 'orange and black', look: 'light brown hair and a short goatee', line: '3,239 pass yds · 30 TD', note: 'Through mid-November; 4,379 yds, 34 TD at North Texas in 2025' },
    { id: 'charlie-becker', name: 'Charlie Becker', pos: 'WR', school: 'Indiana', colors: 'crimson and cream', line: '42 rec · 726 yds · 8 TD', note: 'PFF season to date; 129 yds, 2 TD vs Purdue' },
    { id: 'austin-simmons', name: 'Austin Simmons', pos: 'QB', school: 'Missouri', colors: 'black and gold', line: '3,078 pass yds · 28 TD · 6 INT', note: '12 games; 14 career starts. Declared for the 2027 draft (Dec 2026)' },
    { id: 'jadan-baugh', name: 'Jadan Baugh', pos: 'RB', school: 'Florida', colors: 'royal blue and orange', line: '1,057 rush yds · 17 TD', note: 'First Gator with back-to-back 1,000-yard seasons' },
    { id: 'cj-carr', name: 'CJ Carr', pos: 'QB', school: 'Notre Dame', colors: 'navy blue and gold', line: '4,380 pass yds · 48 TD · 8 INT', note: 'Through week 12' },
    { id: 'nick-marsh', name: 'Nick Marsh', pos: 'WR', school: 'Indiana', colors: 'crimson and cream', look: 'a young Black man with a dark complexion and short dark hair', line: '44 rec · 791 yds · 9 TD', note: '11 games; transferred from Michigan State' },
    { id: 'cam-coleman', name: 'Cam Coleman', pos: 'WR', school: 'Texas', colors: 'burnt orange and white', line: '23 rec · 409 yds · 7 TD', note: 'Through Nov 11, after a shoulder injury' },
    { id: 'darian-mensah', name: 'Darian Mensah', pos: 'QB', school: 'Miami', colors: 'orange, green and white', line: '1,768 pass yds · 18 TD · 1 INT', note: 'PFF through Oct 22; opened with 401 yds, 5 TD at Stanford' },
    { id: 'kewan-lacy', name: 'Kewan Lacy', pos: 'RB', school: 'Ole Miss', colors: 'powder blue, red and navy', line: '391 rush yds · 5 TD', note: '6 games before a season-ending injury; 1,567 yds, 24 TD in 2025' },
    { id: 'jackson-harris', name: 'Jackson Harris', pos: 'WR', school: 'LSU', colors: 'purple and gold', line: '61 rec · 925 yds · 9 TD', note: '12 games (Sports-Reference); transferred from Hawaii after 962 yds, 12 TD in 2025' },
    { id: 'arch-manning', name: 'Arch Manning', pos: 'QB', school: 'Texas', colors: 'burnt orange and white', line: '2,628 pass yds · 22 TD · 11 INT', note: '12 games' },
  ],
  // Team biases for the mock draft, by Sleeper username. When a team is on the
  // clock it takes its favorite still on the board: named players first (in that
  // order), then anyone from its favorite colleges or, once the NFL draft in April
  // gives prospects an NFL team (add `nfl: 'PIT'` etc. to the board entry), its
  // favorite NFL teams, best on the board first. Otherwise, best available.
  biases: {
    Wilsonsimons12: { players: ['drew-mestemaker'], schools: ['Florida', 'North Texas'], nfl: ['PIT'], why: 'Steelers, Florida Gators and North Texas, plus Drew Mestemaker' }, // Klondike Mike
    Outhandled:     { schools: ['Texas'], why: 'Texas Longhorns' },                 // Texas Longhorns
    LucasWatkins51: { nfl: ['MIN'], why: 'Vikings' },                               // Barzal's Balls
    jlyden2:        { nfl: ['CHI'], why: 'Bears' },                                 // The Zesty Boyz
    jatinkumar:     { nfl: ['NE'], why: 'Patriots' },                               // Twin Bowers
    JamalSeesYou:   { nfl: ['NE'], why: 'Patriots' },                               // Saquon My Balls
  },
  sources: ['Ohio State Athletics', 'CBS Sports', 'PFF', 'ESPN', 'Sports-Reference', 'Rotowire', 'DraftSharks', 'The Big Board', 'Dynasty Owl', 'Clutch Dynasty Co.', 'NFL Mock Draft Database', 'Yahoo Sports', 'Wikipedia', 'theScore', 'AP'],
};
