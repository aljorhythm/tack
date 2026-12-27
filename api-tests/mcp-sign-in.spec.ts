import { createHash, randomBytes } from "crypto";
import type { APIRequestContext } from "@playwright/test";
import { test, expect } from "@playwright/test";
import * as z from "zod";
import { API_KEY, NEW_API_KEY } from "../lib/identity/api-key";
import { signUp } from "../test-helpers/api-user";
import { jsonOf } from "../test-helpers/json";
import { present } from "../test-helpers/present";

// Signing in from an app (claude.ai) instead of sending an API key: tack is its own OAuth server
// (product.md, 2026-12-26). The whole of it in a browser, with the official MCP client, is in
// e2e-tests/connect-app.spec.ts; this is what's refused.

const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const WELL_KNOWN = "/.well-known/oauth-protected-resource/api/mcp";
const URL_ANSWER = z.object({ url: z.string() });
const TOKEN = z.object({ access_token: z.string(), token_type: z.string(), scope: z.string() });
const OAUTH_ERROR = z.object({ error: z.string() });

const register = (request: APIRequestContext, redirect_uris: string[], client_name = "Claude") =>
    request.post("/api/oauth/register", { data: { client_name, redirect_uris } });

async function clientId(request: APIRequestContext, redirectUri = CLAUDE) {
    const response = await register(request, [redirectUri]);
    expect(response.status()).toBe(201);
    return (await jsonOf(response, z.object({ client_id: z.string() }))).client_id;
}

const verifier = () => randomBytes(32).toString("base64url");
const challengeOf = (code: string) => createHash("sha256").update(code).digest("base64url");

async function asking(request: APIRequestContext, codeVerifier: string) {
    return {
        client_id: await clientId(request),
        redirect_uri: CLAUDE,
        response_type: "code",
        code_challenge: challengeOf(codeVerifier),
        code_challenge_method: "S256",
        scope: "tacks:read",
        state: "s1",
    };
}

async function allow(request: APIRequestContext, token: string, asked: Record<string, string>) {
    const answer = await request.post("/api/oauth/authorize", {
        headers: { token },
        data: { ...asked, allow: true },
    });
    return new URL((await jsonOf(answer, URL_ANSWER)).url);
}

const exchange = (request: APIRequestContext, form: Record<string, string>) =>
    request.post("/api/oauth/token", { form: { grant_type: "authorization_code", ...form } });

const mcp = (request: APIRequestContext, token: string) =>
    request.post("/api/mcp", {
        headers: {
            authorization: `Bearer ${token}`,
            accept: "application/json, text/event-stream",
        },
        data: { jsonrpc: "2.0", id: 1, method: "tools/list" },
    });

test("no token at /api/mcp: a 401 that leads to where sign-in is described", async ({
    request,
}) => {
    const refused = await request.post("/api/mcp", { data: {} });
    expect(refused.status()).toBe(401);
    const challenge = refused.headers()["www-authenticate"];
    const [, address] = present(challenge?.match(/^Bearer resource_metadata="(.+)"$/));
    const described = new URL(present(address));
    expect(described.pathname).toBe(WELL_KNOWN);

    const resource = await jsonOf(
        await request.get(described.pathname),
        z.object({ resource: z.string(), authorization_servers: z.array(z.string()) }),
    );
    expect(resource).toEqual({
        resource: `${described.origin}/api/mcp`,
        authorization_servers: [described.origin],
    });
    const server = await jsonOf(
        await request.get("/.well-known/oauth-authorization-server"),
        z.record(z.string(), z.unknown()),
    );
    expect(server).toMatchObject({
        issuer: described.origin,
        authorization_endpoint: `${described.origin}/oauth/authorize`,
        token_endpoint: `${described.origin}/api/oauth/token`,
        registration_endpoint: `${described.origin}/api/oauth/register`,
        code_challenge_methods_supported: ["S256"],
    });
    // only /api/mcp takes such a token, so only it says so
    expect((await request.get("/api/user")).headers()["www-authenticate"]).toBeUndefined();
});

test("an app may only send people back to Claude, or to their own computer", async ({
    request,
}) => {
    for (const uri of [
        "https://evil.example/callback",
        "https://claude.ai.evil.example/api/mcp/auth_callback",
        "https://claude.ai/somewhere/else",
        "http://claude.ai/api/mcp/auth_callback",
        "http://localhost.evil.example/callback",
        "http://localhost@evil.example/callback",
        "javascript:alert(1)",
        "",
    ]) {
        const refused = await register(request, [uri]);
        expect.soft(refused.status(), uri).toBe(400);
        expect.soft((await jsonOf(refused, OAUTH_ERROR)).error, uri).toBe("invalid_redirect_uri");
    }
    await clientId(request, "http://localhost:5123/callback");
    await clientId(request, "http://127.0.0.1/callback");

    // nor does a page or an answer send anyone elsewhere, whatever the client id says
    const { token } = await signUp(request);
    const asked = { ...(await asking(request, verifier())), redirect_uri: "https://evil.example/" };
    const page = await request.get(`/oauth/authorize?${new URLSearchParams(asked)}`, {
        headers: { token },
        maxRedirects: 0,
    });
    expect(page.status()).toBe(400);
    const answer = await request.post("/api/oauth/authorize", {
        headers: { token },
        data: { ...asked, allow: true },
    });
    expect(answer.status()).toBe(400);
});

