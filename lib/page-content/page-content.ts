import fetch from "node-fetch";
import { parse } from "node-html-parser";
import type { AxiosError } from "axios";
import axios from "axios";
import { log } from "../../log";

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

// The title of the page at `url`, or null if it can't be fetched in time. Adding a tack waits
// for this, so it gives up after a few seconds.
export async function getTitle(
    url: string,
    { timeoutMs = 5000 }: { timeoutMs?: number } = {},
): Promise<string | null> {
    url = url.indexOf("://") === -1 ? "https://" + url : url;
    try {
        const response = await axios({
            method: "get",
            url: url,
            timeout: timeoutMs,
            headers: BROWSER_HEADERS,
            responseType: "text",
            transitional: {
                clarifyTimeoutError: true,
                forcedJSONParsing: true,
                silentJSONParsing: true,
            },
        });
        return pageTitle(String(response.data));
    } catch (e) {
        log("getTitle", url, (e as AxiosError).message);
        return null;
    }
}

// A page's readable text: the body's text without scripts, styles and other non-text elements,
// lines trimmed and runs of blank lines squeezed to one. null when there's none.
export function pageText(html: string): string | null {
    const body = parse(html).querySelector("body");
    if (!body) {
        return null;
    }
    body.querySelectorAll("script, style, noscript, template").forEach((element) =>
        element.remove(),
    );
    const text = body.innerText
        .split("\n")
        .map((line) => line.trim())
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    return text || null;
}

export async function getText(url: string): Promise<string | null> {
    url = url.indexOf("://") === -1 ? "https://" + url : url;

    try {
        const response = await fetch(url, { timeout: 5000 });
        return pageText(await response.text());
    } catch {
        return null;
    }
}
const exports = {};
export default exports;
