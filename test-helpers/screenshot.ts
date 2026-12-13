import type { Page, TestInfo } from "@playwright/test";

/**
 * Keeps a screenshot of the page in the test's output folder (test-results/<test>-<device>/<name>.png), for the
 * main screens a reviewer looks at; not every flow. CI keeps test-results as each run's artifact: a PR's run has
 * them from the local app, main's from the deployed preview, for every device.
 */
export async function screenshot(page: Page, testInfo: TestInfo, name: string) {
    await page.screenshot({ path: testInfo.outputPath(`${name}.png`), fullPage: true });
}