test("a code becomes a token once, for the app that asked, with its proof", async ({ request }) => {
    const { token } = await signUp(request);
    const mine = verifier();
    const asked = await asking(request, mine);
    const { client_id, redirect_uri } = asked;
    const other = await clientId(request, "http://localhost:5123/callback");

    for (const [why, wrong] of [
        ["another proof", { code_verifier: verifier() }],
        ["another app", { client_id: other }],
        ["another address", { redirect_uri: "https://claude.com/api/mcp/auth_callback" }],
    ] as const) {
        const code = present((await allow(request, token, asked)).searchParams.get("code"));
        const right = { client_id, redirect_uri, code_verifier: mine, code };
        const refused = await exchange(request, { ...right, ...wrong });
        expect.soft(refused.status(), why).toBe(400);
        expect.soft((await jsonOf(refused, OAUTH_ERROR)).error, why).toBe("invalid_grant");
        // and the try used it up
        expect.soft((await exchange(request, right)).status(), why).toBe(400);
    }

    const back = await allow(request, token, asked);
    expect(back.origin + back.pathname).toBe(CLAUDE);
    expect(back.searchParams.get("state")).toBe("s1");
    const form = {
        client_id,
        redirect_uri,
        code_verifier: mine,
        code: present(back.searchParams.get("code")),
    };
    const got = await exchange(request, form);
    expect(got.headers()["cache-control"]).toContain("no-store");
    const { access_token, ...rest } = await jsonOf(got, TOKEN);
    expect(rest).toEqual({ token_type: "Bearer", scope: "tacks:read" });
    expect((await exchange(request, form)).status()).toBe(400);
    expect((await mcp(request, access_token)).status()).toBe(200);
});

test("the token works only at /api/mcp, and stops when its owner revokes it", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const code_verifier = verifier();
    const asked = await asking(request, code_verifier);
    const { client_id, redirect_uri } = asked;
    const code = present((await allow(request, token, asked)).searchParams.get("code"));
    const { access_token } = await jsonOf(
        await exchange(request, { client_id, redirect_uri, code_verifier, code }),
        TOKEN,
    );

    const headers = { authorization: `Bearer ${access_token}` };
    for (const [method, path] of [
        ["GET", "/api/user"],
        ["GET", "/api/tack/tacks"],
        ["GET", "/api/user/keys"],
        ["POST", "/api/user/keys"],
        ["POST", "/api/key-tokens"],
        ["POST", "/api/oauth/authorize"],
    ] as const) {
        const refused = await request.fetch(path, { method, headers, data: {} });
        expect.soft(refused.status(), `${method} ${path}`).toBe(401);
    }

    const keys = await request.get("/api/user/keys", { headers: { token } });
    const [app] = await jsonOf(keys, z.array(API_KEY));
    expect(app).toMatchObject({ name: "Claude", scopes: ["tacks:read"], app: true });
    await request.delete(`/api/user/keys/${present(app).id}`, { headers: { token } });
    expect((await mcp(request, access_token)).status()).toBe(401);
});

test("only a person signed in to tack, on tack's own page, can connect an app", async ({
    request,
}) => {
    const { token } = await signUp(request);
    const asked = await asking(request, verifier());
    const data = { ...asked, allow: true };
    const made = await request.post("/api/user/keys", {
        headers: { token },
        data: { name: "all", scopes: ["tacks:read", "tacks:write", "keys:write"] },
    });
    const { key } = await jsonOf(made, NEW_API_KEY);
    const withKey = await request.post("/api/oauth/authorize", { headers: { token: key }, data });
    expect(withKey.status()).toBe(403);
    const elsewhere = await request.post("/api/oauth/authorize", {
        headers: { token, origin: "https://evil.example" },
        data,
    });
    expect(elsewhere.status()).toBe(403);
});

test("a request tack can't grant goes back to the app with why", async ({ request }) => {
    const { token } = await signUp(request);
    const asked = await asking(request, verifier());
    for (const [change, error] of [
        [{ code_challenge_method: "plain" }, "invalid_request"],
        [{ code_challenge: "" }, "invalid_request"],
        [{ response_type: "token" }, "invalid_request"],
        [{ scope: "tacks:delete keys:write" }, "invalid_scope"],
        [{ resource: "https://elsewhere.example/api/mcp" }, "invalid_target"],
    ] as const) {
        const page = await request.get(
            `/oauth/authorize?${new URLSearchParams({ ...asked, ...change })}`,
            { headers: { token }, maxRedirects: 0 },
        );
        const back = new URL(present(page.headers().location));
        expect.soft(back.origin + back.pathname, error).toBe(CLAUDE);
        expect.soft(back.searchParams.get("error")).toBe(error);
        expect.soft(back.searchParams.get("state")).toBe("s1");
    }
});
