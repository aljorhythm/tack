import { createHash } from "crypto";
import * as z from "zod";
import type { Scope } from "./api-key";
import { AUTHORIZE_PATH } from "../shared/authorize-path";

// Connecting an app that signs in by itself, like claude.ai, instead of being given an API key
// (product.md, 2026-12-26): tack is its own OAuth 2.1 server, for /api/mcp only. The app registers
// itself, sends the person to /oauth/authorize, and trades the code they come back with for a token.
// These are the rules, on plain data; lib/identity/authorization-code-repository.ts keeps the codes.

export const MCP_PATH = "/api/mcp";
export const RESOURCE_METADATA_PATH = `/.well-known/oauth-protected-resource${MCP_PATH}`;

// What an app may be allowed: what the MCP tools do.
const APP_SCOPES = ["tacks:read", "tacks:write"] as const satisfies Scope[];

// An OAuth error as the app is told it: `code` is one of the standard's.
export class OAuthRefusedError extends Error {
    constructor(readonly code: string, message: string) {
        super(message);
    }
}

// One to send back to the app with the person: the app and its address are known to be right.
export class SendBackError extends OAuthRefusedError {
    constructor(code: string, message: string, readonly backTo: string) {
        super(code, message);
    }
}

// Claude's own callbacks (claude.ai and the apps).
const CLAUDE_CALLBACKS = [
    "https://claude.ai/api/mcp/auth_callback",
    "https://claude.com/api/mcp/auth_callback",
];

// An app on the person's own computer (Claude Code) listens there: the code never leaves it.
function onThisComputer(uri: string): URL | null {
    if (!URL.canParse(uri) || uri.includes("#")) {
        return null;
    }
    const url = new URL(uri);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return url.protocol === "http:" && local && !url.username && !url.password ? url : null;
}

// Where a person, and the code that signs an app in as them, may be sent: nowhere else.
function mayReturnTo(uri: string): boolean {
    return CLAUDE_CALLBACKS.includes(uri) || onThisComputer(uri) !== null;
}

// An app on this computer may listen on another port each time (RFC 8252, 7.3).
function sameAddress(registered: string, asked: string): boolean {
    const [one, other] = [onThisComputer(registered), onThisComputer(asked)];
    if (!one || !other) {
        return registered === asked;
    }
    one.port = other.port;
    return one.href === other.href;
}

// An app names itself, so its name is only ever plain text on one line: characters that aren't seen
// or turn the text around are taken out.
function plainName(name: string): string {
    const plain = name.replace(/\s+/g, " ").replace(/\p{C}/gu, "").trim();
    return [...plain].slice(0, 60).join("") || "An app";
}

export type App = { name: string; redirectUris: string[] };

// What an app sends to register itself (RFC 7591); the rest of what it says changes nothing.
const REGISTRATION = z.object({
    client_name: z.string().catch(""),
    redirect_uris: z.array(z.string().max(500)).min(1).max(5),
});

export function parseRegistration(body: unknown): App {
    let sent;
    try {
        sent = REGISTRATION.parse(body);
    } catch {
        throw new OAuthRefusedError("invalid_client_metadata", "send 1 to 5 redirect_uris");
    }
    if (!sent.redirect_uris.every(mayReturnTo)) {
        throw new OAuthRefusedError(
            "invalid_redirect_uri",
            "an app may send people back only to Claude, or to their own computer (http://localhost)",
        );
    }
    return { name: plainName(sent.client_name), redirectUris: sent.redirect_uris };
}

// Nothing is stored for a registration: an app's id is its registration, checked again each time
// it's used. Making one up by hand gives nothing that registering doesn't.
export function clientIdOf({ name, redirectUris }: App): string {
    return Buffer.from(JSON.stringify([name, redirectUris])).toString("base64url");
}

const CLIENT_ID = z.tuple([z.string(), z.array(z.string())]);

function appFrom(clientId: string): App {
    try {
        const [client_name, redirect_uris] = CLIENT_ID.parse(
            JSON.parse(Buffer.from(clientId, "base64url").toString()),
        );
        return parseRegistration({ client_name, redirect_uris });
    } catch {
        throw new OAuthRefusedError("invalid_client", "tagpin doesn't know this app");
    }
}

// What an app asks a person for, once checked.
export type AuthorizationRequest = {
    app: App;
    clientId: string;
    redirectUri: string;
    state: string | undefined;
    challenge: string;
    scopes: Scope[];
};

const FROM = z.object({ client_id: z.string(), redirect_uri: z.string() });
const ASKED = z.object({
    response_type: z.literal("code"),
    code_challenge: z.string().regex(/^[\w-]{43}$/),
    code_challenge_method: z.literal("S256"),
    resource: z.string().optional(),
    scope: z.string().optional(),
});

