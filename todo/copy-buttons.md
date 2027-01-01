---
status: next # now | next | later
---

# Every value a person copies has a copy button

The owner, 2027-01-01: _"sweep values that should be copyable easily like account id must have a
copy button"_. A value someone pastes somewhere else shouldn't have to be selected by hand, least of
all on a phone.

-   **What a button does:** it is a real `<button>` beside the value; it copies exactly the value
    (no label, no spaces); it says it copied where a screen reader hears it (`role="status"`), and
    says so too when the copy fails; it works by keyboard and on a phone. The value stays visible
    and selectable.
-   **Not a secret shown again:** a button is for what the page already shows.

## Where tack stands (read from the code, 2027-01-02)

-   **Has a button:** a new API key (`components/api-keys.tsx`), the sign-in link for another device
    (`components/login-link-button.tsx`), and the profile's titles and URLs
    (`pages/profile/[username].tsx`). Each has its own `navigator.clipboard.writeText` call; none
    says anything when the copy fails, and the first two say "Copied" only by changing the button's
    label.
-   **Missing, on `/docs`:** every block drawn by `components/code.tsx` (`<Code>`): the two
    `claude mcp add` commands, `npx skills add`, the `TACK_TOKEN` and token-exchange snippets
    (`pages/docs.tsx`), and each endpoint's curl example and answer
    (`components/api-reference.tsx`). Also the MCP address for a custom connector, which is inline
    text.
-   **Left alone on purpose:** the start of an existing key (it is for recognising a key, not
    pasting), scopes and other short inline words, and the build commit in the footer (it is a
    link).

## What to do

1. One copy helper and one button, used by the three places that copy today, so they behave the
   same.
2. `<Code>` gets the button, which covers every block on `/docs` at once.
3. The MCP address gets one beside it.

**Done when** each value above under "Missing" has a button that meets the rule, the three existing
ones use the same code, and a test covers a copy that fails.
