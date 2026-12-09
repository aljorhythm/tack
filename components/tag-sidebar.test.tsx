import { render, screen } from "@testing-library/react";
import TagSidebar, { sidebarTags } from "./tag-sidebar";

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
        ]);
    });

    test("clicking the only active tag clears the query", () => {
        expect(sidebarTags([{ tag: "testing", count: 3 }], "testing")[0].query).toBeNull();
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

    test("All is active when there is no query", () => {
        render(<TagSidebar username="demo" tags={[{ tag: "testing", count: 3 }]} query={null} />);
        expect(screen.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "true");
    });
});