// Checks what /oauth/authorize is sent. An app or an address that isn't right is an
// OAuthRefusedError: the person stays on tack. Anything else goes back to the app (SendBackError).
export function parseAuthorizationRequest(sent: unknown, origin: string): AuthorizationRequest {
    let from;
    try {
        from = FROM.parse(sent);
    } catch {
        throw new OAuthRefusedError("invalid_request", "send one client_id and one redirect_uri");
    }
    const { client_id: clientId, redirect_uri: redirectUri } = from;
    const app = appFrom(clientId);
    if (!app.redirectUris.some((uri) => sameAddress(uri, redirectUri))) {
        throw new OAuthRefusedError("invalid_request", "not an address this app registered");
    }
    const { state } = z.object({ state: z.string().optional().catch(undefined) }).parse(sent);
    const sendBack = (code: string, message: string) =>
        new SendBackError(
            code,
            message,
            returnUrl({ redirectUri, state }, origin, { error: code, error_description: message }),
        );
    let asked;
    try {
        asked = ASKED.parse(sent);
    } catch {
        throw sendBack("invalid_request", "ask for a code, with an S256 code_challenge");
    }
    if (asked.resource !== undefined && asked.resource !== origin + MCP_PATH) {
        throw sendBack("invalid_target", `a token is only for ${origin}${MCP_PATH}`);
    }
    const names = asked.scope?.split(" ").filter(Boolean) ?? [];
    const scopes = APP_SCOPES.filter((scope) => !names.length || names.includes(scope));
    if (!scopes.length) {
        throw sendBack("invalid_scope", `an app can have ${APP_SCOPES.join(" and ")}`);
    }
    return { app, clientId, redirectUri, state, challenge: asked.code_challenge, scopes };
}

// Back to the app, with a code or an error, its own `state`, and who answers (RFC 9207).
export function returnUrl(
    { redirectUri, state }: Pick<AuthorizationRequest, "redirectUri" | "state">,
    origin: string,
    answer: Record<string, string>,
): string {
    const url = new URL(redirectUri);
    for (const [name, value] of Object.entries({ ...answer, iss: origin })) {
        url.searchParams.set(name, value);
    }
    if (state !== undefined) {
        url.searchParams.set("state", state);
    }
    return url.href;
}

// Where the person goes back to, as the consent page says it.
export function placeOf(redirectUri: string): string {
    return onThisComputer(redirectUri) ? "an app on this computer" : new URL(redirectUri).host;
}

// What a code stands for, kept until it's used or ends.
export type Authorization = {
    userId: string;
    app: string;
    clientId: string;
    redirectUri: string;
    challenge: string;
    scopes: Scope[];
    expiresAt: Date;
};

const TOKEN_REQUEST = z.object({
    code: z.string(),
    client_id: z.string(),
    redirect_uri: z.string(),
    code_verifier: z.string(),
});
export type TokenRequest = z.infer<typeof TOKEN_REQUEST>;

export function parseTokenRequest(body: unknown): TokenRequest {
    const { grant_type } = z
        .object({ grant_type: z.unknown() })
        .catch({ grant_type: "" })
        .parse(body);
    if (grant_type !== "authorization_code") {
        throw new OAuthRefusedError("unsupported_grant_type", "send an authorization_code");
    }
    try {
        return TOKEN_REQUEST.parse(body);
    } catch {
        throw new OAuthRefusedError(
            "invalid_request",
            "send code, client_id, redirect_uri and code_verifier",
        );
    }
}

export function challengeOf(verifier: string): string {
    return createHash("sha256").update(verifier).digest("base64url");
}

// The authorization a code stood for, if it hasn't ended and whoever sends it is the app that asked:
// the same id and address, and the secret behind the challenge.
export function authorized(
    found: Authorization | null,
    asked: TokenRequest,
    now: Date,
): Authorization {
    if (
        !found ||
        found.expiresAt <= now ||
        found.clientId !== asked.client_id ||
        found.redirectUri !== asked.redirect_uri ||
        found.challenge !== challengeOf(asked.code_verifier)
    ) {
        throw new OAuthRefusedError("invalid_grant", "the code is used, expired or not yours");
    }
    return found;
}

// What /.well-known/oauth-protected-resource answers (RFC 9728).
export function resourceMetadata(origin: string) {
    return {
        resource: origin + MCP_PATH,
        authorization_servers: [origin],
        scopes_supported: APP_SCOPES,
        bearer_methods_supported: ["header"],
        resource_name: "tagpin",
        resource_documentation: `${origin}/docs`,
    };
}

// What /.well-known/oauth-authorization-server answers (RFC 8414).
export function serverMetadata(origin: string) {
    return {
        issuer: origin,
        authorization_endpoint: origin + AUTHORIZE_PATH,
        token_endpoint: `${origin}/api/oauth/token`,
        registration_endpoint: `${origin}/api/oauth/register`,
        scopes_supported: APP_SCOPES,
        response_types_supported: ["code"],
        grant_types_supported: ["authorization_code"],
        token_endpoint_auth_methods_supported: ["none"],
        code_challenge_methods_supported: ["S256"],
        authorization_response_iss_parameter_supported: true,
        service_documentation: `${origin}/docs`,
    };
}
