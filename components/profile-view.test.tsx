import { fireEvent, render } from "@testing-library/react";
import ProfileView from "./profile-view";

const mockPush = jest.fn();
jest.mock("next/router", () => ({ useRouter: () => ({ push: mockPush, query: {} }) }));

const tack = {
    id: "1",
    userId: "u",
    url: "https://example.com/a",
    title: "A page",
    tags: ["a"],
    created_at: new Date("2026-12-01T00:00:00.000Z"),
};

const renderView = (query: string | null, total = 2) =>
    render(
        <ProfileView
            username="me"
            tacks={[tack]}
            query={query}
            tags={[{ tag: "a", count: 1 }]}
            total={total}
            canEdit={false}
            canReadText={false}
        />,
    );
const summary = (container: HTMLElement) => container.querySelector(".profile-summary");

describe("ProfileView", () => {
    beforeEach(() => jest.clearAllMocks());

    test("without a query: how many tacks there are", () => {
        expect(summary(renderView(null).container)).toHaveTextContent(/^2 tacks$/);
        expect(summary(renderView(null, 1).container)).toHaveTextContent(/^1 tack$/);
    });

    test("an empty query: how many are shown, and no search", () => {
        expect(summary(renderView("").container)).toHaveTextContent(/^showing 1 of 2$/);
    });

    test("copying takes the titles and urls shown", () => {
        const writeText = jest.fn();
        Object.assign(navigator, { clipboard: { writeText } });
        fireEvent.click(renderView(null).getByRole("button", { name: "copy titles and urls" }));
        expect(writeText).toHaveBeenCalledWith("A page\nhttps://example.com/a");
    });

    test("a tack's tag searches for it", () => {
        const { container } = renderView(null);
        fireEvent.click(container.querySelector(".tack .tag")!);
        expect(mockPush).toHaveBeenCalledWith({
            pathname: "/profile/me",
            query: { query: "a" },
        });
    });

    test("taking a tag out of the search leaves the others; the last one shows everything", () => {
        const both = renderView("a b");
        fireEvent.click(both.getByRole("button", { name: /remove.*\bb\b/i }));
        expect(mockPush).toHaveBeenLastCalledWith({
            pathname: "/profile/me",
            query: { query: "a" },
        });
        both.unmount();

        fireEvent.click(renderView("a").getByRole("button", { name: /remove/i }));
        expect(mockPush).toHaveBeenLastCalledWith({ pathname: "/profile/me" });
    });

    test("a query the boxes can't hold shows as text, with a way back", () => {
        const rendered = renderView("(a b) | (c d)");
        expect(summary(rendered.container)).toHaveTextContent("a b | c d");
        expect(rendered.getByRole("link", { name: "Clear" })).toHaveAttribute(
            "href",
            "/profile/me",
        );
    });
});
