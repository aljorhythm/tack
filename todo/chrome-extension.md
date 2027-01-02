---
status: next # now | next | later
owner: Approve the Chrome Web Store account, and the listing
---

# A Chrome extension: tack the page you're on

Saving a link now means copying its url into tack. An extension saves the tab you're on, with tags,
in one click: the main way people save links in tools like this. The owner asked for one
(2027-01-02).

**It's built on what's there:** `POST /api/tack` saves a link ([api.ts](../lib/docs/api.ts)).

**Slices, a PR each:**

1.  **Done (2027-01-02): save the current tab.** In `extension/`, tested in a real Chromium by
    `e2e-tests/extension.spec.ts`. It pins as whoever is logged in to tagpin in that browser
    ([product.md](../product.md)). It saves to `tagpin.app`. The owner has tried it in their own
    Chrome.
2.  **Done (2027-01-02): type tags as on the site,** in the same field. Suggesting tags isn't wanted
    in the extension alone.
3.  **List it in the Chrome Web Store.** The owner's to approve: a developer account (a one-time
    fee), a privacy policy page, screenshots, and a review that takes days. List it as tagpin
    ([product.md](../product.md)): a listing's name is awkward to change once people have installed
    it.
4.  **Open it from the keyboard,** with Option+Shift+P (a person can change it in Chrome's
    settings): the click on the pin goes, and it's tags, then Enter. The owner wants few clicks
    (2027-01-02). Small, and can come before 2 and 3.

**The browser steps go to the laptop** with the `handover-laptop` skill: a PR labelled `handover`
and `local`, with a run sheet, taken by a session on the owner's laptop. A remote session can test
in Playwright's Chromium, but not press the toolbar's button in the owner's Chrome, so it writes the
code and the tests, and hands over:

-   **Trying each slice in Chrome:** run `tagpin-extension` and load the `dist/extension` folder,
    pin a page, and see it in tagpin. A screenshot of each in the PR's description.
-   **The Web Store:** the developer account, the listing and its screenshots, and sending it for
    review. Each is the owner's to approve.

**Not in this item:** other browsers (Firefox and Edge take the same Manifest V3 code, later), and a
phone share sheet (closed PR #4 tried a native app).

**Done when** a person can install the extension from the Web Store, log in, and tack the page
they're on with tags in one click.
