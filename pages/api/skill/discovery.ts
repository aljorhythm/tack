import type { NextApiRequest, NextApiResponse } from "next";
import { skillIndex } from "../../../lib/docs/skill";

// At /.well-known/agent-skills/index.json (next.config.js): which skills tack has, for any agent or
// website. Not kept by a cache:
// its checksum has to be the one of the skill served beside it.
export default function handler(_: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=0");
    res.status(200).json(skillIndex());
}
