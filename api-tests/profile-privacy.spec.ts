import { test, expect } from "@playwright/test";
import { signUp } from "../test-helpers/api-user";
import { present } from "../test-helpers/present";

test("a profile page, public to everyone, doesn't hold its owner's email", async ({
    request,
    playwright,
}) => {
    const { username, email } = await signUp(request);
    const { origin } = new URL(present(process.env.TEST_HOST));
    const visitor = await playwright.request.newContext({ baseURL: origin });
    const response = await visitor.get(`/profile/${username}`);
    expect(response.ok()).toBeTruthy();
    const html = (await response.text()).toLowerCase();
    await visitor.dispose();

    expect(html).toContain(`@<!-- -->${username.toLowerCase()}`);
    expect(html).not.toContain(email.toLowerCase());
});
