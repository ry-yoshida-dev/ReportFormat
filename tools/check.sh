#!/bin/sh
# Checks a report in headless Chrome and prints the problems report.js finds in its structure.
# Usage: tools/check.sh REPORT
#   REPORT is a file path or a URL. Exits 0 when there are no errors (warnings are allowed), 1 when there are
#   errors, and 2 when the report could not be checked. Set CHROME to the browser binary when it is not at the
#   default macOS location.
set -eu

usage="usage: $0 REPORT (a file path or URL)"
if [ $# -ne 1 ]; then
  echo "$usage" >&2
  exit 2
fi
case "$1" in
  -h|--help)
    sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//'
    exit 0
    ;;
  http://*|https://*|file://*)
    url="$1"
    ;;
  *)
    if [ ! -f "$1" ]; then
      echo "check.sh: no such file: $1" >&2
      exit 2
    fi
    url="file://$(cd "$(dirname "$1")" && pwd)/$(basename "$1" | sed 's/ /%20/g')"
    ;;
esac

# report.js writes its findings into the page when the URL has the report-check parameter.
fragment="${url#"${url%%#*}"}"
base="${url%%#*}"
case "$base" in
  *\?*) url="$base&report-check$fragment" ;;
  *) url="$base?report-check$fragment" ;;
esac

chrome="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
dom="$("$chrome" --headless --disable-gpu --virtual-time-budget=10000 --dump-dom "$url" 2>/dev/null)"
results="$(printf '%s\n' "$dom" | awk '/<pre id="report-check-results"/ { found = 1 } found { print } found && /<\/pre>/ { exit }')"
if [ -z "$results" ]; then
  echo "check.sh: report.js did not run on $1, or it is a version without checking." >&2
  exit 2
fi
text="$(printf '%s\n' "$results" \
  | sed -e 's/<[^>]*>//g' -e 's/&lt;/</g' -e 's/&gt;/>/g' -e 's/&quot;/"/g' -e 's/&nbsp;/ /g' -e 's/&amp;/\&/g' \
  | sed '/^$/d')"
errors="$(printf '%s\n' "$text" | grep -c '^error:' || true)"
warnings="$(printf '%s\n' "$text" | grep -c '^warning:' || true)"
if [ -n "$text" ]; then
  printf '%s\n' "$text"
fi
echo "$errors errors, $warnings warnings"
[ "$errors" -eq 0 ]
