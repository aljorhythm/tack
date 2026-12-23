---
status: next
---

# An MCP server, so agents use tack as tools

Asked for on 2026-12-23 ("start thinking about MCP"). An agent (Claude, an IDE) would save a link
with tags, search and read tacks for a person without writing HTTP calls.

Proposed, not yet decided:

-   **Remote, inside tack:** an `/api/mcp` endpoint (streamable HTTP), deployed with the app, so it
    never falls behind the API. Each tool calls the same `lib/app` functions the endpoints do.
-   **API keys first:** the agent sends a key (`Authorization: Bearer tack_…`), and each tool needs
    the same scope as its endpoint (`tacks:read`, `tacks:write`, `tacks:delete`). OAuth, which
    claude.ai's connectors expect, comes after.
-   **Tools designed by hand,** a few that match what a person asks for, not one per endpoint:
    `save_link(url, tags)`, `search(query)`, `read_tack(id)` (its text), `edit_tags(id, tags)`,
    `list_tags()`. Delete maybe later, being hard to undo.
-   **Docs in the same PR:** /docs and llms.txt say how to connect.

To decide when picked up:

1.  Where it runs: tack's `/api/mcp`, or a separate package that calls `/api/openapi`.
2.  API keys only at first, or OAuth too so claude.ai can connect.
3.  The tool list above, and whether delete is in it.

Related: the API keys guide (`api-tokens.md`) comes first; a skill for agents (`tack-skill.md`) is
the other way agents could use tack.
