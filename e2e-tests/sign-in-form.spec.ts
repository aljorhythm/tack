import { test, expect } from "@playwright/test";
import { signUp } from "../test-helpers/api-user";

test("Enter in the password field logs in", async ({ page, request }) => {
    const { username, email, password } = await signUp(request);
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill(password);
    await page.getByLabel("Password").press("Enter");
    await page.waitForURL(`/profile/${username}`, { timeout: 5000 });
});

test("a password manager and a phone's keyboard know what each field is", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Email")).toHaveAttribute("type", "email");
    await expect(page.getByLabel("Email")).toHaveAttribute("autocomplete", "username");
    await expect(page.getByLabel("Password")).toHaveAttribute("autocomplete", "current-password");
});

test("a wrong password is announced, and what was typed stays", async ({ page, request }) => {
    const { email } = await signUp(request);
    await page.goto("/login", { waitUntil: "networkidle" });
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("Wrong-password-1");
    await page.getByRole("button", { name: "Login" }).click();
    await expect(
        page.getByRole("main").getByRole("alert").filter({ hasText: "Login unsuccessful" }),
    ).toBeVisible();
    await expect(page.getByLabel("Email")).toHaveValue(email);
});
