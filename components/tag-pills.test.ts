import {
    commitTag,
    commitTerm,
    removeLastPill,
    termsToPills,
    toInputString,
    toQuery,
} from "./tag-pills";

describe("commitTag()", () => {
    test("turns the word typed after the url into a pill, without # and lowercased", () => {
        expect(commitTag({ text: "react.dev/learn #React", pills: [] })).toEqual({
            text: "react.dev/learn ",
            pills: ["react"],
        });
    });

    test("adds to the pills already there", () => {
        expect(commitTag({ text: "example.com reading", pills: ["react"] })).toEqual({
            text: "example.com ",
            pills: ["react", "reading"],
        });
    });

    test("leaves the url alone: one word is not a tag", () => {
        const state = { text: "react.dev/learn", pills: [] };
        expect(commitTag(state)).toBe(state);
    });

    test("never makes an empty pill (double space, or just #)", () => {
        const doubleSpace = { text: "example.com ", pills: ["a"] };
        expect(commitTag(doubleSpace)).toBe(doubleSpace);
        expect(commitTag({ text: "example.com #", pills: ["a"] })).toEqual({
            text: "example.com ",
            pills: ["a"],
        });
    });

    test("does not add a tag twice", () => {
        expect(commitTag({ text: "example.com #React", pills: ["react"] })).toEqual({
            text: "example.com ",
            pills: ["react"],
        });
    });
});

describe("removeLastPill()", () => {
    test("removes the last pill when nothing is typed after the url", () => {
        expect(removeLastPill({ text: "example.com ", pills: ["a", "b"] })).toEqual({
            text: "example.com ",
            pills: ["a"],
        });
    });

    test("does nothing while a tag is being typed", () => {
        const state = { text: "example.com rea", pills: ["a"] };
        expect(removeLastPill(state)).toBe(state);
    });
});

describe("toInputString()", () => {
    test("is the text followed by the pills as #tags", () => {
        expect(toInputString({ text: "example.com ", pills: ["react", "reading"] })).toBe(
            "example.com #react #reading",
        );
    });

    test("keeps tags still typed in the text", () => {
        expect(toInputString({ text: "example.com #later", pills: ["react"] })).toBe(
            "example.com #later #react",
        );
    });

    test("is just the text when there are no pills", () => {
        expect(toInputString({ text: "example.com #a #b", pills: [] })).toBe("example.com #a #b");
    });
});

describe("search: commitTerm()", () => {
    test("every word is a term: it becomes a pill, sanitized", () => {
        expect(commitTerm({ text: "#Testing", pills: ["a"] })).toEqual({
            text: "",
            pills: ["a", "testing"],
        });
    });

    test("ignores spaces, a lone # and duplicates", () => {
        const spaces = { text: " ", pills: ["a"] };
        expect(commitTerm(spaces)).toEqual({ text: "", pills: ["a"] });
        expect(commitTerm({ text: "#", pills: [] })).toEqual({ text: "", pills: [] });
        expect(commitTerm({ text: "a", pills: ["a"] })).toEqual({ text: "", pills: ["a"] });
    });
});

describe("search: removeLastPill()", () => {
    test("removes the last pill when the input is empty", () => {
        expect(removeLastPill({ text: "", pills: ["a", "b"] })).toEqual({ text: "", pills: ["a"] });
    });
});

describe("search: toQuery() and termsToPills()", () => {
    test("the query is the pills plus any term still typed, space-separated", () => {
        expect(toQuery({ text: "#Later ", pills: ["testing"] })).toBe("testing later");
    });

    test("a query string becomes pills, ignoring extra spaces and #", () => {
        expect(termsToPills("testing  #Architecture testing ")).toEqual([
            "testing",
            "architecture",
        ]);
    });
});

export {};
