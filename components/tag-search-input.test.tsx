import { act, fireEvent, render, waitFor } from "@testing-library/react";
import { useState } from "react";
import type { TagSearch } from "../lib/tacks/tag-boxes";
import { emptySearch } from "../lib/tacks/tag-boxes";
import TagSearchInput, { resolveTyped, suggestTags } from "./tag-search-input";
import { elementOf } from "../test-helpers/testing-library";
import { present } from "../test-helpers/present";

const tags = [
    { tag: "testing", count: 3 },
    { tag: "react", count: 2 },
    { tag: "later", count: 2 },
    { tag: "playwright", count: 1 },
];

function Harness({
    start = emptySearch(),
    onSubmit = jest.fn(),
}: {
    start?: TagSearch | undefined;
    onSubmit?: (search: TagSearch) => void;
}) {
    const [value, setValue] = useState<TagSearch>(start);
    return (
        <>
            <TagSearchInput value={value} onChange={setValue} tags={tags} onSubmit={onSubmit} />
            <output>{JSON.stringify(value)}</output>
            <button type="button">elsewhere</button>
        </>
    );
}

const setup = (start?: TagSearch, onSubmit = jest.fn()) => {
    const rendered = render(<Harness start={start} onSubmit={onSubmit} />);
    const field = rendered.getByRole("textbox", { name: "Search tags or paste a url" });
    const search = (): unknown =>
        JSON.parse(present(present(rendered.container.querySelector("output")).textContent));
    const suggested = () =>
        Array.from(rendered.container.querySelectorAll(".suggestion-tag")).map(
            (el) => el.textContent,
        );
    return { rendered, field, search, suggested, onSubmit };
};

describe("suggestTags() and resolveTyped()", () => {
    test("names starting with what's typed come first, then names containing it", () => {
        expect(suggestTags(tags, emptySearch(), "la").map((t) => t.tag)).toEqual([
            "later",
            "playwright",
        ]);
    });

    test("a typed word is the tag with its name, else the first suggestion, else as typed", () => {
        expect(resolveTyped(tags, emptySearch(), "#React")).toBe("react");
        expect(resolveTyped(tags, emptySearch(), "test")).toBe("testing");
        expect(resolveTyped(tags, emptySearch(), "")).toBe("");
    });

    test("a word none of your tags match is searched for in titles, urls and tags", () => {
        expect(resolveTyped(tags, emptySearch(), "Practical")).toBe("word:practical");
        expect(resolveTyped(tags, emptySearch(), "word:test")).toBe("word:test");
    });

    test("so is any word when you have no tags, or they haven't loaded yet", () => {
        expect(resolveTyped([], emptySearch(), "zzz")).toBe("word:zzz");
    });

    test("typing the start of untagged finds tacks with no tags, unless one of your tags matches", () => {
        expect(resolveTyped(tags, emptySearch(), "Unt")).toBe("is:untagged");
        expect(resolveTyped(tags, emptySearch(), "is:u")).toBe("is:untagged");
        expect(resolveTyped([{ tag: "until", count: 1 }], emptySearch(), "unt")).toBe("until");
        // too short to mean it
        expect(resolveTyped(tags, emptySearch(), "un")).toBe("word:un");
        // in the search already
        const search = { boxes: [["is:untagged"]], without: [] };
        expect(resolveTyped(tags, search, "untagged")).toBe("word:untagged");
        expect(resolveTyped(tags, search, "is:untagged")).toBe("is:untagged");
    });

    test("with a # first it stays a tag", () => {
        expect(resolveTyped(tags, emptySearch(), "#zzz")).toBe("#zzz");
        expect(resolveTyped([], emptySearch(), "#zzz")).toBe("#zzz");
    });
});

