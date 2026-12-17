#!/usr/bin/env bash
# Run by a scheduled task every 15 minutes. Notices are read every run, the rest once a night
# (or whenever the map server was down on the last try), and the site is republished so the
# "checked at" times on the page stay true.
set -uo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache
LOG=.cache/refresh.log
{
  echo "=== $(date -Iseconds)"
  JOBS="notices"
  HOUR=$(date +%H)
  if [ "$HOUR" = "09" ] || [ "$HOUR" = "23" ] || [ ! -f web/public/data/trash-districts.json ] || [ "${1:-}" = "all" ]; then
    JOBS="notices refuse trash streets"
  fi
  npx tsx src/refresh/refresh-all.ts $JOBS
  bash scripts/deploy.sh
} >>"$LOG" 2>&1
tail -c 200000 "$LOG" > "$LOG.tmp" && mv "$LOG.tmp" "$LOG"
