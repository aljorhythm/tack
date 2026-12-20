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
-   **Sign-up has no rate limit:** accounts can be made as fast as a client likes. Logins are
    limited (`lib/identity/login-limit.ts`); Better Auth's own limiter doesn't see tack's sign-up,
    which calls it directly. The API and browser tests sign up many accounts from one address, so a
    limit needs a way for them to get past it. Login links don't need one: their codes are 32 random
    bytes.
-   **Guesses from many addresses** at one account aren't limited together: a limit per account
    alone would let anyone lock its owner out.
-   **Doppler `tack/prd` is readable by a personal Doppler login:** limit it to the CI service
    token, to back up the no-local-prod rule (`tack-secrets` skill). The user does this in Doppler.
