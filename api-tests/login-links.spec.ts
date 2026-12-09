import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { signUp } from "../test-helpers/api-user";

// "Log in on another device": a signed-in user makes a link; opening it shows a button; the button
// signs that browser in as them, once.

async function makeLink(request: APIRequestContext, token: string) {
    const response = await request.post("/api/login-links", { headers: { token } });
    expect(response.status()).toBe(200);
    const body: { url: string; expiresAt: string } = await response.json();
    return { ...body, code: new URL(body.url).searchParams.get("code")! };
}

function useCode(request: APIRequestContext, code: string) {
    return request.post("/api/login-links/use", { form: { code }, maxRedirects: 0 });
}

function tokenFrom(setCookie: string | undefined) {
    return /(?:^|\n)token=([^;]+)/.exec(setCookie || "")?.[1];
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

    test("opening the link only shows the button: the code stays usable", async ({ request }) => {
        const { token, username } = await signUp(request);
        const { code } = await makeLink(request, token);

        for (let i = 0; i < 2; i++) {
            const page = await request.get(`/login/link?code=${code}`);
            expect(page.status()).toBe(200);
            expect(page.headers()["referrer-policy"]).toBe("no-referrer");
            expect(page.headers()["set-cookie"]).toBeUndefined();
            expect(await page.text()).toContain(`Log in as @<!-- -->${username}`);
        }

        const used = await useCode(request, code);
        expect(used.status()).toBe(303);
        expect(used.headers()["location"]).toBe(`/profile/${username}`);
        expect(used.headers()["referrer-policy"]).toBe("no-referrer");
        expect(used.headers()["set-cookie"]).toMatch(/^token=[^;]+; Path=\/; SameSite=Lax/);

        const me = await request.get("/api/user", {
            headers: { token: tokenFrom(used.headers()["set-cookie"])! },
        });
        expect((await me.json()).username).toBe(username);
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

    test("a link signs in only as the user who made it", async ({ request }) => {
        const alice = await signUp(request);
        const bob = await signUp(request);
        const { code } = await makeLink(request, alice.token);

        const used = await useCode(request, code);
        const me = await request.get("/api/user", {
            headers: { token: tokenFrom(used.headers()["set-cookie"])! },
        });
        expect((await me.json()).username).toBe(alice.username);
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
