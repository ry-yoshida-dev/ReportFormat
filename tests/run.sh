#!/bin/sh
# Runs tests/index.html in headless Chrome and exits non-zero if any test fails.
# Set CHROME to the browser binary when it is not at the default macOS location.
set -eu
chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
page="file://$(cd "$(dirname "$0")" && pwd)/index.html"
output="$("$chrome" --headless --disable-gpu --virtual-time-budget=10000 --dump-dom "$page" 2>/dev/null)"
printf '%s\n' "$output" | sed -n '/<pre id="results">/,/<\/pre>/p' | sed -e 's/<[^>]*>//g'
printf '%s\n' "$output" | grep -q 'data-status="passed"'
