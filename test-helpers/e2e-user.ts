import { faker } from "@faker-js/faker";
import type { Browser, BrowserContext } from "@playwright/test";
import { generatePassword } from "./user";

export type ContextDetails = {
    username: string;
    email: string;
    password: string;
    context: BrowserContext;
};

async function newContextSignUpAndLogin(browser: Browser): Promise<ContextDetails> {
    const context = await browser.newContext();
    // through the API, without loading a page first: the context's requests share its cookies, so
    // logging in sets the session cookie for its pages too
    const email = `${Date.now()}${faker.internet.email()}`;
    const username = email.replace(/@.*$/, "").replaceAll(/[\W_]/g, "");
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
            throw `signup failed: ${response.status()} ${await response.text()}`;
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
    })();

    return { context, username, email, password };
}

const e2eTestHelper = {
    newContextSignUpAndLogin,
};

export default e2eTestHelper;
