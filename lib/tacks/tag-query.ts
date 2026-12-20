import { sanitizeTag } from "./tags";

// A search over tags: `(a | b) c -later` is tacks tagged c, and a or b, and not later.
//
// Whitespace (or &) means and, | means or, - before a term or group means not, parentheses group,
// and a double-quoted term is a literal tag. Not binds tighter than and, and and than or. Parsing
// never fails: an unclosed parenthesis or quote closes at the end and a stray operator is ignored.
export type TagQuery =
    | { kind: "tag"; tag: string }
    | { kind: "and"; of: TagQuery[] }
    | { kind: "or"; of: TagQuery[] }
    | { kind: "not"; of: TagQuery };

type Token = { kind: "tag"; tag: string } | { kind: "(" | ")" | "|" | "&" | "-" };

const OPERATORS = "()|&";
// where a bare (unquoted) term ends
const TERM_END = /[\s()|&"]/;

function tokenize(query: string): Token[] {
    const tokens: Token[] = [];
    let i = 0;
    while (i < query.length) {
        const char = query[i];
        if (/\s/.test(char)) {
            i++;
        } else if (OPERATORS.includes(char)) {
            tokens.push({ kind: char as "(" | ")" | "|" | "&" });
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
            while (end < query.length && !TERM_END.test(query[end])) {
                end++;
            }
            const tag = sanitizeTag(query.slice(i, end));
            tag && tokens.push({ kind: "tag", tag });
            i = end;
        }
    }
    return tokens;
}

// An and or or of some parts: nested ones of the same kind flattened, repeats dropped, and none
// or one part collapsed.
function combine(kind: "and" | "or", parts: TagQuery[]): TagQuery | null {
    const of: TagQuery[] = [];
    const seen = new Set<string>();
    for (const part of parts.flatMap((p) => (p.kind === kind ? p.of : [p]))) {
        const key = JSON.stringify(part);
        if (!seen.has(key)) {
            seen.add(key);
            of.push(part);
        }
    }
    if (of.length === 0) {
        return null;
    }
    return of.length === 1 ? of[0] : { kind, of };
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
            const part = parseNot();
            part && parts.push(part);
        }
        return combine("and", parts);
    }

    function parseNot(): TagQuery | null {
        if (peek() === "-") {
            at++;
            const of = parseNot();
            return of && { kind: "not", of };
        }
        return parseGroupOrTag();
    }

    function parseGroupOrTag(): TagQuery | null {
        const token = tokens[at++];
        if (token?.kind === "tag") {
            return { kind: "tag", tag: token.tag };
        }
        if (token?.kind === "(") {
            const group = parseOr();
            if (peek() === ")") {
                at++;
            }
            return group;
        }
        return null;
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
    return TERM_END.test(tag) || tag.startsWith("-") ? `"${tag}"` : tag;
}

// The query as canonical text, with parentheses only where they're needed: parsing it gives the
// same query back.
export function tagQueryText(query: TagQuery): string {
    switch (query.kind) {
        case "tag":
            return tagText(query.tag);
        case "not": {
            const of = tagQueryText(query.of);
            return query.of.kind === "tag" || query.of.kind === "not" ? `-${of}` : `-(${of})`;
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

// Whether a tack with these tags is found by the query, as the database does it (tag-query-filter).
export function matchesTagQuery(query: TagQuery | null, tags: string[]): boolean {
    if (query === null) {
        return false;
    }
    switch (query.kind) {
        case "tag":
            return tags.includes(query.tag);
        case "not":
            return !matchesTagQuery(query.of, tags);
        case "and":
            return query.of.every((part) => matchesTagQuery(part, tags));
        case "or":
            return query.of.some((part) => matchesTagQuery(part, tags));
    }
}
