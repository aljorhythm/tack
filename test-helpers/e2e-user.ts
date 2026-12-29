import type { Browser, BrowserContext } from "@playwright/test";
import { signUp } from "./api-user";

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
    const { username, email, password } = await signUp(context.request);
    return { context, username, email, password };
}

const e2eTestHelper = {
    newContextSignUpAndLogin,
};

export default e2eTestHelper;
