---
status: next
owner: In Doppler, limit the prod config to the CI service token
---

# Limit what an agent session's Doppler login can read

A cloud session's Doppler login (checked 2026-12-19, names only) reads every project and config,
prod ones included: `tagpin/prd`, and other apps' `prd`/`prod` configs. tack's sessions need only
`tagpin/dev`; CI reads `tagpin/prd` with its own service token.

For the user, in Doppler: limit `tagpin/prd` (and other apps' prod configs) to their CI service
tokens, and give agent sessions a login or token scoped to dev configs.
