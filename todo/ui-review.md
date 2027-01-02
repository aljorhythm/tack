---
status: next # now | next | later
---

# UI review: what to fix, worst first

The owner, 2027-01-01: _"also do huge ui review"_. Every page was opened logged in and out, at 1280
and 390 px wide (sign-in, a profile, settings, docs and tags at 320 too), with demo data and axe's
accessibility checks. The lists work well: dense and readable. What was broken, and what made it
easy to lose work or get stuck, is fixed (January 2027); this is the rest.

## 1. Missing for everyone, quick to add

-   **Page titles:** home, profiles, tags and settings have none, so tabs, history and shared links
    show an address.
-   **`lang="en"`** on the page (no `pages/_document.tsx`).
-   **404 and 500 pages** are the framework's own: white, another font, no way back.
-   **Contrast:** the sidebar's tag counts (`zinc-400`) are too faint.
-   **Keyboard:** the docs' code blocks scroll sideways but can't be reached with Tab.
-   **Headings:** sign-in and sign-up have none.

## 2. Nicer

-   **A tack's title isn't a link;** only the small grey address under it is. Make the title the
    link.
-   **Two date lines and four icons per tack** make a phone show five tacks. Put the date on the
    tags' line, and keep the icons to Preview, Edit and Delete (below).
-   **A tack with no title** has a gap where the title goes: show its address there.
-   **Words:** "Login", "Log in", "Sign Up", "Sign up": one spelling each.

## 3. A preview for each tack

There is one already: the magnifier opens the site in a frame under the tack. It reads as "search",
and many sites refuse frames, so it's often blank. Next to it, "Read text" shows the page's text.

-   **Do:** one **Preview** button with an eye, in place of the two. It shows the page's text, with
    a link to open the site. No blank frames.
-   **Don't, for now:** a picture or summary on every tack. It means fetching and keeping an image
    per link, or telling every site that you're looking at your list, and a phone would show two
    tacks instead of five.
-   **To settle first:** reading text needs a login, so a visitor to a profile would have no
    preview.

## Not worth doing

-   **Signing up with a password ends on an empty login form.** Only local servers and previews have
    that page, and its slate look: prod makes accounts with Google (the owner, 2027-01-02).

## How to do it

One PR for 1; 2 and 3 after the owner has picked. The header that shows "Login" for a moment is its
own item: [header-flashes-logged-out](header-flashes-logged-out.md).
