# tack commands — source this file, then use the tack-* commands from any directory:
#
#   source ~/tack/commands.sh      # add to ~/.zshrc to always have them
#   tack-help
#
# Safe to source into an interactive shell (zsh or bash): it only defines functions. Each command runs in a
# subshell from the repo root, so it never changes your shell's options or current directory, and a failing
# command returns an error instead of closing your terminal. Commands run on the Node version in .nvmrc (via
# mise when it is installed).

if [ -n "${ZSH_VERSION:-}" ]; then
  eval 'TACK_ROOT=${${(%):-%x}:A:h}'
else
  TACK_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi
export TACK_ROOT

# Runs a command on the .nvmrc Node version.
_tack_node() {
  if command -v mise >/dev/null; then mise exec "node@$(tr -d 'v \n' < "$TACK_ROOT/.nvmrc")" -- "$@"; else "$@"; fi
}

# ── develop ────────────────────────────────────────────────────────────────────────────────────────────────
tack-install()   ( cd "$TACK_ROOT" && _tack_node npm ci && _tack_node npx playwright install ${CI:+--with-deps} chromium webkit \
                   && { [ -n "${CI:-}" ] || _tack_node npx -y skills install -y; } && git config core.hooksPath .githooks )  # deps, browsers, agent skills (not in CI), git hooks
tack-test()      ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --ci "$@" )   # unit tests once
tack-watch()     ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --watch "$@" )  # re-run unit tests on save (TDD loop)
tack-test-external()  ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --ci --config=jest.external.config.js "$@" )  # tests that hit real websites
tack-watch-external() ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --watch --config=jest.external.config.js "$@" )
tack-typecheck() ( cd "$TACK_ROOT" && _tack_node npx tsc --noEmit -p . )
tack-check()     ( cd "$TACK_ROOT" && tack-typecheck && tack-test )                # typecheck + unit tests — before committing
tack-build()     ( cd "$TACK_ROOT" && _tack_node npm run build )
tack-e2e()       ( cd "$TACK_ROOT" && _tack_node sh test-e2e.sh )                  # build, start on PORT (3100), API + browser tests, stop
tack-format()       ( cd "$TACK_ROOT" && _tack_node npx prettier --write . )
tack-format-check() ( cd "$TACK_ROOT" && _tack_node npx prettier --check . )

# ── run ────────────────────────────────────────────────────────────────────────────────────────────────────
tack-dev()       ( cd "$TACK_ROOT" && _tack_node npm run dev -- -p "${PORT:-3100}" )                  # dev server + local db → http://localhost:3100
tack-start()     ( cd "$TACK_ROOT" && tack-build && _tack_node npm run start:dev-db -- -p "${PORT:-3100}" )  # production build + local db
tack-db-reset()  ( cd "$TACK_ROOT" && rm -rf .dev-db && echo "local database cleared" )              # empty the local db (stop the server first)

# ── agent skills ───────────────────────────────────────────────────────────────────────────────────────────
tack-skills()         ( cd "$TACK_ROOT" && npx -y skills list )                    # project skills
tack-skills-install() ( cd "$TACK_ROOT" && npx -y skills install -y )              # restore from skills-lock.json
tack-skills-update()  ( cd "$TACK_ROOT" && npx -y skills update -p -y )            # newer third-party versions

tack-help() {
  cat <<'USAGE'
tack commands (source commands.sh to get them):

  develop   tack-install          dependencies, Playwright browsers, agent skills, git hooks
            tack-test             unit tests once           tack-watch      re-run unit tests on save (TDD loop)
            tack-test-external    tests that hit real websites (tack-watch-external to watch)
            tack-typecheck        type-check only           tack-check      typecheck + unit tests, before committing
            tack-build            production build
            tack-e2e              build, start on PORT (default 3100) with the local db, API + browser tests, stop
                                  (HOST=https://... to test a deployment instead, HEADED=1 to watch)
            tack-format           prettier --write          tack-format-check   prettier --check

  run       tack-dev              dev server + local MongoDB → http://localhost:3100 (PORT to change)
            tack-start            production build + local MongoDB
            tack-db-reset         empty the local database (.dev-db/); stop the server first

  skills    tack-skills           list        tack-skills-install   restore from skills-lock.json
            tack-skills-update    newer third-party versions

  Commands run on the Node version in .nvmrc via mise. MONGODB_URI, if set, replaces the local database.
USAGE
}
