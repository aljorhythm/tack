import { typedIn } from "./typed-in";

test("a field's text, or nothing while it isn't on the page", () => {
    const input = document.createElement("input");
    input.value = "react";
    expect(typedIn({ current: input })).toBe("react");
    expect(typedIn({ current: null })).toBe("");
});
