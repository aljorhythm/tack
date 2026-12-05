import { sanitizeTag } from "../pages/api/tack/helpers";

// The add input as a url (the text) plus tags shown as pills. Pure rules, used by NavbarInput.
export type PillInput = { text: string; pills: string[] };

// On space, Enter or comma: the word typed after the url becomes a pill (sanitized like every tag).
// One word is the url, so nothing happens; an empty word or a duplicate never becomes a pill.
export function commitTag(state: PillInput): PillInput {
    const words = state.text.trim().split(/\s+/);
    if (words.length < 2 || /\s$/.test(state.text)) {
        return state;
    }
    const word = words[words.length - 1];
    // sanitizeTag("#") gives "#" (see TODO.md, the empty-tag bug), so a word of only # is no tag
    const tag = /^#*$/.test(word) ? "" : sanitizeTag(word);
    const text = words.slice(0, -1).join(" ") + " ";
    const pills = tag && !state.pills.includes(tag) ? [...state.pills, tag] : state.pills;
    return { text, pills };
}

// On Backspace with nothing typed (after the url, or at all when searching): remove the last pill.
export function removeLastPill(state: PillInput): PillInput {
    if (state.pills.length === 0 || (state.text !== "" && !/\s$/.test(state.text))) {
        return state;
    }
    return { ...state, pills: state.pills.slice(0, -1) };
}

// What the API takes: "url #tag #tag".
export function toInputString(state: PillInput): string {
    return [state.text.trim(), ...state.pills.map((tag) => `#${tag}`)].join(" ");
}

// Search: every word is a tag to filter by (there's no url). Sanitized like tags; a lone #, extra
// spaces and duplicates are dropped, so a stray space can't add an empty term.
function addTerms(pills: string[], words: string[]): string[] {
    const next = [...pills];
    for (const word of words) {
        const tag = /^#*$/.test(word) ? "" : sanitizeTag(word);
        if (tag && !next.includes(tag)) {
            next.push(tag);
        }
    }
    return next;
}

// On space, Enter or comma while searching: what's typed becomes pills.
export function commitTerm(state: PillInput): PillInput {
    return { text: "", pills: addTerms(state.pills, state.text.split(/\s+/)) };
}

// The search query: the pills plus any term still typed, space-separated.
export function toQuery(state: PillInput): string {
    return commitTerm(state).pills.join(" ");
}

// A query from the url ("testing  #Architecture") as pills.
export function termsToPills(query: string): string[] {
    return addTerms([], query.split(/\s+/));
}
