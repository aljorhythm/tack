import type { TagQuery } from "./tag-query";
import { parseTagQuery, tagQueryText } from "./tag-query";
import { sanitizeTag } from "./tags";

// Search without syntax: tags in boxes, joined by "and"; a box of two or more tags means "either
// of these". Clicking the "and" between two boxes makes it "or" and joins them; clicking an "or"
// inside a box splits it again. Without tags come after, as "and not". The search becomes the tag
// query text (lib/tacks/tag-query.ts), so urls and the server stay the same:
// `testing (react | playwright) -later`.
export type TagSearch = { boxes: string[][]; without: string[] };

// How a tag is added: a new box (and), into the last box (or), or as a without tag (not).
export type AddAs = "and" | "or" | "not";

export function emptySearch(): TagSearch {
    return { boxes: [], without: [] };
}

export function isEmptySearch(search: TagSearch): boolean {
    return search.boxes.length === 0 && search.without.length === 0;
}

const tagNode = (tag: string): TagQuery => ({ kind: "tag", tag });
const isTagNode = (part: TagQuery): part is Extract<TagQuery, { kind: "tag" }> =>
    part.kind === "tag";

function boxNode(box: string[]): TagQuery {
    return box.length === 1 ? tagNode(box[0]) : { kind: "or", of: box.map(tagNode) };
}

// The query text for a search: the boxes, then the without tags.
export function searchQuery(search: TagSearch): string {
    const parts: TagQuery[] = [
        ...search.boxes.map(boxNode),
        ...search.without.map((tag): TagQuery => ({ kind: "not", of: tagNode(tag) })),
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
        if (part.kind === "tag") {
            search.boxes.push([part.tag]);
        } else if (part.kind === "not" && part.of.kind === "tag") {
            search.without.push(part.of.tag);
        } else if (part.kind === "or" && part.of.every(isTagNode)) {
            search.boxes.push(part.of.map((p) => p.tag));
        } else {
            return null;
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

// What's typed, added: each word a tag (tags never have spaces), sanitized like every tag. A tag
// already in the search moves to where it's added.
export function addTag(search: TagSearch, raw: string, as: AddAs): TagSearch {
    let next = search;
    for (const word of raw.split(/[\s,]+/)) {
        const tag = sanitizeTag(word);
        if (!tag) {
            continue;
        }
        next = removeTag(next, tag);
        if (as === "not") {
            next = { ...next, without: [...next.without, tag] };
        } else if (as === "or" && next.boxes.length > 0) {
            const last = next.boxes.length - 1;
            next = {
                ...next,
                boxes: next.boxes.map((box, i) => (i === last ? [...box, tag] : box)),
            };
        } else {
            next = { ...next, boxes: [...next.boxes, [tag]] };
        }
    }
    return next;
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
    return addTag(search, tag, "not");
}

export function includeTag(search: TagSearch, tag: string): TagSearch {
    return addTag(search, tag, "and");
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
