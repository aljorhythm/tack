import { test, expect } from "@playwright/test";
import { faker } from "@faker-js/faker";
import { signUp } from "../test-helpers/api-user";

// tack signs people up and in at /api/user and /api/token, with its own rules. Of Better Auth's own
// routes it serves only sign-out (tested in auth.spec.ts).
test("Better Auth's sign-up doesn't answer: it would skip tack's password rule", async ({
    request,
}) => {
    const name = faker.string.alphanumeric(12);
    const account = { email: `${name}@example.com`.toLowerCase(), password: "alllowercase" };
    const response = await request.post("/api/auth/sign-up/email", {
        data: { ...account, name, username: name },
    });
    expect.soft(response.status()).toBe(404);
    expect((await request.post("/api/token", { data: account })).status()).toBe(400);
});

test("nor do its other routes, logged in or not", async ({ request }) => {
    const { email, password, token } = await signUp(request);
    const headers = { authorization: `Bearer ${token}` };
    const calls: [string, string, object?][] = [
        ["POST", "sign-in/email", { email, password }],
        ["POST", "sign-in/username", { username: "someone", password }],
        ["POST", "is-username-available", { username: "someone" }],
        ["POST", "update-user", { name: "x" }],
        ["POST", "change-password", { currentPassword: password, newPassword: "alllowercase" }],
        ["POST", "login-link/use", { code: "x" }],
        ["GET", "get-session"],
        ["GET", "list-sessions"],
        ["GET", "ok"],
    ];
    for (const [method, path, data] of calls) {
        const response = await request.fetch(`/api/auth/${path}`, { method, headers, data });
        expect.soft(response.status(), `${method} ${path}`).toBe(404);
    }
    const login = await request.post("/api/token", { data: { email, password } });
    expect(login.status(), "the password is unchanged").toBe(200);
});
