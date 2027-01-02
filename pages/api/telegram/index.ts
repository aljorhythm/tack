import { UserClass, findUserById } from "../../../lib/app/user";
import { startUrl } from "../../../lib/identity/telegram";
import { createTelegramCode, disconnectTelegram } from "../../../lib/identity/telegram-repository";
import { webhookSecret } from "../../../lib/identity/telegram-webhook";
import { refusal } from "../../../lib/shared/error-message";
import type { TelegramLink } from "../../../lib/web/login-link";
import { tackNextConnect, withUser } from "../../../lib/web/request";

// "Connect Telegram", in settings: a link to the bot that connects your Telegram, once, within 10
// minutes; and disconnecting it.
const handler = tackNextConnect(findUserById, UserClass)
    .post(
        withUser("session", async (_, res, user) => {
            if (!webhookSecret()) {
                res.status(404).json(refusal("the Telegram bot is off here"));
                return;
            }
            const body: TelegramLink = {
                url: startUrl(await createTelegramCode(user.toObject().id)),
            };
            res.setHeader("Cache-Control", "no-store");
            res.status(200).json(body);
        }),
    )
    .delete(
        withUser("session", async (_, res, user) => {
            await disconnectTelegram(user.toObject().id);
            res.status(204).end();
        }),
    );

export default handler;
