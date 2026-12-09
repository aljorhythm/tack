import { sanitizeTag } from "./tags";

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

export {};
