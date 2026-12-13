---
status: next
---

# Sign in with Google

Third step of the move to Better Auth (`product.md`, 2026-12-13), after the switch to Better Auth
sessions (done). The decisions (same email signs in to that account, new users pick a username,
passwords stay, prod and localhost only) are in `product.md`.

-   **The user sets up Google:** an OAuth client in Google Cloud Console with redirect urls
    `https://tack.vercel.app/api/auth/callback/google` and
    `http://localhost:3100/api/auth/callback/google`; `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`
    in Vercel env (prod) and Doppler `tack/dev` (local).
-   **No internet in tests:** Better Auth's Google provider has Google's urls built in, so tests
    can't point it at a fake. Plan: in tests, the `generic-oauth` plugin registers a provider
    `google` against a fake OpenID provider served by the app (like `test-helpers/test-sites.ts`);
    prod uses the real provider. Check this in the spike for this step.
-   **A new Google user** has no username yet: send them to a page to pick one before anything else.
