import { test, expect } from "@playwright/test";
import { LOGIN_LINK } from "../lib/web/login-link";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

// Another site can't log you in to an account of its choosing (a form on its page that posts to
// tack): a login or a login link's button posted from another site is refused and sets no session.
// Scripts and agents send no Origin, and log in as before.

const ANOTHER_SITE = { origin: "https://another-site.example" };

test("a login posted from another site is refused, and sets no session", async ({ request }) => {
    const { email, password } = await signUp(request);

    const response = await request.post("/api/token", {
        form: { email, password },
        headers: ANOTHER_SITE,
    });
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual(refusal("not from tagpin"));
    expect(response.headers()["set-cookie"]).toBeUndefined();
});

test("a login from tack's own pages, or from a script (no Origin), works", async ({
    request,
    baseURL,
}) => {
    const { email, password } = await signUp(request);

    const fromTack = await request.post("/api/token", {
        data: { email, password },
        headers: { origin: new URL(present(baseURL)).origin },
    });
    expect(fromTack.status()).toBe(200);
    const fromScript = await request.post("/api/token", { data: { email, password } });
    expect(fromScript.status()).toBe(200);
});

test("a login link's button posted from another site is refused, and the link still works", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const made = await jsonOf(
        await request.post("/api/login-links", { headers: { token } }),
        LOGIN_LINK,
    );
    const code = present(new URL(made.url).searchParams.get("code"));

    const fromAnotherSite = await request.post("/api/login-links/use", {
        form: { code },
        headers: ANOTHER_SITE,
        maxRedirects: 0,
    });
    expect(fromAnotherSite.status()).toBe(403);
    expect(fromAnotherSite.headers()["set-cookie"]).toBeUndefined();

    const used = await request.post("/api/login-links/use", { form: { code }, maxRedirects: 0 });
    expect(used.status()).toBe(303);
    expect(used.headers()["set-cookie"]).toBeDefined();
});
