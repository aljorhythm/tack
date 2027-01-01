import { test, expect } from "@playwright/test";
import { present } from "../test-helpers/present";

for (const path of ["/login", "/signup"]) {
    test(`${path} fits a narrow phone, and reads the same in the phone's dark mode`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto(path);
        const field = page.getByLabel("Password");
        const box = present(await field.boundingBox());
        expect(box.x).toBeGreaterThanOrEqual(16);
        expect(box.x + box.width).toBeLessThanOrEqual(320 - 16);

        // tack has no dark theme, so nothing may change colour: half of one can't be read
        const colours = () =>
            page
                .locator("main label, main input")
                .evaluateAll((all) =>
                    all.map((one) => [
                        getComputedStyle(one).color,
                        getComputedStyle(one).backgroundColor,
                    ]),
                );
        await page.emulateMedia({ colorScheme: "light" });
        const light = await colours();
        await page.emulateMedia({ colorScheme: "dark" });
        expect(await colours()).toEqual(light);
    });
}
