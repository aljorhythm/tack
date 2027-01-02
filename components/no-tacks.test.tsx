import { render, screen } from "@testing-library/react";
import NoTacks from "./no-tacks";

describe("NoTacks", () => {
    test("a search that found nothing says so, and leads back to every tack", () => {
        render(<NoTacks username="ann" total={30} isOwner />);
        expect(screen.getByRole("status")).toHaveTextContent("No pins match this search.");
        expect(screen.getByRole("link", { name: "Show all 30 pins" })).toHaveAttribute(
            "href",
            "/profile/ann",
        );
    });

    test("with one tack, the way back isn't in the plural", () => {
        render(<NoTacks username="ann" total={1} isOwner={false} />);
        expect(screen.getByRole("link", { name: "Show the 1 pin" })).toBeVisible();
    });

    test("your own empty profile says how to save a first link", () => {
        render(<NoTacks username="ann" total={0} isOwner />);
        expect(screen.getByText("No pins yet")).toBeVisible();
        expect(screen.getByText(/Paste a url into the field at the top/)).toBeVisible();
        expect(screen.getByRole("link", { name: "How pinning works" })).toHaveAttribute(
            "href",
            "/docs#tacking",
        );
    });

    test("someone else's empty profile only says it's empty", () => {
        render(<NoTacks username="ann" total={0} isOwner={false} />);
        expect(screen.getByText("@ann hasn't pinned a link yet.")).toBeVisible();
        expect(screen.queryByRole("link")).toBeNull();
    });
});
