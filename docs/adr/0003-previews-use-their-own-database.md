# 0003. Previews start on a new database, tack-preview

-   **Status:** Proposed
-   **Date:** 2026-12-20

## Context

Every push to `main` runs the API and browser tests against a Vercel preview. Vercel has had two
`MONGODB_URI` settings since 2022, one for Production and one for everything else, so previews use a
staging database shared by every run, not prod's. Both databases were named `tack`. (Our notes said
previews used prod's, and #150 was written believing it. That was wrong.)

On 2026-12-20 main's runs kept failing on the "sign-ups at the same time" tests, which blocked the
prod deploy. Accounts with real ids got the same username, so staging's `users` most likely had no
unique index on it. MongoDB can't build one while accounts share a username, and each failed run
leaves more that do. We didn't look inside staging to confirm it.

Prod was checked the same day (`db-check.yml`): both unique indexes are there, 5 accounts, none
sharing an email or a username.

Considered:

-   **Clean the old staging database:** no code change, but needs access to it, and can happen
    again.
-   **A new database for each run, dropped afterwards:** always clean, but CI needs database access
    to drop it.
-   **Railway,** with a database per PR environment: moves the hosting too.

## Decision

-   A preview (`VERCEL_ENV` is `preview`) uses the database `tack-preview`, on whatever server the
    preview `MONGODB_URI` names; prod and local servers use `tack`.
-   `/api/health` names the database, and `main.yml` runs the tests only if the preview says
    `tack-preview`.

## Consequences

-   The new database started empty, so its unique indexes could be built. main's first three runs on
    it passed.
-   If a preview is ever given prod's `MONGODB_URI` by mistake, the tests still stay out of prod's
    data.
-   Test data builds up in `tack-preview`. It can be dropped at any time; the app makes it again.
-   Staging's old `tack` database is unused by previews and can be dropped by hand in Atlas, after
    checking it isn't prod's.
