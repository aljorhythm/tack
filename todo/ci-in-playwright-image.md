---
status: next
---

# Run PR checks in the Playwright Docker image if installs stay slow

If CI installs stay slow (one took 14 min on a slow Ubuntu mirror), run PR checks in the Playwright
Docker image, which has browsers and system libraries preinstalled
