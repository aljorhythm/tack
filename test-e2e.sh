#!/bin/sh
# Runs the API and browser E2E tests.
#
#   tack-e2e                           local: builds, starts the app on $PORT with the
#                                      local dev database, tests, then stops it
#   HOST=https://... tack-e2e          against an existing deployment (CI uses this)
#   SUITE=deployed HOST=... tack-e2e  what a deployment can break, and a local build can't show: every API
#                                      test, and the browser tests tagged @deployed, in desktop Chromium
#                                      (plus @deployed-safari on the iPhone). CI's run on main uses this; the
#                                      full suites run on every PR, against a local build (development.md)
#   tack-e2e e2e-tests/x.spec.ts ...   only these specs (API specs run on desktop chromium only, like
#                                      the full API suite); the full suites run in CI on every PR

PORT="${PORT:-3100}"
HOST="${HOST:-}"

if [ -z "$HOST" ]; then
    HOST="http://localhost:$PORT"
    if lsof -t -i:"$PORT" >/dev/null 2>&1; then
        echo "port $PORT is in use; set PORT to a free one" >&2
        exit 1
    fi

    npm run build || exit 1
    # started directly (not via npm), so $! is the wrapper itself: stopping it stops next and the
    # database it started, and nothing else (other sessions run their own servers)
    FAKE_GOOGLE=1 node scripts/with-dev-db.mjs next start -p "$PORT" &
    SERVER_PID=$!
fi

echo testing against $HOST

cleanup() {
    if [ -n "$SERVER_PID" ]; then
        echo stopping local server
        # the wrapper stops next and mongod on SIGTERM
        kill -TERM "$SERVER_PID" 2>/dev/null
        wait "$SERVER_PID" 2>/dev/null
    fi
}
trap cleanup EXIT

until curl --output /dev/null --silent --head --fail -k "$HOST"; do
    sleep 2
    echo waiting for server
done

if [ -z "$CI" ]; then
    echo detected non-ci environment
    PLAYWRIGHT_SLOW_MO=0
fi

# Specs named on the command line: split into API and browser specs; with none, both full suites.
API_SPECS="" BROWSER_SPECS=""
for spec in "$@"; do
    case "$spec" in
    api-tests/* | ./api-tests/*) API_SPECS="$API_SPECS $spec" ;;
    *) BROWSER_SPECS="$BROWSER_SPECS $spec" ;;
    esac
done
if [ $# -eq 0 ]; then API_SPECS=./api-tests BROWSER_SPECS=./e2e-tests; fi

# Run both suites even when the first fails, so one run reports every failure.
API_STATUS="" BROWSER_STATUS=""
if [ -n "$API_SPECS" ]; then
    echo testing api
    # shellcheck disable=SC2086 # the spec list splits on spaces on purpose
    TEST_HOST=$HOST npx playwright test $API_SPECS --project=chromium
    API_STATUS=$?
fi

if [ -n "$BROWSER_SPECS" ]; then
    echo testing with browser
    # shellcheck disable=SC2086
    if [ "${SUITE:-full}" = deployed ]; then
        TEST_HOST=$HOST PLAYWRIGHT_SLOW_MO=$PLAYWRIGHT_SLOW_MO npx playwright test $BROWSER_SPECS --project=chromium --grep "@deployed"
        BROWSER_STATUS=$?
        # Safari has its own cookie rules over real HTTPS: signing in is tried there too.
        TEST_HOST=$HOST PLAYWRIGHT_SLOW_MO=$PLAYWRIGHT_SLOW_MO npx playwright test $BROWSER_SPECS --project="iPhone 11" --grep "@deployed-safari" || BROWSER_STATUS=1
    else
        TEST_HOST=$HOST PLAYWRIGHT_SLOW_MO=$PLAYWRIGHT_SLOW_MO npx playwright test $BROWSER_SPECS
        BROWSER_STATUS=$?
    fi
fi

result() { if [ -z "$1" ]; then echo "not run"; elif [ "$1" -eq 0 ]; then echo passed; else echo FAILED; fi; }
echo "api tests:     $(result "$API_STATUS")"
echo "browser tests: $(result "$BROWSER_STATUS")"
[ "${API_STATUS:-0}" -eq 0 ] && [ "${BROWSER_STATUS:-0}" -eq 0 ]
