---
status: next # now | next | later
---

# 100% unit test coverage, enforced in CI

Coverage is measured (`tack-coverage`, with `collectCoverageFrom` listing every source file) but
nothing fails when it drops: there's no `coverageThreshold`, and CI runs `tack-test` without
`--coverage`.

-   **Measure the gap first:** `tack-coverage`, and list what's below 100% (statements, branches,
    functions, lines).
-   **Close it** with tests, test first as usual. Anything genuinely not worth a unit test (e.g. a
    Next.js page shell covered by the browser tests) is excluded explicitly in `collectCoverageFrom`
    with a comment saying why, not with scattered `istanbul ignore` comments.
-   **Enforce it:**
    `coverageThreshold: { global: { statements: 100, branches: 100, functions: 100, lines: 100 } }`
    in `jest.config.js`, and make the CI check run coverage (e.g. `tack-check` runs
    `tack-coverage`), so a PR below 100% fails `checks`. Documentation-only PRs still skip it.
-   Say so in CLAUDE.md and development.md: new code comes with tests that keep it at 100%.
