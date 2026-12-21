---
status: next
---

# Docs are first class: people and agents can find them

`/docs` (the guide and API reference) and `/llms.txt` exist, but the only way to them is a small
"docs" link in the footer. People and agents are expected to use tack through scripts, not only its
pages (product.md, 2026-12-20), so they need to find the docs without knowing the urls.

Found 2026-12-21:

-   **Pages:** nothing but the footer links to `/docs`. A logged-out home says only "Log in to view
    your tacks"; settings has no "Use tack from scripts" row (where API tokens will go too,
    `api-tokens.md`).
-   **Agents and crawlers:** prod has no `robots.txt` or `sitemap.xml` (both 404); no page has a
    `<meta name="description">`; no `<link rel>` points to `/llms.txt` or `/api/openapi`.
-   **The API itself:** an error answer (401, 400, 404) doesn't say where the docs are.

**Decided (2026-12-21): a hybrid.** People find the docs on pages; agents in what machines read. One
PR each:

1. **Header, logged out:** a "Docs" link beside Login and Sign Up. Signed in, the header stays the
   logo, the field and your name.
2. **Settings:** a "Use tack from scripts and agents" row linking to `/docs` (API tokens join it
   later).
3. **Logged-out home:** a line on what tack is, linking to the docs, instead of only "Log in to view
   your tacks".
4. **For agents and crawlers:** `robots.txt` and `sitemap.xml`, a `<meta name="description">` per
   page, and `<link>`s to `/llms.txt` and `/api/openapi`.
5. **API answers:** an error (400, 401, 404) says where the docs are.

The footer link stays. The API docs are what agents learn tack from; a skill for using tack is later
(`tack-skill.md`).
