/**
 * @jest-environment node
 */
import jwt from "jsonwebtoken";
import type * as Token from "./token";

// token.ts reads AUTH_TOKEN_SECRET when it loads, so each test loads it with the secret it needs.
function loadToken(secret: string | undefined): typeof Token {
    const saved = process.env.AUTH_TOKEN_SECRET;
    if (secret === undefined) {
        delete process.env.AUTH_TOKEN_SECRET;
    } else {
        process.env.AUTH_TOKEN_SECRET = secret;
    }
    let token!: typeof Token;
    jest.isolateModules(() => {
        token = require("./token");
    });
    if (saved === undefined) {
        delete process.env.AUTH_TOKEN_SECRET;
    } else {
        process.env.AUTH_TOKEN_SECRET = saved;
    }
    return token;
}

describe("access tokens", () => {
    test("a token carries the account id back", async () => {
        const { generateAccessToken, verifyToken } = loadToken("test-secret");
        const token = await generateAccessToken("account-1");
        expect((await verifyToken(token)).id).toBe("account-1");
    });

    test("a token signed with another secret is refused", async () => {
        const { verifyToken } = loadToken("test-secret");
        const forged = jwt.sign({ id: "account-1" }, "another-secret");
        await expect(verifyToken(forged)).rejects.toThrow("invalid signature");
    });

    test("a malformed token is refused", async () => {
        const { verifyToken } = loadToken("test-secret");
        await expect(verifyToken("not-a-token")).rejects.toThrow();
    });

    // token.ts with jsonwebtoken's sign answering `err, token` instead of signing
    function loadTokenSigningAs(err: Error | null, token?: string): typeof Token {
        jest.doMock("jsonwebtoken", () => ({
            ...jest.requireActual("jsonwebtoken"),
            sign: (_payload: object, _secret: string, callback: Function) => callback(err, token),
        }));
        try {
            return loadToken("test-secret");
        } finally {
            jest.dontMock("jsonwebtoken");
        }
    }

    test("a signing failure is passed on, not turned into a token", async () => {
        const { generateAccessToken } = loadTokenSigningAs(new Error("signing failed"));
        await expect(generateAccessToken("account-1")).rejects.toThrow("signing failed");
    });

    test("signing that gives no token is a failure, not an empty token", async () => {
        const { generateAccessToken } = loadTokenSigningAs(null, undefined);
        await expect(generateAccessToken("account-1")).rejects.toThrow("no token");
    });

    test("no token is issued without a secret", async () => {
        const { generateAccessToken } = loadToken(undefined);
        await expect(generateAccessToken("account-1")).rejects.toThrow(
            "AUTH_TOKEN_SECRET is missing",
        );
    });
});
