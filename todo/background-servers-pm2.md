---
status: next
---

# Background servers through pm2: start, look, pause

The owner's rule for every app (2026-12-24): a local server that runs in the background goes through
a process manager, pm2, named for its app. Start it, look or collect the evidence, then **pause**
it: it stays in pm2's list, stopped, so the port and CPU are free and resuming needs no setup.
"Using pm2 to start and pause (eg. after collecting evidence) is a great pattern."

**Today:** `tack-dev`, `tack-start` and `tack-explore` run in the foreground, and `tack-e2e` starts
and stops its own server. Nothing lists what's running, and a server left up after screenshots keeps
its port and memory on a machine several sessions share.

**The commands to add** (in `commands.sh`, with `tack-help` and the docs):

-   `tack-start`: the app in the background under pm2, healthy before it returns (poll `/health`),
    printing its URL.
-   `tack-pause` and `tack-resume`: stop it but keep it in the list; start it again.
-   `tack-status` and `tack-logs`: what's running, and its recent output.
-   `tack-stop`: remove it from pm2.
-   pm2 process names start with `tack`, so `pm2 ls` shows whose each is.
-   The evidence and screenshot commands use the paused-or-running server and pause it when they
    finish.

**Decide when picked up:**

-   Names: `tack-start` already exists (a production build in the foreground). Either it becomes the
    pm2 one and the foreground run gets another name, or the pm2 commands take other names.
-   pm2 as a pinned dev dependency (run with `npx pm2`) or a global install with a version check.
    The owner's apps do one each.
-   Whether a crashed dev server restarts by itself. One app sets `autorestart: false`, so a crash
    is noticed.

**Examples:** two of the owner's other apps already work this way: one keeps its pm2 config in an
`ecosystem.config.cjs` beside the app, the other writes a config file per start so a branch preview
gets its own name and port.

**Done when** the commands exist and are documented, the agent guide says "never leave a server
running that `tack-status` doesn't show", and the evidence step pauses the server.
