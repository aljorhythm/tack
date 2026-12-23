---
status: now
---

# API keys in the docs

Keys work through the API (`/api/user/keys`) and are made in settings (product.md 2026-12-22); the
docs and llms.txt say to make one there. Still to do: each endpoint in the reference names the scope
it needs (`/api/openapi` too, as security scopes), with a unit test that every endpoint needing a
token has one, and the keys endpoints are documented (they're in `NOT_DOCUMENTED` for now).

A CLI or an MCP server comes after this, when someone needs one; both could be made from
`/api/openapi`.
