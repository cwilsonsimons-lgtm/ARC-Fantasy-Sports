// The Jeremiah Smith Bowl's prospect board: the top of the 2027 superflex rookie
// class. Hand-kept: update the stats as the college season ends. Order blends
// DraftSharks, The Big Board and Dynasty Owl superflex rankings (Nov 2026).
// Each stat line says how current it is, since sources disagree mid-season.
window.PROSPECTS = {
  asOf: 'Nov 29, 2026',
  smith: {
    id: 'jeremiah-smith', name: 'Jeremiah Smith', pos: 'WR', school: 'Ohio State', colors: 'scarlet and gray',
    season: { label: '2026 regular season', games: 12, stats: [['Catches', '94'], ['Yards', '1,572'], ['TDs', '20']] },
    notes: [
      '20 TD catches broke Desmond Howard\'s Big Ten single-season record (19)',
      '4,130 career receiving yards, the Big Ten career record',
      'Ohio State\'s career leader in catches and TD catches',
      'Capped it with 8 catches, 90 yards and 3 TDs in a 45-0 rout of Michigan',
    ],
    career: [['2024', '76', '1,362', '16'], ['2025', '87', '1,264', '13'], ['2026', '94', '1,572', '20']],
  },
  board: [
    { id: 'jeremiah-smith', name: 'Jeremiah Smith', pos: 'WR', school: 'Ohio State', colors: 'scarlet and gray', line: '94 rec · 1,572 yds · 20 TD', note: 'Final regular season' },
    { id: 'charlie-becker', name: 'Charlie Becker', pos: 'WR', school: 'Indiana', colors: 'crimson and cream', line: '42 rec · 726 yds · 8 TD', note: 'PFF season to date; 129 yds, 2 TD vs Purdue' },
    { id: 'drew-mestemaker', name: 'Drew Mestemaker', pos: 'QB', school: 'Oklahoma State', colors: 'orange and black', look: 'light brown hair and a short goatee', line: '3,239 pass yds · 30 TD', note: 'Through mid-November; 4,379 yds, 34 TD at North Texas in 2025' },
    { id: 'arch-manning', name: 'Arch Manning', pos: 'QB', school: 'Texas', colors: 'burnt orange and white', line: '2,628 pass yds · 22 TD · 11 INT', note: '12 games' },
    { id: 'jadan-baugh', name: 'Jadan Baugh', pos: 'RB', school: 'Florida', colors: 'royal blue and orange', line: '1,057 rush yds · 17 TD', note: 'First Gator with back-to-back 1,000-yard seasons' },
    { id: 'cam-coleman', name: 'Cam Coleman', pos: 'WR', school: 'Texas', colors: 'burnt orange and white', line: '23 rec · 409 yds · 7 TD', note: 'Through Nov 11, after a shoulder injury' },
    { id: 'dante-moore', name: 'Dante Moore', pos: 'QB', school: 'Oregon', colors: 'green and yellow', line: '926 pass yds · 9 TD · 0 INT', note: 'Four games before an injury at USC' },
    { id: 'julian-sayin', name: 'Julian Sayin', pos: 'QB', school: 'Ohio State', colors: 'scarlet and gray', line: 'Elite efficiency', note: 'Season totals vary by source; 93.1 PFF grade in Week 1' },
    { id: 'nick-marsh', name: 'Nick Marsh', pos: 'WR', school: 'Indiana', colors: 'crimson and cream', look: 'a young Black man with a dark complexion and short dark hair', line: '44 rec · 791 yds · 9 TD', note: '11 games; transferred from Michigan State' },
    { id: 'kewan-lacy', name: 'Kewan Lacy', pos: 'RB', school: 'Ole Miss', colors: 'powder blue, red and navy', line: '391 rush yds · 5 TD', note: '6 games before a season-ending injury; 1,567 yds, 24 TD in 2025' },
  ],
  // Team favorites for the mock draft, by Sleeper username: that team takes these
  // players first (in this order) whenever it picks and one is still on the board.
  biases: {
    Outhandled: ['arch-manning', 'cam-coleman'],        // Texas Longhorns: Longhorns first
    Wilsonsimons12: ['drew-mestemaker', 'jadan-baugh'], // Klondike Mike: Mestemaker, then Baugh
  },
  sources: ['Ohio State Athletics', 'CBS Sports', 'PFF', 'ESPN', 'Sports-Reference', 'Rotowire', 'DraftSharks', 'The Big Board', 'Dynasty Owl', 'Clutch Dynasty Co.', 'NFL Mock Draft Database', 'Yahoo Sports'],
};
