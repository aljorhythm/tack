import type { TagQuery } from "./tag-query";
import { parseTagQuery, tagQueryText, matchesTagQuery } from "./tag-query";

const tag = (name: string): TagQuery => ({ kind: "tag", tag: name });
const and = (...of: TagQuery[]): TagQuery => ({ kind: "and", of });
const or = (...of: TagQuery[]): TagQuery => ({ kind: "or", of });
const not = (of: TagQuery): TagQuery => ({ kind: "not", of });

describe("parseTagQuery()", () => {
    test("one tag", () => {
        expect(parseTagQuery("testing")).toEqual(tag("testing"));
    });

    test("tags are sanitized like tags: lowercase, without leading #", () => {
        expect(parseTagQuery("#Testing")).toEqual(tag("testing"));
    });

    test("whitespace means and, as in existing urls", () => {
        expect(parseTagQuery("a b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("  a   #b  ")).toEqual(and(tag("a"), tag("b")));
    });

    test("& also means and", () => {
        expect(parseTagQuery("a & b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("a&b")).toEqual(and(tag("a"), tag("b")));
    });

    test("| means or", () => {
        expect(parseTagQuery("a | b")).toEqual(or(tag("a"), tag("b")));
        expect(parseTagQuery("a|b|c")).toEqual(or(tag("a"), tag("b"), tag("c")));
    });

    test("and binds tighter than or", () => {
        expect(parseTagQuery("a | b c")).toEqual(or(tag("a"), and(tag("b"), tag("c"))));
        expect(parseTagQuery("a b | c")).toEqual(or(and(tag("a"), tag("b")), tag("c")));
    });

    test("parentheses group", () => {
        expect(parseTagQuery("(a | b) c")).toEqual(and(or(tag("a"), tag("b")), tag("c")));
        expect(parseTagQuery("(a | b) & (c | d)")).toEqual(
            and(or(tag("a"), tag("b")), or(tag("c"), tag("d"))),
        );
        expect(parseTagQuery("((a))")).toEqual(tag("a"));
    });

    test("- before a term or group means not", () => {
        expect(parseTagQuery("a -b")).toEqual(and(tag("a"), not(tag("b"))));
        expect(parseTagQuery("-later")).toEqual(not(tag("later")));
        expect(parseTagQuery("a -(b | c)")).toEqual(and(tag("a"), not(or(tag("b"), tag("c")))));
        expect(parseTagQuery("-#later")).toEqual(not(tag("later")));
    });

    test("not binds tighter than and and or", () => {
        expect(parseTagQuery("-a | b")).toEqual(or(not(tag("a")), tag("b")));
    });

    test("a - inside a tag is part of the tag", () => {
        expect(parseTagQuery("ci-cd")).toEqual(tag("ci-cd"));
        expect(parseTagQuery("continuous-delivery -later")).toEqual(
            and(tag("continuous-delivery"), not(tag("later"))),
        );
        expect(parseTagQuery("a-")).toEqual(tag("a-"));
    });

    test("a quoted term is a literal tag, operators and all", () => {
        expect(parseTagQuery('"a|b"')).toEqual(tag("a|b"));
        expect(parseTagQuery('"(x)" y')).toEqual(and(tag("(x)"), tag("y")));
        expect(parseTagQuery('"-later"')).toEqual(tag("-later"));
        expect(parseTagQuery('"#Mixed"')).toEqual(tag("mixed"));
    });

    test("an unclosed quote runs to the end", () => {
        expect(parseTagQuery('a "b|c')).toEqual(and(tag("a"), tag("b|c")));
    });

    test("an unclosed parenthesis closes at the end", () => {
        expect(parseTagQuery("(a | b")).toEqual(or(tag("a"), tag("b")));
        expect(parseTagQuery("c (a | b")).toEqual(and(tag("c"), or(tag("a"), tag("b"))));
    });

    test("stray operators are ignored", () => {
        expect(parseTagQuery("| a")).toEqual(tag("a"));
        expect(parseTagQuery("a |")).toEqual(tag("a"));
        expect(parseTagQuery("a | | b")).toEqual(or(tag("a"), tag("b")));
        expect(parseTagQuery("a & & b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("a )")).toEqual(tag("a"));
        expect(parseTagQuery("a () b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("a - b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("a # b")).toEqual(and(tag("a"), tag("b")));
    });

    test("a - with nothing to negate is ignored", () => {
        expect(parseTagQuery("a -")).toEqual(tag("a"));
        expect(parseTagQuery("a -) b")).toEqual(and(tag("a"), tag("b")));
        expect(parseTagQuery("a -| b")).toEqual(or(tag("a"), tag("b")));
        expect(parseTagQuery("a -#")).toEqual(tag("a"));
        expect(parseTagQuery('a -""')).toEqual(tag("a"));
    });

    test("nothing to search for gives null", () => {
        expect(parseTagQuery("")).toBeNull();
        expect(parseTagQuery("   ")).toBeNull();
        expect(parseTagQuery("| & ( ) -")).toBeNull();
        expect(parseTagQuery("#")).toBeNull();
        expect(parseTagQuery('""')).toBeNull();
    });

    test("a repeated tag in an and or an or counts once", () => {
        expect(parseTagQuery("a #a")).toEqual(tag("a"));
        expect(parseTagQuery("a | b | a")).toEqual(or(tag("a"), tag("b")));
    });

    test("nested groups of the same kind are flattened", () => {
        expect(parseTagQuery("a (b c)")).toEqual(and(tag("a"), tag("b"), tag("c")));
        expect(parseTagQuery("a | (b | c)")).toEqual(or(tag("a"), tag("b"), tag("c")));
    });
});

describe("tagQueryText()", () => {
    test("writes the canonical query", () => {
        expect(tagQueryText(tag("a"))).toBe("a");
        expect(tagQueryText(and(tag("a"), tag("b")))).toBe("a b");
        expect(tagQueryText(or(tag("a"), tag("b")))).toBe("a | b");
        expect(tagQueryText(not(tag("a")))).toBe("-a");
    });

    test("adds parentheses only where they're needed", () => {
        expect(tagQueryText(and(or(tag("a"), tag("b")), tag("c")))).toBe("(a | b) c");
        expect(tagQueryText(or(and(tag("a"), tag("b")), tag("c")))).toBe("a b | c");
        expect(tagQueryText(not(or(tag("a"), tag("b"))))).toBe("-(a | b)");
        expect(tagQueryText(not(and(tag("a"), tag("b"))))).toBe("-(a b)");
    });

    test("quotes a tag that would otherwise read as operators", () => {
        expect(tagQueryText(tag("a|b"))).toBe('"a|b"');
        expect(tagQueryText(tag("(x)"))).toBe('"(x)"');
        expect(tagQueryText(tag("-later"))).toBe('"-later"');
        expect(tagQueryText(tag("ci-cd"))).toBe("ci-cd");
    });

    test.each([
        "a",
        "a b",
        "a | b c",
        "(a | b) c",
        "a -(b | c)",
        "-a | b",
        '"a|b" c',
        "(a | b) & (c | d) -later",
        "c (a | b",
    ])("parsing its text gives the same query: %s", (query) => {
        const parsed = parseTagQuery(query)!;
        expect(parseTagQuery(tagQueryText(parsed))).toEqual(parsed);
    });
});

describe("matchesTagQuery()", () => {
    const matches = (query: string, ...tags: string[]) =>
        matchesTagQuery(parseTagQuery(query), tags);

    test("no query finds nothing, as an empty search always has", () => {
        expect(matches("", "a")).toBe(false);
    });

    test("a tag, all of several, any of several, and without", () => {
        expect(matches("a", "a", "b")).toBe(true);
        expect(matches("a", "b")).toBe(false);
        expect(matches("a b", "a", "b")).toBe(true);
        expect(matches("a b", "a")).toBe(false);
        expect(matches("a | b", "b")).toBe(true);
        expect(matches("a | b", "c")).toBe(false);
        expect(matches("a -b", "a")).toBe(true);
        expect(matches("a -b", "a", "b")).toBe(false);
    });
});
