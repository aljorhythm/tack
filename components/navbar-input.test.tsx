import userEvent from "@testing-library/user-event";
import { act, fireEvent, render } from "@testing-library/react";
import sleep from "sleep-promise";
import api from "../lib/client/api";
import { Command } from "./command";
import NavbarInput, { alreadySavedMessage, isUrlStart } from "./navbar-input";
import { GlobalToast } from "./toast";
import { elementOf } from "../test-helpers/testing-library";
import { present } from "../test-helpers/present";

const mockQuery = jest.fn<Record<string, string>, []>();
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

const FIELD = "Search tags or paste a url";
const HINT = "Enter pins this url · Esc to search instead";
type Rendered = ReturnType<typeof render>;
const field = (rendered: Rendered) => rendered.getByPlaceholderText(FIELD);
const urlField = (rendered: Rendered) => rendered.getByRole("textbox", { name: "Url to pin" });
const noUrlField = (rendered: Rendered) =>
    expect(rendered.queryByRole("textbox", { name: "Url to pin" })).toBeNull();
const pillText = (rendered: Rendered) =>
    Array.from(rendered.container.querySelectorAll(".tag-pill")).map((p) => p.textContent);
// the field, once it has fetched my tags (for the suggestions)
async function renderField(username = "") {
    const rendered = render(<NavbarInput username={username} />);
    await act(async () => {});
    return rendered;
}

