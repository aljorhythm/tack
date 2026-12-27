---
status: later
---

# The MCP library logs a warning on every request

`responseMode: 'json' drops mid-call notifications`, on every call to `/api/mcp`. tack sends no such
notifications (`lib/app/mcp.ts` answers each call once), so it's only noise, but it hides real
problems in the logs. See whether the library has a way to turn it off, or a release without it.
