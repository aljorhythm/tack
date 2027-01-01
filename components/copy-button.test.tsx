import { act, fireEvent, render } from "@testing-library/react";
import CopyButton from "./copy-button";
import { GlobalToast } from "./toast";

const clipboard = (writeText: jest.Mock) =>
    Object.assign(navigator, { clipboard: { writeText } }) && writeText;

describe("CopyButton", () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    const renderOne = () =>
        render(
            <>
                <GlobalToast />
                <CopyButton text="  exactly this " name="Copy the address" />
            </>,
        );
    const press = async (button: HTMLElement) => {
        await act(async () => {
            fireEvent.click(button);
        });
    };

    test("copies exactly the value and says so, then can be pressed again", async () => {
        const writeText = clipboard(jest.fn().mockResolvedValue(undefined));
        const rendered = renderOne();
        const button = rendered.getByRole("button", { name: "Copy the address" });
        expect(button).toHaveTextContent("Copy");
        expect(rendered.getByRole("status")).toBeEmptyDOMElement();

        await press(button);
        expect(writeText).toHaveBeenCalledWith("  exactly this ");
        expect(rendered.getByRole("status")).toHaveTextContent("Copied");
        expect(button).toHaveTextContent("Copied");

        act(() => {
            jest.advanceTimersByTime(2000);
        });
        expect(button).toHaveTextContent(/^Copy$/);
        expect(rendered.getByRole("status")).toBeEmptyDOMElement();
    });

    test("a copy that fails says so, and what to do", async () => {
        clipboard(jest.fn().mockRejectedValue(new Error("not allowed")));
        const rendered = renderOne();
        const button = rendered.getByRole("button");
        await press(button);
        expect(rendered.getByRole("status")).toHaveTextContent(
            "Couldn't copy it: select it and copy it by hand",
        );
        expect(button).toHaveTextContent(/^Copy$/);
    });

    test("so does a browser with no clipboard (a page not on https)", async () => {
        Object.assign(navigator, { clipboard: undefined });
        const rendered = renderOne();
        await press(rendered.getByRole("button"));
        expect(rendered.getByRole("status")).toHaveTextContent("Couldn't copy it");
    });
});
