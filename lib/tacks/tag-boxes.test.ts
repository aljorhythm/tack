import type { TagSearch } from "./tag-boxes";
import {
    addTag,
    allTags,
    emptySearch,
    includeTag,
    isEmptySearch,
    excludeTag,
    joinBoxes,
    removeTag,
    searchFromQuery,
    searchQuery,
    searchSummary,
    splitBox,
} from "./tag-boxes";
import { present } from "../../test-helpers/present";

const search = (boxes: string[][], without: string[] = []): TagSearch => ({ boxes, without });

describe("searchQuery()", () => {
    test("boxes of one tag are space separated, as a plain search always was", () => {
        expect(searchQuery(search([["testing"], ["react"]]))).toBe("testing react");
    });

    test("a box of two or more tags is an either group", () => {
        expect(searchQuery(search([["testing"], ["react", "playwright"]]))).toBe(
            "testing (react | playwright)",
        );
    });

    test("without tags come last, each negated", () => {
        expect(searchQuery(search([["testing"], ["react", "playwright"]], ["later"]))).toBe(
            "testing (react | playwright) -later",
        );
    });

    test("one either box needs no parentheses", () => {
        expect(searchQuery(search([["react", "vue"]]))).toBe("react | vue");
    });

    test("two either boxes", () => {
        expect(
            searchQuery(
                search([
                    ["a", "b"],
                    ["c", "d"],
                ]),
            ),
        ).toBe("(a | b) (c | d)");
    });

    test("only without tags: everything except them", () => {
        expect(searchQuery(search([], ["later"]))).toBe("-later");
    });

    test("nothing is no query", () => {
        expect(searchQuery(emptySearch())).toBe("");
    });
});

describe("searchFromQuery()", () => {
    const roundTrips = [
        "testing",
        "testing react",
        "react | vue",
        "testing (react | playwright) -later",
        "(a | b) (c | d)",
        "-later",
        "devops -later -reading",
    ];
    test.each(roundTrips)("%s comes back exactly", (query) => {
        const found = searchFromQuery(query);
        expect(found).not.toBeNull();
        expect(searchQuery(present(found))).toBe(query);
    });

    test("keeps the boxes", () => {
        expect(searchFromQuery("testing (react | playwright) -later")).toEqual(
            search([["testing"], ["react", "playwright"]], ["later"]),
        );
    });

    test("no query is an empty search", () => {
        expect(searchFromQuery(null)).toEqual(emptySearch());
        expect(searchFromQuery("")).toEqual(emptySearch());
    });

    test.each([
        "a | b c", // an either of an and
        "-(a | b)", // a not of a group
        "(a | -b)", // a not inside an either
        "(a | (b c)) d",
    ])("%s doesn't fit the boxes (null): it still searches, shown as text", (query) => {
        expect(searchFromQuery(query)).toBeNull();
    });
});

describe("addTag()", () => {
    test("and: a new box at the end", () => {
        expect(addTag(search([["testing"]]), "react", "and")).toEqual(
            search([["testing"], ["react"]]),
        );
    });

    test("or: joins the last box", () => {
        expect(addTag(search([["testing"], ["react"]]), "vue", "or")).toEqual(
            search([["testing"], ["react", "vue"]]),
        );
    });

    test("or with no boxes yet acts like and", () => {
        expect(addTag(emptySearch(), "react", "or")).toEqual(search([["react"]]));
    });

    test("not: a without tag", () => {
        expect(addTag(search([["testing"]]), "later", "not")).toEqual(
            search([["testing"]], ["later"]),
        );
    });

    test("each word is a tag, sanitized like every tag", () => {
        expect(addTag(emptySearch(), " #React  vue,", "and")).toEqual(search([["react"], ["vue"]]));
    });

    test("a tag already in the search moves to where it's added", () => {
        expect(addTag(search([["testing"], ["react"]]), "testing", "not")).toEqual(
            search([["react"]], ["testing"]),
        );
    });

    test("nothing typed changes nothing", () => {
        const before = search([["testing"]]);
        expect(addTag(before, "  ", "and")).toBe(before);
    });
});

describe("isEmptySearch()", () => {
    test("empty only with no boxes and no without tags", () => {
        expect(isEmptySearch(emptySearch())).toBe(true);
        expect(isEmptySearch(search([["a"]]))).toBe(false);
        expect(isEmptySearch(search([], ["later"]))).toBe(false);
    });
});

describe("joinBoxes() and splitBox()", () => {
    test("join: the box and the next become one either box", () => {
        expect(joinBoxes(search([["testing"], ["react"], ["vue"]]), 1)).toEqual(
            search([["testing"], ["react", "vue"]]),
        );
    });

    test("join merges whole boxes", () => {
        expect(
            joinBoxes(
                search([
                    ["a", "b"],
                    ["c", "d"],
                ]),
                0,
            ),
        ).toEqual(search([["a", "b", "c", "d"]]));
    });

    test("join past the end changes nothing", () => {
        const before = search([["a"]]);
        expect(joinBoxes(before, 0)).toBe(before);
    });

    test("split: an or becomes an and, before the tag at that place", () => {
        expect(splitBox(search([["testing"], ["a", "b", "c"]]), 1, 2)).toEqual(
            search([["testing"], ["a", "b"], ["c"]]),
        );
    });

    test("split where there's no or changes nothing", () => {
        const before = search([["testing"], ["a", "b"]]);
        expect(splitBox(before, 0, 1)).toBe(before);
        expect(splitBox(before, 1, 0)).toBe(before);
        expect(splitBox(before, 1, 2)).toBe(before);
        expect(splitBox(before, 5, 1)).toBe(before);
    });

    test("split undoes join", () => {
        const before = search([["testing"], ["react"], ["vue"]]);
        expect(splitBox(joinBoxes(before, 1), 1, 1)).toEqual(before);
    });
});

