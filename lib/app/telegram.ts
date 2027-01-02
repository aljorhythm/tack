import { findAccountById } from "../accounts/account-repository";
import type { TelegramMessage } from "../identity/telegram";
import {
    connectTelegram,
    consumeTelegramCode,
    findTelegramUser,
} from "../identity/telegram-repository";
import { PUBLIC_URL } from "../shared/public-url";

const SETTINGS = `${PUBLIC_URL}/settings`;

// What the bot answers a message: joins identity (codes, connections) with accounts (usernames).
export async function answerTelegram({ from, code }: TelegramMessage): Promise<string> {
    const userId = code ? await consumeTelegramCode(code) : null;
    const taken = userId ? !(await connectTelegram(userId, from)) : false;
    // asked after, not taken from the code: Telegram may send the same Start twice
    const connectedTo = await findTelegramUser(from.id);
    const username = connectedTo && (await findAccountById(connectedTo))?.username;
    if (username && taken) {
        return `This Telegram is already connected to @${username}. To change that, disconnect it there first: ${SETTINGS}`;
    }
    if (username) {
        return `You're connected to tagpin as @${username}.`;
    }
    const how = `press Connect Telegram in your settings: ${SETTINGS}`;
    return code
        ? `That link doesn't work any more. For a new one, ${how}`
        : `To use tagpin here, ${how}`;
}
