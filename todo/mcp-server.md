---
status: next
---

# MCP: saving from an agent, then signing in from claude.ai

`/api/mcp` works with an API key and has three tools that read (product.md, 2026-12-25;
`lib/app/mcp.ts`). What's left, one PR each:

1.  **Saving and tagging:** `save_link(url, tags)` and `edit_tags(id, tags)`, offered only to a key
    with `tacks:write`, calling the same code as the endpoints. The route asks for `tacks:read`
    today: move that to each tool, so a key that only writes can connect. Saving a url twice already
    adds its tags to the first tack, so a retry is safe.
2.  **Signing in from claude.ai** (OAuth), which can't send an API key: no token gets a 401 that
    says where sign-in is described; tack is its own OAuth server (clients register themselves,
    PKCE, a consent page), and a token from that sign-in works only at `/api/mcp`.
3.  **A list of connected apps** in settings, to disconnect one.

Delete stays out: it's hard to undo.

Patterns to start from: another of the owner's apps has built all of this, and what it learned is in
the playbook under
[Ready for agents](https://github.com/aljorhythm/aljorhythm-playbook#ready-for-agents) ("MCP and
connector patterns"). Read it before the sign-in PR.

Related: a skill for agents (`tack-skill.md`) is the other way agents could use tack.
