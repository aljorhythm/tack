// A tag without its leading #s, lowercase; only #s gives "", which is no tag.
export function sanitizeTag(rawTag: string) {
    return rawTag.replace(/^#+/, "").toLowerCase();
}

// The tags in some words, sanitized, without empty ones (a double space or a lone #).
export function tagsFrom(words: string[]): string[] {
    return words.map(sanitizeTag).filter((tag) => tag);
}

const e = { sanitizeTag, tagsFrom };
export default e;
