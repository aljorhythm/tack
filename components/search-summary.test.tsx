import { fireEvent, render } from "@testing-library/react";
import SearchSummary from "./search-summary";
import { present } from "../test-helpers/present";

describe("SearchSummary", () => {
    const search = { boxes: [["testing"], ["react", "playwright"]], without: ["later"] };

    test("says the search in words, no symbols", () => {
        const rendered = render(<SearchSummary search={search} />);
        expect(rendered.container).toHaveTextContent(
            "testing and (react or playwright), not later",
            { normalizeWhitespace: true },
        );
        expect(rendered.queryByRole("button")).toBeNull();
    });

    test("only without tags", () => {
        const rendered = render(<SearchSummary search={{ boxes: [], without: ["later"] }} />);
        expect(rendered.container).toHaveTextContent("not later", { normalizeWhitespace: true });
    });

    test("with onRemove, each tag has a × that takes it out", () => {
        const onRemove = jest.fn();
        const rendered = render(<SearchSummary search={search} onRemove={onRemove} />);
        fireEvent.click(rendered.getByRole("button", { name: "Remove later from the search" }));
        expect(onRemove).toHaveBeenCalledWith("later");
    });

    test("in the dark navbar, tags and their × are styled for a dark background", () => {
        const rendered = render(<SearchSummary search={search} onRemove={jest.fn()} tone="dark" />);
        const chip = present(rendered.container.querySelector(".summary-tag"));
        expect(chip).toHaveClass("bg-zinc-800");
        expect(rendered.getAllByRole("button")[0]).toHaveClass("hover:text-white");
    });
});
