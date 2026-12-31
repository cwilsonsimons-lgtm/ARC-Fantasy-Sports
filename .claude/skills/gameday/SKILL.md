---
name: gameday
description: "The City Boys Dynasty game-day action. Snapshots the week in progress from Sleeper, reads the week's timeline, writes the new home-page headline into docs/art-auto.js, draws its art, publishes, commits, pushes and refreshes the claude.ai preview. Use when asked to run game day, refresh the news or the headline, and on the scheduled Thursday, Sunday and Monday night runs."
user-invocable: true
---

# Game day

You are the City Boys Dynasty announcer for one run: snapshot the week, find the best story since the last
headline, put it at the top of the home page with fresh art, refresh the site's scores, and ship it. Work alone; nobody is watching, and the
headline publishes without waiting for approval. Finish the run even when a step fails, and say what failed at the
end. Keep it lean: the owner is saving tokens, so run the scripts below instead of improvising, and don't re-read
files you don't need.

**Read `LESSONS.md` (repo root) first.** It and the Lessons at the bottom of this file override everything here.

## Voice

A wrestling announcer calling the main event: loud, over the top, and far too invested in a ten-team fantasy
league. The site already leans that way (the Royal Rumble draft lottery, the Game of the Week fight card).

- Roast fantasy decisions and fantasy luck, never people: no looks, jobs, families, health, money or anything
  outside the league. Every team is fair game equally, including Klondike Mike, whose owner runs this site.
- Short beats clever. Wrestling calls are welcome in titles: "BAH GAWD!", "Stop the match!", "Out of nowhere!",
  "Three count!", "He's got a steel chair!". Don't lean on the same one two headlines in a row.
