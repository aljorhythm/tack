import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass, findUserById } from "../../../lib/app/user";
import { InvalidTagRenameError } from "../../../lib/tacks/tags";
import { refusal } from "../../../lib/shared/error-message";

// GET: my tags with how many tacks have each (the search box suggests from these).
// PATCH { from, to }: rename one of my tags on all my tacks, merging into `to` if I have it.
const handler = tackNextConnect(findUserById, UserClass)
    .get(
        withUser("tacks:read", async (req, res, user) => {
            res.setHeader("Cache-Control", "no-store");
            res.send(await user.getMyPopularTags());
        }),
    )
    .patch(
        withUser("tacks:write", async (req, res, user) => {
            try {
                res.status(200).json(await user.renameMyTag(req.body));
            } catch (e) {
                if (e instanceof InvalidTagRenameError) {
                    res.status(400).json(refusal(e.message));
                    return;
                }
                throw e;
            }
        }),
    );

export default handler;
