import { test, expect } from "@playwright/test";
import { signInAsAdmin } from "../test-helpers/admin";
import { signUp } from "../test-helpers/api-user";
import { hasFakeGoogle } from "../test-helpers/google";

const PAGES = ["/admin", "/admin/analytics"];

test("logged out, the admin pages lead to login", async ({ request }) => {
    for (const path of PAGES) {
        const response = await request.get(path, { maxRedirects: 0 });
        expect(response.status(), path).toBe(307);
        expect(response.headers().location).toBe("/login");
    }
});

test("for any other account there are no admin pages", async ({ request }) => {
    await signUp(request);
    for (const path of PAGES) {
        expect((await request.get(path)).status(), path).toBe(404);
    }
});

test("the admin opens them", async ({ request }) => {
    test.skip(!hasFakeGoogle, "the fake Google is in local test servers only");
    await signInAsAdmin(request);
    for (const path of PAGES) {
        expect((await request.get(path)).status(), path).toBe(200);
    }
});
