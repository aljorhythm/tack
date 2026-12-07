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

// What you type to tack a url: `example.com #reading #later`.
export type CreateTackFrom = {
    inputString: string;
};

export type PopularTag = {
    tag: string;
    count: number;
};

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
    const parsedElements = createFrom.inputString.split(" ");
    return { url: withoutTracking(parsedElements[0]), tags: tagsFrom(parsedElements.slice(1)) };
}

// A title as stored: whitespace (newlines, non-breaking spaces) trimmed and collapsed; blank is none.
export function titleFrom(text: string | null): string | null {
    return text?.replace(/\s+/g, " ").trim() || null;
}
