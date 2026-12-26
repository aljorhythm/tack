import { UserClass, findUserById } from "../../../../lib/app/user";
import { API_KEY_INPUT, MAX_API_KEYS, beyond } from "../../../../lib/identity/api-key";
import { createApiKey, listApiKeys } from "../../../../lib/identity/api-key-repository";
import { tackNextConnect, withUser } from "../../../../lib/web/request";
import { refusal } from "../../../../lib/shared/error-message";

// Your API keys: list them (keys:read), or make one (keys:write), whose key is answered this once.
// A key makes keys only with scopes it has itself.
const handler = tackNextConnect(findUserById, UserClass)
    .get(
        withUser("keys:read", async (req, res, user) => {
            res.setHeader("Cache-Control", "no-store");
            res.status(200).json(await listApiKeys(user.toObject().id));
        }),
    )
    .post(
        withUser("keys:write", async (req, res, user) => {
            const input = API_KEY_INPUT.parse(req.body);
            const missing = beyond(req.access ?? [], input.scopes);
            if (missing.length) {
                const error = `a key can only give the scopes it has: not ${missing.join(", ")}`;
                res.status(403).json(refusal(error));
                return;
            }
            const made = await createApiKey(user.toObject().id, input);
            if (!made) {
                res.status(400).json(refusal(`at most ${MAX_API_KEYS} keys: revoke one first`));
                return;
            }
            res.setHeader("Cache-Control", "no-store");
            res.status(201).json(made);
        }),
    );

export default handler;
