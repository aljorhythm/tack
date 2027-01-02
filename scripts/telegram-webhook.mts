// Tells Telegram where to post what people send the bot whose token is TELEGRAM_BOT_TOKEN. main.yml
// runs it after each deploy. It never prints the token, nor an address with it in: these logs are
// public.
//
//   node scripts/telegram-webhook.mts https://tagpin.app
import { webhookSettings } from "../lib/identity/telegram-webhook.ts";

const [origin] = process.argv.slice(2);
if (!origin) {
    console.error("usage: node scripts/telegram-webhook.mts <the app's public address>");
    process.exit(2);
}

const settings = webhookSettings(origin, process.env);
if (!settings) {
    console.log("no TELEGRAM_BOT_TOKEN: the bot is off");
    process.exit(0);
}

// what Telegram says went wrong; the error fetch throws could name the address, so it isn't shown
async function problem(): Promise<string | null> {
    try {
        const response = await fetch(
            `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/setWebhook`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(settings),
                signal: AbortSignal.timeout(20_000),
            },
        );
        const { ok, description } = await response.json();
        return ok ? null : `Telegram refused: ${description}`;
    } catch {
        return "couldn't reach Telegram";
    }
}

const wrong = await problem();
if (wrong) {
    console.error(`::error::${wrong}`);
    process.exit(1);
}
console.log(`Telegram posts to ${settings.url}`);
