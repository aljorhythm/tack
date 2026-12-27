import { mergeTags, parseTackInput, tackFromJson, titleFrom } from "./tack";

describe("tackFromJson()", () => {
    test("is the tack, its created_at a date again", () => {
        const json = {
            id: "t1",
            url: "https://example.com",
            title: "Example",
            tags: ["a"],
            created_at: "2026-12-20T09:15:00.000Z",
            userId: "u1",
        };
        expect(tackFromJson(json)).toEqual({
            ...json,
            created_at: new Date("2026-12-20T09:15:00.000Z"),
        });
    });
});

describe("mergeTags()", () => {
    test("keeps the existing tags and adds only the new ones, in order", () => {
        expect(mergeTags(["a", "b"], ["b", "c", "d"])).toEqual({
            tags: ["a", "b", "c", "d"],
            added: ["c", "d"],
        });
    });

    test("nothing new adds nothing", () => {
        expect(mergeTags(["a", "b"], ["a"])).toEqual({ tags: ["a", "b"], added: [] });
        expect(mergeTags(["a"], [])).toEqual({ tags: ["a"], added: [] });
    });

    test("a tag given twice is added once", () => {
        expect(mergeTags([], ["x", "x"])).toEqual({ tags: ["x"], added: ["x"] });
    });
});

describe("parseTackInput()", () => {
    test("a url without tags", () => {
        expect(parseTackInput({ inputString: "https://www.google.com" })).toEqual({
            url: "https://www.google.com",
            tags: [],
        });
    });

    test("a url with tags", () => {
        expect(parseTackInput({ inputString: "https://www.google.com #hello #bye" })).toEqual({
            url: "https://www.google.com",
            tags: ["hello", "bye"],
        });
    });

    test("the url loses its tracking parameters", () => {
        expect(
            parseTackInput({ inputString: "https://example.com/post?utm_source=x&id=7 #hello" }),
        ).toEqual({ url: "https://example.com/post?id=7", tags: ["hello"] });
    });

    test("the url is normalised before it is stored", () => {
        expect(
            parseTackInput({
                inputString: "Example.COM/post/?utm_source=x&id=7#section #hello",
            }),
        ).toEqual({ url: "https://example.com/post?id=7", tags: ["hello"] });
        expect(parseTackInput({ inputString: "example.com/ #hello" })).toEqual({
            url: "https://example.com",
            tags: ["hello"],
        });
    });

    test("a double space or a lone # adds no empty tag", () => {
        expect(
            parseTackInput({ inputString: "https://www.google.com  #hello # #bye " }).tags,
        ).toEqual(["hello", "bye"]);
    });
});

describe("titleFrom()", () => {
    test("trims and collapses whitespace, including newlines and non-breaking spaces", () => {
        expect(titleFrom("  Thinking\n  in\u00a0React \t")).toBe("Thinking in React");
    });

    test("blank or missing: null", () => {
        expect(titleFrom(" \n ")).toBeNull();
        expect(titleFrom(null)).toBeNull();
    });
});
