---
status: next # now | next | later
---

# UI review: what to fix, worst first

The owner, 2027-01-01: _"also do huge ui review"_. Every page was opened logged in and out, at 1280
and 390 px wide (sign-in, a profile, settings, docs and tags at 320 too), with demo data and axe's
accessibility checks. The lists work well: dense, readable, and nothing scrolls sideways outside the
sign-in page. Most of what's wrong is at the edges: signing in, errors and first use.

## 1. Broken

-   **Signing in on a phone in dark mode:** the labels are almost invisible and the fields turn dark
    on a light page. `dark:` classes are left in `pages/login.tsx`, `pages/signup.tsx` and
    `components/pill-tags-input.tsx`; no page has a dark theme. Remove them.
-   **Signing in on a narrow phone:** the form is a fixed 384 px (`w-96`), so it's cut off at 375 px
    (by 9) and at 320 (by 64), and touches the edges at 390.
-   **A profile that doesn't exist answers 500** "Internal Server Error". It should be a 404.
-   **Long tags at 320 px:** `continuous-delivery` wraps out of its box and under the next tag.

## 2. Easy to lose work or get stuck

-   **Delete has no way back:** one tap on the bin, beside Edit on a phone, and the tack is gone.
    Show "Deleted" with **Undo** for a few seconds, and delete only after that. No confirm step.
-   **Editing tags can't be cancelled:** Escape does nothing and there's no Cancel.
-   **The count stays** ("30 tacks") after one is deleted.
-   **A search that finds nothing shows an empty page.** Say so, and offer to clear it. A new
    account's empty profile should say how to save a first link.
-   **The sign-in form isn't a form:** Enter and password managers can't be relied on (no `<form>`,
    no `autocomplete`, the email field is plain text). The button is the faintest thing on the page,
    and "Login unsuccessful" is unstyled text a screen reader doesn't announce.
-   **After signing up with a password you land on an empty login form.** Local and previews only:
    prod makes accounts with Google.

## 3. Missing for everyone, quick to add

-   **Page titles:** home, profiles, tags and settings have none, so tabs, history and shared links
    show an address.
-   **`lang="en"`** on the page (no `pages/_document.tsx`).
-   **404 and 500 pages** are the framework's own: white, another font, no way back.
-   **Contrast:** the sidebar's tag counts (`zinc-400`) are too faint.
-   **Keyboard:** the docs' code blocks scroll sideways but can't be reached with Tab.
-   **Headings:** sign-in and sign-up have none.

## 4. Nicer

-   **A tack's title isn't a link;** only the small grey address under it is. Make the title the
    link.
-   **Two date lines and four icons per tack** make a phone show five tacks. Put the date on the
    tags' line, and keep the icons to Preview, Edit and Delete (below).
-   **A tack with no title** has a gap where the title goes: show its address there.
-   **Sign-in and sign-up look like another app** (slate, pill buttons). Use tack's own button.
-   **Words:** "Login", "Log in", "Sign Up", "Sign up": one spelling each.

## 5. A preview for each tack

There is one already: the magnifier opens the site in a frame under the tack. It reads as "search",
and many sites refuse frames, so it's often blank. Next to it, "Read text" shows the page's text.

-   **Do:** one **Preview** button with an eye, in place of the two. It shows the page's text, with
    a link to open the site. No blank frames.
-   **Don't, for now:** a picture or summary on every tack. It means fetching and keeping an image
    per link, or telling every site that you're looking at your list, and a phone would show two
    tacks instead of five.
-   **To settle first:** reading text needs a login, so a visitor to a profile would have no
    preview.

## How to do it

One PR for each of 1 to 3, in that order; 4 and 5 after the owner has picked. The header that shows
"Login" for a moment is its own item: [header-flashes-logged-out](header-flashes-logged-out.md).
