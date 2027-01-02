import TackItem, { formatTackDate } from "./tack-item";
import type { Tack } from "../lib/tacks/tack";
import { act, fireEvent, render, within } from "@testing-library/react";
import api from "../lib/client/api";
import { GlobalToast } from "./toast";
import { present } from "../test-helpers/present";

describe("formatTackDate()", () => {
    test("shows day, short month and year, with the exact time for the tooltip", () => {
        expect(formatTackDate(new Date("2026-11-28T09:15:00.000Z"), "UTC")).toEqual({
            date: "28 Nov 2026",
            full: "28 Nov 2026, 09:15",
        });
    });

    test("uses the given time zone for the day", () => {
        // 23:30 UTC on 27 Nov is already 28 Nov in Singapore (UTC+8)
        expect(formatTackDate(new Date("2026-11-27T23:30:00.000Z"), "Asia/Singapore").date).toBe(
            "28 Nov 2026",
        );
    });
});

describe("tack item", () => {
    beforeEach(() => {
        jest.resetAllMocks();
    });

    test("displayed url should be shortened", async () => {
        const url = "https://www.whatever.com?abc=123&bcd=234";
        const tack: Tack = {
            url,
            userId: "",
            id: "",
            tags: [],
            created_at: new Date(),
            title: null,
        };
        const rendered = render(<TackItem tack={tack} />);
        const element = await rendered.findByText("https://www.whatever.com");
        expect(element).not.toBeNull();
        expect(element).toHaveAttribute("href", url);
    });

    test("shows the tack's new tags when the page passes it again with more", () => {
        const tack: Tack = {
            url: "https://example.com",
            userId: "",
            id: "1",
            tags: ["first"],
            created_at: new Date(),
            title: null,
        };
        const rendered = render(<TackItem tack={tack} />);
        rendered.rerender(<TackItem tack={{ ...tack, tags: ["first", "second"] }} />);
        expect(rendered.container.querySelectorAll(".tag")).toHaveLength(2);
    });

    test("edit tags input should be focused after pressing edit", async () => {
        const tack: Tack = {
            url: "",
            userId: "",
            id: "",
            tags: ["thisistheinputbox"],
            created_at: new Date(),
            title: null,
        };
        const rendered = render(<TackItem tack={tack} canEdit />);
        const editButton = rendered.getByRole("button", { name: "Edit tags" });
        fireEvent.click(editButton);
        // the tags show as pills, with the cursor after them
        const pills = rendered.container.querySelectorAll(".edit-tags .tag-pill");
        expect(Array.from(pills).map((p) => p.textContent)).toEqual(["thisistheinputbox"]);
        expect(await rendered.findByPlaceholderText("tags")).toHaveFocus();
    });

    test("edit tags input should submit on enter", async () => {
        const spyEditMyTag = jest.spyOn(api, "editMyTack").mockReturnValue(Promise.resolve(true));
        const tack: Tack = {
            url: "",
            userId: "",
            id: "",
            tags: ["thisistheinputbox"],
            created_at: new Date(),
            title: null,
        };
        jest.spyOn(api, "getMyTack").mockReturnValue(Promise.resolve(tack));

        const rendered = render(<TackItem tack={tack} canEdit />);
        const editButton = rendered.getByRole("button", { name: "Edit tags" });
        fireEvent.click(editButton);
        const input = await rendered.findByPlaceholderText("tags");

        await act(async () => {
            fireEvent.keyDown(input, { key: "Enter", code: "Enter", charCode: 13 });
        });
        expect(spyEditMyTag).toHaveBeenCalledWith("", "thisistheinputbox");

        // the save button does the same
        fireEvent.click(rendered.getByRole("button", { name: "Edit tags" }));
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "save" }));
        });
        expect(spyEditMyTag).toHaveBeenCalledTimes(2);
    });

    test.each(["Escape", "the cancel button"])(
        "%s leaves editing without saving, and goes back to the edit button",
        async (how) => {
            const edit = jest.spyOn(api, "editMyTack");
            const tack: Tack = {
                url: "https://example.com",
                userId: "",
                id: "t1",
                tags: ["one"],
                created_at: new Date(),
                title: null,
            };
            const rendered = render(<TackItem tack={tack} canEdit />);
            fireEvent.click(rendered.getByRole("button", { name: "Edit tags" }));
            fireEvent.click(rendered.getByRole("button", { name: "Remove tag one" }));
            const input = await rendered.findByPlaceholderText("tags");
            fireEvent.change(input, { target: { value: "half" } });
            expect(present(rendered.container.querySelector("[aria-label=Delete]")).parentElement)
                // the bin isn't beside the field
                .toHaveClass("hidden");

            if (how === "Escape") {
                fireEvent.keyDown(input, { key: "Escape" });
            } else {
                fireEvent.click(rendered.getByRole("button", { name: "cancel" }));
            }
            expect(edit).not.toHaveBeenCalled();
            expect(rendered.getByRole("button", { name: "one" })).toBeVisible();
            const button = rendered.getByRole("button", { name: "Edit tags" });
            expect(button).toHaveFocus();

            // editing again starts from the saved tags
            fireEvent.click(button);
            const pills = rendered.container.querySelectorAll(".edit-tags .tag-pill");
            expect(Array.from(pills).map((pill) => pill.textContent)).toEqual(["one"]);
            expect(rendered.getByPlaceholderText("tags")).toHaveValue("");
        },
    );

    test("tags show without # in their text, and edit and delete show without a menu", async () => {
        const tack: Tack = {
            url: "https://example.invalid/",
            userId: "",
            id: "",
            tags: ["testing", "architecture"],
            created_at: new Date(),
            title: "A title",
        };
        const rendered = render(<TackItem tack={tack} canEdit />);
        const tags = rendered.container.querySelectorAll(".tag");
        expect(Array.from(tags).map((t) => t.textContent)).toEqual(["architecture", "testing"]);
        expect(rendered.getByRole("button", { name: "Delete" })).toBeVisible();
        expect(rendered.getByRole("button", { name: "Edit tags" })).toBeVisible();
    });

    test("without canEdit (someone else's tack) there is no edit or delete", async () => {
        const tack: Tack = {
            url: "https://example.invalid/",
            userId: "",
            id: "",
            tags: ["testing"],
            created_at: new Date(),
            title: "A title",
        };
        const rendered = render(<TackItem tack={tack} />);
        expect(rendered.queryByRole("button", { name: "Edit tags" })).toBeNull();
        expect(rendered.queryByRole("button", { name: "Delete" })).toBeNull();
        expect(rendered.getByRole("button", { name: "Preview site" })).toBeVisible();
    });

    test("read text only for a signed-in viewer (the text endpoint needs a login)", async () => {
        const tack: Tack = {
            url: "https://example.invalid/",
            userId: "",
            id: "",
            tags: ["testing"],
            created_at: new Date(),
            title: "A title",
        };
        const visitor = render(<TackItem tack={tack} />);
        expect(visitor.queryByRole("button", { name: "Read text" })).toBeNull();
        visitor.unmount();

        const signedIn = render(<TackItem tack={tack} canReadText />);
        expect(signedIn.getByRole("button", { name: "Read text" })).toBeVisible();
    });

    test("delete deletes the tack and leaves an undo in its place, which puts it back as it was", async () => {
        jest.spyOn(api, "deleteMyTack").mockResolvedValue(true);
        jest.spyOn(api, "importTacks").mockResolvedValue({ imported: 1, skipped: 0 });
        const tack: Tack = {
            url: "https://example.com/gone",
            userId: "",
            id: "t9",
            tags: ["x"],
            created_at: new Date("2026-11-28T09:15:00.000Z"),
            title: "Going",
        };
        const onDelete = jest.fn();
        const onRestore = jest.fn();
        const rendered = render(
            <TackItem tack={tack} canEdit onDelete={onDelete} onRestore={onRestore} />,
        );
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Delete" }));
        });
        expect(api.deleteMyTack).toHaveBeenCalledWith("t9");
        expect(onDelete).toHaveBeenCalledWith(tack);
        expect(rendered.getByText("Deleted Going")).toBeVisible();
        expect(rendered.queryByRole("link")).toBeNull();
        const undo = rendered.getByRole("button", { name: "Undo deleting Going" });
        // the bin that was pressed is gone: the keyboard goes on from here
        expect(undo).toHaveFocus();

        await act(async () => {
            fireEvent.click(undo);
        });
        expect(api.importTacks).toHaveBeenCalledWith({
            version: 1,
            tacks: [
                {
                    url: "https://example.com/gone",
                    tags: ["x"],
                    title: "Going",
                    created_at: "2026-11-28T09:15:00.000Z",
                },
            ],
        });
        expect(onRestore).toHaveBeenCalledWith(tack);
        expect(undo).toBeDisabled();
    });

    test("there is nothing to undo until it's deleted; a tack with no title goes by its url", async () => {
        let deleted: (done: boolean) => void = () => {};
        jest.spyOn(api, "deleteMyTack").mockReturnValue(new Promise((r) => (deleted = r)));
        const tack: Tack = {
            url: "https://example.com/gone?utm=1",
            userId: "",
            id: "t9",
            tags: [],
            created_at: new Date(),
            title: null,
        };
        const rendered = render(<TackItem tack={tack} canEdit />);
        fireEvent.click(rendered.getByRole("button", { name: "Delete" }));
        expect(rendered.getByText("Deleting https://example.com/gone")).toBeVisible();
        expect(rendered.queryByRole("button")).toBeNull();
        await act(async () => deleted(true));
        expect(rendered.getByText("Deleted https://example.com/gone")).toBeVisible();
    });

    describe("when the server refuses", () => {
        const tack: Tack = {
            url: "https://example.com/kept",
            userId: "",
            id: "t9",
            tags: ["one"],
            created_at: new Date(),
            title: "Kept",
        };
        const renderTack = () =>
            render(
                <>
                    <TackItem tack={tack} canEdit />
                    <GlobalToast />
                </>,
            );

        test("a tack that isn't deleted comes back, and says why", async () => {
            jest.spyOn(api, "deleteMyTack").mockRejectedValue(new Error("not logged in"));
            const rendered = renderTack();
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "Delete" }));
            });
            expect(rendered.getByText("Kept")).toBeVisible();
            expect(rendered.getByRole("status")).toHaveTextContent(
                "Couldn't delete it: not logged in",
            );
        });

        test("an undo that fails says why, and can be tried again", async () => {
            jest.spyOn(api, "deleteMyTack").mockResolvedValue(true);
            jest.spyOn(api, "importTacks").mockRejectedValue(new Error("not logged in"));
            const rendered = renderTack();
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "Delete" }));
            });
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: /^Undo/ }));
            });
            expect(rendered.getByRole("status")).toHaveTextContent(
                "Couldn't undo it: not logged in",
            );
            expect(rendered.getByRole("button", { name: /^Undo/ })).toBeEnabled();
        });

        test("tags that aren't saved stay in the field, a half-typed one too, and it says why", async () => {
            jest.spyOn(api, "editMyTack").mockRejectedValue(new Error("not logged in"));
            const rendered = renderTack();
            fireEvent.click(rendered.getByRole("button", { name: "Edit tags" }));
            const input = await rendered.findByPlaceholderText("tags");
            fireEvent.change(input, { target: { value: "two" } });
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "save" }));
            });
            const pills = rendered.container.querySelectorAll(".edit-tags .tag-pill");
            expect(Array.from(pills).map((pill) => pill.textContent)).toEqual(["one", "two"]);
            expect(rendered.getByRole("status")).toHaveTextContent(
                "Couldn't save the tags: not logged in",
            );
        });
    });

    test("clicking a tag tells the page, when it listens", () => {
        const tack: Tack = {
            url: "https://example.com",
            userId: "",
            id: "1",
            tags: ["reading"],
            created_at: new Date(),
            title: null,
        };
        const tagOnClick = jest.fn();
        const listening = render(<TackItem tack={tack} tagOnClick={tagOnClick} />);
        fireEvent.click(listening.getByRole("button", { name: "reading" }));
        expect(tagOnClick).toHaveBeenCalledWith("reading");
        listening.unmount();

        const notListening = render(<TackItem tack={tack} />);
        fireEvent.click(notListening.getByRole("button", { name: "reading" }));
        expect(notListening.getByRole("button", { name: "reading" })).toBeVisible();
    });

    describe("panels under a row", () => {
        const tack: Tack = {
            url: "https://example.invalid/some/page?x=1",
            userId: "",
            id: "t1",
            tags: [],
            created_at: new Date(),
            title: "A title",
        };

        test("read text says it's reading, then shows the text, with its paragraphs", async () => {
            let resolve: (text: string | null) => void = () => {};
            jest.spyOn(api, "getTackText").mockReturnValue(new Promise((r) => (resolve = r)));
            const rendered = render(<TackItem tack={tack} canReadText />);
            fireEvent.click(rendered.getByRole("button", { name: "Read text" }));
            expect(rendered.getByText("Reading the page…")).toBeVisible();

            await act(async () => resolve("First paragraph.\n\nSecond paragraph."));
            const text = present(rendered.container.querySelector(".url-to-text"));
            expect(text.textContent).toBe("First paragraph.\n\nSecond paragraph.");
            expect(text).toHaveClass("whitespace-pre-line");
            expect(rendered.queryByText("Reading the page…")).toBeNull();
        });

        test("read text says so when no text could be read", async () => {
            jest.spyOn(api, "getTackText").mockResolvedValue(null);
            const rendered = render(<TackItem tack={tack} canReadText />);
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "Read text" }));
            });
            expect(rendered.getByText("No text could be read from this page.")).toBeVisible();
        });

        test("each panel has the site's host, open in new tab, and close", async () => {
            jest.spyOn(api, "getTackText").mockResolvedValue("Some text");
            const rendered = render(<TackItem tack={tack} canReadText />);

            fireEvent.click(rendered.getByRole("button", { name: "Preview site" }));
            const preview = rendered.getByRole("region", { name: "Preview" });
            expect(preview).toHaveTextContent("example.invalid");
            const open = within(preview).getByRole("link", { name: "Open in new tab" });
            expect(open).toHaveAttribute("href", tack.url);
            expect(open).toHaveAttribute("target", "_blank");
            fireEvent.click(within(preview).getByRole("button", { name: "Close preview" }));
            expect(rendered.queryByRole("region", { name: "Preview" })).toBeNull();
            expect(rendered.container.querySelector("iframe")).toBeNull();

            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "Read text" }));
            });
            const text = rendered.getByRole("region", { name: "Text" });
            expect(text).toHaveTextContent("example.invalid");
            fireEvent.click(within(text).getByRole("button", { name: "Close text" }));
            expect(rendered.queryByRole("region", { name: "Text" })).toBeNull();
        });

        test("the text is read once: closing and opening it again doesn't fetch it again", async () => {
            jest.spyOn(api, "getTackText").mockResolvedValue("Some text");
            const rendered = render(<TackItem tack={tack} canReadText />);
            const read = rendered.getByRole("button", { name: "Read text" });
            await act(async () => {
                fireEvent.click(read);
            });
            fireEvent.click(read);
            expect(rendered.queryByRole("region", { name: "Text" })).toBeNull();
            await act(async () => {
                fireEvent.click(read);
            });
            expect(rendered.getByRole("region", { name: "Text" })).toHaveTextContent("Some text");
            expect(api.getTackText).toHaveBeenCalledTimes(1);
        });

        test("read text says no text could be read when reading fails", async () => {
            jest.spyOn(api, "getTackText").mockRejectedValue(new Error("offline"));
            const rendered = render(<TackItem tack={tack} canReadText />);
            await act(async () => {
                fireEvent.click(rendered.getByRole("button", { name: "Read text" }));
            });
            expect(rendered.getByText("No text could be read from this page.")).toBeVisible();
        });

        test("a url that isn't a valid url still shows, as it was saved", () => {
            const odd = { ...tack, url: "not a url" };
            const rendered = render(<TackItem tack={odd} />);
            expect(rendered.getByRole("link", { name: "not a url" })).toHaveAttribute(
                "href",
                "not a url",
            );
            fireEvent.click(rendered.getByRole("button", { name: "Preview site" }));
            expect(rendered.getByRole("region", { name: "Preview" })).toHaveTextContent(
                "not a url",
            );
        });

        test("the preview is sandboxed: a framed site can't navigate tack's tab", () => {
            const rendered = render(<TackItem tack={tack} />);
            fireEvent.click(rendered.getByRole("button", { name: "Preview site" }));
            const sandbox = present(
                present(rendered.container.querySelector("iframe")).getAttribute("sandbox"),
            );
            expect(sandbox).toBeTruthy();
            expect(sandbox).not.toContain("allow-top-navigation");
        });
    });
});

export {};
