import { savedWhen } from "./saved-when";
import { sanitizeTag } from "./tags";

// A search over tags and words: `(a | b) c -later` is tacks tagged c, and a or b, and not later;
// `word:practical` is tacks with that anywhere in their title, url or tags, `site:martinfowler.com`
// tacks from that site, `saved:week` tacks saved in the last 7 days (lib/tacks/saved-when.ts), and
// `is:untagged` tacks with no tags.
//
// Whitespace (or &) means and, | means or, - before a term or group means not, parentheses group,
// and a double-quoted term is a literal tag (`word:"a b"` is one word). Not binds tighter than and,
// and and than or. Parsing never fails: an unclosed parenthesis or quote closes at the end and a
// stray operator is ignored.
type Term =
    | { kind: "tag"; tag: string }
    | { kind: "word"; word: string }
    | { kind: "site"; host: string }
    | { kind: "saved"; when: string }
    | { kind: "untagged" };

export type TagQuery =
    | Term
    | { kind: "and"; of: TagQuery[] }
    | { kind: "or"; of: TagQuery[] }
    | { kind: "not"; of: TagQuery };

type Token = Term | { kind: "(" | ")" | "|" | "&" | "-" };

const OPERATORS = ["(", ")", "|", "&"] as const;
// where a bare (unquoted) term ends
const TERM_END = /[\s()|&"]/;
const WORD_MARK = "word:";
const SITE_MARK = "site:";
const SAVED_MARK = "saved:";
// tacks with no tags, as a term
export const UNTAGGED = "is:untagged";

export function isWordTerm(term: string): boolean {
    return term.toLowerCase().startsWith(WORD_MARK);
}

// A word to search for, as a term: `word:practical`.
export function wordTerm(word: string): string {
    return `${WORD_MARK}${word}`;
}

// The word in `word:Practical`, as it's matched: lowercase, single spaces. "" when there's none.
export function wordOf(term: string): string {
    return term.slice(WORD_MARK.length).replace(/\s+/g, " ").trim().toLowerCase();
}

export function isSiteTerm(term: string): boolean {
    return term.toLowerCase().startsWith(SITE_MARK);
}

// A site to search for, as a term: `site:martinfowler.com`.
export function siteTerm(host: string): string {
    return `${SITE_MARK}${host}`;
}

// The site in an address, with or without `site:` or a scheme before it: its host, lowercase, without
// a www. or a port. "" when there's none.
export function siteOf(address: string): string {
    const text = isSiteTerm(address) ? address.slice(SITE_MARK.length) : address;
    let host: string;
    try {
        host = new URL(`http://${text.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "")}`).hostname;
    } catch {
        return "";
    }
    const site = host.replace(/\.$/, "").replace(/^www\.(?=.*\.)/, "");
    // a url's host can hold more, such as a parenthesis, which would end the term in a query
    return /^[a-z0-9._:[\]-]+$/.test(site) ? site : "";
}

// When a tack was saved, as a term: `saved:week`.
export function savedTerm(when: string): string {
    return `${SAVED_MARK}${when}`;
}

// The time in some text, with or without `saved:` before it; null when it isn't one.
export function savedOf(text: string): string | null {
    return savedWhen(isSavedMarked(text) ? text.slice(SAVED_MARK.length) : text);
}

function isSavedMarked(term: string): boolean {
    return term.toLowerCase().startsWith(SAVED_MARK);
}

// Anything else after `saved:` leaves it a tag: a mistyped time finds nothing, not everything.
function isSavedTerm(term: string): boolean {
    return isSavedMarked(term) && savedOf(term) !== null;
}

// Whether a term asks for something other than a tag.
export function isMarkedTerm(term: string): boolean {
    return (
        isWordTerm(term) || isSiteTerm(term) || isSavedTerm(term) || term.toLowerCase() === UNTAGGED
    );
}

// What a term asks for; null when that's nothing (a lone #, `word:` or `site:`).
export function readTerm(term: string): Term | null {
    if (term.toLowerCase() === UNTAGGED) {
        return { kind: "untagged" };
    }
    if (isWordTerm(term)) {
        const word = wordOf(term);
        return word ? { kind: "word", word } : null;
    }
    if (isSiteTerm(term)) {
        const host = siteOf(term);
        return host ? { kind: "site", host } : null;
    }
    const when = isSavedMarked(term) ? savedOf(term) : null;
    if (when) {
        return { kind: "saved", when };
    }
    const tag = sanitizeTag(term);
    return tag ? { kind: "tag", tag } : null;
}

function tokenize(query: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;
    while (i < query.length) {
        const char = query.charAt(i);
        const operator = OPERATORS.find((op) => op === char);
        if (/\s/.test(char)) {
            i++;
        } else if (operator) {
            tokens.push({ kind: operator });
            i++;
        } else if (char === '"') {
            const close = query.indexOf('"', i + 1);
            const end = close === -1 ? query.length : close;
            const tag = sanitizeTag(query.slice(i + 1, end));
            tag && tokens.push({ kind: "tag", tag });
            i = end + 1;
        } else if (char === "-") {
            // not, when something it can apply to follows straight away; otherwise a stray -
            const next = query[i + 1];
            if (next !== undefined && !/[\s)|&]/.test(next)) {
                tokens.push({ kind: "-" });
            }
            i++;
        } else {
            let end = i;
            while (end < query.length && !TERM_END.test(query.charAt(end))) {
                end++;
            }
            let term = query.slice(i, end);
            if (term.toLowerCase() === WORD_MARK && query[end] === '"') {
                const close = query.indexOf('"', end + 1);
                const quoteEnd = close === -1 ? query.length : close;
                term += query.slice(end + 1, quoteEnd);
                end = quoteEnd + 1;
            }
            const read = readTerm(term);
            read && tokens.push(read);
            i = end;
        }
    }
    return tokens;
}

