/**
 * @jest-environment node
 */
import {
    API_KEY,
    API_KEY_INPUT,
    MAX_API_KEYS,
    NEW_API_KEY,
    SCOPE,
    SCOPES,
    allows,
    beyond,
    hashApiKey,
    isApiKey,
    newApiKey,
} from "./api-key";

describe("newApiKey()", () => {
    test("tack_ and 43 random url-safe characters (32 bytes), different every time", () => {
        const key = newApiKey();
        expect(key).toMatch(/^tack_[A-Za-z0-9_-]{43}$/);
        expect(newApiKey()).not.toBe(key);
    });
});

test("a key is stored as its SHA-256 hash: never the key, and the same key the same hash", () => {
    const key = newApiKey();
    expect(hashApiKey(key)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashApiKey(key)).toBe(hashApiKey(key));
    expect(hashApiKey(key)).not.toContain(key.slice(5));
});

test("a token that starts with tack_ is an API key; a session token isn't", () => {
    expect(isApiKey(newApiKey())).toBe(true);
    expect(isApiKey("kV3nQ.abc")).toBe(false);
});

describe("API_KEY_INPUT", () => {
    test("a name, trimmed, and the scopes, each once", () => {
        expect(
            API_KEY_INPUT.parse({ name: "  my script ", scopes: ["tacks:read", "tacks:read"] }),
        ).toEqual({ name: "my script", scopes: ["tacks:read"] });
    });

    test("no name, no scope, or a scope tack doesn't have: refused", () => {
        for (const input of [
            { name: " ", scopes: ["tacks:read"] },
            { name: "x".repeat(101), scopes: ["tacks:read"] },
            { name: "x", scopes: [] },
            { name: "x", scopes: ["account:delete"] },
            { name: "x" },
        ]) {
            expect(() => API_KEY_INPUT.parse(input)).toThrow();
        }
    });
});

describe("allows()", () => {
    test("a session can do everything, account actions included", () => {
        expect(allows("session", "tacks:delete")).toBe(true);
        expect(allows("session", "session")).toBe(true);
    });

    test("a key can do what its scopes name, and never an account action", () => {
        expect(allows(["tacks:read"], "tacks:read")).toBe(true);
        expect(allows(["tacks:read"], "tacks:write")).toBe(false);
        expect(allows(["tacks:read", "tacks:write", "tacks:delete"], "session")).toBe(false);
    });
});

describe("beyond()", () => {
    test("a session can make a key with any scopes", () => {
        expect(beyond("session", ["tacks:delete", "keys:write"])).toEqual([]);
    });

    test("a key can make keys only with scopes it has, so a key never makes a stronger one", () => {
        const maker = ["keys:write", "tacks:read"] as const;
        expect(beyond([...maker], ["tacks:read"])).toEqual([]);
        expect(beyond([...maker], ["tacks:read", "tacks:write", "keys:delete"])).toEqual([
            "tacks:write",
            "keys:delete",
        ]);
    });
});

test("the scopes: reading, adding or changing, and deleting tacks, and the same for keys", () => {
    expect(SCOPES).toEqual([
        "tacks:read",
        "tacks:write",
        "tacks:delete",
        "keys:read",
        "keys:write",
        "keys:delete",
    ]);
    expect(() => SCOPE.parse("account:delete")).toThrow();
    expect(MAX_API_KEYS).toBe(20);
});

test("a listed key shows its start, never the key; a new one carries the key, this once", () => {
    const listed = {
        id: "6762a1f0c2a4b9d1e8f70123",
        name: "my script",
        scopes: ["tacks:read"],
        start: "tack_AbCd",
        createdAt: "2026-12-22T00:00:00.000Z",
        app: false,
        lastUsedAt: null,
    };
    expect(API_KEY.parse(listed)).toEqual(listed);
    expect(() => API_KEY.parse({ ...listed, key: newApiKey() })).toThrow();
    const made = { ...listed, key: newApiKey() };
    expect(NEW_API_KEY.parse(made)).toEqual(made);
});
