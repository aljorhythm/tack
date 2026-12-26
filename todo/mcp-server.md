---
status: next
---

# MCP: signing in from claude.ai

`/api/mcp` works with an API key and has tools that read, save and tag (product.md, 2026-12-25;
`lib/app/mcp.ts`). What's left, one PR each:

1.  **Signing in from claude.ai** (OAuth), which can't send an API key: no token gets a 401 that
    says where sign-in is described; tack is its own OAuth server (clients register themselves,
    PKCE, a consent page), and a token from that sign-in works only at `/api/mcp`.
2.  **A list of connected apps** in settings, to disconnect one.

Delete stays out: it's hard to undo.

Small, any time: the SDK logs a `responseMode: 'json' drops mid-call notifications` warning on every
request. tack sends none, so it's only noise in the logs.

Patterns to start from: another of the owner's apps has built all of this, and what it learned is in
the playbook under
[Ready for agents](https://github.com/aljorhythm/aljorhythm-playbook#ready-for-agents) ("MCP and
connector patterns"). Read it before the sign-in PR.

Related: a skill for agents (`tack-skill.md`) is the other way agents could use tack.
