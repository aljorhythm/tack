import { act, fireEvent, render } from "@testing-library/react";
import api from "../lib/client/api";
import TelegramConnection from "./telegram-connection";

const press = async (button: HTMLElement) => {
    await act(async () => {
        fireEvent.click(button);
    });
};

describe("TelegramConnection", () => {
    beforeEach(() => jest.spyOn(api, "disconnectTelegram").mockResolvedValue(undefined));
    afterEach(() => jest.restoreAllMocks());

    test("connects by opening the bot with your link", async () => {
        jest.spyOn(api, "telegramLink").mockResolvedValue("#telegram");
        const rendered = render(<TelegramConnection name={null} />);
        await press(rendered.getByRole("button", { name: "Connect Telegram" }));
        // jsdom only follows a link within the page
        await new Promise((done) => setTimeout(done));
        expect(window.location.hash).toBe("#telegram");
    });

    test("says which Telegram is connected, and disconnects it", async () => {
        const rendered = render(<TelegramConnection name="@ana_t" />);
        expect(rendered.getByText("Connected as @ana_t")).toBeVisible();
        await press(rendered.getByRole("button", { name: "Disconnect" }));
        expect(api.disconnectTelegram).toHaveBeenCalledTimes(1);
        expect(rendered.getByRole("button", { name: "Connect Telegram" })).toBeVisible();
    });

    test("says why it couldn't", async () => {
        jest.spyOn(api, "telegramLink").mockRejectedValue(new Error("not logged in"));
        const rendered = render(<TelegramConnection name={null} />);
        await press(rendered.getByRole("button", { name: "Connect Telegram" }));
        expect(rendered.getByRole("alert")).toHaveTextContent("not logged in");
    });
});
