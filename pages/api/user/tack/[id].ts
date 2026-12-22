import { UserClass } from "../../../../lib/app/user";
import { findUserById } from "../../../../lib/app/user";
import { TACK_PATH, TAGS_INPUT } from "../../../../lib/docs/api";
import { tackNextConnect, withUser } from "../../../../lib/web/request";

const handler = tackNextConnect(findUserById, UserClass)
    .get(
        withUser("tacks:read", async (req, res, user) => {
            const { id } = TACK_PATH.parse(req.query);
            res.send(await user.getTack(id));
        }),
    )
    .patch(
        withUser("tacks:write", async (req, res, user) => {
            const { id } = TACK_PATH.parse(req.query);
            const { tagsString } = TAGS_INPUT.parse(req.body);
            res.send(await user.editTags(id, tagsString));
        }),
    )
    .delete(
        withUser("tacks:delete", async (req, res, user) => {
            const { id } = TACK_PATH.parse(req.query);
            res.send(await user.deleteMyTack(id));
        }),
    );

export default handler;
