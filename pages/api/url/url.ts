import fetch from "node-fetch";
import { parse } from "node-html-parser";
import type { AxiosError } from "axios";
import axios from "axios";
import { log } from "../../../log";

export async function getTitle(url: string): Promise<string | null> {
    url = url.indexOf("://") === -1 ? "https://" + url : url;
    log("#toremove", "getTitle", url, axios.defaults);
    try {
        const response = await axios({
            method: "get",
            url: url,
            timeout: 300,
            transitional: {
                clarifyTimeoutError: true,
                forcedJSONParsing: true,
                silentJSONParsing: true,
            },
        });
        log("#toremove", "getTitle 2", url);

        const html = parse(response.data);
        const title = html.querySelector("title");
        return title?.text || null;
    } catch (e) {
        log((e as AxiosError).message);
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
