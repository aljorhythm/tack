// A tag without its leading #s, lowercase; only #s gives "", which is no tag.
export function sanitizeTag(rawTag: string) {
    return rawTag.replace(/^#+/, "").toLowerCase();
}

// The tags in some words, sanitized, without empty ones (a double space or a lone #).
export function tagsFrom(words: string[]): string[] {
    return words.map(sanitizeTag).filter((tag) => tag);
}

// The tags a search query asks for: whitespace-separated, sanitized like tags, without empty
// words (a trailing or double space), lone # or duplicates.
export function queryTerms(query: string): string[] {
    const terms: string[] = [];
    for (const word of query.split(/\s+/)) {
        const term = sanitizeTag(word);
        if (term && !terms.includes(term)) {
            terms.push(term);
        }
    }
    return terms;
}

const e = { sanitizeTag, tagsFrom, queryTerms };
export default e;
