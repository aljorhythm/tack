---
status: next
---

# When a tack isn't saved or deleted, the page doesn't say so

Found while turning on `no-floating-promises` (#251), which shows every click nobody handles a
failure for:

-   **Deleting** hides the tack before the server answers (`deleteTack` in
    `components/tack-item.tsx`). If that fails it's back after a reload, with nothing said.
-   **Editing tags** closes the field first (`save`, same file). If that fails, the tags typed are
    gone.
-   **Tacking a url** drops the error and clears the field (`triggerAction` in
    `components/navbar-input.tsx`), so the url and tags typed are gone.

What's wanted: a message when it fails, and what was typed still there. API keys and renaming a tag
already do this. In `lib/client/api.ts` a refusal of these calls is only a parse error now, without
the server's reason.
