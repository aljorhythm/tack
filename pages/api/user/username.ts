import { UserClass, findUserById } from "../../../lib/app/user";
import { UsernameRefusedError } from "../../../lib/accounts/account";
import { BODY_FIELDS, tackNextConnect, withUser } from "../../../lib/web/request";
import { refusal } from "../../../lib/shared/error-message";

// Chooses the username of an account made with Google, once.
const handler = tackNextConnect(findUserById, UserClass).post(
    withUser("session", async (req, res, user) => {
        try {
            res.status(200).json({
                username: await user.chooseUsername(BODY_FIELDS.parse(req.body).username),
            });
        } catch (e) {
            if (e instanceof UsernameRefusedError) {
                res.status(400).json(refusal(e.message));
                return;
            }
            throw e;
        }
    }),
);

export default handler;
