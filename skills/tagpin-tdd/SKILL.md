---
name: tagpin-tdd
description:
    Test-driven development the tagpin way — failing test first, smallest change to pass, then
    refactor — and which test level to use (unit, API, browser). Use for any code change in tagpin
    (features, fixes, refactors, removals), or when deciding where a test belongs.
---

# tagpin TDD

Every change starts with a test that fails for the right reason. Keep everything simple. The test
levels, commands and practices are in [development.md](../../development.md).

## When to use

Any change to `pages/`, `lib/`, `components/` or `test-helpers/`: new behaviour, bug fix, refactor,
or removing a feature.

## Pick the level

Use the lowest level that can show the behaviour:

| The behaviour is…                                 | Test it in                        | Example                         |
| ------------------------------------------------- | --------------------------------- | ------------------------------- |
| A rule on plain data (parsing, tags, formats)     | **Unit**, next to a pure function | `lib/tacks/archive.test.ts`     |
| What a component shows or does                    | **Unit**, Testing Library         | `components/tack-item.test.tsx` |
| An endpoint, a database rule, who can do what     | **API**, `api-tests/`             | `api-tests/archive.spec.ts`     |
| A journey through pages (click, download, upload) | **Browser**, `e2e-tests/`         | `e2e-tests/archive.spec.ts`     |

A feature usually needs one test per level it crosses, not every level. Put the edge cases in the
unit test and keep API and browser tests to the main path, one failure and the access rule.

## The loop

1. **Red:** write one test that states the behaviour in the code's words (tack, tag, query, profile,
   owner). Run it and **see it fail**, and check the failure is the one you expect, not an import
   error or typo.
    - Unit, one file: `tagpin-test archive`; on every save: `tagpin-watch`.
    - API or browser, one file, against a running app (`tagpin-dev` in the background; the first hit
      of each page compiles, so rerun once if a test times out cold):
      `TEST_HOST=http://localhost:3100 npx playwright test api-tests/archive.spec.ts`.
2. **Green:** the smallest change that passes. No options, parameters or abstractions the test
   doesn't need.
3. **Refactor** with the tests green. Delete what is no longer used.
4. **Check** before calling anything done, and quote the results:
    - `tagpin-check` (typecheck + lint + unit tests at 100% coverage: it lists any file below, with
      the uncovered lines; cover them with tests, don't exclude them).
    - `tagpin-e2e` when an endpoint or page changed. It runs on a production build; that is the
      result that counts.

One behaviour per cycle. Don't write a batch of tests up front.

## Rules

-   **Each API or browser test signs up its own user** (`signUp` in `test-helpers/api-user.ts`,
    `newContextSignUpAndLogin` in `test-helpers/e2e-user.ts`). Never depend on data from another
    test.
-   **Test the access rule** for anything owner-only: logged out gets 401 (API) or no control
    (browser), and another user can't see or change it.
-   **No internet in tests.** To test a fetched title or text, tack a page from
    `test-helpers/test-sites.ts` (served by the app from `public/test-sites/`; add a page there if
    you need a new one). Otherwise use `invalidUrl()` from `test-helpers/tacks.ts`, a `.invalid` url
    that fails fast. Never `faker.internet.url()` or a real domain: it can resolve.
-   **Removing a feature counts too:** first change a test to expect its absence, watch it fail,
    then delete the code.
-   **Changing behaviour:** update the test first, watch it fail, then change the code.
-   **Be honest:** if code was written before its test, say so and add the test straight away.

## Test style

-   Name tests as behaviours: "exported file can be imported into another account, and is
    idempotent".
-   Assert on plain data (`toEqual`) and on what a user sees (`toBeVisible`, `toHaveCount`), not on
    CSS or markup.
-   Locate elements by role or text, or by a class named for the thing (`.tack`, `.export-tacks`),
    never by layout classes.
