import {
    InvalidTagRenameError,
    countTags,
    parseTagRename,
    renameTag,
    sanitizeTag,
    tagName,
} from "./tags";

test("sanitizeTag()", () => {
    expect(sanitizeTag("#one")).toBe("one");
    expect(sanitizeTag("#One")).toBe("one");
    expect(sanitizeTag("#OnE")).toBe("one");
    expect(sanitizeTag("OnE")).toBe("one");
});

test("sanitizeTag() of only # is empty, not a tag", () => {
    expect(sanitizeTag("#")).toBe("");
    expect(sanitizeTag("##")).toBe("");
});

describe("renameTag()", () => {
    test("replaces the tag where it was", () => {
        expect(renameTag(["a", "gitflow", "b"], "gitflow", "git-flow")).toEqual([
            "a",
            "git-flow",
            "b",
        ]);
    });

    test("merges: a tack that already has the new name keeps it once, where it was", () => {
        expect(renameTag(["git-flow", "a", "gitflow"], "gitflow", "git-flow")).toEqual([
            "git-flow",
            "a",
        ]);
        expect(renameTag(["gitflow", "a", "git-flow"], "gitflow", "git-flow")).toEqual([
            "git-flow",
            "a",
        ]);
    });

    test("leaves a tack without the tag as it is", () => {
        expect(renameTag(["a", "b"], "gitflow", "git-flow")).toEqual(["a", "b"]);
    });
});

describe("tagName()", () => {
    test("a new name is sanitized like any tag", () => {
        expect(tagName("#Git-Flow")).toBe("git-flow");
        expect(tagName("  later ")).toBe("later");
    });

    test("no name, only #, or a name with a space is not a tag", () => {
        expect(tagName("")).toBeNull();
        expect(tagName("#")).toBeNull();
        expect(tagName("git flow")).toBeNull();
    });
});

describe("parseTagRename()", () => {
    test("the tag and its new name, sanitized", () => {
        expect(parseTagRename({ from: "gitflow", to: "#Git-Flow" })).toEqual({
            from: "gitflow",
            to: "git-flow",
        });
    });

    test.each([
        null,
        "gitflow",
        {},
        { to: "x" },
        { from: "", to: "x" },
        { from: "a", to: 1 },
        { from: "a", to: "two words" },
        { from: "a", to: "#" },
        { from: "a", to: "#A" },
    ])("refuses %j", (body) => {
        expect(() => parseTagRename(body)).toThrow(InvalidTagRenameError);
    });
});

export {};

describe("countTags()", () => {
    test("each tag of some tacks, with how many of them have it", () => {
        expect(
            countTags([{ tags: ["testing", "reading"] }, { tags: ["testing"] }, { tags: [] }]),
        ).toEqual([
            { tag: "testing", count: 2 },
            { tag: "reading", count: 1 },
        ]);
    });

    test("no tacks have no tags", () => {
        expect(countTags([])).toEqual([]);
    });
});
