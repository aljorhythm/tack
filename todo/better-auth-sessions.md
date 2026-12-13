---
status: next
---

# Switch sign-in to Better Auth, keeping every account and password

Second step of the move to Better Auth (`product.md`, 2026-12-13), after the MongoDB driver upgrade
(done).

-   **Wire it in:** `pages/api/auth/[...all].ts` with `toNodeHandler`; the MongoDB adapter with the
    `client` (prod's Atlas is a replica set, so writes use transactions); `user.modelName: "users"`;
    the `username` and `one-time-token` plugins (`expiresIn: 10`, `storeToken: "hashed"`); bcrypt
    for `password.hash`/`verify`; rate limits with `storage: "database"`. `BETTER_AUTH_SECRET` in
    Vercel env and a dev-only default locally, as `AUTH_TOKEN_SECRET` has now.
-   **Move accounts:** for each user, copy the bcrypt hash into `account`
    (`providerId: "credential"`, `accountId` the user's id), and add `name`, `emailVerified`,
    `createdAt`, `updatedAt`, `displayUsername`. Run it as a migration on startup, idempotent, so
    prod moves on deploy without local prod access.
-   **Replace:** `/api/token`, the JWT cookie and `lib/identity/token.ts`; `/api/user` sign-up;
    login links on the one-time token (opening the link still only shows the button). Update
    `test-helpers/api-user.ts`, `test-helpers/e2e-user.ts` and `scripts/demo.mjs`, which sign in
    through `/api/token`.
-   **Everyone signs in once** after deploy: old JWT cookies stop working.
-   Then delete the token-expiry, HttpOnly and rate-limit bullets from `security-hardening`.
