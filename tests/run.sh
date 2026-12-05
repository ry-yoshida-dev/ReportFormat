#!/bin/sh
# Runs tests/index.html in headless Chrome, then tools/check.sh on known reports, and exits non-zero if any test
# fails. Set CHROME to the browser binary when it is not at the default macOS location.
set -eu
directory="$(cd "$(dirname "$0")" && pwd)"
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
output="$("$chrome" --headless --disable-gpu --virtual-time-budget=10000 --dump-dom "file://$directory/index.html" 2>/dev/null)"
printf '%s\n' "$output" | sed -n '/<pre id="results">/,/<\/pre>/p' | sed -e 's/<[^>]*>//g'
printf '%s\n' "$output" | grep -q 'data-status="passed"'

check="$directory/../tools/check.sh"
"$check" "$directory/../example.html" >/dev/null
echo "ok   check.sh passes example.html"
status=0
fixture_output="$("$check" "$directory/check-fixture.html")" || status=$?
summary="$(printf '%s\n' "$fixture_output" | tail -n 1)"
if [ "$status" -ne 1 ] || [ "$summary" != "2 errors, 2 warnings" ]; then
  echo "FAIL check.sh on check-fixture.html: exit $status, \"$summary\""
  exit 1
fi
echo "ok   check.sh reports the mistakes in check-fixture.html"
