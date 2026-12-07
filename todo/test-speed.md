---
status: next
---

# Examine CI logs for tests that can be made faster

Look through a PR checks log for slow tests and slow setup, and speed up what's worth it (for
example a long wait, a repeated sign-up or server start, a test on all three devices that only needs
one). Example run, in the Playwright image:
https://github.com/aljorhythm/tack/actions/runs/47867976116/job/146799376379. There, the whole job
took about 2.5 min: container start 25 s, `npm ci` 14 s, `tack-check` 11 s, `tack-e2e` 77 s (the
build, then the API and browser tests).
