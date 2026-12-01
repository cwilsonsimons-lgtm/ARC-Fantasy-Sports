#!/usr/bin/env bash
# Scores refresh: pull the latest from Sleeper (scores, the week in progress,
# standings, team pages, player cards), commit and push the data, and rebuild the
# preview page. Draws nothing. The caller then republishes the preview with the
# files this prints.
#   bash tools/refresh-scores.sh <scratchpad>/city-boys-record-book.html
set -euo pipefail
cd "$(dirname "$0")/.."
PREVIEW="${1:?usage: refresh-scores.sh <preview page path>}"
BRANCH=claude/vigilant-tesla-dmcb3f

git fetch -q origin "$BRANCH" && git merge -q --no-edit "origin/$BRANCH"
npm run -s records
python3 tools/build-preview.py "$PREVIEW" >/dev/null

SEASON=$(node -e 'global.window={};require("./docs/data.js");console.log(window.RECORDS.league.season)')
git add docs/data.js docs/cards.js docs/weeks docs/art/logos docs/mock-history.js
if git diff --cached --quiet; then
  echo "Scores unchanged since the last refresh; nothing to commit."
else
  WHEN=$(TZ=America/Chicago date '+%b %-d, %-I:%M %p')
  git commit -q -m "Data: scores refresh $WHEN CT

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01Rrmf9LdbjAr6fqfVAkvh8q"
  for i in 1 2 3 4; do git push -q -u origin "$BRANCH" && break || sleep $((2**i)); done
  echo "Committed and pushed the scores refresh ($WHEN CT)."
fi
echo "Republish $PREVIEW to https://claude.ai/artifact/4i4GpMojWj2UPEZ2sCAda5 with files: data.js, cards.js, mock-history.js, weeks/index.js, weeks/$SEASON.js (from docs/)."
