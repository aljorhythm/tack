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
                   && { [ -n "${CI:-}" ] || _tack_node npx -y skills install --frozen-lockfile; } && git config core.hooksPath .githooks )  # deps, browsers, agent skills (not in CI), git hooks
tack-test()      ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --ci "$@" )   # unit tests once
tack-watch()     ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --watch "$@" )  # re-run unit tests on save (TDD loop)
tack-coverage()  ( cd "$TACK_ROOT" && _tack_node npx jest --ci --coverage "$@" )   # unit tests + coverage of every source file → coverage/
tack-test-external()  ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --ci --config=jest.external.config.js "$@" )  # tests that hit real websites
tack-watch-external() ( cd "$TACK_ROOT" && _tack_node npx jest --verbose --watch --config=jest.external.config.js "$@" )
tack-typecheck() ( cd "$TACK_ROOT" && _tack_node npx tsc --noEmit -p . )
tack-lint()      ( cd "$TACK_ROOT" && _tack_node npx eslint . "$@" )             # ESLint (Next's rules, React hooks)
# Heavy commands (the check, the browser tests) run through scripts/heavy.mts, copied from devtools' shared/: on a
# machine several sessions share, they take turns for a few slots instead of running it out of memory.
# (Source: one app's tests peaked at 6 GB and restarted the 8 GB dev VM, 2026-12-23.)
tack-check() { node "$TACK_ROOT/scripts/heavy.mts" bash -c '. "$0" && _tack_check "$@"' "$TACK_ROOT/commands.sh" "$@"; }  # check, once it holds a heavy-command slot (scripts/heavy.mts)
_tack_check()     ( cd "$TACK_ROOT" && tack-typecheck && tack-lint && tack-coverage --verbose )   # typecheck + lint + unit tests at 100% coverage — before committing
tack-build()     ( cd "$TACK_ROOT" && _tack_node npm run build )
tack-e2e() { node "$TACK_ROOT/scripts/heavy.mts" bash -c '. "$0" && _tack_e2e "$@"' "$TACK_ROOT/commands.sh" "$@"; }  # e2e, once it holds a heavy-command slot (scripts/heavy.mts)
_tack_e2e()       ( cd "$TACK_ROOT" && _tack_node sh test-e2e.sh "$@" )             # build, start on PORT (3100), API + browser tests, stop; [spec ...] only those
tack-format()       ( cd "$TACK_ROOT" && _tack_node npx prettier --write . )
tack-format-check() ( cd "$TACK_ROOT" && _tack_node npx prettier --check . )

