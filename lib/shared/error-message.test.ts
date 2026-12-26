import { errorMessage, refusal } from "./error-message";

test("an error's message, or what was thrown", () => {
    expect(errorMessage(new Error("could not rename the tag"))).toBe("could not rename the tag");
    expect(errorMessage("refused")).toBe("refused");
});

test("a refusal says what's wrong and where the docs are", () => {
    expect(refusal("not logged in")).toEqual({
        error: "not logged in",
        docs: "https://tack.vercel.app/docs",
    });
});
