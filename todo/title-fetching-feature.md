---
status: now
---

# Every pin gets its title, sooner or later

A review on 2026-12-06 found no title on 255 of 713 tacks (35%), mostly YouTube, LinkedIn, Medium
and SVPG, and "Just a moment..." as the title of 14. The owner asked for reliable titles, which may
come later than the pin (2027-01-02).

**Slices, a PR each:**

1.  **Done (2027-01-02): a missing title is asked for again** in the background
    ([product.md](../product.md)), the old ones too.
2.  **A challenge page's title isn't a title** ("Just a moment...", "Attention Required!"): treat it
    as missing, and ask again for the ones saved so.
3.  **YouTube through its oEmbed endpoint,** which answers with the title alone, where the page is
    1.5 MB and may ask for consent first.
4.  **An untitled pin shows its whole address.** The part after `?` is left out now, so every
    untitled YouTube video reads `https://www.youtube.com/watch`.
5.  **The Chrome extension sends the tab's title,** which works for sites that refuse a server
    (LinkedIn, Medium).

**Done when** the owner's untitled pins are down to pages that are gone or refuse a server.