# ── run ────────────────────────────────────────────────────────────────────────────────────────────────────
tack-dev()       ( cd "$TACK_ROOT" && _tack_node npm run dev -- -p "${PORT:-3100}" )                  # dev server + local db → http://localhost:3100
tack-start()     ( cd "$TACK_ROOT" && tack-build && _tack_node npm run start:dev-db -- -p "${PORT:-3100}" )  # production build + local db
tack-explore() (                                                                    # build, start, seed, open signed in as demo
  cd "$TACK_ROOT" || exit 1
  port="${PORT:-3100}"
  if lsof -t -i:"$port" >/dev/null 2>&1; then echo "port $port is in use; set PORT to a free one" >&2; exit 1; fi
  tack-build || exit 1
  _tack_node node scripts/with-dev-db.mjs next start -p "$port" &
  server=$!   # a subshell running the wrapper: stop the wrapper (its child), which stops next and its db
  trap 'pkill -TERM -P $server 2>/dev/null; kill -TERM $server 2>/dev/null' EXIT INT TERM
  until curl -sf "localhost:$port/api/health" >/dev/null; do sleep 1; done
  PORT="$port" tack-seed || exit 1
  PORT="$port" tack-open || exit 1
  echo "tack is running at http://localhost:$port: click \"Log in as @demo\". Ctrl-C stops it."
  wait $server
)
tack-todo() (                                                                      # work items by status; `tack-todo done`: finished ones
  cd "$TACK_ROOT" || exit 1
  if [ "${1:-}" = done ]; then
    git log --diff-filter=D --date=short --format='%ad %h %s' --name-only -- 'todo/*.md' \
      | awk '/^[0-9]{4}-/ { commit = $0; next } /^todo\// { sub(/^todo\//, ""); sub(/\.md$/, ""); print commit "  (" $0 ")" }'
    exit 0
  fi
  for group in now next later; do
    echo "${group}:"
    for f in todo/*.md; do
      [ "$f" = todo/README.md ] && continue
      awk -v want="$group" -v name="$(basename "$f" .md)" '
        NR == 1 && $0 == "---" { fm = 1; next }
        fm && $0 == "---" { fm = 0; next }
        fm && /^status:/ { status = $2 }
        !fm && /^# / && !title { title = substr($0, 3) }
        END { if (status == want) printf "  %-36s %s\n", name, title }' "$f"
    done
  done
)
tack-db-reset()  ( cd "$TACK_ROOT" && rm -rf .dev-db && echo "local database cleared" )              # empty the local db (stop the server first)
tack-seed()      ( cd "$TACK_ROOT" && _tack_node node scripts/demo.mjs seed "$@" )                    # demo user + tacks in the running local app
tack-screenshot() ( cd "$TACK_ROOT" && _tack_node node scripts/screenshot.mjs "$@" )                  # [url] [path ...] desktop + phone, as demo → screenshots/

# The app in the background, under pm2 (ecosystem.config.cjs: tack-app). Looked, or collected the evidence?
# tack-pause. Back to it? tack-resume.
_tack_pm2() ( cd "$TACK_ROOT" && _tack_node npx -y pm2@7.1.2 "$@" )                  # a pinned pm2 on the .nvmrc Node: nothing to install
_tack_healthy() (                                                                   # waits until /api/health answers, then prints the URL
  url="http://localhost:${PORT:-3100}"
  for _ in $(seq 90); do curl -sf --max-time 2 "$url/api/health" >/dev/null && { echo "→ $url"; exit 0; }; sleep 1; done
  echo "tack isn't healthy after 90 seconds: tack-logs" >&2; exit 1
)
tack-up()        { tack-build >/dev/null && _tack_pm2 start ecosystem.config.cjs >/dev/null && _tack_healthy; }  # build, then start it in the background, healthy before it returns (PORT to change it)
tack-pause()     { _tack_pm2 stop tack-app >/dev/null && echo "paused: kept in pm2, port free"; }                # stopped but kept: no port, no CPU
tack-resume()    { _tack_pm2 start tack-app >/dev/null && _tack_healthy; }                                       # start the paused server again, without rebuilding
tack-status()    { _tack_pm2 ls; }                                                  # what pm2 runs (every app's, not only tack's)
tack-logs()      { _tack_pm2 logs tack-app --lines "${LINES:-40}" --nostream; }     # its last 40 lines (LINES to change)
tack-down()      { _tack_pm2 delete tack-app >/dev/null && echo "removed from pm2"; }  # remove it from pm2 entirely
tack-open()      ( cd "$TACK_ROOT" && _tack_node node scripts/open.mjs "$@" )                        # [url] [path] your browser, logged in as demo by a login link (not prod)

# ── PR evidence (attached to the PR with gh pr edit --attach: private to the repo, gh 2.99+) ─────────────────
tack-evidence() (                                                                  # seed + screenshots of the running local app → Markdown with local paths + the gh command to attach them (gather-evidence)
  cd "$TACK_ROOT" || exit 1
  tack-seed >&2 || exit 1
  files=$(tack-screenshot "$@") || exit 1
  node .claude/skills/gather-evidence/scripts/evidence-markdown.mts "tack {name} (demo data)" <<< "$files"
)

# ── secrets (Doppler project tack: configs dev, stg, prd; see the tack-secrets skill) ───────────────────────
# Every Doppler call goes through tack-doppler (scripts/doppler.mts, copied from devtools): it always names the project and config and ignores
# the machine's defaults (DOPPLER_* variables, a `doppler setup` for this folder or for /), so the same command reaches
# the same secrets in any checkout or session worktree. One-time per machine: doppler login.
tack-doppler() { node "$TACK_ROOT/scripts/doppler.mts" --app tack --configs dev,stg,prd "$@"; }          # <dev|stg|prd> <doppler args> [-- cmd]
tack-secrets-check() (                                                             # which keys are present? (never prints values)
  cd "$TACK_ROOT" || exit 1
  # tack/dev only: prod secrets are for CI (tack-secrets skill)
  tack-doppler dev run -- true 2>/dev/null || { echo "can't read Doppler tack/dev: run doppler login, or ask for access to project tack" >&2; exit 1; }
  echo "tack/dev:"
  tack-doppler dev run -- bash -c 'for k in "$@"; do
      [[ -n "${!k:-}" && "${!k}" != *"\${"* ]] && echo "ok       $k" || { echo "missing  $k"; missing=1; }; done; exit ${missing:-0}' _ \
    CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET
)

# ── agent skills ───────────────────────────────────────────────────────────────────────────────────────────
tack-skills()         ( cd "$TACK_ROOT" && npx -y skills list )                    # project skills
tack-skills-install() ( cd "$TACK_ROOT" && npx -y skills install --frozen-lockfile "$@" )         # restore from skills-lock.json; --force reinstalls present ones
tack-skills-update()  ( cd "$TACK_ROOT" && npx -y skills update -p -y )            # newer third-party versions
tack-skills-own()     ( cd "$TACK_ROOT" && npx -y skills add ./skills --skill '*' -a claude-code -y )  # re-copy ours after editing skills/

tack-help() {
  cat <<'USAGE'
tack commands (source commands.sh to get them):

  develop   tack-install          dependencies, Playwright browsers, agent skills, git hooks
            tack-test             unit tests once           tack-watch      re-run unit tests on save (TDD loop)
            tack-coverage         unit tests + coverage of every source file (report in coverage/)
            tack-test-external    tests that hit real websites (tack-watch-external to watch)
            tack-typecheck        type-check only           tack-lint       ESLint
            tack-check            typecheck + lint + unit tests at 100% coverage, before committing
            tack-build            production build
            tack-e2e              build, start on PORT (default 3100) with the local db, API + browser tests, stop
                                  (HOST=https://... to test a deployment instead, HEADED=1 to watch;
                                  tack-e2e <spec> ... runs only those specs)
            tack-format           prettier --write          tack-format-check   prettier --check

  run       tack-dev              dev server + local MongoDB → http://localhost:3100 (PORT to change)
            tack-start            production build + local MongoDB
            tack-explore          build, start with the local db, seed demo data, open signed in as demo
            tack-up               production build + local MongoDB in the background under pm2, healthy before it returns
            tack-pause            pause it after looking (kept in pm2, port free)   tack-resume   start it again
            tack-status           what pm2 is running       tack-logs       its last 40 lines (LINES to change)
            tack-down             remove it from pm2 entirely
            tack-db-reset         empty the local database (.dev-db/); stop the server first
            tack-todo [done]      work items in todo/ by status (done: finished ones, from git history)
            tack-seed             demo user (demo@example.com / DemoPass123) + tacks in the running local app
            tack-open [url] [path]   open it in your browser logged in as demo, by a login link
                                  (local apps and Vercel previews only; default http://localhost:PORT)
            tack-screenshot [url] [path ...]   desktop + phone screenshots as demo → screenshots/
                                  (default: /profile/demo and /explore)

  PRs       tack-evidence [path ...]   seed + screenshots → Markdown for the PR + the gh pr edit --attach command

  secrets   Doppler project tack, configs dev | stg | prd; one-time per machine: doppler login. Never prints a value.
            tack-secrets-check    the Cloudinary keys (gather-evidence's fallback) present in tack/dev?
            tack-doppler <config> <args> [-- cmd]   any other doppler call, always tack/<config>, never the machine's
                                  defaults          e.g. tack-doppler dev secrets --only-names

  skills    tack-skills           list        tack-skills-install   [--force] restore from skills-lock.json
            tack-skills-own       re-copy our own skills after editing skills/
            tack-skills-update    newer third-party versions

  Commands run on the Node version in .nvmrc via mise. MONGODB_URI, if set, replaces the local database.
USAGE
}