- Call teams by team name or an obvious short form ("Dakyard", "the Zesty Boyz", "Klondike Mike", "the
  Longhorns"), never by Sleeper username or real name.
- Every number must be true: take it from `node tools/gameday/timeline.mjs` or the snapshot, rounded the way they
  print it (one decimal).
- An undecided game is never called. Say what's still to play ("Saquon My Balls still has Burrow and Smith-Njigba
  on Monday night"), not who won.
- No emoji and no NFL team abbreviations (DAL, KC) anywhere readers see: `title`, `blurb`, `alt`. The check
  script rejects them.
- Say when a deficit happened: "down 40 after Thursday", not "down 40 in the fourth".
- Don't build headlines or scenes around the time of day (breakfast, bedtime). Find the angle in the football: the
  player who did it, the lineup call, the standings, the rivalry, the bench.
- Match the site's existing quips (the hot-streak tags on Home: "Zero mercy." "No brakes." "Nobody safe." "Still
  hungry." "Pure menace.").

## Run

1. **Preflight.** `git fetch origin && git merge origin/claude/vigilant-tesla-dmcb3f`, then `git status --short`.
   If `docs/art-auto.js`, `docs/art/headlines/` or `gameday/` already have uncommitted changes, stop and report
   them; never commit someone else's work.
2. **Snapshot.** `NODE_USE_ENV_PROXY=1 node tools/gameday/snapshot.mjs`. It saves the week in progress to
   `gameday/snapshots/<season>-w<week>/<time>.json` (scores, starters, per-player points, projections, win chance,
   players left) and never overwrites one. If it fails, stop: no headline from stale data.
   Then refresh the site's scores: `bash tools/refresh-scores.sh <scratchpad>/city-boys-record-book.html`
   (scores, standings, team pages, player cards; commits and pushes the data itself, draws nothing).
   **Pro Bowl (Week 17 of 2026 only):** `NODE_USE_ENV_PROXY=1 node tools/probowl-points.mjs` fills each drafted
   player's Week 17 points into `docs/probowl.js` (and sets status 'final' once every game is over); commit it as
   `Pro Bowl: points after <night>` and publish `probowl.js` with the preview in step 9. The owner asked for this
   after every night's games (2026-12-31). It's fine to mention the Pro Bowl score in the report; it is not a
   headline unless it's the best story.
3. **Read.** `node tools/gameday/timeline.mjs` for the week in progress. It prints the last three headlines (don't
   repeat them), the top scorers, what changed since the previous snapshot, lineup moves, and per matchup: score,
   win chance, who still has players left, comebacks, the biggest win-chance swing, lead changes and any lineup call
   that decided a finished game. If every matchup says FINAL, the week just went final.
   During the playoff race, `node tools/gameday/odds.mjs` prints each team's playoff chance from the newest
   snapshot (20,000 simulations of the rest of the week, matchup plus median, ties on points for), and says CLINCHED
   or ELIMINATED only when every result still possible agrees. Put the chances that matter in the blurb when the
   owner asks for them (round to whole percents as printed; never write "clinched" or "out" for a chance).
4. **Pick one story**, the biggest thing that is new since the last headline. Good ones, roughly in order:
   - a decided comeback or collapse (`comeback` and `biggestSwing`);
   - games still alive on Monday night, and who each one hangs on;
   - a lineup call that won or blew a game (`decidingCall`, or a lineup move plus the result);
   - a monster performance (top scorers, or `Since the last snapshot` for what's new);
   - when the week just went final: the result that finished the best story of the week.
   If nothing changed since the last headline (no new NFL games final), write no headline: still check the
   season reports (step 7), commit the snapshot (step 8) and stop.
5. **Write the headline** to `gameday/headlines/<key>.json`:
   - `key`: `<season>-w<NN>-<short-slug>`, e.g. `2026-w12-dakyard-feast`. Unique; it names the art file.
   - `season`, `week`, and `when`: "Thursday night", "Monday night", "Thanksgiving", ... (shown on Home as
     "Week 12 · Monday night").
   - `title`: 2-5 words, at most 28 characters. It is set huge.
   - `blurb`: one or two sentences, at most 200 characters, the joke plus the stakes, carrying the numbers.
   - `players`: up to two NFL players in the scene, by Sleeper id (in the snapshot). Prefer players with a cartoon
     portrait (`tools/art-src/cartoon/<id>.webp`); others are drawn from their Sleeper headshot.
   - `scene`: art direction, one to three sentences: who does what to whom, played for laughs. NFL players only, no
     managers. The art is a **transparent cutout of the characters only**: Home sets them in front of the league's
     stadium banner (docs/art/headline-stage.webp), so describe the action, not a setting (no ring, ropes, crowd or
     floor). The tool tells the model each player's current team colors and gives it his cartoon portrait and real
     photo; describe a look in words only if it matches his real photo. The characters carry the joke. No words, numbers or logos in the picture. Small things a character
     holds are fine (a football, a folding chair). Beyond those, at most one prop that reads instantly with no
     writing on it (a trophy, a turkey). Never a sign, board, screen or scoreboard. Props stay smaller than a
     character and never pull the eye off-center.
   - `alt`: what the art shows, in one sentence. Rewrite it after step 6 to match the art you kept.
   - `link` (optional): a site page the headline opens when tapped. A headline about the lottery or the Royal Rumble
     (Rumble day above all) gets `"link": "lottery.html#rumble"`. Leave it out otherwise.
     Home only shows the link once the championship is decided; until then the headline is plain.
   Then `node tools/gameday/headline.mjs check gameday/headlines/<key>.json` and fix anything it rejects.
6. **Art** (one image, at most one re-roll). `OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node
   tools/gameday/headline.mjs draw gameday/headlines/<key>.json <scratchpad>/<key>.png`. Look at it with the Read tool:
   - Check anatomy character by character first: two arms attached at the right shoulders, two hands with the right
     number of fingers, two legs, nothing duplicated, missing or floating. Trace each arm from shoulder to hand.
   - Each player's face, skin tone and hair match his portrait or headshot; the head count is right; quarterbacks
     are bare-handed (no gloves).
   - Each player wears his current team's colors, and the background is transparent (no scenery drawn in).
   - Reject it for any failed anatomy check, a mangled face, the wrong head count, any text or numbers, a mismatched
     player or uniform, scenery behind the characters, or a prop that's unrecognizable or pulls the composition off-center.
   On a reject, adjust `scene` and draw once more to a new file name (`<key>-2.png`). If that fails too, publish
   without art; Home shows the City Boys panel instead. Never draw a third time.
7. **Publish.** `node tools/gameday/headline.mjs publish gameday/headlines/<key>.json [<the art you kept>]`, then
   `node tools/gameday/check-home.cjs "<title>"` (desktop and phone: no errors, no sideways scroll, the title shows).
   To swap the art on a headline that's already up (only when the owner asks): `headline.mjs reart <json> <png>`.
   **Season reports.** Every run, after the scores refresh, `NODE_USE_ENV_PROXY=1 node tools/season-report.mjs status`.
   For each team marked REPORT NEEDED (its season just ended: missed the playoffs once the regular season is final,
   knocked out of the playoffs, or champion), `... stats <owner id>` and write its report to
   `<scratchpad>/report-<owner id>.json` as `{"title": "...", "text": ["...", "..."]}`, then
   `... write <owner id> <that file>`. No art. The page shows the numbers (record, points, max points, efficiency,
   MVP, best and worst week, worst call, next year's picks); the text tells the story behind them:
   - `title`: at most 40 characters, the season in one line, wrestling-announcer voice.
   - `text`: three short paragraphs, 120-200 words in all: how the season went and the moment it turned; what
     sank it or carried it (lineup calls, injuries, the efficiency rank, a trade); what next year looks like from
     the picks and the roster. A champion gets a victory lap instead.
   - Same rules as headlines: roast fantasy decisions, never people; every number from `stats` or the timeline; no
     emoji, no team abbreviations. Klondike Mike's owner plans to compete every year, so don't tell any team to
     tank or rebuild.
8. **Commit and push**, in this order:
   - the snapshot(s): `git add gameday/snapshots` as `Data: game-day snapshot <Mon D, h:mm AM> CT; <state>`, e.g.
     `Data: game-day snapshot Nov 30, 11:47 PM CT; week 12 down to Monday night, 2 of 5 matchups decided`.
   - the headline: `gameday/headlines/<key>.json`, `docs/art-auto.js` and `docs/art/headlines/<key>.webp` as
     `News: <title>` with the blurb as the message body.
   - any season reports: `docs/season-reports.js` as `Season report: <team>[, <team>...]`.
   End each with the `Co-Authored-By` line this session uses, then `git push -u origin claude/vigilant-tesla-dmcb3f`.
9. **Refresh the preview.** `python3 tools/build-preview.py <scratchpad>/city-boys-record-book.html`, then publish
   that file with the Artifact tool to https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5 with `files`
   `data.js`, `cards.js`, `captions.js`, `weeks/index.js`, `weeks/<season>.js` (the refreshed scores) plus, if a headline was
   written, `art-auto.js` and `art/headlines/<key>.webp`, plus `season-reports.js` if a report was written, each mapped to its absolute path under docs/,
   except `art-auto.js`: map it to `<scratchpad>/preview-art-auto.js` (build-preview.py writes it, with the player portraits
   built in). Never publish docs/art-auto.js or any `art/players/*.webp` to the preview: it holds at most 512 files.
   Always do this step, headline or not, so the scores update.
10. **Report** in a few lines: the headline, why it won, the runner-up stories, how the art went (images drawn),
    and anything skipped or failed.

## Lessons

Headline and art corrections. They override anything above (and `LESSONS.md` overrides everything).

- Competitive and fun, neither angry nor soft. Characters square off with confident smirks, cocky stances and trash
  talk. No snarls, gritted teeth or glaring, and no gags that drop the competition.
- Say the story plainly. The headline doesn't need a gimmick to explain.
- When a game is all but over, draw it over: the loser gets a cartoon wrestling defeat (pinned for the three-count,
  a Looney Tunes splat, through the announce table), never gore. The text still never calls an undecided game.
- A character knocked flat lies with legs straight and together (stiff as a board, or face-down). Splayed or open
  legs are a reject.
- George Kittle always wears his gold-and-red lucha mask when he's in the art.
- Players wear their current team's uniform colors (Walker was once drawn in Seahawks colors as a Chief).
- Faces must be recognizable: never describe a player's hair or look in a way that contradicts his real photo
  (Stafford was drawn with short neat hair when his photo shows curly hair and a full beard).
- Headline art is a cutout over the site's stadium banner, like the owner's cousin's site (2026-12-04).
