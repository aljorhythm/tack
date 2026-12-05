function removeFirstHash(rawTag: string) {
    const first = [...rawTag].findIndex((char) => char !== "#");
    return rawTag.slice(first);
}
export function sanitizeTag(rawTag: string) {
    return removeFirstHash(rawTag).toLowerCase();
}

// The tags a search query asks for: whitespace-separated, sanitized like tags, without empty
// words (a trailing or double space), lone # or duplicates.
export function queryTerms(query: string): string[] {
    const terms: string[] = [];
    for (const word of query.split(/\s+/)) {
        const term = /^#*$/.test(word) ? "" : sanitizeTag(word);
        if (term && !terms.includes(term)) {
            terms.push(term);
        }
    }
    return terms;
}

const e = { sanitizeTag, queryTerms };
export default e;
