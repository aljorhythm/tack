# tagpin — agent guide

tagpin, at https://tagpin.app, saves links with tags. It was called tack until January 2027:
**people and agents read "tagpin" and "pin"; the code, routes, scopes, MCP tool names and data say
"tack"** ([product.md](product.md)). It's Next.js 16 (pages router), React 19 and MongoDB. Read
[development.md](development.md) before changing code: it has the practices, test levels, vocabulary
and layout. Work items live in [todo/](todo/README.md), one file each (`tagpin-todo` lists them);
product decisions (e.g. tags have no spaces) in [product.md](product.md): check it before reopening
one. Technical decisions are recorded in [docs/adr/](docs/adr/README.md).

**Collaborating with aljorhythm's playbook?** Read its
[Contributing](https://github.com/aljorhythm/aljorhythm-playbook#contributing) section first: your
own accounts, setup, and how work flows from a work item to a merged PR.

## Commands

Everyday commands are `tagpin-*` shell functions. In a tool shell, source them first:

```bash
source commands.sh && tagpin-help
```

They run on Node 24 (`.nvmrc`) via mise whatever the shell's default is, and need no secrets: the
app and tests use a local MongoDB. Use them instead of raw `npm`/`npx`/`make` (there is no
makefile).

## Development cycle

Follow the `dev-loop` skill. For this repo:

-   **Commands:** `tagpin-todo` (work items), `tagpin-check` (typecheck + lint + unit tests at 100%
    coverage: new code comes with unit tests that keep it there), `tagpin-e2e`,
    `tagpin-format-check` (the pinned prettier), `tagpin-evidence` (UI screenshots), and the
    `tagpin-tdd` and `tagpin-preview` skills.
-   **Skills present:** `ls .claude/skills/*/SKILL.md` should list ten (six pinned + `dev-loop`,
    `check-prs`, `parallelize`, `capture-learnings`). If any is missing, run
    `tagpin-skills-install`.
-   **WebKit flake:** if a WebKit (iPhone 11) test times out, rerun that file before blaming the
    change.
-   **Conflicts:** GitHub runs no PR checks on a conflicting PR (`mergeable_state` `dirty`), so
    check for one after pushing.

## Rules

-   **Never push to `main`, never merge a PR, never start a prod deploy** (on Railway). Merging to
    `main` deploys to prod, so merging is the user's call. Give the user the command instead.
-   **Never leave a server running that `tagpin-status` doesn't show.** A background server goes
    through pm2 (`tagpin-up`), and is paused (`tagpin-pause`) once you've looked or collected the
    evidence.
-   **Secrets** live in Doppler (`tagpin-secrets` skill). Never print, log, commit or store a value;
    check presence by name (`tagpin-secrets-check`). CI reads its secrets from Doppler `tagpin/prd`;
    GitHub holds only `DOPPLER_TOKEN`. Add or rotate a CI secret in Doppler, never in GitHub.
-   **No prod access from local** (a laptop or a cloud session), unless it's super urgent and the
    user says so for that task. Prod checks and fixes go through a CI workflow on `main` that the
    user runs; it prints counts and ids, never emails, tokens or what's saved. A prod write is the
    user's call.
-   **No internet in tests:** use `test-helpers/test-sites.ts` pages or `invalidUrl()`.
-   **Screenshots:** of the deployed app too, for debugging and observing it. PR screenshots are
    visible to anyone who can see the repo (everyone: it's public), so only demo or test data goes
    there, never a real account.
-   **Port 3000 may belong to another project.** tagpin uses 3100 (`PORT` to change); don't kill
    what you didn't start.
-   **Our own skills** are in `skills/`: after editing one, run `tagpin-skills-own` and commit
    `skills-lock.json`. Never edit the installed copies in `.claude/skills/`.

## Cloud sessions (Claude Code on the web)

-   **Skills** aren't in a fresh container (`.claude/skills/` is git-ignored): restore them first
    (`tagpin-skills-install`).
-   **Git author** isn't set: use the one on the repo's recent commits, for this repo only
    (`git config user.name/user.email`).
-   **The pre-commit hook** (`.githooks/pre-commit`) takes seconds: leftover debug statements and
    `tagpin-format-check`. **The pre-push hook** (`.githooks/pre-push`) runs `tagpin-format-check`,
    `tagpin-check` (the unit tests, once), which work offline; the build, external and browser tests
    are left to CI, which runs each once per PR. A push that only changes documentation (`*.md`,
    `todo/`, `docs/`, as CI decides with `scripts/docs-only.mts`) runs only `scripts/doc-check.mts`
    on the changed docs.
-   **The post-merge hook** (`.githooks/post-merge`) runs `tagpin-skills-install` after a pull that
    changed `skills-lock.json`, in the main checkout only (not a linked worktree). Its logic is
    `scripts/post-merge.mts`, copied from devtools' `shared/`: never edit the copy.

## CI and deploys

-   **Every PR** runs `.github/workflows/pr.yml` ("PR checks"): install, format check,
    `tagpin-check`, then `tagpin-e2e` on a clean machine. A docs-only PR (only `*.md`, `todo/`,
    `docs/`) runs documentation checks (`scripts/doc-check.mts`, prettier) instead of the code
    checks. That's the result that counts; local runs on a loaded machine can time out. After
    pushing, don't watch it: listen for the PR's events in the background, as dev-loop says
    (`node .claude/skills/dev-loop/scripts/pr-listen.mts <pr-url>`), and fix failures before handing
    over.
-   **Pushes to `main` deploy to prod,** through `main.yml`, unless only documentation or agent
    tooling (`skills/`, `skills-lock.json`, `.claude/`) changed since the commit prod runs
    (`scripts/change-scope.mts`, copied from devtools: never edit it). It first runs all of `pr.yml`
    on `main`, and a failing test stops the deploy: `main` must always be green. Then it copies
    prod's variables from Doppler to Railway and tells Railway to deploy the commit. Railway builds
    the `Dockerfile`, runs `scripts/pre-deploy.mts` in the new build (it starts the app with prod's
    settings and checks it), and switches over only if that passes. `main.yml` then checks that the
    public address (repo variable `PROD_URL`) runs the merged commit. Settings, going back,
    redeploying and cost: [docs/railway.md](docs/railway.md).
-   Check a run with `gh run list --branch <branch>` and `gh run view <id> --log-failed`.
-   The running version is in the page footer and on `/api/health` (`version.sha`, `builtAt`).
