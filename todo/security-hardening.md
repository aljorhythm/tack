---
status: later
---

# Security hardening

Found while reviewing auth and secrets (2026-12-13). Nothing here is known to be exploited; each
bullet can become its own item, and PR, when picked up.

-   **Dependencies:** `npm audit --omit=dev` reports 3 moderate, in `node-html-parser` (fixed in
    9.x). Upgrade, with `tack-check` and `tack-e2e` green.
-   **No security headers:** no Content-Security-Policy, `frame-ancestors` or `Referrer-Policy`. Add
    them in `next.config`.
-   **No rate limits:** login, sign-up and using a login link can be tried as fast as a client
    likes. Better Auth has a rate limiter (`lib/identity/auth.ts`, off): turn it on with
    `storage: "database"` (Vercel is serverless), once the API and browser tests, which all come
    from one address, can get past it (e.g. a higher limit for the test runs).
-   **Doppler `tack/prd` is readable by a personal Doppler login:** limit it to the CI service
    token, to back up the no-local-prod rule (`tack-secrets` skill). The user does this in Doppler.
