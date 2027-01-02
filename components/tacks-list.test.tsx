import { render } from "@testing-library/react";
import TacksList, { withDeleted } from "./tacks-list";
import type { Tack } from "../lib/tacks/tack";

jest.mock(
    "./tack-item",
    () =>
        function MockTackItem({ tack, canEdit }: { tack: Tack; canEdit: boolean }) {
            return <div>{`${tack.url} ${canEdit ? "editable" : "read-only"}`}</div>;
        },
);

const tack = (id: string): Tack => ({
    id,
    url: `https://example.com/${id}`,
    tags: [],
    title: null,
    created_at: new Date("2026-12-11T00:00:00.000Z"),
    userId: "u",
});

describe("TacksList", () => {
    test("shows each tack, read-only unless it says otherwise", () => {
        const rendered = render(<TacksList tacks={[tack("a"), tack("b")]} />);
        expect(rendered.container.querySelectorAll(".tack")).toHaveLength(2);
        expect(rendered.getByText("https://example.com/a read-only")).toBeVisible();
    });

    test("passes on that you can edit", () => {
        const rendered = render(<TacksList tacks={[tack("a")]} canEdit />);
        expect(rendered.getByText("https://example.com/a editable")).toBeVisible();
    });

    test("no tacks, nothing shown", () => {
        const rendered = render(<TacksList />);
        expect(rendered.container).toBeEmptyDOMElement();
    });
});

describe("withDeleted()", () => {
    const tack = (id: string, day: number) => ({
        id,
        url: `https://example.com/${id}`,
        userId: "u",
        tags: [],
        created_at: new Date(Date.UTC(2026, 0, day)),
        title: id,
    });
    const [newest, middle, oldest] = [tack("newest", 3), tack("middle", 2), tack("oldest", 1)];
    const ids = (tacks: { id: string }[]) => tacks.map(({ id }) => id);

    test("a deleted tack the page no longer has keeps its place, for its undo", () => {
        expect(ids(withDeleted([newest, oldest], [middle]))).toEqual([
            "newest",
            "middle",
            "oldest",
        ]);
    });

    test("one the page still has isn't shown twice", () => {
        expect(ids(withDeleted([newest, middle], [middle]))).toEqual(["newest", "middle"]);
    });
});
