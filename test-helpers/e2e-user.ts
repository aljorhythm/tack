import { faker } from "@faker-js/faker";
import type { Browser, BrowserContext } from "@playwright/test";
import { test } from "@playwright/test";
import { generatePassword } from "./user";

export type ContextDetails = {
    username: string;
    email: string;
    password: string;
    context: BrowserContext;
};

async function newContextSignUpAndLogin(browser: Browser): Promise<ContextDetails> {
    const context = await browser.newContext();
    // through the API, without loading a page first: the token cookie only needs the app's url
    const baseURL = test.info().project.use.baseURL!;
    const email = `${Date.now()}${faker.internet.email()}`;
    const username = email.split("@")[0].replaceAll(/[\W_]/g, "");
    const password = generatePassword();

    await (async function signUp() {
        const response = await context.request.post(`/api/user`, {
            data: {
                email,
                password,
                username,
            },
        });
        if (!(await response.ok())) {
            throw "signup failed";
        }
    })();

    await (async function login() {
        const response = await context.request.post(`/api/token`, {
            data: {
                email,
                password,
            },
        });
        if (!(await response.ok())) {
            throw "login failed";
        }
        const body = await response.json();

        await context.addCookies([{ name: "token", value: body.token, url: baseURL }]);
    })();

    return { context, username, email, password };
}

const e2eTestHelper = {
    newContextSignUpAndLogin,
};

export default e2eTestHelper;
