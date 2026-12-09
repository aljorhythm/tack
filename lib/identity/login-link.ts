import { createHash, randomBytes } from "crypto";

// "Log in on another device": a signed-in user makes a link that signs another browser in as them.
// The link carries a random code; only its hash is stored, it expires after LOGIN_LINK_TTL_MS, and
// it works once (using it deletes it).
export const LOGIN_LINK_TTL_MS = 10 * 60 * 1000;

export function newLoginCode(): string {
    return randomBytes(32).toString("base64url");
}

export function hashLoginCode(code: string): string {
    return createHash("sha256").update(code).digest("hex");
}

export function loginCodeExpiresAt(createdAt: Date): Date {
    return new Date(createdAt.getTime() + LOGIN_LINK_TTL_MS);
}

// The stored code's user, if the code can still be used at `now`; null when it's unknown, already
// used (deleted) or expired.
export function userIdIfUsable(
    record: { userId: string; expires_at: Date } | null,
    now: Date,
): string | null {
    if (!record || now.getTime() >= record.expires_at.getTime()) {
        return null;
    }
    return record.userId;
}
