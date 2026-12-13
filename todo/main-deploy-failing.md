---
status: now
---

# main's deploy fails: concurrent sign-up tests fail on the Vercel preview

Since a70533c (unique indexes on account email and username), `main.yml`'s API tests fail on the
Vercel preview at the concurrent sign-up tests, so `prod-deploy.yml` is skipped and prod stays on
d013da1. Prod is up, so it isn't urgent.

Hypotheses, not yet checked: the preview's database already has accounts sharing an email or a
username, so the unique index can't build (`unique-account-index`); or each serverless instance
creates the index lazily, after the concurrent requests arrive. Check with the `prod-check-workflow`
and the failing run's logs (`gh run view <id> --log-failed`), not by connecting to prod locally.
