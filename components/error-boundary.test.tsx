import { render, screen } from "@testing-library/react";
import { PageErrorBoundary } from "./error-boundary";

function Breaks({ what }: { what: unknown }): React.ReactElement {
    throw what;
}

describe("PageErrorBoundary", () => {
    // React logs every caught render error; the tests expect them
    beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => {}));
    afterEach(() => jest.restoreAllMocks());

    test("shows the page when it draws", () => {
        render(<PageErrorBoundary retry="/explore">the page</PageErrorBoundary>);
        expect(screen.getByText("the page")).toBeVisible();
        expect(screen.queryByRole("alert")).toBeNull();
    });

    test("says what failed instead of a blank page", () => {
        render(
            <PageErrorBoundary retry="/explore">
                <Breaks what={new Error("tags broke")} />
            </PageErrorBoundary>,
        );
        expect(screen.getByRole("alert")).toHaveTextContent("Couldn't show this page: tags broke");
    });

    test("says what was thrown when it isn't an Error", () => {
        render(
            <PageErrorBoundary retry="/explore">
                <Breaks what="not an Error" />
            </PageErrorBoundary>,
        );
        expect(screen.getByRole("alert")).toHaveTextContent(
            "Couldn't show this page: not an Error",
        );
    });

    test("another page draws again; the same page keeps the message", () => {
        const page = (path: string, child: React.ReactNode) => (
            <PageErrorBoundary retry={path}>{child}</PageErrorBoundary>
        );
        const { rerender } = render(page("/explore", <Breaks what="broke" />));
        rerender(page("/explore", "the page"));
        expect(screen.getByRole("alert")).toBeVisible();
        rerender(page("/aljorhythm", "another page"));
        expect(screen.getByText("another page")).toBeVisible();
        expect(screen.queryByRole("alert")).toBeNull();
    });
});
