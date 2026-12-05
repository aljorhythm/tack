# TODO

Check items off with `[x]` and move them to **Done** when finished.

## Goal

Re-enable the development loop, with AI in the loop, and bring outdated things up to date.

## Now

-   [ ] Local WebKit (iPhone 11) browser tests fail on this Mac: every click reports "`<html>`
        intercepts pointer events", even on pages a change doesn't touch (seen 2026-12-05 on navbar,
        profile, explore). CI's Linux WebKit passes, so PR checks are the iPhone result; find the
        cause (macOS / Playwright 1.65 WebKit build?) so local runs are usable again
-   [ ] Add prod secrets to Doppler `tack/prd`: `MONGODB_URI`, `AUTH_TOKEN_SECRET` (`VERCEL_TOKEN`
        done) (the user sets values; `tack-secrets-check` shows what's missing)
-   [ ] Point yat6 and gaja (nolja) Cloudinary at Doppler `shared` too

## Next

-   [ ] The old `/tacks/search` page still has its own search box (placeholder
        `#photography #singapore`), not pills. Restyle it with search pills, or remove it now that
        the navbar search and the tag sidebar cover it (its search prompts are your top tags, which
        the sidebar shows)
-   [ ] 📖 read text shows for logged-out visitors, but `/api/tack/[id]/text` needs a login since
        #29, so they get an empty panel. Hide it when logged out, or make that endpoint public for
        public tacks
-   [ ] Bug: an empty tag can be saved: a double space between tags (`url #a`) splits into `""`, and
        `sanitizeTag("")` keeps it. Filter empty tags when adding and editing (import already does).
        One tack in the prod data has one (data review 2026-12-06). Also `sanitizeTag("#")` returns
        `"#"` (all-`#` input: `findIndex` gives -1 and `slice(-1)` keeps the last `#`), so `url #`
        saves a tag `#`. The navbar's pill input already ignores both (found writing its tests)
-   [ ] Explore: tag sidebar showing the top N tags (plus a filter box for the rest) instead of all
        of them; the main account has 837 distinct tags, 561 used once. **Check query performance
        first:** the code creates no MongoDB indexes, so every profile view scans `tacks` by
        `userId` and `$unwind`s every tag to count them. Look at prod's indexes in Atlas (needs
        `MONGODB_URI` in Doppler `tack/prd`), `explain()` the tack list and tag-count queries,
        consider indexes `{userId: 1, created_at: -1}` and `{userId: 1, tags: 1}`, and whether tag
        counts need caching
