import { test, expect } from "@playwright/test";
import PageObjectModel from "./page-object-model";
import { generatePassword, uniqueEmail, usernameFrom } from "../test-helpers/user";

const email = uniqueEmail();
const password = generatePassword();
const username = usernameFrom(email);

test.describe("auth with no signup", () => {
    test("logged out, home says what tack is, and links to signing up, logging in and the docs", async ({
        browser,
    }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/");
        const main = page.locator("main");
        await expect(
            main.getByRole("heading", { name: "tagpin saves links with tags" }),
        ).toBeVisible();
        await expect(main.getByRole("link", { name: "Sign up" })).toHaveAttribute(
            "href",
            "/signup",
        );
        await expect(main.getByRole("link", { name: "log in" })).toHaveAttribute("href", "/login");
        await main.getByRole("link", { name: "docs" }).click();
        await page.waitForURL("/docs");
    });

    test("logged out, home shows what the app looks like, in the size of the screen", async ({
        browser,
        isMobile,
    }) => {
        const page = await (await browser.newContext()).newPage();
        await page.goto("/");
        const picture = page.getByRole("img", { name: /^A profile in tagpin/ });
        await expect(picture).toBeVisible();
        const shown = () =>
            picture.evaluate((img: HTMLImageElement) => ({
                file: img.currentSrc.split("/").pop(),
                loaded: img.naturalWidth > 0,
            }));
        const file = isMobile ? "home-phone.webp" : "home-desktop.webp";
        await expect.poll(shown).toEqual({ file, loaded: true });
    });

    test("should show error message on sign up failure", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();

        await page.goto("/");
        await page.locator(`nav >> text=Sign Up`).click();
        await page.waitForURL("/signup");

        await page.locator('[placeholder="Username"]').fill(username);
        await page.locator('[placeholder="Email"]').fill("");
        await page.locator('[placeholder="•••••••••"]').fill("");
        await page.getByRole("main").getByRole("button", { name: "Sign Up" }).click();
        await expect(page.locator("main >> .error-message")).toHaveText(
            "password must be at least 8 characters long, contain 1 lowercase, 1 uppercase and 1 digit. invalid email.",
        );
    });
});

test.describe.serial("auth with sign up", () => {
    test("sign up, sign in, see profile page and sign out", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();
        const pom = new PageObjectModel(page);

        await page.goto("/");
        await page.locator(`nav >> text=Sign Up`).click();

        await page.waitForURL("/signup");

        await page.locator('[placeholder="Username"]').fill(username);
        await page.locator('[placeholder="Email"]').fill(email);
        await page.locator('[placeholder="•••••••••"]').fill(password);

        await page.getByRole("main").getByRole("button", { name: "Sign Up" }).click();

        await page.waitForURL("/login");
        await page.locator('[placeholder="Email"]').fill(email);
        await page.locator('[placeholder="•••••••••"]').fill(password);
        await page.locator('button:text("Login")').click();
        // home, signed in, is your tacks
        await page.waitForURL(`/profile/${username}`);

        await page.goto("/");
        await page.waitForURL(`/profile/${username}`);

        // no old nav links (the field's own "search" button doesn't count)
        for (const name of ["Tacks", "Search", "Explore"]) {
            await expect(page.locator("nav").getByRole("link", { name })).toHaveCount(0);
        }

        await page.goto("/");
        // every page arrives with the logged-out header, and shows your name once its scripts ran
        await expect(page.locator(`nav >> text=${username}`)).toHaveCount(1);
        await expect(page.locator(`nav >> text=Sign Up`)).toHaveCount(0);
        await expect(page.locator(`nav >> text=Login`)).toHaveCount(0);
        await pom.logout();
        await expect(page.locator(`nav >> text=${username}`)).toHaveCount(0);
        await expect(page.locator(`nav >> text=Sign Up`)).toHaveCount(1);
    });

    test("should fail login with incorrect credentials", async ({ browser }) => {
        const context = await browser.newContext();
        const page = await context.newPage();
        await page.goto("/");

        await (await page.waitForSelector("nav >> text=Login")).click();
        await page.waitForURL("/login");
        await page.locator('[placeholder="Email"]').fill(email);
        const wrongPassword = password + "wrong";
        await page.locator('[placeholder="•••••••••"]').fill(wrongPassword);
        await page.locator('button:text("Login")').click();
        await expect(page.locator(`text=Login unsuccessful`)).toBeVisible();
    });
});
