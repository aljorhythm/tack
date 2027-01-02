/** @jest-environment node */
import { isFromTelegram, messageOf, startUrl, webhookSecret } from "./telegram";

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

describe("isFromTelegram()", () => {
    it("knows a request by the secret, and nothing else", () => {
        expect(isFromTelegram(webhookSecret(on) ?? "", on)).toBe(true);
        expect(isFromTelegram("0".repeat(64), on)).toBe(false);
        expect(isFromTelegram("short", on)).toBe(false);
        expect(isFromTelegram(undefined, on)).toBe(false);
        expect(isFromTelegram("", {})).toBe(false);
    });
});

describe("startUrl()", () => {
    it("opens the bot with the code: the real one only in production", () => {
        const production = { RAILWAY_ENVIRONMENT_NAME: "production" };
        expect(startUrl("a-b_c", production)).toBe("https://t.me/tagpin_bot?start=a-b_c");
        expect(startUrl("a-b_c", {})).toBe("https://t.me/tagpin_preview_bot?start=a-b_c");
    });
});

describe("messageOf()", () => {
    const message = (fields: object) => ({
        update_id: 1,
        message: {
            message_id: 1,
            chat: { id: 7, type: "private" },
            from: { id: 7, is_bot: false, first_name: "Ana", username: "ana_t" },
            text: "/start",
            ...fields,
        },
    });

    it("reads who sent it, and the code that Start sends", () => {
        expect(messageOf(message({ text: "/start a-b_c" }))).toEqual({
            from: { id: 7, name: "@ana_t" },
            code: "a-b_c",
        });
        expect(messageOf(message({}))).toEqual({ from: { id: 7, name: "@ana_t" }, code: null });
        expect(messageOf(message({ text: "hello /start x" }))?.code).toBeNull();
    });

    it("names someone without a Telegram username by their first name", () => {
        const from = { id: 7, first_name: "Ana" };
        expect(messageOf(message({ from }))?.from.name).toBe("Ana");
    });

    it("takes a message without text, like a photo", () => {
        expect(messageOf(message({ text: undefined }))?.code).toBeNull();
    });

    it("is none for a group's message, or anything that isn't a message", () => {
        expect(messageOf(message({ chat: { id: -7, type: "group" } }))).toBeNull();
        expect(messageOf({ update_id: 1, edited_message: {} })).toBeNull();
        expect(messageOf({ update_id: 1, message: { odd: true } })).toBeNull();
        expect(messageOf("nonsense")).toBeNull();
    });
});

it("reads the app's own settings unless given others", () => {
    const { env } = process;
    process.env = { ...env, TELEGRAM_BOT_TOKEN: "1:x" };
    expect(isFromTelegram(webhookSecret())).toBe(true);
    expect(startUrl("c")).toContain("tagpin_preview_bot");
    process.env = env;
});
