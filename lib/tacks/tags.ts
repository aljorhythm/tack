import type { PopularTag } from "./tack";

// A tag without its leading #s, lowercase; only #s gives "", which is no tag.
export function sanitizeTag(rawTag: string) {
    return rawTag.replace(/^#+/, "").toLowerCase();
}

// The tags in some words, sanitized, without empty ones (a double space or a lone #).
export function tagsFrom(words: string[]): string[] {
    return words.map(sanitizeTag).filter((tag) => tag);
}

// The tags that match what's typed: names starting with it first, then ones containing it, each in the
// order given. All of them when nothing's typed.
export function matchTags<T extends { tag: string }>(tags: T[], typed: string): T[] {
    const term = sanitizeTag(typed.trim());
    const starts = tags.filter(({ tag }) => tag.startsWith(term));
    const contains = tags.filter(({ tag }) => !tag.startsWith(term) && tag.includes(term));
    return [...starts, ...contains];
}

// A name typed for a tag (renaming one): sanitized, or null when it's no tag (empty, only #s, or
// more than one word: tags have no spaces).
export function tagName(typed: string): string | null {
    const trimmed = typed.trim();
    if (/\s/.test(trimmed)) {
        return null;
    }
    return sanitizeTag(trimmed) || null;
}

// One tack's tags with `from` renamed to `to`, where it was. If the tack already has `to`, the two
// merge: `to` stays once, at the first of their places.
export function renameTag(tags: string[], from: string, to: string): string[] {
    const renamed = tags.map((tag) => (tag === from ? to : tag));
    return renamed.filter((tag, index) => renamed.indexOf(tag) === index);
}

// Each tag of some tacks, with how many of them have it, in the order first seen.
export function countTags(tacks: { tags: string[] }[]): PopularTag[] {
    const counts = new Map<string, number>();
    for (const tag of tacks.flatMap((tack) => tack.tags)) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    return [...counts].map(([tag, count]) => ({ tag, count }));
}

export class InvalidTagRenameError extends Error {}

// A rename request's body, checked: `from` is one of your tags as stored, `to` the name typed for it.
export function parseTagRename(body: unknown): { from: string; to: string } {
    const fields = typeof body === "object" && body !== null ? body : {};
    const from = "from" in fields ? fields.from : undefined;
    const to = "to" in fields ? fields.to : undefined;
    if (typeof from !== "string" || from === "" || typeof to !== "string") {
        throw new InvalidTagRenameError("send the tag to rename (from) and its new name (to)");
    }
    const name = tagName(to);
    if (name === null) {
        throw new InvalidTagRenameError("a tag is one word, without spaces");
    }
    if (name === from) {
        throw new InvalidTagRenameError("that's its name already");
    }
    return { from, to: name };
}
