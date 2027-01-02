import { act, fireEvent, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Code from "./code";

test("a block of code has a button that copies all of it", async () => {
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const rendered = render(<Code name="the command">{"curl \\\n  -X POST"}</Code>);
    expect(rendered.getByText(/^curl/)).toBeVisible();
    await act(async () => {
        fireEvent.click(rendered.getByRole("button", { name: "Copy the command" }));
    });
    expect(writeText).toHaveBeenCalledWith("curl \\\n  -X POST");
});

test("the keyboard can reach a block of code, to scroll it", async () => {
    const rendered = render(<Code name="the command">{"curl"}</Code>);
    await userEvent.tab();
    expect(rendered.getByRole("group", { name: "the command" })).toHaveFocus();
});
