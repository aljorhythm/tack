import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass } from "../../../lib/app/user";
import { findUserById } from "../../../lib/app/user";
import { TACK_INPUT } from "../../../lib/docs/api";
import { checked } from "../../../lib/web/checked";

const handler = tackNextConnect(findUserById, UserClass).post(
    withUser(async (req, res, user) => {
        const input = checked(res, TACK_INPUT, req.body);
        if (input) {
            res.send(await user.addTack(input));
        }
    }),
);

export default handler;
