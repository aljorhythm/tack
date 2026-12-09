import { test, expect } from "@playwright/test";

// Next builds every file under pages/ as a page or API route, so code that isn't a route
// (domain, persistence, helpers, tests, hooks) lives in lib/ and must not be reachable.
test.describe("only real routes are served", () => {
    for (const path of [
        "/api/tack/persistence",
        "/api/tack/domain",
        "/api/tack/helpers",
        "/api/user/persistence",
        "/api/external/mongodb",
        "/api/client",
        "/api/token/token",
        "/api/url/url",
        "/request",
        "/useSessionUser",
        // replaced by login links (/api/login-links): no dev-only sign-in in the app
        "/api/local/demo-login",
    ]) {
        test(`${path} is not a route`, async ({ request }) => {
            const response = await request.get(path);
            expect(response.status()).toBe(404);
        });
    }
});
