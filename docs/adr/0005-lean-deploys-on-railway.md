# 0005. tack runs on Railway, and a deploy doesn't repeat the PR's tests

-   **Status:** Accepted, except that a merge runs the tests again
    ([ADR 0006](0006-main-runs-the-tests-before-a-deploy.md))
-   **Date:** 2026-12-30

## Context

On 2026-12-29 Vercel turned tack off (HTTP 402 on every page): its free plan allows 4 hours of CPU a
month, and tack had used 4 h 7 m. tack has a handful of accounts. The use matched the days we
deployed, and there was none on days we didn't: it was our own tests.

Every push to `main` built the app twice more, put a preview on Vercel, and ran every API test and
some browser tests against it, about 2.4 minutes of CPU a time. In December there were 195 such
runs. 39 failed in the tests. The causes we found were bad data in the shared test database,
Vercel's bot check, a known flash in the header, timeouts and too many database connections; none
was the change being deployed. The same tests had passed on the PR, and `main` only takes PRs that
are up to date with it, so they ran on the same code.

Considered:

-   **Vercel's free plan, with fewer tests on it:** enough for the use we have, but going over it
    takes tack down again for the rest of the month.
-   **Vercel Pro:** $20 a month.
-   **AWS Amplify:** its free plan also counts CPU, builds included, and also stops.
-   **Railway:** $5 a month with $5 of use included, builds free, and more use is billed, not
    refused.
-   **MongoDB on Railway too:** more memory to pay for, and backups to look after. Atlas is free and
    has the data.

## Decision

-   tack is one always-on server on Railway's Hobby plan, built from a Dockerfile. The database
    stays on MongoDB Atlas.
-   **A PR** runs every test on GitHub, and builds the image Railway will and runs its deploy
    checks.
-   **A merge** repeats none of that. Railway deploys `main` itself. Before a build takes over, it
    is started with prod's settings and checked (`scripts/pre-deploy.mts`); if that fails, the old
    one stays. Afterwards `main.yml` checks the public address.
-   No preview deployments. The app is the same container everywhere; what can differ is its
    settings and the proxy, and those the checks ask about.
-   Settings are made in Railway's dashboard and written down in [railway.md](../railway.md). Its
    `railway.json` stops being read on 2027-01-01, and what replaces it needs a token and a command
    run on each change, for a handful of settings.

## Consequences

-   Tests and deploys no longer use an allowance prod depends on.
-   The build that's checked is the build that goes live. Before, prod got a second build that
    nothing had tested.
-   A build that isn't live yet already uses prod's database, so the checks may only read.
-   Signing in through the real proxy is only tried by hand, or by the checks' few questions. If
    something slips through, add a check.
-   The address changes: `tack.vercel.app` is Vercel's. A domain of our own would end that
    ([railway.md](../railway.md#the-domain-tagpinapp-2027-01-02)).
-   One server means one place: a crash is an outage until Railway restarts it.
-   `tack-preview` (ADR 0003) is unused for now. Any Railway environment but `production` would
    still use it.
