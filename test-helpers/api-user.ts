import type { APIRequestContext, APIResponse } from "@playwright/test";
import { TOKEN_RESPONSE } from "../lib/accounts/account";
import { jsonOf } from "./json";
import { generatePassword, uniqueEmail, usernameFrom } from "./user";

async function mustWork(what: string, response: APIResponse): Promise<APIResponse> {
    if (!response.ok()) {
        throw new Error(`${what} was refused: ${response.status()} ${await response.text()}`);
    }
    return response;
}

// Signs up a new account and logs it in; `request` keeps the session cookie.
export async function signUp(request: APIRequestContext): Promise<{
    username: string;
    email: string;
    password: string;
    token: string;
}> {
    const email = uniqueEmail();
    const password = generatePassword();
    const username = usernameFrom(email);

    await mustWork(
        "sign-up",
        await request.post(`/api/user`, { data: { email, password, username } }),
    );
    const login = await mustWork(
        "login",
        await request.post(`/api/token`, { data: { email, password } }),
    );
    const { token } = await jsonOf(login, TOKEN_RESPONSE);
    return { token, username, email, password };
}
