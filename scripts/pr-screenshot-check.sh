#!/usr/bin/env bash
# A PR that changes what the app shows needs screenshots in its description, or a line saying it doesn't change
# what's shown. Run by CI on every PR, and again when the description is edited.
#
#   PR_BODY=<description> CHANGED_FILES=<one path per line> UI_PATHS=<extended regex> scripts/pr-screenshot-check.sh
#
# - No changed file matches UI_PATHS: passes.
# - A line starting "No UI change" (or "No visible change") outside HTML comments: passes. Deciding that is a
#   judgement, so it's the author's to say.
# - Otherwise every ![caption](https://…) image must load (HTTP 200), and there must be at least one.
set -euo pipefail

ui=$(printf '%s\n' "${CHANGED_FILES:-}" | grep -E "${UI_PATHS:?UI_PATHS is not set}" || true)
if [ -z "$ui" ]; then
  echo "no UI files changed"
  exit 0
fi
echo "UI files changed:"
printf '  %s\n' $ui

# the template's own hints sit in HTML comments: they don't count
body=$(printf '%s' "${PR_BODY:-}" | perl -0pe 's/<!--.*?-->//gs')

if grep -qiE '^[[:space:]]*(\*\*)?no (ui|visible) change' <<<"$body"; then
  echo "the description says there's no UI change"
  exit 0
fi

urls=$(grep -oE '!\[[^]]*\]\(https://[^) ]+\)' <<<"$body" | sed -E 's/.*\((https:[^)]+)\)$/\1/' || true)
if [ -z "$urls" ]; then
  echo "::error::UI files changed but the description has no screenshots. Add desktop and phone screenshots, or a line starting \"No UI change\" if nothing visible changed."
  exit 1
fi

fail=0
for url in $urls; do
  code=$(curl -s -o /dev/null -w '%{http_code}' -L --max-time 20 "$url" || echo 000)
  if [ "$code" = 200 ]; then echo "loads: $url"; else echo "::error::screenshot doesn't load ($code): $url"; fail=1; fi
done
exit "$fail"
