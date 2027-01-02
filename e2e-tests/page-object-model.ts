import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export default class PageObjectModel {
    page: Page;
    constructor(page: Page) {
        this.page = page;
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
