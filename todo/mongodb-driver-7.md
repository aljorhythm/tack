---
status: now
---

# Upgrade the MongoDB driver from 4.17 to 7

First step of the move to Better Auth (`product.md`, 2026-12-13): Better Auth's MongoDB adapter
needs driver 6 or 7. The 4.17 driver is also the critical finding in `npm audit` (see
`security-hardening`).

-   Upgrade `mongodb` to 7.x and fix what its breaking changes touch (`lib/` repositories, the
    `ObjectId` and result types, connection options).
-   `scripts/with-dev-db.mjs` pins mongod 6.0.14 because 4.x supported servers up to 6.0; a newer
    server can follow, matching what prod's Atlas cluster runs.
-   `tack-check` and `tack-e2e` green; main's preview deploy runs the API tests against Atlas.
