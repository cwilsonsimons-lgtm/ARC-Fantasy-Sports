---
name: matchups
description: "City Boys Dynasty matchup captions. Refreshes the week's matchups from Sleeper, writes a fun fact or roast under each team's top two scorers on the matchup page (docs/week.html), publishes, commits, pushes and refreshes the claude.ai preview. Use when asked to write or refresh the matchup captions, and on the scheduled Thursday noon run during the season."
user-invocable: true
---

# Matchup captions

Every matchup on the Week page shows each team's top two scorers (current starters with the most points this
season). Under each name goes one caption: a fun fact or a roast. You write all of them for the week, once, on
Thursday before kickoff. Work alone and keep it lean: the owner is saving tokens, so use the scripts below and
don't re-read files you don't need.

**Read `LESSONS.md` (repo root) first.** It overrides everything here.

## Voice

The same wrestling-announcer voice as the headlines (see `.claude/skills/gameday/SKILL.md`), shrunk to one line.

- Roast fantasy decisions and fantasy luck, never people: no looks, jobs, families, health, money or anything
  outside the league. Roasting a player's bad week or a manager's lineup call is fair game.
- Every number comes from `node tools/matchups/facts.mjs`, rounded the way it prints. No invented stats.
- At most 70 characters. No emoji, no NFL team abbreviations (the check rejects them). Team names, not usernames.
- Mix it up: some fun facts, some roasts. Don't use the same angle for both players on a team, and don't repeat
  last week's captions (`gameday/captions/`).
- Good material: league rank at his position, his best game, a cold or hot run, points left on a bench, a record he
  holds, a badge, being a Day One pick or on his second owner, a game-deciding benching.

## Run

1. **Preflight.** `git status --short`; if `docs/captions.js` or `gameday/captions/` have uncommitted changes, stop
   and report them.
2. **Refresh.** `bash tools/refresh-scores.sh <scratchpad>/city-boys-record-book.html` (merges, pulls this week's
   matchups from Sleeper, commits and pushes the data). If there are no matchups this week (season over), stop.
3. **Facts.** `node tools/matchups/facts.mjs` prints every fighter with his player id and true numbers.
4. **Write** `gameday/captions/<season>-w<NN>.json`:
   `{ "season": 2026, "week": 13, "captions": { "<player id>": "caption", ... } }`, one caption per player id.
5. **Check and publish.** `node tools/matchups/captions.mjs check <file>`, fix anything it rejects, then
   `node tools/matchups/captions.mjs publish <file>` (writes `docs/captions.js`).
6. **Commit and push.** `git add gameday/captions docs/captions.js`, commit as `Captions: week <N> matchups`
   with the `Co-Authored-By` line this session uses, then `git push -u origin claude/vigilant-tesla-dmcb3f`.
7. **Refresh the preview.** Publish `<scratchpad>/city-boys-record-book.html` with the Artifact tool to
   https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5 with `files`: `captions.js`, `data.js`, `cards.js`,
   `weeks/index.js` and `weeks/<season>.js`, each mapped to its absolute path under docs/.
8. **Report** in two lines: the week, and your two favorite captions.

## Lessons

Caption corrections. They override anything above (and `LESSONS.md` overrides everything).
