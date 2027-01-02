import * as z from "zod";
import { tagsFrom } from "./tags";
import { withoutTracking } from "./url";

export type Tack = {
    url: string;
    userId: string;
    id: string;
    tags: Array<string>;
    created_at: Date;
    title: string | null;
};

// A tack as the API answers it, in JSON: created_at is an ISO date. Clients parse answers with
// these schemas; lib/docs/api.ts documents them (and the API tests hold the answers to that).
export const TACK_JSON = z.object({
    id: z.string(),
    url: z.string(),
    title: z
        .string()
        .nullable()
        .describe("the page's title; null if it couldn't be read yet (it's asked for again later)"),
    tags: z.array(z.string()),
    created_at: z.iso.datetime(),
    userId: z.string(),
});
export type TackJson = z.infer<typeof TACK_JSON>;

// A tack from its JSON: created_at a date again.
export function tackFromJson(json: TackJson): Tack {
    return { ...json, created_at: new Date(json.created_at) };
}

// The text of a tack's page, read when asked.
export const TACK_TEXT = z.object({
    text: z.string().nullable().describe("null if it couldn't be read"),
});

// What you type to tack a url: `example.com #reading #later`.
export type CreateTackFrom = {
    inputString: string;
};

export const POPULAR_TAG = z.object({
    tag: z.string(),
    count: z.number().int().describe("how many of your pins have it"),
});
export type PopularTag = z.infer<typeof POPULAR_TAG>;

// Tacking a url you already have: keep its tags and add the new ones, once each, in order.
export function mergeTags(
    existing: string[],
    incoming: string[],
): { tags: string[]; added: string[] } {
    const tags = [...existing];
    const added: string[] = [];
    for (const tag of incoming) {
        if (!tags.includes(tag)) {
            tags.push(tag);
            added.push(tag);
        }
    }
    return { tags, added };
}

// The url and tags in a tack input: the first word is the url (without tracking parameters), the
// rest are tags.
export function parseTackInput(createFrom: CreateTackFrom): { url: string; tags: string[] } {
    const { inputString } = createFrom;
    const url = inputString.replace(/ .*$/s, "");
    return { url: withoutTracking(url), tags: tagsFrom(inputString.split(" ").slice(1)) };
}

// A title as stored: whitespace (newlines, non-breaking spaces) trimmed and collapsed; blank is none.
export function titleFrom(text: string | null): string | null {
    return text?.replace(/\s+/g, " ").trim() || null;
}
