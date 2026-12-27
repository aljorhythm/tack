import { faker } from "@faker-js/faker";
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { SIGN_UP_RESPONSE, TOKEN_RESPONSE } from "../lib/accounts/account";
import { generatePassword } from "../test-helpers/user";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

let email = `${Date.now().toString()}${faker.internet.email()}`;
let password = generatePassword();
let username = email.replace(/@.*$/, "").replaceAll(/[\W_]/g, "");

test.describe.serial("sign up, login and token issuance", () => {
    test("should fail to create user with invalid fields", async ({ request }) => {
        const response = await request.post(`/api/user`, {
            data: {},
        });
        expect(response.status()).toEqual(400);
        expect(await response.json()).toEqual({
            errors: {
                username: "username must be non-empty alphanumeric",
                password:
                    "password must be at least 8 characters long, contain 1 lowercase, 1 uppercase and 1 digit",
                email: "invalid email",
            },
        });
    });

    test("should create user with valid fields", async ({ request }) => {
        const response = await request.post(`/api/user`, {
            data: {
                email: email,
                password: password,
                username,
            },
        });

        expect(response.ok()).toBeTruthy();
        const data = await jsonOf(response, SIGN_UP_RESPONSE);
        expect(data.id).toBeTruthy();
        expect(data.errors).toEqual({});
    });

    test("should fail to create user with taken username/e-mail", async ({ request }) => {
        const response = await request.post(`/api/user`, {
            data: {
                email: email,
                password: password,
                username,
            },
        });

        expect(response.ok()).not.toBeTruthy();
        expect(await response.json()).toEqual({
            errors: {
                username: "username already taken",
                email: "email already taken",
            },
        });
    });

    test("should fail to create user with a taken username and a new e-mail", async ({
        request,
    }) => {
        const response = await request.post(`/api/user`, {
            data: { email: `new${email}`, password, username },
        });

        expect(response.ok()).not.toBeTruthy();
        expect(await response.json()).toEqual({
            errors: { username: "username already taken" },
        });
    });

    test("should fail to create user with a taken e-mail and a new username", async ({
        request,
    }) => {
        const response = await request.post(`/api/user`, {
            data: { email, password, username: `new${username}` },
        });

        expect(response.ok()).not.toBeTruthy();
        expect(await response.json()).toEqual({
            errors: { email: "email already taken" },
        });
    });

    let token: string = "";

    test("should auth user and return token", async ({ request }) => {
        const response = await request.post(`/api/token`, {
            data: {
                email: email,
                password: password,
            },
        });
        expect(response.ok()).toBeTruthy();
        ({ token } = await jsonOf(response, TOKEN_RESPONSE));
        expect(token).toBeTruthy();
    });

    test("should get user details with token", async ({ request }) => {
        await Promise.all(
            Array.from({ length: 100 }).map(async () => {
                const response = await request.get(`/api/user`, {
                    headers: { token: token },
                });
                expect(response.ok()).toBeTruthy();
                const body: unknown = await response.json();
                expect(body).toMatchObject({
                    email: email.toLowerCase(), // stored in lowercase, as Better Auth looks it up
                    id: expect.any(String),
                });
                expect(body).not.toHaveProperty("password");
            }),
        );
    });

    test("should fail to auth non-existing user", async ({ request }) => {
        const response = await request.post(`/api/token`, {
            data: {
                email: `${email}.net`,
                password: generatePassword(),
            },
        });
        expect(response.ok()).not.toBeTruthy();
    });
});

test.describe("sessions", () => {
    test("logging in sets a session cookie page scripts can't read; logging out ends the session", async ({
        playwright,
        baseURL,
    }) => {
        const request = await playwright.request.newContext({ baseURL: present(baseURL) });
        const { email, password } = await signUp(request);
        await request.dispose();

        const browser = await playwright.request.newContext({ baseURL: present(baseURL) });
        const login = await browser.post(`/api/token`, { data: { email, password } });
        expect(login.ok()).toBeTruthy();
        const { token } = await jsonOf(login, TOKEN_RESPONSE);
        const cookie = login.headersArray().find((h) => h.name.toLowerCase() === "set-cookie");
        expect(cookie?.value).toMatch(/HttpOnly/i);

        expect((await browser.get(`/api/user`)).ok()).toBeTruthy();
        // a browser sends its Origin; Better Auth refuses a cookie-carrying POST without one
        const signOut = await browser.post(`/api/auth/sign-out`, {
            data: {},
            headers: { origin: present(baseURL) },
        });
        expect(signOut.ok()).toBeTruthy();
        expect((await browser.get(`/api/user`)).status()).toEqual(401);
        expect((await browser.get(`/api/user`, { headers: { token } })).status()).toEqual(401);
        await browser.dispose();
    });

    test("an unknown token is logged out, not an error", async ({ request }) => {
        const response = await request.get(`/api/user`, { headers: { token: "not-a-session" } });
        expect(response.status()).toEqual(401);
    });
});

