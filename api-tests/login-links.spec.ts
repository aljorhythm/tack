import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { USER } from "../lib/accounts/account";
import { LOGIN_LINK } from "../lib/web/login-link";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { present } from "../test-helpers/present";

// "Log in on another device": a signed-in user makes a link; opening it shows a button; the button
// signs that browser in as them, once.

async function makeLink(request: APIRequestContext, token: string) {
    const response = await request.post("/api/login-links", { headers: { token } });
    expect(response.status()).toBe(200);
    const body = await jsonOf(response, LOGIN_LINK);
    return { ...body, code: present(new URL(body.url).searchParams.get("code")) };
}

function useCode(request: APIRequestContext, code: string) {
    return request.post("/api/login-links/use", { form: { code }, maxRedirects: 0 });
}

test.describe("login links", () => {
    test("logged out, you can't make one", async ({ request }) => {
        const response = await request.post("/api/login-links");
        expect(response.status()).toBe(401);
    });

    test("a link to /login/link on this app, expiring in 10 minutes", async ({ request }) => {
        const { token } = await signUp(request);
        const before = Date.now();
        const { url, expiresAt, code } = await makeLink(request, token);

        expect(new URL(url).pathname).toBe("/login/link");
        expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
        const minutes = (new Date(expiresAt).getTime() - before) / 60_000;
        expect(minutes).toBeGreaterThan(9.9);
        expect(minutes).toBeLessThanOrEqual(10.1);
    });

    test("opening the link only shows the button: the code stays usable", async ({
        request,
        playwright,
        baseURL,
    }) => {
        const { token, username } = await signUp(request);
        const { code } = await makeLink(request, token);

        for (let i = 0; i < 2; i++) {
            const page = await request.get(`/login/link?code=${code}`);
            expect(page.status()).toBe(200);
            // the code never goes to another site in a Referer; tack's own form still sends its
            // Origin (no-referrer would make it "null", refused as from another site)
            expect(page.headers()["referrer-policy"]).toBe("same-origin");
            expect(page.headers()["set-cookie"]).toBeUndefined();
            expect(await page.text()).toContain(`Log in as @<!-- -->${username}`);
        }

        // the other device: its own cookies, signed in only by the link
        const device = await playwright.request.newContext({ baseURL: present(baseURL) });
        const used = await useCode(device, code);
        expect(used.status()).toBe(303);
        expect(used.headers()["location"]).toBe(`/profile/${username}`);
        expect(used.headers()["referrer-policy"]).toBe("no-referrer");
        expect(used.headers()["set-cookie"]).toMatch(/session_token=[^;]+;.*HttpOnly/i);

        const me = await device.get("/api/user");
        expect((await jsonOf(me, USER)).username).toBe(username);
        await device.dispose();
    });

    test("a link works once", async ({ request }) => {
        const { token } = await signUp(request);
        const { code } = await makeLink(request, token);

        expect((await useCode(request, code)).status()).toBe(303);

        const again = await useCode(request, code);
        expect(again.status()).toBe(303);
        expect(again.headers()["location"]).toBe(`/login/link?code=${code}`);
        expect(again.headers()["set-cookie"]).toBeUndefined();
        expect(await (await request.get(`/login/link?code=${code}`)).text()).toContain(
            "This link has expired or was already used",
        );
    });

    test("a link signs in only as the user who made it", async ({
        request,
        playwright,
        baseURL,
    }) => {
        const alice = await signUp(request);
        const bob = await signUp(request); // the request's cookie is now bob's session
        const { code } = await makeLink(request, alice.token);

        const device = await playwright.request.newContext({ baseURL: present(baseURL) });
        await useCode(device, code);
        const me = await device.get("/api/user");
        expect((await jsonOf(me, USER)).username).toBe(alice.username);
        await device.dispose();
        expect(alice.username).not.toBe(bob.username);
    });

    test("an unknown or missing code signs nobody in", async ({ request }) => {
        const unknown = await useCode(request, "not-a-real-code");
        expect(unknown.status()).toBe(303);
        expect(unknown.headers()["set-cookie"]).toBeUndefined();

        const missing = await request.post("/api/login-links/use", { maxRedirects: 0 });
        expect(missing.headers()["set-cookie"]).toBeUndefined();

        const page = await request.get("/login/link");
        expect(await page.text()).toContain("This link has expired or was already used");
    });

    test("the button only POSTs: GET doesn't use a code", async ({ request }) => {
        const response = await request.get("/api/login-links/use?code=x", { maxRedirects: 0 });
        expect(response.status()).toBe(405);
    });
});
