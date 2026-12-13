import { UserClass } from "../../../../lib/app/user";
import { findUserById } from "../../../../lib/app/user";
import { tackNextConnect, withUser } from "../../../../lib/web/request";
import { getFirstParamValue } from "../../../../lib/web/params";
import type { UserEditTagResponse } from "../../../../lib/app/types";

const handler = tackNextConnect(findUserById, UserClass)
    .get(
        withUser(async (req, res, user) => {
            const { id: tackId } = req.query;
            const result = await user.getTack(tackId as string);
            res.send(result);
        }),
    )
    .patch(
        withUser(async (req, res, user) => {
            const { id: tackId } = req.query;
            const { tagsString } = req.body;
            const result: UserEditTagResponse = await user.editTags(
                tackId as string,
                tagsString as string,
            );
            res.send(result);
        }),
    )
    .delete(
        withUser(async (req, res, user) => {
            const tackId = getFirstParamValue(req.query, "id");
            const result = await user.deleteMyTack(tackId!);
            res.send(result);
        }),
    );

export default handler;
