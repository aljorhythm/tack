---
status: now
---

# API keys in settings and the docs

Keys work through the API (`/api/user/keys`, product.md 2026-12-22). Still to do:

1. **Settings:** make a key with a name and scope checkboxes, see it once with a copy button, list
   keys with their scopes and when each was last used, revoke one.
2. **Docs and llms.txt:** make a key in settings and send it as the token; each endpoint in the
   reference names the scope it needs (`/api/openapi` too, as security scopes), with a unit test
   that every endpoint needing a token has one. Then the docs stop telling people to log in with a
   password.

A CLI or an MCP server comes after this, when someone needs one; both could be made from
`/api/openapi`.
