import { parseTackInput } from "./tack";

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
});
