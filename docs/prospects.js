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
  asOf: 'Dec 21, 2026',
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
    // 13-40: Clutch Dynasty's superflex rookie rankings (Dec 18, 2026), skipping the top 12 above,
    // until NFL Mock Draft Database's order can be pasted in. Stats: ESPN, 2026 season.
    { id: "kj-duff", name: "KJ Duff", pos: 'WR', school: "Rutgers", colors: "scarlet and black", line: "45 rec \u00b7 774 yds \u00b7 9 TD", note: "60 rec, 1,084 yds in 2025", why: "Big-play threat: 17.2 yards a catch in 2026, 18.1 in 2025" },
    { id: "reed-harris", name: "Reed Harris", pos: 'WR', school: "Arizona State", colors: "maroon and gold", line: "82 rec \u00b7 1,332 yds \u00b7 13 TD", note: "Transferred from Boston College (673 yds in 2025)", why: "Nearly doubled his yards after the move" },
    { id: "treydez-green", name: "Trey'Dez Green", pos: 'TE', school: "LSU", colors: "purple and gold", line: "47 rec \u00b7 569 yds \u00b7 4 TD", note: "33 rec, 433 yds, 7 TD in 2025", why: "Clutch Dynasty's top-ranked tight end in the class" },
    { id: "wyatt-young", name: "Wyatt Young", pos: 'WR', school: "Oklahoma State", colors: "orange and black", line: "63 rec \u00b7 964 yds \u00b7 9 TD", note: "Came over from North Texas with Drew Mestemaker; 1,264 yds, 10 TD there in 2025", why: "18.1 yards a catch for the Mean Green in 2025" },
    { id: "ryan-coleman-williams", name: "Ryan Coleman-Williams", pos: 'WR', school: "Alabama", colors: "crimson and white", line: "38 rec \u00b7 564 yds \u00b7 5 TD", note: "49 rec, 689 yds in 2025", why: "Two straight seasons over 14 yards a catch at Alabama" },
    { id: "collin-dixon", name: "Collin Dixon", pos: 'WR', school: "Illinois", colors: "orange and navy blue", line: "88 rec \u00b7 1,179 yds \u00b7 14 TD", note: "35 rec, 548 yds in 2025", why: "Breakout year: 53 more catches and 9 more TDs than 2025" },
    { id: "amare-thomas", name: "Amare Thomas", pos: 'WR', school: "Houston", colors: "red and white", line: "66 rec \u00b7 932 yds \u00b7 10 TD", note: "67 rec, 966 yds, 12 TD in 2025; started at UAB", why: "22 TD catches over his two seasons at Houston" },
    { id: "isaac-brown", name: "Isaac Brown", pos: 'RB', school: "Louisville", colors: "red and black", line: "120 car \u00b7 834 yds \u00b7 8 TD", note: "884 yds at 8.8 a carry in 2025", why: "Home-run hitter: 7.0 a carry in 2026, with a 97-yard run" },
    { id: "junior-sherrill", name: "Junior Sherrill", pos: 'WR', school: "Vanderbilt", colors: "black and gold", line: "76 rec \u00b7 1,089 yds \u00b7 5 TD", note: "54 rec, 784 yds in 2025", why: "More yards every year for four straight seasons" },
    { id: "ryan-wingo", name: "Ryan Wingo", pos: 'WR', school: "Texas", colors: "burnt orange and white", line: "74 rec \u00b7 894 yds \u00b7 8 TD", note: "54 rec, 834 yds in 2025", why: "1,728 yards over the last two seasons in Austin" },
    { id: "ahmad-hardy", name: "Ahmad Hardy", pos: 'RB', school: "Missouri", colors: "black and gold", line: "16 car \u00b7 54 yds \u00b7 0 TD", note: "Only 16 carries in 2026; 1,649 yds, 16 TD in 2025", why: "3,000 rushing yards across 2024 (UL Monroe) and 2025" },
    { id: "braden-pegan", name: "Braden Pegan", pos: 'WR', school: "Utah", colors: "red and white", line: "64 rec \u00b7 1,096 yds \u00b7 13 TD", note: "Transferred from Utah State (926 yds in 2025)", why: "17.1 yards a catch and 13 TDs in 2026" },
    { id: "luke-reynolds", name: "Luke Reynolds", pos: 'TE', school: "Virginia Tech", colors: "maroon and orange", line: "75 rec \u00b7 718 yds \u00b7 7 TD", note: "Transferred from Penn State (26 rec in 2025)", why: "Nearly tripled his catches after the move" },
    { id: "cayden-lee", name: "Cayden Lee", pos: 'WR', school: "Missouri", colors: "black and gold", line: "80 rec \u00b7 1,070 yds \u00b7 5 TD", note: "Transferred from Ole Miss (635 yds in 2025)", why: "Volume guy: 80 catches in 2026" },
    { id: "carlos-hernandez", name: "Carlos Hernandez", pos: 'WR', school: "Wake Forest", colors: "old gold and black", line: "86 rec \u00b7 1,347 yds \u00b7 9 TD", note: "40 rec, 611 yds in 2025", why: "1,347 yards, the most of anyone ranked 13 to 40" },
    { id: "josh-derry", name: "Josh Derry", pos: 'WR', school: "UCF", colors: "black and gold", line: "61 rec \u00b7 947 yds \u00b7 9 TD", note: "Transferred from Monmouth (1,101 yds, 13 TD in 2025)", why: "Kept producing after the jump up from FCS" },
    { id: "umari-hatcher", name: "Umari Hatcher", pos: 'WR', school: "Syracuse", colors: "orange and navy blue", line: "80 rec \u00b7 1,274 yds \u00b7 9 TD", note: "No 2025 stats; 273 yds in 2024", why: "Came out of nowhere: a career best by almost 800 yards" },
    { id: "bryant-wesco-jr", name: "Bryant Wesco Jr.", pos: 'WR', school: "Clemson", colors: "orange and purple", line: "52 rec \u00b7 573 yds \u00b7 1 TD", note: "31 rec, 537 yds, 6 TD in 2025", why: "17.3 yards a catch in 2025" },
    { id: "wayshawn-parker", name: "Wayshawn Parker", pos: 'RB', school: "Utah", colors: "red and white", line: "143 car \u00b7 802 yds \u00b7 9 TD", note: "981 yds in 2025", why: "Catches passes too: 35 rec, 313 yds, 6 TD in 2026" },
    { id: "jamari-johnson", name: "Jamari Johnson", pos: 'TE', school: "Oregon", colors: "green and yellow", line: "39 rec \u00b7 458 yds \u00b7 4 TD", note: "32 rec, 510 yds in 2025", why: "Even threw a TD pass in 2026" },
    { id: "griffin-wilde", name: "Griffin Wilde", pos: 'WR', school: "Northwestern", colors: "purple and white", line: "59 rec \u00b7 956 yds \u00b7 6 TD", note: "71 rec, 880 yds in 2025; started at South Dakota State", why: "Three straight seasons of 880+ yards" },
    { id: "nico-brown", name: "Nico Brown", pos: 'WR', school: "Stanford", colors: "cardinal red and white", line: "43 rec \u00b7 537 yds \u00b7 6 TD", note: "Transferred from Yale (1,085 yds, 11 TD in 2025)", why: "An Ivy Leaguer in the top 40" },
    { id: "cooper-barkate", name: "Cooper Barkate", pos: 'WR', school: "Miami", colors: "orange, green and white", line: "69 rec \u00b7 827 yds \u00b7 9 TD", note: "Transferred from Duke (1,106 yds in 2025); started at Harvard", why: "Followed QB Darian Mensah from Duke to Miami" },
    { id: "chase-sowell", name: "Chase Sowell", pos: 'WR', school: "Penn State", colors: "navy blue and white", line: "48 rec \u00b7 799 yds \u00b7 6 TD", note: "Transferred from Iowa State (500 yds in 2025)", why: "16.6 yards a catch in 2026" },
    { id: "nate-frazier", name: "Nate Frazier", pos: 'RB', school: "Georgia", colors: "red and black", line: "103 car \u00b7 578 yds \u00b7 11 TD", note: "947 yds in 2025", why: "11 rushing TDs on just 103 carries" },
    { id: "deuce-alexander", name: "Deuce Alexander", pos: 'WR', school: "Ole Miss", colors: "powder blue, red and navy", line: "62 rec \u00b7 854 yds \u00b7 7 TD", note: "44 rec, 684 yds in 2025", why: "Kewan Lacy's teammate at Ole Miss" },
    { id: "lj-martin", name: "LJ Martin", pos: 'RB', school: "BYU", colors: "navy blue and white", line: "116 car \u00b7 698 yds \u00b7 6 TD", note: "1,305 yds, 12 TD in 2025", why: "2,003 rushing yards over the last two seasons" },
    { id: "isaiah-myers", name: "Isaiah Myers", pos: 'WR', school: "Missouri State", colors: "maroon and white", line: "69 rec \u00b7 1,273 yds \u00b7 10 TD", note: "Transferred from Western Kentucky (2 catches in 2025)", why: "18.4 yards a catch, the best on this board" },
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
