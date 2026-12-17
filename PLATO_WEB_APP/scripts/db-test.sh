#!/usr/bin/env bash
# Runs every supabase/tests/*.sql against the linked project.
# Each file is one transaction that ROLLS BACK, so no data is left behind.
set -euo pipefail
cd "$(dirname "$0")/.."
status=0
for f in supabase/tests/*.sql; do
  out=$(npx supabase db query --remote -f "$f" "$@" 2>&1 || true)
  if grep -q 'TESTS PASSED' <<<"$out"; then
    echo "PASS  $f"
  else
    echo "FAIL  $f"
    grep -o 'FAIL[^"\\]*' <<<"$out" | head -3 || echo "$out" | tail -5
    status=1
  fi
done
exit $status