describe("TagSearchInput", () => {
    test("arrow keys move through the suggestions, and Enter adds the one picked", () => {
        const { field, search, suggested } = setup();
        fireEvent.click(field);
        expect(suggested()).toEqual([
            "testing",
            "react",
            "later",
            "playwright",
            "is:untagged",
            "saved:week",
            "saved:month",
        ]);
        fireEvent.keyDown(field, { key: "ArrowDown" });
        fireEvent.keyDown(field, { key: "ArrowDown" });
        fireEvent.keyDown(field, { key: "ArrowUp" });
        fireEvent.keyDown(field, { key: "ArrowUp" });
        fireEvent.keyDown(field, { key: "ArrowDown" });
        fireEvent.keyDown(field, { key: "ArrowDown" });
        fireEvent.keyDown(field, { key: "Enter" });
        expect(search()).toEqual({ boxes: [["react"]], without: [] });
    });

    test("Enter with nothing picked searches what's chosen plus the word typed", () => {
        const { field, onSubmit } = setup({ boxes: [["testing"]], without: [] });
        fireEvent.change(field, { target: { value: "reac" } });
        fireEvent.keyDown(field, { key: "Enter" });
        expect(onSubmit).toHaveBeenCalledWith({ boxes: [["testing"], ["react"]], without: [] });
    });

    test("what's typed can be searched as a word, after the tags it matches", () => {
        const { rendered, field, search, suggested } = setup();
        fireEvent.change(field, { target: { value: "Test" } });
        expect(suggested()).toEqual(["testing", "word:test"]);
        fireEvent.click(rendered.getByRole("button", { name: "Add word:test with not" }));
        expect(search()).toEqual({ boxes: [], without: ["word:test"] });
    });

    test("tacks with no tags are offered under your tags, and once", () => {
        const { rendered, field, search, suggested } = setup();
        fireEvent.change(field, { target: { value: "unta" } });
        expect(suggested()).toEqual(["is:untagged", "word:unta"]);
        fireEvent.click(rendered.getByRole("button", { name: "Add is:untagged with or" }));
        expect(search()).toEqual({ boxes: [["is:untagged"]], without: [] });
        fireEvent.click(field);
        expect(suggested()).toEqual([
            "testing",
            "react",
            "later",
            "playwright",
            "saved:week",
            "saved:month",
        ]);
    });

    test("typing week, month or saved offers when a tack was saved; Enter still means the word", () => {
        const { rendered, field, search, suggested } = setup();
        fireEvent.change(field, { target: { value: "sav" } });
        expect(suggested()).toEqual(["saved:week", "saved:month", "word:sav"]);
        fireEvent.change(field, { target: { value: "Week" } });
        expect(suggested()).toEqual(["saved:week", "word:week"]);
        fireEvent.click(rendered.getByRole("button", { name: "Add saved:week with and" }));
        expect(search()).toEqual({ boxes: [["saved:week"]], without: [] });
        fireEvent.change(field, { target: { value: "week" } });
        expect(suggested()).toEqual(["word:week"]);
        expect(resolveTyped(tags, emptySearch(), "week")).toBe("word:week");
    });

    test.each(["2026-11", "saved:2026-11"])("a date typed as %s is offered, once", (typed) => {
        const { rendered, field, suggested } = setup();
        const offered = () => suggested().filter((term) => term?.startsWith("saved:"));
        fireEvent.change(field, { target: { value: typed } });
        expect(offered()).toEqual(["saved:2026-11"]);
        fireEvent.click(rendered.getByRole("button", { name: "Add saved:2026-11 with and" }));
        fireEvent.change(field, { target: { value: typed } });
        expect(offered()).toEqual([]);
    });

    test("a domain can be searched as a site, above the word, and once", () => {
        const { rendered, field, search, suggested } = setup();
        fireEvent.change(field, { target: { value: "www.MartinFowler.com/bliki" } });
        expect(suggested()).toEqual(["site:martinfowler.com", "word:www.martinfowler.com/bliki"]);
        fireEvent.change(field, { target: { value: "site:martinfowler.com" } });
        expect(suggested()).toEqual(["site:martinfowler.com"]);
        fireEvent.click(
            rendered.getByRole("button", { name: "Add site:martinfowler.com with or" }),
        );
        expect(search()).toEqual({ boxes: [["site:martinfowler.com"]], without: [] });
        fireEvent.change(field, { target: { value: "martinfowler.com" } });
        expect(suggested()).toEqual(["word:martinfowler.com"]);
    });

    test.each(["zzz", "1.5", "zzz.", "#a.com", "a.com b.com", "word:a.com"])(
        "%s isn't offered as a site",
        (typed) => {
            const { field, suggested } = setup();
            fireEvent.change(field, { target: { value: typed } });
            expect(suggested().filter((term) => term?.startsWith("site:"))).toEqual([]);
        },
    );

    test("the arrow keys reach the word, and it isn't offered twice", () => {
        const { field, search, suggested } = setup();
        fireEvent.change(field, { target: { value: "zzz" } });
        expect(suggested()).toEqual(["word:zzz"]);
        fireEvent.keyDown(field, { key: "ArrowDown" });
        fireEvent.keyDown(field, { key: "Enter" });
        expect(search()).toEqual({ boxes: [["word:zzz"]], without: [] });
        fireEvent.change(field, { target: { value: "zzz" } });
        expect(suggested()).toEqual([]);
    });

    test("space or comma after a word adds it as a pill; with nothing typed, nothing", () => {
        const { field, search } = setup();
        fireEvent.keyDown(field, { key: " " });
        expect(search()).toEqual({ boxes: [], without: [] });
        fireEvent.change(field, { target: { value: "play" } });
        fireEvent.keyDown(field, { key: "," });
        expect(search()).toEqual({ boxes: [["playwright"]], without: [] });
    });

    test("Escape closes the suggestions", () => {
        const { rendered, field } = setup();
        fireEvent.click(field);
        expect(rendered.getByRole("list", { name: "Suggested tags" })).toBeVisible();
        fireEvent.keyDown(field, { key: "Escape" });
        expect(rendered.queryByRole("list", { name: "Suggested tags" })).toBeNull();
    });

    test("Backspace with nothing typed highlights the last pill, then removes it; a without tag goes first", () => {
        const { rendered, field, search } = setup({
            boxes: [["testing"], ["react"]],
            without: ["later"],
        });
        const highlighted = () =>
            rendered.container.querySelector(".tag-pill[data-highlighted]")?.textContent;
        fireEvent.keyDown(field, { key: "Backspace" });
        expect(highlighted()).toBe("later");
        fireEvent.keyDown(field, { key: "Backspace" });
        expect(search()).toEqual({ boxes: [["testing"], ["react"]], without: [] });
        fireEvent.keyDown(field, { key: "Backspace" });
        expect(highlighted()).toBe("react");
        fireEvent.keyDown(field, { key: "Backspace" });
        expect(search()).toEqual({ boxes: [["testing"]], without: [] });
    });

    test("other keys just type", () => {
        const { field, search } = setup({ boxes: [["testing"]], without: [] });
        expect(fireEvent.keyDown(field, { key: "a" })).toBe(true);
        expect(search()).toEqual({ boxes: [["testing"]], without: [] });
    });

    test("× on a pill removes it", () => {
        const { rendered, search } = setup({ boxes: [["testing"], ["react"]], without: [] });
        fireEvent.click(rendered.getByRole("button", { name: "Remove tag react" }));
        expect(search()).toEqual({ boxes: [["testing"]], without: [] });
    });

    test("a without pill's menu includes it again, and clicking the pill again closes the menu", async () => {
        const { rendered, search } = setup({ boxes: [["testing"]], without: ["later"] });
        const options = rendered.getByRole("button", { name: "later (without): options" });
        await act(async () => {
            fireEvent.click(options);
        });
        fireEvent.click(rendered.getByRole("menuitem", { name: "Include" }));
        expect(search()).toEqual({ boxes: [["testing"], ["later"]], without: [] });

        const testing = rendered.getByRole("button", { name: "testing: options" });
        await act(async () => {
            fireEvent.click(testing);
        });
        expect(rendered.getByRole("menu", { name: "Search for testing" })).toBeVisible();
        await act(async () => {
            fireEvent.click(testing);
        });
        expect(rendered.queryByRole("menu")).toBeNull();
    });

    test("the menu's Remove takes the pill out; × on a pill with its menu open closes the menu", async () => {
        const { rendered, search } = setup({ boxes: [["testing"], ["react"]], without: [] });
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "react: options" }));
        });
        fireEvent.click(rendered.getByRole("menuitem", { name: "Remove" }));
        expect(search()).toEqual({ boxes: [["testing"]], without: [] });

        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "testing: options" }));
        });
        fireEvent.click(rendered.getByRole("button", { name: "Remove tag testing" }));
        expect(search()).toEqual({ boxes: [], without: [] });
        expect(rendered.queryByRole("menu")).toBeNull();
    });

    test("a search of only without tags reads 'not', not 'and not'", () => {
        const { rendered } = setup({ boxes: [], without: ["later"] });
        const box = present(rendered.container.querySelector(".nav-input-box"));
        expect(box).toHaveTextContent(/not\s*later/);
        expect(box).not.toHaveTextContent(/and not/);
    });

    test("in the menu, arrow keys go round its items, and Escape goes back to the field", async () => {
        const { rendered, field } = setup({ boxes: [["testing"]], without: [] });
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "testing: options" }));
        });
        const [exclude, remove] = rendered.getAllByRole("menuitem");
        const menu = rendered.getByRole("menu");
        // the menu focuses its first item just after it opens (a timer)
        await waitFor(() => expect(exclude).toHaveFocus());
        fireEvent.keyDown(menu, { key: "ArrowUp" });
        expect(remove).toHaveFocus();
        fireEvent.keyDown(menu, { key: "ArrowDown" });
        expect(exclude).toHaveFocus();
        fireEvent.keyDown(menu, { key: "Tab" });
        expect(exclude).toHaveFocus();
        fireEvent.keyDown(menu, { key: "Escape" });
        expect(rendered.queryByRole("menu")).toBeNull();
        expect(field).toHaveFocus();
    });

    test("focus moving inside the search keeps the panel open; leaving it closes the panel", () => {
        const { rendered, field } = setup({ boxes: [["testing"]], without: [] });
        fireEvent.click(field);
        const panel = () => rendered.queryByRole("list", { name: "Suggested tags" });
        fireEvent.blur(field, {
            relatedTarget: rendered.getByRole("button", { name: "Remove tag testing" }),
        });
        expect(panel()).toBeVisible();
        fireEvent.blur(field, {
            relatedTarget: rendered.getByRole("button", { name: "elsewhere" }),
        });
        expect(panel()).toBeNull();
    });

    test("clicking the box around the pills focuses the field", () => {
        const { rendered, field } = setup({ boxes: [["testing"]], without: [] });
        fireEvent.click(present(rendered.container.querySelector(".nav-input-box")));
        expect(field).toHaveFocus();
        elementOf(HTMLElement, document.activeElement).blur();
        fireEvent.click(rendered.getByRole("button", { name: "Remove tag testing" }));
        expect(field).toHaveFocus();
    });
});
