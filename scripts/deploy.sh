#!/usr/bin/env bash
# Build the site and publish it to the gh-pages branch, which GitHub Pages serves.
# The branch holds one commit, so publishing every 15 minutes never grows the history.
set -euo pipefail
cd "$(dirname "$0")/.."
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
