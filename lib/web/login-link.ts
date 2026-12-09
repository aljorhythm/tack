import type { IncomingHttpHeaders } from "http";

function first(value: string | string[] | undefined): string | undefined {
    const one = Array.isArray(value) ? value[0] : value;
    return one?.split(",")[0].trim() || undefined;
}

// Where the browser reached the app: behind Vercel's proxy, the forwarded host and protocol.
export function requestOrigin(headers: IncomingHttpHeaders): string {
    const host = first(headers["x-forwarded-host"]) || first(headers.host) || "localhost";
    const proto = first(headers["x-forwarded-proto"]) || "http";
    return `${proto}://${host}`;
}

export function loginLinkUrl(origin: string, code: string): string {
    return `${origin}/login/link?code=${encodeURIComponent(code)}`;
}

// The cookie a normal login sets (react-cookie in useSessionUser): readable by the page, which uses
// it to know it's signed in, so not HttpOnly. Secure when the app is on https.
export function tokenCookie(token: string, origin: string): string {
    const secure = origin.startsWith("https:") ? "; Secure" : "";
    return `token=${token}; Path=/; SameSite=Lax${secure}`;
}
