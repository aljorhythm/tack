---
status: later
---

# Security hardening

Found while reviewing auth and secrets (2026-12-13). Nothing here is known to be exploited; each
bullet can become its own item, and PR, when picked up.

-   **Dependencies:** `npm audit --omit=dev` reports 7 (1 critical, 3 moderate, 3 low). The critical
    one is the `mongodb` driver (fixed in 7.10.0, a major upgrade); also `node-html-parser` (fixed
    in 9.x) and `react-cookie` (fixed in 8.x). Upgrade, with `tack-check` and `tack-e2e` green.
-   **Tokens never expire:** `generateAccessToken` (`lib/identity/token.ts`) signs a JWT with no
    `expiresIn`, and logging out only deletes the cookie, so a stolen token works for good. Add an
    expiry, and a way to sign out everywhere (e.g. a per-account token version checked on verify).
-   **The token cookie isn't HttpOnly:** the page reads it to know it's signed in
    (`lib/web/login-link.ts`, `useSessionUser`), so any script injected into the page could read it.
    Make it HttpOnly and have the page ask `/api/user` instead.
-   **No security headers:** no Content-Security-Policy, `frame-ancestors` or `Referrer-Policy`. Add
    them in `next.config`.
-   **No rate limits:** login, sign-up and using a login link can be tried as fast as a client
    likes. Limit attempts per IP and per account.
-   **Doppler `tack/prd` is readable by a personal Doppler login:** limit it to the CI service
    token, to back up the no-local-prod rule (`tack-secrets` skill). The user does this in Doppler.
