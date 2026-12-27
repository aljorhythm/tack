/**
 * @jest-environment node
 */
import { createHmac } from "crypto";
import type { KeyTokenClaims } from "./key-token";
import {
    KEY_TOKEN,
    KEY_TOKEN_MINUTES,
    isKeyToken,
    keyTokenClaims,
    signKeyToken,
    tokenSecretFrom,
    tokenSigningSecret,
    verifyKeyToken,
} from "./key-token";
import { present } from "../../test-helpers/present";

const secret = tokenSigningSecret("a test auth secret");
const now = new Date("2026-12-23T10:00:00Z");
const claims: KeyTokenClaims = {
    kid: "6762a1f0c2a4b9d1e8f70123",
    sub: "6762a1f0c2a4b9d1e8f70999",
    scp: ["tacks:read", "keys:write"],
    exp: now.getTime() / 1000 + 60,
};

describe("signKeyToken() and verifyKeyToken()", () => {
    test("a token carries who it acts for and its scopes, and is checked by its signature alone", () => {
        const token = signKeyToken(claims, secret);
        expect(token).toMatch(/^tackt_[A-Za-z0-9_-]{43}\.[A-Za-z0-9_-]+$/);
        expect(verifyKeyToken(token, secret, now)).toEqual(claims);
    });

    test("an expired token is refused", () => {
        const token = signKeyToken(claims, secret);
        expect(verifyKeyToken(token, secret, new Date(claims.exp * 1000 - 1))).toEqual(claims);
        expect(verifyKeyToken(token, secret, new Date(claims.exp * 1000))).toBeNull();
    });

    test("a changed payload, another secret's signature, or a token that isn't one: refused", () => {
        const token = signKeyToken(claims, secret);
        const [signature, payload] = token.slice("tackt_".length).split(".");
        const stronger = Buffer.from(JSON.stringify({ ...claims, scp: ["tacks:delete"] })).toString(
            "base64url",
        );
        for (const forged of [
            `tackt_${signature}.${stronger}`,
            signKeyToken(claims, tokenSigningSecret("another secret")),
            `tackt_${signature}`,
            `tackt_${present(signature).slice(1)}.${payload}`,
            "tackt_",
            "tack_abc.def",
        ]) {
            expect(verifyKeyToken(forged, secret, now)).toBeNull();
        }
    });

    test("a correctly signed payload that isn't a token's claims is refused too", () => {
        // signed the way tack signs, so only the claims are wrong
        const signed = (text: string) => {
            const payload = Buffer.from(text).toString("base64url");
            const mac = createHmac("sha256", secret).update(payload).digest("base64url");
            return `tackt_${mac}.${payload}`;
        };
        expect(verifyKeyToken(signed(JSON.stringify(claims)), secret, now)).toEqual(claims);
        for (const odd of ["not json", JSON.stringify({ ...claims, scp: ["account:delete"] })]) {
            expect(verifyKeyToken(signed(odd), secret, now)).toBeNull();
        }
    });
});

test("a token made for a key: the key's id, user and scopes, for 15 minutes from now", () => {
    expect(KEY_TOKEN_MINUTES).toBe(15);
    expect(keyTokenClaims({ id: claims.kid, userId: claims.sub, scopes: claims.scp }, now)).toEqual(
        { ...claims, exp: now.getTime() / 1000 + 15 * 60 },
    );
});

test("a token starts tackt_, an API key tack_: tack tells them apart", () => {
    expect(isKeyToken(signKeyToken(claims, secret))).toBe(true);
    expect(isKeyToken("tack_abc")).toBe(false);
    expect(isKeyToken("kV3nQ.abc")).toBe(false);
});

test("the signing secret is derived from the auth secret: the same for the same, never the auth secret", () => {
    const auth = "a long enough auth secret, 32 b";
    expect(tokenSigningSecret(auth)).toEqual(tokenSigningSecret(auth));
    expect(tokenSigningSecret(auth)).not.toEqual(tokenSigningSecret("another"));
    expect(tokenSigningSecret(auth).equals(Buffer.from(auth))).toBe(false);
    expect(tokenSigningSecret(auth)).toHaveLength(32);
});

test("the secret comes from AUTH_TOKEN_SECRET, and without it nothing is signed", () => {
    expect(tokenSecretFrom({ AUTH_TOKEN_SECRET: "s" })).toEqual(tokenSigningSecret("s"));
    expect(() => tokenSecretFrom({})).toThrow("AUTH_TOKEN_SECRET is not set");
});

test("the exchange answers the token and when it ends, nothing else", () => {
    const answer = { token: "tackt_a.b", expiresAt: "2026-12-23T10:15:00.000Z" };
    expect(KEY_TOKEN.parse(answer)).toEqual(answer);
    expect(() => KEY_TOKEN.parse({ ...answer, key: "tack_x" })).toThrow();
});
