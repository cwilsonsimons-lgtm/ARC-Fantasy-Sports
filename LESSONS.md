# City Boys lessons

Corrections from the league's owner (Wilson). **These override everything else**:
the playbook, scripts, scheduled-task prompts and any default. Read this first on
every run. Add each new correction to the bottom of its section, dated.

## Spending and images
- OpenAI money is tight. Draw only what was asked or what a playbook step needs, and say how many images a job will take before a big one.
- **Never redraw or regenerate an existing image without asking first.** If one looks wrong, report it and ask. (2026-11-29)
- If a run is going to waste images (wrong reference, filter not applied), stop it right away and say how many were spent.
- Show the images when they're done (send them), don't just describe them.
- Quarterbacks are bare-handed: no gloves on a QB in any image.
- New portrait style (2026-11-29): 2000s Cartoon Network / reality-show cartoon, drawn from the player's **real headshot** (Sleeper for NFL players, ESPN for college players) plus `tools/art-refs/cartoon-style.png`, then a night-stadium background in team or school colors (`tools/stadium-bg.py`). Not a plain colored background.
- Check every portrait against the real photo: face, skin tone, hair. (A prospect was once drawn as the wrong race.)
- The image model's transparent background sometimes eats white areas inside the drawing (teeth, eye whites, white jersey stripes, collars, logos), so the stadium shows through. The placers fill them back in white with `tools/fill-holes.py`; gaps that really are background (between locs, beside ears, inside earrings) stay open. Calls per portrait live in `tools/art-refs/holes.json`; for new portraits, check the result over a bright color and add calls where the guess is wrong (2026-11-30).
- Headline art shows NFL players only, no manager characters.
- Matchup page (Week): each team's top two scorers with a fun-fact-or-roast caption under each name, written every Thursday before noon Central during the season (`.claude/skills/matchups/SKILL.md`). No manager characters.
- Game-day headline runs: Thursday, Sunday and Monday nights (2026-11-29; Sunday re-added the same day).
- Scores refresh on the site: every game-day night run, Sunday 3:37pm Central (scores only, no images), and the Wednesday refresh (2026-11-29). The user is saving tokens: keep scheduled runs lean and don't add runs without asking.
- George Kittle's portrait wears his gold-and-red lucha mask; keep it.
- Matchup-screen fighters (the cut-off-below-the-hips ones): keep the old ones. A cartoon redraw of Burrow's (head to feet) was rejected; ask before trying any fighter redraw again (2026-11-30).

