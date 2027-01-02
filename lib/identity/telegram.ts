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
        // where the text has a url, or words that link to one; counted in UTF-16, as strings are
        entities: z
            .array(
                z.object({
                    type: z.string(),
                    offset: z.number(),
                    length: z.number(),
                    url: z.string().optional(),
                }),
            )
            .default([]),
        forward_origin: z.unknown().optional(),
    }),
});

export type TelegramMessage = {
    from: TelegramAccount;
    code: string | null; // what Start sends
    url: string | null; // the first one
    words: string; // the text without it; none when forwarded: they're someone else's
};

// Null for what the bot has nothing to say to: a group's message, an edit, someone blocking it.
export function messageOf(update: unknown): TelegramMessage | null {
    const message = MESSAGE.nullable().catch(null).parse(update)?.message;
    if (!message) {
        return null;
    }
    const { id, username, first_name } = message.from;
    const { text, entities, forward_origin } = message;
    const link = entities.find(({ type }) => type === "url" || type === "text_link");
    const end = link ? link.offset + link.length : 0;
    const around = link ? [text.slice(0, link.offset), text.slice(end)] : [text];
    return {
        from: { id, name: username ? `@${username}` : first_name },
        code: /^\/start (\S+)$/.exec(text)?.[1] ?? null,
        url: link ? link.url ?? text.slice(link.offset, end) : null,
        words: forward_origin ? "" : around.join(" ").split(/\s+/).filter(Boolean).join(" "),
    };
}
