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
