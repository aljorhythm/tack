/**
 * @jest-environment node
 */
import {
    LOGIN_LIMIT_WINDOW_MS,
    clientAddress,
    loginLimits,
    retryAfterSeconds,
    tooManyTriesMessage,
} from "./login-limit";

const address = (realIp?: string) =>
    clientAddress(new Headers(realIp ? { "x-real-ip": realIp } : {}));

describe("loginLimits(): what a login attempt counts towards", () => {
    test("10 tries at an account from one address, and 100 from that address at any account", () => {
        expect(loginLimits("me@example.com", "203.0.113.7").map(({ max }) => max)).toEqual([
            10, 100,
        ]);
    });

    test("another account has its own count, but shares the address's", () => {
        const [mine, address] = loginLimits("me@example.com", "203.0.113.7");
        const [theirs, sameAddress] = loginLimits("you@example.com", "203.0.113.7");
        expect(theirs.key).not.toBe(mine.key);
        expect(sameAddress.key).toBe(address.key);
    });

    test("someone else's address can't use up your tries", () => {
        const [mine] = loginLimits("me@example.com", "203.0.113.7");
        const [theirs] = loginLimits("me@example.com", "203.0.113.8");
        expect(theirs.key).not.toBe(mine.key);
    });

    test("the email's case doesn't give more tries", () => {
        expect(loginLimits("Me@Example.com", "203.0.113.7")).toEqual(
            loginLimits("me@example.com", "203.0.113.7"),
        );
    });

    test("the stored keys don't show the email or the address", () => {
        for (const { key } of loginLimits("me@example.com", "203.0.113.7")) {
            expect(key).toMatch(/^[0-9a-f]{64}$/);
        }
    });
});

describe("clientAddress()", () => {
    test("the address the host's proxy saw, whatever a client says it is", () => {
        expect(address("203.0.113.7")).toBe("203.0.113.7");
        const claimed = new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "192.0.2.1" });
        expect(clientAddress(claimed)).toBe("203.0.113.7");
    });

    test("an IPv6 address counts as its /64 network, which is one customer's", () => {
        expect(address("2001:db8:1:2:3:4:5:6")).toBe("2001:db8:1:2");
        expect(address("2001:db8:1:2::9")).toBe("2001:db8:1:2");
        expect(address("2001:db8::1")).toBe("2001:db8:0:0");
        expect(address("::1")).toBe("0:0:0:0");
    });

    test("an IPv4 address written as IPv6 counts as itself", () => {
        expect(address("::ffff:203.0.113.7")).toBe("203.0.113.7");
    });

    test("with none, everyone shares one count", () => {
        expect(address()).toBe("unknown");
    });
});

describe("retryAfterSeconds()", () => {
    const now = new Date("2026-12-20T10:00:00.000Z");
    const later = new Date("2026-12-20T10:14:59.500Z");

    test("null while every count is within its limit", () => {
        expect(retryAfterSeconds([{ count: 10, max: 10, expires_at: later }], now)).toBeNull();
    });

    test("past a limit: the seconds until that count starts again", () => {
        expect(
            retryAfterSeconds(
                [
                    { count: 11, max: 10, expires_at: later },
                    { count: 11, max: 100, expires_at: new Date("2026-12-20T11:00:00.000Z") },
                ],
                now,
            ),
        ).toBe(900);
    });

    test("a count lasts 15 minutes", () => {
        expect(LOGIN_LIMIT_WINDOW_MS).toBe(15 * 60 * 1000);
    });
});

test("tooManyTriesMessage() says when to try again, in minutes", () => {
    expect(tooManyTriesMessage(900)).toBe("Too many tries. Try again in 15 minutes.");
    expect(tooManyTriesMessage(61)).toBe("Too many tries. Try again in 2 minutes.");
    expect(tooManyTriesMessage(5)).toBe("Too many tries. Try again in 1 minute.");
});
