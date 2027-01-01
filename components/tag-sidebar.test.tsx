import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TagSidebar, { hasSearch, sidebarTags, TOP_TAGS } from "./tag-sidebar";

describe("hasSearch", () => {
    test("a query that asks for something is a search; none, or only operators, isn't", () => {
        expect(hasSearch("testing")).toBe(true);
        expect(hasSearch("-later")).toBe(true);
        expect(hasSearch(null)).toBe(false);
        expect(hasSearch("")).toBe(false);
        expect(hasSearch("| -")).toBe(false);
    });
});

describe("sidebarTags", () => {
    test("sorts tags by count, most used first, then by name", () => {
        const tags = sidebarTags(
            [
                { tag: "later", count: 1 },
                { tag: "testing", count: 3 },
                { tag: "agile", count: 1 },
                { tag: "reading", count: 2 },
            ],
            null,
        );
        expect(tags.map(({ tag, count }) => [tag, count])).toEqual([
            ["testing", 3],
            ["reading", 2],
            ["agile", 1],
            ["later", 1],
        ]);
    });

    test("without a query no tag is active and each links to a query of just that tag", () => {
        expect(sidebarTags([{ tag: "testing", count: 3 }], null)).toEqual([
            { tag: "testing", count: 3, active: false, excluded: false, query: "testing" },
        ]);
    });

    test("tags in the query are active, matched like a query (#, case), and clicking one removes it", () => {
        const tags = sidebarTags(
            [
                { tag: "testing", count: 3 },
                { tag: "reading", count: 2 },
                { tag: "later", count: 1 },
            ],
            "#Testing reading",
        );
        expect(tags).toEqual([
            { tag: "testing", count: 3, active: true, excluded: false, query: "reading" },
            { tag: "reading", count: 2, active: true, excluded: false, query: "testing" },
            { tag: "later", count: 1, active: false, excluded: false, query: "later" },
        ]);
    });

    test("any of tags are active, without tags are excluded; clicking either takes it out", () => {
        const tags = sidebarTags(
            [
                { tag: "testing", count: 3 },
                { tag: "react", count: 2 },
                { tag: "vue", count: 2 },
                { tag: "later", count: 1 },
            ],
            "testing (react | vue) -later",
        );
        expect(tags).toEqual([
            {
                tag: "testing",
                count: 3,
                active: true,
                excluded: false,
                query: "(react | vue) -later",
            },
            { tag: "react", count: 2, active: true, excluded: false, query: "testing vue -later" },
            { tag: "vue", count: 2, active: true, excluded: false, query: "testing react -later" },
            {
                tag: "later",
                count: 1,
                active: false,
                excluded: true,
                query: "testing (react | vue)",
            },
        ]);
    });

    test("a query the boxes can't hold: its tags are active, and a click searches just that tag", () => {
        const tags = sidebarTags(
            [
                { tag: "a", count: 1 },
                { tag: "c", count: 1 },
                { tag: "e", count: 1 },
            ],
            "a | b c",
        );
        expect(tags).toEqual([
            { tag: "a", count: 1, active: true, excluded: false, query: "a" },
            { tag: "c", count: 1, active: true, excluded: false, query: "c" },
            { tag: "e", count: 1, active: false, excluded: false, query: "e" },
            { tag: "b", count: 0, active: true, excluded: false, query: "b" },
        ]);
    });

    test("a query the boxes can't hold marks only the tags it asks for, not the ones it leaves out", () => {
        const tags = sidebarTags(
            [
                { tag: "a", count: 1 },
                { tag: "b", count: 1 },
            ],
            "a | -b",
        );
        expect(tags.map(({ tag, active }) => [tag, active])).toEqual([
            ["a", true],
            ["b", false],
        ]);
        // leaving out a group that leaves out a tag asks for that tag again
        expect(
            sidebarTags([{ tag: "a", count: 1 }], "-(-a b)").map(({ tag, active }) => [
                tag,
                active,
            ]),
        ).toEqual([["a", true]]);
    });

    test("tags in the search that no tack found stay, with 0, so a click can take them out", () => {
        const tags = sidebarTags([{ tag: "testing", count: 2 }], "testing react -later");
        expect(tags).toEqual([
            { tag: "testing", count: 2, active: true, excluded: false, query: "react -later" },
            { tag: "later", count: 0, active: false, excluded: true, query: "testing react" },
            { tag: "react", count: 0, active: true, excluded: false, query: "testing -later" },
        ]);
    });

    test("a query the boxes can't hold keeps the tags it asks for that no tack found, with 0", () => {
        const tags = sidebarTags([{ tag: "a", count: 1 }], "a | b -c");
        expect(tags.map(({ tag, count, active }) => [tag, count, active])).toEqual([
            ["a", 1, true],
            ["b", 0, true],
        ]);
    });

    test("a word in the search isn't a tag: it's not listed, and stays when a tag is taken out", () => {
        const counted = [{ tag: "testing", count: 1 }];
        const rows = (query: string) => sidebarTags(counted, query).map((t) => [t.tag, t.query]);
        expect(rows("testing word:practical")).toEqual([["testing", "word:practical"]]);
        expect(rows("testing -is:untagged")).toEqual([["testing", "-is:untagged"]]);
        expect(rows("testing saved:week")).toEqual([["testing", "saved:week"]]);
        expect(rows("testing | (saved:week later)")).toEqual([
            ["testing", "testing"],
            ["later", "later"],
        ]);
        expect(rows("testing site:a.com")).toEqual([["testing", "site:a.com"]]);
        expect(rows("testing | (site:a.com later)")).toEqual([
            ["testing", "testing"],
            ["later", "later"],
        ]);
        expect(rows("testing | (is:untagged word:practical)")).toEqual([["testing", "testing"]]);
        expect(rows("testing | (word:practical react)")).toEqual([
            ["testing", "testing"],
            ["react", "react"],
        ]);
    });

    test("clicking the only active tag clears the query", () => {
        expect(sidebarTags([{ tag: "testing", count: 3 }], "testing")).toMatchObject([
            { query: null },
        ]);
    });

    test("does not change the tags it is given", () => {
        const given = [
            { tag: "b", count: 1 },
            { tag: "a", count: 1 },
        ];
        sidebarTags(given, null);
        expect(given.map((t) => t.tag)).toEqual(["b", "a"]);
    });
});

