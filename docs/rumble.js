// Royal Rumble reference data for the Lottery page (copied from the Royal Rumble
// Lottery app): every men's Rumble winner and the number he entered at, wrestler
// cards (who they are and their finisher) for people who don't watch, and the
// built-in betting favorites. Add a line to RUMBLE_WINS each year.
(function(){
const RUMBLE_WINS = [
  [1988, 13, 'Hacksaw Jim Duggan'], [1989, 27, 'Big John Studd'], [1990, 25, 'Hulk Hogan'], [1991, 24, 'Hulk Hogan'],
  [1992, 3, 'Ric Flair'], [1993, 27, 'Yokozuna'], [1994, 27, 'Bret Hart'], [1994, 23, 'Lex Luger'],
  [1995, 1, 'Shawn Michaels'], [1996, 18, 'Shawn Michaels'], [1997, 5, 'Stone Cold Steve Austin'], [1998, 24, 'Stone Cold Steve Austin'],
  [1999, 2, 'Vince McMahon'], [2000, 24, 'The Rock'], [2001, 27, 'Stone Cold Steve Austin'], [2002, 22, 'Triple H'],
  [2003, 29, 'Brock Lesnar'], [2004, 1, 'Chris Benoit'], [2005, 28, 'Batista'], [2006, 2, 'Rey Mysterio'],
  [2007, 30, 'The Undertaker'], [2008, 30, 'John Cena'], [2009, 8, 'Randy Orton'], [2010, 29, 'Edge'],
  [2011, 38, 'Alberto Del Rio'], [2012, 22, 'Sheamus'], [2013, 19, 'John Cena'], [2014, 28, 'Batista'],
  [2015, 19, 'Roman Reigns'], [2016, 30, 'Triple H'], [2017, 23, 'Randy Orton'], [2018, 14, 'Shinsuke Nakamura'],
  [2019, 10, 'Seth Rollins'], [2020, 16, 'Drew McIntyre'], [2021, 1, 'Edge'], [2022, 30, 'Brock Lesnar'],
  [2023, 30, 'Cody Rhodes'], [2024, 15, 'Cody Rhodes'], [2025, 20, 'Jey Uso'], [2026, 26, 'Roman Reigns'],
];
// The favorites going into past Rumbles, for practice runs of those lotteries (names
// only, favorite first). A year not listed has no favorites in practice.
const PAST_FAVORITES = {
  2025: ['Roman Reigns', 'Jacob Fatu', 'CM Punk', 'John Cena', 'Jey Uso'],
  2026: ['LA Knight', 'Bron Breakker', 'Cody Rhodes', 'Roman Reigns'],
};
const FAV_ASOF = 'Sportsbet odds, as reported in fall 2026';
const FAVORITES = [
  ['Oba Femi', 3.5], ['Bron Breakker', 5], ['Gunther', 5], ['Cody Rhodes', 7],
  ['Kevin Owens', 7], ['Trick Williams', 9], ['Sami Zayn', 10], ['Roman Reigns', 19],
];
const WRESTLERS = [
  ['Oba Femi', 'Nigerian powerhouse called "The Ruler". Huge, calm and almost impossible to knock down. Former NXT Champion.', 'Fall From Grace (powerbomb)'],
  ['Bron Breakker', 'Ex-college football player who runs through people at full speed. Former Intercontinental Champion.', 'Spear'],
  ['Gunther', 'Austrian heavyweight who chops chests red. Held the Intercontinental title a record 666 days; former World Heavyweight Champion.', 'Powerbomb / sleeper hold'],
  ['Cody Rhodes', '"The American Nightmare". Won the Rumble twice in a row and became Undisputed WWE Champion.', 'Cross Rhodes'],
  ['Kevin Owens', 'Rough, loud brawler who loves a fight. Former Universal Champion.', 'Stunner'],
  ['Trick Williams', 'Young, confident and on the rise ("Whoop that Trick"). Former NXT Champion.', 'Trick Shot (running knee)'],
  ['Sami Zayn', "The crowd's favorite underdog. Former Intercontinental Champion.", 'Helluva Kick'],
  ['Roman Reigns', '"The Tribal Chief". Held the Universal title for 1,316 days, one of the longest reigns ever.', 'Spear'],
  ['CM Punk', '"Best in the World". Fast talker and fan favorite; former WWE Champion.', 'GTS (Go To Sleep)'],
  ['Seth Rollins', '"The Visionary". Flashy, athletic, multiple-time world champion.', 'Stomp'],
  ['Jey Uso', '"Main Event Jey" (YEET!). Former World Heavyweight Champion.', 'Spear / top-rope splash'],
  ['Jimmy Uso', "Jey's twin brother, a longtime tag-team champion.", 'Superkick / top-rope splash'],
  ['Jacob Fatu', '"The Samoan Werewolf". A big man who moves and flies like a small one. Former United States Champion.', 'Moonsault'],
  ['LA Knight', 'Charismatic talker ("YEAH!") with huge crowd support. Former United States Champion.', 'BFT (Blunt Force Trauma)'],
  ['Drew McIntyre', '"The Scottish Warrior". Former WWE Champion.', 'Claymore kick'],
  ['Randy Orton', '"The Viper". Veteran 14-time world champion; his finisher can come out of nowhere.', 'RKO'],
  ['Logan Paul', 'YouTuber turned surprisingly good wrestler. Former United States Champion.', 'Brass knuckles punch'],
  ['Solo Sikoa', 'Quiet, menacing enforcer from the Bloodline family. Former United States Champion.', 'Samoan Spike'],
  ['Damian Priest', 'Tall, hard-hitting "Archer of Infamy". Former World Heavyweight Champion.', 'South of Heaven (chokeslam)'],
  ['Dominik Mysterio', "Rey Mysterio's son, the man fans love to boo. Former Intercontinental Champion.", 'Frog splash'],
  ['Rey Mysterio', 'Masked high-flying legend, one of the smallest Rumble winners ever.', '619'],
  ['Brock Lesnar', '"The Beast". Former UFC heavyweight champion who throws people around.', 'F-5'],
  ['Penta', 'Mexican luchador, "Cero Miedo" (zero fear). Hard hitter for his size.', 'Fear Factor'],
  ['Rey Fenix', 'Spectacular Mexican high-flier, all flips and dives.', 'Fenix Driver'],
  ['Bronson Reed', 'Giant Australian who crushes people with a splash off the top rope.', 'Tsunami (splash)'],
  ['Sheamus', 'Pale Irish brawler, tough as nails. Former WWE Champion.', 'Brogue Kick'],
  ['The Miz', 'Veteran showman and former WWE Champion.', 'Skull-Crushing Finale'],
  ['Carmelo Hayes', 'Smooth, confident ("HIM"). Former NXT Champion.', 'Nothing But Net'],
  ['Je\'Von Evans', 'Young, incredibly athletic high-flier.', 'Cutter'],
  ['Austin Theory', 'Cocky young athlete. Former United States Champion.', 'A-Town Down'],
  ['Rusev', 'Bulgarian brute with a submission that bends people backwards.', 'The Accolade'],
  ['Dragon Lee', 'Fast Mexican luchador and high-flier.', 'Running knee'],
  ['Matt Cardona', '"Indy God", formerly Zack Ryder in WWE.', 'Radio Silence'],
  ['Royce Keys', '270-pound powerhouse from East Palo Alto (formerly "Powerhouse Hobbs" in AEW). Part of the 946 on Raw.', 'Spinebuster'],
  ['Cruz Montana', 'Former two-time TNA World Champion (as Mike Santana). Newest member of the 946.', 'Lariat'],
  ['El Grande Americano', 'Masked "luchador" with a suspiciously American accent. Played for laughs.', 'Diving headbutt'],
];
// Cartoon portraits (tools/cartoon-wrestlers.mjs + tools/ring-bg.py), by wrestler name.
const PORTRAITS = {
  'Oba Femi': 'art/wrestlers/oba-femi.webp',
  'Bron Breakker': 'art/wrestlers/bron-breakker.webp',
};
// Official WWE.com profile renders (transparent cutouts), shown in the Rumble number boxes
// in front of the team's logo. From each wrestler's https://www.wwe.com/superstars/<slug> page,
// kept in tools/art-src/wrestler-renders/<slug>.webp and packed into one sprite sheet, in
// this order, by tools/wrestler-sprite.py (run it after adding a line here).
const RENDER_SHEET = { src: 'art/wrestlers/renders.webp', cols: 6, rows: 6 };
// Head-and-shoulders crop of each render in its sprite cell [x, y, side] (written by the tool).
const RENDER_HEADS = {
  'oba-femi': [140, 0, 124],
  'bron-breakker': [158, 0, 124],
  'gunther': [108, 0, 124],
  'cody-rhodes': [128, 0, 124],
  'kevin-owens': [158, 0, 124],
  'trick-williams': [138, 0, 124],
  'sami-zayn': [184, 0, 124],
  'roman-reigns': [121, 0, 124],
  'cm-punk': [134, 1, 124],
  'seth-rollins': [174, 0, 124],
  'jey-uso': [134, 0, 124],
  'jimmy-uso': [146, 0, 124],
  'jacob-fatu': [120, 0, 124],
  'la-knight': [119, 0, 124],
  'drew-mcintyre': [153, 0, 124],
  'randy-orton': [100, 0, 124],
  'logan-paul': [109, 0, 124],
  'solo-sikoa': [159, 0, 124],
  'damian-priest': [151, 0, 124],
  'dominik-mysterio': [153, 0, 124],
  'rey-mysterio': [142, 0, 124],
  'brock-lesnar': [129, 0, 124],
  'penta': [96, 0, 124],
  'rey-fenix': [187, 0, 124],
  'bronson-reed': [107, 0, 124],
  'sheamus': [144, 0, 124],
  'the-miz': [156, 0, 124],
  'carmelo-hayes': [130, 0, 124],
  'jevon-evans': [96, 0, 124],
  'austin-theory': [142, 0, 124],
  'rusev': [124, 0, 124],
  'dragon-lee': [133, 0, 124],
  'matt-cardona': [136, 0, 124],
  'el-grande-americano': [140, 0, 124],
  'royce-keys': [129, 0, 124],
  'cruz-montana': [86, 0, 124],
};
const RENDERS = {
  'Oba Femi': 'oba-femi',
  'Bron Breakker': 'bron-breakker',
  'Gunther': 'gunther',
  'Cody Rhodes': 'cody-rhodes',
  'Kevin Owens': 'kevin-owens',
  'Trick Williams': 'trick-williams',
  'Sami Zayn': 'sami-zayn',
  'Roman Reigns': 'roman-reigns',
  'CM Punk': 'cm-punk',
  'Seth Rollins': 'seth-rollins',
  'Jey Uso': 'jey-uso',
  'Jimmy Uso': 'jimmy-uso',
  'Jacob Fatu': 'jacob-fatu',
  'LA Knight': 'la-knight',
  'Drew McIntyre': 'drew-mcintyre',
  'Randy Orton': 'randy-orton',
  'Logan Paul': 'logan-paul',
  'Solo Sikoa': 'solo-sikoa',
  'Damian Priest': 'damian-priest',
  'Dominik Mysterio': 'dominik-mysterio',
  'Rey Mysterio': 'rey-mysterio',
  'Brock Lesnar': 'brock-lesnar',
  'Penta': 'penta',
  'Rey Fenix': 'rey-fenix',
  'Bronson Reed': 'bronson-reed',
  'Sheamus': 'sheamus',
  'The Miz': 'the-miz',
  'Carmelo Hayes': 'carmelo-hayes',
  "Je'Von Evans": 'jevon-evans',
  'Austin Theory': 'austin-theory',
  'Rusev': 'rusev',
  'Dragon Lee': 'dragon-lee',
  'Matt Cardona': 'matt-cardona',
  'El Grande Americano': 'el-grande-americano',
  'Royce Keys': 'royce-keys',
  'Cruz Montana': 'cruz-montana',
};
// The Royal Rumble itself, for the countdown at the top of the Lottery page. From
// wwe.com/shows/royalrumble/2027: Saturday, Feb 6, 2027, 6 ET / 5 PM CT. Update each year.
const EVENT = { name: 'Royal Rumble 2027', at: '2027-02-06T23:00:00Z', venue: 'State Farm Stadium · Glendale, Arizona', hours: 5 };
window.RUMBLE = { event: EVENT, wins: RUMBLE_WINS, favorites: FAVORITES, pastFavorites: PAST_FAVORITES, favAsOf: FAV_ASOF, wrestlers: WRESTLERS, portraits: PORTRAITS, renders: RENDERS, renderSheet: { ...RENDER_SHEET, cell: [330, 270], heads: RENDER_HEADS } };
})();
