import { createHash } from "crypto";

// How Telegram reaches the bot. It imports nothing of ours, so that node runs it as it is too
// (scripts/telegram-webhook.mts).
type Env = Record<string, string | undefined>;

// What Telegram sends with each message, so that we know it's Telegram: made from the bot's token,
// so there's one secret to keep. Null without a token: the bot is off.
export function webhookSecret(env: Env = process.env): string | null {
    const token = env.TELEGRAM_BOT_TOKEN;
    return token ? createHash("sha256").update(token).digest("hex") : null;
}

// What we ask of Telegram (https://core.telegram.org/bots/api#setwebhook). One message at a time: an
// iPhone sends a page and its comment together, and the page has to be saved before its tags come.
export function webhookSettings(origin: string, env: Env) {
    const secret = webhookSecret(env);
    return (
        secret && {
            url: `${origin}/api/telegram/webhook`,
            secret_token: secret,
            allowed_updates: ["message"],
            max_connections: 1,
        }
    );
}
