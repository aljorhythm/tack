import userEvent from "@testing-library/user-event";
import { act, fireEvent, render, waitForElementToBeRemoved } from "@testing-library/react";
import sleep from "sleep-promise";
import api from "../lib/client/api";
import { Command } from "./command";
import NavbarInput, { alreadySavedMessage } from "./navbar-input";

const mockQuery = jest.fn();
const mockPush = jest.fn();

jest.mock("next/router", () => ({
    useRouter() {
        return {
            route: "/",
            pathname: "",
            query: mockQuery(),
            asPath: "",
            push: mockPush,
        };
    },
}));

describe("input area behaviors", () => {
    beforeEach(() => {
        jest.resetAllMocks();
        jest.useRealTimers();
    });

    test("input should be focused after selecting mode", async () => {
        const rendered = render(<NavbarInput username="" />);
        const editButton = rendered.container.querySelector(".set-mode-icon");
        await act(() => {
            fireEvent.click(editButton!);
        });
        const input = await rendered.findByPlaceholderText("Filter by tags");
        expect(input).toHaveFocus();
    });

    test("input should be focused on focus add command", async () => {
        const rendered = render(<NavbarInput username="" />);
        (await rendered.findByRole("button")).focus();
        expect(await rendered.findByRole("textbox")).not.toHaveFocus();

        await act(() => {
            document.dispatchEvent(
                new CustomEvent("tack_command", {
                    detail: { command: Command.focus_nav_add },
                }),
            );
        });

        expect(await rendered.findByRole("textbox")).toHaveFocus();
    });

    test("input should be cleared after selecting mode", async () => {
        const rendered = render(<NavbarInput username="" />);
        const input = await rendered.container.querySelector("input");
        await act(() => {
            fireEvent.change(input!, { target: { value: "abc def" } });
        });
        const editButton = rendered.container.querySelector(".set-mode-icon");
        fireEvent.click(editButton!);
        expect(await rendered.findByPlaceholderText("Filter by tags")).toHaveValue("");
    });

    test("submit on keypress enter in input, show loading and clear input on add", async () => {
        jest.useFakeTimers();
        jest.spyOn(api, "addTack").mockReturnValue(
            new Promise(async (resolve) => {
                await sleep(1000);
                resolve({ id: "" });
            }),
        );
        const rendered = render(<NavbarInput username="" />);
        const input = await rendered.container.querySelector("input");
        await act(async () => {
            fireEvent.change(input!, { target: { value: "abc def" } });
            fireEvent.keyDown(input!, { key: "Enter", code: "Enter", charCode: 13 });
        });
        expect(await rendered.findByText("adding...")).toBeVisible();

        await act(async () => {
            jest.advanceTimersByTime(1100);
        });

        expect(rendered.queryByText("adding...")).toBeNull();
        expect(await rendered.container.querySelector("input")!).toHaveValue("");
    });

    test("space after the url moves to the tags; each tag becomes a pill where you type", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        await user.type(rendered.getByRole("textbox", { name: "Url to tack" }), "example.com ");
        const tags = rendered.getByPlaceholderText("tags");
        expect(tags).toHaveFocus();
        // one tag here: typing several in a row is a browser test (user-event keeps its own copy of
        // the field's value and misses Ark clearing it, so it would append to the old text)
        await user.type(tags, "#React ");
        const pills = rendered.container.querySelectorAll(".tag-pill");
        expect(Array.from(pills).map((p) => p.textContent)).toEqual(["react"]);
        expect(tags).toHaveValue("");
        expect(tags).toHaveFocus();
    });

    test("Backspace highlights the pill next to the cursor, then deletes it; × removes a pill", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        // pills from a paste (see above on typing several in a row)
        await user.click(rendered.getByRole("textbox", { name: "Url to tack" }));
        await user.paste("example.com one two three");
        await user.click(rendered.getByPlaceholderText("tags"));
        const pillText = () =>
            Array.from(rendered.container.querySelectorAll(".tag-pill")).map((p) => p.textContent);
        await user.keyboard("{Backspace}");
        expect(rendered.container.querySelector(".tag-pill[data-highlighted]")).toHaveTextContent(
            "three",
        );
        await user.keyboard("{Backspace}");
        expect(pillText()).toEqual(["one", "two"]);
        await user.click(rendered.getByRole("button", { name: "Remove tag one" }));
        expect(pillText()).toEqual(["two"]);
    });

    test("pasting 'url tag tag' into the empty url field splits it into the url and pills", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        const url = rendered.getByRole("textbox", { name: "Url to tack" });
        await user.click(url);
        await user.paste("example.com/x testing Architecture testing");
        expect(url).toHaveValue("example.com/x");
        const pills = rendered.container.querySelectorAll(".tag-pill");
        expect(Array.from(pills).map((p) => p.textContent)).toEqual(["testing", "architecture"]);
    });

    test("Enter adds the tack with the url, the pills and a tag still being typed", async () => {
        const addTack = jest.spyOn(api, "addTack").mockReturnValue(Promise.resolve({ id: "" }));
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        await user.type(rendered.getByRole("textbox", { name: "Url to tack" }), "example.com ");
        await user.type(rendered.getByPlaceholderText("tags"), "react later{Enter}");
        expect(addTack).toHaveBeenCalledWith("example.com #react #later");
    });

    test("search: each word becomes a pill, and Enter searches all of them", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="demo" />);
        await user.click(rendered.container.querySelector(".search-mode")!);
        const input = await rendered.findByPlaceholderText("Filter by tags");
        await user.type(input, "Testing architecture{Enter}");
        expect(mockPush).toHaveBeenCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing architecture" } },
            { pathname: "/profile/demo", query: { query: "testing architecture" } },
        );
    });

    test("space or comma in an empty tags field does nothing (no stray spaces)", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        await user.click(rendered.container.querySelector(".search-mode")!);
        const input = await rendered.findByPlaceholderText("Filter by tags");
        await user.type(input, "  ,");
        expect(input).toHaveValue("");
    });

    test("search: a query in the url shows as pills", async () => {
        mockQuery.mockReturnValue({ query: "testing  #Architecture " });
        const rendered = render(<NavbarInput username="" />);
        const pills = rendered.container.querySelectorAll(".tag-pill");
        expect(Array.from(pills).map((p) => p.textContent)).toEqual(["testing", "architecture"]);
        expect(rendered.getByPlaceholderText("Filter by tags")).toHaveValue("");
    });

    test("mode should be search when query exists", async () => {
        mockQuery.mockReturnValue({ query: "abc" });
        const rendered = render(<NavbarInput username="" />);
        expect(rendered.getByRole("button", { name: /search/ })).toBeVisible();
    });
});

describe("alreadySavedMessage()", () => {
    test("names the tags it added", () => {
        expect(alreadySavedMessage(["second", "third"])).toBe("Already saved: added second third");
    });

    test("says only that it's already saved when no tag is new", () => {
        expect(alreadySavedMessage([])).toBe("Already saved");
    });
});
