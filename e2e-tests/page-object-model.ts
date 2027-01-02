import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export default class PageObjectModel {
    page: Page;
    constructor(page: Page) {
        this.page = page;
    }

    async signup(email: string, password: string, username: string) {
        const page = this.page;

        await page.goto("/");
        await page.locator(`nav >> text=Sign Up`).click();

        await page.waitForURL("/signup");

        await page.locator('[placeholder="Email"]').fill(email);
        await page.locator('[placeholder="Username"]').fill(username);
        await page.locator('[placeholder="•••••••••"]').fill(password);

        await page.getByRole("main").getByRole("button", { name: "Sign Up" }).click();
        await page.waitForURL("/login");
    }

    async logout() {
        const page = this.page;
        await page.goto("/settings");
        await page.getByRole("button", { name: "Log out" }).click();
        // the session ends on the server, then the page reloads logged out
        await page.locator(`nav >> text=Sign Up`).waitFor();
    }

    async login(email: string, password: string) {
        const page = this.page;
        await page.goto("/");
        await page.locator(`nav >> text=Login`).click();
        await page.waitForURL("/login");
        await page.locator("#email").fill(email);
        await page.locator("#password").fill(password);
        await page.locator('button:text("Login")').click();
        await page
            .locator("nav")
            .getByRole("link", { name: "Sign Up" })
            .waitFor({ state: "detached" });
        await expect(page.locator(`nav >> text=Sign Up`)).toHaveCount(0);
        await expect(page.locator(`nav >> text=Login`)).toHaveCount(0);
    }
}
