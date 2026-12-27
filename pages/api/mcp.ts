import { buildVersion } from "../../components/app-version";
import { mcpHandler } from "../../lib/app/mcp";
import { UserClass, findUserById } from "../../lib/app/user";
import { MCP_PATH, RESOURCE_METADATA_PATH } from "../../lib/identity/connected-app";
import { ownOrigin } from "../../lib/web/own-origin";
import { sessionHeaders, tackNextConnect, withUser } from "../../lib/web/request";

// tack as an MCP server: an agent sends an API key, or signs in as a connected app, and gets the
// tools its scopes allow (lib/app/mcp.ts), so it needs one of these two.
const answerMcp = withUser(["tacks:read", "tacks:write"], async (req, res, user) => {
    const origin = ownOrigin(req.headers);
    const access = req.access ?? [];
    const answer = await mcpHandler(user, access, origin, buildVersion.sha ?? "dev").fetch(
        new Request(new URL(MCP_PATH, origin ?? "http://localhost"), {
            method: req.method ?? "GET",
            headers: sessionHeaders(req),
        }),
        { parsedBody: req.body },
    );
    res.status(answer.status);
    answer.headers.forEach((value, name) => res.setHeader(name, value));
    res.setHeader("Cache-Control", "no-store");
    res.send(await answer.text());
});

const handler = tackNextConnect(findUserById, UserClass, { apps: true }).all(async (req, res) => {
    // an app that can sign in by itself (claude.ai) reads there how to
    if (!req.user) {
        const described = `${ownOrigin(req.headers) ?? ""}${RESOURCE_METADATA_PATH}`;
        res.setHeader("WWW-Authenticate", `Bearer resource_metadata="${described}"`);
    }
    await answerMcp(req, res);
});

export default handler;
