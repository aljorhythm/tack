# 0006. `main` runs the tests again, before it deploys

-   **Status:** Accepted
-   **Date:** 2026-12-30

## Context

[ADR 0005](0005-lean-deploys-on-railway.md) had a merge repeat none of the PR's tests, as they had
run on the same code: `main` only takes PRs that are up to date with it. That leaves out whatever
gets past the rule, such as a direct push, and `main` itself never shows whether its tests pass. The
owner's rule, 2026-12-30: "main must always be GREEN", and "generally main should run ALL".

What made the old tests on `main` costly is gone: they ran against a preview on Vercel and a shared
database. A PR's tests now run inside GitHub's runner, with a MongoDB of their own, and use nothing
prod depends on.

Considered, for sharing the steps:

-   **A composite action:** shares the `checks` steps, but the Playwright image, the `image` job and
    its MongoDB would be written twice.
-   **A third, reusable workflow that both call:** GitHub would name the PR's check
    `checks / <job>`, and `main` requires one named `checks`.
-   **`main.yml` calls `pr.yml`:** nothing is written twice, and the PR's check names stay.

## Decision

-   On a push to `main`, `main.yml` calls `pr.yml`, and deploys only if all of it passes.
-   A push that changes only documentation or agent tooling still skips the tests and the deploy.
-   Running `main.yml` by hand deploys without the tests: it's for a changed variable, or for
    getting out of trouble.

## Consequences

-   A code change goes live a few minutes later. The minutes are free, as the repo is public.
-   A flaky test now holds up a deploy. Rerun the failed jobs (`gh run rerun <id> --failed`), and
    fix the test.
-   After a failed run, the next push of any kind tests and deploys everything since the commit prod
    runs, so a docs-only push doesn't turn a broken `main` green.
-   A job added to `pr.yml` runs before each deploy too.
