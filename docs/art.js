// Custom art for the Record Book. Anything listed here replaces the Sleeper photo.
// Drop the image in records/art/ and add a line below. Paths are relative to records/.
// Prompts for each image are in records/art/PROMPTS.md.
window.RECORDS_ART = {
  // Wide banner art for the hero (about 16:10). Leave null to show the hi-score holder's photo.
  mascot: null,            // e.g. 'art/mascot.png'

  // Cartoon player portraits, keyed by Sleeper player id (the id is in PROMPTS.md).
  players: {
    // '7564': 'art/players/7564.png',   // Ja'Marr Chase
  },

  // Team logos, keyed by the owner's Sleeper username (survives team renames).
  // Teams not listed use their Sleeper logo.
  logos: {
    'JamalSeesYou': 'art/team-logos/JamalSeesYou.webp', // Saquon My Balls
    'jgoldy9': 'art/team-logos/jgoldy9.webp',           // Dakyard Football
    'llmanasll': 'art/team-logos/llmanasll.webp',       // Brady Bunch
    'jatinkumar': 'art/team-logos/jatinkumar.webp',     // Twin bowers
    'b3nt0n': 'art/team-logos/b3nt0n.webp',             // Romosexual
    'XXseabassxX': 'art/team-logos/XXseabassxX.webp',   // 4th and Downers
    'LucasWatkins51': 'art/team-logos/LucasWatkins51.webp', // Barzal's Balls
    'Outhandled': 'art/team-logos/Outhandled.webp',     // Texas Longhorns
    'Wilsonsimons12': 'art/team-logos/Wilsonsimons12.webp', // Klondike Mike
    'jlyden2': 'art/team-logos/jlyden2.webp',           // The Zesty Boyz
  },

  // Era logos: the picture a team used in a past season, keyed "username:season".
  // Championship banners use these so a title shows the team as it was that year.
  eraLogos: {
    'jlyden2:2024': 'art/era-logos/jlyden2-2024.webp',  // Starvin Marvin, 2024 champions
  },

  // Championship banner colors (header and Record Book), owner 2026-12-24. Seasons already won keep
  // the colors they hang in (bannerColors, by season); every new champion's banner takes its team color
  // (teamColors, by owner id). The gold trim stays the same on every banner.
  bannerColors: { 2024: '#8E1408', 2025: '#123A8A' },  // Starvin Marvin red, Brady Bunch blue
  teamColors: {
    '618149388669235200': '#0B5A5A',  // Saquon My Balls: midnight green
    '1046897735623884800': '#1C4BC2', // Dakyard Football: royal blue
    '618158914759929856': '#6E767D',  // Twin Bowers: silver
    '618275434819313664': '#B3121D',  // 4th and Downers: red
    '883771051753209856': '#D81B7A',  // Romosexual: hot pink
    '1035241247805460480': '#23379B', // Brady Bunch: royal blue
    '617444516428853248': '#1F6FB2',  // Klondike Mike: ice blue
    '1046878009501872128': '#BF5700', // Texas Longhorns: burnt orange
    '618149133118693376': '#14284B',  // The zesty boyz: navy
    '618148744239599616': '#00539B',  // Barzal's Balls: royal blue
  },

  // League logo for the header and banner. Leave null to show the name in type.
  // Dec 1-25 the site wears the owner's Christmas logo (2026-12-09; ends after Christmas, 2026-12-23); the rest of the year, the regular one.
  leagueLogo: (function (d) { return d.getMonth() === 11 && d.getDate() <= 25; })(new Date()) ? 'art/league-logo-xmas.webp' : 'art/league-logo.webp',

  // Recap videos of each championship game, keyed by the season it decided. Paste a
  // link (YouTube, TikTok, Instagram, Google Drive, anything) and that champion's
  // banner on the Record Book opens it.
  champRecaps: {
    // 2024: 'https://youtu.be/…',
    // 2025: 'https://youtu.be/…',
  },

  // Badge over the week's headline matchup on the fight card and the home page.
  gameOfWeekLogo: 'art/game-of-the-week.webp',
  championshipLogo: 'art/championship-logo.webp',
  proBowlLogo: 'art/probowl-logo.webp',             // the owner's City Boys Pro Bowl logo   // the owner's City Boys Championship logo, on the title game

  // Matchup fighter cutouts drawn facing the viewer's LEFT (the prompt asks for right, the model
  // doesn't always listen). Pages flip each fighter so it faces the VS in the middle: a cutout
  // listed here is mirrored on the left side and shown as drawn on the right; any other one is
  // shown as drawn on the left and mirrored on the right. Add each new cutout that faces left.
  cutoutsFaceLeft: ['11563', '12522', '11566', '3163', '4034', '4984', '8151', '8183', '9228', '9488', '9509'],

  // Christmas fighters (owner's request, 2026-12-09): Santa hat, fur trim, holly and string lights.
  // In December the matchup and home pages use these in place of the regular cutouts. They face the
  // viewer straight on, so cutoutsFaceLeft doesn't apply to them. Kittle (4217) wears his lucha mask
  // under the Santa hat (added Dec 10).
  cutoutsXmas: Object.fromEntries(['11560', '11563', '11566', '12501', '3163', '4034', '4046', '4217', '4984', '6770',
    '6804', '7564', '7588', '7594', '8137', '8138', '8151', '8167', '8183', '9221', '9228', '9488', '9509', '9758']
    .map(function (id) { return [id, 'art/cutouts-xmas/' + id + '.webp']; })),

  // Owner caricatures, keyed by Sleeper username.
  owners: {
    // 'Wilsonsimons12': 'art/owners/Wilsonsimons12.png',
  },
};
