import { createHash } from "node:crypto";
import type { APIRequestContext } from "@playwright/test";
import * as z from "zod";
import { jsonOf } from "./json";

// The specs play Telegram: they post what it would send the bot, and read the bot's answer.
// The app is started with this bot by scripts/with-dev-db.mjs.
const SECRET = createHash("sha256").update("fake").digest("hex");

let lastId = Date.now();
export const newTelegramId = () => ++lastId * 1000 + Math.floor(Math.random() * 1000);

export const sendToBot = (
    request: APIRequestContext,
    from: number,
    text: string,
    { secret = SECRET, chat = "private" } = {},
) =>
    request.post("/api/telegram/webhook", {
        headers: { "X-Telegram-Bot-Api-Secret-Token": secret },
        data: {
            update_id: 1,
            message: {
                message_id: 1,
                date: 1,
                chat: { id: from, type: chat },
                from: { id: from, is_bot: false, first_name: "Ana", username: "ana_t" },
                text,
                // Telegram marks the links in a text
                entities: [...text.matchAll(/https?:\/\/\S+/g)].map((found) => ({
                    type: "url",
                    offset: found.index,
                    length: found[0].length,
                })),
            },
        },
    });

const ANSWER = z.object({
    method: z.literal("sendMessage"),
    chat_id: z.number(),
    text: z.string(),
});

// What the bot answers this person.
export async function botAnswer(request: APIRequestContext, from: number, text: string) {
    const answer = await jsonOf(await sendToBot(request, from, text), ANSWER);
    return answer.chat_id === from ? answer.text : `answered someone else: ${answer.chat_id}`;
}
