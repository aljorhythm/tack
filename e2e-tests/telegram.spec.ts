import { expect, test } from "@playwright/test";
import e2eTestHelper from "../test-helpers/e2e-user";
import { present } from "../test-helpers/present";
import { botAnswer, newTelegramId } from "../test-helpers/telegram";

test("connect Telegram from settings, see it there, and disconnect it", async ({ browser }) => {
    const { context } = await e2eTestHelper.newContextSignUpAndLogin(browser);
    const page = await context.newPage();
    // no internet: Telegram's page, whose Start button sends the bot the link's code
    await context.route("https://t.me/**", (route) => route.fulfill({ body: "Start" }));

    await page.goto("/settings");
    await page.getByRole("button", { name: "Connect Telegram" }).click();
    await page.waitForURL(/^https:\/\/t\.me\/tagpin_preview_bot/);
    const code = present(new URL(page.url()).searchParams.get("start"));
    await botAnswer(context.request, newTelegramId(), `/start ${code}`);

    await page.goto("/settings");
    await expect(page.getByText("Connected as @ana_t")).toBeVisible();
    await page.getByRole("button", { name: "Disconnect" }).click();
    await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Connect Telegram" })).toBeVisible();
});
