# TODO

Check items off with `[x]` and move them to **Done** when finished.

## Goal

Re-enable the development loop, with AI in the loop, and bring outdated things up to date.

## Now

-   [ ] Make E2E tests hermetic: they tack real sites (google.com, springboot.com, ...) and the
        server fetches them, so runs take 1.5 to 35 min depending on the network. Stub external
        fetches in tests
-   [ ] Add prod secrets to Doppler `tack/prd`: `MONGODB_URI`, `AUTH_TOKEN_SECRET` (`VERCEL_TOKEN`
        done) (the user sets values; `tack-secrets-check` shows what's missing)
-   [ ] Point yat6 and gaja (nolja) Cloudinary at Doppler `shared` too
-   [ ] Project skills and agent setup, modelled on yat6 (`skills/` via skills CLI) and nolja
        (`.claude/skills/`, `AGENTS.md`, hooks)
    -   [ ] CLAUDE.md / AGENTS.md: how to run, test and ship, so an agent can work unaided
-   [ ] Bug: imported tacks show oldest first. The profile sorts by `_id`, and import inserts in
        file order (newest first). Sort by `created_at`, or insert oldest first. Fix before
        importing a prod export (found with `tack-preview`)
-   [ ] Export my data once the export feature is deployed (Atlas cluster still exists)

## Next

-   [ ] Show which version is running: commit sha (short, linking to the commit on GitHub) and when
        it was built/deployed, put nicely, e.g. a tooltip on the logo or a small muted footer.
        Vercel sets `VERCEL_GIT_COMMIT_SHA` at build; bake sha and build time into the build
        (`next.config.js` `env`), show `dev` locally. Also expose it on `/api/health`
-   [ ] Update dependencies (Next.js, React, Playwright, etc. are ~3 years old)
-   [ ] Verify the Vercel prod deploy still works
-   [ ] Review CI workflows in `.github/`
-   [ ] Review tooling against yat6: package manager (pnpm vs npm), test runner (vitest vs jest),
        secrets (doppler vs plain env vars)
-   [ ] `getTitle` has a 300ms timeout, so most real sites get no title; revisit
-   [ ] Fix the 3 pre-existing prettier failures (`persistence.ts`, `README.md`, `globals.css`)

## Later

-   [ ] TypeScript conventions skill for tack (cf. yat6's `yat6-typescript`)
-   [ ] Remove or update the stale Trello / Mural links in the README

## Done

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
