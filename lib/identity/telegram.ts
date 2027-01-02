import { createHash, timingSafeEqual } from "crypto";
import * as z from "zod";
import { hostedAs } from "../shared/hosted-as";

// The Telegram bot: what it's sent, and how someone's Telegram is connected to their account.

export type TelegramAccount = { id: number; name: string };

type Env = Record<string, string | undefined>;

// What Telegram sends with each message, so that we know it's Telegram: made from the bot's token,
// so there's one secret to keep. Null without a token: the bot is off.
export function webhookSecret(env: Env = process.env): string | null {
    const token = env.TELEGRAM_BOT_TOKEN;
    return token ? createHash("sha256").update(token).digest("hex") : null;
}

export function isFromTelegram(sent: unknown, env: Env = process.env): boolean {
    const secret = webhookSecret(env);
    if (!secret || typeof sent !== "string" || sent.length !== secret.length) {
        return false;
    }
    return timingSafeEqual(Buffer.from(sent), Buffer.from(secret));
}

// Production has the real bot; anywhere else has its own.
export function startUrl(code: string, env: Env = process.env): string {
    const bot = hostedAs(env) === "production" ? "tagpin_bot" : "tagpin_preview_bot";
    return `https://t.me/${bot}?start=${code}`;
}

// A message someone sent the bot in their own chat with it.
const MESSAGE = z.object({
    message: z.object({
        chat: z.object({ type: z.literal("private") }),
        from: z.object({
            id: z.number(),
            first_name: z.string(),
            username: z.string().optional(),
        }),
        text: z.string().default(""),
    }),
});

export type TelegramMessage = { from: TelegramAccount; code: string | null };

// Null for what the bot has nothing to say to: a group's message, an edit, someone blocking it.
export function messageOf(update: unknown): TelegramMessage | null {
    const message = MESSAGE.nullable().catch(null).parse(update)?.message;
    if (!message) {
        return null;
    }
    const { id, username, first_name } = message.from;
    return {
        from: { id, name: username ? `@${username}` : first_name },
        code: /^\/start (\S+)$/.exec(message.text)?.[1] ?? null,
    };
}
