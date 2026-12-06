import TackItem, { formatTackDate } from "./tack-item";
import type { Tack } from "../pages/api/tack/types";
import { act, fireEvent, render } from "@testing-library/react";
import api from "../pages/api/client";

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
        fireEvent.click(rendered.getByRole("button", { name: "More actions" }));
        const editButton = rendered.getByRole("button", { name: /edit/ });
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
        fireEvent.click(rendered.getByRole("button", { name: "More actions" }));
        const editButton = rendered.getByRole("button", { name: /edit/ });
        fireEvent.click(editButton);
        const input = await rendered.findByPlaceholderText("tags");

        await act(async () => {
            fireEvent.keyDown(input, { key: "Enter", code: "Enter", charCode: 13 });
        });
        expect(spyEditMyTag).toHaveBeenCalledWith("", "thisistheinputbox");
    });

    test("tags show without # in their text, and edit and delete are in the actions menu", async () => {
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
        expect(rendered.queryByRole("button", { name: "delete" })).toBeNull();
        fireEvent.click(rendered.getByRole("button", { name: "More actions" }));
        expect(rendered.getByRole("button", { name: "delete" })).toBeVisible();
        expect(rendered.getByRole("button", { name: "edit tags" })).toBeVisible();
    });

    test("without canEdit (someone else's tack) there is no actions menu", async () => {
        const tack: Tack = {
            url: "https://example.invalid/",
            userId: "",
            id: "",
            tags: ["testing"],
            created_at: new Date(),
            title: "A title",
        };
        const rendered = render(<TackItem tack={tack} />);
        expect(rendered.queryByRole("button", { name: "More actions" })).toBeNull();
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
});

export {};
