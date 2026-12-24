---
status: later
---

# Report what fails in the browser to our own server

When the page breaks for someone, nothing tells us: no error, no failed request, no build. nolja and
yat6-me now send these to their own server, and the playbook's
[Deploy and operations](https://github.com/aljorhythm/aljorhythm-playbook#deploy-and-operations)
section has the shared rule.

What's wanted, in the playbook's shape:

-   Uncaught errors, rejected promises and failed API requests reach a `POST` endpoint of the app
    and are kept (in its database or its logs), with no hosted product or third party.
-   Each report says which build it came from (the commit the app already shows at the foot of the
    page).
-   Capped per page load (about 20, the same error once); messages and stacks cut short.
-   Nothing anyone typed: no form contents, no query strings, no names.

How the two apps did it, to borrow from:

-   yat6-me: `web/src/reports.ts` and `POST /client-errors`, each failed request matched to the
    server's log line by `X-Request-Id` (https://github.com/aljorhythm/yat6-me/commit/356e01b).
-   nolja: errors, dropped connections and lag samples in a `client_reports` table, summed on `/ops`
    (https://github.com/shiponlywhat/nolja/blob/main/docs/adr/ADR-20261222-phone-reports.md).

Raised from the playbook on 2026-12-24 (aljorhythm-playbook #117 made it a shared practice).
