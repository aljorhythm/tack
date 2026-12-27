import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import { NEW_API_KEY } from "../lib/identity/api-key";
import { KEY_TOKEN } from "../lib/identity/key-token";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { refusal } from "../lib/shared/error-message";
import { present } from "../test-helpers/present";

// Short-lived tokens from an API key: a script that calls often exchanges its key for a token that
// works for 15 minutes, checked by its signature alone. Sending the key itself works too.

async function newKey(request: APIRequestContext, token: string, scopes: string[]) {
    const response = await request.post("/api/user/keys", {
        headers: { token },
        data: { name: "a script", scopes },
    });
    expect(response.status()).toBe(201);
    return await jsonOf(response, NEW_API_KEY);
}

function exchange(request: APIRequestContext, token: string) {
    return request.post("/api/key-tokens", { headers: { token } });
}

test("a key is exchanged for a token that works for 15 minutes, with the key's scopes", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const { key } = await newKey(request, token, ["tacks:read"]);

    const before = Date.now();
    const response = await exchange(request, key);
    const after = Date.now();
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");
    const made = await jsonOf(response, KEY_TOKEN);
    expect(made.token).toMatch(/^tackt_/);
    // 15 minutes from the exchange, give or take the server's clock (on Vercel, not this machine's)
    const ends = new Date(made.expiresAt).getTime();
    const skew = 5_000;
    expect(ends).toBeGreaterThanOrEqual(before + 15 * 60_000 - skew);
    expect(ends).toBeLessThanOrEqual(after + 15 * 60_000 + skew);

    const sent: Record<string, string>[] = [
        { token: made.token },
        { authorization: `Bearer ${made.token}` },
    ];
    for (const headers of sent) {
        expect((await request.get("/api/tack/tacks", { headers })).status()).toBe(200);
    }
    const write = await createTack(request, { inputString: invalidUrl() }, made.token);
    expect(write.status()).toBe(403);
    expect(await write.json()).toEqual(refusal("this key can't tacks:write"));
});

test("a revoked key gets no more tokens; a token it got ends when it expires", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const made = await newKey(request, token, ["tacks:read"]);
    const { token: short } = await jsonOf(await exchange(request, made.key), KEY_TOKEN);

    const revoked = await request.delete(`/api/user/keys/${made.id}`, { headers: { token } });
    expect(revoked.status()).toBe(204);
    const again = await exchange(request, made.key);
    expect(again.status()).toBe(401);
    expect(await again.json()).toEqual(refusal("send an API key"));
    // checked by its signature alone: it works until it expires
    expect((await request.get("/api/tack/tacks", { headers: { token: short } })).status()).toBe(
        200,
    );
});

test("only an API key is exchanged: not a token from logging in, a token, or nothing", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const { key } = await newKey(request, token, ["tacks:read"]);
    const { token: short } = await jsonOf(await exchange(request, key), KEY_TOKEN);

    for (const sent of [token, short, ""]) {
        const response = await exchange(request, sent);
        expect(response.status()).toBe(401);
        expect(await response.json()).toEqual(refusal("send an API key"));
    }
});

test("a token whose scopes were changed is refused: its signature no longer fits", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const { key } = await newKey(request, token, ["tacks:read"]);
    const { token: short } = await jsonOf(await exchange(request, key), KEY_TOKEN);
    const [signature, payload] = short.slice("tackt_".length).split(".");
    const text = Buffer.from(present(payload), "base64url").toString();
    const stronger = Buffer.from(text.replace('"tacks:read"', '"tacks:delete"')).toString(
        "base64url",
    );

    const forged = await request.get("/api/tack/tacks", {
        headers: { token: `tackt_${signature}.${stronger}` },
    });
    expect(forged.status()).toBe(401);
    expect(await forged.json()).toEqual(refusal("not logged in"));
});
