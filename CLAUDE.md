# tack — agent guide

tack saves links with tags (Next.js 16 pages router, React 19, MongoDB). Read
[development.md](development.md) before changing code: it has the practices, test levels, vocabulary
and layout. Work items live in [todo/](todo/README.md), one file each (`tack-todo` lists them);
product decisions (e.g. tags have no spaces) in [product.md](product.md): check it before reopening
one.

## Commands

Everyday commands are `tack-*` shell functions. In a tool shell, source them first:

```bash
source commands.sh && tack-help
```

They run on Node 24 (`.nvmrc`) via mise whatever the shell's default is, and need no secrets: the
app and tests use a local MongoDB. Use them instead of raw `npm`/`npx`/`make` (there is no
makefile).

## Development cycle

0. **Skills present?** `ls .claude/skills/*/SKILL.md` should list six. If any is missing (a fresh
   clone or cloud session), run `scripts/ensure-skills.sh` (or `tack-skills-install`); the skills
   load in the next session.
1. **Pick an item** from `tack-todo`'s **now** list, or the one the user names. Add new findings as
   new files in `todo/` as you go, and delete an item's file in the PR that finishes it.
2. **Branch** from the latest `main`: `fix/…`, `feat/…`, `test/…`, `dev/…` (tooling and docs).
3. **TDD** with the `tack-tdd` skill: a failing test first, at the right level, then the smallest
   change.
4. **Check:** `tack-check` (typecheck + lint + unit tests), and `tack-e2e` when an endpoint or page
   changed. Quote the results. If a WebKit (iPhone 11) test times out, rerun that file before
   blaming the change.
5. **Look** with the `tack-preview` skill when anything visible changed, and report anything odd you
   see, related or not. UI PRs include desktop and phone screenshots (`tack-evidence`).
6. **Ship** with the `ship-changes` skill: one commit, **rebased on the latest `main` right before
   pushing**, push, open the PR assigned to the user. Check the PR has no conflict
   (`mergeable_state` not `dirty`): GitHub runs no PR checks on a conflicting PR. Stop there: the
   user merges.

## Rules

-   **One PR per concern.** A bug found along the way gets its own branch and PR, even if it's one
    line.
-   **Never push to `main`, never merge a PR, never start a prod deploy** (`prod-deploy.yml`).
    Merging to `main` deploys to prod, so merging is the user's call. Give the user the command
    instead.
-   **Secrets** live in Doppler (`tack-secrets` skill). Never print, log, commit or store a value;
    check presence by name (`tack-secrets-check`). Setting GitHub repo secrets is the user's step:
    give them the command.
-   **No internet in tests:** use `test-helpers/test-sites.ts` pages or `invalidUrl()`.
-   **Local only for demo data and screenshots.** Never screenshot a real account or the deployed
    app; Cloudinary links are public.
-   **Port 3000 may belong to another project.** tack uses 3100 (`PORT` to change); don't kill what
    you didn't start.
-   **Our own skills** are in `skills/`: after editing one, run `tack-skills-own` and commit
    `skills-lock.json`. Never edit the installed copies in `.claude/skills/`.

## Cloud sessions (Claude Code on the web)

-   **Skills** aren't in a fresh container (`.claude/skills/` is git-ignored): restore them first
    (step 0).
-   **Git author** isn't set: use the one on the repo's recent commits, for this repo only
    (`git config user.name/user.email`).
-   **The pre-push hook** (`.githooks/pre-push`) runs `tack-format-check`, `tack-check` and a build,
    which work offline; external and browser tests are left to CI.

## CI and deploys

-   **Every PR** runs `.github/workflows/pr.yml` ("PR checks"): install, format check, `tack-check`,
    then `tack-e2e` on a clean machine. A docs-only PR (only `*.md`, `todo/`, `docs/`) runs
    documentation checks (`scripts/doc-check.sh`, prettier) instead of the code checks. That's the
    result that counts; local runs on a loaded machine can time out. After pushing, wait for it
    (`gh run watch <id> --exit-status`) and fix failures before handing over.
-   **Pushes to `main` deploy to prod.** `main.yml` runs unit tests, a build, a Vercel **preview**
    deploy and the API and browser tests against it (the preview url is in the "Extract deployment
    URL" step). If those pass, it calls `prod-deploy.yml`, which deploys to https://tack.vercel.app
    and fails unless prod's `/api/health` then reports the merged commit. `prod-deploy.yml` can also
    be run by hand to redeploy.
-   Check a run with `gh run list --branch <branch>` and `gh run view <id> --log-failed`.
-   The running version is in the page footer and on `/api/health` (`version.sha`, `builtAt`).
