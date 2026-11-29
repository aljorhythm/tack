# TODO

Check items off with `[x]` and move them to **Done** when finished.

## Goal

Re-enable the development loop, with AI in the loop, and bring outdated things up to date.

## Now

- [ ] Get it running locally again (`make setup`, `MONGODB_URI`, `AUTH_TOKEN_SECRET`)
- [ ] Confirm the test suites still pass (jest unit, playwright api + e2e)
- [ ] AI dev loop basics
    - [ ] CLAUDE.md: how to run, test and ship, so an agent can work unaided
    - [ ] A way for the agent to run the app and see changes (cf. yat6's `yat6-preview`)
    - [ ] TDD conventions skill for tack (cf. yat6's `yat6-tdd`)

## Next

- [ ] Update dependencies (Next.js, React, Playwright, etc. are ~3 years old)
- [ ] Verify the Vercel prod deploy still works
- [ ] Review CI workflows in `.github/`
- [ ] Review tooling against yat6: package manager (pnpm vs npm), test runner (vitest vs jest),
      secrets (doppler vs plain env vars)
- [ ] Fix the 3 pre-existing prettier failures (`persistence.ts`, `README.md`, `globals.css`)

## Later

- [ ] Document the skills setup (cf. the Skills section of yat6's `development.md`)
- [ ] TypeScript conventions skill for tack (cf. yat6's `yat6-typescript`)
- [ ] Configure Cloudinary env vars so `gather-evidence` can upload
- [ ] Remove or update the stale Trello / Mural links in the README

## Done

- [x] Track todos in this file
- [x] Install agent skills via `skills-lock.json`: `ship-changes`, `gather-evidence`
      (`aljorhythm/devtools`), `playwright-cli` (`microsoft/playwright-cli`); restore with
      `make skills`
