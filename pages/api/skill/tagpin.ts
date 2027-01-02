import type { NextApiRequest, NextApiResponse } from "next";
import { SKILL } from "../../../lib/docs/skill";

// At /.well-known/agent-skills/tagpin/SKILL.md, and where it was before the rename (next.config.js): how an
// agent uses tagpin.
export default function handler(_: NextApiRequest, res: NextApiResponse) {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=0");
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.status(200).send(SKILL);
}
