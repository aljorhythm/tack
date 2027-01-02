---
status: next # now | next | later
owner: Pick one name from the short list
---

# Choose the domain name

Production answers at the host's address, which carries the host's name and changes if the host
does. [production-domain.md](production-domain.md) has the move to a domain of our own, and its
first line waits on this: which domain. This item is only the choosing.

**What choosing two other domains taught,** so it isn't found again:

-   **The name is the product's name, as people already type it.** Don't bend it to get a `.com`:
    for a short name the `.com` is taken, and a different ending on the right name beat a changed
    name both times. A common word like this one is the hard case: most endings will be taken or
    premium, so expect to need a variant.
-   **Check before asking.** The registrar's API says, for each candidate, whether it is free and
    what it costs. Bring the owner a short list of three to five that are free, not a question with
    no options.
-   **Show two prices for each: the first year and the renewal.** The renewal is what is paid every
    year after. One ending was about $9 then $13 a year; another, for the same name, about $52 a
    year. A "premium" name shows up in the same check, at a price of its own.
-   **`.dev` and `.app` are https-only** in every browser. That suits us: the host issues the
    certificate within a minute of the DNS records resolving.
-   **The root of the domain needs an `ALIAS` record,** so the DNS has to be somewhere that offers
    one. The registrar used so far does.
-   **Say it aloud and read it in a link.** It will be said to people and pasted into agent
    settings.
-   **Look for the same name where else it will be used:** the package registry, the code host, and
    anyone already trading under it.
-   **Choose early.** An agent's connection and a sign-in are tied to the address they were made
    with, so every person who connects before the move is one more to carry over. The old address
    keeps working beside the new one.
-   **Buying is the owner's to approve.** The registrar's API buys only from prepaid credit on a
    verified account, and its keys control every domain there: they stay with the owner, never in
    this app's secrets.

**The steps:**

1. List candidates: the name with each sensible ending, and one or two variants only if none is
   free.
2. Check each with the registrar's API; drop the taken ones; note both prices.
3. Give the owner the short list with a recommendation and the reason. The owner picks.
4. Write the choice and why in the docs, with what was turned down.

**Not in this item:** buying it and moving production, which are
[production-domain.md](production-domain.md).

**Done when** the owner has picked a name from a list of free ones with both prices shown, and the
choice is written down.
