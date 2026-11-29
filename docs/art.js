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

  // League logo for the header and banner. Leave null to show the name in type.
  leagueLogo: 'art/league-logo.webp',

  // Recap videos of each championship game, keyed by the season it decided. Paste a
  // link (YouTube, TikTok, Instagram, Google Drive, anything) and that champion's
  // banner on the Record Book opens it.
  champRecaps: {
    // 2024: 'https://youtu.be/…',
    // 2025: 'https://youtu.be/…',
  },

  // Badge over the week's headline matchup on the fight card and the home page.
  gameOfWeekLogo: 'art/game-of-the-week.webp',

  // Owner caricatures, keyed by Sleeper username.
  owners: {
    // 'Wilsonsimons12': 'art/owners/Wilsonsimons12.png',
  },
};