// An and or or of some parts: nested ones of the same kind flattened, repeats dropped, and none
// or one part collapsed.
export function combine(kind: "and" | "or", parts: TagQuery[]): TagQuery | null {
    const of: TagQuery[] = [];
    const seen = new Set<string>();
    for (const part of parts.flatMap((p) => (p.kind === kind ? p.of : [p]))) {
        const key = JSON.stringify(part);
        if (!seen.has(key)) {
            seen.add(key);
            of.push(part);
        }
    }
    const [only, ...more] = of;
    if (!only) {
        return null;
    }
    return more.length === 0 ? only : { kind, of };
}

function parse(tokens: Token[]): TagQuery | null {
    let at = 0;
    const peek = () => tokens[at]?.kind;

    function parseOr(): TagQuery | null {
        const parts: TagQuery[] = [];
        while (at < tokens.length && peek() !== ")") {
            if (peek() === "|") {
                at++;
                continue;
            }
            const part = parseAnd();
            part && parts.push(part);
        }
        return combine("or", parts);
    }

    function parseAnd(): TagQuery | null {
        const parts: TagQuery[] = [];
        while (at < tokens.length && peek() !== "|" && peek() !== ")") {
            if (peek() === "&") {
                at++;
                continue;
            }
            const part = parsePart();
            part && parts.push(part);
        }
        return combine("and", parts);
    }

    // a term or a group, with any nots before it
    function parsePart(): TagQuery | null {
        const token = tokens[at];
        switch (token?.kind) {
            case "tag":
            case "word":
            case "site":
            case "saved":
            case "untagged":
                at++;
                return token;
            case "-": {
                at++;
                const of = parsePart();
                return of && { kind: "not", of };
            }
            case "(": {
                at++;
                const group = parseOr();
                if (peek() === ")") {
                    at++;
                }
                return group;
            }
            case ")":
            case "|":
            case "&":
            case undefined:
                return null; // nothing here: the operator is left for whoever called
        }
    }

    // a stray ) ends a top-level or early: skip it and go on, and-ing the pieces
    const pieces: TagQuery[] = [];
    while (at < tokens.length) {
        const piece = parseOr();
        piece && pieces.push(piece);
        if (peek() === ")") {
            at++;
        }
    }
    return combine("and", pieces);
}

// The query in some text, or null when it asks for nothing (empty, or only operators).
export function parseTagQuery(query: string): TagQuery | null {
    return parse(tokenize(query));
}

function tagText(tag: string): string {
    return TERM_END.test(tag) || tag.startsWith("-") || isMarkedTerm(tag) ? `"${tag}"` : tag;
}

// The query as canonical text, with parentheses only where they're needed: parsing it gives the
// same query back.
export function tagQueryText(query: TagQuery): string {
    switch (query.kind) {
        case "tag":
            return tagText(query.tag);
        case "untagged":
            return UNTAGGED;
        case "site":
            return siteTerm(query.host);
        case "saved":
            return savedTerm(query.when);
        case "word":
            return wordTerm(TERM_END.test(query.word) ? `"${query.word}"` : query.word);
        case "not": {
            const of = tagQueryText(query.of);
            return query.of.kind === "and" || query.of.kind === "or" ? `-(${of})` : `-${of}`;
        }
        case "and":
            return query.of
                .map((part) =>
                    part.kind === "or" ? `(${tagQueryText(part)})` : tagQueryText(part),
                )
                .join(" ");
        case "or":
            return query.of.map(tagQueryText).join(" | ");
    }
}
