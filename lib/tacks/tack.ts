import { sanitizeTag } from "./tags";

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

// The url and tags in a tack input: the first word is the url, the rest are tags.
export function parseTackInput(createFrom: CreateTackFrom): { url: string; tags: string[] } {
    const parsedElements = createFrom.inputString.split(" ");
    return { url: parsedElements[0], tags: parsedElements.slice(1).map(sanitizeTag) };
}
