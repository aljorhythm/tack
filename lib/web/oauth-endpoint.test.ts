/**
 * @jest-environment node
 */
import { apiRequest, apiResponse } from "../../test-helpers/next-api";
import { OAuthRefusedError } from "../identity/connected-app";
import { oauthEndpoint } from "./oauth-endpoint";

async function call(method: string, answer: () => Promise<void>) {
    const res = apiResponse();
    await oauthEndpoint(answer)(apiRequest({ method }), res);
    return res;
}

test("answers a POST, never kept", async () => {
    const answer = jest.fn().mockResolvedValue(undefined);
    const res = await call("POST", answer);
    expect(answer).toHaveBeenCalled();
    expect(res.getHeader("Cache-Control")).toBe("no-store");
});

test("refuses in OAuth's words: a GET, or what the endpoint refuses", async () => {
    const get = await call("GET", jest.fn());
    expect(get.status).toHaveBeenCalledWith(400);
    expect(get.json).toHaveBeenCalledWith({
        error: "invalid_request",
        error_description: "POST it",
    });

    const refused = await call("POST", async () => {
        throw new OAuthRefusedError("invalid_grant", "used");
    });
    expect(refused.json).toHaveBeenCalledWith({
        error: "invalid_grant",
        error_description: "used",
    });
});

test("anything else that goes wrong isn't the app's fault", async () => {
    const broken = async () => {
        throw new Error("database down");
    };
    await expect(call("POST", broken)).rejects.toThrow("database down");
});