describe("TagSidebar", () => {
    test("links each tag to the profile's tag filter and marks the active one", () => {
        render(
            <TagSidebar
                username="demo"
                tags={[
                    { tag: "testing", count: 3 },
                    { tag: "later", count: 1 },
                ]}
                query="later"
            />,
        );
        const nav = screen.getByRole("navigation", { name: "Tags" });
        expect(nav).toBeVisible();
        expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("href", "/profile/demo");
        expect(screen.getByRole("link", { name: "All" })).not.toHaveAttribute("aria-current");
        const testing = screen.getByRole("link", { name: /^testing/ });
        expect(testing).toHaveAttribute("href", "/profile/demo?query=testing");
        expect(testing).not.toHaveAttribute("aria-current");
        const later = screen.getByRole("link", { name: /^later/ });
        expect(later).toHaveAttribute("href", "/profile/demo");
        expect(later).toHaveAttribute("aria-current", "true");
    });

    test("a tag the search leaves out is struck through, and says a click stops leaving it out", () => {
        render(<TagSidebar username="demo" tags={[{ tag: "later", count: 1 }]} query="-later" />);
        const later = screen.getByRole("link", { name: /^later/ });
        expect(later).toHaveAttribute("data-excluded", "");
        expect(later).toHaveClass("line-through");
        expect(later).toHaveAttribute("title", "Without later: click to stop leaving it out");
        expect(later).toHaveAttribute("href", "/profile/demo");
    });

    test("in the phone's chip row, the active tag is scrolled into sight", () => {
        const scrolledTo = jest.fn();
        const proto = HTMLUListElement.prototype;
        // set on the list's prototype here, deleted after so Element's own show through again
        const overridden = ["scrollWidth", "clientWidth", "scrollLeft"];
        Object.defineProperty(proto, "scrollWidth", { configurable: true, get: () => 600 });
        Object.defineProperty(proto, "clientWidth", { configurable: true, get: () => 300 });
        Object.defineProperty(proto, "scrollLeft", {
            configurable: true,
            get: () => 0,
            set: scrolledTo,
        });
        try {
            render(
                <TagSidebar username="demo" tags={[{ tag: "later", count: 1 }]} query="later" />,
            );
            expect(scrolledTo).toHaveBeenCalledWith(-16);
        } finally {
            for (const name of overridden) {
                Reflect.deleteProperty(proto, name);
            }
        }
    });

    test("All is active when there is no query", () => {
        render(<TagSidebar username="demo" tags={[{ tag: "testing", count: 3 }]} query={null} />);
        expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "true");
    });
});

