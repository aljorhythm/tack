---
status: later
---

# Title fetching as a feature, not a one-off backfill

Title fetching as a feature, not a one-off backfill: record each attempt per tack (e.g.
`title_fetch: {status: pending | ok | failed | blocked, attempts, last_attempt_at, last_error}`), a
sweep that retries pending/failed ones with backoff (scheduled job), detect challenge pages
(`Just a moment...`) as blocked rather than a title, and a manual "refetch title" on a tack.
Baseline (data review 2026-12-06): 255 of 713 tacks (35%) have no title, mostly YouTube, LinkedIn,
Medium, SVPG; 14 are titled `Just a moment...`
