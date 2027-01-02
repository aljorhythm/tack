import * as z from "zod";
import { UserClass, findUserById } from "../../../lib/app/user";
import { MAX_API_KEYS } from "../../../lib/identity/api-key";
import { hasRoomForKey } from "../../../lib/identity/api-key-repository";
import { createAuthorizationCode } from "../../../lib/identity/authorization-code-repository";
import {
    OAuthRefusedError,
    parseAuthorizationRequest,
    returnUrl,
} from "../../../lib/identity/connected-app";
import { refusal } from "../../../lib/shared/error-message";
import { fromAnotherSite } from "../../../lib/web/another-site";
import { ownOrigin } from "../../../lib/web/own-origin";
import { tackNextConnect, withUser } from "../../../lib/web/request";

const DECISION = z.object({ allow: z.boolean("say whether you allow it") });

// Connect or Cancel on /oauth/authorize: answers where to go back to, with a code or without. Only a
// person's session, from tack's own page: never a key, never another site's.
const handler = tackNextConnect(findUserById, UserClass).post(
    withUser("session", async (req, res, user) => {
        res.setHeader("Cache-Control", "no-store");
        if (fromAnotherSite(req.headers)) {
            res.status(403).json(refusal("not from tagpin"));
            return;
        }
        const { allow } = DECISION.parse(req.body);
        const origin = ownOrigin(req.headers) ?? "";
        try {
            const asked = parseAuthorizationRequest(req.body, origin);
            if (!allow) {
                res.status(200).json({ url: returnUrl(asked, origin, { error: "access_denied" }) });
                return;
            }
            const userId = user.toObject().id;
            if (!(await hasRoomForKey(userId))) {
                const error = `at most ${MAX_API_KEYS} API keys and connected apps: remove one in settings first`;
                res.status(400).json(refusal(error));
                return;
            }
            const { app, clientId, redirectUri, challenge, scopes } = asked;
            const code = await createAuthorizationCode({
                userId,
                app: app.name,
                clientId,
                redirectUri,
                challenge,
                scopes,
            });
            res.status(200).json({ url: returnUrl(asked, origin, { code }) });
        } catch (e) {
            if (!(e instanceof OAuthRefusedError)) {
                throw e;
            }
            res.status(400).json(refusal(e.message));
        }
    }),
);

export default handler;
