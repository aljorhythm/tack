import { tackNextConnect, withUser } from "../../request";
import { UserClass } from "../user/domain";
import { findUserById } from "../user/persistence";
import type { CreateTackFrom } from "../user/types";

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser(async (req, res, user) => {
        const tack = req.body;
        const result = await user.addTack(tack as CreateTackFrom);
        res.send(result);
    }),
);

export default handler;
