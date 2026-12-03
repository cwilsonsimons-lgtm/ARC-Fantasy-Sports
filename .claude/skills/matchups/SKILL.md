---
name: matchups
description: "City Boys Dynasty matchup captions. Refreshes the week's matchups from Sleeper, writes one fun fact or roast per team (shown under its top two scorers) on the matchup page (docs/week.html), publishes, commits, pushes and refreshes the claude.ai preview. Use when asked to write or refresh the matchup captions, and on the scheduled Thursday noon run during the season."
user-invocable: true
---

# Matchup captions

Every matchup on the Week page shows each team's top two scorers. Under them goes **one caption per team**: a fun
fact or a roast about the team or its players, in the style of the owner's own matchup graphics. Write all ten on
Thursday before kickoff. Work alone and keep it lean: the owner is saving tokens.

**Read `LESSONS.md` (repo root) first.** It overrides everything here.

## What a caption looks like (the owner's own examples)

- "Traded their 2028 1st round pick for Cam Ward"
- "JSN and CeeDee combined for 83.55 points last week"
- "Lowest score in the league week 3 and lost by 99"
- "0-6 in the last 3 weeks" / "4-0 in the last 2 weeks"
- "Won closest matchup of the season last week by 2.87"
- "QB1 Josh Allen on BYE" / "League's top scorer Jahmyr Gibbs out on BYE this week"
- "Has done nothing with the Justin Jefferson trade of 2024"
- "Does not know how to use autosub" / "Unironically started Austin Ekeler"
- "Only 1 player didn't score double digits last week, still 0-2"

Good material: trades (what they gave up, how it's going), last week's score and rank, a recent run of wins or
losses, two players' combined points, a starter who scored nothing, a benching that cost them, a key player on bye
this week, lottery odds, MPF rank.

## Voice

- Roast fantasy decisions and fantasy luck, never people: no looks, jobs, families, health, money or anything
  outside the league.
- Every number comes from the data (`node tools/matchups/facts.mjs`, docs/data.js, docs/weeks/<season>.js, Sleeper's
  schedule for byes). No invented stats.
- At most 90 characters. No emoji, no NFL team abbreviations (the check rejects them). Team names, not usernames.
- Mix fun facts and roasts across the week; don't repeat last week's captions (`gameday/captions/`).

## Run

1. **Preflight.** `git status --short`; if `docs/captions.js` or `gameday/captions/` have uncommitted changes, stop
   and report them.
2. **Refresh.** `bash tools/refresh-scores.sh <scratchpad>/city-boys-record-book.html` (merges, pulls this week's
   matchups from Sleeper, commits and pushes the data). If there are no matchups this week (season over), stop.
3. **Facts.** `node tools/matchups/facts.mjs` prints every fighter with his player id and true numbers.
4. **Write** `gameday/captions/<season>-w<NN>.json`:
   `{ "season": 2026, "week": 13, "teams": { "<owner id>": "caption", ... } }`, one caption per team (owner id).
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
