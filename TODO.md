# TODO

Check items off with `[x]` and move them to **Done** when finished.

## Goal

Re-enable the development loop, with AI in the loop, and bring outdated things up to date.

## Now

-   [ ] Make E2E tests hermetic: they tack real sites (google.com, springboot.com, ...) and the
        server fetches them, so runs take 1.5 to 35 min depending on the network. Stub external
        fetches in tests
-   [ ] Node version: `.nvmrc` says 22 but mise picks up 26 here; make the repo select 22
        automatically (e.g. `mise.toml`, or enable mise's idiomatic `.nvmrc` support)
-   [ ] Data archival
    -   [ ] Check the prod MongoDB cluster still exists (idle free-tier clusters get paused) and
            take a one-off backup now
    -   [ ] Feature: download the entire data as a file
    -   [ ] Feature: reimport from that file
    -   [ ] Decide scope (per user vs whole database) and format (versioned JSON?)
-   [ ] AI dev loop basics
    -   [ ] CLAUDE.md: how to run, test and ship, so an agent can work unaided
    -   [ ] A way for the agent to run the app and see changes (cf. yat6's `yat6-preview`)
    -   [ ] TDD conventions skill for tack (cf. yat6's `yat6-tdd`)

## Next

-   [ ] Update dependencies (Next.js, React, Playwright, etc. are ~3 years old)
-   [ ] Verify the Vercel prod deploy still works
-   [ ] Review CI workflows in `.github/`
-   [ ] Review tooling against yat6: package manager (pnpm vs npm), test runner (vitest vs jest),
        secrets (doppler vs plain env vars)
-   [ ] `getTitle` has a 300ms timeout, so most real sites get no title; revisit
-   [ ] Fix the 3 pre-existing prettier failures (`persistence.ts`, `README.md`, `globals.css`)

## Later

-   [ ] Document the skills setup (cf. the Skills section of yat6's `development.md`)
-   [ ] TypeScript conventions skill for tack (cf. yat6's `yat6-typescript`)
-   [ ] Configure Cloudinary env vars so `gather-evidence` can upload
-   [ ] Remove or update the stale Trello / Mural links in the README

## Done

-   [x] Run locally with no system installs: `npm run dev` starts a local MongoDB 6.0 via
        `mongodb-memory-server` (data in `.dev-db/`) and defaults `AUTH_TOKEN_SECRET`
-   [x] Test suites pass locally: jest unit (16), API (18), E2E (78 across 3 devices) via
        `make test-e2e`, which now builds and starts its own server on port 3100

-   [x] Track todos in this file
-   [x] Install agent skills via `skills-lock.json`: `ship-changes`, `gather-evidence`
        (`aljorhythm/devtools`), `playwright-cli` (`microsoft/playwright-cli`); restore with
        `make skills`
