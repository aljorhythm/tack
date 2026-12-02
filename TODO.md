# TODO

Check items off with `[x]` and move them to **Done** when finished.

## Goal

Re-enable the development loop, with AI in the loop, and bring outdated things up to date.

## Now

-   [ ] WebKit (iPhone 11) E2E tests time out under heavy machine load (load average 9 to 13
        locally). Look at waits in the specs, or fewer workers for WebKit
-   [ ] Add prod secrets to Doppler `tack/prd`: `MONGODB_URI`, `AUTH_TOKEN_SECRET` (`VERCEL_TOKEN`
        done) (the user sets values; `tack-secrets-check` shows what's missing)
-   [ ] Point yat6 and gaja (nolja) Cloudinary at Doppler `shared` too
-   [ ] Export my data once the export feature is deployed (Atlas cluster still exists)

## Next

-   [ ] Show which version is running: commit sha (short, linking to the commit on GitHub) and when
        it was built/deployed, put nicely, e.g. a tooltip on the logo or a small muted footer.
        Vercel sets `VERCEL_GIT_COMMIT_SHA` at build; bake sha and build time into the build
        (`next.config.js` `env`), show `dev` locally. Also expose it on `/api/health`
-   [ ] Unit test coverage: add a `tack-coverage` command (`jest --coverage`), measure over all
        source files (`collectCoverageFrom`, not just the ones tests load), and add unit tests for
        the untested rules. Baseline 2026-12-02, files the tests load only: 46% statements, 36%
        branches, 39% functions. Then consider a minimum in CI
-   [ ] Bug: `GET /api/user` never responds when the token is missing or invalid (the handler only
        answers when there's a user); should be 401. Confirmed: no reply after 5s
-   [ ] `tack-e2e` stops after an API test fails, so the browser tests don't run; run both and
        report both (that's how the expect-playwright breakage got past a local run)
-   [ ] Dependency update, remaining steps: unpin the CI runner from `ubuntu-24.04` (Playwright is
        1.65 now); TypeScript 4.7 → 5+ and faker 7 → 10 (faker 10's types need newer TS and it's
        ESM-only; its advisory is `helpers.fake`, which tack doesn't call); Next 12 → 15/16 with
        React 19 (the last critical advisories)
-   [ ] If CI installs stay slow (one took 14 min on a slow Ubuntu mirror), run PR checks in the
        Playwright Docker image, which has browsers and system libraries preinstalled
-   [ ] Pre-push hook: runs external tests (real websites), a build and the full E2E suite, so a
        push takes 8+ min and can flake. Decide what belongs in it (e.g. `tack-check` + build) vs CI
-   [ ] Verify the Vercel prod deploy still works
-   [ ] Review CI workflows in `.github/`
-   [ ] Review tooling against yat6: package manager (pnpm vs npm), test runner (vitest vs jest),
        secrets (doppler vs plain env vars)
-   [ ] `getTitle` has a 300ms timeout, so most real sites get no title; revisit

## Later

-   [ ] TypeScript conventions skill for tack (cf. yat6's `yat6-typescript`)
-   [ ] Remove or update the stale Trello / Mural links in the README

## Done

-   [x] Dependencies, steps 1 and 2: within ranges, Next 12.3.7, Playwright 1.65, axios 1,
        jsonwebtoken 9 (npm audit 53 → 6)

-   [x] Project skills and agent setup (yat6/nolja style): `CLAUDE.md`, `development.md`,
        `tack-tdd`, `tack-preview`, `tack-secrets`

-   [x] Pre-commit hook passes: prettier skips installed and generated folders, the debug-statement
        check only scans app and test code

-   [x] E2E tests don't use the internet: fixture pages served from `public/test-sites/`, other test
        tacks on `.invalid`

-   [x] Tacks list newest first by `created_at` (imported tacks showed oldest first)

-   [x] `tack-preview` skill: `tack-seed`, `tack-screenshot`, `tack-evidence`

-   [x] `development.md` (as in yat6) and the `tack-tdd` skill

-   [x] Secrets in Doppler: project `tack` (`doppler.yaml`, `tack-secrets-*` commands,
        `tack-secrets` skill); Cloudinary lives once in project `shared` and `tack/dev` references
        it

-   [x] Export and import my tacks: download a versioned JSON file from my profile, import it into
        any account; import skips tacks already there (same url and created time)

-   [x] `commands.sh` (as in yat6) replaces the makefile: `tack-*` commands on the `.nvmrc` Node
        version; CI and git hooks use it

-   [x] Run locally with no system installs: `npm run dev` starts a local MongoDB 6.0 via
        `mongodb-memory-server` (data in `.dev-db/`) and defaults `AUTH_TOKEN_SECRET`
-   [x] Test suites pass locally: jest unit (16), API (18), E2E (78 across 3 devices) via
        `tack-e2e`, which now builds and starts its own server on port 3100

-   [x] Track todos in this file
-   [x] Install agent skills via `skills-lock.json`: `ship-changes`, `gather-evidence`
        (`aljorhythm/devtools`), `playwright-cli` (`microsoft/playwright-cli`); restore with
        `tack-skills-install`
