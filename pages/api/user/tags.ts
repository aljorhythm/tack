import { tackNextConnect, withUser } from "../../../lib/web/request";
import { UserClass, findUserById } from "../../../lib/app/user";

// My tags with how many tacks have each: the search box suggests from these.
const handler = tackNextConnect(findUserById, UserClass).get(
    withUser(async (req, res, user) => {
        res.setHeader("Cache-Control", "no-store");
        res.send(await user.getMyPopularTags());
    }),
);

export default handler;
