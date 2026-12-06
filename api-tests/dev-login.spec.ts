import { test, expect } from "@playwright/test";

// The demo login exists only on a local app with its own local database (tack-explore, tack-e2e).
// CI also runs these tests against the Vercel preview, where it must be switched off.
const local = /localhost|127\.0\.0\.1/.test(process.env.TEST_HOST || "");
const DEMO = { email: "demo@example.com", password: "DemoPass123", username: "demo" };

test.describe("demo login (local exploring)", () => {
    test("locally: signs you in as demo and opens the demo profile", async ({ request }) => {
        test.skip(!local, "only on a local app");
        await request.post("/api/user", { data: DEMO }); // already there is fine

        const response = await request.get("/api/local/demo-login", { maxRedirects: 0 });
        expect(response.status()).toBe(307);
        expect(response.headers()["location"]).toBe("/profile/demo");
        const token = /token=([^;]+)/.exec(response.headers()["set-cookie"] || "")?.[1];
        expect(token).toBeTruthy();

        const me = await request.get("/api/user", { headers: { token: token! } });
        expect((await me.json()).username).toBe("demo");
    });

    test("on a deployment it doesn't exist", async ({ request }) => {
        test.skip(local, "only on a deployment");
        const response = await request.get("/api/local/demo-login", { maxRedirects: 0 });
        expect(response.status()).toBe(404);
    });
});
