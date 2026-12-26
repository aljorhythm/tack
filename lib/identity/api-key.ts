import { createHash, randomBytes } from "crypto";
import * as z from "zod";

// API keys, for scripts and agents (product.md, 2026-12-22): a person makes one in settings with
// the scopes it needs; it works until it's revoked. Only its hash is stored, and it's shown once.

export const SCOPES = [
    "tacks:read",
    "tacks:write",
    "tacks:delete",
    "keys:read",
    "keys:write",
    "keys:delete",
] as const;
export const SCOPE = z.enum(SCOPES);
export type Scope = z.infer<typeof SCOPE>;

// What each scope lets a key do, as settings and the docs say it.
export const SCOPE_LABELS: Record<Scope, string> = {
    "tacks:read": "Read tacks and tags",
    "tacks:write": "Add and change tacks",
    "tacks:delete": "Delete tacks",
    "keys:read": "List keys",
    "keys:write": "Make keys, with its own scopes at most",
    "keys:delete": "Revoke keys",
};

// What a request can do: a session (a browser, or a token from logging in) can do everything; a key
// what its scopes name.
export type Access = "session" | Scope[];

// What an endpoint needs: a scope, or a session for what a key may never do (the account: login
// links, the username).
export type Need = Scope | "session";

export function allows(access: Access, need: Need): boolean {
    if (access === "session") {
        return true;
    }
    return need !== "session" && access.includes(need);
}

// The scopes a new key would have that whoever makes it doesn't: a key with keys:write can only give
// what it has, so a key never makes a stronger one. A session can give any.
export function beyond(access: Access, scopes: Scope[]): Scope[] {
    return access === "session" ? [] : scopes.filter((scope) => !access.includes(scope));
}

export const MAX_API_KEYS = 20;

const PREFIX = "tack_";
const APP_PREFIX = "tacka_";

// tack_ and 32 random bytes, url-safe: too long to guess, so a fast hash is enough to store it.
export function newApiKey(): string {
    return PREFIX + randomBytes(32).toString("base64url");
}

// A connected app's token (lib/identity/connected-app.ts): kept and revoked like a key, but it works
// only at /api/mcp.
export function newAppToken(): string {
    return APP_PREFIX + randomBytes(32).toString("base64url");
}

export function isAppToken(token: string): boolean {
    return token.startsWith(APP_PREFIX);
}

export function isApiKey(token: string): boolean {
    return token.startsWith(PREFIX);
}

export function hashApiKey(key: string): string {
    return createHash("sha256").update(key).digest("hex");
}

// Making a key: its name and scopes.
export const API_KEY_INPUT = z.strictObject({
    name: z.string().trim().min(1, "name it").max(100),
    scopes: z
        .array(SCOPE)
        .min(1, "give it a scope")
        .transform((scopes) => [...new Set(scopes)]),
});

// A key as listed: its start (tack_ and 4 characters) to tell it apart, never the key.
export const API_KEY = z.strictObject({
    id: z.string(),
    name: z.string(),
    scopes: z.array(SCOPE),
    start: z.string(),
    createdAt: z.string(),
    lastUsedAt: z.string().nullable(),
    app: z.boolean().describe("a connected app, which signed in by itself: works only over MCP"),
});
export type ApiKey = z.infer<typeof API_KEY>;

// A key just made: the key itself, this once.
export const NEW_API_KEY = z.strictObject({ ...API_KEY.shape, key: z.string() });
export type NewApiKey = z.infer<typeof NEW_API_KEY>;
