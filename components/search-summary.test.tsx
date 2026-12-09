import { fireEvent, render } from "@testing-library/react";
import SearchSummary from "./search-summary";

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
});
