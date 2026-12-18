---
status: now
---

# main's deploy fails: concurrent sign-up tests fail on the Vercel preview

Since a70533c (unique indexes on account email and username), `main.yml`'s API tests fail on the
Vercel preview at the concurrent sign-up tests, so `prod-deploy.yml` is skipped and prod stays on
d013da1. Prod is up, so it isn't urgent.

The unique indexes are now made when an instance starts, not on first use, so a lazily made index is
ruled out. What's left is likely accounts already sharing an email or a username in the previews'
database, so the index can't build: see `unique-account-index` for the check (the **database check**
workflow) and what to do with them.
