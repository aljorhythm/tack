# tagpin commands — source this file, then use the tagpin-* commands from any directory:
#
#   source ~/tack/commands.sh      # add to ~/.zshrc to always have them
#   tagpin-help
#
# Safe to source into an interactive shell (zsh or bash): it only defines functions. Each command runs in a
# subshell from the repo root, so it never changes your shell's options or current directory, and a failing
# command returns an error instead of closing your terminal. Commands run on the Node version in .nvmrc (via
# mise when it is installed).

if [ -n "${ZSH_VERSION:-}" ]; then
  eval 'TAGPIN_ROOT=${${(%):-%x}:A:h}'
else
  TAGPIN_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi
export TAGPIN_ROOT

# Runs a command on the .nvmrc Node version.
_tagpin_node() {
  if command -v mise >/dev/null; then mise exec "node@$(tr -d 'v \n' < "$TAGPIN_ROOT/.nvmrc")" -- "$@"; else "$@"; fi
}

# ── develop ────────────────────────────────────────────────────────────────────────────────────────────────
tagpin-install()   ( cd "$TAGPIN_ROOT" && _tagpin_node npm ci && _tagpin_node npx playwright install ${CI:+--with-deps} chromium webkit \
                   && { [ -n "${CI:-}" ] || _tagpin_node npx -y skills install --frozen-lockfile; } && git config core.hooksPath .githooks )  # deps, browsers, agent skills (not in CI), git hooks
tagpin-test()      ( cd "$TAGPIN_ROOT" && _tagpin_node npx jest --verbose --ci "$@" )   # unit tests once
tagpin-watch()     ( cd "$TAGPIN_ROOT" && _tagpin_node npx jest --verbose --watch "$@" )  # re-run unit tests on save (TDD loop)
tagpin-coverage()  ( cd "$TAGPIN_ROOT" && _tagpin_node npx jest --ci --coverage "$@" )   # unit tests + coverage of every source file → coverage/
tagpin-test-external()  ( cd "$TAGPIN_ROOT" && _tagpin_node npx jest --verbose --ci --config=jest.external.config.js "$@" )  # tests that hit real websites
tagpin-watch-external() ( cd "$TAGPIN_ROOT" && _tagpin_node npx jest --verbose --watch --config=jest.external.config.js "$@" )
tagpin-typecheck() ( cd "$TAGPIN_ROOT" && _tagpin_node npx tsc --noEmit -p . )
tagpin-lint()      ( cd "$TAGPIN_ROOT" && _tagpin_node npx eslint . "$@" )             # ESLint (Next's rules, React hooks)
# Heavy commands (the check, the browser tests) run through scripts/heavy.mts, copied from devtools' shared/: on a
# machine several sessions share, they take turns for a few slots instead of running it out of memory.
# (Source: one app's tests peaked at 6 GB and restarted the 8 GB dev VM, 2026-12-23.)
tagpin-check() { node "$TAGPIN_ROOT/scripts/heavy.mts" bash -c '. "$0" && _tagpin_check "$@"' "$TAGPIN_ROOT/commands.sh" "$@"; }  # check, once it holds a heavy-command slot (scripts/heavy.mts)
_tagpin_check()     ( cd "$TAGPIN_ROOT" && tagpin-typecheck && tagpin-lint && tagpin-coverage --verbose )   # typecheck + lint + unit tests at 100% coverage — before committing
tagpin-build()     ( cd "$TAGPIN_ROOT" && _tagpin_node npm run build )
tagpin-extension() ( cd "$TAGPIN_ROOT" && _tagpin_node node scripts/build-extension.mts "$@" )  # build the Chrome extension into dist/extension, the folder to load in Chrome
tagpin-extension-zip() (                                                                # build it as the file the Chrome Web Store takes → dist/tagpin-extension.zip
  tagpin-extension >/dev/null || exit 1
  cd "$TAGPIN_ROOT/dist/extension" && rm -f ../tagpin-extension.zip && python3 -m zipfile -c ../tagpin-extension.zip * || exit 1
  echo "$TAGPIN_ROOT/dist/tagpin-extension.zip"
)
tagpin-e2e() { node "$TAGPIN_ROOT/scripts/heavy.mts" bash -c '. "$0" && _tagpin_e2e "$@"' "$TAGPIN_ROOT/commands.sh" "$@"; }  # e2e, once it holds a heavy-command slot (scripts/heavy.mts)
_tagpin_e2e()       ( cd "$TAGPIN_ROOT" && _tagpin_node sh test-e2e.sh "$@" )             # build, start on PORT (3100), API + browser tests, stop; [spec ...] only those
tagpin-format()       ( cd "$TAGPIN_ROOT" && _tagpin_node npx prettier --write . )
tagpin-format-check() ( cd "$TAGPIN_ROOT" && _tagpin_node npx prettier --check . )

