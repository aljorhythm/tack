---
status: later
---

# Write an API key's "last used" at most once an hour

Every request with an API key writes `last_used_at` (`lookUpApiKey` in
`lib/identity/api-key-repository.ts`, a `findOneAndUpdate`), so a script calling often makes a
database write per call. Settings only needs to show roughly when a key was last used.

**Proposed:** read the key, and write `last_used_at` only when it's empty or over an hour old; say
"last used" to the hour in settings. Key tokens (`tackt_`) already avoid the lookup entirely.

Not urgent: offered on 2026-12-23 and not picked; worth doing when key traffic grows.