describe("TagSidebar with more tags than it lists", () => {
    // most used first: tag-01, tag-02, …, then "start" and "art", used least
    const numbered = Array.from({ length: TOP_TAGS + 3 }, (_, i) => ({
        tag: `tag-${String(i + 1).padStart(2, "0")}`,
        count: 100 - i,
    }));
    const tags = [...numbered, { tag: "start", count: 2 }, { tag: "art", count: 1 }];
    const names = () =>
        screen
            .getAllByRole("link")
            .map((link) => link.querySelector(".tag-name")?.textContent)
            .filter(Boolean);
    const filter = () => screen.getByRole("searchbox", { name: "Filter tags" });

    test("lists the most used, and the rest on request", async () => {
        render(<TagSidebar username="demo" tags={tags} query={null} />);
        expect(names()).toEqual(numbered.slice(0, TOP_TAGS).map((t) => t.tag));
        await userEvent.click(screen.getByRole("button", { name: "Show 5 more" }));
        expect(names()).toHaveLength(tags.length);
        await userEvent.click(screen.getByRole("button", { name: "Show fewer" }));
        expect(names()).toHaveLength(TOP_TAGS);
    });

    test("typing finds any tag: names starting with it first, then ones containing it", async () => {
        render(<TagSidebar username="demo" tags={tags} query={null} />);
        await userEvent.type(filter(), " #ART");
        expect(names()).toEqual(["art", "start"]);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
        await userEvent.clear(filter());
        expect(names()).toHaveLength(TOP_TAGS);
    });

    test("says when no tag matches", async () => {
        render(<TagSidebar username="demo" tags={tags} query={null} />);
        await userEvent.type(filter(), "nothing");
        expect(names()).toEqual([]);
        expect(screen.getByRole("status")).toHaveTextContent("No tag has “nothing” in it");
    });

    test("a tag in the search is listed however little it's used", () => {
        render(<TagSidebar username="demo" tags={tags} query="art -start" />);
        expect(names()).toEqual([...numbered.slice(0, TOP_TAGS).map((t) => t.tag), "start", "art"]);
        expect(screen.getByRole("button", { name: "Show 3 more" })).toBeVisible();
    });

    test("a new search, or another profile, starts from the most used again", async () => {
        const { rerender } = render(<TagSidebar username="demo" tags={tags} query={null} />);
        await userEvent.type(filter(), "art");
        rerender(<TagSidebar username="demo" tags={tags} query="art" />);
        expect(filter()).toHaveValue("");
        expect(names()).toHaveLength(TOP_TAGS + 1);
        await userEvent.type(filter(), "art");
        rerender(<TagSidebar username="other" tags={tags} query="art" />);
        expect(filter()).toHaveValue("");
    });

    test("with few enough tags to list them all, there's nothing to filter", () => {
        render(<TagSidebar username="demo" tags={numbered.slice(0, TOP_TAGS)} query={null} />);
        expect(names()).toHaveLength(TOP_TAGS);
        expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });
});
