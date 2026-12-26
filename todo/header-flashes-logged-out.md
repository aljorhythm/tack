---
status: later
---

# The header shows "Login" and "Sign Up" for a moment when you're logged in

The server sends every page with the logged-out header; your name replaces it once the page's
scripts have run (`lib/client/useSessionUser.ts`). On a slow phone that's a visible flash. It also
made a browser test fail, which stopped a deploy on 2026-12-26 (the test waits now).

To fix it: the server already knows who asks for most pages (`getTackServerSideProps`), so it could
send the header with your name.
