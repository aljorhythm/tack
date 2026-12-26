---
status: next
---

# MCP: try the claude.ai connector for real

`/api/mcp` works with an API key, or by signing in (product.md, 2026-12-26;
[ADR 0004](../docs/adr/0004-tack-is-its-own-oauth-server.md)). The tests sign in with the official
MCP client, not with claude.ai itself, which can only reach prod. Once it's deployed: add
`https://tack.vercel.app/api/mcp` as a custom connector in claude.ai, connect it, ask it to find a
tack, and disconnect it in settings. Write down here what was off, or delete this file.

Small, any time: the SDK logs a `responseMode: 'json' drops mid-call notifications` warning on every
request. tack sends none, so it's only noise in the logs.

Related: a skill for agents (`tack-skill.md`) is the other way agents could use tack.
