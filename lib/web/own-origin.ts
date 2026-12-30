import type { IncomingHttpHeaders } from "http";

// Where tack is served, as the request reached it: tack's own pages may be fetched though they're on
// this machine (lib/page-content). Only the Host header, which Railway routes by; a forwarded host is
// whatever the client sent.
export function ownOrigin(headers: IncomingHttpHeaders): string | undefined {
    if (!headers.host) {
        return undefined;
    }
    const proto = headers["x-forwarded-proto"] === "https" ? "https" : "http";
    return `${proto}://${headers.host}`;
}
