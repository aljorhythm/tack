# 0003. Previews use their own database in prod's cluster

-   **Status:** Proposed
-   **Date:** 2026-12-20

## Context

Every push to `main` runs the API and browser tests against a Vercel preview, and previews used
prod's database. Each run left test accounts and tacks in prod. It also undermined itself: the
"sign-ups at the same time" tests fail when the unique indexes on `users` are missing, a failed run
leaves accounts sharing a username, and MongoDB can't build a unique index while any do. On
2026-12-20 two runs in a row failed on those tests, which blocked the prod deploy. The missing index
is inferred from the test results, not seen in the database.

Considered:

-   **A separate Atlas cluster for previews:** the strongest separation, but another cluster and
    another secret to look after.
-   **A new database for each run, dropped afterwards:** always clean, but CI needs database access
    to drop it.
-   **Railway,** with a database per PR environment: moves the hosting too.

## Decision

-   A preview (`VERCEL_ENV` is `preview`) uses the database `tack-preview`; prod and local servers
    use `tack`. Same cluster, same `MONGODB_URI`.
-   `/api/health` names the database, and `main.yml` runs the tests only if the preview says
    `tack-preview`.

## Consequences

-   Tests no longer write into prod's data, and a new database starts with its indexes.
-   No new account, cluster or secret.
-   Previews still share prod's connection limit and storage, and their credentials could reach
    prod's data. Move to a separate cluster if that becomes a problem.
-   Test data builds up in `tack-preview`. It can be dropped at any time; the app makes it again.
-   What earlier runs left in prod is still there: [todo](../../todo/unique-account-index.md).
