import { parse } from "node-html-parser";
import type { HTMLElement } from "node-html-parser";
import axios from "axios";
import net from "node:net";
import { log } from "../../log";
import { errorMessage } from "../shared/error-message";
import { isPublicAddress, lookupPublic } from "./public-address";

// Many sites refuse or strip a bare HTTP client, so ask like a browser does.
const BROWSER_HEADERS = {
    "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en;q=0.9",
};

// A page's title: the <title>, or og:title when that's empty, whitespace trimmed and collapsed.
export function pageTitle(html: string): string | null {
    const root = parse(html);
    const clean = (text: string | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
    const title = clean(root.querySelector("title")?.text);
    const ogTitle = clean(root.querySelector('meta[property="og:title"]')?.getAttribute("content"));
    return title || ogTitle || null;
}

type FetchOptions = {
    // where tack itself is served (http://localhost:3100): its own pages may be fetched, though on
    // this machine (the test sites)
    ownOrigin?: string | undefined;
    timeoutMs?: number;
};

const MAX_REDIRECTS = 5;
// a link can be to a film or a disk image: stop reading, as no page is this long
const MAX_BYTES = 10 * 1024 * 1024;

// The html of the page at `url` (https:// when it has no scheme), or null if it can't be fetched
// in time. Only from a public address, or from tack's own origin: a tack can't make the server read
// its own network. Each redirect is checked the same way.
async function fetchPage(
    url: string,
    { ownOrigin, timeoutMs = 5000 }: FetchOptions,
): Promise<string | null> {
    try {
        let next = new URL(url.indexOf("://") === -1 ? "https://" + url : url);
        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
            if (!["http:", "https:"].includes(next.protocol)) {
                throw new Error(`${next.protocol} isn't fetched`);
            }
            const own = next.origin === ownOrigin;
            const host = next.hostname.replace(/^\[|\]$/g, "");
            if (!own && net.isIP(host) && !isPublicAddress(host)) {
                throw new Error(`${host} is not a public address`);
            }
            const response = await axios({
                method: "get",
                url: next.href,
                timeout: timeoutMs,
                headers: BROWSER_HEADERS,
                responseType: "text",
                transitional: { clarifyTimeoutError: true },
                maxRedirects: 0,
                maxContentLength: MAX_BYTES,
                validateStatus: () => true,
                proxy: false,
                ...(own ? {} : { lookup: lookupPublic }),
            });
            const location: unknown = response.headers["location"];
            if (response.status >= 300 && response.status < 400 && typeof location === "string") {
                next = new URL(location, next);
                continue;
            }
            if (response.status < 200 || response.status >= 300) {
                throw new Error(`answered ${response.status}`);
            }
            return String(response.data);
        }
        throw new Error(`more than ${MAX_REDIRECTS} redirects`);
    } catch (e) {
        log("fetchPage", url, errorMessage(e));
        return null;
    }
}

// The title of the page at `url`, or null if it can't be fetched in time. Adding a tack waits
// for this, so it gives up after a few seconds.
export async function getTitle(url: string, options: FetchOptions = {}): Promise<string | null> {
    const html = await fetchPage(url, options);
    return html === null ? null : pageTitle(html);
}

// Where a page keeps what it's about: its main part, or its one article (several are a list of them).
function mainPart(body: HTMLElement): HTMLElement {
    const main = body.querySelector("main, [role=main]");
    const articles = body.querySelectorAll("article");
    return main ?? (articles.length === 1 ? articles[0] : undefined) ?? body;
}

// An element's text, lines trimmed and runs of blank lines squeezed to one.
function textOf(element: HTMLElement): string {
    return element.innerText
        .split("\n")
        .map((line) => line.trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

// A page's readable text: its main part's, without menus and footers, scripts and styles. When that
// leaves nothing, everything the page says. null when there's none.
export function pageText(html: string): string | null {
    const body = parse(html).querySelector("body");
    if (!body) {
        return null;
    }
    const without = (selector: string) =>
        body.querySelectorAll(selector).forEach((element) => element.remove());
    without("script, style, noscript, template");
    const everything = textOf(body);
    without("nav, footer");
    return textOf(mainPart(body)) || textOf(body) || everything || null;
}

export async function getText(url: string, options: FetchOptions = {}): Promise<string | null> {
    const html = await fetchPage(url, options);
    return html === null ? null : pageText(html);
}
