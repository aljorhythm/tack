---
status: next
---

# Fix the lint errors and run lint in tack-check

`npm run lint` (ESLint 9, Next's rules) reports 2 errors: `setState` called synchronously in an
effect (`useSessionUser.ts`, one component). Fix, then run lint in `tack-check`
