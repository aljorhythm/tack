import { UserClass, findUserById } from "../../../../lib/app/user";
import { revokeApiKey } from "../../../../lib/identity/api-key-repository";
import { tackNextConnect, withUser } from "../../../../lib/web/request";
import { refusal } from "../../../../lib/shared/error-message";

// Revokes one of your API keys (keys:delete): it stops working at once.
const handler = tackNextConnect(findUserById, UserClass).delete(
    withUser("keys:delete", async (req, res, user) => {
        const id = typeof req.query.id === "string" ? req.query.id : "";
        if (!(await revokeApiKey(user.toObject().id, id))) {
            res.status(404).json(refusal("no such key"));
            return;
        }
        res.status(204).end();
    }),
);

export default handler;
