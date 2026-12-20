---
status: next
---

# Endpoints run on the schemas that document them

`lib/docs/api.ts` describes the API beside the code
([ADR 0002](../docs/adr/0002-api-reference-from-zod-schemas.md)). Move each description into its
endpoint, with a small helper that checks the request against the schema before the handler runs.
The docs, the request checks and the types then come from one place.

-   A malformed request should get a 400 that says what's wrong. From reading the code, some get a
    500 today (e.g. `POST /api/tack` without `inputString`): start with a failing API test.
-   Make the OpenAPI document a static file at build time; today it's made per request.
-   `/docs`, the OpenAPI document and `api-tests/docs.spec.ts` should come out the same.
