/** @jest-environment node */
import { webhookSecret, webhookSettings } from "./telegram-webhook";

const on = { TELEGRAM_BOT_TOKEN: "1:x" };

describe("webhookSecret()", () => {
    it("is made from the bot's token, in the characters Telegram allows", () => {
        expect(webhookSecret(on)).toMatch(/^[0-9a-f]{64}$/);
        expect(webhookSecret({ TELEGRAM_BOT_TOKEN: "2:y" })).not.toBe(webhookSecret(on));
    });

    it("is none without a token: the bot is off", () => {
        expect(webhookSecret({})).toBeNull();
    });
});

describe("webhookSettings()", () => {
    it("has Telegram post people's messages to the app, with the secret, one at a time", () => {
        expect(webhookSettings("https://tagpin.app", on)).toEqual({
            url: "https://tagpin.app/api/telegram/webhook",
            secret_token: webhookSecret(on),
            allowed_updates: ["message"],
            max_connections: 1,
        });
    });

    it("is none without a token", () => {
        expect(webhookSettings("https://tagpin.app", {})).toBeNull();
    });
});
