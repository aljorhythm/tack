import type { PlaywrightTestConfig } from "@playwright/test";
import { devices } from "@playwright/test";
import log from "./log";

const slowMo = parseInt(process.env.PLAYWRIGHT_SLOW_MO || "0");
const CI = !!process.env.CI;

const { TEST_HOST } = process.env;

if (!TEST_HOST) {
    throw new Error("missing TEST_HOST");
}
const host = TEST_HOST.replace(/\/$/, "");

log(`playwright env config: ${JSON.stringify({ host, CI, slowMo })}`);

const testIgnore = ["pages/**", "__tests__/**"];
// Checks that don't depend on the device (head tags and titles, served files, a 404, the Chrome
// extension) run on desktop only.
const phoneTestIgnore = [
    ...testIgnore,
    "**/favicon.spec.ts",
    "**/error-pages.spec.ts",
    "**/extension.spec.ts",
    "**/page-titles.spec.ts",
];

const config: PlaywrightTestConfig = {
    forbidOnly: CI,
    // a line per test with its duration, so a CI log shows which tests are slow
    reporter: "list",
    reportSlowTests: { max: 10, threshold: 5000 },
    retries: CI ? 3 : 0,
    workers: CI ? 4 : 2,
    // a file's tests spread across workers too (describe.serial blocks stay together)
    fullyParallel: true,
    testIgnore,
    use: {
        baseURL: host,
        ignoreHTTPSErrors: true,

        locale: "en-SG",
        // recording a trace for every test is slow: CI records the retry of a failure
        trace: CI ? "on-first-retry" : "retain-on-failure",
        headless: !process.env.HEADED,
        launchOptions: {
            slowMo: slowMo,
        },
        actionTimeout: 10000,
    },
    projects: [
        {
            name: "chromium",
            use: { ...devices["Desktop Chrome"] },
        },
        {
            name: "Pixel 4",
            testIgnore: phoneTestIgnore,
            use: {
                browserName: "chromium",
                ...devices["Pixel 4"],
            },
        },
        {
            name: "iPhone 11",
            testIgnore: phoneTestIgnore,
            use: {
                browserName: "webkit",
                ...devices["iPhone 11"],
            },
        },
    ],
};
export default config;
