import type { IncomingHttpHeaders } from "http";

// Whether a page on another site sent this request: browsers send its Origin, and a form on any
// site can post to tack. A request without one is from a script or an agent, not a page. Compared
// with the Host the request came to (Railway routes by it).
export function fromAnotherSite(headers: IncomingHttpHeaders): boolean {
    const { origin, host } = headers;
    if (origin === undefined) {
        return false;
    }
    return !URL.canParse(origin) || new URL(origin).host !== host;
}
