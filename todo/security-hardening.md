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
-   **No rate limits:** login and sign-up can be tried as fast as a client likes. Turning on Better
    Auth's limiter isn't enough: it only sees requests to `/api/auth`, and tack's login
    (`/api/token`) and sign-up call it directly. A working login limit was written and left out of
    the MVP: #145, closed, can be restored.
-   **Better Auth's own `/api/auth/sign-in/*` and `/sign-up/email` answer,** though tack doesn't use
    them. That sign-up skips tack's username and password rules. `disabledPaths` in
    `lib/identity/auth.ts` turns them off.
-   **Doppler `tack/prd` is readable by a personal Doppler login:** limit it to the CI service
    token, to back up the no-local-prod rule (`tack-secrets` skill). The user does this in Doppler.
