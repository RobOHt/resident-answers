#!/usr/bin/env bash
# Build the site and publish it to the gh-pages branch, which GitHub Pages serves.
# The branch holds one commit, so publishing every 15 minutes never grows the history.
# A lock keeps the scheduled refresh and a manual deploy from running at the same time.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache
LOCK=.cache/deploy.lock
for i in $(seq 1 60); do
  if mkdir "$LOCK" 2>/dev/null; then break; fi
  # A lock older than ten minutes belongs to a run that died.
  if [ -n "$(find "$LOCK" -maxdepth 0 -mmin +10 2>/dev/null)" ]; then rm -rf "$LOCK"; continue; fi
  sleep 2
done
trap 'rm -rf "$LOCK"' EXIT
npx vite build --config web/vite.config.ts >/dev/null
touch dist/.nojekyll
rm -rf .cache/deploy && mkdir -p .cache/deploy && cp -r dist/. .cache/deploy/
cd .cache/deploy
git init -q -b gh-pages
git config core.autocrlf false
git add -A
git -c user.name="Robin Zhong" -c user.email="robinzhongsh2@gmail.com" commit -q -m "Deploy $(date -u +%Y-%m-%dT%H:%MZ)"
git push -q -f https://github.com/RobOHt/resident-answers.git gh-pages
echo "deployed $(date -u +%Y-%m-%dT%H:%MZ)"
