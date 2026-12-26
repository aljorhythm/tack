import { buildVersion } from "../../components/app-version";
import { mcpHandler } from "../../lib/app/mcp";
import { UserClass, findUserById } from "../../lib/app/user";
import { ownOrigin } from "../../lib/web/own-origin";
import { sessionHeaders, tackNextConnect, withUser } from "../../lib/web/request";

// tack as an MCP server: an agent sends an API key and gets the tools its scopes allow
// (lib/app/mcp.ts), so a key needs one of these two.
const handler = tackNextConnect(findUserById, UserClass).all(
    withUser(["tacks:read", "tacks:write"], async (req, res, user) => {
        const origin = ownOrigin(req.headers);
        const access = req.access ?? [];
        const answer = await mcpHandler(user, access, origin, buildVersion.sha ?? "dev").fetch(
            new Request(new URL("/api/mcp", origin ?? "http://localhost"), {
                method: req.method,
                headers: sessionHeaders(req),
            }),
            { parsedBody: req.body },
        );
        res.status(answer.status);
        answer.headers.forEach((value, name) => res.setHeader(name, value));
        res.setHeader("Cache-Control", "no-store");
        res.send(await answer.text());
    }),
);

export default handler;
