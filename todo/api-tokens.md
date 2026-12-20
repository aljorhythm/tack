---
status: next
---

# Named API tokens you can revoke, for scripts and agents

The docs (`/docs`) have people log in with their password for a token (`POST /api/token`). That
token ends after 7 days unused and can do everything. A script or an agent should get its own: made
and named on a page, listed, revoked, not ending by itself, and perhaps read-only.

A CLI or an MCP server comes after this, when someone needs one; both could be made from
`/api/openapi`.