# ── run ────────────────────────────────────────────────────────────────────────────────────────────────────
tagpin-dev()       ( cd "$TAGPIN_ROOT" && _tagpin_node npm run dev -- -p "${PORT:-3100}" )                  # dev server + local db → http://localhost:3100
tagpin-start()     ( cd "$TAGPIN_ROOT" && tagpin-build && _tagpin_node npm run start:dev-db -- -p "${PORT:-3100}" )  # production build + local db
tagpin-explore() (                                                                    # build, start, seed, open signed in as demo
  cd "$TAGPIN_ROOT" || exit 1
  port="${PORT:-3100}"
  if lsof -t -i:"$port" >/dev/null 2>&1; then echo "port $port is in use; set PORT to a free one" >&2; exit 1; fi
  tagpin-build || exit 1
  _tagpin_node node scripts/with-dev-db.mjs next start -p "$port" &
  server=$!   # a subshell running the wrapper: stop the wrapper (its child), which stops next and its db
  trap 'pkill -TERM -P $server 2>/dev/null; kill -TERM $server 2>/dev/null' EXIT INT TERM
  until curl -sf "localhost:$port/api/health" >/dev/null; do sleep 1; done
  PORT="$port" tagpin-seed || exit 1
  PORT="$port" tagpin-open || exit 1
  echo "tagpin is running at http://localhost:$port: click \"Log in as @demo\". Ctrl-C stops it."
  wait $server
)
# Work items in todo/, read from the files by scripts/todo.mts (copied from devtools' shared/): by status; `tagpin-todo done`:
# finished ones, from git history; `tagpin-todo owner`: what waits on the owner, each item's `owner:` line, most urgent first.
tagpin-todo() ( cd "$TAGPIN_ROOT" && node scripts/todo.mts "$@" )
tagpin-db-reset()  ( cd "$TAGPIN_ROOT" && rm -rf .dev-db && echo "local database cleared" )              # empty the local db (stop the server first)
tagpin-seed()      ( cd "$TAGPIN_ROOT" && _tagpin_node node scripts/demo.mjs seed "$@" )                    # demo user + tacks in the running local app
tagpin-screenshot() (                                                                # [url] [path ...] desktop + phone, as demo → screenshots/ (the gather-evidence skill's script; tagpin's part is scripts/screenshot-setup.mts)
  cd "$TAGPIN_ROOT" || exit 1
  url="http://localhost:${PORT:-3100}"
  case "${1:-}" in http*) url=$1; shift ;; esac
  [ $# -gt 0 ] || set -- /profile/demo /explore
  _tagpin_node node .claude/skills/gather-evidence/scripts/screenshot.mts "$url" "$@" --out screenshots --setup scripts/screenshot-setup.mts
)

# The app in the background, under pm2 (ecosystem.config.cjs: tagpin-app). Looked, or collected the evidence?
# tagpin-pause. Back to it? tagpin-resume.
_tagpin_pm2() ( cd "$TAGPIN_ROOT" && _tagpin_node npx -y pm2@7.1.2 "$@" )                  # a pinned pm2 on the .nvmrc Node: nothing to install
_tagpin_healthy() (                                                                   # waits until /api/health answers, then prints the URL
  url="http://localhost:${PORT:-3100}"
  for _ in $(seq 90); do curl -sf --max-time 2 "$url/api/health" >/dev/null && { echo "→ $url"; exit 0; }; sleep 1; done
  echo "tagpin isn't healthy after 90 seconds: tagpin-logs" >&2; exit 1
)
tagpin-up()        { tagpin-build >/dev/null && _tagpin_pm2 start ecosystem.config.cjs >/dev/null && _tagpin_healthy; }  # build, then start it in the background, healthy before it returns (PORT to change it)
tagpin-pause()     { _tagpin_pm2 stop tagpin-app >/dev/null && echo "paused: kept in pm2, port free"; }                # stopped but kept: no port, no CPU
tagpin-resume()    { _tagpin_pm2 start tagpin-app >/dev/null && _tagpin_healthy; }                                       # start the paused server again, without rebuilding
tagpin-status()    { _tagpin_pm2 ls; }                                                  # what pm2 runs (every app's, not only tagpin's)
tagpin-logs()      { _tagpin_pm2 logs tagpin-app --lines "${LINES:-40}" --nostream; }     # its last 40 lines (LINES to change)
tagpin-down()      { _tagpin_pm2 delete tagpin-app >/dev/null && echo "removed from pm2"; }  # remove it from pm2 entirely
tagpin-open()      ( cd "$TAGPIN_ROOT" && _tagpin_node node scripts/open.mjs "$@" )                        # [url] [path] your browser, logged in as demo by a login link (not prod)

# ── PR evidence (attached to the PR with gh pr edit --attach: private to the repo, gh 2.99+) ─────────────────
tagpin-evidence() (                                                                  # seed + screenshots of the running local app → Markdown with local paths + the gh command to attach them (gather-evidence)
  cd "$TAGPIN_ROOT" || exit 1
  tagpin-seed >&2 || exit 1
  files=$(tagpin-screenshot "$@") || exit 1
  node .claude/skills/gather-evidence/scripts/evidence-markdown.mts "tagpin {name} (demo data)" <<< "$files"
)

