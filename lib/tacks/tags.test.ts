import { queryTerms, sanitizeTag } from "./tags";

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

describe("queryTerms()", () => {
    test("ignores extra spaces, so a trailing space finds the same tacks", () => {
        expect(queryTerms("testing ")).toEqual(["testing"]);
        expect(queryTerms("  #Testing   architecture ")).toEqual(["testing", "architecture"]);
    });

    test("drops a lone # and duplicates", () => {
        expect(queryTerms("# testing #testing")).toEqual(["testing"]);
    });

    test("only spaces gives no terms", () => {
        expect(queryTerms("   ")).toEqual([]);
    });
});

export {};
