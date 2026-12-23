---
status: now
---

# An API keys guide in the docs

Keys are made in settings, exchanged for 15-minute tokens (`POST /api/key-tokens`), and the API
reference names each endpoint's scope (product.md 2026-12-22 and 2026-12-23). Still to do: a short
"API keys" section on /docs (make one in settings, pick scopes, send it, revoke it; exchange it for
a token when a script calls often), and the same for agents in llms.txt.

A CLI or an MCP server comes after this, when someone needs one; both could be made from
`/api/openapi`.
