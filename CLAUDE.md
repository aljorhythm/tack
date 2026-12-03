# tack — agent guide

tack saves links with tags (Next.js 16 pages router, React 19, MongoDB). Read
[development.md](development.md) before changing code: it has the practices, test levels, vocabulary
and layout. Work items live in [TODO.md](TODO.md).

## Commands

Everyday commands are `tack-*` shell functions. In a tool shell, source them first:

```bash
source commands.sh && tack-help
```

They run on Node 22 (`.nvmrc`) via mise whatever the shell's default is, and need no secrets: the
app and tests use a local MongoDB. Use them instead of raw `npm`/`npx`/`make` (there is no
makefile).

## Development cycle

1. **Pick an item** from TODO.md's **Now** list, or the one the user names. Add new findings to
   TODO.md as you go, and check items off (move them to **Done**) in the PR that finishes them.
2. **Branch** from the latest `main`: `fix/…`, `feat/…`, `test/…`, `dev/…` (tooling and docs).
3. **TDD** with the `tack-tdd` skill: a failing test first, at the right level, then the smallest
   change.
4. **Check:** `tack-check` (typecheck + unit tests), and `tack-e2e` when an endpoint or page
   changed. Quote the results. If a WebKit (iPhone 11) test times out, rerun that file before
   blaming the change.
5. **Look** with the `tack-preview` skill when anything visible changed, and report anything odd you
   see, related or not. UI PRs include desktop and phone screenshots (`tack-evidence`).
6. **Ship** with the `ship-changes` skill: one commit, push, open the PR assigned to the user. Stop
   there: the user merges.

## Rules

-   **One PR per concern.** A bug found along the way gets its own branch and PR, even if it's one
    line.
-   **Never push to `main`, never merge a PR, never deploy to prod** (`prod-deploy.yml`). Give the
    user the command instead.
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

## CI and deploys

-   **Every PR** runs `.github/workflows/pr.yml` ("PR checks"): install, format check, `tack-check`,
    then `tack-e2e` on a clean machine. That's the result that counts; local runs on a loaded
    machine can time out. After pushing, wait for it (`gh run watch <id> --exit-status`) and fix
    failures before handing over.
-   **Pushes to `main`** run `main.yml`: unit tests, build, a Vercel **preview** deploy, then API
    and browser tests against it. The preview url is in the run's "Extract deployment URL" step.
-   Prod is `prod-deploy.yml`, started by hand by the user.
-   Check a run with `gh run list --branch <branch>` and `gh run view <id> --log-failed`.
-   The running version is in the page footer and on `/api/health` (`version.sha`, `builtAt`).
