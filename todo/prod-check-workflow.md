---
status: now
---

# A read-only prod-check workflow, so prod is checked from CI, not locally

There is no prod access from a local machine (unless super urgent): see the `tack-secrets` skill.
The items that need prod data (`unique-account-index`, `prod-empty-tag-cleanup`, `top-n-tags`) go
through CI instead.

Add `.github/workflows/prod-check.yml`:

-   `workflow_dispatch` only, run by the user; the Production environment, so it runs on `main` only
    and reads `DOPPLER_TOKEN`.
-   Gets prod's `MONGODB_URI` from Vercel with `VERCEL_TOKEN` (already in Doppler `tack/prd`:
    `vercel env pull --environment=production`), so `MONGODB_URI` and `AUTH_TOKEN_SECRET` needn't be
    copied into Doppler.
-   Read-only: prints the indexes on `users` and `tacks`, duplicate emails and usernames as counts
    and account ids, the number of tacks with an empty tag, and `explain()` summaries of the tack
    list and tag-count queries. Never emails, tokens or tack contents.

Also for the user: limit Doppler `tack/prd` to the CI service token, so a local Doppler login can't
read it.
