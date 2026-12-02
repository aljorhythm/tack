import { test, expect } from "@playwright/test";

test("health shows mongodb and the running version", async ({ request }) => {
    const response = await request.get(`/api/health`);
    expect(response.ok()).toBeTruthy();
    const body = await response.json();
    expect(body.mongodb).toBe("OK");
    expect(body.version.sha).toMatch(/^([0-9a-f]{40}|dev)$/);
    expect(new Date(body.version.builtAt).getTime()).not.toBeNaN();
});
