---
status: now
---

# Docs pages and an API reference generated from a contract, for people, CLIs and agents

The user wants (2026-12-20) static docs pages, with an API reference made automatically, and an app
that suits CLIs, REST clients and contracts; they expect people to use tack through an agent.

Plan, a PR each:

1. **The contract:** a zod schema for each public endpoint's request and response, in one place (zod
   4 is already a dependency and makes JSON Schema itself). Handlers check requests with it,
   TypeScript types come from it, and the API tests check real responses against it, so it can't
   drift. The build writes `openapi.json` from it.
2. **`/docs`:** static pages: what tack is, searching, tacking, export and import, and the API
   reference drawn from `openapi.json`. Plus `llms.txt`, an index of them for agents.
3. **API tokens:** a CLI or an agent needs its own named token that can be revoked. Today there's
   only a login's session token, which takes the password and ends after 7 days unused.
4. **A CLI and an MCP server** from the same contract.

Settle while doing 1: errors aren't in one shape yet (a refused login answers `null`, sign-up
`{ errors }`, the rest `{ error }`).
