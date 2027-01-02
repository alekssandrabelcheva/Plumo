#!/usr/bin/env bash
# Runs every browser test against PLUMO_URL (default http://localhost:8090/).
# Usage: tests/e2e/run-all.sh [shots-dir]   (logs go to the same folder)
cd "$(dirname "$0")"
OUT="${1:-/tmp/plumo-shots}"; mkdir -p "$OUT"; fail=0
for t in acct welcome today keyboard colours forget customise edit plan areas remove reading interact2 storage safety:keys safety:phones safety:both safety:file corners backup review review:free year logging connected lock days live; do
  name=${t%%:*}; extra=${t#$name}; extra=${extra#:}; log="$OUT/${t/:/-}.log"; s=$(date +%s)
  if node "$name.js" "$OUT" $extra >"$log" 2>&1; then echo "pass $t ($(( $(date +%s) - s ))s)"
  else echo "FAIL $t: $(grep -m1 '^FAIL' "$log")"; fail=1; fi
done
exit $fail
