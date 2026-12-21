import { test, expect } from "@playwright/test";

// Every page and API answer says: no other site may show tack in a frame (to trick a click), don't
// guess a file's type, and send other sites only tack's origin as the referrer.
for (const path of ["/", "/docs", "/login", "/api/health"]) {
    test(`${path} is sent with security headers`, async ({ request }) => {
        const headers = (await request.get(path, { maxRedirects: 0 })).headers();
        expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
        expect(headers["x-frame-options"]).toBe("DENY");
        expect(headers["x-content-type-options"]).toBe("nosniff");
        expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    });
}