test.describe("guessing a password", () => {
    test("after 10 wrong passwords even the right one is refused for a while; other accounts still log in", async ({
        request,
    }) => {
        const { email, password } = await signUp(request);
        const login = (data: { email: string; password: string }) =>
            request.post(`/api/token`, { data });

        // all at once: a burst gets no more tries than one at a time
        const guesses = await Promise.all(
            Array.from({ length: 15 }, () => login({ email, password: generatePassword() })),
        );
        const statuses = guesses.map((response) => response.status()).sort();
        expect(statuses).toEqual([...Array<number>(10).fill(400), ...Array<number>(5).fill(429)]);

        const refused = await login({ email, password });
        expect(refused.status()).toEqual(429);
        const retryAfter = Number(refused.headers()["retry-after"]);
        expect(retryAfter).toBeGreaterThan(0);
        expect(retryAfter).toBeLessThanOrEqual(15 * 60);

        const other = await signUp(request);
        expect((await login(other)).status()).toEqual(200);
    });

    test("logging in clears the wrong passwords before it", async ({ request }) => {
        const { email, password } = await signUp(request);
        const login = (data: { email: string; password: string }) =>
            request.post(`/api/token`, { data });

        for (let round = 0; round < 2; round++) {
            for (let i = 0; i < 6; i++) {
                const wrong = await login({ email, password: generatePassword() });
                expect(wrong.status()).toEqual(400);
            }
            expect((await login({ email, password })).status()).toEqual(200);
        }
    });

    // they would skip the limit, and tack's sign-up rules
    for (const path of ["sign-in/email", "sign-in/username", "sign-up/email"]) {
        test(`Better Auth's own /api/auth/${path} is off`, async ({ request, baseURL }) => {
            const response = await request.post(`/api/auth/${path}`, {
                data: {},
                headers: { origin: present(baseURL) },
            });
            expect(response.status()).toEqual(404);
        });
    }
});

test.describe("endpoints that need a user answer 401 when logged out", () => {
    const tackId = "000000000000000000000000";
    const endpoints: Array<{ method: "get" | "post" | "patch" | "delete"; path: string }> = [
        { method: "get", path: `/api/user` },
        { method: "post", path: `/api/tack` },
        { method: "get", path: `/api/tack/tacks` },
        { method: "get", path: `/api/tack/${tackId}/text` },
        { method: "get", path: `/api/user/tack/${tackId}` },
        { method: "patch", path: `/api/user/tack/${tackId}` },
        { method: "delete", path: `/api/user/tack/${tackId}` },
        { method: "get", path: `/api/user/export` },
        { method: "get", path: `/api/user/tags` },
        { method: "post", path: `/api/user/import` },
    ];
    const logins: Array<{ why: string; headers: Record<string, string> }> = [
        { why: "without a token", headers: {} },
        { why: "with an invalid token", headers: { token: "not-a-token" } },
    ];

    for (const { method, path } of endpoints) {
        for (const { why, headers } of logins) {
            test(`${method.toUpperCase()} ${path} ${why}`, async ({ request }) => {
                const response = await request[method](path, { headers, data: {}, timeout: 5000 });
                expect(response.status()).toEqual(401);
                expect(await response.json()).toEqual(refusal("not logged in"));
            });
        }
    }
});

test.describe("sign-ups at the same time can't share an email or a username", () => {
    const attempts = 3;

    async function signUpAtOnce(
        request: APIRequestContext,
        accounts: Array<{ email: string; username: string }>,
    ) {
        const responses = await Promise.all(
            accounts.map((account) =>
                request.post(`/api/user`, { data: { ...account, password: generatePassword() } }),
            ),
        );
        return Promise.all(
            responses.map(async (response) => {
                const body = await jsonOf(response, SIGN_UP_RESPONSE);
                return { status: response.status(), body };
            }),
        );
    }

    test("same email: one account, the others are told the email is taken", async ({ request }) => {
        const email = `${Date.now().toString()}${faker.internet.email()}`;
        const results = await signUpAtOnce(
            request,
            Array.from({ length: attempts }, (_, i) => ({
                email,
                username: `same${Date.now().toString()}${i}`,
            })),
        );

        expect(results.filter((r) => r.status === 200)).toHaveLength(1);
        expect(results.filter((r) => r.status !== 200)).toEqual(
            Array(attempts - 1).fill({
                status: 400,
                body: { errors: { email: "email already taken" } },
            }),
        );
    });

    // Better Auth answers a taken email with a made-up account, not an error. A sign-up only gets
    // that far when the email is taken just after tack's own check, so these start 5 ms apart.
    test("same email, moments apart: nobody is told they have an account that doesn't exist", async ({
        request,
    }) => {
        const email = `${Date.now().toString()}${faker.internet.email()}`;
        const statuses = await Promise.all(
            Array.from({ length: 30 }, async (_, i) => {
                await new Promise((resolve) => setTimeout(resolve, i * 5));
                const username = `apart${Date.now().toString()}${i}`;
                const data = { email, username, password: generatePassword() };
                return (await request.post("/api/user", { data })).status();
            }),
        );
        expect(statuses.filter((status) => status === 200)).toHaveLength(1);
    });

    test("same username: one account, the others are told the username is taken", async ({
        request,
    }) => {
        const username = `same${Date.now().toString()}`;
        const results = await signUpAtOnce(
            request,
            Array.from({ length: attempts }, (_, i) => ({
                email: `${i}${Date.now().toString()}${faker.internet.email()}`,
                username,
            })),
        );

        expect(results.filter((r) => r.status === 200)).toHaveLength(1);
        expect(results.filter((r) => r.status !== 200)).toEqual(
            Array(attempts - 1).fill({
                status: 400,
                body: { errors: { username: "username already taken" } },
            }),
        );
    });
});