## Site rules
- 🔥 / ❄️ streaks: three straight games each higher (or lower) than the last; it stays until a game goes the other way. Show them only where the site shows the present (this week, current rosters and standings, this season's leaders), never in history (old box scores, trades, records, past seasons).
- Tell bye weeks apart from games a player missed; byes never count against him.
- Badges: Day One = drafted by the team, never cut or traded away, and in at least his 3rd season with them. Bench Mob and Waiver Wire Gem = this season only. No Iron Man badge. The streak badges are named Hot Streak and Cold Streak (2026-11-30). Only the 🔥/❄️ streak goes next to player names; all badges next to names was tried and rejected (2026-12-01). On the card, badges go in this order: Hot/Cold Streak, Title MVP, Record Breaker, Ring Bearer, Bench Mob, Waiver Wire Gem, Homie Hopper, Day One. Bench Mob = this season only, top 30 at his position with more points on benches than in lineups. No 40/50 Burger.
- Team 🔥/❄️ (next to team names): over the last three weeks (six games, medians included), 5+ wins is 🔥 and 1 or fewer is ❄️ (owner's rule, 2026-12-08). Players keep the third-straight-game-up/down rule.
- Standings: 🔒 next to the seed number when that seed is locked in (no team can pass it or fall behind it, even into a tie, with the games left). Owner's request, 2026-12-08.
- The first playoff round is called the "Play-in".
- Title MVP badge (🏆, gold): the championship team's MVP as named by the owner, listed in TITLE_MVPS in tools/sleeper-records.mjs. So far Joe Burrow (Starvin Marvin, 2024) and Puka Nacua (Brady Bunch, 2025). Ask the owner for each new champion's MVP; don't pick one (2026-12-01).
- Prospect board ("Top of the class"): the top 12 from NFL Mock Draft Database's rankings, in their order; the owner finds it the most reliable source (2026-12-02). The owner picks where a newly declared player goes: Austin Simmons went in at #9, behind Darian Mensah, and the 12th player dropped off (2026-12-07).
- Image model: gpt-image-1.5 was retired (Dec 2026). The drawing tools use gpt-image-2.6-sunburst (supports transparent backgrounds; gpt-image-2 does not); set OPENAI_EDIT_MODEL to change it.
- Matchup captions: one per team, about the team or its players (trades, last week, byes, streaks, bad lineup calls), like the owner's matchup graphics. Not one per player (2026-12-03).
- Headline art: transparent cutout characters in front of the site's stadium banner (cousin's style), each player in his current team's colors and recognizable from his real photo (2026-12-04).
- Draft order after the lottery picks: playoff teams by the round they were eliminated, earliest first, champion last; teams out in the same round pick lowest MPF first. MPF counts the regular season only, never playoff weeks (2026-12-01). MPF is Sleeper's max points for: the best possible lineup each week, added up, never every bench point; it must match Sleeper's number (2026-12-05).
- Draft pick grades also credit how far a player climbed (or fell) at his position from where he was drafted (taken WR27, now WR1 beats TE4 to TE1); the weight is CLIMB in tools/sleeper-records.mjs (2026-12-05).
- Mock draft team biases live in `docs/prospects.js` (Klondike Mike: Steelers, Florida Gators, Drew Mestemaker first; Texas Longhorns: Texas Longhorns; Barzal's Balls: Vikings; The Zesty Boyz: Bears; Twin Bowers and Saquon My Balls: Patriots). Use them in every mock draft.
- Always check phone layouts (390px wide): nothing cut off, nothing oversized.
- When told "do nothing, change nothing", stop and change nothing.
- The Rumble lottery (numbers, wrestlers, eliminations, odds, declared, bios) is edited by the owner on the site's Lottery page and saved in the preview's database (`lottery/live`). The live cage draw isn't needed. Never pass `capabilities` when republishing the preview: the stored database declaration must carry forward (2026-11-30).

## Headlines
- Roast fantasy decisions, never people. Every number comes from the data. Never call a game that isn't decided. No emoji, no team abbreviations.

## Never
- Never ask for or accept API keys in chat; use the environment's secret settings.
- Home Post Game box rotates: Still alive (fewest-win team that can still make it, not clinched), Hot streak, Streak snapped (3+ H2H streak that ended this week). Built in homePage() in tools/sleeper-records.mjs.
- Post Game skips games named in the week's newest headline night (index.html coveredGames) and spreads cards over different games before reusing one; Top scorer card is the fallback.
- Scores chart zoom (scores.html bindZoom): game-window dropdown by the title (Thursday night / Sunday slate / Sunday night / Monday night, winNames) plus pinch to zoom (ctrl+scroll/trackpad pinch on desktop), two fingers move, one finger only slides the time marker, double-tap resets. Owner rejected +/- buttons, chips, drag-to-pan and the slider bar; the named dropdown stays.
- Scores chart readout: a stacked score (same minute, same NFL team) lists every player on the play; every player in the readout carries a fantasy-team pill in that team's line color.
- Recap scoreboards (owner-only feature): tools/recap/scoreboards.mjs <season> <week> <team> [out] renders a transparent 1920x1080 score bug for every marked chart play (TD or 5+ pts; stacks on one board), copying the owner's Claude Design bugs: TOUCHDOWN/BIG PLAY + week tabs, both scores after the play, scoring team's mascot, '<TEAM> SCORES', players +pts, the broadcast call from nflverse pbp, CT day/time, win probability (projection x game left, swing ~45% of projection). Boards go to the scratchpad, not the repo.
- Recap cover: tools/recap/cover.mjs <season> <week> <team> [out.png], 1920x1080: two logos, team names, VS, City Boys logo top center, WEEK N under the VS on a split in the scoreboard colors.
- Recap end card: `node tools/recap/cover.mjs <season> <week> <team> [out.png] --final` — same as the cover, City Boys logo in the VS spot (no VS circle), final score under each name (winner lit, loser dimmed), "FINAL · WEEK N" under the logo.
- Recap colors: every team needs its own entry in COLORS (scoreboards.mjs and cover.mjs) — the SPARE fallback gave Klondike Mike and the Longhorns the same red. Klondike #1F6FB2 (ice blue from the logo), Longhorns #BF5700.
- Recap boards: one play scoring for both sides (QB on one team, receiver on the other) lights both rows, splits the tab and says BOTH TEAMS SCORE. Logos on a lit row get a white outline; flat one-color logos (FLAT set in cover.mjs) get it on the cover too.
- Recap cover: logos centered beside the VS and scaled to fill a 720×620 box (640×500 on the end card). Bottom-aligned with max sizes, small logos like Klondike's 377px one sat tiny and low — owner called it "really low".
- Matchup fighters always face the VS in the middle (owner, 2026-12-09). Cutouts the model drew facing the viewer's left are listed in `cutoutsFaceLeft` in docs/art.js; week.html and index.html mirror those on the left side and show them as drawn on the right. After drawing any new cutout, check which way it faces and add it to the list if it faces left.
- Fighter cutout style (owner, 2026-12-09): the owner likes C.J. Stroud's, Jaxon Smith-Njigba's and James Cook's best — medium-weight clean outlines, detailed true-to-life faces, soft cel shading, natural athletic build. tools/art-refs/cutout-style.png is now a sheet of those three and the cutout prompt asks for that look (the old seven-fighter sheet is cutout-style-seven.png). Don't redraw existing fighters to match without asking.
- Fight scenes (owner, 2026-12-09): when the joke is a fight, the owner wants a real scrap — gritted teeth and effort faces are fine. Grinning fighters cheek to cheek read as "a tickle fight" and "suspect"; keep fighters' bodies squared off, not cuddled together. This overrides the gameday "no gritted teeth" lesson for fights.
- Christmas (2026-12-09): in December, art.js leagueLogo switches to the owner's Christmas logo (art/league-logo-xmas.webp; original in tools/art-refs/league-logo-xmas.png). Recap tools still read the regular league-logo.webp. docs/snow.js (falling snow, a fixed canvas at z-index -1 that takes no clicks) and docs/lights.js (bulbs around a few showpiece boxes only; the owner said "it doesn't have to be everything") run in December only. Christmas fighters live in docs/art/cutouts-xmas/ and are listed in art.js cutoutsXmas; in December the matchup and home pages use them instead of the regular cutouts. They face front, so cutoutsFaceLeft is skipped for them. Kittle is held back until his has the lucha mask: the mask reference alone didn't make the model draw it. Snow on phones needed bigger, brighter flakes (at least 70) before it showed.
- Elves on standings (2026-12-09): the owner wanted something simple, and sent a mockup. In December, docs/elfrun.js puts a big Santa the referee, a green elf chasing the red elf with the ball, in the gap between the Standings title and the tree. They stand still and only run while the mouse is over them. Desktop only: hidden at 1060px and narrower. Art is in art/elf-bowl/ (3 images). Two earlier tries were turned down: a full animated game scene on the home page, and elves looping along the table's top edge.
