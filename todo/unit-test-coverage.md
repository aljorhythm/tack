---
status: next
---

# Unit test coverage: a tack-coverage command and tests for untested rules

Unit test coverage: add a `tack-coverage` command (`jest --coverage`), measure over all source files
(`collectCoverageFrom`, not just the ones tests load), and add unit tests for the untested rules.
Baseline 2026-12-02, files the tests load only: 46% statements, 36% branches, 39% functions. Then
consider a minimum in CI
