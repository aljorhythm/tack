import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Demo, { DemoLayout } from "./demo";

const mockPush = jest.fn();
let mockQuery: { query?: string } = {};
jest.mock("next/router", () => ({
    useRouter: () => ({ push: mockPush, query: mockQuery, asPath: "/demo" }),
}));

const demo = (
    <DemoLayout>
        <Demo />
    </DemoLayout>
);

async function renderDemo(query?: string) {
    mockQuery = query === undefined ? {} : { query };
    return await act(async () => render(demo));
}

const rows = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>(".tack")];
const searchField = () => screen.getByRole("textbox", { name: "Search tags or paste a url" });
const summary = (container: HTMLElement) => container.querySelector(".profile-summary")!;

describe("the demo: the tack screens on sample tacks in the page", () => {
    const fetchMock = jest.fn();
    beforeEach(() => {
        jest.clearAllMocks();
        localStorage.clear();
        globalThis.fetch = fetchMock;
    });
    // no test may reach the server, or change who the app thinks is signed in
    afterEach(() => {
        expect(fetchMock).not.toHaveBeenCalled();
        expect(localStorage).toHaveLength(0);
    });

    test("shows sample tacks, says it's a demo, and offers an account", async () => {
        const { container } = await renderDemo();
        expect(rows(container).length).toBeGreaterThan(10);
        expect(summary(container)).toHaveTextContent(`${rows(container).length} tacks`);
        expect(screen.getByText(/gone when you leave or reload/)).toBeVisible();
        expect(screen.getByRole("link", { name: "Sign Up" })).toHaveAttribute("href", "/signup");
        expect(screen.queryByRole("button", { name: "Logout" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Read text" })).toBeNull();
    });

    test("a query shows only the tacks it finds, with their tags", async () => {
        const { container } = await renderDemo("testing -reading");
        const found = rows(container);
        expect(found.length).toBeGreaterThan(0);
        for (const row of found) {
            const tags = [...row.querySelectorAll(".tag")].map((tag) => tag.textContent);
            expect(tags).toContain("testing");
            expect(tags).not.toContain("reading");
        }
        expect(summary(container)).toHaveTextContent(/^showing \d+ of \d+/);
    });

    test("searching and clicking a tag stay in the demo", async () => {
        const user = userEvent.setup();
        const { container } = await renderDemo();
        await user.click(rows(container)[0].querySelector(".tag")!);
        expect(mockPush).toHaveBeenLastCalledWith({
            pathname: "/demo",
            query: { query: expect.any(String) },
        });
        await user.type(searchField(), "testing{Enter}");
        expect(mockPush).toHaveBeenLastCalledWith({
            pathname: "/demo",
            query: { query: "testing" },
        });
    });

    test("a tacked url shows first; its tags can be edited and it can be deleted", async () => {
        const user = userEvent.setup();
        const { container } = await renderDemo();
        const before = rows(container).length;

        await user.click(searchField());
        await user.paste("https://example.com/new first");
        await user.click(screen.getByRole("button", { name: "tack" }));
        expect(rows(container)).toHaveLength(before + 1);
        const added = rows(container)[0];
        expect(added).toHaveTextContent("https://example.com/new");

        await user.click(within(added).getByRole("button", { name: "Edit tags" }));
        await user.type(within(added).getByRole("textbox", { name: "Tags" }), "second{Enter}");
        expect([...added.querySelectorAll(".tag")].map((tag) => tag.textContent)).toEqual([
            "first",
            "second",
        ]);

        await user.click(within(added).getByRole("button", { name: "Delete" }));
        expect(rows(container)).toHaveLength(before);
        expect(summary(container)).toHaveTextContent(`${before} tacks`);
    });
});
