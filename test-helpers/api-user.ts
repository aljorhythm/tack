import { faker } from "@faker-js/faker";
import type { APIRequestContext } from "@playwright/test";
import { TOKEN_RESPONSE } from "../lib/accounts/account";
import { jsonOf } from "./json";
import { generatePassword } from "./user";

export async function signUp(request: APIRequestContext): Promise<{
    username: string;
    email: string;
    password: string;
    token: string;
}> {
    const email = faker.internet.email();
    const password = generatePassword();
    const username = email.replace(/@.*$/, "").replaceAll(/[\W_]/g, "");

    const userData = {
        email,
        password,
        username,
    };
    await request.post(`/api/user`, {
        data: userData,
    });

    const { token } = await jsonOf(
        await request.post(`/api/token`, {
            data: userData,
        }),
        TOKEN_RESPONSE,
    );
    return {
        token,
        username,
        email,
        password,
    };
}

export {};
