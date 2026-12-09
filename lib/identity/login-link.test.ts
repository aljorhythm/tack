/**
 * @jest-environment node
 */
import {
    LOGIN_LINK_TTL_MS,
    hashLoginCode,
    loginCodeExpiresAt,
    newLoginCode,
    userIdIfUsable,
} from "./login-link";

describe("login link codes", () => {
    test("a new code is 32 random bytes, url-safe, different each time", () => {
        const code = newLoginCode();
        expect(code).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(newLoginCode()).not.toBe(code);
    });

    test("only a hash is stored: sha256 hex, the same for the same code", () => {
        const hash = hashLoginCode("abc");
        expect(hash).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
        expect(hashLoginCode("abc")).toBe(hash);
        expect(hashLoginCode("abd")).not.toBe(hash);
    });

    test("a code expires 10 minutes after it's made", () => {
        expect(LOGIN_LINK_TTL_MS).toBe(10 * 60 * 1000);
        const created = new Date("2026-12-09T10:00:00.000Z");
        expect(loginCodeExpiresAt(created).toISOString()).toBe("2026-12-09T10:10:00.000Z");
    });

    describe("userIdIfUsable()", () => {
        const created = new Date("2026-12-09T10:00:00.000Z");
        const record = { userId: "u1", expires_at: loginCodeExpiresAt(created) };

        test("before it expires, the code signs in as its creator", () => {
            expect(userIdIfUsable(record, new Date("2026-12-09T10:09:59.000Z"))).toBe("u1");
        });

        test("an expired code is refused", () => {
            expect(userIdIfUsable(record, new Date("2026-12-09T10:10:00.000Z"))).toBeNull();
            expect(userIdIfUsable(record, new Date("2026-12-10T10:00:00.000Z"))).toBeNull();
        });

        test("a used (already deleted) or unknown code is refused", () => {
            expect(userIdIfUsable(null, created)).toBeNull();
        });
    });
});
