---
status: now
---

# Local WebKit (iPhone 11) browser tests fail on this Mac

Local WebKit (iPhone 11) browser tests fail on this Mac: every click reports "`<html>` intercepts
pointer events", even on pages a change doesn't touch (seen 2026-12-05 on navbar, profile, explore).
CI's Linux WebKit passes, so PR checks are the iPhone result; find the cause (macOS / Playwright
1.65 WebKit build?) so local runs are usable again
