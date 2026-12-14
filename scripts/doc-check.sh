#!/usr/bin/env bash
# Documentation checks on the given files (CI passes the PR's changed files):
#   - a work item (todo/*.md, not todo/README.md) has `status: now|next|later` frontmatter and a `# ` title;
#   - every relative Markdown link in a .md file resolves to a file or folder, relative to the file.
# Usage: bash scripts/doc-check.sh <file>...
set -euo pipefail

problems=0
checked=0

error() {
  echo "::error file=$1::$2"
  problems=$((problems + 1))
}

check_work_item() {
  local f=$1
  if [ "$(head -n 1 "$f")" != "---" ]; then
    error "$f" "work item must start with --- frontmatter"
  elif ! awk 'NR > 1 && /^---$/ { exit } NR > 1 { print }' "$f" |
    grep -qE '^status:[[:space:]]*(now|next|later)[[:space:]]*(#.*)?$'; then
    error "$f" "frontmatter needs status: now, next or later"
  fi
  if ! grep -qE '^# ' "$f"; then
    error "$f" "work item needs a '# ' title line"
  fi
}

check_links() {
  local f=$1 dir link target
  dir=$(dirname "$f")
  # Links outside fenced code blocks and <!-- comments -->; the target is what's inside ](...), up to a space
  # (a title follows).
  while IFS= read -r link; do
    case "$link" in
      http:* | https:* | mailto:* | '#'* | '') continue ;;
    esac
    target=${link%%#*}
    target=${target%%\?*}
    [ -z "$target" ] && continue
    if [ ! -e "$dir/$target" ]; then
      error "$f" "broken link: $link"
    fi
  done < <(awk '
    /^[[:space:]]*(```|~~~)/ && !comment { fenced = !fenced; next }
    fenced { next }
    {
      gsub(/<!--.*-->/, "")
      if (comment) { if (sub(/.*-->/, "")) comment = 0; else next }
      if (sub(/<!--.*/, "")) comment = 1
      print
    }' "$f" |
    grep -oE '\]\([^) ]+' | sed 's/^](//' || true)
}

# No files is a pass (a PR that only deletes files gives none), but say so: "0 files ok" read like a real check.
if [ "$#" -eq 0 ]; then
  echo "doc-check: no files given, nothing checked (usage: bash scripts/doc-check.sh <file>...)"
  exit 0
fi

for f in "$@"; do
  [ -f "$f" ] || continue
  case "$f" in
    *.md) ;;
    *) continue ;;
  esac
  checked=$((checked + 1))
  case "$f" in
    todo/README.md) ;;
    todo/*.md) check_work_item "$f" ;;
  esac
  check_links "$f"
done

if [ "$problems" -gt 0 ]; then
  echo "doc-check: $problems problem(s)"
  exit 1
fi
echo "doc-check: $checked files ok"