# ── secrets (Doppler project tagpin: configs dev, stg, prd; see the tagpin-secrets skill) ───────────────────────
# Every Doppler call goes through tagpin-doppler (scripts/doppler.mts, copied from devtools): it always names the project and config and ignores
# the machine's defaults (DOPPLER_* variables, a `doppler setup` for this folder or for /), so the same command reaches
# the same secrets in any checkout or session worktree. One-time per machine: doppler login.
tagpin-doppler() { node "$TAGPIN_ROOT/scripts/doppler.mts" --app tagpin --configs dev,stg,prd "$@"; }          # <dev|stg|prd> <doppler args> [-- cmd]
tagpin-secrets-check() (                                                             # which keys are present? (never prints values)
  cd "$TAGPIN_ROOT" || exit 1
  # tagpin/dev only: prod secrets are for CI (tagpin-secrets skill)
  tagpin-doppler dev run -- true 2>/dev/null || { echo "can't read Doppler tagpin/dev: run doppler login, or ask for access to project tagpin" >&2; exit 1; }
  echo "tagpin/dev:"
  tagpin-doppler dev run -- bash -c 'for k in "$@"; do
      [[ -n "${!k:-}" && "${!k}" != *"\${"* ]] && echo "ok       $k" || { echo "missing  $k"; missing=1; }; done; exit ${missing:-0}' _ \
    CLOUDINARY_CLOUD_NAME CLOUDINARY_API_KEY CLOUDINARY_API_SECRET
)

# ── agent skills ───────────────────────────────────────────────────────────────────────────────────────────
tagpin-skills()         ( cd "$TAGPIN_ROOT" && npx -y skills list )                    # project skills
tagpin-skills-install() ( cd "$TAGPIN_ROOT" && npx -y skills install --frozen-lockfile "$@" )         # restore from skills-lock.json; --force reinstalls present ones
tagpin-skills-update()  ( cd "$TAGPIN_ROOT" && npx -y skills update -p -y )            # newer third-party versions
tagpin-skills-own()     ( cd "$TAGPIN_ROOT" && npx -y skills add ./skills --skill '*' -a claude-code -y )  # re-copy ours after editing skills/

tagpin-help() {
  cat <<'USAGE'
tagpin commands (source commands.sh to get them):

  develop   tagpin-install          dependencies, Playwright browsers, agent skills, git hooks
            tagpin-test             unit tests once           tagpin-watch      re-run unit tests on save (TDD loop)
            tagpin-coverage         unit tests + coverage of every source file (report in coverage/)
            tagpin-test-external    tests that hit real websites (tagpin-watch-external to watch)
            tagpin-typecheck        type-check only           tagpin-lint       ESLint
            tagpin-check            typecheck + lint + unit tests at 100% coverage, before committing
            tagpin-build            production build
            tagpin-extension        build the Chrome extension → dist/extension, the folder to load in Chrome
            tagpin-extension-zip    the same as the file the Chrome Web Store takes → dist/tagpin-extension.zip
            tagpin-e2e              build, start on PORT (default 3100) with the local db, API + browser tests, stop
                                    (HOST=https://... to test a deployment instead, HEADED=1 to watch;
                                    tagpin-e2e <spec> ... runs only those specs)
            tagpin-format           prettier --write          tagpin-format-check   prettier --check

  run       tagpin-dev              dev server + local MongoDB → http://localhost:3100 (PORT to change)
            tagpin-start            production build + local MongoDB
            tagpin-explore          build, start with the local db, seed demo data, open signed in as demo
            tagpin-up               production build + local MongoDB in the background under pm2, healthy before it returns
            tagpin-pause            pause it after looking (kept in pm2, port free)   tagpin-resume   start it again
            tagpin-status           what pm2 is running       tagpin-logs       its last 40 lines (LINES to change)
            tagpin-down             remove it from pm2 entirely
            tagpin-db-reset         empty the local database (.dev-db/); stop the server first
            tagpin-todo [done]      work items in todo/ by status (done: finished ones, from git history)
            tagpin-todo owner       what waits on the owner: each work item's owner: line
            tagpin-seed             demo user (demo@example.com / DemoPass123) + tacks in the running local app
            tagpin-open [url] [path]   open it in your browser logged in as demo, by a login link
                                    (local apps only; default http://localhost:PORT)
            tagpin-screenshot [url] [path ...]   desktop + phone screenshots as demo → screenshots/
                                    (default: /profile/demo and /explore)

  PRs       tagpin-evidence [path ...]   seed + screenshots → Markdown for the PR + the gh pr edit --attach command

  secrets   Doppler project tagpin, configs dev | stg | prd; one-time per machine: doppler login. Never prints a value.
            tagpin-secrets-check    the Cloudinary keys (gather-evidence's fallback) present in tagpin/dev?
            tagpin-doppler <config> <args> [-- cmd]   any other doppler call, always tack/<config>, never the machine's
                                    defaults          e.g. tagpin-doppler dev secrets --only-names

  skills    tagpin-skills           list        tagpin-skills-install   [--force] restore from skills-lock.json
            tagpin-skills-own       re-copy our own skills after editing skills/
            tagpin-skills-update    newer third-party versions

  Commands run on the Node version in .nvmrc via mise. MONGODB_URI, if set, replaces the local database.
USAGE
}