describe("removeTag(), excludeTag(), includeTag()", () => {
    test("remove takes it out, and an emptied box goes", () => {
        expect(removeTag(search([["testing"], ["react"]], ["later"]), "react")).toEqual(
            search([["testing"]], ["later"]),
        );
        expect(removeTag(search([["a", "b"]], ["later"]), "later")).toEqual(search([["a", "b"]]));
        expect(removeTag(search([["a", "b"]]), "a")).toEqual(search([["b"]]));
    });

    test("exclude moves a tag from its box to without", () => {
        expect(excludeTag(search([["testing"], ["react", "vue"]]), "vue")).toEqual(
            search([["testing"], ["react"]], ["vue"]),
        );
    });

    test("include moves a without tag back, as a new box", () => {
        expect(includeTag(search([["testing"]], ["later"]), "later")).toEqual(
            search([["testing"], ["later"]]),
        );
    });

    test("allTags lists every tag in the search", () => {
        expect(allTags(search([["a"], ["b", "c"]], ["d"]))).toEqual(["a", "b", "c", "d"]);
    });
});

describe("searchSummary()", () => {
    test("boxes joined by and, either boxes in parentheses with or, then not", () => {
        expect(searchSummary(search([["testing"], ["react", "playwright"]], ["later"]))).toEqual([
            { kind: "box", tags: ["testing"] },
            { kind: "and" },
            { kind: "box", tags: ["react", "playwright"] },
            { kind: "not", tags: ["later"] },
        ]);
    });

    test("only without", () => {
        expect(searchSummary(search([], ["later"]))).toEqual([{ kind: "not", tags: ["later"] }]);
    });
});

describe("words in a search", () => {
    test.each(["word:practical", 'testing (word:"a b" | react) -word:later'])(
        "%s fills the boxes and comes back exactly",
        (query) => {
            expect(searchQuery(present(searchFromQuery(query)))).toBe(query);
        },
    );

    test("they're in the boxes beside the tags", () => {
        expect(searchFromQuery('testing word:"a b"')).toEqual(search([["testing"], ["word:a b"]]));
    });

    test("typed, a word is added like a tag", () => {
        expect(addTag(emptySearch(), "word:Practical testing", "and")).toEqual(
            search([["word:practical"], ["testing"]]),
        );
        expect(addTag(emptySearch(), "word:", "and")).toEqual(emptySearch());
    });

    test("one of several words stays whole when it's excluded and included again", () => {
        const excluded = excludeTag(search([["word:a b"]]), "word:a b");
        expect(excluded).toEqual(search([], ["word:a b"]));
        expect(includeTag(excluded, "word:a b")).toEqual(search([["word:a b"]]));
    });

    test("a tag named like a word can't be told apart in a box, so it's shown as text", () => {
        expect(searchFromQuery('"word:x"')).toBeNull();
        expect(searchFromQuery('-"word:x"')).toBeNull();
    });
});

describe("untagged in a search", () => {
    test("it's in a box like a tag, and comes back exactly", () => {
        expect(searchFromQuery("is:untagged word:a")).toEqual(
            search([["is:untagged"], ["word:a"]]),
        );
        expect(searchQuery(search([["is:untagged"]], ["word:a"]))).toBe("is:untagged -word:a");
        expect(searchQuery(search([], ["is:untagged"]))).toBe("-is:untagged");
    });

    test("typed, it's added like a tag; a tag with that name is shown as text", () => {
        expect(addTag(emptySearch(), "IS:untagged", "and")).toEqual(search([["is:untagged"]]));
        expect(searchFromQuery('"is:untagged"')).toBeNull();
    });
});

describe("a site in a search", () => {
    test("it's in a box like a tag, and comes back exactly", () => {
        expect(searchFromQuery("later site:a.com")).toEqual(search([["later"], ["site:a.com"]]));
        expect(searchQuery(search([["site:a.com", "later"]], ["site:b.com"]))).toBe(
            "(site:a.com | later) -site:b.com",
        );
    });

    test("typed or pasted, it's added as the site alone; no site, nothing", () => {
        expect(addTag(emptySearch(), "site:https://www.A.com/b later", "and")).toEqual(
            search([["site:a.com"], ["later"]]),
        );
        expect(addTag(emptySearch(), "site:", "and")).toEqual(emptySearch());
        // characters that would end the term in a query
        expect(addTag(emptySearch(), 'site:a(b site:a"b', "and")).toEqual(emptySearch());
    });

    test("a tag with that name is shown as text", () => {
        expect(searchFromQuery('"site:a.com"')).toBeNull();
    });
});

describe("when a tack was saved, in a search", () => {
    test("it's in a box like a tag, and comes back exactly", () => {
        expect(searchFromQuery("later -saved:week")).toEqual(search([["later"]], ["saved:week"]));
        expect(searchQuery(search([["saved:2026-10..2026-11"]]))).toBe("saved:2026-10..2026-11");
    });

    test("typed, it's added like a tag; a tag with that name is shown as text", () => {
        expect(addTag(emptySearch(), "Saved:Week", "and")).toEqual(search([["saved:week"]]));
        expect(searchFromQuery('"saved:week"')).toBeNull();
    });
});
