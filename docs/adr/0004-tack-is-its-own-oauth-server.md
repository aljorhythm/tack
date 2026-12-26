# 0004. tack is its own OAuth server, for /api/mcp only

-   **Status:** Accepted
-   **Date:** 2026-12-26

## Context

claude.ai connects to an MCP server by signing in with OAuth 2.1: it finds the server's sign-in from
a 401, registers itself, sends the person to a consent page, and trades a code for a token.
Something has to be that OAuth server.

Considered:

-   **Better Auth's plugins:** the version tack uses (1.7.30) comes with none for this.
-   **The MCP SDK's own sign-in helpers:** built on Express, and tack is Next.js.
-   **A hosted identity service:** another account and bill, for four small endpoints.
-   **Our own,** as another of the owner's apps does (the playbook's
    [Ready for agents](https://github.com/aljorhythm/aljorhythm-playbook#ready-for-agents)).

## Decision

-   Four endpoints under `/api/oauth`, a page at `/oauth/authorize`, and the two standard
    `/.well-known` documents. The rules are plain functions in `lib/identity/connected-app.ts`.
-   Clients are public: no secret, PKCE with S256 always.
-   A registration isn't stored: a client's id is what it registered, checked again on each use.
-   A code is stored hashed in MongoDB, not in memory (Vercel runs several instances), works once,
    and ends after ten minutes.
-   A token is a random string stored hashed beside the API keys, marked as an app. Requests refuse
    it unless the endpoint lets apps in, which only `/api/mcp` does.
-   No refresh tokens: a token lasts until it's disconnected.

## Consequences

-   No new dependency. The security of the sign-in is ours to keep: each refusal has a test, and the
    official MCP client runs the whole sign-in in the browser tests.
-   An app other than Claude, hosted elsewhere, can't connect until its callback is added to the
    list in `connected-app.ts`.
-   If Better Auth gets a plugin that does this, a new record can replace this one.