-   [ ] UI revamp in the **dense** direction (mockup C), one PR per item, each with `tack-preview`
        screenshots (desktop + phone) before and after. Still to do:
    -   [ ] Edit a tack's tags as pills too (today the ⋯ → "edit tags" box is plain text, `a b`)
    -   [ ] Suggest existing tags while typing in the pill input (Ark's combobox would fit;
            keyboard, paste and in-place pills are done, #51)
    -   [ ] Make viewing a tack nicer: the 🔍 preview (iframe) and 📖 read-text panels under a row
    -   [ ] Emojicon (the user's word, to pin down: emoji icons, e.g. per tag or per tack, or site
            favicons?)
    -   [ ] Explore page: tags with counts, in the dense style
    -   [ ] Explore page at phone width: tag names and counts run together (`reference4`); the tag
            box only gets a width from `lg:`
-   [ ] Unit test coverage: add a `tack-coverage` command (`jest --coverage`), measure over all
        source files (`collectCoverageFrom`, not just the ones tests load), and add unit tests for
        the untested rules. Baseline 2026-12-02, files the tests load only: 46% statements, 36%
        branches, 39% functions. Then consider a minimum in CI
-   [ ] `tack-e2e` stops after an API test fails, so the browser tests don't run; run both and
        report both (that's how the expect-playwright breakage got past a local run)
-   [ ] Move non-route code out of `pages/` (domain, persistence, helpers, tests, `request.ts`,
        `useSessionUser.ts`): Next builds every file there as a page or API route, so e.g.
        `/api/tack/persistence` and `/useSessionUser` exist as routes
-   [ ] `npm run lint` (ESLint 9, Next's rules) reports 2 errors: `setState` called synchronously in
        an effect (`useSessionUser.ts`, one component). Fix, then run lint in `tack-check`
-   [ ] If CI installs stay slow (one took 14 min on a slow Ubuntu mirror), run PR checks in the
        Playwright Docker image, which has browsers and system libraries preinstalled
-   [ ] Pre-push hook: runs external tests (real websites), a build and the full E2E suite, so a
        push takes 8+ min and can flake. Decide what belongs in it (e.g. `tack-check` + build) vs
        CI. Note `tack-install` turns hooks on (`core.hooksPath`), and git worktrees share that
        setting, so agents running setup turn them on for every checkout
-   [ ] Review tooling against yat6: package manager (pnpm vs npm), test runner (vitest vs jest),
        secrets (doppler vs plain env vars)
-   [ ] `getTitle` has a 300ms timeout, so most real sites get no title; revisit

## Later

-   [ ] Search beyond whole tags: match titles and urls, and partial words (`test` finds `testing`).
        Today search matches whole tags only, so `Practical` or `test` find nothing
-   [ ] Search for any of several tags, not only all of them (today `testing devops` means both)
-   [ ] Title fetching as a feature, not a one-off backfill: record each attempt per tack (e.g.
        `title_fetch: {status: pending | ok | failed | blocked, attempts, last_attempt_at, last_error}`),
        a sweep that retries pending/failed ones with backoff (scheduled job), detect challenge
        pages (`Just a moment...`) as blocked rather than a title, and a manual "refetch title" on a
        tack. Baseline (data review 2026-12-06): 255 of 713 tacks (35%) have no title, mostly
        YouTube, LinkedIn, Medium, SVPG; 14 are titled `Just a moment...`
-   [ ] From the data review (2026-12-06), smaller ideas: warn when tacking a url you already have
        and offer to add the tags to it (20 pages saved twice); strip tracking parameters (`utm_`,
        `fbclid`, …) on save (114 urls); rename or merge tags (43 near-duplicate groups, e.g.
        `microservice`/`microservices`, `gitflow`/`git-flow`); trim titles on save (23)
-   [ ] TypeScript conventions skill for tack (cf. yat6's `yat6-typescript`)
-   [ ] Remove or update the stale Trello / Mural links in the README

## Done

-   [x] Pill input on Ark UI's TagsInput: pills where the cursor is, Backspace highlights then
        deletes, ←/→ between pills, paste `url tag tag`, one line that scrolls; Enter adds

-   [x] Search as pills as you type (#46)

-   [x] First prod deploy since 2022 (#33, continuous deployment), and my data exported from prod:
        713 tacks, 156 KB (2026-12-03)
-   [x] faker 7 → 10 (#35); tags shown without `#` (#42, #44); pill tag input (#41); `product.md`
        for product decisions (#43)

-   [x] Dense UI (mockup C): Plex type and dark header (#37), tag sidebar with counts (#38), dense
        tack rows with `#tag` chips, ⋯ menu, `28 Nov 2026` dates and no sideways scroll on phones
        (#39), pill tag input in the navbar
-   [x] Node 22 → 24 (#36), faker 10 (#35)

-   [x] Continuous deployment: every push to `main` deploys to prod after the preview passes, and
        checks prod reports the commit

-   [x] Next 12 → 16, React 18 → 19, TypeScript 4.7 → 5.9 (npm audit: no criticals left)

-   [x] PR checks on every PR (`pr.yml`); CI back on `ubuntu-latest`
-   [x] Logged-out requests to endpoints that need a user get 401 (`withUser`), not a hang or 500
-   [x] The running version in the footer and on `/api/health`
-   [x] Agent worktrees ignored by Jest, tsc and git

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
