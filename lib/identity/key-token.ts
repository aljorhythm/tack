import { createHmac, hkdfSync, timingSafeEqual } from "crypto";
import * as z from "zod";
import { SCOPE } from "./api-key";
import type { Scope } from "./api-key";

// Short-lived tokens from an API key (product.md, 2026-12-23): a script exchanges its key for a token
// that works for 15 minutes, and tack checks the token by its signature alone, with no lookup.
// Revoking the key stops new tokens at once; the ones it got end when they expire.

const PREFIX = "tackt_";

export const KEY_TOKEN_MINUTES = 15;

// What a token says: the key it came from, who it acts for, its scopes, and when it ends (seconds).
const KEY_TOKEN_CLAIMS = z.strictObject({
    kid: z.string(),
    sub: z.string(),
    scp: z.array(SCOPE),
    exp: z.number(),
});
export type KeyTokenClaims = z.infer<typeof KEY_TOKEN_CLAIMS>;

// What `POST /api/key-tokens` answers.
export const KEY_TOKEN = z.strictObject({ token: z.string(), expiresAt: z.string() });
export type KeyToken = z.infer<typeof KEY_TOKEN>;

// The secret tokens are signed with, derived from the auth secret: one secret to keep, and rotating
// it ends every session and every token.
export function tokenSigningSecret(authSecret: string): Buffer {
    return Buffer.from(hkdfSync("sha256", authSecret, "", "tack key tokens", 32));
}

export function tokenSecretFrom(env: Record<string, string | undefined> = process.env): Buffer {
    if (!env.AUTH_TOKEN_SECRET) {
        throw new Error("AUTH_TOKEN_SECRET is not set");
    }
    return tokenSigningSecret(env.AUTH_TOKEN_SECRET);
}

function signature(payload: string, secret: Buffer): string {
    return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function keyTokenClaims(
    key: { id: string; userId: string; scopes: Scope[] },
    now: Date,
): KeyTokenClaims {
    return {
        kid: key.id,
        sub: key.userId,
        scp: key.scopes,
        exp: now.getTime() / 1000 + KEY_TOKEN_MINUTES * 60,
    };
}

// tackt_<signature>.<claims>
export function signKeyToken(claims: KeyTokenClaims, secret: Buffer): string {
    const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
    return `${PREFIX}${signature(payload, secret)}.${payload}`;
}

// A token's claims if tack signed it and it hasn't ended, or null.
export function verifyKeyToken(token: string, secret: Buffer, now: Date): KeyTokenClaims | null {
    const signed = token.slice(PREFIX.length);
    const [, payload = ""] = signed.split(".");
    const expected = Buffer.from(signature(payload, secret));
    const given = Buffer.from(signed.replace(/\..*$/s, ""));
    if (
        !isKeyToken(token) ||
        given.length !== expected.length ||
        !timingSafeEqual(given, expected)
    ) {
        return null;
    }
    try {
        const claims = KEY_TOKEN_CLAIMS.parse(
            JSON.parse(Buffer.from(payload, "base64url").toString()),
        );
        return claims.exp > now.getTime() / 1000 ? claims : null;
    } catch {
        return null;
    }
}

export function isKeyToken(token: string): boolean {
    return token.startsWith(PREFIX);
}
