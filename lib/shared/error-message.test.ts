import { errorMessage } from "./error-message";

test("an error's message, or what was thrown", () => {
    expect(errorMessage(new Error("could not rename the tag"))).toBe("could not rename the tag");
    expect(errorMessage("refused")).toBe("refused");
});
