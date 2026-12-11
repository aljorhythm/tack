import userEvent from "@testing-library/user-event";
import { act, fireEvent, render, waitForElementToBeRemoved } from "@testing-library/react";
import sleep from "sleep-promise";
import api from "../lib/client/api";
import { Command } from "./command";
import NavbarInput, { alreadySavedMessage } from "./navbar-input";
import { GlobalToast } from "./toast";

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
        // the search box suggests from my tags
        jest.spyOn(api, "getMyTags").mockResolvedValue([
            { tag: "testing", count: 3 },
            { tag: "playwright", count: 1 },
            { tag: "react", count: 2 },
            { tag: "later", count: 2 },
        ]);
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

    test("adding a tack goes to my profile; a url I already have says which tags it added", async () => {
        jest.spyOn(api, "addTack").mockResolvedValue({
            id: "t1",
            alreadySaved: { addedTags: ["later"] },
        });
        const user = userEvent.setup();
        const rendered = render(
            <>
                <NavbarInput username="demo" />
                <GlobalToast />
            </>,
        );
        await user.type(rendered.getByRole("textbox", { name: "Url to tack" }), "example.com ");
        await user.type(rendered.getByPlaceholderText("tags"), "later{Enter}");
        expect(mockPush).toHaveBeenCalledWith({ pathname: "/profile/demo" });
        expect(await rendered.findByText(alreadySavedMessage(["later"]))).toBeVisible();
    });

    test("Backspace in the empty tags field, with no pills, goes back to the end of the url", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        const url = rendered.getByRole("textbox", { name: "Url to tack" });
        await user.type(url, "example.com ");
        const tags = rendered.getByPlaceholderText("tags");
        expect(tags).toHaveFocus();
        await user.keyboard("{Backspace}");
        expect(url).toHaveFocus();
    });

    test("Tab after the url moves on to the tags; Shift+Tab doesn't", async () => {
        const rendered = render(<NavbarInput username="" />);
        const url = rendered.getByRole("textbox", { name: "Url to tack" });
        fireEvent.change(url, { target: { value: "example.com" } });
        (url as HTMLInputElement).setSelectionRange(11, 11);
        expect(fireEvent.keyDown(url, { key: "Tab", shiftKey: true })).toBe(true);
        expect(fireEvent.keyDown(url, { key: "Tab" })).toBe(false);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("Enter with only a url adds it without tags", async () => {
        const addTack = jest.spyOn(api, "addTack").mockResolvedValue({ id: "" });
        const rendered = render(<NavbarInput username="" />);
        const url = rendered.getByRole("textbox", { name: "Url to tack" });
        await act(async () => {
            fireEvent.change(url, { target: { value: "example.com" } });
            fireEvent.keyDown(url, { key: "Enter" });
        });
        expect(addTack).toHaveBeenCalledWith("example.com");
    });

    test("Enter with nothing typed sends an empty input, which the server refuses", async () => {
        const addTack = jest.spyOn(api, "addTack").mockRejectedValue(new Error("400"));
        const rendered = render(<NavbarInput username="" />);
        await act(async () => {
            fireEvent.keyDown(rendered.getByRole("textbox", { name: "Url to tack" }), {
                key: "Enter",
            });
        });
        expect(addTack).toHaveBeenCalledWith("");
        expect(mockPush).not.toHaveBeenCalled();
    });

    test("clicking the field's padding focuses the url", async () => {
        const rendered = render(<NavbarInput username="" />);
        (document.activeElement as HTMLElement).blur();
        expect(rendered.getByRole("textbox", { name: "Url to tack" })).not.toHaveFocus();
        fireEvent.click(rendered.container.querySelector(".nav-input-box")!);
        expect(rendered.getByRole("textbox", { name: "Url to tack" })).toHaveFocus();
    });

    test("search: a query the boxes can't hold leaves the field empty, from the start or later", async () => {
        mockQuery.mockReturnValue({ query: "docs | (react later)" });
        const rendered = render(<NavbarInput username="" />);
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
        expect(rendered.getByPlaceholderText("Filter by tags")).toBeVisible();

        mockQuery.mockReturnValue({ query: "react" });
        rendered.rerender(<NavbarInput username="" />);
        mockQuery.mockReturnValue({ query: "a | (b c)" });
        rendered.rerender(<NavbarInput username="" />);
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
    });

    test("adding: space or comma in the empty tags field does nothing either", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="" />);
        await user.type(rendered.getByRole("textbox", { name: "Url to tack" }), "example.com ");
        const tags = rendered.getByPlaceholderText("tags");
        await user.type(tags, " ,");
        expect(tags).toHaveValue("");
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
    });

    test("a new query in the url replaces what's in the field, and switches to search", async () => {
        const rendered = render(<NavbarInput username="" />);
        await userEvent
            .setup()
            .type(rendered.getByRole("textbox", { name: "Url to tack" }), "half");

        mockQuery.mockReturnValue({ query: "react" });
        rendered.rerender(<NavbarInput username="" />);
        const pills = () =>
            Array.from(rendered.container.querySelectorAll(".tag-pill")).map((p) => p.textContent);
        expect(pills()).toEqual(["react"]);
        expect(rendered.getByPlaceholderText("Filter by tags")).toBeVisible();

        // the query gone (e.g. All): the field empties, and stays in search
        mockQuery.mockReturnValue({});
        rendered.rerender(<NavbarInput username="" />);
        expect(pills()).toEqual([]);
        expect(rendered.getByPlaceholderText("Filter by tags")).toBeVisible();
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

    const pillTexts = (container: HTMLElement) =>
        Array.from(container.querySelectorAll(".tag-search .nav-input-box > *, .either-box > *"))
            .map((el) =>
                el.classList.contains("either-box")
                    ? "["
                    : el.classList.contains("tag-pill")
                    ? `${el.hasAttribute("data-excluded") ? "-" : ""}${el.textContent}`
                    : el.classList.contains("connector")
                    ? el.textContent
                    : null,
            )
            .filter((text) => text !== null);

    test("search: a query in the url fills the boxes back", async () => {
        mockQuery.mockReturnValue({ query: "testing (react | playwright) -later" });
        const rendered = render(<NavbarInput username="" />);
        expect(pillTexts(rendered.container)).toEqual([
            "testing",
            "and",
            "[",
            "react",
            "or",
            "playwright",
            "-later",
        ]);
    });

    test("search: a page with a search focuses the field but doesn't cover the page; a click opens the panel", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "testing" });
        const rendered = render(<NavbarInput username="" />);
        const input = rendered.getByPlaceholderText("Filter by tags");
        expect(input).toHaveFocus();
        expect(rendered.container.querySelector(".search-panel")).toBeNull();
        await user.click(input);
        expect(rendered.container.querySelector(".search-panel")).not.toBeNull();
    });

    test("search: clicking and makes it or (either), clicking or splits it again", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "testing tdd" });
        const rendered = render(<NavbarInput username="demo" />);
        await user.click(
            rendered.getByRole("button", { name: "Change and to or between testing and tdd" }),
        );
        expect(pillTexts(rendered.container)).toEqual(["[", "testing", "or", "tdd"]);
        await user.click(rendered.getByPlaceholderText("Filter by tags"));
        expect(rendered.container.querySelector(".search-panel")).toHaveTextContent(
            "(testing or tdd)",
        );
        await user.click(
            rendered.getByRole("button", { name: "Change or to and between testing and tdd" }),
        );
        expect(pillTexts(rendered.container)).toEqual(["testing", "and", "tdd"]);
        await user.click(
            rendered.getByRole("button", { name: "Change and to or between testing and tdd" }),
        );
        await user.click(rendered.getByPlaceholderText("Filter by tags"));
        await user.keyboard("{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing | tdd" } },
            { pathname: "/profile/demo", query: { query: "testing | tdd" } },
        );
    });

    test("search: a pill's menu excludes it (without) and includes it again", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "testing react" });
        const rendered = render(<NavbarInput username="demo" />);
        await user.click(rendered.getByRole("button", { name: "react: options" }));
        expect(rendered.getByRole("menu", { name: "Search for react" })).toBeVisible();
        await user.click(rendered.getByRole("menuitem", { name: "Exclude (without)" }));
        expect(rendered.queryByRole("menu")).toBeNull();
        expect(pillTexts(rendered.container)).toEqual(["testing", "-react"]);
        expect(rendered.container.querySelector(".search-panel")).toHaveTextContent(
            "testing, not react",
        );
        await user.click(rendered.getByRole("button", { name: "react (without): options" }));
        await user.click(rendered.getByRole("menuitem", { name: "Include" }));
        expect(pillTexts(rendered.container)).toEqual(["testing", "and", "react"]);
        await user.click(rendered.getByRole("button", { name: "react: options" }));
        await user.click(rendered.getByRole("menuitem", { name: "Exclude (without)" }));
        await user.keyboard("{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing -react" } },
            { pathname: "/profile/demo", query: { query: "testing -react" } },
        );
    });

    test("search: the pill menu works from the keyboard and Escape closes it", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "react" });
        const rendered = render(<NavbarInput username="" />);
        rendered.getByRole("button", { name: "react: options" }).focus();
        await user.keyboard("{Enter}");
        await act(() => sleep(1));
        expect(rendered.getByRole("menuitem", { name: "Exclude (without)" })).toHaveFocus();
        await user.keyboard("{ArrowDown}");
        expect(rendered.getByRole("menuitem", { name: "Remove" })).toHaveFocus();
        await user.keyboard("{Escape}");
        expect(rendered.queryByRole("menu")).toBeNull();
    });

    test("search: suggestions from my tags, added with and, or, not", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="demo" />);
        await user.click(rendered.container.querySelector(".search-mode")!);
        const input = await rendered.findByPlaceholderText("Filter by tags");
        await user.type(input, "te");
        // matching names first: testing starts with te, later contains it
        await rendered.findByText("testing", { selector: ".suggestion-tag" });
        expect(
            Array.from(rendered.container.querySelectorAll(".suggestion-tag")).map(
                (s) => s.textContent,
            ),
        ).toEqual(["testing", "later"]);
        await user.click(rendered.getByText("testing", { selector: ".suggestion-tag" }));
        await user.type(input, "re");
        await user.click(rendered.getByRole("button", { name: "Add react with and" }));
        await user.type(input, "pl");
        await user.click(rendered.getByRole("button", { name: "Add playwright with or" }));
        await user.click(rendered.getByRole("button", { name: "Add later with not" }));
        expect(pillTexts(rendered.container)).toEqual([
            "testing",
            "and",
            "[",
            "react",
            "or",
            "playwright",
            "-later",
        ]);
        await user.click(rendered.getByRole("button", { name: "search" }));
        expect(mockPush).toHaveBeenCalledWith(
            {
                pathname: "/profile/[username]",
                query: { query: "testing (react | playwright) -later" },
            },
            { pathname: "/profile/demo", query: { query: "testing (react | playwright) -later" } },
        );
    });

    test("search: Enter on a partly typed tag takes the tag it suggests, not the letters", async () => {
        const user = userEvent.setup();
        const rendered = render(<NavbarInput username="demo" />);
        await user.click(rendered.container.querySelector(".search-mode")!);
        const input = await rendered.findByPlaceholderText("Filter by tags");
        await user.type(input, "tes");
        await rendered.findByText("testing", { selector: ".suggestion-tag" });
        await user.keyboard("{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing" } },
            { pathname: "/profile/demo", query: { query: "testing" } },
        );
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
