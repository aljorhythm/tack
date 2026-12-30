import * as z from "zod";
import { errorMessage, firstIssue, refusal } from "./error-message";
import { PUBLIC_URL } from "./public-url";

test("an error's message, or what was thrown", () => {
    expect(errorMessage(new Error("could not rename the tag"))).toBe("could not rename the tag");
    expect(errorMessage("refused")).toBe("refused");
});

test("a refusal says what's wrong and where the docs are", () => {
    expect(refusal("not logged in")).toEqual({
        error: "not logged in",
        docs: `${PUBLIC_URL}/docs`,
    });
});

test("the first thing wrong with what was parsed, and where", () => {
    const found = z.object({ tags: z.array(z.string()) }).safeParse({ tags: ["a", 1, 2] });
    expect(found.error && firstIssue(found.error)).toMatchObject({
        path: ["tags", 1],
        message: "Invalid input: expected string, received number",
    });
    expect(firstIssue(new z.ZodError([]))).toMatchObject({ path: [] });
});
