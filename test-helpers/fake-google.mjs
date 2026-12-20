// Google, for tests: loaded into the test server only (scripts/with-dev-db.mjs, FAKE_GOOGLE=1), so
// the app has no code for it. It answers the one call tack's server makes to Google, swapping a
// code for a token. The code holds who is signing in (test-helpers/google.ts makes it).
import { createHash } from "node:crypto";

const base64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith("https://oauth2.googleapis.com/token")) {
        return realFetch(input, init);
    }
    const sent = new URLSearchParams(String(init.body));
    const { person, challenge, redirectUri } = JSON.parse(
        Buffer.from(sent.get("code"), "base64url").toString(),
    );
    const verified = createHash("sha256").update(sent.get("code_verifier")).digest("base64url");
    if (verified !== challenge || sent.get("redirect_uri") !== redirectUri) {
        return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    return Response.json({
        access_token: "fake",
        token_type: "Bearer",
        expires_in: 3600,
        id_token: `${base64url({ alg: "RS256" })}.${base64url(person)}.fake`,
    });
};
