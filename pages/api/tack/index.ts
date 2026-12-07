import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";
import type { CreateTackFrom } from "../../../lib/tacks/tack";

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser(async (req, res, user) => {
        const tack = req.body;
        const result = await user.addTack(tack as CreateTackFrom);
        res.send(result);
    }),
);

export default handler;
