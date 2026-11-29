# Game-day headline run

Run by the scheduled game-day tasks (Thursday, Sunday and Monday nights) in
`/home/user/ARC-Fantasy-Sports` on branch `claude/vigilant-tesla-dmcb3f`
(`git fetch origin && git merge origin/claude/vigilant-tesla-dmcb3f` first).
**Read `LESSONS.md` first; it overrides this playbook.**

## 1. Snapshot
`NODE_USE_ENV_PROXY=1 node tools/gameday/snapshot.mjs`
Saves the week in progress to `gameday/snapshots/<season>-w<week>/<time>.json`
(scores, starters, per-player points, projections, win chance, players left).
Snapshots are never overwritten. **If it fails, stop: no headline this run.**
A separate snapshot-only task also runs Sunday at 3:37pm Central (after the early
games), so the Sunday-night timeline can see the afternoon's swings.

## 2. Timeline
`node tools/gameday/timeline.mjs`
Compares the week's snapshots matchup by matchup: lead changes, comebacks, the
biggest win-chance swing, top scorers since the last snapshot, lineup moves, a
lineup call that decided a game, who still has players left, and the last three
headlines.

## 3. Pick one story
Pick the biggest thing that is **new** since the last three headlines. Rough priority:
1. a decided comeback or collapse;
2. games still alive on Monday night (who has whom left, the win chance);
3. a lineup call that won or lost a game;
4. a monster performance.

**If nothing new happened, write no headline.** Commit the snapshot and stop.

## 4. Write it
`gameday/headlines/<key>.json`, key `<season>-w<week>-<thu|sun|mon>`:
```json
{ "key": "2026-w12-sun", "season": 2026, "week": 12, "when": "Sunday night",
  "title": "2-5 words, 28 characters max", "blurb": "1-2 sentences, 200 characters max, with the numbers",
  "scene": "who does what to whom, played for laughs; no text, scoreboards or signs",
  "players": ["<sleeper id of up to 2 NFL players in the scene>"] }
```
Voice: the league's tabloid announcer. Roast fantasy decisions, never people.
Every number comes from the snapshot/timeline. Never call an undecided game
("leads", "needs", "still has" are fine). No emoji, no team abbreviations.
Check it: `node tools/gameday/headline.mjs check <file>`.

## 5. Art (1 image, at most 1 re-roll)
`OPENAI_API_KEY=proxy-injected NODE_USE_ENV_PROXY=1 node tools/gameday/headline.mjs draw <file> <scratch>/<key>.png`
NFL players only; their cartoon portraits (or Sleeper headshots) are the references.
Review it: anatomy and hands, faces match the players, right number of people,
no text or numbers anywhere, QBs bare-handed. If it fails, adjust the scene and
re-roll once to a new file name. If that fails too, publish without art.

## 6. Publish and ship
1. `node tools/gameday/headline.mjs publish <file> [<approved art>]`
2. Commit the snapshot(s) on their own ("Game-day snapshot …"), then the headline
   and art ("Headline: …"). Push.
3. Rebuild the preview page (docs/index.html without the doctype/html/head/body
   wrapper, to the scratchpad as city-boys-record-book.html) and republish it to
   https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5 with `files`: art-auto.js
   and the new art/headlines/<key>.webp.
4. Open docs/index.html in Playwright at 1280 and 390 wide: no errors, the new
   title shows in the headline spot.

Finish with a short summary: the headline, why that story, and images drawn.
