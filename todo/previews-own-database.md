---
status: now
---

# Give the Vercel previews their own database, so main's tests stop writing into prod

The previews use prod's database (the user, 2026-12-19). Every push to `main` runs the API and
browser tests against a preview, so each run signs up test accounts and saves tacks in prod; the
"sign-ups at the same time" tests can leave accounts sharing an email or a username there. PR checks
are not affected: they run on a fresh local MongoDB in CI.

Options, the user's call:

1. **Another Atlas cluster for previews** (a separate Atlas project, so it can be free): the user
   points Vercel's Preview `MONGODB_URI` at it. No code change.
2. **A database per run:** the app reads its database name from an env var (`tack` is hard-coded in
   `lib/shared/mongodb.ts`); `main.yml` sets one per preview and drops it after the tests, as it
   already removes the preview.
3. **Railway**, with PR environments that each get their own database: also moves hosting off Vercel
   (deploys, domain, `prod-deploy.yml`'s health check). The user is weighing it.

After it's done, clearing the test accounts main's runs left in prod is a prod write: the user
decides, through a CI workflow on `main`.
