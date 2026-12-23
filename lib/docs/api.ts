import * as z from "zod";
import { TOKEN_RESPONSE, USER } from "../accounts/account";
import { CHANGED, CREATE_RESPONSE, TAG_RENAME_RESPONSE } from "../app/types";
import { ERROR } from "../shared/error-message";
import { ARCHIVE, ARCHIVED_TACK, IMPORT_RESPONSE } from "../tacks/archive";
import { POPULAR_TAG, TACK_JSON, TACK_TEXT } from "../tacks/tack";

// tack's API as documented: /docs and /api/openapi are made from this, api-tests/docs.spec.ts checks
// the real answers against it, and api.test.ts fails when an endpoint is missing from it. Endpoints
// parse requests with the schemas exported here (a ZodError is a 400, lib/web/request.ts); importing
// a download and renaming a tag parse their own, in lib/tacks. Answers are the schemas clients
// parse them with, next to their types; here they allow no other fields, so the API tests notice
// one that isn't documented.

export const API_URL = "https://tack.vercel.app";

export type Endpoint = {
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string; // {id} for a part of the path
    summary: string;
    details?: string;
    needsToken: boolean;
    query?: { name: string; description: string; example: string };
    body?: { schema: z.ZodType; example: unknown };
    answer: { schema: z.ZodType; example: unknown };
    // a refusal besides 401
    refusal?: { status: number; when: string; schema: z.ZodType; example: unknown };
};

const error = z.strictObject(ERROR.shape);

// what every endpoint that needs a token answers without one
export const NOT_LOGGED_IN = { status: 401, schema: error, example: { error: "not logged in" } };

// What requests are parsed with: the messages are what a refused one is told.
export const TACK_PATH = z.object({
    id: z.string().regex(/^[0-9a-f]{24}$/i, "a tack's id is 24 letters and digits"),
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
    when: "the id can't be a tack's",
    schema: error,
    example: { error: "id: a tack's id is 24 letters and digits" },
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
            "Answers a token: send it in a `token` header. It ends after 7 days unused, or when you log out. A login sent from a page on another site (an `Origin` that isn't tack's) is refused with 403; scripts send none. After 10 wrong passwords for an account (100 from one address), logging in from there answers 429 with `Retry-After` (seconds) for up to 15 minutes, even with the right password.",
        needsToken: false,
        body: {
            schema: z.strictObject({ email: z.string(), password: z.string() }),
            example: { email: "you@example.com", password: "your password" },
        },
        answer: { schema: z.strictObject(TOKEN_RESPONSE.shape), example: { token: "kV3n…" } },
        refusal: {
            status: 400,
            when: "the email or password is wrong",
            schema: z.null(),
            example: null,
        },
    },
    {
        method: "POST",
        path: "/api/tack",
        summary: "Tack a url",
        details:
            "The url, then its tags, separated by spaces. A url you already have keeps its tags and gets the new ones.",
        needsToken: true,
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
            example: { error: "inputString: start with a url" },
        },
    },
    {
        method: "GET",
        path: "/api/tack/tacks",
        summary: "List or search your tacks",
        details: "Newest first. Without a query, all of them.",
        needsToken: true,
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
        summary: "Get one of your tacks",
        needsToken: true,
        answer: { schema: tack, example: exampleTack },
        refusal: badId,
    },
    {
        method: "PATCH",
        path: "/api/user/tack/{id}",
        summary: "Replace a tack's tags",
        details: "Answers whether anything changed.",
        needsToken: true,
        body: {
            schema: TAGS_INPUT,
            example: { tagsString: "testing tdd later" },
        },
        answer: { schema: CHANGED, example: true },
        refusal: {
            status: 400,
            when: "the tags are missing, or the id can't be a tack's",
            schema: error,
            example: { error: "tagsString: send all its tags, as text" },
        },
    },
    {
        method: "DELETE",
        path: "/api/user/tack/{id}",
        summary: "Delete a tack",
        details: "Answers whether it was there to delete.",
        needsToken: true,
        answer: { schema: CHANGED, example: true },
        refusal: badId,
    },
    {
        method: "GET",
        path: "/api/tack/{id}/text",
        summary: "Read the text of a tack's page",
        details: "Fetched from the website when you ask.",
        needsToken: true,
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
        needsToken: true,
        answer: {
            schema: z.array(z.strictObject(POPULAR_TAG.shape)),
            example: [{ tag: "testing", count: 9 }],
        },
    },
    {
        method: "PATCH",
        path: "/api/user/tags",
        summary: "Rename a tag on all your tacks",
        details: "If you already have the new name, the two become one.",
        needsToken: true,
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
            example: { error: "a tag is one word, without spaces" },
        },
    },
    {
        method: "GET",
        path: "/api/user/export",
        summary: "Download all your tacks",
        needsToken: true,
        answer: { schema: archive, example: exampleArchive },
    },
    {
        method: "POST",
        path: "/api/user/import",
        summary: "Import a download",
        details:
            "Into any account. Tacks it already has (same url and time) are skipped, so importing twice is safe. At most 4 MB.",
        needsToken: true,
        body: { schema: archive, example: exampleArchive },
        answer: {
            schema: z.strictObject(IMPORT_RESPONSE.shape),
            example: { imported: 1, skipped: 0 },
        },
        refusal: {
            status: 400,
            when: "the file isn't a tack download",
            schema: error,
            example: { error: "tacks must be a list" },
        },
    },
    {
        method: "GET",
        path: "/api/user",
        summary: "Who the token belongs to",
        needsToken: true,
        answer: {
            // usernamePending is for tack's own pages (an account made with Google)
            schema: z.strictObject(USER.omit({ usernamePending: true }).shape),
            example: { id: exampleTack.userId, email: "you@example.com", username: "you" },
        },
    },
];

// Endpoints left out of the docs on purpose: for tack's own pages or for running it.
export const NOT_DOCUMENTED = [
    "/api/auth/callback/google", // Better Auth's
    "/api/auth/google", // "Sign in with Google"
    "/api/auth/sign-out", // Better Auth's
    "/api/health",
    "/api/hello",
    "/api/key-tokens", // documented with API keys and their scopes next (todo/api-tokens.md)
    "/api/login-links", // "log in on another device"
    "/api/login-links/use",
    "/api/openapi", // this, as OpenAPI
    "/api/user/keys", // API keys are made and revoked logged in, on tack's own pages
    "/api/user/keys/{id}",
    "/api/user/username", // after a first sign-in with Google
];
