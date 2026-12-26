import { clientIdOf, parseRegistration } from "../../../lib/identity/connected-app";
import { oauthEndpoint } from "../../../lib/web/oauth-endpoint";

// An app registers itself (RFC 7591). Nothing is stored: its id is what it registered.
export default oauthEndpoint(async (req, res) => {
    const app = parseRegistration(req.body);
    res.status(201).json({
        client_id: clientIdOf(app),
        client_name: app.name,
        redirect_uris: app.redirectUris,
        grant_types: ["authorization_code"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
    });
});
