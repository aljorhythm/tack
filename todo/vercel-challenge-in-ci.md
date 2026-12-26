---
status: later
---

# Vercel's bot check can stop a deploy

On 2026-12-26 a deploy's tests (run 51976857746) got Vercel's "Security Checkpoint" page partway
through: a 403 with `x-vercel-mitigated: challenge` on nearly every request to the preview. The next
run was fine. It started during the tests that guess passwords, sent quickly from one address.

If it happens again: rerun the failed job. If it keeps happening: Vercel can let CI through with a
secret header (Protection Bypass for Automation; check that it covers this check), kept in Doppler.
