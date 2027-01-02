import { test, expect } from "@playwright/test";
import * as z from "zod";
import { TACK_JSON } from "../lib/tacks/tack";
import { ARCHIVE, IMPORT_RESPONSE } from "../lib/tacks/archive";
import { ERROR } from "../lib/shared/error-message";
import { jsonOf } from "../test-helpers/json";
import { createTack, invalidUrl } from "../test-helpers/tacks";
import { signUp } from "../test-helpers/api-user";
import { present } from "../test-helpers/present";

test.describe("export and import my tacks", () => {
    test("exported file can be imported into another account, and is idempotent", async ({
        request,
    }) => {
        const source = await signUp(request);
        const urls = [invalidUrl(), invalidUrl()];
        await createTack(request, { inputString: `${urls[0]} #one #two` }, source.token);
        await createTack(request, { inputString: `${urls[1]} #three` }, source.token);

        const exportResponse = await request.get(`/api/user/export`, {
            headers: { token: source.token },
        });
        expect(exportResponse.ok()).toBeTruthy();
        expect(exportResponse.headers()["content-disposition"]).toMatch(
            /^attachment; filename="tagpin-export-.+\.json"$/,
        );
        const download: unknown = await exportResponse.json();
        expect(JSON.stringify(download)).not.toContain("userId");
        const archive = ARCHIVE.parse(download);
        expect(archive.version).toBe(1);
        expect(archive.username).toBe(source.username);
        expect(archive.tacks.map((t) => t.url).sort()).toEqual([...urls].sort());
        expect(present(archive.tacks.find((t) => t.url === urls[0])).tags).toEqual(["one", "two"]);

        const target = await signUp(request);
        const importResponse = await request.post(`/api/user/import`, {
            data: download,
            headers: { token: target.token },
        });
        expect(importResponse.ok()).toBeTruthy();
        const imported = await jsonOf(importResponse, IMPORT_RESPONSE);
        expect(imported).toEqual({ imported: 2, skipped: 0 });

        const targetTacks = await jsonOf(
            await request.get(`/api/tack/tacks`, { headers: { token: target.token } }),
            z.array(TACK_JSON),
        );
        expect(targetTacks.length).toBe(2);
        for (const exported of archive.tacks) {
            const got = present(targetTacks.find((t) => t.url === exported.url));
            expect(got.tags).toEqual(exported.tags);
            expect(got.title).toEqual(exported.title);
            expect(new Date(got.created_at).toISOString()).toBe(exported.created_at);
        }

        const again = await jsonOf(
            await request.post(`/api/user/import`, {
                data: download,
                headers: { token: target.token },
            }),
            IMPORT_RESPONSE,
        );
        expect(again).toEqual({ imported: 0, skipped: 2 });

        const sourceTacks = await jsonOf(
            await request.get(`/api/tack/tacks`, { headers: { token: source.token } }),
            z.array(TACK_JSON),
        );
        expect(sourceTacks.length).toBe(2);
    });

    test("imported tacks are listed newest first, whatever order the file has", async ({
        request,
    }) => {
        const { token } = await signUp(request);
        const tack = (day: string) => ({
            url: `https://${day}.invalid/`,
            tags: ["imported"],
            title: day,
            created_at: `2026-11-${day}T10:00:00.000Z`,
        });
        const archive = { version: 1, tacks: [tack("10"), tack("28"), tack("03"), tack("15")] };
        const imported = await request.post(`/api/user/import`, {
            data: archive,
            headers: { token },
        });
        expect(imported.ok()).toBeTruthy();

        const listed = await jsonOf(
            await request.get(`/api/tack/tacks`, { headers: { token } }),
            z.array(TACK_JSON),
        );
        expect(listed.map((t) => t.title)).toEqual(["28", "15", "10", "03"]);
    });

    test("rejects an invalid file", async ({ request }) => {
        const { token } = await signUp(request);
        const response = await request.post(`/api/user/import`, {
            data: { version: 1, tacks: [{ url: "" }] },
            headers: { token },
        });
        expect(response.status()).toBe(400);
        expect((await jsonOf(response, ERROR)).error).toBeTruthy();
    });

    test("requires login", async ({ request }) => {
        expect((await request.get(`/api/user/export`)).status()).toBe(401);
        expect(
            (await request.post(`/api/user/import`, { data: { version: 1, tacks: [] } })).status(),
        ).toBe(401);
    });
});
