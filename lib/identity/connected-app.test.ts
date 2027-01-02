/**
 * @jest-environment node
 */
import type { Authorization } from "./connected-app";
import {
    MCP_PATH,
    OAuthRefusedError,
    RESOURCE_METADATA_PATH,
    SendBackError,
    authorized,
    challengeOf,
    clientIdOf,
    parseAuthorizationRequest,
    parseRegistration,
    parseTokenRequest,
    placeOf,
    resourceMetadata,
    returnUrl,
    serverMetadata,
} from "./connected-app";
import { present } from "../../test-helpers/present";

const origin = "https://tack.example";
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const LOCAL = "http://localhost:5123/callback";

// what a refusal says, and where it sends the person, if anywhere
function refusalOf(act: () => unknown) {
    try {
        act();
    } catch (e) {
        if (e instanceof OAuthRefusedError) {
            return { code: e.code, backTo: e instanceof SendBackError ? e.backTo : null };
        }
        throw e;
    }
    throw new Error("not refused");
}

describe("parseRegistration()", () => {
    test.each([
        CLAUDE,
        "https://claude.com/api/mcp/auth_callback",
        LOCAL,
        "http://127.0.0.1/x",
        "http://[::1]:9/",
    ])("an app may send people back to %s", (uri) => {
        expect(parseRegistration({ client_name: "Claude", redirect_uris: [uri] })).toEqual({
            name: "Claude",
            redirectUris: [uri],
        });
    });

    test.each([
        "https://evil.example/",
        "https://claude.ai/elsewhere",
        `${CLAUDE}?to=evil`,
        "https://localhost/callback",
        "http://localhost.evil.example/",
        "http://localhost@evil.example/",
        "http://me@localhost/",
        "http://:pw@localhost/",
        "http://localhost/#x",
        "javascript:alert(1)",
        "not a url",
    ])("never to %s, even next to one that's fine", (uri) => {
        const register = () => parseRegistration({ redirect_uris: [CLAUDE, uri] });
        expect(refusalOf(register).code).toBe("invalid_redirect_uri");
    });

    test.each([undefined, {}, { redirect_uris: [] }, { redirect_uris: Array(6).fill(CLAUDE) }])(
        "it names 1 to 5 addresses (%j)",
        (body) => {
            expect(refusalOf(() => parseRegistration(body)).code).toBe("invalid_client_metadata");
        },
    );

    test.each([
        ["  Claude\n Code ", "Claude Code"],
        ["ab‮gnp​\u0000", "abgnp"],
        ["x".repeat(99), "x".repeat(60)],
        [" ", "An app"],
        [undefined, "An app"],
    ])("its name is plain text on one line: %j", (client_name, name) => {
        expect(parseRegistration({ client_name, redirect_uris: [CLAUDE] }).name).toBe(name);
    });
});

const asks = {
    client_id: clientIdOf({ name: "Claude", redirectUris: [CLAUDE, LOCAL] }),
    redirect_uri: CLAUDE,
    response_type: "code",
    code_challenge: challengeOf("secret"),
    code_challenge_method: "S256",
    state: "s 1",
};
const parse = (change: object) => parseAuthorizationRequest({ ...asks, ...change }, origin);

