import { UserClass, findUserById } from "../../../lib/app/user";
import { UsernameRefusedError } from "../../../lib/accounts/account";
import { tackNextConnect, withUser } from "../../../lib/web/request";

// Chooses the username of an account made with Google, once.
const handler = tackNextConnect(findUserById, UserClass).post(
    withUser(async (req, res, user) => {
        try {
            res.status(200).json({ username: await user.chooseUsername(req.body?.username) });
        } catch (e) {
            if (e instanceof UsernameRefusedError) {
                res.status(400).json({ error: e.message });
                return;
            }
            throw e;
        }
    }),
);

export default handler;
