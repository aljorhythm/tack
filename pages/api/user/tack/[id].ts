import { UserClass } from "../../../../lib/app/user";
import { findUserById } from "../../../../lib/app/user";
import { TACK_PATH, TAGS_INPUT } from "../../../../lib/docs/api";
import { checked } from "../../../../lib/web/checked";
import { tackNextConnect, withUser } from "../../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass)
    .get(
        withUser(async (req, res, user) => {
            const tack = checked(res, TACK_PATH, req.query);
            if (tack) {
                res.send(await user.getTack(tack.id));
            }
        }),
    )
    .patch(
        withUser(async (req, res, user) => {
            const tack = checked(res, TACK_PATH, req.query);
            const input = tack && checked(res, TAGS_INPUT, req.body);
            if (input) {
                res.send(await user.editTags(tack.id, input.tagsString));
            }
        }),
    )
    .delete(
        withUser(async (req, res, user) => {
            const tack = checked(res, TACK_PATH, req.query);
            if (tack) {
                res.send(await user.deleteMyTack(tack.id));
            }
        }),
    );

export default handler;
