import type { NextApiRequest, NextApiResponse } from "next";
import { isApiKey } from "../../lib/identity/api-key";
import { lookUpApiKey } from "../../lib/identity/api-key-repository";
import type { KeyToken } from "../../lib/identity/key-token";
import { keyTokenClaims, signKeyToken, tokenSecretFrom } from "../../lib/identity/key-token";
import { bearerOf } from "../../lib/web/request";
import { refusal } from "../../lib/shared/error-message";

// Exchanges an API key for a token that works for 15 minutes with the key's scopes, checked by its
// signature alone: for a script that calls often. Only an API key is exchanged.
export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse<KeyToken | ReturnType<typeof refusal>>,
) {
    if (req.method !== "POST") {
        res.setHeader("Allow", "POST");
        res.status(405).json(refusal("POST an API key"));
        return;
    }
    const sent = bearerOf(req);
    const key = isApiKey(sent) ? await lookUpApiKey(sent) : null;
    if (!key) {
        res.status(401).json(refusal("send an API key"));
        return;
    }
    const claims = keyTokenClaims(key, new Date());
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({
        token: signKeyToken(claims, tokenSecretFrom()),
        expiresAt: new Date(claims.exp * 1000).toISOString(),
    });
}
