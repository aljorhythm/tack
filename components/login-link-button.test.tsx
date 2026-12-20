import { act, fireEvent, render, waitFor } from "@testing-library/react";
import api from "../lib/client/api";
import LoginLinkButton from "./login-link-button";
import { elementOf } from "../test-helpers/testing-library";

jest.mock("qrcode", () => ({
    toDataURL: jest.fn(async (text: string) => `data:image/png;base64,qr-of-${text.length}`),
}));

describe("LoginLinkButton", () => {
    const url = "http://localhost/login/link?code=abc";

    beforeEach(() => {
        jest.spyOn(api, "createLoginLink").mockResolvedValue({
            url,
            expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        });
    });

    afterEach(() => jest.restoreAllMocks());

    test("makes a link only when opened, and shows it with a QR code and its expiry", async () => {
        const rendered = render(<LoginLinkButton />);
        expect(api.createLoginLink).not.toHaveBeenCalled();

        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });

        expect(api.createLoginLink).toHaveBeenCalledTimes(1);
        expect(rendered.getByRole("textbox", { name: "Login link" })).toHaveValue(url);
        expect(rendered.getByRole("img", { name: /QR code/ })).toHaveAttribute(
            "src",
            `data:image/png;base64,qr-of-${url.length}`,
        );
        expect(rendered.getByText(/works once and expires in 10 minutes/i)).toBeVisible();
    });

    test("copy puts the link on the clipboard", async () => {
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.assign(navigator, { clipboard: { writeText } });
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });

        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Copy link" }));
        });
        expect(writeText).toHaveBeenCalledWith(url);
        expect(rendered.getByRole("button", { name: "Copied" })).toBeVisible();
    });

    test("when no link can be made, says so", async () => {
        jest.spyOn(api, "createLoginLink").mockResolvedValue(null);
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });
        expect(await rendered.findByText("Couldn't make a link. Try again.")).toBeVisible();
        expect(rendered.queryByRole("textbox", { name: "Login link" })).toBeNull();
    });

    test("clicking the link selects it, for copying by hand", async () => {
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });
        const link = elementOf(
            HTMLInputElement,
            rendered.getByRole("textbox", { name: "Login link" }),
        );
        fireEvent.focus(link);
        expect([link.selectionStart, link.selectionEnd]).toEqual([0, url.length]);
    });

    test("the button and Escape close the panel too", async () => {
        const rendered = render(<LoginLinkButton />);
        const button = rendered.getByRole("button", { name: "Log in on another device" });
        await act(async () => {
            fireEvent.click(button);
        });
        await rendered.findByRole("textbox", { name: "Login link" });
        fireEvent.click(button);
        await waitFor(() => expect(rendered.queryByRole("dialog")).toBeNull());
        expect(button).toHaveAttribute("aria-expanded", "false");

        await act(async () => {
            fireEvent.click(button);
        });
        fireEvent.keyDown(await rendered.findByRole("dialog"), { key: "Escape" });
        await waitFor(() => expect(rendered.queryByRole("dialog")).toBeNull());
    });

    test("other keys leave the panel open", async () => {
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });
        fireEvent.keyDown(rendered.getByRole("dialog"), { key: "Enter" });
        expect(rendered.getByRole("dialog")).toBeVisible();
    });

    test("close hides the panel", async () => {
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });
        fireEvent.click(rendered.getByRole("button", { name: "Close" }));
        expect(rendered.queryByRole("textbox", { name: "Login link" })).toBeNull();
    });
});
