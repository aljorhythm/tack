import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { APIError, createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { bearer, username } from "better-auth/plugins";
import validator from "validator";
import * as z from "zod";
import { hostedAs } from "../shared/hosted-as";
import { database } from "../shared/mongodb";
import { googleClient, withUsername } from "./google";
import { hashPassword, isPasswordOf } from "./password-hash";
import { consumeLoginCode, endLoginCodes } from "./login-link-repository";
import { revokeApiKeys } from "./api-key-repository";
import { endAuthorizationCodes } from "./authorization-code-repository";
import log, { logError } from "../../log";

// Sign-in and sessions, by Better Auth (product.md, 2026-12-13). Sessions are stored in MongoDB
// behind an HttpOnly cookie, expire after 7 days unused, and end on sign-out. tack's own API keeps
// its shape: /api/token answers a session token, which works in a `token` header.

// "Log in on another device": uses up a login link's code and starts a new session for its user.
// tack makes and checks the codes (login-link-repository); Better Auth only sets the session cookie.
const loginLinks = () => ({
    id: "tack-login-link",
    endpoints: {
        useLoginLink: createAuthEndpoint(
            "/login-link/use",
            { method: "POST", body: z.object({ code: z.string() }) },
            async (ctx) => {
                const userId = await consumeLoginCode(ctx.body.code);
                const user = userId ? await ctx.context.internalAdapter.findUserById(userId) : null;
                if (!user) {
                    throw new APIError("UNAUTHORIZED", { message: "used or expired" });
                }
                const session = await ctx.context.internalAdapter.createSession(user.id);
                await setSessionCookie(ctx, { session, user });
                const username = "username" in user ? user.username : undefined;
                return ctx.json({ username: typeof username === "string" ? username : "" });
            },
        ),
    },
});

type InternalAdapter = Awaited<ReturnType<typeof makeAuth>["$context"]>["internalAdapter"];

// The first Google sign-in to an account whose email Google hasn't proved takes the account over:
// signing up checks no email, so whoever made it may not own the email (product.md, 2026-12-21).
// Its password goes, and every session, login link, API key and connected app ends. Better Auth then marks the email
// verified, so a later Google sign-in ends nothing.
async function googleTakesOver(adapter: InternalAdapter, userId: string): Promise<void> {
    const user = await adapter.findUserById(userId);
    if (!user || user.emailVerified) {
        return;
    }
    for (const account of await adapter.findAccounts(userId)) {
        if (account.providerId === "credential") {
            await adapter.deleteAccount(account.id);
        }
    }
    await adapter.deleteUserSessions(userId);
    await endLoginCodes(userId);
    await endAuthorizationCodes(userId);
    await revokeApiKeys(userId);
}

function makeAuth() {
    const google = googleClient();
    return betterAuth({
        secret: process.env.AUTH_TOKEN_SECRET,
        // its message only: Better Auth's details can quote an email or username (a duplicate key)
        logger: {
            log: (level, message) => (level === "error" ? logError : log)(`[auth] ${message}`),
        },
        // where tack is served: its public address, which Railway names, and a local server. Requests
        // from any other host are refused.
        baseURL: {
            allowedHosts: [
                ...(process.env.RAILWAY_PUBLIC_DOMAIN ? [process.env.RAILWAY_PUBLIC_DOMAIN] : []),
                "localhost:*",
                "127.0.0.1:*",
            ],
        },
        basePath: "/api/auth",
        // Secure cookies on Railway (https); a local production build runs on plain http, where
        // WebKit refuses them
        advanced: { useSecureCookies: hostedAs() !== "local" },
        database: mongodbAdapter(database()),
        user: {
            modelName: "users",
            additionalFields: {
                // made with Google, and its owner hasn't chosen a username yet
                usernamePending: { type: "boolean", required: false, input: false },
            },
        },
        databaseHooks: {
            user: { create: { before: async (user) => ({ data: withUsername(user) }) } },
            // linking Google to an account: before Better Auth marks its email verified
            account: {
                create: {
                    before: async (account, ctx) => {
                        if (account.providerId !== "google") {
                            return;
                        }
                        if (!ctx) {
                            throw new Error("linking Google outside a sign-in");
                        }
                        await googleTakesOver(ctx.context.internalAdapter, account.userId);
                    },
                },
            },
        },
        socialProviders: google ? { google: { ...google, prompt: "select_account" } } : {},
        account: {
            // Google signs in to the account that has its (verified) email, and takes it over when
            // the email wasn't verified yet (googleTakesOver; product.md, 2026-12-21)
            accountLinking: { requireLocalEmailVerified: false },
        },
        onAPIError: { errorURL: "/login" },
        emailAndPassword: {
            enabled: true,
            autoSignIn: false,
            // accounts made before Better Auth have bcrypt hashes; new ones get the same
            password: {
                hash: hashPassword,
                verify: ({ hash, password }) => isPasswordOf(hash, password),
            },
        },
        // tack limits logins itself (login-limit): Better Auth's limiter only sees requests to
        // /api/auth, and tack's login, /api/token, calls it directly.
        rateLimit: { enabled: false },
        // off over http, where they'd skip that limit and tack's sign-up rules
        disabledPaths: ["/sign-in/email", "/sign-in/username", "/sign-up/email"],
        plugins: [
            // tack's username rule, unchanged: alphanumeric, any length, kept as typed
            username({
                minUsernameLength: 1,
                maxUsernameLength: Number.MAX_SAFE_INTEGER,
                usernameValidator: (name) => validator.isAlphanumeric(name),
                usernameNormalization: false,
                displayUsernameNormalization: false,
            }),
            // a session token in `Authorization: Bearer` (lib/web/request.ts sends the `token` header there)
            bearer(),
            loginLinks(),
        ],
    });
}

let made: ReturnType<typeof makeAuth> | null = null;

// Made on first use, not on import: it needs the database, which a build or a unit test has none of.
export function auth() {
    made ??= makeAuth();
    return made;
}

// The id of the account whose session these headers carry (a session cookie, or a bearer token),
// or null when there's none or it has expired or ended.
export async function sessionUserId(headers: Headers): Promise<string | null> {
    const session = await auth().api.getSession({ headers });
    return session?.user.id ?? null;
}
