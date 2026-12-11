import { act, fireEvent, render } from "@testing-library/react";
import api from "../lib/client/api";
import TagTile from "./tag-tile";

describe("TagTile", () => {
    const renderTile = (onRenamed = jest.fn()) => {
        const rendered = render(
            <ul>
                <TagTile
                    tag="gitflow"
                    count={2}
                    username="me"
                    otherTags={new Set(["git-flow"])}
                    onRenamed={onRenamed}
                />
            </ul>,
        );
        fireEvent.click(rendered.getByRole("button", { name: "Rename gitflow" }));
        const field = rendered.getByRole("textbox", { name: "New name for gitflow" });
        return { rendered, field, onRenamed };
    };

    afterEach(() => jest.restoreAllMocks());

    test("links to your tacks with the tag", () => {
        const rendered = render(
            <ul>
                <TagTile
                    tag="gitflow"
                    count={2}
                    username="me"
                    otherTags={new Set()}
                    onRenamed={jest.fn()}
                />
            </ul>,
        );
        expect(rendered.getByRole("link")).toHaveAttribute("href", "/profile/me?query=gitflow");
    });

    test("renaming starts from the name, and can't keep it", () => {
        const { rendered, field } = renderTile();
        expect(field).toHaveValue("gitflow");
        expect(rendered.getByRole("button", { name: "Rename" })).toBeDisabled();
    });

    test("a name you have already merges", () => {
        const { rendered, field } = renderTile();
        fireEvent.change(field, { target: { value: "#Git-Flow" } });
        expect(rendered.getByRole("button", { name: "Merge into git-flow" })).toBeEnabled();
        expect(rendered.getByText(/its tacks and these join as one tag/)).toBeVisible();
    });

    test("Enter on the same name, or on a name that isn't a tag, renames nothing", () => {
        jest.spyOn(api, "renameMyTag");
        const { rendered, field } = renderTile();
        fireEvent.submit(field);
        fireEvent.change(field, { target: { value: "git flow" } });
        fireEvent.submit(field);
        expect(api.renameMyTag).not.toHaveBeenCalled();
        expect(rendered.getByRole("textbox", { name: "New name for gitflow" })).toBeVisible();
    });

    test("a name with a space says why it isn't taken", () => {
        const { rendered, field } = renderTile();
        fireEvent.change(field, { target: { value: "git flow" } });
        expect(rendered.getByRole("button", { name: "Rename" })).toBeDisabled();
        expect(rendered.getByText("A tag is one word, without spaces")).toBeVisible();
    });

    test("saving renames through the api, then refreshes", async () => {
        jest.spyOn(api, "renameMyTag").mockResolvedValue({ to: "flow", tacks: 2 });
        const { rendered, field, onRenamed } = renderTile();
        fireEvent.change(field, { target: { value: "flow" } });
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Rename" }));
        });
        expect(api.renameMyTag).toHaveBeenCalledWith("gitflow", "flow");
        expect(onRenamed).toHaveBeenCalled();
        expect(rendered.queryByRole("textbox")).toBeNull();
    });

    test("a refused rename shows the reason and stays open", async () => {
        jest.spyOn(api, "renameMyTag").mockRejectedValue(new Error("that's its name already"));
        const { rendered, field, onRenamed } = renderTile();
        fireEvent.change(field, { target: { value: "flow" } });
        await act(async () => {
            fireEvent.submit(field);
        });
        expect(rendered.getByText("that's its name already")).toBeVisible();
        expect(onRenamed).not.toHaveBeenCalled();
    });

    test("Escape and Cancel leave the name as it was", () => {
        const { rendered, field } = renderTile();
        fireEvent.change(field, { target: { value: "flow" } });
        fireEvent.keyDown(field, { key: "Escape" });
        expect(rendered.queryByRole("textbox")).toBeNull();
        fireEvent.click(rendered.getByRole("button", { name: "Rename gitflow" }));
        expect(rendered.getByRole("textbox", { name: "New name for gitflow" })).toHaveValue(
            "gitflow",
        );
        fireEvent.click(rendered.getByRole("button", { name: "Cancel" }));
        expect(rendered.queryByRole("textbox")).toBeNull();
    });
});
