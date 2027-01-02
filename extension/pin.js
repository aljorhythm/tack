// Where the extension saves to.
export const SERVER = "https://tagpin.app";

/**
 * Pins a page with its tags, as whoever is logged in to tagpin in this browser.
 * @param {{ url: string, tags: string }} page its tags separated by spaces, as typed
 * @param {(url: string, init: RequestInit) => Promise<Pick<Response, "ok" | "status" | "json">>} fetch
 * @returns {Promise<{ pinned: true } | { pinned: false, loggedOut: true } | { pinned: false, why: string }>}
 */
export async function pin({ url, tags }, fetch) {
    let response;
    try {
        response = await fetch(`${SERVER}/api/tack`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                inputString: [url, ...tags.split(/\s+/).filter(Boolean)].join(" "),
            }),
        });
    } catch {
        return { pinned: false, why: "Couldn't reach tagpin. Are you online?" };
    }
    if (response.status === 401) {
        return { pinned: false, loggedOut: true };
    }
    if (!response.ok) {
        // an error page on the way isn't JSON
        const said = await response.json().catch(() => null);
        return { pinned: false, why: said?.error ?? "Couldn't pin it." };
    }
    return { pinned: true };
}

/**
 * Whether nobody is logged in to tagpin in this browser.
 * @param {(url: string, init: RequestInit) => Promise<Pick<Response, "status">>} fetch
 */
export async function loggedOut(fetch) {
    try {
        const response = await fetch(`${SERVER}/api/user`, { credentials: "include" });
        return response.status === 401;
    } catch {
        return false; // no connection: pinning says so
    }
}

/**
 * Whether a tab has a page that can be pinned: not the browser's own pages, or a file.
 * @param {string | undefined} url
 */
export function canPin(url) {
    return /^https?:\/\//.test(url ?? "");
}
