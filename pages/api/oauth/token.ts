import { createApiKey } from "../../../lib/identity/api-key-repository";
import { consumeAuthorizationCode } from "../../../lib/identity/authorization-code-repository";
import {
    OAuthRefusedError,
    authorized,
    parseTokenRequest,
} from "../../../lib/identity/connected-app";
import { oauthEndpoint } from "../../../lib/web/oauth-endpoint";

// The code a person came back with becomes the app's token, once. It works at /api/mcp until its
// owner disconnects the app in settings.
export default oauthEndpoint(async (req, res) => {
    const asked = parseTokenRequest(req.body);
    const found = await consumeAuthorizationCode(asked.code);
    const { userId, app: name, scopes } = authorized(found, asked, new Date());
    const made = await createApiKey(userId, { name, scopes, app: true });
    if (!made) {
        throw new OAuthRefusedError("invalid_grant", "too many API keys and connected apps");
    }
    res.status(200).json({
        access_token: made.key,
        token_type: "Bearer",
        scope: scopes.join(" "),
    });
});