describe("the navbar field: search by tags, or tack a url", () => {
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

    test("one field: it searches until it gets a url, with no mode to switch", async () => {
        const rendered = await renderField();
        expect(field(rendered)).toHaveFocus();
        expect(rendered.getByRole("button", { name: "search" })).toBeVisible();
        expect(rendered.container.querySelector(".set-mode-icon")).toBeNull();
        noUrlField(rendered);
        expect(rendered.queryByText(HINT)).toBeNull();
    });

    test("showing up late, it leaves the focus in a field you're already typing in", async () => {
        // the header shows it once /api/user answers, which can be after you start typing
        const page = (header: boolean) => (
            <>
                {header && <NavbarInput username="" />}
                <input aria-label="Username" />
            </>
        );
        const rendered = render(page(false));
        const username = rendered.getByRole("textbox", { name: "Username" });
        await userEvent.type(username, "ann");
        rendered.rerender(page(true));
        await act(async () => {});
        expect(field(rendered)).toBeVisible();
        expect(username).toHaveFocus();
    });

    test("typing https:// turns the field into a tack: url field, tags, a tack button and a hint", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com");
        expect(urlField(rendered)).toHaveValue("https://example.com");
        expect(urlField(rendered)).toHaveFocus();
        expect(urlField(rendered)).toHaveAccessibleDescription(HINT);
        expect(rendered.getByRole("button", { name: "pin" })).toBeVisible();
        expect(rendered.queryByPlaceholderText(FIELD)).toBeNull();
        // space after the url moves on to the tags
        await user.keyboard(" ");
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("a url is spotted whatever its case, as phones capitalise the first letter", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "Http://");
        expect(urlField(rendered)).toHaveValue("Http://");
        expect(urlField(rendered)).toHaveFocus();
    });

    test("a word that only starts like a url is still searched for", async () => {
        const user = userEvent.setup();
        const rendered = await renderField("demo");
        await user.type(field(rendered), "https ");
        expect(pillText(rendered)).toEqual(["word:https"]);
        noUrlField(rendered);
    });

    test("a tag that starts with http:// is searched by typing # first", async () => {
        const user = userEvent.setup();
        const rendered = await renderField("demo");
        await user.type(field(rendered), "#http://x{Enter}");
        noUrlField(rendered);
        expect(mockPush).toHaveBeenCalledWith(
            { pathname: "/profile/[username]", query: { query: "http://x" } },
            { pathname: "/profile/demo", query: { query: "http://x" } },
        );
    });

    test("pasting 'url tag tag' tacks the url with those tags, and puts you in the tags", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.click(field(rendered));
        await user.paste("  https://example.com/x testing Architecture testing ");
        expect(urlField(rendered)).toHaveValue("https://example.com/x");
        expect(pillText(rendered)).toEqual(["testing", "architecture"]);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("pasting a url over half a tag puts you in the tags, ready for them", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "half");
        await user.paste("HTTPS://example.com/x");
        expect(urlField(rendered)).toHaveValue("HTTPS://example.com/x");
        expect(pillText(rendered)).toEqual([]);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("a whole url arriving at once (a keyboard's clipboard chip, autofill) is a paste too", async () => {
        const rendered = await renderField();
        await act(async () => {
            fireEvent.change(field(rendered), { target: { value: "https://example.com #a b" } });
        });
        expect(urlField(rendered)).toHaveValue("https://example.com");
        expect(pillText(rendered)).toEqual(["a", "b"]);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("pasting words that aren't a url searches as before", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.click(field(rendered));
        await user.paste("testing");
        expect(field(rendered)).toHaveValue("testing");
        noUrlField(rendered);
    });

    test("Escape goes back to searching: the url and its tags go, the search comes back", async () => {
        mockQuery.mockReturnValue({ query: "react" });
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.click(field(rendered));
        await user.paste("https://example.com one");
        expect(pillText(rendered)).toEqual(["one"]);
        await user.keyboard("{Escape}");
        noUrlField(rendered);
        expect(field(rendered)).toHaveFocus();
        expect(pillText(rendered)).toEqual(["react"]);
        expect(rendered.getByRole("button", { name: "search" })).toBeVisible();

        // from the url field too
        await user.type(field(rendered), "https://x");
        expect(urlField(rendered)).toHaveFocus();
        await user.keyboard("{Escape}");
        expect(field(rendered)).toHaveFocus();
    });

    test("× (a phone has no Escape key) goes back to searching", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com");
        await user.click(rendered.getByRole("button", { name: "Search instead" }));
        expect(field(rendered)).toHaveFocus();
        noUrlField(rendered);
    });

    test("deleting the whole url goes back to searching", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://");
        await user.clear(urlField(rendered));
        expect(field(rendered)).toHaveFocus();
    });

    test("the focus command (Ctrl+A) focuses the field, or the url when tacking", async () => {
        const rendered = await renderField();
        const focusCommand = () =>
            act(() => {
                document.dispatchEvent(
                    new CustomEvent("tack_command", {
                        detail: { command: Command.focus_nav_add },
                    }),
                );
            });
        rendered.getByRole("button", { name: "search" }).focus();
        await focusCommand();
        expect(field(rendered)).toHaveFocus();

        await userEvent.setup().type(field(rendered), "https://x");
        rendered.getByRole("button", { name: "pin" }).focus();
        await focusCommand();
        expect(urlField(rendered)).toHaveFocus();
    });

    test("Enter tacks it, saying so meanwhile, then the field is back to searching", async () => {
        jest.useFakeTimers();
        jest.spyOn(api, "addTack").mockReturnValue(sleep(1000).then(() => ({ id: "" })));
        const rendered = await renderField();
        await act(async () => {
            fireEvent.change(field(rendered), { target: { value: "https://example.com" } });
        });
        await act(async () => {
            fireEvent.keyDown(urlField(rendered), { key: "Enter", code: "Enter", charCode: 13 });
        });
        expect(await rendered.findByText("pinning...")).toBeVisible();

        await act(async () => {
            jest.advanceTimersByTime(1100);
        });

        expect(rendered.queryByText("pinning...")).toBeNull();
        expect(field(rendered)).toHaveValue("");
        noUrlField(rendered);
    });

    test("tags typed after the url become pills where you type", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com ");
        const tags = rendered.getByPlaceholderText("tags");
        expect(tags).toHaveFocus();
        // one tag here: typing several in a row is a browser test (user-event keeps its own copy of
        // the field's value and misses Ark clearing it, so it would append to the old text)
        await user.type(tags, "#React ");
        expect(pillText(rendered)).toEqual(["react"]);
        expect(tags).toHaveValue("");
        expect(tags).toHaveFocus();
    });

    test("Backspace highlights the pill next to the cursor, then deletes it; × removes a pill", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        // pills from a paste (see above on typing several in a row)
        await user.click(field(rendered));
        await user.paste("https://example.com one two three");
        await user.click(rendered.getByPlaceholderText("tags"));
        await user.keyboard("{Backspace}");
        expect(rendered.container.querySelector(".tag-pill[data-highlighted]")).toHaveTextContent(
            "three",
        );
        await user.keyboard("{Backspace}");
        expect(pillText(rendered)).toEqual(["one", "two"]);
        await user.click(rendered.getByRole("button", { name: "Remove tag one" }));
        expect(pillText(rendered)).toEqual(["two"]);
    });

    test("Enter tacks the url with the pills and a tag still being typed", async () => {
        const addTack = jest.spyOn(api, "addTack").mockReturnValue(Promise.resolve({ id: "" }));
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com ");
        await user.type(rendered.getByPlaceholderText("tags"), "react later{Enter}");
        expect(addTack).toHaveBeenCalledWith("https://example.com #react #later");
    });

    test("the tack button tacks it too", async () => {
        const addTack = jest.spyOn(api, "addTack").mockReturnValue(Promise.resolve({ id: "" }));
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.click(field(rendered));
        await user.paste("https://example.com one");
        await user.click(rendered.getByRole("button", { name: "pin" }));
        expect(addTack).toHaveBeenCalledWith("https://example.com #one");
    });

    test("tacking goes to my profile; a url I already have says which tags it added", async () => {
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
        await user.type(field(rendered), "https://example.com ");
        await user.type(rendered.getByPlaceholderText("tags"), "later{Enter}");
        expect(mockPush).toHaveBeenCalledWith({ pathname: "/profile/demo" });
        expect(await rendered.findByText(alreadySavedMessage(["later"]))).toBeVisible();
    });

    test("a tack that fails says why, and keeps the url and tags to try again", async () => {
        const addTack = jest
            .spyOn(api, "addTack")
            .mockRejectedValueOnce(new Error("not logged in"))
            .mockResolvedValueOnce({ id: "t1" });
        const user = userEvent.setup();
        const rendered = render(
            <>
                <NavbarInput username="demo" />
                <GlobalToast />
            </>,
        );
        await user.click(field(rendered));
        await user.paste("https://example.com one");
        await user.type(rendered.getByPlaceholderText("tags"), "two{Enter}");

        expect(await rendered.findByRole("status")).toHaveTextContent(
            "Couldn't pin it: not logged in",
        );
        expect(urlField(rendered)).toHaveValue("https://example.com");
        expect(pillText(rendered)).toEqual(["one", "two"]);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
        expect(mockPush).not.toHaveBeenCalled();

        await user.keyboard("{Enter}");
        expect(addTack).toHaveBeenLastCalledWith("https://example.com #one #two");
        expect(mockPush).toHaveBeenCalledWith({ pathname: "/profile/demo" });
        noUrlField(rendered);
    });

    test("Backspace in the empty tags field, with no pills, goes back to the end of the url", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com ");
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
        await user.keyboard("{Backspace}");
        const url = elementOf(HTMLInputElement, urlField(rendered));
        expect(url).toHaveFocus();
        expect(url.selectionStart).toBe(url.value.length);
    });

    test("Tab after the url moves on to the tags; Shift+Tab doesn't", async () => {
        const rendered = await renderField();
        await act(async () => {
            fireEvent.change(field(rendered), { target: { value: "https://" } });
        });
        const url = elementOf(HTMLInputElement, urlField(rendered));
        fireEvent.change(url, { target: { value: "https://example.com" } });
        url.setSelectionRange(19, 19);
        expect(fireEvent.keyDown(url, { key: "Tab", shiftKey: true })).toBe(true);
        expect(fireEvent.keyDown(url, { key: "Tab" })).toBe(false);
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
    });

    test("clicking the field's padding focuses the url", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://x");
        elementOf(HTMLElement, document.activeElement).blur();
        fireEvent.click(present(rendered.container.querySelector(".tack-box")));
        expect(urlField(rendered)).toHaveFocus();
    });

    test("leaving a long url shows it from its start again", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com/a/long/path");
        const url = urlField(rendered);
        url.scrollLeft = 120;
        await user.keyboard(" ");
        expect(rendered.getByPlaceholderText("tags")).toHaveFocus();
        expect(url.scrollLeft).toBe(0);
    });

    test("tacking: space or comma in the empty tags field does nothing", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "https://example.com ");
        const tags = rendered.getByPlaceholderText("tags");
        await user.type(tags, " ,");
        expect(tags).toHaveValue("");
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
    });

    test("search: a query the boxes can't hold leaves the field empty, from the start or later", async () => {
        mockQuery.mockReturnValue({ query: "docs | (react later)" });
        const rendered = await renderField();
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
        expect(field(rendered)).toBeVisible();

        mockQuery.mockReturnValue({ query: "react" });
        rendered.rerender(<NavbarInput username="" />);
        mockQuery.mockReturnValue({ query: "a | (b c)" });
        rendered.rerender(<NavbarInput username="" />);
        expect(rendered.container.querySelectorAll(".tag-pill")).toHaveLength(0);
    });

    test("a new query in the url replaces what's in the field, even a url being tacked", async () => {
        const rendered = await renderField();
        await userEvent.setup().type(field(rendered), "https://half");

        mockQuery.mockReturnValue({ query: "react" });
        rendered.rerender(<NavbarInput username="" />);
        expect(pillText(rendered)).toEqual(["react"]);
        noUrlField(rendered);
        expect(field(rendered)).toBeVisible();

        // the query gone (e.g. All): the field empties
        mockQuery.mockReturnValue({});
        rendered.rerender(<NavbarInput username="" />);
        expect(pillText(rendered)).toEqual([]);
        expect(field(rendered)).toBeVisible();
    });

    test("search: each word becomes a pill, and Enter searches all of them", async () => {
        const user = userEvent.setup();
        const rendered = await renderField("demo");
        await user.type(field(rendered), "Testing #architecture{Enter}");
        expect(mockPush).toHaveBeenCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing architecture" } },
            { pathname: "/profile/demo", query: { query: "testing architecture" } },
        );
    });

    test("search: what you searched for stays in the field, without waiting for the page", async () => {
        const user = userEvent.setup();
        const rendered = await renderField("demo");
        await user.type(field(rendered), "testing react{Enter}");
        expect(mockPush).toHaveBeenCalledTimes(1);
        expect(pillText(rendered)).toEqual(["testing", "react"]);
        expect(field(rendered)).toHaveValue("");
    });

    test("search: with the button, a word still being typed becomes a pill too", async () => {
        const user = userEvent.setup();
        const rendered = await renderField("demo");
        await user.type(field(rendered), "testing react");
        await user.click(rendered.getByRole("button", { name: "search" }));
        expect(pillText(rendered)).toEqual(["testing", "react"]);
        expect(field(rendered)).toHaveValue("");
    });

    test("space or comma in an empty search field does nothing (no stray spaces)", async () => {
        const user = userEvent.setup();
        const rendered = await renderField();
        await user.type(field(rendered), "  ,");
        expect(field(rendered)).toHaveValue("");
    });

    test("search: a query in the url shows as pills", async () => {
        mockQuery.mockReturnValue({ query: "testing  #Architecture " });
        const rendered = await renderField();
        expect(pillText(rendered)).toEqual(["testing", "architecture"]);
        expect(field(rendered)).toHaveValue("");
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
        const rendered = await renderField();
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
        const rendered = await renderField();
        expect(field(rendered)).toHaveFocus();
        expect(rendered.container.querySelector(".search-panel")).toBeNull();
        await user.click(field(rendered));
        expect(rendered.container.querySelector(".search-panel")).not.toBeNull();
    });

    test("search: clicking and makes it or (either), clicking or splits it again", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "testing tdd" });
        const rendered = await renderField("demo");
        await user.click(
            rendered.getByRole("button", { name: "Change and to or between testing and tdd" }),
        );
        expect(pillTexts(rendered.container)).toEqual(["[", "testing", "or", "tdd"]);
        await user.click(field(rendered));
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
        await user.click(field(rendered));
        await user.keyboard("{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing | tdd" } },
            { pathname: "/profile/demo", query: { query: "testing | tdd" } },
        );
    });

    test("search: a pill's menu excludes it (without) and includes it again", async () => {
        const user = userEvent.setup();
        mockQuery.mockReturnValue({ query: "testing react" });
        const rendered = await renderField("demo");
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
        const rendered = await renderField();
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
        const rendered = await renderField("demo");
        const input = field(rendered);
        await user.type(input, "te");
        // matching names first: testing starts with te, later contains it
        await rendered.findByText("testing", { selector: ".suggestion-tag" });
        expect(
            Array.from(rendered.container.querySelectorAll(".suggestion-tag")).map(
                (s) => s.textContent,
            ),
        ).toEqual(["testing", "later", "word:te"]);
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
        const rendered = await renderField("demo");
        await user.type(field(rendered), "tes");
        await rendered.findByText("testing", { selector: ".suggestion-tag" });
        await user.keyboard("{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith(
            { pathname: "/profile/[username]", query: { query: "testing" } },
            { pathname: "/profile/demo", query: { query: "testing" } },
        );
    });
});

describe("isUrlStart()", () => {
    test("http:// or https://, in any case, starts a url", () => {
        expect(isUrlStart("http://")).toBe(true);
        expect(isUrlStart("https://example.com tag")).toBe(true);
        expect(isUrlStart("HTTPS://EXAMPLE.COM")).toBe(true);
    });

    test("anything else is searched: no scheme, a scheme cut short, or a # first", () => {
        expect(isUrlStart("example.com")).toBe(false);
        expect(isUrlStart("https:/")).toBe(false);
        expect(isUrlStart("ftp://example.com")).toBe(false);
        expect(isUrlStart("#https://example.com")).toBe(false);
        expect(isUrlStart("")).toBe(false);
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
