import { act, fireEvent, render } from "@testing-library/react";
import api from "../lib/client/api";
import LoginLinkButton from "./login-link-button";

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

    test("close hides the panel", async () => {
        const rendered = render(<LoginLinkButton />);
        await act(async () => {
            fireEvent.click(rendered.getByRole("button", { name: "Log in on another device" }));
        });
        fireEvent.click(rendered.getByRole("button", { name: "Close" }));
        expect(rendered.queryByRole("textbox", { name: "Login link" })).toBeNull();
    });
});
