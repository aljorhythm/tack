import { UserClass } from "./domain";
import { findUserById } from "./persistence";
import { tackNextConnect } from "../../request";

const handler = tackNextConnect(findUserById, UserClass).get(async (req, res) => {
    if (!req.user) {
        res.status(401).json({ error: "not logged in" });
        return;
    }
    const archive = await req.user.exportMyTacks();
    const date = archive.exported_at.slice(0, 10);
    res.setHeader(
        "Content-Disposition",
        `attachment; filename="tack-export-${archive.username}-${date}.json"`,
    );
    res.status(200).json(archive);
});

export default handler;