describe("parseAuthorizationRequest()", () => {
    test("what the app asked, with its registration read from its id", () => {
        expect(parse({ resource: `${origin}/api/mcp`, scope: "tacks:read" })).toEqual({
            app: { name: "Claude", redirectUris: [CLAUDE, LOCAL] },
            clientId: asks.client_id,
            redirectUri: CLAUDE,
            state: "s 1",
            challenge: asks.code_challenge,
            scopes: ["tacks:read"],
        });
    });

    test("without scopes it's asking for all an app can have; ones it can't are left out", () => {
        const all = ["tacks:read", "tacks:write"];
        expect(parse({}).scopes).toEqual(all);
        expect(parse({ scope: "" }).scopes).toEqual(all);
        expect(parse({ scope: "offline_access tacks:write tacks:delete" }).scopes).toEqual([
            "tacks:write",
        ]);
    });

    test("an app on this computer may use another port, and nothing else different", () => {
        const elsewhere = "http://localhost:9999/callback";
        expect(parse({ redirect_uri: elsewhere }).redirectUri).toBe(elsewhere);
        expect(refusalOf(() => parse({ redirect_uri: "http://localhost:5123/other" }))).toEqual({
            code: "invalid_request",
            backTo: null,
        });
    });

    test.each([
        ["no app", { client_id: undefined }],
        ["an app twice", { client_id: [asks.client_id, asks.client_id] }],
        ["an id that isn't one", { client_id: "x" }],
        [
            "an id made up with another address",
            { client_id: clientIdOf({ name: "Claude", redirectUris: ["https://evil.example/"] }) },
        ],
        ["an address it didn't register", { redirect_uri: "https://evil.example/" }],
        ["Claude's other address", { redirect_uri: "https://claude.com/api/mcp/auth_callback" }],
    ])("%s: the person is sent nowhere", (_, change) => {
        expect(refusalOf(() => parse(change)).backTo).toBeNull();
    });

    test.each([
        ["invalid_request", { response_type: "token" }],
        ["invalid_request", { code_challenge: "short" }],
        ["invalid_request", { code_challenge_method: "plain" }],
        ["invalid_target", { resource: "https://elsewhere.example/api/mcp" }],
        ["invalid_scope", { scope: "tacks:delete" }],
    ])("%s goes back to the app: %j", (code, change) => {
        const back = new URL(present(refusalOf(() => parse(change)).backTo));
        expect(back.origin + back.pathname).toBe(CLAUDE);
        expect(back.searchParams.get("error")).toBe(code);
        expect(back.searchParams.get("state")).toBe("s 1");
        expect(back.searchParams.get("iss")).toBe(origin);
    });
});

test("returnUrl() keeps what the address already has, and sends no state that wasn't sent", () => {
    const asked = { redirectUri: "http://localhost:1/cb?a=1", state: undefined };
    expect(returnUrl(asked, origin, { code: "c" })).toBe(
        "http://localhost:1/cb?a=1&code=c&iss=https%3A%2F%2Ftack.example",
    );
});

test("placeOf() says where the person goes back to", () => {
    expect(placeOf(CLAUDE)).toBe("claude.ai");
    expect(placeOf(LOCAL)).toBe("an app on this computer");
});

const sent = { code: "c", client_id: "app", redirect_uri: CLAUDE, code_verifier: "secret" };

test("parseTokenRequest() takes a code, and nothing else for a token", () => {
    expect(parseTokenRequest({ ...sent, grant_type: "authorization_code" })).toEqual(sent);
    for (const body of ["", {}, { ...sent, grant_type: "refresh_token" }]) {
        expect(refusalOf(() => parseTokenRequest(body)).code).toBe("unsupported_grant_type");
    }
    const noCode = { ...sent, grant_type: "authorization_code", code: undefined };
    expect(refusalOf(() => parseTokenRequest(noCode)).code).toBe("invalid_request");
});

describe("authorized()", () => {
    const now = new Date("2026-12-26T10:00:00Z");
    const found: Authorization = {
        userId: "alice",
        app: "Claude",
        clientId: "app",
        redirectUri: CLAUDE,
        challenge: challengeOf("secret"),
        scopes: ["tacks:read"],
        expiresAt: new Date(now.getTime() + 1),
    };

    test("the app that asked, with its secret, in time", () => {
        expect(authorized(found, sent, now)).toBe(found);
    });

    test.each([
        ["a used or unknown code", null, sent],
        ["an expired one", { ...found, expiresAt: now }, sent],
        ["another app", found, { ...sent, client_id: "other" }],
        ["another address", found, { ...sent, redirect_uri: LOCAL }],
        ["another secret", found, { ...sent, code_verifier: "guess" }],
    ])("not for %s", (_, authorization, asked) => {
        expect(refusalOf(() => authorized(authorization, asked, now)).code).toBe("invalid_grant");
    });
});

test("what tack says of itself: its name, and the same address throughout", () => {
    expect(resourceMetadata(origin)).toMatchObject({
        resource_name: "tagpin",
        resource: `${origin}/api/mcp`,
        authorization_servers: [serverMetadata(origin).issuer],
    });
    // where the standard has an app look for it: the resource's path after the well-known one
    expect(RESOURCE_METADATA_PATH).toBe(`/.well-known/oauth-protected-resource${MCP_PATH}`);
});
