import { commitTag, removeLastPill, toInputString } from "./tag-pills";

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

export {};
