import { render } from "@testing-library/react";
import TacksList from "./tacks-list";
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
        const rendered = render(<TacksList tacks={undefined as unknown as Tack[]} />);
        expect(rendered.container).toBeEmptyDOMElement();
    });
});
