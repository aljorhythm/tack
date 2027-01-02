---
status: next # now | next | later
owner: Approve the Chrome Web Store account, and the listing
---

# A Chrome extension: tack the page you're on

Saving a link now means copying its url into tack. An extension saves the tab you're on, with tags,
in one click: the main way people save links in tools like this. The owner asked for one
(2027-01-02).

**It's built on what's there:** `POST /api/tack` saves a link, the popular tags endpoint suggests
tags, and API keys already let a program act for a person ([api.ts](../lib/docs/api.ts)).

**Slices, a PR each:**

1.  **Save the current tab.** A toolbar button opens a small popup with the tab's url and title, a
    tags box, and Save. It calls `POST /api/tack` with an API key the person pastes once into the
    extension's options, made on tack's API keys page. Manifest V3, in its own folder
    (`extension/`), with its own tests, so the app's build doesn't change.
2.  **Suggest tags** from the person's popular tags as they type, the same as the app's tags box.
3.  **Sign in without pasting a key.** Either the OAuth flow tack already serves for `/api/mcp`
    ([ADR 0004](../docs/adr/0004-tack-is-its-own-oauth-server.md); opening it to the extension is a
    decision, a new ADR), or the session from being signed in to tack in the same browser.
4.  **List it in the Chrome Web Store.** The owner's to approve: a developer account (a one-time
    fee), a privacy policy page, screenshots, and a review that takes days. List it under the
    product's final name: [rename-to-tagpin.md](rename-to-tagpin.md) may change it, and a listing's
    name is awkward to change once people have installed it.

**The browser steps go to the laptop** with the `handover-laptop` skill: a PR labelled `handover`
and `local`, with a run sheet, taken by a session on the owner's laptop. A remote session can't open
Chrome, so it writes the code and the tests, and hands over:

-   **Trying each slice in Chrome:** load the unpacked `extension/` folder, tack a page, and see it
    in tack. A screenshot of each in the PR's description.
-   **The Web Store:** the developer account, the listing and its screenshots, and sending it for
    review. Each is the owner's to approve.

**Not in this item:** other browsers (Firefox and Edge take the same Manifest V3 code, later), and a
phone share sheet (closed PR #4 tried a native app).

**Done when** a person can install the extension from the Web Store, sign in, and tack the page
they're on with tags in one click.
