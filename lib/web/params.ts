import type { ParsedUrlQuery } from "querystring";

// A query or route parameter's value, or the first of several; null when it isn't there. Safe in
// the browser: it imports nothing from the server.
export function getFirstParamValue(params: ParsedUrlQuery | undefined, key: string): string | null {
    if (!params) {
        return null;
    }
    const values = params[key];

    if (typeof values === "undefined") {
        return null;
    }
    if (Array.isArray(values)) {
        return values[0] ?? null;
    }

    return values;
}
