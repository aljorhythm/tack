// Query parameters that only track where a click came from: they don't change the page.
const TRACKERS = new Set([
    "fbclid",
    "gclid",
    "gclsrc",
    "dclid",
    "gbraid",
    "wbraid",
    "msclkid",
    "mc_cid",
    "mc_eid",
    "igshid",
    "igsh",
    "yclid",
    "twclid",
    "ttclid",
    "li_fat_id",
    "_hsenc",
    "_hsmi",
    "mkt_tok",
]);

// Hosts where `si` is a share tracker rather than part of the address.
const SI_HOSTS = /(^|\.)(youtube\.com|youtu\.be|spotify\.com)$/;

function hostOf(url: string): string {
    try {
        return new URL(url).hostname;
    } catch {
        return "";
    }
}

// The url without tracking parameters. Everything else (other parameters, their order and
// encoding, the fragment) is kept as typed, and a url with no trackers comes back unchanged.
export function withoutTracking(url: string): string {
    const hashAt = url.indexOf("#");
    const beforeHash = hashAt === -1 ? url : url.slice(0, hashAt);
    const fragment = hashAt === -1 ? "" : url.slice(hashAt);
    const queryAt = beforeHash.indexOf("?");
    if (queryAt === -1) {
        return url;
    }

    const stripSi = SI_HOSTS.test(hostOf(url));
    const isTracker = (param: string) => {
        const name = param.split("=")[0].toLowerCase();
        return name.startsWith("utm_") || TRACKERS.has(name) || (stripSi && name === "si");
    };

    const params = beforeHash.slice(queryAt + 1).split("&");
    const kept = params.filter((param) => !isTracker(param));
    if (kept.length === params.length) {
        return url;
    }
    const query = kept.join("&");
    return beforeHash.slice(0, queryAt) + (query ? `?${query}` : "") + fragment;
}

// The canonical form stored for a tack's url: has a scheme (https:// when none was given), a
// lowercased host, no default port, no trailing slash, no tracking parameters and no fragment.
export function normaliseUrl(url: string): string {
    const trimmed = url.trim();
    if (!trimmed) {
        return trimmed;
    }
    const withScheme = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed)
        ? trimmed
        : `https://${trimmed.replace(/^\/\//, "")}`;
    try {
        new URL(withScheme);
    } catch {
        return withoutTracking(trimmed);
    }
    const hashAt = withScheme.indexOf("#");
    const withoutFragment = hashAt === -1 ? withScheme : withScheme.slice(0, hashAt);
    const href = new URL(withoutTracking(withoutFragment)).href;
    const queryAt = href.indexOf("?");
    const path = (queryAt === -1 ? href : href.slice(0, queryAt)).replace(/\/+$/, "");
    const query = queryAt === -1 ? "" : href.slice(queryAt);
    return path + (query === "?" ? "" : query);
}
