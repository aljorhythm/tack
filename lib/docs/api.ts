import * as z from "zod";
import { TOKEN_RESPONSE, USER } from "../accounts/account";
import { CHANGED, CREATE_RESPONSE, TAG_RENAME_RESPONSE } from "../app/types";
import { ERROR, refusal } from "../shared/error-message";
import { PUBLIC_URL } from "../shared/public-url";
import { ARCHIVE, ARCHIVED_TACK, IMPORT_RESPONSE } from "../tacks/archive";
import { POPULAR_TAG, TACK_JSON, TACK_TEXT } from "../tacks/tack";
import { API_KEY, API_KEY_INPUT, NEW_API_KEY, SCOPE } from "../identity/api-key";
import type { Scope } from "../identity/api-key";
import { KEY_TOKEN } from "../identity/key-token";

// tack's API as documented: /docs and /api/openapi are made from this, api-tests/docs.spec.ts checks
// the real answers against it, and api.test.ts fails when an endpoint is missing from it. Endpoints
// parse requests with the schemas exported here (a ZodError is a 400, lib/web/request.ts); importing
// a download and renaming a tag parse their own, in lib/tacks. Answers are the schemas clients
// parse them with, next to their types; here they allow no other fields, so the API tests notice
// one that isn't documented.

export const API_URL = PUBLIC_URL;

export type Endpoint = {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string; // {id} for a part of the path
    summary: string;
    details?: string;
    // what it needs: a scope (an API key with it, a token from one, or a token from logging in), an
    // API key itself ("key"), or nothing
    needs: Scope | "key" | null;
    query?: { name: string; description: string; example: string };
    body?: { schema: z.ZodType; example: unknown };
    // 200 unless it says; 204 has no body
    answer: { status?: 201 | 204; schema: z.ZodType; example: unknown };
    // a refusal besides 401 and 403
    refusal?: { status: number; when: string; schema: z.ZodType; example: unknown };
};

type Refusal = { status: number; schema: z.ZodType; example: unknown };

const error = z.strictObject(ERROR.shape);

// what every endpoint that needs a token answers without one
export const NOT_LOGGED_IN = { status: 401, schema: error, example: refusal("not logged in") };

export function needsToken({ needs }: Endpoint): boolean {
    return needs !== null;
}

// What an endpoint answers without what it needs: 401.
export function unauthorized({ needs }: Endpoint): Refusal | null {
    if (needs === "key") {
        return { status: 401, schema: error, example: refusal("send an API key") };
    }
    return needs ? NOT_LOGGED_IN : null;
}

// What a key without the endpoint's scope is answered: 403.
export function forbidden({ needs }: Endpoint): Refusal | null {
    return needs && needs !== "key"
        ? { status: 403, schema: error, example: refusal(`this key can't ${needs}`) }
        : null;
}

// What requests are parsed with: the messages are what a refused one is told.
export const TACK_PATH = z.object({
    id: z.string().regex(/^[0-9a-f]{24}$/i, "a pin's id is 24 letters and digits"),
});
export const TACK_INPUT = z.object({
    inputString: z
        .string("send a url, then its tags, as text")
        .regex(/^\S/, "start with a url")
        .describe("url tag tag …"),
});
export const TAGS_INPUT = z.object({
    tagsString: z.string("send all its tags, as text").describe("all its tags: tag tag …"),
});

const badId = {
    status: 400,
    when: "the id can't be a pin's",
    schema: error,
    example: refusal("id: a pin's id is 24 letters and digits"),
};

const tack = z.strictObject(TACK_JSON.shape);
const exampleTack = {
    id: "6762a1f0c2a4b9d1e8f70123",
    url: "https://martinfowler.com/bliki/TestDrivenDevelopment.html",
    title: "Test Driven Development",
    tags: ["testing", "tdd"],
    created_at: "2026-12-20T09:15:00.000Z",
    userId: "6762a0b1c2a4b9d1e8f70001",
};

const exampleKey = {
    id: "6762a2c4c2a4b9d1e8f70456",
    name: "my script",
    scopes: ["tacks:read", "tacks:write"],
    start: "tack_AbCd",
    createdAt: "2026-12-22T09:00:00.000Z",
    lastUsedAt: "2026-12-23T08:30:00.000Z",
    app: false,
};

