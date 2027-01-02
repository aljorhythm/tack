import type { IncomingHttpHeaders } from "http";
import * as z from "zod";

// "Log in on another device": the link, and when it stops working.
export const LOGIN_LINK = z.object({ url: z.string(), expiresAt: z.string() });
export type LoginLinkResponse = z.infer<typeof LOGIN_LINK>;

function first(value: string | string[] | undefined): string | undefined {
    const one = Array.isArray(value) ? value[0] : value;
    return one?.replace(/,.*$/s, "").trim() || undefined;
}

// Where the browser reached the app: behind Railway's proxy, the forwarded host and protocol.
export function requestOrigin(headers: IncomingHttpHeaders): string {
    const host = first(headers["x-forwarded-host"]) || first(headers.host) || "localhost";
    const proto = first(headers["x-forwarded-proto"]) || "http";
    return `${proto}://${host}`;
}

// "Connect Telegram": the link that opens the bot, and whose Start connects that Telegram to you.
export const TELEGRAM_LINK = z.object({ url: z.string() });
export type TelegramLink = z.infer<typeof TELEGRAM_LINK>;

export function loginLinkUrl(origin: string, code: string): string {
    return `${origin}/login/link?code=${encodeURIComponent(code)}`;
}
