import { findUserById } from "../../../../lib/app/user";
import { UserClass } from "../../../../lib/app/user";
import { TACK_PATH } from "../../../../lib/docs/api";
import { checked } from "../../../../lib/web/checked";
import { tackNextConnect, withUser } from "../../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        const tack = checked(res, TACK_PATH, req.query);
        if (tack) {
            res.send({ text: await user.getTackText(tack.id) });
        }
    }),
);

export default handler;
