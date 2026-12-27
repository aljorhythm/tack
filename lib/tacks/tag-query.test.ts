import type { TagQuery } from "./tag-query";
import { parseTagQuery, tagQueryText } from "./tag-query";
import { present } from "../../test-helpers/present";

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

    test("a - before an empty quote leaves the operator after it", () => {
        expect(parseTagQuery('a -"" | b')).toEqual(or(tag("a"), tag("b")));
        expect(parseTagQuery('(a | b -"") c')).toEqual(and(or(tag("a"), tag("b")), tag("c")));
        expect(parseTagQuery('a -"" & b')).toEqual(and(tag("a"), tag("b")));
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
        const parsed = present(parseTagQuery(query));
        expect(parseTagQuery(tagQueryText(parsed))).toEqual(parsed);
    });
});

describe("words: word:practical", () => {
    const word = (text: string) => ({ kind: "word", word: text });

    test("a word is matched in titles, urls and tags, whatever its case", () => {
        expect(parseTagQuery("word:Practical")).toEqual(word("practical"));
        expect(parseTagQuery("WORD:practical")).toEqual(word("practical"));
    });

    test("quotes hold several words, or an operator", () => {
        expect(parseTagQuery('word:"domain driven"')).toEqual(word("domain driven"));
        expect(parseTagQuery('word:"a|b"')).toEqual(word("a|b"));
        expect(parseTagQuery('word:"unclosed one')).toEqual(word("unclosed one"));
    });

    test("combines with tags like a tag does", () => {
        expect(parseTagQuery("testing (word:a | b) -word:c")).toEqual({
            kind: "and",
            of: [
                { kind: "tag", tag: "testing" },
                { kind: "or", of: [word("a"), { kind: "tag", tag: "b" }] },
                { kind: "not", of: word("c") },
            ],
        });
    });

    test("without a word after it, it asks for nothing", () => {
        expect(parseTagQuery("word:")).toBeNull();
        expect(parseTagQuery('word:" "')).toBeNull();
        expect(parseTagQuery("word: testing")).toEqual({ kind: "tag", tag: "testing" });
    });

    test("quoted whole, it's a tag with that name", () => {
        expect(parseTagQuery('"word:x"')).toEqual({ kind: "tag", tag: "word:x" });
    });

    test.each(["word:a", 'word:"a b"', 'word:"a|b"', '"word:x"', "-word:a", "b (word:a | c)"])(
        "%s comes back as it was",
        (query) => {
            expect(tagQueryText(present(parseTagQuery(query)))).toBe(query);
        },
    );
});

describe("tacks with no tags: is:untagged", () => {
    const untagged = { kind: "untagged" };

    test("in any case, and combined like a tag", () => {
        expect(parseTagQuery("is:untagged")).toEqual(untagged);
        expect(parseTagQuery("IS:Untagged")).toEqual(untagged);
        expect(parseTagQuery("later | is:untagged word:a")).toEqual({
            kind: "or",
            of: [
                { kind: "tag", tag: "later" },
                { kind: "and", of: [untagged, { kind: "word", word: "a" }] },
            ],
        });
    });

    test("quoted, or anything else after is:, it's a tag", () => {
        expect(parseTagQuery('"is:untagged"')).toEqual({ kind: "tag", tag: "is:untagged" });
        expect(parseTagQuery("is:unread")).toEqual({ kind: "tag", tag: "is:unread" });
    });

    test.each(["is:untagged", "-is:untagged", '"is:untagged"', "later | is:untagged"])(
        "%s comes back as it was",
        (query) => {
            expect(tagQueryText(present(parseTagQuery(query)))).toBe(query);
        },
    );
});

describe("tacks from a site: site:martinfowler.com", () => {
    const site = (host: string) => ({ kind: "site", host });

    test.each([
        "site:martinfowler.com",
        "SITE:MartinFowler.com",
        "site:www.martinfowler.com",
        "site:https://martinfowler.com/bliki/?a=b#c",
        "site:martinfowler.com:8080/bliki",
        "site:martinfowler.com.",
    ])("%s is the site alone", (query) => {
        expect(parseTagQuery(query)).toEqual(site("martinfowler.com"));
    });

    test("a subdomain stays, and so does a www that is the name itself", () => {
        expect(parseTagQuery("site:docs.python.org")).toEqual(site("docs.python.org"));
        expect(parseTagQuery("site:www.com")).toEqual(site("www.com"));
    });

    test("combines with tags like a tag does", () => {
        expect(parseTagQuery("later (site:a.com | site:b.com) -site:c.com")).toEqual({
            kind: "and",
            of: [
                { kind: "tag", tag: "later" },
                { kind: "or", of: [site("a.com"), site("b.com")] },
                { kind: "not", of: site("c.com") },
            ],
        });
    });

    test.each(["site:", "site:https://", "site:a%b", "site:a'b"])(
        "%s is no site, so it asks for nothing",
        (query) => {
            expect(parseTagQuery(query)).toBeNull();
        },
    );

    test("quoted, it's a tag with that name", () => {
        expect(parseTagQuery('"site:a.com"')).toEqual({ kind: "tag", tag: "site:a.com" });
    });

    test.each(["site:a.com", "-site:a.com", '"site:a.com"', "later | site:a.com"])(
        "%s comes back as it was",
        (query) => {
            expect(tagQueryText(present(parseTagQuery(query)))).toBe(query);
        },
    );
});

describe("tacks saved at a time: saved:week", () => {
    const saved = (when: string) => ({ kind: "saved", when });

    test("in any case, and combined like a tag", () => {
        expect(parseTagQuery("SAVED:Week")).toEqual(saved("week"));
        expect(parseTagQuery("later (saved:2026-10..2026-11 | -saved:month)")).toEqual({
            kind: "and",
            of: [
                { kind: "tag", tag: "later" },
                {
                    kind: "or",
                    of: [saved("2026-10..2026-11"), { kind: "not", of: saved("month") }],
                },
            ],
        });
    });

    test("quoted, or not a time after saved:, it's a tag", () => {
        expect(parseTagQuery('"saved:week"')).toEqual({ kind: "tag", tag: "saved:week" });
        expect(parseTagQuery("saved:weak")).toEqual({ kind: "tag", tag: "saved:weak" });
    });

    test.each(["saved:week", "-saved:2026-11", '"saved:week"', "saved:weak", "a | saved:2026.."])(
        "%s comes back as it was",
        (query) => {
            expect(tagQueryText(present(parseTagQuery(query)))).toBe(query);
        },
    );
});
