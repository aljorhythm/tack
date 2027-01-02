---
status: later
---

# Security hardening: what's left of the MVP audit

An audit of auth and the API (2026-12-21) against a local production build, adding to the review of
2026-12-13. Each finding was reproduced, and all but the last are fixed and deployed:

1.  **Google signed in to an account someone else made with your email** (sign-up checks no email):
    now the Google owner wins: the password goes, and every session, login link and API key ends.
    #184.
2.  **The server fetched any address, internal ones too,** for a tack's title and text: now urls
    that resolve to internal addresses, after each redirect too, and anything but http(s), are
    refused. #182.
3.  **`GET /api/tack/{id}/text` answered for anyone's tack:** now looked up by owner too. #181.
4.  **No rate limits** on login: now limited. #185.
5.  **Another site could log you in as someone else** (login CSRF): a POST from another origin, or
    form-encoded where JSON is expected, is now refused. #183.
6.  **No security headers:** now a Content-Security-Policy, `frame-ancestors`, `Referrer-Policy` and
    `X-Content-Type-Options`. #187.
7.  **Dependencies:** `npm audit` moderates fixed. #188.

Left:

-   **Doppler `tagpin/prd` is readable by a personal Doppler login:** limit it to the CI service
    token, to back up the no-local-prod rule (`tagpin-secrets` skill). The user does this in
    Doppler.

Checked and fine at the time: every other tack endpoint works only on the signed-in account's tacks;
import is capped at 4mb; login link codes are stored hashed, last 10 minutes and work once; session
cookies are `HttpOnly; SameSite=Lax`, and `Secure` on Railway.
