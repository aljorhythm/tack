import { UserClass, findUserById } from "../../../lib/app/user";
import { createLoginCode } from "../../../lib/identity/login-link-repository";
import { loginLinkUrl, requestOrigin } from "../../../lib/web/login-link";
import type { LoginLinkResponse } from "../../../lib/web/login-link";
import { tackNextConnect, withUser } from "../../../lib/web/request";

// "Log in on another device": a link that signs another browser in as you, once, within 10 minutes.
const handler = tackNextConnect(findUserById, UserClass).post(
    withUser("session", async (req, res, user) => {
        const { code, expiresAt } = await createLoginCode(user.toObject().id);
        const body: LoginLinkResponse = {
            url: loginLinkUrl(requestOrigin(req.headers), code),
            expiresAt: expiresAt.toISOString(),
        };
        res.setHeader("Cache-Control", "no-store");
        res.status(200).json(body);
    }),
);

export default handler;
