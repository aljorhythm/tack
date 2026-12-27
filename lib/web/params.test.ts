import { getFirstParamValue } from "./params";

describe("getFirstParamValue()", () => {
    test("the value, or the first of several, or null when absent", () => {
        expect(getFirstParamValue({ q: "a" }, "q")).toBe("a");
        expect(getFirstParamValue({ q: ["a", "b"] }, "q")).toBe("a");
        expect(getFirstParamValue({}, "q")).toBeNull();
        expect(getFirstParamValue({ q: [] }, "q")).toBeNull();
        expect(getFirstParamValue(undefined, "q")).toBeNull();
    });
});
