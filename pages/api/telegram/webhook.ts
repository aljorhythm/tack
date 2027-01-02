import type { NextApiRequest, NextApiResponse } from "next";
import nc from "next-connect";
import { logError } from "../../../log";
import { answerTelegram } from "../../../lib/app/telegram";
import { isFromTelegram, messageOf } from "../../../lib/identity/telegram";
import { refusal } from "../../../lib/shared/error-message";
import { ownOrigin } from "../../../lib/web/own-origin";
import { noSuchEndpoint } from "../../../lib/web/request";

// What people send the bot, posted by Telegram. The answer is the bot's reply, so tagpin never
// calls Telegram: https://core.telegram.org/bots/api#making-requests-when-getting-updates
const handler = nc<NextApiRequest, NextApiResponse>({
    onError: (err: unknown, _, res) => {
        logError(err);
        res.status(500).json(refusal("something broke")); // Telegram sends it again
    },
    onNoMatch: noSuchEndpoint,
}).post(async (req, res) => {
    if (!isFromTelegram(req.headers["x-telegram-bot-api-secret-token"])) {
        res.status(401).json(refusal("only Telegram may call this"));
        return;
    }
    const message = messageOf(req.body);
    if (!message) {
        res.status(200).json({});
        return;
    }
    res.status(200).json({
        method: "sendMessage",
        // your own chat with the bot has your id
        chat_id: message.from.id,
        text: await answerTelegram(message, ownOrigin(req.headers)),
        link_preview_options: { is_disabled: true },
    });
});

export default handler;
