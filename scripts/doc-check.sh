#!/usr/bin/env bash
# Documentation checks for the given files (CI passes a PR's changed files that still exist):
#   - a work item (todo/*.md but todo/README.md) has `status: now|next|later` frontmatter and a title
#   - every relative Markdown link in a .md file points at a file or folder that exists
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
        error "$f" "a work item starts with --- frontmatter"
        return
    fi
    local frontmatter
    frontmatter=$(awk 'NR == 1 { next } /^---[[:space:]]*$/ { exit } { print }' "$f")
    if ! grep -qE '^status:[[:space:]]*(now|next|later)[[:space:]]*(#.*)?$' <<<"$frontmatter"; then
        error "$f" "frontmatter needs status: now, next or later"
    fi
    if ! grep -q '^# ' "$f"; then
        error "$f" "a work item has a '# ' title line"
    fi
}

# the file without code blocks, `code` and <!-- comments -->, whose links are examples
prose() {
    perl -0777 -pe 's/^[ \t]*```.*?^[ \t]*```//gms; s/<!--.*?-->//gs; s/`[^`\n]*`//g' "$1"
}

check_links() {
    local f=$1 dir link path
    dir=$(dirname "$f")
    while IFS= read -r link; do
        link=${link#](}
        link=${link%)}
        link=${link%% *} # [text](path "title")
        case "$link" in
            http://* | https://* | mailto:* | \#* | "") continue ;;
        esac
        path=${link%%#*}
        path=${path%%\?*}
        [ -z "$path" ] && continue
        if [ ! -e "$dir/$path" ]; then
            error "$f" "broken link: $link"
        fi
    done < <(prose "$f" | grep -oE '\]\([^)]*\)' || true)
}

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
