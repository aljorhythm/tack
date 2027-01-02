import type { TelegramMessage } from "../identity/telegram";
import {
    connectTelegram,
    consumeTelegramCode,
    findTelegramUser,
    lastTelegramUrl,
    rememberTelegramUrl,
} from "../identity/telegram-repository";
import { PUBLIC_URL } from "../shared/public-url";
import { tagsFrom } from "../tacks/tags";
import type { User } from "./types";
import { findUserById } from "./user";

const SETTINGS = `${PUBLIC_URL}/settings`;
const HOW = "Send a link and it's pinned. Words with it, or sent right after, are its tags.";

// What the bot does with a message, and what it answers: joins identity (who this Telegram is) with
// their account and tacks.
export async function answerTelegram(
    message: TelegramMessage,
    ownOrigin: string | undefined,
): Promise<string> {
    const { from, code } = message;
    const codeFor = code ? await consumeTelegramCode(code) : null;
    const taken = codeFor ? !(await connectTelegram(codeFor, from)) : false;
    // asked after, not taken from the code: Telegram may send the same Start twice
    const userId = await findTelegramUser(from.id);
    const user = userId ? await findUserById(userId) : null;
    if (!user) {
        const how = `press Connect Telegram in your settings: ${SETTINGS}`;
        return code
            ? `That link doesn't work any more. For a new one, ${how}`
            : `To use tagpin here, ${how}`;
    }
    const { username } = user.toObject();
    if (taken) {
        return `This Telegram is already connected to @${username}. To change that, disconnect it there first: ${SETTINGS}`;
    }
    return (
        (await pin(user, message, ownOrigin)) ??
        `You're connected to tagpin as @${username}. ${HOW}`
    );
}

// Saves what the message asks for, if anything: a link, or tags for the link just sent.
async function pin(
    user: User,
    { from, url, words }: TelegramMessage,
    ownOrigin: string | undefined,
): Promise<string | null> {
    if (url) {
        const inputString = [url, words].filter(Boolean).join(" ");
        const { alreadySaved } = await user.addTack({ inputString }, ownOrigin);
        await rememberTelegramUrl(from.id, url);
        if (alreadySaved) {
            const added = alreadySaved.addedTags.join(" ");
            return "You had this one already." + (added && ` Added ${added}.`);
        }
        const tags = tagsFrom(words.split(" ")).join(" ");
        return tags ? `Pinned, tagged ${tags}.` : "Pinned. To tag it, send the tags.";
    }
    const last = words && !words.startsWith("/") ? await lastTelegramUrl(from.id) : null;
    if (!last) {
        return null;
    }
    // the same as adding it again on the site: its new tags are added
    const { alreadySaved } = await user.addTack({ inputString: `${last} ${words}` }, ownOrigin);
    const added = alreadySaved?.addedTags.join(" ");
    return added ? `Tagged ${added}.` : "It has those tags already.";
}
