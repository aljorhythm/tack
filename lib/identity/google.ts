import { randomBytes } from "crypto";

// Sign in with Google (product.md, 2026-12-13). On only where the OAuth client's id and secret are
// set: prod, and a local server given them. A Vercel preview has none.
export function googleClient(
    env: Record<string, string | undefined> = process.env,
): { clientId: string; clientSecret: string } | null {
    const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = env;
    return clientId && clientSecret ? { clientId, clientSecret } : null;
}

// An account made by Google comes without a username, which every account has (a unique index
// allows only one without). It gets a random one until its owner chooses theirs (/login/username).
export function withUsername<T extends object>(
    user: T,
): T | (T & { username: string; displayUsername: string; usernamePending: true }) {
    if ("username" in user && user.username) {
        return user;
    }
    const username = `user${randomBytes(6).toString("hex")}`;
    return { ...user, username, displayUsername: username, usernamePending: true };
}
