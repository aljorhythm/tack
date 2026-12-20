# 0002. Make the API reference from zod schemas, not from inferred types

-   **Status:** Accepted
-   **Date:** 2026-12-20

## Context

People are expected to use tack through scripts and agents, so it needs an API reference that stays
true with little upkeep. We'd like it made automatically, at build time.

The code alone doesn't say enough. Paths, methods and whether a token is needed can be read from it,
and most answers from the TypeScript types. What an endpoint takes can't: handlers assume the
request's shape without checking it. Explanations and examples have to be written anyway.

Tools considered on 2026-12-20, from their docs and npm pages; none was tried on tack:

-   **next-openapi-gen:** the closest. It infers answers only for the App Router; on the pages
    router, which tack uses, each handler needs comment tags.
-   **next-rest-framework:** schemas in the handler, pages router supported, but it states support
    for zod 3 and up only (tack has zod 4), and npm shows no update since January 2026.
-   **ts-rest:** its Next.js package requires zod 3 and Next.js 14 or older.
-   **oRPC:** makes OpenAPI from zod 4 schemas, but the endpoints would be rewritten its way.
-   **tspec:** TypeScript types plus comments, so there is still a description to write.

## Decision

-   Describe each public endpoint with zod schemas for what it takes and answers, plus a summary and
    an example. Today that's one file, `lib/docs/api.ts`.
-   Make both the reference on `/docs` and the OpenAPI document (`/api/openapi`) from it, with zod's
    own JSON Schema output and no new dependency.
-   The tests hold it to the code: the API tests check real answers against the schemas, and an
    endpoint that is neither described nor left out on purpose fails the unit tests.
-   Don't infer the reference from types or comments.

## Consequences

-   The description is written by hand, but a wrong answer schema or a missing endpoint fails a
    test. Summaries and explanations aren't checked.
-   Requests weren't checked on arrival when this was decided. Since then, endpoints parse them with
    the same schemas (`schema.parse()`, a `ZodError` is a 400), which stay in `lib/docs/api.ts`:
    importing them from the endpoints would bring the database into the docs and tests.
-   Revisit if tack moves to the App Router, where next-openapi-gen can infer more.
