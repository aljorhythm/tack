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

Patterns to start from: another of the owner's apps has since built its MCP server and its sign-in
from Claude, and what it learned is in the playbook under
[Ready for agents](https://github.com/aljorhythm/aljorhythm-playbook#ready-for-agents) ("MCP and
connector patterns"). Read it before deciding the points below. In short:

-   **The server:** the official MCP SDK's web-standard Streamable HTTP transport, stateless (a new
    server for each request, answered as JSON), so it fits a route handler with nothing kept between
    calls.
-   **Tools:** a few, each a plain function calling the same code as its endpoint. Read tools are
    marked read-only; writing tools are offered only to a caller that may write, and go through the
    same code as the page, so its rules apply.
-   **Arguments say their format** in the schema's descriptions, since a model fills them in; a
    writing tool takes an id the caller makes up, so a retry isn't saved twice.
-   **Answers in words to pass on,** and a refusal says why and what would work.
-   **For claude.ai:** no token gets a 401 that says where sign-in is described; the app is its own
    OAuth server (clients register themselves, PKCE, a consent page), and a token from that sign-in
    works only on the MCP endpoint.
-   **Built in slices,** one PR each: tokens, read-only tools, sign-in from Claude, writing tools, a
    list of connected apps to disconnect.

To decide when picked up:

1.  Where it runs: tack's `/api/mcp`, or a separate package that calls `/api/openapi`.
2.  API keys only at first, or OAuth too so claude.ai can connect.
3.  The tool list above, and whether delete is in it.

Related: the API keys guide (`api-tokens.md`) comes first; a skill for agents (`tack-skill.md`) is
the other way agents could use tack.
