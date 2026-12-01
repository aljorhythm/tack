#!/bin/sh
# Fails if app or test code has a leftover debug statement. Only checks our code: scripts/ are CLIs
# whose output is the point, and installed skills, node_modules and build output aren't ours.

cd "$(git rev-parse --show-toplevel)" || exit 1

DIRS="pages components test-helpers api-tests e2e-tests"
FILES="log.ts"
EXCLUDE_LOG="^./log.ts:|^log.ts:"

fail=0
check() {
    pattern=$1
    found=$(grep -rn --include='*.ts' --include='*.tsx' --include='*.js' --include='*.mjs' "$pattern" $DIRS $FILES 2>/dev/null | grep -v -E "$2")
    if [ -n "$found" ]; then
        echo "remove $pattern:"
        echo "$found"
        fail=1
    fi
}

check 'console.log' "$EXCLUDE_LOG"
check 'page.pause' '^$'
check 'test.only' '^$'

exit $fail
