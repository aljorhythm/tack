import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { API_KEY, NEW_API_KEY } from "../lib/identity/api-key";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

// API keys, for scripts and agents: made by a signed-in person, each with the scopes it was given,
// working until it's revoked. A key manages keys only with the keys scopes, and never the account.

const KEYS = z.array(API_KEY);

function makeKey(request: APIRequestContext, token: string, data: unknown) {
    return request.post("/api/user/keys", { headers: { token }, data });
}

async function newKey(request: APIRequestContext, token: string, scopes: string[]) {
    const response = await makeKey(request, token, { name: "a script", scopes });
    expect(response.status()).toBe(201);
    return await jsonOf(response, NEW_API_KEY);
}

test("a key is shown once when it's made, works in the token header, and is listed without it", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const made = await newKey(request, token, ["tacks:read"]);
    expect(made.key).toMatch(/^tack_[A-Za-z0-9_-]{43}$/);
    expect(made).toMatchObject({ name: "a script", scopes: ["tacks:read"], lastUsedAt: null });

    const tacks = await request.get("/api/tack/tacks", { headers: { token: made.key } });
    expect(tacks.status()).toBe(200);
    const bearer = await request.get("/api/user", {
        headers: { authorization: `Bearer ${made.key}` },
    });
    expect(bearer.status()).toBe(200);

    const listed = await jsonOf(await request.get("/api/user/keys", { headers: { token } }), KEYS);
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ id: made.id, name: "a script", start: made.key.slice(0, 9) });
    expect(present(listed[0]).lastUsedAt).not.toBeNull();
    expect(JSON.stringify(listed)).not.toContain(made.key);
});

test("a key can do only what its scopes allow", async ({ request }) => {
    const { token } = await signUp(request);
    const readOnly = await newKey(request, token, ["tacks:read"]);
    const writer = await newKey(request, token, ["tacks:write"]);

    const refused = await createTack(request, { inputString: `${invalidUrl()} #a` }, readOnly.key);
    expect(refused.status()).toBe(403);
    expect(await refused.json()).toEqual(refusal("this key can't tacks:write"));

    const added = await createTack(request, { inputString: `${invalidUrl()} #a` }, writer.key);
    expect(added.status()).toBe(200);
    const { id } = z.object({ id: z.string() }).parse(await added.json());
    const list = await request.get("/api/tack/tacks", { headers: { token: writer.key } });
    expect(list.status()).toBe(403);
    const remove = await request.delete(`/api/user/tack/${id}`, {
        headers: { token: writer.key },
    });
    expect(await remove.json()).toEqual(refusal("this key can't tacks:delete"));
});

test("a key manages keys only with the keys scopes, and never the account", async ({ request }) => {
    const { token } = await signUp(request);
    const tacksOnly = await newKey(request, token, ["tacks:read", "tacks:write", "tacks:delete"]);
    for (const [response, error] of [
        [
            await makeKey(request, tacksOnly.key, { name: "x", scopes: ["tacks:read"] }),
            "keys:write",
        ],
        [await request.get("/api/user/keys", { headers: { token: tacksOnly.key } }), "keys:read"],
        [
            await request.delete(`/api/user/keys/${tacksOnly.id}`, {
                headers: { token: tacksOnly.key },
            }),
            "keys:delete",
        ],
    ] as const) {
        expect(response.status()).toBe(403);
        expect(await response.json()).toEqual(refusal(`this key can't ${error}`));
    }

    const manager = await newKey(request, token, ["keys:read", "keys:write", "keys:delete"]);
    const login = await request.post("/api/login-links", { headers: { token: manager.key } });
    expect(login.status()).toBe(403);
    expect(await login.json()).toEqual(refusal("an API key can't do this"));

    const listed = await request.get("/api/user/keys", { headers: { token: manager.key } });
    expect((await jsonOf(listed, KEYS)).map(({ id }) => id)).toEqual([tacksOnly.id, manager.id]);
    const revoked = await request.delete(`/api/user/keys/${tacksOnly.id}`, {
        headers: { token: manager.key },
    });
    expect(revoked.status()).toBe(204);
});

test("a key makes keys only with scopes it has itself, so it never makes a stronger one", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const maker = await newKey(request, token, ["keys:write", "tacks:read"]);

    const stronger = await makeKey(request, maker.key, {
        name: "stronger",
        scopes: ["tacks:read", "tacks:delete", "keys:read"],
    });
    expect(stronger.status()).toBe(403);
    expect(await stronger.json()).toEqual(
        refusal("a key can only give the scopes it has: not tacks:delete, keys:read"),
    );

    const reader = await makeKey(request, maker.key, { name: "reader", scopes: ["tacks:read"] });
    expect(reader.status()).toBe(201);
    const made = await jsonOf(reader, NEW_API_KEY);
    const tacks = await request.get("/api/tack/tacks", { headers: { token: made.key } });
    expect(tacks.status()).toBe(200);
});

test("a revoked key stops working at once; another user can't revoke yours", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const other = await signUp(request);
    const made = await newKey(request, token, ["tacks:read"]);

    const notTheirs = await request.delete(`/api/user/keys/${made.id}`, {
        headers: { token: other.token },
    });
    expect(notTheirs.status()).toBe(404);
    const me = () => request.get("/api/user", { headers: { token: made.key } });
    expect((await me()).status()).toBe(200);

    const revoked = await request.delete(`/api/user/keys/${made.id}`, { headers: { token } });
    expect(revoked.status()).toBe(204);
    expect((await me()).status()).toBe(401);
    const unknown = await request.get("/api/user", {
        headers: { token: "tack_not-a-key-not-a-key-not-a-key-not-a-key-0" },
    });
    expect(unknown.status()).toBe(401);
});

test("a key needs a name and at least one scope tack knows", async ({ request }) => {
    const { token } = await signUp(request);
    for (const data of [
        { name: "", scopes: ["tacks:read"] },
        { name: "x", scopes: [] },
        { name: "x", scopes: ["account:delete"] },
        { scopes: ["tacks:read"] },
    ]) {
        expect((await makeKey(request, token, data)).status(), JSON.stringify(data)).toBe(400);
    }
});

test("logged out, keys can't be made or listed", async ({ request }) => {
    expect((await request.get("/api/user/keys")).status()).toBe(401);
    expect((await makeKey(request, "", { name: "x", scopes: ["tacks:read"] })).status()).toBe(401);
});