const archive = z.strictObject({
    ...ARCHIVE.shape,
    tacks: z.array(z.strictObject(ARCHIVED_TACK.shape)),
});
const { id: _id, userId: _userId, ...archivedTack } = exampleTack;
const exampleArchive = {
    version: 1,
    exported_at: "2026-12-20T10:00:00.000Z",
    username: "demo",
    tacks: [archivedTack],
};

export const ENDPOINTS: Endpoint[] = [
    {
        method: "POST",
        path: "/api/token",
        summary: "Log in",
        details:
            "Answers a token: send it in a `token` header. It ends after 7 days unused, or when you log out. A login sent from a page on another site (an `Origin` that isn't tagpin's) is refused with 403; scripts send none. After 10 wrong passwords for an account (100 from one address), logging in from there answers 429 with `Retry-After` (seconds) for up to 15 minutes, even with the right password.",
        needs: null,
        body: {
            schema: z.strictObject({ email: z.string(), password: z.string() }),
            example: { email: "you@example.com", password: "your password" },
        },
        answer: { schema: z.strictObject(TOKEN_RESPONSE.shape), example: { token: "kV3n…" } },
        refusal: {
            status: 400,
            when: "the email or password is wrong",
            schema: error,
            example: refusal("Login unsuccessful"),
        },
    },
    {
        method: "POST",
        path: "/api/tack",
        summary: "Pin a url",
        details:
            "The url, then its tags, separated by spaces. A url you already have keeps its tags and gets the new ones.",
        needs: "tacks:write",
        body: {
            schema: TACK_INPUT,
            example: { inputString: `${exampleTack.url} testing tdd` },
        },
        answer: {
            schema: z.strictObject(CREATE_RESPONSE.shape),
            example: { id: exampleTack.id },
        },
        refusal: {
            status: 400,
            when: "there's no url",
            schema: error,
            example: refusal("inputString: start with a url"),
        },
    },
    {
        method: "GET",
        path: "/api/tack/tacks",
        summary: "List or search your pins",
        details: "Newest first. Without a query, all of them.",
        needs: "tacks:read",
        query: {
            name: "query",
            description: "a search, as in Searching above",
            example: "testing -later",
        },
        answer: { schema: z.array(tack), example: [exampleTack] },
    },
    {
        method: "GET",
        path: "/api/user/tack/{id}",
        summary: "Get one of your pins",
        needs: "tacks:read",
        answer: { schema: tack, example: exampleTack },
        refusal: badId,
    },
    {
        method: "PATCH",
        path: "/api/user/tack/{id}",
        summary: "Replace a pin's tags",
        details: "Answers whether anything changed.",
        needs: "tacks:write",
        body: {
            schema: TAGS_INPUT,
            example: { tagsString: "testing tdd later" },
        },
        answer: { schema: CHANGED, example: true },
        refusal: {
            status: 400,
            when: "the tags are missing, or the id can't be a pin's",
            schema: error,
            example: refusal("tagsString: send all its tags, as text"),
        },
    },
    {
        method: "DELETE",
        path: "/api/user/tack/{id}",
        summary: "Delete a pin",
        details: "Answers whether it was there to delete.",
        needs: "tacks:delete",
        answer: { schema: CHANGED, example: true },
        refusal: badId,
    },
    {
        method: "GET",
        path: "/api/tack/{id}/text",
        summary: "Read the text of a pin's page",
        details: "Fetched from the website when you ask.",
        needs: "tacks:read",
        answer: {
            schema: z.strictObject(TACK_TEXT.shape),
            example: { text: "Test-Driven Development (TDD) is a technique…" },
        },
        refusal: badId,
    },
    {
        method: "GET",
        path: "/api/user/tags",
        summary: "List your tags",
        details: "Most used first.",
        needs: "tacks:read",
        answer: {
            schema: z.array(z.strictObject(POPULAR_TAG.shape)),
            example: [{ tag: "testing", count: 9 }],
        },
    },
    {
        method: "PATCH",
        path: "/api/user/tags",
        summary: "Rename a tag on all your pins",
        details: "If you already have the new name, the two become one.",
        needs: "tacks:write",
        body: {
            schema: z.strictObject({ from: z.string(), to: z.string() }),
            example: { from: "tdd", to: "test-driven" },
        },
        answer: {
            schema: z.strictObject(TAG_RENAME_RESPONSE.shape),
            example: { to: "test-driven", tacks: 3 },
        },
        refusal: {
            status: 400,
            when: "the new name isn't one word, or is the same",
            schema: error,
            example: refusal("a tag is one word, without spaces"),
        },
    },
    {
        method: "GET",
        path: "/api/user/export",
        summary: "Download all your pins",
        needs: "tacks:read",
        answer: { schema: archive, example: exampleArchive },
    },
    {
        method: "POST",
        path: "/api/user/import",
        summary: "Import a download",
        details:
            "Into any account. Pins it already has (same url and time) are skipped, so importing twice is safe. At most 4 MB.",
        needs: "tacks:write",
        body: { schema: archive, example: exampleArchive },
        answer: {
            schema: z.strictObject(IMPORT_RESPONSE.shape),
            example: { imported: 1, skipped: 0 },
        },
        refusal: {
            status: 400,
            when: "the file isn't a tagpin download",
            schema: error,
            example: refusal("tacks must be a list"),
        },
    },
    {
        method: "GET",
        path: "/api/user",
        summary: "Who the token belongs to",
        needs: "tacks:read",
        answer: {
            // usernamePending is for tack's own pages (an account made with Google)
            schema: z.strictObject(USER.omit({ usernamePending: true }).shape),
            example: { id: exampleTack.userId, email: "you@example.com", username: "you" },
        },
    },
    {
        method: "GET",
        path: "/api/user/keys",
        summary: "List your API keys",
        details:
            "Never the keys themselves: each shows how it starts. Apps connected by signing in (`app`) are listed too, and revoked the same way.",
        needs: "keys:read",
        answer: { schema: z.array(API_KEY), example: [exampleKey] },
    },
    {
        method: "POST",
        path: "/api/user/keys",
        summary: "Make an API key",
        details:
            "Answers the key, this once: keep it. It works until it's revoked. A key makes keys only with scopes it has itself (403 otherwise); at most 20 keys.",
        needs: "keys:write",
        body: {
            // what API_KEY_INPUT parses, without its transform (a scope sent twice counts once)
            schema: z.strictObject({
                name: API_KEY_INPUT.shape.name.describe("what it's for, 1 to 100 characters"),
                scopes: z.array(SCOPE).describe("at least one: what it may do"),
            }),
            example: { name: exampleKey.name, scopes: exampleKey.scopes },
        },
        answer: {
            status: 201,
            schema: NEW_API_KEY,
            example: { ...exampleKey, key: "tack_AbCd…" },
        },
        refusal: {
            status: 400,
            when: "it has no name or no scope",
            schema: error,
            example: refusal("name: name it"),
        },
    },
    {
        method: "DELETE",
        path: "/api/user/keys/{id}",
        summary: "Revoke an API key",
        details:
            "It stops working at once; tokens it was exchanged for end when they expire, within 15 minutes.",
        needs: "keys:delete",
        answer: { status: 204, schema: z.null(), example: null },
        refusal: {
            status: 404,
            when: "you have no such key",
            schema: error,
            example: refusal("no such key"),
        },
    },
    {
        method: "POST",
        path: "/api/key-tokens",
        summary: "Exchange an API key for a 15-minute token",
        details:
            "For a script that calls often: send the token instead of the key, and exchange the key again when it expires. A token has the key's scopes and is checked by its signature alone, so it's the faster path.",
        needs: "key",
        answer: {
            schema: KEY_TOKEN,
            example: { token: "tackt_…", expiresAt: "2026-12-23T10:15:00.000Z" },
        },
    },
];

// Endpoints left out of the docs on purpose: for tack's own pages or for running it.
export const NOT_DOCUMENTED = [
    "/api/{...path}", // any other address: a 404 that says where the docs are
    "/api/auth/callback/google", // Better Auth's
    "/api/auth/google", // "Sign in with Google"
    "/api/auth/sign-out", // Better Auth's
    "/api/health",
    "/api/hello",
    "/api/login-links", // "log in on another device"
    "/api/login-links/use",
    "/api/mcp", // MCP, which describes its own tools: /docs says how to connect
    "/api/oauth/authorize", // the Connect button on /oauth/authorize
    "/api/oauth/protected-resource", // how an app like claude.ai signs in: standard addresses, which
    "/api/oauth/register", // it finds by itself from /api/mcp
    "/api/oauth/server",
    "/api/oauth/token",
    "/api/openapi", // this, as OpenAPI
    "/api/skill/discovery", // the skill for agents, at /.well-known/agent-skills
    "/api/skill/tagpin",
    "/api/telegram", // "Connect Telegram", in settings
    "/api/telegram/webhook", // what Telegram calls
    "/api/user/username", // after a first sign-in with Google
];
