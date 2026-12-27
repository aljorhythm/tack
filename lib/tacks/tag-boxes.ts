import type { TagQuery } from "./tag-query";
import {
    isMarkedTerm,
    isSiteTerm,
    isWordTerm,
    parseTagQuery,
    readTerm,
    savedTerm,
    siteOf,
    siteTerm,
    tagQueryText,
    UNTAGGED,
    wordOf,
    wordTerm,
} from "./tag-query";
import { sanitizeTag } from "./tags";

// Search without syntax: tags in boxes, joined by "and"; a box of two or more tags means "either
// of these". Clicking the "and" between two boxes makes it "or" and joins them; clicking an "or"
// inside a box splits it again. Without tags come after, as "and not". The search becomes the tag
// query text (lib/tacks/tag-query.ts), so urls and the server stay the same:
// `testing (react | playwright) -later`. A word (`word:practical`, anywhere in a title, url or tag),
// a site (`site:martinfowler.com`), a time (`saved:week`) and `is:untagged` go in a box as a tag does.
export type TagSearch = { boxes: string[][]; without: string[] };

// How a tag is added: a new box (and), into the last box (or), or as a without tag (not).
export type AddAs = "and" | "or" | "not";

export function emptySearch(): TagSearch {
    return { boxes: [], without: [] };
}

export function isEmptySearch(search: TagSearch): boolean {
    return search.boxes.length === 0 && search.without.length === 0;
}

// what a box holds, as part of a query: a box never holds a term that asks for nothing
const termNode = (term: string): TagQuery => readTerm(term)!;

// A part of a query as a box holds it; null when it can't: a group, or a tag that reads as something
// else (one named `word:x`).
function termOf(part: TagQuery): string | null {
    switch (part.kind) {
        case "word":
            return wordTerm(part.word);
        case "untagged":
            return UNTAGGED;
        case "site":
            return siteTerm(part.host);
        case "saved":
            return savedTerm(part.when);
        case "tag":
            return isMarkedTerm(part.tag) ? null : part.tag;
        default:
            return null;
    }
}

function boxNode(box: string[]): TagQuery {
    return box.length === 1 ? termNode(box[0]) : { kind: "or", of: box.map(termNode) };
}

// The query text for a search: the boxes, then the without tags.
export function searchQuery(search: TagSearch): string {
    const parts: TagQuery[] = [
        ...search.boxes.map(boxNode),
        ...search.without.map((tag): TagQuery => ({ kind: "not", of: termNode(tag) })),
    ];
    if (parts.length === 0) {
        return "";
    }
    return tagQueryText(parts.length === 1 ? parts[0] : { kind: "and", of: parts });
}

// A query as a search: empty for no query, null when the boxes can't hold it (an either of an
// and, a not of a group): it still searches, but can only be shown as text.
export function searchFromQuery(query: string | null): TagSearch | null {
    const parsed = parseTagQuery(query ?? "");
    if (parsed === null) {
        return emptySearch();
    }
    const search = emptySearch();
    for (const part of parsed.kind === "and" ? parsed.of : [parsed]) {
        const isNot = part.kind === "not";
        const terms = (isNot ? [part.of] : part.kind === "or" ? part.of : [part]).map(termOf);
        const held = terms.filter((term) => term !== null);
        if (held.length < terms.length) {
            return null;
        }
        if (isNot) {
            search.without.push(...held);
        } else {
            search.boxes.push(held);
        }
    }
    return search;
}

export function allTags(search: TagSearch): string[] {
    return [...search.boxes.flat(), ...search.without];
}

export function removeTag(search: TagSearch, tag: string): TagSearch {
    return {
        boxes: search.boxes.map((box) => box.filter((t) => t !== tag)).filter((box) => box.length),
        without: search.without.filter((t) => t !== tag),
    };
}

// One tag or word added; one already in the search moves to where it's added.
function addTerm(search: TagSearch, term: string, as: AddAs): TagSearch {
    const { boxes, without } = removeTag(search, term);
    if (as === "not") {
        return { boxes, without: [...without, term] };
    }
    if (as === "or" && boxes.length > 0) {
        const last = boxes.length - 1;
        return { boxes: boxes.map((box, i) => (i === last ? [...box, term] : box)), without };
    }
    return { boxes: [...boxes, [term]], without };
}

// What's typed as a term: a tag (or `is:untagged`, or `saved:week`), sanitized like every tag, `site:` with a site, or
// `word:` with a word (quotes mark a word's ends in a query, so they can't be in it). "" when it's
// none of them.
function typedTerm(typed: string): string {
    if (isSiteTerm(typed)) {
        const site = siteOf(typed);
        return site && siteTerm(site);
    }
    if (!isWordTerm(typed)) {
        return sanitizeTag(typed);
    }
    const word = wordOf(typed.replace(/"/g, ""));
    return word && wordTerm(word);
}

// What's typed, added: a term for each word of it (tags never have spaces).
export function addTag(search: TagSearch, raw: string, as: AddAs): TagSearch {
    return raw
        .split(/[\s,]+/)
        .map(typedTerm)
        .filter((term) => term)
        .reduce((next, term) => addTerm(next, term, as), search);
}

// The "and" after box `at` clicked: it becomes "or", and the box joins the next one.
export function joinBoxes(search: TagSearch, at: number): TagSearch {
    if (at < 0 || at + 1 >= search.boxes.length) {
        return search;
    }
    const boxes = [...search.boxes];
    boxes.splice(at, 2, [...search.boxes[at], ...search.boxes[at + 1]]);
    return { ...search, boxes };
}

// The "or" before tag `before` in box `at` clicked: it becomes "and", splitting the box there.
export function splitBox(search: TagSearch, at: number, before: number): TagSearch {
    const box = search.boxes[at];
    if (!box || before <= 0 || before >= box.length) {
        return search;
    }
    const boxes = [...search.boxes];
    boxes.splice(at, 1, box.slice(0, before), box.slice(before));
    return { ...search, boxes };
}

export function excludeTag(search: TagSearch, tag: string): TagSearch {
    return addTerm(search, tag, "not");
}

export function includeTag(search: TagSearch, tag: string): TagSearch {
    return addTerm(search, tag, "and");
}

export type SummaryPart =
    | { kind: "box"; tags: string[] }
    | { kind: "and" }
    | { kind: "not"; tags: string[] };

// "testing and (react or playwright), not later", as parts to render.
export function searchSummary(search: TagSearch): SummaryPart[] {
    const parts: SummaryPart[] = [];
    search.boxes.forEach((box, i) => {
        if (i > 0) {
            parts.push({ kind: "and" });
        }
        parts.push({ kind: "box", tags: box });
    });
    if (search.without.length) {
        parts.push({ kind: "not", tags: search.without });
    }
    return parts;
}
