#!/bin/sh
# Runs the API and browser E2E tests.
#
#   tack-e2e                           local: builds, starts the app on $PORT with the
#                                      local dev database, tests, then stops it
#   HOST=https://... tack-e2e          against an existing deployment (CI uses this)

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
    node scripts/with-dev-db.mjs next start -p "$PORT" &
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

# Run both suites even when the first fails, so one run reports every failure.
echo testing api
TEST_HOST=$HOST npx playwright test ./api-tests --project=chromium
API_STATUS=$?

echo testing with browser
TEST_HOST=$HOST PLAYWRIGHT_SLOW_MO=$PLAYWRIGHT_SLOW_MO npx playwright test ./e2e-tests
BROWSER_STATUS=$?

result() { [ "$1" -eq 0 ] && echo passed || echo FAILED; }
echo "api tests:     $(result $API_STATUS)"
echo "browser tests: $(result $BROWSER_STATUS)"
[ "$API_STATUS" -eq 0 ] && [ "$BROWSER_STATUS" -eq 0 ]
